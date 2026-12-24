/**
 * chief-review.js
 *
 * Post-turn background review, emergency hazard guard, and idle Auto-Pilot stop control for DSH Chief.
 */


import crypto from 'node:crypto'
import { loadArchiveStore } from '../memory/archives.js'
import { normalizePermissionMode, permissionRank, stripToolCallMarkup } from '../chief-executor.js'
import { detectPrematurePromiseText, isWaitingExternalInputText } from '../board/idle-guard.js'
import { normalizeChatterMode } from './state-schema.js'
import {
  CHAT_CAP,
  REVIEW_DELAY_MS,
  SMART_REVIEW_COOLDOWN_MS,
  AUTO_REVIEW_COOLDOWN_MS,
  DEFAULT_MANAGED_IDLE_TIMEOUT_MS,
  SUMMARY_MAX_TOKENS,
  archiveTargetForRoot,
  nextId,
  clamp,
  cleanMultiline,
  hasValidChiefRiskAck,
  pushAuditToWs,
  normalizeSuggestion,
  resolveWorkspaceConfig,
  normalizeTacticalModes,
  loadChiefState,
  mutateChiefState,
  getLinkedCluster,
  ensureWorkspace,
  ensureMissionWorkspace,
  resolveMissionKey,
  extractJsonObject,
  beginChiefActiveWork,
  updateChiefActiveWork,
  endChiefActiveWork,
  pushAlertEventToWs,
  stripModelControlMarkup,
} from './chief-state.js'
import { collectFieldSnapshot } from '../extensions/host-teams-bridge.js'
import { scrubExternalMemoryText } from './state-schema.js'
import { listChiefModels, callChiefLlm } from './chief-models.js'
import { listPeerDirectory, deliverCrossMessage } from './chief-network.js'
import { summarizingLocks, getChiefView, registerIdleAutoPilotHook } from './chief-view.js'
import { waitUntilAgentIdle, measureAgentSessionTokensFallback, maybeRunPreCompaction } from './chief-compaction.js'
import { applyFactChanges, applyBoardOps } from './chief-commands.js'
import { splitMemoryAndArchiveChanges } from './command-helpers.js'
import { loadRepoChiefPolicy, applyRepoForbiddenBounds } from '../extensions/repo-policy-loader.js'
import {
  TURN_REVIEW_SYSTEM,
  isDuplicateAutoIntervention,
  validateDesktopArchivePin,
  detectEmergencyHazardFallback,
  reviewTimers,
  HIGH_RISK_FALLBACK_RE,
  extractLatestTurnDigest,
  lastReviewAtByRoot,
  lastFallbackStampByRoot,
  inFlightReviews,
  reviewErrorTrackByRoot,
  buildTurnReviewPromptAndContext,
  applyReviewCompactAndDispatches,
} from './review-helpers.js'

export { splitMemoryAndArchiveChanges }
export { isDuplicateAutoIntervention } from './review-helpers.js'

export function scheduleChiefTurnReview(deps, { agent, sessionId, turn, abnormalTrigger = '', delayOverrideMs = null }) {
  const sid = String(sessionId || (agent && agent.id) || '').trim()
  if (!sid) return
  // Never waste tokens reviewing internal mnemon checkpoint / probe subagents
  if (/^mnemon-(?:review|run)/i.test(sid) || /^mnemon-(?:review|run)/i.test(String((agent && agent.name) || ''))) {
    return
  }
  const state = loadChiefState()
  const rootKey = (deps && deps.resolveRootSessionId ? deps.resolveRootSessionId(sid, agent) : '') || sid
  const effCfg = resolveWorkspaceConfig(state, rootKey)
  const runMode = effCfg.runMode || 'off'
  const tactical = normalizeTacticalModes(effCfg.tacticalModes)
  const wsSnap = state.workspaces && state.workspaces[rootKey] ? state.workspaces[rootKey] : null
  const pendingSmart = Boolean(wsSnap && wsSnap.runtimeGuard && wsSnap.runtimeGuard.pendingSmartCompact)
  const compactChannel = Boolean(tactical.autoCompact || tactical.smartCompact || pendingSmart)
  const interventionChannel = Boolean(tactical.intervention)
  const chatterMode = normalizeChatterMode(effCfg.chatterMode)
  const chattyChannel = chatterMode === 'chatty' && !effCfg.stopped

  if (effCfg.stopped || (runMode === 'off' && !compactChannel && !interventionChannel && !chattyChannel)) {
    clearTimeout(reviewTimers.get(rootKey))
    reviewTimers.delete(rootKey)
    return
  }

  // In PATROL mode: normal turns consume 0 background tokens; wake ONLY on explicit abnormal triggers, compaction, intervention, or chatty chatter mode
  const hasAbnormal = Boolean(String(abnormalTrigger || '').trim())
  if (runMode === 'patrol' && !hasAbnormal && !compactChannel && !interventionChannel && !chattyChannel) {
    return
  }

  const board = deps && deps.boardForSession && deps.boardFileFor
    ? deps.boardForSession(deps.boardFileFor(rootKey))
    : null
  const isGoalMode = Boolean(board && board.mode === 'goal')
  const hasHighPriorityChannel = hasAbnormal || isGoalMode || compactChannel || interventionChannel || tactical.redlineSentinel || tactical.strictVerify

  clearTimeout(reviewTimers.get(rootKey))
  const delayMs = delayOverrideMs !== null && Number.isFinite(Number(delayOverrideMs)) && Number(delayOverrideMs) >= 0
    ? Math.max(100, Math.round(Number(delayOverrideMs)))
    : (hasHighPriorityChannel ? 1_200 : (chattyChannel ? 1_400 : REVIEW_DELAY_MS))
  const timer = setTimeout(() => {
    reviewTimers.delete(rootKey)
    runTurnReview(deps, { agent, sessionId: sid, turn, abnormalTrigger }).catch(() => {})
  }, delayMs)
  timer.unref?.()
  reviewTimers.set(rootKey, timer)
}

