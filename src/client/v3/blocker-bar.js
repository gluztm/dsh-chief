/**
 * src/client/v3/blocker-bar.js — 双端统一极简阻塞队列条 (`HostBlockerDock` & `ChiefBlockerBar`)
 *
 * 职责：
 *   1. 纯函数 `buildUnifiedBlockerQueue(view, board)` 按高危/审批/升权/目标验收/卡住任务/一般建议聚合排队；
 *   2. `HostBlockerDock` 挂载于宿主 `conversation.input.dock`（普通/禁用/子代理会话严格返回 null）；
 *   3. `ChiefBlockerBar` 挂载于参谋长工作台内部（替换分散横幅并在折叠底栏上方保持轻提醒）。
 */

import { React, h } from '../react-runtime.js'
import { CHIEF_PERMISSION_LABELS } from '../constants.js'
import { bi } from '../i18n.js'
import {
  store,
  patch,
  useStore,
  isSubagentSessionId,
  focusObjectiveInPyramid,
  quoteTaskForSteer,
  ensureChiefVisibleForAction,
  runtimeRefs,
} from '../store.js'
import { clampTitle, shortAgentName } from '../utils.js'
import { runColdCompactApi, cuiFormatColdCompactFeedback } from '../api.js'
import { Icon } from '../components/common.js'

const CUI_BLOCKER_DOCK_STYLE_ID = 'dsh-chief-blocker-dock-style'

