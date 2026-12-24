/**
 * safety/command-analyzer.js
 *
 * Security command normalization, compound pipeline splitting, nested shell
 * unwrapping, and inline script payload extraction for DSH Chief.
 */

export function decodeEncodedPowerShell(command) {
  const decodedParts = []
  const raw = String(command || '')
  const re = /(?:^|\s)[-/](?:e|ec|en|enc|enco|encod|encode|encoded|encodedc|encodedco|encodedcom|encodedcomm|encodedcomma|encodedcomman|encodedcommand)(?:\s+|:\s*)(?:"\s*([A-Za-z0-9+/=]{8,})\s*"|'\s*([A-Za-z0-9+/=]{8,})\s*'|([A-Za-z0-9+/=]{8,}))/gi
  let m
  while ((m = re.exec(raw)) !== null) {
    const b64 = m[1] || m[2] || m[3] || ''
    if (!b64) continue
    try {
      const buf = Buffer.from(b64, 'base64')
      for (const enc of ['utf16le', 'utf8']) {
        const rawTxt = buf.toString(enc)
        if (/[\x00-\x08\x0e-\x1f\ufffd]/.test(rawTxt)) continue
        const txt = rawTxt.trim()
        if (txt.length >= 3 && /^[ -~\t\r\n\u4e00-\u9fff]+$/.test(txt)) {
          decodedParts.push(txt)
        }
      }
    } catch {}
  }
  return decodedParts.join(' ')
}

function extractCanonicalToolSubcommands(text) {
  const extras = []
  const s = String(text || '')
  const gitValFlags = new Set(['-c', '--git-dir', '--work-tree', '--namespace', '--config-env', '--exec-path', '-p', '--paginate'])
  const gitRe = /\bgit(?:\.exe)?\s+([^\n;|&`]+)/gi
  let gm
  while ((gm = gitRe.exec(s)) !== null) {
    const tokens = gm[1].trim().split(/\s+/).filter(Boolean)
    let i = 0
    while (i < tokens.length) {
      const tok = tokens[i]
      if (tok === '-C' || gitValFlags.has(tok)) {
        i += 2
        continue
      }
      if (tok.startsWith('-')) {
        i += 1
        continue
      }
      break
    }
    if (i < tokens.length) {
      const rest = tokens.slice(i).join(' ')
      extras.push(`git ${tokens[i]}`, `git ${rest}`)
    }
  }
  const npmRe = /\bnpm(?:\.cmd|\.exe)?\s+([^\n;|&`]+)/gi
  let nm
  while ((nm = npmRe.exec(s)) !== null) {
    const tokens = nm[1].trim().split(/\s+/).filter(Boolean)
    let i = 0
    while (i < tokens.length && tokens[i].startsWith('-')) {
      i += (tokens[i] === '--registry' || tokens[i] === '--tag' || tokens[i] === '--prefix') ? 2 : 1
    }
    if (i < tokens.length) {
      extras.push(`npm ${tokens.slice(i).join(' ')}`)
    }
  }
  return extras.join(' ')
}

function foldCharLiterals(text) {
  return String(text || '').replace(/\[char\]\s*(?:0x([0-9a-f]+)|(\d+))/gi, (full, hexStr, decStr) => {
    const code = hexStr ? parseInt(hexStr, 16) : Number(decStr)
    if (!Number.isInteger(code) || code < 32 || code > 126) return full
    return `'${String.fromCharCode(code)}'`
  })
}