export async function runTurnReview(deps, { agent, sessionId, turn, force = false, abnormalTrigger = '' }) {
  const sid = String(sessionId || (agent && agent.id) || '').trim()
  if (!sid) return { ok: false, skipped: 'no-session' }
  const rootId = (deps.resolveRootSessionId && deps.resolveRootSessionId(sid, agent)) || sid
  if (inFlightReviews.has(rootId)) {
    return { ok: false, skipped: 'in-flight' }
  }
  inFlightReviews.add(rootId)
  let reviewWorkId = ''
  try {
  const errTrack = reviewErrorTrackByRoot.get(rootId)
  if (!force && errTrack && errTrack.backoffUntil > Date.now()) {
    return { ok: false, skipped: 'error-backoff', retryAfterMs: errTrack.backoffUntil - Date.now() }
  }

  const stateBefore = loadChiefState()
  const effCfgBefore = resolveWorkspaceConfig(stateBefore, rootId)
  const tactical = normalizeTacticalModes(effCfgBefore.tacticalModes)
  const reviewCwd = typeof deps.getSessionCwd === 'function' ? deps.getSessionCwd(rootId) : ''
  const repoPolicyRes = reviewCwd ? loadRepoChiefPolicy(reviewCwd) : null
  const activeRepoPolicy = repoPolicyRes && !repoPolicyRes.blocked && repoPolicyRes.policy ? repoPolicyRes.policy : null
  if (activeRepoPolicy && activeRepoPolicy.strictVerify) {
    tactical.strictVerify = true
  }
  const runMode = effCfgBefore.runMode || 'off'
  const paceMode = effCfgBefore.paceMode || 'manual'
  const wsBefore = ensureWorkspace(stateBefore, rootId)
  const startEpoch = Math.max(1, Number(wsBefore.controlEpoch) || 1)
  const pendingSmart = Boolean(wsBefore.runtimeGuard && wsBefore.runtimeGuard.pendingSmartCompact)
  const compactChannel = Boolean(tactical.autoCompact || tactical.smartCompact || pendingSmart)
  const interventionChannel = Boolean(tactical.intervention)
  const hasAbnormal = Boolean(String(abnormalTrigger || '').trim())
  const chatterMode = normalizeChatterMode(effCfgBefore.chatterMode)
  const chattyChannel = chatterMode === 'chatty' && !effCfgBefore.stopped

  if (!force && effCfgBefore.stopped) {
    return { ok: false, skipped: 'chief-stopped' }
  }
  if (!force && runMode === 'off' && !compactChannel && !interventionChannel && !chattyChannel) {
    return { ok: false, skipped: 'off' }
  }
  const board = deps.boardForSession && deps.boardFileFor
    ? deps.boardForSession(deps.boardFileFor(rootId))
    : null
  const isGoalMode = Boolean(board && board.mode === 'goal')
  const hasAckBefore = hasValidChiefRiskAck(wsBefore)
  const permModeBefore = normalizePermissionMode(effCfgBefore.permissionMode, { requireAck: true, hasChiefRiskAck: hasAckBefore })
  const canExecuteSmartCompact = permModeBefore === 'strategist' || permModeBefore === 'chief'
  const smartCoManaged = Boolean(tactical.smartCompact && canExecuteSmartCompact)
  const hasHighPriority = hasAbnormal || isGoalMode || interventionChannel || tactical.redlineSentinel || tactical.strictVerify || compactChannel

  // Always check pre-compaction pipeline first when autoCompact/smartCompact/pendingSmartCompact is active
  if (compactChannel) {
    const preRes = await maybeRunPreCompaction(deps, { agent, sessionId: sid, rootId, bypassIdleWait: Boolean(force) })
      .catch((err) => {
        const msg = (err && err.message) || String(err || 'pre-compact-error')
        if (typeof deps.appendBoardLog === 'function' && rootId !== 'global') {
          deps.appendBoardLog(rootId, `⚠️ 自动压缩检测异常：${msg}`, 'chief')
        }
        return { ok: false, error: msg }
      })
    if (preRes && preRes.ok && preRes.smartCompacted && !interventionChannel) {
      return { ok: true, smartCompacted: true, harvestId: preRes.harvestId }
    }
  }

  // If runMode === 'off' and we only entered for standalone smartCompact/autoCompact pre-check,
  // exit cleanly once autoCompact threshold isn't forcing LLM, except when smartCoManaged, intervention, or chatty needs evaluation.
  if (!force && runMode === 'off' && !smartCoManaged && !interventionChannel && !chattyChannel) {
    return { ok: true, onlyCompactionChecked: true }
  }

  if (!force && chatterMode === 'silent' && !hasAbnormal && !interventionChannel && !smartCoManaged && !isGoalMode && !tactical.redlineSentinel && !tactical.strictVerify) {
    return { ok: false, skipped: 'chatter-silent' }
  }

  // If ONLY fixed-threshold autoCompact was on (without smartCompact, intervention, patrol-abnormal, chatty, or managed), exit cleanly
  const needsSupervisorLlm = (runMode === 'managed')
    || (runMode === 'patrol' && hasAbnormal)
    || smartCoManaged
    || interventionChannel
    || chattyChannel
    || (force && (isGoalMode || tactical.intervention || tactical.redlineSentinel || tactical.strictVerify))
  if (!force && !needsSupervisorLlm && runMode !== 'patrol') {
    return { ok: true, onlyCompactionChecked: true }
  }

  const digest = extractLatestTurnDigest(agent, turn)
  if (!digest || !digest.text) return { ok: false, skipped: 'no-digest' }

  const hasWallCue = hasAbnormal || /(?:permission denied|eacces|eperm|forbidden|blocked|not allowed|sandbox|read-only|撞墙|受阻|权限拒绝|越界)/i.test(digest.text)
  if (!force && runMode === 'patrol' && !hasWallCue && !smartCoManaged && !interventionChannel && !chattyChannel) {
    return { ok: false, skipped: 'patrol-no-abnormal' }
  }

  const cursorKey = `${sid}`
  if (!force && wsBefore.reviewCursors[cursorKey] === digest.stamp) {
    return { ok: false, skipped: 'same-stamp' }
  }

  const identity = deps.resolveAgentIdentity ? deps.resolveAgentIdentity(deps.runtime, sid, agent) : null
  if (identity && /^mnemon-(?:review|run)/i.test(String(identity.self || ''))) return { ok: false, skipped: 'mnemon' }

  const now = Date.now()
  const lastAt = Number(lastReviewAtByRoot.get(rootId) || 0)
  const cooldownMs = hasHighPriority
    ? (smartCoManaged && !isGoalMode && !tactical.intervention && !hasAbnormal ? 12_000 : 4_000)
    : (chattyChannel ? 20_000 : (runMode === 'patrol' ? (hasWallCue ? 45_000 : SMART_REVIEW_COOLDOWN_MS) : AUTO_REVIEW_COOLDOWN_MS))
  if (!force && now - lastAt < cooldownMs) {
    if (interventionChannel || isGoalMode || hasAbnormal || smartCoManaged) {
      const waitMs = Math.max(500, cooldownMs - (now - lastAt) + 250)
      scheduleChiefTurnReview(deps, { agent, sessionId: sid, turn, abnormalTrigger, delayOverrideMs: waitMs })
      return { ok: false, skipped: 'cooldown', rescheduled: true, waitMs }
    }
    return { ok: false, skipped: 'cooldown' }
  }

  // Wait if supervisor/goal/smart-compact is active so turn-stopping settles to idle before evaluating usage
  if ((tactical.intervention || isGoalMode || smartCoManaged) && typeof deps.getAgentStatus === 'function' && !force) {
    await waitUntilAgentIdle(() => deps.getAgentStatus(sid), 5_000, 150)
  }

  const directory = await listPeerDirectory(deps, rootId)
  const realPeers = directory.targets.filter(t => !/^mnemon-(?:review|run)/i.test(String(t.name || t.handle || '')))

  let liveUsage = null
  if (smartCoManaged) {
    try {
      liveUsage = typeof deps.measureSessionTokens === 'function'
        ? await deps.measureSessionTokens(sid, agent)
        : measureAgentSessionTokensFallback(agent)
    } catch {}
  }

  // In 'smart' background mode (without supervisor/goal), gate LLM call on wall cue or multi-agent human turn;
  // when ONLY smartCoManaged is enabled in manual pace, evaluate only after enough turns or context pressure.
  if (!force && !isGoalMode && !tactical.intervention && !tactical.redlineSentinel && !tactical.strictVerify && !hasAbnormal) {
    if (smartCoManaged && runMode === 'off') {
      const ratio = liveUsage && liveUsage.contextWindow ? (Number(liveUsage.totalTokens) || 0) / Number(liveUsage.contextWindow) : 0
      const sinceCompact = now - ((wsBefore.runtimeGuard && wsBefore.runtimeGuard.lastCompactedAt) || 0)
      if ((digest.msgCount < 4 && ratio < 0.25) || sinceCompact < 20_000) {
        return { ok: false, skipped: 'smart-compact-light' }
      }
    } else if (runMode === 'managed' && !chattyChannel) {
      if (!digest.hasUser && realPeers.length <= 1 && !hasWallCue) return { ok: false, skipped: 'single-quiet' }
    }
  }

  if (!deps.callLlmOverride) {
    const modelsInfo = await listChiefModels(deps, false, rootId)
    if (!modelsInfo.available) return { ok: false, skipped: 'no-models' }
  }

  lastReviewAtByRoot.set(rootId, now)
  const isAutoPilotActiveNow = Boolean(runMode === 'managed' && !effCfgBefore.stopped)
  reviewWorkId = beginChiefActiveWork(rootId, {
    tone: 'neon',
    tab: '',
    label: runMode === 'patrol'
      ? '助手正在巡检异常与诊断边界中...'
      : (isAutoPilotActiveNow ? '助手正在托管督导巡检中...' : '助手正在后台复盘研判中...'),
  })
  const {
    speaker,
    numberedFacts,
    bounds,
    planSteps,
    tasks,
    archiveCandidates,
    prompt,
  } = buildTurnReviewPromptAndContext({
    sid,
    rootId,
    stateBefore,
    effCfgBefore,
    tactical,
    runMode,
    hasAbnormal,
    abnormalTrigger,
    chatterMode,
    chattyChannel,
    board: (activeRepoPolicy && Array.isArray(activeRepoPolicy.extraForbiddenBounds) && activeRepoPolicy.extraForbiddenBounds.length)
      ? { ...(board || {}), bounds: applyRepoForbiddenBounds(board && board.bounds, activeRepoPolicy) }
      : board,
    isGoalMode,
    smartCoManaged,
    digest,
    hasWallCue,
    identity,
    liveUsage,
    realPeers,
    deps,
  })

  const reviewReasonKind = hasAbnormal
    ? 'wall_blocked'
    : (tactical.intervention ? 'strong_intervention' : 'turn_review')
  const res = await callChiefLlm(deps, {
    sessionId: rootId,
    reasonKind: reviewReasonKind,
    system: TURN_REVIEW_SYSTEM,
    prompt: prompt + '\n' + (await collectFieldSnapshot(deps, rootId, board, scrubExternalMemoryText)).text,
    maxTokens: SUMMARY_MAX_TOKENS,
  })
  const parsed = res && res.ok ? extractJsonObject(res.text) : null
  if (!res.ok || !parsed) {
    const errTag = !res.ok ? (res.error || 'review-llm-failed') : 'non-json-review'
    const isPermErr = /(?:401|403|unauthorized|forbidden|invalid[_\s-]*api[_\s-]*key|insufficient[_\s-]*(?:balance|quota|funds)|quota[_\s-]*exceeded|billing|payment required)/i.test(String(errTag))
    const prevErr = reviewErrorTrackByRoot.get(rootId) || { failCount: 0, backoffUntil: 0 }
    const nextFailCount = prevErr.failCount + 1
    const backoffMs = isPermErr
      ? Math.min(15 * 60_000, 120_000 * Math.pow(2, Math.min(3, nextFailCount - 1)))
      : (nextFailCount >= 3 ? Math.min(5 * 60_000, 15_000 * Math.pow(2, nextFailCount - 3)) : 0)
    reviewErrorTrackByRoot.set(rootId, {
      failCount: nextFailCount,
      backoffUntil: backoffMs > 0 ? (Date.now() + backoffMs) : 0,
    })
    if (reviewErrorTrackByRoot.size > 128) {
      const oldestErrKey = reviewErrorTrackByRoot.keys().next().value
      if (oldestErrKey && oldestErrKey !== rootId) reviewErrorTrackByRoot.delete(oldestErrKey)
    }
    if (interventionChannel) {
      if (typeof deps.appendBoardLog === 'function' && rootId !== 'global') {
        deps.appendBoardLog(rootId, `⚠️ 强介入后台复盘异常（${clamp(errTag, 100)}）${backoffMs > 0 ? `，已进入退避 ${Math.round(backoffMs / 1000)}s` : '，准备自动重试/兜底检查'}`, 'chief')
      }
      if (!force && abnormalTrigger !== 'review_retry' && backoffMs === 0) {
        scheduleChiefTurnReview(deps, { agent, sessionId: sid, turn, abnormalTrigger: 'review_retry', delayOverrideMs: 5_000 })
      }
      const permCheck = normalizePermissionMode(effCfgBefore.permissionMode, {
        requireAck: true,
        hasChiefRiskAck: hasValidChiefRiskAck(wsBefore),
      })
      const openTasksForFb = tasks.filter(t => t && t.status !== 'done')
      const allOpenTasksBlockedForFb = openTasksForFb.length > 0 && openTasksForFb.every(t => t.status === 'blocked')
      const cursorBlockedForFb = Boolean(board && board.cursor && String(board.cursor.blocked || '').trim())
      const canZeroLlmFallback = permCheck === 'chief'
        && hasValidChiefRiskAck(wsBefore)
        && !(identity && identity.isChild)
        && !allOpenTasksBlockedForFb
        && !cursorBlockedForFb
        && !HIGH_RISK_FALLBACK_RE.test(digest.lastAssistantText || '')
      const fallbackCue = canZeroLlmFallback ? detectPrematurePromiseText(digest.lastAssistantText || '') : ''
      if (fallbackCue && lastFallbackStampByRoot.get(rootId) !== digest.stamp) {
        const stFb = loadChiefState()
        const cfgFb = resolveWorkspaceConfig(stFb, rootId)
        const epochFb = Math.max(1, Number(ensureWorkspace(stFb, rootId).controlEpoch) || 1)
        if (cfgFb.stopped || epochFb !== startEpoch) {
          return { ok: false, skipped: 'epoch-or-stopped-fallback' }
        }
        lastFallbackStampByRoot.set(rootId, digest.stamp)
        const fbMsg = `【⚡ 助手零模型兜底续推】后台复盘模型暂时波动（${clamp(errTag, 60)}），但我检测到你刚才以口头预告下一步（「${fallbackCue}」）直接停在空闲态，且无高危风险提示。请立即调用工具落实该步并验证结果。`
        const fbDeliv = await deliverCrossMessage(deps, {
          fromSession: rootId,
          fromLabel: 'DSH 助手 (强介入安全兜底)',
          target: 'lead',
          subject: '口头预告停摆 · 安全兜底推进',
          text: fbMsg,
          mode: 'followup',
          envelopeKind: 'execution_request',
        }).catch(() => null)
        if (fbDeliv && fbDeliv.ok && fbDeliv.deliveredPhysical !== false) {
          mutateChiefState((s) => {
            const ws = ensureWorkspace(s, rootId)
            ws.chat.push({
              id: nextId('chat'),
              role: 'chief',
              kind: 'receipt',
              text: `- 【⚡ 强介入兜底推进】复盘模型暂不可用，已针对口头预告停摆（「${fallbackCue}」）触发安全兜底唤醒 \`@lead\`。`,
              actions: ['⚡ 兜底续推'],
              at: Date.now(),
            })
            if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
          })
          return { ok: true, fallbackIntervened: true, reason: errTag }
        }
      }
    }
    return !res.ok ? { ok: false, error: res.error } : { ok: false, error: 'non-json-review' }
  }

  if (!force && res && res.ok && parsed) {
    reviewErrorTrackByRoot.delete(rootId)
  } else if (force && res && res.ok && parsed) {
    reviewErrorTrackByRoot.delete(rootId)
  }
  const stateAfterLlm = loadChiefState()
  const cfgNow = resolveWorkspaceConfig(stateAfterLlm, rootId)
  const wsNowPerm = ensureWorkspace(stateAfterLlm, rootId)
  const epochNowLlm = Math.max(1, Number(wsNowPerm.controlEpoch) || 1)
  if (cfgNow.stopped || epochNowLlm !== startEpoch) {
    return { ok: false, skipped: 'epoch-or-stopped-after-llm' }
  }
  const hasAckNow = hasValidChiefRiskAck(wsNowPerm)
  const permNow = normalizePermissionMode(cfgNow.permissionMode, { requireAck: true, hasChiefRiskAck: hasAckNow })
  const permRankNow = permissionRank(permNow)
  const autoPilot = Boolean(cfgNow.runMode === 'managed' && !cfgNow.stopped)
  const chatterModeNow = normalizeChatterMode(cfgNow.chatterMode)
  const rawSuggestions = (Array.isArray(parsed.suggestions) ? parsed.suggestions : [])
    .map(raw => normalizeSuggestion({ ...raw, fromAgent: raw?.fromAgent || speaker }))
    .filter(Boolean)
    .filter(sug => !(chatterModeNow === 'silent' && sug.kind === 'advice'))
    .map(sug => (chatterModeNow === 'silent' && sug.kind !== 'support_request' ? { ...sug, popup: false } : sug))
    .slice(0, chatterModeNow === 'chatty' ? 2 : 1)

  // Stale plan check & auto-reconcile (L1+ only; L0 Advisor is strictly read-only)
  const isStalePlan = Boolean(parsed.planAssessment && parsed.planAssessment.stale)
  const parsedBoardOps = Array.isArray(parsed.boardOps) ? parsed.boardOps.slice() : []
  if (permRankNow >= 1 && isStalePlan && !parsedBoardOps.some(op => op && (op.op === 'plan.resetForGoal' || op.op === 'plan.set'))) {
    parsedBoardOps.unshift({ op: 'plan.resetForGoal' })
  }
  const executedOps = permRankNow >= 1 && parsedBoardOps.length > 0 && deps.runAction
    ? (() => {
        updateChiefActiveWork(rootId, reviewWorkId, { tone: 'tasks', tab: 'tasks', label: '助手正在自动同步看板与计划中...' })
        return applyBoardOps(deps, rootId, parsedBoardOps, { forceSessionOnly: autoPilot })
      })()
    : []

  const unmetMustDo = Array.isArray(parsed.unmetMustDo)
    ? parsed.unmetMustDo.map(x => clamp(String(x || '').trim(), 140)).filter(Boolean).slice(0, 6)
    : []
  const openTasks = tasks.filter(t => t && t.status !== 'done')
  const allOpenTasksBlocked = openTasks.length > 0 && openTasks.every(t => t.status === 'blocked')
  const cursorBlockedText = String((board && board.cursor && board.cursor.blocked) || '').trim()
  const lastAsstText = String(digest.lastAssistantText || '')
  const prematureCue = !(identity && identity.isChild)
    ? detectPrematurePromiseText(lastAsstText)
    : ''
  const assistantExplainsHardBlocker = isWaitingExternalInputText(lastAsstText)
    || /(?:硬阻塞|外部阻塞|外部依赖|已(?:正式)?标\s*blocked|等用户拍板|缺\s*SSH|缺云机接入|无法单方面|等待用户)/i.test(lastAsstText)
  const unmetAllExternalBlocked = unmetMustDo.length > 0
    && unmetMustDo.every(u => /(?:缺[^\n，,]{0,16}(?:接入|凭证|SSH|授权|密钥|权限)|无法执行|待验收后|须待验收|需验收后|等用户|待用户拍板|硬阻塞)/i.test(u))
  const hazardInfo = detectEmergencyHazardFallback({
    parsed,
    digestText: digest.text,
    bounds,
    isInterventionActive: Boolean(tactical.intervention || autoPilot),
  })
  const hasObjectiveTarget = Boolean(board && String(board.objective || '').trim())
  const evalGoalCompletion = isGoalMode || (Boolean(tactical.intervention) && hasObjectiveTarget)
  const isGoalAchieved = !hazardInfo.triggered
    && evalGoalCompletion
    && String(parsed.goalStatus || '') === 'achieved'
    && unmetMustDo.length === 0
  const isExternalHardBlocker = !hazardInfo.triggered
    && !isGoalAchieved
    && (
      String(parsed.goalStatus || '') === 'blocked'
      || ((allOpenTasksBlocked || Boolean(cursorBlockedText)) && (assistantExplainsHardBlocker || unmetAllExternalBlocked) && !prematureCue)
    )
  let goalProposalCreated = false
  if (permRankNow >= 1 && isGoalAchieved && deps.runAction && hasObjectiveTarget) {
    const existingApproval = board && board.goalApproval
    const alreadyPendingSame = existingApproval
      && existingApproval.status === 'pending'
      && existingApproval.objective === board.objective
    if (!alreadyPendingSame) {
      const propRes = deps.runAction({
        action: 'goal.proposeApproval',
        objective: board.objective || '',
        summary: cleanMultiline(parsed.goalSummary || '核心目标及必做事项验证均已完成，建议结项。', 320),
        evidence: cleanMultiline(parsed.goalEvidence || '', 420),
        session: rootId,
        by: 'DSH 助手',
      })
      goalProposalCreated = Boolean(propRes && propRes.ok)
    }
  }

  let circuitTripped = false
  let circuitReason = ''
  let blockerPaused = false
  let blockerPauseReason = ''
  let hazardStopped = false
  let hazardAlertCreated = null
  let interventionMessage = ''
  let interventionForApproval = ''
  let interventionDedupeKey = ''
  const autoRelays = []
  const relaysForApproval = []
  const autoBoundUpdates = []
  let shouldAutoOrganizeSession = false
  let chatterPosted = false

  const validatedArchivePin = validateDesktopArchivePin(parsed.desktopArchivePin, archiveCandidates, {
    autoPilot,
    hazardStopped: Boolean(hazardInfo && hazardInfo.triggered),
  })
  let desktopArchiveSuggestionQueued = false
  let desktopArchiveApprovalQueued = false
  let desktopArchivePinned = null

  const hasRunningChild = realPeers.some(p => p.kind === 'subagent' && p.status === 'running')

  const isInternalRelayTarget = (targetRaw) => {
    const tq = String(targetRaw || '').trim().replace(/^@/, '')
    if (!tq) return false
    const lower = tq.toLowerCase()
    if (['lead', 'main', '主对话', '主代理'].includes(lower)) return true
    return realPeers.some(p =>
      p.kind !== 'peer-session'
      && p.kind !== 'session'
      && (p.key === tq || p.handle === tq || p.id === tq || p.name === tq)
    )
  }

  const orthogonalSplit = splitMemoryAndArchiveChanges(parsed.memoryChanges, parsed.sessionArchives)

  mutateChiefState((s) => {
    const ws = ensureWorkspace(s, rootId)
    const rws = ensureMissionWorkspace(s, rootId)
    ws.reviewCursors[cursorKey] = digest.stamp
    if (autoPilot) {
      ws.runtimeGuard.autoPilotHadTurn = true
    }
    if (permRankNow >= 1) {
      const activeCluster = getLinkedCluster(s, rootId)
      applyFactChanges(rws, numberedFacts, orthogonalSplit.memoryChanges, speaker, {
        originRootId: resolveMissionKey(rootId),
        peerRootIds: activeCluster.filter(id => id !== rootId),
      })

      // Goal achieved: create user approval suggestion pill (NEVER exit goal mode automatically!)
      if (isGoalAchieved) {
        const goalSig = crypto
          .createHash('sha1')
          .update(String((board && board.objective) || '') + '|' + String(parsed.goalEvidence || parsed.goalSummary || ''))
          .digest('hex')
          .slice(0, 12)
        const hasPendingGoalSug = ws.suggestions.some(
          sug => sug.status === 'pending' && sug.kind === 'goal_approval',
        )
        if (!hasPendingGoalSug) {
          const goalSug = normalizeSuggestion({
            kind: 'goal_approval',
            fromAgent: '🎯 目标督导助手',
            title: '🎯 核心目标与必做事项已达成，请示批准结项',
            reason: cleanMultiline(parsed.goalSummary || '主对话已完成当前设定核心目标及全部必做事项，请批示是否结束督导。', 220),
            evidence: cleanMultiline(parsed.goalEvidence || '', 480),
            target: 'board',
            targetLabel: '目标结项',
            mode: 'silent',
            draftText: cleanMultiline(parsed.goalSummary || '批准结项并退出督导模式', 400),
          })
          if (goalSug) ws.suggestions.push(goalSug)
        }
        if (ws.runtimeGuard.lastGoalAchievedSig !== goalSig) {
          ws.runtimeGuard.lastGoalAchievedSig = goalSig
          rws.chat.push({
            id: nextId('chat'),
            role: 'chief',
            text: `- 【🎯 核心目标已达成 · 停止继续推送】${cleanMultiline(parsed.goalSummary || '核心目标与必做事项均已完成并核验通过。', 260)}`,
            actions: ['目标达成收口'],
            at: Date.now(),
          })
          if (rws.chat.length > CHAT_CAP) rws.chat = rws.chat.slice(-CHAT_CAP)
        }
      }

      const useOneStopRunnerNow = Boolean(permNow === 'chief' && hasAckNow && tactical.intervention)
      for (const sug of rawSuggestions) {
        if (sug.kind !== 'support_request' && !useOneStopRunnerNow && sug.kind === 'bound') {
          const colList = Array.isArray(bounds[sug.boundField]) ? bounds[sug.boundField] : []
          if (colList.some(x => String(x).trim() === sug.draftText)) continue
          if (autoPilot && sug.draftText && sug.boundField === 'notes') {
            sug.pinGlobal = false
            sug.status = 'applied'
            autoBoundUpdates.push({ field: sug.boundField, item: sug.draftText })
            continue
          }
        }
        if (sug.kind !== 'support_request' && !useOneStopRunnerNow && autoPilot && sug.kind === 'relay' && sug.draftText && isInternalRelayTarget(sug.target)) {
          if (permNow === 'chief' && hasAckNow) {
            sug.status = 'applied'
            autoRelays.push(sug)
            continue
          } else if (permNow === 'strategist') {
            sug.status = 'applied'
            relaysForApproval.push(sug)
            continue
          }
        }
        const dup = ws.suggestions.some(
          existing => existing.status === 'pending'
            && existing.kind === sug.kind
            && (sug.kind === 'bound'
              ? existing.draftText === sug.draftText
              : (sug.kind === 'advice' || sug.kind === 'support_request'
                ? (existing.title === sug.title && existing.draftText === sug.draftText)
                : (existing.target === sug.target && existing.title === sug.title))),
        )
        if (!dup) {
          const pending = ws.suggestions.filter(item => item.status === 'pending')
          if (pending.length >= 5) {
            const victim = pending.find(item => item.kind !== 'bound' && item.kind !== 'goal_approval' && item.kind !== 'advice' && item.kind !== 'support_request') || pending[0]
            victim.status = 'dismissed'
          }
          ws.suggestions.push(sug)
        }
      }

      if (autoPilot && permRankNow >= 1 && rootId && rootId !== 'global') {
        const lastOrgAt = Number(ws.runtimeGuard.lastAutoArchiveOrgAt || 0)
        if (!lastOrgAt || Date.now() - lastOrgAt > 60_000) {
          shouldAutoOrganizeSession = true
        }
      }
    } else {
      for (const sug of rawSuggestions) {
        if (!sug || (sug.kind !== 'support_request' && sug.kind !== 'advice')) continue
        const dup = ws.suggestions.some(
          existing => existing.status === 'pending'
            && existing.kind === sug.kind
            && existing.title === sug.title
            && (sug.kind !== 'advice' || existing.draftText === sug.draftText),
        )
        if (!dup) {
          const pending = ws.suggestions.filter(item => item.status === 'pending')
          if (pending.length >= 5) {
            const victim = pending.find(item => item.kind !== 'bound' && item.kind !== 'goal_approval' && item.kind !== 'advice' && item.kind !== 'support_request') || pending[0]
            victim.status = 'dismissed'
          }
          ws.suggestions.push(sug)
          if (sug.kind === 'support_request') {
            pushAlertEventToWs(ws, {
              kind: 'pending_approval',
              level: 'warn',
              title: `🧰 ${clamp(sug.title, 60)}`,
              body: clamp(sug.reason || sug.draftText || '主对话请求你补充资源、确认授权或放行规则', 160),
              dedupeKey: `suprev:${rootId}:${sug.id}`,
            })
          }
        }
      }
    }

    if (validatedArchivePin && (permNow === 'advisor' || permNow === 'assistant')) {
      const archSug = normalizeSuggestion({
        kind: 'archive_op',
        fromAgent: '🗂️ 档案调度助手',
        title: `📌 建议将《${clamp(validatedArchivePin.title, 28)}》摆上认知桌面`,
        reason: validatedArchivePin.reason,
        target: 'desktop',
        targetLabel: clamp(validatedArchivePin.title, 28),
        mode: 'silent',
        draftText: `摆上桌面 《${validatedArchivePin.title}》`,
        archiveSpec: {
          op: 'pin_to_desktop',
          vaultScope: validatedArchivePin.vaultScope,
          id: validatedArchivePin.id,
          title: validatedArchivePin.title,
          instruction: validatedArchivePin.reason,
        },
      })
      const dupArch = archSug && ws.suggestions.some(
        existing => existing.status === 'pending'
          && existing.kind === 'archive_op'
          && existing.archiveSpec
          && existing.archiveSpec.id === validatedArchivePin.id
          && (existing.archiveSpec.vaultScope || 'session') === validatedArchivePin.vaultScope,
      )
      if (archSug && !dupArch) {
        const pending = ws.suggestions.filter(item => item.status === 'pending')
        if (pending.length >= 5) {
          const victim = pending.find(item => item.kind !== 'bound' && item.kind !== 'goal_approval' && item.kind !== 'advice') || pending[0]
          victim.status = 'dismissed'
        }
        ws.suggestions.push(archSug)
        desktopArchiveSuggestionQueued = true
      }
    }

    if (chatterModeNow === 'chatty' && !(hazardInfo && hazardInfo.triggered) && !(tactical.intervention && isExternalHardBlocker)) {
      const cleanChatter = cleanMultiline(stripModelControlMarkup(stripToolCallMarkup(String(parsed.chatterReply || ''))), 360)
      const lastChatter = [...rws.chat].reverse().find(c => c && c.kind === 'chatter')
      if (cleanChatter && (!lastChatter || lastChatter.text !== cleanChatter)) {
        rws.chat.push({
          id: nextId('chat'),
          role: 'chief',
          kind: 'chatter',
          ...(res.thinkingEffort ? { thinkingEffort: res.thinkingEffort } : {}),
          ...(res.thinkingEffortMode ? { thinkingEffortMode: res.thinkingEffortMode } : {}),
          text: cleanChatter,
          actions: [],
          at: Date.now(),
        })
        if (rws.chat.length > CHAT_CAP) rws.chat = rws.chat.slice(-CHAT_CAP)
        chatterPosted = true
      }
    }

    // 0) Emergency hazard / boundary-collision gate takes highest priority under Strong Intervention
    if (hazardInfo.triggered && (tactical.intervention || autoPilot)) {
      hazardStopped = true
      circuitTripped = true
      circuitReason = hazardInfo.reason || hazardInfo.title
      if (!ws.config || typeof ws.config !== 'object') ws.config = resolveWorkspaceConfig(s, rootId)
      ws.config.tacticalModes = {
        ...normalizeTacticalModes(ws.config.tacticalModes),
        intervention: false,
      }
      if (rootId === 'global' && s.config && typeof s.config === 'object') {
        s.config.tacticalModes = {
          ...normalizeTacticalModes(s.config.tacticalModes),
          intervention: false,
        }
      }
      hazardAlertCreated = {
        id: nextId('hazard'),
        category: hazardInfo.category || 'irreversible_risk',
        title: hazardInfo.title || '高危操作急停 · 已停止推进',
        reason: hazardInfo.reason || '继续推进可能造成不可逆损失或必然撞穿工作边界，已立即停止强介入。',
        objective: clamp((board && board.objective) || '', 300),
        at: Date.now(),
      }
      const cleanHazReason = cleanMultiline(stripModelControlMarkup(stripToolCallMarkup(hazardAlertCreated.reason || '')), 360) || hazardAlertCreated.reason
      hazardAlertCreated.reason = cleanHazReason
      ws.runtimeGuard.hazardAlert = hazardAlertCreated
      ws.runtimeGuard.circuitBroken = true
      ws.runtimeGuard.circuitKind = 'hazard'
      ws.runtimeGuard.circuitReason = cleanHazReason
      ws.runtimeGuard.circuitDetail = cleanHazReason
      ws.runtimeGuard.interventionTurns = 0
      ws.runtimeGuard.unchangedCount = 0
      interventionMessage = ''
      rws.chat.push({
        id: nextId('chat'),
        role: 'chief',
        text: `- 【🚨 高危操作急停 · 强介入已停】${hazardAlertCreated.title}\n  理由：${hazardAlertCreated.reason}`,
        actions: ['高危操作急停'],
        at: Date.now(),
      })
      if (rws.chat.length > CHAT_CAP) rws.chat = rws.chat.slice(-CHAT_CAP)
      pushAuditToWs(ws, { mode: permNow, stage: 'safety_guard', decision: 'hazard_stop', operation: '高危操作急停', target: 'lead', reason: hazardAlertCreated.reason, outcome: 'blocked', by: 'chief' }, rootId)
      pushAlertEventToWs(ws, {
        kind: 'hazard_halt',
        level: 'danger',
        title: hazardAlertCreated.title,
        body: hazardAlertCreated.reason,
        dedupeKey: 'haz:' + hazardAlertCreated.id,
        at: hazardAlertCreated.at || Date.now(),
      })
    } else if (tactical.intervention && isExternalHardBlocker) {
      blockerPaused = true
      blockerPauseReason = cleanMultiline(
        stripModelControlMarkup(stripToolCallMarkup(
          parsed.goalMissing
          || cursorBlockedText
          || (unmetMustDo.length ? '外部硬阻塞待用户拍板：' + unmetMustDo.join('；') : '')
          || '任务处于外部硬阻塞状态，需用户提供凭证、权限或拍板后再继续。',
        )),
        420,
      )
      if (!ws.config || typeof ws.config !== 'object') ws.config = resolveWorkspaceConfig(s, rootId)
      ws.config.tacticalModes = {
        ...normalizeTacticalModes(ws.config.tacticalModes),
        intervention: false,
      }
      if (rootId === 'global' && s.config && typeof s.config === 'object') {
        s.config.tacticalModes = {
          ...normalizeTacticalModes(s.config.tacticalModes),
          intervention: false,
        }
      }
      ws.runtimeGuard.circuitBroken = true
      ws.runtimeGuard.circuitKind = 'blocker'
      ws.runtimeGuard.circuitReason = '需要你确认或补充条件后再继续推进'
      ws.runtimeGuard.circuitDetail = clamp(blockerPauseReason || '', 360)
      ws.runtimeGuard.interventionTurns = 0
      ws.runtimeGuard.unchangedCount = 0
      interventionMessage = ''
      rws.chat.push({
        id: nextId('chat'),
        role: 'chief',
        text: `- 【⏸️ 外部硬阻塞 · 强介入已暂停待您拍板】\n  原因：${blockerPauseReason}`,
        actions: ['硬阻塞暂停', '待用户拍板'],
        at: Date.now(),
      })
      if (rws.chat.length > CHAT_CAP) rws.chat = rws.chat.slice(-CHAT_CAP)
      pushAuditToWs(ws, { mode: permNow, stage: 'safety_guard', decision: 'blocker_pause', operation: '外部硬阻塞暂停强介入', target: 'lead', reason: blockerPauseReason, outcome: 'paused', by: 'chief' }, rootId)
      pushAlertEventToWs(ws, {
        kind: 'blocker_halt',
        level: 'warn',
        title: '外部硬阻塞 · 强介入已暂停待您拍板',
        body: blockerPauseReason,
        dedupeKey: `blk:${rootId}:${Math.floor(Date.now() / 15_000)}`,
        at: Date.now(),
      })
    } else {
      // Intervention Supervisor follow-up + Circuit Breaker (differentiated across L0 / L1 / L2 / L3)
      const unmetMustDoFallback = unmetMustDo.length > 0
        ? '当前尚有以下【必做事项】未确认交付或缺少验证证据，请逐项补齐并交卷：\n' + unmetMustDo.map((u, idx) => `${idx + 1}. ${u}`).join('\n')
        : ''
      const goalMissingFallback = cleanMultiline(parsed.goalMissing || '', 420)
        ? `对照锁定核心目标尚有未闭环缺口：${cleanMultiline(parsed.goalMissing, 360)}。请基于当前进展立刻调用工具补齐并提交验证结果。`
        : ''
      const prematureFallback = prematureCue && !hasRunningChild
        ? `检测到你刚才以口头预告下一步（「${prematureCue}」）直接结束了回合，但核心目标仍未收口。请立即调用工具把该步实际执行到位并验证输出。`
        : ''
      const candidateIntervention = parsed.interventionText
        || unmetMustDoFallback
        || goalMissingFallback
        || prematureFallback
        || (parsed.nextActionForLead && (parsed.shouldIntervene || parsed.goalStatus === 'in_progress') ? parsed.nextActionForLead : '')
      const wantsIntervene = String(parsed.goalStatus || '') !== 'blocked' && Boolean(
        parsed.shouldIntervene
        || unmetMustDo.length > 0
        || (parsed.goalStatus === 'in_progress' && (
          Boolean(parsed.interventionText)
          || Boolean(parsed.nextActionForLead)
          || Boolean(parsed.goalMissing)
          || Boolean(prematureCue && !hasRunningChild)
        ))
      )
      if (!isGoalAchieved && tactical.intervention && wantsIntervene && candidateIntervention) {
        const sig = crypto
          .createHash('sha1')
          .update(JSON.stringify({
            objective: (board && board.objective) || '',
            goalStatus: parsed.goalStatus || '',
            donePlanCount: planSteps.filter(p => p && p.done).length,
            totalPlanCount: planSteps.length,
            doneTaskCount: tasks.filter(t => t && t.status === 'done').length,
            blockedTaskCount: tasks.filter(t => t && t.status === 'blocked').length,
            cursorBlocked: clamp(cursorBlockedText, 80),
            unmetCount: unmetMustDo.length,
            latestActionToolSig: digest.latestActionToolSig || '',
          }))
          .digest('hex')
          .slice(0, 12)

        const prevSig = ws.runtimeGuard.lastDigestHash
        const nextUnchanged = prevSig === sig ? (ws.runtimeGuard.unchangedCount + 1) : 1
        const nextTurns = ws.runtimeGuard.interventionTurns + 1
        const isUnlimitedTurns = tactical.maxInterventionTurns === 0
        const maxTurns = isUnlimitedTurns ? Infinity : Math.max(1, Number(tactical.maxInterventionTurns) || 10)
        const unchangedLimit = (allOpenTasksBlocked || Boolean(cursorBlockedText))
          ? 2
          : (isUnlimitedTurns ? 4 : 3)

        if ((!isUnlimitedTurns && nextTurns > maxTurns) || nextUnchanged >= unchangedLimit) {
          circuitTripped = true
          circuitReason = !isUnlimitedTurns && nextTurns > maxTurns
            ? `接管督导连续介入已达上限 (${maxTurns} 轮)，触发安全熔断，已自动退回人工监督。`
            : `连续 ${unchangedLimit} 轮检测进展无实质变化，触发死循环熔断，已自动关闭接管督导并交还用户控制。`
          if (!ws.config || typeof ws.config !== 'object') ws.config = resolveWorkspaceConfig(s, rootId)
          ws.config.tacticalModes = {
            ...normalizeTacticalModes(ws.config.tacticalModes),
            intervention: false,
          }
          if (rootId === 'global' && s.config && typeof s.config === 'object') {
            s.config.tacticalModes = {
              ...normalizeTacticalModes(s.config.tacticalModes),
              intervention: false,
            }
          }
          ws.runtimeGuard.circuitBroken = true
          ws.runtimeGuard.circuitKind = 'circuit'
          ws.runtimeGuard.circuitReason = circuitReason
          ws.runtimeGuard.circuitDetail = clamp(circuitReason || '', 360)
          ws.runtimeGuard.interventionTurns = 0
          ws.runtimeGuard.unchangedCount = 0
          rws.chat.push({
            id: nextId('chat'),
            role: 'chief',
            text: `- 【⚠️ 安全熔断】${circuitReason}`,
            actions: ['熔断停机'],
            at: Date.now(),
          })
          if (rws.chat.length > CHAT_CAP) rws.chat = rws.chat.slice(-CHAT_CAP)
        } else {
          ws.runtimeGuard.lastDigestHash = sig
          ws.runtimeGuard.unchangedCount = nextUnchanged
          ws.runtimeGuard.interventionTurns = nextTurns
          ws.runtimeGuard.circuitBroken = false
          ws.runtimeGuard.circuitReason = ''
          ws.runtimeGuard.circuitKind = ''
          ws.runtimeGuard.circuitDetail = ''
          const cleanBody = cleanMultiline(candidateIntervention, tactical.conciseBrief ? 420 : 1200)

          if (permRankNow === 0) {
            // L0 Advisor: strict read-only inspection brief in panel chat only (never touches board or @lead)
            if (prevSig !== sig || nextTurns === 1) {
              rws.chat.push({
                id: nextId('chat'),
                role: 'chief',
                text: `- 【👁 L0 顾问只读督导巡检】目标核验状态：\`${parsed.goalStatus || 'in_progress'}\`\n- 【诊断与建议】${clamp(cleanBody, 280)}`,
                actions: ['L0 只读巡检', '建议不下发'],
                at: Date.now(),
              })
              if (rws.chat.length > CHAT_CAP) rws.chat = rws.chat.slice(-CHAT_CAP)
            }
            pushAuditToWs(ws, { mode: permNow, stage: 'permission_gate', decision: 'readonly_inspection', operation: '强介入只读巡检', target: 'chief_panel', reason: clamp(cleanBody, 120), outcome: 'ok', by: 'chief' }, rootId)
          } else if (permRankNow === 1) {
            // L1 Assistant: manages internal Chief board/facts/suggestions only; does NOT inject into @lead
            const sug = normalizeSuggestion({
              kind: 'advice',
              fromAgent: '🗂 L1 助手督导建议',
              title: 'L1 强介入建议（等待拍板，未自动递给主对话）',
              reason: clamp(parsed.goalMissing || 'L1 助手模式不接管主代理工作流，您可一键采纳递交主对话。', 200),
              target: 'lead',
              targetLabel: '主对话',
              mode: 'followup',
              draftText: cleanBody,
              popup: false,
            })
            if (sug) ws.suggestions.push(sug)
            rws.chat.push({
              id: nextId('chat'),
              role: 'chief',
              text: `- 【🗂 L1 助手督导建议】已整理本轮看板进展，并生成待采纳推进建议（L1 不自动插话主对话）：\n${clamp(cleanBody, 260)}`,
              actions: ['L1 内务自治', '转人工采纳'],
              at: Date.now(),
            })
            if (rws.chat.length > CHAT_CAP) rws.chat = rws.chat.slice(-CHAT_CAP)
            pushAuditToWs(ws, { mode: permNow, stage: 'permission_gate', decision: 'suggested_only', operation: '强介入转建议卡', target: 'lead', reason: clamp(cleanBody, 120), outcome: 'ok', by: 'chief' }, rootId)
          } else if (permRankNow === 2) {
            // L2 Strategist: requires explicit user approval popup before sending followup into @lead!
            interventionForApproval = cleanBody
            interventionDedupeKey = `intv:${rootId}:${digest.stamp}:${sig}`
            pushAuditToWs(ws, { mode: permNow, stage: 'permission_gate', decision: 'pending_approval', operation: '强介入督导主对话', target: 'lead', reason: clamp(cleanBody, 120), outcome: 'pending', by: 'chief' }, rootId)
          } else {
            // L3 Chief of Staff (ack verified): full autonomous intervention
            interventionMessage = cleanBody
            pushAuditToWs(ws, { mode: permNow, stage: 'executor', decision: 'executed', operation: '强介入自动督导推进', target: 'lead', reason: clamp(cleanBody, 120), outcome: 'ok', by: 'chief' }, rootId)
          }
        }
      }
    }
  })

  if ((hazardStopped || blockerPaused) && deps && typeof deps.cancelAutoContinue === 'function') {
    const cancelReason = hazardStopped ? 'hazard-stop' : 'blocker-pause'
    try { deps.cancelAutoContinue(sid, cancelReason) } catch {}
    if (rootId && rootId !== sid) {
      try { deps.cancelAutoContinue(rootId, cancelReason) } catch {}
    }
  }

  let smartCompacted = false
  let interventionDeliveredFailed = false
  let staleInterventionSkipped = ''
  let dreamRoamRes = null
  let oneStopReport = null
  ;({
    smartCompacted,
    interventionDeliveredFailed,
    staleInterventionSkipped,
    dreamRoamRes,
    oneStopReport,
    interventionMessage,
    desktopArchiveApprovalQueued,
    desktopArchivePinned,
  } = await applyReviewCompactAndDispatches({
    deps,
    agent,
    turn,
    sid,
    rootId,
    tactical,
    hasAbnormal,
    board,
    smartCoManaged,
    digest,
    now,
    liveUsage,
    reviewWorkId,
    bounds,
    planSteps,
    tasks,
    res,
    parsed,
    hasAckNow,
    permNow,
    permRankNow,
    autoPilot,
    executedOps,
    prematureCue,
    hazardInfo,
    isGoalAchieved,
    blockerPaused,
    blockerPauseReason,
    hazardStopped,
    hazardAlertCreated,
    interventionMessage,
    interventionForApproval,
    interventionDedupeKey,
    autoRelays,
    relaysForApproval,
    autoBoundUpdates,
    shouldAutoOrganizeSession,
    validatedArchivePin,
    desktopArchiveApprovalQueued,
    desktopArchivePinned,
    hasRunningChild,
    orthogonalSplit,
    force,
  }))


  let autoPilotStopRes = null
  if (autoPilot && !interventionMessage && autoRelays.length === 0 && !circuitTripped) {
    autoPilotStopRes = await checkAndStopIdleAutoPilot(deps, rootId, {
      allowStartupGrace: false,
      goalAchievedFastStop: Boolean(isGoalAchieved),
      directory,
      fromViewCheck: false,
    }).catch(() => null)
  }

  return {
    ok: true,
    permissionMode: permNow,
    executedOps,
    isStalePlan,
    unmetMustDo,
    goalAchieved: isGoalAchieved,
    goalProposalCreated,
    hazardStopped,
    blockerPaused,
    blockerPauseReason,
    staleInterventionSkipped,
    ...(hazardAlertCreated ? { hazardAlert: hazardAlertCreated } : {}),
    intervened: Boolean(interventionMessage && !interventionDeliveredFailed),
    queuedInterventionApproval: Boolean(interventionForApproval),
    smartCompacted,
    circuitTripped,
    circuitReason,
    ...(res.thinkingEffort ? { thinkingEffort: res.thinkingEffort } : {}),
    ...(res.thinkingEffortMode ? { thinkingEffortMode: res.thinkingEffortMode } : {}),
    ...(dreamRoamRes ? { dreamRoam: dreamRoamRes } : {}),
    ...(oneStopReport ? { oneStopReport } : {}),
    ...(desktopArchivePinned ? { desktopArchivePinned } : {}),
    ...(desktopArchiveApprovalQueued ? { desktopArchiveApprovalQueued } : {}),
    ...(desktopArchiveSuggestionQueued ? { desktopArchiveSuggestionQueued } : {}),
    ...(chatterPosted ? { chatterPosted: true } : {}),
    ...(autoPilotStopRes ? { autoPilotStopped: Boolean(autoPilotStopRes.stopped) } : {}),
  }
  } finally {
    inFlightReviews.delete(rootId)
    if (reviewWorkId) endChiefActiveWork(rootId, reviewWorkId)
  }
}

