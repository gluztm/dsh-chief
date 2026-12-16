/**
 * command-semantics.js — H2/H3 共享的引号感知 Shell 命令分词与验收语义解析器
 *
 * 统一消除 `turn-receipts.js`（门禁回执）与 `evidence-provenance.js`（考官证据台账）之间的判定分歧：
 *   - 正确切分顶层连接符（&& / || / ; / | / 后台 &），不把 `2>&1` / `1>&2` / `&>` 误判为后台 &
 *   - 正确剥离独立重定向而不吞并后面的 `; extra_cmd`
 *   - 允许合理的前置切目录（`cd dir && ...` / `pushd` / `Set-Location`）与透传测试参数（`-- --ci`）
 *   - 识别 Node 校验脚本时保留规范化相对路径（包含前缀 cd 目录），拒绝只按 basename 混淆不同目录同名脚本
 */

import path from 'node:path'
import { createHash } from 'node:crypto'

const REDIRECTION_TOKEN_RE = /(?:^|\s)(?:[012]?>>?\s*(?:"[^"]*"|'[^']*'|\S+)|&>>?\s*(?:"[^"]*"|'[^']*'|\S+)|<\s*(?:"[^"]*"|'[^']*'|\S+)|[012]?>&[012])/y
const DIR_CHANGE_RE = /^(?:cd|pushd|Set-Location)\s+(?:\/d\s+|-Path\s+)?(?:"([^"]+)"|'([^']+)'|(\S+))(?:\s*)?$/i
const PKG_GATE_RE = /^(?:(?:env\s+(?:[A-Za-z_]\w*=\S+\s+)*)|(?:cross-env\s+(?:[A-Za-z_]\w*=\S+\s+)*))?(npm|pnpm|yarn)\s+(?:run\s+)?(test(?::[\w:-]+)?|verify(?::[\w:-]+)?|lint|build(?::client)?|check(?::[\w:-]+)?)(?=$|\s)/i

