import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { CuiWorkbench } from '../src/client/v3/shell.js'
import { ChiefTab, formatSimpleChatText } from '../src/client/tabs/chief.js'
import { CuiExpertPulseHero, deriveExpertPulseData } from '../src/client/tabs/chief/expert-visuals.js'
import { ChiefComposerBar, suggestChiefWish } from '../src/client/tabs/chief-composer.js'
import { SimpleHeader, SimpleConversation, applyQuickPromptPrefix } from '../src/client/simple/home.js'
import { simpleStyle } from '../src/client/simple/style.js'
import { aggregateSimpleProgress, aggregateSimpleDecisions, SimpleProgressBar, SimpleDecisionStrip } from '../src/client/simple/progress.js'
import { TeamHistory } from '../src/client/simple/team.js'
import { ResultCard } from '../src/client/simple/result-card.js'
import { ResultHistory } from '../src/client/simple/result-library.js'
import { DirectStatus } from '../src/client/simple/direct-edit.js'
import { C4StagePipeline, C4LiveTopology, C4ProgressMetrics, C4LiveActivityFeed } from '../src/client/simple/stage-visuals.js'
import { C4CollabRibbon, C4CollabDrawer, C4AutonomySwitch, c4CollabIsAwayManaged } from '../src/client/simple/collab-controls.js'
import { AwayPresetConfirmModal } from '../src/client/components/modals/intervention.js'
import { C4DeliveredFilesCard } from '../src/client/simple/deliverables.js'
import { setRuntimeUiLang } from '../src/client/i18n.js'
import { formatChiefConfigToast } from '../src/client/api/chief.js'
import { store, patch, saveUiExperienceMode } from '../src/client/store.js'
import { CUI_THEMES } from '../src/client/v3/themes.js'

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
setRuntimeUiLang('zh')

const all = node => Array.isArray(node)
  ? node.flatMap(all)
  : (node?.props ? [node, ...all(node.props.children)] : [])

const textOf = node => {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join(' ')
  if (node.props?.children !== undefined) return textOf(node.props.children)
  return ''
}

const baseView = {
  sessionId: 'sess-unified',
  sessionEpoch: 1,
  tab: 'chief',
  uiExperienceMode: 'simple',
  chiefMeta: { sessionEnabled: true, permissionMode: 'advisor', runMode: 'off' },
  secView: { chat: [], suggestions: [] },
  subagents: [],
  archiveMeta: {},
}

function renderWorkbench(overrides = {}, simpleSurface = 'conversation', theme = 'slate') {
  return CuiWorkbench({
    view: { ...baseView, ...overrides },
    board: { tasks: [] },
    simpleSurface,
    v3Theme: theme,
  })
}

function renderHome(overrides = {}, tasks = []) {
  const wb = all(renderWorkbench(overrides))
  const tab = wb.find(n => n.type === ChiefTab)
  assert.ok(tab, 'ChiefTab must render in simple conversation mode')
  const el = ChiefTab({ ...tab.props, view: { ...baseView, ...overrides }, board: { tasks } })
  assert.equal(el.type, SimpleConversation)
  return all(SimpleConversation(el.props))
}

const INTERNAL_TERMS = /chief_router|chief_advisor|delegationId|childSessionId|mnemon|subagent|DSH 子会话|模型步骤|本机核验|初版协作记录/i
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u

test('Workpack 1: clean welcome home without sample cards, mode selectors, or expert menus', () => {
  for (const theme of ['slate', 'linen', 'glass', 'prism', 'class']) {
    const wbTree = renderWorkbench({}, 'conversation', theme)
    const wbNodes = all(wbTree)
    assert.equal(wbNodes.filter(n => n.type === SimpleHeader).length, 1)
    assert.ok(!wbNodes.some(n => n.props?.className === 'c4-alerts'), 'no duplicate alerts zone in simple conversation')
    assert.ok(!wbNodes.some(n => n.props?.className === 'cui-usage-popover'), 'no usage popover in simple conversation')

    const nodes = renderHome()
    assert.ok(!nodes.some(n => n.props?.className === 'c4-samples'), 'sample cards must be removed')
    assert.ok(!nodes.some(n => n.props?.className === 'c4-team'), 'team timeline must be removed')
    assert.ok(!nodes.some(n => n.props?.className === 'c4-live-tasks'), 'live tasks jump bar must be removed')
    assert.ok(!nodes.some(n => n.props?.className === 'c4-brief'), 'brief jump bar must be removed')
    assert.equal(nodes.filter(n => n.type === ChiefComposerBar).length, 1)
    const welcome = nodes.find(n => n.props?.className === 'c4-welcome')
    assert.ok(welcome, 'welcome block must render on empty home')
    assert.doesNotMatch(textOf(welcome), EMOJI_RE)
    assert.doesNotMatch(textOf(welcome), INTERNAL_TERMS)
  }
})

test('Workpack 1: SimpleHeader menu exposes only library, theme, safety controls, and expert switch', () => {
  let toggled = 0
  let expert = 0
  let audit = 0
  let themePicked = ''
  const header = SimpleHeader({
    view: { ...baseView, chiefMeta: { sessionEnabled: true, runMode: 'managed' } },
    name: '参谋长',
    isPage: false,
    onLayout() {},
    onClose() {},
    onExpert: () => { expert++ },
    onToggleSession: () => { toggled++ },
    onStopActive() {},
    onAuditLog: () => { audit++ },
    themes: [{ key: 'slate', label: '精密蓝图', active: true }, { key: 'linen', label: '温润纸感', active: false }],
    onTheme: k => { themePicked = k },
  })
  const hNodes = all(header)
  const moreBtn = hNodes.find(n => n.type === 'button' && n.props?.['aria-expanded'] !== undefined)
  assert.ok(moreBtn, 'more menu button must exist')

  const src = fs.readFileSync(path.join(PKG, 'src/client/simple/home.js'), 'utf8')
  for (const forbidden of ['销售分析', '整理文件夹', '旅行网站', '任务进度', '协同与交付', '进展与复核记录', '旧版精简工作台', '用量与开关', 'travelArt', 'chartArt', 'folderArt', 'pilotArt']) {
    assert.equal(src.includes(forbidden), false, `home.js must not contain "${forbidden}"`)
  }
  assert.ok(typeof toggled === 'number' && typeof expert === 'number' && typeof audit === 'number' && typeof themePicked === 'string')
})

test('Workpack 1: minimal composer removes vertical interception and mode/target chips while keeping expert intact', () => {
  for (const sampleInput of [
    '帮我做一个旅行网站',
    '帮我分析上半年销售额',
    '帮我整理下载文件夹',
    '协作制作：季度总结方案',
  ]) {
    const view = { ...baseView, secInput: sampleInput, secTarget: 'lead' }
    const comp = ChiefComposerBar({ view, minimal: true })
    const nodes = all(comp)
    assert.ok(!nodes.some(n => n.props?.className === 'dnb-sec-targets'), 'minimal composer hides target & posture chips')
    assert.ok(!nodes.some(n => n.props?.['data-cui-simple-posture-btn']), 'minimal composer hides posture button')
    assert.ok(!nodes.some(n => n.props?.['data-cui-draft-box']), 'minimal composer hides draft box button')
    assert.ok(!nodes.some(n => n.props?.className === 'dnb-sec-usage-note'), 'minimal composer hides noisy usage notes for generic prompts')
    const sendBtn = nodes.find(n => n.props?.className === 'dnb-sec-send')
    assert.equal(sendBtn.props.disabled, false)
    assert.doesNotMatch(sendBtn.props.title || '', /旅行网站/)
  }

  // Expert mode & classic simple composer retain full controls
  const expertComp = ChiefComposerBar({ view: { ...baseView, uiExperienceMode: 'expert', secInput: 'test' }, minimal: false })
  const expNodes = all(expertComp)
  assert.ok(expNodes.some(n => n.props?.className === 'dnb-sec-targets'))
  assert.ok(expNodes.some(n => n.props?.['data-cui-draft-box']))

  const expertWb = all(renderWorkbench({ uiExperienceMode: 'expert' }))
  assert.ok(!expertWb.some(n => n.type === SimpleHeader))
  assert.ok(expertWb.some(n => n.props?.['data-cui-usage-trigger']))

  const classicWb = all(renderWorkbench({}, 'classic'))
  assert.ok(!classicWb.some(n => n.type === SimpleHeader))
  assert.ok(classicWb.some(n => n.props?.['data-cui-usage-trigger']))

  // Wish suggestions avoid exposing internal "顾问" wording
  const wish = suggestChiefWish({
    ...baseView,
    secInput: '还',
    chiefMeta: { sessionEnabled: true, advisorConsults: { holds: [{ reason: 'missing' }] } },
  }, { tasks: [] })
  assert.equal(wish, '还需要补充哪些确认？')
})

test('Workpack 1: composer source routes generic minimal prompts straight to submitChiefBar', () => {
  const src = fs.readFileSync(path.join(PKG, 'src/client/tabs/chief-composer.js'), 'utf8')
  assert.match(src, /const teamMode = false/)
  for (const legacy of ['travelIntent', 'visualIntent', 'startVisual', 'submitTravel', 'travelBook']) {
    assert.equal(src.includes(legacy), false, `chief-composer.js must not reference retired vertical: ${legacy}`)
  }
  assert.match(src, /return minimal \? submitChiefBar\('', '', \{ interactiveResult:true \}\) : submitChiefBar\(\)/)
})

test('Workpack 2: aggregateSimpleProgress derives honest progress without fabricating percentages or leaking internals', () => {
  // Disabled or missing session returns null
  assert.equal(aggregateSimpleProgress({ view: { ...baseView, sessionId: '' } }), null)
  assert.equal(aggregateSimpleProgress({ view: { ...baseView, chiefMeta: { sessionEnabled: false } } }), null)

  // Completed historical tasks stay quiet
  assert.equal(aggregateSimpleProgress({ view: baseView, board: { tasks: [{ status: 'done', title: 'Old' }] } }), null)

  // Known board task total produces determinate progress
  const det = aggregateSimpleProgress({
    view: baseView,
    board: { tasks: [{ status: 'done', title: 'A' }, { status: 'doing', title: 'B' }, { status: 'todo', title: 'C' }] },
  })
  assert.equal(det.indeterminate, false)
  assert.equal(det.showBar, true)
  assert.equal(det.value, 1)
  assert.equal(det.max, 3)
  assert.doesNotMatch(det.statusText, INTERNAL_TERMS)

  // Unknown total (ordinary ask, multi-stage team run, direct edit, background tool) is strictly indeterminate
  const ordinary = aggregateSimpleProgress({ view: { ...baseView, secBusy: true } })
  assert.equal(ordinary.indeterminate, true)
  assert.equal(ordinary.showBar, true)
  assert.equal(ordinary.value, undefined)
  assert.doesNotMatch(ordinary.statusText, /%/)

  const teamRunning = aggregateSimpleProgress({
    view: baseView,
    team: {
      sid: baseView.sessionId,
      run: {
        id: 'r1',
        status: 'running',
        started: Date.now() - 2000,
        events: [
          { kind: 'plan', status: 'done', title: '拆分任务' },
          { kind: 'worker', status: 'done', title: '排班' },
          { kind: 'worker', status: 'running', title: '成本' },
        ],
      },
    },
  })
  assert.equal(teamRunning.indeterminate, true)
  assert.equal(teamRunning.canStop, true)
  assert.equal(teamRunning.stopKind, 'team')
  assert.doesNotMatch(teamRunning.statusText, INTERNAL_TERMS)
  assert.doesNotMatch(teamRunning.statusText, /%/)

  const directBusy = aggregateSimpleProgress({
    view: baseView,
    output: { sid: baseView.sessionId, book: { id: 'b1', head: 1 }, version: 1, direct: { busy: true, start: Date.now() } },
  })
  assert.equal(directBusy.indeterminate, true)
  assert.equal(directBusy.showBar, true)

  const delivered = aggregateSimpleProgress({
    view: baseView,
    team: {
      sid: baseView.sessionId,
      run: { id: 'r1', status: 'done', result: { id: 'b1', title: '季度计划', version: 2 } },
    },
  })
  assert.equal(delivered.kind, 'delivered')
  assert.equal(delivered.badge, '已交付')
  assert.equal(delivered.showBar, false)

  // Already-open delivered result is deduplicated (even when viewing a newer version of the same book)
  assert.equal(aggregateSimpleProgress({
    view: baseView,
    output: { sid: baseView.sessionId, book: { id: 'b1' }, version: 2 },
    team: { sid: baseView.sessionId, run: { id: 'r1', status: 'done', result: { id: 'b1', title: '季度计划', version: 2 } } },
  }), null)
  assert.equal(aggregateSimpleProgress({
    view: baseView,
    output: { sid: baseView.sessionId, book: { id: 'b1' }, version: 3 },
    team: { sid: baseView.sessionId, run: { id: 'r1', status: 'done', result: { id: 'b1', title: '季度计划', version: 1 } } },
  }), null)

  // Cross-session isolation
  assert.equal(aggregateSimpleProgress({
    view: { ...baseView, sessionId: 'other-session' },
    team: { sid: baseView.sessionId, run: { id: 'r1', status: 'running', events: [] } },
  }), null)

  // Render check for indeterminate <progress> without value attribute
  const barNodes = all(SimpleProgressBar({ progress: ordinary }))
  const prog = barNodes.find(n => n.type === 'progress')
  assert.ok(prog)
  assert.equal(prog.props.value, undefined)
})

test('Workpack 2: aggregateSimpleDecisions filters to user decisions and distinguishes suggestions from delivered', () => {
  const view = {
    ...baseView,
    chiefMeta: {
      sessionEnabled: true,
      pendingApprovals: [
        { id: 'ap-open', status: 'pending', operationLabel: '正在弹窗审批' },
        { id: 'ap-dismissed', status: 'pending', operationLabel: '已收起的审批' },
      ],
      pendingElevation: { id: 'el-1', status: 'pending', targetMode: 'strategist', reason: '需要写入权限' },
      waitingCenter: {
        items: [
          { delegationId: 'w-internal', singleWakeupOwner: 'subagent', overallStatus: 'waiting', waitingReason: '后台等待中' },
          { delegationId: 'w-user', singleWakeupOwner: 'user', overallStatus: 'waiting', waitingReason: '请确认导出范围' },
        ],
      },
    },
    dismissedApprovalIds: { 'ap-dismissed': true },
    dismissedElevationIds: { 'el-1': true },
    secView: {
      suggestions: [{ id: 's1', status: 'pending', kind: 'advice', title: '建议先补充预算口径', reason: '更便于核对' }],
    },
  }
  const items = aggregateSimpleDecisions({ view, board: { tasks: [] }, team: null })
  assert.ok(!items.some(i => i.id === 'approval:ap-open'), 'open modal approval is not duplicated')
  assert.ok(items.some(i => i.id === 'approval:ap-dismissed'), 'dismissed approval stays recoverable')
  assert.ok(items.some(i => i.id === 'elevation:el-1'), 'dismissed elevation stays recoverable')
  assert.ok(!items.some(i => i.id === 'wait:w-internal'), 'non-user waiting item stays hidden')
  assert.ok(items.some(i => i.id === 'wait:w-user'), 'user-owned waiting item is surfaced')
  const sug = items.find(i => i.kind === 'suggestions')
  assert.equal(sug.badge, '建议操作')

  // Decision strip folds secondary items by default
  const stripNodes = all(SimpleDecisionStrip({ items, view }))
  assert.ok(stripNodes.some(n => textOf(n).includes('其余 3 项')))

  // TeamHistory hides internal worker/model/revision logs
  const histText = textOf(TeamHistory({
    events: [
      { kind: 'worker', title: 'cost-worker', childId: 'child-123', model: 'mock/x', status: 'done' },
      { kind: 'review', verdict: 'pass', status: 'done' },
    ],
  }))
  assert.equal(histText.trim(), '已核对通过')
  assert.doesNotMatch(histText, INTERNAL_TERMS)
})

