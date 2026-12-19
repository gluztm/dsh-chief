#!/usr/bin/env node
/**
 * verify-v230-progressive-disclosure-gate.mjs
 *
 * Regression gate for v2.3.0 structural hygiene & frontend progressive disclosure:
 *   - D1 (Phase C2): Root dir contains only index.js & client.js; docs/ & src/server/* populated;
 *                    all 10 safety kernel files MD5 locked.
 *   - D2 (Phase C1): Quiet by default (no auto-seeding rightbar, showCornerTrigger=false);
 *                    drops .cui-kpi-grid & fake telemetry codes; on-demand usage popover trigger present.
 *   - D3 (Phase C1): ChiefTab onboarding + collapsed card actions; unified voice hub + <details> pipe bar;
 *                    CuiMemoryView/CuiDocsView auto-hide empty/small filters; ChiefSettingsSection sticky nav & folded <details>.
 *   - D4 (Issue #8): Auto-continue honors DSH 0.2.2-rc.5 compact `data.stream` & normal `finish` terminal chunks,
 *                    while keeping recovery active for reasoning-only empty completions, error/unknown finishes, and broken streams.
 *   - D5: Chief Name head-pat & 3-tier chatter cadence (silent/keypoint/chatty).
 *   - D6: Cognitive Desktop UI visibility, settings controls & concurrent refresh guards.
 *   - D7: Lightweight Advisor Mode absorption (initial/tail digest fidelity, 4 review disciplines, L0 sync read-only `chief.consult`, fail-open no-substitute guard & ModelPicker hints).
 */

import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG = path.resolve(__dirname, '..')

function modUrl(rel) {
  return pathToFileURL(path.join(PKG, rel)).href
}

function findNode(node, pred) {
  if (!node || typeof node !== 'object') return null
  if (Array.isArray(node)) {
    for (const c of node) {
      const hit = findNode(c, pred)
      if (hit) return hit
    }
    return null
  }
  if (pred(node)) return node
  if (node.props && node.props.children !== undefined) return findNode(node.props.children, pred)
  return null
}

function nodeText(node) {
  if (node == null) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(nodeText).join('')
  if (typeof node === 'object' && node.props && node.props.children !== undefined) return nodeText(node.props.children)
  return ''
}

