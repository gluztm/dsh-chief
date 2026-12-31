// @ts-check
/**
 * src/client/tabs/chief/expert-visuals.js — 专家模式轻量化高可视化态势组件
 *
 * 严格基于真实数据渲染（零编造百分比）：
 *   - 48x48 SVG 多段任务进度环（完成 / 进行 / 受阻 / 待办，运行中无任务时呈柔和活动弧）
 *   - 4 节点微缩协作链路（主对话 / 参谋 / 复核 / 协同，支持一键跳转或点选模型）
 *   - 单行柔和状态与负载仪表胶囊（权限档位 / 运行模式 / 真实调用用量 / 产物数量）
 */
import { React, h } from '../../react-runtime.js'
import { bi } from '../../i18n.js'
import { deriveSimpleConsoleState, c4StageFormatElapsed, c4StagePlain } from '../../simple/console-state.js'
import { patch } from '../../store.js'
import { clampTitle } from '../../utils.js'
import { TelemetryCockpit, deriveTelemetryViewModel, fmtTelemetryMs, fmtTelemetryTps } from '../../components/TelemetryCockpit.js'

const RING_SIZE = 50
const RING_R = 20
const RING_CIRC = 2 * Math.PI * RING_R

/**
 * 格式化 token 数量为简短字符串。
 * @param {number} n
 * @returns {string}
 */
