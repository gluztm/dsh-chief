/**
 * src/client/v3/markdown.js — 零依赖纯 React 原生 Markdown 渲染器
 *
 * 职责：
 *   1. 为「资料 / Wiki 手册 / 冷库 / 记忆 / 日记 / 顾问回复」正文提供高可读 Markdown 排版；
 *   2. 严格纯 React `h()` 节点构建（禁止原始 innerHTML 注入，外链仅放行 http/https/mailto）；
 *   3. 内置零依赖代码语法高亮（JS/TS/Py/Shell/PowerShell/JSON/CSS/HTML/SQL/Go/Rust/C/YAML/Diff）；
 *   4. 内置零依赖 LaTeX → HTML5 MathML 引擎（支持行内 $...$ / \(...\) 与块级 $$...$$ / \[...\] / ```math）；
 *   5. 自动去重与卡片标题一致的首行 `# H1`，支持代码块/公式一键复制、表格与排版/原文切换。
 */

import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'

const CUI_MD_SAFE_PROTO_RE = /^(?:https?:\/\/|mailto:)/i
const CUI_MD_FENCE_OPEN_RE = /^ {0,3}(`{3,}|~{3,})(.*)$/
const CUI_MD_HEADING_RE = /^ {0,3}(#{1,6})[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*$/
const CUI_MD_HR_RE = /^ {0,3}(?:-[ \t]*-[ \t]*-[- \t]*|_[ \t]*_[ \t]*_[_ \t]*|\*[ \t]*\*[ \t]*\*[* \t]*)$/
const CUI_MD_QUOTE_RE = /^ {0,3}> ?(.*)$/
const CUI_MD_UL_RE = /^( *)([-*+•])[ \t]+(.*)$/
const CUI_MD_OL_RE = /^( *)(\d{1,3})[.)][ \t]+(.*)$/
const CUI_MD_TASK_PREFIX_RE = /^\[([ xX✓✔√])\]\s+(.*)$/
const CUI_MD_TABLE_SEP_RE = /^ {0,3}\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?\s*$|^ {0,3}\|\s*:?-{2,}:?\s*\|\s*$/
const CUI_MD_BLOCK_RICH_RE = /(?:^|\n) {0,3}(?:```|~~~|\$\$|\\\[)|(?:^|\n) {0,3}\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?\s*(?=\n|$)/
const CUI_MD_MARKUP_DETECT_RE = /(?:^|\n) {0,3}(?:#{1,6}[ \t]+\S|```|~~~|\$\$|\\\[|[-*+•][ \t]+\S|\d{1,3}[.)][ \t]+\S|>[ \t]+\S|\|.+\|)|`[^`\n]+`|\*\*[^*\n]+\*\*|\\\([^\n]+?\\\)|(?<![\\$])\$(?!\s|\$)[^\n$]+?(?<![\s\\])\$(?![0-9$])/

export function cuiMdHasBlockRichSyntax(rawText) {
  const src = String(rawText || '').replace(/\r\n?/g, '\n')
  if (!src.trim()) return false
  return CUI_MD_BLOCK_RICH_RE.test(src)
}

function cuiMdNormalizeHeadingKey(raw) {
  return String(raw || '')
    .replace(/`+/g, '')
    .replace(/\*\*|~~/g, '')
    .replace(/[\s]+/g, ' ')
    .trim()
    .toLowerCase()
}

export function cuiMdSanitizeUrl(rawUrl) {
  const cleaned = String(rawUrl || '').trim().replace(/[\u0000-\u001f\u007f]/g, '')
  if (!cleaned) return ''
  if (!CUI_MD_SAFE_PROTO_RE.test(cleaned)) return ''
  return cleaned
}

export function cuiMdHasMarkup(rawText) {
  const src = String(rawText || '').replace(/\r\n?/g, '\n')
  if (!src.trim()) return false
  return CUI_MD_MARKUP_DETECT_RE.test(src)
}

export function cuiStripMarkdownPreview(raw) {
  const lines = String(raw || '').replace(/\r\n?/g, '\n').split('\n')
  const cleaned = []
  let inFence = false
  let inMath = ''
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue
    if (/^(?:```|~~~)/.test(trimmed)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    if (inMath) {
      if ((inMath === '$$' && trimmed.endsWith('$$')) || (inMath === '\\[' && trimmed.endsWith('\\]'))) {
        inMath = ''
      }
      continue
    }
    if (/^(?:\$\$|\\\[)$/.test(trimmed)) {
      inMath = trimmed
      continue
    }
    if (CUI_MD_HR_RE.test(trimmed)) continue
    let s = trimmed
      .replace(/^#{1,6}[ \t]+/, '')
      .replace(/^>[ \t]?/, '')
      .replace(/^(?:[-*+•]|\d{1,3}[.)])[ \t]+(?:\[[ xX✓✔√]\]\s+)?/, '')
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
      .replace(/\$\$([^\n]+?)\$\$/g, '$1')
      .replace(/^\\\[(.+?)\\\]$/, '$1')
      .replace(/\\\(([^\n]+?)\\\)/g, '$1')
      .replace(/(?<![\\$])\$(?!\s|\$)([^\n$]+?)(?<![\s\\])\$(?![0-9$])/g, '$1')
      .replace(/``([^`\n]+?)`/g, '$1')
      .replace(/`([^`\n]+?)`/g, '$1')
      .replace(/\*\*([^*\n]+?)\*\*/g, '$1')
      .replace(/~~([^~\n]+?)~~/g, '$1')
      .trim()
    if (!s || /^\|(?:\s*:?-{2,}:?\s*\|)+\s*$/.test(s)) continue
    if (s.startsWith('|') && s.endsWith('|')) {
      s = s.slice(1, -1).split('|').map(c => c.trim()).filter(Boolean).join(' · ')
    }
    if (s) cleaned.push(s)
    if (cleaned.join(' ').length > 220) break
  }
  return cleaned.join(' ').replace(/\s+/g, ' ').trim()
}

function cuiMdFindDoubleDollarInline(src, dollarIdx) {
  const n = src.length
  if (dollarIdx > 0 && src[dollarIdx - 1] === '\\') return null
  if (src[dollarIdx] !== '$' || src[dollarIdx + 1] !== '$') return null
  for (let i = dollarIdx + 2; i < n - 1; i += 1) {
    const ch = src[i]
    if (ch === '\n' || ch === '`') return null
    if (ch === '\\') {
      i += 1
      continue
    }
    if (ch === '$' && src[i + 1] === '$') {
      const tex = src.slice(dollarIdx + 2, i).trim()
      if (!tex) return null
      return { tex, nextIdx: i + 2 }
    }
  }
  return null
}

function cuiMdFindInlineMathClose(src, dollarIdx) {
  const n = src.length
  if (dollarIdx > 0 && (src[dollarIdx - 1] === '\\' || src[dollarIdx - 1] === '$')) return null
  if (dollarIdx + 1 >= n) return null
  const afterOpen = src[dollarIdx + 1]
  if (afterOpen === '$' || afterOpen === '\n' || /[ \t]/.test(afterOpen)) return null
  for (let i = dollarIdx + 1; i < n; i += 1) {
    const ch = src[i]
    if (ch === '\n' || ch === '`') return null
    if (ch === '\\') {
      i += 1
      continue
    }
    if (ch === '$') {
      const prev = src[i - 1]
      const next = i + 1 < n ? src[i + 1] : ''
      if (i === dollarIdx + 1 || /[ \t]/.test(prev)) return null
      if (next === '$' || (next && /[0-9]/.test(next))) return null
      const tex = src.slice(dollarIdx + 1, i)
      const strippedTextCmds = tex.replace(/\\(?:text|textrm|mbox|mathrm)\{[^{}]*\}/g, '')
      if (/[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]/.test(strippedTextCmds)) return null
      return {
        tex,
        nextIdx: i + 1,
      }
    }
  }
  return null
}

function cuiMdFindParenMathClose(src, slashIdx) {
  const n = src.length
  if (src[slashIdx] !== '\\' || src[slashIdx + 1] !== '(') return null
  for (let i = slashIdx + 2; i < n - 1; i += 1) {
    if (src[i] === '\n') return null
    if (src[i] === '\\' && src[i + 1] === ')') {
      const tex = src.slice(slashIdx + 2, i)
      if (!tex.trim()) return null
      return { tex, nextIdx: i + 2 }
    }
  }
  return null
}

const CUI_MD_LANG_ALIASES = {
  js: 'js', javascript: 'js', jsx: 'js', ts: 'js', typescript: 'js', tsx: 'js', mjs: 'js', cjs: 'js',
  py: 'py', python: 'py', python3: 'py',
  sh: 'sh', bash: 'sh', zsh: 'sh', shell: 'sh', console: 'sh',
  ps: 'ps', ps1: 'ps', powershell: 'ps', pwsh: 'ps',
  json: 'json', jsonc: 'json', json5: 'json',
  html: 'html', htm: 'html', xml: 'html', svg: 'html',
  css: 'css', scss: 'css', less: 'css',
  sql: 'sql', postgres: 'sql', postgresql: 'sql', sqlite: 'sql', mysql: 'sql',
  go: 'go', golang: 'go',
  rust: 'rust', rs: 'rust',
  c: 'c', cpp: 'c', 'c++': 'c', h: 'c', hpp: 'c', java: 'c', cs: 'c', csharp: 'c',
  yaml: 'yaml', yml: 'yaml', toml: 'yaml', ini: 'yaml',
  diff: 'diff', patch: 'diff',
  md: 'md', markdown: 'md',
  math: 'math', latex: 'math', tex: 'math', katex: 'math',
}

const CUI_MD_KW_MAP = {
  js: new Set(['const', 'let', 'var', 'function', 'async', 'await', 'return', 'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue', 'try', 'catch', 'finally', 'throw', 'new', 'class', 'extends', 'super', 'this', 'import', 'export', 'from', 'as', 'typeof', 'instanceof', 'in', 'of', 'void', 'delete', 'true', 'false', 'null', 'undefined', 'yield', 'interface', 'type', 'enum', 'implements', 'public', 'private', 'protected', 'readonly']),
  py: new Set(['def', 'class', 'return', 'if', 'elif', 'else', 'for', 'while', 'break', 'continue', 'pass', 'try', 'except', 'finally', 'raise', 'with', 'as', 'import', 'from', 'in', 'is', 'not', 'and', 'or', 'lambda', 'yield', 'async', 'await', 'global', 'nonlocal', 'assert', 'del', 'True', 'False', 'None', 'self']),
  sh: new Set(['if', 'then', 'else', 'elif', 'fi', 'for', 'in', 'do', 'done', 'while', 'case', 'esac', 'function', 'return', 'exit', 'export', 'local', 'readonly', 'source', 'cd', 'ls', 'cat', 'grep', 'rg', 'awk', 'sed', 'echo', 'printf', 'node', 'npm', 'npx', 'git', 'ssh', 'docker', 'curl', 'python', 'python3', 'true', 'false']),
  ps: new Set(['if', 'elseif', 'else', 'for', 'foreach', 'while', 'switch', 'function', 'param', 'return', 'break', 'continue', 'try', 'catch', 'finally', 'throw', 'Get-Content', 'Set-Location', 'Get-ChildItem', 'Select-String', 'Where-Object', 'ForEach-Object', 'Write-Host', 'Write-Output', 'New-Item', 'Copy-Item', 'Remove-Item', '$true', '$false', '$null', 'node', 'npm', 'git']),
  sql: new Set(['SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE', 'CREATE', 'TABLE', 'INDEX', 'ALTER', 'DROP', 'JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER', 'ON', 'GROUP', 'BY', 'ORDER', 'HAVING', 'LIMIT', 'OFFSET', 'AS', 'AND', 'OR', 'NOT', 'IN', 'IS', 'NULL', 'PRIMARY', 'KEY', 'DEFAULT', 'DISTINCT', 'UNION', 'ALL', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'PRAGMA']),
  go: new Set(['package', 'import', 'func', 'var', 'const', 'type', 'struct', 'interface', 'map', 'chan', 'return', 'if', 'else', 'for', 'range', 'switch', 'case', 'default', 'break', 'continue', 'go', 'defer', 'select', 'make', 'new', 'len', 'cap', 'append', 'true', 'false', 'nil', 'error', 'string', 'int', 'int64', 'bool', 'byte']),
  rust: new Set(['fn', 'let', 'mut', 'const', 'static', 'pub', 'mod', 'use', 'struct', 'enum', 'impl', 'trait', 'type', 'where', 'for', 'in', 'loop', 'while', 'if', 'else', 'match', 'return', 'break', 'continue', 'async', 'await', 'move', 'ref', 'self', 'Self', 'true', 'false', 'Some', 'None', 'Ok', 'Err', 'Vec', 'String', 'Option', 'Result']),
  c: new Set(['const', 'static', 'void', 'int', 'long', 'short', 'char', 'float', 'double', 'bool', 'boolean', 'unsigned', 'signed', 'struct', 'enum', 'union', 'typedef', 'sizeof', 'return', 'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue', 'class', 'public', 'private', 'protected', 'virtual', 'override', 'new', 'delete', 'this', 'null', 'nullptr', 'true', 'false', 'include', 'define', 'using', 'namespace', 'auto', 'final']),
}

const CUI_MD_TYPE_RE = /^(?:Array|Object|String|Number|Boolean|Promise|Map|Set|WeakMap|RegExp|Error|Date|Math|JSON|Buffer|React|HTMLElement|Uint8Array)$/

export function cuiMdNormalizeLang(rawLang) {
  const key = String(rawLang || '').trim().toLowerCase()
  return CUI_MD_LANG_ALIASES[key] || (key || 'plain')
}

function cuiMdPushTok(tokens, type, text) {
  if (!text) return
  const last = tokens.length > 0 ? tokens[tokens.length - 1] : null
  if (last && last.type === type) {
    last.text += text
  } else {
    tokens.push({ type, text })
  }
}

function cuiMdScanQuoted(src, idx, quoteCh, allowMultiline) {
  const n = src.length
  let j = idx + 1
  while (j < n) {
    const c = src[j]
    if (!allowMultiline && c === '\n') break
    if (c === '\\' && j + 1 < n) {
      j += 2
      continue
    }
    if (c === quoteCh) return j + 1
    j += 1
  }
  return j
}

export function cuiMdHighlightCode(code, lang = '') {
  const src = String(code || '')
  const norm = cuiMdNormalizeLang(lang)
  if (!src) return []
  if (src.length > 16000) return [{ type: 'plain', text: src }]

  const tokens = []
  if (norm === 'diff') {
    const lines = src.split('\n')
    lines.forEach((ln, idx) => {
      const lineText = idx < lines.length - 1 ? `${ln}\n` : ln
      if (ln.startsWith('@@')) cuiMdPushTok(tokens, 'meta', lineText)
      else if (ln.startsWith('+++') || ln.startsWith('---') || ln.startsWith('diff ') || ln.startsWith('index ')) cuiMdPushTok(tokens, 'kw', lineText)
      else if (ln.startsWith('+')) cuiMdPushTok(tokens, 'add', lineText)
      else if (ln.startsWith('-')) cuiMdPushTok(tokens, 'del', lineText)
      else cuiMdPushTok(tokens, 'plain', lineText)
    })
    return tokens
  }

  if (norm === 'json') {
    let i = 0
    while (i < src.length) {
      const ch = src[i]
      if (ch === '/' && src[i + 1] === '/') {
        const nl = src.indexOf('\n', i)
        const end = nl < 0 ? src.length : nl
        cuiMdPushTok(tokens, 'com', src.slice(i, end))
        i = end
        continue
      }
      if (ch === '/' && src[i + 1] === '*') {
        const cl = src.indexOf('*/', i + 2)
        const end = cl < 0 ? src.length : cl + 2
        cuiMdPushTok(tokens, 'com', src.slice(i, end))
        i = end
        continue
      }
      if (ch === '"') {
        const end = cuiMdScanQuoted(src, i, '"', false)
        let k = end
        while (k < src.length && (src[k] === ' ' || src[k] === '\t')) k += 1
        cuiMdPushTok(tokens, src[k] === ':' ? 'prop' : 'str', src.slice(i, end))
        i = end
        continue
      }
      if (ch === '-' ? /[0-9]/.test(src[i + 1] || '') : /[0-9]/.test(ch)) {
        const m = src.slice(i).match(/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/)
        if (m) {
          cuiMdPushTok(tokens, 'num', m[0])
          i += m[0].length
          continue
        }
      }
      if (/[a-z]/.test(ch)) {
        const m = src.slice(i).match(/^(?:true|false|null)\b/)
        if (m) {
          cuiMdPushTok(tokens, 'kw', m[0])
          i += m[0].length
          continue
        }
      }
      if (/[{}[\]:,]/.test(ch)) {
        cuiMdPushTok(tokens, 'op', ch)
        i += 1
        continue
      }
      cuiMdPushTok(tokens, 'plain', ch)
      i += 1
    }
    return tokens
  }

  if (norm === 'html') {
    let i = 0
    while (i < src.length) {
      if (src.startsWith('<!--', i)) {
        const end = src.indexOf('-->', i + 4)
        const stop = end < 0 ? src.length : end + 3
        cuiMdPushTok(tokens, 'com', src.slice(i, stop))
        i = stop
        continue
      }
      if (src[i] === '<' && /[a-zA-Z/!]/.test(src[i + 1] || '')) {
        const m = src.slice(i).match(/^<\/?[A-Za-z!][\w:-]*/)
        if (m) {
          cuiMdPushTok(tokens, 'tag', m[0])
          i += m[0].length
          while (i < src.length) {
            if (src.startsWith('/>', i)) {
              cuiMdPushTok(tokens, 'tag', '/>')
              i += 2
              break
            }
            if (src[i] === '>') {
              cuiMdPushTok(tokens, 'tag', '>')
              i += 1
              break
            }
            if (src[i] === '"' || src[i] === '\'') {
              const qEnd = cuiMdScanQuoted(src, i, src[i], false)
              cuiMdPushTok(tokens, 'str', src.slice(i, qEnd))
              i = qEnd
              continue
            }
            const am = src.slice(i).match(/^[A-Za-z_:][\w:.-]*(?=\s*=)/)
            if (am) {
              cuiMdPushTok(tokens, 'attr', am[0])
              i += am[0].length
              continue
            }
            cuiMdPushTok(tokens, 'plain', src[i])
            i += 1
          }
          continue
        }
      }
      cuiMdPushTok(tokens, 'plain', src[i])
      i += 1
    }
    return tokens
  }

  if (norm === 'css') {
    let i = 0
    while (i < src.length) {
      if (src[i] === '/' && src[i + 1] === '*') {
        const cl = src.indexOf('*/', i + 2)
        const end = cl < 0 ? src.length : cl + 2
        cuiMdPushTok(tokens, 'com', src.slice(i, end))
        i = end
        continue
      }
      if (src[i] === '"' || src[i] === '\'') {
        const end = cuiMdScanQuoted(src, i, src[i], false)
        cuiMdPushTok(tokens, 'str', src.slice(i, end))
        i = end
        continue
      }
      if (src[i] === '@') {
        const m = src.slice(i).match(/^@[A-Za-z-]+/)
        if (m) {
          cuiMdPushTok(tokens, 'kw', m[0])
          i += m[0].length
          continue
        }
      }
      if (src[i] === '#' && /[0-9a-fA-F]{3,8}\b/.test(src.slice(i + 1))) {
        const m = src.slice(i).match(/^#[0-9a-fA-F]{3,8}\b/)
        if (m) {
          cuiMdPushTok(tokens, 'num', m[0])
          i += m[0].length
          continue
        }
      }
      if (/[0-9]/.test(src[i]) || (src[i] === '.' && /[0-9]/.test(src[i + 1] || ''))) {
        const m = src.slice(i).match(/^(?:\d+\.\d+|\.\d+|\d+)(?:px|rem|em|vh|vw|%|ms|s|deg|fr)?\b/)
        if (m) {
          cuiMdPushTok(tokens, 'num', m[0])
          i += m[0].length
          continue
        }
      }
      const pm = src.slice(i).match(/^(?:--)?[a-z-]+(?=\s*:)/)
      if (pm && (i === 0 || /[\s{;]/.test(src[i - 1]))) {
        cuiMdPushTok(tokens, 'prop', pm[0])
        i += pm[0].length
        continue
      }
      const rm = src.slice(i).match(/^(?:var|color-mix|rgba?|hsla?|calc|min|max|clamp)\b/)
      if (rm) {
        cuiMdPushTok(tokens, 'fn', rm[0])
        i += rm[0].length
        continue
      }
      cuiMdPushTok(tokens, 'plain', src[i])
      i += 1
    }
    return tokens
  }

  if (norm === 'yaml') {
    const lines = src.split('\n')
    lines.forEach((ln, idx) => {
      let rest = ln
      const hashIdx = rest.search(/(?:^|\s)#/)
      let com = ''
      if (hashIdx >= 0 && !rest.slice(0, hashIdx).includes('"') && !rest.slice(0, hashIdx).includes('\'')) {
        const realHash = rest[hashIdx] === '#' ? hashIdx : hashIdx + 1
        com = rest.slice(realHash)
        rest = rest.slice(0, realHash)
      }
      const kv = rest.match(/^(\s*(?:-\s+)?)([A-Za-z0-9_.-]+)(\s*:)(.*)$/)
      if (kv) {
        cuiMdPushTok(tokens, 'plain', kv[1])
        cuiMdPushTok(tokens, 'prop', kv[2])
        cuiMdPushTok(tokens, 'op', kv[3])
        const val = kv[4]
        if (/^\s+(?:true|false|null|yes|no)\s*$/i.test(val)) cuiMdPushTok(tokens, 'kw', val)
        else if (/^\s+-?\d+(?:\.\d+)?\s*$/.test(val)) cuiMdPushTok(tokens, 'num', val)
        else if (/^\s+['"]/.test(val)) cuiMdPushTok(tokens, 'str', val)
        else cuiMdPushTok(tokens, 'plain', val)
      } else {
        cuiMdPushTok(tokens, 'plain', rest)
      }
      if (com) cuiMdPushTok(tokens, 'com', com)
      if (idx < lines.length - 1) cuiMdPushTok(tokens, 'plain', '\n')
    })
    return tokens
  }

  const kwSet = CUI_MD_KW_MAP[norm] || CUI_MD_KW_MAP.js
  const hasHashCom = norm === 'py' || norm === 'sh' || norm === 'ps'
  const hasSlashCom = norm === 'js' || norm === 'go' || norm === 'rust' || norm === 'c' || norm === 'plain'
  const hasSqlCom = norm === 'sql'
  const isShell = norm === 'sh' || norm === 'ps'

  let i = 0
  while (i < src.length) {
    const ch = src[i]

    if (hasSlashCom && ch === '/' && src[i + 1] === '/') {
      const nl = src.indexOf('\n', i)
      const end = nl < 0 ? src.length : nl
      cuiMdPushTok(tokens, 'com', src.slice(i, end))
      i = end
      continue
    }
    if ((hasSlashCom || hasSqlCom) && ch === '/' && src[i + 1] === '*') {
      const cl = src.indexOf('*/', i + 2)
      const end = cl < 0 ? src.length : cl + 2
      cuiMdPushTok(tokens, 'com', src.slice(i, end))
      i = end
      continue
    }
    if (hasSqlCom && ch === '-' && src[i + 1] === '-') {
      const nl = src.indexOf('\n', i)
      const end = nl < 0 ? src.length : nl
      cuiMdPushTok(tokens, 'com', src.slice(i, end))
      i = end
      continue
    }
    if (hasHashCom && ch === '#' && (i === 0 || /[\s;(]/.test(src[i - 1]))) {
      const nl = src.indexOf('\n', i)
      const end = nl < 0 ? src.length : nl
      cuiMdPushTok(tokens, 'com', src.slice(i, end))
      i = end
      continue
    }

    if (ch === '"' || ch === '\'' || (ch === '`' && !isShell)) {
      const end = cuiMdScanQuoted(src, i, ch, ch === '`')
      cuiMdPushTok(tokens, 'str', src.slice(i, end))
      i = end
      continue
    }

    if (isShell && ch === '$') {
      const vm = src.slice(i).match(/^\$(?:env:[A-Za-z_]\w*|\{[^}\n]+\}|[A-Za-z_]\w*|[?!$@#0-9])/)
      if (vm) {
        cuiMdPushTok(tokens, kwSet.has(vm[0]) ? 'kw' : 'var', vm[0])
        i += vm[0].length
        continue
      }
    }

    if (isShell && ch === '-' && (i === 0 || /\s/.test(src[i - 1]))) {
      const fm = src.slice(i).match(/^--?[A-Za-z][\w-]*/)
      if (fm) {
        cuiMdPushTok(tokens, 'attr', fm[0])
        i += fm[0].length
        continue
      }
    }

    if (ch === '@' && (norm === 'py' || norm === 'js' || norm === 'c')) {
      const dm = src.slice(i).match(/^@[A-Za-z_][\w.]*/)
      if (dm) {
        cuiMdPushTok(tokens, 'meta', dm[0])
        i += dm[0].length
        continue
      }
    }

    if (/[0-9]/.test(ch)) {
      const nm = src.slice(i).match(/^(?:0x[0-9a-fA-F_]+|0b[01_]+|\d[\d_]*(?:\.[\d_]+)?(?:[eE][+-]?\d+)?[nluif]*)\b/)
      if (nm) {
        cuiMdPushTok(tokens, 'num', nm[0])
        i += nm[0].length
        continue
      }
    }

    if (/[A-Za-z_]/.test(ch)) {
      const wm = src.slice(i).match(/^[A-Za-z_][\w-]*/)
      if (wm) {
        const word = wm[0]
        const nextCh = src[i + word.length]
        if (norm === 'sql') {
          if (kwSet.has(word.toUpperCase())) cuiMdPushTok(tokens, 'kw', word)
          else if (nextCh === '(') cuiMdPushTok(tokens, 'fn', word)
          else cuiMdPushTok(tokens, 'plain', word)
        } else if (kwSet.has(word)) {
          cuiMdPushTok(tokens, 'kw', word)
        } else if (CUI_MD_TYPE_RE.test(word) || (norm !== 'sh' && norm !== 'ps' && /^[A-Z][A-Za-z0-9]{2,}$/.test(word))) {
          cuiMdPushTok(tokens, 'type', word)
        } else if (nextCh === '(') {
          cuiMdPushTok(tokens, 'fn', word)
        } else {
          cuiMdPushTok(tokens, 'plain', word)
        }
        i += word.length
        continue
      }
    }

    if (/[=<>!+\-*/%&|^~?:]+/.test(ch)) {
      const om = src.slice(i).match(/^[=<>!+\-*/%&|^~?:]{1,3}/)
      if (om) {
        cuiMdPushTok(tokens, 'op', om[0])
        i += om[0].length
        continue
      }
    }

    cuiMdPushTok(tokens, 'plain', ch)
    i += 1
  }
  return tokens
}

// ---------------------------------------------------------------------------
// Zero-dependency LaTeX -> React MathML Engine (pure h() nodes, zero innerHTML)
// ---------------------------------------------------------------------------

const CUI_MATHML_NS = 'http://www.w3.org/1998/Math/MathML'

const CUI_LATEX_GREEK = {
  alpha: '\u03b1', beta: '\u03b2', gamma: '\u03b3', delta: '\u03b4', epsilon: '\u03f5', varepsilon: '\u03b5',
  zeta: '\u03b6', eta: '\u03b7', theta: '\u03b8', vartheta: '\u03d1', iota: '\u03b9', kappa: '\u03ba',
  lambda: '\u03bb', mu: '\u03bc', nu: '\u03bd', xi: '\u03be', pi: '\u03c0', varpi: '\u03d6',
  rho: '\u03c1', varrho: '\u03f1', sigma: '\u03c3', varsigma: '\u03c2', tau: '\u03c4', upsilon: '\u03c5',
  phi: '\u03d5', varphi: '\u03c6', chi: '\u03c7', psi: '\u03c8', omega: '\u03c9',
  Gamma: '\u0393', Delta: '\u0394', Theta: '\u0398', Lambda: '\u039b', Xi: '\u039e', Pi: '\u03a0',
  Sigma: '\u03a3', Upsilon: '\u03a5', Phi: '\u03a6', Psi: '\u03a8', Omega: '\u03a9',
}

const CUI_LATEX_IDENT_SYM = {
  infty: '\u221e', partial: '\u2202', nabla: '\u2207', hbar: '\u210f', ell: '\u2113',
  emptyset: '\u2205', varnothing: '\u2205', wp: '\u2118', Re: '\u211c', Im: '\u2111', aleph: '\u2135',
  cdots: '\u22ef', ldots: '\u2026', dots: '\u2026', vdots: '\u22ee', ddots: '\u22f1',
  prime: '\u2032', degree: '\u00b0',
}

const CUI_LATEX_OP_SYM = {
  times: '\u00d7', cdot: '\u00b7', div: '\u00f7', pm: '\u00b1', mp: '\u2213', ast: '\u2217', star: '\u22c6',
  circ: '\u2218', bullet: '\u2219', oplus: '\u2295', ominus: '\u2296', otimes: '\u2297', odot: '\u2299',
  le: '\u2264', leq: '\u2264', ge: '\u2265', geq: '\u2265', ne: '\u2260', neq: '\u2260',
  approx: '\u2248', equiv: '\u2261', sim: '\u223c', simeq: '\u2243', cong: '\u2245', propto: '\u221d',
  ll: '\u226a', gg: '\u226b', prec: '\u227a', succ: '\u227b',
  to: '\u2192', rightarrow: '\u2192', getsto: '\u2190', leftarrow: '\u2190', leftrightarrow: '\u2194',
  Rightarrow: '\u21d2', Leftarrow: '\u21d0', Leftrightarrow: '\u21d4', implies: '\u27f9', iff: '\u27fa',
  mapsto: '\u21a6', uparrow: '\u2191', downarrow: '\u2193',
  in: '\u2208', notin: '\u2209', ni: '\u220b', subset: '\u2282', subseteq: '\u2286', supset: '\u2283', supseteq: '\u2287',
  cup: '\u222a', cap: '\u2229', setminus: '\u2216', uplus: '\u228e',
  forall: '\u2200', exists: '\u2203', nexists: '\u2204', neg: '\u00ac', lnot: '\u00ac', land: '\u2227', wedge: '\u2227', lor: '\u2228', vee: '\u2228',
  perp: '\u22a5', parallel: '\u2225', mid: '|', nmid: '\u2224', angle: '\u2220', triangle: '\u25b3',
  colon: ':', langle: '\u27e8', rangle: '\u27e9', lfloor: '\u230a', rfloor: '\u230b', lceil: '\u2308', rceil: '\u2309',
  '\\{': '{', '\\}': '}', '\\|': '\u2016', '\\$': '$', '\\%': '%', '\\&': '&', '\\#': '#', '\\_': '_',
}

const CUI_LATEX_BIG_OPS = {
  sum: '\u2211', prod: '\u220f', coprod: '\u2210',
  int: '\u222b', iint: '\u222c', iiint: '\u222d', oint: '\u222e',
  bigcup: '\u22c3', bigcap: '\u22c2', bigoplus: '\u2295', bigotimes: '\u2297', bigvee: '\u22c1', bigwedge: '\u22c0',
}

const CUI_LATEX_LIMIT_WORDS = new Set(['lim', 'limsup', 'liminf', 'sup', 'inf', 'max', 'min', 'arg', 'det', 'Pr', 'gcd'])

const CUI_LATEX_FUNC_NAMES = new Set([
  'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh',
  'log', 'ln', 'lg', 'exp', 'mod', 'bmod', 'pmod', 'rank', 'dim', 'ker', 'deg', 'tr', 'diag', 'sgn', 'hom',
])

const CUI_LATEX_ACCENTS = {
  hat: ['over', '\u02c6'], widehat: ['over', '\u02c6'],
  bar: ['over', '\u00af'], overline: ['over', '\u00af'],
  underline: ['under', '\u005f'],
  vec: ['over', '\u2192'],
  tilde: ['over', '\u02dc'], widetilde: ['over', '\u02dc'],
  dot: ['over', '\u02d9'], ddot: ['over', '\u00a8'],
  overbrace: ['over', '\u23de'], underbrace: ['under', '\u23df'],
}

const CUI_LATEX_BB_MAP = {
  A: '\ud835\udd38', B: '\ud835\udd39', C: '\u2102', D: '\ud835\udd3b', E: '\ud835\udd3c', F: '\ud835\udd3d', G: '\ud835\udd3e',
  H: '\u210d', I: '\ud835\udd40', J: '\ud835\udd41', K: '\ud835\udd42', L: '\ud835\udd43', M: '\ud835\udd44', N: '\u2115',
  O: '\ud835\udd46', P: '\u2119', Q: '\u211a', R: '\u211d', S: '\ud835\udd4a', T: '\ud835\udd4b', U: '\ud835\udd4c',
  V: '\ud835\udd4d', W: '\ud835\udd4e', X: '\ud835\udd4f', Y: '\ud835\udd50', Z: '\u2124',
}

const CUI_LATEX_CAL_MAP = {
  A: '\ud835\udc9c', B: '\u212c', C: '\ud835\udc9e', D: '\ud835\udc9f', E: '\u2130', F: '\u2131', G: '\ud835\udca2',
  H: '\u210b', I: '\u2110', J: '\ud835\udca5', K: '\ud835\udca6', L: '\u2112', M: '\u2133', N: '\ud835\udca9',
  O: '\ud835\udcaa', P: '\ud835\udcab', Q: '\ud835\udcac', R: '\u211b', S: '\ud835\udcae', T: '\ud835\udcaf', U: '\ud835\udcb0',
  V: '\ud835\udcb1', W: '\ud835\udcb2', X: '\ud835\udcb3', Y: '\ud835\udcb4', Z: '\ud835\udcb5',
}

const CUI_LATEX_SPACE_CMDS = new Set([',', ';', ':', '!', 'quad', 'qquad', ' '])
const CUI_LATEX_SIZE_CMDS = new Set(['big', 'Big', 'bigg', 'Bigg', 'bigl', 'bigr', 'Bigl', 'Bigr', 'biggl', 'biggr', 'Biggl', 'Biggr', 'displaystyle', 'textstyle', 'scriptstyle', 'limits', 'nolimits'])

const CUI_LATEX_ENV_DELIMS = {
  matrix: ['', ''],
  pmatrix: ['(', ')'],
  bmatrix: ['[', ']'],
  Bmatrix: ['{', '}'],
  vmatrix: ['|', '|'],
  Vmatrix: ['\u2016', '\u2016'],
  cases: ['{', ''],
  aligned: ['', ''],
  align: ['', ''],
  'align*': ['', ''],
  gather: ['', ''],
  'gather*': ['', ''],
  array: ['', ''],
}

function cuiLatexReadRawBraced(src, pos) {
  let i = pos
  while (i < src.length && /\s/.test(src[i])) i += 1
  if (i >= src.length) return { text: '', next: i }
  if (src[i] !== '{') return { text: src[i], next: i + 1 }
  let depth = 1
  let j = i + 1
  while (j < src.length && depth > 0) {
    if (src[j] === '\\' && j + 1 < src.length) {
      j += 2
      continue
    }
    if (src[j] === '{') depth += 1
    else if (src[j] === '}') depth -= 1
    j += 1
  }
  return { text: src.slice(i + 1, Math.max(i + 1, j - 1)), next: j }
}

function cuiLatexParseDelim(src, pos) {
  let i = pos
  while (i < src.length && /\s/.test(src[i])) i += 1
  if (i >= src.length) return { delim: '', next: i }
  if (src[i] === '.') return { delim: '', next: i + 1 }
  if (src[i] === '\\') {
    const m = src.slice(i + 1).match(/^(?:[{}|]|langle|rangle|lfloor|rfloor|lceil|rceil)/)
    if (m) {
      const sym = CUI_LATEX_OP_SYM[m[0] === '{' || m[0] === '}' || m[0] === '|' ? `\\${m[0]}` : m[0]] || m[0]
      return { delim: sym, next: i + 1 + m[0].length }
    }
    return { delim: '', next: i + 1 }
  }
  return { delim: src[i], next: i + 1 }
}

function cuiLatexCompile(rawTex, display = false, keyPrefix = 'm') {
  const src = String(rawTex || '').trim()
  let pos = 0
  let uid = 0
  const nk = tag => `${keyPrefix}-${tag}-${uid += 1}`

  const mh = (tag, props, ...children) => h(tag, props ? { key: nk(tag), ...props } : { key: nk(tag) }, ...children)

  const skipWs = () => {
    while (pos < src.length && /\s/.test(src[pos])) pos += 1
  }

  const wrapRow = items => (items.length === 1 ? items[0] : mh('mrow', null, ...items))

  const readEnvBody = envName => {
    const endMarker = `\\end{${envName}}`
    const beginPrefix = `\\begin{${envName}}`
    let depth = 1
    const start = pos
    while (pos < src.length && depth > 0) {
      if (src.startsWith(endMarker, pos)) {
        depth -= 1
        if (depth === 0) {
          const body = src.slice(start, pos)
          pos += endMarker.length
          return body
        }
        pos += endMarker.length
        continue
      }
      if (src.startsWith(beginPrefix, pos)) {
        depth += 1
        pos += beginPrefix.length
        continue
      }
      pos += 1
    }
    return src.slice(start)
  }

  const splitTopCells = body => {
    const rows = []
    let curRow = []
    let curCell = ''
    let brace = 0
    let envDepth = 0
    let idx = 0
    while (idx < body.length) {
      if (body.startsWith('\\begin{', idx)) {
        envDepth += 1
        curCell += '\\begin{'
        idx += 7
        continue
      }
      if (body.startsWith('\\end{', idx)) {
        if (envDepth > 0) envDepth -= 1
        curCell += '\\end{'
        idx += 5
        continue
      }
      const ch = body[idx]
      if (ch === '{') brace += 1
      else if (ch === '}' && brace > 0) brace -= 1
      if (brace === 0 && envDepth === 0) {
        if (body[idx] === '\\' && body[idx + 1] === '\\') {
          curRow.push(curCell.trim())
          rows.push(curRow)
          curRow = []
          curCell = ''
          idx += 2
          continue
        }
        if (ch === '&') {
          curRow.push(curCell.trim())
          curCell = ''
          idx += 1
          continue
        }
      }
      curCell += ch
      idx += 1
    }
    curRow.push(curCell.trim())
    if (curRow.some(Boolean) || rows.length === 0) rows.push(curRow)
    return rows
  }

  const parseAtom = (depth) => {
    skipWs()
    if (pos >= src.length || depth > 24) return null
    const ch = src[pos]
    if (ch === '}') return null

    if (ch === '{') {
      pos += 1
      const items = parseSeq(depth + 1, '}', '')
      if (src[pos] === '}') pos += 1
      return wrapRow(items)
    }

    if (ch === '\\') {
      pos += 1
      if (pos >= src.length) return null
      const escCh = src[pos]
      if (!/[A-Za-z]/.test(escCh)) {
        pos += 1
        if (CUI_LATEX_SPACE_CMDS.has(escCh)) {
          return mh('mspace', { width: escCh === ' ' ? '0.28em' : '0.16em' })
        }
        const sym = CUI_LATEX_OP_SYM[`\\${escCh}`]
        if (sym) return mh('mo', null, sym)
        return mh('mo', null, escCh)
      }
      const cm = src.slice(pos).match(/^[A-Za-z]+/)
      const cmd = cm ? cm[0] : ''
      pos += cmd.length

      if (CUI_LATEX_SPACE_CMDS.has(cmd)) {
        return mh('mspace', { width: cmd === 'qquad' ? '1.6em' : '0.85em' })
      }
      if (CUI_LATEX_SIZE_CMDS.has(cmd)) {
        return parseAtom(depth + 1)
      }

      if (cmd === 'left') {
        const lInfo = cuiLatexParseDelim(src, pos)
        pos = lInfo.next
        const inner = parseSeq(depth + 1, '', '\\right')
        let rDelim = ''
        if (src.startsWith('\\right', pos)) {
          pos += 6
          const rInfo = cuiLatexParseDelim(src, pos)
          pos = rInfo.next
          rDelim = rInfo.delim
        }
        const children = []
        if (lInfo.delim) children.push(mh('mo', { stretchy: 'true', fence: 'true' }, lInfo.delim))
        children.push(...inner)
        if (rDelim) children.push(mh('mo', { stretchy: 'true', fence: 'true' }, rDelim))
        return wrapRow(children)
      }

      if (cmd === 'begin') {
        const envInfo = cuiLatexReadRawBraced(src, pos)
        pos = envInfo.next
        const envName = envInfo.text.trim()
        if (envName === 'array') {
          const specPeek = src.slice(pos).trimStart()
          if (specPeek.startsWith('{')) {
            const spec = cuiLatexReadRawBraced(src, pos)
            pos = spec.next
          }
        }
        const body = readEnvBody(envName)
        const rows = splitTopCells(body)
        const mrows = rows.map(row =>
          mh('mtr', null, ...row.map((cell, ci) =>
            mh('mtd', envName === 'cases' || envName === 'aligned' ? { columnalign: ci % 2 === 0 ? 'right' : 'left' } : null, cuiLatexCompile(cell, false, nk(`c${ci}`))),
          )),
        )
        const tbl = mh('mtable', { rowspacing: '0.35ex', columnspacing: '0.7em' }, ...mrows)
        const delims = CUI_LATEX_ENV_DELIMS[envName] || ['', '']
        if (!delims[0] && !delims[1]) return tbl
        const rowChildren = []
        if (delims[0]) rowChildren.push(mh('mo', { stretchy: 'true', fence: 'true' }, delims[0]))
        rowChildren.push(tbl)
        if (delims[1]) rowChildren.push(mh('mo', { stretchy: 'true', fence: 'true' }, delims[1]))
        return mh('mrow', null, ...rowChildren)
      }

      if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac' || cmd === 'cfrac') {
        const num = parseAtom(depth + 1) || mh('mrow', null)
        const den = parseAtom(depth + 1) || mh('mrow', null)
        return mh('mfrac', null, num, den)
      }

      if (cmd === 'binom') {
        const top = parseAtom(depth + 1) || mh('mrow', null)
        const bot = parseAtom(depth + 1) || mh('mrow', null)
        return mh('mrow', null,
          mh('mo', { fence: 'true', stretchy: 'true' }, '('),
          mh('mfrac', { linethickness: '0' }, top, bot),
          mh('mo', { fence: 'true', stretchy: 'true' }, ')'),
        )
      }

      if (cmd === 'sqrt') {
        skipWs()
        if (src[pos] === '[') {
          const closeBr = src.indexOf(']', pos + 1)
          const idxTex = closeBr > pos ? src.slice(pos + 1, closeBr) : ''
          pos = closeBr > pos ? closeBr + 1 : pos + 1
          const base = parseAtom(depth + 1) || mh('mrow', null)
          const indexEl = cuiLatexCompile(idxTex, false, nk('rt'))
          return mh('mroot', null, base, indexEl)
        }
        const inner = parseAtom(depth + 1) || mh('mrow', null)
        return mh('msqrt', null, inner)
      }

      if (CUI_LATEX_ACCENTS[cmd]) {
        const [kind, mark] = CUI_LATEX_ACCENTS[cmd]
        const base = parseAtom(depth + 1) || mh('mrow', null)
        const accentEl = mh('mo', { accent: 'true', stretchy: 'true' }, mark)
        return mh(kind === 'under' ? 'munder' : 'mover', { accent: 'true' }, base, accentEl)
      }

      if (cmd === 'text' || cmd === 'textrm' || cmd === 'mbox') {
        const txt = cuiLatexReadRawBraced(src, pos)
        pos = txt.next
        return mh('mtext', null, txt.text)
      }

      if (cmd === 'mathrm' || cmd === 'operatorname') {
        const txt = cuiLatexReadRawBraced(src, pos)
        pos = txt.next
        return mh('mi', { mathvariant: 'normal' }, txt.text)
      }

      if (cmd === 'mathbf' || cmd === 'boldsymbol' || cmd === 'bm') {
        const inner = parseAtom(depth + 1) || mh('mrow', null)
        return mh('mstyle', { fontweight: 'bold', mathvariant: 'bold' }, inner)
      }

      if (cmd === 'mathbb' || cmd === 'mathcal' || cmd === 'mathsf' || cmd === 'mathtt' || cmd === 'mathit') {
        const rawArg = cuiLatexReadRawBraced(src, pos)
        pos = rawArg.next
        if (cmd === 'mathbb' || cmd === 'mathcal') {
          const table = cmd === 'mathbb' ? CUI_LATEX_BB_MAP : CUI_LATEX_CAL_MAP
          const mapped = rawArg.text.split('').map(c => table[c] || c).join('')
          return mh('mi', { mathvariant: 'normal' }, mapped)
        }
        const variantMap = { mathsf: 'sans-serif', mathtt: 'monospace', mathit: 'italic' }
        return mh('mi', { mathvariant: variantMap[cmd] || 'normal' }, rawArg.text)
      }

      if (CUI_LATEX_GREEK[cmd]) return mh('mi', null, CUI_LATEX_GREEK[cmd])
      if (CUI_LATEX_IDENT_SYM[cmd]) return mh('mi', null, CUI_LATEX_IDENT_SYM[cmd])
      if (CUI_LATEX_BIG_OPS[cmd]) {
        return { _el: mh('mo', { largeop: 'true', movablelimits: 'true' }, CUI_LATEX_BIG_OPS[cmd]), _movable: true }
      }
      if (CUI_LATEX_LIMIT_WORDS.has(cmd)) {
        return { _el: mh('mo', { movablelimits: 'true' }, cmd), _movable: true }
      }
      if (CUI_LATEX_FUNC_NAMES.has(cmd)) return mh('mi', { mathvariant: 'normal' }, cmd)
      if (CUI_LATEX_OP_SYM[cmd]) return mh('mo', null, CUI_LATEX_OP_SYM[cmd])

      return mh('mtext', null, `\\${cmd}`)
    }

    if (/[0-9]/.test(ch)) {
      const m = src.slice(pos).match(/^[0-9]+(?:\.[0-9]+)?/)
      pos += m[0].length
      return mh('mn', null, m[0])
    }

    if (/[A-Za-z]/.test(ch)) {
      pos += 1
      return mh('mi', null, ch)
    }

    if (ch === '+' || ch === '-' || ch === '=' || ch === '<' || ch === '>' || ch === '!' || ch === ',' || ch === ':' || ch === ';' || ch === '|' || ch === '/' || ch === '*' || ch === '(' || ch === ')' || ch === '[' || ch === ']') {
      pos += 1
      return mh('mo', ch === '(' || ch === ')' || ch === '[' || ch === ']' ? { fence: 'true' } : null, ch === '-' ? '\u2212' : ch)
    }

    pos += 1
    return mh('mo', null, ch)
  }

  const parseWithScripts = (depth) => {
    const rawBase = parseAtom(depth)
    if (!rawBase) return null
    let base = rawBase._el ? rawBase._el : rawBase
    const movable = Boolean(rawBase._movable)
    let sub = null
    let sup = null
    while (pos < src.length) {
      skipWs()
      if (src[pos] === '_' && sub === null) {
        pos += 1
        const s = parseAtom(depth + 1)
        sub = s && s._el ? s._el : (s || mh('mrow', null))
        continue
      }
      if (src[pos] === '^' && sup === null) {
        pos += 1
        const s = parseAtom(depth + 1)
        sup = s && s._el ? s._el : (s || mh('mrow', null))
        continue
      }
      if (src[pos] === '\'') {
        pos += 1
        const primeEl = mh('mo', null, '\u2032')
        sup = sup ? mh('mrow', null, sup, primeEl) : primeEl
        continue
      }
      break
    }
    if (sub && sup) {
      return mh(movable && display ? 'munderover' : 'msubsup', null, base, sub, sup)
    }
    if (sub) {
      return mh(movable && display ? 'munder' : 'msub', null, base, sub)
    }
    if (sup) {
      return mh(movable && display ? 'mover' : 'msup', null, base, sup)
    }
    return base
  }

  const parseSeq = (depth, stopChar, stopCmd) => {
    const nodes = []
    while (pos < src.length) {
      skipWs()
      if (pos >= src.length) break
      if (stopChar && src[pos] === stopChar) break
      if (stopCmd && src.startsWith(stopCmd, pos)) break
      const before = pos
      const node = parseWithScripts(depth)
      if (node) nodes.push(node)
      else if (pos === before) pos += 1
    }
    return nodes
  }

  const rootItems = parseSeq(0, '', '')
  return rootItems.length === 1 ? rootItems[0] : mh('mrow', null, ...rootItems)
}

export function cuiMdRenderLatex(tex, { display = false, keyPrefix = 'math' } = {}) {
  const src = String(tex || '').trim()
  if (!src) return null
  return h(
    'math',
    {
      xmlns: CUI_MATHML_NS,
      display: display ? 'block' : 'inline',
      className: display ? 'cui-md-mathml cui-md-mathml-block' : 'cui-md-mathml',
    },
    cuiLatexCompile(src, display, keyPrefix),
  )
}

function cuiMdFindCodeClose(src, startIdx, tickLen) {
  const n = src.length
  let j = startIdx + tickLen
  if (tickLen === 1) {
    while (j < n) {
      if (src[j] === '\n') return null
      if (src[j] === '`') {
        return { contentEnd: j, nextIdx: j + 1 }
      }
      j += 1
    }
    return null
  }
  const hasOpeningSpace = startIdx + tickLen < n && /[ \t]/.test(src[startIdx + tickLen])
  let firstSingleFallback = -1
  while (j < n) {
    if (src[j] === '\n') break
    if (src[j] === '`') {
      let runLen = 1
      while (j + runLen < n && src[j + runLen] === '`') runLen += 1
      if (runLen === tickLen) {
        return { contentEnd: j, nextIdx: j + runLen }
      }
      if (
        tickLen === 2
        && runLen === 1
        && !hasOpeningSpace
        && firstSingleFallback < 0
        && j > startIdx + tickLen
      ) {
        const tokenSlice = src.slice(startIdx + tickLen, j)
        if (!/\s/.test(tokenSlice)) {
          firstSingleFallback = j
        }
      }
      j += runLen
      continue
    }
    j += 1
  }
  if (firstSingleFallback > startIdx + tickLen) {
    return { contentEnd: firstSingleFallback, nextIdx: firstSingleFallback + 1 }
  }
  return null
}

function cuiMdFindLinkEnd(src, bracketIdx) {
  const n = src.length
  let i = bracketIdx + 1
  let depth = 1
  while (i < n && depth > 0) {
    const ch = src[i]
    if (ch === '\n') return null
    if (ch === '`') {
      const nextTick = src.indexOf('`', i + 1)
      if (nextTick > i && nextTick < src.indexOf('\n', i + 1)) {
        i = nextTick + 1
        continue
      }
    }
    if (ch === '[') depth += 1
    else if (ch === ']') depth -= 1
    i += 1
  }
  if (depth !== 0 || src[i] !== '(') return null
  const labelEnd = i - 1
  let pIdx = i + 1
  let pDepth = 1
  while (pIdx < n && pDepth > 0) {
    const ch = src[pIdx]
    if (ch === '\n') return null
    if (ch === '(') pDepth += 1
    else if (ch === ')') pDepth -= 1
    pIdx += 1
  }
  if (pDepth !== 0) return null
  return {
    label: src.slice(bracketIdx + 1, labelEnd),
    url: src.slice(i + 1, pIdx - 1),
    nextIdx: pIdx,
  }
}

export function cuiMdRenderInline(text, keyPrefix = 'inl', depth = 0) {
  const src = String(text || '')
  if (!src) return null
  if (depth > 4) return src

  const out = []
  let buf = ''
  let i = 0
  let tokenSeq = 0
  const flushBuf = () => {
    if (buf) {
      out.push(buf)
      buf = ''
    }
  }

  while (i < src.length) {
    const ch = src[i]

    if (ch === '\\' && src[i + 1] === '(') {
      const parenMath = cuiMdFindParenMathClose(src, i)
      if (parenMath) {
        flushBuf()
        tokenSeq += 1
        out.push(
          h('span', {
            key: `${keyPrefix}-m-${tokenSeq}`,
            className: 'cui-md-math-inline',
            'data-cui-math': 'inline',
          }, cuiMdRenderLatex(parenMath.tex, { display: false, keyPrefix: `${keyPrefix}-m-${tokenSeq}` })),
        )
        i = parenMath.nextIdx
        continue
      }
    }

    if (ch === '\\' && i + 1 < src.length && /[\\`*_{}[\]()#+\-.!~|>$]/.test(src[i + 1])) {
      buf += src[i + 1]
      i += 2
      continue
    }

    if (ch === '`') {
      let tickLen = 1
      while (i + tickLen < src.length && src[i + tickLen] === '`') tickLen += 1
      const match = cuiMdFindCodeClose(src, i, tickLen)
      if (match) {
        flushBuf()
        const rawCode = src.slice(i + tickLen, match.contentEnd)
        const trimmedCode = (tickLen >= 2 && rawCode.length >= 2 && rawCode.startsWith(' ') && rawCode.endsWith(' ') && rawCode.trim())
          ? rawCode.slice(1, -1)
          : rawCode
        out.push(h('code', { key: `${keyPrefix}-c-${tokenSeq += 1}`, className: 'cui-md-code' }, trimmedCode))
        i = match.nextIdx
        continue
      }
      buf += src.slice(i, i + tickLen)
      i += tickLen
      continue
    }

    if (ch === '$') {
      const dblMath = src[i + 1] === '$' ? cuiMdFindDoubleDollarInline(src, i) : null
      if (dblMath) {
        flushBuf()
        tokenSeq += 1
        out.push(
          h('span', {
            key: `${keyPrefix}-m-${tokenSeq}`,
            className: 'cui-md-math-inline',
            'data-cui-math': 'inline',
          }, cuiMdRenderLatex(dblMath.tex, { display: false, keyPrefix: `${keyPrefix}-m-${tokenSeq}` })),
        )
        i = dblMath.nextIdx
        continue
      }
      const dollarMath = cuiMdFindInlineMathClose(src, i)
      if (dollarMath) {
        flushBuf()
        tokenSeq += 1
        out.push(
          h('span', {
            key: `${keyPrefix}-m-${tokenSeq}`,
            className: 'cui-md-math-inline',
            'data-cui-math': 'inline',
          }, cuiMdRenderLatex(dollarMath.tex, { display: false, keyPrefix: `${keyPrefix}-m-${tokenSeq}` })),
        )
        i = dollarMath.nextIdx
        continue
      }
    }

    if (ch === '[' && src[i - 1] !== '!') {
      const linkMatch = cuiMdFindLinkEnd(src, i)
      if (linkMatch && linkMatch.label.trim()) {
        const safeUrl = cuiMdSanitizeUrl(linkMatch.url)
        flushBuf()
        const linkKids = cuiMdRenderInline(linkMatch.label, `${keyPrefix}-a-${tokenSeq += 1}`, depth + 1)
        if (safeUrl) {
          out.push(
            h('a', {
              key: `${keyPrefix}-l-${tokenSeq}`,
              className: 'cui-md-link',
              href: safeUrl,
              target: '_blank',
              rel: 'noopener noreferrer',
              onClick: e => e.stopPropagation(),
            }, linkKids),
          )
        } else {
          out.push(linkKids)
        }
        i = linkMatch.nextIdx
        continue
      }
    }

    if (ch === '*' && src[i + 1] === '*') {
      const closeIdx = src.indexOf('**', i + 2)
      const lineBreakIdx = src.indexOf('\n', i + 2)
      if (closeIdx > i + 2 && (lineBreakIdx < 0 || closeIdx < lineBreakIdx)) {
        const inner = src.slice(i + 2, closeIdx)
        if (inner.trim()) {
          flushBuf()
          out.push(
            h('strong', { key: `${keyPrefix}-b-${tokenSeq += 1}`, className: 'cui-md-strong' },
              cuiMdRenderInline(inner, `${keyPrefix}-bi-${tokenSeq}`, depth + 1)),
          )
          i = closeIdx + 2
          continue
        }
      }
    }

    if (ch === '~' && src[i + 1] === '~') {
      const closeIdx = src.indexOf('~~', i + 2)
      const lineBreakIdx = src.indexOf('\n', i + 2)
      if (closeIdx > i + 2 && (lineBreakIdx < 0 || closeIdx < lineBreakIdx)) {
        const inner = src.slice(i + 2, closeIdx)
        if (inner.trim()) {
          flushBuf()
          out.push(
            h('del', { key: `${keyPrefix}-s-${tokenSeq += 1}`, className: 'cui-md-del' },
              cuiMdRenderInline(inner, `${keyPrefix}-si-${tokenSeq}`, depth + 1)),
          )
          i = closeIdx + 2
          continue
        }
      }
    }

    if (ch === '*' && src[i + 1] !== '*' && src[i - 1] !== '*' && src[i + 1] && !/\s/.test(src[i + 1])) {
      let closeIdx = i + 1
      let foundClose = -1
      while (closeIdx < src.length) {
        if (src[closeIdx] === '\n') break
        if (src[closeIdx] === '`') {
          const nextTick = src.indexOf('`', closeIdx + 1)
          const nlIdx = src.indexOf('\n', closeIdx + 1)
          if (nextTick > closeIdx && (nlIdx < 0 || nextTick < nlIdx)) {
            closeIdx = nextTick + 1
            continue
          }
        }
        if (src[closeIdx] === '*' && src[closeIdx + 1] !== '*' && !/\s/.test(src[closeIdx - 1])) {
          foundClose = closeIdx
          break
        }
        closeIdx += 1
      }
      if (foundClose > i + 1) {
        flushBuf()
        out.push(
          h('em', { key: `${keyPrefix}-em-${tokenSeq += 1}`, className: 'cui-md-em' },
            cuiMdRenderInline(src.slice(i + 1, foundClose), `${keyPrefix}-emi-${tokenSeq}`, depth + 1)),
        )
        i = foundClose + 1
        continue
      }
    }

    buf += ch
    i += 1
  }
  flushBuf()
  return out.length === 1 ? out[0] : out
}

function cuiMdSplitTableRow(line) {
  let raw = String(line || '').trim()
  if (raw.startsWith('|')) raw = raw.slice(1)
  if (raw.endsWith('|')) raw = raw.slice(0, -1)
  const cells = []
  let cur = ''
  let inTick = false
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i]
    if (ch === '\\' && i + 1 < raw.length && raw[i + 1] === '|') {
      cur += '|'
      i += 1
      continue
    }
    if (ch === '`') inTick = !inTick
    if (ch === '|' && !inTick) {
      cells.push(cur.trim())
      cur = ''
      continue
    }
    cur += ch
  }
  cells.push(cur.trim())
  return cells
}

function cuiMdParseAligns(sepLine, colCount) {
  const rawCells = cuiMdSplitTableRow(sepLine)
  const aligns = []
  for (let idx = 0; idx < colCount; idx += 1) {
    const cell = String(rawCells[idx] || '').trim()
    const left = cell.startsWith(':')
    const right = cell.endsWith(':')
    aligns.push(left && right ? 'center' : (right ? 'right' : 'left'))
  }
  return aligns
}

function cuiMdMatchSingleLineMath(line) {
  const t = String(line || '').trim()
  if (t.length >= 5 && t.startsWith('$$') && t.endsWith('$$')) {
    return t.slice(2, -2).trim()
  }
  if (t.length >= 5 && t.startsWith('\\[') && t.endsWith('\\]')) {
    return t.slice(2, -2).trim()
  }
  return null
}

function cuiMdIsMathBlockOpen(line) {
  const t = String(line || '').trim()
  if (t === '$$' || t.startsWith('$$')) return '$$'
  if (t === '\\[' || t.startsWith('\\[')) return '\\['
  return ''
}

function cuiMdIsBlockStart(lines, idx) {
  const line = lines[idx]
  if (!line || !line.trim()) return true
  if (CUI_MD_FENCE_OPEN_RE.test(line)) return true
  if (cuiMdMatchSingleLineMath(line) !== null || cuiMdIsMathBlockOpen(line)) return true
  if (CUI_MD_HEADING_RE.test(line)) return true
  if (CUI_MD_HR_RE.test(line)) return true
  if (CUI_MD_QUOTE_RE.test(line)) return true
  if (CUI_MD_UL_RE.test(line) || CUI_MD_OL_RE.test(line)) return true
  if (idx + 1 < lines.length && line.includes('|') && CUI_MD_TABLE_SEP_RE.test(lines[idx + 1])) return true
  return false
}

function cuiMdParseListItem(line) {
  let m = line.match(CUI_MD_UL_RE)
  if (m) {
    const body = m[3]
    const taskMatch = body.match(CUI_MD_TASK_PREFIX_RE)
    return {
      ordered: false,
      indent: m[1].length,
      checked: taskMatch ? taskMatch[1] !== ' ' : null,
      text: taskMatch ? taskMatch[2] : body,
      extraLines: [],
    }
  }
  m = line.match(CUI_MD_OL_RE)
  if (m) {
    const body = m[3]
    const taskMatch = body.match(CUI_MD_TASK_PREFIX_RE)
    return {
      ordered: true,
      indent: m[1].length,
      checked: taskMatch ? taskMatch[1] !== ' ' : null,
      text: taskMatch ? taskMatch[2] : body,
      extraLines: [],
    }
  }
  return null
}

export function cuiMdParseBlocks(rawText, { dedupeTitle = '' } = {}) {
  const normalized = String(rawText || '').replace(/\r\n?/g, '\n')
  if (!normalized.trim()) return []
  const lines = normalized.split('\n')
  const blocks = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    if (!line || !line.trim()) {
      i += 1
      continue
    }

    const fenceMatch = line.match(CUI_MD_FENCE_OPEN_RE)
    if (fenceMatch) {
      const fenceChar = fenceMatch[1][0]
      const fenceLen = fenceMatch[1].length
      const lang = String(fenceMatch[2] || '').trim().split(/\s+/)[0] || ''
      const closeRe = new RegExp(`^ {0,3}${fenceChar}{${fenceLen},}\\s*$`)
      const codeLines = []
      i += 1
      while (i < lines.length && !closeRe.test(lines[i])) {
        codeLines.push(lines[i])
        i += 1
      }
      if (i < lines.length && closeRe.test(lines[i])) i += 1
      blocks.push({ kind: 'code', lang, code: codeLines.join('\n') })
      continue
    }

    const singleMath = cuiMdMatchSingleLineMath(line)
    if (singleMath !== null) {
      blocks.push({ kind: 'math', tex: singleMath })
      i += 1
      continue
    }

    const mathOpen = cuiMdIsMathBlockOpen(line)
    if (mathOpen) {
      const closeToken = mathOpen === '$$' ? '$$' : '\\]'
      const tOpen = line.trim()
      const firstBody = tOpen.slice(2).trim()
      const mathLines = firstBody ? [firstBody] : []
      i += 1
      while (i < lines.length) {
        const curTrim = lines[i].trim()
        if (curTrim === closeToken) {
          i += 1
          break
        }
        if (curTrim.endsWith(closeToken)) {
          const tail = curTrim.slice(0, -2).trim()
          if (tail) mathLines.push(tail)
          i += 1
          break
        }
        mathLines.push(lines[i])
        i += 1
      }
      blocks.push({ kind: 'math', tex: mathLines.join('\n').trim() })
      continue
    }

    const headingMatch = line.match(CUI_MD_HEADING_RE)
    if (headingMatch) {
      const level = Math.min(4, headingMatch[1].length)
      const hText = headingMatch[2].trim()
      i += 1
      if (
        blocks.length === 0
        && level === 1
        && dedupeTitle
        && cuiMdNormalizeHeadingKey(hText) === cuiMdNormalizeHeadingKey(dedupeTitle)
      ) {
        continue
      }
      blocks.push({ kind: 'heading', level, text: hText })
      continue
    }

    if (CUI_MD_HR_RE.test(line)) {
      blocks.push({ kind: 'hr' })
      i += 1
      continue
    }

    if (CUI_MD_QUOTE_RE.test(line)) {
      const qLines = []
      while (i < lines.length) {
        const qm = lines[i].match(CUI_MD_QUOTE_RE)
        if (!qm) break
        qLines.push(qm[1])
        i += 1
      }
      blocks.push({ kind: 'quote', lines: qLines })
      continue
    }

    if (i + 1 < lines.length && line.includes('|') && CUI_MD_TABLE_SEP_RE.test(lines[i + 1])) {
      const headers = cuiMdSplitTableRow(line)
      const aligns = cuiMdParseAligns(lines[i + 1], headers.length)
      const rows = []
      i += 2
      while (i < lines.length && lines[i].trim() && lines[i].includes('|') && !CUI_MD_FENCE_OPEN_RE.test(lines[i])) {
        const cells = cuiMdSplitTableRow(lines[i])
        while (cells.length < headers.length) cells.push('')
        rows.push(cells.slice(0, headers.length))
        i += 1
      }
      blocks.push({ kind: 'table', headers, aligns, rows })
      continue
    }

    const firstItem = cuiMdParseListItem(line)
    if (firstItem) {
      const ordered = firstItem.ordered
      const baseIndent = firstItem.indent
      const items = [firstItem]
      i += 1
      while (i < lines.length) {
        const cur = lines[i]
        if (!cur || !cur.trim()) {
          const nextNonEmpty = lines[i + 1]
          const nextParsed = nextNonEmpty ? cuiMdParseListItem(nextNonEmpty) : null
          if (nextParsed && nextParsed.ordered === ordered && nextParsed.indent <= baseIndent + 1) {
            i += 1
            continue
          }
          break
        }
        const parsedItem = cuiMdParseListItem(cur)
        if (parsedItem) {
          if (parsedItem.indent >= baseIndent + 2) {
            items[items.length - 1].extraLines.push({
              sub: true,
              checked: parsedItem.checked,
              text: parsedItem.text,
            })
            i += 1
            continue
          }
          if (parsedItem.ordered === ordered) {
            items.push(parsedItem)
            i += 1
            continue
          }
          break
        }
        if (/^ {2,}\S/.test(cur) && !CUI_MD_FENCE_OPEN_RE.test(cur)) {
          items[items.length - 1].extraLines.push({ sub: false, text: cur.trim() })
          i += 1
          continue
        }
        break
      }
      blocks.push({ kind: 'list', ordered, items })
      continue
    }

    const paraLines = [line]
    i += 1
    while (i < lines.length && lines[i] && lines[i].trim() && !cuiMdIsBlockStart(lines, i)) {
      paraLines.push(lines[i])
      i += 1
    }
    blocks.push({ kind: 'para', text: paraLines.join('\n') })
  }

  return blocks
}

function cuiMdCopyToClipboard(text) {
  const val = String(text || '')
  if (!val) return false
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      void navigator.clipboard.writeText(val).catch(() => {})
      return true
    }
  } catch {}
  try {
    if (typeof document !== 'undefined' && document.body) {
      const ta = document.createElement('textarea')
      ta.value = val
      ta.setAttribute('readonly', '')
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand && document.execCommand('copy')
      document.body.removeChild(ta)
      return Boolean(ok)
    }
  } catch {}
  return false
}

function CuiMdMathBlock({ tex, keyPrefix = 'mblk', asFence = false }) {
  const [copied, setCopied] = React.useState(false)
  const timerRef = React.useRef(null)
  const mathNode = React.useMemo(
    () => cuiMdRenderLatex(tex, { display: true, keyPrefix }),
    [tex, keyPrefix],
  )

  React.useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current)
  }, [])

  const onCopy = e => {
    e.stopPropagation()
    cuiMdCopyToClipboard(tex)
    setCopied(true)
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setCopied(false), 1500)
  }

  return h(
    'div',
    {
      className: 'cui-md-math-block',
      'data-cui-math': 'block',
      'data-cui-math-fence': asFence ? '1' : undefined,
    },
    h('button', {
      type: 'button',
      className: 'cui-md-math-copy',
      'data-copied': copied ? '1' : '0',
      onClick: onCopy,
    }, copied ? bi('已复制', 'Copied') : bi('复制公式', 'Copy LaTeX')),
    h('div', { className: 'cui-md-math-scroll' }, mathNode),
  )
}

function CuiMdCodeBlock({ lang, code }) {
  const [copied, setCopied] = React.useState(false)
  const timerRef = React.useRef(null)
  const normLang = cuiMdNormalizeLang(lang)
  const tokens = React.useMemo(
    () => (normLang === 'math' ? [] : cuiMdHighlightCode(code, normLang)),
    [code, normLang],
  )

  React.useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current)
  }, [])

  if (normLang === 'math') {
    return h(CuiMdMathBlock, { tex: code, asFence: true })
  }

  const onCopy = e => {
    e.stopPropagation()
    cuiMdCopyToClipboard(code)
    setCopied(true)
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setCopied(false), 1500)
  }

  return h(
    'div',
    { className: 'cui-md-codeblock' },
    h(
      'div',
      { className: 'cui-md-codehead' },
      h('span', { className: 'cui-md-codelang' }, lang ? lang.toUpperCase() : 'CODE'),
      h('button', {
        type: 'button',
        className: 'cui-md-codecopy',
        'data-copied': copied ? '1' : '0',
        onClick: onCopy,
      }, copied ? bi('已复制', 'Copied') : bi('复制', 'Copy')),
    ),
    h(
      'pre',
      { className: 'cui-md-pre' },
      h(
        'code',
        { 'data-lang': normLang, 'data-highlighted': '1' },
        tokens.map((tok, ti) => (
          tok.type === 'plain'
            ? tok.text
            : h('span', { key: `hl-${ti}`, className: `cui-hl-${tok.type}` }, tok.text)
        )),
      ),
    ),
  )
}