try {
  // =========================================================================
  // D1: Phase C2 Root Directory Cleanup & Safety Kernel MD5 Lock
  // =========================================================================
  const rootJsFiles = fs.readdirSync(PKG).filter(f => f.endsWith('.js')).sort()
  assert.deepEqual(rootJsFiles, ['client.js', 'index.js'], `D1 root must have only client.js & index.js, got: ${rootJsFiles.join(', ')}`)

  for (const dir of ['docs', 'src/server/safety', 'src/server/core', 'src/server/board', 'src/server/memory', 'src/server/extensions']) {
    assert.ok(fs.existsSync(path.join(PKG, dir)), `D1 missing directory: ${dir}`)
  }
  for (const doc of ['docs/ARCHITECTURE.md', 'docs/EVOLUTION.md', 'docs/EVOLUTION.en.md']) {
    assert.ok(fs.existsSync(path.join(PKG, doc)), `D1 missing doc: ${doc}`)
  }

  const EXPECTED_SAFETY_MD5_MAP = {
    'src/server/chief-executor.js': '3e67d1f68d7c6be42f83028934e9bdf7',
    'src/server/safety/audit-log.js': '4676b02c29dcf1d1ab8058555f487e2d',
    'src/server/safety/command-analyzer.js': '9660261e4a8cc5c0d8ddaa9b1206966e',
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
    assert.equal(actual, expected, `D1 safety kernel ${rel} MD5 drifted: ${actual}`)
  }
  console.log('[D1 PASS] Root directory clean (2 root JS), docs/ & src/server/* organized, 10 safety MD5 locked')

  // =========================================================================
  // D2: Quiet Default & Workbench Surface Declutter
  // =========================================================================
  const storeMod = await import(modUrl('src/client/store.js'))
  const i18nMod = await import(modUrl('src/client/i18n.js'))
  i18nMod.setRuntimeUiLang('zh')

  const defaultPref = storeMod.normalizePlacementPref({})
  assert.equal(defaultPref.showCornerTrigger, false, 'D2 showCornerTrigger defaults to false')
  assert.equal(defaultPref.autoOpenRightbar, false, 'D2 autoOpenRightbar defaults to false')

  const entrySrc = fs.readFileSync(path.join(PKG, 'src', 'client', 'entry.js'), 'utf8')
  assert.ok(entrySrc.includes('autoOpenRightbar !== true'), 'D2 entry.js gates rightbar auto-seeding behind autoOpenRightbar')

  const chromeMod = await import(modUrl('src/client/v3/page-chrome.js'))
  const prismBand = chromeMod.CuiPageLeadBand({ themeId: 'prism', code: '01 BRIEF', titleZh: '汇报与建议' })
  assert.equal(nodeText(prismBand).includes('01 BRIEF'), false, 'D2 CuiPageLeadBand drops fake code prefix in prism theme')

  const themesMod = await import(modUrl('src/client/v3/themes.js'))
  assert.deepEqual(themesMod.CUI_THEME_ORDER, ['class', 'slate', 'linen', 'glass', 'prism'], 'D2 CUI_THEME_ORDER puts class first followed by 4 distinct styles')
  assert.equal(themesMod.cuiThemeFromSkin('class'), 'class', 'D2 cuiThemeFromSkin maps class -> class')
  assert.equal(themesMod.cuiSkinFromTheme('class'), 'class', 'D2 cuiSkinFromTheme maps class -> class')
  assert.equal(themesMod.CUI_THEMES.linen.dark.panel.toUpperCase(), '#262624', 'D2 linen dark panel stays #262624')
  assert.equal(themesMod.CUI_THEMES.linen.light.panel.toUpperCase(), '#F3EADF', 'D2 linen light panel uses warm clay sand #F3EADF (no glaring white)')
  assert.equal(themesMod.CUI_THEMES.linen.light.accent.toUpperCase(), '#C96442', 'D2 linen light accent stays #C96442')
  assert.ok(themesMod.CUI_THEMES.linen.fontTitle.includes('Anthropic Serif') && themesMod.CUI_THEMES.linen.fontSans.includes('Anthropic Sans'),
    'D2 linen preserves serif/sans font role hierarchy')
  for (const [tid, spec] of Object.entries(themesMod.CUI_THEMES)) {
    const visibleStrings = [spec.nameZh, spec.nameEn, spec.shortZh, spec.shortEn, spec.badgeZh, spec.badgeEn, spec.taglineZh, spec.taglineEn].join(' ')
    assert.equal(/claude/i.test(visibleStrings), false, `D2 theme ${tid} must not mention Claude in visible metadata`)
  }

  assert.equal(storeMod.readSavedFontScale(), 'standard', 'D2 fontScale defaults to standard')
  assert.equal(storeMod.readSavedClaudeFont(), 'official', 'D2 claudeFont defaults to official')
  storeMod.saveFontScale('large')
  assert.equal(storeMod.store.fontScale, 'large', 'D2 saveFontScale updates store.fontScale')
  storeMod.saveFontScale('standard')
  storeMod.saveClaudeFont('system')
  assert.equal(storeMod.store.claudeFont, 'system', 'D2 saveClaudeFont updates store.claudeFont')
  storeMod.saveClaudeFont('official')

  const constModD2 = await import(modUrl('src/client/constants.js'))
  const shellMod = await import(modUrl('src/client/v3/shell.js'))
  for (const v3Theme of ['class', 'slate', 'linen', 'glass', 'prism']) {
    const tree = shellMod.CuiWorkbench({
      view: { tab: 'chief', chiefMeta: {}, archiveMeta: {}, subagents: [], fontScale: 'standard', claudeFont: 'official' },
      board: { tasks: [] },
      isPage: true,
      isDock: false,
      v3Theme,
      composerExpanded: false,
      setComposerExpanded: () => {},
    })
    assert.equal(findNode(tree, n => String(n.props?.className || '').includes('cui-kpi-grid')), null, `D2 ${v3Theme} drops .cui-kpi-grid`)
    assert.equal(findNode(tree, n => String(n.props?.className || '').includes('cui-claude-spark')), null, `D2 ${v3Theme} must NOT render .cui-claude-spark`)
    assert.equal(findNode(tree, n => String(n.props?.className || '').includes('cui-telemetry')), null, `D2 ${v3Theme} removes redundant .cui-telemetry pill from topbar`)
    const verNode = findNode(tree, n => String(n.props?.className || '').includes('cui-head-ver'))
    assert.ok(verNode && nodeText(verNode).includes(`v${constModD2.EXPECTED_BACKEND_BUILD}`), `D2 ${v3Theme} keeps .cui-head-ver on topbar left`)
    const pipNode = findNode(tree, n => String(n.props?.className || '').includes('cui-chatter-pip'))
    assert.ok(pipNode && findNode(pipNode, c => c.type === 'svg'), `D2 ${v3Theme} .cui-chatter-pip renders crisp semantic inline SVG`)
    assert.ok(findNode(tree, n => n.props && n.props['data-cui-usage-trigger'] === '1'), `D2 ${v3Theme} exposes usage trigger button`)
    assert.ok(findNode(tree, n => n.props && n.props['data-cui-mute-toggle'] === '1'), `D2 ${v3Theme} exposes unified mode/mute/usage pill`)
    assert.ok(findNode(tree, n => n.props && n.props['data-cui-pat-toggle'] === '1' && n.props['data-chatter'] === 'keypoint'), `D2 ${v3Theme} exposes interactive Chief name head-pat toggle`)
    if (v3Theme === 'class') {
      assert.ok(findNode(tree, n => String(n.props?.className || '').includes('cui-cls-shell')), 'D2 class theme renders .cui-cls-shell')
      assert.ok(findNode(tree, n => String(n.props?.className || '').includes('cui-cls-seg-tabs')), 'D2 class theme renders top segmented tabs')
      assert.equal(findNode(tree, n => String(n.props?.className || '').includes('cui-rail')), null, 'D2 class theme drops left rail')
    }
  }
  console.log('[D2 PASS] Quiet defaults, 5-theme shells (class first, 4 styles, zero Claude mark) & header mute toggle verified')

  // =========================================================================
  // D3: Progressive Disclosure across Chief, Composer, Memory, Docs & Settings
  // =========================================================================
  const chiefTabSrc = [
    'src/client/tabs/chief.js',
    'src/client/tabs/chief-composer.js',
    'src/client/tabs/chief-voice-controller.js',
    'src/client/tabs/chief-tactical-menu.js',
  ].map(rel => fs.readFileSync(path.join(PKG, rel), 'utf8')).join('\n')
  assert.ok(chiefTabSrc.includes('cui-chief-onboarding'), 'D3 ChiefTab provides empty onboarding card')
  assert.ok(chiefTabSrc.includes('data-cui-voice-hub'), 'D3 ChiefComposerBar unifies 3 voice buttons into voice hub')
  assert.ok(chiefTabSrc.includes('dnb-pipe-details'), 'D3 ChiefComposerBar folds 6-step pipe bar inside <details>')

  // Lock in live-test fix #1: prism composer wrapper must not overflow:hidden clip popovers
  const v3StylesDir = path.join(PKG, 'src', 'client', 'v3', 'styles')
  const v3StylesSrc = [
    fs.readFileSync(path.join(PKG, 'src', 'client', 'v3', 'styles.js'), 'utf8'),
    ...['shell-base.js', 'switcher-base.js', 'linen.js', 'glass.js', 'prism.js', 'class-theme.js', 'interactions.js']
      .map(f => fs.readFileSync(path.join(v3StylesDir, f), 'utf8')),
  ].join('\n')
  const prmWrapBlock = /\.cui-prm-composer-wrap\s*\{([^}]*)\}/.exec(v3StylesSrc)
  assert.ok(prmWrapBlock && /overflow\s*:\s*visible/i.test(prmWrapBlock[1]) && !/overflow\s*:\s*hidden/i.test(prmWrapBlock[1]),
    'D3 .cui-prm-composer-wrap uses overflow:visible so upward popovers are never clipped in prism theme')

  // Lock in live-test fix #2: zero-token empty placeholder renders .cui-chief-onboarding instead of boilerplate
  const chiefMod = await import(modUrl('src/client/tabs/chief.js'))
  const emptyChiefTree = chiefMod.ChiefTab({
    board: { objective: '', tasks: [], plan: [] },
    themeId: 'slate',
    view: {
      sessionId: 'empty-demo-check',
      uiSkin: 'classic',
      subagents: [],
      chiefMeta: {},
      secView: {
        chat: [],
        suggestions: [],
        narrative: {
          isLiveZeroToken: true,
          byModel: '',
          summarizing: false,
          text: '## 极简目标战报\n- 【🎯 总目标】按您当前的指令完成本阶段目标\n- 【🚀 当前推进目标】等待您确认方向后启动推进\n- 【⛔ 受阻目标】暂无\n- 【🧰 需要什么】无',
        },
      },
    },
  })
  assert.ok(findNode(emptyChiefTree, n => String(n.props?.className || '').includes('cui-chief-onboarding')),
    'D3 ChiefTab renders .cui-chief-onboarding when zero-token empty placeholder has no real board/chat progress')

  const memViewSrc = fs.readFileSync(path.join(PKG, 'src', 'client', 'v3', 'memory-view.js'), 'utf8')
  assert.ok(memViewSrc.includes('activeItems.length >= 5'), 'D3 CuiMemoryView hides filter chips when < 5 items')

  const docsViewSrc = fs.readFileSync(path.join(PKG, 'src', 'client', 'v3', 'docs-view.js'), 'utf8')
  assert.ok(docsViewSrc.includes('activeDocsTotal >= 5'), 'D3 CuiDocsView hides scope chips when < 5 docs')
  assert.ok(docsViewSrc.includes('showCold || scopeCounts.precipitated > 0'), 'D3 CuiDocsView ghosts cold button at 0 count')

  const settingsMod = await import(modUrl('src/client/v3/settings-section.js'))
  const sTree = settingsMod.ChiefSettingsSection()
  assert.ok(findNode(sTree, n => String(n.props?.className || '').includes('cui-ns-sticky-nav')), 'D3 ChiefSettingsSection has sticky nav')
  assert.ok(findNode(sTree, n => n.type === 'details' && String(n.props?.className || '').includes('cui-ns-details')), 'D3 ChiefSettingsSection folds advanced blocks in <details>')

  const clientBundle = fs.readFileSync(path.join(PKG, 'client.js'), 'utf8')
  for (const needle of ['cui-chief-onboarding', 'data-cui-voice-hub', 'cui-ns-sticky-nav', 'cui-usage-popover']) {
    assert.ok(clientBundle.includes(needle), `D3 rebuilt client.js missing ${needle}`)
  }

  // Lock in v2.3.0 UI polish: conciseBrief drops rigid 6-line template & starfield spreads nodes cleanly
  const chiefViewSrc = fs.readFileSync(path.join(PKG, 'src', 'server', 'core', 'chief-view.js'), 'utf8')
  assert.ok(!chiefViewSrc.includes('严格只输出如下 1 个标题 + 刚好 6 行'), 'D3 conciseBrief prompt no longer enforces rigid 6-line boilerplate')
  const starMod = await import(modUrl('src/client/tabs/extmem-starfield.js'))
  const sampleItems = Array.from({ length: 52 }, (_, i) => ({
    id: `m-${i}`,
    category: i < 23 ? 'preference' : 'lesson',
    text: `Memory item ${i}`,
    vitality: 55 + (i % 45),
    pinned: i % 8 === 0,
    keywords: i % 5 === 0 ? ['shared-tag'] : [],
  }))
  const starGraph = starMod.extMemBuildConstellation(sampleItems, '', 1, 'all')
  const wallJammed = starGraph.nodes.filter(n => n.x <= 80 || n.x >= 680).length
  assert.ok(wallJammed <= 6, `D3 starfield must not shove nodes onto left/right walls (jammed=${wallJammed})`)
  assert.ok(starGraph.edges.filter(e => e.kind === 'keyword').length <= 8, 'D3 starfield caps cross-cluster keyword edges at <= 8')
  const xs = starGraph.nodes.map(n => n.x)
  const ys = starGraph.nodes.map(n => n.y)
  assert.ok(Math.max(...xs) - Math.min(...xs) >= 180, 'D3 starfield 2D x-span must spread cleanly (>= 180)')
  assert.ok(Math.max(...ys) - Math.min(...ys) >= 90, 'D3 starfield 2D y-span must spread cleanly (>= 90)')
  assert.ok(starGraph.clusters.every(cl => cl.rx >= 36 && cl.ry >= 28 && Number.isFinite(cl.wcx)), 'D3 starfield clusters expose valid ellipse & world bounds')
  assert.ok(starGraph.nodes.every(n => Number.isFinite(n.x3) && Number.isFinite(n.y3) && Number.isFinite(n.z3) && n.shortLabel.length > 0), 'D3 starfield nodes expose finite 3D coordinates & shortLabel')
  assert.ok(Array.isArray(starGraph.galaxyDust) && starGraph.galaxyDust.length >= 100, 'D3 starfield generates 3D galaxy dust particles')

  // Lock in canvas material decoupling & v2.3.0 UX integrations: class theme, official Claude trio, font scale & mute pill
  for (const needle of [
    '--dnb-canvas-pattern', '--dnb-canvas-3d-bg', '--cui-prism-conic',
    'box-shadow: none;', 'bottom: 84px;', 'bottom: 158px;',
    'blueprint', 'ledger', 'mica', 'prism', 'plain',
    'cui-cls-shell', 'data-cui-mute-toggle', 'data-cui-scale', 'data-cui-claude-font',
    'Anthropic Serif', 'Anthropic Sans', '#FAF9F5', '新建任务',
  ]) {
    assert.ok(clientBundle.includes(needle), `D3 rebuilt client.js missing polish/canvas/ux token ${needle}`)
  }
  assert.equal(clientBundle.includes('--dnb-canvas-pattern: tide'), false, 'D3 community tide must not override canvas material pattern')
  assert.equal(clientBundle.includes('CUI_CANVAS_TIDE_SVG'), false, 'D3 tide wave SVG should be removed')
  const starEngineMod = await import(modUrl('src/client/tabs/extmem-starfield-engine.js'))
  const nodePalette = starEngineMod.extMemResolve2DPalette()
  assert.equal(nodePalette.pattern, 'blueprint', 'D3 extMemResolve2DPalette returns safe fallback pattern in Node')
  assert.ok(nodePalette.nodes && nodePalette.nodes.preference && nodePalette.surface && nodePalette.line, 'D3 palette exposes surface/line/nodes')
  const customMod = await import(modUrl('src/client/custom-theme.js'))
  const customTokens = customMod.deriveCustomSkinTokens({
    accentHex: '#ff6b9d',
    bgImageUrl: 'data:image/png;base64,AAAA',
  })
  assert.ok(customTokens.dark['--dnb-custom-canvas-bg'] && customTokens.light['--dnb-custom-canvas-bg'], 'D3 deriveCustomSkinTokens produces dark & light canvas bg tokens')
  assert.ok(Number(customTokens.dark['--dnb-custom-canvas-surface-alpha']) < 1, 'D3 DIY wallpaper enables translucent canvas surface alpha')
  assert.equal(customTokens.dark['--dnb-canvas-pattern'], undefined, 'D3 DIY tokens must NOT override preset canvas material pattern')

  // Break CSS cycle & dark blackout prevention checks for DIY skins
  const darkTintTokens = customMod.deriveCustomSkinTokens({ accentHex: '#ec4899', bgTintHex: '#000000' })
  assert.ok(/^#[0-9a-f]{6}$/.test(customTokens.dark['--cui-diy-panel']) && customTokens.dark['--cui-diy-panel'] !== '#000000',
    'D3 DIY dark panel must remain non-transparent tinted hex even with wallpaper')
  assert.ok(/^#[0-9a-f]{6}$/.test(darkTintTokens.dark['--cui-diy-panel']) && darkTintTokens.dark['--cui-diy-panel'] !== '#000000',
    'D3 DIY dark panel must clamp pure #000000 tint above black floor')
  assert.ok(darkTintTokens.dark['--cui-diy-card'] && darkTintTokens.dark['--cui-diy-text'] && darkTintTokens.dark['--cui-diy-accent'],
    'D3 DIY emits complete --cui-diy-* non-cyclic variables')
  const stylesCustomSrc = v3StylesSrc
  const customBridgeStart = stylesCustomSrc.indexOf('.dnb-panel.cui-v3-host[data-cui-theme][data-dnb-skin="custom"]')
  const customBridgeSlice = customBridgeStart >= 0 ? stylesCustomSrc.slice(customBridgeStart, customBridgeStart + 5200) : ''
  assert.ok(customBridgeSlice.includes('--cui-panel: var(--cui-diy-panel'), 'D3 V3 DIY bridge binds --cui-* exclusively to --cui-diy-*')
  assert.equal(/--cui-(?:panel|card|card-hover|well|rail|border|text|muted|faint|accent):\s*var\(--dnb-/.test(customBridgeSlice), false,
    'D3 V3 DIY bridge must never create --cui-* <-> --dnb-* CSS variable cycles')

  // Consolidated 5-dimension User Profile: backend single-paragraph merge & zero stacked items in UI
  const studioSrvMod = await import(modUrl('src/server/memory/external-memory-studio.js'))
  const profTempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-v230-profile-'))
  try {
    const savedProf = studioSrvMod.saveUserProfile({
      sections: {
        salutation: [
          { id: 'pf-sal-1', text: '称呼用户为 Alex', locked: true, source: 'manual' },
          { id: 'pf-sal-2', text: '日常使用桌面端与终端协作开发', locked: false, source: 'auto' },
        ],
        communication: [
          { text: '结论先行，老搭档平视交流', source: 'auto' },
          { text: '结论先行', source: 'auto' },
          { text: '汇报测试结论尽量用要点列表。', source: 'auto' },
        ],
        engineering: ['凭证绝不回显', '未经确认不执行 git 推送'],
        projects: ['dsh-chief', 'demo-service'],
        traits: ['偏爱简洁直观的界面排版'],
      },
    }, profTempDir)
    for (const k of ['salutation', 'communication', 'engineering', 'projects', 'traits']) {
      assert.equal(savedProf.profile.sections[k].length, 1, `D3 profile section ${k} must consolidate into 1 unified entry`)
    }
    assert.equal(savedProf.profile.sections.salutation[0].locked, true, 'D3 consolidated salutation retains locked state')
    assert.ok(savedProf.profile.sections.communication[0].text.includes('结论先行') && savedProf.profile.sections.communication[0].text.includes('要点列表'),
      'D3 consolidated communication merges without losing distinct points')

    const mergedAfter = studioSrvMod.mergeAutoProfilePatch({
      salutation: '企图覆盖锁定身份',
      communication: ['结论先行', '发现问题先排查再提问'],
      traits: '偏好清晰的结构化文档',
    }, profTempDir)
    assert.equal(mergedAfter.profile.sections.salutation[0].text.includes('企图覆盖'), false, 'D3 locked consolidated section rejects auto overwrite')
    assert.equal(mergedAfter.profile.sections.traits.length, 1, 'D3 traits stays single entry after auto merge')
    assert.ok(mergedAfter.profile.sections.traits[0].text.includes('简洁直观') && mergedAfter.profile.sections.traits[0].text.includes('结构化文档'),
      'D3 auto merge fuses old and new traits cleanly')
    const profMd = fs.readFileSync(mergedAfter.profilePath, 'utf8')
    assert.ok(profMd.includes('[已锁定]') && !profMd.includes('\n- 结论先行'), 'D3 USER_PROFILE.md renders single-paragraph sections cleanly')
  } finally {
    fs.rmSync(profTempDir, { recursive: true, force: true })
  }

  const extStudioClientMod = await import(modUrl('src/client/tabs/extmem-studio.js'))
  const countNodes = (node, pred) => {
    if (!node || typeof node !== 'object') return 0
    if (Array.isArray(node)) return node.reduce((s, c) => s + countNodes(c, pred), 0)
    let c = pred(node) ? 1 : 0
    if (node.props && node.props.children !== undefined) c += countNodes(node.props.children, pred)
    return c
  }
  const legacyProfileTree = extStudioClientMod.ExtMemProfileView({
    profile: {
      sections: {
        salutation: [{ id: 's1', text: '桌面端协作', source: 'auto' }, { id: 's2', text: '称呼 Alex', source: 'auto' }],
        communication: [{ id: 'c1', text: '结论先行', source: 'auto' }, { id: 'c2', text: '少废话', source: 'auto' }, { id: 'c3', text: '要点列表', source: 'auto' }],
        engineering: [{ id: 'e1', text: '不动 git', source: 'auto' }, { id: 'e2', text: '后台全包', source: 'auto' }],
        projects: [{ id: 'p1', text: 'dsh-chief', source: 'auto' }, { id: 'p2', text: 'demo-service', source: 'auto' }],
        traits: [{ id: 't1', text: '极简审美', source: 'auto' }, { id: 't2', text: '清晰图表', source: 'auto' }],
      },
    },
  })
  assert.equal(countNodes(legacyProfileTree, n => String(n.props?.className || '').includes('dnb-extmem-profile-sec')), 5, 'D3 ExtMemProfileView renders 5 section cards')
  assert.equal(countNodes(legacyProfileTree, n => String(n.props?.className || '').includes('dnb-extmem-profile-body')), 5, 'D3 ExtMemProfileView merges legacy multi-items into 5 single paragraphs')
  assert.equal(countNodes(legacyProfileTree, n => String(n.props?.className || '').includes('dnb-extmem-profile-item')), 0, 'D3 ExtMemProfileView eliminates stacked item boxes')
  assert.equal(countNodes(legacyProfileTree, n => n.type === 'button' && nodeText(n).trim() === '+'), 0, 'D3 ExtMemProfileView eliminates bottom + append button')
  assert.equal(countNodes(legacyProfileTree, n => n.type === 'button' && nodeText(n).includes('合并规整')), 1, 'D3 ExtMemProfileView offers one-click Consolidate button on legacy multi-item data')

  assert.ok(themesMod.CUI_OPTICAL_SANS.includes('"Microsoft YaHei UI"'), 'D3 CUI_OPTICAL_SANS includes Microsoft YaHei UI fallback for Windows CJK')

  const pickersMod = await import(modUrl('src/client/v3/theme-pickers.js'))
  const filterNodes = (node, pred, out = []) => {
    if (!node || typeof node !== 'object') return out
    if (Array.isArray(node)) {
      for (const child of node) filterNodes(child, pred, out)
      return out
    }
    if (pred(node)) out.push(node)
    if (node.props && node.props.children !== undefined) filterNodes(node.props.children, pred, out)
    return out
  }
  const expectedThemeTitles = new Set(['经典纯粹', '精密蓝图', '温润纸感', '晨雾琉璃', '星夜幻想'])

  // 1) Classic Pure keeps concise vertical list with uniform UI sans title font & motif-based thumbnails (no Mi/Cx)
  const classPickerEl = pickersMod.CuiThemePickerGallery({ v3Theme: 'class', view: {} })
  const renderedClassPicker = typeof classPickerEl?.type === 'function' ? classPickerEl.type(classPickerEl.props) : classPickerEl
  const optBtns = filterNodes(
    renderedClassPicker,
    n => n.type === 'button' && String(n.props?.className || '').split(/\s+/).includes('cui-theme-opt'),
  )
  assert.equal(optBtns.length, 5, 'D3 class vertical theme picker renders 5 .cui-theme-opt items')
  for (const optBtn of optBtns) {
    const titleSpans = filterNodes(
      optBtn,
      n => n.type === 'span' && expectedThemeTitles.has(nodeText(n).trim()),
    )
    assert.equal(titleSpans.length, 1, 'D3 class vertical option renders exactly 1 theme title span')
    const ff = titleSpans[0].props?.style?.fontFamily
    assert.ok(ff === undefined || ff === 'inherit', `D3 class row title "${nodeText(titleSpans[0]).trim()}" must inherit active UI sans font (got ${String(ff)})`)
    assert.equal(/(serif|georgia|songti|cambria)/i.test(String(ff || '')), false, 'D3 vertical theme row title must not inject serif font')
  }
  const classPickerTxt = nodeText(renderedClassPicker)
  assert.equal(/\b(?:Mi|Cx)\b/.test(classPickerTxt), false, 'D3 theme thumbnails must not render legacy Mi/Cx text badges')

  // 2) Blueprint Craft (`slate`) renders dedicated 1+2x2 spec matrix with ruler & 5 uniform cards
  const bpPickerEl = pickersMod.CuiThemePickerGallery({ v3Theme: 'slate', view: {} })
  const renderedBpPicker = typeof bpPickerEl?.type === 'function' ? bpPickerEl.type(bpPickerEl.props) : bpPickerEl
  assert.ok(findNode(renderedBpPicker, n => String(n.props?.className || '').includes('cui-bp-ruler')), 'D3 slate theme picker renders .cui-bp-ruler')
  assert.ok(findNode(renderedBpPicker, n => String(n.props?.className || '').includes('cui-bp-grid')), 'D3 slate theme picker renders .cui-bp-grid')
  const bpCards = filterNodes(
    renderedBpPicker,
    n => n.type === 'button' && String(n.props?.className || '').split(/\s+/).includes('cui-bp-card'),
  )
  assert.equal(bpCards.length, 5, 'D3 slate Blueprint picker renders 5 .cui-bp-card specs')
  for (const bpCard of bpCards) {
    const nameEl = findNode(bpCard, n => String(n.props?.className || '').includes('cui-bp-card-name'))
    assert.ok(nameEl && expectedThemeTitles.has(nodeText(nameEl).trim()), 'D3 .cui-bp-card renders theme title cleanly without inline serif override')
    assert.equal(nameEl.props?.style?.fontFamily, undefined, 'D3 .cui-bp-card-name must rely cleanly on CSS UI sans font')
  }

  // 3) Frosted Mist (`glass`) drops static JS snippet in favor of Mica preview & replaces botanical mint light palette with silver-blue
  const glassPickerEl = pickersMod.CuiThemePickerGallery({ v3Theme: 'glass', view: {} })
  const renderedGlassPicker = typeof glassPickerEl?.type === 'function' ? glassPickerEl.type(glassPickerEl.props) : glassPickerEl
  assert.ok(findNode(renderedGlassPicker, n => String(n.props?.className || '').includes('cui-cdx-mica-preview')), 'D3 glass picker renders .cui-cdx-mica-preview')
  assert.equal(nodeText(renderedGlassPicker).includes('const greet'), false, 'D3 glass picker removes unrelated JS const greet preview')
  assert.notEqual(themesMod.CUI_THEMES.glass.light.panel.toUpperCase(), '#E4F2EA', 'D3 glass light panel no longer uses legacy mint green #E4F2EA')
  assert.notEqual(themesMod.CUI_THEMES.glass.light.accent.toUpperCase(), '#0E8A5E', 'D3 glass light accent no longer uses legacy mint green #0E8A5E')

  // 4) Non-glass default solid fidelity, Warm Paper small-copy sans rule, safe bottom padding & pages-styles hygiene
  const latestStylesSrc = v3StylesSrc
  const latestPagesSrc = [
    fs.readFileSync(path.join(PKG, 'src/client/v3/pages-styles.js'), 'utf8'),
    ...['pages-core.js', 'pages-vault.js', 'pages-voice-settings.js']
      .map(f => fs.readFileSync(path.join(v3StylesDir, f), 'utf8')),
  ].join('\n')
  assert.equal(latestStylesSrc.includes('Base Airy Translucency'), false, 'D3 styles.js removes blanket Base Airy Translucency on non-glass themes')
  assert.ok(latestStylesSrc.includes('[data-cui-host-glass="1"]'), 'D3 styles.js preserves opt-in host frosted glass switch')
  for (const smallCls of ['.cui-ed-card-desc', '.cui-ed-entry-preview', '.cui-ed-profile-text', '\\[data-cui-theme="linen"\\] \\.cui-banner']) {
    const pat = smallCls.startsWith('\\[') ? smallCls : smallCls.replace('.', '\\.')
    const m = new RegExp(`${pat}\\s*\\{([^}]*)\\}`).exec(latestStylesSrc)
    assert.ok(m && m[1].includes('var(--cui-font-sans)'), `D3 Warm Paper small copy ${smallCls} uses --cui-font-sans`)
  }
  assert.ok(/\.cui-stage\s*\{[^}]*padding:\s*10px 12px 64px/.test(latestStylesSrc), 'D3 .cui-stage reserves 64px bottom clearance')
  assert.ok(latestPagesSrc.includes('max-width: 860px') && latestPagesSrc.includes('max-width: 1120px'), 'D3 pages-styles preserves 1120px global cap while constraining Warm Paper to 860px')
  assert.equal(latestPagesSrc.includes('rgba(18, 76, 52'), false, 'D3 pages-styles removes leftover mint green rgba(18, 76, 52)')

  // 5) Starlight (`prism`) bottom statusbar carries live telemetry (model + status + usage + ALT+V)
  const prismTree = shellMod.CuiWorkbench({
    view: {
      tab: 'chief',
      chiefMeta: { modelRef: 'deepseek-chat', thinkingEffort: 'high', runMode: 'patrol' },
      archiveMeta: {},
      subagents: [],
      secView: { llmLedger: { totalCalls: 3, totalTokens: 12000 } },
    },
    board: { tasks: [] },
    isPage: true,
    isDock: false,
    v3Theme: 'prism',
    composerExpanded: false,
    setComposerExpanded: () => {},
  })
  const statusbar = findNode(prismTree, n => String(n.props?.className || '').includes('cui-prm-statusbar'))
  const statusTxt = nodeText(statusbar)
  assert.ok(statusbar && statusTxt.includes('ALT+V') && statusTxt.includes('3x') && statusTxt.includes('12K'), 'D3 prism statusbar displays live model, usage telemetry & ALT+V')

  // 6) Smooth 4-preset canvases (no dot-matrix radial gradients), dot-free 2D starfield & crystal-clear 3D space
  const tasksFlowCssSrc = fs.readFileSync(path.join(PKG, 'src/client/styles/tasks-flow.js'), 'utf8')
  const skinsDir = path.join(PKG, 'src/client/styles/skins')
  const skinsCssSrc = [
    fs.readFileSync(path.join(PKG, 'src/client/styles/skins.js'), 'utf8'),
    ...fs.readdirSync(skinsDir).filter(f => f.endsWith('.js')).sort().map(f => fs.readFileSync(path.join(skinsDir, f), 'utf8')),
  ].join('\n')
  const extmemCssSrc = fs.readFileSync(path.join(PKG, 'src/client/styles/extmem.js'), 'utf8')
  const customThemeSrc = fs.readFileSync(path.join(PKG, 'src/client/custom-theme.js'), 'utf8')
  const starEngineSrc = [
    'src/client/tabs/extmem-starfield-engine.js',
    'src/client/tabs/extmem-starfield-shared.js',
    'src/client/tabs/extmem-starfield-2d.js',
    'src/client/tabs/extmem-starfield-3d.js',
  ].map(rel => fs.readFileSync(path.join(PKG, rel), 'utf8')).join('\n')
  const dotGradientRe = /radial-gradient\([^\n]*transparent\s*1px/i
  assert.equal(dotGradientRe.test(latestStylesSrc), false, 'D3 styles.js removes all radial-gradient 1px dot patterns')
  assert.equal(dotGradientRe.test(tasksFlowCssSrc), false, 'D3 tasks-flow.js removes fallback radial-gradient 1px dot pattern')
  assert.equal(dotGradientRe.test(skinsCssSrc), false, 'D3 skins.js removes fallback radial-gradient 1px dot pattern')
  for (const oldDotSnippet of ['0.80, 0, Math.PI * 2', '0.92, 0, Math.PI * 2', '4.2, 0, Math.PI * 2']) {
    assert.equal(starEngineSrc.includes(oldDotSnippet), false, `D3 2D starfield engine removes old dot-matrix arc(${oldDotSnippet})`)
  }
  assert.ok(starGraph.galaxyDust.every(d => !d.isHaze), 'D3 3D starfield disables cloudy haze dust circles')
  assert.equal(latestStylesSrc.includes('radial-gradient(ellipse'), false, 'D3 styles.js removes multi-color 3D nebula ellipses')
  assert.equal(extmemCssSrc.includes('radial-gradient(ellipse'), false, 'D3 extmem.js removes multi-color 3D nebula ellipses')
  assert.equal(customThemeSrc.includes('radial-gradient(ellipse'), false, 'D3 custom-theme.js removes multi-color 3D nebula ellipses')

  console.log('[D3 PASS] Onboarding, unified voice hub, smart list filters, folded settings & themed canvas tokens verified')

  // =========================================================================
  // D4: Issue #8 Auto-Continue Stream Finish & Compact Stream Gate
  // =========================================================================
  const acMod = await import(modUrl('src/server/board/auto-continue.js'))
  const sidD4 = 'sess-d4-issue8'
  const acD4 = acMod.createAutoContinueEngine({
    getAgent: () => ({ id: sidD4, status: 'idle', followup: () => {} }),
    resolveRootSessionId: sid => sid,
    isChiefStopped: () => false,
    baseDelayMs: 60_000,
  })
  try {
    // 1) DSH 0.2.2-rc.5 compact stream visibility (`text-chunks` + `surfaceOp: 'append'`, no `message.content`)
    acD4.onSessionEvent({ id: sidD4 }, { type: 'turn/start', data: { turn: 1 } })
    acD4.onSessionEvent({ id: sidD4 }, { type: 'step/start', data: { turn: 1 } })
    acD4.onSessionEvent({ id: sidD4 }, {
      type: 'assistant/message',
      surfaceOp: 'append',
      data: {
        turn: 1,
        step: 1,
        stream: [
          { type: 'text-chunks', time0: 100, index: 0, dt: [], texts: ['完整回答正文'] },
          { type: 'chunk', time: 110, chunk: { type: 'finish', reason: { kind: 'stop' } } },
        ],
      },
    })
    const d4Compact = acD4.onSessionEvent({ id: sidD4 }, { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
    assert.equal(d4Compact?.action, 'completed', 'D4.1 compact text-chunks must mark turn completed without silent continue')
    assert.equal(d4Compact?.scheduled, false)

    // 2) Legacy unknown chunk shape + normal `finish: stop` suppresses blind silent trigger
    acD4.onSessionEvent({ id: sidD4 }, { type: 'turn/start', data: { turn: 2 } })
    acD4.onSessionEvent({ id: sidD4 }, { type: 'step/start', data: { turn: 2 } })
    acD4.onSessionEvent({ id: sidD4 }, { type: 'assistant/chunk', data: { chunk: { type: 'custom-vendor-frame', index: 0 } } })
    acD4.onSessionEvent({ id: sidD4 }, { type: 'assistant/chunk', data: { chunk: { type: 'finish', reason: { kind: 'stop' } } } })
    const d4StopFinish = acD4.onSessionEvent({ id: sidD4 }, { type: 'turn/end', data: { turn: 2, reason: { kind: 'completed' } } })
    assert.equal(d4StopFinish?.action, 'completed', 'D4.2 normal finish:stop must suppress false silent trigger on observation blindspot')
    assert.equal(d4StopFinish?.scheduled, false)
    assert.equal(d4StopFinish?.suppressedSilent, true)
    assert.equal(d4StopFinish?.finishKind, 'stop')

    // 3) Compact `assistant/message.data.stream` carrying `finish: { kind: 'tool-calls' }` without content/reasoning
    acD4.onSessionEvent({ id: sidD4 }, { type: 'turn/start', data: { turn: 3 } })
    acD4.onSessionEvent({ id: sidD4 }, { type: 'step/start', data: { turn: 3 } })
    acD4.onSessionEvent({ id: sidD4 }, {
      type: 'assistant/message',
      surfaceOp: 'append',
      data: {
        turn: 3,
        step: 1,
        stream: [
          { type: 'chunk', time: 200, chunk: { type: 'finish', reason: { kind: 'tool-calls' } } },
        ],
      },
    })
    const d4ToolFinish = acD4.onSessionEvent({ id: sidD4 }, { type: 'turn/end', data: { turn: 3, reason: { kind: 'completed' } } })
    assert.equal(d4ToolFinish?.action, 'completed', 'D4.3 normal finish:tool-calls in compact stream must suppress silent trigger')
    assert.equal(d4ToolFinish?.scheduled, false)
    assert.equal(d4ToolFinish?.suppressedSilent, true)
    assert.equal(d4ToolFinish?.finishKind, 'tool-calls')

    // 4a) Reasoning-only + `finish: stop` via `assistant/chunk` MUST still schedule auto-continue
    acD4.onSessionEvent({ id: sidD4 }, { type: 'turn/start', data: { turn: 4 } })
    acD4.onSessionEvent({ id: sidD4 }, { type: 'step/start', data: { turn: 4 } })
    acD4.onSessionEvent({ id: sidD4 }, { type: 'assistant/chunk', data: { chunk: { type: 'reasoning-delta', index: 0, text: '只思考没说话' } } })
    acD4.onSessionEvent({ id: sidD4 }, { type: 'assistant/chunk', data: { chunk: { type: 'finish', reason: { kind: 'stop' } } } })
    const d4ReasonChunk = acD4.onSessionEvent({ id: sidD4 }, { type: 'turn/end', data: { turn: 4, reason: { kind: 'completed' } } })
    assert.equal(d4ReasonChunk?.action, 'silent-scheduled', 'D4.4a reasoning-only chunk + finish:stop MUST still trigger silent recovery')
    assert.equal(d4ReasonChunk?.scheduled, true)

    // 4b) Reasoning-only + `finish: stop` via `assistant/message` MUST still schedule auto-continue
    acD4.onSessionEvent({ id: sidD4 }, { type: 'turn/start', data: { turn: 5 } })
    acD4.onSessionEvent({ id: sidD4 }, { type: 'step/start', data: { turn: 5 } })
    acD4.onSessionEvent({ id: sidD4 }, {
      type: 'assistant/message',
      surfaceOp: 'append',
      data: {
        turn: 5,
        step: 1,
        message: { role: 'assistant', content: [{ type: 'reasoning', text: '内部推理未输出正文' }] },
        stream: [
          { type: 'reasoning-chunks', time0: 300, index: 0, dt: [], texts: ['内部推理未输出正文'] },
          { type: 'chunk', time: 310, chunk: { type: 'finish', reason: { kind: 'stop' } } },
        ],
      },
    })
    const d4ReasonMsg = acD4.onSessionEvent({ id: sidD4 }, { type: 'turn/end', data: { turn: 5, reason: { kind: 'completed' } } })
    assert.equal(d4ReasonMsg?.action, 'silent-scheduled', 'D4.4b reasoning-only message + finish:stop MUST still trigger silent recovery')
    assert.equal(d4ReasonMsg?.scheduled, true)

    // 5) Abnormal/unknown finish kind (`error` or `{}`) MUST still schedule auto-continue
    acD4.onSessionEvent({ id: sidD4 }, { type: 'turn/start', data: { turn: 6 } })
    acD4.onSessionEvent({ id: sidD4 }, { type: 'step/start', data: { turn: 6 } })
    acD4.onSessionEvent({ id: sidD4 }, { type: 'assistant/chunk', data: { chunk: { type: 'finish', reason: { kind: 'error' } } } })
    const d4ErrFinish = acD4.onSessionEvent({ id: sidD4 }, { type: 'turn/end', data: { turn: 6, reason: { kind: 'completed' } } })
    assert.equal(d4ErrFinish?.action, 'silent-scheduled', 'D4.5a error finish must not suppress silent recovery')
    assert.equal(d4ErrFinish?.scheduled, true)

    acD4.onSessionEvent({ id: sidD4 }, { type: 'turn/start', data: { turn: 7 } })
    acD4.onSessionEvent({ id: sidD4 }, { type: 'step/start', data: { turn: 7 } })
    acD4.onSessionEvent({ id: sidD4 }, { type: 'assistant/chunk', data: { chunk: { type: 'finish', reason: {} } } })
    const d4UnknownFinish = acD4.onSessionEvent({ id: sidD4 }, { type: 'turn/end', data: { turn: 7, reason: { kind: 'completed' } } })
    assert.equal(d4UnknownFinish?.action, 'silent-scheduled', 'D4.5b empty/unknown finish must not suppress silent recovery')
    assert.equal(d4UnknownFinish?.scheduled, true)

    // 6) Genuine broken stream with NO finish after `step/start` MUST still schedule
    acD4.onSessionEvent({ id: sidD4 }, { type: 'turn/start', data: { turn: 8 } })
    acD4.onSessionEvent({ id: sidD4 }, { type: 'step/start', data: { turn: 8 } })
    const d4NoFinish = acD4.onSessionEvent({ id: sidD4 }, { type: 'turn/end', data: { turn: 8, reason: { kind: 'completed' } } })
    assert.equal(d4NoFinish?.action, 'silent-scheduled', 'D4.6 stream without finish after step/start must schedule recovery')
    assert.equal(d4NoFinish?.scheduled, true)

    // 7a) Cross-step isolation: earlier `finish: stop` must not leak past a subsequent `step/start`
    acD4.onSessionEvent({ id: sidD4 }, { type: 'turn/start', data: { turn: 9 } })
    acD4.onSessionEvent({ id: sidD4 }, { type: 'step/start', data: { turn: 9 } })
    acD4.onSessionEvent({ id: sidD4 }, { type: 'assistant/chunk', data: { chunk: { type: 'finish', reason: { kind: 'stop' } } } })
    acD4.onSessionEvent({ id: sidD4 }, { type: 'step/start', data: { turn: 9 } })
    const d4StepIso = acD4.onSessionEvent({ id: sidD4 }, { type: 'turn/end', data: { turn: 9, reason: { kind: 'completed' } } })
    assert.equal(d4StepIso?.action, 'silent-scheduled', 'D4.7a step/start must clear prior sawNormalFinish')
    assert.equal(d4StepIso?.scheduled, true)

    // 7b) Mid-turn `dsh-chief-relay` steer isolation: prior `finish: stop` cleared on incoming relay
    acD4.onSessionEvent({ id: sidD4 }, { type: 'turn/start', data: { turn: 10 } })
    acD4.onSessionEvent({ id: sidD4 }, { type: 'step/start', data: { turn: 10 } })
    acD4.onSessionEvent({ id: sidD4 }, { type: 'assistant/chunk', data: { chunk: { type: 'finish', reason: { kind: 'stop' } } } })
    acD4.onSessionEvent({ id: sidD4 }, {
      type: 'user/message',
      surfaceOp: 'append',
      data: { id: 'relay-d4', source: { kind: 'dsh-chief-relay' }, content: [{ type: 'text', text: '继续执行下一步' }] },
    })
    const d4RelayIso = acD4.onSessionEvent({ id: sidD4 }, { type: 'turn/end', data: { turn: 10, reason: { kind: 'completed' } } })
    assert.equal(d4RelayIso?.action, 'silent-scheduled', 'D4.7b incoming dsh-chief-relay must clear prior sawNormalFinish')
    assert.equal(d4RelayIso?.scheduled, true)
  } finally {
    acD4.dispose()
  }

  console.log('[D4 PASS] Auto-continue stream finish & DSH 0.2.2-rc.5 compact stream gates verified')

  // =========================================================================
  // D5: Chief Name Head-Pat & 3-Tier Chatter Cadence (silent/keypoint/chatty)
  // =========================================================================
  const tmpD5 = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-v230-d5-'))
  const prevDshHomeD5 = process.env.DSH_HOME
  process.env.DSH_HOME = tmpD5
  try {
    const schemaD5 = await import(modUrl('src/server/core/state-schema.js'))
    const stateD5 = await import(modUrl('src/server/core/chief-state.js'))
    const reviewD5 = await import(modUrl('src/server/core/chief-review.js'))
    const cmdHelpersD5 = await import(modUrl('src/server/core/command-helpers.js'))
    const clientTtsD5 = await import(modUrl('src/client/tts.js'))

    // D5.1: Schema normalization
    assert.equal(schemaD5.normalizeChatterMode('silent'), 'silent')
    assert.equal(schemaD5.normalizeChatterMode(' CHATTY '), 'chatty')
    assert.equal(schemaD5.normalizeChatterMode('unknown-mode'), 'keypoint')
    assert.equal(schemaD5.normalizeChatterMode(undefined), 'keypoint')

    // D5.2: GLOBAL_ONLY chatterMode toggle must NOT activate unactivated plain session
    const plainSidD5 = 'sess-d5-plain-unactivated'
    const cfgResD5 = stateD5.updateChiefConfig({
      sessionId: plainSidD5,
      chatterMode: 'chatty',
      _fromUiPanel: true,
      byUser: true,
    })
    assert.equal(cfgResD5.ok, true)
    assert.equal(cfgResD5.config.chatterMode, 'chatty')
    assert.equal(stateD5.isChiefSessionEnabled(stateD5.loadChiefState(), plainSidD5), false, 'D5 toggling chatterMode must keep plain session unactivated')

    // D5.3: runTurnReview cadence gates & chatty chatterReply bubble emission
    const activeSidD5 = 'sess-d5-active'
    stateD5.updateChiefConfig({
      sessionId: activeSidD5,
      sessionEnabled: true,
      permissionMode: 'assistant',
      runMode: 'patrol',
      chatterMode: 'silent',
      _fromUiPanel: true,
      byUser: true,
    })
    let llmCallCountD5 = 0
    let lastPromptD5 = ''
    let nextLlmChatterTextD5 = '哎呀这一步修得漂亮，逻辑干净利落，继续保持！'
    const makeDepsD5 = (sid, turnId) => {
      const fakeAgent = {
        id: sid,
        name: 'lead',
        status: 'idle',
        session: {
          id: sid,
          cwd: tmpD5,
          deriveMessages: () => [
            { id: `u-${turnId}`, role: 'user', content: [{ type: 'text', text: `请排查并处理第 ${turnId} 步任务` }] },
            { id: `a-${turnId}`, role: 'assistant', content: [{ type: 'text', text: `第 ${turnId} 步已完成改动并通过本地校验。` }] },
          ],
        },
      }
      const emptyBoardD5 = () => ({ objective: '', plan: [], tasks: [], bounds: { forbidden: [], allowed: [], notes: [] }, cursor: {} })
      return {
        agent: fakeAgent,
        deps: {
          runtime: {
            get: (k) => (k === 'agents' ? { get: id => (id === sid ? fakeAgent : null), list: () => [fakeAgent] } : null),
          },
          hostState: { activeRuntime: null },
          resolveRootSessionId: s => s,
          getSessionCwd: () => tmpD5,
          refreshSubagentTree: async () => [{ id: sid, name: 'lead', status: 'idle', verifiedInstance: true }],
          sessionName: (_rt, ag) => String((ag && ag.id) || ag || '主对话'),
          withBoardLock: async (_file, fn) => await fn(),
          boardFile: () => path.join(tmpD5, `board-${sid}.json`),
          boardFileFor: s => path.join(tmpD5, `board-${s}.json`),
          loadBoard: emptyBoardD5,
          saveBoard: () => {},
          boardForSession: emptyBoardD5,
          getSubagentRoster: () => [{ id: sid, name: 'lead', status: 'idle', verifiedInstance: true }],
          appendBoardLog: () => {},
          callLlmOverride: async ({ prompt }) => {
            llmCallCountD5 += 1
            lastPromptD5 = prompt
            return {
              ok: true,
              text: JSON.stringify({
                memoryChanges: [],
                sessionArchives: [],
                boardOps: [],
                planAssessment: { stale: false, reason: '' },
                goalStatus: 'in_progress',
                shouldIntervene: false,
                interventionText: '',
                shouldCompactNow: false,
                compactReason: '',
                suggestions: [
                  {
                    kind: 'advice',
                    title: '顺手看看下一步细节',
                    reason: '普通常规建议',
                    draftText: '可以检查一下边界情况',
                    popup: true,
                  },
                ],
                desktopArchivePin: null,
                chatterReply: nextLlmChatterTextD5,
              }),
            }
          },
        },
      }
    }

    const d5SilentSetup = makeDepsD5(activeSidD5, 1)
    const silentRes = await reviewD5.runTurnReview(d5SilentSetup.deps, {
      agent: d5SilentSetup.agent,
      sessionId: activeSidD5,
      turn: 1,
    })
    assert.equal(silentRes.skipped, 'chatter-silent', 'D5 silent mode must skip non-urgent patrol turn review')
    assert.equal(llmCallCountD5, 0)

    // Forced review in silent mode must strip general advice & popup
    const silentForcedRes = await reviewD5.runTurnReview(d5SilentSetup.deps, {
      agent: d5SilentSetup.agent,
      sessionId: activeSidD5,
      turn: 1,
      force: true,
      abnormalTrigger: 'turn_error',
    })
    assert.equal(silentForcedRes.ok, true, `D5 silentForcedRes failed: ${JSON.stringify(silentForcedRes)}`)
    assert.ok(lastPromptD5.includes('CHATTER_MODE_SILENT'))
    const wsAfterSilent = stateD5.loadChiefState().workspaces[activeSidD5]
    assert.equal((wsAfterSilent.suggestions || []).filter(s => s.kind === 'advice').length, 0, 'D5 silent mode must filter out non-critical advice suggestions')

    // Switch to chatty mode and run normal patrol turn (no abnormal cue) -> wakes & emits chatter bubble
    const activeSidD5Chatty = 'sess-d5-active-chatty'
    stateD5.updateChiefConfig({
      sessionId: activeSidD5Chatty,
      sessionEnabled: true,
      runMode: 'patrol',
      chatterMode: 'chatty',
      _fromUiPanel: true,
      byUser: true,
    })
    const d5ChattySetup = makeDepsD5(activeSidD5Chatty, 2)
    const chattyRes = await reviewD5.runTurnReview(d5ChattySetup.deps, {
      agent: d5ChattySetup.agent,
      sessionId: activeSidD5Chatty,
      turn: 2,
    })
    assert.equal(chattyRes.ok, true, `D5 chatty mode must run review even without abnormal cue: ${JSON.stringify(chattyRes)}`)
    assert.equal(chattyRes.chatterPosted, true, 'D5 chatty mode must record proactive chatter bubble')
    assert.ok(lastPromptD5.includes('CHATTER_MODE_CHATTY'))
    const wsAfterChatty = stateD5.loadChiefState().workspaces[activeSidD5Chatty]
    const chatterMsgs = (wsAfterChatty.chat || []).filter(c => c && c.kind === 'chatter')
    assert.equal(chatterMsgs.length, 1)
    assert.equal(chatterMsgs[0].text, nextLlmChatterTextD5)
    assert.equal(chiefMod.isReceiptChatItem(chatterMsgs[0]), false, 'D5 chatter item must render as conversational Chief bubble, not folded receipt')

    assert.ok(cmdHelpersD5.SILENT_CHATTER_ASK_EXTRA.includes('沉默模式'))
    assert.ok(cmdHelpersD5.CHATTY_CHATTER_ASK_EXTRA.includes('话痨模式'))

    // D5.4: Frontend TTS silent gating (allows danger/hazard/blocker, mutes non-critical chatter)
    clientTtsD5.resetTtsSessionBaselines()
    const prevSpeakCfg = { ...storeMod.store.chiefMeta }
    try {
      storeMod.patch({
        chiefMeta: {
          ...prevSpeakCfg,
          chatterMode: 'silent',
          tts: { ...(prevSpeakCfg.tts || {}), enabled: true, autoSpeakAlerts: true, autoSpeakReplies: true, provider: 'browser' },
        },
      })
      assert.equal(clientTtsD5.maybeAutoSpeakAlert({ id: 'd5-info', kind: 'managed_auto_sleep', level: 'info', title: '普通通知' }, { title: '普通通知' }), false, 'D5 silent mode must mute non-critical auto alert TTS')
      assert.equal(clientTtsD5.maybeAutoSpeakAlert({ id: 'd5-blocker', kind: 'blocker_halt', level: 'warn', title: '硬阻塞提醒' }, { title: '硬阻塞提醒' }), true, 'D5 silent mode must still speak critical blocker alerts')
      const chatInit = clientTtsD5.maybeAutoSpeakIncomingChat([{ id: 'c0', role: 'chief', text: '旧回复' }], 'sess-d5-tts')
      assert.equal(chatInit.initialized, true, 'D5 incoming chat baseline must initialize cleanly')
      const chatSilent = clientTtsD5.maybeAutoSpeakIncomingChat([
        { id: 'c0', role: 'chief', text: '旧回复' },
        { id: 'c1', role: 'chief', kind: 'chatter', text: '新旁白插话' },
      ], 'sess-d5-tts')
      assert.equal(chatSilent.suppressed, true, 'D5 silent mode must suppress auto-speak incoming chat')
      assert.equal(chatSilent.spoken, false)
    } finally {
      clientTtsD5.stopChiefSpeech({ broadcast: false })
      clientTtsD5.resetTtsSessionBaselines()
      storeMod.patch({ chiefMeta: prevSpeakCfg })
    }

    // D5.5: UI renders all 3 chatter modes across CuiWorkbench
    for (const mode of ['silent', 'keypoint', 'chatty']) {
      const modeTree = shellMod.CuiWorkbench({
        view: { tab: 'chief', chiefMeta: { chiefName: '小助手', chatterMode: mode }, archiveMeta: {}, subagents: [], fontScale: 'standard', claudeFont: 'official' },
        board: { tasks: [] },
        isPage: true,
        isDock: false,
        v3Theme: 'prism',
        composerExpanded: false,
        setComposerExpanded: () => {},
      })
      const patBtn = findNode(modeTree, n => n.props && n.props['data-cui-pat-toggle'] === '1')
      assert.ok(patBtn, `D5 UI must expose pat toggle in ${mode} mode`)
      assert.equal(patBtn.props['data-chatter'], mode)
      assert.ok(nodeText(patBtn).includes('小助手'))
    }
    const i18nD5 = await import(modUrl('src/client/i18n.js'))
    const constantsD5 = await import(modUrl('src/client/constants.js'))
    assert.equal(i18nD5.tabLabel('chief'), '主页')
    assert.equal(constantsD5.BRAND_NAME, 'DSH 参谋长')
    assert.equal(i18nD5.chiefShortName({}), '参谋长')
    assert.equal(i18nD5.permLabel('chief'), 'L3 · 自主模式')
    assert.equal(i18nD5.permLabel('advisor'), 'L0 · 只读模式')

    const adviceRowMeta = constantsD5.SIX_GOAL_ROWS_META.find(r => r && r.role === 'advice')
    assert.ok(adviceRowMeta && adviceRowMeta.shortKey === '行动建议', 'D5 shortKey uses concise 行动建议 without 参谋 prefix')
    assert.ok(adviceRowMeta.aliases.includes('行动建议') && adviceRowMeta.aliases.includes('参谋长建议'),
      'D5 SIX_GOAL_ROWS_META advice row retains backward-compatible aliases')

    const redundantClientPrefixes = [
      '参谋汇报与建议',
      '参谋控制面板',
      '参谋长期记忆',
      '参谋思考强度',
      '参谋自带记事本',
      '参谋日记本',
      '参谋称呼',
      '参谋主工作台',
      '参谋专属记忆',
      '唤醒参谋',
      '参谋记忆',
    ]
    for (const relClientFile of [
      'src/client/tabs/chief.js',
      'src/client/tabs/chief-voice-controller.js',
      'src/client/tabs/chief-composer.js',
      'src/client/tabs/chief-tactical-menu.js',
      'src/client/tabs/settings.js',
      'src/client/v3/memory-view.js',
      'src/client/v3/shell.js',
      'src/client/v3/settings-section.js',
      'src/client/tabs/extmem-studio.js',
      'src/client/tabs/extmem.js',
    ]) {
      const clientText = fs.readFileSync(path.join(PKG, relClientFile), 'utf8')
      for (const bad of redundantClientPrefixes) {
        assert.equal(clientText.includes(bad), false, `D5 ${relClientFile} must not regress to redundant "${bad}"`)
      }
    }
  } finally {
    if (prevDshHomeD5 === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prevDshHomeD5
    fs.rmSync(tmpD5, { recursive: true, force: true })
  }
  console.log('[D5 PASS] Chief name head-pat UI, 3-tier chatter persistence, 0-byte plain guard, review cadence & TTS silent gate verified')

  // =========================================================================
  // D6: Elevated Cognitive Desktop (Docs Stage + Quick Pin + Chief Desk Bar)
  // =========================================================================
  const docsViewModD6 = await import(modUrl('src/client/v3/docs-view.js'))
  const itemRenderersModD6 = await import(modUrl('src/client/v3/item-renderers.js'))

  const emptyDeskDocsTree = docsViewModD6.CuiDocsView({
    board: {},
    themeId: 'slate',
    view: {
      sessionId: 'desk-empty-check',
      archiveItems: [{ id: 's-empty-1', title: '未上桌指南', summary: '步骤摘要' }],
      globalVaultItems: [],
      precipitatedItems: [],
      archiveDetails: {},
    },
  })
  const emptyStageNode = findNode(emptyDeskDocsTree, n => n?.props?.['data-cui-desk-stage'] === '1')
  assert.ok(emptyStageNode && emptyStageNode.props['data-empty'] === '1', 'D6 CuiDocsView renders always-visible empty Cognitive Desktop stage')
  assert.ok(findNode(emptyStageNode, n => String(n?.props?.className || '').includes('cui-desk-empty-slot')), 'D6 empty desk stage shows dashed slot hint')

  const popDeskDocsTree = docsViewModD6.CuiDocsView({
    board: {},
    themeId: 'prism',
    view: {
      sessionId: 'desk-pop-check',
      archiveItems: [{ id: 's-pin-1', title: '沙箱核心脚本清单', summary: '关键端口与命令', takenOut: true }],
      globalVaultItems: [{ id: 'g-pin-1', title: 'Windows Git 避坑', summary: 'CRLF 注意事项', takenOut: true }],
      precipitatedItems: [],
      archiveDesktop: {
        maxItems: 6,
        tokenBudget: 2400,
        usedTokens: 320,
        pinnedDocuments: [
          { id: 's-pin-1', vaultScope: 'session', estimatedTokens: 180 },
          { id: 'g-pin-1', vaultScope: 'global', estimatedTokens: 140 },
        ],
      },
      archiveDetails: {},
    },
  })
  const popStageNode = findNode(popDeskDocsTree, n => n?.props?.['data-cui-desk-stage'] === '1')
  assert.ok(popStageNode && popStageNode.props['data-empty'] === '0', 'D6 populated CuiDocsView switches desk stage to active state')
  assert.ok(findNode(popStageNode, n => String(n?.props?.className || '').includes('cui-desk-slot-card')), 'D6 populated desk stage renders slot cards')
  assert.ok(findNode(popStageNode, n => String(n?.props?.className || '').includes('cui-desk-slot-unpin')), 'D6 populated desk stage renders one-click unpin buttons')
  assert.ok(findNode(popStageNode, n => String(n?.props?.className || '').includes('cui-desk-meter')), 'D6 populated desk stage renders token meter')
  assert.ok(nodeText(popStageNode).includes('2/6') && nodeText(popStageNode).includes('320/2400T'), 'D6 populated desk stage displays exact slot and token quota')

  for (const docTheme of ['linen', 'glass', 'prism', 'slate']) {
    const docListTree = itemRenderersModD6.CuiDocsListRenderer({
      themeId: docTheme,
      docs: [
        { id: 'd-on', _scope: 'session', title: '已在桌档案', takenOut: true },
        { id: 'd-off', _scope: 'global', title: '待上桌档案', takenOut: false },
      ],
      detailsMap: {},
      expandedId: '',
      isBoundSession: true,
      onToggleExpand: () => {},
      onRelay: () => {},
      onToggleDesktop: () => {},
      onEdit: () => {},
      onArchive: () => {},
    })
    const pinnedBtn = findNode(docListTree, n => n?.props?.['data-cui-doc-desk-btn'] === '1' && n?.props?.['data-pinned'] === '1')
    const unpinnedBtn = findNode(docListTree, n => n?.props?.['data-cui-doc-desk-btn'] === '1' && n?.props?.['data-pinned'] === '0')
    assert.ok(pinnedBtn && unpinnedBtn, `D6 ${docTheme}: CuiDocsListRenderer exposes quick Pin/Unpin ribbon button`)
  }

  assert.equal(
    findNode(emptyChiefTree, n => n?.props?.['data-cui-chief-desk-bar'] === '1'),
    null,
    'D6 ChiefTab omits compact Cognitive Desktop bar when desk is empty',
  )
  const popChiefTree = chiefMod.ChiefTab({
    board: { objective: '完成优化', tasks: [], plan: [] },
    themeId: 'glass',
    view: {
      sessionId: 'desk-chief-check',
      uiExperienceMode: 'expert',
      uiSkin: 'glass',
      subagents: [],
      chiefMeta: {},
      archiveDeskItems: [
        { id: 's-pin-1', scope: 'session', title: '架构约束备忘', tokens: 210 },
      ],
      archiveDesktop: { maxItems: 6, tokenBudget: 2400, usedTokens: 210, pinnedDocuments: [{ id: 's-pin-1', vaultScope: 'session', estimatedTokens: 210 }] },
      secView: { chat: [], suggestions: [], narrative: { isLiveZeroToken: true, text: '' } },
    },
  })
  const chiefDeskBar = findNode(popChiefTree, n => n?.props?.['data-cui-chief-desk-bar'] === '1')
  assert.ok(chiefDeskBar, 'D6 ChiefTab renders compact Cognitive Desktop bar when desk has active items')
  assert.ok(findNode(chiefDeskBar, n => String(n?.props?.className || '').includes('cui-chief-desk-chip-btn')), 'D6 ChiefTab desk bar renders clickable doc chip')
  assert.ok(findNode(chiefDeskBar, n => String(n?.props?.className || '').includes('cui-chief-desk-chip-x')), 'D6 ChiefTab desk bar renders one-click unpin chip action')
  assert.ok(findNode(chiefDeskBar, n => n?.props?.['data-cui-chief-desk-tune'] === '1'), 'D6 ChiefTab desk bar exposes direct tune button to open Desk settings')
  assert.ok(nodeText(chiefDeskBar).includes('1/6') && nodeText(chiefDeskBar).includes('210T'), 'D6 ChiefTab desk bar displays slot count & tokens')

  const { getArchiveMeta } = await import(modUrl('src/server/memory/dossier-ranking.js'))
  const fallbackMetaD6 = getArchiveMeta('', {})
  assert.equal(fallbackMetaD6.desktopMaxItems, 6, 'D6 getArchiveMeta includes default desktopMaxItems for /snapshot')
  assert.equal(fallbackMetaD6.desktopTokenBudget, 2400, 'D6 getArchiveMeta includes default desktopTokenBudget for /snapshot')

  assert.ok(findNode(popDeskDocsTree, n => n?.props?.['data-cui-desk-settings-btn'] === '1'),
    'D6 CuiDocsView renders Cognitive Desktop settings toggle button')
  const openDeskSettingsDocsTree = docsViewModD6.CuiDocsView({
    board: {},
    themeId: 'linen',
    view: {
      sessionId: 'desk-settings-open-check',
      archiveOpenDeskSettings: true,
      archiveItems: [{ id: 's-pin-1', title: '认知桌面设置', summary: '测试预设与步进', takenOut: true }],
      globalVaultItems: [],
      precipitatedItems: [],
      archiveDesktop: { maxItems: 10, tokenBudget: 4000, usedTokens: 120, pinnedDocuments: [{ id: 's-pin-1', vaultScope: 'session', estimatedTokens: 120 }] },
      archiveDetails: {},
    },
  })
  const deskSettingsDrawer = findNode(openDeskSettingsDocsTree, n => n?.props?.['data-cui-desk-settings'] === '1')
  assert.ok(deskSettingsDrawer, 'D6 CuiDocsView expands Cognitive Desktop inline settings drawer when archiveOpenDeskSettings is set')
  assert.ok(findNode(deskSettingsDrawer, n => n?.props?.['data-cui-desk-preset'] === '10' && n?.props?.['data-active'] === '1'),
    'D6 Desk settings highlights active capacity preset')
  assert.ok(findNode(deskSettingsDrawer, n => n?.props?.['data-cui-desk-step'] === 'maxItems-inc'),
    'D6 Desk settings renders slot increment stepper')
  assert.ok(findNode(deskSettingsDrawer, n => n?.props?.['data-cui-desk-step'] === 'tokenBudget-inc'),
    'D6 Desk settings renders token budget increment stepper')
  assert.ok(findNode(deskSettingsDrawer, n => n?.props?.['data-cui-desk-action'] === 'relayAll')
    && findNode(deskSettingsDrawer, n => n?.props?.['data-cui-desk-action'] === 'clearAll'),
    'D6 Desk settings renders batch relay & clear actions when items are pinned')

  const pagesVaultCssD6 = fs.readFileSync(path.join(PKG, 'src/client/v3/styles/pages-vault.js'), 'utf8')
  assert.ok(pagesVaultCssD6.includes('flex-wrap: wrap;') && pagesVaultCssD6.includes('.cui-tooltip-head'),
    'D6 pages-vault CSS allows .cui-tooltip-head to wrap cleanly on long titles')
  assert.ok(pagesVaultCssD6.includes('repeat(auto-fit, minmax(186px, 1fr))'),
    'D6 pages-vault CSS uses auto-fit grid so single desk slot fills available width')
  const pageChromeSrcD6 = fs.readFileSync(path.join(PKG, 'src/client/v3/page-chrome.js'), 'utf8')
  assert.equal(pageChromeSrcD6.includes('left: `${Math.round(tip.rect.left)}px`'), false,
    'D6 CuiTooltipLayer measures at left: 8px rather than tip.rect.left to prevent right-edge clamping collapse')

  // Opal-Mist Glass redesign, semantic SVG chatter pip, topbar declutter & v2.3.0 alignment
  const pkgJsonD6 = JSON.parse(fs.readFileSync(path.join(PKG, 'package.json'), 'utf8'))
  const schemaModD6 = await import(modUrl('src/server/board/board-schema.js'))
  const constModD6 = await import(modUrl('src/client/constants.js'))
  const releaseVersion = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-rc[1-9]\d*)?$/
  assert.match(pkgJsonD6.version, releaseVersion, 'D6 package version must be stable or a numbered release candidate')
  for (const invalid of ['1.2.3-rc', '1.2.3-rc01', '01.2.3', '1.2.3-other']) assert.doesNotMatch(invalid, releaseVersion)
  assert.equal(schemaModD6.BACKEND_BUILD, pkgJsonD6.version, 'D6 BACKEND_BUILD matches package.json version')
  assert.equal(constModD6.EXPECTED_BACKEND_BUILD, pkgJsonD6.version, 'D6 EXPECTED_BACKEND_BUILD matches package.json version')

  assert.equal(themesMod.CUI_THEMES.glass.dark.accent.toUpperCase(), '#56B4D3', 'D6 glass dark accent uses Glazed Cerulean #56B4D3')
  assert.equal(themesMod.CUI_THEMES.glass.light.accent.toUpperCase(), '#2E6F8E', 'D6 glass light accent uses Glazed Cerulean #2E6F8E')
  assert.equal(themesMod.CUI_THEMES.glass.light.panel.toUpperCase(), '#E9EEF4', 'D6 glass light panel uses pearlescent mist #E9EEF4')
  assert.notEqual(themesMod.CUI_THEMES.glass.light.accent.toUpperCase(), themesMod.CUI_THEMES.glass.light.green.toUpperCase(),
    'D6 glass accent must stay distinct from semantic green')
  assert.ok(pagesVaultCssD6.includes('.cui-chief-name.cui-chief-pat-btn'), 'D6 pages-vault CSS overrides .cui-chief-name overflow clipping')
  const interactionsCssD6 = fs.readFileSync(path.join(PKG, 'src/client/v3/styles/interactions.js'), 'utf8')
  assert.ok(interactionsCssD6.includes('.cui-chatter-pip[data-chatter="chatty"]') && interactionsCssD6.includes('var(--cui-magenta)'),
    'D6 chatty icon uses joyful rose-magenta instead of warning amber or status green')
  assert.equal(/\.cui-chatter-pip\[data-chatter="chatty"\]\s*\{[^}]*var\(--cui-amber\)/.test(interactionsCssD6), false,
    'D6 chatty icon must not use amber yellow')
  const shellSrcD6 = fs.readFileSync(path.join(PKG, 'src/client/v3/shell.js'), 'utf8')
  assert.ok(shellSrcD6.includes('data-cui-session-mute-btn') && shellSrcD6.includes('data-cui-runmode-opt'),
    'D6 unified pill popover houses chat mute and Off/Patrol/Managed mode options')
  assert.equal(shellSrcD6.includes('renderUsageTriggerBtn'), false, 'D6 removes duplicate usage trigger button from topbar')
  const commonSrcD6 = fs.readFileSync(path.join(PKG, 'src/client/components/common.js'), 'utf8')
  assert.ok(commonSrcD6.includes("case 'more':"), 'D6 common.js defines crisp SVG more icon for topbar alignment')
  const glassCssD6 = fs.readFileSync(path.join(PKG, 'src/client/v3/styles/glass.js'), 'utf8')
  assert.ok(/\[data-cui-theme="glass"\] \.cui-sq-btn \{[^}]*width:\s*26px;[^}]*height:\s*26px;/s.test(glassCssD6),
    'D6 glass.js unifies topbar square buttons to 26px')
  assert.ok(glassCssD6.includes('.cui-cdx-shell') && glassCssD6.includes('radial-gradient('),
    'D6 glass.js provides translucent morning-mist gradient stage backdrop for tactile floating islands')
  assert.equal(glassCssD6.includes('14 26 22') || glassCssD6.includes('234 244 238'), false,
    'D6 glass.js replaces legacy mint-green glass surfaces with pearlescent mist')
  const archivesApiSrcD6 = fs.readFileSync(path.join(PKG, 'src/client/api/archives.js'), 'utf8')
  assert.ok(archivesApiSrcD6.includes('archiveInFlightScopes'), 'D6 loadArchives uses per-scope archiveInFlightScopes deduplication')
  assert.ok(archivesApiSrcD6.includes('archiveLoadSeqByScope'), 'D6 loadArchives tracks per-scope request sequence to drop stale out-of-order responses')
  assert.ok(archivesApiSrcD6.includes('!force && archiveInFlightScopes.has(activeScope)'), 'D6 loadArchives allows force-refresh even while initial request is in flight')
  assert.equal(archivesApiSrcD6.includes('if (store.archiveLoading) return null'), false,
    'D6 loadArchives must not drop concurrent global+session requests with global store.archiveLoading')
  const docsViewSrcD6 = fs.readFileSync(path.join(PKG, 'src/client/v3/docs-view.js'), 'utf8')
  assert.ok(docsViewSrcD6.includes("if (view.sessionId) void loadArchives(true, '', 'session')"),
    'D6 DocsView refresh action checks view.sessionId instead of stale isBoundSession closure')

  const clearedLoadedChiefTree = chiefMod.ChiefTab({
    board: { objective: '完成优化', tasks: [], plan: [] },
    themeId: 'glass',
    view: {
      sessionId: 'desk-chief-cleared-check',
      uiSkin: 'glass',
      subagents: [],
      chiefMeta: {},
      archiveDeskLoaded: true,
      archiveDeskItems: [],
      archiveDesktop: { maxItems: 6, tokenBudget: 2400, usedTokens: 210, pinnedDocuments: [{ id: 'stale-pin', vaultScope: 'session', estimatedTokens: 210 }] },
      secView: { chat: [], suggestions: [], narrative: { isLiveZeroToken: true, text: '' } },
    },
  })
  assert.equal(
    findNode(clearedLoadedChiefTree, n => n?.props?.['data-cui-chief-desk-bar'] === '1'),
    null,
    'D6 ChiefTab trusts empty archiveDeskItems when archiveDeskLoaded is true',
  )

  console.log('[D6 PASS] Elevated Cognitive Desktop UI (empty/populated desk stage, 4-theme quick pin, Chief desk bar) verified')

  // =========================================================================
  // D7: Lightweight Advisor Mode Absorption (Fidelity, 4 Disciplines & L0 Sync Consult)
  // =========================================================================
  const tmpD7 = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-v230-d7-'))
  const prevDshHomeD7 = process.env.DSH_HOME
  process.env.DSH_HOME = tmpD7
  try {
    const schemaD7 = await import(modUrl('src/server/core/state-schema.js'))
    const stateD7 = await import(modUrl('src/server/core/chief-state.js'))
    const modelsD7 = await import(modUrl('src/server/core/chief-models.js'))
    const cmdHelpersD7 = await import(modUrl('src/server/core/command-helpers.js'))
    const reviewHelpersD7 = await import(modUrl('src/server/core/review-helpers.js'))
    const toolsModD7 = await import(modUrl('src/server/core/model-tools.js'))

    // D7.1: Initial/tail prompt fidelity & omitted-message counter
    const longMsgsD7 = [
      { id: 'u0', role: 'user', content: [{ type: 'text', text: '第一条原始需求：请同时落实 A、B、C 三项要求并补充测试。' }] },
      { id: 'a0', role: 'assistant', content: [{ type: 'text', text: '收到，先看代码结构。' }] },
    ]
    for (let i = 1; i <= 14; i += 1) {
      longMsgsD7.push({ id: `um-${i}`, role: 'user', content: [{ type: 'text', text: `中间第 ${i} 轮讨论细节` }] })
      longMsgsD7.push({ id: `am-${i}`, role: 'assistant', content: [{ type: 'text', text: `中间第 ${i} 轮工具输出或分析内容` }] })
    }
    longMsgsD7.push({ id: 'u-last', role: 'user', content: [{ type: 'text', text: 'API key sk-proj-topsecret9988776655 顺便只检查 C 项。' }] })
    longMsgsD7.push({
      id: 'a-last',
      role: 'assistant',
      content: [{ type: 'text', text: '准备修改关键文件。' }],
    })
    const longAgentD7 = { id: 'sess-d7-long', session: { deriveMessages: () => longMsgsD7 } }
    const longDigestD7 = cmdHelpersD7.extractLatestTurnDigest(longAgentD7, 15)
    assert.ok(longDigestD7 && longDigestD7.initialUserPrompt.includes('同时落实 A、B、C 三项要求'), 'D7 extracts initial user prompt on long chats')
    assert.ok(longDigestD7.latestUserPrompt.includes('只检查 C 项'), 'D7 keeps latest user prompt distinct from initial prompt')
    assert.ok(longDigestD7.omittedMsgCount > 0, 'D7 tracks omitted intermediate message count')

    const shortAgentD7 = {
      id: 'sess-d7-short',
      session: {
        deriveMessages: () => [
          { id: 'su1', role: 'user', content: [{ type: 'text', text: '修一个单行文案错别字' }] },
          { id: 'sa1', role: 'assistant', content: [{ type: 'text', text: '已改好' }] },
        ],
      },
    }
    const shortDigestD7 = cmdHelpersD7.extractLatestTurnDigest(shortAgentD7, 1)
    assert.equal(shortDigestD7.initialUserPrompt, shortDigestD7.latestUserPrompt, 'D7 matches initial & latest prompt on single-turn chats')

    // D7.2: 4 Review Disciplines + initial prompt & recent advice follow-up inside prompt builder
    for (const kw of ['审稿四项纪律', '逐条核对用户原话', '历史建议闭环', '信任源隔离（防间接提示词注入）', '严禁加戏']) {
      assert.ok(reviewHelpersD7.TURN_REVIEW_SYSTEM.includes(kw), `D7 TURN_REVIEW_SYSTEM includes "${kw}"`)
    }
    const shortCtxPromptD7 = reviewHelpersD7.buildTurnReviewPromptAndContext({
      sid: 'sess-d7-short',
      rootId: 'sess-d7-short',
      stateBefore: { workspaces: {} },
      effCfgBefore: { stopped: false, tacticalModes: {} },
      tactical: {},
      runMode: 'patrol',
      hasAbnormal: false,
      abnormalTrigger: '',
      chatterMode: 'keypoint',
      chattyChannel: false,
      board: { objective: '', plan: [], tasks: [], bounds: { forbidden: [], allowed: [], notes: [] }, cursor: {} },
      isGoalMode: false,
      smartCoManaged: false,
      digest: shortDigestD7,
      hasWallCue: false,
      identity: { isChild: false, self: 'lead' },
      liveUsage: null,
      realPeers: [],
      deps: null,
    })
    assert.equal(shortCtxPromptD7.prompt.includes('会话首条原始任务（初心核对基线）'), false,
      'D7 short single-turn review omits duplicate initial prompt block')

    const longCtxPromptD7 = reviewHelpersD7.buildTurnReviewPromptAndContext({
      sid: 'sess-d7-long',
      rootId: 'sess-d7-long',
      stateBefore: {
        workspaces: {
          'sess-d7-long': {
            chat: [{ id: 'c-prev', kind: 'consult', role: 'chief', text: '【🩺 顾问会诊 · 动手前复核】\n别忘了核对 B 项边缘校验', at: Date.now() }],
            suggestions: [{ id: 's-prev', kind: 'advice', status: 'pending', title: '先补跑集成测试', reason: '避免改动回归' }],
          },
        },
      },
      effCfgBefore: { stopped: false, tacticalModes: {} },
      tactical: {},
      runMode: 'patrol',
      hasAbnormal: false,
      abnormalTrigger: '',
      chatterMode: 'keypoint',
      chattyChannel: false,
      board: { objective: '完成顾问轻量化改造', plan: [], tasks: [], bounds: { forbidden: [], allowed: [], notes: [] }, cursor: {} },
      isGoalMode: false,
      smartCoManaged: false,
      digest: longDigestD7,
      hasWallCue: false,
      identity: { isChild: false, self: 'lead' },
      liveUsage: null,
      realPeers: [],
      deps: null,
    })
    assert.ok(longCtxPromptD7.prompt.includes('会话首条原始任务（初心核对基线）'), 'D7 long review injects initial prompt baseline')
    assert.ok(longCtxPromptD7.prompt.includes('中间已省略约'), 'D7 long review marks omitted intermediate messages')
    assert.ok(longCtxPromptD7.prompt.includes('近期已提建议 / 顾问会诊跟进'), 'D7 injects recent advice & consult follow-up section')

    // D7.3: Ledger classification + no-fallback-to-lead route guard
    assert.equal(schemaD7.classifyChiefLlmCategory('advisor_consult'), 'review', 'D7 advisor_consult ledger category maps to review')
    const noFallbackQueue = modelsD7.buildRouteQueue(
      [
        { ref: 'strong/reasoner', provider: 'strong', id: 'reasoner', needsKey: false },
        { ref: 'fast/lead-mini', provider: 'fast', id: 'lead-mini', needsKey: false },
      ],
      'strong/reasoner',
      'fast/lead-mini',
      {},
      'sess-d7-queue',
      null,
      { allowFollowFallback: false },
    )
    assert.equal(noFallbackQueue.some(r => r.ref === 'fast/lead-mini'), false,
      'D7 explicit advisor with allowFollowFallback=false must NEVER fall back to main lead model')
    const defaultQueueD7 = modelsD7.buildRouteQueue(
      [
        { ref: 'strong/reasoner', provider: 'strong', id: 'reasoner', needsKey: false },
        { ref: 'fast/lead-mini', provider: 'fast', id: 'lead-mini', needsKey: false },
      ],
      'strong/reasoner',
      'fast/lead-mini',
      {},
      'sess-d7-queue',
      null,
    )
    assert.equal(defaultQueueD7.some(r => r.ref === 'fast/lead-mini'), true,
      'D7 default chief route queue preserves existing fallback behavior')

    // D7.4: L0 sync read-only chief.consult end-to-end (plain 0-byte gate, scrub, chat persistence, follow-up, fail-open)
    const plainSidD7 = 'sess-d7-plain-unenabled'
    const activeSidD7 = 'sess-d7-active-l0'
    stateD7.activateChiefSession(activeSidD7, { force: true })
    stateD7.updateChiefConfig({
      sessionId: activeSidD7,
      sessionEnabled: true,
      permissionMode: 'advisor',
      modelRef: 'strong/reasoner',
      _fromUiPanel: true,
      byUser: true,
    })
    const activeAgentD7 = { id: activeSidD7, session: longAgentD7.session }

    let consultMockMode = 'ok'
    const capturedConsultCalls = []
    const consultBoardD7 = {
      objective: '完成顾问模式轻量化改造',
      plan: [{ id: 'p1', text: '补齐 D7 门禁', done: false }],
      tasks: [{ id: 't1', title: '审阅方案', status: 'doing' }],
      bounds: { forbidden: ['不改安全内核'], allowed: ['保持 L0 默认只读'], notes: [] },
      cursor: {},
      notes: [],
      log: [],
    }
    const makeToolHostD7 = (sid, agentObj) => toolsModD7.createModelTools({
      boardFileFor: s => path.join(tmpD7, `board-${s}.json`),
      boardForSession: () => consultBoardD7,
      boundaries: () => consultBoardD7.bounds,
      executeSubagentAction: async () => ({ ok: false }),
      fetchTeamTasks: async () => [],
      loadBoard: () => consultBoardD7,
      refreshSubagentTree: async () => [],
      resolveAgentIdentity: () => ({ isChild: false, self: 'lead' }),
      resolveEffectiveHandoff: () => ({}),
      resolveRootSessionId: s => s,
      runAction: () => ({ ok: true }),
      saveBoard: () => {},
      transferChief: async () => ({ ok: false }),
      withBoardLock: async (_f, fn) => await fn(),
      makeChiefDeps: () => ({
        runtime: null,
        resolveRootSessionId: s => s,
        boardFileFor: s => path.join(tmpD7, `board-${s}.json`),
        boardForSession: () => consultBoardD7,
        findLiveCallerAgent: () => agentObj,
        callLlmOverride: async (opts) => {
          capturedConsultCalls.push(opts)
          if (consultMockMode === 'fail') {
            return { ok: false, error: 'upstream 503 service unavailable' }
          }
          if (consultMockMode === 'throw') {
            throw new Error('simulated timeout')
          }
          return {
            ok: true,
            modelRef: 'strong/reasoner',
            text: `1) 需求核对：仍需确认 B 项边界测试（回显拦截 sk-proj-shouldscrub123456）。\n2) 验证：建议跑 npm run test:ci。`,
          }
        },
      }),
    })

    const plainAgentD7 = { id: plainSidD7, session: { deriveMessages: () => [{ id: 'pu1', role: 'user', content: [{ type: 'text', text: '普通闲聊' }] }] } }
    const plainToolsD7 = makeToolHostD7(plainSidD7, plainAgentD7)
    const plainBoardToolD7 = plainToolsD7.boardTool(null)
    assert.ok(plainBoardToolD7, 'D7 chief_board tool must be defined')
    const plainConsultRes = await plainBoardToolD7.execute(
      { action: 'chief.consult', stage: 'before_edit', question: '能帮忙看一下吗' },
      { agent: plainAgentD7 },
    )
    assert.equal(plainConsultRes.ok, false, 'D7 chief.consult rejects unenabled plain sessions')
    assert.equal(stateD7.isChiefSessionEnabled(stateD7.loadChiefState(), plainSidD7), false, 'D7 plain session keeps 0-byte isolation')

    const activeToolsD7 = makeToolHostD7(activeSidD7, activeAgentD7)
    const activeBoardToolD7 = activeToolsD7.boardTool(null)
    assert.ok(activeBoardToolD7.parameters.properties.action.enum.includes('chief.consult'), 'D7 board tool schema includes chief.consult')
    assert.ok(activeBoardToolD7.parameters.properties.stage, 'D7 board tool schema includes stage parameter')

    const cRes1 = await activeBoardToolD7.execute(
      { action: 'chief.consult', stage: 'before_edit', question: '准备修改核心配置，sk-proj-secretinquestion9988 是否遗漏需求？' },
      { agent: activeAgentD7 },
    )
    assert.equal(cRes1.ok, true, `D7 L0 advisor mode allows synchronous chief.consult: ${JSON.stringify(cRes1)}`)
    assert.equal(cRes1.consultResult.available, true)
    assert.equal(cRes1.consultResult.stage, 'before_edit')
    assert.equal(cRes1.consultResult.advice.includes('sk-proj-'), false, 'D7 scrubs secret-like tokens in advisor response')
    assert.equal(capturedConsultCalls.length, 1)
    assert.equal(capturedConsultCalls[0].reasonKind, 'advisor_consult')
    assert.equal(capturedConsultCalls[0].allowFollowFallback, false)
    assert.equal(capturedConsultCalls[0].timeoutMs, 300_000)
    assert.equal(capturedConsultCalls[0].prompt.includes('sk-proj-topsecret9988776655'), false, 'D7 scrubs secrets from conversation history before LLM')
    assert.equal(capturedConsultCalls[0].prompt.includes('sk-proj-secretinquestion9988'), false, 'D7 scrubs secrets from question before LLM')
    assert.ok(capturedConsultCalls[0].prompt.includes('会话首条原始任务（初心基线）'), 'D7 consult includes initial user prompt')

    const renderedText1 = activeBoardToolD7.output.render({}, cRes1).map(x => x.text).join('\n')
    assert.ok(renderedText1.includes('🩺 advisor consult [动手前复核 · strong/reasoner]'), 'D7 tool render formats advisor consult cleanly')

    const wsAfterConsult1 = stateD7.loadChiefState().workspaces[activeSidD7]
    const consultMsgs1 = (wsAfterConsult1.chat || []).filter(c => c && c.kind === 'consult')
    assert.equal(consultMsgs1.length, 1, 'D7 consult records kind=consult message in workspace chat')
    assert.equal(chiefMod.isReceiptChatItem(consultMsgs1[0]), false, 'D7 consult card renders directly in Chief chat rather than folded receipt')
    assert.equal(
      (wsAfterConsult1.auditLog || []).some(a => a && a.operation === 'advisor.consult' && a.mode === 'advisor' && a.target === 'before_edit' && a.decision === 'allow' && a.outcome === 'ok'),
      true,
      'D7 consult records advisor.consult audit entry in workspace auditLog',
    )
    const auditJsonlLines1 = fs.readFileSync(stateD7.auditJsonlPath(), 'utf8')
      .split(/\r?\n/)
      .filter(Boolean)
      .map(line => JSON.parse(line))
    assert.equal(
      auditJsonlLines1.some(a => a && a.sessionId === activeSidD7 && a.operation === 'advisor.consult'),
      true,
      'D7 consult appends advisor.consult record with sessionId to chief-audit.jsonl',
    )

    // Second consult carries over prior consult output for closed-loop follow-up
    const cRes2 = await activeBoardToolD7.execute(
      { action: 'chief.consult', stage: 'before_done', question: '已全部处理，确认可以收尾吗？' },
      { agent: activeAgentD7 },
    )
    assert.equal(cRes2.ok, true)
    assert.ok(capturedConsultCalls[1].prompt.includes('上一次顾问会诊结论'), 'D7 follow-up consult feeds prior consult conclusion')

    // Fail-open when advisor fails or throws (never substitutes lead model or blocks caller)
    consultMockMode = 'fail'
    const cResFail = await activeBoardToolD7.execute({ action: 'chief.consult', stage: 'stuck', question: '卡住了' }, { agent: activeAgentD7 })
    assert.equal(cResFail.ok, true)
    assert.equal(cResFail.consultResult.available, false, 'D7 unavailable advisor marks available=false instead of crashing')
    assert.ok(cResFail.consultResult.advice.includes('顾问暂不可用'))

    consultMockMode = 'throw'
    const cResThrow = await activeBoardToolD7.execute({ action: 'chief.consult', stage: 'pivot', question: '是否切换方案' }, { agent: activeAgentD7 })
    assert.equal(cResThrow.ok, true)
    assert.equal(cResThrow.consultResult.available, false, 'D7 thrown advisor error fails open cleanly')
    assert.equal(
      (stateD7.loadChiefState().workspaces[activeSidD7].auditLog || []).filter(a => a && a.operation === 'advisor.consult_unavailable' && a.outcome === 'degraded').length >= 2,
      true,
      'D7 degraded advisor consult paths record advisor.consult_unavailable audit entries',
    )

    // D7.5: ModelPickerPopover privacy & same-model hints
    const modalPickersModD7 = await import(modUrl('src/client/components/modals/pickers.js'))
    const pickerPrivacyTree = modalPickersModD7.ModelPickerPopover({
      view: {
        secModelMenuOpen: true,
        chiefMeta: { modelRef: 'strong/reasoner', followModelRef: 'fast/lead-mini' },
        secModelsCatalog: { followRef: 'fast/lead-mini', models: [{ ref: 'strong/reasoner', provider: 'strong', id: 'reasoner', name: 'Reasoner' }] },
      },
    })
    const privHintNode = findNode(pickerPrivacyTree, n => n?.props?.['data-cui-model-advisor-hint'] === '1')
    assert.ok(privHintNode && privHintNode.props['data-hint-kind'] === 'privacy', 'D7 ModelPickerPopover shows privacy hint when distinct advisor provider/model is selected')

    const pickerSameTree = modalPickersModD7.ModelPickerPopover({
      view: {
        secModelMenuOpen: true,
        chiefMeta: { modelRef: '', followModelRef: 'fast/lead-mini' },
        secModelsCatalog: { followRef: 'fast/lead-mini', models: [{ ref: 'fast/lead-mini', provider: 'fast', id: 'lead-mini', name: 'Lead Mini' }] },
      },
    })
    const sameHintNode = findNode(pickerSameTree, n => n?.props?.['data-cui-model-advisor-hint'] === '1')
    assert.ok(sameHintNode && sameHintNode.props['data-hint-kind'] === 'same-model', 'D7 ModelPickerPopover shows complementary pairing tip when following/same model')

    // D7.6: Constructive persona prompts & autonomous 4-gate advisor digest guidance
    const cmdOpsD7 = await import(modUrl('src/server/core/command-ops.js'))
    const digestD7 = await import(modUrl('src/server/memory/digest.js'))
    const adviceIdx = reviewHelpersD7.TURN_REVIEW_SYSTEM.indexOf('"kind": "advice"')
    const boundIdx = reviewHelpersD7.TURN_REVIEW_SYSTEM.indexOf('"kind": "bound"')
    assert.ok(adviceIdx > 0 && boundIdx > adviceIdx, 'D7 TURN_REVIEW_SYSTEM prioritizes constructive advice over bound proposals')
    assert.ok(reviewHelpersD7.TURN_REVIEW_SYSTEM.includes('严禁**把常规开发细节'), 'D7 TURN_REVIEW_SYSTEM forbids turning routine details into forbidden bounds')
    assert.ok(cmdHelpersD7.ASK_CHIEF_SYSTEM.includes('建设性工程搭档原则'), 'D7 ASK_CHIEF_SYSTEM instructs constructive engineering partner persona')
    assert.ok(cmdOpsD7.ADVISOR_CONSULT_SYSTEM.includes('建设性优先'), 'D7 ADVISOR_CONSULT_SYSTEM prioritizes constructive engineering advice')
    const renderedDigestD7 = digestD7.renderDigest({
      objective: 'Test objective',
      bounds: { forbidden: [], allowed: [], notes: [] },
      plan: [],
      tasks: [],
    }, {})
    assert.ok(renderedDigestD7.includes('关键关口自主会诊') && renderedDigestD7.includes('before_edit'), 'D7 awakened digest guides lead on 4 self-check advisor gates')
    assert.ok(renderedDigestD7.includes('切勿把日常小问题或开发细节动辄上报成禁止红线'), 'D7 awakened digest softens bounds escalation')
    assert.ok(
      reviewHelpersD7.TURN_REVIEW_SYSTEM.includes('日常开发豁免')
        && reviewHelpersD7.TURN_REVIEW_SYSTEM.includes('常规读写')
        && reviewHelpersD7.TURN_REVIEW_SYSTEM.includes('严禁因此触发'),
      'D7 TURN_REVIEW_SYSTEM exempts routine dev work from hazardStop',
    )
    assert.ok(
      reviewHelpersD7.TURN_REVIEW_SYSTEM.includes('与当前任务直接相关')
        && reviewHelpersD7.TURN_REVIEW_SYSTEM.includes('严禁**把通用编码习惯')
        && reviewHelpersD7.TURN_REVIEW_SYSTEM.includes('unmetMustDo'),
      'D7 TURN_REVIEW_SYSTEM narrows allowed/unmetMustDo verification to task-relevant explicit deliverables',
    )
    assert.ok(
      reviewHelpersD7.TURN_REVIEW_SYSTEM.includes('缺权限/缺资源')
        && reviewHelpersD7.TURN_REVIEW_SYSTEM.includes('扭曲成 `"kind": "bound"`'),
      'D7 TURN_REVIEW_SYSTEM routes missing resources and relief needs to advice/blocked instead of bounds',
    )
    const modelToolsSrcD7 = fs.readFileSync(path.join(PKG, 'src/server/core/model-tools.js'), 'utf8')
    assert.ok(
      modelToolsSrcD7.includes('conservatively')
        && modelToolsSrcD7.includes('chief.consult')
        && !modelToolsSrcD7.includes('when hitting a permission/sandbox/environment wall or summarizing boundaries'),
      'D7 model-tools bounds.propose uses conservative threshold and directs solvable issues to chief.consult',
    )

    // D7.7: Advisor consult anti-spam throttle (5-min window limit & same-stage cooldown)
    const cResWindowThrottle = await activeBoardToolD7.execute({ action: 'chief.consult', stage: 'general', question: '第5次常规复核' }, { agent: activeAgentD7 })
    assert.equal(cResWindowThrottle.ok, true)
    assert.equal(cResWindowThrottle.consultResult.available, false)
    assert.equal(cResWindowThrottle.consultResult.throttled, true, 'D7 5th advisor consult inside 5-min window must be throttled')
    assert.ok(String(cResWindowThrottle.consultResult.reason || '').startsWith('window_limit_'), 'D7 window throttle returns window_limit reason')
    assert.equal(
      (stateD7.loadChiefState().workspaces[activeSidD7].auditLog || []).some(a => a && a.operation === 'advisor.consult_throttled' && a.decision === 'throttled' && a.outcome === 'throttled'),
      true,
      'D7 throttled consult writes advisor.consult_throttled audit record',
    )

    const cooldownSidD7 = 'sess-d7-cooldown-only'
    stateD7.activateChiefSession(cooldownSidD7, { force: true })
    stateD7.updateChiefConfig({ sessionId: cooldownSidD7, sessionEnabled: true, permissionMode: 'advisor', modelRef: 'strong/reasoner', _fromUiPanel: true, byUser: true })
    const cooldownAgentD7 = { id: cooldownSidD7, session: shortAgentD7.session }
    const cooldownToolD7 = makeToolHostD7(cooldownSidD7, cooldownAgentD7).boardTool(null)
    consultMockMode = 'ok'
    const cCd1 = await cooldownToolD7.execute({ action: 'chief.consult', stage: 'before_edit', question: '首次复核' }, { agent: cooldownAgentD7 })
    assert.equal(cCd1.consultResult.available, true)
    const cCd2 = await cooldownToolD7.execute({ action: 'chief.consult', stage: 'before_edit', question: '秒内重复问同阶段' }, { agent: cooldownAgentD7 })
    assert.equal(cCd2.consultResult.available, false)
    assert.equal(cCd2.consultResult.throttled, true, 'D7 immediate repeat on same stage triggers cooldown throttle')
    assert.ok(String(cCd2.consultResult.reason || '').startsWith('same_stage_cooldown_'), 'D7 cooldown throttle identifies same_stage_cooldown')

    // D7.8: Guard wall v3 preset narrows bare `credentials` & preserves user paused state on upgrade
    const presetsModD7 = await import(modUrl('tests/fixtures/legacy-guard-wall-presets.mjs'))
    const safetyModD7 = await import(modUrl('src/server/safety/guard-walls.js'))
    const execModD7 = await import(modUrl('src/server/chief-executor.js'))
    assert.equal(presetsModD7.GUARD_WALL_PRESET_VERSION, 3, 'D7 GUARD_WALL_PRESET_VERSION bumped to 3')
    const secretPresetD7 = presetsModD7.DEFAULT_GUARD_WALL_PRESETS.find(p => p.id === 'preset-secret-files')
    assert.equal(secretPresetD7.patterns.includes('credentials'), false, 'D7 preset-secret-files must not contain bare credentials wildcard')
    for (const credFile of ['credentials.json', 'credentials.yaml', 'credentials.yml']) {
      assert.equal(secretPresetD7.patterns.includes(credFile), true, `D7 preset-secret-files includes specific ${credFile}`)
    }
    const activeSecretWallsD7 = [{ ...secretPresetD7, scope: 'global', activeNow: true }]
    assert.equal(
      safetyModD7.evaluateGuardWalls({ tool: 'read_file', opClass: 'read', targetPath: 'src/credentials/oauth.js', cwd: tmpD7, walls: activeSecretWallsD7 }).decision,
      'allow',
      'D7 preset-secret-files does not false-block src/credentials/oauth.js',
    )
    assert.equal(
      safetyModD7.evaluateGuardWalls({ tool: 'run_command', opClass: 'workspace', command: 'grep credentials src/app.js', cwd: tmpD7, walls: activeSecretWallsD7 }).decision,
      'allow',
      'D7 preset-secret-files does not false-block commands mentioning word credentials',
    )
    assert.equal(
      safetyModD7.evaluateGuardWalls({ tool: 'read_file', opClass: 'read', targetPath: 'credentials.json', cwd: tmpD7, walls: activeSecretWallsD7 }).decision,
      'block',
      'D7 preset-secret-files still blocks real credentials.json',
    )

    const prevWallsD7 = process.env.DSH_CHIEF_WALLS_FILE
    process.env.DSH_CHIEF_WALLS_FILE = path.join(tmpD7, 'walls-v3-migrate.json')
    try {
      const seedOldPause = execModD7.mutateGuardWalls({
        op: 'save',
        wall: {
          id: 'preset-secret-files',
          title: '涉密文件防泄露',
          ruleType: 'forbid_path',
          patterns: ['.env', 'credentials', '*.pem'],
          scope: 'paused',
          source: 'manual',
        },
        cwd: tmpD7,
        callerOrigin: 'human_ui',
        humanConfirmToken: execModD7.HUMAN_BOUNDS_CONFIRM_TOKEN,
      })
      assert.equal(seedOldPause.ok, true)
      const migResD7 = presetsModD7.ensureDefaultGuardWallPresets({ cwd: tmpD7 })
      assert.equal(migResD7.ok, true)
      const migratedSecret = execModD7.listGuardWalls({ cwd: tmpD7 }).find(w => w.id === 'preset-secret-files')
      assert.ok(migratedSecret && migratedSecret.scope === 'paused', 'D7 preset v3 migration preserves user paused scope')
      assert.equal(migratedSecret.patterns.includes('credentials'), false, 'D7 migrated wall removes bare credentials')
      assert.equal(migratedSecret.patterns.includes('credentials.json'), true, 'D7 migrated wall adds credentials.json')
    } finally {
      if (prevWallsD7 === undefined) delete process.env.DSH_CHIEF_WALLS_FILE
      else process.env.DSH_CHIEF_WALLS_FILE = prevWallsD7
    }

    // D7.9: Zero silent auto-forbidden bounds, manual/safety-off idle-guard bypass, forbidden_bound->ask & UI wall pause linking
    const reviewSrcD7 = fs.readFileSync(path.join(PKG, 'src/server/core/chief-review.js'), 'utf8')
    assert.ok(reviewSrcD7.includes("sug.boundField === 'notes'"), 'D7 autoPilot never silently appends forbidden or allowed bounds')
    const hooksSrcD7 = fs.readFileSync(path.join(PKG, 'src/server/core/runtime-hooks.js'), 'utf8')
    assert.ok(hooksSrcD7.includes("!strongIntervention && (runModeNow === 'off' || !safetyGuardOn)"), 'D7 idle-guard skips forced nudges when in manual off mode or safetyGuard off')
    assert.ok(hooksSrcD7.includes("verdict.rule === 'forbidden_bound'") && hooksSrcD7.includes("decision: 'ask'"), 'D7 forbidden_bound prompts native ask confirmation instead of hard deny deadlock')
    const apiChiefSrcD7 = fs.readFileSync(path.join(PKG, 'src/client/api/chief.js'), 'utf8')
    const settingsClientSrcD7 = fs.readFileSync(path.join(PKG, 'src/client/tabs/settings.js'), 'utf8')
    const boundariesSrcD7 = fs.readFileSync(path.join(PKG, 'src/client/tabs/boundaries.js'), 'utf8')
    assert.ok(apiChiefSrcD7.includes('store.guardWalls.some(w => w && w.activeNow)'), 'D7 api/chief pre-checks active wall pause when turning off Safety Block')
    assert.ok(settingsClientSrcD7.includes('view.guardWalls.some(w => w && w.activeNow)'), 'D7 settings pre-checks active wall pause when turning off Safety Block')
    assert.ok(boundariesSrcD7.includes('暂停剩余 ${activeWallCount} 条'), 'D7 boundaries header banner shows quick Pause Remaining Rules button when Safety Block disabled')
  } finally {
    if (prevDshHomeD7 === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prevDshHomeD7
    fs.rmSync(tmpD7, { recursive: true, force: true })
  }

  console.log('[D7 PASS] Lightweight Advisor Mode (initial-tail fidelity, 4 disciplines, L0 sync chief.consult, fail-open & ModelPicker hints) verified')

  console.log('V230_PROGRESSIVE_DISCLOSURE_GATE OK (checks=D1-D7)')
} catch (err) {
  console.error('V230_PROGRESSIVE_DISCLOSURE_GATE FAILED:', err)
  process.exit(1)
}