/**
 * 5-Condition Idle Auto-Sleep Guard for Managed mode (`runMode === 'managed'`):
 * Auto-stands down `managed -> off` ONLY when ALL 5 conditions hold:
 *  (1) Idle timeout elapsed (or goal-achieved fast stand-down) AND 0 running session agents;
 *  (2) 0 `doing` tasks on board;
 *  (3) 0 pending approvals / elevations;
 *  (4) 0 pending/delivered open inquiries;
 *  (5) 0 pending review timers AND empty `recentlyUnpinnedWatch` queue.
 */
export async function checkAndStopIdleAutoPilot(deps, sessionId, opts = {}) {
  const sidRaw = String(sessionId || '').trim()
  const rootId = String(
    (deps && typeof deps.resolveRootSessionId === 'function' ? deps.resolveRootSessionId(sidRaw) : sidRaw) || sidRaw || '',
  ).trim()
  if (!rootId || rootId === 'global') {
    return { ok: true, stopped: false, reason: 'not-session' }
  }

  const stBefore = loadChiefState()
  const effBefore = resolveWorkspaceConfig(stBefore, rootId)
  const wsBefore = ensureWorkspace(stBefore, rootId)
  if (effBefore.stopped || effBefore.runMode !== 'managed') {
    return { ok: true, stopped: false, reason: 'not-managed' }
  }
  if (effBefore.tacticalModes && effBefore.tacticalModes.intervention && !opts.goalAchievedFastStop) {
    return { ok: true, stopped: false, reason: 'intervention-active' }
  }
  // Condition 5a: 0 pending review timers
  if (reviewTimers.has(rootId)) {
    return { ok: true, stopped: false, reason: 'review-pending' }
  }
  // Condition 3: 0 pending approvals / elevations (after expiring stale entries)
  const nowAprCheck = Date.now()
  const hasPendingApr = Array.isArray(wsBefore.pendingApprovals) && wsBefore.pendingApprovals.some(a => a && a.status === 'pending' && !(Number(a.expiresAt) > 0 && nowAprCheck > Number(a.expiresAt)))
  const hasPendingElev = Boolean(wsBefore.pendingElevation && wsBefore.pendingElevation.status === 'pending' && !(Number(wsBefore.pendingElevation.expiresAt) > 0 && nowAprCheck > Number(wsBefore.pendingElevation.expiresAt)))
  if (hasPendingApr || hasPendingElev) {
    return { ok: true, stopped: false, reason: 'pending-approvals' }
  }
  // Condition 4: 0 non-expired pending / delivered inquiries
  const nowInqCheck = Date.now()
  const hasOpenInq = Array.isArray(wsBefore.inquiries) && wsBefore.inquiries.some(
    q => q && (q.status === 'pending' || q.status === 'delivered') && !(q.expiresAt && nowInqCheck > q.expiresAt),
  )
  if (hasOpenInq) {
    return { ok: true, stopped: false, reason: 'pending-inquiries' }
  }
  // Condition 2: 0 doing tasks on board
  const board = deps && deps.boardForSession && deps.boardFileFor
    ? deps.boardForSession(deps.boardFileFor(rootId))
    : null
  const doingTasks = (board && Array.isArray(board.tasks) ? board.tasks : []).filter(t => t && t.status === 'doing')
  if (doingTasks.length > 0) {
    return { ok: true, stopped: false, reason: 'tasks-doing' }
  }
  // Condition 5b: empty `recentlyUnpinnedWatch` queue
  try {
    const sessOpt = archiveTargetForRoot(deps, rootId, { vaultScope: 'session' })
    const sStore = loadArchiveStore(sessOpt)
    if (Array.isArray(sStore.recentlyUnpinnedWatch) && sStore.recentlyUnpinnedWatch.length > 0) {
      return { ok: true, stopped: false, reason: 'unpinned-watch-pending' }
    }
  } catch {}

  const hasRunningInSession = (dirObj) => {
    try {
      if (deps && typeof deps.getAgentStatus === 'function' && deps.getAgentStatus(rootId) === 'running') {
        return true
      }
    } catch {}
    try {
      const agentsMap = deps && deps.runtime && typeof deps.runtime.get === 'function'
        ? deps.runtime.get('agents')
        : null
      if (agentsMap && typeof agentsMap[Symbol.iterator] === 'function') {
        for (const item of agentsMap) {
          const ag = Array.isArray(item) ? item[1] : item
          if (!ag || typeof ag !== 'object') continue
          const agSid = String(ag.id || '').trim()
          if (!agSid) continue
          const agRoot = (deps && typeof deps.resolveRootSessionId === 'function' ? deps.resolveRootSessionId(agSid, ag) : '') || agSid
          if (agRoot !== rootId) continue
          const agName = String(ag.name || ag.handle || '')
          if (/^mnemon-(?:review|run)/i.test(agName)) continue
          if (ag.status === 'running') return true
        }
      }
    } catch {}
    const targets = dirObj && Array.isArray(dirObj.targets) ? dirObj.targets : []
    for (const t of targets) {
      if (!t || t.kind === 'peer-session' || t.kind === 'session') continue
      if (t.rootId && t.rootId !== rootId) continue
      const tName = String(t.name || t.handle || '')
      if (/^mnemon-(?:review|run)/i.test(tName)) continue
      if (t.status === 'running') return true
    }
    return false
  }

  // Condition 1a: 0 running session agents
  const dirInitial = opts.directory || (deps ? await listPeerDirectory(deps, rootId) : { targets: [] })
  if (hasRunningInSession(dirInitial)) {
    return { ok: true, stopped: false, reason: 'agent-running' }
  }

  // Condition 1b: idle timeout elapsed (or explicit goal-achieved fast stand-down)
  const rg = (wsBefore.runtimeGuard && typeof wsBefore.runtimeGuard === 'object') ? wsBefore.runtimeGuard : {}
  const lastActivity = Math.max(Number(rg.lastActivityAt) || 0, Number(rg.autoPilotStartedAt) || 0)
  const idleTimeoutMs = Math.max(50, Number(effBefore.managedIdleTimeoutMs) || DEFAULT_MANAGED_IDLE_TIMEOUT_MS)
  if (!opts.goalAchievedFastStop) {
    if (opts.allowStartupGrace !== false) {
      const startedAt = Number(rg.autoPilotStartedAt || 0)
      const hadTurn = Boolean(rg.autoPilotHadTurn)
      if (!hadTurn && startedAt > 0 && Date.now() - startedAt < Math.min(15_000, idleTimeoutMs)) {
        return { ok: true, stopped: false, reason: 'startup-grace' }
      }
    }
    if (lastActivity > 0 && Date.now() - lastActivity < idleTimeoutMs) {
      return { ok: true, stopped: false, reason: 'idle-timeout-not-reached' }
    }
  }

  if (opts.currentFresh !== true && deps) {
    const preView = await getChiefView(deps, rootId, {
      regenerate: false,
      autoSummarize: false,
      _skipAutoPilotCheck: true,
    }).catch(() => null)
    const nar = preView && preView.narrative
    if (nar && nar.hasUnsummarizedChanges && !nar.fresh) {
      if (nar.summarizing) {
        return { ok: true, stopped: false, reason: 'summarizing' }
      }
      if (preView.models && preView.models.available && !summarizingLocks.has(rootId)) {
        await getChiefView(deps, rootId, {
          regenerate: true,
          autoSummarize: false,
          _skipAutoPilotCheck: true,
        }).catch(() => null)
      }
    }
  }

  if (reviewTimers.has(rootId)) {
    return { ok: true, stopped: false, reason: 'review-pending' }
  }
  const dirFinal = deps ? await listPeerDirectory(deps, rootId) : dirInitial
  if (hasRunningInSession(dirFinal)) {
    return { ok: true, stopped: false, reason: 'agent-running' }
  }

  let stoppedNow = false
  mutateChiefState((s) => {
    const ws = ensureWorkspace(s, rootId)
    const rws = ensureMissionWorkspace(s, rootId)
    const effNow = resolveWorkspaceConfig(s, rootId)
    if (effNow.stopped || effNow.runMode !== 'managed') return
    if (!ws.config || typeof ws.config !== 'object') ws.config = { ...effNow }
    ws.config.runMode = 'off'
    ws.config.paceMode = 'manual'
    ws.config.autoPilot = false
    ws.config.autoReview = false
    if (rootId === 'global' && s.config && (s.config.runMode === 'managed' || s.config.paceMode === 'auto')) {
      s.config.runMode = 'off'
      s.config.paceMode = 'manual'
      s.config.autoPilot = false
      s.config.autoReview = false
    }
    rws.chat.push({
      id: nextId('chat'),
      role: 'chief',
      kind: 'receipt',
      text: '- 【🤖→⏸ 托管自动休眠】连续闲置达阈值且在途任务、待批弹窗、在途问询与卷宗梳理均已清零，已自动将运行模式切换回「⏸ 关停」以节省 Token，随时可再次开启。',
      actions: ['托管自动休眠'],
      at: Date.now(),
    })
    if (rws.chat.length > CHAT_CAP) rws.chat = rws.chat.slice(-CHAT_CAP)
    pushAlertEventToWs(ws, {
      kind: 'managed_auto_sleep',
      level: 'success',
      title: '🌙 托管已自动休眠收工',
      body: '连续闲置达阈值且在途任务、待批弹窗与问询均已清零，已切回「⏸ 关停」。',
      dedupeKey: `sleep:${rootId}:${Math.floor(Date.now() / 15_000)}`,
    })
    stoppedNow = true
  })

  return { ok: true, stopped: stoppedNow, reason: stoppedNow ? 'idle-completed' : 'already-stopped' }
}

registerIdleAutoPilotHook(checkAndStopIdleAutoPilot)