export function ensureBlockerDockStyle() {
  if (typeof document === 'undefined' || !document.head) return
  if (document.getElementById(CUI_BLOCKER_DOCK_STYLE_ID)) return
  const style = document.createElement('style')
  style.id = CUI_BLOCKER_DOCK_STYLE_ID
  style.textContent = `
.cui-host-blocker-dock {
  margin: 0 0 6px;
  padding: 5px 9px;
  border-radius: 10px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(148, 163, 184, 0.24));
  background: var(--dsw-alias-bg-elevated, rgba(28, 32, 42, 0.88));
  color: var(--dsw-alias-label-primary, inherit);
  font-size: 12px;
  line-height: 1.35;
  display: flex;
  flex-direction: column;
  gap: 5px;
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}
.cui-host-blocker-dock[data-severity="critical"] {
  border-color: rgba(239, 68, 68, 0.44);
  background: color-mix(in srgb, #ef4444 9%, var(--dsw-alias-bg-elevated, rgba(28, 32, 42, 0.92)));
}
.cui-host-blocker-dock[data-severity="warn"] {
  border-color: rgba(245, 158, 11, 0.42);
  background: color-mix(in srgb, #f59e0b 8%, var(--dsw-alias-bg-elevated, rgba(28, 32, 42, 0.90)));
}
.cui-host-blocker-dock[data-severity="accent"] {
  border-color: rgba(56, 189, 248, 0.38);
}
html[data-ds-theme-source="light"] .cui-host-blocker-dock {
  background: var(--dsw-alias-bg-elevated, rgba(250, 251, 253, 0.94));
  border-color: var(--dsw-alias-border-l2, rgba(15, 23, 42, 0.14));
  color: var(--dsw-alias-label-primary, #111827);
}
html[data-ds-theme-source="light"] .cui-host-blocker-dock[data-severity="critical"] {
  border-color: rgba(220, 38, 38, 0.36);
  background: color-mix(in srgb, #ef4444 7%, #ffffff);
}
html[data-ds-theme-source="light"] .cui-host-blocker-dock[data-severity="warn"] {
  border-color: rgba(217, 119, 6, 0.36);
  background: color-mix(in srgb, #f59e0b 8%, #ffffff);
}
.cui-host-blocker-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 22px;
}
.cui-host-blocker-main {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  flex: 1;
}
.cui-host-blocker-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
  background: #38bdf8;
}
.cui-host-blocker-dot[data-severity="critical"] {
  background: #ef4444;
  box-shadow: 0 0 0 2px rgba(239, 68, 68, 0.22);
}
.cui-host-blocker-dot[data-severity="warn"] {
  background: #f59e0b;
  box-shadow: 0 0 0 2px rgba(245, 158, 11, 0.20);
}
.cui-host-blocker-dot[data-severity="accent"] {
  background: #38bdf8;
}
.cui-host-blocker-badge {
  font-size: 10.5px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 999px;
  flex-shrink: 0;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(148, 163, 184, 0.12);
}
.cui-host-blocker-badge[data-severity="critical"] {
  color: #f87171;
  border-color: rgba(239, 68, 68, 0.36);
  background: rgba(239, 68, 68, 0.12);
}
.cui-host-blocker-badge[data-severity="warn"] {
  color: #fbbf24;
  border-color: rgba(245, 158, 11, 0.36);
  background: rgba(245, 158, 11, 0.12);
}
html[data-ds-theme-source="light"] .cui-host-blocker-badge[data-severity="critical"] {
  color: #dc2626;
}
html[data-ds-theme-source="light"] .cui-host-blocker-badge[data-severity="warn"] {
  color: #b45309;
}
.cui-host-blocker-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
}
.cui-host-blocker-actions {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
}
.cui-host-blocker-btn {
  appearance: none;
  border: 1px solid rgba(148, 163, 184, 0.30);
  background: rgba(148, 163, 184, 0.10);
  color: inherit;
  border-radius: 7px;
  height: 22px;
  padding: 0 8px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  transition: background 140ms ease, border-color 140ms ease, transform 90ms ease;
}
.cui-host-blocker-btn:hover {
  border-color: rgba(56, 189, 248, 0.52);
  background: rgba(56, 189, 248, 0.14);
}
.cui-host-blocker-btn[data-tone="primary"] {
  background: rgba(56, 189, 248, 0.18);
  border-color: rgba(56, 189, 248, 0.45);
}
.cui-host-blocker-dock[data-severity="critical"] .cui-host-blocker-btn[data-tone="primary"] {
  background: rgba(239, 68, 68, 0.18);
  border-color: rgba(239, 68, 68, 0.48);
}
.cui-host-blocker-dock[data-severity="warn"] .cui-host-blocker-btn[data-tone="primary"] {
  background: rgba(245, 158, 11, 0.18);
  border-color: rgba(245, 158, 11, 0.46);
}
.cui-host-blocker-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-top: 4px;
  border-top: 1px dashed rgba(148, 163, 184, 0.22);
}
.cui-host-blocker-feedback {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 4px;
  font-size: 11px;
  color: var(--dsw-alias-label-primary, inherit);
}
.cui-host-blocker-feedback[data-tone="warn"] {
  color: #fbbf24;
}
.cui-host-blocker-feedback[data-tone="err"] {
  color: #f87171;
}
html[data-ds-theme-source="light"] .cui-host-blocker-feedback[data-tone="warn"] {
  color: #b45309;
}
html[data-ds-theme-source="light"] .cui-host-blocker-feedback[data-tone="err"] {
  color: #dc2626;
}
`
  document.head.appendChild(style)
}

/**
 * Pure selector building the unified prioritized blocker queue for both host dock and Chief panel.
 */
