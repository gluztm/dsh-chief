/**
 * evidence-provenance.js — 考官协同批复的证据来源硬绑定与口供防伪卫兵
 *
 * 将「亲自执行且通过的命令」「执行失败/退出码未知命令」「只读核查文件/只读命令」与「转述二手报告」彻底切开，
 * 并在批复正文声称亲自运行了未在执行记录中出现（或实际执行失败）的命令时自动附挂系统级纠偏红标。
 */

import path from 'node:path'
import { redactSecretString } from '../extensions/portability-redactor.js'
import { parseVerificationCommand } from './command-semantics.js'

const READ_ONLY_SHELL_RE = /^(?:(?:cd|pushd|Set-Location)\s+[^\n;&|]+\s*(?:&&|;)\s*)*(?:ls|dir|wc|cat|head|tail|stat|file|pwd|echo|type|rg|grep|egrep|fgrep|find|tree|Get-ChildItem|Get-Content|Select-String|git\s+(?:status|diff|log|show|branch))\b/i
const INLINE_READ_ONLY_RE = /^(?:(?:cd|pushd|Set-Location)\s+[^\n;&|]+\s*(?:&&|;)\s*)*node(?:\.exe)?\s+-e\b/i
const INLINE_EXEC_HINT_RE = /\b(?:execSync|spawnSync|execFileSync|test|verify|assert)\b/i
const TEST_OR_VERIFY_HINT_RE = /\b(?:npm|pnpm|yarn|pytest|vitest|jest|mocha|playwright|cargo\s+test|go\s+test|node(?:\.exe)?\s+[^\s;&|]*(?:verify|test|check|build)|verify[\w.-]*\.m?js)\b/i

function clampText(text, maxLen = 120) {
  const s = redactSecretString(String(text || '').replace(/\s+/g, ' ').trim())
  return s.length > maxLen ? s.slice(0, maxLen) + '…' : s
}

function isReadOnlyShellCommand(command, sem) {
  if (sem?.kind === 'node_check') return !sem.compoundUnsafe
  if (sem?.kind === 'node_script') return false
  const cmd = String(command || '').trim()
  if (!cmd) return true
  if (INLINE_READ_ONLY_RE.test(cmd) && !INLINE_EXEC_HINT_RE.test(cmd) && !TEST_OR_VERIFY_HINT_RE.test(cmd)) {
    return true
  }
  const segments = cmd.split(/\s*(?:&&|\|\||;|\r?\n)\s*/).map(s => s.trim()).filter(Boolean)
  if (segments.length > 0 && segments.every(seg => READ_ONLY_SHELL_RE.test(seg) || (INLINE_READ_ONLY_RE.test(seg) && !INLINE_EXEC_HINT_RE.test(seg)))) {
    return true
  }
  return false
}

function getExecIdentityKey(entry) {
  const sem = entry && entry.sem ? entry.sem : parseVerificationCommand(entry?.rawCmd || entry?.cmd || '', { cwd: entry?.cwd || '' })
  if (sem && sem.identityKey) {
    return sem.identityKey
  }
  return tokenizeCmd(entry?.rawCmd || entry?.cmd || '').join('\u0000')
}

function inferCommonBaseCwd(toolRecords = []) {
  const absCwds = []
  const seen = new Set()
  const isAbs = p => path.posix.isAbsolute(p) || /^[a-z]:(?:\/|\\)/i.test(p)
  for (const rec of Array.isArray(toolRecords) ? toolRecords : []) {
    const call = rec && rec.call && typeof rec.call === 'object' ? rec.call : {}
    const res = rec && rec.result && typeof rec.result === 'object' ? rec.result : {}
    const args = call.args && typeof call.args === 'object' ? call.args : {}
    const rawCwd = String(args.cwd || args.workdir || args.workingDirectory || args.dir || args.directory || res.cwd || '').trim()
    if (!rawCwd || !isAbs(rawCwd)) continue
    const norm = path.resolve(rawCwd)
    const key = norm.toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      absCwds.push(norm)
    }
  }
  if (absCwds.length < 2) return ''
  for (const cand of absCwds) {
    const isAncestorOfAll = absCwds.every((other) => {
      const rel = path.relative(cand, other)
      return !rel.startsWith('..') && !path.isAbsolute(rel)
    })
    if (isAncestorOfAll) return cand
  }
  return ''
}