function cuiMdRenderParagraphLines(rawText, keyPrefix) {
  const parts = String(rawText || '').split('\n')
  if (parts.length === 1) return cuiMdRenderInline(parts[0], keyPrefix)
  const out = []
  parts.forEach((ln, idx) => {
    if (idx > 0) out.push(h('br', { key: `${keyPrefix}-br-${idx}` }))
    out.push(cuiMdRenderInline(ln, `${keyPrefix}-l-${idx}`))
  })
  return out
}

export function CuiMarkdownBody({
  text = '',
  className = '',
  style = null,
  dedupeTitle = '',
  allowRawToggle = false,
}) {
  const [rawMode, setRawMode] = React.useState(false)
  const rawText = String(text || '')
  const showToggle = Boolean(allowRawToggle && cuiMdHasMarkup(rawText))
  const blocks = React.useMemo(
    () => (rawMode ? [] : cuiMdParseBlocks(rawText, { dedupeTitle })),
    [rawMode, rawText, dedupeTitle],
  )
  const rootCls = className ? `${className} cui-md` : 'cui-md'

  return h(
    'div',
    {
      className: rootCls,
      style: style || undefined,
      'data-cui-md': rawMode ? 'raw' : '1',
    },
    showToggle
      ? h(
          'div',
          { className: 'cui-md-toolbar' },
          h('button', {
            type: 'button',
            className: 'cui-md-raw-btn',
            'data-cui-md-raw-toggle': '1',
            'data-active': rawMode ? '1' : '0',
            onClick: e => {
              e.stopPropagation()
              setRawMode(v => !v)
            },
          }, rawMode ? bi('排版视图', 'Formatted') : bi('源码', 'Raw')),
        )
      : null,
    rawMode
      ? h('div', { className: 'cui-md-raw' }, rawText)
      : blocks.map((blk, bIdx) => {
          const bKey = `blk-${bIdx}`
          if (blk.kind === 'heading') {
            return h('div', {
              key: bKey,
              role: 'heading',
              'aria-level': blk.level,
              className: `cui-md-h cui-md-h${blk.level}`,
            }, cuiMdRenderInline(blk.text, bKey))
          }
          if (blk.kind === 'hr') {
            return h('hr', { key: bKey, className: 'cui-md-hr' })
          }
          if (blk.kind === 'code') {
            return h(CuiMdCodeBlock, { key: bKey, lang: blk.lang, code: blk.code })
          }
          if (blk.kind === 'math') {
            return h(CuiMdMathBlock, { key: bKey, tex: blk.tex, keyPrefix: bKey })
          }
          if (blk.kind === 'quote') {
            const qParas = blk.lines.join('\n').split(/\n{2,}/)
            return h(
              'blockquote',
              { key: bKey, className: 'cui-md-quote' },
              qParas.map((qp, qi) => h('p', { key: `${bKey}-q-${qi}`, className: 'cui-md-p' }, cuiMdRenderParagraphLines(qp, `${bKey}-q-${qi}`))),
            )
          }
          if (blk.kind === 'table') {
            return h(
              'div',
              { key: bKey, className: 'cui-md-table-wrap' },
              h(
                'table',
                { className: 'cui-md-table' },
                h(
                  'thead',
                  null,
                  h(
                    'tr',
                    null,
                    blk.headers.map((hd, hi) =>
                      h('th', {
                        key: `${bKey}-th-${hi}`,
                        style: blk.aligns[hi] !== 'left' ? { textAlign: blk.aligns[hi] } : undefined,
                      }, cuiMdRenderInline(hd, `${bKey}-th-${hi}`)),
                    ),
                  ),
                ),
                blk.rows.length > 0
                  ? h(
                      'tbody',
                      null,
                      blk.rows.map((row, ri) =>
                        h(
                          'tr',
                          { key: `${bKey}-tr-${ri}` },
                          row.map((cell, ci) =>
                            h('td', {
                              key: `${bKey}-td-${ri}-${ci}`,
                              style: blk.aligns[ci] !== 'left' ? { textAlign: blk.aligns[ci] } : undefined,
                            }, cuiMdRenderInline(cell, `${bKey}-td-${ri}-${ci}`)),
                          ),
                        ),
                      ),
                    )
                  : null,
              ),
            )
          }
          if (blk.kind === 'list') {
            const listTag = blk.ordered ? 'ol' : 'ul'
            return h(
              listTag,
              { key: bKey, className: blk.ordered ? 'cui-md-ol' : 'cui-md-ul' },
              blk.items.map((it, li) =>
                h(
                  'li',
                  {
                    key: `${bKey}-li-${li}`,
                    className: it.checked !== null ? 'cui-md-li cui-md-li-task' : 'cui-md-li',
                  },
                  it.checked !== null
                    ? h('span', {
                        className: 'cui-md-task-box',
                        'data-checked': it.checked ? '1' : '0',
                        'aria-hidden': 'true',
                      }, it.checked ? '✓' : '')
                    : null,
                  h('span', { className: 'cui-md-li-text' }, cuiMdRenderInline(it.text, `${bKey}-li-${li}`)),
                  it.extraLines.length > 0
                    ? h(
                        'div',
                        { className: 'cui-md-li-sub' },
                        it.extraLines.map((ex, ei) =>
                          ex.sub
                            ? h(
                                'div',
                                { key: `${bKey}-sub-${li}-${ei}`, className: 'cui-md-subitem' },
                                ex.checked !== null
                                  ? h('span', { className: 'cui-md-task-box', 'data-checked': ex.checked ? '1' : '0' }, ex.checked ? '✓' : '')
                                  : h('span', { className: 'cui-md-subdot', 'aria-hidden': 'true' }, '◦'),
                                h('span', null, cuiMdRenderInline(ex.text, `${bKey}-sub-${li}-${ei}`)),
                              )
                            : h('div', { key: `${bKey}-ex-${li}-${ei}` }, cuiMdRenderInline(ex.text, `${bKey}-ex-${li}-${ei}`)),
                        ),
                      )
                    : null,
                ),
              ),
            )
          }
          return h('p', { key: bKey, className: 'cui-md-p' }, cuiMdRenderParagraphLines(blk.text, bKey))
        }),
  )
}