test('Workpack 2: ResultCard exposes preview/edit/export, folds secondary ops, and supports html/text preview', () => {
  const output = {
    sid: baseView.sessionId,
    id: 1,
    version: 2,
    book: {
      id: 'b-1',
      head: 2,
      revision: 2,
      history: [
        { version: 1, parent: 0, title: '初稿', at: Date.now() },
        { version: 2, parent: 1, title: '修订', rollback: 1, at: Date.now() },
      ],
    },
    comparison: { from: 1, changes: [{ row: 1, label: '金额', before: 80, after: 100 }] },
    trace: [{ kind: 'review', verdict: 'pass', status: 'done' }],
    spec: {
      title: '测试报告',
      columns: ['项目', '金额'],
      rows: [['甲', 100]],
      views: ['table', 'bars'],
      number: '金额',
      filter: '',
      check: false,
      total: true,
      format: 'html',
    },
  }
  const tree = ResultCard({ output })
  const nodes = all(tree)
  const head = nodes.find(n => n.props?.className === 'out-row out-head')
  assert.ok(head, 'result header row must exist')
  assert.match(textOf(head), /已交付 · V2/)
  assert.match(textOf(head), /关闭/)
  assert.equal(textOf(head).includes('点选修改'), false)

  const primaryBar = nodes.find(n => n.props?.className === 'out-row out-primary-bar')
  assert.ok(primaryBar, 'primary bar must exist')
  const primaryLabels = all(primaryBar).filter(n => n.type === 'button').map(n => textOf(n).trim())
  assert.deepEqual(primaryLabels, ['修改', '导出'])

  const more = nodes.find(n => n.type === 'details' && n.props?.className === 'out-more')
  assert.ok(more, 'secondary operations fold must exist')
  assert.ok(!more.props.open, 'secondary operations fold defaults to closed')
  const moreNodes = all(more)
  assert.ok(moreNodes.some(n => n.type === ResultHistory), 'ResultHistory preserved inside more fold')
  const histText = textOf(ResultHistory({ output, state: {} }))
  assert.match(histText, /整体回退/)
  assert.match(histText, /保存视图/)
  assert.match(histText, /作品库/)
  const moreText = textOf(more)
  assert.match(moreText, /对比/)
  assert.match(moreText, /整表修改/)
  assert.ok(moreNodes.some(n => n.type === 'select' && n.props?.['aria-label'] === '交付格式'))

  const previewDisabledNodes = all(ResultCard({ output: { ...output, preview: true } }))
  assert.ok(!previewDisabledNodes.some(n => n.props?.className === 'out-preview'), 'in-card preview container must be disabled')
  assert.ok(!previewDisabledNodes.some(n => n.type === 'iframe' && n.props?.className === 'out-preview-frame'), 'iframe preview must be removed')
  assert.ok(!previewDisabledNodes.some(n => n.type === 'pre' && n.props?.className === 'out-preview-code'), 'code preview must be removed')

  const busyStatusNodes = all(DirectStatus({
    output: { ...output, direct: { busy: true, start: Date.now(), target: { kind: 'follow' }, label: '本轮修改' } },
  }))
  assert.ok(!busyStatusNodes.some(n => n.type === 'progress'), 'DirectStatus avoids duplicate progress bar during busy state')
})

test('Final UX polish: disabled fresh session welcome, short read-only toast, and single delivered badge', () => {
  // 1) Fresh session with only session_disabled renders welcome guidance + direct enable CTA without blank feed
  let enabledClicks = 0
  const wb = all(renderWorkbench({ chiefMeta: { sessionEnabled: false } }))
  const tab = wb.find(n => n.type === ChiefTab)
  const freshEl = ChiefTab({
    ...tab.props,
    view: { ...baseView, chiefMeta: { sessionEnabled: false } },
    board: { tasks: [] },
    conversation: { ...tab.props.conversation, onToggleSession: () => { enabledClicks++ } },
  })
  const freshNodes = all(SimpleConversation(freshEl.props))
  const flow = freshNodes.find(n => n.props?.className === 'c4-flow')
  assert.equal(flow.props['data-welcome'], '1')
  assert.ok(freshNodes.some(n => n.props?.className === 'c4-welcome'))
  assert.ok(!freshNodes.some(n => n.props?.className === 'c4-feed'))
  const strip = freshNodes.find(n => n.type === SimpleDecisionStrip)
  assert.ok(strip)
  const enableBtn = all(SimpleDecisionStrip(strip.props)).find(n => n.type === 'button' && textOf(n).includes('在本对话启用'))
  assert.ok(enableBtn, 'direct enable button must be visible on fresh disabled session')
  enableBtn.props.onClick()
  assert.equal(enabledClicks, 1)

  // Stale secLatestReply from another session must not suppress welcome
  const staleNodes = renderHome({
    chiefMeta: { sessionEnabled: false },
    secLatestReply: { sessionId: 'other-sess', text: 'stale reply' },
  })
  assert.equal(staleNodes.find(n => n.props?.className === 'c4-flow').props['data-welcome'], '1')

  // Disabled session WITH existing chat history keeps feed visible
  const histNodes = renderHome({
    chiefMeta: { sessionEnabled: false },
    secView: { chat: [{ id: 'u0', role: 'user', text: '你好' }, { id: 'c0', role: 'chief', text: '在的' }], suggestions: [] },
  })
  assert.equal(histNodes.find(n => n.props?.className === 'c4-flow').props['data-welcome'], '0')
  assert.ok(histNodes.some(n => n.props?.className === 'c4-feed'))

  // 2) Short plain-language enable/patrol toast in simple mode while preserving read-only notice & expert strings
  const l0Enable = formatChiefConfigToast({ sessionEnabled: true, runMode: 'patrol' }, { isSimpleUi: true, effPerm: 'advisor' })
  assert.match(l0Enable, /只读/)
  assert.doesNotMatch(l0Enable, /L0|L1|巡检|记事模式|看板|档案/)
  assert.doesNotMatch(l0Enable, EMOJI_RE)

  const l0Patrol = formatChiefConfigToast({ runMode: 'patrol' }, { isSimpleUi: true, effPerm: 'advisor' })
  assert.match(l0Patrol, /只读/)
  assert.doesNotMatch(l0Patrol, /L0|L1|巡检|记事模式/)
  assert.doesNotMatch(l0Patrol, EMOJI_RE)

  assert.equal(formatChiefConfigToast({ sessionEnabled: true, runMode: 'patrol' }, { isSimpleUi: true, effPerm: 'strategist' }), '已在本对话启用')
  assert.equal(formatChiefConfigToast({ sessionEnabled: false }, { isSimpleUi: true, effPerm: 'advisor' }), '已在本对话停用')
  assert.equal(formatChiefConfigToast({ sessionEnabled: true, runMode: 'patrol' }, { isSimpleUi: false, effPerm: 'advisor' }), '')

  const apiClientSrc = fs.readFileSync(path.join(PKG, 'src/client/api/chief.js'), 'utf8')
  assert.ok(apiClientSrc.includes('已开启只读巡检'), 'expert L0 patrol toast must remain intact')

  // 3) Chat bubble suppresses duplicate 已交付 when ResultCard for the same book is currently open
  const openOutput = {
    sid: baseView.sessionId,
    id: 2,
    version: 1,
    book: { id: 'b-9', head: 1, revision: 1, history: [{ version: 1, parent: 0, title: '发布清单', at: Date.now() }] },
    spec: { title: '发布清单', columns: ['事项', '状态'], rows: [['自测', '待办']], views: ['table'], format: 'html', check: false, total: false },
  }
  const openNodes = renderHome({
    secView: {
      chat: [
        { id: 'u9', role: 'user', text: '做一份清单' },
        { id: 'c9', role: 'chief', kind: 'qa', text: '已为你生成清单。', delivered: { id: 'b-9', version: 1, title: '发布清单' } },
      ],
      suggestions: [],
    },
    c4Output: openOutput,
  })
  const qaOps = openNodes.find(n => n.props?.className === 'cui-simple-qa-a-ops')
  assert.ok(qaOps)
  assert.equal(textOf(qaOps).includes('已交付'), false, 'chat reply must not duplicate 已交付 while ResultCard is open')
  assert.equal(textOf(qaOps).includes('打开作品'), false, 'chat reply hides 打开作品 while ResultCard is already open')
})

test('Workpack 2: submitChiefBar does not auto-jump simple mode away to expert tabs', () => {
  const apiSrc = fs.readFileSync(path.join(PKG, 'src/client/api/chief.js'), 'utf8')
  assert.match(apiSrc, /const isSimpleUi = store\.uiExperienceMode !== 'expert'/)
  assert.match(apiSrc, /const autoDestTab = \(!isSimpleUi && isViewingChief\)/)
})