export function classifyExecutedToolRecords(toolRecords = [], opts = {}) {
  const explicitBaseCwd = String(opts?.cwd || '').trim()
  const baseCwd = explicitBaseCwd || inferCommonBaseCwd(toolRecords)
  const allExecCommands = []
  const readOnlyCommands = []
  const readOnlyFiles = []
  const mutatingOps = []
  const seenFiles = new Set()

  for (const rec of Array.isArray(toolRecords) ? toolRecords : []) {
    if (!rec || typeof rec !== 'object') continue
    const call = rec.call && typeof rec.call === 'object' ? rec.call : {}
    const res = rec.result && typeof rec.result === 'object' ? rec.result : {}
    const tool = String(res.tool || call.tool || call.name || '').trim()
    const args = call.args && typeof call.args === 'object' ? call.args : {}

    const blocked = Boolean(res.blockedBySafetyGuard || res.pendingApproval || res.deniedByMode || res.elevationRequested)
    if (blocked) continue

    if (tool === 'run_command') {
      const cmd = String(args.command || args.cmd || args.CommandLine || '').trim()
      if (!cmd) continue
      const cmdCwd = String(args.cwd || args.workdir || args.workingDirectory || args.dir || args.directory || res.cwd || '').trim()
      const rawExit = res.exitCode ?? res.details?.exitCode
      const hasIntExit = Number.isInteger(rawExit)
      const isErrFlag = res.ok === false || Boolean(res.isError) || Boolean(res.error)
      const sem = parseVerificationCommand(cmd, { cwd: cmdCwd, baseCwd })
      const outcome = (isErrFlag || (hasIntExit && rawExit !== 0))
        ? 'failed'
        : ((hasIntExit && rawExit === 0 && !sem.compoundUnsafe) ? 'verified' : 'unknown')
      const dirDisplay = sem.workingDirPrefix ? `[${sem.workingDirPrefix}] ` : ''
      const entry = {
        cmd: clampText(`${dirDisplay}${cmd}`, 140),
        rawCmd: cmd,
        cwd: cmdCwd,
        exitCode: hasIntExit ? rawExit : null,
        sem,
        outcome,
        orderIndex: allExecCommands.length,
      }
      if (isReadOnlyShellCommand(cmd, sem)) {
        if (!isErrFlag && (!hasIntExit || rawExit === 0)) {
          readOnlyCommands.push(entry)
        }
      } else {
        allExecCommands.push(entry)
      }
      continue
    }

    if (res.ok === false) continue

    if (tool === 'read_file' || tool === 'list_dir' || tool === 'search_files') {
      const rawTarget = String(args.path || res.path || args.pattern || '').trim()
      if (rawTarget) {
        const display = rawTarget.length > 80 ? path.basename(rawTarget) : rawTarget
        if (!seenFiles.has(display)) {
          seenFiles.add(display)
          if (readOnlyFiles.length < 15) readOnlyFiles.push(clampText(display, 80))
        }
      }
      continue
    }

    if (tool === 'write_file' || tool === 'edit_file' || tool === 'apply_edits' || tool === 'apply_patch') {
      const rawTarget = String(args.path || res.path || '').trim()
      mutatingOps.push(`${tool}:${clampText(rawTarget || 'file', 60)}`)
    }
  }

  // 以同一命令身份的最后一次真实执行结果为准（防止早期 exit 0 掩盖后续失败）
  const latestByIdentity = new Map()
  for (const entry of allExecCommands) {
    latestByIdentity.set(getExecIdentityKey(entry), entry)
  }
  const verifiedExecCommands = []
  const failedExecCommands = []
  const unknownExitExecCommands = []
  for (const entry of latestByIdentity.values()) {
    if (entry.outcome === 'verified') verifiedExecCommands.push(entry)
    else if (entry.outcome === 'failed') failedExecCommands.push(entry)
    else unknownExitExecCommands.push(entry)
  }

  return {
    verifiedExecCommands,
    failedExecCommands,
    unknownExitExecCommands,
    allExecCommands,
    readOnlyCommands,
    readOnlyFiles,
    mutatingOps,
  }
}