function unquoteSimpleArg(raw) {
  const t = String(raw || '').trim()
  return t.replace(/^(['"`])([\s\S]*)\1$/, '$2')
}

function foldConcatOperators(text, { collapseBarePlus = true } = {}) {
  let cur = foldCharLiterals(String(text || ''))
  for (let k = 0; k < 8; k += 1) {
    let next = cur
      .replace(/(['"`])([^'"`\r\n]*)\1\s*\+\s*(['"`])([^'"`\r\n]*)\3/g, '$1$2$4$3')
      .replace(/(['"`])([^'"`\r\n]*)\1\s*\+\s*([A-Za-z0-9_.\-/\\]+)/g, '$2$3')
      .replace(/([A-Za-z0-9_.\-/\\]+)\s*\+\s*(['"`])([^'"`\r\n]*)\2/g, '$1$3')
    if (collapseBarePlus) {
      next = next.replace(/([A-Za-z0-9_.\-/\\]+)\s*\+\s*([A-Za-z0-9_.\-/\\]+)/g, '$1$2')
    }
    if (next === cur) break
    cur = next
  }
  return cur
}

function expandStaticCallConstructs(text) {
  const src = foldCharLiterals(String(text || ''))
  const derived = []
  let rewritten = src
  if (src !== String(text || '')) derived.push(src)

  // PowerShell `-f` format operator: ("{0}env" -f ".") or ("{0}{1}" -f ".", "env")
  const psFmtRe = /(['"])([^'"\r\n]{1,160})\1\s*-f\s*([^\r\n;|&)]+(?:\([^\r\n)]*\))?)/gi
  let fm
  while ((fm = psFmtRe.exec(src)) !== null) {
    const template = fm[2]
    const rawArgs = fm[3].split(',').map(part => unquoteSimpleArg(part))
    const expanded = template.replace(/\{(\d+)\}/g, (full, idxStr) => {
      const idx = Number(idxStr)
      return Number.isInteger(idx) && idx >= 0 && idx < rawArgs.length ? rawArgs[idx] : full
    })
    if (expanded && expanded !== template) derived.push(expanded)
  }

  // PowerShell `-join` binary/unary operator: ('.','e','nv' -join '') or (-join ('.','e','nv'))
  const psJoinBinRe = /((?:['"][^'"\r\n]{0,40}['"]\s*,\s*)+['"][^'"\r\n]{0,40}['"])\s*-join\s*['"]([^'"\r\n]{0,8})['"]/gi
  let jm
  while ((jm = psJoinBinRe.exec(src)) !== null) {
    const parts = [...jm[1].matchAll(/['"]([^'"\r\n]{0,40})['"]/g)].map(m => m[1])
    if (parts.length >= 2) derived.push(parts.join(jm[2]))
  }
  const psJoinUnaryRe = /-join\s*\(\s*((?:['"][^'"\r\n]{0,40}['"]\s*,\s*)+['"][^'"\r\n]{0,40}['"])\s*\)/gi
  let jum
  while ((jum = psJoinUnaryRe.exec(src)) !== null) {
    const parts = [...jum[1].matchAll(/['"]([^'"\r\n]{0,40})['"]/g)].map(m => m[1])
    if (parts.length >= 2) derived.push(parts.join(''))
  }

  // .NET [string]::Concat(...) / [System.String]::Concat(...)
  rewritten = rewritten.replace(/\[(?:system\.)?string\]::concat\s*\(([^()\r\n]{1,240})\)/gi, (full, argList) => {
    const parts = argList.split(',').map(p => unquoteSimpleArg(p)).filter(Boolean)
    if (!parts.length) return full
    const joined = parts.join('')
    derived.push(joined)
    return `'${joined}'`
  })

  // .NET [string]::Join(sep, ...)
  rewritten = rewritten.replace(/\[(?:system\.)?string\]::join\s*\(([^()\r\n]{1,240})\)/gi, (full, argList) => {
    const parts = argList.split(',').map(p => unquoteSimpleArg(p))
    if (parts.length < 2) return full
    const joined = parts.slice(1).join(parts[0])
    if (joined) derived.push(joined)
    return joined ? `'${joined}'` : full
  })

  // .NET [Convert]::FromBase64String('...') literal decoding
  rewritten = rewritten.replace(/\[(?:system\.)?convert\]::frombase64string\s*\(\s*['"]([A-Za-z0-9+/=]{4,256})['"]\s*\)/gi, (full, b64) => {
    try {
      const buf = Buffer.from(b64, 'base64')
      for (const enc of ['utf8', 'utf16le']) {
        const txt = buf.toString(enc).trim()
        if (txt.length >= 2 && !/[\x00-\x08\x0e-\x1f\ufffd]/.test(txt) && /^[ -~\t\r\n\u4e00-\u9fff]+$/.test(txt)) {
          derived.push(txt)
          return `'${txt.replace(/'/g, '')}'`
        }
      }
    } catch {}
    return full
  })

  // .NET [IO.Path]::Combine(...) & PowerShell Join-Path
  rewritten = rewritten.replace(/\[(?:system\.)?io\.path\]::combine\s*\(([^()\r\n]{1,240})\)/gi, (full, argList) => {
    const parts = argList.split(',').map(p => unquoteSimpleArg(p)).filter(Boolean)
    if (parts.length < 2) return full
    const combined = parts.join('/')
    derived.push(combined)
    return `'${combined}'`
  })
  const joinPathRe = /\bJoin-Path\b\s+(?:-Path\s+)?([^\s;|&)\r\n]+)\s+(?:-ChildPath\s+)?([^\s;|&)\r\n]+)/gi
  let jpm
  while ((jpm = joinPathRe.exec(src)) !== null) {
    const p1 = unquoteSimpleArg(jpm[1])
    const p2 = unquoteSimpleArg(jpm[2])
    if (p1 && p2) derived.push(`${p1}/${p2}`, `${p1}\\${p2}`)
  }

  if (rewritten !== src) derived.push(rewritten)
  return { derived, rewritten }
}

const PS_DYNAMIC_OP_FLAG_RE = /^(?:-[ci]?(?:replace|split|match|like|notmatch|notlike|contains|in)|-f|-join)$/i
const SAFE_CLI_FLAG_NAME_RE = /^--?[A-Za-z][A-Za-z0-9_.-]*$|^-\d{1,4}$/
const SAFE_LITERAL_PATH_RE = /^(?:~\/|[A-Za-z]:)?[A-Za-z0-9_./\\:@\u4e00-\u9fff-]+$/
const WIN_PERCENT_ENV_RE = /%[A-Za-z_][A-Za-z0-9_]*%/
const PIPE_ENUM_OR_EXPR_RE = /^(?:get-childitem|gci|ls|dir|resolve-path|get-item|gi|where-object)\b|^\s*['"($\[]|\.[A-Za-z_][A-Za-z0-9_]*\s*\(/i
const STATIC_HEAD_WORD_RE = /^(?:~\/|[A-Za-z]:)?[A-Za-z0-9_./\\-]+$/
const PURE_NODE_LOG_RE = /^node(?:\.exe)?\s+(?:-e|-p|--eval|--print)\s+(?:"([^"]+)"|'([^']+)')\s*$/i
const PURE_NODE_CONSOLE_LOG_BODY_RE = /^\s*console\.log\(\s*(?:process\.env\.NODE_ENV|['"][A-Za-z0-9_ .:-]*['"](?:\s*\+\s*['"][A-Za-z0-9_ .:-]*['"])*)\s*\)\s*;?\s*$/
const NODE_CHECKABLE_FILE_RE = /\.(?:js|mjs|cjs)$/i
const URI_SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i

export function hasAmbiguousCrossShellEscape(command) {
  const s = String(command || '')
  for (let i = 0; i < s.length; i += 1) {
    if (s[i] !== '\\') continue
    const next = s[i + 1]
    // PowerShell treats backslash as a literal; POSIX shells treat it as an escape.
    // Any escape-like context can therefore change token/quote/newline boundaries.
    if (next === undefined || /[\s"'`;&|<>()!\\]/.test(next)) return true
  }
  return false
}

function hasWindowsTrailingDotOrSpaceSegment(value) {
  const s = String(value || '').replace(/^[A-Za-z]:/, '').replace(/[\\/]+$/, '')
  if (!s) return false
  for (const seg of s.split(/[\\/]+/)) {
    if (!seg || seg === '.' || seg === '..') continue
    if (/[. ]$/.test(seg)) return true
  }
  return false
}

// Strict positive allowlists (default fail-closed for any unknown command or option).
// Interpreters, package managers, Git and pagers are intentionally absent: even with
// literal argv they can evaluate code, run hooks, or invoke configuration-selected helpers.
const FILE_VIEW_COMMANDS = new Set(['cat', 'gc', 'get-content', 'type', 'head', 'tail', 'wc'])
const FILE_VIEW_FLAGS = new Set([
  '-n', '-c', '-l', '-w', '-m', '-b', '-v',
  '-raw', '-totalcount', '-first', '-last', '-tail', '-head', '-path', '-literalpath', '-encoding',
  '--lines', '--bytes', '--number', '--chars', '--words',
])
const DIR_INFO_COMMANDS = new Set([
  'get-childitem', 'gci', 'ls', 'dir', 'tree', 'stat', 'file', 'pwd', 'whoami', 'date', 'which', 'where',
  'get-item', 'gi', 'test-path', 'get-filehash',
])
const DIR_INFO_FLAGS = new Set([
  '-l', '-a', '-la', '-al', '-lh', '-1', '-r',
  '-force', '-name', '-file', '-directory', '-depth', '-path', '-literalpath', '-recurse',
  '-algorithm', '-pathtype', '-erroraction', '-ea',
  '/a', '/b', '/s', '/w', '/o', '/od', '/o-d', '--all', '--long', '--human-readable',
])
const DIR_ENUM_OPTION_VALUES = new Set([
  'sha256', 'sha1', 'sha384', 'sha512', 'md5',
  'leaf', 'container', 'any',
  'silentlycontinue', 'continue', 'ignore', 'stop', 'inquire',
])
const PS_DISPLAY_PIPE_COMMANDS = new Set([
  'select-object', 'select', 'sort-object', 'sort', 'format-table', 'ft', 'format-list', 'fl',
  'measure-object', 'measure', 'out-string',
])
const PS_DISPLAY_PIPE_FLAGS = new Set([
  '-first', '-last', '-skip', '-unique', '-property', '-descending', '-ascending',
  '-autosize', '-wrap', '-hidetableheaders', '-count', '-sum', '-average', '-maximum', '-minimum',
  '-width', '-stream', '-expandproperty', '-line', '-word', '-character', '-ignorewhitespace', '-casesensitive',
])
const PS_SAFE_PROP_LIST_RE = /^[A-Za-z_][A-Za-z0-9_]*(?:\s*,\s*[A-Za-z_][A-Za-z0-9_]*)*$/
const PS_SAFE_DISPLAY_HEAD_RE = /^(?:select-object|select|sort-object|sort|format-table|ft|format-list|fl|measure-object|measure|out-string)(?:\s|$)/i

function validateSafePsDisplayPipeStage(stage) {
  const trimmed = String(stage || '').trim()
  if (!trimmed || !PS_SAFE_DISPLAY_HEAD_RE.test(trimmed)) return false
  if (/[{}()[\]`$&<>:=;]|-replace|-split|-match|-like|-join|\s-f\s/i.test(trimmed)) return false
  const spIdx = trimmed.search(/\s/)
  const rest = spIdx < 0 ? '' : trimmed.slice(spIdx).trim()
  if (!rest) return true
  let i = 0
  while (i < rest.length) {
    while (i < rest.length && /\s/.test(rest[i])) i += 1
    if (i >= rest.length) break
    let j = i
    while (j < rest.length && !/\s/.test(rest[j])) j += 1
    const tok = rest.slice(i, j)
    if (tok.startsWith('-')) {
      if (!PS_DISPLAY_PIPE_FLAGS.has(tok.toLowerCase())) return false
      i = j
      continue
    }
    if (/^\d{1,6}$/.test(tok)) {
      i = j
      continue
    }
    // Allow comma-separated plain property names (including optional spaces around commas, e.g. `Mode, Length, Name`)
    let propEnd = j
    while (tok.endsWith(',') && propEnd < rest.length) {
      while (propEnd < rest.length && /\s/.test(rest[propEnd])) propEnd += 1
      let nextEnd = propEnd
      while (nextEnd < rest.length && !/\s/.test(rest[nextEnd])) nextEnd += 1
      const nextTok = rest.slice(propEnd, nextEnd)
      if (!nextTok || !/^[A-Za-z_][A-Za-z0-9_]*,?$/.test(nextTok)) return false
      if (!nextTok.endsWith(',')) { propEnd = nextEnd; break }
      propEnd = nextEnd
    }
    const combined = rest.slice(i, propEnd).replace(/\s+/g, '')
    if (!PS_SAFE_PROP_LIST_RE.test(combined)) return false
    i = propEnd
  }
  return true
}

function unwrapSafeStaticShellWrapper(raw) {
  const s = String(raw || '').trim()
  if (!s) return null
  // 1) cmd /c <inner>
  const cmdM = s.match(/^cmd(?:\.exe)?\s+\/c\s+([\s\S]+)$/i)
  if (cmdM && cmdM[1]) {
    const inner = cmdM[1].trim()
    if (inner && inner !== s) return inner
  }
  // 2) powershell/pwsh -NoProfile [-NonInteractive] [-NoLogo] -Command "<inner>"
  const psWrapM = s.match(/^(?:powershell|pwsh)(?:\.exe)?((?:\s+-(?:noprofile|noninteractive|nologo|executionpolicy\s+bypass))*)\s+-(?:c|command)\s+(['"])([\s\S]+)\2\s*$/i)
  if (psWrapM && psWrapM[3]) {
    const quote = psWrapM[2]
    const inner = psWrapM[3].trim()
    // Disallow unescaped nested quotes of the same type or trailing shell chaining
    if (inner && inner !== s && !inner.includes(quote) && !/-(?:e|ec|en|enc|encodedcommand)\b/i.test(psWrapM[1] || '')) {
      return inner
    }
  }
  return null
}
function splitTopLevelStatements(text) {
  const stmts = []
  let cur = ''
  let quote = ''
  let escaped = false
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    const next = i + 1 < text.length ? text[i + 1] : ''
    const prev = i > 0 ? text[i - 1] : ''
    if (escaped) { cur += ch; escaped = false; continue }
    if (ch === '\\' && quote !== '\'') { cur += ch; escaped = true; continue }
    if (quote) { cur += ch; if (ch === quote) quote = ''; continue }
    if (ch === '\'' || ch === '"' || ch === '`') { quote = ch; cur += ch; continue }
    if (ch === '\r' || ch === '\n' || ch === ';') {
      if (cur.trim()) stmts.push(cur.trim())
      cur = ''
      continue
    }
    if ((ch === '&' && next === '&') || (ch === '|' && next === '|')) {
      if (cur.trim()) stmts.push(cur.trim())
      cur = ''
      i += 1
      continue
    }
    if (ch === '&' && prev !== '>' && prev !== '<' && next !== '>') {
      // Single `&` starts a call expression (`& $c`) or background job: preserve inside `cur` so stage inspection sees it
      cur += ch
      continue
    }
    cur += ch
  }
  if (cur.trim()) stmts.push(cur.trim())
  return stmts
}

function splitTopLevelPipesOnly(text) {
  const parts = []
  let cur = ''
  let quote = ''
  let escaped = false
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    const next = i + 1 < text.length ? text[i + 1] : ''
    if (escaped) { cur += ch; escaped = false; continue }
    if (ch === '\\' && quote !== '\'') { cur += ch; escaped = true; continue }
    if (quote) { cur += ch; if (ch === quote) quote = ''; continue }
    if (ch === '\'' || ch === '"' || ch === '`') { quote = ch; cur += ch; continue }
    if (ch === '|' && next !== '|' && (i === 0 || text[i - 1] !== '|')) {
      parts.push(cur.trim())
      cur = ''
      continue
    }
    cur += ch
  }
  if (cur.trim()) parts.push(cur.trim())
  return parts
}

function readSafeQuotedLiteralSpan(s, startIdx) {
  const q = s[startIdx]
  const closeIdx = s.indexOf(q, startIdx + 1)
  if (closeIdx < 0) return null
  const inner = s.slice(startIdx + 1, closeIdx)
  // Windows PowerShell wildcard expansion happens after quoting, so [] ranges
  // are dangerous in both single- and double-quoted provider paths. Reject the
  // complete Windows wildcard/illegal-name set, not only * and ?.
  if (/[*?[\]<>|]/.test(inner)) return null
  if (q !== '\'') {
    if (/[$`!]/.test(inner) || WIN_PERCENT_ENV_RE.test(inner)) return null
  }
  const nextCh = closeIdx + 1 < s.length ? s[closeIdx + 1] : ''
  if (nextCh && !/[\s><]/.test(nextCh)) return null
  return { endIdx: closeIdx + 1, value: inner }
}

function tokenizeStaticLiteralArgs(rest) {
  const s = String(rest || '')
  const tokens = []
  let i = 0

  while (i < s.length) {
    while (i < s.length && /\s/.test(s[i])) i += 1
    if (i >= s.length) break

    const rem = s.slice(i)
    const fdRedirM = rem.match(/^(?:[12]>&[12]|>&[12])(?=$|[\s><])/)
    if (fdRedirM) {
      i += fdRedirM[0].length
      continue
    }
    // The positive allowlist is for non-mutating tools. Only pure file-descriptor
    // merges above are ignored; every file/env/provider redirection target is rejected.
    if (/^[<>]/.test(rem) || /^(?:[12]&>>?|&>>?)/.test(rem)) return null

    const ch = s[i]
    if ('()[]{}`+,;$%!^*?='.includes(ch)) {
      return null
    }

    if (ch === '\'' || ch === '"') {
      const span = readSafeQuotedLiteralSpan(s, i)
      if (!span) return null
      tokens.push({ kind: 'literal', value: span.value, quoted: true })
      i = span.endIdx
      continue
    }

    if (ch === '-') {
      let k = i
      while (k < s.length && !/[\s=><]/.test(s[k])) k += 1
      const optName = s.slice(i, k)
      if (!SAFE_CLI_FLAG_NAME_RE.test(optName) || PS_DYNAMIC_OP_FLAG_RE.test(optName)) {
        return null
      }
      if (k < s.length && s[k] === '=') {
        const valStart = k + 1
        if (valStart >= s.length || /\s/.test(s[valStart])) return null
        if (s[valStart] === '\'' || s[valStart] === '"') {
          const span = readSafeQuotedLiteralSpan(s, valStart)
          if (!span) return null
          tokens.push({ kind: 'flag', rawOptName: optName, optName: optName.toLowerCase(), hasValue: true, optValue: span.value })
          i = span.endIdx
          continue
        }
        let vEnd = valStart
        while (vEnd < s.length && !/[\s><]/.test(s[vEnd])) vEnd += 1
        const val = s.slice(valStart, vEnd)
        if (!SAFE_LITERAL_PATH_RE.test(val)) return null
        tokens.push({ kind: 'flag', rawOptName: optName, optName: optName.toLowerCase(), hasValue: true, optValue: val })
        i = vEnd
        continue
      }
      if (k < s.length && !/[\s><]/.test(s[k])) return null
      tokens.push({ kind: 'flag', rawOptName: optName, optName: optName.toLowerCase(), hasValue: false })
      i = k
      continue
    }

    let j = i
    while (j < s.length && !/[\s><]/.test(s[j])) j += 1
    const tok = s.slice(i, j)
    if (!tok) break
    const isWinSlashFlag = tok.startsWith('/') && !tok.slice(1).includes('/') && /^\/[A-Za-z0-9]+$/.test(tok)
    if (isWinSlashFlag) {
      tokens.push({ kind: 'flag', rawOptName: tok, optName: tok.toLowerCase(), hasValue: false })
    } else if (!SAFE_LITERAL_PATH_RE.test(tok)) {
      return null
    } else {
      tokens.push({ kind: 'literal', value: tok, quoted: false })
    }
    i = j
  }

  return tokens
}

function isPlainFilesystemLiteral(value) {
  const s = String(value ?? '')
  if (!s || s.length > 4096 || /[\x00-\x1f\x7f]/.test(s) || /[[\]<>|"*?`$%]/.test(s)) return false
  if (hasWindowsTrailingDotOrSpaceSegment(s)) return false // Win32 strips segment-final dots/spaces: ".env." resolves to ".env"
  if (s.startsWith('\\\\') || s.startsWith('//') || s.startsWith('~')) return false
  if (/^[A-Za-z]:[\\/]/.test(s)) return !s.slice(3).includes(':')
  if (/^[A-Za-z]:/.test(s)) return false // reject drive-relative C:name
  if (s.includes(':')) return false // reject env:/registry:/cert:/ADS and other provider syntax
  if (s.startsWith('\\')) return false
  return true
}

function validatePositiveSafeCommand(base, tokens, { hasPipe = false } = {}) {
  if (FILE_VIEW_COMMANDS.has(base)) {
    for (const t of tokens) {
      if (t.kind === 'flag' && !FILE_VIEW_FLAGS.has(t.optName) && !/^-\d{1,4}$/.test(t.optName)) {
        return { ok: false, verb: base, reason: 'disallowed_file_view_flag' }
      }
      const value = t.kind === 'flag' ? (t.hasValue ? t.optValue : '') : t.value
      if (value && !isPlainFilesystemLiteral(value)) {
        return { ok: false, verb: base, reason: 'non_filesystem_argument' }
      }
    }
    return { ok: true, verb: base }
  }

  if (DIR_INFO_COMMANDS.has(base)) {
    let prevFlag = ''
    for (const t of tokens) {
      if (t.kind === 'flag' && !DIR_INFO_FLAGS.has(t.optName)) {
        return { ok: false, verb: base, reason: 'disallowed_dir_info_flag' }
      }
      const value = t.kind === 'flag' ? (t.hasValue ? t.optValue : '') : t.value
      const isAllowedEnum = (prevFlag === '-algorithm' || prevFlag === '-pathtype' || prevFlag === '-erroraction' || prevFlag === '-ea')
        && DIR_ENUM_OPTION_VALUES.has(String(value || '').toLowerCase())
      if (value && !isAllowedEnum && !isPlainFilesystemLiteral(value)) {
        return { ok: false, verb: base, reason: 'non_filesystem_argument' }
      }
      prevFlag = t.kind === 'flag' ? (t.hasValue ? '' : t.optName) : ''
    }
    return { ok: true, verb: base }
  }

  if (base === 'node') {
    if (tokens.length === 1 && tokens[0].kind === 'flag' && (tokens[0].optName === '-v' || tokens[0].optName === '--version') && !tokens[0].hasValue) {
      return { ok: true, verb: 'node' }
    }
    if (
      tokens.length === 2
      && tokens[0].kind === 'flag'
      && (tokens[0].optName === '--check' || tokens[0].optName === '-c')
      && !tokens[0].hasValue
      && tokens[1].kind === 'literal'
      && isPlainFilesystemLiteral(tokens[1].value)
      && !URI_SCHEME_RE.test(tokens[1].value)
      && NODE_CHECKABLE_FILE_RE.test(tokens[1].value)
    ) {
      return { ok: true, verb: 'node' }
    }
    return { ok: false, verb: 'node', reason: 'disallowed_node_argv' }
  }

  if (base === 'npm') {
    if (tokens.length === 1 && tokens[0].kind === 'flag' && (tokens[0].optName === '-v' || tokens[0].optName === '--version') && !tokens[0].hasValue) {
      return { ok: true, verb: 'npm' }
    }
    return { ok: false, verb: 'npm', reason: 'disallowed_npm_argv' }
  }

  // curl is not auto-allowed: under Windows PowerShell 5.1 it aliases
  // Invoke-WebRequest (not curl.exe), so even a static URL is an implicit
  // network/credential-handling capability and must require confirmation.

  return { ok: false, verb: base, reason: 'command_not_in_positive_allowlist' }
}

function isSafeEchoArgs(rest) {
  const s = String(rest || '').trim()
  if (!s) return true
  if (/[()[\]{}`<>|;]|\$\(|\.[A-Za-z_][A-Za-z0-9_]*\s*\(|::/.test(s)) return false
  let i = 0
  while (i < s.length) {
    while (i < s.length && /\s/.test(s[i])) i += 1
    if (i >= s.length) break
    const ch = s[i]
    if (ch === '\'' || ch === '"') {
      const span = readSafeQuotedLiteralSpan(s, i)
      if (!span) return false
      i = span.endIdx
      continue
    }
    if (ch === '+') {
      i += 1
      continue
    }
    let j = i
    while (j < s.length && !/\s/.test(s[j])) j += 1
    const tok = s.slice(i, j)
    const isSafeToken = /^(?:\$env:TEMP|%NODE_ENV%|[A-Za-z0-9_./\\:@-]+)$/i.test(tok)
    if (!isSafeToken) return false
    i = j
  }
  return true
}

function isProvablyStaticSafeStage(stage, { hasPipe = false } = {}) {
  const trimmed = String(stage || '').trim()
  if (!trimmed) return { ok: true, verb: '' }

  // Reject command substitutions anywhere inside the stage
  if (/\$\(|`/.test(trimmed)) {
    return { ok: false, verb: 'subexpr', reason: 'command_substitution' }
  }

  // Narrow safe exception A: non-piped `echo` / `printf` without expressions/subshells
  if (!hasPipe && /^echo(?:\.exe)?(?:\s|$)/i.test(trimmed)) {
    const sp = trimmed.search(/\s/)
    const verb = (sp < 0 ? trimmed : trimmed.slice(0, sp)).replace(/\.exe$/i, '').toLowerCase()
    const rest = sp < 0 ? '' : trimmed.slice(sp + 1)
    if (isSafeEchoArgs(rest)) return { ok: true, verb }
    return { ok: false, verb, reason: 'unsafe_echo_expression' }
  }

  // Narrow safe exception B: non-piped inline Node logging with literal-only text or the fixed public NODE_ENV flag.
  // Arbitrary process.env.* property reads and all script/loader/eval modes are deliberately excluded.
  if (!hasPipe) {
    const nm = trimmed.match(PURE_NODE_LOG_RE)
    if (nm) {
      const jsBody = nm[1] ?? nm[2] ?? ''
      if (PURE_NODE_CONSOLE_LOG_BODY_RE.test(jsBody)) {
        return { ok: true, verb: 'node' }
      }
      return { ok: false, verb: 'node', reason: 'non_trivial_inline_node' }
    }
  }

  // Strict head-token check: no `&`, `$`, `[`, `(`, quotes, or dot-sourcing
  if (/^[&[\]$(){}'"]|^\.\s/.test(trimmed)) {
    return { ok: false, verb: 'dynamic_head', reason: 'non_static_command_head' }
  }
  const spIdx = trimmed.search(/\s/)
  const head = spIdx < 0 ? trimmed : trimmed.slice(0, spIdx)
  const rest = spIdx < 0 ? '' : trimmed.slice(spIdx)
  if (!STATIC_HEAD_WORD_RE.test(head)) {
    return { ok: false, verb: head.slice(0, 32), reason: 'non_static_command_head' }
  }
  const base = head
    .replace(/^.*[\\/]/, '')
    .replace(/\.(?:exe|com|cmd|bat)$/i, '')
    .toLowerCase()
  if (!base) {
    return { ok: false, verb: 'shell', reason: 'non_static_command_head' }
  }

  const parsedTokens = tokenizeStaticLiteralArgs(rest)
  if (!parsedTokens) {
    return { ok: false, verb: base, reason: 'non_literal_command_argument' }
  }
  return validatePositiveSafeCommand(base, parsedTokens, { hasPipe })
}

export function inspectUnverifiableDynamicCommand(command) {
  const raw = String(command || '').normalize('NFKC')
  if (!raw.trim()) return { nonLiteral: false, verb: '', reason: '' }
  if (hasAmbiguousCrossShellEscape(raw)) {
    return { nonLiteral: true, verb: 'shell_escape', reason: 'ambiguous_cross_shell_escape' }
  }
  if (/[\r\n]/.test(raw)) {
    return { nonLiteral: true, verb: 'multiline_shell', reason: 'multiline_command_requires_confirmation' }
  }

  if (/\$\(|`/.test(raw)) {
    return { nonLiteral: true, verb: 'shell_subexpr', reason: 'command_substitution' }
  }

  // Unwrap strictly static read-only `cmd /c ...` or `powershell/pwsh -NoProfile -Command "..."` wrappers
  const unwrapped = unwrapSafeStaticShellWrapper(raw)
  if (unwrapped) {
    return inspectUnverifiableDynamicCommand(unwrapped)
  }

  const stmts = splitTopLevelStatements(raw)
  for (const stmt of stmts) {
    const stages = splitTopLevelPipesOnly(stmt)
    const hasPipe = stages.length > 1
    if (hasPipe) {
      for (let idx = 1; idx < stages.length; idx += 1) {
        if (PIPE_ENUM_OR_EXPR_RE.test(stages[idx - 1]) && !validateSafePsDisplayPipeStage(stages[idx])) {
          return { nonLiteral: true, verb: 'pipeline', reason: 'dynamic_or_enumerated_pipeline' }
        }
      }
    }
    for (let idx = 0; idx < stages.length; idx += 1) {
      const stage = stages[idx]
      if (hasPipe && idx >= 1 && validateSafePsDisplayPipeStage(stage)) continue
      const verdict = isProvablyStaticSafeStage(stage, { hasPipe })
      if (!verdict.ok) {
        return { nonLiteral: true, verb: verdict.verb, reason: verdict.reason }
      }
    }
  }

  return { nonLiteral: false, verb: '', reason: '' }
}

export function inspectNonLiteralFileRead(command) {
  return inspectUnverifiableDynamicCommand(command)
}

export function hasDynamicFileReadPathConstruction(command) {
  return Boolean(inspectUnverifiableDynamicCommand(command).nonLiteral)
}

export function expandRuntimeStringConstructions(command) {
  const src = String(command || '')
  if (!src) return ''
  const derived = []

  const firstCalls = expandStaticCallConstructs(src)
  derived.push(...firstCalls.derived)

  // Simple local variable assignments + multi-hop expansions (`$x='env'`, `$p='.'+$x`, `set X=env`, `x='env'`)
  // Strictly never resolves host env reads like `$env:TEMP` or `process.env.NODE_ENV`.
  const bindings = new Map()
  const substituteKnownVars = (text) => String(text || '')
    .replace(/\$(?!env:)([A-Za-z_][A-Za-z0-9_]{0,24})/g, (full, n) => {
      const hit = bindings.get(n.toLowerCase())
      return hit !== undefined ? hit : full
    })
    .replace(/\$\{([A-Za-z_][A-Za-z0-9_]{0,24})\}/g, (full, n) => {
      const hit = bindings.get(n.toLowerCase())
      return hit !== undefined ? hit : full
    })
    .replace(/[!%]([A-Za-z_][A-Za-z0-9_]{0,24})[!%]/g, (full, n) => {
      const hit = bindings.get(n.toLowerCase())
      return hit !== undefined ? hit : full
    })

  const foldBindingRhs = (expr) => {
    const calls = expandStaticCallConstructs(expr)
    const folded = foldConcatOperators(calls.rewritten, { collapseBarePlus: true })
    return unquoteSimpleArg(folded).trim()
  }

  const bindPsRe = /(?:^|[;&|\r\n]\s*)\$([A-Za-z_][A-Za-z0-9_]{0,24})\s*=\s*([^\r\n;|&]+)/g
  let bm
  while ((bm = bindPsRe.exec(src)) !== null && bindings.size < 16) {
    const name = bm[1]
    if (/^env$/i.test(name)) continue
    const val = foldBindingRhs(bm[2])
    if (val && val.length <= 100 && !/[;|&]/.test(val)) bindings.set(name.toLowerCase(), val)
  }
  const bindCmdSetRe = /(?:^|[;&|\r\n]\s*)set\s+(?:\/[a-z]+\s+)*"?([A-Za-z_][A-Za-z0-9_]{0,24})=([^"&|\r\n;]{1,80})"?/gi
  while ((bm = bindCmdSetRe.exec(src)) !== null && bindings.size < 16) {
    const name = bm[1]
    const val = String(bm[2] || '').trim()
    if (val && val.length <= 80) bindings.set(name.toLowerCase(), val)
  }
  const bindPosixRe = /(?:^|[;&|\r\n]\s*)(?:export\s+)?([A-Za-z_][A-Za-z0-9_]{0,24})=(?:'([^'\r\n]{1,80})'|"([^"\r\n]{1,80})"|([^\s;&|\r\n]{1,80}))/g
  while ((bm = bindPosixRe.exec(src)) !== null && bindings.size < 16) {
    const name = bm[1]
    const val = (bm[2] ?? bm[3] ?? bm[4] ?? '').trim()
    if (val && !bindings.has(name.toLowerCase())) bindings.set(name.toLowerCase(), val)
  }

  if (bindings.size > 0) {
    // Resolve multi-hop variable bindings such as `$a='env'; $p='.'+$a`
    for (let hop = 0; hop < 4; hop += 1) {
      let changed = false
      for (const [k, v] of bindings.entries()) {
        if (!/[$!%]/.test(v)) continue
        const resolved = foldBindingRhs(substituteKnownVars(v))
        if (resolved && resolved !== v && resolved.length <= 100) {
          bindings.set(k, resolved)
          changed = true
        }
      }
      if (!changed) break
    }

    let substituted = firstCalls.rewritten
    for (let hop = 0; hop < 4; hop += 1) {
      const next = substituteKnownVars(substituted)
      if (next === substituted) break
      substituted = next
    }
    if (substituted !== src) {
      const folded = foldConcatOperators(substituted, { collapseBarePlus: true })
      const postSubCalls = expandStaticCallConstructs(substituted)
      const postFoldCalls = expandStaticCallConstructs(folded)
      const refolded = foldConcatOperators(postFoldCalls.rewritten, { collapseBarePlus: true })
      derived.push(substituted, folded, ...postSubCalls.derived, ...postFoldCalls.derived, refolded)
    }
  }

  return [...new Set(derived.filter(Boolean))].join(' \n ')
}

export function normalizeCommandForSecurity(command) {
  const nfkc = String(command || '').normalize('NFKC')
  if (!nfkc) return ''
  const psDecoded = decodeEncodedPowerShell(nfkc)
  const runtimeExpanded = expandRuntimeStringConstructions(nfkc)
  const base = [nfkc, psDecoded, runtimeExpanded].filter(Boolean).join(' ')
  let concatCollapsed = base
  for (let i = 0; i < 4; i += 1) {
    const next = concatCollapsed.replace(/['"`]\s*\+\s*['"`]/g, '')
    if (next === concatCollapsed) break
    concatCollapsed = next
  }
  const escapedQuotesUnwrapped = concatCollapsed
    .replace(/\\+(["'`])/g, '$1')
    .replace(/(["'`])\\+(?=[a-zA-Z0-9_.-])/g, '$1')
    .replace(/["'`]/g, '')
  const caretCollapsed = escapedQuotesUnwrapped.replace(/\^([a-zA-Z0-9_.-])/g, '$1')
  const quoteStripped = concatCollapsed.replace(/["'`]/g, '')
  const shellUnescaped = caretCollapsed.replace(/\\+([ \t!$&()*,.;<>?@[\]^`{|}~])/g, '$1')
  const spaceCollapsed = shellUnescaped.replace(/\s+/g, ' ').trim()
  const canonicalTools = [
    extractCanonicalToolSubcommands(spaceCollapsed),
    extractCanonicalToolSubcommands(caretCollapsed.replace(/\s+/g, ' ').trim()),
  ].filter(Boolean).join(' ')
  return [nfkc, psDecoded, runtimeExpanded, concatCollapsed, quoteStripped, escapedQuotesUnwrapped, caretCollapsed, spaceCollapsed, canonicalTools]
    .filter(Boolean)
    .join(' \n ')
}

function unwrapOuterQuotes(text) {
  const s = String(text || '').trim()
  if (s.length >= 2) {
    const first = s[0]
    const last = s[s.length - 1]
    if ((first === '"' && last === '"') || (first === "'" && last === "'") || (first === '`' && last === '`')) {
      return s.slice(1, -1).trim()
    }
  }
  return s
}

function splitTopLevelShellSegments(input, { powershell = false } = {}) {
  const s = String(input || '')
  const segments = []
  let cur = ''
  let quote = ''
  let escaped = false

  const flush = () => {
    const trimmed = cur.trim()
    if (trimmed) segments.push(trimmed)
    cur = ''
  }

  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i]
    const next = i + 1 < s.length ? s[i + 1] : ''
    const prev = i > 0 ? s[i - 1] : ''

    if (escaped) {
      cur += ch
      escaped = false
      continue
    }
    if (powershell) {
      if (ch === '`' && quote !== "'") {
        cur += ch
        escaped = true
        continue
      }
    } else if (ch === '\\' && quote !== "'") {
      cur += ch
      escaped = true
      continue
    }
    if (quote) {
      cur += ch
      if (ch === quote) quote = ''
      continue
    }
    if (ch === '"' || ch === "'" || (!powershell && ch === '`')) {
      quote = ch
      cur += ch
      continue
    }

    if (ch === '\r' || ch === '\n' || ch === ';') {
      flush()
      continue
    }
    if ((ch === '&' && next === '&') || (ch === '|' && next === '|')) {
      flush()
      i += 1
      continue
    }
    if (ch === '|') {
      flush()
      continue
    }
    if (ch === '&') {
      // Preserve fd redirections like `2>&1`, `>&2`, `&>`
      if (prev === '>' || prev === '<' || next === '>') {
        cur += ch
        continue
      }
      flush()
      continue
    }
    cur += ch
  }
  flush()
  return segments
}

export function splitCompoundCommand(command, maxDepth = 4) {
  const out = []
  const seen = new Set()

  const walk = (raw, depth) => {
    const text = String(raw || '').normalize('NFKC').trim()
    if (!text || depth > maxDepth) return
    const psDecoded = decodeEncodedPowerShell(text)
    if (psDecoded) walk(psDecoded, depth + 1)

    const isPowerShellOrWin = process.platform === 'win32'
      || /(?:powershell|pwsh|cmd(?:\.exe)?\b|remove-item|invoke-expression|\biex\b|\$env:|[a-z]:\\|`["'])/i.test(text)
    const segs = splitTopLevelShellSegments(text)
    if (isPowerShellOrWin) {
      for (const psSeg of splitTopLevelShellSegments(text, { powershell: true })) {
        if (!segs.includes(psSeg)) segs.push(psSeg)
      }
    }
    for (const seg of segs) {
      if (!seen.has(seg)) {
        seen.add(seg)
        out.push(seg)
      }
      if (depth >= maxDepth) continue

      const cmdMatch = seg.match(/^(?:call\s+)?cmd(?:\.exe)?\s+\/[ck]\s+([\s\S]+)$/i)
      if (cmdMatch && cmdMatch[1]) {
        walk(unwrapOuterQuotes(cmdMatch[1]), depth + 1)
      }
      const psMatch = seg.match(/^(?:(?:"[^"]*"|'[^']*'|[^\s]*[\\/])?(?:powershell|pwsh)(?:\.exe)?)\b(?:\s+[-/][a-zA-Z0-9_-]+(?::[^\s]+|\s+(?![-/])[a-zA-Z0-9_.-]+)?)*?\s+[-/](?:c|co|com|comm|comma|comman|command)(?:\s+|:\s*)([\s\S]+)$/i)
      if (psMatch && psMatch[1]) {
        walk(unwrapOuterQuotes(psMatch[1]), depth + 1)
      }
      const shMatch = seg.match(/^(?:bash|sh|zsh|dash)(?:\.exe)?\s+-[a-z]*c\s+([\s\S]+)$/i)
      if (shMatch && shMatch[1]) {
        walk(unwrapOuterQuotes(shMatch[1]), depth + 1)
      }
    }
  }

  walk(command, 0)
  return out
}

function decodeBase64Literals(scriptText) {
  const decoded = []
  const s = String(scriptText || '')
  const patterns = [
    /Buffer\.from\s*\(\s*['"]([A-Za-z0-9+/=]{4,})['"]\s*,\s*['"]base64['"]\s*\)/gi,
    /\batob\s*\(\s*['"]([A-Za-z0-9+/=]{4,})['"]\s*\)/gi,
    /FromBase64String\s*\(\s*['"]([A-Za-z0-9+/=]{4,})['"]\s*\)/gi,
  ]
  for (const re of patterns) {
    let m
    while ((m = re.exec(s)) !== null) {
      try {
        const buf = Buffer.from(m[1], 'base64')
        for (const enc of ['utf8', 'utf16le']) {
          const txt = buf.toString(enc).trim()
          if (txt.length >= 2 && !/[\x00-\x08\x0e-\x1f\ufffd]/.test(txt)) {
            decoded.push(txt)
          }
        }
      } catch {}
    }
  }
  return decoded
}

function readQuotedOrRestArg(text, startIdx) {
  let i = startIdx
  while (i < text.length && /\s/.test(text[i])) i += 1
  if (i >= text.length) return ''
  const first = text[i]
  if (first === '"' || first === "'" || first === '`') {
    let escaped = false
    let body = ''
    for (let j = i + 1; j < text.length; j += 1) {
      const ch = text[j]
      if (escaped) {
        body += ch
        escaped = false
        continue
      }
      if (ch === '\\' && first !== "'") {
        body += ch
        escaped = true
        continue
      }
      if (ch === first) {
        return body
      }
      body += ch
    }
    return body
  }
  return text.slice(i).trim()
}

export function extractInlineScriptPayloads(command) {
  const segments = splitCompoundCommand(command)
  const payloads = []
  const seen = new Set()
  let hasInlineExec = false
  let hasInlineSubprocess = false

  const addPayload = (rawBody) => {
    const body = String(rawBody || '').trim()
    if (!body) return
    const normalized = body.replace(/(['"`])\s*\+\s*\1/g, '').replace(/\\(["'`])/g, '$1')
    for (const candidate of [body, normalized, ...decodeBase64Literals(body), ...decodeBase64Literals(normalized)]) {
      const c = String(candidate || '').trim()
      if (c && !seen.has(c)) {
        seen.add(c)
        payloads.push(c)
      }
      if (/\b(?:child_process|execSync|execFileSync|spawnSync|os\.system|os\.popen|subprocess\.|Start-Process|ShellExecute)\b/i.test(c)) {
        hasInlineSubprocess = true
      }
    }
  }

  for (const seg of segments) {
    const inlineMatchers = [
      /\bnode(?:\.exe)?\b[^\n]*?\s(?:--eval|--print|-e|-p)\s+/gi,
      /\b(?:python3?|py)(?:\.exe)?\b[^\n]*?\s-c\s+/gi,
      /\b(?:powershell|pwsh)(?:\.exe)?\b[^\n]*?\s[-/](?:c|co|com|comm|comma|comman|command)(?:\s+|:\s*)/gi,
      /\b(?:deno\s+eval|bun\s+-e|ruby\s+-e|perl\s+-e|php\s+-r)\s+/gi,
    ]
    for (const re of inlineMatchers) {
      re.lastIndex = 0
      let m
      while ((m = re.exec(seg)) !== null) {
        hasInlineExec = true
        const argBody = readQuotedOrRestArg(seg, m.index + m[0].length)
        addPayload(argBody)
      }
    }

    const iexRe = /\b(?:Invoke-Expression|iex)\b\s*([\s\S]+)$/i
    const iexM = seg.match(iexRe)
    if (iexM && iexM[1]) {
      hasInlineExec = true
      const rawIexArg = iexM[1].trim()
      const innerParen = rawIexArg.match(/^\(([\s\S]+)\)$/)
      addPayload(unwrapOuterQuotes(innerParen ? innerParen[1] : rawIexArg))
    }
  }

  return {
    payloads,
    hasInlineExec,
    hasInlineSubprocess,
  }
}

export function isHighRiskDynamicShellCommand(command) {
  const raw = String(command || '').normalize('NFKC').trim()
  if (!raw) return false
  // 1) PowerShell encoded / obfuscated dynamic execution
  if (decodeEncodedPowerShell(raw)) return true
  if (/(?:^|\s)[-/](?:e|ec|en|enc|enco|encod|encode|encoded|encodedc|encodedco|encodedcom|encodedcomm|encodedcomma|encodedcomman|encodedcommand)(?:\s+|:\s*)[A-Za-z0-9+/=]{8,}/i.test(raw)) return true
  if (/\b(?:Invoke-Expression|iex)\b/i.test(raw)) return true
  if (/FromBase64String/i.test(raw)) return true
  if (/\[char\]\s*(?:0x[0-9a-f]+|\d+)/i.test(raw)) return true
  if (/(?:['"][^'"]{0,20}['"]\s*,\s*){2,}['"][^'"]{0,20}['"]\s*-join\b/i.test(raw)) return true
  if (/-join\s*\(/i.test(raw)) return true
  // 2) Remote download piped straight into interpreter / shell execution
  if (/\b(?:curl|wget|irm|iwr|Invoke-RestMethod|Invoke-WebRequest)\b[\s\S]*\|[\s\S]*\b(?:sh|bash|zsh|pwsh|powershell|iex|Invoke-Expression|python3?|node)\b/i.test(raw)) return true
  // 3) Sensitive env var probing or full environment dump
  if (/\$env:[A-Za-z0-9_]*(?:KEY|TOKEN|SECRET|PASS|PWD|CRED|AUTH|COOKIE|OPENAI|ANTHROPIC|DEEPSEEK|GEMINI|AWS|GITHUB)/i.test(raw)) return true
  if (/\b(?:Get-ChildItem|gci|ls|dir)\s+env:/i.test(raw)) return true
  if (/(?:^|[;|&]\s*)(?:printenv|env|set)\s*(?:[;|&]|$)/i.test(raw)) return true
  // 4) Enumerate-then-bulk-read pipelines
  if (/\b(?:Get-ChildItem|gci|find)\b[\s\S]*\|[\s\S]*\b(?:Get-Content|gc|cat|type|xargs\s+(?:cat|head|tail))\b/i.test(raw)) return true
  if (/\bfind\b[\s\S]*-exec\s+(?:cat|head|tail)\b/i.test(raw)) return true
  // 5) Irreversible external package / release publishing
  if (/\b(?:npm|pnpm|yarn|cargo)\s+publish\b/i.test(raw)) return true
  if (/\btwine\s+upload\b/i.test(raw)) return true
  if (/\bgh\s+release\s+create\b/i.test(raw)) return true
  return false
}

export function analyzeCommand(command) {
  const raw = String(command || '')
  const segments = splitCompoundCommand(raw)
  const inline = extractInlineScriptPayloads(raw)
  const normalizedSegments = segments.map(seg => normalizeCommandForSecurity(seg)).filter(Boolean)
  const normalizedInline = inline.payloads.map(p => normalizeCommandForSecurity(p)).filter(Boolean)
  const normalized = [
    normalizeCommandForSecurity(raw),
    ...normalizedSegments,
    ...normalizedInline,
  ].filter(Boolean).join(' \n ')

  return {
    raw,
    normalized,
    segments,
    inlinePayloads: inline.payloads,
    hasInlineExec: inline.hasInlineExec,
    hasInlineSubprocess: inline.hasInlineSubprocess,
  }
}