test('Workpack 3: v4 style and UI comply with host-vars, layered surfaces, no-emoji, font, 358px, and motion rules', () => {
  assert.match(simpleStyle, /gradient\([^;]+var\(--c4-/, 'theme-driven gradients')
  assert.match(simpleStyle, /box-shadow\s*:[^;]+var\(--c4-/, 'theme-driven shadows')
  assert.match(simpleStyle, /c4-transit/, 'active topology pulse')
  assert.doesNotMatch(simpleStyle, /text-shadow\s*:(?!\s*none\b)/i, 'no non-none text-shadow in simpleStyle')
  assert.doesNotMatch(simpleStyle, /#[0-9a-fA-F]{3,8}\b/, 'no hardcoded hex colors in simpleStyle')
  assert.doesNotMatch(simpleStyle, /\brgba?\s*\(/i, 'no hardcoded rgb/rgba colors in simpleStyle')
  assert.doesNotMatch(simpleStyle, EMOJI_RE, 'no emoji in simpleStyle')

  for (const m of simpleStyle.matchAll(/font-size\s*:\s*(\d+(?:\.\d+)?)px/gi)) {
    assert.ok(Number(m[1]) >= 11, `font-size must be >= 11px, got ${m[0]}`)
  }
  for (const m of simpleStyle.matchAll(/font-weight\s*:\s*(\d+)/gi)) {
    assert.ok(['400', '500', '600'].includes(m[1]), `font-weight must be 400, 500 or 600, got ${m[0]}`)
  }

  assert.match(simpleStyle, /--c4-bg:\s*var\(--cui-panel,/, 'V3 theme token --cui-panel must take priority over host flat bg')
  for (const theme of ['class', 'slate', 'linen', 'glass', 'prism']) {
    assert.match(simpleStyle, new RegExp(`\\[data-cui-theme="${theme}"\\]`), `dedicated style block required for theme ${theme}`)
  }
  assert.match(simpleStyle, /\.dnb-sec-shell:focus-within[\s\S]*?\.cui-wish-input:focus-within[\s\S]*?border:\s*0\s*!important;[\s\S]*?outline:\s*none\s*!important/, 'inner composer shell/wish wrappers must not draw focus box')
  assert.match(simpleStyle, /\.dnb-sec-input:focus-visible[\s\S]*?outline:\s*none\s*!important/, 'inner textarea must not render double focus ring')
  assert.match(simpleStyle, /\.cui-wish-input\[data-suggesting="1"\]\s+\.dnb-sec-input::placeholder\s*\{\s*color:\s*transparent\s*!important;/, 'placeholder must hide when inline Tab ghost suggestion is active')
  assert.match(simpleStyle, /\.cui-wish-ghost\s*\{[\s\S]*?padding:\s*2px\s+4px;[\s\S]*?font-size:\s*14px\s*!important;[\s\S]*?line-height:\s*1\.6;/, 'Tab ghost suggestion must align padding, font-size, and line-height with textarea')
  assert.match(simpleStyle, /@container\s+composer\s*\(max-width:\s*550px\)\s*\{[\s\S]*?\.cui-wish-ghost\s*\{\s*display:\s*none;\s*\}[\s\S]*?\.cui-wish-input\[data-suggesting="1"\]\s+\.dnb-sec-input::placeholder\s*\{\s*color:\s*var\(--c4-faint\)/, 'narrow composer must hide inline ghost and restore placeholder')
  assert.match(simpleStyle, /\.cui-voice-menu\s*\{[\s\S]*?left:\s*0\s*!important;[\s\S]*?right:\s*auto\s*!important;/, 'voice menu must anchor left inside c4-flow composer')
  assert.match(simpleStyle, /\.c4-flow\[data-welcome="1"\][\s\S]*?justify-content:\s*center/, 'welcome screen must optically center')
  assert.match(simpleStyle, /@container\s*\(max-width:\s*420px\)/, 'narrow 358px container query required')
  assert.match(simpleStyle, /overflow-x:\s*hidden/, 'overflow-x guard required')
  assert.match(simpleStyle, /@keyframes\s+c4-indet/, 'indeterminate transform/opacity animation required')
  assert.match(simpleStyle, /prefers-reduced-motion:\s*no-preference/, 'reduced-motion opt-in animation block required')
  assert.match(simpleStyle, /prefers-reduced-motion:\s*reduce/, 'reduced-motion fallback required')
  assert.match(simpleStyle, /\[data-motion="still"\]/, 'low-FPS fallback required')

  for (const rel of [
    'src/client/simple/home.js',
    'src/client/simple/progress.js',
    'src/client/simple/team.js',
    'src/client/simple/result-card.js',
    'src/client/simple/result-library.js',
    'src/client/simple/direct-edit.js',
  ]) {
    const src = fs.readFileSync(path.join(PKG, rel), 'utf8')
    assert.doesNotMatch(src, /gradient\(/i, `no gradients in ${rel}`)
    assert.doesNotMatch(src, /box-shadow\s*:(?!\s*none\b)/i, `no shadows in ${rel}`)
    assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b/, `no hex colors in ${rel}`)
    assert.doesNotMatch(src, /\brgba?\s*\(/i, `no rgb colors in ${rel}`)
    assert.doesNotMatch(src, EMOJI_RE, `no emoji in ${rel}`)
  }
})

test('Workpack 4: pure helpers extract collab briefs, match choices, and validate delegation cleanly', async () => {
  const sr = await import('../src/server/core/simple-router.js')
  assert.equal(sr.extractExplicitCollabBrief('协作制作：活动排班与预算'), '活动排班与预算')
  assert.equal(sr.extractExplicitCollabBrief('请帮我分工协作 整理项目方案'), '整理项目方案')
  assert.equal(sr.extractExplicitCollabBrief('解释什么是多智能体协作？'), '')
  assert.equal(sr.extractExplicitCollabBrief('普通制作一个表格'), '')

  assert.equal(sr.matchDecisionChoice('选第二个', ['方案甲', '方案乙']), '方案乙')
  assert.equal(sr.matchDecisionChoice('选择方案甲', ['方案甲', '方案乙']), '方案甲')
  assert.equal(sr.matchDecisionChoice('方案乙。', ['方案甲', '方案乙']), '方案乙')
  assert.equal(sr.matchDecisionChoice('随便帮我看看', ['方案甲', '方案乙']), '')

  const validDel = {
    reply: '开始处理',
    delegation: { tasks: [{ role: '排班', goal: '安排时段' }, { role: '成本', goal: '核算预算' }] },
    relays: [],
    boardOps: [],
    toolCalls: [],
    nextQuestion: '还要补充什么？',
  }
  assert.equal(sr.isSimpleDelegationValid(validDel, []), true)
  assert.equal(sr.isSimpleDelegationValid({ ...validDel, relays: [{ target: 'lead', text: 'hi' }] }, []), false)
  assert.equal(sr.isSimpleDelegationValid({ ...validDel, artifact: { title: 'x' } }, []), false)
  assert.equal(sr.isSimpleDelegationValid(validDel, [{ tool: 'read_file' }]), false)
  assert.equal(sr.isSimpleDelegationValid({ delegation: { tasks: [{ role: '单人', goal: 'g' }] } }, []), false)
})

test('Workpack 4: end-to-end handleChiefAsk preserves collab, auto-team, decision answer, artifact, allocation & expert isolation', async t => {
  const os = await import('node:os')
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-unified-router-'))
  const oldHome = process.env.HOME
  const oldUserProfile = process.env.USERPROFILE
  const oldDshHome = process.env.DSH_HOME
  process.env.HOME = process.env.USERPROFILE = scratch
  process.env.DSH_HOME = path.join(scratch, '.dsh')
  fs.mkdirSync(path.join(process.env.DSH_HOME, 'chief'), { recursive: true })
  t.after(() => {
    if (oldHome === undefined) delete process.env.HOME; else process.env.HOME = oldHome
    if (oldUserProfile === undefined) delete process.env.USERPROFILE; else process.env.USERPROFILE = oldUserProfile
    if (oldDshHome === undefined) delete process.env.DSH_HOME; else process.env.DSH_HOME = oldDshHome
    fs.rmSync(scratch, { recursive: true, force: true })
  })

  const state = await import('../src/server/core/chief-state.js')
  const { handleChiefAsk } = await import('../src/server/core/api-handlers-chief.js')
  const { resultLibrary } = await import('../src/server/core/result-library.js')
  const { controlTeam } = await import('../src/server/core/team-run.js')
  const { buildChiefAskPromptContext } = await import('../src/server/core/command-prompt-builder.js')

  const sleep = ms => new Promise(r => setTimeout(r, ms))
  let queue = []
  let calls = []
  const llm = {
    listModels: async () => [{ provider: 'mock', id: 'chief', name: 'Chief', inputModalities: ['text'] }],
    resolveModelInfo: async () => ({ inputModalities: ['text'] }),
    async *stream(req) {
      calls.push(req)
      const next = queue.length ? queue.shift() : { reply: '已收到。' }
      const text = typeof next === 'string' ? next : JSON.stringify(next)
      yield { type: 'text-delta', text, delta: text }
      yield { type: 'finish', reason: { kind: 'stop' } }
    },
  }

  const invoke = async (sessionId, body) => {
    let out
    const ctx = {
      requirePost: () => true,
      readBody: async () => ({ session: sessionId, ...body }),
      resolveRootSessionId: s => s,
      boardFileFor: s => path.join(process.env.DSH_HOME, 'chief', s + '.board.json'),
      boardForSession: () => ({ objective: '', tasks: [], plan: [], bounds: { allowed: [], forbidden: [], notes: [] }, pinnedBounds: { allowed: [], forbidden: [], notes: [] } }),
      markSessionActivated: () => {},
      makeChiefDeps: () => ({
        llm,
        getLlm: () => llm,
        resolveRootSessionId: s => s,
        boardFileFor: s => path.join(process.env.DSH_HOME, 'chief', s + '.board.json'),
        boardForSession: () => ({ objective: '', tasks: [], plan: [], bounds: { allowed: [], forbidden: [], notes: [] }, pinnedBounds: { allowed: [], forbidden: [], notes: [] } }),
        refreshSubagentTree: async () => [],
        getSessionCwd: () => '',
        sessionName: (_, s) => String(s || ''),
        listSessions: () => [],
        resolveAgentIdentity: () => null,
        runtime: { get: () => null },
      }),
      sendJson: (_, status, value) => { out = { status, value } },
    }
    await handleChiefAsk(ctx, {}, {})
    return out
  }

  const enable = sid => {
    state.activateChiefSession(sid, 'test')
    state.updateChiefConfig({ sessionId: sid, sessionEnabled: true, modelRef: 'mock/chief', byUser: true, _fromUiPanel: true })
  }

  const waitTeam = async sid => {
    for (let i = 0; i < 120; i++) {
      const r = controlTeam(sid, { action: 'read' }, async () => ({ ok: true, text: '{}' }), () => true).run
      if (r && r.status !== 'running') return r
      await sleep(10)
    }
    throw Error('team run did not settle for ' + sid)
  }

  const planJson = { tasks: [{ role: '排班', goal: '安排人员' }, { role: '成本', goal: '核算预算' }] }
  const pieceJson = { summary: '整理完成', findings: ['已核对'] }
  const mergedJson = { artifact: { title: '活动方案', columns: ['负责人', '费用'], rows: [['甲', 300], ['乙', 400]], views: ['table'], format: 'html' } }
  const passJson = { verdict: 'pass', reason: '内容一致' }

  // Regression E1: disabled session stays isolated (403, 0 llm calls)
  const disabledOut = await invoke('sess-disabled', { text: '协作制作：活动', interactiveResult: true })
  assert.equal(disabledOut.status, 403)
  assert.equal(calls.length, 0)

  // Regression A: explicit collab works WITHOUT nativeExecutor and persists chat
  const sidA = 'sess-collab'
  enable(sidA)
  queue = [planJson, pieceJson, pieceJson, mergedJson, passJson]
  const resA = await invoke(sidA, { text: '协作制作：活动排班与预算', interactiveResult: true })
  assert.equal(resA.status, 200)
  assert.equal(resA.value.speaker, 'chief_router')
  assert.equal(resA.value.route, 'team_collab')
  assert.ok(resA.value.teamRun?.id)
  assert.ok(resA.value.view?.chat?.some(m => m.role === 'user' && m.text.includes('活动排班与预算')))
  const settledA = await waitTeam(sidA)
  assert.equal(settledA.status, 'done')
  assert.equal(resultLibrary(sidA, { action: 'list' }).books.length, 1)
  const wsA = state.loadChiefState().workspaces[sidA]
  const deliveredMsgA = (wsA?.chat || []).find(m => m.role === 'chief' && m.delivered?.id === settledA.result.id)
  assert.ok(deliveredMsgA, 'async team_collab completion must attach delivered meta to ws.chat')
  assert.equal(deliveredMsgA.delivered.version, settledA.result.version)
  // quickAction team_run read on settled run returns view containing delivered meta
  const readA = await invoke(sidA, { quickAction: 'team_run', team: { action: 'read' } })
  assert.equal(readA.status, 200)
  assert.ok(readA.value.view?.chat?.some(m => m.role === 'chief' && m.delivered?.id === settledA.result.id))

  // Regression B: conflict short-circuits with 0 model calls; scheduleBrief auto-triggers team without nativeExecutor
  const sidB = 'sess-auto'
  enable(sidB)
  const callsBeforeConflict = calls.length
  const conflictRes = await invoke(sidB, { text: '制作09:00到10:00连续3行，每段30分钟，总预算为500元的排班表', interactiveResult: true })
  assert.equal(conflictRes.status, 200)
  assert.equal(conflictRes.value.speaker, 'chief_router')
  assert.equal(conflictRes.value.route, 'conflict')
  assert.equal(calls.length, callsBeforeConflict)
  assert.ok(conflictRes.value.view?.chat?.some(m => m.role === 'user' && m.text.includes('09:00到10:00')))

  const autoMergedJson = { artifact: { title: '排班与预算', columns: ['负责人', '工作天数', '预算元'], rows: [['甲', 1, 300], ['乙', 1, 400]], views: ['table'], format: 'html' } }
  queue = [planJson, pieceJson, pieceJson, autoMergedJson, passJson]
  const autoRes = await invoke(sidB, { text: '制作2行排班表，总预算为700元，共2个工作日', interactiveResult: true })
  assert.equal(autoRes.status, 200)
  assert.equal(autoRes.value.speaker, 'chief_router')
  assert.equal(autoRes.value.route, 'team_auto')
  const settledB = await waitTeam(sidB)
  assert.equal(settledB.status, 'done')
  assert.equal(resultLibrary(sidB, { action: 'list' }).books.length, 1)
  const wsB = state.loadChiefState().workspaces[sidB]
  assert.ok((wsB?.chat || []).some(m => m.role === 'chief' && m.delivered?.id === settledB.result.id), 'async team_auto must attach delivered meta to ws.chat')

  // Regression C: LLM delegation with empty arrays starts team run, pauses on decision, natural text answers it
  const sidC = 'sess-deleg'
  enable(sidC)
  queue = [
    {
      reply: '先确认风格',
      delegation: {
        tasks: [{ role: '排班', goal: '安排人员' }, { role: '成本', goal: '核算预算' }],
        decision: { question: '选择哪种排版？', choices: ['紧凑表格', '宽松卡片'] },
      },
      relays: [],
      boardOps: [],
      toolCalls: [],
      nextQuestion: '要导出什么格式？',
    },
  ]
  const delRes = await invoke(sidC, { text: '帮我统筹一下秋季活动方案', interactiveResult: true })
  assert.equal(delRes.status, 200)
  assert.equal(delRes.value.speaker, 'chief_router')
  assert.equal(delRes.value.route, 'team_delegated')
  const pausedC = await waitTeam(sidC)
  assert.equal(pausedC.status, 'decision')

  queue = [pieceJson, pieceJson, mergedJson, passJson]
  const ansRes = await invoke(sidC, { text: '选第二个', interactiveResult: true })
  assert.equal(ansRes.status, 200)
  assert.equal(ansRes.value.speaker, 'chief_router')
  assert.equal(ansRes.value.route, 'decision_answer')
  const settledC = await waitTeam(sidC)
  assert.equal(settledC.status, 'done')
  assert.equal(resultLibrary(sidC, { action: 'list' }).books.length, 1)
  const wsC = state.loadChiefState().workspaces[sidC]
  assert.ok((wsC?.chat || []).some(m => m.role === 'chief' && m.delivered?.id === settledC.result.id), 'async decision_answer must attach delivered meta to ws.chat')

  // Regression D: blank context skips expert @lead rule for interactiveResult, delivers artifact + localAllocation with chat.delivered
  const sidD = 'sess-artifact'
  enable(sidD)
  const makeCtxArgs = interactiveResult => ({
    deps: { runtime: { get: () => null }, getSessionCwd: () => '' },
    sessionId: sidD,
    text: '做个项目进度清单',
    quickAction: '',
    isVoiceChat: false,
    rootId: sidD,
    isResumeTurn: false,
    savedImagePaths: [],
    imageBlocks: [],
    input: '做个项目进度清单',
    directory: { targets: [], cluster: [sidD], otherSessions: [] },
    board: { objective: '', tasks: [], plan: [], bounds: { allowed: [], forbidden: [], notes: [] }, pinnedBounds: { allowed: [], forbidden: [], notes: [] } },
    effCfg: { tacticalModes: {}, permissionMode: 'advisor' },
    ownWs: {},
    permissionMode: 'advisor',
    permRank: 0,
    isConciseBrief: false,
    view: { facts: [], chat: [], mailbox: [], suggestions: [] },
    peerProgress: [],
    flippedVaultLines: [],
    watchLines: [],
    onDemandArchiveLines: [],
    interactiveResult,
  })
  const simplePrompt = await buildChiefAskPromptContext(makeCtxArgs(true))
  const expertPrompt = await buildChiefAskPromptContext(makeCtxArgs(false))
  assert.equal(simplePrompt.effectiveSystem.includes('空白新上下文'), false)
  assert.equal(expertPrompt.effectiveSystem.includes('空白新上下文'), true)

  queue = [{
    reply: '已为你生成清单。',
    artifact: { title: '发布清单', columns: ['事项', '状态'], rows: [['自测', '待办']], views: ['table'], format: 'html' },
  }]
  const artRes = await invoke(sidD, { text: '做个项目进度清单', interactiveResult: true })
  assert.equal(artRes.status, 200)
  assert.equal(artRes.value.speaker, 'chief_router')
  assert.equal(artRes.value.route, 'artifact')
  assert.ok(artRes.value.resultMeta?.book?.id)
  const artChiefMsg = [...(artRes.value.view?.chat || [])].reverse().find(m => m.role === 'chief')
  assert.equal(artChiefMsg?.delivered?.id, artRes.value.resultMeta.book.id)

  const allocRes = await invoke(sidD, { text: '把1000元预算按3:7分给设计、制作，导出CSV', interactiveResult: true })
  assert.equal(allocRes.status, 200)
  assert.equal(allocRes.value.speaker, 'chief_router')
  assert.equal(allocRes.value.route, 'local_allocation')
  assert.ok(allocRes.value.resultMeta?.book?.id)
  const allocChiefMsg = [...(allocRes.value.view?.chat || [])].reverse().find(m => m.role === 'chief')
  assert.equal(allocChiefMsg?.delivered?.id, allocRes.value.resultMeta.book.id)

  // Regression E2: simple ChiefTab filters consult/chatter & renders persisted delivered badge + open button; expert keeps original path
  const mixedChat = [
    { id: 'u1', role: 'user', text: '做一份清单' },
    { id: 'c1', role: 'chief', kind: 'qa', text: '已为你生成清单。', delivered: { id: 'b-9', version: 1, title: '发布清单' } },
    { id: 'adv1', role: 'chief', kind: 'consult', text: '内部复核日志' },
    { id: 'ch1', role: 'chief', kind: 'chatter', text: '后台巡检碎语' },
  ]
  const simpleNodes = renderHome({ secView: { chat: mixedChat, suggestions: [] } })
  const simpleText = textOf(simpleNodes)
  assert.ok(simpleText.includes('已为你生成清单'))
  assert.ok(simpleText.includes('已交付'))
  assert.ok(simpleText.includes('打开作品'))
  assert.equal(simpleText.includes('内部复核日志'), false)
  assert.equal(simpleText.includes('后台巡检碎语'), false)

  const apiClientSrc = fs.readFileSync(path.join(PKG, 'src/client/api/chief.js'), 'utf8')
  assert.match(apiClientSrc, /opts\.interactiveResult && store\.uiExperienceMode !== 'expert'\)\) \? 'auto'/)
  assert.equal(/const interactive = opts\.interactiveResult && target==='auto' && !voiceChat && !quoted && !imgs\.length/.test(apiClientSrc), false, 'image turns must stay on interactiveResult route')

  // Regression F: image turn in simple mode keeps speaker=chief_router and delivers artifact
  const validPng1x1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
  queue = [{
    reply: '已按截图整理为网页清单。',
    artifact: { title: '截图网页清单', columns: ['模块', '说明'], rows: [['首屏', '标题区']], views: ['table'], format: 'html' },
  }]
  const imgRes = await invoke(sidD, {
    text: '照着这张图做个清单',
    interactiveResult: true,
    images: [{ name: 'ref.png', mediaType: 'image/png', data: validPng1x1 }],
  })
  assert.equal(imgRes.status, 200)
  assert.equal(imgRes.value.speaker, 'chief_router')
  assert.equal(imgRes.value.route, 'artifact')
  assert.ok(imgRes.value.resultMeta?.book?.id)
  const imgChiefMsg = [...(imgRes.value.view?.chat || [])].reverse().find(m => m.role === 'chief')
  assert.equal(imgChiefMsg?.delivered?.id, imgRes.value.resultMeta.book.id)

  // Regression G: ResultCard picking highlight, team.js auto-open guard, and composer minimal voice/fallback cleanliness
  const rcSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/result-card.js'), 'utf8')
  assert.match(rcSrc, /'data-picking':picking\?'1':'0'/)
  assert.match(rcSrc, /if\(next&&edit\)patch\(\{c4Output:\{\.\.\.output,edit:false\}\}\)/)
  assert.match(simpleStyle, /\.c4-output\[data-picking="1"\]/)

  const teamSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/team.js'), 'utf8')
  const transportSrc = fs.readFileSync(path.join(PKG, 'src/client/api/transport.js'), 'utf8')
  assert.match(teamSrc, /import \{callChiefAction,applySecView\} from '\.\.\/api\/transport\.js'/)
  assert.match(transportSrc, /if \(sessionMatches && value\.view\) applySecView\(value\.view\)/)
  assert.match(teamSrc, /const editingOpen=Boolean\(store\.c4Output&&\(store\.c4Output\.direct\|\|store\.c4Output\.edit\)\)/)

  const compTree = ChiefComposerBar({
    view: {
      ...baseView,
      voiceWakeEnabled: true,
      voiceWakeLastHeard: '参谋长',
      voiceModeActive: true,
      voiceStageMinimized: true,
      secLatestReply: {
        sessionId: baseView.sessionId,
        text: '兜底回复内容',
        memoryRecall: { count: 2, provider: 'local' },
        moodBadge: { text: '顺畅' },
        actions: ['内部标签'],
      },
    },
    minimal: true,
  })
  const compNodes = all(compTree)
  const compText = textOf(compTree)
  assert.doesNotMatch(compText, EMOJI_RE, 'minimal composer fallback/voice strips must have no emoji')
  assert.equal(compText.includes('已参考 2 条外部记忆'), false)
  assert.equal(compText.includes('内部标签'), false)
  for (const n of compNodes) {
    const st = n.props?.style
    if (!st) continue
    if (typeof st.fontSize === 'number') {
      assert.ok(st.fontSize >= 11, `minimal composer inline fontSize must be >= 11, got ${st.fontSize}`)
    }
    if (typeof st.background === 'string') {
      assert.doesNotMatch(st.background, /rgba?\s*\(/i, `minimal composer inline background must use vars, got ${st.background}`)
    }
    if (typeof st.border === 'string') {
      assert.doesNotMatch(st.border, /rgba?\s*\(/i, `minimal composer inline border must use vars, got ${st.border}`)
    }
  }

  const v300Mod = await import('../src/client/api/v300.js')
  assert.equal(v300Mod.hasHostTeamsTab(), false, 'hasHostTeamsTab returns false when plugin tab is absent')
  const peersSrc = fs.readFileSync(path.join(PKG, 'src/client/tabs/peers.js'), 'utf8')
  assert.match(peersSrc, /hasTeamsTab\s*\?\s*h\('button'/)
  assert.equal(peersSrc.includes('官方编队'), false, 'peers.js must not display misattributed 官方编队 label')
  assert.ok(peersSrc.includes('编队视图 ↗'))
  const wcSrc = fs.readFileSync(path.join(PKG, 'src/client/v3/waiting-center.js'), 'utf8')
  assert.equal(wcSrc.includes('官方编队'), false, 'waiting-center.js must not display 官方编队')
})

test('Workpack 5: simple mode restores lazy @lead delegation for code/SVG/webpage requests and blocks truncated raw HTML replies', async () => {
  const os = await import('node:os')
  const prevHome = process.env.DSH_HOME
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-v400-lazy-'))
  process.env.DSH_HOME = tmpHome
  try {
    const sr = await import('../src/server/core/simple-router.js')
    const { buildChiefAskPromptContext } = await import('../src/server/core/command-prompt-builder.js')
    const { handleChiefAsk } = await import('../src/server/core/api-handlers-chief.js')
    const state = await import('../src/server/core/chief-state.js')

    assert.equal(sr.isWorkspaceBuildOrCodeRequest('画一个小浣熊骑车，SVG 的 html 即可'), true)
    assert.equal(sr.isWorkspaceBuildOrCodeRequest('写一个贪吃蛇小游戏网页'), true)
    assert.equal(sr.isWorkspaceBuildOrCodeRequest('做个项目进度清单'), false)
    assert.equal(sr.isWorkspaceBuildOrCodeRequest('帮我做一个Q3销售对比表，导出html'), false)
    assert.equal(sr.isWorkspaceBuildOrCodeRequest('什么是 SVG？'), false)
    assert.equal(sr.containsRawCodeDeliverable('说明\n```html\n<!DOCTYPE html><html><svg></svg></html>\n```'), true)
    assert.equal(sr.containsRawCodeDeliverable('<!DOCTYPE html><html lang="zh"><head></head></html>'), true)
    assert.equal(sr.containsRawCodeDeliverable('已为你生成表格清单。'), false)

    const makePromptArgs = (sid, input, interactiveResult) => ({
      deps: { runtime: { get: () => null }, getSessionCwd: () => '/tmp/demo' },
      sessionId: sid,
      text: input,
      quickAction: '',
      isVoiceChat: false,
      rootId: sid,
      isResumeTurn: false,
      savedImagePaths: [],
      imageBlocks: [],
      input,
      directory: { targets: [], cluster: [sid], otherSessions: [] },
      board: { objective: '', tasks: [], plan: [], bounds: { allowed: [], forbidden: [], notes: [] }, pinnedBounds: { allowed: [], forbidden: [], notes: [] } },
      effCfg: { tacticalModes: {}, permissionMode: 'advisor' },
      ownWs: {},
      permissionMode: 'advisor',
      permRank: 0,
      isConciseBrief: false,
      view: { facts: [], chat: [], mailbox: [], suggestions: [] },
      peerProgress: [],
      flippedVaultLines: [],
      watchLines: [],
      onDemandArchiveLines: [],
      interactiveResult,
    })
    const svgPrompt = await buildChiefAskPromptContext(makePromptArgs('sess-p1', '画一个小浣熊骑车，SVG 的 html 即可', true))
    const listPrompt = await buildChiefAskPromptContext(makePromptArgs('sess-p2', '做个项目进度清单', true))
    assert.ok(svgPrompt.effectiveSystem.includes('懒介入主会话发包铁律'), 'simple SVG/HTML request must inject lazy lead delegation rule')
    assert.equal(listPrompt.effectiveSystem.includes('懒介入主会话发包铁律'), false, 'plain checklist must not inject lazy lead delegation rule')
    assert.equal(listPrompt.effectiveSystem.includes('空白新上下文'), false, 'plain checklist must not inject expert blank context rule')

    const rawHtmlJson = JSON.stringify({
      reply: '小浣熊骑车\n```html\n<!DOCTYPE html><html><body><svg viewBox="0 0 600 420"><rect width="600" height="420"/></svg></body></html>',
    })
    const runAsk = async (sid, permMode, leadAgent = null) => {
      state.activateChiefSession(sid, 'test')
      if (permMode === 'chief') {
        state.mutateChiefState(s => {
          const ws = state.ensureWorkspace(s, sid)
          ws.chiefRiskAck = { acknowledged: true, at: Date.now(), by: 'user' }
        })
      }
      state.updateChiefConfig({
        sessionId: sid,
        sessionEnabled: true,
        modelRef: 'mock/chief',
        permissionMode: permMode,
        byUser: true,
        _fromUiPanel: true,
      })
      const llm = {
        async * stream() {
          yield { type: 'text-delta', text: rawHtmlJson, delta: rawHtmlJson }
          yield { type: 'finish', reason: { kind: 'stop' } }
        },
      }
      const rt = {
        get: key => key === 'agents' && leadAgent
          ? { get: id => id === sid ? leadAgent : null, list: () => [leadAgent] }
          : null,
      }
      let out
      const ctx = {
        requirePost: () => true,
        readBody: async () => ({ session: sid, text: '画一个小浣熊骑车，SVG 的 html 即可', interactiveResult: true }),
        resolveRootSessionId: s => s,
        boardFileFor: s => path.join(tmpHome, 'chief', s + '.board.json'),
        boardForSession: () => ({ objective: '', tasks: [], plan: [], bounds: { allowed: [], forbidden: [], notes: [] }, pinnedBounds: { allowed: [], forbidden: [], notes: [] } }),
        markSessionActivated: () => {},
        makeChiefDeps: () => ({
          llm,
          getLlm: () => llm,
          resolveRootSessionId: s => s,
          boardFileFor: s => path.join(tmpHome, 'chief', s + '.board.json'),
          boardForSession: () => ({ objective: '', tasks: [], plan: [], bounds: { allowed: [], forbidden: [], notes: [] }, pinnedBounds: { allowed: [], forbidden: [], notes: [] } }),
          refreshSubagentTree: async () => (leadAgent ? [{ name: 'lead', id: sid, rootId: sid, status: 'idle', verifiedInstance: true }] : []),
          appendBoardLog: () => {},
          getSessionCwd: () => '/tmp/demo',
          sessionName: (_, s) => String(s || ''),
          listSessions: () => (leadAgent ? [{ id: sid, title: '主会话' }] : []),
          resolveAgentIdentity: (_, id) => (leadAgent && id === sid ? { id: sid, rootId: sid, name: 'lead', kind: 'lead' } : null),
          runtime: rt,
        }),
        sendJson: (_, status, value) => { out = { status, value } },
      }
      await handleChiefAsk(ctx, {}, {})
      return out
    }

    // L0 advisor: strips raw HTML, requests strategist elevation, records lazyLeadDispatch in taskLedger
    const l0 = await runAsk('sess-lazy-l0', 'advisor')
    assert.equal(l0.status, 200)
    assert.equal(l0.value.route, 'approval')
    assert.equal(l0.value.elevationRequested?.targetMode, 'strategist')
    assert.doesNotMatch(l0.value.reply, /<!doctype|<svg|```html/i)
    const wsL0 = state.loadChiefState().workspaces['sess-lazy-l0']
    const ledgerL0 = wsL0?.taskLedger || wsL0?.resumeTasks || []
    assert.ok(ledgerL0.some(t => t?.resumeSpec?.lazyLeadDispatch === true), 'L0 elevation ledger must persist lazyLeadDispatch flag')

    // L2 strategist: queues relay approval targeting lead, no raw HTML dump
    const l2 = await runAsk('sess-lazy-l2', 'strategist')
    assert.equal(l2.status, 200)
    assert.equal(l2.value.route, 'approval')
    assert.equal(l2.value.pendingApprovals?.[0]?.kind, 'relay')
    assert.equal(l2.value.pendingApprovals?.[0]?.payload?.target, 'lead')
    assert.doesNotMatch(l2.value.reply, /<!doctype|<svg|```html/i)

    // L3 chief: physically dispatches followup to lead agent, no raw HTML dump
    const dispatched = []
    const mockLead = {
      id: 'sess-lazy-l3',
      status: 'idle',
      followup: async env => { dispatched.push(env) },
    }
    const l3 = await runAsk('sess-lazy-l3', 'chief', mockLead)
    assert.equal(l3.status, 200)
    assert.equal(l3.value.route, 'lead_dispatch')
    assert.equal(l3.value.relays?.[0]?.ok, true)
    assert.equal(dispatched.length, 1)
    assert.doesNotMatch(l3.value.reply, /<!doctype|<svg|```html/i)
  } finally {
    process.env.DSH_HOME = prevHome
    fs.rmSync(tmpHome, { recursive: true, force: true })
  }
})

test('Workpack 5: simple conversation composer and header expose router/advisor model selectors with mounted ModelPickerPopover', () => {
  const saved = {
    secModelMenuOpen: store.secModelMenuOpen,
    secModelMenuSlot: store.secModelMenuSlot,
    secPaceMenuOpen: store.secPaceMenuOpen,
    secPermMenuOpen: store.secPermMenuOpen,
    tacticalMenuOpen: store.tacticalMenuOpen,
  }
  try {
    const viewWithModels = {
      ...baseView,
      chiefMeta: {
        sessionEnabled: true,
        modelRef: 'openai/gpt-5',
        advisorModelRef: 'anthropic/claude-opus',
        advisorEnabled: true,
      },
      secModelMenuOpen: false,
      secModelMenuSlot: 'chief',
    }
    const comp = ChiefComposerBar({ view: viewWithModels, minimal: true })
    const compNodes = all(comp)
    const modelSel = compNodes.find(n => typeof n.type === 'function' && n.type.name === 'MinimalModelSelector')
    assert.ok(modelSel, 'minimal composer must render unified MinimalModelSelector instead of stacked pills')
    const headerSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/home.js'), 'utf8')
    assert.ok(!headerSrc.includes("id: 'models'"), 'SimpleHeader More menu must not duplicate model settings already in composer')
    assert.match(simpleStyle, /\.c4-root\s*>\s*\.dnb-menu\s*\{/, 'simpleStyle must style and position direct-child ModelPickerPopover')
    assert.match(simpleStyle, /\.c4-model-trigger\s*\{/, 'simpleStyle must define single trigger button style')
    assert.match(simpleStyle, /\.c4-model-sheet\s*\{/, 'simpleStyle must define theme-aware model list sheet style')

    // Simple workbench mounts ModelPickerPopover and shows .dnb-menu when open
    const wbTree = CuiWorkbench({
      view: { ...viewWithModels, secModelMenuOpen: true, secModelMenuSlot: 'advisor' },
      board: { tasks: [] },
      simpleSurface: 'conversation',
      v3Theme: 'slate',
    })
    const wbNodes = all(wbTree)
    const picker = wbNodes.find(n => typeof n.type === 'function' && n.type.name === 'ModelPickerPopover')
    assert.ok(picker, 'simpleHome workbench must mount ModelPickerPopover as direct child of c4-root')
    const menuNodes = all(picker.type(picker.props))
    assert.ok(menuNodes.some(n => n.props?.className === 'dnb-menu'), 'ModelPickerPopover must render .dnb-menu when open')
  } finally {
    patch(saved)
  }
})

test('Workpack 6: unmaterialized blank sessions prune stale scratch data, ignore real sessions, and support reset_chat', async () => {
  const os = await import('node:os')
  const prevHome = process.env.DSH_HOME
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-v400-blank-'))
  process.env.DSH_HOME = tmpHome
  try {
    const state = await import('../src/server/core/chief-state.js')
    const { getChiefView } = await import('../src/server/core/chief-view.js')
    const { handleChiefAsk } = await import('../src/server/core/api-handlers-chief.js')

    const blankSid = 'sess-blank-slot'
    const realSid = 'sess-real-chat'
    const sessionsMap = new Map([
      [blankSid, { id: blankSid, blank: true, seq: 0 }],
      [realSid, { id: realSid, blank: false, seq: 2 }],
    ])
    const rt = {
      get: key => key === 'sessions'
        ? { get: id => sessionsMap.get(id) || null, list: () => [...sessionsMap.values()] }
        : null,
    }
    const seedWs = (sid, ts) => {
      state.activateChiefSession(sid, 'test')
      state.updateChiefConfig({ sessionId: sid, sessionEnabled: true, modelRef: 'mock/chief', byUser: true, _fromUiPanel: true })
      state.mutateChiefState(s => {
        const ws = state.ensureWorkspace(s, sid)
        ws.chat = [
          { id: 'c1', role: 'user', text: '画一个小浣熊骑车，SVG 的 html 即可', at: ts },
          { id: 'c2', role: 'chief', kind: 'qa', text: '单文件 HTML + 内嵌 SVG', at: ts + 1 },
        ]
        ws.narrative = { hash: 'h1', text: '旧摘要', at: ts + 2, byModel: 'mock/chief', clusterSig: '', formatRev: '', conciseBrief: false }
        ws.suggestions = [{ id: 's1', status: 'pending', title: '旧建议', at: ts, createdAt: ts }]
        ws.pendingElevation = { id: 'e1', status: 'pending', targetMode: 'strategist', at: ts, createdAt: ts }
        ws.facts = [{ id: 'f1', category: 'preference', text: '旧记录', at: ts, addedAt: ts, updatedAt: ts }]
        ws.auditLog = [{ id: 'a1', operation: 'keep_me', at: ts }]
      })
    }

    const oldTs = state.CHIEF_SERVER_BOOT_AT - 60_000
    const freshTs = state.CHIEF_SERVER_BOOT_AT + 10_000

    // 1) Fresh turn inside blank slot is kept when !force
    seedWs(blankSid, freshTs)
    assert.equal(state.pruneStaleBlankSessionWorkspace(rt, blankSid).cleared, false)
    assert.equal(state.loadChiefState().workspaces[blankSid].chat.length, 2)

    // 2) Stale turn inside blank slot from before boot is auto-pruned by getChiefView, preserving config & auditLog
    seedWs(blankSid, oldTs)
    const deps = {
      runtime: rt,
      resolveRootSessionId: s => s,
      boardFileFor: s => path.join(tmpHome, 'chief', s + '.board.json'),
      boardForSession: () => ({ objective: '', tasks: [], plan: [], bounds: { allowed: [], forbidden: [], notes: [] }, pinnedBounds: { allowed: [], forbidden: [], notes: [] } }),
      loadBoard: () => ({ objective: '', tasks: [], plan: [], bounds: { allowed: [], forbidden: [], notes: [] }, pinnedBounds: { allowed: [], forbidden: [], notes: [] } }),
      refreshSubagentTree: async () => [],
      getSessionCwd: () => '',
      sessionName: (_, s) => String(s || ''),
      listSessions: () => [],
      resolveAgentIdentity: () => null,
      appendBoardLog: () => {},
    }
    const viewBlank = await getChiefView(deps, blankSid, { autoSummarize: false })
    assert.equal(viewBlank.chat.length, 0, 'getChiefView must auto-prune stale blank session chat')
    assert.equal(state.loadChiefState().workspaces[blankSid].config.modelRef, 'mock/chief', 'config must be preserved')
    assert.equal(state.loadChiefState().workspaces[blankSid].auditLog.length, 1, 'auditLog must be preserved')

    // 3) reset_chat onlyIfBlank:true protects fresh active Chief sessions, clears pre-boot stale blanks, and ignores real sessions
    seedWs(blankSid, freshTs)
    seedWs(realSid, oldTs)
    const invokeReset = async (sid, onlyIfBlank) => {
      let out
      await handleChiefAsk({
        runtime: rt,
        requirePost: () => true,
        readBody: async () => ({ session: sid, quickAction: 'reset_chat', onlyIfBlank }),
        resolveRootSessionId: s => s,
        boardFileFor: s => path.join(tmpHome, 'chief', s + '.board.json'),
        boardForSession: () => ({ objective: '', tasks: [], plan: [], bounds: { allowed: [], forbidden: [], notes: [] }, pinnedBounds: { allowed: [], forbidden: [], notes: [] } }),
        markSessionActivated: () => {},
        makeChiefDeps: () => deps,
        sendJson: (_, status, value) => { out = { status, value } },
      }, {}, {})
      return out
    }
    const leaveFreshBlank = await invokeReset(blankSid, true)
    assert.equal(leaveFreshBlank.status, 200)
    assert.equal(leaveFreshBlank.value.cleared, false)
    assert.equal(state.loadChiefState().workspaces[blankSid].chat.length, 2, 'fresh unmaterialized Chief session must not be wiped on switch')

    seedWs(blankSid, oldTs)
    const leaveStaleBlank = await invokeReset(blankSid, true)
    assert.equal(leaveStaleBlank.status, 200)
    assert.equal(leaveStaleBlank.value.cleared, true)
    assert.equal(state.loadChiefState().workspaces[blankSid].chat.length, 0)

    const leaveReal = await invokeReset(realSid, true)
    assert.equal(leaveReal.status, 200)
    assert.equal(leaveReal.value.cleared, false)
    assert.equal(state.loadChiefState().workspaces[realSid].chat.length, 2, 'real materialized session must not be wiped on leave')

    // 4) Explicit reset_chat onlyIfBlank:false clears active session chat & returns fresh empty view, preserving config & auditLog
    const explicitReset = await invokeReset(realSid, false)
    assert.equal(explicitReset.status, 200)
    assert.equal(explicitReset.value.cleared, true)
    assert.equal(explicitReset.value.view?.chat?.length, 0)
    assert.equal(state.loadChiefState().workspaces[realSid].config.modelRef, 'mock/chief')
    assert.equal(state.loadChiefState().workspaces[realSid].auditLog.length, 1)

    // 5) Client api.js leave cleanup + V4 state reset + SimpleHeader menu entry
    const apiSrc = fs.readFileSync(path.join(PKG, 'src/client/api.js'), 'utf8')
    assert.match(apiSrc, /function notifyLeaveBlankSession\(prevSid\)/)
    assert.match(apiSrc, /onlyIfBlank:\s*true/)
    assert.match(apiSrc, /c4Output:\s*null,\s*c4Shelf:\s*null,\s*c4Team:\s*null/)

    const homeSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/home.js'), 'utf8')
    assert.ok(homeSrc.includes("id: 'reset-chat'"), 'SimpleHeader must expose clear chat menu item')
  } finally {
    process.env.DSH_HOME = prevHome
    fs.rmSync(tmpHome, { recursive: true, force: true })
  }
})

test('Workpack 7: blank seq>0 cleanup, board reset, deferred L2 boardOps, honest dispatch copy & UI polish', async () => {
  const os = await import('node:os')
  const prevHome = process.env.DSH_HOME
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-v400-wp7-'))
  process.env.DSH_HOME = tmpHome
  try {
    const state = await import('../src/server/core/chief-state.js')
    const { getChiefView } = await import('../src/server/core/chief-view.js')
    const { handleChiefAsk } = await import('../src/server/core/api-handlers-chief.js')
    const { createBoardStore } = await import('../src/server/board/board-store.js')
    const { createBoardActions } = await import('../src/server/board/board-actions.js')
    const { askOrCommandChief } = await import('../src/server/core/chief-commands.js')
    const { handleApprovalDecision } = await import('../src/server/core/chief-approvals.js')
    const { localAllocation, verifyTeam } = await import('../src/server/core/team-checks.js')

    // 1) isHostSessionUnmaterializedBlank ignores host seq bumps when blank:true & turns:0
    const blankBumped = 'sess-blank-seq4'
    const otherBlank = 'sess-blank-orphan'
    const realSid = 'sess-real-wp7'
    const sessionsMap = new Map([
      [blankBumped, { id: blankBumped, blank: true, seq: 4, turns: 0, lastPromptAt: 0 }],
      [otherBlank, { id: otherBlank, blank: true, seq: 3, turns: 0, lastPromptAt: 0 }],
      [realSid, { id: realSid, blank: false, seq: 2, turns: 1, lastPromptAt: Date.now() }],
    ])
    let renameCalls = 0
    const titleSvc = { get: () => ({ title: '旧标题' }), rename: async () => { renameCalls++ } }
    const agentsMap = new Map([[blankBumped, { session: { id: blankBumped } }], [otherBlank, { session: { id: otherBlank } }]])
    const rt = {
      get: key => {
        if (key === 'sessions') return { get: id => sessionsMap.get(id) || null, list: () => [...sessionsMap.values()] }
        if (key === 'sessionTitle') return titleSvc
        if (key === 'agents') return { get: id => agentsMap.get(id) || null }
        return null
      },
    }
    assert.equal(state.isHostSessionUnmaterializedBlank(rt, blankBumped), true)
    assert.equal(state.isHostSessionUnmaterializedBlank(rt, realSid), false)

    // 1b) Fallback via storages/session_projcache/sessions/<sid>.json when live session object omits `.blank`
    const projDir = path.join(tmpHome, 'storages', 'session_projcache', 'sessions')
    fs.mkdirSync(projDir, { recursive: true })
    const projBlankSid = 'sess-proj-blank'
    const projRealSid = 'sess-proj-real'
    fs.writeFileSync(path.join(projDir, `${projBlankSid}.json`), JSON.stringify({
      record: { rows: { sessionListMetadata: { seq: 5, val: { blank: true, lastPromptAt: null } }, sessionStats: { val: { turns: 0 } }, turnBoundary: { val: { lastTurn: 0 } } } },
    }))
    fs.writeFileSync(path.join(projDir, `${projRealSid}.json`), JSON.stringify({
      record: { rows: { sessionListMetadata: { seq: 9, val: { blank: false, lastPromptAt: Date.now() } }, sessionStats: { val: { turns: 2 } }, turnBoundary: { val: { lastTurn: 2 } } } },
    }))
    const flatRt = { get: k => k === 'sessions' ? { get: id => ({ id, seq: 5 }) } : null }
    assert.equal(state.isHostSessionUnmaterializedBlank(flatRt, projBlankSid), true)
    assert.equal(state.isHostSessionUnmaterializedBlank(flatRt, projRealSid), false)

    // 2) Real board store + actions wired with resetSessionBoardScratch & clearPendingForSession
    const boardStore = createBoardStore({ resolveRootSessionId: s => s })
    const boardActions = createBoardActions({
      ...boardStore,
      resolveRootSessionId: s => s,
      refreshSubagentTree: async () => [],
    })
    const makeDeps = () => ({
      runtime: rt,
      ...boardStore,
      ...boardActions,
      resolveRootSessionId: s => s,
      refreshSubagentTree: async () => [],
      getSessionCwd: () => tmpHome,
      sessionName: (_, s) => String(s || ''),
      listSessions: () => [],
      resolveAgentIdentity: () => null,
      appendBoardLog: (sid, text, by) => {
        const f = boardStore.boardFileFor(sid)
        boardStore.withBoardLock(f, () => {
          const b = boardStore.loadBoard(f)
          b.log.push({ at: Date.now(), by: by || 'chief', session: sid, text })
          boardStore.saveBoard(b, f)
        })
      },
      findLiveCallerAgent: (_, sid) => ({ id: sid, session: { id: sid } }),
      injectInto: async () => ({ ok: true, deliveredPhysical: true, mode: 'steer' }),
      stagePendingTransfer: (text, sid) => boardStore.writePending({ text, session: sid, at: Date.now() }),
      getLlm: () => ({
        models: async () => [{ provider: 'mock', id: 'chief' }],
        complete: async () => ({ text: '{}' }),
      }),
    })
    const deps = makeDeps()

    // Seed stale blank + board + pending transfer + bounds (bounds must be preserved)
    state.activateChiefSession(blankBumped, 'test')
    state.updateChiefConfig({ sessionId: blankBumped, sessionEnabled: true, permissionMode: 'strategist', modelRef: 'mock/chief', byUser: true, _fromUiPanel: true })
    state.activateChiefSession(otherBlank, 'test')
    state.updateChiefConfig({ sessionId: otherBlank, sessionEnabled: true, permissionMode: 'strategist', modelRef: 'mock/chief', byUser: true, _fromUiPanel: true })
    state.activateChiefSession(realSid, 'test')
    state.updateChiefConfig({ sessionId: realSid, sessionEnabled: true, permissionMode: 'strategist', modelRef: 'mock/chief', byUser: true, _fromUiPanel: true })
    boardActions.runAction({ action: 'bounds.add', field: 'forbidden', item: '不删生产库', session: blankBumped, by: 'user' })
    boardActions.runAction({ action: 'task.add', title: '残留任务', session: blankBumped, by: 'chief' })
    boardActions.runAction({ action: 'task.add', title: '其他空白残留', session: otherBlank, by: 'chief' })
    boardStore.writePending({ session: blankBumped, text: 'stale transfer', at: Date.now() })
    state.mutateChiefState(s => {
      state.ensureWorkspace(s, otherBlank).chat = [{ id: 'oc1', role: 'user', text: '旧空白残留', at: Date.now() }]
      state.ensureWorkspace(s, realSid).chat = [{ id: 'rc1', role: 'user', text: '真实会话', at: Date.now() }]
    })

    // 3) getChiefView(regenerate:true) must NOT rename unmaterialized blank session
    await getChiefView(deps, blankBumped, { regenerate: true, autoSummarize: false })
    assert.equal(renameCalls, 0, 'must never rename unmaterialized blank session')

    // 4) reset_chat with clearBoard:true & sweepAllBlank:true cleans board, pending, and other blank slot, keeping bounds & real chat
    let resetOut
    await handleChiefAsk({
      runtime: rt,
      ...boardStore,
      requirePost: () => true,
      readBody: async () => ({ session: blankBumped, quickAction: 'reset_chat', onlyIfBlank: false, clearBoard: true, sweepAllBlank: true }),
      resolveRootSessionId: s => s,
      markSessionActivated: () => {},
      makeChiefDeps: () => deps,
      sendJson: (_, status, value) => { resetOut = { status, value } },
    }, {}, {})
    assert.equal(resetOut.status, 200)
    assert.equal(resetOut.value.cleared, true)
    assert.equal(resetOut.value.boardCleared, true)
    assert.ok(resetOut.value.sweptBlankCount >= 1)
    assert.equal(boardStore.boardForSession(boardStore.boardFileFor(blankBumped)).tasks.length, 0)
    assert.deepEqual(boardStore.boardForSession(boardStore.boardFileFor(blankBumped)).bounds.forbidden, ['不删生产库'])
    assert.equal(boardStore.readPending(), null)
    assert.equal(state.loadChiefState().workspaces[otherBlank].chat.length, 0)
    assert.equal(boardStore.boardForSession(boardStore.boardFileFor(otherBlank)).tasks.length, 0)
    assert.equal(state.loadChiefState().workspaces[realSid].chat.length, 1)

    // 5) L2 pending relay: honest copy (no premature "已派发"), no duplicate "待逐项确认", boardOps deferred until approved
    const llmReplyJson = JSON.stringify({
      reply: '已把绘制小太阳网页的活儿派给主会话，落盘为 sun.html，稍等片刻即可验收。',
      relays: [{ target: 'lead', mode: 'steer', subject: '绘制小太阳', text: '创建 sun.html' }],
      boardOps: [
        { op: 'task.add', title: '绘制 sun.html' },
        { op: 'cursor.set', step: '已派发绘制任务给主会话', next: '等待完成' },
      ],
    })
    const l2Deps = {
      ...deps,
      callLlmOverride: async () => ({ ok: true, text: llmReplyJson, modelRef: 'mock/chief' }),
    }
    const askRes = await askOrCommandChief(l2Deps, {
      sessionId: blankBumped,
      text: '画一个小太阳 SVG 网页，保存成 sun.html',
      interactiveResult: true,
    })
    assert.equal(askRes.ok, true)
    assert.ok(!/已把.{0,24}派给主会话|稍等片刻即可验收/.test(askRes.reply), 'must replace premature dispatch claim')
    assert.match(askRes.reply, /允许本次操作/)
    assert.ok(!/待逐项确认/.test(askRes.reply), 'must not append duplicate permissionStatusNotes line')
    assert.equal(boardStore.boardForSession(boardStore.boardFileFor(blankBumped)).tasks.length, 0, 'task.add must be deferred while pending approval')
    assert.equal(boardStore.boardForSession(boardStore.boardFileFor(blankBumped)).cursor.step, '', 'cursor.set must be deferred while pending approval')
    const apr = state.loadChiefState().workspaces[blankBumped].pendingApprovals.find(a => a && a.status === 'pending')
    assert.ok(apr, 'must queue L2 approval')
    assert.equal(apr.deferredBoardOps.length, 2, 'deferredBoardOps must survive normalizePendingApproval')

    // Approve runs deferredBoardOps without payloadHash mismatch
    const approveRes = await handleApprovalDecision(l2Deps, { sessionId: blankBumped, approvalId: apr.id, decision: 'approve' })
    assert.equal(approveRes.ok, true)
    assert.equal(approveRes.executed, true)
    assert.equal(boardStore.boardForSession(boardStore.boardFileFor(blankBumped)).tasks.length, 1, 'deferredBoardOps must execute after approval')

    // 6) Rejecting an approval linked to a board task removes it
    const added = boardActions.runAction({ action: 'task.add', title: '待拒绝任务', session: blankBumped, by: 'chief' })
    const rejectApr = state.queueChiefApproval(blankBumped, {
      kind: 'relay',
      operationLabel: '调整主对话工作流（投递指令）',
      targetLabel: '主对话 (@lead)',
      reason: '测试拒绝清理',
      payload: { target: 'lead', text: 'test', taskId: added.task.id },
      by: 'chief',
    })
    const rejectRes = await handleApprovalDecision(l2Deps, { sessionId: blankBumped, approvalId: rejectApr.id, decision: 'reject' })
    assert.equal(rejectRes.ok, true)
    assert.ok(!boardStore.boardForSession(boardStore.boardFileFor(blankBumped)).tasks.some(t => t.id === added.task.id), 'rejected approval must remove linked todo task')

    // 7) localAllocation emits 预算（元） and passes verifyTeam
    const alloc = localAllocation('把1000元预算按3:7分给设计、制作，导出CSV')
    assert.equal(alloc.ok, true)
    assert.ok(alloc.artifact.columns.includes('预算（元）'))
    assert.equal(alloc.artifact.number, '预算（元）')
    assert.deepEqual(verifyTeam(alloc.artifact, { rows: 2, cents: 100000 }).errors, [])

    // 8) Client UI polish static assertions
    const pickersSrc = fs.readFileSync(path.join(PKG, 'src/client/components/modals/pickers.js'), 'utf8')
    assert.match(pickersSrc, /simple \? \{ id: 'chief', zh: '路由'/)
    assert.match(pickersSrc, /simple \? \{ id: 'advisor', zh: '顾问'/)
    assert.match(pickersSrc, /simple \? bi\('关闭（仅本对话停用）'/)
    const safetySrc = fs.readFileSync(path.join(PKG, 'src/client/components/modals/safety.js'), 'utf8')
    assert.match(safetySrc, /交由主对话执行任务/)
    assert.match(safetySrc, /当前主对话/)
    assert.match(safetySrc, /stopChiefSpeech\(\)/)
    const chiefApiSrc = fs.readFileSync(path.join(PKG, 'src/client/api/chief.js'), 'utf8')
    assert.match(chiefApiSrc, /stopChiefSpeech\(\)/)
    assert.match(chiefApiSrc, /clearBoard:\s*true,\s*sweepAllBlank:\s*true/)
    assert.match(simpleStyle, /:not\(\[data-c4-anchor="composer"\]\)/)
    assert.match(simpleStyle, /\.dnb-prose-kv-key\s*\{[\s\S]*?white-space:\s*nowrap;/)
    assert.match(simpleStyle, /button\[data-action="export"\]\s*\{/)
  } finally {
    process.env.DSH_HOME = prevHome
    fs.rmSync(tmpHome, { recursive: true, force: true })
  }
})

test('Workpack 8: 4 optional collab capabilities, advisor-off team bypass, deliverable sandbox, visuals, and 5-theme Full-Page canvas', async () => {
  const os = await import('node:os')
  const prevHome = process.env.DSH_HOME
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-wp8-'))
  const tmpWs = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-wp8-ws-'))
  process.env.DSH_HOME = tmpHome
  try {
    const { DEFAULT_TACTICAL_MODES, normalizeTacticalModes } = await import('../src/server/core/state-schema.js')
    const { controlTeam } = await import('../src/server/core/team-run.js')
    const { collectDeliveredWorkspaceFiles, readDeliverableFile, isSensitiveRelativePath } = await import('../src/server/core/delivered-files.js')

    // 1) Tactical mode persistence defaults & overrides
    assert.equal(DEFAULT_TACTICAL_MODES.advisorReviewEnabled, true)
    assert.equal(DEFAULT_TACTICAL_MODES.autoExternalHarness, false)
    assert.equal(DEFAULT_TACTICAL_MODES.multiSessionCollab, false)
    const norm = normalizeTacticalModes({ advisorReviewEnabled: false, autoExternalHarness: true, multiSessionCollab: true })
    assert.equal(norm.advisorReviewEnabled, false)
    assert.equal(norm.autoExternalHarness, true)
    assert.equal(norm.multiSessionCollab, true)

    // 2) controlTeam skips advisor LLM call when advisorReviewEnabled=false
    const calledRoles = []
    const sampleSpec = {
      title: '测试预算',
      columns: ['项目', '类别', '预算（元）'],
      rows: [['设计', '创意', 300], ['制作', '执行', 700]],
      views: ['table', 'bars'],
      number: '预算（元）',
      filter: '类别',
      total: true,
      check: false,
      format: 'csv',
    }
    const gen = async opts => {
      const role = opts.tierRole || opts.role || 'chief'
      calledRoles.push(role)
      const sys = opts.system || ''
      if (/你是独立专业执行者/.test(sys)) return { ok: true, text: JSON.stringify({ summary: '已完成拆分', findings: ['设计300元，制作700元'] }) }
      if (/你是交付负责人/.test(sys)) return { ok: true, text: JSON.stringify({ artifact: sampleSpec }) }
      return { ok: true, text: JSON.stringify({ verdict: 'pass', reason: 'ok' }) }
    }
    const started = controlTeam(
      'wp8-no-advisor',
      { action: 'start', text: '做一份两项预算清单，总金额1000元' },
      gen,
      () => true,
      tmpHome,
      null,
      { tasks: [{ role: '整理', goal: '整理两项' }, { role: '核对', goal: '核对金额' }] },
      Date.now(),
      null,
      { advisorReviewEnabled: false },
    )
    assert.equal(started.ok, true)
    let latestRun = started.run
    for (let i = 0; i < 40 && latestRun?.status === 'running'; i++) {
      await new Promise(r => setTimeout(r, 30))
      latestRun = controlTeam('wp8-no-advisor', { action: 'read' }, gen, () => true, tmpHome).run
    }
    assert.equal(latestRun.status, 'done', 'team run should complete without advisor')
    assert.ok(!calledRoles.includes('advisor'), 'advisor role must not be invoked when advisorReviewEnabled=false')
    assert.ok(latestRun.events.some(e => /跳过顾问复核/.test(e.detail || '')), 'skip event must be logged honestly')

    // 3) Deliverable file sandbox & path traversal / secret protection
    const okFile = path.join(tmpWs, 'demo.html')
    fs.writeFileSync(okFile, '<!doctype html><h1>OK</h1>', 'utf8')
    const envFile = path.join(tmpWs, '.env')
    fs.writeFileSync(envFile, 'SECRET=123', 'utf8')
    const keyFile = path.join(tmpWs, 'server.key')
    fs.writeFileSync(keyFile, 'PRIVATE', 'utf8')
    assert.equal(isSensitiveRelativePath('.env'), true)
    assert.equal(isSensitiveRelativePath('server.key'), true)
    assert.equal(isSensitiveRelativePath('api_token.txt'), true)
    assert.equal(isSensitiveRelativePath('../outside.txt'), true)
    assert.equal(isSensitiveRelativePath('demo.html'), false)

    const deliveredOk = readDeliverableFile(tmpWs, 'demo.html')
    assert.equal(deliveredOk.ok, true)
    assert.equal(deliveredOk.file.name, 'demo.html')
    assert.match(deliveredOk.file.mime, /text\/html/)
    assert.equal(Buffer.from(deliveredOk.file.contentBase64, 'base64').toString('utf8'), '<!doctype html><h1>OK</h1>')

    assert.equal(readDeliverableFile(tmpWs, '../package.json').ok, false)
    assert.equal(readDeliverableFile(tmpWs, '.env').ok, false)
    assert.equal(readDeliverableFile(tmpWs, 'server.key').ok, false)

    const mockDeps = {
      receipts: {
        summary: () => ({ latest: { written: ['demo.html', '.env', '../outside.html'], touched: [] }, recent: [] }),
      },
    }
    const collected = collectDeliveredWorkspaceFiles(mockDeps, 'wp8-sid', tmpWs, { tasks: [], memory: [] })
    assert.equal(collected.length, 1)
    assert.equal(collected[0].relPath, 'demo.html')
    assert.equal(collected[0].kind, 'web')

    // Also capture verified workspace files mentioned in recent chief/lead chat (e.g., shell redirection)
    const chatExtraFile = path.join(tmpWs, 'report.md')
    fs.writeFileSync(chatExtraFile, '# Report\n', 'utf8')
    const collectedWithChat = collectDeliveredWorkspaceFiles(
      { receipts: null },
      'wp8-sid',
      tmpWs,
      { tasks: [], memory: [] },
      [{ role: 'chief', text: '已生成 report.md，请查收（忽略 .env 与 ../outside.txt）' }],
    )
    assert.equal(collectedWithChat.length, 1)
    assert.equal(collectedWithChat[0].relPath, 'report.md')
    assert.equal(collectedWithChat[0].kind, 'doc')

    // 4) Prompt builder injects external harness & multi-session guidance when toggled on
    const pbSrc = fs.readFileSync(path.join(PKG, 'src/server/core/command-prompt-builder.js'), 'utf8')
    assert.match(pbSrc, /自主外部 Harness 协同 · 已开启/)
    assert.match(pbSrc, /多会话联合推进 · 已开启/)
    assert.match(pbSrc, /独立顾问复核 · 已由用户关闭/)

    // 5) Visual stage, collab controls, delivered files card render cleanly without jargon
    const richView = {
      ...baseView,
      chiefMeta: {
        sessionEnabled: true,
        permissionMode: 'strategist',
        tacticalModes: { advisorReviewEnabled: false, autoExternalHarness: true, multiSessionCollab: true },
        missionMeta: { isMapped: true, missionId: 'm1', title: '主页改版', generation: 2 },
      },
      secView: {
        chat: [{ id: 'c1', role: 'user', text: '做个风车' }],
        bubble: { enrolledHarnesses: [{ provider: 'codex', label: 'Codex', running: false }], availableHarnesses: [] },
        otherSessions: [{ id: 's2', name: '设计会话', status: 'idle', linked: true }],
        cluster: ['sess-unified', 's2'],
        deliveredFiles: collected,
      },
    }
    const pipeText = textOf(C4StagePipeline({ view: richView, board: { tasks: [] }, team: null, output: null, deliveredFiles: collected }))
    assert.match(pipeText, /收到目标/)
    assert.match(pipeText, /本机核验/)
    assert.ok(!/delegationId|childSessionId|chief_router/.test(pipeText))

    const topoNodes = all(C4LiveTopology({ view: richView, board: { tasks: [] }, team: null, output: null, deliveredFiles: collected }))
    assert.ok(topoNodes.some(n => n.type === 'svg' && n.props?.className === 'c4-topo-svg'))

    const metricsText = textOf(C4ProgressMetrics({ view: richView, board: { tasks: [] }, team: null, progress: null, deliveredFiles: collected }))
    assert.match(metricsText, /用时/)
    assert.match(metricsText, /成品/)
    assert.ok(!/%/.test(metricsText), 'unknown total must never fabricate percentage')

    const ribbonText = textOf(C4CollabRibbon({ view: richView, onOpenCollab: () => {} }))
    assert.match(ribbonText, /已关/)
    assert.match(ribbonText, /自主/)
    assert.match(ribbonText, /已连 1/)
    assert.match(ribbonText, /第2段/)

    const drawerText = textOf(C4CollabDrawer({ view: richView, open: true, onClose: () => {} }))
    assert.match(drawerText, /顾问独立复核/)
    assert.match(drawerText, /自主外部 Harness 协同/)
    assert.match(drawerText, /多开会话联合推进/)
    assert.match(drawerText, /换新对话续跑/)

    const delivNodes = all(C4DeliveredFilesCard({ view: richView, files: collected }))
    const delivText = textOf(delivNodes)
    assert.match(delivText, /demo\.html/)
    assert.ok(delivNodes.some(n => n.type === 'a' && n.props?.['data-c4-deliver-link'] === '1'), 'deliverable must render clickable hyperlink')
    assert.ok(delivNodes.some(n => n.type === 'button' && n.props?.className === 'c4-deliver-caret-btn'), 'deliverable must render split open-with dropdown trigger')
    assert.ok(!delivNodes.some(n => n.props?.className === 'c4-deliver-dl' || n.props?.className === 'c4-deliver-sub'), 'obsolete 3 surface buttons must be removed')
    assert.match(simpleStyle, /\.c4-root \.c4-deliver-row\s*\{[^}]*?border-radius:\s*10px;/)
    assert.doesNotMatch(simpleStyle, /\.c4-root \.c4-deliver-row\s*\{[^}]*?999px/)

    // 6) Full-Page two-column layout across all 5 themes
    for (const theme of ['class', 'slate', 'linen', 'glass', 'prism']) {
      const pageNodes = all(SimpleConversation({
        view: richView,
        board: { tasks: [] },
        composer: null,
        feed: '对话内容',
        isPage: true,
        v3Theme: theme,
        onOpenCollab: () => {},
      }))
      assert.ok(pageNodes.some(n => n.props?.className === 'c4-page-grid'), `theme ${theme} must render dual-column grid`)
      assert.ok(pageNodes.some(n => n.props?.className === 'c4-page-stage'), `theme ${theme} must render live right stage`)
      if (theme === 'prism') {
        assert.ok(pageNodes.some(n => n.props?.className === 'c4-prism-bar'), 'prism must render 4-segment solid accent bar')
      }
      assert.ok(simpleStyle.includes(`[data-c4-page="1"][data-cui-theme="${theme}"]`), `style.js must define Full-Page rules for ${theme}`)
    }
    assert.ok(!simpleStyle.includes('.out-preview'), 'style.js must remove obsolete .out-preview styles')

    // 7) Round 2 regressions: stale secView ignored when sessionId is empty, symmetric 3-node topology
    const staleEmptyNodes = all(SimpleConversation({
      view: { ...richView, sessionId: '' },
      board: { tasks: [] },
      composer: null,
      feed: '残留旧会话内容',
      isPage: true,
      v3Theme: 'slate',
      onOpenCollab: () => {},
    }))
    assert.ok(!staleEmptyNodes.some(n => n.props?.className === 'c4-page-grid'), 'empty sessionId must not leak stale dual-column view')
    assert.match(textOf(staleEmptyNodes.find(n => n.props?.className?.includes('c4-welcome'))), /今天想做点什么/)

    const symTopo = all(C4LiveTopology({ view: richView, board: { tasks: [] }, team: null, output: null, deliveredFiles: collected, v3Theme: 'slate' }))
    const leadNode = symTopo.find(n => n.type === 'text' && textOf(n).trim() === '主对话')
    assert.equal(leadNode?.props?.x, 180, '3-node topology must center lead node at top (x=180)')
    assert.ok(simpleStyle.includes('width: min(100%, clamp(1180px, 92vw, 1840px))'), 'Full-Page viewport fallback')
    assert.ok(simpleStyle.includes('flex: 1 1 auto;'), 'Right stage deliverable deck stretches full height')

    // 8) Round 3 regression: deliverables.js routes through single transport contract callChiefAction
    const delivSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/deliverables.js'), 'utf8')
    assert.match(delivSrc, /callChiefAction\(view\.sessionId,\s*'deliver_file'/)
    assert.ok(!/call\(['"]\/api\//.test(delivSrc), 'deliverables.js must not prefix /api/ in call()')
    const transportSrc = fs.readFileSync(path.join(PKG, 'src/client/api/transport.js'), 'utf8')
    assert.match(transportSrc, /export function callChiefAction[\s\S]*?call\('chief\/ask',\s*\{[\s\S]*?'content-type':\s*'application\/json'/)
    const chiefApiR3 = fs.readFileSync(path.join(PKG, 'src/client/api/chief/approvals-team.js'), 'utf8')
    assert.match(chiefApiR3, /c4DeliveryWatchUntil/)
  } finally {
    process.env.DSH_HOME = prevHome
    fs.rmSync(tmpHome, { recursive: true, force: true })
    fs.rmSync(tmpWs, { recursive: true, force: true })
  }
})

test('Workpack 9: two-tier autonomy switch, clickable topology, waiting-time companion feed, simple away modal, and SimSun serif', () => {
  const collabView = {
    ...baseView,
    chiefMeta: {
      sessionEnabled: true,
      permissionMode: 'strategist',
      runMode: 'patrol',
      tacticalModes: { advisorReviewEnabled: true },
    },
    secView: { chat: [], bubble: { enrolledHarnesses: [], availableHarnesses: [] }, otherSessions: [], cluster: [] },
  }
  const awayView = {
    ...collabView,
    chiefMeta: {
      ...collabView.chiefMeta,
      permissionMode: 'chief',
      runMode: 'managed',
      liveToolActivity: { running: true, lastTool: 'write_file' },
    },
  }
  assert.equal(c4CollabIsAwayManaged(collabView), false)
  assert.equal(c4CollabIsAwayManaged(awayView), true)

  // 1) Two-tier segmented switch uses radiogroup/radio (never pollutes aria-expanded)
  const swCollab = all(C4AutonomySwitch({ view: collabView, compact: true }))
  assert.ok(swCollab.some(n => n.props?.role === 'radiogroup' && n.props?.['data-away'] === '0'))
  assert.ok(!swCollab.some(n => n.props?.['aria-expanded'] !== undefined))
  assert.equal(swCollab.find(n => n.props?.['data-autonomy'] === 'collab')?.props?.['aria-checked'], true)
  assert.equal(swCollab.find(n => n.props?.['data-autonomy'] === 'away')?.props?.['aria-checked'], false)

  const swAway = all(C4AutonomySwitch({ view: awayView, compact: false }))
  assert.ok(swAway.some(n => n.props?.['data-c4-stop-away'] === '1'))
  assert.match(textOf(swAway), /暂停并切回协作/)

  // 2) SimpleHeader renders two-tier switch when session is active & enabled
  const hdrNodes = all(SimpleHeader({
    view: collabView,
    board: { tasks: [] },
    name: '参谋长',
    isPage: false,
    onLayout() {},
    onClose() {},
    onExpert() {},
    onToggleSession() {},
    themes: [{ key: 'slate', label: '精密蓝图', active: true }],
    onTheme() {},
  }))
  assert.ok(hdrNodes.some(n => n.type === C4AutonomySwitch))

  // 3) Clickable topology & Away hub styling + liveToolActivity keeps pipeline busy even with existing files
  let pickedNode = ''
  const topo = all(C4LiveTopology({
    view: awayView,
    board: { tasks: [] },
    team: null,
    output: null,
    deliveredFiles: [{ relPath: 'old.md', name: 'old.md', size: 10, kind: 'doc' }],
    v3Theme: 'linen',
    onSelectNode: id => { pickedNode = id },
  }))
  const advNode = topo.find(n => n.type === 'g' && textOf(n).includes('顾问把关'))
  assert.equal(advNode?.props?.role, 'button')
  advNode.props.onClick()
  assert.equal(pickedNode, 'advisor')
  assert.ok(topo.some(n => n.props?.className?.includes('c4-topo-hub') && n.props.className.includes('is-away')))
  assert.match(textOf(topo), /托管中/)

  const pipeBusy = textOf(C4StagePipeline({
    view: awayView,
    board: { tasks: [] },
    team: null,
    output: null,
    deliveredFiles: [{ relPath: 'old.md', name: 'old.md', size: 10, kind: 'doc' }],
  }))
  assert.match(pipeBusy, /正在推进制作/)

  // 4) Waiting-time companion feed shows human live action + interactive buttons, no raw internals
  let supplemented = ''
  const feedTree = all(C4LiveActivityFeed({
    view: awayView,
    board: { tasks: [] },
    team: null,
    progress: { canStop: true, stopKind: 'managed' },
    onOpenCollab() {},
    onStop() {},
    onQuickPrompt: p => { supplemented = p },
  }))
  const feedTxt = textOf(feedTree)
  assert.match(feedTxt, /正在写入或更新成品文件/)
  assert.match(feedTxt, /补充要求/)
  assert.match(feedTxt, /调配协同/)
  assert.match(feedTxt, /暂停接管/)
  assert.ok(!/write_file|delegationId|chief_router/.test(feedTxt))
  feedTree.find(n => n.props?.['data-live-action'] === 'supplement').props.onClick()
  assert.match(supplemented, /补充一点要求/)

  // 5) Simple AwayPresetConfirmModal strips emoji & L3 jargon while Expert keeps original
  const simpleModal = textOf(AwayPresetConfirmModal({
    view: { ...collabView, awayPresetModalOpen: true, awayPresetAgreed: false },
  }))
  assert.doesNotMatch(simpleModal, EMOJI_RE)
  assert.ok(!/\bL3\b/.test(simpleModal))
  assert.match(simpleModal, /开启「离桌托管」模式/)

  const expertModal = textOf(AwayPresetConfirmModal({
    view: { ...collabView, uiExperienceMode: 'expert', awayPresetModalOpen: true, awayPresetAgreed: false },
  }))
  assert.match(expertModal, /L3/)

  // 6) Linen Windows serif fallback & CSS rules present
  assert.ok(simpleStyle.includes('"SimSun"'))
  assert.ok(simpleStyle.includes('.c4-autonomy'))
  assert.ok(simpleStyle.includes('.c4-live-feed'))

  // 7) Round 5.1 polish: clean Simple Mode preset toasts, opaque hub backing, focused drawer highlight
  const chiefApiSrc = fs.readFileSync(path.join(PKG, 'src/client/api/chief.js'), 'utf8')
  assert.match(chiefApiSrc, /const presetMap = isSimpleConfigUi/)
  assert.match(chiefApiSrc, /已切换至「离桌托管」：自动推进免确认/)
  assert.match(chiefApiSrc, /已切换至「人机协作」：关键步骤会先请你确认/)
  const stageSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/stage-visuals.js'), 'utf8')
  assert.ok(stageSrc.includes('c4-topo-hub-opaque'))
  assert.ok(simpleStyle.includes('.c4-topo-hub-opaque'))
  const collabSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/collab-controls.js'), 'utf8')
  assert.ok(collabSrc.includes("'data-focused': focusSection === 'advisor'"))
  assert.ok(simpleStyle.includes('.c4-collab-sec[data-focused="1"]'))
})

test('Workpack 10: sanitized simple chat receipts, task elapsed/bars, welcome tier cards, live nudges, and 358px header', () => {
  // 1) formatSimpleChatText strips internal receipts without touching normal replies
  const compactRaw = '- 【✦ 智选压缩】#arch-mwxx2i32-1 (139K/1048K · 13%) SHA-256: abcdef'
  const compactOut = formatSimpleChatText(compactRaw)
  assert.equal(compactOut, '已自动整理上下文并保存阶段记录，继续推进更流畅。')
  assert.doesNotMatch(compactOut, /arch-|SHA-256|139K|智选压缩/)

  const allowOut = formatSimpleChatText('- 【✅ 已允许并执行】调整主对话工作流 · `@lead`\n  结果：已投递给 lead')
  assert.equal(allowOut, '已确认并交由后台开始执行。')
  assert.doesNotMatch(allowOut, /@lead/)

  const sleepOut = formatSimpleChatText('- 【🤖→⏸ 托管自动休眠】超时暂停')
  assert.equal(sleepOut, '离桌托管已按保护规则自动暂停，随时可继续。')

  assert.equal(formatSimpleChatText('- 【⛔ 已拒绝本次操作】详情'), '已拒绝本次操作。')
  assert.equal(formatSimpleChatText('普通回复内容保持原样。'), '普通回复内容保持原样。')

  // 2) C4ProgressMetrics computes real elapsed time and bars from board.tasks when team.run is null
  const t0 = Date.now() - 45_000
  const metricsTree = all(C4ProgressMetrics({
    view: baseView,
    board: {
      tasks: [
        { id: 't1', status: 'done', title: '编写网页动画', createdAt: t0, updatedAt: t0 + 18_000 },
        { id: 't2', status: 'done', title: '实测并保存成品', createdAt: t0 + 18_000, updatedAt: t0 + 42_000 },
      ],
    },
    team: null,
    output: null,
    progress: null,
    deliveredFiles: [],
  }))
  const metricsTxt = textOf(metricsTree)
  assert.match(metricsTxt, /42s/)
  assert.ok(metricsTree.some(n => n.props?.className === 'c4-dur-row'), 'must render real task duration bar rows')

  // 3) Welcome screen renders interactive tier cards without violating Workpack 1 rules
  const welcomeNodes = renderHome()
  const tierGroup = welcomeNodes.find(n => n.type === C4AutonomySwitch && n.props?.variant === 'cards')
  assert.ok(tierGroup, 'welcome screen must mount C4AutonomySwitch variant=cards')
  const cardTree = all(C4AutonomySwitch(tierGroup.props))
  const cardBtns = cardTree.filter(n => n.props?.className === 'c4-tier-card')
  assert.equal(cardBtns.length, 2)
  assert.doesNotMatch(textOf(cardTree), EMOJI_RE)
  assert.doesNotMatch(textOf(cardTree), INTERNAL_TERMS)
  assert.match(textOf(cardTree), /人机协作/)
  assert.match(textOf(cardTree), /离桌托管/)

  // 4) C4LiveActivityFeed renders live pulse bar and quick-nudge chips when busy
  let filledPrompt = ''
  const liveTree = all(C4LiveActivityFeed({
    view: {
      ...baseView,
      secBusy: true,
      chiefMeta: {
        ...baseView.chiefMeta,
        liveToolActivity: { running: true, lastTool: 'write_file', startedAt: Date.now() - 8000 },
      },
    },
    board: { tasks: [] },
    team: null,
    progress: { canStop: true, stopKind: 'managed' },
    onOpenCollab() {},
    onStop() {},
    onQuickPrompt: p => { filledPrompt = p },
  }))
  assert.ok(liveTree.some(n => n.props?.className === 'c4-live-pulse-bar'))
  assert.ok(liveTree.some(n => n.props?.className === 'c4-live-nudges'))
  const styleChip = liveTree.find(n => n.props?.['data-live-nudge'] === 'style')
  assert.ok(styleChip)
  styleChip.props.onClick()
  assert.match(filledPrompt, /调整配色风格/)

  // 5) 358px narrow rightbar compact rules exist in style.js
  assert.match(simpleStyle, /@container\s*\(max-width:\s*400px\)\s*\{[\s\S]*\.c4-root\s+\.c4-head\s*\{[\s\S]*\.c4-welcome-tiers/)
})

test('Workpack 11: atomic ResultCard Downloads export, quick-prompt prefix swap, and narrow away companion', async () => {
  const os = await import('node:os')
  const { saveExportedDocumentToDownloads } = await import('../src/server/core/delivered-files.js')

  // 1) saveExportedDocumentToDownloads sanitizes, auto-numbers, and blocks disallowed extensions/sizes
  const tmpDl = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-v400-dl-'))
  try {
    const first = saveExportedDocumentToDownloads('预算/分配:测试.csv', '项目,金额\n交通,500', { downloadsDir: tmpDl })
    assert.equal(first.ok, true)
    assert.equal(first.savedName, '分配测试.csv')
    assert.ok(fs.existsSync(first.savedPath))

    const second = saveExportedDocumentToDownloads('分配测试.csv', '项目,金额\n餐饮,300', { downloadsDir: tmpDl })
    assert.equal(second.ok, true)
    assert.equal(second.savedName, '分配测试 (1).csv')

    const badExt = saveExportedDocumentToDownloads('evil.exe', 'MZ', { downloadsDir: tmpDl })
    assert.equal(badExt.ok, false)
    assert.equal(badExt.status, 400)

    const tooBig = saveExportedDocumentToDownloads('big.md', 'a'.repeat(2 * 1024 * 1024 + 10), { downloadsDir: tmpDl })
    assert.equal(tooBig.ok, false)
    assert.equal(tooBig.status, 413)
  } finally {
    fs.rmSync(tmpDl, { recursive: true, force: true })
  }

  // 2) applyQuickPromptPrefix swaps known prefixes cleanly without stacking
  assert.equal(applyQuickPromptPrefix('补充一点要求：加阴影', '请调整配色风格：'), '请调整配色风格：加阴影')
  assert.equal(applyQuickPromptPrefix('补充一点要求：请调整配色风格：蓝色', '请补充更多细节：'), '请补充更多细节：蓝色')
  assert.equal(applyQuickPromptPrefix('保留原有文字', '补充一点要求：'), '补充一点要求：保留原有文字')

  // 3) ResultCard wires export_result_file through callChiefAction and keeps primary bar strictly ['修改', '导出']
  const rcSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/result-card.js'), 'utf8')
  assert.match(rcSrc, /callChiefAction\(output\.sid,\s*'export_result_file'/)
  assert.doesNotMatch(rcSrc, /预览/)

  // 4) Narrow SimpleConversation renders C4LiveActivityFeed when isAwayNow is true even without progress
  const narrowAway = all(SimpleConversation({
    view: {
      ...baseView,
      chiefMeta: { sessionEnabled: true, permissionMode: 'chief', runMode: 'managed', tacticalModes: { intervention: true } },
      secView: { chat: [{ id: 'u1', role: 'user', text: '测试' }], suggestions: [] },
    },
    board: { tasks: [] },
    isPage: false,
    composer: null,
    feed: { type: 'div', props: { children: '测试对话' } },
  }))
  assert.ok(narrowAway.some(n => n.type === C4LiveActivityFeed), 'narrow Away mode must always show C4LiveActivityFeed with takeover control')

  // 5) Round 8: enabled advisor topology node & edge get ready tone, advisor pill styled
  const readyTopo = all(C4LiveTopology({
    view: {
      ...baseView,
      chiefMeta: { sessionEnabled: true, advisorEnabled: true, advisorDisabled: false, tacticalModes: { advisorReviewEnabled: true } },
    },
    board: { tasks: [] },
    team: null,
    output: null,
    deliveredFiles: [],
    v3Theme: 'prism',
  }))
  const advReadyNode = readyTopo.find(n => n.type === 'g' && textOf(n).includes('顾问把关'))
  assert.equal(advReadyNode?.props?.['data-tone'], 'ready')
  assert.ok(readyTopo.some(n => n.type === 'path' && n.props?.className?.includes('is-ready')))
  assert.ok(simpleStyle.includes('.c4-topo-node[data-tone="ready"]'))
  assert.ok(simpleStyle.includes('.c4-model-role-row[data-muted="1"]'))
})

test('Expert Mode Lightening & Visual Pulse: honest metrics, compact model bar, quiet composer', () => {
  // 1) Disabled session hides pulse hero cleanly
  assert.equal(CuiExpertPulseHero({
    view: { ...baseView, uiExperienceMode: 'expert', chiefMeta: { sessionEnabled: false } },
    board: { tasks: [] },
    sec: {},
  }), null)

  // 2) Idle empty state avoids fabricated percentages and renders 4 mini topology nodes
  const idleData = deriveExpertPulseData({
    view: { ...baseView, uiExperienceMode: 'expert' },
    board: { tasks: [] },
    sec: {},
  })
  assert.equal(idleData.pct, null)
  assert.equal(idleData.total, 0)
  const idleTree = all(CuiExpertPulseHero({
    view: { ...baseView, uiExperienceMode: 'expert' },
    board: { tasks: [] },
    sec: {},
  }))
  assert.ok(idleTree.some(n => n.props?.['data-cui-expert-pulse'] === '1'))
  assert.equal(idleTree.filter(n => n.props?.className === 'cui-exp-topo-node').length, 4)
  assert.doesNotMatch(textOf(idleTree), /%/)

  // 3) Mixed task statuses render exact ratio, segments, and mini bar
  const mixedTasks = [
    { id: 't1', status: 'done', title: '完成调研' },
    { id: 't2', status: 'doing', title: '编写模块' },
    { id: 't3', status: 'blocked', title: '待确认接口' },
    { id: 't4', status: 'todo', title: '收尾验证' },
  ]
  const mixedData = deriveExpertPulseData({
    view: {
      ...baseView,
      uiExperienceMode: 'expert',
      chiefMeta: { ...(baseView.chiefMeta || {}), runMode: 'managed' },
      subagents: [
        { name: 'lead', isLead: true, status: 'running' },
        { name: 'sub-ui', isLead: false, status: 'running' },
      ],
    },
    board: { tasks: mixedTasks },
    sec: {
      deliveredFiles: [{ relPath: 'out.html', name: 'out.html', size: 1200, kind: 'web' }],
      llmLedger: { totalCalls: 3, totalTokens: 12400, managedRun: { maxCalls: 12 } },
    },
    focusTask: mixedTasks[2],
  })
  assert.equal(mixedData.pct, 25)
  assert.equal(mixedData.runningSubagents, 1)
  assert.equal(mixedData.deliveredCount, 1)
  assert.equal(mixedData.budgetRatio, 0.25)
  const mixedTree = all(CuiExpertPulseHero({
    view: { ...baseView, uiExperienceMode: 'expert', chiefMeta: { ...(baseView.chiefMeta || {}), runMode: 'managed' } },
    board: { tasks: mixedTasks },
    sec: {
      deliveredFiles: [{ relPath: 'out.html', name: 'out.html', size: 1200, kind: 'web' }],
      llmLedger: { totalCalls: 3, totalTokens: 12400, managedRun: { maxCalls: 12 } },
    },
    focusTask: mixedTasks[2],
  }))
  assert.ok(textOf(mixedTree).includes('1/4'))
  assert.ok(textOf(mixedTree).includes('25%'))
  assert.ok(mixedTree.some(n => n.props?.className === 'cui-exp-mini-bar'))
  assert.ok(mixedTree.some(n => n.props?.className?.includes('cui-exp-tel-usage')))

  // 4) Running with zero tasks uses spinner arc without fake percentage
  const spinTree = all(CuiExpertPulseHero({
    view: { ...baseView, uiExperienceMode: 'expert', secBusy: true },
    board: { tasks: [] },
    sec: {},
  }))
  assert.ok(spinTree.some(n => n.props?.className?.includes('is-spinner')))
  assert.doesNotMatch(textOf(spinTree), /%/)

  // 5) Expert ChiefTab mounts CuiExpertPulseHero and compact dual-slot model bar
  const expertTabNodes = all(ChiefTab({
    view: {
      ...baseView,
      uiExperienceMode: 'expert',
      chiefMeta: { sessionEnabled: true, permissionMode: 'strategist', runMode: 'patrol' },
      secView: { chat: [], suggestions: [] },
    },
    board: { tasks: mixedTasks },
    themeId: 'linen',
  }))
  assert.ok(expertTabNodes.some(n => n.type === CuiExpertPulseHero), 'Expert ChiefTab must mount CuiExpertPulseHero')
  const modelBar = expertTabNodes.find(n => n.props?.['data-cui-home-model-bar'] === '1')
  assert.ok(modelBar && modelBar.props['data-compact'] === '1', 'Expert model bar uses compact single-row layout')
  assert.ok(expertTabNodes.some(n => n.props?.['data-cui-home-model-slot'] === 'chief'))
  assert.ok(expertTabNodes.some(n => n.props?.['data-cui-home-model-slot'] === 'advisor'))
  assert.ok(expertTabNodes.some(n => n.props?.['data-cui-expert-home'] === '1'))

  // 6) Expert composer quiets auto usage note while keeping legacy contract, lead warning & quick chips
  const autoExpComp = all(ChiefComposerBar({ view: { ...baseView, uiExperienceMode: 'expert', secTarget: 'auto' }, minimal: false }))
  const autoNote = autoExpComp.find(n => n.props?.className === 'dnb-sec-usage-note')
  assert.ok(autoNote && autoNote.props['data-quiet'] === '1', 'auto expert composer quiets usage note visually')
  assert.ok(autoExpComp.some(n => n.props?.['data-cui-quick-smart-compact'] === '1'))
  const leadExpComp = all(ChiefComposerBar({ view: { ...baseView, uiExperienceMode: 'expert', secTarget: 'lead' }, minimal: false }))
  const leadNote = leadExpComp.find(n => n.props?.className === 'dnb-sec-usage-note')
  assert.ok(leadNote && leadNote.props['data-quiet'] === '0', 'lead expert composer keeps prominent host permission note')
})

test('Simple Return-to-Home, Linen Editorial Serif Font, Version & Star Contract', () => {
  // 1) Switching from Expert non-home tab back to Simple resets directly to home
  patch({ uiExperienceMode: 'expert', tab: 'missions', settingsOpen: true, classicSimple: true })
  saveUiExperienceMode('simple', { silent: true })
  assert.equal(store.uiExperienceMode, 'simple')
  assert.equal(store.tab, 'chief')
  assert.equal(store.settingsOpen, false)
  assert.equal(store.classicSimple, false)

  // 2) Linen editorial serif font includes both Noto Serif SC and Windows SimSun/STSong fallbacks
  assert.match(CUI_THEMES.linen.fontTitle, /Noto Serif SC/i)
  assert.match(CUI_THEMES.linen.fontTitle, /SimSun/i)
  assert.match(CUI_THEMES.linen.fontTitle, /STSong/i)
  assert.match(simpleStyle, /\[data-cui-theme="linen"\][\s\S]*cui-simple-qa-a-body[\s\S]*var\(--c4-font-title\)/)

  // 3) SimpleHeader keeps version pill (v4.0.0) and GitHub Star button node
  const starStub = { type: 'a', props: { className: 'dnb-star-btn cui-star-icon-btn', 'data-test-star': '1', children: 'Star' } }
  const hdr = all(SimpleHeader({
    view: { ...baseView, chiefMeta: { sessionEnabled: true, runMode: 'patrol' } },
    board: { tasks: [] },
    name: '参谋长',
    version: '4.0.0',
    githubStarNode: starStub,
    isPage: true,
    onLayout() {},
    onClose() {},
    onExpert() {},
    themes: [],
    onTheme() {},
  }))
  const verPill = hdr.find(n => n.props?.['data-c4-ver'] === '1')
  assert.ok(verPill && textOf(verPill).includes('v4.0.0'), 'SimpleHeader must expose version pill v4.0.0')
  assert.ok(hdr.some(n => n.props?.['data-test-star'] === '1'), 'SimpleHeader must mount githubStarNode')
})

test('Three-Tier Settings, Simple Full-Page / Expert Sidebar Defaults & Live Bug Regressions', async () => {
  // 1) Server best-practice defaults enabled by default while honoring explicit off overrides
  const { DEFAULT_TACTICAL_MODES, normalizeTacticalModes } = await import('../src/server/core/state-schema.js')
  assert.equal(DEFAULT_TACTICAL_MODES.autoCompact, true)
  assert.equal(DEFAULT_TACTICAL_MODES.smartCompact, true)
  assert.equal(DEFAULT_TACTICAL_MODES.coldResumeEnabled, true)
  assert.equal(DEFAULT_TACTICAL_MODES.coldResumeAutoSilent, true)
  assert.equal(DEFAULT_TACTICAL_MODES.subagentAutoRetireEnabled, true)
  assert.equal(normalizeTacticalModes({}).smartCompact, true)
  assert.equal(normalizeTacticalModes({ autoCompact: false }).autoCompact, false)
  assert.equal(normalizeTacticalModes({ autoCompact: false }).smartCompact, false)
  assert.equal(normalizeTacticalModes({ autoCompact: true, smartCompact: false }).smartCompact, false)
  const reviewSrc = fs.readFileSync(path.join(PKG, 'src/server/core/chief-review.js'), 'utf8')
  assert.match(reviewSrc, /const canExecuteSmartCompact = permModeBefore === 'strategist' \|\| permModeBefore === 'chief'/)
  assert.match(reviewSrc, /const smartCoManaged = Boolean\(tactical\.smartCompact && canExecuteSmartCompact\)/)

  // 2) Mode-aware surface routing: Simple defaults Full-Page, Expert defaults Right Sidebar
  const storeSrc = fs.readFileSync(path.join(PKG, 'src/client/store.js'), 'utf8')
  assert.match(storeSrc, /if \(placement === 'both' && !isExpert\)[\s\S]*openChiefInMainPage\(\)/)
  assert.match(storeSrc, /if \(next === 'simple' && !store\.convView && store\.panel !== SIDE_ID\)[\s\S]*openChiefInMainPage\(\)/)
  assert.match(storeSrc, /if \(next === 'expert' && \(store\.convView \|\| store\.panel === SIDE_ID\)\)[\s\S]*openChiefInRightbar\(\)/)

  // 3) Three-tier settings UI markers preserved and folded properly
  const settingsSrc = fs.readFileSync(path.join(PKG, 'src/client/tabs/settings.js'), 'utf8')
  assert.match(settingsSrc, /data-cui-auto-maint-banner/)
  assert.match(settingsSrc, /data-cui-reset-auto-maint/)
  assert.match(settingsSrc, /const \[hygieneOpen, setHygieneOpen\] = React\.useState\(false\)/)
  assert.match(settingsSrc, /const \[ledgerOpen, setLedgerOpen\] = React\.useState\(true\)/)
  assert.match(settingsSrc, /const \[safetyOpen, setSafetyOpen\] = React\.useState\(true\)/)
  assert.ok(!settingsSrc.match(/data-cui-auto-maint-banner[\s\S]*?'安全底线'/), 'auto-maint banner must not claim safety guard is fixed default')
  const homeSrcCheck = fs.readFileSync(path.join(PKG, 'src/client/simple/home.js'), 'utf8')
  assert.ok(homeSrcCheck.includes('data-c4-safety-toggle'), 'SimpleHeader must expose explicit safety toggle')
  const nativeSettingsSrc = fs.readFileSync(path.join(PKG, 'src/client/v3/settings-section.js'), 'utf8')
  assert.match(nativeSettingsSrc, /data-cui-ns-auto-maint/)
  assert.match(nativeSettingsSrc, /data-cui-ns-auto-maint-note/)
  assert.match(nativeSettingsSrc, /data-cui-simple-safety-switch/)

  // 4) Elapsed spike regression: fresh busy turn must NOT inherit ancient historical task/message timestamps
  const { deriveSimpleConsoleState } = await import('../src/client/simple/console-state.js')
  const now = Date.now()
  const oldStart = now - 348 * 60_000
  const freshSnap = deriveSimpleConsoleState({
    view: {
      ...baseView,
      secBusy: true,
      secBusyStartedAt: now - 4_000,
      secView: { chat: [{ id: 'u-old', role: 'user', text: '旧任务', at: oldStart }] },
    },
    board: {
      tasks: [
        { id: 'old-1', status: 'done', title: '旧步骤1', createdAt: oldStart, updatedAt: oldStart + 60_000 },
        { id: 'old-2', status: 'done', title: '旧步骤2', createdAt: oldStart + 60_000, updatedAt: oldStart + 120_000 },
      ],
    },
    now,
  })
  assert.equal(freshSnap.freshTurnPending, true)
  assert.ok((now - freshSnap.timing.elapsedAnchor) < 10_000, 'elapsedAnchor must track current turn start, not 348m ago')
  assert.equal(freshSnap.timing.durationRows.length, 0, 'fresh turn must not render stale duration bars from previous turn')

  // 5) Flat batch fake duration bars (all ~17m35s) suppressed
  const batchStart = now - 1055_000
  const flatSnap = deriveSimpleConsoleState({
    view: { ...baseView, secBusy: true, secBusyStartedAt: batchStart },
    board: {
      tasks: [
        { id: 'b1', status: 'done', title: '步骤A', createdAt: batchStart, updatedAt: batchStart + 1055_000 },
        { id: 'b2', status: 'done', title: '步骤B', createdAt: batchStart, updatedAt: batchStart + 1056_000 },
        { id: 'b3', status: 'done', title: '步骤C', createdAt: batchStart, updatedAt: batchStart + 1056_000 },
      ],
    },
    now,
  })
  assert.equal(flatSnap.timing.durationRows.length, 0, 'flat batch durations must be suppressed')

  // 5b) liveToolActivity.phases provides real per-phase duration bars even when board.tasks is empty/flat
  const phaseSnap = deriveSimpleConsoleState({
    view: {
      ...baseView,
      secBusy: true,
      secBusyStartedAt: now - 35_000,
      chiefMeta: {
        sessionEnabled: true,
        liveToolActivity: {
          running: true,
          startedAt: now - 35_000,
          lastTool: 'write_file',
          phases: [
            { key: 'read', startedAt: now - 35_000, updatedAt: now - 25_000, endedAt: now - 25_000, segStart: 0, ms: 10_000, count: 3, lastTarget: 'base.js' },
            { key: 'write', startedAt: now - 25_000, updatedAt: now - 1_000, endedAt: 0, segStart: now - 25_000, ms: 0, count: 2, lastTarget: 'home.js' },
          ],
        },
      },
    },
    board: { tasks: [] },
    now,
  })
  assert.equal(phaseSnap.timing.durationRows.length, 2, 'must render real phase duration bars from liveToolActivity.phases')
  assert.equal(phaseSnap.timing.durationRows[0].label, '查阅资料')
  assert.equal(phaseSnap.timing.durationRows[1].label, '编写制作')
  assert.ok(phaseSnap.timing.durationRows[1].ms >= 24_000)

  // 5c) board-schema & board-actions preserve real startedAt / completedAt timestamps
  const boardSchemaSrc = fs.readFileSync(path.join(PKG, 'src/server/board/board-schema.js'), 'utf8')
  const boardActionsSrc = fs.readFileSync(path.join(PKG, 'src/server/board/board-actions.js'), 'utf8')
  assert.match(boardSchemaSrc, /startedAt:\s*typeof task\.startedAt === 'number'/)
  assert.match(boardSchemaSrc, /completedAt:\s*typeof task\.completedAt === 'number'/)
  assert.match(boardActionsSrc, /prevStatus !== 'done' && task\.status === 'done'\) task\.completedAt = updTs/)

  // 6) Pulse bar deduplication & wording cleanup
  const pulseFeed = all(C4LiveActivityFeed({
    view: { ...baseView, secBusy: true, secBusyStartedAt: now - 5_000, chiefMeta: { sessionEnabled: true, liveToolActivity: { running: true, lastTool: 'run_command', startedAt: now - 3_000 } } },
    board: { tasks: [] },
    team: null,
    progress: null,
  }))
  const pulseTxt = textOf(pulseFeed.find(n => n.props?.className === 'c4-live-pulse-bar'))
  assert.equal(pulseTxt.includes('核验检查'), false, 'must drop redundant 核验检查 wording')
  const listNode = pulseFeed.find(n => n.props?.className === 'c4-live-feed-list')
  assert.equal(Boolean(listNode && textOf(listNode).includes(pulseTxt)), false, 'feed list must not duplicate pulse bar row')

  // 7) Live running background tasks must not show misleading "有事项待处理" or bisect English words
  const runningBlockedProg = aggregateSimpleProgress({
    view: { ...baseView, chiefMeta: { sessionEnabled: true, liveToolActivity: { running: true, lastTool: 'write_file' } } },
    board: {
      tasks: [
        { id: 't1', status: 'blocked', title: '检查响应式布局与 prefers-reduced-motion 兼容样式是否全部到位并且完成测试', createdAt: now - 5000 },
        { id: 't2', status: 'todo', title: '收尾', createdAt: now - 4000 },
      ],
    },
  })
  assert.equal(runningBlockedProg.tone, 'active')
  assert.ok(!runningBlockedProg.statusText.includes('有事项待处理'))

  // 8) Full-page CSS caps & modal width caps enforced
  const modalCss = fs.readFileSync(path.join(PKG, 'src/client/styles/modals.js'), 'utf8')
  assert.match(modalCss, /width:\s*min\(100%,\s*520px\)/)
  assert.match(modalCss, /width:\s*min\(440px,/)
  assert.match(modalCss, /width:\s*min\(480px,/)
  for (const selector of ['.c4-flow.c4-flow-page', '.c4-alerts']) {
    const rule = simpleStyle.split('[data-c4-page="1"] ').find(part => part.split('{')[0].trim().endsWith(selector))
    assert.ok(rule?.split('}')[0].includes('width: min(100%, clamp(1180px, 92cqw, 1840px))'), selector + ' follows panel width')
  }
  assert.ok(simpleStyle.includes('--c4-split-left, 48%'))
  assert.ok(simpleStyle.includes('c4-page-splitter'))
  assert.doesNotMatch(simpleStyle, /max-width:\s*min\(100%,\s*1680px\)/)

  // 9) SimpleHeader exposes standalone dual-tab Settings panel & removes toggle-session; deliverables stay below stage card
  const homeSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/home.js'), 'utf8')
  assert.ok(homeSrc.includes('data-c4-prefs-panel'))
  assert.ok(homeSrc.includes('data-c4-prefs-tab'))
  assert.ok(homeSrc.includes("AMBIENT_EMPTY_DECISIONS = new Set(['session_disabled', 'safety_guard'"), 'empty chat with global safety reminder must still render StartPage')
  assert.ok(!homeSrc.includes("'data-menu-item': 'prefs'"))
  assert.ok(homeSrc.includes('data-c4-auto-maint-note'))
  assert.ok(homeSrc.includes('data-c4-clean-artifacts'))
  assert.ok(homeSrc.indexOf('data-c4-safety-toggle') < homeSrc.indexOf('data-c4-clean-artifacts'), 'clean artifacts switch must sit right below safety toggle')
  assert.ok(!homeSrc.includes("id: 'toggle-session'"), 'SimpleHeader menu must remove 在本对话停用 button')
  assert.ok(!homeSrc.includes("'在本对话停用'"), 'SimpleHeader menu must not contain 在本对话停用 label')
  assert.ok(homeSrc.indexOf('h(\'section\', { className: \'c4-stage-card\' }') < homeSrc.indexOf('ref: deliverDeckRef'), 'deliverables area must sit back below stage card')

  // 10) Clean intermediate artifacts switch across schema, router, digest, settings & toast
  const { buildLeadDelegationRelay } = await import('../src/server/core/simple-router.js')
  const { renderDigestParts } = await import('../src/server/memory/digest.js')
  assert.equal(DEFAULT_TACTICAL_MODES.cleanIntermediateArtifacts, true)
  assert.equal(normalizeTacticalModes({}).cleanIntermediateArtifacts, true)
  assert.equal(normalizeTacticalModes({ cleanIntermediateArtifacts: false }).cleanIntermediateArtifacts, false)
  assert.match(buildLeadDelegationRelay('做个钟表网页', { cleanIntermediateArtifacts: true }).text, /交付清场/)
  assert.doesNotMatch(buildLeadDelegationRelay('做个钟表网页', { cleanIntermediateArtifacts: false }).text, /交付清场/)
  assert.match(renderDigestParts({ tasks: [], plan: [] }, { cleanIntermediateArtifacts: true }).fullText, /交付清场已开启/)
  assert.doesNotMatch(renderDigestParts({ tasks: [], plan: [] }, { cleanIntermediateArtifacts: false }).fullText, /交付清场已开启/)
  assert.match(formatChiefConfigToast({ tacticalModes: { cleanIntermediateArtifacts: true } }, { isSimpleUi: true }), /清理中间产物/)
  assert.match(formatChiefConfigToast({ tacticalModes: { cleanIntermediateArtifacts: false } }, { isSimpleUi: true }), /保留中间产物/)
  assert.ok(fs.readFileSync(path.join(PKG, 'src/client/v3/settings-section.js'), 'utf8').includes('data-cui-simple-clean-artifacts'))
  assert.ok(fs.readFileSync(path.join(PKG, 'src/client/tabs/settings.js'), 'utf8').includes('data-cui-clean-artifacts-switch'))
  const chiefApiSrc = fs.readFileSync(path.join(PKG, 'src/client/api/chief.js'), 'utf8')
  assert.match(chiefApiSrc, /typeof nextCfg\.tacticalModes\.cleanIntermediateArtifacts === 'boolean' && Object\.keys\(nextCfg\.tacticalModes\)\.length === 1/)
  assert.match(chiefApiSrc, /staleBackendDetected:\s*true[\s\S]{0,180}交付时清理中间产物/)

  // End-to-end persistence toggle via applyUpdateChiefConfig (session + global)
  const { applyUpdateChiefConfig } = await import('../src/server/core/state-config-mutations.js')
  const { resolveWorkspaceConfig } = await import('../src/server/core/state-schema.js')
  const memState = { config: { tacticalModes: { ...DEFAULT_TACTICAL_MODES } }, workspaces: {} }
  const memOps = {
    mutateChiefState: fn => fn(memState),
    ensureWorkspace: (st, key) => (st.workspaces[key] ||= { config: null, auditLog: [] }),
    pushAuditToWs: (ws, entry) => { ws.auditLog.push(entry) },
  }
  const offSess = applyUpdateChiefConfig({ sessionId: 'sess-clean-toggle', _fromUiPanel: true, byUser: true, tacticalModes: { cleanIntermediateArtifacts: false } }, memOps)
  assert.equal(offSess.ok, true)
  assert.equal(offSess.config.tacticalModes.cleanIntermediateArtifacts, false)
  assert.equal(resolveWorkspaceConfig(memState, 'sess-clean-toggle').tacticalModes.cleanIntermediateArtifacts, false)
  const onSess = applyUpdateChiefConfig({ sessionId: 'sess-clean-toggle', _fromUiPanel: true, byUser: true, tacticalModes: { cleanIntermediateArtifacts: true } }, memOps)
  assert.equal(onSess.ok, true)
  assert.equal(onSess.config.tacticalModes.cleanIntermediateArtifacts, true)
  assert.equal(resolveWorkspaceConfig(memState, 'sess-clean-toggle').tacticalModes.cleanIntermediateArtifacts, true)
  const offGlob = applyUpdateChiefConfig({ sessionId: 'global', _fromUiPanel: true, byUser: true, tacticalModes: { cleanIntermediateArtifacts: false } }, memOps)
  assert.equal(offGlob.ok, true)
  assert.equal(offGlob.config.tacticalModes.cleanIntermediateArtifacts, false)
  const onGlob = applyUpdateChiefConfig({ sessionId: 'global', _fromUiPanel: true, byUser: true, tacticalModes: { cleanIntermediateArtifacts: true } }, memOps)
  assert.equal(onGlob.ok, true)
  assert.equal(onGlob.config.tacticalModes.cleanIntermediateArtifacts, true)

  // 11) Deliverable open-with allowlist & path traversal safety
  const os = await import('node:os')
  const { listAvailableOpenWithApps, openDeliverableFile } = await import('../src/server/core/delivered-files.js')
  const fakeApps = [
    { id: 'edge', label: 'Microsoft Edge', group: 'browser', execPath: 'C:\\Edge\\msedge.exe' },
    { id: 'vscode', label: 'Visual Studio Code', group: 'editor', execPath: 'C:\\Code\\Code.exe' },
  ]
  const htmlApps = listAvailableOpenWithApps('.html', { platform: 'win32', discoveredApps: fakeApps })
  assert.deepEqual(htmlApps.map(a => a.id), ['default', 'edge', 'vscode'])
  const tmpWs = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-open-'))
  try {
    fs.writeFileSync(path.join(tmpWs, 'demo.html'), '<h1>ok</h1>')
    const calls = []
    const mockSpawn = (cmd, args) => { calls.push({ cmd, args }); return { unref() {} } }
    assert.equal(openDeliverableFile(tmpWs, '../secret.txt', { spawnFn: mockSpawn }).ok, false)
    assert.equal(openDeliverableFile(tmpWs, 'demo.html', { appId: 'evil-bin', spawnFn: mockSpawn, platform: 'win32', discoveredApps: fakeApps }).ok, false)
    assert.equal(openDeliverableFile(tmpWs, 'demo.html', { action: 'open', appId: 'default', spawnFn: mockSpawn, platform: 'win32', discoveredApps: fakeApps }).ok, true)
    assert.equal(calls[0].cmd, 'explorer.exe')
    assert.equal(openDeliverableFile(tmpWs, 'demo.html', { action: 'open', appId: 'edge', spawnFn: mockSpawn, platform: 'win32', discoveredApps: fakeApps }).ok, true)
    assert.equal(calls[1].cmd, 'C:\\Edge\\msedge.exe')
    assert.equal(openDeliverableFile(tmpWs, 'demo.html', { action: 'reveal', spawnFn: mockSpawn, platform: 'win32', discoveredApps: fakeApps }).ok, true)
    assert.ok(calls[2].args[0].startsWith('/select,'))
  } finally {
    fs.rmSync(tmpWs, { recursive: true, force: true })
  }
})

test('Console isolates turns, ticks live phases over a closed board and honors completion timestamps', async () => {
  const { deriveSimpleConsoleState } = await import('../src/client/simple/console-state.js')
  const now = Date.now()
  const old = now - 348 * 60000
  const board = { tasks: [{ id: 't', status: 'done', createdAt: old, startedAt: old + 1000, completedAt: old + 8000, updatedAt: old + 30000 }] }
  const view = { sessionId: 's', secBusy: true, secBusyStartedAt: now - 5000 }
  const stale = deriveSimpleConsoleState({ view: { ...view, chiefMeta: { liveToolActivity: { running: true, startedAt: old } } },
    board, now, progress: { elapsedFrom: old } })
  assert.equal(stale.timing.elapsedAnchor, now - 5000)
  assert.equal(stale.live, null)
  assert.deepEqual(stale.timing.durationRows, [])
  const liveToolActivity = { running: true, startedAt: now - 4000, phases: [
    { key: 'read', startedAt: old, ms: 90000 },
    { key: 'plan', startedAt: now - 4000, ms: 700 },
    { key: 'verify', segStart: now - 2000, ms: 300 },
  ] }
  const tick = deriveSimpleConsoleState({ view: { ...view, chiefMeta: { liveToolActivity } }, board, now: now + 1000 })
  assert.deepEqual(tick.timing.durationRows.map(r => r.ms), [700, 3300])
  assert.equal(tick.stepStates[2], 'active')
  assert.equal(deriveSimpleConsoleState({ board, now }).timing.durationRows[0].ms, 7000)
})