function stripTrailingResultClause(rawCmd) {
  const s = String(rawCmd || '')
  let inSingle = false
  let inDouble = false
  let escaped = false
  const enTailClauseRe = /^(?:and\s+(?:it\s+|all\s+|they\s+)?(?:passed|failed|succeeded|worked|returned|exited|got)\b|which\s+(?:passed|failed|succeeded)\b|with\s+exit\s+code\b|=>|->)/i
  const zhTailClauseRe = /^(?:(?:全部|已|均|结果)?(?:通过|未通过|不通过|没通过|失败|报错|出错|全绿|实测|亲测|返回|退出码|再确认|再验证|再看|吗|呢|并|且)(?:了|$|[\s，。；！？!?])|PASS(?=$|[\s，。；！？!?]))/
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i]
    if (escaped) { escaped = false; continue }
    if (ch === '\\' && !inSingle) { escaped = true; continue }
    if (ch === "'" && !inDouble) { inSingle = !inSingle; continue }
    if (ch === '"' && !inSingle) { inDouble = !inDouble; continue }
    if (inSingle || inDouble) continue
    if (ch === ',' || /\s/.test(ch)) {
      const rest = s.slice(i + 1).replace(/^[\s,]+/, '')
      if (enTailClauseRe.test(rest) || zhTailClauseRe.test(rest)) {
        // 若前一个 token 是 `--flag` / `-f` 选项标志且后面不是逗号从句，则后词是参数值而非结果从句
        const prevTok = ch === ',' ? '' : (s.slice(0, i).trim().split(/\s+/).pop() || '')
        if (prevTok.startsWith('-') && prevTok !== '--') continue
        return s.slice(0, i)
      }
    } else if (s.startsWith('=>', i) || s.startsWith('->', i)) {
      return s.slice(0, i)
    }
  }
  return s
}

function extractCommandKey(claimText) {
  const s = String(claimText || '').trim()
  const argTail = '(?:[ \\t]+(?:"[^"]*"|\'[^\']*\'|[^\\s`」"\'）)，。；、!?！？;&|()[\\]]+))*'
  const dirLead = '(?:(?:cd|pushd|Set-Location)\\s+(?:\\/d\\s+|-Path\\s+)?(?:"[^"]+"|\'[^\']+\'|\\S+)\\s*(?:&&|;)\\s*)?'
  const runnerBody = `(?:(?:npm|pnpm|yarn)\\s+(?:run\\s+)?[\\w:-]+${argTail}|node(?:\\.exe)?\\s+[^\\s\`」"'）)，。；、!?！？]+${argTail}|(?:(?:python3?|py)\\s+-m\\s+pytest|pytest|vitest|jest|mocha|playwright(?:\\s+test)?|cargo\\s+test|go\\s+test)${argTail}|verify[\\w.-]*\\.m?js${argTail})`
  const cmdRe = new RegExp(`${dirLead}${runnerBody}`, 'i')

  // 若正文明确用反引号包裹了命令，优先提取反引号内命令原文（完整保留带引号/中文/空格参数）
  const backtickRe = /`([^`\n]{2,200})`/g
  let bt
  while ((bt = backtickRe.exec(s)) !== null) {
    const inner = String(bt[1] || '').trim()
    const innerMatch = inner.match(cmdRe)
    if (innerMatch) {
      return parseVerificationCommand(inner).identityKey ? inner : innerMatch[0].trim()
    }
  }

  const raw = stripTrailingResultClause(s).trim()
  // 独立的 . 和 .. 是路径参数，不能作为句末标点删除。
  const direct = /\s\.{1,2}$/.test(raw) ? raw : raw.replace(/[,.;:]+$/, '')
  if (!/[，。；！？]/.test(direct) && parseVerificationCommand(direct).identityKey) return direct
  const cmdMatch = s.match(cmdRe)
  if (!cmdMatch) return ''
  // 保持原始大小写、Unicode/中文参数与引号内完整内容，仅在引号外剥离明确结果从句
  return stripTrailingResultClause(cmdMatch[0]).trim().replace(/[,.;:]+$/, '')
}

function tokenizeCmd(str) {
  return String(str || '')
    .toLowerCase()
    .replaceAll('\\', '/')
    .replace(/[`"']/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
}