export function buildUnifiedBlockerQueue(view, board) {
  const v = view && typeof view === 'object' ? view : {}
  const meta = v.chiefMeta && typeof v.chiefMeta === 'object' ? v.chiefMeta : {}
  if (!v.sessionId || meta.sessionEnabled === false) return []

  const b = board && typeof board === 'object'
    ? board
    : (v.board && typeof v.board === 'object' ? v.board : {})
  const guard = meta.runtimeGuard && typeof meta.runtimeGuard === 'object' ? meta.runtimeGuard : {}
  const items = []

  if (guard.circuitBroken === true) {
    items.push({
      id: 'circuit-broken',
      kind: 'circuit_broken',
      severity: 'critical',
      badge: bi('已停机', 'Halted'),
      title: clampTitle(guard.circuitReason || bi('连续异常触发保护，已暂停自动推进', 'Auto-run halted after repeated errors'), 46),
      detail: String(guard.circuitReason || ''),
      actionLabel: bi('打开控制', 'Controls'),
    })
  }

  const pendingApprovals = (Array.isArray(meta.pendingApprovals) ? meta.pendingApprovals : [])
    .filter(item => item && item.status === 'pending')
  if (pendingApprovals.length > 0) {
    const first = pendingApprovals[0]
    items.push({
      id: `approval:${first.id || pendingApprovals.length}`,
      kind: 'approval',
      severity: 'critical',
      badge: pendingApprovals.length > 1
        ? bi(`待确认 ×${pendingApprovals.length}`, `Approve ×${pendingApprovals.length}`)
        : bi('待你确认', 'Approval'),
      title: clampTitle(first.operationLabel || first.summary || bi('敏感操作等待你的确认', 'Sensitive operation needs approval'), 44),
      detail: pendingApprovals.length > 1
        ? bi(`还有 ${pendingApprovals.length} 项等你拍板`, `${pendingApprovals.length} pending approvals`)
        : '',
      actionLabel: bi('立即确认', 'Review'),
      approval: first,
      approvalCount: pendingApprovals.length,
    })
  }

  const pendingElevation = meta.pendingElevation && meta.pendingElevation.status === 'pending'
    ? meta.pendingElevation
    : null
  if (pendingElevation) {
    const fromLabel = CHIEF_PERMISSION_LABELS[pendingElevation.fromMode] || pendingElevation.fromMode || 'L0'
    const toLabel = CHIEF_PERMISSION_LABELS[pendingElevation.targetMode] || pendingElevation.targetMode || 'L2'
    items.push({
      id: `elevation:${pendingElevation.id || 'pending'}`,
      kind: 'elevation',
      severity: 'accent',
      badge: bi('申请升权', 'Elevate'),
      title: `${fromLabel} → ${toLabel}`,
      detail: pendingElevation.reason ? clampTitle(pendingElevation.reason, 48) : '',
      actionLabel: bi('去确认', 'Review'),
      elevation: pendingElevation,
    })
  }

  const rawSugs = (v.secView && Array.isArray(v.secView.suggestions))
    ? v.secView.suggestions.filter(s => s && s.status === 'pending')
    : []
  const urgentSugs = rawSugs.filter(s =>
    s.kind === 'goal_approval' || s.kind === 'wall_removal' || s.kind === 'support_request',
  )
  const pendingGoalApproval = b && b.goalApproval && b.goalApproval.status === 'pending'
    ? b.goalApproval
    : null
  if (pendingGoalApproval || urgentSugs.length > 0) {
    const firstUrgent = urgentSugs[0] || null
    const badge = (pendingGoalApproval || (firstUrgent && firstUrgent.kind === 'goal_approval'))
      ? bi('目标验收', 'Sign-off')
      : (firstUrgent && firstUrgent.kind === 'wall_removal' ? bi('规矩变更', 'Wall Req') : bi('请求协助', 'Support'))
    const title = pendingGoalApproval
      ? clampTitle(pendingGoalApproval.summary || b.objective || bi('当前总目标待你拍板验收', 'Goal completion awaiting sign-off'), 44)
      : clampTitle((firstUrgent && firstUrgent.title) || bi('关键建议待你拍板', 'High-priority suggestion awaiting decision'), 44)
    items.push({
      id: `goal:${(firstUrgent && firstUrgent.id) || (pendingGoalApproval && pendingGoalApproval.requestedAt) || 'pending'}`,
      kind: 'goal_approval',
      severity: 'warn',
      badge,
      title,
      detail: urgentSugs.length > 1 ? bi(`共 ${urgentSugs.length} 项重点决策`, `${urgentSugs.length} key items`) : '',
      actionLabel: bi('去拍板', 'Decide'),
      suggestion: firstUrgent,
      goalApproval: pendingGoalApproval,
      urgentCount: urgentSugs.length,
    })
  }

  const blockedTasks = (Array.isArray(b.tasks) ? b.tasks : []).filter(t => t && t.status === 'blocked')
  if (blockedTasks.length > 0) {
    const firstTask = blockedTasks[0]
    const agent = String(firstTask.subagent || firstTask.owner || '').trim().replace(/^@+/, '')
    items.push({
      id: `blocked:${firstTask.id || blockedTasks.length}`,
      kind: 'blocked_task',
      severity: 'warn',
      badge: blockedTasks.length > 1
        ? bi(`卡住 ×${blockedTasks.length}`, `Blocked ×${blockedTasks.length}`)
        : bi('任务卡住', 'Blocked'),
      title: clampTitle(firstTask.title || firstTask.id || bi('任务遇到阻塞', 'Task blocked'), 38)
        + (agent ? ` · @${shortAgentName(agent, true)}` : ''),
      detail: firstTask.note ? clampTitle(firstTask.note, 48) : '',
      actionLabel: bi('定位任务', 'Locate'),
      task: firstTask,
      blockedCount: blockedTasks.length,
    })
  }

  const otherSugs = rawSugs.filter(s =>
    s.kind !== 'goal_approval' && s.kind !== 'wall_removal' && s.kind !== 'support_request',
  )
  const remainingSugCount = rawSugs.length > 0
    ? otherSugs.length
    : (pendingGoalApproval ? 0 : Math.max(0, Number(meta.pendingSuggestions) || 0))
  if (remainingSugCount > 0) {
    const firstOther = otherSugs[0] || null
    items.push({
      id: `suggestion:${remainingSugCount}:${(firstOther && firstOther.id) || 'queue'}`,
      kind: 'suggestion',
      severity: 'info',
      badge: bi(`待采纳 ×${remainingSugCount}`, `Tips ×${remainingSugCount}`),
      title: firstOther
        ? clampTitle(firstOther.title || bi('有待确认建议', 'Pending suggestion'), 42)
        : bi(`有 ${remainingSugCount} 条助手建议待查看`, `${remainingSugCount} pending Chief suggestion(s)`),
      detail: '',
      actionLabel: bi('查看建议', 'View'),
      suggestionCount: remainingSugCount,
    })
  }

  const coldResume = meta.coldResume && typeof meta.coldResume === 'object' ? meta.coldResume : null
  const chiefMutedNow = Boolean(meta.stopped || meta.paceMode === 'stopped')
  if (coldResume && coldResume.eligible && !chiefMutedNow) {
    items.push({
      id: `cold_resume:${coldResume.idleMin || 0}:${coldResume.totalTokens || 0}`,
      kind: 'cold_resume',
      severity: 'info',
      badge: bi('🧊 冷缓存瘦身', '🧊 Cold Resume'),
      title: bi(
        `已闲置 ${coldResume.idleMin || 0} 分钟 · 建议先无损瘦身再续跑`,
        `Idle ${coldResume.idleMin || 0}m · Cold-Resume Compact Ready`,
      ),
      detail: bi(
        `当前约 ${Math.round((Number(coldResume.totalTokens) || 0) / 1000)}K tokens · 先剪枝旧输出并沉淀归档`,
        `~${Math.round((Number(coldResume.totalTokens) || 0) / 1000)}K tokens · Prune & archive first`,
      ),
      actionLabel: bi('立即瘦身', 'Compact Now'),
      coldResume,
    })
  }

  return items
}

