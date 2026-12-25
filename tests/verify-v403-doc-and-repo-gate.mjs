import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const LOCKED_SAFETY_MD5 = {
  'src/server/safety/audit-log.js': '4676b02c29dcf1d1ab8058555f487e2d',
  'src/server/safety/command-analyzer.js': '6fd73963445005c3da7d1e22061bf368',
  'src/server/safety/guard-walls.js': 'e4f9df1e0c77da099263e037bdbbcab8',
  'src/server/safety/index.js': '3c9661bd7e281b911413493982a71cce',
  'src/server/safety/invariant-guards.js': '77b40d11322c0c72630a022e0206f1dc',
  'src/server/safety/path-guard.js': 'c01c8a7471b214fe6015e9ea9e018468',
  'src/server/safety/policy-engine.js': 'bd4b4a0f41f186f25dac0622ece0e177',
  'src/server/safety/policy-plugin.js': 'f24fff12e577effa2cd99f3db38219a1',
  'src/server/safety/tool-gate.js': '04a64665a08b87ea24d0575afb5a0a3e',
  'src/server/chief-executor.js': 'e33c957a72a66e8ce883cc156635d250',
}

test('v4.0.3: doc-metrics CI gate passes with zero drift, broken links, or orphaned tests', () => {
  const out = execFileSync(process.execPath, [path.join(PKG, 'scripts/sync-doc-metrics.mjs'), '--check'], {
    cwd: PKG,
    encoding: 'utf8',
    stdio: 'pipe',
  })
  assert.match(out, /DOC_METRICS_CHECK OK/)
})

test('v4.0.3: client.js bundle is trimmed below 4.2 MB and remains valid ModuleLoader bundle', () => {
  const clientPath = path.join(PKG, 'client.js')
  const raw = fs.readFileSync(clientPath, 'utf8')
  const bytes = Buffer.byteLength(raw, 'utf8')
  assert.ok(bytes < 4_404_019, `client.js should be < 4.2 MB after zero-dep trim (got ${bytes} B)`)
  assert.ok(raw.includes('window.__ModuleLoader__.load({'))
  assert.ok(raw.includes('return createClientPlugin()'))
})

test('v4.0.3: all 10 safety kernel files match locked MD5 checksums', () => {
  for (const [rel, expected] of Object.entries(LOCKED_SAFETY_MD5)) {
    const buf = fs.readFileSync(path.join(PKG, rel))
    const actual = crypto.createHash('md5').update(buf).digest('hex')
    assert.equal(actual, expected, `Safety kernel MD5 drifted for ${rel}: ${actual} !== ${expected}`)
  }
})

test('v4.0.3: package.json wires previously orphaned tests and check:docs into test:ci', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(PKG, 'package.json'), 'utf8'))
  const ci = pkg.scripts?.['test:ci'] || ''
  for (const needle of ['verify-v400-calendar.mjs', 'verify-v400-routes.mjs', 'verify-v403-doc-and-repo-gate.mjs', 'npm run check:docs']) {
    assert.ok(ci.includes(needle), `package.json test:ci missing ${needle}`)
  }
  assert.equal(Object.keys(pkg.dependencies || {}).length, 0, 'Zero runtime dependencies required')
})

test('v4.0.3: README.md and README.en.md link to the new 4K60 Bilibili demo BV1q3Suz8EGg', () => {
  for (const rel of ['README.md', 'README.en.md']) {
    const txt = fs.readFileSync(path.join(PKG, rel), 'utf8')
    assert.ok(txt.includes('BV1q3Suz8EGg'), `${rel} must link to BV1q3Suz8EGg`)
  }
})

test('v4.0.3: evolution GIFs, screenshots.json & visual guide reflect v4.0 without legacy paths', () => {
  const evoScript = fs.readFileSync(path.join(PKG, 'tools/make-evolution-gif.mjs'), 'utf8')
  assert.ok(evoScript.includes('v4.0'), 'make-evolution-gif.mjs must include v4.0 stage')
  assert.ok(evoScript.includes('src/server/safety/'), 'make-evolution-gif.mjs must reference src/server/safety/')
  assert.equal(evoScript.includes('pkg/safety/'), false, 'make-evolution-gif.mjs must not reference legacy pkg/safety/')
  for (const gif of ['assets/evolution-roadmap.gif', 'assets/evolution-roadmap-en.gif']) {
    const st = fs.statSync(path.join(PKG, gif))
    assert.ok(st.size > 100_000, `${gif} must be non-empty regenerated GIF`)
  }
  const shots = JSON.parse(fs.readFileSync(path.join(PKG, 'screenshots.json'), 'utf8'))
  assert.equal(shots.length, 8, 'screenshots.json must list 8 storefront screenshots')
  for (const s of shots) {
    assert.ok(fs.existsSync(path.join(PKG, s)), `screenshots.json missing ${s}`)
  }
  const vg = fs.readFileSync(path.join(PKG, 'docs/visual-guide.html'), 'utf8')
  assert.ok(vg.includes('BV1q3Suz8EGg'), 'visual-guide.html must link to BV1q3Suz8EGg')
  assert.ok(vg.includes('state-archive.js'), 'visual-guide.html must document state-archive.js')
})