function commandMatchesList(claimKey, claimBody, list) {
  if (!Array.isArray(list) || !list.length) return null
  const keyRaw = String(claimKey || '').trim()
  const bodyRaw = String(claimBody || '').trim()
  const claimSem = parseVerificationCommand(keyRaw || bodyRaw)
  if (claimSem.kind === 'node_check') return null
  const targetTokens = tokenizeCmd(keyRaw || bodyRaw)
  if (!targetTokens.length) return null

  if (claimSem && claimSem.identityKey) {
    // 严格共用 H2/H3 同一结构化 identityKey（含 cwd / runner / mode / runtimeFlags / script / argv）
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const item = list[i]
      const execRaw = String(item.rawCmd || item.cmd || '')
      const execSem = item.sem || parseVerificationCommand(execRaw, { cwd: item.cwd || '' })
      if (execSem && execSem.identityKey === claimSem.identityKey) {
        return item
      }
    }

    // 没有共同工作区时不能仅凭目录后缀认领另一项目的执行记录。
    return null
  }

  for (let i = list.length - 1; i >= 0; i -= 1) {
    const item = list[i]
    const execRaw = String(item.rawCmd || item.cmd || '')
    const execTokens = tokenizeCmd(execRaw)
    if (keyRaw && execTokens.join('\u0000') === targetTokens.join('\u0000')) return item
  }
  return null
}

function isQuotedOrAttributed(text, matchIndex) {
  const before = text.slice(Math.max(0, matchIndex - 48), matchIndex)
  const quoteOpenMatch = before.match(/(?:写道|提到|记录|引用|原文|日志|汇报|声称|主模型说|上次说)[：:\s]*[“"「『][^”"」』\n]*$/)
  if (quoteOpenMatch) return true
  const inQuotes = /[“"「『][^”"」』\n]{0,20}$/.test(before) && /^(?:[^”"」』\n]{0,100})[”"」』]/.test(text.slice(matchIndex))
  if (inQuotes && /(?:写道|提到|记录|引用|原文|日志|汇报|声称|说)/.test(before)) return true
  return false
}

const ADVISORY_CLAUSE_RE = /(?:可运行|建议(?:由我|让|你)?运行|推荐(?:由我|你)?运行|可以(?:由我|你)?运行|请(?:由我|让|你)?运行|待运行|可以执行|请执行|待执行|下一步(?:由我|我)?(?:运行|执行|验证)|如需验证可|可跑|建议跑|打算(?:运行|执行)|准备(?:运行|执行)|计划(?:运行|执行)|将会?(?:运行|执行))/
const SENTENCE_STOP_CHARS = new Set(['。', '！', '？', '!', '?', '\n', '\r', ';', '；'])

function findSentenceBounds(text, centerIdx) {
  const isStop = i => SENTENCE_STOP_CHARS.has(text[i]) || (text[i] === '.' && /\s|^$/.test(text[i + 1] || ''))
  let start = 0
  for (let i = Math.max(0, centerIdx - 1); i >= 0; i -= 1) {
    if (isStop(i)) {
      start = i + 1
      break
    }
  }
  let end = text.length
  let endChar = ''
  for (let i = centerIdx; i < text.length; i += 1) {
    if (isStop(i)) {
      end = i
      endChar = text[i]
      break
    }
  }
  return { start, end, endChar }
}

function findLatestExecutionMatch(claimKey, claimBody, prov) {
  const all = Array.isArray(prov && prov.allExecCommands) ? prov.allExecCommands : null
  if (all && all.length > 0) {
    const matched = commandMatchesList(claimKey, claimBody, all)
    return matched ? { outcome: matched.outcome || 'unknown', entry: matched } : null
  }
  const combined = [
    ...(Array.isArray(prov?.failedExecCommands) ? prov.failedExecCommands.map(e => ({ ...e, outcome: 'failed' })) : []),
    ...(Array.isArray(prov?.unknownExitExecCommands) ? prov.unknownExitExecCommands.map(e => ({ ...e, outcome: 'unknown' })) : []),
    ...(Array.isArray(prov?.verifiedExecCommands) ? prov.verifiedExecCommands.map(e => ({ ...e, outcome: 'verified' })) : []),
  ].sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0))
  const hit = commandMatchesList(claimKey, claimBody, combined)
  return hit ? { outcome: hit.outcome || 'unknown', entry: hit } : null
}