function resolveInitialDirPrefix(cwd = '', baseCwd = '') {
  const rawCwd = String(cwd || '').trim().replace(/^["'`]|["'`]$/g, '')
  if (!rawCwd || rawCwd === '.') return ''
  const rawBase = String(baseCwd || '').trim().replace(/^["'`]|["'`]$/g, '')
  const isAbs = p => path.posix.isAbsolute(p) || /^[a-z]:(?:\/|\\)/i.test(p)
  if (isAbs(rawCwd) && rawBase) {
    const rel = path.relative(path.resolve(rawBase), path.resolve(rawCwd)).replaceAll('\\', '/')
    if (!rel || rel === '.') return ''
    if (!rel.startsWith('..') && !isAbs(rel)) {
      const norm = normalizeScriptPath(rel, '')
      return norm === '.' ? '' : norm
    }
    return path.posix.normalize(rawCwd.replaceAll('\\', '/')).toLowerCase()
  }
  const norm = normalizeScriptPath(rawCwd, '')
  return norm === '.' ? '' : norm
}

function normalizeScopeArgs(rawArgs = [], dirPrefix = '', normalizePaths = false) {
  const args = []
  const scopeArgs = []
  for (const rawTok of Array.isArray(rawArgs) ? rawArgs : []) {
    // 严格保留参数原始大小写、`""` 空串参数与 `--` 分隔符（不 lowerCase、不拆分带空格单参数）
    if (typeof rawTok !== 'string') continue
    let val = rawTok
    if (normalizePaths && !rawTok.startsWith('-') && rawTok !== '--' && (rawTok.includes('/') || rawTok.includes('\\') || /\.[a-z0-9]{1,8}$/i.test(rawTok))) {
      val = normalizeScriptPath(rawTok, dirPrefix) || rawTok
    }
    args.push(val)
    scopeArgs.push(val)
  }
  return { args, scopeArgs }
}

/**
 * 按顶层 Shell 连接符切分命令，严格尊重单/双引号与反斜杠转义，
 * 同时忽略重定向符 `2>&1`、`1>&2`、`>&2`、`&>` 中的 `&`。
 */
export function splitShellTopLevel(command) {
  const s = String(command || '')
  const segments = []
  let buf = ''
  let inSingle = false
  let inDouble = false
  let escaped = false
  let parenDepth = 0
  let hasOrFallback = false
  let hasPipe = false
  let hasBackgroundAmp = false
  let lastOp = ''

  const pushSeg = (opAfter = '') => {
    const text = buf.trim()
    segments.push({ text, opBefore: lastOp, opAfter })
    buf = ''
    lastOp = opAfter
  }

  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i]
    const next = i + 1 < s.length ? s[i + 1] : ''
    const prev = i > 0 ? s[i - 1] : ''

    if (escaped) {
      if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && next === '\n') i += 1
        // 去掉已推入 buf 的续行反斜杠，视为空格连接
        if (buf.endsWith('\\')) buf = buf.slice(0, -1)
        buf += ' '
        escaped = false
        continue
      }
      buf += ch
      escaped = false
      continue
    }
    if (ch === '\\' && !inSingle) {
      buf += ch
      escaped = true
      continue
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle
      buf += ch
      continue
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble
      buf += ch
      continue
    }
    if (inSingle || inDouble) {
      buf += ch
      continue
    }
    if (ch === '(') {
      parenDepth += 1
      buf += ch
      continue
    }
    if (ch === ')' && parenDepth > 0) {
      parenDepth -= 1
      buf += ch
      continue
    }
    if (parenDepth > 0) {
      buf += ch
      continue
    }

    if (ch === '&' && next === '&') {
      pushSeg('&&')
      i += 1
      continue
    }
    if (ch === '|' && next === '|') {
      hasOrFallback = true
      pushSeg('||')
      i += 1
      continue
    }
    if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && next === '\n') i += 1
      pushSeg('\n')
      continue
    }
    if (ch === ';') {
      pushSeg(';')
      continue
    }
    if (ch === '|') {
      hasPipe = true
      pushSeg('|')
      continue
    }
    if (ch === '&') {
      // 跳过 2>&1 / 1>&2 / >&1 / &> / &>> 中的 `&`
      if (prev === '>' || next === '>') {
        buf += ch
        continue
      }
      hasBackgroundAmp = true
      pushSeg('&')
      continue
    }
    buf += ch
  }

  if (buf.trim() || segments.length === 0) {
    pushSeg('')
  } else if (lastOp === '&') {
    // 尾部单个 `&` 也算后台运行标记
    hasBackgroundAmp = true
  }

  const nonEmptySegments = segments.filter(seg => seg.text.length > 0)
  return {
    segments: nonEmptySegments,
    hasOrFallback,
    hasPipe,
    hasBackgroundAmp,
  }
}

export function stripShellRedirections(segmentText) {
  const s = String(segmentText || '')
  let quote = ''
  let out = ''
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (!quote && (i === 0 || /\s/.test(ch))) {
      REDIRECTION_TOKEN_RE.lastIndex = i
      if (REDIRECTION_TOKEN_RE.test(s)) {
        i = REDIRECTION_TOKEN_RE.lastIndex - 1
        out += ' '
        continue
      }
    }
    out += ch
    if (ch === '\\' && quote !== "'" && i + 1 < s.length) out += s[++i]
    else if (quote === ch) quote = ''
    else if (!quote && (ch === "'" || ch === '"')) quote = ch
  }
  return out.trim()
}

export function tokenizeShellArgs(segmentText) {
  const s = String(segmentText || '').trim()
  const tokens = []
  let cur = ''
  let hasToken = false
  let inSingle = false
  let inDouble = false
  let escaped = false
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i]
    if (escaped) {
      cur += ch
      hasToken = true
      escaped = false
      continue
    }
    if (ch === '\\' && !inSingle) {
      cur += ch
      hasToken = true
      escaped = true
      continue
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle
      hasToken = true
      continue
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble
      hasToken = true
      continue
    }
    if (!inSingle && !inDouble && /\s/.test(ch)) {
      if (hasToken) {
        tokens.push(cur)
        cur = ''
        hasToken = false
      }
      continue
    }
    cur += ch
    hasToken = true
  }
  if (hasToken) tokens.push(cur)
  return tokens
}

