// @ts-check
import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { patch, store, openHostMainChat } from '../store.js'
import { call } from '../api/transport.js'
import { decideSuggestion, executePendingSuggestions, dismissPendingSuggestions } from '../api/chief.js'
import { c4StageHumanLiveAction, c4HumanizeError, isSimplePendingWait, isSimpleUserWait } from './console-state.js'
import { c4HostActInteraction, c4HostHoldQuestionTimer } from './host-interactions.js'
import { Icon } from '../components/common.js'

const c4InternalTermRe = /\b(?:chief_router|chief_advisor|delegationId|childSessionId|mnemon|subagent|advisor_consult)\b/gi

function c4PlainText(raw, fallback = '', maxLen = 120) {
  const s = String(raw ?? '')
    .replace(/\[dsh-mnemon:[^\]]*\][\s\S]*/gi, '')
    .replace(/^\s*#{1,6}\s*/gm, '')
    .replace(/^\s*-{3,}\s*$/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(c4InternalTermRe, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!s) return fallback
  if (s.length <= maxLen) return s
  let cut = s.slice(0, maxLen)
  const nextChar = s[maxLen] || ''
  if (/[A-Za-z0-9-]/.test(cut.slice(-1)) && /[A-Za-z0-9-]/.test(nextChar)) {
    const safeBoundary = Math.max(cut.lastIndexOf(' '), cut.lastIndexOf('、'), cut.lastIndexOf('，'), cut.lastIndexOf(','), cut.lastIndexOf('/'))
    if (safeBoundary >= Math.floor(maxLen * 0.55)) {
      cut = cut.slice(0, safeBoundary)
    }
  }
  return cut.replace(/[\s,，、/：:;；-]+$/, '').trim() + '…'
}


function c4SameDeliveredResult(output, result) {
  if (!output || !result || !output.book) return false
  return output.book.id === result.id
}

function c4TeamRunStatusText(run) {
  const events = Array.isArray(run?.events) ? run.events : []
  const workers = events.filter(e => e && e.kind === 'worker')
  const doneWorkers = workers.filter(e => e.status === 'done').length
  const active = events.find(e => e && e.status === 'running')
  const last = active || events.at(-1)
  if (!last) return bi('正在处理你的请求', 'Working on your request')
  switch (last.kind) {
    case 'plan':
      return bi('正在梳理思路与步骤', 'Planning next steps')
    case 'worker':
      return workers.length > 1 && doneWorkers > 0
        ? bi('正在同步整理内容（已完成 ' + doneWorkers + '/' + workers.length + ' 项）', 'Preparing content (' + doneWorkers + '/' + workers.length + ' ready)')
        : bi('正在准备内容与数据', 'Preparing content and data')
    case 'merge':
      return bi('正在汇总整理成品', 'Putting the result together')
    case 'check':
    case 'review':
      return bi('正在检查内容与细节', 'Checking details')
    case 'repair':
      return bi('正在修正细节问题', 'Refining details')
    case 'deliver':
      return bi('正在保存成品', 'Saving your result')
    default:
      return bi('正在处理你的请求', 'Working on your request')
  }
}

/** @param {{ view?: ChiefView, board?: BoardState | null, team?: TeamState | null, output?: ResultOutput | null }} [input] */
export function aggregateSimpleProgress({ view, board, team, output } = {}) {
  if (!view?.sessionId) return null
  const meta = view.chiefMeta || {}
  if (meta.sessionEnabled === false) return null

  const sid = view.sessionId
  const activeTeam = team?.sid === sid ? team : null
  const run = activeTeam?.run || null
  const activeOutput = output?.sid === sid ? output : null

  if (run) {
    if (run.status === 'running') {
      return {
        kind: 'running',
        tone: 'active',
        indeterminate: true,
        showBar: true,
        statusText: c4TeamRunStatusText(run),
        canStop: true,
        stopKind: 'team',
        elapsedFrom: Number(run.started) || 0,
      }
    }
    if (run.status === 'decision') {
      return {
        kind: 'decision',
        tone: 'warn',
        indeterminate: false,
        showBar: false,
        statusText: bi('需要你确认下一步方向', 'Waiting for your choice'),
        canStop: true,
        stopKind: 'team',
      }
    }
    if (run.status === 'failed' || run.status === 'interrupted' || run.status === 'stopped') {
      const baseText = run.status === 'stopped'
        ? bi('已停止本次处理', 'Stopped')
        : run.status === 'interrupted'
          ? bi('处理已中断，可继续未完成部分', 'Interrupted — you can resume')
          : bi('未能完成本次交付', 'Could not finish delivery')
      const detail = run.error ? c4PlainText(run.error, '', 64) : ''
      const backlog = Array.isArray(run.backlog) ? run.backlog : []
      return {
        kind: run.status,
        tone: run.status === 'stopped' ? 'muted' : 'danger',
        indeterminate: false,
        showBar: false,
        statusText: detail && run.status === 'failed' ? baseText + '：' + detail : baseText,
        canResume: Boolean(run.resumable),
        resumeId: run.id,
        canRestoreDraft: Boolean(!run.result && !run.resumable && run.brief),
        brief: String(run.brief || ''),
        backlog,
      }
    }
    if (run.status === 'done' && run.result) {
      if (c4SameDeliveredResult(activeOutput, run.result)) return null
      return {
        kind: 'delivered',
        tone: 'ok',
        indeterminate: false,
        showBar: false,
        badge: bi('已交付', 'Delivered'),
        statusText: bi('「' + (c4PlainText(run.result.title, '新作品', 48)) + '」已保存（V' + run.result.version + '）', 'Saved "' + (c4PlainText(run.result.title, 'Result', 48)) + '" (V' + run.result.version + ')'),
        resultAction: run.result,
      }
    }
  }

  if (activeOutput?.direct?.busy) {
    const d = activeOutput.direct
    const text = d.token
      ? bi('正在保存新版本', 'Saving new version')
      : d.target?.kind === 'transform'
        ? bi('正在转换作品格式', 'Converting format')
        : (activeOutput.journey?.length || activeOutput.version !== activeOutput.book?.head)
          ? bi('正在核对关联作品', 'Checking linked versions')
          : bi('正在生成修改预览', 'Preparing edit preview')
    return {
      kind: 'running',
      tone: 'active',
      indeterminate: true,
      showBar: true,
      statusText: text,
      elapsedFrom: Number(d.start) || 0,
    }
  }

  const busy = Boolean(view.secBusy || view.secRegenerating)
  const advActive = Boolean(meta.advisorConsults?.active)
  const liveAct = meta.liveToolActivity && typeof meta.liveToolActivity === 'object' ? meta.liveToolActivity : null
  const isManaged = Boolean(meta.runMode === 'managed' || meta.tacticalModes?.intervention)
  if (busy) {
    const statusText = advActive
      ? bi('正在复核当前结果', 'Reviewing current result')
      : liveAct?.running
        ? c4StageHumanLiveAction(liveAct)
        : view.secRegenerating
          ? bi('正在整理最新进展', 'Updating progress summary')
          : bi('正在处理你的请求', 'Working on your request')
    return {
      kind: 'running',
      tone: 'active',
      indeterminate: true,
      showBar: true,
      statusText,
      elapsedFrom: Number(liveAct?.startedAt || 0),
      canStop: isManaged,
      stopKind: isManaged ? 'managed' : '',
    }
  }

  const tasks = Array.isArray(board?.tasks) ? board.tasks.filter(Boolean) : []
  if (tasks.length > 0) {
    const done = tasks.filter(t => t.status === 'done').length
    if (done < tasks.length) {
      const blocked = tasks.filter(t => t.status === 'blocked').length
      const hasDoing = tasks.some(t => t.status === 'doing')
      const liveRunning = Boolean(liveAct?.running || advActive || hasDoing)
      const focus = (liveRunning ? ['doing', 'todo', 'blocked'] : ['blocked', 'doing', 'todo'])
        .map(st => tasks.find(t => t.title && t.status === st))
        .find(Boolean)
      const focusTitle = focus ? c4PlainText(focus.title, '', 40) : ''
      let statusText
      let isWaiting = false
      if (liveRunning) {
        statusText = liveAct?.running && !hasDoing
          ? bi(`${c4StageHumanLiveAction(liveAct)}（已完成 ${done}/${tasks.length}）`, `${c4StageHumanLiveAction(liveAct)} (${done}/${tasks.length})`)
          : (focusTitle
              ? bi('正在推进：' + focusTitle + '（已完成 ' + done + '/' + tasks.length + '）', 'Working on: ' + focusTitle + ' (' + done + '/' + tasks.length + ')')
              : bi('正在推进（已完成 ' + done + '/' + tasks.length + '）', 'In progress (' + done + '/' + tasks.length + ')'))
      } else if (blocked > 0) {
        isWaiting = true
        statusText = focusTitle
          ? bi('有事项待处理：' + focusTitle + '（已完成 ' + done + '/' + tasks.length + '）', 'Needs attention: ' + focusTitle + ' (' + done + '/' + tasks.length + ')')
          : bi('有 ' + blocked + ' 项待处理（已完成 ' + done + '/' + tasks.length + '）', blocked + ' need attention (' + done + '/' + tasks.length + ')')
      } else {
        statusText = bi('准备推进（已完成 ' + done + '/' + tasks.length + '）', 'Ready (' + done + '/' + tasks.length + ')')
      }
      return {
        kind: isWaiting ? 'blocked' : 'tasks',
        tone: isWaiting ? 'warn' : 'active',
        indeterminate: false,
        showBar: true,
        value: done,
        max: tasks.length,
        statusText,
      }
    }
  }

  const waiting = Array.isArray(meta.waitingCenter?.items) ? meta.waitingCenter.items : []
  const pendingWait = waiting.filter(it => isSimplePendingWait(it, view.dismissedWaitIds))
  if (advActive || liveAct?.running || pendingWait.length > 0) {
    let statusText
    let tone = 'active'
    if (pendingWait.some(it => it.singleWakeupOwner === 'user')) {
      statusText = bi('有事项需要你确认', 'Waiting for your confirmation')
      tone = 'warn'
    } else if (pendingWait.some(it => it.overallStatus === 'unknown')) {
      statusText = bi('部分后台进度暂未确认', 'Some background status is unconfirmed')
      tone = 'warn'
    } else if (advActive) {
      statusText = bi('正在检查当前结果', 'Checking current result')
    } else if (liveAct?.running) {
      statusText = c4StageHumanLiveAction(liveAct)
    } else {
      statusText = bi('正在后台推进中', 'Working in the background')
    }
    return {
      kind: 'background',
      tone,
      indeterminate: true,
      showBar: true,
      statusText,
      elapsedFrom: Number(liveAct?.startedAt || 0),
      canStop: isManaged,
      stopKind: isManaged ? 'managed' : '',
    }
  }

  return null
}

function c4NormalizeNetworkError(raw) {
  return c4HumanizeError(raw, bi('发生错误，请稍后重试', 'Something went wrong — please try again'))
}

/** @param {{ view?: ChiefView, board?: BoardState | null, team?: TeamState | null }} [input] */
export function aggregateSimpleDecisions({ view, board, team } = {}) {
  if (!view?.sessionId) return []
  const sid = view.sessionId
  const meta = view.chiefMeta || {}
  const sec = view.secView || {}
  const items = []
  const seen = new Set()
  const push = item => {
    if (!item || seen.has(item.id)) return
    seen.add(item.id)
    items.push(item)
  }

  const hostMap = view.hostPendingInteractions && typeof view.hostPendingInteractions === 'object'
    ? view.hostPendingInteractions
    : {}
  const activeHostPrompt = hostMap[sid] || null
  if (activeHostPrompt && activeHostPrompt.key) {
    const uiKind = activeHostPrompt.uiKind || 'approval'
    const isPerm = uiKind === 'approval' || uiKind === 'cua_approval'
    push({
      id: 'host:' + sid + ':' + activeHostPrompt.key,
      kind: 'host_interaction',
      tone: isPerm ? 'danger' : 'warn',
      badge: uiKind === 'cua_approval'
        ? bi('电脑操控授权', 'App control')
        : uiKind === 'approval'
          ? bi('主会话权限', 'Host access')
          : uiKind === 'plan_review'
            ? bi('计划确认', 'Plan review')
            : bi('主会话提问', 'Host prompt'),
      title: c4PlainText(activeHostPrompt.title, bi('主会话需要你的确认', 'Host needs your confirmation'), 96),
      detail: c4PlainText(activeHostPrompt.detail, '', 180),
      sessionId: sid,
      hostPrompt: activeHostPrompt,
    })
  }
  for (const [otherSid, otherPrompt] of Object.entries(hostMap)) {
    if (!otherSid || otherSid === sid || !otherPrompt || !otherPrompt.key) continue
    const shortId = otherSid.replace(/^session-/, '').slice(0, 8)
    const label = String(otherPrompt.subjectName || otherPrompt.toolName || otherPrompt.title || '').trim()
    push({
      id: 'host-other:' + otherSid + ':' + otherPrompt.key,
      kind: 'host_interaction_other',
      tone: 'warn',
      badge: bi('其他会话待授权', 'Other chat'),
      title: bi('会话 ' + shortId + ' 等待确认：', 'Chat ' + shortId + ' waiting: ') + c4PlainText(label, bi('操作权限', 'Permission'), 60),
      targetSessionId: otherSid,
      actionLabel: bi('切过去处理', 'Open chat'),
    })
  }

  const allTasksDone = Array.isArray(board?.tasks) && board.tasks.length > 0 && board.tasks.every(t => t && t.status === 'done')
  const guardReminder = meta.safetyGuardReminder || sec.safetyGuardReminder

  if (meta.sessionEnabled === false && !meta.missionMeta?.retired) {
    push({
      id: 'session-disabled',
      kind: 'session_disabled',
      tone: 'muted',
      badge: bi('未启用', 'Off'),
      title: bi('当前对话尚未启用，草稿会保留', 'Off in this chat — your draft is kept'),
      actionLabel: bi('在本对话启用', 'Turn on here'),
    })
  }

  if (meta.missionMeta?.retired) {
    const activeTargetSid = String(meta.missionMeta.activeSessionId || '').trim()
    push({
      id: 'mission-retired',
      kind: 'mission_retired',
      tone: 'warn',
      badge: bi('已归档', 'Archived'),
      title: bi('当前对话已归档', 'This chat has been archived'),
      targetSessionId: activeTargetSid,
      ...(activeTargetSid && activeTargetSid !== sid ? { actionLabel: bi('切换新对话', 'Open new chat') } : {}),
    })
  }

  const guard = meta.runtimeGuard || {}
  const explicitlyStopped = Boolean(guard.circuitBroken || meta.stopped || meta.paceMode === 'stopped')
  if (meta.sessionEnabled !== false && explicitlyStopped && !view.secBusy) {
    const blockedTasks = (Array.isArray(board?.tasks) ? board.tasks : [])
      .filter(t => t && t.status === 'blocked')
      .map(t => c4PlainText(t.title || t.id, '', 60))
      .filter(Boolean)
      .slice(0, 2)
    const rawReason = String(guard.circuitReason || '').trim()
    const isBlockerText = /(?:硬阻塞|拍板|外部阻塞|需用户|确认|补充条件|凭证|受阻)/.test(rawReason)
    const pauseKind = (guard.circuitKind === 'hazard' || guard.hazardAlert)
      ? 'hazard'
      : (guard.circuitKind === 'blocker' || isBlockerText || (guard.circuitBroken && blockedTasks.length > 0))
        ? 'blocker'
        : guard.circuitBroken
          ? 'circuit'
          : 'manual'
    const stripRawLeak = txt => String(txt || '')
      .replace(/```(?:json|js|javascript)?\s*\{[\s\S]*?"toolCalls"\s*:\s*\[[\s\S]*?\}\s*```/gi, '')
      .replace(/^\s*#{1,6}\s*工具\s*#\d+[^\n]*执行回执[^\n]*$/gim, '')
      .replace(/工具\s*#\d+[^\n]*执行回执[^\n]*/gi, '')
      .replace(/^\s*#{1,6}\s*$/gm, '')
      .replace(/^\s*#{1,6}\s+/gm, '')
      .trim()
    const alerts = Array.isArray(meta.alertEvents) ? meta.alertEvents : []
    const latestPauseAlert = [...alerts].reverse().find(ev => ev && (ev.kind === 'blocker_halt' || ev.kind === 'hazard_halt') && ev.body)
    const cursorBlockedRaw = board?.cursor?.blocked
    const cursorBlockedText = typeof cursorBlockedRaw === 'string'
      ? cursorBlockedRaw
      : (cursorBlockedRaw && typeof cursorBlockedRaw === 'object' ? String(cursorBlockedRaw.reason || cursorBlockedRaw.summary || '') : '')
    const isLegacyTemplate = /^主对话已上报外部硬阻塞并转呈用户拍板/.test(rawReason)
    const detailCandidate = stripRawLeak(guard.circuitDetail || '')
      || stripRawLeak(latestPauseAlert?.body || '')
      || stripRawLeak(cursorBlockedText || '')
      || (!isLegacyTemplate ? rawReason : '')
    const pauseMeta = pauseKind === 'blocker'
      ? {
          tone: 'warn',
          badge: bi('待你决定', 'Needs you'),
          title: bi('已先停下，等你确认后再继续', 'Paused — waiting for your decision'),
          hint: bi('说明你的选择或条件即可自动继续，也可以让参谋按稳妥方案接着做。', 'Reply with your choice to resume, or let Chief continue with the safe default.'),
        }
      : pauseKind === 'hazard'
        ? {
            tone: 'danger',
            badge: bi('安全暂停', 'Safety pause'),
            title: bi('检测到高风险操作，已自动停下', 'Paused for a high-risk action'),
            hint: bi('请确认原因后再恢复运行或补充新要求。', 'Review the reason before resuming or sending new instructions.'),
          }
        : pauseKind === 'circuit'
          ? {
              tone: 'danger',
              badge: bi('已暂停保护', 'Auto-paused'),
              title: bi('连续遇到异常，已自动暂停', 'Paused automatically after repeated issues'),
              hint: bi('可直接恢复重试，或补充说明调整做法。', 'Resume to retry, or reply with adjustments.'),
            }
          : {
              tone: 'warn',
              badge: bi('已暂停', 'Paused'),
              title: bi('当前推进已暂停', 'Execution is paused'),
              hint: '',
            }
    const rawCleanDetail = c4PlainText(detailCandidate, '', 180)
    const fallbackBlockerDetail = (pauseKind === 'blocker' && blockedTasks.length === 0)
      ? bi('当前没有标红的受阻步骤，可直接点「恢复运行」继续，或在下方输入新指令。', 'No step is currently marked blocked — click Resume to continue or send a new instruction below.')
      : ''
    const cleanDetail = (/[\u4e00-\u9fa5A-Za-z0-9]/.test(rawCleanDetail) ? rawCleanDetail : '') || fallbackBlockerDetail
    if (!(allTasksDone && pauseKind !== 'hazard')) {
      push({
        id: 'stopped',
        kind: 'stopped',
        pauseKind,
        tone: pauseMeta.tone,
        badge: pauseMeta.badge,
        title: pauseMeta.title,
        detail: cleanDetail && cleanDetail !== pauseMeta.title ? cleanDetail : '',
        hint: pauseMeta.hint,
        blockedTasks,
        actionLabel: bi('恢复运行', 'Resume'),
      })
    }
  }

  const dismissedApr = view.dismissedApprovalIds || {}
  const resolvedApr = view.resolvedApprovalIds || {}
  const nowMs = Date.now()
  const pendingApprovals = (Array.isArray(meta.pendingApprovals) ? meta.pendingApprovals : [])
    .filter(a => (
      a
      && a.status === 'pending'
      && a.id
      && !(Number(a.expiresAt) > 0 && Number(a.expiresAt) < nowMs)
      && dismissedApr[a.id]
      && !resolvedApr[a.id]
      && a.id !== view.approvalBusyId
    ))
  for (const apr of pendingApprovals) {
    push({
      id: 'approval:' + apr.id,
      kind: 'approval',
      tone: 'danger',
      badge: bi('需要确认', 'Approval'),
      title: bi('需要确认操作：' + c4PlainText(apr.operationLabel || apr.title || apr.summary, '敏感操作', 56), 'Confirm action: ' + c4PlainText(apr.operationLabel || apr.title || apr.summary, 'Action', 56)),
      actionLabel: bi('查看并决定', 'Review'),
      approval: apr,
    })
  }

  const dismissedElev = view.dismissedElevationIds || {}
  const resolvedElev = view.resolvedElevationIds || {}
  const elev = meta.pendingElevation && meta.pendingElevation.status === 'pending' ? meta.pendingElevation : null
  if (elev && elev.id && dismissedElev[elev.id] && !resolvedElev[elev.id] && !view.elevationBusy) {
    push({
      id: 'elevation:' + elev.id,
      kind: 'elevation',
      tone: 'warn',
      badge: bi('需要确认', 'Permission'),
      title: bi('需要确认权限调整', 'Permission change needs your confirmation'),
      detail: c4PlainText(elev.reason, '', 80),
      actionLabel: bi('查看并决定', 'Review'),
      elevation: elev,
    })
  }

  const activeTeam = team?.sid === sid ? team : null
  const run = activeTeam?.run || null
  if (run?.status === 'decision' && run.decision?.question && Array.isArray(run.decision.choices) && run.decision.choices.length) {
    push({
      id: 'team-decision:' + run.id,
      kind: 'team_decision',
      tone: 'warn',
      badge: bi('需要决定', 'Decision'),
      title: c4PlainText(run.decision.question, bi('请选择下一步方向', 'Choose how to proceed'), 120),
      choices: run.decision.choices.slice(0, 4),
    })
  }

  const rcpt = meta.receipts || null
  const rcptQuestion = rcpt?.question || null
  if (rcptQuestion && (rcptQuestion.id || rcptQuestion.text)) {
    push({
      id: 'receipt-question:' + (rcptQuestion.id || 'q'),
      kind: 'receipt_question',
      tone: 'warn',
      badge: bi('待答复', 'Question'),
      title: c4PlainText(rcptQuestion.text, bi('有一个问题需要你答复', 'A question needs your reply'), 120),
      questionId: rcptQuestion.id || '',
    })
  } else if (!allTasksDone && rcpt?.latest?.testMutated && rcpt.latest.revisionSent !== true && rcpt.latest.id && !(view.dismissedReceiptWarningIds && view.dismissedReceiptWarningIds[rcpt.latest.id])) {
    const muts = Array.isArray(rcpt.latest.recentTestMutations) && rcpt.latest.recentTestMutations.length
      ? rcpt.latest.recentTestMutations
      : (Array.isArray(rcpt.latest.testMutations) ? rcpt.latest.testMutations : [])
    const weakened = muts.filter(m => m && m.thresholdWeakened)
    if (weakened.length > 0) {
      const files = [...new Set(weakened.map(m => String(m.file || '').replace(/\\/g, '/').split('/').pop()).filter(Boolean))].slice(0, 2)
      const fileLabel = files.length ? files.join('、') : bi('验证脚本', 'verification script')
      push({
        id: 'receipt-criteria-weakened:' + rcpt.latest.id,
        kind: 'receipt_warning',
        tone: 'danger',
        badge: bi('需要确认', 'Check'),
        title: bi('验证条件有变动，请确认是否继续', 'Verification criteria changed — confirm before continuing'),
        detail: bi(
          `检测到 ${fileLabel} 的验证条件被放宽（共 ${weakened.length} 处）。如确认无误可点「接受并继续」，或直接输入要求。`,
          `Relaxed checks detected in ${fileLabel} (${weakened.length} change(s)). Accept & continue or reply with adjustments.`,
        ),
        questionId: rcpt.latest.id || '',
      })
    }
  }

  const rawSugs = Array.isArray(sec.suggestions)
    ? sec.suggestions.filter(s => s && s.status === 'pending')
    : []
  if (rawSugs.length > 0) {
    const urgent = rawSugs.filter(s => s.kind === 'goal_approval' || s.kind === 'wall_removal' || s.kind === 'support_request')
    const rank = s => (s.kind === 'goal_approval' || s.kind === 'wall_removal' || s.kind === 'support_request') ? 0 : 1
    const sorted = [...rawSugs].sort((a, b) => rank(a) - rank(b))
    push({
      id: 'suggestions:' + sorted.map(s => s.id).join(','),
      kind: 'suggestions',
      tone: urgent.length > 0 ? 'warn' : 'info',
      badge: urgent.length > 0 ? bi('需要确认', 'Confirm') : bi('建议操作', 'Suggested'),
      title: sorted.length === 1
        ? c4PlainText(sorted[0].title, bi('有一项建议待你决定', 'One suggested action'), 72)
        : bi('有 ' + sorted.length + ' 项建议待你确认', sorted.length + ' suggested actions waiting'),
      suggestions: sorted.slice(0, 6),
    })
  }

  const waiting = Array.isArray(meta.waitingCenter?.items) ? meta.waitingCenter.items : []
  const userWaits = waiting.filter(it => isSimpleUserWait(it, view.dismissedWaitIds))
  for (const w of userWaits) {
    const wTitle = c4PlainText(w.waitingReason || w.title, bi('有事项等待你的确认', 'An item needs your confirmation'), 80)
    const dup = items.some(existing => existing.title === wTitle)
    if (dup) continue
    push({
      id: 'wait:' + (w.delegationId || wTitle),
      waitKey: String(w.delegationId || w.waitingReason || w.title || '').trim(),
      kind: 'waiting_user',
      tone: 'warn',
      badge: bi('待确认', 'Pending'),
      title: wTitle,
      detail: c4PlainText(w.nextStep, '', 80),
      actionLabel: bi('知道了', 'Dismiss'),
    })
  }

  const errRaw = view.error || view.networkError || activeTeam?.error || ''
  if (errRaw) {
    push({
      id: 'error',
      kind: 'error',
      tone: 'danger',
      badge: bi('提示', 'Notice'),
      title: c4NormalizeNetworkError(errRaw),
      actionLabel: bi('关闭', 'Dismiss'),
      teamError: Boolean(!view.error && !view.networkError && activeTeam?.error),
    })
  }

  if (guardReminder?.disabled) {
    push({
      id: 'safety-guard',
      kind: 'safety_guard',
      tone: 'warn',
      badge: bi('安全提醒', 'Safety'),
      title: guardReminder.globalDisabled
        ? bi('全局安全保护已关闭', 'Global safety protection is off')
        : bi('本对话安全保护已关闭', 'Safety protection is off in this chat'),
      actionLabel: bi('恢复保护', 'Restore'),
      globalDisabled: Boolean(guardReminder.globalDisabled),
      sessionDisabled: Boolean(guardReminder.sessionDisabled),
    })
  }

  return items
}

function c4ElapsedTimer({ startAt }) {
  const [now, setNow] = React.useState(() => Date.now())
  const baseRef = React.useRef(startAt || Date.now())
  React.useEffect(() => {
    baseRef.current = startAt || Date.now()
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [startAt])
  const elapsed = Math.max(0, Math.floor((now - (startAt || baseRef.current)) / 1000))
  return elapsed > 0 ? h('span', { className: 'c4-status-time' }, elapsed + 's') : null
}

export function isDuplicateSimpleStatusText(statusText, headline) {
  const norm = raw => c4PlainText(raw, '', 160)
    .replace(/^(?:正在推进|Working on)[：:]\s*/i, '')
    .replace(/[（(](?:已完成\s*)?\d+\s*\/\s*\d+[）)]\s*$/i, '')
    .replace(/(?:…|\.{3})\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim()
  const a = norm(statusText)
  const b = norm(headline)
  if (!a || !b) return false
  if (a === b) return true
  if (a.length >= 6 && b.length >= 6 && (a.startsWith(b) || b.startsWith(a))) return true
  return false
}

export function SimpleProgressBar({ progress, showTimer = true, hideStatusText = false, onStop, onResume, onOpenResult, onRestoreDraft }) {
  if (!progress) return null
  const isRunning = progress.kind === 'running'
  const max = Math.max(1, Number(progress.max) || 1)
  const val = Math.max(0, Math.min(max, Number(progress.value) || 0))
  const ratio = val / max
  const showBar = Boolean(progress.showBar)
  const backlog = Array.isArray(progress.backlog) ? progress.backlog : []
  const showText = !hideStatusText && Boolean(progress.statusText)
  const showTimerEl = isRunning && showTimer
  const showRow = Boolean(
    progress.badge
    || showText
    || showTimerEl
    || (progress.canStop && onStop)
    || (progress.canResume && onResume)
    || (progress.resultAction && onOpenResult)
    || (progress.canRestoreDraft && onRestoreDraft),
  )

  return h('section', {
    className: 'c4-status',
    'data-tone': progress.tone || 'active',
    'data-kind': progress.kind || 'status',
    role: 'status',
    'aria-live': 'polite',
  },
    showRow && h('div', { className: 'c4-status-row' },
      progress.badge && h('span', { className: 'c4-tag', 'data-tone': progress.tone || 'ok' }, progress.badge),
      showText && h('span', { className: 'c4-status-text' }, progress.statusText),
      showTimerEl && h(c4ElapsedTimer, { key: 'elapsed-' + String(progress.elapsedFrom || progress.kind || 'run'), startAt: Number(progress.elapsedFrom) || 0 }),
      progress.canStop && onStop && h('button', {
        type: 'button',
        className: 'c4-btn',
        onClick: () => onStop(progress.stopKind),
      }, progress.stopKind === 'team' ? bi('停止团队任务', 'Stop team task') : bi('结束托管', 'End managed mode')),
      progress.canResume && onResume && h('button', {
        type: 'button',
        className: 'c4-btn',
        'data-tone': 'accent',
        onClick: () => onResume(progress.resumeId),
      }, bi('继续', 'Resume')),
      progress.resultAction && onOpenResult && h('button', {
        type: 'button',
        className: 'c4-btn',
        'data-tone': 'accent',
        onClick: () => onOpenResult(progress.resultAction),
      }, bi('打开作品', 'Open')),
      progress.canRestoreDraft && onRestoreDraft && h('button', {
        type: 'button',
        className: 'c4-btn',
        onClick: () => onRestoreDraft(progress.brief),
      }, bi('放回输入框', 'Edit again'))),
    showBar && h('div', { className: 'c4-progress-wrap' },
      h('progress', {
        className: 'c4-sr-progress',
        'aria-label': progress.statusText,
        ...(progress.indeterminate ? {} : { value: val, max }),
      }),
      h('div', { className: 'c4-progress-track', 'aria-hidden': 'true' },
        h('div', {
          className: 'c4-progress-fill',
          'data-indeterminate': progress.indeterminate ? '1' : '0',
          style: progress.indeterminate ? undefined : { transform: 'scaleX(' + ratio + ')' },
        }))),
    backlog.length > 0 && onResume && h('details', { className: 'c4-fold' },
      h('summary', null, bi('其他可继续任务（' + backlog.length + '）', 'Other resumable (' + backlog.length + ')')),
      h('div', { className: 'c4-fold-list' },
        backlog.map(b => h('button', {
          type: 'button',
          className: 'c4-btn',
          key: b.id,
          onClick: () => onResume(b.id),
        }, bi('继续：' + c4PlainText(b.brief, '未完成任务', 26), 'Resume: ' + c4PlainText(b.brief, 'Task', 26)))))))
}

function SimpleSuggestionCard({ item, view }) {
  const sugs = Array.isArray(item.suggestions) ? item.suggestions : []
  const [expanded, setExpanded] = React.useState(sugs.length === 1)
  const [busy, setBusy] = React.useState(false)

  const runSelected = async list => {
    if (busy || !list.length) return
    setBusy(true)
    try {
      await executePendingSuggestions({
        ids: list.map(s => s.id),
        includeGoalApproval: list.some(s => s.kind === 'goal_approval'),
      })
    } finally {
      setBusy(false)
    }
  }
  const dismissOne = async sug => {
    if (busy) return
    setBusy(true)
    try {
      await decideSuggestion(sug, 'dismiss')
    } finally {
      setBusy(false)
    }
  }
  const dismissAll = async () => {
    if (busy) return
    setBusy(true)
    try {
      await dismissPendingSuggestions(sugs)
    } finally {
      setBusy(false)
    }
  }

  return h('div', { className: 'c4-decision-body' },
    h('div', { className: 'c4-decision-head' },
      h('span', { className: 'c4-tag', 'data-tone': item.tone || 'info' }, item.badge),
      h('span', { className: 'c4-decision-title' }, item.title),
      sugs.length > 1 && h('button', {
        type: 'button',
        className: 'c4-btn-ghost',
        onClick: () => setExpanded(v => !v),
      }, expanded ? bi('收起', 'Hide') : bi('查看详情', 'Details'))),
    expanded && h('div', { className: 'c4-sug-list' },
      sugs.map(s => h('div', { key: s.id, className: 'c4-sug-item' },
        h('div', { className: 'c4-sug-text' },
          h('span', { className: 'c4-sug-title' }, c4PlainText(s.title, bi('建议操作', 'Suggested action'), 80)),
          s.reason && h('span', { className: 'c4-sug-reason' }, c4PlainText(s.reason, '', 120))),
        h('div', { className: 'c4-sug-ops' },
          h('button', {
            type: 'button',
            className: 'c4-btn',
            'data-tone': 'accent',
            disabled: busy || Boolean(view.secBusy),
            onClick: () => void runSelected([s]),
          }, bi('采纳', 'Apply')),
          h('button', {
            type: 'button',
            className: 'c4-btn-ghost',
            disabled: busy || Boolean(view.secBusy),
            onClick: () => void dismissOne(s),
          }, bi('忽略', 'Skip')))))),
    sugs.length > 1 && h('div', { className: 'c4-decision-ops' },
      h('button', {
        type: 'button',
        className: 'c4-btn',
        'data-tone': 'accent',
        disabled: busy || Boolean(view.secBusy),
        onClick: () => void runSelected(sugs),
      }, bi('全部采纳', 'Apply all')),
      h('button', {
        type: 'button',
        className: 'c4-btn-ghost',
        disabled: busy || Boolean(view.secBusy),
        onClick: () => void dismissAll(),
      }, bi('全部忽略', 'Skip all'))))
}

function SimpleReceiptReply({ item, sid }) {
  const [draft, setDraft] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [note, setNote] = React.useState('')

  const submitText = async (rawText) => {
    const clean = String(rawText || '').trim()
    if (busy || !clean || !item.questionId || sid !== store.sessionId) return
    setBusy(true)
    setNote('')
    try {
      const op = item.kind === 'receipt_question' ? 'answer' : 'revision'
      const out = await call('missions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ session: sid, op, id: item.questionId, text: clean }),
      })
      if (!out?.ok) throw Error(out?.error || bi('发送失败', 'Failed to send'))
      setDraft('')
      if (item.kind === 'receipt_warning') {
        patch({ dismissedReceiptWarningIds: { ...(store.dismissedReceiptWarningIds || {}), [item.questionId]: true } })
      }
      setNote(bi('已收到你的答复', 'Reply sent'))
      const snap = await call('snapshot?session=' + encodeURIComponent(sid))
      if (store.sessionId === sid && snap?.chiefMeta) {
        patch({ chiefMeta: { ...store.chiefMeta, receipts: snap.chiefMeta.receipts } })
      }
    } catch {
      setNote(bi('未能确认送达，请刷新后重试', 'Could not confirm delivery — refresh and retry'))
    } finally {
      setBusy(false)
    }
  }
  const submit = () => submitText(draft)
  const dismissWarning = () => {
    if (!item.questionId) return
    patch({ dismissedReceiptWarningIds: { ...(store.dismissedReceiptWarningIds || {}), [item.questionId]: true } })
  }

  return h('div', { className: 'c4-decision-body' },
    h('div', { className: 'c4-decision-head' },
      h('span', { className: 'c4-tag', 'data-tone': item.tone || 'warn' }, item.badge),
      h('span', { className: 'c4-decision-title' }, item.title)),
    item.detail && h('div', { className: 'c4-decision-detail' }, item.detail),
    item.questionId && h('div', { className: 'c4-decision-reply' },
      h('input', {
        type: 'text',
        value: draft,
        disabled: busy,
        placeholder: bi('输入你的决定…', 'Type your reply…'),
        'aria-label': bi('输入你的决定', 'Type your reply'),
        onChange: e => setDraft(e.target.value),
        onKeyDown: e => {
          if (e.key === 'Enter' && !e.isComposing) {
            e.preventDefault()
            void submit()
          }
        },
      }),
      h('button', {
        type: 'button',
        className: 'c4-btn',
        'data-tone': 'accent',
        disabled: busy || !draft.trim(),
        onClick: () => void submit(),
      }, busy ? bi('发送中…', 'Sending…') : bi('确认', 'Send'))),
    item.kind === 'receipt_warning' && item.questionId && h('div', { className: 'c4-decision-ops' },
      h('button', {
        type: 'button',
        className: 'c4-btn',
        'data-tone': 'accent',
        disabled: busy,
        onClick: () => void submitText(bi('确认接受本次验证条件调整，继续推进', 'Accepted verification adjustment — continue')),
      }, bi('接受并继续', 'Accept & continue')),
      h('button', {
        type: 'button',
        className: 'c4-btn-ghost',
        disabled: busy,
        onClick: dismissWarning,
      }, bi('知道了', 'Dismiss'))),
    note && h('span', { className: 'c4-status-time' }, note))
}

function SimpleHostInteractionCard({ item }) {
  const prompt = item.hostPrompt
  const sid = String(item.sessionId || prompt?.sessionId || '')
  const key = String(prompt?.key || '')
  const uiKind = String(prompt?.uiKind || 'approval')
  const [busy, setBusy] = React.useState(false)
  const [err, setErr] = React.useState('')
  const [drafts, setDrafts] = React.useState(/** @type {Record<string, { selected: string[], custom: string }>} */ ({}))

  const runAct = async payload => {
    if (busy || !sid || !key) return
    setBusy(true)
    setErr('')
    const res = await c4HostActInteraction(sid, key, payload)
    setBusy(false)
    if (!res?.ok) setErr(res?.error || bi('提交失败，请去主对话处理', 'Failed — please open main chat'))
  }

  const head = h('div', { className: 'c4-decision-head' },
    h('span', { className: 'c4-tag', 'data-tone': item.tone || 'warn' }, item.badge),
    prompt?.subjectName && h('span', { className: 'c4-host-subject' }, prompt.subjectName),
    h('span', { className: 'c4-decision-title' }, item.title))

  if (uiKind === 'cua_approval') {
    return h('div', { className: 'c4-decision-body', 'data-host-ui': 'cua_approval' },
      head,
      prompt.detail && h('div', { className: 'c4-host-detail' }, c4PlainText(prompt.detail, '', 260)),
      h('div', { className: 'c4-decision-ops' },
        h('button', {
          type: 'button',
          className: 'c4-btn',
          'data-tone': 'accent',
          disabled: busy,
          onClick: () => void runAct({ answers: [{ id: prompt.questionId, selected: [prompt.approveValue] }] }),
        }, busy ? bi('提交中…', 'Sending…') : (prompt.approveLabel || bi('允许本次', 'Allow once'))),
        prompt.alwaysValue && h('button', {
          type: 'button',
          className: 'c4-btn',
          disabled: busy,
          onClick: () => void runAct({ answers: [{ id: prompt.questionId, selected: [prompt.alwaysValue] }] }),
        }, prompt.alwaysLabel || bi('始终允许', 'Always allow')),
        h('button', {
          type: 'button',
          className: 'c4-btn',
          'data-tone': 'danger',
          disabled: busy,
          onClick: () => void runAct({ answers: [{ id: prompt.questionId, selected: [prompt.rejectValue] }] }),
        }, prompt.rejectLabel || bi('拒绝', 'Reject')),
        h('button', {
          type: 'button',
          className: 'c4-btn-ghost',
          disabled: busy,
          onClick: () => openHostMainChat(sid),
        }, bi('去主对话查看', 'Open main chat'))),
      err && h('div', { className: 'c4-decision-detail', role: 'alert' }, err))
  }

  if (uiKind === 'approval') {
    return h('div', { className: 'c4-decision-body', 'data-host-ui': 'approval' },
      head,
      prompt.detail && h('div', { className: 'c4-host-detail' }, c4PlainText(prompt.detail, '', 260)),
      h('div', { className: 'c4-decision-ops' },
        h('button', {
          type: 'button',
          className: 'c4-btn',
          'data-tone': 'accent',
          disabled: busy,
          onClick: () => void runAct({ decision: 'allowed-once' }),
        }, busy ? bi('提交中…', 'Sending…') : (prompt.allowLabel || bi('允许本次', 'Allow once'))),
        h('button', {
          type: 'button',
          className: 'c4-btn',
          'data-tone': 'danger',
          disabled: busy,
          onClick: () => void runAct({ decision: 'rejected' }),
        }, prompt.rejectLabel || bi('拒绝', 'Reject')),
        h('button', {
          type: 'button',
          className: 'c4-btn-ghost',
          disabled: busy,
          onClick: () => openHostMainChat(sid),
        }, bi('去主对话查看', 'Open main chat'))),
      err && h('div', { className: 'c4-decision-detail', role: 'alert' }, err))
  }

  if (uiKind === 'plan_review') {
    const opts = Array.isArray(prompt.options) ? prompt.options : []
    return h('div', { className: 'c4-decision-body', 'data-host-ui': 'plan_review' },
      head,
      prompt.detail && h('details', { className: 'c4-host-detail-fold' },
        h('summary', null, bi('查看计划摘要', 'View plan')),
        h('div', { className: 'c4-host-detail' }, String(prompt.detail).slice(0, 600))),
      h('div', { className: 'c4-decision-ops' },
        opts.map(opt => h('button', {
          key: opt.label,
          type: 'button',
          className: 'c4-btn',
          'data-tone': opt.label === prompt.approveValue ? 'accent' : undefined,
          disabled: busy,
          onClick: () => void runAct({ answers: [{ id: prompt.questionId, selected: [opt.label] }] }),
        }, opt.label)),
        h('button', {
          type: 'button',
          className: 'c4-btn-ghost',
          disabled: busy,
          onClick: () => openHostMainChat(sid),
        }, bi('去主对话查看', 'Open main chat'))),
      err && h('div', { className: 'c4-decision-detail', role: 'alert' }, err))
  }

  const questions = Array.isArray(prompt?.questions) ? prompt.questions : []
  const toggleOpt = (q, label) => {
    c4HostHoldQuestionTimer(sid, key)
    setDrafts(cur => {
      const prev = cur[q.id] || { selected: [], custom: '' }
      const nextSel = q.multiSelect
        ? (prev.selected.includes(label) ? prev.selected.filter(x => x !== label) : [...prev.selected, label])
        : (prev.selected[0] === label ? [] : [label])
      return { ...cur, [q.id]: { selected: nextSel, custom: q.multiSelect ? prev.custom : '' } }
    })
  }
  const setCustom = (q, val) => {
    c4HostHoldQuestionTimer(sid, key)
    setDrafts(cur => {
      const prev = cur[q.id] || { selected: [], custom: '' }
      return { ...cur, [q.id]: { selected: q.multiSelect ? prev.selected : [], custom: val } }
    })
  }
  const canSubmit = questions.length > 0 && questions.every(q => {
    const d = drafts[q.id]
    return Boolean(d && (d.selected.length > 0 || d.custom.trim()))
  })
  const submitAnswers = () => {
    const answers = questions.map(q => {
      const d = drafts[q.id] || { selected: [], custom: '' }
      const custom = d.custom.trim()
      return {
        id: q.id,
        selected: custom && !q.multiSelect ? [] : d.selected,
        ...(custom ? { custom } : {}),
      }
    })
    void runAct({ answers })
  }

  return h('div', { className: 'c4-decision-body', 'data-host-ui': 'question' },
    head,
    questions.map(q => {
      const d = drafts[q.id] || { selected: [], custom: '' }
      return h('div', { key: q.id, className: 'c4-host-q-block' },
        questions.length > 1 && h('div', { className: 'c4-host-q-title' }, q.question),
        q.detail && h('div', { className: 'c4-host-detail' }, c4PlainText(q.detail, '', 180)),
        q.options?.length > 0 && h('div', { className: 'c4-host-q-opts' },
          q.options.map(opt => h('button', {
            key: opt.label,
            type: 'button',
            className: 'c4-host-opt-btn',
            'aria-pressed': d.selected.includes(opt.label),
            disabled: busy,
            title: opt.description || opt.label,
            onClick: () => toggleOpt(q, opt.label),
          }, opt.label))),
        h('input', {
          type: 'text',
          className: 'c4-host-q-custom',
          disabled: busy,
          value: d.custom,
          placeholder: q.options?.length ? bi('或输入自定义答复…', 'Or type a custom answer…') : bi('输入你的答复…', 'Type your answer…'),
          'aria-label': q.question || bi('输入答复', 'Type answer'),
          onFocus: () => c4HostHoldQuestionTimer(sid, key),
          onChange: e => setCustom(q, e.target.value),
        }))
    }),
    h('div', { className: 'c4-decision-ops' },
      h('button', {
        type: 'button',
        className: 'c4-btn',
        'data-tone': 'accent',
        disabled: busy || !canSubmit,
        onClick: submitAnswers,
      }, busy ? bi('提交中…', 'Sending…') : bi('提交答复', 'Submit')),
      h('button', {
        type: 'button',
        className: 'c4-btn-ghost',
        disabled: busy,
        onClick: () => void runAct({ action: 'dismiss' }),
      }, prompt?.dismissal === 'hide' ? bi('先收起', 'Hide') : bi('取消', 'Cancel')),
      h('button', {
        type: 'button',
        className: 'c4-btn-ghost',
        disabled: busy,
        onClick: () => openHostMainChat(sid),
      }, bi('去主对话查看', 'Open main chat'))),
    err && h('div', { className: 'c4-decision-detail', role: 'alert' }, err))
}

function c4OpenModalForDecision(item) {
  if (item.kind === 'approval' && item.approval?.id) {
    const nextDismissed = { ...(store.dismissedApprovalIds || {}) }
    delete nextDismissed[item.approval.id]
    patch({ dismissedApprovalIds: nextDismissed, openApprovalModalId: item.approval.id })
  } else if (item.kind === 'elevation' && item.elevation?.id) {
    const nextDismissed = { ...(store.dismissedElevationIds || {}) }
    delete nextDismissed[item.elevation.id]
    patch({
      dismissedElevationIds: nextDismissed,
      elevationAgreed: false,
      elevationChosenMode: item.elevation.targetMode || 'strategist',
    })
  }
}

function SimplePausedCard({ item, onResumeStopped, onReplyAndResume, onInspectBlocker }) {
  const [replyText, setReplyText] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const canInlineReply = Boolean(
    (item.pauseKind === 'blocker' || item.pauseKind === 'hazard' || item.pauseKind === 'circuit')
    && typeof onReplyAndResume === 'function',
  )
  const sendReply = async text => {
    const clean = String(text || '').trim()
    if (!clean || busy || !onReplyAndResume) return
    setBusy(true)
    try {
      await onReplyAndResume(clean)
      setReplyText('')
    } finally {
      setBusy(false)
    }
  }
  const resumeNow = async () => {
    if (busy || !onResumeStopped) return
    setBusy(true)
    try {
      await onResumeStopped()
    } finally {
      setBusy(false)
    }
  }
  return h('div', { className: 'c4-decision-body', 'data-c4-paused-card': item.pauseKind || 'manual' },
    h('div', { className: 'c4-decision-head' },
      h('span', { className: 'c4-tag', 'data-tone': item.tone || 'warn' }, item.badge),
      h('span', { className: 'c4-decision-title' }, item.title),
      !canInlineReply && item.actionLabel && h('button', {
        type: 'button',
        className: 'c4-btn',
        'data-tone': item.tone === 'danger' ? 'danger' : 'accent',
        disabled: busy,
        onClick: () => void resumeNow(),
      }, item.actionLabel)),
    item.detail && h('div', { className: 'c4-decision-detail' }, item.detail),
    Array.isArray(item.blockedTasks) && item.blockedTasks.length > 0 && h('div', { className: 'c4-decision-tasks' },
      bi('卡在：', 'Blocked on: ') + item.blockedTasks.join('；')),
    item.hint && h('div', { className: 'c4-decision-hint' }, item.hint),
    canInlineReply && h('div', { className: 'c4-decision-reply' },
      h('input', {
        type: 'text',
        value: replyText,
        disabled: busy,
        placeholder: bi('输入你的决定或补充要求…', 'Type your decision or follow-up…'),
        'aria-label': bi('输入你的决定或补充要求', 'Type your decision or follow-up'),
        onChange: e => setReplyText(e.target.value),
        onKeyDown: e => {
          if (e.key === 'Enter' && !e.isComposing) {
            e.preventDefault()
            void sendReply(replyText)
          }
        },
      }),
      h('button', {
        type: 'button',
        className: 'c4-btn',
        'data-tone': 'accent',
        disabled: busy || !replyText.trim(),
        onClick: () => void sendReply(replyText),
      }, busy ? bi('处理中…', 'Sending…') : bi('回复并继续', 'Reply & resume'))),
    canInlineReply && h('div', { className: 'c4-decision-ops' },
      item.pauseKind === 'blocker' && h('button', {
        type: 'button',
        className: 'c4-btn',
        'data-tone': 'accent',
        disabled: busy,
        onClick: () => void sendReply(bi('请按当前最稳妥的默认方案处理阻塞项并继续推进。', 'Proceed using the safest default option for the blocker and continue.')),
      }, bi('按稳妥方案继续', 'Continue with safe default')),
      item.actionLabel && h('button', {
        type: 'button',
        className: 'c4-btn-ghost',
        disabled: busy,
        onClick: () => void resumeNow(),
      }, item.actionLabel),
      onInspectBlocker && h('button', {
        type: 'button',
        className: 'c4-btn-ghost',
        disabled: busy,
        onClick: onInspectBlocker,
      }, bi('查看详情', 'View details'))))
}

function SimpleTeamDecisionCard({ item, onAnswerTeam, onStopTeam }) {
  const [busy, setBusy] = React.useState(false)
  const choose = c => {
    if (busy || !onAnswerTeam) return
    setBusy(true)
    void Promise.resolve(onAnswerTeam(c)).finally(() => setBusy(false))
  }
  const stop = () => {
    if (busy || !onStopTeam) return
    setBusy(true)
    void Promise.resolve(onStopTeam()).finally(() => setBusy(false))
  }
  return h('div', { className: 'c4-decision-body' },
    h('div', { className: 'c4-decision-head' },
      h('span', { className: 'c4-tag', 'data-tone': 'warn' }, item.badge),
      h('span', { className: 'c4-decision-title' }, item.title)),
    h('div', { className: 'c4-decision-ops' },
      item.choices.map(c => h('button', {
        type: 'button',
        className: 'c4-btn',
        'data-tone': 'accent',
        disabled: busy,
        key: c,
        onClick: () => choose(c),
      }, c)),
      onStopTeam && h('button', {
        type: 'button',
        className: 'c4-btn-ghost',
        disabled: busy,
        onClick: stop,
      }, bi('停止团队任务', 'Stop team task'))))
}

export function SimpleDecisionStrip({ items, view, onEnableSession, onResumeStopped, onRestoreSafetyGuard, onStopTeam, onAnswerTeam, onReplyAndResume, onInspectBlocker }) {
  const [showAll, setShowAll] = React.useState(false)
  if (!Array.isArray(items) || !items.length) return null

  const sidKey = String(view?.sessionId || '')
  const head = items[0]
  const rest = items.slice(1)
  const renderOne = item => {
    if (item.kind === 'stopped') {
      return h(SimplePausedCard, { key: sidKey + ':' + item.id, item, onResumeStopped, onReplyAndResume, onInspectBlocker })
    }
    if (item.kind === 'host_interaction') return h(SimpleHostInteractionCard, { key: sidKey + ':' + item.id, item })
    if (item.kind === 'suggestions') return h(SimpleSuggestionCard, { key: sidKey + ':suggestions', item, view })
    if (item.kind === 'receipt_question' || item.kind === 'receipt_warning') {
      return h(SimpleReceiptReply, { key: sidKey + ':' + item.id, item, sid: view.sessionId })
    }
    if (item.kind === 'team_decision') {
      return h(SimpleTeamDecisionCard, { key: sidKey + ':' + item.id, item, onAnswerTeam, onStopTeam })
    }

    const onAction = () => {
      if ((item.kind === 'host_interaction_other' || item.kind === 'mission_retired') && item.targetSessionId) return openHostMainChat(item.targetSessionId)
      if (item.kind === 'safety_guard' && onRestoreSafetyGuard) return onRestoreSafetyGuard(item)
      if (item.kind === 'session_disabled' && onEnableSession) return onEnableSession()
      if (item.kind === 'stopped' && onResumeStopped) return onResumeStopped()
      if (item.kind === 'approval' || item.kind === 'elevation') return c4OpenModalForDecision(item)
      if (item.kind === 'waiting_user' && item.waitKey) {
        patch({ dismissedWaitIds: { ...(store.dismissedWaitIds || {}), [item.waitKey]: true } })
        return undefined
      }
      if (item.kind === 'error') {
        if (item.teamError) patch({ c4Team: view.c4Team ? { ...view.c4Team, error: '' } : null })
        else patch({ error: '', networkError: '' })
      }
      return undefined
    }

    return h('div', { key: item.id, className: 'c4-decision-body' },
      h('div', { className: 'c4-decision-head' },
        h('span', { className: 'c4-tag', 'data-tone': item.tone || 'warn' }, item.badge),
        h('span', { className: 'c4-decision-title' }, item.title),
        item.actionLabel && h('button', {
          type: 'button',
          className: (item.kind === 'error' || item.kind === 'waiting_user') ? 'c4-btn-ghost' : 'c4-btn',
          'data-tone': item.tone === 'danger' ? 'danger' : ((item.kind === 'error' || item.kind === 'waiting_user') ? undefined : 'accent'),
          onClick: e => {
            if (item.kind === 'approval' || item.kind === 'elevation') e.stopPropagation()
            onAction()
          },
        }, item.actionLabel === bi('关闭', 'Dismiss') ? h(Icon, { name: 'x', size: 14 }) : item.actionLabel)),
      item.detail && h('div', { className: 'c4-decision-detail' }, item.detail))
  }

  return h('section', {
    className: 'c4-decision',
    'data-tone': head.tone || 'warn',
    'aria-label': bi('待确认事项', 'Pending decisions'),
  },
    renderOne(head),
    rest.length > 0 && h('div', { className: 'c4-decision-more' },
      h('button', {
        type: 'button',
        className: 'c4-btn-ghost',
        'aria-expanded': showAll,
        onClick: () => setShowAll(v => !v),
      }, showAll ? bi('收起其余 ' + rest.length + ' 项', 'Hide ' + rest.length + ' more') : bi('其余 ' + rest.length + ' 项', rest.length + ' more'))),
    showAll && rest.length > 0 && h('div', { className: 'c4-decision-stack' }, rest.map(renderOne)))
}