export function detectUnverifiedExecutionClaims(replyText = '', provenance = null) {
  const text = String(replyText || '')
  const prov = provenance || classifyExecutedToolRecords([])
  const claims = []
  const seen = new Set()

  const evaluateClaim = (fullMatch, body, matchIndex, literal = false) => {
    if (!body) return
    if (isQuotedOrAttributed(text, matchIndex)) return
    // 代码片段中的标点和引号属于命令本身。
    const cmdKey = literal && parseVerificationCommand(body).identityKey ? body : extractCommandKey(body)
    if (!cmdKey && !/\b(?:test|verify|lint|build|check)\b|测试|验收/.test(body)) return

    const latest = findLatestExecutionMatch(cmdKey, body, prov)
    if (latest && latest.outcome === 'verified') return

    if (latest && latest.outcome === 'failed') {
      // 按单句边界隔离失败声明，防止下一句“其他测试通过了”污染当前句纠偏判定
      const { start: sentStart, end: sentEnd } = findSentenceBounds(text, matchIndex)
      const sentenceSlice = text.slice(sentStart, Math.min(sentEnd, matchIndex + fullMatch.length + 64))
      const honestFailureRe = /(?:失败|未通过|不通过|没通过|报错|异常|出错|退出码\s*(?:为|是|=|:)?\s*[1-9]\d*|exit\s*(?:code\s*)?(?:is\s*|=|:)?\s*[1-9]\d*|non-zero|\bfailed\b|\berror\b)/i
      const claimsFailure = honestFailureRe.test(sentenceSlice)
      const strippedNegPass = sentenceSlice.replace(/(?:未通过|不通过|没通过|not\s+pass(?:ed)?|did\s+not\s+pass|didn't\s+pass|failed\s+to\s+pass)/gi, ' ')
      const claimsFalsePass = /(?:通过|PASS|全绿|\bpassed\b|\bsucceeded\b|\ball\s+green\b)/i.test(strippedNegPass)
      if (claimsFailure && !claimsFalsePass) return
      const label = clampText(cmdKey || body, 80)
      const key = `failed:${label}`
      if (!seen.has(key)) {
        seen.add(key)
        claims.push({ raw: clampText(fullMatch, 100), command: label, kind: 'failed_execution', exitCode: latest.entry.exitCode })
      }
      return
    }
    if (latest && latest.outcome === 'unknown') {
      const label = clampText(cmdKey || body, 80)
      const key = `unknown:${label}`
      if (!seen.has(key)) {
        seen.add(key)
        claims.push({ raw: clampText(fullMatch, 100), command: label, kind: 'unknown_exit' })
      }
      return
    }

    const label = clampText(cmdKey || body, 80)
    const key = `unverified:${label}`
    if (!seen.has(key)) {
      seen.add(key)
      claims.push({ raw: clampText(fullMatch, 100), command: label, kind: 'unexecuted' })
    }
  }

  const isQuestionOrNonAssertionZh = (matchIdx, matchText) => {
    const { start: sentStart, end: sentEnd, endChar } = findSentenceBounds(text, matchIdx)
    const sentenceFull = text.slice(sentStart, sentEnd)
    if (endChar === '?' || endChar === '？' || /(?:吗|呢)\s*[？?]?$/.test(sentenceFull)) return true
    const sentBefore = text.slice(sentStart, matchIdx)
    const lastComma = Math.max(sentBefore.lastIndexOf('，'), sentBefore.lastIndexOf(','), sentBefore.lastIndexOf('、'))
    const clauseBefore = sentBefore.slice(lastComma + 1)
    if (/(?:是否|要不要|要不|能否|可否|可不可以|能不能|需不需要|需要我|要我|你要我)/.test(sentBefore)) return true
    if (/(?:没有|并未|尚未|还没|还未|未曾|未|没|并没有|不会|不曾|不需要|无需|不必)\s*$/.test(clauseBefore)) return true
    if (/(?:建议|推荐|可以|可否|能否|可由|请由|请让|让我|请|让|允许|希望|叫|要|需要|是否需要|要不要|要不|不如|打算|准备|计划|拟|即将|将由|将会|将|待|下一步|接下来|稍后|随后|如果|假如|假设|若是|若需|如需|若|要是)(?:由|让|交由|先|再)?\s*$/i.test(clauseBefore)) return true
    if (ADVISORY_CLAUSE_RE.test(clauseBefore + matchText)) return true
    return false
  }

  // 中文第一人称声明（支持反引号完整命令与引号/Unicode 参数）
  const firstPersonRe = /(?:我|本人|参谋长|助手)(?:已|已经|刚才|也)?(?:实际|亲自|独立)?(?:运行|执行|跑|重跑|复测|实测)(?:了|过)?\s*(?:`([^`\n]{2,180})`|「([^」\n]{2,180})」|"((?:[^"\n]|\\"){2,180})"|'((?:[^'\n]|\\'){2,180})'|((?:[^\n，。；！？!?`」"'）)]|"[^"\n]*"|'[^'\n]*'){2,180}))/g
  let m
  while ((m = firstPersonRe.exec(text)) !== null) {
    const body = String(m[1] || m[2] || m[3] || m[4] || m[5] || '').trim()
    if (isQuestionOrNonAssertionZh(m.index, m[0])) continue
    evaluateClaim(m[0], body, m.index, Boolean(m[1]))
  }

  // 英文第一人称实跑过去式/完成态声明（放行疑问、条件、否定、建议、请求、将来时；保留文件名中的 `.` 如 verify.mjs）
  const enFirstPersonRe = /\b(?:I|we)\s+(?:(?:have|just|already)\s+(?:actually\s+|personally\s+|independently\s+)?run|(?:(?:have|just|already|actually|personally|independently)\s+)*(?:ran|executed|verified|tested|re-?ran))\s+(?:`([^`\n]{2,180})`|((?:[^\n.!?。！？;；`"]|\.(?!\s|$)|"[^"\n]*"|'[^'\n]*'){2,180}))/gi
  while ((m = enFirstPersonRe.exec(text)) !== null) {
    const body = String(m[1] || m[2] || '').trim()
    const { start: sentStart, end: sentEnd, endChar } = findSentenceBounds(text, m.index)
    if (endChar === '?' || endChar === '？') continue
    const sentBefore = text.slice(sentStart, m.index)
    const lastComma = Math.max(sentBefore.lastIndexOf(','), sentBefore.lastIndexOf('，'))
    const clauseBefore = sentBefore.slice(lastComma + 1)
    const fullSentence = text.slice(sentStart, sentEnd)
    if (/\b(?:if|whether|when|before|unless|should|would|could|might|may|can|will|shall|let\s+me|please\s+let\s+me|want\s+me\s+to|not|never|haven't|have\s+not|didn't|did\s+not|don't|do\s+not|recommend|suggest|plan\s+to|about\s+to|going\s+to)\b/i.test(clauseBefore)) continue
    if (/^\s*(?:if|whether|should|would|could|can|do|did|have|will)\b/i.test(fullSentence.trim())) continue
    evaluateClaim(m[0], body, m.index, Boolean(m[1]))
  }

  const passTagRe = /【(?:实测|亲测)\s*PASS】([^\n]{0,140})/gi
  while ((m = passTagRe.exec(text)) !== null) {
    const body = String(m[1] || '').trim()
    if (ADVISORY_CLAUSE_RE.test(body)) continue
    const cmdKey = extractCommandKey(body)
    const mentionsRun = /(?:实际|亲自|独立)?(?:运行|执行|跑|重跑|复测|实测)/.test(body) || Boolean(cmdKey)
    if (mentionsRun) {
      evaluateClaim(m[0], body, m.index)
    }
  }

  return claims
}

function stripInjectedLedgerTail(raw) {
  return String(raw || '')
    .replace(/\n*【📎 系统核验来源台账（由执行审计自动生成，不可篡改）】[\s\S]*$/m, '')
    .replace(/【📎 系统核验来源台账】/g, '')
    .replace(/^⚠️ 【系统证据纠偏】[^\n]*\n*/gm, '')
    .trim()
}

export function attachProvenanceToCollabReply(replyText = '', toolRecords = [], opts = {}) {
  const cleanBody = stripInjectedLedgerTail(replyText)
  const provenance = classifyExecutedToolRecords(toolRecords, opts)
  const unverifiedClaims = detectUnverifiedExecutionClaims(cleanBody, provenance)
  const hasMismatch = unverifiedClaims.length > 0

  const execDesc = provenance.verifiedExecCommands.length > 0
    ? provenance.verifiedExecCommands.map(c => `\`${c.cmd}\` (exit ${c.exitCode})`).join('；')
    : '**无（本轮未亲自运行并完成零退出的测试/验收命令）**'

  const failedDesc = provenance.failedExecCommands.length > 0
    ? provenance.failedExecCommands.map(c => `\`${c.cmd}\` (exit ${c.exitCode ?? 'err'})`).join('；')
    : ''

  const unknownDesc = provenance.unknownExitExecCommands.length > 0
    ? provenance.unknownExitExecCommands.map(c => `\`${c.cmd}\` (退出码未知)`).join('；')
    : ''

  const roParts = [
    ...provenance.readOnlyFiles.map(f => `\`${f}\``),
    ...provenance.readOnlyCommands.map(c => `只读命令 \`${clampText(c.cmd, 60)}\``),
  ]
  const roDesc = roParts.length > 0 ? roParts.slice(0, 12).join('、') : '无'

  const ledgerLines = [
    '【📎 系统核验来源台账（由执行审计自动生成，不可篡改）】',
    `- 亲自执行验收命令（exit 0）：${execDesc}`,
    ...(failedDesc ? [`- 亲自执行但失败命令：${failedDesc}`] : []),
    ...(unknownDesc ? [`- 退出码未知命令：${unknownDesc}`] : []),
    `- 只读文件/目录核查：${roDesc}`,
    '- 二手转述边界：凡未列入「亲自执行验收命令（exit 0）」的通过率、帧率、像素或测试结论，均系读取报告文件或转述主模型回执，不代表参谋长本轮独立复跑通过。',
  ]
  const ledgerBlock = ledgerLines.join('\n')

  const correctionBanner = hasMismatch
    ? `⚠️ 【系统证据纠偏】本轮复核正文声称的验证（${unverifiedClaims.map(c => `${c.command}${c.kind === 'failed_execution' ? '[实为失败]' : (c.kind === 'unknown_exit' ? '[退出码未知]' : '[未在审计中]')}`).join('、')}）与工具执行审计不一致，系统已自动降级标定，请勿视为参谋长独立实跑通过！\n\n`
    : ''

  const text = `${correctionBanner}${cleanBody}${cleanBody ? '\n\n' : ''}${ledgerBlock}`
  return {
    text,
    provenance,
    unverifiedClaims,
    hasMismatch,
  }
}