function cuiBlockerScrollTop() {
  try {
    const root = runtimeRefs.panelEl
    if (!root || typeof root.querySelector !== 'function') return
    const scroller = root.querySelector('.cui-main') || root.querySelector('.dnb-body')
    if (scroller && typeof scroller.scrollTo === 'function') {
      scroller.scrollTo({ top: 0, behavior: 'smooth' })
    }
  } catch {}
}

async function cuiBlockerRunColdResume({ fromHostDock = false, onBusy, onFeedback } = {}) {
  if (fromHostDock) ensureChiefVisibleForAction()
  if (onBusy) onBusy(true)
  try {
    const res = await runColdCompactApi({ sessionId: store.sessionId || '', force: false, trigger: 'blocker_bar' })
    const fb = cuiFormatColdCompactFeedback(res)
    patch({ notice: fb.text })
    if (onFeedback) onFeedback(fb)
  } finally {
    if (onBusy) onBusy(false)
  }
}

function cuiBlockerRunPrimary(item, opts = {}) {
  if (!item) return
  if (item.kind === 'cold_resume') {
    void cuiBlockerRunColdResume(opts)
    return
  }
  if (opts.fromHostDock) {
    ensureChiefVisibleForAction()
  }
  if (item.kind === 'circuit_broken') {
    patch({ settingsOpen: false, themeOpen: false, tab: 'chief', tacticalMenuOpen: true })
    return
  }
  if (item.kind === 'approval') {
    const first = item.approval
    const nextDismissed = { ...(store.dismissedApprovalIds || {}) }
    if (first && first.id) delete nextDismissed[first.id]
    patch({
      settingsOpen: false,
      themeOpen: false,
      dismissedApprovalIds: nextDismissed,
      openApprovalModalId: (first && first.id) || '',
    })
    return
  }
  if (item.kind === 'elevation') {
    const elev = item.elevation
    const nextDismissed = { ...(store.dismissedElevationIds || {}) }
    if (elev && elev.id) delete nextDismissed[elev.id]
    patch({
      settingsOpen: false,
      themeOpen: false,
      dismissedElevationIds: nextDismissed,
      elevationAgreed: false,
      elevationChosenMode: (elev && elev.targetMode) || 'strategist',
    })
    return
  }
  if (item.kind === 'goal_approval') {
    if (item.goalApproval && !item.suggestion) {
      patch({ settingsOpen: false, themeOpen: false, tab: 'tasks' })
    } else {
      patch({ settingsOpen: false, themeOpen: false })
      cuiBlockerScrollTop()
    }
    return
  }
  if (item.kind === 'blocked_task') {
    if (item.task && item.task.id) {
      focusObjectiveInPyramid(item.task.id, { openInspector: true })
    } else {
      patch({ settingsOpen: false, themeOpen: false, tab: 'tasks' })
    }
    return
  }
  if (item.kind === 'suggestion') {
    patch({ settingsOpen: false, themeOpen: false })
    cuiBlockerScrollTop()
    return
  }
}

