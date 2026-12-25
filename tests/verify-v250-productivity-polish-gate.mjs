#!/usr/bin/env node
/**
 * verify-v250-productivity-polish-gate.mjs
 *
 * Regression gate for v2.5.0 Productivity Polish:
 *   - Q1: Unified blocker queue priority, HostBlockerDock (0-intrusion when idle/muted/subagent) & ChiefBlockerBar
 *   - Q2: Quote-to-Steer task state, auto target/mode switching, ChiefComposerBar quote pill & 5-theme auto-expand
 *   - Q3: Command palette (SearchDrawer), Panel Alt shortcuts (Alt+K / Alt+/ / Alt+1..5), copy reply button & onboarding meta
 *   - Q4: 5-theme x Dark/Light CSS hygiene (T4 light selector comma-free, zero un-wrapped hardcoded indigo, 5-theme render)
 *   - Q5: Safety kernel MD5 lock (10 files), client.js bundle markers, zero banned words, ARCHITECTURE.md parity
 *   - Q6: Zero-dependency native Markdown rendering (Wiki/Docs/Memory/Diary, H1 dedupe, XSS-safe links, 4-theme renderers)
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

function findNode(node, pred, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 40) return null
  if (Array.isArray(node)) {
    for (const c of node) {
      const hit = findNode(c, pred, depth)
      if (hit) return hit
    }
    return null
  }
  if (pred(node)) return node
  if (typeof node.type === 'function' && (!node.type.prototype || !node.type.prototype.isReactComponent)) {
    try {
      const rendered = node.type(node.props || {})
      const hit = findNode(rendered, pred, depth + 1)
      if (hit) return hit
    } catch {}
  }
  if (node.props && node.props.children !== undefined) {
    return findNode(node.props.children, pred, depth + 1)
  }
  return null
}

function nodeText(node, depth = 0) {
  if (node == null || depth > 40) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(n => nodeText(n, depth)).join('')
  if (typeof node === 'object') {
    if (typeof node.type === 'function' && (!node.type.prototype || !node.type.prototype.isReactComponent)) {
      try {
        return nodeText(node.type(node.props || {}), depth + 1)
      } catch {
        return ''
      }
    }
    if (node.props && node.props.children !== undefined) return nodeText(node.props.children, depth + 1)
  }
  return ''
}

try {
  const storeMod = await import(modUrl('src/client/store.js'))
  const i18nMod = await import(modUrl('src/client/i18n.js'))
  const blockerMod = await import(modUrl('src/client/v3/blocker-bar.js'))
  const composerMod = await import(modUrl('src/client/tabs/chief-composer.js'))
  const commonMod = await import(modUrl('src/client/components/common.js'))
  const chiefTabMod = await import(modUrl('src/client/tabs/chief.js'))
  const tasksWidgetsMod = await import(modUrl('src/client/tabs/tasks-widgets.js'))
  const shellMod = await import(modUrl('src/client/v3/shell.js'))
  const pagesStylesMod = await import(modUrl('src/client/v3/pages-styles.js'))
  const markdownMod = await import(modUrl('src/client/v3/markdown.js'))
  const itemRenderersMod = await import(modUrl('src/client/v3/item-renderers.js'))

  i18nMod.setRuntimeUiLang('zh')

  // =========================================================================
  // Q1: Unified Blocker Queue & HostBlockerDock (0-intrusion when idle/muted)
  // =========================================================================
  assert.deepEqual(blockerMod.buildUnifiedBlockerQueue({}, {}), [], 'Q1 empty view yields empty blocker queue')
  assert.deepEqual(
    blockerMod.buildUnifiedBlockerQueue(
      { sessionId: 'sess-muted', chiefMeta: { sessionEnabled: false, runtimeGuard: { circuitBroken: true } } },
      { tasks: [{ id: 't1', status: 'blocked', title: 'Blocked while muted' }] },
    ),
    [],
    'Q1 muted session must strictly yield empty queue',
  )

  const fullQueue = blockerMod.buildUnifiedBlockerQueue(
    {
      sessionId: 'sess-q1',
      chiefMeta: {
        sessionEnabled: true,
        runtimeGuard: { circuitBroken: true, circuitReason: 'consecutive failures' },
        pendingApprovals: [{ id: 'ap-1', status: 'pending', operationLabel: 'Run build script' }],
        pendingElevation: { id: 'el-1', status: 'pending', fromMode: 'advisor', targetMode: 'strategist' },
      },
      secView: {
        suggestions: [
          { id: 'sg-1', status: 'pending', kind: 'goal_approval', title: '确认总目标完成' },
          { id: 'sg-2', status: 'pending', kind: 'bound', title: '补充边界规则' },
        ],
      },
    },
    {
      tasks: [
        { id: 't-blk-1', status: 'blocked', title: '修复测试阻塞', subagent: 'worker-a', note: 'missing fixture' },
      ],
    },
  )
  assert.deepEqual(
    fullQueue.map(x => x.kind),
    ['circuit_broken', 'approval', 'elevation', 'goal_approval', 'blocked_task', 'suggestion'],
    'Q1 blocker queue enforces strict 6-tier priority ordering',
  )

  // Idle store renders null in HostBlockerDock
  storeMod.patch({ sessionId: '', board: null, chiefMeta: { sessionEnabled: true }, secView: null })
  assert.equal(blockerMod.HostBlockerDock({ sessionId: 'sess-idle' }), null, 'Q1 HostBlockerDock returns null on unbound idle session')

  // Active session with blocker renders HostBlockerDock (supports SessionSnapshot.sessionId & legacy .id)
  storeMod.patch({
    sessionId: 'sess-q1',
    board: { tasks: [{ id: 't-blk-1', status: 'blocked', title: 'API 鉴权卡住', subagent: 'worker-a' }] },
    chiefMeta: { sessionEnabled: true, pendingApprovals: [], runtimeGuard: {} },
    secView: { suggestions: [] },
  })
  const dockEl = blockerMod.HostBlockerDock({ session: { sessionId: 'sess-q1', subagent: null } })
  assert.ok(dockEl && dockEl.props && dockEl.props['data-cui-host-blocker-dock'] === '1', 'Q1 HostBlockerDock renders on active SessionSnapshot.sessionId with blocked task')
  assert.ok(nodeText(dockEl).includes('引用纠偏'), 'Q1 HostBlockerDock includes quick Quote action on blocked task')

  // Subagent SessionSnapshot or mismatched sessionId must strictly render null
  assert.equal(blockerMod.HostBlockerDock({ session: { sessionId: 'sess-q1', subagent: { address: 'sub-1' } } }), null, 'Q1 HostBlockerDock returns null when SessionSnapshot.subagent is present')
  assert.equal(blockerMod.HostBlockerDock({ session: { sessionId: 'other-session-id', subagent: null } }), null, 'Q1 HostBlockerDock returns null on mismatched SessionSnapshot.sessionId')

  // Muted session renders null in HostBlockerDock
  storeMod.patch({ chiefMeta: { sessionEnabled: false } })
  assert.equal(blockerMod.HostBlockerDock({ session: { sessionId: 'sess-q1', subagent: null } }), null, 'Q1 HostBlockerDock returns null when sessionEnabled=false')

  // Compact ChiefBlockerBar omits low-priority info items
  const compactEmpty = blockerMod.ChiefBlockerBar({
    view: { sessionId: 'sess-q1', chiefMeta: { sessionEnabled: true }, secView: { suggestions: [{ id: 's1', status: 'pending', kind: 'bound', title: '普通建议' }] } },
    board: { tasks: [] },
    compact: true,
  })
  assert.equal(compactEmpty, null, 'Q1 compact ChiefBlockerBar hides low-priority suggestions')

  // Check action-surface regex safety in blocker-bar.js
  const blockerSrc = fs.readFileSync(path.join(PKG, 'src/client/v3/blocker-bar.js'), 'utf8')
  assert.equal(/action:\s*'([a-z][a-z.]*)'/.test(blockerSrc), false, 'Q1 blocker-bar.js must not trigger check-action-surface pattern')
  console.log('[Q1 PASS] Unified blocker queue priority & zero-intrusion HostBlockerDock verified')

  // =========================================================================
  // Q2: Quote-to-Steer Task Flow & Auto Composer Expand
  // =========================================================================
  storeMod.patch({
    sessionId: 'sess-q2',
    tab: 'tasks',
    settingsOpen: true,
    themeOpen: true,
    secTarget: 'auto',
    secMode: 'steer',
    secInput: '',
    secQuoteTask: null,
  })
  const quotedOk = storeMod.quoteTaskForSteer({
    id: 't-steer-1',
    title: '修复鉴权回归问题',
    status: 'doing',
    subagent: 'coder-1',
  })
  assert.equal(quotedOk, true, 'Q2 quoteTaskForSteer returns true')
  assert.equal(storeMod.store.secQuoteTask.id, 't-steer-1')
  assert.equal(storeMod.store.secTarget, 'coder-1', 'Q2 auto-selects task subagent')
  assert.equal(storeMod.store.secMode, 'steer', 'Q2 doing task defaults to steer mode')
  assert.equal(storeMod.store.settingsOpen, false, 'Q2 closes settings modal when quoting')

  storeMod.quoteTaskForSteer({ id: 't-todo-2', title: '补充端到端用例', status: 'todo', owner: 'qa-bot' })
  assert.equal(storeMod.store.secTarget, 'qa-bot')
  assert.equal(storeMod.store.secMode, 'followup', 'Q2 non-doing task defaults to followup mode')

  const wishView = {
    sessionId: 'wish', secView: { chat: [{ id: 'reply-1', role: 'chief', text: '有两个方案。' }] },
    secLatestReply: { sessionId: 'wish', chatId: 'reply-1', nextQuestion: '两个方案各自的成本是多少？' },
  }
  const predict = (overrides = {}, board = {}) => composerMod.suggestChiefWish({ ...wishView, ...overrides }, board)
  assert.equal(predict(), wishView.secLatestReply.nextQuestion)
  assert.equal(predict({ secInput: '两个方案' }), wishView.secLatestReply.nextQuestion)
  assert.equal(predict({ sessionId: 'different' }), '你推荐哪个方案，为什么？')
  assert.equal(predict({ secView: { chat: [] } }, { tasks: [{ status: 'blocked' }] }), '现在卡在哪，需要我决定什么？')
  for (const overrides of [{ secBusy: true }, { secInput: '无关内容' }, { secInput: '@lead' },
    { secTarget: 'lead' }, { secQuoteTask: { id: 't' } }, { secImages: [{}] }, { voiceModeActive: true },
    { secInput: wishView.secLatestReply.nextQuestion }, { chiefMeta: { sessionEnabled: false } }]) {
    assert.equal(predict(overrides), '')
  }
  const compTree = composerMod.ChiefComposerBar({ view: storeMod.store, board: { tasks: [] } })
  const { classifyChiefLlmCategory } = await import(modUrl('src/server/core/state-schema.js'))
  for (const kind of ['ask_chat', 'voice_chat', 'quick_status', 'ask_chief']) {
    assert.equal(classifyChiefLlmCategory(kind), 'chat')
  }
  assert.equal(classifyChiefLlmCategory('chat_summary'), 'review')
  assert.equal(classifyChiefLlmCategory('unknown'), 'other')
  const { collectLiveConversationsDigest } = await import(modUrl('src/server/core/turn-digest.js'))
  const digest = content => collectLiveConversationsDigest({
    runtime: { get: () => ({ get: () => ({ session: { deriveMessages: () => [{ role: 'assistant', content }] } }) }) },
  }, 'lead', { targets: [] }).summaryLines.join('')
  const receipt = '已写入。'.repeat(120) + '[10000, 2, 18800]'
  assert.ok(digest(receipt).includes(receipt))
  assert.match(digest('开头' + '记录'.repeat(1800) + '结尾'), /开头.*中间内容已省略.*结尾/s)
  const replyView = { ...storeMod.store, secTarget: 'auto', secLatestReply: { text: '审查结果' } }
  const renderBar = (usageOpen, view = replyView) => composerMod.ChiefComposerBar({ view, usageOpen, board: { tasks: [] } })
  const hasReply = tree => Boolean(findNode(tree, n => n.props?.className === 'dnb-sec-reply'))
  assert.ok(hasReply(renderBar(false)))
  assert.ok(!hasReply(renderBar(true)))
  const historyReply = { id: 'r1', role: 'chief', text: '审查结果' }
  const onHome = {
    ...replyView, tab: 'chief', settingsOpen: false, themeOpen: false, uiExperienceMode: 'simple',
    sessionId: 'home', secLatestReply: { sessionId: 'home', chatId: 'r1', text: '审查结果' },
    secView: { chat: [{ id: 'q1', role: 'user', text: '帮我看看' }, historyReply] },
  }
  assert.ok(!hasReply(renderBar(false, onHome)), 'recent chat owns the reply')
  assert.ok(!hasReply(renderBar(false, { ...onHome, uiExperienceMode: 'expert' })))
  assert.ok(!hasReply(renderBar(false, { ...onHome, secLatestReply: { text: '审查结果' } })))
  assert.ok(hasReply(renderBar(false, { ...onHome, tab: 'tasks' })))
  assert.ok(hasReply(renderBar(false, { ...onHome, secView: { chat: [historyReply] } })), 'unpaired reply remains accessible')
  assert.ok(hasReply(renderBar(false, { ...onHome, secLatestReply: { chatId: 'r2', text: '审查结果' } })))
  assert.ok(hasReply(renderBar(false, { ...onHome, secLatestReply: { chatId: 'r1', text: '审查结果还有补充' } })))
  assert.ok(!hasReply(renderBar(false, { ...onHome, sessionId: 'other' })))
  assert.ok(hasReply(renderBar(false)))
  assert.match(nodeText(renderBar(false)), /消耗模型额度/)
  assert.match(nodeText(renderBar(false, { ...replyView, secTarget: 'lead' })), /宿主权限/)
  const quotePill = findNode(compTree, n => n.props && n.props['data-cui-quote-pill'] === '1')
  assert.ok(quotePill, 'Q2 ChiefComposerBar renders .cui-quote-pill when secQuoteTask is set')
  const quoteTxt = nodeText(quotePill)
  assert.ok(quoteTxt.includes('补充端到端用例') && quoteTxt.includes('@qa-bot'), 'Q2 quote pill shows task title & @agent')
  assert.ok(quoteTxt.includes('改方向') && quoteTxt.includes('先暂停') && quoteTxt.includes('查卡点'), 'Q2 quote pill includes 3 quick steer chips')

  // TaskInspectorDrawer & tasks-flow & tasks context menu expose Quote-to-Steer triggers
  const inspTree = tasksWidgetsMod.TaskInspectorDrawer({
    board: { tasks: [{ id: 't-todo-2', title: '补充端到端用例', status: 'todo' }] },
    task: { id: 't-todo-2', title: '补充端到端用例', status: 'todo' },
  })
  assert.ok(findNode(inspTree, n => n.props && n.props['data-cui-quote-task'] === 't-todo-2'), 'Q2 TaskInspectorDrawer exposes quote trigger')
  const tasksFlowSrc = fs.readFileSync(path.join(PKG, 'src/client/tabs/tasks-flow.js'), 'utf8')
  const tasksSrc = fs.readFileSync(path.join(PKG, 'src/client/tabs/tasks.js'), 'utf8')
  assert.ok(tasksFlowSrc.includes('data-cui-quote-task') && tasksFlowSrc.includes('quoteTaskForSteer'), 'Q2 tasks-flow.js wires inline quote button')
  assert.ok(tasksSrc.includes('引用到输入框纠偏') && tasksSrc.includes('quoteTaskForSteer'), 'Q2 tasks.js wires context-menu quote item')

  storeMod.clearQuotedTask()
  assert.equal(storeMod.store.secQuoteTask, null, 'Q2 clearQuotedTask clears secQuoteTask')
  console.log('[Q2 PASS] Quote-to-Steer state, target routing, composer pill & task triggers verified')

  // =========================================================================
  // Q3: Command Palette, Alt Shortcuts, Copy Reply & Onboarding Meta
  // =========================================================================
  storeMod.patch({ searchOpen: true, askText: '', askHits: null })
  const cmdTreeEmpty = commonMod.SearchDrawer({ view: storeMod.store })
  const cmdPaletteNode = findNode(cmdTreeEmpty, n => n.props && n.props['data-cui-command-palette'] === '1')
  assert.ok(cmdPaletteNode, 'Q3 SearchDrawer mounts command palette')
  assert.equal(String(cmdPaletteNode.props.className || '').includes('dnb-view'), false, 'Q3 Command palette avoids dnb-view opacity fade')
  const cmdListNode = findNode(cmdPaletteNode, n => n.props && n.props['data-cui-cmd-list'] === '1')
  assert.ok(cmdListNode && !findNode(cmdListNode, n => String(n.props?.className || '').includes('cui-cmd-foot')), 'Q3 .cui-cmd-foot sits outside scrollable .cui-cmd-list')
  assert.ok(findNode(cmdTreeEmpty, n => n.props && n.props['data-cmd-id'] === 'theme-linen'), 'Q3 Command palette lists theme-linen command')
  assert.ok(findNode(cmdTreeEmpty, n => n.props && n.props['data-cmd-id'] === 'act-copy-report'), 'Q3 Command palette lists copy report command')
  assert.ok(nodeText(cmdTreeEmpty).includes('Alt+K 命令面板'), 'Q3 Command palette renders keyboard legend')

  storeMod.patch({ askText: '> 纸感' })
  const cmdTreeFiltered = commonMod.SearchDrawer({ view: storeMod.store })
  assert.ok(findNode(cmdTreeFiltered, n => n.props && n.props['data-cmd-id'] === 'theme-linen'), 'Q3 > filter matches theme-linen')
  assert.equal(findNode(cmdTreeFiltered, n => n.props && n.props['data-cmd-id'] === 'nav-peers'), null, 'Q3 > filter excludes non-matching commands')
  storeMod.patch({ searchOpen: false, askText: '' })

  const panelSrc = fs.readFileSync(path.join(PKG, 'src/client/components/Panel.js'), 'utf8')
  assert.ok(panelSrc.includes("low === 'k'") && panelSrc.includes("e.code === 'Slash'") && panelSrc.includes('/^[1-6]$/'), 'Q3 Panel.js wires Alt+K, Alt+/ and Alt+1..6 shortcuts')
  assert.ok(panelSrc.includes('clearQuotedTask()'), 'Q3 Panel.js wires Escape to clear quoted task when focused')

  const emptyChiefTree = chiefTabMod.ChiefTab({
    board: { objective: '', tasks: [], plan: [] },
    themeId: 'linen',
    view: {
      sessionId: 'sess-q3',
      uiExperienceMode: 'expert',
      uiSkin: 'editorial',
      subagents: [{ id: 'sess-q3', isLead: true, name: 'lead', status: 'inactive' }],
      chiefMeta: { permissionMode: 'advisor', runMode: 'patrol' },
      secView: {
        chat: [],
        suggestions: [],
        narrative: { isLiveZeroToken: true, byModel: '', summarizing: false, text: '' },
      },
    },
  })
  assert.ok(findNode(emptyChiefTree, n => String(n.props?.className || '').includes('cui-chief-onboarding')), 'Q3 keeps .cui-chief-onboarding even when root lead entry is in subagents')
  const onbMetaNode = findNode(emptyChiefTree, n => n.props && n.props['data-cui-onb-meta'] === '1')
  assert.ok(onbMetaNode && nodeText(onbMetaNode).includes('L0 默认只读'), 'Q3 renders .cui-chief-onb-meta permission badge')

  const firstVisit = chiefMeta => chiefTabMod.ChiefTab({
    board: { tasks: [], plan: [] },
    view: { sessionId: 'fresh', uiExperienceMode: 'simple', chiefMeta,
      secView: { chat: [], narrative: { isLiveZeroToken: true, text: '' } } },
  })
  const disabledHome = firstVisit({ sessionEnabled: false })
  assert.ok(!findNode(disabledHome, n => n.props?.['data-cui-simple-big-actions']))
  assert.match(nodeText(firstVisit({ sessionEnabled: true, permissionMode: 'chief' })), /允许自主修改文件/)
  assert.match(nodeText(firstVisit({ sessionEnabled: true, permissionMode: 'advisor' })), /认识这个项目/)

  assert.match(nodeText(firstVisit({ sessionEnabled: true, permissionMode: 'advisor' })), /参谋长默认只读，不改文件/)
  const busyHome = chiefTabMod.ChiefTab({
    board: { tasks: [{ title: '剪辑', status: 'doing' }, { title: '确认字幕', status: 'blocked' }], plan: [] },
    view: { sessionId: 'busy', uiExperienceMode: 'simple', chiefMeta: { sessionEnabled: true },
      secView: { chat: [], narrative: { text: '' } } },
  })
  const focus = findNode(busyHome, n => n.props?.className === 'cui-current-task')
  assert.ok(focus && nodeText(focus).includes('确认字幕'))
  const more = findNode(busyHome, n => n.type === 'details' && n.props?.className === 'cui-home-more')
  assert.ok(more && !more.props.open && nodeText(more).includes('切换模型'))
  assert.match(nodeText(busyHome), /检查风险/)

  const long420 = '甲'.repeat(420)
  const simplePolishHome = chiefTabMod.ChiefTab({
    board: { tasks: [{ title: '整理精简主页', status: 'doing' }], plan: [] },
    view: {
      sessionId: 'simple-polish',
      uiExperienceMode: 'simple',
      archiveDeskLoaded: true,
      archiveDeskItems: [
        { id: 'doc-1', scope: 'session', title: '交接与架构摘要', summary: '测试认知桌面胶囊折叠' },
      ],
      chiefMeta: { sessionEnabled: true, permissionMode: 'advisor' },
      secView: {
        narrative: {
          text: [
            '【总目标】让精简视角保持清晰好读',
            '【当前推进】已把进展卡改成整块可折叠',
            '【受阻目标】暂无明确阻断',
            '【需要什么】真机核对 300-390px 窄栏',
            '【用户需要提供】暂无需额外提供',
            '【行动建议】直接查看最新一轮完整回复',
          ].join('\n'),
        },
        chat: [
          { id: 'u-old', role: 'user', text: '上一轮长问题', at: 1000 },
          { id: 'c-old', role: 'chief', text: long420, at: 2000 },
          { id: 'u-new', role: 'user', text: '最新一轮长问题', at: 3000 },
          { id: 'c-new', role: 'chief', text: long420, at: 4000 },
        ],
      },
    },
  })
  const simpleDeskStrip = findNode(simplePolishHome, n => n.props?.className === 'cui-simple-desk-strip')
  assert.ok(simpleDeskStrip && simpleDeskStrip.props['data-collapsed'] === '1', 'simple mode defaults desk strip to collapsed')
  assert.equal(findNode(simplePolishHome, n => n.props?.className === 'cui-chief-desk-chip'), null, 'simple mode hides desk chips until expanded')
  assert.ok(findNode(simplePolishHome, n => n.props?.className === 'dnb-editorial-goal'), 'simple mode renders editorial goal block')
  assert.ok(findNode(simplePolishHome, n => n.props?.className === 'dnb-six-brief'), 'simple mode renders structured six-brief rows instead of truncating to 2')
  const qaCards = collectNodes(simplePolishHome, n => n.props?.className === 'cui-simple-qa-card')
  assert.equal(qaCards.length, 2)
  assert.equal(qaCards[0].props['data-latest'], '1')
  assert.equal(findNode(qaCards[0], n => n.props?.['data-clamped'] === '1'), null, 'latest 420-char reply is not clamped in simple mode')
  assert.equal(qaCards[1].props['data-latest'], '0')
  assert.ok(findNode(qaCards[1], n => n.props?.['data-clamped'] === '1'), 'older 420-char reply remains clamped in simple mode')

  const { BoundariesTab } = await import(modUrl('src/client/tabs/boundaries.js'))
  const renderWalls = guardWalls => BoundariesTab({ store: { ...storeMod.store, guardWalls, wallCollapsed: false } })
  const oldWall = { id: 'preset-git-safety', title: '高危操作防误删', scope: 'paused', ruleType: 'forbid_cmd', patterns: ['demo'] }
  const emptyWalls = nodeText(renderWalls([]))
  assert.doesNotMatch(emptyWalls, /快捷安全预设|暂停预设包|高危操作防误删/)
  assert.match(emptyWalls, /DIY 工坊/)
  const hubPack = { ...oldWall, id: 'hub-wall-test', scope: 'global', activeNow: true }
  const manual = { ...oldWall, id: 'manual-a' }
  const installed = renderWalls([oldWall, manual, hubPack])
  const packs = findNode(installed, n => n.props?.['data-installed-walls'])
  assert.match(nodeText(packs), /1\/2 当前生效/)
  assert.equal(findNode(packs, n => n.props?.['data-pack-id'] === manual.id), null)
  assert.equal(findNode(installed, n => n.props?.['data-rule-id'] === oldWall.id), null)
  const custom = findNode(installed, n => n.props?.['data-rule-id'] === manual.id)
  assert.ok(custom && findNode(custom, n => n.type === 'button' && n.props?.className === 'cui-wall-remove'))
  const nested = commonMod.splitWallTitle('禁碰路径合集（3 合 1）：禁碰路径合集（3 合 1）：dsh-chief pkg 目录全写禁墙 + + 禁碰路径合集（2 合 1）：CI 流水线防篡改 + 涉密文件与凭据保护 等')
  assert.deepEqual(nested, { title: '禁碰路径合集', merged: 3, parts: ['dsh-chief pkg 目录全写禁墙', 'CI 流水线防篡改', '涉密文件与凭据保护'] })
  assert.deepEqual(commonMod.splitWallTitle('锁死云机 AstrBot 生产配置直改'), { title: '锁死云机 AstrBot 生产配置直改', merged: 0, parts: [] })
  assert.ok(findNode(custom, n => n.props?.className === 'cui-wall-tools'), 'wall tile groups select/remove tools')
  const previousFetch = globalThis.fetch
  const beforeWalls = storeMod.store.guardWalls
  try {
    const actions = []
    globalThis.fetch = async (url, init) => {
      actions.push(JSON.parse(init.body))
      return new Response(JSON.stringify({ ok: true, guardWalls: [manual] }))
    }
    for (const wall of [oldWall, hubPack]) {
      const row = findNode(packs, n => n.props?.['data-pack-id'] === wall.id)
      assert.equal(findNode(row, n => n.type === 'select').props.value, wall.scope)
      const button = findNode(row, n => n.type === 'button' && n.props?.className === 'cui-wall-remove')
      await button.props.onClick()
    }
    assert.deepEqual(actions.map(a => [a.action, a.wallId]), [['wall.remove', oldWall.id], ['wall.remove', hubPack.id]])
    assert.deepEqual(storeMod.store.guardWalls, [manual])
    const { CuiDiyWorkshopHub } = await import(modUrl('src/client/v3/diy-workshop.js'))
    const workshop = (guardWalls, diyWorkshopTab = 'hub') => CuiDiyWorkshopHub({
      view: { ...storeMod.store, guardWalls, diyWorkshopTab, diyLocalPage: 'walls' },
    })
    const local = workshop([hubPack, manual], 'skin-diy')
    assert.ok(findNode(local, n => n.props?.['data-pack-id'] === hubPack.id))
    const hubButton = walls => {
      const card = findNode(workshop(walls), n => n.props?.['data-cui-diy-hub-item'] === 'git-publish-shield')
      return findNode(card, n => n.type === 'button' && ['安装', '已安装'].includes(nodeText(n)))
    }
    const entryId = 'hub-wall-git-publish-shield'
    assert.equal(hubButton([{ ...hubPack, id: entryId }]).props.disabled, true)
    globalThis.fetch = async (url, init) => {
      if (init?.method !== 'POST') return new Response('{}')
      actions.push(JSON.parse(init.body))
      return new Response('{"ok":true}')
    }
    await hubButton([]).props.onClick()
    assert.equal(actions.at(-1).action, 'wall.save')
    assert.equal(actions.at(-1).wall.id, entryId)
  } finally {
    globalThis.fetch = previousFetch
    storeMod.patch({ guardWalls: beforeWalls })
  }

  const { PeersTab } = await import(modUrl('src/client/tabs/peers.js'))
  const { React } = await import(modUrl('src/client/react-runtime.js'))
  const previous = { state: React.useState, ref: React.useRef, fetch: globalThis.fetch }
  try {
    const hooks = []
    let index = 0
    React.useState = init => {
      const i = index++
      if (!(i in hooks)) hooks[i] = typeof init === 'function' ? init() : init
      return [hooks[i], val => { hooks[i] = typeof val === 'function' ? val(hooks[i]) : val }]
    }
    React.useRef = val => React.useState({ current: val })[0]
    const { ThemeDiyWorkshop } = await import(modUrl('src/client/components/modals/theme-diy.js'))
    const studio = () => {
      index = 0
      const tree = ThemeDiyWorkshop({ view: {}, embedded: true })
      index = 500
      return tree
    }
    const switchMode = id => findNode(studio(), n => n.props?.['data-cui-diy-skin-mode'] === id).props.onClick()
    assert.equal(findNode(studio(), n => n.props?.['data-cui-diy-skin-mode'] === 'chief'), null)
    switchMode('palette')
    const color = label => findNode(studio(), n => n.props?.type === 'color' && n.props['aria-label'] === label)
    assert.match(nodeText(studio()), /自由调色/)
    for (const label of ['主色', '辅色', '点缀色', '背景色']) assert.ok(color(label))
    findNode(studio(), n => n.props?.['aria-label'] === '配色描述').props.onChange({target: { value: 'forest' }})
    let request
    globalThis.fetch = async (url, init) => {
      request = JSON.parse(init.body)
      return new Response(JSON.stringify({ ok: true, theme: { accentHex: '#228855' } }))
    }
    await findNode(studio(), n => n.type === 'button' && nodeText(n).includes('AI 生成配色')).props.onClick()
    assert.equal(request?.op, 'theme.diy')
    assert.equal(request.prompt, 'forest')
    assert.equal(color('主色').props.value, '#228855')
    color('主色').props.onChange({target: {value: '#336699'}})
    switchMode('wallpaper')
    switchMode('palette')
    assert.equal(color('主色').props.value, '#336699')
    const order = ['class', 'slate', 'linen', 'glass', 'prism']
    for (const v3Theme of order) {
      hooks.length = 0
      const renderMenu = () => {
        index = 0
        return shellMod.CuiWorkbench({
          view: { ...storeMod.store, uiExperienceMode: 'expert' },
          board: { tasks: [] }, isPage: true, isDock: false, v3Theme, setComposerExpanded: () => {},
        })
      }
      findNode(renderMenu(), n => n.props?.['aria-label'] === '工作台控制').props.onClick()
      const popup = findNode(renderMenu(), n => n.props?.className === 'cui-popover')
      assert.ok(popup, v3Theme)
      assert.equal((nodeText(popup).match(/DIY.*?工坊/g) || []).length, 1, v3Theme)
      const quick = findNode(popup, n => n.props?.className === 'cui-theme-quick')
      assert.equal(findNode(quick, n => n.props?.['data-pop-tool'] === 'theme'), null)
      const shortcuts = collectNodes(quick, n => n.props?.['data-quick-theme'])
      assert.deepEqual(shortcuts.map(n => n.props['data-quick-theme']), order)
      assert.deepEqual(shortcuts.filter(n => n.props['data-tone'] === 'primary').map(n => n.props['data-quick-theme']), [v3Theme])
      assert.ok(findNode(popup, n => n.props?.['data-pop-tool'] === 'portability'))
    }
    hooks.length = 0
    const view = { sessionId: storeMod.store.sessionId, secView: {
      bubble: { availableHarnesses: [{ provider: 'codex', installed: true }, { provider: 'gemini', installed: true }] },
    } }
    const renderPeers = () => {
      index = 0
      const tree = PeersTab({ view })
      index = 500
      return tree
    }
    const form = () => findNode(renderPeers(), n => n.props?.className === 'dnb-bubble-dispatch-bar')
    const input = type => findNode(form(), n => n.type === 'input' && n.props.type === type)
    const open = () => findNode(renderPeers(), n => n.props?.className === 'dnb-dock-bolt-btn').props.onClick({ stopPropagation() {} })
    const sent = []
    globalThis.fetch = async (url, init) => {
      if (!url.endsWith('chief/link')) return new Response('{}')
      sent.push(JSON.parse(init.body))
      if (sent.length === 1) return new Response('{"ok":false,"error":"locked"}', { status: 409 })
      return new Response('{"ok":true,"runId":"fake"}')
    }
    open()
    assert.equal(input('checkbox').props.checked, false)
    input('text').props.onChange({ target: { value: 'Check files' } })
    const event = { preventDefault() {} }
    await form().props.onSubmit(event)
    assert.equal(sent.length, 0)
    assert.match(nodeText(form()), /重启 DSH/)
    view.secView.bubble.supportsCodexReadOnly = true
    const submit = form().props.onSubmit
    await Promise.all([submit(event), submit(event)])
    assert.equal(sent.length, 1)
    assert.equal(sent[0].readOnly, true)
    assert.equal(input('text').props.value, 'Check files')
    assert.match(nodeText(form()), /locked/)
    input('checkbox').props.onChange({ target: { checked: true } })
    await form().props.onSubmit(event)
    assert.equal(sent[1].readOnly, false)
    assert.equal(form(), null)
    open()
    assert.equal(input('text').props.value, '')
    assert.equal(input('checkbox').props.checked, false)
  } finally {
    React.useState = previous.state
    React.useRef = previous.ref
    globalThis.fetch = previous.fetch
  }

  const chatChiefTree = chiefTabMod.ChiefTab({
    board: { objective: 'Build polish', tasks: [], plan: [] },
    themeId: 'slate',
    view: {
      sessionId: 'sess-q3-chat',
      uiSkin: 'classic',
      subagents: [],
      chiefMeta: { permissionMode: 'advisor' },
      secView: {
        chat: [
          { id: 'u1', role: 'user', text: '现在进展如何？', at: Date.now() - 2000 },
          { id: 'c1', role: 'chief', text: '短回复验证一键复制按钮', at: Date.now() - 1000 },
          { id: 'c2', role: 'chief', text: '第一行摘要\n第二行详细排查记录：检查了所有构建与门禁链路。', at: Date.now() },
        ],
        suggestions: [],
        narrative: { isLiveZeroToken: false, byModel: 'gpt-5', text: '进度正常' },
      },
    },
  })
  assert.ok(findNode(chatChiefTree, n => n.props && n.props['data-cui-copy-reply'] === '1'), 'Q3 ChiefTab reply cards expose copy reply button')
  console.log('[Q3 PASS] Command palette, keyboard shortcuts, onboarding meta & copy reply verified')

  // =========================================================================
  // Q4: 5-Theme x Dark/Light CSS Hygiene & Zero Residual Bare Indigo
  // =========================================================================
  const css = pagesStylesMod.CSS_CUI_PAGES
  const commentRe = /\/\*[\s\S]*?\*\//g
  let cm
  while ((cm = commentRe.exec(css)) !== null) {
    assert.equal(cm[0].includes('`'), false, 'Q4 CSS comments inside CSS_CUI_PAGES must not contain backticks')
  }
  for (const line of css.split('\n')) {
    if (/^\s*html\[data-ds-theme-source="light"\]/.test(line)) {
      assert.equal(line.includes(','), false, `Q4 light selector line must not contain comma: ${line.trim()}`)
    }
  }

  for (const strictRel of ['src/client/v3/styles/pages-voice-settings.js', 'src/client/v3/styles/tactile-themes.js', 'src/client/v3/blocker-bar.js']) {
    const raw = fs.readFileSync(path.join(PKG, strictRel), 'utf8')
    assert.equal(/#6366f1|#4f46e5|#818cf8|#4338ca|#c7d2fe|#a5b4fc|rgba?\(99,\s*102,\s*241|rgba?\(79,\s*70,\s*229/i.test(raw), false, `Q4 ${strictRel} must have zero indigo colors`)
  }
  for (const wrappedRel of ['src/client/styles/archives.js', 'src/client/styles/bubble.js', 'src/client/components/modals/pickers.js']) {
    const raw = fs.readFileSync(path.join(PKG, wrappedRel), 'utf8')
    const bareLines = raw.split(/\r?\n/).filter(l => /#6366f1|#4f46e5|#818cf8|#4338ca|#c7d2fe|#a5b4fc|rgba?\(99,\s*102,\s*241|rgba?\(79,\s*70,\s*229/i.test(l) && !l.includes('var(--cui-') && !l.includes('var(--dnb-'))
    assert.deepEqual(bareLines, [], `Q4 ${wrappedRel} must wrap any legacy indigo fallback inside var(--cui-* / --dnb-*)`)
  }
  const chiefCssSrc = fs.readFileSync(path.join(PKG, 'src/client/styles/chief.js'), 'utf8')
  const fanHubSection = chiefCssSrc.slice(chiefCssSrc.indexOf('.dnb-fan-hub:hover'), chiefCssSrc.indexOf('.dnb-fan-hub-main'))
  assert.equal(fanHubSection.includes('var(--cui-accent'), true, 'Q4 chief.js .dnb-fan-hub must use --cui-accent tokens')

  // Render CuiWorkbench across all 5 themes with active quote + blocker on tasks tab
  storeMod.patch({
    sessionId: 'sess-q4',
    tab: 'tasks',
    settingsOpen: false,
    themeOpen: false,
    secQuoteTask: { id: 't-q4', title: '全主题验证', status: 'blocked', agent: 'worker-b', intent: '', evidence: '' },
    chiefMeta: {
      sessionEnabled: true,
      pendingApprovals: [{ id: 'ap-q4', status: 'pending', operationLabel: '验证阻塞条' }],
    },
  })
  for (const tid of ['class', 'slate', 'linen', 'glass', 'prism']) {
    const wb = shellMod.CuiWorkbench({
      view: storeMod.store,
      board: { tasks: [{ id: 't-q4', title: '全主题验证', status: 'blocked', subagent: 'worker-b' }] },
      isPage: true,
      isDock: false,
      v3Theme: tid,
      composerExpanded: false,
      setComposerExpanded: () => {},
    })
    assert.ok(findNode(wb, n => n.props && n.props['data-cui-quote-pill'] === '1'), `Q4 ${tid} auto-expands composer with .cui-quote-pill`)
    assert.ok(findNode(wb, n => n.props && n.props['data-cui-blocker-bar'] === 'full'), `Q4 ${tid} renders unified .cui-blocker-bar`)
  }
  storeMod.patch({ secQuoteTask: null })
  const transportMod = await import(modUrl('src/client/api/transport.js'))
  const prevSkinQ4 = storeMod.store.uiSkin
  storeMod.saveUiSkin('editorial')
  assert.equal(storeMod.store.uiSkin, 'editorial')
  assert.ok(Date.now() - (storeMod.runtimeRefs.localSkinChangedAt || 0) < 5000, 'Q4 saveUiSkin records localSkinChangedAt grace window')
  transportMod.applySecView({ config: { uiSkin: 'classic' } })
  assert.equal(storeMod.store.uiSkin, 'editorial', 'Q4 applySecView does not overwrite local theme during grace window')
  storeMod.saveUiSkin(prevSkinQ4, { syncServer: false })
  storeMod.runtimeRefs.localSkinChangedAt = 0
  console.log('[Q4 PASS] 5-theme CSS hygiene, semantic token fallback & full workbench render verified')

  // =========================================================================
  // Q5: 10 Safety MD5 Lock, Bundle Integrity, Zero Banned Words & Docs Sync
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
    assert.equal(actual, expected, `Q5 safety kernel ${rel} MD5 drifted: ${actual}`)
  }

  const clientBundle = fs.readFileSync(path.join(PKG, 'client.js'), 'utf8')
  for (const marker of [
    'conversation.input.dock',
    'dsh-chief-blocker-dock',
    'cui-quote-pill',
    'data-cui-command-palette',
    'data-cui-copy-reply',
    'cui-chief-onb-meta',
    'CuiMarkdownBody',
    'data-cui-md',
    'cuiMdHighlightCode',
    'cuiMdRenderLatex',
  ]) {
    assert.ok(clientBundle.includes(marker), `Q5 client.js missing required marker: ${marker}`)
  }

  const archDoc = fs.readFileSync(path.join(PKG, 'docs/ARCHITECTURE.md'), 'utf8')
  const pkgVerNow = JSON.parse(fs.readFileSync(path.join(PKG, 'package.json'), 'utf8')).version
  const countJs = (dir) => {
    let n = 0
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name)
      if (ent.isDirectory()) n += countJs(p)
      else if (ent.isFile() && ent.name.endsWith('.js')) n += 1
    }
    return n
  }
  const liveServerCount = countJs(path.join(PKG, 'src/server'))
  const liveClientCount = countJs(path.join(PKG, 'src/client'))
  const liveRouteCount = (fs.readFileSync(path.join(PKG, 'src/server/core/api-routes.js'), 'utf8').match(/path:\s*API\s*\+/g) || []).length
  for (const expectedText of [`${liveServerCount} 个后端模块`, `${liveRouteCount} 条`, `${liveClientCount} 模块`, pkgVerNow, 'blocker-bar', 'markdown']) {
    assert.ok(archDoc.includes(expectedText), `Q5 docs/ARCHITECTURE.md missing synced fact: ${expectedText}`)
  }

  const banned = '\u505a\u68a6'
  assert.equal(archDoc.includes(banned), false, 'Q5 docs/ARCHITECTURE.md must contain zero banned words')
  assert.equal(blockerSrc.includes(banned), false, 'Q5 blocker-bar.js must contain zero banned words')
  const mdSrc = fs.readFileSync(path.join(PKG, 'src/client/v3/markdown.js'), 'utf8')
  assert.equal(mdSrc.includes('dangerouslySetInnerHTML'), false, 'Q5 markdown.js must strictly forbid dangerouslySetInnerHTML')
  assert.equal(mdSrc.includes(banned), false, 'Q5 markdown.js must contain zero banned words')

  console.log('[Q5 PASS] Safety MD5 lock, client.js markers & ARCHITECTURE.md sync verified')

  // =========================================================================
  // Q6: Zero-Dependency Native Markdown Rendering Gate
  // =========================================================================
  function collectNodes(node, pred, acc = [], depth = 0) {
    if (!node || typeof node !== 'object' || depth > 45) return acc
    if (Array.isArray(node)) {
      for (const c of node) collectNodes(c, pred, acc, depth)
      return acc
    }
    if (pred(node)) acc.push(node)
    if (typeof node.type === 'function' && (!node.type.prototype || !node.type.prototype.isReactComponent)) {
      try {
        collectNodes(node.type(node.props || {}), pred, acc, depth + 1)
      } catch {}
    }
    if (node.props && node.props.children !== undefined) {
      collectNodes(node.props.children, pred, acc, depth + 1)
    }
    return acc
  }

  const sampleWikiMd = [
    '# AstrBot 云机运维入口与全栈网关拓扑',
    '',
    '本卷宗从 `~/.mnemon` 与 `~/.dsh/MEMORY.md` 抢救（参考 [文档](https://example.com/wiki) 与 [XSS](javascript:alert(1))）。',
    '',
    '## 1. SSH 入口与网关端口',
    '- `6185`: `devin-proxy` -> `8791`/`8790` ``devin-api` 走 `/opt/astrbot-stack`。',
    '- **主对话模型**: `claude-opus-4-6` ~~已废弃~~ *生效中*',
    '',
    '```bash',
    'ssh astrbot "docker exec -i astrbot python3 -"',
    '```',
    '',
    '| 服务 | 端口 | 说明 |',
    '| --- | :---: | --- |',
    '| gateway | `8787` | 反向代理 |',
    '',
    '> 禁止跳过 **健康检查**',
    '',
    '- [x] 验证通过',
  ].join('\n')

  const strippedPreview = markdownMod.cuiStripMarkdownPreview(sampleWikiMd)
  assert.equal(strippedPreview.includes('##'), false, 'Q6 cuiStripMarkdownPreview removes heading hashes')
  assert.equal(strippedPreview.includes('`'), false, 'Q6 cuiStripMarkdownPreview removes backticks')
  assert.ok(strippedPreview.includes('AstrBot'), 'Q6 cuiStripMarkdownPreview preserves readable text')

  const mdTree = markdownMod.CuiMarkdownBody({
    text: sampleWikiMd,
    dedupeTitle: 'AstrBot 云机运维入口与全栈网关拓扑',
    allowRawToggle: true,
  })
  assert.ok(mdTree && mdTree.props && mdTree.props['data-cui-md'] === '1', 'Q6 CuiMarkdownBody renders [data-cui-md="1"]')
  assert.equal(findNode(mdTree, n => String(n.props?.className || '').includes('cui-md-h1')), null, 'Q6 dedupes matching first H1 title')
  assert.ok(findNode(mdTree, n => String(n.props?.className || '').includes('cui-md-h2')), 'Q6 renders H2 heading')
  const codeNodes = collectNodes(mdTree, n => n.type === 'code' && String(n.props?.className || '').includes('cui-md-code'))
  const codeTexts = codeNodes.map(n => nodeText(n))
  assert.ok(codeTexts.includes('6185') && codeTexts.includes('devin-proxy') && codeTexts.includes('devin-api'), 'Q6 handles adjacent & malformed double-backtick code spans: ' + JSON.stringify(codeTexts))
  assert.ok(findNode(mdTree, n => String(n.props?.className || '').includes('cui-md-codeblock')), 'Q6 renders fenced codeblock')
  assert.ok(findNode(mdTree, n => String(n.props?.className || '').includes('cui-md-table')), 'Q6 renders markdown table')
  assert.ok(findNode(mdTree, n => String(n.props?.className || '').includes('cui-md-quote')), 'Q6 renders blockquote')
  assert.ok(findNode(mdTree, n => n.props && n.props['data-cui-md-raw-toggle'] === '1'), 'Q6 exposes raw source toggle when markdown syntax exists')

  const safeLinks = collectNodes(mdTree, n => n.type === 'a')
  assert.equal(safeLinks.length, 1, 'Q6 renders only http/https/mailto links and strips javascript: link')
  assert.equal(safeLinks[0].props.href, 'https://example.com/wiki', 'Q6 preserves safe https href')

  // Verify all 4 CuiDocsListRenderer theme structures render native Markdown body
  for (const themeKey of ['linen', 'glass', 'prism', 'slate']) {
    const docsTree = itemRenderersMod.CuiDocsListRenderer({
      themeId: themeKey,
      docs: [{
        id: 'wiki-q6',
        _scope: 'global',
        dossierKind: 'wiki',
        title: 'AstrBot 云机运维入口与全栈网关拓扑',
        summary: '## 1. SSH 入口',
        tags: ['AstrBot', 'SSH'],
      }],
      detailsMap: {
        'wiki-q6': { body: sampleWikiMd },
      },
      expandedId: 'global:wiki-q6',
      isBoundSession: true,
      onToggleExpand: () => {},
      onRelay: () => {},
      onToggleDesktop: () => {},
      onEdit: () => {},
      onArchive: () => {},
    })
    assert.ok(findNode(docsTree, n => n.props && n.props['data-cui-md'] === '1'), `Q6 CuiDocsListRenderer (${themeKey}) renders CuiMarkdownBody`)
  }

  // Q6b: Syntax highlighting across languages + MathML LaTeX rendering & safety guards
  const hlJs = markdownMod.cuiMdHighlightCode('const count = 42 // hi\nfn("ok")', 'js')
  assert.ok(hlJs.some(t => t.type === 'kw' && t.text === 'const'), 'Q6b JS keyword highlighted')
  assert.ok(hlJs.some(t => t.type === 'num' && t.text === '42'), 'Q6b JS number highlighted')
  assert.ok(hlJs.some(t => t.type === 'com' && t.text.includes('// hi')), 'Q6b JS comment highlighted')
  assert.ok(hlJs.some(t => t.type === 'fn' && t.text === 'fn'), 'Q6b JS function call highlighted')
  assert.ok(hlJs.some(t => t.type === 'str' && t.text === '"ok"'), 'Q6b JS string highlighted')

  const hlJson = markdownMod.cuiMdHighlightCode('{"port": 8787, "ok": true}', 'json')
  assert.ok(hlJson.some(t => t.type === 'prop' && t.text === '"port"'), 'Q6b JSON property key highlighted')
  assert.ok(hlJson.some(t => t.type === 'kw' && t.text === 'true'), 'Q6b JSON boolean keyword highlighted')

  const hlDiff = markdownMod.cuiMdHighlightCode('@@ -1,2 +1,2 @@\n-old\n+new', 'diff')
  assert.ok(hlDiff.some(t => t.type === 'meta') && hlDiff.some(t => t.type === 'del') && hlDiff.some(t => t.type === 'add'), 'Q6b Diff lines highlighted')

  const richDoc = [
    '行内公式 $E = mc^2$ 与 \\(\\alpha + \\beta\\)，以及防误判：价格 $50 到 $100，路径 $HOME，反引号 `$x$`。',
    '',
    '$$',
    '\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
    '$$',
    '',
    '\\[\\sum_{i=1}^{n} i^2\\]',
    '',
    '```math',
    '\\begin{pmatrix} 1 & 2 \\\\ 3 & 4 \\end{pmatrix}',
    '```',
    '',
    '```python',
    '# comment\ndef solve(x):\n    return "ok"\n```',
    '',
    '```latex',
    'f(x) = \\begin{cases} x & x \\ge 0 \\\\ -x & x < 0 \\end{cases}',
    '```',
  ].join('\n')

  const richTree = markdownMod.CuiMarkdownBody({ text: richDoc, allowRawToggle: true })
  const mathElements = collectNodes(richTree, n => n.type === 'math')
  assert.equal(mathElements.length, 6, `Q6b expected 6 <math> elements (2 inline + 4 block) and zero false money matches, got ${mathElements.length}`)
  assert.ok(collectNodes(richTree, n => n.type === 'mfrac').length >= 1, 'Q6b renders <mfrac>')
  assert.ok(collectNodes(richTree, n => n.type === 'msqrt').length >= 1, 'Q6b renders <msqrt>')
  assert.ok(collectNodes(richTree, n => n.type === 'msup').length >= 1, 'Q6b renders <msup>')
  assert.ok(collectNodes(richTree, n => n.type === 'munderover' || n.type === 'msubsup').length >= 1, 'Q6b renders sum limits')
  assert.ok(collectNodes(richTree, n => n.type === 'mtable').length >= 2, 'Q6b renders matrix & cases <mtable>')
  assert.ok(collectNodes(richTree, n => n.type === 'code' && n.props?.['data-highlighted'] === '1').length >= 1, 'Q6b renders data-highlighted code block')
  assert.ok(collectNodes(richTree, n => n.type === 'span' && n.props?.className === 'cui-hl-kw').length >= 1, 'Q6b renders .cui-hl-kw token')

  const moneyOnlyTree = markdownMod.CuiMarkdownBody({ text: '预算从 $50 到 $100，变量 $HOME 和 \\$10 原样。' })
  assert.equal(collectNodes(moneyOnlyTree, n => n.type === 'math').length, 0, 'Q6b never misparses currency or escaped dollar as MathML')

  const xssMathTree = markdownMod.CuiMarkdownBody({ text: '$$\\text{<img src=x onerror=alert(1)>}$$' })
  const xssTxt = nodeText(xssMathTree)
  assert.ok(xssTxt.includes('<img'), 'Q6b preserves XSS payload safely inside text node without HTML injection')
  assert.equal(collectNodes(xssMathTree, n => n.type === 'img').length, 0, 'Q6b never creates raw HTML element from LaTeX text')

  // Q6c: commonMod.renderStructuredText integrates code highlighting & LaTeX
  const advRichTree = commonMod.renderStructuredText('修复如下：\n\n```js\nconst ok = true\n```\n\n公式：$$x^2 + y^2 = r^2$$')
  assert.ok(findNode(advRichTree, n => n.props && n.props['data-cui-md'] === '1'), 'Q6c renderStructuredText delegates block code/math to CuiMarkdownBody')
  assert.ok(collectNodes(advRichTree, n => n.type === 'math').length === 1, 'Q6c renderStructuredText renders MathML')
  assert.ok(collectNodes(advRichTree, n => n.type === 'span' && n.props?.className === 'cui-hl-kw').length >= 1, 'Q6c renderStructuredText renders syntax highlight')

  const advInlineTree = commonMod.renderStructuredText('【结论】复杂度为 $O(n \\log n)$，详见 `markdown.js`。')
  assert.ok(collectNodes(advInlineTree, n => n.type === 'math').length === 1, 'Q6c structured KV bullet supports inline LaTeX')
  assert.ok(collectNodes(advInlineTree, n => n.type === 'code' && n.props?.className === 'cui-md-code').length === 1, 'Q6c structured KV bullet supports inline code')

  console.log('[Q6 PASS] Native Markdown parser, syntax highlighting, MathML LaTeX, XSS guard & 4-theme doc render verified')
  console.log('V250_PRODUCTIVITY_POLISH_GATE OK (checks=Q1-Q6)')
} catch (err) {
  console.error('V250_PRODUCTIVITY_POLISH_GATE FAILED:', err)
  process.exit(1)
}
