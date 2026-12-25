#!/usr/bin/env node
/**
 * Zero-dependency deterministic ES-module bundler for `pkg/src/client/`.
 *
 * Collects modules starting from `src/client/entry.js`, verifies syntax via
 * `node --check`, enforces strict acyclic imports and unique top-level symbols,
 * and emits `pkg/client.js` wrapped in `window.__ModuleLoader__.load`.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG_DIR = path.resolve(__dirname, '..')
const SRC_ROOT = path.join(PKG_DIR, 'src', 'client')
const ENTRY_FILE = path.join(SRC_ROOT, 'entry.js')
const OUT_FILE = path.join(PKG_DIR, 'client.js')
const CHECK_ONLY = process.argv.includes('--check')

function fail(msg) {
  console.error('[build-client] ERROR:', msg)
  process.exit(1)
}

if (!fs.existsSync(ENTRY_FILE)) {
  fail(`Entry file not found: ${ENTRY_FILE}`)
}

function parseModule(filePath) {
  execFileSync(process.execPath, ['--check', filePath], { stdio: 'pipe' })
  const src = fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n')
  const relDir = path.dirname(filePath)
  const imports = []
  const importedFromMap = []

  // Match static ESM import declarations (single or multi-line)
  const importRe = /(?:^|\n)import\s*\{([\s\S]*?)\}\s*from\s*['"](\.[^'"]+)['"][ \t]*;?[ \t]*(?=\n|$)/g
  let m
  while ((m = importRe.exec(src)) !== null) {
    const names = m[1]
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)
      .map(s => s.split(/\s+as\s+/)[0].trim())
    const target = path.resolve(relDir, m[2])
    imports.push({ raw: m[0], target, names })
    importedFromMap.push({ target, names })
  }

  // Track exported symbols from this module
  const exportsSet = new Set()
  const exportDeclRe = /(?:^|\n)export\s+(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z0-9_$]+)/g
  while ((m = exportDeclRe.exec(src)) !== null) {
    exportsSet.add(m[1])
  }
  const exportListRe = /(?:^|\n)export\s*\{([\s\S]*?)\}[ \t]*;?[ \t]*(?=\n|$)/g
  while ((m = exportListRe.exec(src)) !== null) {
    for (const part of m[1].split(',')) {
      const clean = part.trim()
      if (!clean) continue
      const alias = clean.split(/\s+as\s+/).pop().trim()
      exportsSet.add(alias)
    }
  }

  // Strip import / export syntax for bundling inside factory(require)
  let body = src
  body = body.replace(/(?:^|\n)import\s*\{[\s\S]*?\}\s*from\s*['"]\.[^'"]+['"][ \t]*;?[ \t]*(?=\n|$)/g, '')
  body = body.replace(/(?:^|\n)export\s*\{[\s\S]*?\}[ \t]*;?[ \t]*(?=\n|$)/g, '')
  body = body.replace(/(^|\n)export\s+(?=(?:async\s+)?(?:function|const|let|var|class)\s+)/g, '$1')
  // Trim leading header JSDoc if present at very start, keep inner comments
  body = body.replace(/^\n+/, '').replace(/\n+$/, '')

  return {
    filePath,
    relName: path.relative(SRC_ROOT, filePath).replace(/\\/g, '/'),
    src,
    imports: importedFromMap,
    exportsSet,
    body,
  }
}

const modules = new Map()
const topoOrder = []
const visitState = new Map() // 0/undef=unvisited, 1=visiting, 2=done

function visit(filePath, stack = []) {
  const norm = path.resolve(filePath)
  const st = visitState.get(norm) || 0
  if (st === 1) {
    const cycle = [...stack, path.relative(SRC_ROOT, norm)].join(' -> ')
    fail(`Circular dependency in src/client: ${cycle}`)
  }
  if (st === 2) return
  if (!fs.existsSync(norm)) {
    fail(`Missing imported module: ${norm} (from ${stack[stack.length - 1] || 'root'})`)
  }
  visitState.set(norm, 1)
  const mod = parseModule(norm)
  modules.set(norm, mod)
  for (const imp of mod.imports) {
    visit(imp.target, [...stack, mod.relName])
    const targetMod = modules.get(path.resolve(imp.target))
    for (const sym of imp.names) {
      if (!targetMod.exportsSet.has(sym)) {
        fail(`Module ${mod.relName} imports missing export "${sym}" from ${targetMod.relName}`)
      }
    }
  }
  visitState.set(norm, 2)
  topoOrder.push(norm)
}

visit(ENTRY_FILE, [])

// Verify zero duplicate top-level declarations across all bundled modules
const declOwners = new Map()
for (const modPath of topoOrder) {
  const mod = modules.get(modPath)
  if (mod.relName === 'react-runtime.js') continue
  const lines = mod.body.split('\n')
  for (let i = 0; i < lines.length; i += 1) {
    const dm = lines[i].match(/^(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z0-9_$]+)/)
    if (!dm) continue
    const sym = dm[1]
    if (declOwners.has(sym)) {
      fail(`Duplicate client top-level symbol "${sym}" in ${mod.relName} (already declared in ${declOwners.get(sym)})`)
    }
    declOwners.set(sym, mod.relName)
  }
}

// Per-module ESM unbound cross-module identifier checker (catches imports masked by flat bundling)
function extractCodeTokens(code) {
  const tokens = []
  let i = 0
  const len = code.length
  const tplStack = []
  while (i < len) {
    const ch = code[i]
    const next = code[i + 1]
    if (ch === '/' && next === '/') {
      i += 2
      while (i < len && code[i] !== '\n') i += 1
      continue
    }
    if (ch === '/' && next === '*') {
      i += 2
      while (i < len && !(code[i] === '*' && code[i + 1] === '/')) i += 1
      i += 2
      continue
    }
    if (ch === "'" || ch === '"') {
      const q = ch
      i += 1
      while (i < len && code[i] !== q) {
        if (code[i] === '\\') i += 1
        i += 1
      }
      i += 1
      tokens.push({ type: 'str', val: '' })
      continue
    }
    if (ch === '`') {
      i += 1
      while (i < len) {
        if (code[i] === '\\') { i += 2; continue }
        if (code[i] === '$' && code[i + 1] === '{') { tplStack.push(0); i += 2; tokens.push({ type: 'punc', val: '${' }); break }
        if (code[i] === '`') { i += 1; tokens.push({ type: 'str', val: '' }); break }
        i += 1
      }
      continue
    }
    if (tplStack.length > 0) {
      if (ch === '{') { tplStack[tplStack.length - 1] += 1; i += 1; tokens.push({ type: 'punc', val: '{' }); continue }
      if (ch === '}') {
        if (tplStack[tplStack.length - 1] === 0) {
          tplStack.pop()
          i += 1
          while (i < len) {
            if (code[i] === '\\') { i += 2; continue }
            if (code[i] === '$' && code[i + 1] === '{') { tplStack.push(0); i += 2; tokens.push({ type: 'punc', val: '${' }); break }
            if (code[i] === '`') { i += 1; tokens.push({ type: 'str', val: '' }); break }
            i += 1
          }
          continue
        }
        tplStack[tplStack.length - 1] -= 1
        i += 1
        tokens.push({ type: 'punc', val: '}' })
        continue
      }
    }
    if (ch === '/') {
      const prev = tokens[tokens.length - 1]
      const canBeRegex = !prev
        || (prev.type === 'punc' && !')]}'.includes(prev.val))
        || (prev.type === 'id' && /^(return|case|throw|in|of|typeof|void|delete|new|else|do|yield|await)$/.test(prev.val))
      if (canBeRegex) {
        i += 1
        let inClass = false
        while (i < len && code[i] !== '\n') {
          if (code[i] === '\\') { i += 2; continue }
          if (code[i] === '[') inClass = true
          else if (code[i] === ']') inClass = false
          else if (code[i] === '/' && !inClass) {
            i += 1
            while (i < len && /[a-z]/i.test(code[i])) i += 1
            break
          }
          i += 1
        }
        tokens.push({ type: 're', val: '' })
        continue
      }
    }
    if (/[A-Za-z_$]/.test(ch)) {
      const s = i
      i += 1
      while (i < len && /[A-Za-z0-9_$]/.test(code[i])) i += 1
      tokens.push({ type: 'id', val: code.slice(s, i) })
      continue
    }
    if (/[0-9]/.test(ch)) {
      while (i < len && /[0-9a-fA-FxXoObBn._]/.test(code[i])) i += 1
      tokens.push({ type: 'num', val: '' })
      continue
    }
    if (/\s/.test(ch)) { i += 1; continue }
    if (ch === '?' && next === '.' && !/[0-9]/.test(code[i + 2] || '')) {
      tokens.push({ type: 'punc', val: '?.' })
      i += 2
      continue
    }
    if (ch === '=' && next === '>') {
      tokens.push({ type: 'punc', val: '=>' })
      i += 2
      continue
    }
    if (ch === '.' && next === '.' && code[i + 2] === '.') {
      tokens.push({ type: 'punc', val: '...' })
      i += 3
      continue
    }
    tokens.push({ type: 'punc', val: ch })
    i += 1
  }
  return tokens
}

function collectPatternBindings(toks, start, end, out) {
  let depthBrace = 0
  let depthBracket = 0
  let inDefault = false
  let defaultDepth = 0
  for (let j = start; j < end; j += 1) {
    const tk = toks[j]
    if (inDefault) {
      if (tk.val === '{' || tk.val === '[' || tk.val === '(') defaultDepth += 1
      else if (tk.val === '}' || tk.val === ']' || tk.val === ')') {
        if (defaultDepth === 0) { inDefault = false; j -= 1 }
        else defaultDepth -= 1
      } else if (tk.val === ',' && defaultDepth === 0) {
        inDefault = false
      }
      continue
    }
    if (tk.val === '{') depthBrace += 1
    else if (tk.val === '}') depthBrace = Math.max(0, depthBrace - 1)
    else if (tk.val === '[') depthBracket += 1
    else if (tk.val === ']') depthBracket = Math.max(0, depthBracket - 1)
    else if (tk.val === '=') { inDefault = true; defaultDepth = 0 }
    else if (tk.type === 'id') {
      const nxt = toks[j + 1]
      if (!nxt || nxt.val !== ':') out.add(tk.val)
    }
  }
}

const scopeErrors = []
for (const modPath of topoOrder) {
  const mod = modules.get(modPath)
  if (mod.relName === 'react-runtime.js') continue
  const importedNames = new Set()
  const impRe = /(?:^|\n)import\s*\{([\s\S]*?)\}\s*from\s*['"](\.[^'"]+)['"][ \t]*;?[ \t]*(?=\n|$)/g
  let im
  while ((im = impRe.exec(mod.src)) !== null) {
    for (const part of im[1].split(',')) {
      const clean = part.trim()
      if (!clean) continue
      importedNames.add(clean.split(/\s+as\s+/).pop().trim())
    }
  }
  const topDecls = new Set()
  for (const line of mod.body.split('\n')) {
    const dm = line.match(/^(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z0-9_$]+)/)
    if (dm) topDecls.add(dm[1])
  }
  const toks = extractCodeTokens(mod.body)
  const localNames = new Set([...topDecls, ...importedNames])
  for (let i = 0; i < toks.length; i += 1) {
    const t = toks[i]
    if (t.type === 'id' && /^(const|let|var|function|class)$/.test(t.val)) {
      const nxt = toks[i + 1]
      if (nxt && nxt.type === 'id') localNames.add(nxt.val)
      if (nxt && (nxt.val === '{' || nxt.val === '[')) {
        let depth = 0
        let end = i + 1
        for (; end < toks.length; end += 1) {
          if (toks[end].val === '{' || toks[end].val === '[') depth += 1
          else if (toks[end].val === '}' || toks[end].val === ']') { depth -= 1; if (depth === 0) break }
        }
        collectPatternBindings(toks, i + 1, end + 1, localNames)
      }
      if (t.val === 'function') {
        let p = (nxt && nxt.type === 'id') ? i + 2 : i + 1
        if (toks[p] && toks[p].val === '*') p += 1
        if (toks[p] && toks[p].type === 'id') p += 1
        if (toks[p] && toks[p].val === '(') {
          let depth = 0
          let end = p
          for (; end < toks.length; end += 1) {
            if (toks[end].val === '(') depth += 1
            else if (toks[end].val === ')') { depth -= 1; if (depth === 0) break }
          }
          collectPatternBindings(toks, p + 1, end, localNames)
        }
      }
    } else if (t.type === 'id' && t.val === 'catch' && toks[i + 1] && toks[i + 1].val === '(') {
      let depth = 0
      let end = i + 1
      for (; end < toks.length; end += 1) {
        if (toks[end].val === '(') depth += 1
        else if (toks[end].val === ')') { depth -= 1; if (depth === 0) break }
      }
      collectPatternBindings(toks, i + 2, end, localNames)
    } else if (t.type === 'punc' && t.val === '=>') {
      const prev = toks[i - 1]
      if (prev && prev.type === 'id') localNames.add(prev.val)
      else if (prev && prev.val === ')') {
        let depth = 0
        let start = i - 1
        for (; start >= 0; start -= 1) {
          if (toks[start].val === ')') depth += 1
          else if (toks[start].val === '(') { depth -= 1; if (depth === 0) break }
        }
        collectPatternBindings(toks, start + 1, i - 1, localNames)
      }
    }
  }
  for (let i = 0; i < toks.length; i += 1) {
    const t = toks[i]
    if (t.type !== 'id') continue
    const owner = declOwners.get(t.val)
    if (!owner || owner === mod.relName || localNames.has(t.val)) continue
    const prev = toks[i - 1]
    const next = toks[i + 1]
    if (prev && (prev.val === '.' || prev.val === '?.')) continue
    if (next && next.val === ':' && prev && (prev.val === '{' || prev.val === ',')) continue
    scopeErrors.push(`Module ${mod.relName} references "${t.val}" (owned by ${owner}) without importing it`)
  }
}
if (scopeErrors.length) {
  fail(`Unbound cross-module references (${scopeErrors.length}):\n  - ${scopeErrors.join('\n  - ')}`)
}

// Enforce synchronized backend & client version constants
const schemaPath = path.join(PKG_DIR, 'src', 'server', 'board', 'board-schema.js')
const constPath = path.join(SRC_ROOT, 'constants.js')
const backendBuildMatch = fs.readFileSync(schemaPath, 'utf8').match(/export\s+const\s+BACKEND_BUILD\s*=\s*['"]([^'"]+)['"]/)
const frontendBuildMatch = fs.readFileSync(constPath, 'utf8').match(/export\s+const\s+EXPECTED_BACKEND_BUILD\s*=\s*['"]([^'"]+)['"]/)
const backendBuildVal = backendBuildMatch ? backendBuildMatch[1].trim() : ''
const frontendBuildVal = frontendBuildMatch ? frontendBuildMatch[1].trim() : ''
if (!backendBuildVal || !frontendBuildVal) {
  fail(`Missing version constant: BACKEND_BUILD=${backendBuildVal || '(empty)'} EXPECTED_BACKEND_BUILD=${frontendBuildVal || '(empty)'}`)
}
if (backendBuildVal !== frontendBuildVal) {
  fail(`Version mismatch: src/server/board/board-schema.js BACKEND_BUILD="${backendBuildVal}" !== src/client/constants.js EXPECTED_BACKEND_BUILD="${frontendBuildVal}"`)
}

const parts = []
parts.push(
  '/**',
  ` * Client half of dsh-chief — 「DSH 参谋长」 (DSH Chief v${backendBuildVal})`,
  ' * Auto-generated by `pkg/scripts/build-client.mjs` from `pkg/src/client/`.',
  ' * Do not hand-edit this generated bundle; edit source modules under `pkg/src/client/` and rebuild.',
  ' *',
  ' * Surfaces:',
  ' *   1. `sidebar.right.pane.tab` (docked right-hand sidebar tab — primary)',
  ' *   2. `main` + `sidebar.panellist` (full-page fallback)',
  ' *   3. `shell.overlay` (floating sheet fallback)',
  ' */',
  'window.__ModuleLoader__.load({',
  "  id: 'dsh-chief',",
  '  factory(require) {',
)