function cuiBlockerRunQuote(item, opts = {}) {
  if (!item || !item.task) return
  if (opts.fromHostDock) {
    ensureChiefVisibleForAction()
  }
  quoteTaskForSteer(item.task, {
    targetLead: !item.task.subagent && !item.task.owner,
  })
}

/**
 * Host composer dock (`conversation.input.dock`) — zero intrusion when muted/idle/subagent.
 */
export function HostBlockerDock(props) {
  const view = useStore()
  const [expanded, setExpanded] = React.useState(false)
  const [coldBusy, setColdBusy] = React.useState(false)
  const [dockFeedback, setDockFeedback] = React.useState(null)
  const feedbackTimerRef = React.useRef(null)

  React.useEffect(() => {
    ensureBlockerDockStyle()
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current)
    }
  }, [])

  const showDockFeedback = fb => {
    if (!fb || !fb.text) return
    setDockFeedback(fb)
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current)
    feedbackTimerRef.current = setTimeout(() => setDockFeedback(null), 5000)
  }

  if (props && props.session && props.session.subagent) return null

  const propSid = String(
    (props && props.session && (props.session.sessionId || props.session.id))
    || (props && props.sessionId)
    || '',
  ).trim()
  const effectiveSid = propSid || String(view.sessionId || '').trim()
  if (!effectiveSid || isSubagentSessionId(effectiveSid)) return null
  if (propSid && view.sessionId && propSid !== view.sessionId) return null

  const queue = buildUnifiedBlockerQueue(
    { ...view, sessionId: effectiveSid },
    view.board,
  )
  const onlyLowInfo = queue.length === 1 && queue[0].severity === 'info'
  const dismissKey = onlyLowInfo ? queue[0].id : ''
  const queueHidden = !queue.length || (onlyLowInfo && view.blockerDockDismissKey && view.blockerDockDismissKey === dismissKey)
  if (queueHidden && !dockFeedback) return null

  if (queueHidden && dockFeedback) {
    return h(
      'div',
      {
        className: 'cui-host-blocker-dock',
        'data-cui-host-blocker-dock': '1',
        'data-severity': dockFeedback.tone === 'err' ? 'critical' : (dockFeedback.tone === 'warn' ? 'warn' : 'accent'),
      },
      h(
        'div',
        { className: 'cui-host-blocker-feedback', 'data-tone': dockFeedback.tone || 'ok' },
        h('span', { style: { minWidth: 0, wordBreak: 'break-word' } }, dockFeedback.text),
        h('button', {
          type: 'button',
          className: 'cui-host-blocker-btn',
          onClick: () => setDockFeedback(null),
        }, '×'),
      ),
    )
  }

  const head = queue[0]
  const rest = queue.slice(1)

  return h(
    'div',
    {
      className: 'cui-host-blocker-dock',
      'data-cui-host-blocker-dock': '1',
      'data-severity': head.severity,
      role: 'region',
      'aria-label': bi('参谋阻塞队列', 'Chief Blocker Queue'),
    },
    h(
      'div',
      { className: 'cui-host-blocker-row' },
      h(
        'div',
        { className: 'cui-host-blocker-main' },
        h('span', { className: 'cui-host-blocker-dot', 'data-severity': head.severity, 'aria-hidden': true }),
        h('span', { className: 'cui-host-blocker-badge', 'data-severity': head.severity }, head.badge),
        h('span', { className: 'cui-host-blocker-title', title: head.detail || head.title }, head.title),
      ),
      h(
        'div',
        { className: 'cui-host-blocker-actions' },
        head.kind === 'blocked_task' && head.task
          ? h('button', {
              type: 'button',
              className: 'cui-host-blocker-btn',
              onClick: () => cuiBlockerRunQuote(head, { fromHostDock: true }),
            }, h(Icon, { name: 'reply', size: 10.5 }), bi('引用纠偏', 'Quote'))
          : null,
        h('button', {
          type: 'button',
          className: 'cui-host-blocker-btn',
          'data-tone': 'primary',
          disabled: head.kind === 'cold_resume' && coldBusy,
          onClick: () => cuiBlockerRunPrimary(head, {
            fromHostDock: true,
            onBusy: setColdBusy,
            onFeedback: showDockFeedback,
          }),
        }, head.kind === 'cold_resume' && coldBusy ? bi('瘦身中…', 'Compacting…') : head.actionLabel),
        rest.length > 0
          ? h('button', {
              type: 'button',
              className: 'cui-host-blocker-btn',
              onClick: () => setExpanded(v => !v),
            }, expanded ? bi('收起', 'Hide') : `+${rest.length}`)
          : null,
        onlyLowInfo
          ? h('button', {
              type: 'button',
              className: 'cui-host-blocker-btn',
              title: bi('本批暂不提示', 'Dismiss for now'),
              onClick: () => patch({ blockerDockDismissKey: dismissKey }),
            }, '×')
          : null,
      ),
    ),
    dockFeedback && dockFeedback.text
      ? h(
          'div',
          { className: 'cui-host-blocker-feedback', 'data-tone': dockFeedback.tone || 'ok' },
          h('span', { style: { minWidth: 0, wordBreak: 'break-word' } }, dockFeedback.text),
          h('button', {
            type: 'button',
            className: 'cui-host-blocker-btn',
            onClick: () => setDockFeedback(null),
          }, '×'),
        )
      : null,
    expanded && rest.length > 0
      ? h(
          'div',
          { className: 'cui-host-blocker-list' },
          rest.map(item =>
            h(
              'div',
              { key: item.id, className: 'cui-host-blocker-row' },
              h(
                'div',
                { className: 'cui-host-blocker-main' },
                h('span', { className: 'cui-host-blocker-dot', 'data-severity': item.severity, 'aria-hidden': true }),
                h('span', { className: 'cui-host-blocker-badge', 'data-severity': item.severity }, item.badge),
                h('span', { className: 'cui-host-blocker-title', title: item.detail || item.title }, item.title),
              ),
              h(
                'div',
                { className: 'cui-host-blocker-actions' },
                item.kind === 'blocked_task' && item.task
                  ? h('button', {
                      type: 'button',
                      className: 'cui-host-blocker-btn',
                      onClick: () => cuiBlockerRunQuote(item, { fromHostDock: true }),
                    }, h(Icon, { name: 'reply', size: 10.5 }), bi('纠偏', 'Steer'))
                  : null,
                h('button', {
                  type: 'button',
                  className: 'cui-host-blocker-btn',
                  disabled: item.kind === 'cold_resume' && coldBusy,
                  onClick: () => cuiBlockerRunPrimary(item, {
                    fromHostDock: true,
                    onBusy: setColdBusy,
                    onFeedback: showDockFeedback,
                  }),
                }, item.kind === 'cold_resume' && coldBusy ? bi('瘦身中…', 'Compacting…') : item.actionLabel),
              ),
            ),
          ),
        )
      : null,
  )
}

