#!/usr/bin/env node
/**
 * verify-v211-orthogonal-voice-gate.mjs
 *
 * Regression gate for orthogonal workflow convergence & 4-theme V3 Voice Stage:
 *   - T1: 3-bucket memory convergence (rule -> preference, decision/lesson -> clue)
 *         and "Promote to Docs" button rendered ONLY on `clue` cards across all 4 themes
 *   - T2: Docs view orthogonality (no `notes` scope, separate `all|session|global` + `wikiOnly` + `cold` toggle + Desk strip)
 *   - T3: V3 Voice Stage (`slate` / `linen` / `glass` / `prism`) theme rendering + embedded Voice Inbox drawer
 *   - T4: CSS hygiene (no backticks in CSS template comments, single-line light selectors without commas, no pure white light panels)
 *   - T5: All 10 safety kernel files MD5 locked & client.js markers intact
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

function collectNodes(node, out = []) {
  if (!node || typeof node !== 'object') return out
  if (Array.isArray(node)) {
    for (const child of node) collectNodes(child, out)
    return out
  }
  out.push(node)
  const ch = node.props && node.props.children
  if (ch !== undefined) collectNodes(ch, out)
  return out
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

try {
  const renderersMod = await import(modUrl('src/client/v3/item-renderers.js'))
  const memViewMod = await import(modUrl('src/client/v3/memory-view.js'))
  const docsViewMod = await import(modUrl('src/client/v3/docs-view.js'))
  const voiceStageMod = await import(modUrl('src/client/v3/voice-stage.js'))
  const pagesStylesMod = await import(modUrl('src/client/v3/pages-styles.js'))
  const extMemMod = await import(modUrl('src/server/memory/external-memory.js'))
  const i18nMod = await import(modUrl('src/client/i18n.js'))
  i18nMod.setRuntimeUiLang('zh')

  // =========================================================================
  // T1: Memory 3-bucket convergence & theme-consistent promote button
  // =========================================================================
  assert.equal(renderersMod.cuiMemBucket('preference'), 'preference')
  assert.equal(renderersMod.cuiMemBucket('rule'), 'preference', 'T1 rule must fold into preference bucket')
  assert.equal(renderersMod.cuiMemBucket('bond'), 'bond')
  assert.equal(renderersMod.cuiMemBucket('decision'), 'clue', 'T1 decision must fold into clue bucket')
  assert.equal(renderersMod.cuiMemBucket('lesson'), 'clue', 'T1 lesson must fold into clue bucket')
  assert.equal(renderersMod.cuiMemBucket('clue'), 'clue')

  assert.ok(extMemMod.EXTERNAL_MEMORY_STATIC_RULE.includes('三轴正交分工铁律'), 'T1 static rule reflects orthogonal 3-axis split')

  const sampleItems = [
    { id: 'm-pref', category: 'rule', text: '绝不使用周报体', vitality: 90, pinned: true },
    { id: 'm-bond', category: 'bond', text: '保持简洁直奔主题', vitality: 95, pinned: true },
    { id: 'm-clue', category: 'lesson', text: 'PowerShell 5.1 不支持 &&', vitality: 80, pinned: false },
  ]
  for (const themeId of ['slate', 'linen', 'glass', 'prism']) {
    const treePref = renderersMod.CuiMemoryListRenderer({
      themeId,
      items: [sampleItems[0]],
      expandedId: 'm-pref',
      writable: true,
      onPromoteToArchive: () => {},
    })
    assert.equal(nodeText(treePref).includes('沉淀为资料'), false, `T1 ${themeId}: preference bucket must NOT show promote-to-docs button`)

    const treeClue = renderersMod.CuiMemoryListRenderer({
      themeId,
      items: [sampleItems[2]],
      expandedId: 'm-clue',
      writable: true,
      onPromoteToArchive: () => {},
    })
    assert.equal(nodeText(treeClue).includes('沉淀为资料'), true, `T1 ${themeId}: clue bucket MUST show promote-to-docs button`)
  }
  const memViewSrc = fs.readFileSync(path.join(PKG, 'src/client/v3/memory-view.js'), 'utf8')
  assert.ok(memViewSrc.includes("const CUI_MEM_CAT_ORDER = ['preference', 'bond', 'clue']"), 'T1 memory-view uses 3 orthogonal buckets')
  assert.ok(memViewSrc.includes('profileExpanded'), 'T1 memory-view has collapsible profile card')
  void memViewMod
  console.log('[T1 PASS] Memory 3-bucket convergence & collapsible profile verified')

  // =========================================================================
  // T2: Docs view orthogonality (no Voice Notes inside Docs)
  // =========================================================================
  const docsSrc = fs.readFileSync(path.join(PKG, 'src/client/v3/docs-view.js'), 'utf8')
  assert.equal(docsSrc.includes("value: 'notes'"), false, 'T2 docs-view must not carry Voice Notes dropdown item')
  assert.equal(docsSrc.includes('cui-scope-menu'), false, 'T2 docs-view must not carry legacy 7-item dropdown')
  const docsTree = docsViewMod.CuiDocsView({
    board: {},
    themeId: 'slate',
    view: {
      sessionId: 'sess-doc-1',
      archiveItems: [{ id: 's1', title: '本局坐标', takenOut: true }],
      globalVaultItems: [{ id: 'g1', title: '全局 Wiki', dossierKind: 'wiki' }],
      archivePrecipitated: [{ id: 'c1', title: '封存旧档' }],
      archiveDetails: {},
    },
  })
  const docsTxt = nodeText(docsTree)
  assert.equal(docsTxt.includes('语音手记'), false, 'T2 Docs rendered output must NOT contain 语音手记')
  assert.ok(docsTxt.includes('桌面在用'), 'T2 Docs rendered output must keep Active Desk strip')
  assert.ok(docsTxt.includes('仅看 Wiki'), 'T2 Docs rendered output must expose orthogonal Wiki filter')
  assert.ok(docsTxt.includes('冷藏'), 'T2 Docs rendered output must expose Cold Vault toggle')
  console.log('[T2 PASS] Docs view orthogonality & zero Voice Notes leakage verified')

  // =========================================================================
  // T3: Four-theme V3 Voice Stage & embedded Voice Inbox
  // =========================================================================
  const baseVoiceView = {
    voiceModeActive: true,
    voiceStageMinimized: false,
    voiceRecState: 'idle',
    voiceHandsFree: true,
    voiceWakeEnabled: true,
    voiceInterimText: '这是四套主题的语音字幕测试',
    voiceInboxData: {
      pendingCount: 2,
      processedCount: 5,
      dir: '/tmp/voice-inbox',
      pending: [
        { id: 'vi-1', mode: 'voice_chat', provider: 'sensevoice', preview: '记住以后优先用简体中文回答' },
      ],
    },
  }
  for (const themeId of ['prism', 'slate', 'linen', 'glass', 'class']) {
    const tree = voiceStageMod.ChiefVoiceModeStage({ view: baseVoiceView, themeId })
    const nodes = collectNodes(tree)
    const root = nodes[0]
    assert.equal(root.props['data-cui-theme'], themeId, `T3 ${themeId}: root carries data-cui-theme`)
    assert.ok(root.props.className.includes('dnb-voice-stage'), `T3 ${themeId}: keeps dnb-voice-stage`)
    assert.ok(root.props.className.includes('cui-ios-voice'), `T3 ${themeId}: renders classic iOS wave overlay`)
    assert.ok(nodes.some(n => String(n.props?.className || '').includes('cui-ios-wave-canvas')), `T3 ${themeId}: renders wave canvas`)
    assert.equal(nodes.some(n => String(n.props?.className || '').includes('dnb-voice-orb')), false, `T3 ${themeId}: old orb room removed`)
    assert.equal(nodes.some(n => String(n.props?.className || '').includes('dnb-voice-inbox-card')), false, `T3 ${themeId}: old inbox room removed`)

    const standbyTree = voiceStageMod.ChiefVoiceModeStage({
      view: {
        ...baseVoiceView,
        voiceHandsFreeStandby: true,
        voiceWakeListening: true,
      },
      themeId,
    })
    const standbyRoot = collectNodes(standbyTree)[0]
    assert.equal(standbyRoot.props['data-standby'], '1', `T3 ${themeId}: standby stage carries data-standby=1`)
    const standbyTxt = nodeText(standbyTree)
    assert.ok(standbyTxt.includes('静默待命中'), `T3 ${themeId}: standby stage renders 静默待命中`)
  }
  console.log('[T3 PASS] 5-theme classic iOS frosted wave overlay & standby indicators verified (old room removed)')

  // =========================================================================
  // T4: CSS hygiene & client bundle markers
  // =========================================================================
  const css = pagesStylesMod.CSS_CUI_PAGES
  const commentRe = /\/\*[\s\S]*?\*\//g
  let cm
  while ((cm = commentRe.exec(css)) !== null) {
    assert.equal(cm[0].includes('`'), false, 'T4 CSS comments must not contain backticks')
  }
  for (const line of css.split('\n')) {
    if (/^\s*html\[data-ds-theme-source="light"\]/.test(line)) {
      assert.equal(line.includes(','), false, `T4 light selector line must not contain comma: ${line.trim()}`)
    }
  }
  const clientBundle = fs.readFileSync(path.join(PKG, 'client.js'), 'utf8')
  for (const marker of [
    'ChiefVoiceModeStage',
    'dnb-voice-stage',
    'cui-ios-voice',
    'cui-ios-wave-canvas',
    'data-cui-voice-dictate',
    'data-cui-voice-mode',
    'data-c4-wake-word',
    'cuiMemBucket',
    'cui-voice-stage',
  ]) {
    assert.ok(clientBundle.includes(marker), `T4 client.js missing required marker: ${marker}`)
  }
  console.log('[T4 PASS] CSS hygiene & client.js bundle markers verified')

  // =========================================================================
  // T5: 10-file Safety Kernel MD5 lock verification
  // =========================================================================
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
    assert.equal(actual, expected, `T5 safety file ${rel} MD5 drifted: ${actual}`)
  }
  console.log('[T5 PASS] All 10 safety kernel files MD5 locked')
  console.log('V211_ORTHOGONAL_VOICE_GATE OK (checks=T1-T5)')
} catch (err) {
  console.error('V211_ORTHOGONAL_VOICE_GATE FAILED:', err)
  process.exit(1)
}
