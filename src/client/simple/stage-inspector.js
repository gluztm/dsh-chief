// @ts-check
import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { Icon, renderStructuredText } from '../components/common.js'
import { TelemetryCockpit } from '../components/TelemetryCockpit.js'
import { currentLeadConversation, c4StagePlain, c4StageFormatElapsed, c4StageHumanLiveAction } from './console-state.js'
import { callChiefAction } from '../api/transport.js'
import { loadChiefView } from '../api/chief.js'
import { patch, store } from '../store.js'

/**
 * Human-readable phase labels shared by pipeline, metrics, activity feed, and inspector.
 * @param {string} key
 * @returns {string}
 */
export function stagePhaseLabel(key) {
  const k = String(key || '').trim().toLowerCase()
  if (k === 'plan') return bi('规划', 'Plan')
  if (k === 'read') return bi('查阅资料', 'Read context')
  if (k === 'write') return bi('编写制作', 'Build & edit')
  if (k === 'verify') return bi('运行验证', 'Verify')
  if (k === 'work') return bi('推进处理', 'Process')
  if (k === 'dispatch') return bi('派发协调', 'Dispatch')
  return bi('执行步骤', 'Step')
}

export const STAGE_PHASE_LABELS = {
  get plan() { return stagePhaseLabel('plan') },
  get read() { return stagePhaseLabel('read') },
  get write() { return stagePhaseLabel('write') },
  get verify() { return stagePhaseLabel('verify') },
  get work() { return stagePhaseLabel('work') },
  get dispatch() { return stagePhaseLabel('dispatch') },
}

/**
 * Normalize internal role/target identifiers into clear human participant names.
 * @param {any} raw
 * @param {string} [fallback]
 * @returns {string}
 */
export function humanParticipantLabel(raw, fallback = '') {
  const s = String(raw || '').trim()
  if (!s) return fallback || bi('系统', 'System')
  const clean = s.replace(/^@/, '')
  const low = clean.toLowerCase()
  if (/^(?:lead|main|agent|主对话|主会话)$/.test(low) || /主对话\s*\(@lead\)|^lead\b/.test(low)) {
    return bi('主对话', 'Main chat')
  }
  if (/^(?:advisor|顾问|顾问模型)$/.test(low) || low.includes('advisor')) {
    return bi('顾问', 'Advisor')
  }
  if (/^(?:chief|router|dsh\s*助手|dsh\s*参谋长|参谋长|参谋|operator)$/.test(low)
    || low.startsWith('dsh 参谋长') || low.startsWith('dsh 助手')) {
    return low === 'operator' ? bi('你', 'You') : bi('参谋', 'Chief')
  }
  if (low === 'user' || low === '你' || low === '用户') return bi('你', 'You')
  if (low.startsWith('harness:')) {
    const tool = clean.slice('harness:'.length).trim()
    return humanParticipantLabel(tool, tool)
  }
  if (low === 'codex') return 'Codex'
  if (low === 'claude') return 'Claude'
  if (low === 'gemini') return 'Gemini'
  if (low === 'opencode') return 'OpenCode'
  if (low === 'aider') return 'Aider'
  if (low.startsWith('inq-') || low.startsWith('advc-')) return bi('顾问', 'Advisor')
  return c4StagePlain(clean, fallback || bi('系统', 'System'), 22)
}

/**
 * Translate raw audit log records into readable Chinese action + sender/recipient direction.
 * @param {any} audit
 * @returns {{ from: string, to: string, label: string, detail: string }}
 */
export function formatAuditEntryHuman(audit) {
  const op = String(audit?.operation || audit?.kind || audit?.stage || '').trim()
  const target = String(audit?.target || audit?.tool || '').trim()
  const reason = String(audit?.reason || '').trim()
  const by = String(audit?.by || '').trim()
  const opLow = op.toLowerCase()

  if (opLow === 'advisor.inquiry_enqueued') {
    return { from: bi('顾问', 'Advisor'), to: bi('主对话', 'Main chat'), label: bi('发起无感问询', 'Silent inquiry'), detail: reason }
  }
  if (opLow === 'advisor.inquiry_replied') {
    return { from: bi('主对话', 'Main chat'), to: bi('顾问', 'Advisor'), label: bi('原路回复问询', 'Inquiry reply'), detail: reason }
  }
  if (opLow === 'advisor.consult') {
    return { from: bi('主对话', 'Main chat'), to: bi('顾问', 'Advisor'), label: bi('独立核查复核', 'Advisor review'), detail: reason || target }
  }
  if (opLow === 'router.route') {
    return { from: bi('参谋', 'Chief'), to: bi('主对话', 'Main chat'), label: bi('路由调度决策', 'Route decision'), detail: reason || target }
  }
  if (opLow === 'advisor.support_approved') {
    return { from: bi('你', 'You'), to: bi('主对话', 'Main chat'), label: bi('响应放行支持', 'Support approved'), detail: reason }
  }
  if (op === 'bubble_harness_dispatch' || op === '外部工具派单' || op === '派单外部工具（独立进程）') {
    return { from: bi('参谋', 'Chief'), to: humanParticipantLabel(target, bi('外部工具', 'External tool')), label: bi('外部协同派单', 'External dispatch'), detail: reason }
  }
  if (/主对话递话|调整主对话工作流|主对话工作流递话/.test(op)) {
    return { from: bi('参谋', 'Chief'), to: bi('主对话', 'Main chat'), label: bi('派发执行指令', 'Sent instruction'), detail: reason }
  }
  if (/子代理递话|调整子代理工作流/.test(op)) {
    return { from: bi('参谋', 'Chief'), to: humanParticipantLabel(target, bi('子代理', 'Subagent')), label: bi('派发子任务', 'Subagent task'), detail: reason }
  }
  if (op === '申请提权') {
    return { from: bi('参谋', 'Chief'), to: bi('你', 'You'), label: bi('申请执行权限', 'Permission request'), detail: reason }
  }
  const from = humanParticipantLabel(by || 'chief', bi('参谋', 'Chief'))
  const to = target && !/^(?:global|session|chief_system|chief_panel|inq-|advc-)/i.test(target)
    ? humanParticipantLabel(target, bi('主对话', 'Main chat'))
    : (audit?.stage === 'advisor_inquiry' ? bi('顾问', 'Advisor') : bi('主对话', 'Main chat'))
  return {
    from,
    to,
    label: c4StagePlain(op || audit?.stage || bi('内部调度', 'Internal step'), bi('内部调度', 'Internal step'), 32),
    detail: reason || target,
  }
}

