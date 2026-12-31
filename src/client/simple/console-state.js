// @ts-check
import { bi } from '../i18n.js'

const c4StageInternalRe = /\b(?:chief_router|chief_advisor|delegationId|childSessionId|mnemon|subagent|advisor_consult|boardOps|relays)\b/gi
const C4_INTERNAL_CONCLUSION_RE = /(?:已通过\s*Chief\+Router\s*原路回传问询|看板侧提示该问询已结案|优先问询回执|Advisor\s*只读通道|Chief\+Router\s*通道|chief_router\b|reply_inquiry\b|#inq-[a-z0-9-]+|已原路回传|未向老板直接发送零散消息|统一由参谋长向|水泡派单|链式接力|强介入督导|主动取档上桌|梦境漫游)/i

export function c4StagePlain(raw, fallback = '', maxLen = 56) {
  const s = String(raw ?? '')
    .replace(/\[dsh-mnemon:[^\]]*\][\s\S]*/gi, '')
    .replace(/^\s*#{1,6}\s*/gm, '')
    .replace(/^\s*-{3,}\s*$/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(c4StageInternalRe, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!s) return fallback
  return s.length > maxLen ? s.slice(0, maxLen) + '…' : s
}

export function c4HumanizeError(raw, fallback = '') {
  const s = String((raw && raw.message) || raw || '').trim()
  if (/failed to fetch|networkerror|load failed/i.test(s)) {
    return bi('与本地服务暂时断开，请稍后重试', 'Connection lost — please retry')
  }
  if (/aborted|aborterror|timeout|etimedout/i.test(s)) {
    return bi('请求超时，请稍后重试', 'Request timed out — please retry')
  }
  if (/econnrefused/i.test(s)) {
    return bi('本地服务未响应，请检查后重试', 'Local service unavailable — please retry')
  }
  if (/^http\s*5\d\d\b/i.test(s)) {
    return bi('服务暂时繁忙，请稍后重试', 'Service temporarily unavailable — please retry')
  }
  if (/^typeerror\b/i.test(s)) {
    return fallback || bi('操作未完成，请稍后重试', 'Operation failed — please retry')
  }
  return c4StagePlain(s, fallback || bi('发生错误，请稍后重试', 'Something went wrong — please try again'), 120)
}

export function c4StageHumanLiveAction(liveAct, fallback = '') {
  const phase = liveAct?.phases?.find(p => p?.segStart && !p.endedAt)?.key
  if (phase === 'plan') return bi('正在规划步骤', 'Planning')
  if (phase === 'verify') return bi('正在运行核验', 'Running verification')
  if (phase === 'write') return bi('正在更新成品', 'Updating the result')
  if (phase === 'read') return bi('正在查看资料', 'Reading context')
  const tool = String(liveAct?.lastTool || liveAct?.lastCommand || '').toLowerCase()
  if (/read|view|cat|open|list|stat/.test(tool)) return bi('正在查看相关资料', 'Reading context')
  if (/write|edit|patch|apply|replace|create/.test(tool)) return bi('正在写入或更新成品文件', 'Writing or updating deliverable')
  if (/test|check|verify/.test(tool)) return bi('正在运行核验', 'Running verification')
  if (/build/.test(tool)) return bi('正在构建', 'Building')
  if (/search|grep|find|glob|rg|fetch|web/.test(tool)) return bi('正在检索所需信息', 'Searching information')
  if (/run|exec|cmd|shell|bash|npm|node/.test(tool)) return bi('正在执行命令', 'Running a command')
  return fallback || bi('正在推进当前步骤', 'Working on current step')
}

export function c4StageFormatElapsed(ms) {
  if (ms > 0 && ms < 1000) return '<1s'
  const totalSec = Math.max(0, Math.floor((Number(ms) || 0) / 1000))
  if (totalSec < 60) return totalSec + 's'
  const min = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  return min + 'm ' + String(sec).padStart(2, '0') + 's'
}

export function c4StageFormatFreshness(ts, now = Date.now()) {
  const at = Number(ts) || 0
  if (at <= 0 || at > now + 5000) return ''
  const diffSec = Math.max(0, Math.floor((now - at) / 1000))
  if (diffSec < 15) return bi('刚刚更新', 'Just updated')
  if (diffSec < 60) return bi(`${diffSec}秒前更新`, `Updated ${diffSec}s ago`)
  if (diffSec < 3600) {
    const mins = Math.floor(diffSec / 60)
    return bi(`${mins}分钟前更新`, `Updated ${mins}m ago`)
  }
  return ''
}

export function isPassiveUnboundJobWait(item) {
  if (!item || typeof item !== 'object') return false
  const did = String(item.delegationId || '')
  const job = item.nodes && item.nodes.job_settled
  const deliv = item.nodes && item.nodes.worker_delivered
  const reason = String(item.waitingReason || '')
  if (did.startsWith('job:') && (item.overallStatus === 'unknown' || (job && ['settled', 'failed', 'killed', 'cancelled', 'removed'].includes(job.status) && (!deliv || deliv.status === 'pending')))) {
    return true
  }
  if (reason.includes('独立作业已退出')) return true
  return false
}

export function isSimplePendingWait(item, dismissedWaitIds = null) {
  if (!item || typeof item !== 'object') return false
  if (!['waiting', 'blocked', 'unknown'].includes(item.overallStatus)) return false
  if (isPassiveUnboundJobWait(item)) return false
  const key = String(item.delegationId || item.waitingReason || item.title || '').trim()
  if (key && dismissedWaitIds && dismissedWaitIds[key]) return false
  return true
}

export function isSimpleUserWait(item, dismissedWaitIds = null) {
  return isSimplePendingWait(item, dismissedWaitIds) && item.singleWakeupOwner === 'user'
}

export function isCompactionMaintenanceWork(work) {
  if (!work || typeof work !== 'object') return false
  return work.kind === 'compaction' || (work.tone === 'archive' && /压缩|compact/i.test(String(work.label || '')))
}

export function currentLeadConversation(view) {
  const sec = view?.secView
  const sid = view?.sessionId
  if (!sid || sid === 'global' || view.chiefMeta?.sessionEnabled === false || (sec?.sessionId && sec.sessionId !== sid)) return null
  return Array.isArray(sec?.liveConversations)
    ? sec.liveConversations.find(c => c?.kind === 'lead' && !c.stale && (!c.sessionId || c.sessionId === sid)) || null
    : null
}

export function leadReplyPreview(lead) {
  const text = (Array.isArray(lead?.recentAssistants) && lead.recentAssistants.at(-1)) || lead?.lastAssistant
  if (typeof text !== 'string' || C4_INTERNAL_CONCLUSION_RE.test(text) || isCompactionReceiptChat({ text })
    || /隔夜冷压|#arch-|\[dsh-mnemon:|chief_(?:board|router|advisor)/i.test(text)) return ''
  return c4StagePlain(text, '', 420)
}

export function isCompactionReceiptChat(item) {
  if (!item || typeof item !== 'object') return false
  if (item.receiptEvent && item.receiptEvent.kind === 'compaction') return true
  return /^(?:-\s*)?【[^】]*(?:智选压缩|逐项授权压缩|自动压缩)[^】]*】/.test(String(item.text || ''))
}

/**
 * Single canonical ViewModel for Simple Mode.
 * Header, welcome screen, pipeline, topology, metrics, live feed, and collab controls
 * derive from this single snapshot so state mismatches become unrepresentable.
 * @param {{ view?: ChiefView, board?: BoardState | null, team?: TeamState | null, output?: ResultOutput | null, deliveredFiles?: DeliveredFile[] | null, progress?: any, now?: number }} [input]
 * @returns {SimpleConsoleState}
 */
export function deriveSimpleConsoleState({
  view,
  board = null,
  team = null,
  output = null,
  deliveredFiles = null,
  progress = null,
  now = Date.now(),
} = {}) {
  const sid = String(view?.sessionId || '')
  const meta = view?.chiefMeta || {}
  const sec = view?.secView || {}
  const tm = meta.tacticalModes || {}
  const sessionEnabled = meta.sessionEnabled !== false
  const isAway = Boolean(meta.permissionMode === 'chief' && (meta.runMode === 'managed' || tm.intervention))
  const isManaged = Boolean(meta.runMode === 'managed' || tm.intervention)
  const isStopped = Boolean(meta.runtimeGuard?.circuitBroken || meta.stopped || meta.paceMode === 'stopped')

  const bubble = sec.bubble || {}
  const enrolledHarnesses = Array.isArray(bubble.enrolledHarnesses) ? bubble.enrolledHarnesses : []
  const availableHarnesses = Array.isArray(bubble.availableHarnesses) ? bubble.availableHarnesses : []
  const activeExternalRuns = Array.isArray(bubble.activeExternalRuns) ? bubble.activeExternalRuns : []
  const cluster = Array.isArray(sec.cluster) ? sec.cluster : []
  const otherSessions = Array.isArray(sec.otherSessions) ? sec.otherSessions : []
  const peers = (Array.isArray(sec.peers) ? sec.peers : []).filter(p => sid && p && !p.stale && p.verifiedInstance !== false)
  const windows = peers.filter(p => p.kind === 'peer-session' && p.id && p.id !== sid)
  const linkedPeersCount = sid ? Math.max(windows.length, cluster.length - 1) : 0
  const missionMeta = meta.missionMeta || null
  const missionBound = Boolean(missionMeta && missionMeta.isMapped)
  const advisorOn = tm.advisorReviewEnabled !== false && !meta.advisorDisabled && meta.advisorEnabled !== false
  const autoHarnessOn = Boolean(tm.autoExternalHarness)
  const multiSessionOn = Boolean(tm.multiSessionCollab)
  const hasCustomCollab = Boolean(
    tm.advisorReviewEnabled === false
    || autoHarnessOn
    || multiSessionOn
    || missionBound,
  )
  const activeCount = (autoHarnessOn ? 1 : 0) + (multiSessionOn ? 1 : 0) + (missionBound ? 1 : 0) + (!advisorOn ? 1 : 0)

  const rawBusyStartedAt = view?.secBusy || view?.secRegenerating ? Number(view?.secBusyStartedAt || 0) : 0
  const dispatchedAt = Number(view?.lastTurnDispatchedAt) || 0
  const activity = meta.liveToolActivity
  const tasks = Array.isArray(board?.tasks) ? board.tasks.filter(Boolean) : []
  const doneTasks = tasks.filter(t => t.status === 'done').length
  const doingTasks = tasks.filter(t => t.status === 'doing').length
  const blockedTasks = tasks.filter(t => t.status === 'blocked').length
  const taskEnds = tasks.map(t => Number(t?.completedAt || t?.updatedAt || 0)).filter(n => n > 0)
  const maxTaskEnd = taskEnds.length ? Math.max(...taskEnds) : 0
  const dispatchGrace = Boolean(
    !rawBusyStartedAt
    && dispatchedAt > 0
    && activity?.running
    && (maxTaskEnd === 0 || maxTaskEnd < dispatchedAt),
  )
  const busyStartedAt = rawBusyStartedAt || (dispatchGrace ? dispatchedAt : 0)
  const cutoff = busyStartedAt ? busyStartedAt - 2000 : 0
  const isPrevious = at => Number(at) > 0 && Number(at) < cutoff
  const live = !activity || isPrevious(activity.startedAt) ? null : {
    ...activity,
    phases: Array.isArray(activity.phases) ? activity.phases.filter(p => p && !isPrevious(p.startedAt || p.segStart)) : [],
  }
  const run = team?.sid === sid && !isPrevious(team?.run?.started) ? (team?.run || null) : null

  const files = Array.isArray(deliveredFiles)
    ? deliveredFiles
    : (sid && Array.isArray(sec.deliveredFiles) ? sec.deliveredFiles : (sid && Array.isArray(meta.deliveredFiles) ? meta.deliveredFiles : []))
  const fileCount = files.length
  const hasOutput = Boolean((output && output.sid === sid && output.spec) || (run?.status === 'done' && run?.result))
  const hasDelivered = hasOutput || fileCount > 0
  const secHasConclusionField = Boolean(sec && Object.prototype.hasOwnProperty.call(sec, 'conclusionSummary'))
  const rawConclusionCandidate = secHasConclusionField
    ? (sec.conclusionSummary && sec.conclusionSummary.summary ? sec.conclusionSummary : null)
    : (meta.conclusionSummary && meta.conclusionSummary.summary ? meta.conclusionSummary : null)
  const rawConclusion = rawConclusionCandidate
    && !C4_INTERNAL_CONCLUSION_RE.test(String(rawConclusionCandidate.summary || ''))
    && !C4_INTERNAL_CONCLUSION_RE.test(String(rawConclusionCandidate.headline || ''))
    ? rawConclusionCandidate
    : null
  const allTasksDone = tasks.length > 0 && doneTasks === tasks.length && doingTasks === 0 && blockedTasks === 0

  const chatList = Array.isArray(sec.chat) ? sec.chat : []
  const chatCount = chatList.length
  const consult = meta.advisorConsults || sec.advisorConsults
  const consultHist = Array.isArray(consult?.history)
    ? consult.history.filter(h => h && (h.status === 'done' || h.verdict))
    : []
  const lastConsult = consultHist.at(-1) || null
  const verdictText = v => (
    v === 'approve' ? bi('通过', 'Approved')
      : v === 'block' ? bi('拦截', 'Blocked')
        : v === 'advise' ? bi('建议', 'Advised')
          : ''
  )
  const advisorSummary = {
    count: consultHist.length,
    verdict: String(lastConsult?.verdict || ''),
    verdictLabel: verdictText(String(lastConsult?.verdict || '')),
    label: consultHist.length > 0
      ? (verdictText(String(lastConsult?.verdict || ''))
          ? bi(`已审 ${consultHist.length} 次 · ${verdictText(String(lastConsult?.verdict || ''))}`, `${consultHist.length}x · ${verdictText(String(lastConsult?.verdict || ''))}`)
          : bi(`已审 ${consultHist.length} 次`, `${consultHist.length} reviewed`))
      : '',
  }
  const active = consult?.active
  const advActive = Boolean(sid && ((active && (!active.status || active.status === 'running') && !isPrevious(active.startedAt))
    || (run?.status === 'running' && run.events?.some(e => e?.kind === 'review' && e.status === 'running' && !isPrevious(e.start)))))
  const waitingItems = Array.isArray(meta.waitingCenter?.items) ? meta.waitingCenter.items : []
  const hostPrompt = sid && view?.hostPendingInteractions && typeof view.hostPendingInteractions === 'object'
    ? view.hostPendingInteractions[sid] || null
    : null
  const pendingApprovalsActive = Array.isArray(meta.pendingApprovals)
    ? meta.pendingApprovals.filter(a => (
      a
      && a.status === 'pending'
      && a.id !== view?.approvalBusyId
      && !(Number(a.expiresAt) > 0 && Number(a.expiresAt) < now)
    ))
    : []
  const hasBlockingApproval = pendingApprovalsActive.some(a => !(allTasksDone && hasDelivered && a.kind === 'compact'))
  const waitingUser = Boolean(hostPrompt)
    || waitingItems.some(it => isSimpleUserWait(it, view?.dismissedWaitIds))
    || hasBlockingApproval
    || Boolean(meta.pendingElevation && meta.pendingElevation.status === 'pending' && !view?.elevationBusy)
    || run?.status === 'decision'
  const failed = Boolean(run?.status === 'failed' || run?.status === 'interrupted')

  const events = Array.isArray(run?.events) ? run.events.filter(e => e && !isPrevious(e.start)) : []
  const lastEvent = events.find(e => e && e.status === 'running') || events.at(-1) || null
  const activeWorkers = events.filter(e => e && e.kind === 'worker' && e.status === 'running').length
  const totalWorkers = events.filter(e => e && e.kind === 'worker').length
  const doneWorkers = events.filter(e => e && e.kind === 'worker' && e.status === 'done').length

  const running = a => a.status === 'running'
  const roster = new Map()
  for (const a of [...peers.filter(p => p.kind === 'subagent'), ...(Array.isArray(view?.subagents) ? view.subagents : [])]) {
    if (!sid || !a?.id || a.id === sid || a.name === 'lead' || a.isLead || a.isCurrentRoot === false || (a.rootId && a.rootId !== sid)) continue
    if (a.stale || a.verifiedInstance === false || ['stale','unavailable'].includes(a.status)) roster.delete(a.id)
    else roster.set(a.id, a)
  }
  const agents = [...roster.values()]
  const recent = at => at > 0 && !isPrevious(at) && at <= now && now - at < 6000
  const dispatchAt = Number(live?.leadDispatchAt) || 0
  const mail = (Array.isArray(sec.mailbox) ? sec.mailbox : []).filter(m => m && m.channelType === 'pair'
    && !m.detachedFromCluster && !['unrouted','stale_target'].includes(m.routedStatus) && recent(m.at)
    && windows.some(w => (m.fromRootId === sid && m.toRootId === w.id) || (m.toRootId === sid && m.fromRootId === w.id)))
    .sort((a,b) => b.at - a.at)[0]
  const inquiry = (Array.isArray(sec.inquiries) ? sec.inquiries : []).find(q => sid && q?.channel === 'advisor'
    && ['lead','主对话'].includes(String(q.target || 'lead').replace(/^@/, '').toLowerCase())
    && ['pending','delivered'].includes(q.status) && (!q.expiresAt || q.expiresAt > now))
  const activeWork = meta.activeWork || sec.activeWork
  const backendChiefBusy = Boolean(sid && sessionEnabled && !isStopped && activeWork?.id && !isCompactionMaintenanceWork(activeWork))
  const nativeLeadActive = !isStopped && currentLeadConversation(view)?.status === 'running'
  const links = {
    inquiry, reviewSource: advActive ? active?.source || (active ? 'unknown' : 'chief') : '',
    agents, windows, runningAgents: agents.filter(running), runningWindows: windows.filter(running),
    lead: nativeLeadActive || Boolean(live?.running && live.leadRunning) || peers.some(p => p.kind === 'lead' && running(p)) || Boolean(view?.subagents?.some(a => a?.id === sid && running(a))),
    chief: Boolean(backendChiefBusy || (sid && sessionEnabled && !isStopped && (view?.secBusy || view?.secRegenerating || run?.status === 'running'))),
    dispatchAt: sid && recent(dispatchAt) ? dispatchAt : 0,
    mail, holds: (sec.advisorHolds || consult?.holds || []).length,
    review: advActive && active?.stageLabel || '',
    tools: activeExternalRuns,
  }
  const liveBgRunning = Boolean(nativeLeadActive || live?.running || activeExternalRuns.length > 0)
  const busy = Boolean(advActive || backendChiefBusy || view?.secBusy || view?.secRegenerating || run?.status === 'running' || output?.direct?.busy || liveBgRunning)
  const activelyWorking = Boolean(busy || doingTasks > 0 || links.lead || links.chief)
  const fallbackTaskConclusion = !hasDelivered && !rawConclusion && allTasksDone && !activelyWorking && !waitingUser
    ? {
        ready: true,
        headline: c4StagePlain(tasks.at(-1)?.title, bi('本轮任务已完成', 'Task completed'), 28),
        summary: tasks.length === 1
          ? bi('已完成「' + c4StagePlain(tasks[0].title, '本轮步骤', 48) + '」。', 'Completed "' + c4StagePlain(tasks[0].title, 'step', 48) + '".')
          : bi('已完成全部 ' + tasks.length + ' 项步骤，本轮已收口。', 'All ' + tasks.length + ' steps completed.'),
        detail: '',
        detailLevel: 'plain',
        preferenceNote: '',
        at: Number(live?.endedAt || maxTaskEnd || Date.now()) || Date.now(),
      }
    : null
  const conclusion = rawConclusion || fallbackTaskConclusion
  const hasConclusion = Boolean(!hasDelivered && !activelyWorking && !waitingUser && conclusion)

  let phase = 'ready'
  let stepStates = ['idle', 'idle', 'idle', 'idle']
  let caption = bi('准备就绪，随时接收你的需求', 'Ready for your request')

  const hasOpenWork = tasks.length > 0 && (!allTasksDone || doingTasks > 0 || blockedTasks > 0)
  if (!sid) {
    phase = 'unbound'
  } else if (!sessionEnabled) {
    phase = 'disabled'
  } else if (failed) {
    phase = 'failed'
    stepStates = ['done', 'failed', 'idle', 'idle']
    caption = c4StagePlain(run?.error, bi('推进遇到异常，可重试或调整方案', 'Encountered an issue — ready to retry'))
  } else if ((hasDelivered || hasConclusion) && !busy && !waitingUser && !hasOpenWork) {
    phase = 'delivered'
    stepStates = ['done', 'done', 'done', 'done']
    caption = fileCount > 0
      ? bi(`已交付 ${fileCount} 份成品文件，可直接下载或继续修改`, `${fileCount} deliverable file(s) ready to download`)
      : (hasOutput
          ? bi('成品已就绪，可直接导出或继续修改', 'Result ready to export or refine')
          : c4StagePlain(conclusion.headline || conclusion.summary, bi('本轮任务已完成，结论已就绪', 'Task complete — summary ready'), 56))
  } else if (waitingUser) {
    phase = 'waiting_user'
    stepStates = ['done', 'waiting', 'idle', 'idle']
    caption = hostPrompt
      ? c4StagePlain(
          hostPrompt.uiKind === 'cua_approval'
            ? bi('主会话请求授权：' + (hostPrompt.subjectName || hostPrompt.title), 'Host approval: ' + (hostPrompt.subjectName || hostPrompt.title))
            : hostPrompt.title,
          bi('主会话有待你确认的弹窗', 'Host prompt waiting for your decision'),
          64,
        )
      : bi('需要你确认一个关键选择或权限后继续', 'Waiting for your confirmation to continue')
  } else if (live?.running && live.phases?.some(p => p?.key === 'verify' && p.segStart && !p.endedAt) && !advActive) {
    phase = 'running'
    stepStates = ['done', 'done', 'active', 'idle']
    caption = bi('正在运行验证', 'Running verification')
  } else if (advActive || (run?.status === 'running' && lastEvent?.status === 'running' && (lastEvent.kind === 'check' || lastEvent.kind === 'review' || lastEvent.kind === 'repair'))) {
    phase = 'running'
    stepStates = ['done', 'done', 'active', 'idle']
    caption = advActive
      ? bi('正在核验结果并由顾问独立把关', 'Checking details with independent review')
      : advisorOn ? bi('正在进行本机核验', 'Running local verification') : bi('正在进行本机核验（已跳过顾问复核）', 'Running local verification (advisor skipped)')
  } else if (run?.status === 'running' && lastEvent?.status === 'running' && lastEvent.kind === 'deliver') {
    phase = 'running'
    stepStates = ['done', 'done', 'done', 'active']
    caption = bi('正在整理并保存最终成品', 'Saving your final deliverable')
  } else if (busy || doingTasks > 0 || activeExternalRuns.length > 0) {
    phase = 'running'
    stepStates = ['done', 'active', 'idle', 'idle']
    if (activeExternalRuns.length > 0) {
      caption = bi(`正在联动 ${activeExternalRuns.length} 个外部工具协同推进`, `Coordinating ${activeExternalRuns.length} external tool(s)`)
    } else if (totalWorkers > 1) {
      caption = bi(`并行整理中（已完成 ${doneWorkers}/${totalWorkers} 项）`, `Preparing in parallel (${doneWorkers}/${totalWorkers})`)
    } else if (tasks.length > 0 && doneTasks < tasks.length) {
      caption = bi(`正在推进任务（已完成 ${doneTasks}/${tasks.length} 项）`, `Working through tasks (${doneTasks}/${tasks.length})`)
    } else if (nativeLeadActive && !live?.running) {
      caption = bi('主对话正在处理', 'Main chat is working')
    } else if (fileCount > 0 && !live?.running) {
      caption = bi(`已生成 ${fileCount} 份成品文件，正在收尾核对`, `${fileCount} file(s) created — wrapping up`)
    } else if (live?.running) {
      caption = bi('正在推进制作并实时同步状态', 'Working and syncing progress live')
    } else {
      caption = bi('正在理解需求并协调推进', 'Organizing and working on your request')
    }
  } else if (blockedTasks > 0) {
    phase = 'waiting_user'
    stepStates = ['done', 'waiting', 'idle', 'idle']
    caption = bi(`有 ${blockedTasks} 项待处理`, `${blockedTasks} item(s) waiting`)
  } else if (chatCount > 0 || tasks.length > 0) {
    phase = 'ready'
    stepStates = ['done', 'done', 'idle', 'idle']
    caption = tasks.length > 0
      ? bi(`已梳理 ${tasks.length} 项步骤，等待下一步指令`, `${tasks.length} step(s) tracked`)
      : bi('已同步对话，等待下一步需求', 'Synced — ready for your next step')
  }

  const taskStarts = tasks.map(t => Number(t?.startedAt || t?.createdAt || 0)).filter(n => n > 0)
  const freshTurnPending = Boolean(
    busy
    && busyStartedAt > 0
    && tasks.length > 0
    && doingTasks === 0
    && blockedTasks === 0
    && doneTasks === tasks.length
    && maxTaskEnd < busyStartedAt,
  )
  let lastChiefIdx = -1
  for (let i = chatList.length - 1; i >= 0; i--) {
    const m = chatList[i]
    if (m && m.role === 'chief' && Number(m.at) > 0 && !isCompactionReceiptChat(m)) {
      lastChiefIdx = i
      break
    }
  }
  const lastChiefAt = lastChiefIdx >= 0 ? Number(chatList[lastChiefIdx].at) : 0
  let pairedUserAt = 0
  if (lastChiefIdx > 0) {
    for (let i = lastChiefIdx - 1; i >= 0; i--) {
      const m = chatList[i]
      if (m && m.role === 'user' && Number(m.at) > 0) {
        pairedUserAt = Number(m.at)
        break
      }
    }
  }
  const lastUserAt = [...chatList].reverse().find(m => m && m.role === 'user' && Number(m.at) > 0)?.at || 0
  const pureChiefTurnValid = Boolean(
    pairedUserAt > 0
    && lastChiefAt >= pairedUserAt
    && (lastChiefAt - pairedUserAt) <= 6 * 3600 * 1000,
  )
  const liveToolStart = (live?.running && Number(live?.startedAt) > 0)
    ? Number(live.startedAt)
    : 0
  const activeRunStart = (run?.status === 'running' && Number(run?.started) > 0)
    ? Number(run.started)
    : 0
  const currentStart = value => value > 0 && value <= now && (!busyStartedAt || value >= busyStartedAt - 2000) ? value : 0
  const freshProgressStart = busy ? currentStart(Number(progress?.elapsedFrom)) : Number(progress?.elapsedFrom || 0)
  const validBusyUserAt = lastUserAt > lastChiefAt && !tasks.length ? lastUserAt : 0
  const activeTaskStarts = tasks
    .filter(t => t && t.status === 'doing' && Number(t.startedAt) > 0)
    .map(t => Number(t.startedAt))
  const startedTasks = tasks
    .filter(t => t && (t.status === 'doing' || t.status === 'done') && Number(t.startedAt || t.createdAt) > 0)
  const batchWindowMs = 6 * 3600 * 1000
  const recentAnchor = maxTaskEnd || now
  const recentTaskStarts = startedTasks
    .map(t => Number(t.startedAt || t.createdAt || 0))
    .filter(ts => ts > 0 && ts <= recentAnchor && (recentAnchor - ts) <= batchWindowMs)
  const fallbackTaskStart = activeTaskStarts.length
    ? Math.min(...activeTaskStarts)
    : (recentTaskStarts.length ? Math.min(...recentTaskStarts) : (taskStarts.length ? Math.min(...taskStarts) : 0))
  const baseIdleStart = Number(
    freshProgressStart
    || run?.started
    || live?.startedAt
    || fallbackTaskStart
    || 0,
  )
  const usedPureChiefFallback = !busy && !baseIdleStart && pureChiefTurnValid
  const elapsedAnchor = busy
    ? Number(busyStartedAt || activeRunStart || liveToolStart || freshProgressStart || validBusyUserAt || baseIdleStart || 0)
    : (baseIdleStart || (usedPureChiefFallback ? pairedUserAt : 0))
  const rawElapsedEnd = busy
    ? now
    : (Number(run?.updated || 0) || Number(live?.endedAt || 0) || maxTaskEnd || Number(lastChiefAt || 0) || 0)
  const elapsedEnd = usedPureChiefFallback && rawElapsedEnd <= elapsedAnchor
    ? Math.max(lastChiefAt, pairedUserAt + 1000)
    : (usedPureChiefFallback && lastChiefAt > pairedUserAt && rawElapsedEnd < pairedUserAt + 1000
        ? Math.max(lastChiefAt, pairedUserAt + 1000)
        : (usedPureChiefFallback ? Math.max(rawElapsedEnd, pairedUserAt + 1000) : rawElapsedEnd))

  const durationRows = []
  if (!freshTurnPending || (live?.running && currentStart(liveToolStart))) {
    const groupLabels = {
      plan: bi('规划', 'Plan'),
      worker: bi('制作', 'Build'),
      merge: bi('汇总', 'Merge'),
      check: bi('核验', 'Check'),
      review: bi('复核', 'Review'),
      repair: bi('修订', 'Fix'),
      deliver: bi('交付', 'Save'),
    }
    const byKind = new Map()
    for (const ev of events) {
      if (!ev || !ev.kind) continue
      const start = Number(ev.start) || 0
      const end = Number(ev.end) || (ev.status === 'running' ? now : 0)
      if (!start || end <= start || (busy && !currentStart(start))) continue
      byKind.set(ev.kind, (byKind.get(ev.kind) || 0) + end - start)
    }
    for (const [k, ms] of byKind.entries()) {
      durationRows.push({ key: k, label: groupLabels[k] || bi('推进', 'Step'), ms })
    }
    if (durationRows.length === 0) {
      const livePhases = Array.isArray(live?.phases) ? live.phases : []
      const phaseLabels = {
        plan: bi('规划', 'Plan'),
        read: bi('查阅资料', 'Read'),
        write: bi('编写制作', 'Build'),
        verify: bi('运行验证', 'Verify'),
        work: bi('推进处理', 'Work'),
      }
      for (const p of livePhases) {
        if (!p || !phaseLabels[p.key] || (busy && busyStartedAt && !currentStart(Number(p.startedAt || p.segStart || liveToolStart)))) continue
        const liveSeg = (live?.running && !p.endedAt && Number(p.segStart) > 0 && now >= Number(p.segStart))
          ? (now - Number(p.segStart))
          : 0
        const totalMs = (Number(p.ms) || 0) + liveSeg
        if (!(totalMs > 0)) continue
        durationRows.push({
          key: 'phase-' + p.key,
          label: phaseLabels[p.key],
          ms: totalMs,
          active: liveSeg > 0,
        })
      }
    }
    if (durationRows.length === 0 && tasks.length > 0) {
      const candidateRows = []
      for (const t of tasks.slice(-4)) {
        if (!t || t.status === 'todo' || t.status === 'blocked') continue
        const startAt = Number(t?.startedAt || (t?.status === 'done' ? t?.createdAt : 0) || 0)
        const end = Number(t?.completedAt || (t?.status === 'doing' ? now : t?.updatedAt) || 0)
        if (startAt > 0 && end > startAt && (!busy || currentStart(startAt))) {
          candidateRows.push({
            key: t.id || ('task-' + candidateRows.length),
            label: c4StagePlain(t.title, bi('步骤', 'Step'), 10),
            ms: end - startAt,
            active: t.status === 'doing',
          })
        }
      }
      const flatBatch = candidateRows.length >= 2 && (() => {
        const vals = candidateRows.map(r => r.ms)
        const maxV = Math.max(...vals)
        const minV = Math.min(...vals)
        return maxV > 60_000 && (minV / maxV) > 0.92
      })()
      if (!flatBatch) {
        durationRows.push(...candidateRows)
      }
    }
  }

  const deliverablesFinal = Boolean(hasDelivered && !busy && !waitingUser && !hasOpenWork)
  const latestFileMtime = files.reduce((m, f) => Math.max(m, Number(f?.mtimeMs) || 0), 0)
  const lastActivityAt = Math.max(
    Number(live?.updatedAt || 0),
    Number(live?.startedAt || 0),
    maxTaskEnd,
    latestFileMtime,
    Number(lastChiefAt || 0),
  )

  return {
    sid,
    sessionEnabled,
    isAway,
    isAwayManaged: isAway,
    autonomy: isAway ? 'away' : 'collab',
    isManaged,
    isStopped,
    phase,
    advisorOn,
    advisorSummary,
    lastActivityAt,
    autoHarnessOn,
    multiSessionOn,
    live,
    liveBgRunning,
    run,
    events,
    tasks,
    doneTasks,
    doingTasks,
    blockedTasks,
    totalWorkers,
    doneWorkers,
    activeWorkers,
    enrolledHarnesses,
    availableHarnesses,
    activeExternalRuns,
    otherSessions,
    linkedPeersCount,
    links,
    missionMeta,
    missionBound,
    hasCustomCollab,
    activeCount,
    fileCount,
    hasOutput,
    hasDelivered,
    deliverablesFinal,
    allTasksDone,
    conclusion,
    hasConclusion,
    busy,
    freshTurnPending,
    advActive,
    waitingUser,
    failed,
    stepStates,
    caption,
    capabilities: {
      advisorOn,
      advisorGlobalOff: meta.advisorEnabled === false,
      advisorSessionOff: Boolean(meta.advisorDisabled),
      autoHarnessOn,
      multiSessionOn,
      enrolled: enrolledHarnesses,
      available: availableHarnesses,
      otherSessions,
      linkedCount: linkedPeersCount,
      missionMeta,
      missionBound,
      hasCustomCollab,
      activeCount,
    },
    timing: {
      elapsedAnchor,
      elapsedEnd,
      durationRows,
    },
  }
}