export function normalizeScriptPath(rawPath, dirPrefix = '') {
  const clean = String(rawPath || '')
    .trim()
    .replace(/^["'`]|["'`]$/g, '')
    .replaceAll('\\', '/')
    .replace(/^\.\//, '')
  if (!clean) return ''
  const prefixClean = String(dirPrefix || '')
    .trim()
    .replace(/^["'`]|["'`]$/g, '')
    .replaceAll('\\', '/')
    .replace(/^\.\//, '')
    .replace(/\/+$/, '')
  if (!prefixClean || prefixClean === '.') {
    return path.posix.normalize(clean).replace(/^\.\//, '').toLowerCase()
  }
  if (path.posix.isAbsolute(clean) || /^[a-z]:\//i.test(clean)) {
    return path.posix.normalize(clean).toLowerCase()
  }
  return path.posix.normalize(path.posix.join(prefixClean, clean)).replace(/^\.\//, '').toLowerCase()
}

function extractDirTarget(cleanSegment) {
  const m = String(cleanSegment || '').trim().match(DIR_CHANGE_RE)
  if (!m) return null
  return String(m[1] || m[2] || m[3] || '').trim()
}

const NODE_NON_EXEC_FLAGS = new Set([
  '-i', '--interactive',
  '-e', '--eval',
  '-p', '--print',
  '-v', '--version',
  '-h', '--help',
])
const NODE_VALUE_FLAGS = new Set([
  '-r', '--require',
  '--import', '--loader',
  '--env-file', '-C', '--conditions',
])

function extractNodeScriptFromTokens(tokens, dirPrefix = '') {
  if (!tokens.length) return null
  const bin = path.posix.basename(String(tokens[0]).replaceAll('\\', '/')).toLowerCase()
  if (bin !== 'node' && bin !== 'node.exe') return null
  const runtimeFlags = []
  for (let i = 1; i < tokens.length; i += 1) {
    const tok = tokens[i]
    if (!tok) continue
    if (tok === '--') {
      runtimeFlags.push('--')
      if (i + 1 < tokens.length) {
        const scriptPath = normalizeScriptPath(tokens[i + 1], dirPrefix)
        const scriptBase = scriptPath ? path.posix.basename(scriptPath) : ''
        return scriptPath ? { scriptPath, scriptBase, runtimeFlags, restArgs: tokens.slice(i + 2) } : null
      }
      return null
    }
    if (tok === '-c' || tok === '--check') return { syntaxOnly: true }
    if (NODE_NON_EXEC_FLAGS.has(tok)) {
      return null
    }
    if (NODE_VALUE_FLAGS.has(tok)) {
      runtimeFlags.push(tok)
      if (i + 1 < tokens.length) {
        runtimeFlags.push(tokens[i + 1])
        i += 1
      }
      continue
    }
    if (tok.startsWith('-')) {
      runtimeFlags.push(tok)
      continue
    }
    const scriptPath = normalizeScriptPath(tok, dirPrefix)
    const scriptBase = scriptPath ? path.posix.basename(scriptPath) : ''
    return scriptPath ? { scriptPath, scriptBase, runtimeFlags, restArgs: tokens.slice(i + 1) } : null
  }
  return null
}

function parseSingleSegmentVerify(cleanSegment, dirPrefix = '') {
  const seg = String(cleanSegment || '').trim()
  if (!seg) return null
  const rawNormDir = dirPrefix ? normalizeScriptPath(dirPrefix) : ''
  const normDir = rawNormDir === '.' ? '' : rawNormDir
  const tokens = tokenizeShellArgs(seg)

  const pm = seg.match(PKG_GATE_RE)
  if (pm) {
    const runner = pm[1].toLowerCase()
    const scriptName = pm[2]
    const scriptNameLow = scriptName.toLowerCase()
    let envTag = ''
    let afterIdx = -1
    for (let i = 0; i < tokens.length; i += 1) {
      const low = tokens[i].toLowerCase()
      if (low === runner) {
        // 环境参数可能含私密值，回执键仅保留摘要。
        if (i > 0) envTag = createHash('sha256').update(JSON.stringify(tokens.slice(0, i))).digest('hex')
        let j = i + 1
        if (tokens[j] && tokens[j].toLowerCase() === 'run') j += 1
        if (tokens[j] && (tokens[j] === scriptName || tokens[j].toLowerCase() === scriptNameLow)) {
          afterIdx = j + 1
        }
        break
      }
    }
    const { args, scopeArgs } = normalizeScopeArgs(afterIdx >= 0 ? tokens.slice(afterIdx) : [], normDir, false)
    // 使用 JSON 数组序列化保持每个参数的边界、空串与大小写完整，并保留脚本名原始大小写
    const scopeSuffix = scopeArgs.length ? JSON.stringify(scopeArgs) : ''
    const runnerPrefix = runner === 'npm' ? '' : `${runner}:`
    const scriptTag = `${envTag ? 'env[' + envTag + ']:' : ''}${runnerPrefix}${scriptName}${scopeSuffix}`
    const gate = normDir ? `${normDir}::${scriptTag}` : scriptTag
    const identityKey = JSON.stringify({
      kind: 'pkg_script',
      envTag,
      cwd: normDir,
      runner,
      script: scriptName,
      argv: scopeArgs,
    })
    return {
      kind: 'pkg_script',
      runner,
      scriptName,
      gate,
      scriptPath: '',
      scriptBase: '',
      runtimeFlags: [],
      args,
      scopeArgs,
      identityKey,
      cleanSegment: seg,
    }
  }

  const nodeScript = extractNodeScriptFromTokens(tokens, dirPrefix)
  if (nodeScript?.syntaxOnly) {
    return { kind: 'node_check', runner: 'node', gate: '', identityKey: '', cleanSegment: seg }
  }
  if (nodeScript) {
    const isVerifyGate = /^verify[\w.-]*\.(?:m?js|cjs)$/i.test(nodeScript.scriptBase)
    const runtimeFlags = Array.isArray(nodeScript.runtimeFlags) ? nodeScript.runtimeFlags : []
    const { args, scopeArgs } = normalizeScopeArgs(nodeScript.restArgs || [], normDir, false)
    const flagsSuffix = runtimeFlags.length ? `[node:${JSON.stringify(runtimeFlags)}]` : ''
    const scopeSuffix = scopeArgs.length ? JSON.stringify(scopeArgs) : ''
    const gateLabel = nodeScript.scriptPath.includes('/') ? nodeScript.scriptPath : nodeScript.scriptBase
    const dirTag = normDir ? `${normDir}::` : ''
    const gate = isVerifyGate ? `${dirTag}verify:${gateLabel}${flagsSuffix}${scopeSuffix}` : ''
    const identityKey = JSON.stringify({
      kind: 'node_script',
      cwd: normDir,
      runner: 'node',
      mode: 'exec',
      runtimeFlags,
      script: nodeScript.scriptPath,
      argv: scopeArgs,
    })
    return {
      kind: 'node_script',
      runner: 'node',
      scriptName: nodeScript.scriptBase,
      gate,
      scriptPath: nodeScript.scriptPath,
      scriptBase: nodeScript.scriptBase,
      runtimeFlags,
      args,
      scopeArgs,
      identityKey,
      cleanSegment: seg,
    }
  }

  const pyTestMatch = seg.match(/^(?:(?:python3?|py)\s+-m\s+pytest|pytest|vitest|jest|mocha|playwright(?:\s+test)?|cargo\s+test|go\s+test)\b/i)
  if (pyTestMatch) {
    const runner = pyTestMatch[0].toLowerCase().replace(/\s+/g, ' ')
    const runnerTokCount = runner.split(' ').length
    const { args, scopeArgs } = normalizeScopeArgs(tokens.slice(runnerTokCount), normDir, true)
    const identityKey = JSON.stringify({
      kind: 'test_runner',
      cwd: normDir,
      runner,
      argv: scopeArgs,
    })
    return {
      kind: 'test_runner',
      runner,
      scriptName: '',
      gate: '',
      scriptPath: '',
      scriptBase: '',
      runtimeFlags: [],
      args,
      scopeArgs,
      identityKey,
      cleanSegment: seg,
    }
  }

  return null
}

/**
 * 统一解析门禁/验收命令的结构化语义：
 * - 支持显式执行目录 `opts.cwd`（相对于 `opts.baseCwd`）与 `cd dir && ...` 叠加
 * - 在 `gate` 与 `identityKey` 中使用原始 `argv` JSON 序列化保留大小写、分隔符与引号边界，彻底杜绝参数合并碰撞
 * - 对带 `|| true`、管道 `|`、后台 `&`、门禁后追加额外命令（包括 `; echo done` 即使前有 `> log`）一律判定 `compoundUnsafe: true`
 */
export function parseVerificationCommand(command, opts = {}) {
  const initialDir = resolveInitialDirPrefix(opts?.cwd || '', opts?.baseCwd || '')
  const raw = String(command || '').trim()
  if (!raw) {
    return {
      gate: '',
      compoundUnsafe: false,
      kind: '',
      runner: '',
      scriptName: '',
      scriptPath: '',
      scriptBase: '',
      runtimeFlags: [],
      workingDirPrefix: initialDir,
      args: [],
      scopeArgs: [],
      identityKey: '',
      cleanSegment: '',
      hasOrFallback: false,
      hasPipe: false,
      hasBackgroundAmp: false,
    }
  }

  const { segments, hasOrFallback, hasPipe, hasBackgroundAmp } = splitShellTopLevel(raw)
  let dirPrefix = initialDir
  let matched = null
  let matchedIndex = -1
  let nonDirPrefix = false

  for (let i = 0; i < segments.length; i += 1) {
    const clean = stripShellRedirections(segments[i].text)
    if (!clean) continue
    const dirTarget = extractDirTarget(clean)
    if (dirTarget !== null && matchedIndex === -1) {
      dirPrefix = dirPrefix ? normalizeScriptPath(dirTarget, dirPrefix) : normalizeScriptPath(dirTarget, '')
      if (dirPrefix === '.') dirPrefix = ''
      if (segments[i].opAfter === '\n' || (segments[i].opAfter === ';' && !/^Set-Location\b/i.test(clean))) {
        nonDirPrefix = true
      }
      continue
    }
    const parsed = parseSingleSegmentVerify(clean, dirPrefix)
    if (parsed && matchedIndex === -1) {
      matched = parsed
      matchedIndex = i
      continue
    }
    if (matchedIndex === -1) {
      nonDirPrefix = true
    }
  }

  const hasTrailingSegment = matchedIndex >= 0 && matchedIndex < segments.length - 1
  const compoundUnsafe = Boolean(hasOrFallback || hasPipe || hasBackgroundAmp || nonDirPrefix || hasTrailingSegment)

  if (!matched) {
    return {
      gate: '',
      compoundUnsafe,
      kind: '',
      runner: '',
      scriptName: '',
      scriptPath: '',
      scriptBase: '',
      runtimeFlags: [],
      workingDirPrefix: dirPrefix,
      args: [],
      scopeArgs: [],
      identityKey: '',
      cleanSegment: '',
      hasOrFallback,
      hasPipe,
      hasBackgroundAmp,
    }
  }

  return {
    gate: matched.gate,
    compoundUnsafe,
    kind: matched.kind,
    runner: matched.runner,
    scriptName: matched.scriptName,
    scriptPath: matched.scriptPath,
    scriptBase: matched.scriptBase,
    runtimeFlags: matched.runtimeFlags || [],
    workingDirPrefix: dirPrefix,
    args: matched.args || [],
    scopeArgs: matched.scopeArgs || [],
    identityKey: matched.identityKey || '',
    cleanSegment: matched.cleanSegment,
    hasOrFallback,
    hasPipe,
    hasBackgroundAmp,
  }
}
