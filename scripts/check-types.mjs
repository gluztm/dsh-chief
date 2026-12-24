#!/usr/bin/env node
/**
 * Zero-dependency JSDoc/TypeScript gate runner (`npm run check:types`).
 * Resolves an existing local `tsc.js` / `typescript.js` without adding any npm dependency to dsh-chief.
 *
 * Stage 1: Strict JSDoc type-check on `tsconfig.check.json` includes (`// @ts-check` modules).
 * Stage 2: Repo-wide `no-undef` scan (TS2304 / TS2552) across ALL `src/client/**.js` and `src/server/**.js`
 *          so split/refactor missing destructures or stale identifiers fail fast in CI.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG_DIR = path.resolve(__dirname, '..')
const TSCONFIG = path.join(PKG_DIR, 'tsconfig.check.json')
const require = createRequire(import.meta.url)

function findLocalTypeScript() {
  const candidates = [
    process.env.TSC_BIN || '',
    path.join(PKG_DIR, 'node_modules', 'typescript', 'lib', 'tsc.js'),
  ].filter(Boolean)
  let dir = PKG_DIR
  for (let i = 0; i < 4; i += 1) {
    const parent = path.dirname(dir)
    if (parent === dir) break
    dir = parent
    candidates.push(path.join(dir, 'node_modules', 'typescript', 'lib', 'tsc.js'))
  }
  try {
    const npmGlobal = execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['root', '-g'], {
      stdio: 'pipe',
      encoding: 'utf8',
    }).trim()
    if (npmGlobal) candidates.push(path.join(npmGlobal, 'typescript', 'lib', 'tsc.js'))
  } catch {}
  for (const p of candidates) {
    if (fs.existsSync(p)) return { cmd: process.execPath, args: [p], libPath: path.join(path.dirname(p), 'typescript.js'), found: true }
  }
  try {
    const bin = process.platform === 'win32' ? 'tsc.cmd' : 'tsc'
    execFileSync(bin, ['--version'], { stdio: 'pipe' })
    return { cmd: bin, args: [], libPath: '', found: true }
  } catch {}
  return { cmd: '', args: [], libPath: '', found: false }
}

function collectJsFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name)
    if (ent.isDirectory()) collectJsFiles(p, out)
    else if (ent.isFile() && ent.name.endsWith('.js')) out.push(p)
  }
  return out
}

const NODE_GLOBALS = new Set([
  'require', 'module', 'exports', '__dirname', '__filename',
  'process', 'Buffer', 'console',
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate',
  'URL', 'URLSearchParams', 'AbortController', 'AbortSignal',
  'TextEncoder', 'TextDecoder', 'fetch', 'FormData', 'Blob', 'Headers', 'Request', 'Response',
  'crypto', 'structuredClone', 'queueMicrotask', 'performance', 'global', 'globalThis', 'NodeJS',
])

function formatUndefDiag(ts, d) {
  const sf = d.file
  const pos = sf && typeof d.start === 'number' ? sf.getLineAndCharacterOfPosition(d.start) : null
  const rel = sf ? path.relative(PKG_DIR, sf.fileName) : '(unknown)'
  return `${rel}:${pos ? pos.line + 1 : '?'} [TS${d.code}] ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`
}

function runNoUndefScan(ts, files, extraIgnore = null, moduleKind = ts.ModuleKind.ESNext) {
  const prog = ts.createProgram(files, {
    allowJs: true,
    checkJs: true,
    noEmit: true,
    target: ts.ScriptTarget.ES2022,
    module: moduleKind,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    lib: moduleKind === ts.ModuleKind.CommonJS
      ? ['lib.es2023.d.ts']
      : ['lib.es2023.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
    skipLibCheck: true,
  })
  return ts.getPreEmitDiagnostics(prog).filter(d => {
    if (d.code !== 2304 && d.code !== 2552) return false
    if (extraIgnore) {
      const msg = ts.flattenDiagnosticMessageText(d.messageText, ' ')
      const m = msg.match(/'([^']+)'/)
      if (m && extraIgnore.has(m[1])) return false
    }
    return true
  })
}

if (!fs.existsSync(TSCONFIG)) {
  console.error('[check-types] ERROR: Missing tsconfig.check.json')
  process.exit(1)
}

const cfg = JSON.parse(fs.readFileSync(TSCONFIG, 'utf8'))
const fileCount = Array.isArray(cfg.include) ? cfg.include.length : 0
const tsc = findLocalTypeScript()
if (!tsc.found) {
  if (process.env.CI === 'true') {
    console.error('[check-types] ERROR: TypeScript compiler (tsc) not found in CI environment')
    process.exit(1)
  }
  console.log('TYPE_CHECK SKIPPED (set TSC_BIN or install typescript globally to enable local type checks)')
  process.exit(0)
}

try {
  execFileSync(tsc.cmd, [...tsc.args, '-p', TSCONFIG, '--noEmit', '--pretty', 'false'], {
    cwd: PKG_DIR,
    stdio: 'pipe',
    encoding: 'utf8',
  })
} catch (err) {
  const out = `${err.stdout || ''}${err.stderr || ''}`.trim()
  console.error('[check-types] ERROR: TypeScript diagnostics found:\n' + (out || err.message))
  process.exit(1)
}

let clientScanned = 0
let serverScanned = 0
if (tsc.libPath && fs.existsSync(tsc.libPath)) {
  const ts = require(tsc.libPath)
  const typesDts = path.join(PKG_DIR, 'src', 'client', 'simple', 'types.d.ts')
  const clientFiles = collectJsFiles(path.join(PKG_DIR, 'src', 'client'))
  const serverFiles = collectJsFiles(path.join(PKG_DIR, 'src', 'server'))
  clientScanned = clientFiles.length
  serverScanned = serverFiles.length

  const clientWithTypes = fs.existsSync(typesDts) ? [typesDts, ...clientFiles] : clientFiles
  const serverWithTypes = fs.existsSync(typesDts) ? [typesDts, ...serverFiles] : serverFiles

  const clientUndefs = runNoUndefScan(ts, clientWithTypes, null, ts.ModuleKind.ESNext)
  const serverUndefs = runNoUndefScan(ts, serverWithTypes, NODE_GLOBALS, ts.ModuleKind.CommonJS)
  const allUndefs = [...clientUndefs, ...serverUndefs]
  if (allUndefs.length > 0) {
    console.error('[check-types] ERROR: Unbound identifier(s) detected (TS2304/TS2552):')
    for (const d of allUndefs) console.error('  ' + formatUndefDiag(ts, d))
    process.exit(1)
  }
}

console.log(`TYPE_CHECK OK (includes=${fileCount}, noUndefClient=${clientScanned}, noUndefServer=${serverScanned}, errors=0)`)