function fmtTime(ts) {
  const n = Number(ts) || 0
  if (!(n > 0)) return ''
  const d = new Date(n)
  if (!Number.isFinite(d.valueOf())) return ''
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
}

function verdictMeta(verdict, blocked) {
  const v = String(verdict || '').toLowerCase()
  if (blocked || v === 'block') return { label: bi('待补证', 'On hold'), tone: 'warn' }
  if (v === 'approve') return { label: bi('放行', 'Approved'), tone: 'ok' }
  if (v === 'advise') return { label: bi('建议', 'Advice'), tone: 'info' }
  if (v === 'unverified') return { label: bi('待核验', 'Unverified'), tone: 'warn' }
  return { label: bi('已复核', 'Reviewed'), tone: 'normal' }
}

function statusMeta(status) {
  const s = String(status || '').toLowerCase()
  if (s === 'running') return { label: bi('执行中', 'Running'), tone: 'info' }
  if (s === 'done') return { label: bi('已完成', 'Done'), tone: 'ok' }
  if (s === 'blocked' || s === 'failed' || s === 'interrupted') return { label: bi('受阻', 'Blocked'), tone: 'warn' }
  if (s === 'aborted') return { label: bi('已取消', 'Cancelled'), tone: 'normal' }
  if (s === 'unavailable' || s === 'throttled') return { label: bi('暂未执行', 'Skipped'), tone: 'normal' }
  if (s === 'pending' || s === 'todo') return { label: bi('待处理', 'Pending'), tone: 'normal' }
  if (s === 'delivered') return { label: bi('已送达', 'Delivered'), tone: 'info' }
  if (s === 'answered') return { label: bi('已答复', 'Answered'), tone: 'ok' }
  return { label: bi('待命', 'Idle'), tone: 'normal' }
}

function roleGlyph(label) {
  const s = String(label || '').trim()
  if (!s) return '系'
  if (/^[A-Za-z]/.test(s)) return s[0].toUpperCase()
  return s[0]
}

function roleTone(label) {
  const s = String(label || '')
  if (s.includes('顾问') || s === 'Advisor') return 'ok'
  if (s.includes('参谋') || s === 'Chief') return 'info'
  if (s.includes('你') || s === 'You') return 'warn'
  return 'normal'
}

function RouteBadge({ from, to }) {
  return h('span', { className: 'c4-route-badge' }, `${from} → ${to}`)
}

function DialogBubble({ from, to, meta = '', tone = 'normal', text = '', badge = null }) {
  const cls = 'c4-dialog-bubble' + (tone === 'reply' ? ' is-reply' : '')
  return h('div', { className: cls },
    h('span', { className: 'c4-dialog-avatar', 'data-tone': roleTone(from), 'aria-hidden': 'true' }, roleGlyph(from)),
    h('div', { className: 'c4-dialog-content' },
      h('div', { className: 'c4-dialog-head' },
        h(RouteBadge, { from, to }),
        badge ? h('span', { className: 'c4-detail-badge', 'data-tone': badge.tone }, badge.label) : null,
        meta && h('span', { className: 'c4-detail-muted' }, meta)),
      h('div', { className: 'c4-detail-rich' }, renderStructuredText(String(text || '').trim()))))
}

function FlowBanner({ left, right, arrow = '⇄', stats = [] }) {
  return h('div', { className: 'c4-flow-banner' },
    h('div', { className: 'c4-flow-pair' },
      h('span', { className: 'c4-flow-node' }, left),
      h('span', { className: 'c4-flow-arrow', 'aria-hidden': 'true' }, arrow),
      h('span', { className: 'c4-flow-node is-accent' }, right)),
    stats.length > 0 && h('div', { className: 'c4-flow-stats' },
      stats.filter(Boolean).map((st, i) =>
        h('span', { key: i, className: 'c4-flow-kpi', 'data-tone': st.tone || 'normal' },
          h('strong', null, String(st.value)),
          h('span', null, st.label)))))
}

/**
 * Concise 1-2 sentence conclusion card shown in the deliverable deck when no files are produced.
 */
export function C4ConclusionCard({ conclusion, onOpenDetail = null, onCopy = null, onFollowup = null }) {
  if (!conclusion || !conclusion.summary) return null
  return h('div', { className: 'c4-conclusion-card', 'data-c4-conclusion': '1', 'data-level': conclusion.detailLevel || 'plain' },
    h('div', { className: 'c4-conclusion-head' },
      h('span', { className: 'c4-detail-badge', 'data-tone': 'ok' }, bi('已完成 · 结论', 'Done · Summary')),
      conclusion.preferenceNote && h('span', { className: 'c4-detail-muted' }, conclusion.preferenceNote)),
    h('p', { className: 'c4-conclusion-text' }, conclusion.summary),
    h('div', { className: 'c4-conclusion-actions' },
      onOpenDetail && h('button', { type: 'button', className: 'c4-detail-btn is-primary', onClick: onOpenDetail },
        h(Icon, { name: 'layers', size: 12 }), bi('查看完整过程', 'View details')),
      onCopy && h('button', { type: 'button', className: 'c4-detail-btn', onClick: () => onCopy(conclusion.summary) },
        bi('复制结论', 'Copy')),
      onFollowup && h('button', { type: 'button', className: 'c4-detail-btn', onClick: onFollowup },
        h(Icon, { name: 'edit', size: 12 }), bi('继续补充', 'Follow up'))))
}

/**
 * Merge all advisor review dialogue sources (active, history, holds, inquiries, chat consult entries),
 * annotating explicit sender -> recipient participants on every entry.
 * @param {any} view
 */