/**
 * In-panel unified blocker bar (used inside ChiefComposerBar and above collapsed footer).
 */
export function ChiefBlockerBar({ view, board, compact = false }) {
  const [expanded, setExpanded] = React.useState(false)
  const [coldBusy, setColdBusy] = React.useState(false)
  const rawQueue = buildUnifiedBlockerQueue(view, board)
  const items = compact
    ? rawQueue.filter(it => it.severity !== 'info')
    : rawQueue.filter(it => it.kind !== 'suggestion' && (it.kind !== 'goal_approval' || Boolean(it.goalApproval && !it.suggestion)))
  if (!items.length) return null

  const head = items[0]
  const rest = items.slice(1)

  return h(
    'div',
    {
      className: 'cui-blocker-bar',
      'data-cui-blocker-bar': compact ? 'compact' : 'full',
      'data-severity': head.severity,
    },
    h(
      'div',
      { className: 'cui-blocker-row' },
      h(
        'div',
        { className: 'cui-blocker-main' },
        h('span', { className: 'cui-blocker-dot', 'data-severity': head.severity, 'aria-hidden': true }),
        h('span', { className: 'cui-blocker-badge', 'data-severity': head.severity }, head.badge),
        h('span', { className: 'cui-blocker-title', title: head.detail || head.title }, head.title),
      ),
      h(
        'div',
        { className: 'cui-blocker-actions' },
        head.kind === 'blocked_task' && head.task
          ? h('button', {
              type: 'button',
              className: 'dnb-mini-btn',
              title: bi('引用此卡住任务到输入框纠偏', 'Quote blocked task to steer'),
              onClick: () => cuiBlockerRunQuote(head),
            }, h(Icon, { name: 'reply', size: 10.5 }), bi('纠偏', 'Quote'))
          : null,
        h('button', {
          type: 'button',
          className: 'dnb-mini-btn',
          'data-tone': head.severity === 'critical' ? 'danger' : 'accent',
          disabled: head.kind === 'cold_resume' && coldBusy,
          onClick: () => cuiBlockerRunPrimary(head, { onBusy: setColdBusy }),
        }, head.kind === 'cold_resume' && coldBusy ? bi('瘦身中…', 'Compacting…') : head.actionLabel),
        rest.length > 0
          ? h('button', {
              type: 'button',
              className: 'dnb-mini-btn',
              title: expanded ? bi('收起队列', 'Collapse queue') : bi(`展开其余 ${rest.length} 项`, `Show ${rest.length} more`),
              onClick: () => setExpanded(v => !v),
            }, expanded ? '▾' : `+${rest.length}`)
          : null,
      ),
    ),
    expanded && rest.length > 0
      ? h(
          'div',
          { className: 'cui-blocker-list' },
          rest.map(item =>
            h(
              'div',
              { key: item.id, className: 'cui-blocker-row' },
              h(
                'div',
                { className: 'cui-blocker-main' },
                h('span', { className: 'cui-blocker-dot', 'data-severity': item.severity, 'aria-hidden': true }),
                h('span', { className: 'cui-blocker-badge', 'data-severity': item.severity }, item.badge),
                h('span', { className: 'cui-blocker-title', title: item.detail || item.title }, item.title),
              ),
              h(
                'div',
                { className: 'cui-blocker-actions' },
                item.kind === 'blocked_task' && item.task
                  ? h('button', {
                      type: 'button',
                      className: 'dnb-mini-btn',
                      onClick: () => cuiBlockerRunQuote(item),
                    }, h(Icon, { name: 'reply', size: 10.5 }), bi('纠偏', 'Quote'))
                  : null,
                h('button', {
                  type: 'button',
                  className: 'dnb-mini-btn',
                  disabled: item.kind === 'cold_resume' && coldBusy,
                  onClick: () => cuiBlockerRunPrimary(item, { onBusy: setColdBusy }),
                }, item.kind === 'cold_resume' && coldBusy ? bi('瘦身中…', 'Compacting…') : item.actionLabel),
              ),
            ),
          ),
        )
      : null,
  )
}
