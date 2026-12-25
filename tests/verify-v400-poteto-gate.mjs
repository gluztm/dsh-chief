import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { simpleStyle } from '../src/client/simple/style.js'
import { deriveSimpleConsoleState } from '../src/client/simple/console-state.js'

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SRC_CLIENT = path.join(PKG, 'src', 'client')
const SRC_SIMPLE = path.join(SRC_CLIENT, 'simple')
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u

function walkJs(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name)
    if (ent.isDirectory()) walkJs(full, out)
    else if (ent.isFile() && ent.name.endsWith('.js')) out.push(full)
  }
  return out
}

test('Poteto Gate 1: zero raw /api/ prefix in call(), single callChiefAction contract', () => {
  const files = walkJs(SRC_CLIENT)
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8')
    assert.ok(!/call\(\s*['"]\/api\//.test(src), `Forbidden call('/api/...') in ${path.relative(PKG, f)}`)
  }
  for (const rel of ['deliverables.js', 'result-card.js', 'result-library.js', 'team.js']) {
    const src = fs.readFileSync(path.join(SRC_SIMPLE, rel), 'utf8')
    assert.ok(src.includes('callChiefAction'), `Expected callChiefAction in simple/${rel}`)
  }
})

test('Poteto Gate 2: simple boundary isolation, zero retired verticals and zero mutable exports', () => {
  assert.equal(fs.existsSync(path.join(SRC_CLIENT, 'v4')), false, 'Legacy src/client/v4 directory must not exist')
  const retiredFiles = [
    'src/client/simple/art.js',
    'src/client/simple/coast.js',
    'src/client/simple/design-page.js',
    'src/client/simple/travel.js',
    'src/client/simple/travel-card.js',
    'src/client/simple/travel-design.js',
    'src/client/simple/travel-page.js',
    'src/client/simple/visual-card.js',
    'src/client/simple/visual-data.js',
    'src/client/simple/visual-export.js',
    'src/server/core/travel-copy.js',
    'src/server/core/travel-design.js',
    'src/server/core/visual-plan.js',
    'tests/verify-v400-travel.mjs',
    'tests/verify-v400-visual.mjs',
  ]
  for (const rel of retiredFiles) {
    assert.equal(fs.existsSync(path.join(PKG, rel)), false, `Retired vertical file must not return: ${rel}`)
  }
  for (const f of walkJs(SRC_SIMPLE)) {
    const src = fs.readFileSync(f, 'utf8')
    const rel = path.relative(PKG, f)
    assert.equal(/^export\s+(?:let|var)\s+[A-Za-z0-9_$]+/m.test(src), false, `Forbidden mutable export in ${rel}`)
    assert.ok(!/from\s+['"][^'"]*v3\/styles\//.test(src), `simple must not import v3/styles/ in ${rel}`)
    assert.ok(!/from\s+['"][^'"]*v3\/shell\.js/.test(src), `simple must not import v3/shell.js in ${rel}`)
  }
})

test('Poteto Gate 3: CSS @layer cascade and de-!important budget (<= 20)', () => {
  const impCount = (simpleStyle.match(/!important/g) || []).length
  assert.ok(impCount <= 20, `simpleStyle !important count regressed: ${impCount} > 20`)
  // Align with Workpack 3 (verify-v400-unified): theme-token var(--c4-*) gradients/shadows allowed; hardcoded colors forbidden.
  assert.match(simpleStyle, /gradient\([^;]+var\(--c4-/)
  assert.doesNotMatch(simpleStyle, /text-shadow\s*:(?!\s*none\b)/i)
  assert.doesNotMatch(simpleStyle, /#[0-9a-fA-F]{3,8}\b/)
  assert.doesNotMatch(simpleStyle, /\brgba?\s*\(/i)
  assert.doesNotMatch(simpleStyle, EMOJI_RE)

  const baseStylesSrc = fs.readFileSync(path.join(SRC_CLIENT, 'styles.js'), 'utf8')
  const v3StylesSrc = fs.readFileSync(path.join(SRC_CLIENT, 'v3', 'styles.js'), 'utf8')
  assert.ok(baseStylesSrc.includes('@layer dsh-base, dsh-v3, dsh-v3-pages, dsh-v3-tactile;'), 'styles.js must declare 4-layer order')
  assert.ok(v3StylesSrc.includes('@layer dsh-base, dsh-v3, dsh-v3-pages, dsh-v3-tactile;'), 'v3/styles.js must declare 4-layer order')
  let v3ImportantCount = 0
  for (const f of walkJs(path.join(SRC_CLIENT, 'v3', 'styles'))) {
    const cssSrc = fs.readFileSync(f, 'utf8')
    v3ImportantCount += (cssSrc.match(/!important/g) || []).length
  }
  assert.ok(v3ImportantCount <= 80, `v3/styles !important count regressed: ${v3ImportantCount} > 80`)
})

test('Poteto Gate 4: single canonical ViewModel deriveSimpleConsoleState wired across simple', () => {
  assert.equal(typeof deriveSimpleConsoleState, 'function')
  for (const rel of ['stage-visuals.js', 'collab-controls.js', 'home.js']) {
    const src = fs.readFileSync(path.join(SRC_SIMPLE, rel), 'utf8')
    assert.ok(src.includes('deriveSimpleConsoleState'), `Expected deriveSimpleConsoleState in simple/${rel}`)
  }
  const snapAway = deriveSimpleConsoleState({
    view: {
      sessionId: 's1',
      chiefMeta: {
        sessionEnabled: true,
        permissionMode: 'chief',
        runMode: 'managed',
        tacticalModes: { advisorReviewEnabled: false, autoExternalHarness: true },
        liveToolActivity: { running: true, lastTool: 'write_file', startedAt: Date.now() - 5000 },
      },
      secView: { deliveredFiles: [{ relPath: 'old.md', name: 'old.md', size: 10, kind: 'doc' }] },
    },
    board: { tasks: [] },
  })
  assert.equal(snapAway.autonomy, 'away')
  assert.equal(snapAway.phase, 'running')
  assert.equal(snapAway.busy, true)
  assert.equal(snapAway.advisorOn, false)
  assert.equal(snapAway.autoHarnessOn, true)
  assert.equal(snapAway.hasCustomCollab, true)
})

test('Poteto Gate 5: structured receiptEvent handled before legacy regex fallback', () => {
  const compSrc = fs.readFileSync(path.join(PKG, 'src/server/core/chief-compaction.js'), 'utf8')
  const appSrc = fs.readFileSync(path.join(PKG, 'src/server/core/chief-approvals.js'), 'utf8')
  const chiefSrc = fs.readFileSync(path.join(SRC_CLIENT, 'tabs', 'chief.js'), 'utf8')
  assert.ok(compSrc.includes("kind: 'compaction'"))
  assert.ok(appSrc.includes("kind: 'approval_rejected'"))
  assert.ok(appSrc.includes("kind: execOk ? 'approval_exec' : 'approval_failed'"))
  assert.ok(chiefSrc.includes('formatSimpleChatText(item.text, item.receiptEvent)'))
  assert.ok(chiefSrc.includes("if (kind === 'compaction')"))
})

test('Poteto Gate 6: monolith ceiling guard & clean split module invariants', () => {
  const ceilings = [
    ['src/server/memory/external-memory-connectors.js', 120],
    ['src/server/core/state-config-ops.js', 50],
    ['src/server/core/chief-network.js', 550],
    ['src/client/tabs/peers.js', 1100],
    ['src/client/api/chief.js', 1750],
    ['src/client/v3/styles/pages-voice-settings.js', 50],
    ['src/client/v3/styles/pages-core.js', 80],
    ['src/client/simple/style.js', 30],
    ['src/server/core/chief-archives.js', 60],
    ['src/client/v3/styles/tactile-themes.js', 60],
    ['src/client/v3/mission-room.js', 800],
    ['src/client/tabs/extmem.js', 960],
    ['src/client/tabs/settings.js', 1100],
    ['src/server/board/subagent-runtime.js', 150],
    ['src/server/core/runtime-hooks.js', 1250],
    ['src/client/tabs/chief.js', 1750],
    ['src/client/v3/diy-workshop.js', 1250],
    ['src/client/v3/shell.js', 1760],
    ['src/client/tabs/tasks-flow.js', 950],
    ['src/server/board/mission-store.js', 120],
  ]
  for (const [rel, maxLines] of ceilings) {
    const src = fs.readFileSync(path.join(PKG, rel), 'utf8')
    const lineCount = src.split(/\r?\n/).length
    assert.ok(lineCount <= maxLines, `${rel} regressed above ceiling: ${lineCount} > ${maxLines}`)
  }

  for (const f of walkJs(path.join(PKG, 'src'))) {
    const lineCount = fs.readFileSync(f, 'utf8').split(/\r?\n/).length
    assert.ok(lineCount < 2000, `No src/*.js file may be >= 2000 lines: ${path.relative(PKG, f)} (${lineCount}L)`)
  }

  const memDir = path.join(PKG, 'src', 'server', 'memory')
  for (const ent of fs.readdirSync(memDir)) {
    if (!/^extmem-.*\.js$/.test(ent)) continue
    const src = fs.readFileSync(path.join(memDir, ent), 'utf8')
    assert.equal(/(?:from|import\s*\(|require\s*\()\s*['"](?:node:)?child_process['"]/.test(src), false, `extmem split ${ent} must not import child_process`)
    assert.equal(/^export\s+(?:let|var)\s+[A-Za-z0-9_$]+/m.test(src), false, `extmem split ${ent} must not have mutable export`)
  }

  const splitDirs = [
    'src/client/tabs/peers',
    'src/client/api/chief',
    'src/client/v3/styles/voice-settings',
    'src/client/v3/styles/core',
    'src/client/v3/styles/tactile',
    'src/client/v3/mission',
    'src/client/tabs/extmem',
    'src/client/tabs/settings',
    'src/client/tabs/chief',
    'src/client/v3/diy',
    'src/client/v3/shell',
    'src/client/tabs/tasks-flow',
  ]
  for (const relDir of splitDirs) {
    for (const f of walkJs(path.join(PKG, relDir))) {
      const src = fs.readFileSync(f, 'utf8')
      assert.equal(/^export\s+(?:let|var)\s+[A-Za-z0-9_$]+/m.test(src), false, `Forbidden mutable export in ${path.relative(PKG, f)}`)
    }
  }
  for (const rel of [
    'src/server/core/state-budget-ops.js',
    'src/server/core/state-config-mutations.js',
    'src/server/core/chief-network-envelope.js',
    'src/server/core/chief-network-delivery.js',
    'src/server/core/chief-archives-ops.js',
    'src/server/core/chief-archives-dream.js',
    'src/server/board/subagent-telemetry.js',
    'src/server/board/subagent-actions.js',
    'src/server/core/runtime-hooks-engines.js',
    'src/server/core/runtime-hooks-events.js',
    'src/server/board/mission-store-storage.js',
    'src/server/board/mission-store-views.js',
  ]) {
    const src = fs.readFileSync(path.join(PKG, rel), 'utf8')
    assert.equal(/^export\s+(?:let|var)\s+[A-Za-z0-9_$]+/m.test(src), false, `Forbidden mutable export in ${rel}`)
  }
})

test('Poteto Gate 7: zero mega-ctx bags (<= 35 keys), useStoreSelector & ESM scope gate', () => {
  for (const f of walkJs(SRC_CLIENT)) {
    const src = fs.readFileSync(f, 'utf8')
    for (const m of src.matchAll(/const\s+([A-Za-z0-9_$]*[Cc]tx[A-Za-z0-9_$]*)\s*=\s*\{([\s\S]*?)\r?\n\s*\}/g)) {
      const keyCount = m[2].split(/\r?\n/).filter(l => /^\s+[A-Za-z_$]/.test(l)).length
      assert.ok(keyCount <= 35, `Mega ctx bag ${m[1]} (${keyCount} keys > 35) in ${path.relative(PKG, f)}`)
    }
  }

  const storeSrc = fs.readFileSync(path.join(SRC_CLIENT, 'store.js'), 'utf8')
  assert.ok(storeSrc.includes('export function useStoreSelector('), 'store.js must export useStoreSelector')
  assert.ok(storeSrc.includes('export function shallowEqual('), 'store.js must export shallowEqual')
  for (const rel of [
    'v3/advisor-turn-tail.js',
    'v3/blocker-bar.js',
    'v3/compaction-divider.js',
    'v3/settings-section.js',
  ]) {
    const src = fs.readFileSync(path.join(SRC_CLIENT, rel), 'utf8')
    assert.ok(src.includes('useStoreSelector'), `${rel} must use selective useStoreSelector`)
  }

  const bundlerSrc = fs.readFileSync(path.join(PKG, 'scripts', 'build-client.mjs'), 'utf8')
  assert.ok(bundlerSrc.includes('scopeChecked='), 'build-client.mjs must enforce per-module ESM unbound-identifier check')
})

test('Poteto Gate 8: zero-dep JSDoc/tsc type check gate across core modules', () => {
  assert.ok(fs.existsSync(path.join(PKG, 'tsconfig.check.json')), 'tsconfig.check.json must exist')
  assert.ok(fs.existsSync(path.join(SRC_SIMPLE, 'types.d.ts')), 'src/client/simple/types.d.ts must exist')
  assert.ok(fs.existsSync(path.join(PKG, 'scripts', 'check-types.mjs')), 'scripts/check-types.mjs must exist')
  for (const f of walkJs(SRC_SIMPLE)) {
    const src = fs.readFileSync(f, 'utf8')
    assert.equal(src.includes('@ts-nocheck'), false, `Forbidden @ts-nocheck in ${path.relative(PKG, f)}`)
  }
  const out = execFileSync(process.execPath, [path.join(PKG, 'scripts', 'check-types.mjs')], {
    cwd: PKG,
    encoding: 'utf8',
    stdio: 'pipe',
  })
  const requireTypeOk = process.env.CI === 'true' || Boolean(process.env.TSC_BIN)
  const re = requireTypeOk ? /TYPE_CHECK OK/ : /TYPE_CHECK (?:OK|SKIPPED)/
  assert.match(out, re, `check-types.mjs must pass (requireTypeOk=${requireTypeOk}): ${out}`)
})