export function collectAdvisorDialogue(view) {
  const sec = view?.secView || {}
  const meta = view?.chiefMeta || {}
  const consult = meta.advisorConsults || sec.advisorConsults || {}
  const active = consult.active
    ? {
        ...consult.active,
        fromLabel: consult.active.source === 'chief' ? bi('参谋', 'Chief') : bi('主对话', 'Main chat'),
        toLabel: bi('顾问', 'Advisor'),
      }
    : null
  const holds = Array.isArray(meta.advisorHolds)
    ? meta.advisorHolds
    : (Array.isArray(sec.advisorHolds) ? sec.advisorHolds : (Array.isArray(consult.holds) ? consult.holds : []))
  const inquiries = (Array.isArray(sec.inquiries) ? sec.inquiries : [])
    .filter(q => q && q.channel === 'advisor')
    .slice()
    .sort((a, b) => (Number(b.createdAt || b.at) || 0) - (Number(a.createdAt || a.at) || 0))
    .map(q => ({
      ...q,
      fromLabel: bi('顾问', 'Advisor'),
      toLabel: humanParticipantLabel(q.target || 'lead', bi('主对话', 'Main chat')),
      asker: bi('顾问', 'Advisor'),
      responder: humanParticipantLabel(q.answeredBy || q.target || 'lead', bi('主对话', 'Main chat')),
    }))

  const seenIds = new Set()
  const records = []
  const pushRec = (rec) => {
    if (!rec) return
    const key = String(rec.id || '').trim()
    if (key && seenIds.has(key)) return
    if (key) seenIds.add(key)
    records.push(rec)
  }

  const hist = Array.isArray(consult.history) ? consult.history : []
  for (const item of hist) {
    if (!item || typeof item !== 'object') continue
    const fromLabel = item.source === 'chief' ? bi('参谋', 'Chief') : bi('主对话', 'Main chat')
    pushRec({
      id: item.id || ('hist-' + (item.finishedAt || item.startedAt || records.length)),
      fromLabel,
      toLabel: bi('顾问', 'Advisor'),
      stageLabel: c4StagePlain(item.stageLabel || bi('通用复核', 'Review'), bi('复核', 'Review'), 32),
      modelLabel: c4StagePlain(item.modelLabel || item.modelRef || '', '', 40),
      status: item.status || 'done',
      verdict: item.verdict || '',
      blocked: Boolean(item.blocked),
      question: String(item.question || '').trim(),
      advice: String(item.advice || '').trim(),
      reason: String(item.reason || '').trim(),
      at: Number(item.finishedAt || item.startedAt) || 0,
      elapsedMs: Number(item.elapsedMs) || 0,
    })
  }

  const chatList = Array.isArray(sec.chat) ? sec.chat : []
  for (const m of chatList) {
    if (!m || m.kind !== 'consult') continue
    const adviceText = String(m.text || '').trim()
    if (!adviceText) continue
    if (m.consultId && seenIds.has(String(m.consultId))) continue
    const dupByBody = records.some(r => r.advice && adviceText.endsWith(r.advice.slice(0, 60)))
    if (dupByBody) continue
    pushRec({
      id: m.consultId || m.id || ('chat-consult-' + records.length),
      fromLabel: bi('主对话', 'Main chat'),
      toLabel: bi('顾问', 'Advisor'),
      stageLabel: bi('顾问把关', 'Advisor review'),
      modelLabel: '',
      status: 'done',
      verdict: '',
      blocked: false,
      question: '',
      advice: adviceText,
      reason: '',
      at: Number(m.at) || 0,
      elapsedMs: 0,
    })
  }

  records.sort((a, b) => (Number(b.at) || 0) - (Number(a.at) || 0))
  return {
    advisorOn: Boolean(meta.tacticalModes?.advisorReviewEnabled !== false && !meta.advisorDisabled && meta.advisorEnabled !== false),
    active,
    holds: holds.filter(Boolean),
    inquiries,
    records,
    totalCount: (active ? 1 : 0) + holds.length + inquiries.length + records.length,
  }
}

/**
 * Collect live main conversation activity, recent lead replies, tools, and masked chief-lead messages.
 * @param {any} view
 * @param {any} board
 * @param {any} consoleState
 */
export function collectLeadLiveDetail(view, board = null, consoleState = null) {
  const sid = String(view?.sessionId || '')
  const sec = view?.secView || {}
  const meta = view?.chiefMeta || {}
  const leadConv = currentLeadConversation(view)
  const live = consoleState?.live || meta.liveToolActivity || sec.liveToolActivity || null
  const rawMailbox = (Array.isArray(sec.mailbox) ? sec.mailbox : [])
    .filter(m => m && (m.fromRootId === sid || m.toRootId === sid || !m.toRootId || m.channelType === 'internal' || !m.channelType))
    .slice(0, 8)
    .map(m => ({
      ...m,
      fromLabel: humanParticipantLabel(m.from || m.fromSession, bi('参谋', 'Chief')),
      toLabel: humanParticipantLabel(m.to || m.toSession, bi('主对话', 'Main chat')),
    }))

  const internalMsgs = []
  for (const m of (Array.isArray(sec.chat) ? sec.chat : [])) {
    if (!m || m.role !== 'chief') continue
    const ch = String(m.internalChannel || '')
    const isLeadChief = ch === 'lead_chief' || ch === 'chief_inquiry'
      || /收到主对话直传请求|Chief\+Router\s*通道/.test(String(m.text || ''))
    if (!isLeadChief) continue
    internalMsgs.push({
      id: m.id || ('ichat-' + internalMsgs.length),
      fromLabel: humanParticipantLabel(m.fromRole || (String(m.text || '').includes('收到主对话直传请求') ? 'lead' : 'chief'), bi('主对话', 'Main chat')),
      toLabel: humanParticipantLabel(m.toRole || (String(m.text || '').includes('收到主对话直传请求') ? 'chief' : 'lead'), bi('参谋', 'Chief')),
      subject: ch === 'chief_inquiry' ? bi('优先问询回执', 'Priority inquiry') : bi('主对话与参谋直传', 'Direct message'),
      text: String(m.text || '').trim(),
      at: Number(m.at) || 0,
    })
  }
  const mailbox = [...rawMailbox, ...internalMsgs]
    .sort((a, b) => (Number(b.at) || 0) - (Number(a.at) || 0))
    .slice(0, 8)

  const narrativeText = String(sec.narrative?.text || '').trim()
  const cursor = board?.cursor || null
  const recentAssistants = Array.isArray(leadConv?.recentAssistants) && leadConv.recentAssistants.length > 0
    ? leadConv.recentAssistants.filter(Boolean)
    : (leadConv?.lastAssistant ? [leadConv.lastAssistant] : [])
  const recentTools = Array.isArray(leadConv?.recentTools) ? leadConv.recentTools.filter(Boolean) : []
  const recentFiles = Array.isArray(live?.recentFiles) ? live.recentFiles.filter(Boolean) : []

  return {
    running: Boolean(live?.running || leadConv?.status === 'running' || consoleState?.links?.lead),
    liveAction: live?.running ? c4StageHumanLiveAction(live) : '',
    lastTool: String(live?.lastTool || '').trim(),
    lastTarget: String(live?.lastTarget || '').trim(),
    lastCommand: String(live?.lastCommand || '').trim(),
    editedFilesCount: Number(live?.editedFilesCount) || 0,
    recentFiles,
    toolCalls: Number(live?.toolCalls) || 0,
    leadTask: String(leadConv?.taskTitle || '').trim(),
    lastUser: String(leadConv?.lastUser || '').trim(),
    recentAssistants,
    recentTools,
    mailbox,
    narrativeText,
    cursor,
  }
}