const hasReactRuntime = topoOrder.some(p => modules.get(p).relName === 'react-runtime.js')
if (hasReactRuntime) {
  parts.push("    const React = require('react')")
  parts.push('    const h = React.createElement')
  parts.push('')
}

/**
 * Zero-dependency lexical compactor for emitted `client.js` bundle lines.
 * - Strips `//` and `/* ... *\/` comments OUTSIDE strings, template literals, and regex literals
 *   (preserving line breaks inside comments so ASI and line-based stack traces remain safe).
 * - Leaves strings, template literals (including nested `${...}`), and regex literals untouched byte-for-byte.
 * - Strips leading indentation whitespace only on lines outside open template literals and collapses blank runs.
 */
function compactModuleBody(code) {
  let out = ''
  let i = 0
  const len = code.length
  const tplStack = [] // stack of open brace depths inside `${...}`
  let inTplText = false
  let lastSigType = '' // 'id' | 'punc' | 'str' | 'num' | 're' | ''
  let lastSigVal = ''

  const recordTokenChar = (type, val) => {
    lastSigType = type
    lastSigVal = val
  }

  const updateSigFromChar = (ch) => {
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') return
    if (/[A-Za-z0-9_$]/.test(ch)) return
    recordTokenChar('punc', ch)
  }

  while (i < len) {
    const ch = code[i]
    const next = code[i + 1]

    if (inTplText) {
      if (ch === '\\' && i + 1 < len) {
        out += ch + next
        i += 2
        continue
      }
      if (ch === '$' && next === '{') {
        out += '${'
        tplStack.push(0)
        inTplText = false
        recordTokenChar('punc', '${')
        i += 2
        continue
      }
      if (ch === '`') {
        out += '`'
        inTplText = false
        recordTokenChar('str', '`')
        i += 1
        continue
      }
      out += ch
      i += 1
      continue
    }

    // Outside template text: comments, strings, templates, regexes
    if (ch === '/' && next === '/') {
      i += 2
      while (i < len && code[i] !== '\n') i += 1
      continue
    }
    if (ch === '/' && next === '*') {
      i += 2
      let sawNewline = false
      while (i < len && !(code[i] === '*' && code[i + 1] === '/')) {
        if (code[i] === '\n') sawNewline = true
        i += 1
      }
      i += 2
      out += sawNewline ? '\n' : ' '
      continue
    }
    if (ch === "'" || ch === '"') {
      const q = ch
      out += ch
      i += 1
      while (i < len && code[i] !== q) {
        if (code[i] === '\\' && i + 1 < len) {
          out += code[i] + code[i + 1]
          i += 2
          continue
        }
        out += code[i]
        i += 1
      }
      if (i < len) { out += code[i]; i += 1 }
      recordTokenChar('str', q)
      continue
    }
    if (ch === '`') {
      out += '`'
      inTplText = true
      i += 1
      continue
    }
    if (tplStack.length > 0) {
      if (ch === '{') {
        tplStack[tplStack.length - 1] += 1
        out += '{'
        recordTokenChar('punc', '{')
        i += 1
        continue
      }
      if (ch === '}') {
        if (tplStack[tplStack.length - 1] === 0) {
          tplStack.pop()
          out += '}'
          inTplText = true
          i += 1
          continue
        }
        tplStack[tplStack.length - 1] -= 1
        out += '}'
        recordTokenChar('punc', '}')
        i += 1
        continue
      }
    }
    if (ch === '/') {
      const canBeRegex = !lastSigType
        || (lastSigType === 'punc' && !')]}'.includes(lastSigVal))
        || (lastSigType === 'id' && /^(return|case|throw|in|of|typeof|void|delete|new|else|do|yield|await)$/.test(lastSigVal))
      if (canBeRegex) {
        out += '/'
        i += 1
        let inClass = false
        while (i < len && code[i] !== '\n') {
          if (code[i] === '\\' && i + 1 < len) {
            out += code[i] + code[i + 1]
            i += 2
            continue
          }
          if (code[i] === '[') inClass = true
          else if (code[i] === ']') inClass = false
          else if (code[i] === '/' && !inClass) {
            out += '/'
            i += 1
            while (i < len && /[a-z]/i.test(code[i])) {
              out += code[i]
              i += 1
            }
            break
          }
          out += code[i]
          i += 1
        }
        recordTokenChar('re', '/')
        continue
      }
    }
    if (/[A-Za-z_$]/.test(ch)) {
      const s = i
      i += 1
      while (i < len && /[A-Za-z0-9_$]/.test(code[i])) i += 1
      const word = code.slice(s, i)
      out += word
      recordTokenChar('id', word)
      continue
    }
    if (/[0-9]/.test(ch)) {
      const s = i
      i += 1
      while (i < len && /[0-9a-fA-FxXoObBn._]/.test(code[i])) i += 1
      out += code.slice(s, i)
      recordTokenChar('num', '')
      continue
    }
    out += ch
    updateSigFromChar(ch)
    i += 1
  }

  // Second pass: strip leading whitespace ONLY on lines not inside an open template literal,
  // and collapse consecutive blank lines outside template literals.
  const lines = out.split('\n')
  const trimmed = []
  let openTpl = false
  let stack = []
  let prevBlank = false
  for (const rawLine of lines) {
    const insideAtStart = openTpl
    const line = insideAtStart ? rawLine : rawLine.replace(/^[ \t]+/, '').replace(/[ \t]+$/, '')
    // Advance template state across this line (comments already stripped outside templates)
    let j = 0
    while (j < line.length) {
      const c = line[j]
      const nx = line[j + 1]
      if (openTpl) {
        if (c === '\\') { j += 2; continue }
        if (c === '$' && nx === '{') { stack.push(0); openTpl = false; j += 2; continue }
        if (c === '`') { openTpl = false; j += 1; continue }
        j += 1
        continue
      }
      if (c === "'" || c === '"') {
        const q = c
        j += 1
        while (j < line.length && line[j] !== q) {
          if (line[j] === '\\') j += 1
          j += 1
        }
        j += 1
        continue
      }
      if (c === '`') { openTpl = true; j += 1; continue }
      if (stack.length > 0) {
        if (c === '{') { stack[stack.length - 1] += 1; j += 1; continue }
        if (c === '}') {
          if (stack[stack.length - 1] === 0) { stack.pop(); openTpl = true; j += 1; continue }
          stack[stack.length - 1] -= 1
          j += 1
          continue
        }
      }
      j += 1
    }
    if (!insideAtStart && !openTpl && line === '') {
      if (prevBlank) continue
      prevBlank = true
      continue
    }
    prevBlank = false
    trimmed.push(line)
  }
  return trimmed.join('\n')
}