function fmtPulseTokens(n) {
  if (!Number.isFinite(n) || n <= 0) return '0'
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`
  return String(Math.round(n))
}

/**
 * 派生专家主页实时态势数据（纯函数，无副作用，绝不编造假百分比）。
 * @param {{
 *   view?: Record<string, any> | null,
 *   board?: BoardState | null,
 *   sec?: ChiefSecView | null,
 *   ledger?: Record<string, any> | null,
 *   focusTask?: BoardTask | null,
 * }} params
 */
export function deriveExpertPulseData({ view, board, sec, ledger, focusTask }) {
  const v = view && typeof view === 'object' ? view : {}
  const mMeta = v.chiefMeta && typeof v.chiefMeta === 'object' ? v.chiefMeta : {}
  const s = sec && typeof sec === 'object' ? sec : {}
  const b = board && typeof board === 'object' ? board : {}

  const snapshot = deriveSimpleConsoleState({ view: v, board: b, team: v.c4Team })
  const rawTasks = snapshot.freshTurnPending ? [] : snapshot.tasks
  const priority = rawTasks.find(t => t.status === 'blocked') || rawTasks.find(t => t.status === 'doing') || (!snapshot.freshTurnPending && focusTask)
  const total = rawTasks.length
  const done = rawTasks.filter(t => t.status === 'done').length
  const doing = rawTasks.filter(t => t.status === 'doing').length
  const blocked = rawTasks.filter(t => t.status === 'blocked').length
  const todo = Math.max(0, total - done - doing - blocked)
  const pct = total > 0 ? Math.round((done / total) * 100) : null

  const advConsults = mMeta.advisorConsults || s.advisorConsults || null
  const advActive = Boolean(advConsults && advConsults.active)
  const advHolds = Array.isArray(s.advisorHolds)
    ? s.advisorHolds
    : (Array.isArray(advConsults && advConsults.holds) ? advConsults.holds : [])
  const advBlockedCount = advHolds.length
  const chiefOff = mMeta.modelRef === '__none__'
  const advOff = chiefOff || mMeta.advisorEnabled === false || mMeta.advisorDisabled === true

  const liveAct = snapshot.live
  const liveToolRunning = Boolean(liveAct && liveAct.running)
  const isRunning = Boolean(snapshot.busy || liveToolRunning || advActive || doing > 0)
  const isBlocked = Boolean(advBlockedCount > 0 || blocked > 0)

  const subagents = Array.isArray(v.subagents) ? v.subagents : []
  const nonLeadSubs = subagents.filter(a => a && !a.isLead && a.name && a.name !== 'lead')
  const totalSubagents = nonLeadSubs.length
  const runningSubagents = nonLeadSubs.filter(a => a.status === 'running').length

  const otherSessions = Array.isArray(s.otherSessions) ? s.otherSessions : []
  const clusterItems = Array.isArray(s.cluster) ? s.cluster : []
  const linkedPeers = Math.max(
    otherSessions.filter(x => x && (x.linked || x.connected || x.active)).length,
    clusterItems.length,
  )
  const bubble = s.bubble && typeof s.bubble === 'object' ? s.bubble : {}
  const enrolledHarnesses = Array.isArray(bubble.enrolledHarnesses) ? bubble.enrolledHarnesses.length : 0
  const activeExtRuns = Array.isArray(mMeta.activeExternalRuns) ? mMeta.activeExternalRuns.length : 0
  const deliveredCount = Array.isArray(s.deliveredFiles) ? s.deliveredFiles.length : snapshot.fileCount

  const permKey = String(mMeta.permissionMode || 'advisor')
  const permLabel = permKey === 'chief'
    ? bi('L3 自主', 'L3 Auto')
    : (permKey === 'strategist'
        ? bi('L2 确认', 'L2 Confirm')
        : (permKey === 'assistant' ? bi('L1 记事', 'L1 Notes') : bi('L0 只读', 'L0 Read')))
  const permTone = permKey === 'chief'
    ? 'amber'
    : (permKey === 'strategist' ? 'accent' : (permKey === 'advisor' ? 'green' : 'muted'))

  const runKey = mMeta.stopped
    ? 'off'
    : String(mMeta.runMode || (mMeta.paceMode === 'auto' ? 'managed' : (mMeta.paceMode === 'smart' ? 'patrol' : 'off')))
  const runLabel = runKey === 'managed'
    ? bi('自动托管', 'Managed')
    : (runKey === 'patrol' ? bi('自动巡检', 'Patrol') : bi('手动响应', 'Manual'))

  const effLedger = (ledger && typeof ledger === 'object')
    ? ledger
    : (s.llmLedger || mMeta.llmLedgerSummary || null)
  const calls = effLedger ? Math.max(0, Number(effLedger.totalCalls) || 0) : 0
  const tokens = effLedger ? Math.max(0, Number(effLedger.totalTokens) || 0) : 0
  const managedRun = effLedger && effLedger.managedRun && typeof effLedger.managedRun === 'object'
    ? effLedger.managedRun
    : null
  const maxCallsRaw = Number(
    (managedRun && (managedRun.maxCalls || managedRun.budgetCalls))
    || (effLedger && effLedger.budget && effLedger.budget.maxCalls)
    || 0,
  )
  const maxCalls = runKey === 'managed' && Number.isFinite(maxCallsRaw) && maxCallsRaw > 0 ? Math.round(maxCallsRaw) : 0
  const budgetRatio = maxCalls > 0 ? Math.min(1, calls / maxCalls) : null

  const stateLabel = advBlockedCount > 0
    ? bi(`阻断待补证 (${advBlockedCount})`, `Hold (${advBlockedCount})`)
    : blocked > 0
      ? bi(`${blocked} 项受阻`, `${blocked} blocked`)
      : advActive
        ? bi('复核把关中', 'Reviewing')
        : isRunning
          ? bi('正在推进', 'In progress')
          : (total > 0 && done === total)
            ? bi('全部完成', 'All done')
            : total > 0
              ? bi(`已完成 ${done}/${total}`, `${done}/${total} done`)
              : bi('待命就绪', 'Ready')

  const liveToolText = liveToolRunning && liveAct
    ? String(liveAct.lastTool || bi('主会话正在执行工具', 'Running tools')).trim()
    : ''
  const headline = advBlockedCount > 0
    ? clampTitle(String((advHolds[0] && advHolds[0].reason) || bi('有复核阻断项待补证', 'Advisor hold needs proof')), 54)
    : priority && priority.title
      ? clampTitle(String(priority.title), 90)
      : liveToolText
        ? clampTitle(liveToolText, 54)
        : (total > 0 && done === total)
          ? bi(`${done} 项任务已全部收口`, `All ${done} tasks completed`)
          : bi('可直接提问、派单或切到任务图拆解', 'Ask Chief, dispatch work, or map tasks')

  const collabCountText = runningSubagents > 0
    ? bi(`${runningSubagents} 代理运行`, `${runningSubagents} active`)
    : totalSubagents > 0
      ? bi(`${totalSubagents} 子代理`, `${totalSubagents} subagents`)
      : activeExtRuns > 0
        ? bi(`${activeExtRuns} 外部运行`, `${activeExtRuns} ext active`)
        : linkedPeers > 0
          ? bi(`${linkedPeers} 窗协同`, `${linkedPeers} peers`)
          : enrolledHarnesses > 0
            ? bi(`${enrolledHarnesses} 工具就绪`, `${enrolledHarnesses} tools`)
            : bi('单兵待命', 'Solo')

  const usageLabel = maxCalls > 0
    ? bi(`${calls}/${maxCalls} 次`, `${calls}/${maxCalls}`)
    : (calls > 0
        ? `${calls}${bi('次', 'x')} · ${fmtPulseTokens(tokens)}`
        : '')

  return {
    tasks: rawTasks,
    total,
    done,
    doing,
    blocked,
    todo,
    pct,
    isRunning,
    isBlocked,
    chiefOff,
    advOff,
    advActive,
    advBlockedCount,
    totalSubagents,
    runningSubagents,
    linkedPeers,
    enrolledHarnesses,
    activeExtRuns,
    deliveredCount,
    permKey,
    permLabel,
    permTone,
    runKey,
    runLabel,
    calls,
    tokens,
    maxCalls,
    budgetRatio,
    usageLabel,
    stateLabel,
    headline,
    collabCountText,
    collabActive: runningSubagents > 0 || activeExtRuns > 0,
  }
}

/**
 * 专家模式顶部轻量化可视化态势视窗。
 * @param {{
 *   view?: Record<string, any> | null,
 *   board?: BoardState | null,
 *   sec?: ChiefSecView | null,
 *   ledger?: Record<string, any> | null,
 *   focusTask?: BoardTask | null,
 *   onOpenModelSlot?: ((slot: string, e?: any) => void) | null,
 * }} props
 */
export function CuiExpertPulseHero({ view, board, sec, ledger = null, focusTask = null, onOpenModelSlot = null }) {
  const [cockpitOpen, setCockpitOpen] = React.useState(false)
  const mMeta = (view && view.chiefMeta) || {}
  if (mMeta.sessionEnabled === false) return null

  const data = deriveExpertPulseData({ view, board, sec, ledger, focusTask })
  const telVm = deriveTelemetryViewModel(view)
  const hasTasks = data.total > 0

  // Compute non-overlapping SVG arc segments strictly from real task ratios
  const doneLen = hasTasks ? (data.done / data.total) * RING_CIRC : 0
  const doingLen = hasTasks ? (data.doing / data.total) * RING_CIRC : 0
  const blockedLen = hasTasks ? (data.blocked / data.total) * RING_CIRC : 0

  const segs = []
  let offset = 0
  if (doneLen > 0) {
    segs.push({ key: 'done', len: doneLen, offset, cls: 'cui-exp-ring-seg is-done' })
    offset += doneLen
  }
  if (doingLen > 0) {
    segs.push({ key: 'doing', len: doingLen, offset, cls: 'cui-exp-ring-seg is-doing' })
    offset += doingLen
  }
  if (blockedLen > 0) {
    segs.push({ key: 'blocked', len: blockedLen, offset, cls: 'cui-exp-ring-seg is-blocked' })
  }

  const goTasks = () => patch({ tab: 'tasks', settingsOpen: false })
  const goPeers = () => patch({ tab: 'peers', settingsOpen: false })
  const goArchive = () => patch({ tab: 'archive', settingsOpen: false })
  const openSlot = (slot, e) => {
    if (typeof onOpenModelSlot === 'function') onOpenModelSlot(slot, e)
  }

  const topoNodes = [
    {
      key: 'lead',
      label: bi('主对话', 'Lead'),
      sub: data.isRunning ? bi('执行中', 'Active') : bi('在线', 'Ready'),
      tone: data.isRunning ? 'active' : 'ok',
      tip: bi('点击查看任务关系图与实时进度', 'Open Tasks & Work Map'),
      onClick: goTasks,
    },
    {
      key: 'chief',
      label: bi('参谋', 'Chief'),
      sub: data.chiefOff ? bi('已停用', 'Off') : (view?.secBusy ? bi('处理中', 'Busy') : bi('就绪', 'Ready')),
      tone: data.chiefOff ? 'muted' : (data.isRunning ? 'active' : 'ready'),
      tip: bi('点击切换参谋日常模型', 'Switch daily Chief model'),
      onClick: e => openSlot('chief', e),
    },
    {
      key: 'advisor',
      label: bi('复核', 'Review'),
      sub: data.advBlockedCount > 0
        ? bi(`阻断 ${data.advBlockedCount}`, `Hold ${data.advBlockedCount}`)
        : (data.advActive ? bi('复核中', 'Checking') : (data.advOff ? bi('已暂停', 'Off') : bi('只读', 'RO'))),
      tone: data.advBlockedCount > 0
        ? 'danger'
        : (data.advActive ? 'active' : (data.advOff ? 'muted' : 'amber')),
      tip: bi('点击配置只读复核模型', 'Configure read-only reviewer model'),
      onClick: e => openSlot('advisor', e),
    },
    {
      key: 'collab',
      label: bi('协同', 'Peers'),
      sub: data.runningSubagents ? bi(data.runningSubagents + ' 活跃', data.runningSubagents + ' live') : data.collabCountText,
      tone: data.collabActive ? 'active' : ((data.totalSubagents > 0 || data.linkedPeers > 0 || data.enrolledHarnesses > 0) ? 'ready' : 'idle'),
      tip: bi('点击查看子代理与跨窗协同面板', 'Open Collaboration & Peers'),
      onClick: goPeers,
    },
  ]

  const tokenText = data.tokens > 0 ? fmtPulseTokens(data.tokens) : ''
  const usageDisplay = data.usageLabel
    ? (tokenText && !data.usageLabel.includes('K') && !data.usageLabel.includes('M')
        ? `${data.usageLabel} · ${tokenText}`
        : data.usageLabel)
    : (tokenText ? `${tokenText} tok` : '')

  return h(
    'section',
    {
      className: 'cui-exp-pulse',
      'data-cui-expert-pulse': '1',
      'data-busy': data.isRunning ? '1' : '0',
      'data-blocked': data.isBlocked ? '1' : '0',
      'aria-label': bi('专家模式实时态势', 'Expert live overview'),
    },
    h(
      'div',
      {
        className: 'cui-exp-pulse-head',
        'data-blocked': data.isBlocked ? '1' : '0',
        'data-busy': data.isRunning ? '1' : '0',
      },
      h(
        'button',
        {
          type: 'button',
          className: 'cui-exp-pulse-ring-btn',
          'data-cui-pulse-ring': '1',
          'data-cui-tip': bi('点击打开任务关系图', 'Click to open Work Map'),
          onClick: goTasks,
        },
        h(
          'div',
          { className: 'cui-exp-ring-wrap', 'aria-hidden': 'true' },
          h(
            'svg',
            { viewBox: `0 0 ${RING_SIZE} ${RING_SIZE}`, className: 'cui-exp-ring-svg' },
            h('circle', { className: 'cui-dial-ticks', cx: 25, cy: 25, r: 24, pathLength: 40, strokeDasharray: '.24 .76' }),
            h('circle', {
              cx: RING_SIZE / 2,
              cy: RING_SIZE / 2,
              r: RING_R,
              className: 'cui-exp-ring-track',
            }),
            hasTasks
              ? segs.map(seg => h('circle', {
                  key: seg.key,
                  cx: RING_SIZE / 2,
                  cy: RING_SIZE / 2,
                  r: RING_R,
                  className: seg.cls,
                  strokeDasharray: `${seg.len} ${RING_CIRC}`,
                  strokeDashoffset: -seg.offset,
                }))
              : (data.isRunning
                  ? h('circle', {
                      cx: RING_SIZE / 2,
                      cy: RING_SIZE / 2,
                      r: RING_R,
                      className: 'cui-exp-ring-seg is-spinner',
                      strokeDasharray: `${RING_CIRC * 0.28} ${RING_CIRC}`,
                    })
                  : null),
          ),
          h(
            'span',
            { className: 'cui-exp-ring-center' },
            hasTasks
              ? `${data.done}/${data.total}`
              : h('span', { className: 'cui-exp-ring-dot', 'data-tone': data.isBlocked ? 'danger' : (data.isRunning ? 'active' : 'ready') }),
          ),
        ),
        h(
          'div',
          { className: 'cui-exp-pulse-copy' },
          h(
            'div',
            { className: 'cui-exp-pulse-title-row' },
            h('span', { className: 'cui-exp-pulse-state', 'data-blocked': data.isBlocked ? '1' : '0', 'data-busy': data.isRunning ? '1' : '0' }, data.stateLabel),
            data.pct !== null
              ? h('span', { className: 'cui-exp-pulse-pct' }, `${data.pct}%`)
              : null,
          ),
          h('div', { className: 'cui-exp-pulse-headline', title: data.headline }, data.headline),
          hasTasks
            ? h(
                'div',
                { className: 'cui-exp-mini-bar', 'aria-hidden': 'true' },
                data.done > 0 ? h('span', { className: 'is-done', style: { flexGrow: data.done } }) : null,
                data.doing > 0 ? h('span', { className: 'is-doing', style: { flexGrow: data.doing } }) : null,
                data.blocked > 0 ? h('span', { className: 'is-blocked', style: { flexGrow: data.blocked } }) : null,
                data.todo > 0 ? h('span', { className: 'is-todo', style: { flexGrow: data.todo } }) : null,
              )
            : null,
        ),
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'cui-exp-hero-cta',
          'data-tone': data.isBlocked ? 'danger' : (data.isRunning ? 'active' : 'neutral'),
          'data-cui-tip': bi('打开任务关系图查看详情', 'Open Task Map details'),
          onClick: goTasks,
        },
        bi('任务图', 'Map'),
        h('span', { className: 'cui-exp-hero-arrow', 'aria-hidden': 'true' }, '↗'),
      ),
    ),
    h(
      'div',
      { className: 'cui-exp-pulse-topo', 'data-cui-pulse-topo': '1' },
      topoNodes.map(node =>
        h(
          'button',
          {
            key: node.key,
            type: 'button',
            className: 'cui-exp-topo-node',
            'data-node': node.key,
            'data-tone': node.tone,
            'data-cui-tip': node.tip,
            onClick: node.onClick,
          },
          h('span', { className: 'cui-exp-topo-head' },
            h('span', { className: 'cui-exp-topo-dot', 'aria-hidden': 'true' }),
            h('span', { className: 'cui-exp-topo-label' }, node.label)),
          h('span', { className: 'cui-exp-topo-sub' }, node.sub),
        ),
      ),
    ),
    h(ExpertWatch, { key: view?.sessionId, view, board, sec, data, goTasks, goPeers, goArchive }),
    h(
      'div',
      { className: 'cui-tel-strip', 'data-cui-telemetry-strip': '1', 'data-tone': telVm.tone },
      h('span', { className: 'cui-tel-mini-bar', 'aria-hidden': 'true' },
        telVm.sysPct > 0 ? h('i', { className: 'is-sys', style: { width: `${telVm.sysPct.toFixed(1)}%` } }) : null,
        telVm.toolsPct > 0 ? h('i', { className: 'is-tools', style: { width: `${telVm.toolsPct.toFixed(1)}%` } }) : null,
        telVm.msgPct > 0 ? h('i', { className: 'is-msg', style: { width: `${telVm.msgPct.toFixed(1)}%` } }) : null,
        telVm.otherPct > 0 ? h('i', { className: 'is-other', style: { width: `${telVm.otherPct.toFixed(1)}%` } }) : null),
      h('span', { className: 'cui-tel-strip-val' }, telVm.contextWindow > 0 ? `${Math.round(telVm.pct)}%` : '—'),
      h('span', { className: 'cui-tel-strip-sep', 'aria-hidden': 'true' }, '·'),
      h('span', { className: 'cui-tel-strip-val' }, telVm.activeTps ? `${fmtTelemetryTps(telVm.activeTps, telVm.activeTpsEstimated)} t/s` : 'TPS —'),
      h('span', { className: 'cui-tel-strip-sep', 'aria-hidden': 'true' }, '·'),
      h('span', { className: 'cui-tel-strip-val' }, telVm.activeTtftMs !== null ? fmtTelemetryMs(telVm.activeTtftMs) : 'TTFT —'),
      telVm.cache.hitRate !== null
        ? h(React.Fragment, null,
            h('span', { className: 'cui-tel-strip-sep', 'aria-hidden': 'true' }, '·'),
            h('span', { className: 'cui-tel-strip-val' }, `KV ${telVm.cache.hitRate}%`))
        : null,
      h('button', {
        type: 'button',
        className: 'cui-tel-strip-btn',
        'aria-expanded': cockpitOpen,
        'data-cui-telemetry-toggle': '1',
        onClick: () => setCockpitOpen(v => !v),
      }, cockpitOpen ? bi('收起 ▴', 'Hide ▴') : bi('用量与设置 ▾', 'Usage ▾'))),
    cockpitOpen
      ? h(TelemetryCockpit, {
          view,
          variant: 'expert',
          open: true,
          onClose: () => setCockpitOpen(false),
        })
      : null,
    h(
      'div',
      { className: 'cui-exp-pulse-telemetry', 'data-cui-pulse-telemetry': '1' },
      h(
        'div',
        { className: 'cui-exp-tel-group' },
        h('button', {
          type: 'button',
          className: 'cui-exp-tel-seg',
          'data-tone': data.permTone,
          'data-cui-tip': bi('点击切换参谋长权限档位', 'Switch Chief permission tier'),
          onClick: () => patch({
            secPermMenuOpen: !(view && view.secPermMenuOpen),
            tacticalMenuOpen: false,
            secModelMenuOpen: false,
          }),
        },
          h('span', { className: 'cui-exp-tel-dot', 'aria-hidden': 'true' }),
          data.permLabel,
        ),
        h('span', { className: 'cui-exp-tel-sep', 'aria-hidden': 'true' }, '·'),
        h('button', {
          type: 'button',
          className: 'cui-exp-tel-seg',
          'data-tone': data.runKey === 'managed' ? 'amber' : (data.runKey === 'patrol' ? 'ready' : 'muted'),
          'data-cui-tip': bi('打开设置调整运行模式（手动 / 巡检 / 托管）', 'Open Settings to adjust Manual / Patrol / Managed'),
          onClick: () => patch({ settingsOpen: true, settingsSubTab: 'safety' }),
        }, data.runLabel, h('span', { className: 'cui-exp-tel-caret', 'aria-hidden': 'true' }, '▾')),
      ),
      usageDisplay
        ? h('button', {
            type: 'button',
            className: 'cui-exp-tel-pill cui-exp-tel-usage',
            'data-cui-tip': bi('查看本次用量统计与预算上限', 'View session usage & budget caps'),
            onClick: () => patch({ settingsOpen: true, settingsSubTab: 'safety' }),
          },
            h('span', null, usageDisplay),
            data.budgetRatio !== null
              ? h('span', { className: 'cui-exp-tel-meter', 'aria-hidden': 'true' },
                  h('span', { style: { width: `${Math.round(data.budgetRatio * 100)}%` } }))
              : null,
          )
        : null,
    ),
  )
}

function ExpertWatch({ view, board, sec, data, goTasks, goPeers, goArchive }) {
  const [section, setSection] = React.useState('')
  const [now, setNow] = React.useState(Date.now)
  React.useEffect(() => {
    if (!data.isRunning) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [data.isRunning])
  const snap = deriveSimpleConsoleState({ view, board, team: view?.c4Team, now: Math.max(now, Date.now()) })
  const live = snap.live
  const { durationRows, elapsedAnchor, elapsedEnd } = snap.timing
  const elapsed = snap.busy && elapsedAnchor && elapsedEnd >= elapsedAnchor ? c4StageFormatElapsed(elapsedEnd - elapsedAnchor) : ''
  const maxMs = Math.max(1, ...durationRows.map(r => r.ms))
  const workers = (Array.isArray(view?.subagents) ? view.subagents : []).filter(a => a && !a.isLead && a.name && a.name !== 'lead')
  const results = sec?.deliveredFiles ?? view?.chiefMeta?.deliveredFiles
  const files = Array.isArray(results) ? results.filter(Boolean) : []
  const recent = Array.isArray(live?.recentFiles) ? live.recentFiles : []
  const eventRows = snap.events.slice(-8).reverse()
  const tabs = [
    ['trace', bi('轨迹', 'Trace'), null],
    ['team', bi('成员', 'Team'), workers.length],
    ['files', bi('产物', 'Files'), files.length],
  ]
  const link = (label, action) => h('button', { type: 'button', className: 'cui-watch-link', onClick: action }, label)
  const empty = text => h('div', { className: 'cui-watch-empty' }, text)
  const line = (id, title, note, tone = '') => h('div', { key: id, className: 'cui-watch-line', 'data-state': tone },
    h('span', null, title), note && h('small', null, note))
  const hasLive = live?.running || elapsed || snap.advActive
  const isOpen = section !== ''
  const showFooter = section === 'team' || section === 'files'
  return h('div', { className: 'cui-watch', 'data-expert-watch': '1', 'data-open': isOpen ? '1' : '0' },
    hasLive && h('button', { type: 'button', className: 'cui-watch-live', title: bi('查看执行轨迹', 'View activity'), onClick: () => setSection(s => s === 'trace' ? '' : 'trace') },
      h('span', { className: 'cui-watch-live-dot', 'aria-hidden': 'true' }),
      h('span', { className: 'cui-watch-live-tool' }, snap.advActive ? bi('顾问复核中', 'Reviewing') : c4StagePlain(live?.running && live.lastTool || '', bi('执行中', 'Running'), 30)),
      live?.running && live.toolCalls > 0 && h('span', { className: 'cui-watch-live-count' }, `×${live.toolCalls}`),
      elapsed && h('time', null, elapsed),
      h('span', { className: 'cui-watch-live-go', 'aria-hidden': 'true' }, bi('轨迹 ›', 'Trace ›'))),
    h('div', { className: 'cui-watch-tabs', role: 'group', 'aria-label': bi('看板监控', 'Monitor views') },
      tabs.map(([id, label, count]) => h('button', {
        type: 'button', key: id, 'aria-pressed': section === id, 'data-watch': id,
        onClick: () => setSection(prev => prev === id ? '' : id),
      }, label, Number(count) > 0 && h('span', null, String(count)))),
      h('button', {
        type: 'button',
        className: 'cui-watch-tabs-jump',
        'data-watch': 'tasks-link',
        title: bi('打开「任务」页查看关系图与工单编排', 'Open Tasks page for work map & backlog'),
        onClick: goTasks,
      }, data.total > 0 ? bi(`任务 ${data.total} ↗`, `Tasks ${data.total} ↗`) : bi('任务图 ↗', 'Map ↗'))),
    isOpen && h('div', { className: 'cui-watch-body', key: section },
      section === 'trace' && h(React.Fragment, null,
        live?.lastTool && line('tool', live.lastTool, live.editedFilesCount > 0 ? bi('修改文件 ', 'Edited ') + live.editedFilesCount : ''),
        recent.slice(-4).map((path, index) => line('file-' + index, path, bi('已修改', 'Edited'))),
        durationRows.map(row => h('div', { className: 'cui-watch-meter', key: row.key },
          h('span', null, row.label), h('meter', { min: 0, max: maxMs, value: row.ms, 'aria-label': row.label }),
          h('time', null, c4StageFormatElapsed(row.ms)))),
        eventRows.map((e, i) => line(i, e.title || e.detail || e.kind, e.status, e.status)),
        !eventRows.length && !durationRows.length && !live?.lastTool && !recent.length && empty(bi('尚无执行记录', 'No execution records'))),
      section === 'team' && (workers.length ? workers.map((a, i) => line(i, a.name, a.status, a.status))
        : empty(bi('暂无子代理', 'No subagents'))),
      section === 'files' && (files.length ? files.map((f, i) => line(i, f.relPath || f.name, f.kind))
        : empty(bi('尚未交付文件', 'No files delivered')))),
    isOpen && showFooter && h('div', { className: 'cui-watch-footer' },
      h('span', null, ''),
      section === 'team' ? link(bi('管理协同 ↗', 'Manage team ↗'), goPeers)
        : section === 'files' ? link(bi('打开资料 ↗', 'Open archive ↗'), goArchive)
        : null))
}
