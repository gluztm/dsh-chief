#!/usr/bin/env node
/**
 * verify-v212-host-glass-settings-gate.mjs
 *
 * Regression gate for Plan B (agent-crop inspired UI polish):
 *   - G1: DSH host frosted-glass vars (`--dsh-skin-bubble-alpha`, `--dsh-skin-bubble-blur`,
 *         `data-cui-host-glass`) and `store.js` persistence (`readSavedHostGlass` / `saveHostGlass`)
 *   - G2: Native `settings.section` (`ChiefSettingsSection` renders cleanly, registered in `entry.js`)
 *   - G3: Full-page widescreen workbench (`CuiWorkbench` renders `.cui-kpi-grid` in `isPage` & not in `isDock`,
 *         `max-width: 1120px` rule present)
 *   - G4: Visual decluttering (decorative emoji prefixes removed in Docs/ItemRenderer/VoiceStage),
 *         `tabular-nums` typography, CSS hygiene, and 10 locked safety kernel MD5s
 */

import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG = path.resolve(__dirname, '..')

function modUrl(rel) {
  return pathToFileURL(path.join(PKG, rel)).href
}

function nodeText(node) {
  if (node == null) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(nodeText).join('')
  if (typeof node === 'object' && node.props && node.props.children !== undefined) {
    return nodeText(node.props.children)
  }
  return ''
}

function findNode(node, pred) {
  if (!node || typeof node !== 'object') return null
  if (Array.isArray(node)) {
    for (const child of node) {
      const hit = findNode(child, pred)
      if (hit) return hit
    }
    return null
  }
  if (pred(node)) return node
  const ch = node.props && node.props.children
  if (ch !== undefined) return findNode(ch, pred)
  return null
}