for (const modPath of topoOrder) {
  const mod = modules.get(modPath)
  if (mod.relName === 'react-runtime.js') continue
  parts.push(`// === [module: src/client/${mod.relName}] ===`)
  const compacted = compactModuleBody(mod.body)
  if (compacted) parts.push(compacted)
}

parts.push('return createClientPlugin()', '},', '})')

const built = parts.join('\n') + '\n'

if (CHECK_ONLY) {
  if (!fs.existsSync(OUT_FILE)) {
    fail(`Output file ${OUT_FILE} does not exist`)
  }
  const onDisk = fs.readFileSync(OUT_FILE, 'utf8').replace(/\r\n/g, '\n')
  if (onDisk !== built) {
    fail(`pkg/client.js is out of sync with pkg/src/client/ (run \`node pkg/scripts/build-client.mjs\`)`)
  }
  console.log(`CLIENT_BUILD_CHECK OK (modules=${topoOrder.length}, decls=${declOwners.size}, scopeChecked=${topoOrder.length}, bytes=${Buffer.byteLength(built, 'utf8')})`)
} else {
  fs.writeFileSync(OUT_FILE, built, 'utf8')
  execFileSync(process.execPath, ['--check', OUT_FILE], { stdio: 'pipe' })
  console.log(`Built pkg/client.js from ${topoOrder.length} modules (${built.split('\n').length} lines, ${Buffer.byteLength(built, 'utf8')} bytes, scopeChecked=${topoOrder.length})`)
}