export function C4StageInspector({
  view,
  board,
  team,
  deliveredFiles,
  consoleState = null,
  v3Theme = 'class',
  inspector = null,
  onSelectInspect = null,
  onClose = null,
  onFocusInput = null,
  onQuickPrompt = null,
  onOpenCollab = null,
  onRevealDeliver = null,
  onStopActive = null,
  onResumeStopped = null,
}) {
  const [consultBusy, setConsultBusy] = React.useState(false)
  React.useEffect(() => {
    if (!inspector || !onClose || typeof document === 'undefined') return undefined
    const onKey = e => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [Boolean(inspector), onClose])

  const backdropRef = React.useRef(null)
  React.useLayoutEffect(() => {
    const el = backdropRef.current
    if (!inspector || !el || typeof el.showPopover !== 'function') return undefined
    try {
      if (!el.matches || !el.matches(':popover-open')) el.showPopover()
    } catch {}
    return () => {
      try {
        if (typeof el.hidePopover === 'function' && (!el.matches || el.matches(':popover-open'))) el.hidePopover()
      } catch {}
    }
  }, [Boolean(inspector && inspector.kind)])

  React.useEffect(() => {
    if (inspector && String(inspector.kind) === 'deliver' && onRevealDeliver) {
      onRevealDeliver()
    }
  }, [Boolean(inspector), inspector?.kind, onRevealDeliver])

  if (!inspector || !inspector.kind || String(inspector.kind) === 'deliver') return null
  const kind = String(inspector.kind)
  const sec = view?.secView || {}
  const meta = view?.chiefMeta || {}
  const live = consoleState?.live || meta.liveToolActivity || sec.liveToolActivity || null
  const liveConvs = Array.isArray(sec.liveConversations) ? sec.liveConversations : []
  const advisorData = collectAdvisorDialogue(view)
  const leadData = collectLeadLiveDetail(view, board, consoleState)

  const handleManualAdvisorConsult = async () => {
    if (!view?.sessionId || consultBusy || !advisorData.advisorOn || advisorData.active) return
    const epoch = store.sessionEpoch
    const current = () => store.sessionId === view.sessionId && epoch === store.sessionEpoch
    if (!current()) return
    setConsultBusy(true)
    try {
      const res = await callChiefAction(view.sessionId, 'advisor_consult', {
        stage: 'before_done',
        text: bi(
          '请结合当前进展与已交付成品做一次独立复核，指出潜在问题或确认可交付。',
          'Please independently review current progress and deliverables, flag issues, or confirm readiness.',
        ),
      })
      if (!current()) return
      if (!res?.ok || !res.consult?.available) {
        patch({ notice: res?.error || res?.reply || bi('顾问复核未完成，请稍后重试', 'Advisor review failed') })
      } else {
        patch({ notice: bi('顾问复核已完成', 'Advisor review completed') })
        await loadChiefView(false)
      }
    } catch (err) {
      if (current()) patch({ notice: String((err && err.message) || err || bi('顾问复核未完成，请稍后重试', 'Advisor review failed')) })
    } finally {
      setConsultBusy(false)
    }
  }

  const tabs = [
    { kind: 'lead', label: bi('主对话', 'Main chat'), count: leadData.mailbox.length },
    { kind: 'advisor', label: bi('顾问对话', 'Advisor'), count: advisorData.totalCount },
    { kind: 'mode', label: bi('工作摘要', 'Summary') },
    { kind: 'telemetry', label: bi('用量与设置', 'Usage and settings') },
  ]
  if (kind === 'workers' || liveConvs.some(c => c && c.kind !== 'lead') || consoleState?.links?.agents?.length > 0) {
    tabs.push({ kind: 'workers', label: bi('子代理', 'Agents') })
  }
  if (kind === 'phase') {
    tabs.push({ kind: 'phase', label: bi('步骤详情', 'Step') })
  }
  if (kind === 'harness' || consoleState?.activeExternalRuns?.length > 0) {
    tabs.push({ kind: 'harness', label: bi('外部工具', 'Tools') })
  }
  if (kind === 'peers' || consoleState?.linkedPeersCount > 0) {
    tabs.push({ kind: 'peers', label: bi('其他会话', 'Peers') })
  }

  const renderLead = () => h('div', { className: 'c4-detail-body' },
    h(FlowBanner, {
      left: bi('参谋', 'Chief'),
      right: bi('主对话', 'Main chat'),
      stats: [
        { value: leadData.running ? bi('执行中', 'Run') : bi('待命', 'Idle'), label: bi('状态', 'Status'), tone: leadData.running ? 'info' : 'normal' },
        { value: leadData.toolCalls, label: bi('工具调用', 'Tools') },
        { value: leadData.editedFilesCount, label: bi('改动文件', 'Files') },
      ],
    }),
    (leadData.liveAction || leadData.lastTarget || leadData.lastCommand) && h('div', { className: 'c4-detail-card is-active' },
      leadData.liveAction && h('div', { className: 'c4-detail-card-title' }, leadData.liveAction),
      leadData.lastTarget && h('div', { className: 'c4-detail-line' }, bi('当前目标：', 'Target: '), leadData.lastTarget),
      leadData.lastCommand && h('div', { className: 'c4-detail-code' }, leadData.lastCommand),
      leadData.recentFiles.length > 0 && h('div', { className: 'c4-detail-chips' },
        leadData.recentFiles.map((f, i) => h('span', { key: i, className: 'c4-detail-chip' }, f)))),
    leadData.recentAssistants.length > 0
      ? h('div', { className: 'c4-detail-section' },
          h('div', { className: 'c4-detail-section-hd' }, bi('主对话最新回复', 'Latest main-chat replies')),
          leadData.recentAssistants.slice().reverse().map((txt, idx) =>
            h('details', { key: idx, className: 'c4-detail-fold', open: idx === 0 },
              h('summary', null,
                h(RouteBadge, { from: bi('主对话', 'Main chat'), to: bi('你', 'You') }),
                h('span', null, idx === 0 ? bi('最新回复', 'Latest reply') : bi('上一条回复', 'Previous reply')),
                h('span', { className: 'c4-detail-muted' }, c4StagePlain(txt, '', 26))),
              h('div', { className: 'c4-detail-rich' }, renderStructuredText(txt)))))
      : (leadData.narrativeText
          ? h('div', { className: 'c4-detail-section' },
              h('div', { className: 'c4-detail-section-hd' }, bi('主对话进展摘录', 'Progress digest')),
              h('div', { className: 'c4-detail-card' },
                h('div', { className: 'c4-detail-rich' }, renderStructuredText(leadData.narrativeText))))
          : h('div', { className: 'c4-detail-empty' },
              bi('主对话暂未产生新的文本回复，执行中会在工具完成后同步。', 'No main-chat reply yet — updates appear here once available.'))),
    leadData.recentTools.length > 0 && h('div', { className: 'c4-detail-section' },
      h('div', { className: 'c4-detail-section-hd' }, bi('最近操作', 'Recent tool actions')),
      h('div', { className: 'c4-tool-steps' },
        leadData.recentTools.map((t, i) =>
          h('div', { key: i, className: 'c4-tool-step' },
            h('span', { className: 'c4-tool-step-idx' }, String(i + 1)),
            h('span', { className: 'c4-tool-step-txt' }, t))))),
    leadData.mailbox.length > 0 && h('div', { className: 'c4-detail-section' },
      h('div', { className: 'c4-detail-section-hd' }, bi('内部往来消息（默认已从左栏遮蔽）', 'Internal messages (hidden from main chat)')),
      h('div', { className: 'c4-timeline' },
        leadData.mailbox.map((mail, i) =>
          h('div', { key: mail.id || i, className: 'c4-timeline-item' },
            h('span', { className: 'c4-timeline-dot', 'data-tone': roleTone(mail.fromLabel), 'aria-hidden': 'true' }),
            h('details', { className: 'c4-detail-fold' },
              h('summary', null,
                h(RouteBadge, { from: mail.fromLabel, to: mail.toLabel }),
                h('span', null, c4StagePlain(mail.subject, bi('内部消息', 'Message'), 28)),
                h('span', { className: 'c4-detail-muted' }, fmtTime(mail.at))),
              mail.subject && h('div', { className: 'c4-detail-line' }, mail.subject),
              h('div', { className: 'c4-detail-rich' }, renderStructuredText(String(mail.text || '').trim() || bi('（无正文）', '(empty)')))))))),
    h('div', { className: 'c4-detail-actions' },
      onFocusInput && h('button', { type: 'button', className: 'c4-detail-btn is-primary', onClick: onFocusInput },
        h(Icon, { name: 'edit', size: 12 }), bi('给主对话发指令', 'Message main chat')),
      onQuickPrompt && h('button', { type: 'button', className: 'c4-detail-btn', onClick: () => onQuickPrompt(bi('补充一点要求：', 'Additional note: ')) },
        bi('补充要求', 'Add note'))))

  const renderAdvisor = () => h('div', { className: 'c4-detail-body' },
    h(FlowBanner, {
      left: bi('主对话', 'Main chat'),
      right: bi('顾问', 'Advisor'),
      stats: [
        { value: advisorData.records.length, label: bi('核查', 'Reviews'), tone: 'ok' },
        { value: advisorData.inquiries.length, label: bi('问询', 'Inquiries'), tone: 'info' },
        { value: advisorData.holds.length, label: bi('待补证', 'Holds'), tone: advisorData.holds.length ? 'warn' : 'normal' },
      ],
    }),
    advisorData.active && h('div', { className: 'c4-detail-card is-active' },
      h('div', { className: 'c4-detail-msg-head' },
        h(RouteBadge, { from: advisorData.active.fromLabel, to: advisorData.active.toLabel }),
        h('span', { className: 'c4-detail-card-title' },
          c4StagePlain(advisorData.active.stageLabel, bi('正在独立复核', 'Reviewing'), 36))),
      advisorData.active.question && h('div', { className: 'c4-detail-rich' }, renderStructuredText(advisorData.active.question)),
      advisorData.active.elapsedMs > 0 && h('div', { className: 'c4-detail-muted' },
        bi('已耗时 ', 'Elapsed ') + c4StageFormatElapsed(advisorData.active.elapsedMs))),
    advisorData.holds.length > 0 && h('div', { className: 'c4-detail-section' },
      h('div', { className: 'c4-detail-section-hd' }, bi('待补证阻断项', 'Pending holds')),
      advisorData.holds.map((hd, i) =>
        h(DialogBubble, {
          key: hd.consultId || i,
          from: bi('顾问', 'Advisor'),
          to: bi('主对话', 'Main chat'),
          badge: { label: bi('要求补证', 'On hold'), tone: 'warn' },
          text: hd.reason || bi('顾问要求补充核验证据', 'More evidence requested'),
        }))),
    advisorData.inquiries.length > 0 && h('div', { className: 'c4-detail-section' },
      h('div', { className: 'c4-detail-section-hd' }, bi('顾问无感问询往来（默认已从左栏遮蔽）', 'Silent advisor inquiries')),
      advisorData.inquiries.slice(0, 6).map((inq, i) => {
        const sm = statusMeta(inq.status)
        return h('details', { key: inq.inquiryId || i, className: 'c4-detail-fold', open: i === 0 },
          h('summary', null,
            h(RouteBadge, { from: inq.asker, to: inq.responder }),
            h('span', { className: 'c4-detail-badge', 'data-tone': sm.tone }, sm.label),
            h('span', null, c4StagePlain(inq.question, bi('问询', 'Inquiry'), 34)),
            h('span', { className: 'c4-detail-muted' }, fmtTime(inq.createdAt || inq.at))),
          h('div', { className: 'c4-dialog-pair' },
            h(DialogBubble, { from: inq.asker, to: inq.responder, meta: bi('问询问题', 'Question'), text: inq.question || '' }),
            inq.answer && h(DialogBubble, { from: inq.responder, to: inq.asker, tone: 'reply', meta: bi('原路答复', 'Reply'), text: inq.answer })))
      })),
    advisorData.records.length > 0
      ? h('div', { className: 'c4-detail-section' },
          h('div', { className: 'c4-detail-section-hd' }, bi('核查意见与对话记录', 'Review history')),
          advisorData.records.map((rec, i) => {
            const vm = rec.status === 'done' ? verdictMeta(rec.verdict, rec.blocked) : statusMeta(rec.status)
            return h('details', { key: rec.id || i, className: 'c4-detail-fold', open: i === 0 },
              h('summary', null,
                h(RouteBadge, { from: rec.fromLabel, to: rec.toLabel }),
                h('span', { className: 'c4-detail-badge', 'data-tone': vm.tone }, vm.label),
                h('span', null, rec.stageLabel + (rec.modelLabel ? ' · ' + rec.modelLabel : '')),
                h('span', { className: 'c4-detail-muted' }, fmtTime(rec.at) || (rec.elapsedMs ? c4StageFormatElapsed(rec.elapsedMs) : ''))),
              h('div', { className: 'c4-dialog-pair' },
                rec.question && h(DialogBubble, { from: rec.fromLabel, to: rec.toLabel, meta: bi('送审内容', 'Submitted'), text: rec.question }),
                h(DialogBubble, { from: rec.toLabel, to: rec.fromLabel, tone: 'reply', meta: bi('核查意见', 'Feedback'), badge: vm, text: rec.advice || rec.reason || bi('（无详细意见正文）', '(no advice body)') })))
          }))
      : (!advisorData.active && !advisorData.holds.length && !advisorData.inquiries.length &&
          h('div', { className: 'c4-detail-empty' },
            advisorData.advisorOn
              ? bi('顾问已开启，暂无核查记录；新发包的成品任务会在交付前提示送审，也可随时点击下方按钮立即复核。', 'Advisor is on. Deliverable tasks prompt a pre-delivery review, or click below to review now.')
              : bi('顾问复核当前已关闭，如需把关请点击下方按钮开启。', 'Advisor review is currently off. Enable it below to review key steps.'))),
    h('div', { className: 'c4-detail-actions' },
      advisorData.advisorOn && h('button', {
        type: 'button',
        className: 'c4-detail-btn is-primary',
        'data-c4-advisor-consult': '1',
        disabled: Boolean(!view?.sessionId || consultBusy || advisorData.active),
        onClick: () => void handleManualAdvisorConsult(),
      }, h(Icon, { name: 'eye', size: 12 }), (consultBusy || advisorData.active) ? bi('顾问复核中…', 'Reviewing…') : bi('立即请顾问复核', 'Review now')),
      onOpenCollab && h('button', {
        type: 'button',
        className: 'c4-detail-btn' + (advisorData.advisorOn ? '' : ' is-primary'),
        onClick: () => onOpenCollab('advisor'),
      }, h(Icon, { name: 'sliders', size: 12 }), bi('顾问开关与设置', 'Advisor settings'))))

  const renderMode = () => {
    const audits = (Array.isArray(sec.auditLog) ? sec.auditLog : []).slice(0, 10)
    return h('div', { className: 'c4-detail-body' },
      h(FlowBanner, {
        left: bi('你', 'You'),
        right: bi('参谋', 'Chief'),
        stats: [
          { value: consoleState?.isAwayManaged ? bi('托管', 'Away') : bi('协作', 'Collab'), label: bi('模式', 'Mode'), tone: consoleState?.isAwayManaged ? 'warn' : 'info' },
          { value: audits.length, label: bi('调度记录', 'Actions') },
        ],
      }),
      leadData.narrativeText
        ? h('div', { className: 'c4-detail-section' },
            h('div', { className: 'c4-detail-section-hd' }, bi('当前全局摘要', 'Progress summary')),
            h('div', { className: 'c4-detail-card' },
              h('div', { className: 'c4-detail-rich' }, renderStructuredText(leadData.narrativeText))))
        : h('div', { className: 'c4-detail-empty' }, bi('暂无全局摘要，任务推进后会自动更新。', 'No summary yet.')),
      audits.length > 0 && h('div', { className: 'c4-detail-section' },
        h('div', { className: 'c4-detail-section-hd' }, bi('内部调度时间轴（点击展开详情）', 'Dispatch timeline')),
        h('div', { className: 'c4-timeline' },
          audits.map((a, i) => {
            const item = formatAuditEntryHuman(a)
            return h('div', { key: a.id || i, className: 'c4-timeline-item' },
              h('span', { className: 'c4-timeline-dot', 'data-tone': roleTone(item.from), 'aria-hidden': 'true' }),
              h('details', { className: 'c4-detail-fold' },
                h('summary', null,
                  h(RouteBadge, { from: item.from, to: item.to }),
                  h('span', null, item.label),
                  h('span', { className: 'c4-detail-muted' }, fmtTime(a.at))),
                h('div', { className: 'c4-detail-rich' }, renderStructuredText(item.detail || bi('（无附加说明）', '(no details)')))))
          }))),
      h('div', { className: 'c4-detail-actions' },
        onOpenCollab && h('button', { type: 'button', className: 'c4-detail-btn is-primary', onClick: () => onOpenCollab('mode') },
          h(Icon, { name: 'sliders', size: 12 }), bi('切换协作模式', 'Change mode'))))
  }

  const renderWorkers = () => {
    const tasks = Array.isArray(board?.tasks) ? board.tasks.filter(Boolean) : []
    const workerConvs = liveConvs.filter(c => c && c.kind !== 'lead')
    return h('div', { className: 'c4-detail-body' },
      workerConvs.length > 0 && h('div', { className: 'c4-detail-section' },
        h('div', { className: 'c4-detail-section-hd' }, bi('子代理实时动态', 'Subagents')),
        workerConvs.map((w, i) => {
          const sm = statusMeta(w.status)
          return h('details', { key: w.key || i, className: 'c4-detail-fold', open: i === 0 },
            h('summary', null,
              h(RouteBadge, { from: bi('主对话', 'Main chat'), to: w.handle || w.key }),
              h('span', { className: 'c4-detail-badge', 'data-tone': sm.tone }, sm.label),
              h('span', { className: 'c4-detail-muted' }, c4StagePlain(w.taskTitle, '', 26))),
            w.lastAssistant && h('div', { className: 'c4-detail-rich' }, renderStructuredText(w.lastAssistant)),
            w.recentTools?.length > 0 && h('div', { className: 'c4-detail-chips' },
              w.recentTools.map((t, j) => h('span', { key: j, className: 'c4-detail-chip' }, t))))
        })),
      tasks.length > 0
        ? h('div', { className: 'c4-detail-section' },
            h('div', { className: 'c4-detail-section-hd' }, bi('任务清单', 'Tasks')),
            tasks.map((t, i) => {
              const sm = statusMeta(t.status)
              return h('div', { key: t.id || i, className: 'c4-detail-audit-row' },
                h('span', { className: 'c4-detail-badge', 'data-tone': sm.tone }, sm.label),
                h('span', null, c4StagePlain(t.title, bi('待办', 'Task'), 64)),
                t.owner && h('span', { className: 'c4-detail-muted' }, humanParticipantLabel(t.owner)))
            }))
        : (!workerConvs.length && h('div', { className: 'c4-detail-empty' }, bi('当前暂无子代理或拆分任务。', 'No subagents or tasks yet.'))))
  }

  const renderPhase = () => {
    const id = String(inspector.id || '')
    const task = (Array.isArray(board?.tasks) ? board.tasks : []).find(t => t && t.id === id) || null
    const phaseKey = String(inspector.phaseKey || id || '').replace(/^phase-/, '')
    const livePhase = (Array.isArray(live?.phases) ? live.phases : []).find(p => p && p.key === phaseKey) || null
    const title = task?.title || inspector.title || stagePhaseLabel(phaseKey)
    const sm = statusMeta(task?.status || (livePhase && Number(livePhase.segStart) > 0 && !livePhase.endedAt ? 'running' : 'done'))
    return h('div', { className: 'c4-detail-body' },
      h('div', { className: 'c4-detail-card is-active' },
        h('div', { className: 'c4-detail-meta-row' },
          h('span', { className: 'c4-detail-badge', 'data-tone': sm.tone }, sm.label),
          livePhase?.count > 0 && h('span', { className: 'c4-detail-muted' }, bi(`调用 ${livePhase.count} 次`, `${livePhase.count} calls`)),
          livePhase?.ms > 0 && h('span', { className: 'c4-detail-muted' }, c4StageFormatElapsed(livePhase.ms))),
        h('div', { className: 'c4-detail-card-title' }, title),
        task?.owner && h('div', { className: 'c4-detail-line' }, bi('负责人：', 'Owner: '), humanParticipantLabel(task.owner)),
        task?.note && h('div', { className: 'c4-detail-rich' }, renderStructuredText(task.note)),
        livePhase?.lastTarget && h('div', { className: 'c4-detail-code' }, livePhase.lastTarget)),
      h('div', { className: 'c4-detail-actions' },
        onSelectInspect && h('button', { type: 'button', className: 'c4-detail-btn is-primary', onClick: () => onSelectInspect({ kind: 'lead' }) },
          bi('查看主对话', 'Main chat live')),
        onSelectInspect && h('button', { type: 'button', className: 'c4-detail-btn', onClick: () => onSelectInspect({ kind: 'advisor' }) },
          bi('查看顾问对话', 'Advisor dialogue'))))
  }

  const renderHarness = () => {
    const enrolled = Array.isArray(sec.bubble?.enrolledHarnesses) ? sec.bubble.enrolledHarnesses : []
    const activeRuns = Array.isArray(sec.bubble?.activeExternalRuns) ? sec.bubble.activeExternalRuns : []
    const harnessMails = (Array.isArray(sec.mailbox) ? sec.mailbox : [])
      .filter(m => m && (String(m.fromRootId || '').startsWith('harness:') || String(m.toRootId || '').startsWith('harness:')))
      .slice(0, 6)
    return h('div', { className: 'c4-detail-body' },
      activeRuns.length > 0 && h('div', { className: 'c4-detail-section' },
        h('div', { className: 'c4-detail-section-hd' }, bi('运行中的外部任务', 'Active external runs')),
        activeRuns.map((r, i) => h('div', { key: r.id || i, className: 'c4-detail-card is-active' },
          h('div', { className: 'c4-detail-msg-head' },
            h(RouteBadge, { from: bi('参谋', 'Chief'), to: humanParticipantLabel(r.label || r.provider, bi('外部工具', 'External tool')) }),
            h('span', { className: 'c4-detail-badge', 'data-tone': 'info' }, bi('执行中', 'Running'))),
          r.prompt && h('div', { className: 'c4-detail-rich' }, renderStructuredText(c4StagePlain(r.prompt, '', 160)))))),
      harnessMails.length > 0 && h('div', { className: 'c4-detail-section' },
        h('div', { className: 'c4-detail-section-hd' }, bi('外部工具消息', 'External tool messages')),
        h('div', { className: 'c4-timeline' },
          harnessMails.map((m, i) => h('div', { key: m.id || i, className: 'c4-timeline-item' },
            h('span', { className: 'c4-timeline-dot', 'data-tone': 'info', 'aria-hidden': 'true' }),
            h('details', { className: 'c4-detail-fold', open: i === 0 },
              h('summary', null,
                h(RouteBadge, { from: humanParticipantLabel(m.from || m.fromRootId), to: humanParticipantLabel(m.to || m.toRootId) }),
                h('span', null, c4StagePlain(m.subject, '', 26)),
                h('span', { className: 'c4-detail-muted' }, fmtTime(m.at))),
              h('div', { className: 'c4-detail-rich' }, renderStructuredText(String(m.text || '').trim()))))))),
      enrolled.length > 0
        ? h('div', { className: 'c4-detail-section' },
            h('div', { className: 'c4-detail-section-hd' }, bi('已接入外部工具', 'Enrolled tools')),
            h('div', { className: 'c4-detail-chips' },
              enrolled.map((e, i) => h('span', { key: e.provider || i, className: 'c4-detail-chip' }, e.label || e.provider))))
        : (!activeRuns.length && !harnessMails.length && h('div', { className: 'c4-detail-empty' }, bi('尚未接入外部工具。', 'No external tools connected.'))),
      h('div', { className: 'c4-detail-actions' },
        onOpenCollab && h('button', { type: 'button', className: 'c4-detail-btn is-primary', onClick: () => onOpenCollab('harness') },
          h(Icon, { name: 'sliders', size: 12 }), bi('管理外部协同', 'Manage tools'))))
  }

  const renderPeers = () => {
    const pairMails = (Array.isArray(sec.mailbox) ? sec.mailbox : [])
      .filter(m => m && m.channelType === 'pair' && !String(m.fromRootId || '').startsWith('harness:') && !String(m.toRootId || '').startsWith('harness:'))
      .slice(0, 6)
    const windows = Array.isArray(consoleState?.links?.windows) ? consoleState.links.windows : []
    return h('div', { className: 'c4-detail-body' },
      windows.length > 0
        ? h('div', { className: 'c4-detail-section' },
            h('div', { className: 'c4-detail-section-hd' }, bi('已联动窗口', 'Linked sessions')),
            windows.map((w, i) => h('div', { key: w.id || i, className: 'c4-detail-audit-row' },
              h('span', { className: 'c4-detail-badge', 'data-tone': w.status === 'running' ? 'info' : 'normal' },
                w.status === 'running' ? bi('执行中', 'Running') : bi('待命', 'Idle')),
              h('span', null, w.name || w.id))))
        : h('div', { className: 'c4-detail-empty' }, bi('当前为单窗模式，尚未联动其他主会话。', 'No linked peer sessions yet.')),
      pairMails.length > 0 && h('div', { className: 'c4-detail-section' },
        h('div', { className: 'c4-detail-section-hd' }, bi('跨窗往来消息', 'Cross-session messages')),
        h('div', { className: 'c4-timeline' },
          pairMails.map((m, i) => h('div', { key: m.id || i, className: 'c4-timeline-item' },
            h('span', { className: 'c4-timeline-dot', 'data-tone': 'info', 'aria-hidden': 'true' }),
            h('details', { className: 'c4-detail-fold', open: i === 0 },
              h('summary', null,
                h(RouteBadge, { from: humanParticipantLabel(m.from || m.fromRootId, bi('主对话', 'Main chat')), to: humanParticipantLabel(m.to || m.toRootId, bi('对端窗口', 'Peer window')) }),
                h('span', { className: 'c4-detail-muted' }, fmtTime(m.at))),
              h('div', { className: 'c4-detail-rich' }, renderStructuredText(String(m.text || '').trim()))))))),
      h('div', { className: 'c4-detail-actions' },
        onOpenCollab && h('button', { type: 'button', className: 'c4-detail-btn is-primary', onClick: () => onOpenCollab('sessions') },
          h(Icon, { name: 'network', size: 12 }), bi('管理跨窗协同', 'Manage sessions'))))
  }

  const renderTelemetry = () => h('div', { className: 'c4-detail-body' },
    h(TelemetryCockpit, {
      view,
      variant: 'simple',
      open: true,
      onClose: null,
      onOpenLeadDrawer: () => onSelectInspect && onSelectInspect({ kind: 'lead' }),
      onStopActive,
      onResumeStopped,
    }))

  let bodyNode = renderLead()
  if (kind === 'advisor') bodyNode = renderAdvisor()
  else if (kind === 'mode') bodyNode = renderMode()
  else if (kind === 'telemetry') bodyNode = renderTelemetry()
  else if (kind === 'workers') bodyNode = renderWorkers()
  else if (kind === 'phase') bodyNode = renderPhase()
  else if (kind === 'harness') bodyNode = renderHarness()
  else if (kind === 'peers') bodyNode = renderPeers()

  return h('div', {
    ref: backdropRef,
    popover: 'manual',
    className: 'c4-inspector-backdrop',
    'data-c4-inspector-backdrop': '1',
    'data-cui-theme': v3Theme,
    onClick: e => { if (e.target === e.currentTarget && onClose) onClose() },
  },
    h('section', {
      className: 'c4-inspector-modal',
      role: 'dialog',
      'aria-modal': 'true',
      'data-c4-inspector': '1',
      'data-kind': kind,
      'aria-label': bi('协作过程与内部对话详情', 'Live collaboration inspector'),
    },
      v3Theme === 'prism' && h('span', { className: 'c4-prism-bar c4-inspector-prism', 'aria-hidden': 'true' },
        h('span', { className: 'c4-pb-1' }),
        h('span', { className: 'c4-pb-2' }),
        h('span', { className: 'c4-pb-3' }),
        h('span', { className: 'c4-pb-4' })),
      h('div', { className: 'c4-detail-head' },
        h('div', { className: 'c4-detail-tabs', role: 'tablist' },
          tabs.map(t => h('button', {
            key: t.kind,
            type: 'button',
            role: 'tab',
            className: 'c4-detail-tab',
            'aria-selected': kind === t.kind,
            'data-active': kind === t.kind ? '1' : '0',
            onClick: () => onSelectInspect && onSelectInspect({ kind: t.kind }),
          }, t.label, t.count > 0 ? h('span', { className: 'c4-detail-tab-cnt' }, String(t.count)) : null))),
        onClose && h('button', {
          type: 'button',
          className: 'c4-detail-close',
          'aria-label': bi('关闭详情', 'Close inspector'),
          onClick: onClose,
        }, h(Icon, { name: 'x', size: 15 }))),
      bodyNode))
}