try {
  // =========================================================================
  // G1: Host frosted-glass tokens & store persistence
  // =========================================================================
  const memStorage = new Map()
  const prevLs = globalThis.localStorage
  globalThis.localStorage = {
    getItem: k => (memStorage.has(k) ? memStorage.get(k) : null),
    setItem: (k, v) => { memStorage.set(k, String(v)) },
  }
  const storeMod = await import(modUrl('src/client/store.js'))
  const i18nMod = await import(modUrl('src/client/i18n.js'))
  i18nMod.setRuntimeUiLang('zh')
  try {
    assert.equal(storeMod.readSavedHostGlass(), false, 'G1 hostGlass defaults to false')
    storeMod.saveHostGlass(true)
    assert.equal(storeMod.store.hostGlass, true, 'G1 saveHostGlass(true) patches store')
    assert.equal(storeMod.readSavedHostGlass(), true, 'G1 saveHostGlass(true) persists to localStorage')
    storeMod.saveHostGlass(false)
    assert.equal(storeMod.store.hostGlass, false, 'G1 saveHostGlass(false) restores false')
  } finally {
    if (prevLs === undefined) delete globalThis.localStorage
    else globalThis.localStorage = prevLs
  }

  const v3StylesDir = path.join(PKG, 'src/client/v3/styles')
  const stylesSrc = [
    fs.readFileSync(path.join(PKG, 'src/client/v3/styles.js'), 'utf8'),
    ...fs.readdirSync(v3StylesDir).filter(f => f.endsWith('.js') && !f.startsWith('pages-')).sort().map(f => fs.readFileSync(path.join(v3StylesDir, f), 'utf8')),
  ].join('\n')
  const clientBundle = fs.readFileSync(path.join(PKG, 'client.js'), 'utf8')
  for (const marker of ['--dsh-skin-bubble-alpha', '--dsh-skin-bubble-blur', 'data-cui-host-glass']) {
    assert.ok(stylesSrc.includes(marker), `G1 styles.js missing ${marker}`)
    assert.ok(clientBundle.includes(marker), `G1 client.js missing ${marker}`)
  }
  console.log('[G1 PASS] DSH frosted-glass CSS vars & hostGlass store persistence verified')

  // =========================================================================
  // G2: Native settings.section (`ChiefSettingsSection` + entry.js slot)
  // =========================================================================
  const settingsMod = await import(modUrl('src/client/v3/settings-section.js'))
  const renderedSettings = settingsMod.ChiefSettingsSection()
  assert.ok(renderedSettings && renderedSettings.$$typeof !== undefined || renderedSettings?.type, 'G2 ChiefSettingsSection renders React tree')
  const settingsTxt = nodeText(renderedSettings)
  assert.ok(settingsTxt.includes('跟随宿主壁纸通透'), 'G2 settings section exposes host glass toggle')
  assert.ok(settingsTxt.includes('晨雾琉璃'), 'G2 settings section exposes theme architecture radio cards')

  const { HandoffTab } = await import(modUrl('src/client/tabs/settings.js'))
  const { renderCuiSessionSetup } = await import(modUrl('src/client/v3/settings-shared.js'))
  const view = { sessionId: 'setup', uiExperienceMode: 'simple', chiefMeta: { sessionEnabled: true },
    secModelsCatalog: { models: [{ ref: 'provider/worker' }] } }
  const panel = HandoffTab({ view })
  assert.ok(findNode(panel, n => n.props?.['data-settings-tab'] === 'preferences'))
  assert.equal(findNode(panel, n => n.props?.['data-settings-tab'] === 'maintenance'), null)
  const expert = HandoffTab({ view: { ...view, uiExperienceMode: 'expert' } })
  assert.ok(findNode(expert, n => n.props?.['data-settings-tab'] === 'maintenance'))
  const changes = []
  const form = (overrides = {}, simple = true) => renderCuiSessionSetup({
    view: { ...view, chiefMeta: { ...view.chiefMeta, ...overrides } }, simple,
    save: payload => changes.push(payload), confirmAutonomy: () => changes.push('risk-dialog'),
  })
  const role = (tree, key) => findNode(tree, n => n.props?.type === 'radio' && n.props.value === key)
  const model = (tree, key) => findNode(tree, n => n.props?.['data-setup-model'] === key)
  model(form(), 'modelRef').props.onChange({ target: { value: 'provider/worker' } })
  model(form(), 'advisorModelRef').props.onChange({ target: { value: '' } })
  role(form(), 'strategist').props.onChange()
  assert.equal(role(form(), 'chief'), null)
  assert.equal(role(form({ permissionMode: 'chief' }), 'chief').props.checked, true)
  role(form({}, false), 'chief').props.onChange()
  assert.deepEqual(changes, [{ modelRef: 'provider/worker' }, { advisorModelRef: '' }, { permissionMode: 'strategist' }, 'risk-dialog'])
  assert.equal(model(form({ sessionEnabled: false }), 'modelRef'), null)
  assert.equal(model(form({ advisorEnabled: false }), 'advisorModelRef'), null)
  assert.ok(model(form({ advisorEnabled: false }), 'modelRef'))
  assert.equal(model(form({ advisorDisabled: true }), 'modelRef'), null)
  assert.match(nodeText(form({ advisorDisabled: true })), /恢复使用/)

  const entrySrc = fs.readFileSync(path.join(PKG, 'src/client/entry.js'), 'utf8')
  const entryLines = entrySrc.split(/\r?\n/).length
  assert.ok(entryLines <= 260, `G2 entry.js must stay <= 260 lines (got ${entryLines})`)
  assert.ok(entrySrc.includes("ctx.slots.inject('settings.section'"), 'G2 entry.js registers settings.section')
  assert.ok(entrySrc.includes("id: 'dsh-chief-settings'"), 'G2 entry.js registers dsh-chief-settings id')
  console.log(`[G2 PASS] ChiefSettingsSection & entry.js (${entryLines} lines) verified`)

  // =========================================================================
  // G3: Removed redundant .cui-kpi-grid, on-demand usage trigger & 1120px cap
  // =========================================================================
  const shellMod = await import(modUrl('src/client/v3/shell.js'))
  const baseProps = {
    view: { tab: 'chief', chiefMeta: {}, archiveMeta: {}, subagents: [] },
    board: { tasks: [{ id: 't1', status: 'todo' }, { id: 't2', status: 'done' }] },
    v3Theme: 'glass',
    composerExpanded: false,
    setComposerExpanded: () => {},
  }
  const pageTree = shellMod.CuiWorkbench({ ...baseProps, isPage: true, isDock: false })
  const dockTree = shellMod.CuiWorkbench({ ...baseProps, isPage: true, isDock: true })
  assert.equal(findNode(pageTree, n => String(n.props?.className || '').includes('cui-kpi-grid')), null, 'G3 full-page CuiWorkbench drops redundant .cui-kpi-grid')
  assert.equal(findNode(dockTree, n => String(n.props?.className || '').includes('cui-kpi-grid')), null, 'G3 narrow dock must NOT render .cui-kpi-grid')
  assert.ok(findNode(pageTree, n => n.props && n.props['data-cui-usage-trigger'] === '1'), 'G3 CuiWorkbench renders on-demand usage trigger')

  const pagesStylesMod = await import(modUrl('src/client/v3/pages-styles.js'))
  assert.ok(pagesStylesMod.CSS_CUI_PAGES.includes('max-width: 1120px'), 'G3 pages-styles.js constrains widescreen width to 1120px')
  console.log('[G3 PASS] Redundant KPI grid dropped, on-demand usage trigger & 1120px layout verified')

  // =========================================================================
  // G4: Emoji decluttering, tabular-nums, CSS hygiene & safety kernel MD5
  // =========================================================================
  const docsSrc = fs.readFileSync(path.join(PKG, 'src/client/v3/docs-view.js'), 'utf8')
  const renderersSrc = fs.readFileSync(path.join(PKG, 'src/client/v3/item-renderers.js'), 'utf8')
  const voiceSrc = fs.readFileSync(path.join(PKG, 'src/client/v3/voice-stage.js'), 'utf8')
  for (const emoji of ['🧊', '🗂', '🌐', '📘', '📌']) {
    assert.equal(docsSrc.includes(emoji), false, `G4 docs-view.js must not use decorative emoji ${emoji}`)
    assert.equal(renderersSrc.includes(emoji), false, `G4 item-renderers.js must not use decorative emoji ${emoji}`)
  }
  for (const emoji of ['🎙️', '🌙', '🎯', '📨']) {
    assert.equal(voiceSrc.includes(emoji), false, `G4 voice-stage.js must not use decorative emoji ${emoji}`)
  }
  assert.ok(pagesStylesMod.CSS_CUI_PAGES.includes('font-variant-numeric: tabular-nums'), 'G4 pages-styles.js enables tabular-nums')
  assert.ok(renderersSrc.includes('cuiVitalityLevel'), 'G4 item-renderers.js maps vitality levels')
  for (const lvl of ['low', 'orange', 'yellow', 'high']) {
    assert.ok(pagesStylesMod.CSS_CUI_PAGES.includes(`.cui-mem-vital-fill[data-level="${lvl}"]`), `G4 pages-styles.js defines vitality level ${lvl}`)
  }

  const css = pagesStylesMod.CSS_CUI_PAGES
  const commentRe = /\/\*[\s\S]*?\*\//g
  let cm
  while ((cm = commentRe.exec(css)) !== null) {
    assert.equal(cm[0].includes('`'), false, 'G4 CSS comments must not contain backticks')
  }
  for (const line of css.split('\n')) {
    if (/^\s*html\[data-ds-theme-source="light"\]/.test(line)) {
      assert.equal(line.includes(','), false, `G4 light selector line must not contain comma: ${line.trim()}`)
    }
  }

  const EXPECTED_SAFETY_MD5_MAP = {
    'src/server/chief-executor.js': 'e33c957a72a66e8ce883cc156635d250',
    'src/server/safety/audit-log.js': '4676b02c29dcf1d1ab8058555f487e2d',
    'src/server/safety/command-analyzer.js': '6fd73963445005c3da7d1e22061bf368',
    'src/server/safety/guard-walls.js': 'e4f9df1e0c77da099263e037bdbbcab8',
    'src/server/safety/index.js': '3c9661bd7e281b911413493982a71cce',
    'src/server/safety/invariant-guards.js': '77b40d11322c0c72630a022e0206f1dc',
    'src/server/safety/path-guard.js': 'c01c8a7471b214fe6015e9ea9e018468',
    'src/server/safety/policy-engine.js': 'bd4b4a0f41f186f25dac0622ece0e177',
    'src/server/safety/policy-plugin.js': 'f24fff12e577effa2cd99f3db38219a1',
    'src/server/safety/tool-gate.js': '04a64665a08b87ea24d0575afb5a0a3e',
  }
  for (const [rel, expected] of Object.entries(EXPECTED_SAFETY_MD5_MAP)) {
    const actual = crypto.createHash('md5').update(fs.readFileSync(path.join(PKG, rel))).digest('hex')
    assert.equal(actual, expected, `G4 safety file ${rel} MD5 drifted: ${actual}`)
  }
  console.log('[G4 PASS] Emoji declutter, tabular-nums, CSS hygiene & safety MD5 verified')
  console.log('V212_HOST_GLASS_SETTINGS_GATE OK (checks=G1-G4)')
} catch (err) {
  console.error('V212_HOST_GLASS_SETTINGS_GATE FAILED:', err)
  process.exit(1)
}
