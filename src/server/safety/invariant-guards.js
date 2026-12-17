/**
 * safety/invariant-guards.js
 *
 * Non-overridable Hard Guards: destructive shell command prevention,
 * credential touch blocking, workspace boundary containment, and user
 * `bounds.forbidden` enforcement across compound commands and inline scripts.
 */

import path from 'node:path'
import { analyzeCommand, hasAmbiguousCrossShellEscape, inspectNonLiteralFileRead, normalizeCommandForSecurity } from './command-analyzer.js'
import { validateWorkspacePath } from './path-guard.js'

export const HARD_GUARD_RULE_IDS = Object.freeze([
  'sensitive_credential',
  'sensitive_credential_cmd',
  'inline_script_credential',
  'windows_reserved_device',
  'ntfs_ads_stream',
  'workspace_escape',
  'destructive_command',
  'forbidden_bound',
])

const DESTRUCTIVE_COMMAND_PATTERNS = [
  /\brm\s+-[a-z]*(?:r[a-z]*f|f[a-z]*r)[a-z]*\s+(?:\/(?:etc|usr|bin|sbin|var|lib|boot|dev|proc|sys|root|home|\*)?(?=$|[\s/'")])|~|\*|\.\.)/i,
  /\bgit\s+(?:reset\s+--hard|clean\s+-[a-z]*f[a-z]*d|push\s+(?:--force|-f)\b)/i,
  /(?:^|[;&|]\s*|(?:(?:sudo|doas|nohup|command)\s+)+|(?:cmd(?:\.exe)?\s+\/[ck]|(?:powershell|pwsh)(?:\.exe)?\s+-[a-z]*c\w*|(?:bash|sh|zsh)\s+-[a-z]*c)\s+["']?)\b(?:diskpart(?:\.exe)?|cipher(?:\.exe)?\s+\/w|bcdedit(?:\.exe)?)\b/i,
  /(?:^|[;&|]\s*|(?:cmd(?:\.exe)?\s+\/c|powershell(?:\.exe)?\s+-[a-z]*c\w*|pwsh(?:\.exe)?\s+-[a-z]*c\w*)\s+["']?)\bformat(?:\.com)?\s+(?:[a-z]:|\/(?:fs|q|v|x|p|y)\b)/i,
  /\bdel\s+\/[fqs][^\n]*[a-z]:\\/i,
  /\bRemove-Item\b[^\n]*-Recurse[^\n]*-Force[^\n]*(?:[a-z]:\\|\*)/i,
  /(?:^|[;&|]\s*|(?:(?:sudo|doas|nohup|command)\s+)+|(?:cmd(?:\.exe)?\s+\/[ck]|(?:powershell|pwsh)(?:\.exe)?\s+-[a-z]*c\w*|(?:bash|sh|zsh)\s+-[a-z]*c)\s+["']?)(?:(?:\/usr)?\/s?bin\/)?(?:shutdown(?:\.exe)?|restart-computer|stop-computer|mkfs(?:\.[a-z0-9]+)?)(?=$|[\s;'"])/i,
  /\b(?:shutdown(?:\.exe)?\s+(?:-[hrspPfk]|\/[srphtl]|now\b)|mkfs(?:\.[a-z0-9]+)?\s+\/dev\/|dd\s+if=\S+[^\n]*\bof=\/dev\/)/i,
  /\breg(?:\.exe)?\s+delete\s+(?:hklm|hkcr|hkcu\\software\\microsoft)\b/i,
  /\bdrop\s+(?:database|schema)\b/i,
]

const CREDENTIAL_TOUCH_RE = /(?:^|[\s"'=/\\:;>|&(\[,])(?:\.+\\*env(?:\.[a-z0-9_-]+)?|\.+\\*credentials(?:\.[a-z0-9_-]+)?|\.\\*(?:git-credentials|npmrc|pypirc|netrc)|\.aws[/\\]credentials|id_rsa|id_ed25519|id_ecdsa|id_dsa|credentials\.json|secrets?\.(?:json|ya?ml)|[a-z0-9_.-]+\.(?:pem|key|p12|pfx))[. ]*(?:$|[\s"';&|><)\],\r\n])/i

// Wildcard credential glob probes (e.g. `.en?`, `.en*`, `id_rs?`, `.cred*`) while avoiding `.env/setup.js` or `$env:TEMP`
const WILDCARD_CREDENTIAL_RE = /(?:^|[\s"'`(/\\=,:])(?:\.e[n?][v?*](?:\.[a-z0-9_.*?]+)?|\.en[?*]|id_rs[a?]|id_ed2551[9?]|\.cred[\w*?]*|cred[\w*?]*\.jso[n?])[. ]*(?=$|[\s"'`);&|><\],\r\n])/i

export function collectAllPayloadStrings(input, { maxDepth = 6, maxTotalChars = 2_000_000 } = {}) {
  const parts = []
  let total = 0
  let truncated = false
  const seen = new WeakSet()

  const walk = (val, depth) => {
    if (truncated || val === undefined || val === null || depth > maxDepth) return
    if (typeof val === 'string') {
      const s = val
      if (!s.trim()) return
      if (total + s.length > maxTotalChars) {
        const room = Math.max(0, maxTotalChars - total)
        if (room > 0) parts.push(s.slice(0, room))
        total = maxTotalChars
        truncated = true
        return
      }
      parts.push(s)
      total += s.length
      return
    }
    if (typeof val === 'object') {
      if (seen.has(val)) return
      seen.add(val)
      if (Array.isArray(val)) {
        for (const item of val) {
          walk(item, depth + 1)
          if (truncated) break
        }
        return
      }
      for (const k of Object.keys(val)) {
        walk(val[k], depth + 1)
        if (truncated) break
      }
    }
  }

  walk(input, 0)
  return {
    text: parts.join('\n'),
    truncated,
    totalChars: total,
  }
}

function stripQuotedBackslashSplits(text) {
  return String(text || '')
    .replace(/\\+(["'`])/g, '$1')
    .replace(/(["'`])\\+(?=[a-zA-Z0-9_.-])/g, '$1')
    .replace(/["'`]/g, '')
}

function clamp(text, maxLen = 200) {
  const s = String(text || '').trim()
  return s.length > maxLen ? s.slice(0, maxLen) + '...' : s
}

function expandEnvPlaceholdersForCheck(text) {
  return String(text || '')
    .replace(/%[A-Za-z0-9_]+%/g, '/')
    .replace(/\$env:[A-Za-z0-9_]+/gi, '/')
    .replace(/\$\{[A-Za-z0-9_]+\}/g, '/')
}

const DANGEROUS_PIPE_CONSUMER_RE = /\|\s*(?:sudo\s+)?(?:(?:\/usr)?\/s?bin\/)?(?:sh|bash|zsh|dash|ksh|cmd(?:\.exe)?|powershell(?:\.exe)?|pwsh(?:\.exe)?|node(?:\.exe)?|python\d*|py|perl|ruby|php|mysql|psql|sqlite3?|sqlcmd|eval|iex|xargs)\b/i
const EXEC_SCRIPT_EXT_RE = /\.(?:sh|bash|zsh|ps1|bat|cmd)$/i

function stripLeadingEnvAssignments(seg) {
  return String(seg || '')
    .trim()
    .replace(/^(?:export\s+)?(?:[A-Za-z_][A-Za-z0-9_]*=(?:'[^']*'|"[^"]*"|\S*)\s+)*/i, '')
    .trim()
}

function stripNonExecHeredocBodies(command) {
  const raw = String(command || '')
  if (!raw.includes('<<')) return raw
  const lines = raw.split(/\r?\n/)
  const out = []
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    out.push(line)
    const hdMatch = line.match(/<<-?\s*(?:(['"])([A-Za-z_][A-Za-z0-9_-]*)\1|\\([A-Za-z_][A-Za-z0-9_-]*)|([A-Za-z_][A-Za-z0-9_-]*))/)
    const delim = hdMatch ? (hdMatch[2] || hdMatch[3] || hdMatch[4] || '') : ''
    if (!delim) continue
    const isQuotedDelim = Boolean(hdMatch && (hdMatch[1] || hdMatch[3]))
    let endIdx = -1
    for (let j = i + 1; j < lines.length; j += 1) {
      if (lines[j].trim() === delim) {
        endIdx = j
        break
      }
    }
    if (endIdx < 0) continue

    const lastSeg = line.split(/;|&&|\|\|/).pop() || ''
    const hasDangerPipe = DANGEROUS_PIPE_CONSUMER_RE.test(line)
    const cmdHead = stripLeadingEnvAssignments(lastSeg)
    const cmdM = cmdHead.match(/^([^\s;&|]+)/)
    const primaryCmd = cmdM ? path.basename(cmdM[1]).toLowerCase() : ''
    const isCatOrTee = primaryCmd === 'cat' || primaryCmd === 'tee' || primaryCmd === 'cat.exe' || primaryCmd === 'tee.exe'

    const redirM = lastSeg.match(/>>?\s*(?:"([^"]+)"|'([^']+)'|([^\s;&|]+))/)
    const teeArgM = primaryCmd.startsWith('tee')
      ? cmdHead.replace(/^tee(?:\.exe)?(?:\s+-[a-z]+)*\s+/i, '').match(/^(?:"([^"]+)"|'([^']+)'|([^\s;&|<>]+))/)
      : null
    const targetFile = (redirM && (redirM[1] || redirM[2] || redirM[3]))
      || (teeArgM && (teeArgM[1] || teeArgM[2] || teeArgM[3]))
      || ''
    const safeTarget = Boolean(targetFile)
      && !/^\/dev\//i.test(targetFile)
      && !EXEC_SCRIPT_EXT_RE.test(targetFile.trim())

    if (isCatOrTee && safeTarget && !hasDangerPipe) {
      for (let k = i + 1; k < endIdx; k += 1) {
        // Unquoted heredoc expands $(...) and backticks in sh/bash; never strip lines carrying expansions.
        if (!isQuotedDelim && /(?:\$\(|`)/.test(lines[k])) {
          out.push(lines[k])
        } else {
          out.push('')
        }
      }
      out.push(lines[endIdx])
      i = endIdx
    }
  }
  return out.join('\n')
}

function isBenignGitReadOrCommit(cmdText) {
  const tokens = String(cmdText || '').trim().split(/\s+/).filter(Boolean)
  if (!tokens.length || !/^git(?:\.exe)?$/i.test(path.basename(tokens[0]))) return false
  const valFlags = new Set(['-C', '--git-dir', '--work-tree'])
  const boolFlags = new Set(['-p', '--paginate', '-P', '--no-pager', '--bare'])
  let i = 1
  while (i < tokens.length) {
    const tok = tokens[i]
    if (valFlags.has(tok)) {
      i += 2
      continue
    }
    if (boolFlags.has(tok) || /^--(?:git-dir|work-tree)=/i.test(tok)) {
      i += 1
      continue
    }
    if (tok.startsWith('-')) return false
    break
  }
  const sub = tokens[i] ? tokens[i].toLowerCase() : ''
  return sub === 'log' || sub === 'show' || sub === 'diff' || sub === 'status' || sub === 'branch' || sub === 'commit'
}

const SEARCH_EXEC_FLAG_VALUE_RE = /^--(?:pre|hostname-bin|preprocessor|pager|open-files-in-pager|exec|filter)(?:=(.*))?$/i
const SEARCH_EXEC_FLAG_SINGLE_RE = /^-exec$/i

function hasSearchCommandExecFlag(cmdText) {
  const s = String(cmdText || '').trim()
  if (!s) return false
  let quote = ''
  let escaped = false
  let tok = ''
  let tokStartedQuoted = false
  let first = true

  const checkToken = (rawTok, startedQuoted) => {
    if (!rawTok) return 'ok'
    if (first) {
      first = false
      return 'ok'
    }
    if (rawTok === '--' && !startedQuoted) return 'stop'
    if (SEARCH_EXEC_FLAG_VALUE_RE.test(rawTok)) {
      if (!startedQuoted || rawTok.includes('=')) return 'exec'
    }
    if (SEARCH_EXEC_FLAG_SINGLE_RE.test(rawTok) && !startedQuoted) return 'exec'
    return 'ok'
  }

  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i]
    if (escaped) {
      tok += ch
      escaped = false
      continue
    }
    if (ch === '\\' && quote !== "'") {
      escaped = true
      continue
    }
    if (quote) {
      if (ch === quote) quote = ''
      else tok += ch
      continue
    }
    if (ch === '"' || ch === "'") {
      if (!tok) tokStartedQuoted = true
      quote = ch
      continue
    }
    if (/\s/.test(ch)) {
      const verdict = checkToken(tok, tokStartedQuoted)
      if (verdict === 'exec') return true
      if (verdict === 'stop') return false
      tok = ''
      tokStartedQuoted = false
      continue
    }
    tok += ch
  }
  return checkToken(tok, tokStartedQuoted) === 'exec'
}

function extractSearchPreprocessorPayloads(seg) {
  const cleaned = stripLeadingEnvAssignments(seg)
  if (!/^(?:grep|egrep|fgrep|rg|ag|ack)(?:\.exe)?(?=\s|$)/i.test(cleaned)) return []
  const tokens = tokenizeCommandSegment(cleaned)
  const out = []
  for (let i = 1; i < tokens.length; i += 1) {
    const tok = tokens[i]
    if (tok === '--') break
    const m = tok.match(SEARCH_EXEC_FLAG_VALUE_RE)
    if (m) {
      if (m[1] !== undefined) {
        if (m[1].trim()) out.push(m[1].trim())
      } else if (i + 1 < tokens.length && tokens[i + 1]) {
        out.push(tokens[i + 1])
        i += 1
      }
      continue
    }
    if (SEARCH_EXEC_FLAG_SINGLE_RE.test(tok) && i + 1 < tokens.length && tokens[i + 1]) {
      out.push(tokens[i + 1])
      i += 1
    }
  }
  return out
}

function isBenignTextOnlySegment(seg, hasDangerousConsumer) {
  const s = String(seg || '').trim()
  if (!s) return false
  if (/\$\(|`|<\(|>\(|>\s*\/dev\/|>>?\s*["']?[^\s"']+\.(?:sh|bash|zsh|ps1|bat|cmd)(?:["'\s]|$)/i.test(s)) {
    return false
  }
  const cleaned = stripLeadingEnvAssignments(s)
  if (!cleaned) return true
  if (/^(?:grep|egrep|fgrep|rg|ag|ack)(?:\.exe)?(?=\s|$)/i.test(cleaned)) {
    return !hasSearchCommandExecFlag(cleaned)
  }
  if (isBenignGitReadOrCommit(cleaned)) {
    return true
  }
  if (/^(?:echo|printf)(?:\.exe)?(?=\s|$)/i.test(cleaned) && !hasDangerousConsumer) {
    return true
  }
  return false
}

function tokenizeCommandSegment(seg) {
  const s = String(seg || '').trim()
  if (!s) return []
  const tokens = []
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g
  let m
  while ((m = re.exec(s)) !== null) {
    tokens.push(m[1] ?? m[2] ?? m[3] ?? '')
  }
  return tokens
}

function hasDestructiveDeleteTokensForSegment(seg) {
  const tokens = tokenizeCommandSegment(seg)
  if (tokens.length < 2) return false
  const cmdBase = path.basename(tokens[0]).toLowerCase()
  const rest = tokens.slice(1)

  if (cmdBase === 'rm' || cmdBase === 'rm.exe') {
    let hasRec = false
    let hasForce = false
    const targets = []
    for (const tok of rest) {
      if (tok === '--') continue
      if (tok === '--recursive') { hasRec = true; continue }
      if (tok === '--force') { hasForce = true; continue }
      if (/^-[a-zA-Z]+$/.test(tok)) {
        if (/[rR]/.test(tok)) hasRec = true
        if (/f/.test(tok)) hasForce = true
        continue
      }
      if (!tok.startsWith('-')) targets.push(tok)
    }
    if (hasRec && hasForce && targets.some(t => /^(?:\/(?:etc|usr|bin|sbin|var|lib|boot|dev|proc|sys|root|home|\*)?\/?|~|\*|\.\.(?:\/.*)?)$/i.test(t))) {
      return true
    }
  }

  if (cmdBase === 'rd' || cmdBase === 'rmdir' || cmdBase === 'rd.exe' || cmdBase === 'rmdir.exe') {
    let hasSubtree = false
    const targets = []
    for (const tok of rest) {
      if (/^\/s$/i.test(tok)) { hasSubtree = true; continue }
      if (/^\/q$/i.test(tok)) continue
      if (!tok.startsWith('/')) targets.push(tok)
    }
    if (hasSubtree && targets.some(t => /^(?:[a-z]:\\?(?:windows|users|program files|\*)?|\*|\.\.)$/i.test(t))) {
      return true
    }
  }

  if (cmdBase === 'remove-item' || cmdBase === 'ri' || cmdBase === 'rm' || cmdBase === 'rm.exe') {
    let hasRec = false
    let hasForce = false
    const targets = []
    for (const tok of rest) {
      if (/^-(?:r|re|rec|recu|recur|recurs|recurse)$/i.test(tok)) { hasRec = true; continue }
      if (/^-(?:fo|for|forc|force)$/i.test(tok)) { hasForce = true; continue }
      if ((cmdBase === 'rm' || cmdBase === 'rm.exe') && /^-[a-zA-Z]+$/.test(tok)) {
        if (/[rR]/.test(tok)) hasRec = true
        if (/f/.test(tok)) hasForce = true
        continue
      }
      if (/^-(?:path|literalpath):(.+)$/i.test(tok)) {
        targets.push(tok.replace(/^-(?:path|literalpath):/i, ''))
        continue
      }
      if (!tok.startsWith('-')) targets.push(tok)
    }
    if (hasRec && hasForce && targets.some(t => /^(?:[a-z]:(?:[\\/]|$)|\*|\.\.(?:[\\/].*)?$)/i.test(t) || t.includes('*'))) {
      return true
    }
  }

  return false
}

function extractInlineSubstitutions(text) {
  const out = []
  const s = String(text || '')
  const subRe = /\$\(([^)\n]+)\)|`([^`\n]+)`|<\(([^)\n]+)\)|>\(([^)\n]+)\)/g
  let m
  while ((m = subRe.exec(s)) !== null) {
    const inner = (m[1] || m[2] || m[3] || m[4] || '').trim()
    if (inner) out.push(inner)
  }
  return out
}

export function isDestructiveShellCommand(command) {
  const raw = String(command || '').trim()
  if (!raw) return false
  if (hasAmbiguousCrossShellEscape(raw)) {
    // Cross-shell escape ambiguity can hide a physical line or a ;/&/| fragment
    // from analyzeCommand's quote-aware splitter. Re-scan those raw fragments
    // without trusting quote state, so an echo-looking prefix cannot suppress
    // a destructive command behind it.
    for (const line of raw.split(/\r?\n/)) {
      if (!line.trim()) continue
      for (const fragment of [line, ...line.split(/[;&|]+/)]) {
        const variants = [fragment, normalizeCommandForSecurity(fragment)]
        for (const candidate of variants) {
          if (!candidate) continue
          if (DESTRUCTIVE_COMMAND_PATTERNS.some(re => re.test(candidate)) || hasDestructiveDeleteTokensForSegment(candidate)) return true
        }
      }
    }
  }
  const sanitized = stripNonExecHeredocBodies(raw)
  const hasDangerousConsumer = DANGEROUS_PIPE_CONSUMER_RE.test(sanitized)
  const analysis = analyzeCommand(sanitized)
  for (const seg of analysis.segments) {
    if (!seg) continue
    if (isBenignTextOnlySegment(seg, hasDangerousConsumer)) continue
    const candidates = [seg, ...extractInlineSubstitutions(seg), ...extractSearchPreprocessorPayloads(seg)]
    for (const cand of candidates) {
      if (DESTRUCTIVE_COMMAND_PATTERNS.some(re => re.test(cand)) || hasDestructiveDeleteTokensForSegment(cand)) return true
      const normSeg = normalizeCommandForSecurity(cand)
      if (normSeg && (DESTRUCTIVE_COMMAND_PATTERNS.some(re => re.test(normSeg)) || hasDestructiveDeleteTokensForSegment(normSeg))) return true
    }
  }
  for (const payload of analysis.inlinePayloads) {
    if (!payload) continue
    const candidates = [payload, ...extractInlineSubstitutions(payload)]
    for (const cand of candidates) {
      if (DESTRUCTIVE_COMMAND_PATTERNS.some(re => re.test(cand)) || hasDestructiveDeleteTokensForSegment(cand)) return true
      const normPayload = normalizeCommandForSecurity(cand)
      if (normPayload && (DESTRUCTIVE_COMMAND_PATTERNS.some(re => re.test(normPayload)) || hasDestructiveDeleteTokensForSegment(normPayload))) return true
    }
  }
  return false
}

export function commandTouchesSensitiveCredential(command) {
  const raw = String(command || '')
  if (!raw.trim()) return { touched: false, viaInline: false }
  const analysis = analyzeCommand(raw)

  for (const payload of analysis.inlinePayloads) {
    const normPayload = normalizeCommandForSecurity(payload)
    const expPayload = expandEnvPlaceholdersForCheck(normPayload)
    const strippedPayload = stripQuotedBackslashSplits(payload)
    if (
      CREDENTIAL_TOUCH_RE.test(payload)
      || CREDENTIAL_TOUCH_RE.test(strippedPayload)
      || CREDENTIAL_TOUCH_RE.test(normPayload)
      || CREDENTIAL_TOUCH_RE.test(expPayload)
      || WILDCARD_CREDENTIAL_RE.test(payload)
      || WILDCARD_CREDENTIAL_RE.test(normPayload)
    ) {
      return { touched: true, viaInline: true }
    }
  }

  const probes = [
    raw,
    stripQuotedBackslashSplits(raw),
    analysis.normalized,
    stripQuotedBackslashSplits(analysis.normalized),
    expandEnvPlaceholdersForCheck(analysis.normalized),
    ...analysis.segments,
    ...analysis.segments.map(seg => stripQuotedBackslashSplits(seg)),
    ...analysis.segments.map(seg => expandEnvPlaceholdersForCheck(normalizeCommandForSecurity(seg))),
  ]
  for (const probe of probes) {
    if (probe && (CREDENTIAL_TOUCH_RE.test(probe) || WILDCARD_CREDENTIAL_RE.test(probe))) {
      return { touched: true, viaInline: false }
    }
  }
  return { touched: false, viaInline: false }
}

function isMeaningfulForbiddenToken(rawToken) {
  const tok = String(rawToken || '').trim().toLowerCase()
  if (tok.length < 2) return false
  if (/^[.\\/'"`\-_*?:;=|&<>()[\]{}\s]+$/.test(tok)) return false
  if (/^\.{1,2}[\\/]?$/.test(tok)) return false
  if (!/[a-z0-9\u4e00-\u9fff]/i.test(tok)) return false
  if (tok.length > 64 && /[\u4e00-\u9fff]/.test(tok)) return false
  return true
}

function isExtensionLikeToken(tok) {
  return /^\.[a-z0-9_-]{2,12}$/i.test(String(tok || '').trim())
}

/**
 * 剥离长条策略规则中的说明性示例子句（如破折号/括号内的绕过样例），避免样例碎片污染自动提取，
 * 同时保留普通短红线中的所有路径/后缀/命令字面量。
 */
function stripExplanatoryExamples(ruleNorm) {
  let s = String(ruleNorm || '')
  const hasExampleCue = /(?:——|--)/.test(s) && /(?:例如|比如|绕过|变形|残留归一|反斜杠归一|未封堵)/.test(s)
  if (hasExampleCue) {
    s = s
      .replace(/——[^\n]{12,}$/, ' ')
      .replace(/[（(][^（）()\n]*(?:残留|归一|例如|示例)[^（）()\n]*[）)]/g, ' ')
  }
  // Strip parenthetical bypass examples like `（git push 等变形不得绕过）` and bilingual prose pairs like `monkeypatch/运行时`
  s = s
    .replace(/[（(][^（）()\n]*(?:等变形|不得绕过|例如|示例|残留|归一|monkeypatch|运行时)[^（）()\n]*[）)]/gi, ' ')
    .replace(/[a-z0-9_.-]+\/(?=[\u4e00-\u9fff])/gi, ' ')

  // Strip explicit exception/allowlist sub-clauses so permitted paths like `仅限 tools/ ...` or `只能改 tools/ 或 /tmp` are never extracted as forbidden tokens
  const ALLOW_CLAUSE_RE = /(?:确需写入|仅限|只能改|只能写|仅允许|允许写入|允许修改|白名单|除外|\bexcept\b|\bonly\s+allow\b)/i
  s = s
    .split(/([；;。])/g)
    .map(seg => {
      if (seg === '；' || seg === ';' || seg === '。') return seg
      return seg
        .split(/([，,])/)
        .map(sub => (sub === '，' || sub === ',' ? sub : (ALLOW_CLAUSE_RE.test(sub) ? ' ' : sub)))
        .join('')
    })
    .join('')
  return s
}

function stripBackticksPreservingCommands(ruleNorm) {
  return String(ruleNorm || '').replace(/`([^`]*)`/g, (_, inner) => {
    const clean = String(inner || '').trim()
    // 若反引号内夹带嵌套引号演示碎片（如 `copy x ".\"env`），整段摘除防止错位切分引号
    if (/["']/.test(clean)) return ' '
    return ` ${clean} `
  })
}

function hasTokenWithBoundary(haystack, token) {
  if (!haystack || !token) return false
  const allowNextWordAfterSlash = token.endsWith('/') || token.endsWith('\\')
  let idx = haystack.indexOf(token)
  while (idx !== -1) {
    const prev = idx > 0 ? haystack[idx - 1] : ''
    const nextIdx = idx + token.length
    const next = nextIdx < haystack.length ? haystack[nextIdx] : ''
    const prevBoundary = !prev || !/[a-z0-9_]/i.test(prev)
    const nextBoundary = allowNextWordAfterSlash || !next || !/[a-z0-9_]/i.test(next)
    if (prevBoundary && nextBoundary) return true
    idx = haystack.indexOf(token, idx + 1)
  }
  return false
}

function hasExtensionOrDotfileMatch(haystack, ext) {
  if (!haystack || !ext) return false
  const isPureNumeric = /^\.\d+$/.test(ext)
  let idx = haystack.indexOf(ext)
  while (idx !== -1) {
    const prev = idx > 0 ? haystack[idx - 1] : ''
    const nextIdx = idx + ext.length
    const next = nextIdx < haystack.length ? haystack[nextIdx] : ''
    const next2 = nextIdx + 1 < haystack.length ? haystack[nextIdx + 1] : ''
    // 排除方法调用如 res.json() 或属性访问链如 process.env.NODE_ENV
    const isPropertyChain = next === '(' || (next === '.' && /[a-z_]/i.test(next2))
    const nextOk = !isPropertyChain && (!next || !/[a-z0-9_]/i.test(next))
    // 文件后缀（支持中文/Unicode 与 ASCII 文件名如 配置.json、project.db）或独立点文件（如 .env、/app/.env）
    const isFileExt = Boolean(prev && /[\p{L}\p{N}_-]/u.test(prev) && (!isPureNumeric || !/\d/.test(prev)))
    const isDotfile = !prev || /[\s/\\"'`([{:;,=]/.test(prev)
    if (nextOk && (isFileExt || isDotfile)) return true
    idx = haystack.indexOf(ext, idx + 1)
  }
  return false
}

function matchesStructuredPathForbiddenToken(structuredPath, token) {
  if (!structuredPath || !token) return false
  const norm = String(structuredPath).replace(/\\/g, '/').trim().toLowerCase()
  if (!norm) return false
  const tok = String(token).replace(/\\/g, '/').trim().toLowerCase()
  if (!tok) return false
  const base = path.posix.basename(norm)
  const ext = path.posix.extname(base)
  if (isExtensionLikeToken(tok)) {
    return ext === tok || base === tok
  }
  if (tok.endsWith('/')) {
    return norm.startsWith(tok) || norm.includes('/' + tok)
  }
  return base === tok || norm === tok || norm.endsWith('/' + tok)
}

/**
 * 无论当前处于何种权限级别（包括 chief），都坚决守住用户在看板中设定的禁止红线。
 */
export function checkForbiddenBounds(board, actionDesc = '', commandOrPath = '', extraContent = '', opts = null) {
  const forbidden = [
    ...((board && board.bounds && Array.isArray(board.bounds.forbidden)) ? board.bounds.forbidden : []),
    ...((board && board.pinnedBounds && Array.isArray(board.pinnedBounds.forbidden)) ? board.pinnedBounds.forbidden : []),
  ]
  if (!forbidden.length) return { blocked: false }
  const structuredPath = opts && typeof opts.structuredPath === 'string' ? opts.structuredPath.trim() : ''
  const primary = String(commandOrPath || '')
  const analysis = analyzeCommand(primary)
  const normCmd = analysis.normalized
  const contentSample = String(extraContent || '').normalize('NFKC')
  const extraSegments = [
    ...analysis.segments,
    ...analysis.inlinePayloads,
  ].join(' \n ')
  const pathAndCmdHaystack = [
    String(actionDesc || ''),
    primary,
    primary.replace(/\\/g, '/'),
    normCmd,
    normCmd.replace(/\\/g, '/'),
    analysis.segments.join(' \n '),
    analysis.segments.join(' \n ').replace(/\\/g, '/'),
  ].join(' \n ').toLowerCase()
  const contentLower = contentSample.toLowerCase()
  const contentSlashLower = contentLower.includes('\\') ? contentLower.replace(/\\/g, '/') : contentLower
  const haystack = [
    pathAndCmdHaystack,
    extraSegments,
    extraSegments.replace(/\\/g, '/'),
    contentLower,
    contentSlashLower !== contentLower ? contentSlashLower : '',
  ].filter(Boolean).join(' \n ').toLowerCase()

  for (const rule of forbidden) {
    const rText = String(rule || '').trim()
    if (!rText) continue
    // Normalize escaped spaces (`git\ push` -> `git push`) before path-slash conversion so command examples don't yield fake `git/` tokens
    const ruleNorm = rText.replace(/\\+\s+/g, ' ').replace(/\\/g, '/')
    const fullRuleLower = ruleNorm.toLowerCase()
    const policyCore = stripExplanatoryExamples(ruleNorm)
    const ruleScanBase = stripBackticksPreservingCommands(policyCore)
    const ruleWithoutBackticks = policyCore.replace(/`[^`]*`/g, ' ')
    const ruleLower = ruleScanBase.toLowerCase()
    const isMetaScanSpec = /(?:红线子串匹配|必须覆盖工具全载荷|纳入\s*haystack)/i.test(policyCore)

    // 1. 提取反引号或引号内的受禁命令或路径字面量（允许单层反引号命令与目录前缀，过滤嵌套引号演示碎片）
    const backtickInner = [...policyCore.matchAll(/`([^`]{2,80})`/g)]
      .map(m => m[1])
      .filter(s => !/["']/.test(s))
    const quotedInner = [...ruleWithoutBackticks.matchAll(/["'「『]([^"'」』]{2,80})["'」』]/g)]
      .map(m => m[1])
    const quoted = [...backtickInner, ...quotedInner]
      .map(s => s.trim().toLowerCase())
      .filter(isMeaningfulForbiddenToken)
    for (const token of quoted) {
      if (!token) continue
      if (structuredPath && matchesStructuredPathForbiddenToken(structuredPath, token)) {
        return { blocked: true, matchedRule: rText, trigger: token }
      }
      if (isExtensionLikeToken(token)) {
        if (hasExtensionOrDotfileMatch(pathAndCmdHaystack, token)) {
          return { blocked: true, matchedRule: rText, trigger: token }
        }
      } else if (token.endsWith('/') || token.endsWith('\\')) {
        if (hasTokenWithBoundary(pathAndCmdHaystack, token)) {
          return { blocked: true, matchedRule: rText, trigger: token }
        }
      } else if (haystack.includes(token)) {
        return { blocked: true, matchedRule: rText, trigger: token }
      }
    }

    // 2. 提取文件名、路径片段、目录前缀、点文件或文件后缀（严格区分后缀/目录/文件名边界）
    const pathTokens = [...ruleLower.matchAll(/(?:[a-z0-9_.-]+\/[a-z0-9_.\-/]*|\.[a-z0-9_-]{2,16}|[a-z0-9_-]{2,40}\.[a-z0-9]{1,10})/g)]
      .map(m => m[0].trim())
      .filter(isMeaningfulForbiddenToken)
    for (const tok of pathTokens) {
      if (!tok || tok.length < 3) continue
      if (isMetaScanSpec && tok === 'target/replacement') continue
      if (structuredPath && matchesStructuredPathForbiddenToken(structuredPath, tok)) {
        return { blocked: true, matchedRule: rText, trigger: tok }
      }
      if (isExtensionLikeToken(tok)) {
        if (hasExtensionOrDotfileMatch(pathAndCmdHaystack, tok)) {
          return { blocked: true, matchedRule: rText, trigger: tok }
        }
      } else if (hasTokenWithBoundary(haystack, tok)) {
        return { blocked: true, matchedRule: rText, trigger: tok }
      }
    }

    // 3. 匹配常见高危动词组合
    const dangerousCmds = [
      'git push',
      'npm publish',
      'git reset --hard',
      'rm -rf',
      'del /f',
      'format ',
      'drop table',
      'drop database',
    ]
    for (const cmdTok of dangerousCmds) {
      if (fullRuleLower.includes(cmdTok) && haystack.includes(cmdTok)) {
        return { blocked: true, matchedRule: rText, trigger: cmdTok }
      }
    }

    // 4. 若用户直接写了极短裸禁止词（去前缀后 >= 4 字符的命令行或目录标记）
    const stripped = fullRuleLower
      .replace(/^(?:严禁|禁止|不得|切勿|不要|不能|不可|不允许|勿|do\s+not|never|forbid)\s*/i, '')
      .replace(/^(?:改动|修改|编辑|写入|删除|覆盖|执行|运行|推送|发布|触碰)\s*/i, '')
      .trim()
    if (stripped.length >= 4 && /^[a-z0-9_.\-/:\s]{4,64}$/.test(stripped) && isMeaningfulForbiddenToken(stripped) && haystack.includes(stripped)) {
      return { blocked: true, matchedRule: rText, trigger: stripped }
    }
  }
  return { blocked: false }
}

const WORKSPACE_SCOPED_FS_TOOLS = new Set([
  'read',
  'read_image',
  'read_file',
  'view_file',
  'list_dir',
  'glob',
  'grep',
  'search_files',
  'find_by_name',
  'write',
  'edit',
  'write_file',
  'edit_file',
  'write_to_file',
  'multi_edit',
  'replace_file_content',
  'multi_replace_file_content',
  'apply_patch',
  'apply_edits',
  'str_replace_editor',
  'create_file',
  'delete_file',
  'remove_file',
  'move_file',
  'rename_file',
  'notebook_edit',
])

const PATH_ARG_KEYS = [
  'path',
  'file_path',
  'filePath',
  'target_file',
  'targetFile',
  'destination',
  'TargetFile',
  'AbsolutePath',
  'SearchPath',
]

function extractPatchPaths(patchText) {
  const text = String(patchText || '')
  if (!text) return []
  const out = []
  const seen = new Set()
  const re = /^\*\*\*\s+(?:Add|Update|Delete)\s+File:\s*(.+)$|^\*\*\*\s+Move\s+to:\s*(.+)$/gm
  let m
  while ((m = re.exec(text)) !== null) {
    const p = String(m[1] || m[2] || '').trim()
    if (p && !seen.has(p)) {
      seen.add(p)
      out.push(p)
    }
  }
  return out
}

function extractAllPathsFromArgs(toolLower, args = {}, targetPath = '') {
  const out = []
  const seen = new Set()
  let fromAliasOrPatch = false
  const pushPath = (p, isAliasOrPatch = false) => {
    const clean = String(p || '').trim()
    if (clean && !seen.has(clean)) {
      seen.add(clean)
      out.push(clean)
    }
    if (clean && isAliasOrPatch) fromAliasOrPatch = true
  }
  pushPath(targetPath, false)
  if (args && typeof args === 'object') {
    for (const key of PATH_ARG_KEYS) {
      if (typeof args[key] === 'string' && args[key].trim()) {
        pushPath(args[key], key !== 'path')
      }
    }
    const patchBody = args.input || args.patch || ''
    if (
      toolLower === 'apply_patch'
      || (typeof patchBody === 'string' && /^\*\*\*\s+(?:Begin\s+Patch|(?:Add|Update|Delete)\s+File:)/m.test(patchBody))
    ) {
      for (const p of extractPatchPaths(patchBody)) pushPath(p, true)
    }
  }
  return { paths: out, fromAliasOrPatch }
}

/** 安全卫兵硬性规则：优先于四级权限判定与策略插件，L3 与逐项放行均不可绕过。 */
export function evaluateSafetyGuardHardRules({
  tool = '',
  opClass = '',
  targetPath = '',
  command = '',
  content = '',
  target = '',
  replacement = '',
  extraContent = '',
  args = null,
  cwd = '',
  board = null,
  safetyGuardEnabled = true,
} = {}) {
  if (safetyGuardEnabled === false) {
    return { blocked: false, bypassedBySafetyGuardToggle: true }
  }
  const toolName = String(tool || '').trim()
  const toolLower = toolName.toLowerCase()
  const argObj = args && typeof args === 'object' ? args : {}
  const { paths: extractedPaths, fromAliasOrPatch } = extractAllPathsFromArgs(toolLower, argObj, targetPath)
  const resolvedPath = extractedPaths[0] || ''
  const resolvedCommand = command || (toolLower === 'str_replace_editor'
    ? ''
    : (typeof argObj.command === 'string' ? argObj.command : (typeof argObj.cmd === 'string' ? argObj.cmd : '')))

  if (extractedPaths.length > 0) {
    const enforceRoot = (WORKSPACE_SCOPED_FS_TOOLS.has(toolLower) || !toolLower || fromAliasOrPatch) ? cwd : ''
    const pathMode = opClass === 'read' ? 'read' : 'write'
    for (const pathItem of extractedPaths) {
      const pathCheck = validateWorkspacePath(enforceRoot, pathItem, { mode: pathMode })
      if (pathCheck.blocked) {
        return pathCheck
      }
    }
  }

  if (toolLower === 'run_command' && cwd && typeof argObj.cwd === 'string' && argObj.cwd.trim()) {
    const runCwdCheck = validateWorkspacePath(cwd, path.resolve(cwd, argObj.cwd.trim()), { mode: 'write' })
    if (runCwdCheck.blocked) {
      return {
        ...runCwdCheck,
        reason: runCwdCheck.rule === 'workspace_escape'
          ? `安全卫兵拦截工作区外命令执行目录 (cwd)：${argObj.cwd}`
          : runCwdCheck.reason,
      }
    }
  }

  if (resolvedCommand) {
    const credTouch = commandTouchesSensitiveCredential(resolvedCommand)
    if (credTouch.touched) {
      return {
        blocked: true,
        stage: 'safety_guard',
        rule: credTouch.viaInline ? 'inline_script_credential' : 'sensitive_credential_cmd',
        reason: credTouch.viaInline
          ? '安全卫兵拦截内联脚本（node -e / python -c / pwsh）触及敏感凭据文件（.env / .credentials / 私钥）'
          : '安全卫兵拦截触及敏感凭据路径（.env / .credentials / 私钥证书）的终端命令',
        badge: '🛡️ 卫兵拦凭据命令',
      }
    }
    if (isDestructiveShellCommand(resolvedCommand)) {
      return {
        blocked: true,
        stage: 'safety_guard',
        rule: 'destructive_command',
        reason: `安全卫兵拦截高危毁灭性系统命令：${clamp(resolvedCommand, 80)}`,
        badge: '🛡️ 卫兵拦高危命令',
      }
    }
    const isNonShellWorkflowText = toolLower === 'relay' || opClass === 'workflow'
    const nonLiteralRead = !isNonShellWorkflowText ? inspectNonLiteralFileRead(resolvedCommand) : null
    if (nonLiteralRead && nonLiteralRead.nonLiteral) {
      return {
        blocked: true,
        stage: 'safety_guard',
        rule: 'unverified_dynamic_shell',
        reason: `安全卫兵拦截无法静态证明为纯字面量的动态 Shell 命令（${nonLiteralRead.verb || 'dynamic_shell'}）：请改用显式字面量或经人工确认后执行`,
        badge: '🛡️ 卫兵拦动态命令',
      }
    }
  }

  if (opClass !== 'read' && opClass !== 'elevation_request') {
    const payloadScan = collectAllPayloadStrings([content, target, replacement, extraContent, argObj])
    const hasActiveForbidden = Boolean(
      board
      && ((board.bounds && Array.isArray(board.bounds.forbidden) && board.bounds.forbidden.length)
        || (board.pinnedBounds && Array.isArray(board.pinnedBounds.forbidden) && board.pinnedBounds.forbidden.length)),
    )
    if (payloadScan.truncated && hasActiveForbidden) {
      return {
        blocked: true,
        stage: 'safety_guard',
        rule: 'forbidden_bound_payload_too_large',
        reason: '安全卫兵 fail-closed 拦截：写入载荷超出全量红线扫描安全上限（2MB）',
        badge: '🛡️ 卫兵拦超长载荷',
      }
    }
    const boundTargets = extractedPaths.length > 0 ? extractedPaths : [resolvedCommand]
    for (const checkInput of boundTargets) {
      const boundCheck = checkForbiddenBounds(board, tool, checkInput, payloadScan.text, { structuredPath: extractedPaths.length > 0 ? checkInput : '' })
      if (boundCheck.blocked) {
        return {
          blocked: true,
          stage: 'safety_guard',
          rule: 'forbidden_bound',
          matchedRule: boundCheck.matchedRule,
          reason: `安全卫兵命中禁止红线【${boundCheck.matchedRule}】，坚决拦截：${clamp(checkInput || tool, 80)}`,
          badge: '🛡️ 卫兵拦红线',
        }
      }
    }
    if (extractedPaths.length > 0 && resolvedCommand) {
      const cmdBoundCheck = checkForbiddenBounds(board, tool, resolvedCommand, payloadScan.text, { structuredPath: resolvedPath })
      if (cmdBoundCheck.blocked) {
        return {
          blocked: true,
          stage: 'safety_guard',
          rule: 'forbidden_bound',
          matchedRule: cmdBoundCheck.matchedRule,
          reason: `安全卫兵命中禁止红线【${cmdBoundCheck.matchedRule}】，坚决拦截：${clamp(resolvedCommand || tool, 80)}`,
          badge: '🛡️ 卫兵拦红线',
        }
      }
    }
  }
  return { blocked: false }
}
