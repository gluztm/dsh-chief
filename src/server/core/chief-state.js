/**
 * chief-state.js — 助手全局持久化状态读写锁、集群协同与运行配置主控模块
 *
 * 【核心职责】
 *   1. 管理单例 `cachedState`、跨进程排他锁（`acquireStateLock` + `try...finally { release() }`）、
 *      `mtimeMs` 缓存失效及 `renameSync` 原子落盘。
 *   2. 管理工作区配置变更（`updateChiefConfig`）、审批/提权/账本入队、集群联通（`setPeerLink`）、
 *      跨会话部署（`deployChiefWorkspaceState`）、托管预算熔断及水泡结构锁（`setBubbleManualLock`）。
 *   3. Re-export `state-schema.js` 与 `state-media.js` 全部原对外契约，保持 `chief.js` 67 个导出零变化。
 */


import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { createHash } from 'node:crypto'
import { threadId } from 'node:worker_threads'
import { emitChiefLifecycleEvent } from './state-schema.js'
import {
  normalizeMemoryOrigin,
  normalizeMemorySlot,
  canOriginOverwrite,
  sanitizeOriginPin,
} from '../memory/memory-lifecycle.js'
import {
  resolveProjectKey,
  loadArchiveStore,
  loadGlobalVaultRaw,
  getChiefMountedGlobalForSession,
  getTakenOutGlobalForSession,
  collectSealedWatchSummary,
  getFlippedOutPrecipitatedForSession,
} from '../memory/archives.js'
import {
  DEFAULT_CHIEF_PERMISSION_MODE,
  CHIEF_PERMISSION_META,
  normalizePermissionMode,
  permissionRank,
  auditJsonlPath as safetyAuditJsonlPath,
  appendAuditJsonlRecord,
} from '../safety/index.js'
import {
  APPROVALS_CAP,
  AUDIT_LOG_CAP,
  TASK_LEDGER_CAP,
  DEFAULT_RESUME_TTL_MS,
  FACTS_CAP,
  FACT_TEXT_MAX,
  CHAT_CAP,
  MAIL_CAP,
  CHIEF_RUN_MODES,
  DEFAULT_MANAGED_IDLE_TIMEOUT_MS,
  LLM_LEDGER_RECENT_CAP,
  DEFAULT_MANAGED_BUDGET_MAX_CALLS,
  DEFAULT_MANAGED_BUDGET_MAX_TOKENS,
  CHIEF_SCENARIO_PRESETS,
  normalizeUiLang,
  normalizeManagedBudgetCalls,
  normalizeManagedBudgetTokens,
  classifyChiefLlmCategory,
  emptyLlmLedger,
  normalizeLlmLedger,
  summarizeLlmLedger,
  pushAlertEventToWs,
  normalizeRunMode,
  normalizeThinkingEffort,
  nextId,
  clamp,
  cleanMultiline,
  secretLike,
  containsChiefNameSecret,
  normalizeChiefName,
  computeApprovalPayloadHash,
  hasValidChiefRiskAck,
  normalizePendingApproval,
  normalizePendingElevation,
  normalizeTaskLedgerEntry,
  recoverTaskLedgerEntriesOnDiskLoad,
  normalizeAuditEntry,
  emptyWorkspace,
  normalizeFact,
  normalizeInquiryItem,
  normalizeMail,
  COMPACT_PCT_WARN_FLOOR,
  COMPACT_TOKEN_HARD_MIN,
  COMPACT_TOKEN_WARN_FLOOR,
  formatCompactTokenShort,
  parseCompactTokensInput,
  resolveWorkspaceConfig,
  isChiefSessionEnabled,
  isMissionRetiredSession,
  registerMissionIdResolver,
  registerMissionRetiredChecker,
  resolveMissionKey,
  normalizeTacticalModes,
  normalizeState,
  normalizeBubbleHarness,
  markTaskResumingActive,
  unmarkTaskResumingActive,
  SUGGESTIONS_CAP,
  MODEL_TIMEOUT_MS,
  CATALOG_TTL_MS,
  REVIEW_DELAY_MS,
  AUTO_SUMMARY_COOLDOWN_MS,
  SMART_REVIEW_COOLDOWN_MS,
  AUTO_REVIEW_COOLDOWN_MS,
  SUMMARY_MAX_TOKENS,
  SUMMARY_RETRY_MAX_TOKENS,
  CHIEF_UPDATE_SOURCE,
  CHIEF_RELAY_SOURCE,
  CHIEF_INQUIRY_SOURCE,
  CHIEF_EXEC_REQ_SOURCE,
  CHAT_OPPORTUNISTIC_SUMMARY_COOLDOWN_MS,
  CHIEF_THINKING_EFFORTS,
  ALERT_EVENTS_CAP,
  CHIEF_UI_LANGS,
  DEFAULT_FINAL_GATE_RESERVE_CALLS,
  isFinalGateReasonKind,
  normalizeAlertEvent,
  normalizeLockedModelEfforts,
  resolveAlignedModelEffort,
  normalizeSuggestion,
  COMPACT_THRESHOLD_MIN_PCT,
  COMPACT_THRESHOLD_MAX_PCT,
  shortAgentBriefName,
  stripCheckpointNoise,
  isInternalCheckpointNoise,
  extractJsonObject,
  beginChiefActiveWork,
  updateChiefActiveWork,
  endChiefActiveWork,
  getChiefActiveWork,
  OFFICIAL_HARNESS_CATALOG,
  stripModelControlMarkup,
  ADVISOR_MODEL_NONE,
  ADVISOR_CONSULT_TIMEOUT_MS,
  ADVISOR_CONSULTS_CAP,
  ADVISOR_CONTEXT_TIERS,
  ADVISOR_CONTEXT_TIER_SPECS,
  normalizeAdvisorContextTier,
  normalizeAdvisorConsultRecord,
  formatCompactionReceiptText,
} from './state-schema.js'
import {
  resolveSessionWorkspaceCwd,
  archiveTargetForRoot,
  persistChiefImagesToWorkspace,
  admitChiefImages,
} from './state-media.js'
import {
  chiefDir,
  stateFilePath,
  stateArchiveDir,
  getHotWorkspacesCap,
  writeFileAtomicSync,
  buildDiskStatePayload,
  readArchivedWorkspace,
  hydrateArchivedWorkspace,
  archiveStaleWorkspacesInState,
  cleanupStaleArchivedCopies,
  removeArchivedWorkspaceFile,
} from './state-archive.js'
export {
  stateArchiveDir,
  readArchivedWorkspace,
  hydrateArchivedWorkspace,
  archiveStaleWorkspacesInState,
}
import { registerPagerConfigGetter } from '../extensions/remote-pager.js'
import {
  applyUpdateChiefConfig,
  applyRecordWorkspaceAlertEvent,
  applyCheckManagedBudgetBeforeCall,
  applyAuthorizeManagedProviderAttempt,
  applyRenewManagedReservationLease,
  applyRecordChiefLlmUsage,
  applySetBubbleHarnessMembership,
  applySetBubbleManualLock,
} from './state-config-ops.js'

export {
  markTaskResumingActive,
  unmarkTaskResumingActive,
  FACTS_CAP,
  FACT_TEXT_MAX,
  CHAT_CAP,
  MAIL_CAP,
  SUGGESTIONS_CAP,
  MODEL_TIMEOUT_MS,
  CATALOG_TTL_MS,
  REVIEW_DELAY_MS,
  AUTO_SUMMARY_COOLDOWN_MS,
  SMART_REVIEW_COOLDOWN_MS,
  AUTO_REVIEW_COOLDOWN_MS,
  SUMMARY_MAX_TOKENS,
  SUMMARY_RETRY_MAX_TOKENS,
  CHIEF_UPDATE_SOURCE,
  CHIEF_RELAY_SOURCE,
  CHIEF_INQUIRY_SOURCE,
  CHIEF_EXEC_REQ_SOURCE,
  CHAT_OPPORTUNISTIC_SUMMARY_COOLDOWN_MS,
  CHIEF_RUN_MODES,
  DEFAULT_MANAGED_IDLE_TIMEOUT_MS,
  CHIEF_THINKING_EFFORTS,
  ALERT_EVENTS_CAP,
  LLM_LEDGER_RECENT_CAP,
  DEFAULT_FINAL_GATE_RESERVE_CALLS,
  isFinalGateReasonKind,
  DEFAULT_MANAGED_BUDGET_MAX_CALLS,
  DEFAULT_MANAGED_BUDGET_MAX_TOKENS,
  CHIEF_UI_LANGS,
  CHIEF_SCENARIO_PRESETS,
  normalizeUiLang,
  normalizeManagedBudgetCalls,
  normalizeManagedBudgetTokens,
  classifyChiefLlmCategory,
  emptyLlmLedger,
  normalizeLlmLedger,
  summarizeLlmLedger,
  normalizeAlertEvent,
  pushAlertEventToWs,
  normalizeRunMode,
  normalizeThinkingEffort,
  normalizeLockedModelEfforts,
  resolveAlignedModelEffort,
  nextId,
  clamp,
  cleanMultiline,
  secretLike,
  containsChiefNameSecret,
  normalizeChiefName,
  computeApprovalPayloadHash,
  hasValidChiefRiskAck,
  recoverTaskLedgerEntriesOnDiskLoad,
  normalizeFact,
  normalizeSuggestion,
  normalizeInquiryItem,
  normalizeMail,
  COMPACT_THRESHOLD_MIN_PCT,
  COMPACT_THRESHOLD_MAX_PCT,
  COMPACT_PCT_WARN_FLOOR,
  COMPACT_TOKEN_HARD_MIN,
  COMPACT_TOKEN_WARN_FLOOR,
  formatCompactTokenShort,
  parseCompactTokensInput,
  resolveWorkspaceConfig,
  isChiefSessionEnabled,
  isMissionRetiredSession,
  registerMissionIdResolver,
  registerMissionRetiredChecker,
  resolveMissionKey,
  emptyWorkspace,
  normalizeTacticalModes,
  shortAgentBriefName,
  stripCheckpointNoise,
  isInternalCheckpointNoise,
  extractJsonObject,
  beginChiefActiveWork,
  updateChiefActiveWork,
  endChiefActiveWork,
  getChiefActiveWork,
  OFFICIAL_HARNESS_CATALOG,
  normalizeBubbleHarness,
  stripModelControlMarkup,
  ADVISOR_MODEL_NONE,
  ADVISOR_CONSULT_TIMEOUT_MS,
  ADVISOR_CONSULTS_CAP,
  ADVISOR_CONTEXT_TIERS,
  ADVISOR_CONTEXT_TIER_SPECS,
  normalizeAdvisorContextTier,
  normalizeAdvisorConsultRecord,
  formatCompactionReceiptText,
} from './state-schema.js'
export {
  resolveSessionWorkspaceCwd,
  archiveTargetForRoot,
  persistChiefImagesToWorkspace,
  admitChiefImages,
}

/** Render lightweight Chief-only identity instruction (0-byte isolated from @lead). */
export function buildChiefIdentityPromptLine(cfgOrState) {
  const src = cfgOrState && typeof cfgOrState === 'object'
    ? (cfgOrState.config && typeof cfgOrState.config === 'object' ? cfgOrState.config : cfgOrState)
    : loadChiefState().config
  const name = normalizeChiefName(src && src.chiefName)
  if (!name) return ''
  return `🏷️ 【你的专属称呼】：用户为你取的专属名字是「${name}」。在回复用户时自然以「${name}」自称即可（此设定对主对话 0 字节隔离）。`
}

export function touchWorkspaceActivity(sessionId) {
  const sid = String(sessionId || '').trim()
  if (!sid || sid === 'global') return false
  try {
    if (!isChiefSessionEnabled(loadChiefState(), sid)) return false
    mutateChiefState((state) => {
      const ws = ensureWorkspace(state, sid)
      if (!ws.runtimeGuard || typeof ws.runtimeGuard !== 'object') ws.runtimeGuard = {}
      ws.runtimeGuard.lastActivityAt = Date.now()
    })
    return true
  } catch {
    return false
  }
}

function ensureWorkspaceSessionEnabledInState(state, sessionId) {
  const sid = String(sessionId || '').trim()
  if (!sid || sid === 'global' || !state) return false
  const effBefore = resolveWorkspaceConfig(state, sid)
  const ws = ensureWorkspace(state, sid)
  if (!ws.config || typeof ws.config !== 'object') {
    ws.config = {
      paceMode: effBefore.paceMode || 'manual',
      runMode: effBefore.runMode || 'off',
      thinkingEffort: effBefore.thinkingEffort || 'auto',
      teamEffortMode: effBefore.teamEffortMode || 'auto',
      managedIdleTimeoutMs: effBefore.managedIdleTimeoutMs || DEFAULT_MANAGED_IDLE_TIMEOUT_MS,
      notifyEnabled: effBefore.notifyEnabled !== false,
      notifySound: Boolean(effBefore.notifySound),
      uiLang: effBefore.uiLang || 'auto',
      managedBudgetMaxCalls: effBefore.managedBudgetMaxCalls ?? DEFAULT_MANAGED_BUDGET_MAX_CALLS,
      managedBudgetMaxTokens: effBefore.managedBudgetMaxTokens ?? DEFAULT_MANAGED_BUDGET_MAX_TOKENS,
      lockedModelEfforts: { ...(effBefore.lockedModelEfforts || {}) },
      permissionMode: effBefore.permissionMode || DEFAULT_CHIEF_PERMISSION_MODE,
      tacticalModes: { ...effBefore.tacticalModes },
      sessionEnabled: true,
    }
  } else {
    ws.config.sessionEnabled = true
  }
  return true
}

export function activateChiefSession(sessionId, { force = false } = {}) {
  const sid = String(sessionId || '').trim()
  if (!sid || sid === 'global') return false
  try {
    const st0 = loadChiefState()
    const explicit = st0 && st0.workspaces && st0.workspaces[sid] && st0.workspaces[sid].config
      ? st0.workspaces[sid].config.sessionEnabled
      : undefined
    if (explicit === true) return true
    if (!force && explicit === false) return false
    mutateChiefState((state) => {
      ensureWorkspaceSessionEnabledInState(state, sid)
    })
    return true
  } catch {
    return false
  }
}


export function collectChiefVisibleArchives(deps, rootId, stateSnapshot = null) {
  const sid = rootId && rootId !== 'global' ? String(rootId).trim() : ''
  const missionSid = sid ? resolveMissionKey(sid) : ''
  const archiveSid = missionSid || sid
  const sessionTarget = sid ? archiveTargetForRoot(deps, sid, { vaultScope: 'session' }) : null
  const globalTarget = archiveTargetForRoot(deps, sid || 'global', { vaultScope: 'global' })
  const baseOpt = sessionTarget || globalTarget
  const projectKey = resolveProjectKey(baseOpt.cwd)

  let deskSessionItems = []
  let deskGlobalItems = []
  let deskFlippedItems = []
  let mountedGlobalItems = []
  let sessionItems = []
  let recentlyUnpinnedWatch = []
  let globalHookIndex = []
  let sealedWatch = { sessionSealed: [], globalSealed: [], precipSealed: [] }

  try {
    if (sessionTarget) {
      const stSess = loadArchiveStore(sessionTarget)
      const allSess = Array.isArray(stSess.items) ? stSess.items : []
      deskSessionItems = allSess.filter(it => Array.isArray(it.takenOutSessions) && it.takenOutSessions.includes(archiveSid)).slice(0, 6)
      sessionItems = allSess.slice(0, 16).map(it => ({
        id: it.id,
        title: it.title,
        folder: it.folder,
        summary: it.summary,
        paperclip: it.paperclip,
        hasHook: Boolean(it.hasHook),
        hookKeywords: Array.isArray(it.hookKeywords) ? it.hookKeywords : [],
        hookCue: it.hookCue || '',
        takenOut: Array.isArray(it.takenOutSessions) && it.takenOutSessions.includes(archiveSid),
        points: Array.isArray(it.points) ? it.points.slice(0, 3) : [],
      }))
      recentlyUnpinnedWatch = Array.isArray(stSess.recentlyUnpinnedWatch) ? stSess.recentlyUnpinnedWatch.slice() : []
    }
  } catch {}
  try {
    const gStore = loadGlobalVaultRaw(globalTarget)
    const gAll = Array.isArray(gStore && gStore.items) ? gStore.items : []
    if (archiveSid) {
      deskGlobalItems = getTakenOutGlobalForSession(archiveSid, globalTarget).slice(0, 6)
      mountedGlobalItems = getChiefMountedGlobalForSession(archiveSid, globalTarget).slice(0, 6)
      // Also include entries Chief pulled in this session
      const pulledSet = new Set(mountedGlobalItems.map(x => x.id))
      for (const g of gAll) {
        if (g && Array.isArray(g.chiefPulledSessions) && g.chiefPulledSessions.includes(archiveSid) && !pulledSet.has(g.id)) {
          mountedGlobalItems.push(g)
          pulledSet.add(g.id)
          if (mountedGlobalItems.length >= 6) break
        }
      }
    }
    globalHookIndex = gAll
      .filter(it =>
        it
        && it.hasHook === true
        && (!archiveSid || (!Array.isArray(it.takenOutSessions) || !it.takenOutSessions.includes(archiveSid)))
        && (!archiveSid || (!Array.isArray(it.chiefMountedSessions) || !it.chiefMountedSessions.includes(archiveSid)))
        && (!archiveSid || (!Array.isArray(it.chiefPulledSessions) || !it.chiefPulledSessions.includes(archiveSid)))
      )
      .slice(0, 12)
      .map(it => ({
        id: it.id,
        title: it.title,
        folder: it.folder,
        paperclip: it.paperclip,
        hookKeywords: Array.isArray(it.hookKeywords) ? it.hookKeywords : [],
        hookCue: it.hookCue || '',
      }))
  } catch {}
  try {
    if (sid) {
      const st = stateSnapshot || loadChiefState()
      const ws = st && st.workspaces && (st.workspaces[missionSid] || st.workspaces[sid])
      const flippedIds = ws && Array.isArray(ws.flippedPrecipitatedIds) ? ws.flippedPrecipitatedIds : []
      if (flippedIds.length > 0) {
        deskFlippedItems = getFlippedOutPrecipitatedForSession(projectKey, missionSid || sid, true, baseOpt).slice(0, 6)
      }
    }
  } catch {}
  try {
    sealedWatch = collectSealedWatchSummary(archiveSid, projectKey, baseOpt, { limitPerVault: 8 })
  } catch {}

  return {
    deskSessionItems,
    deskGlobalItems,
    deskFlippedItems,
    mountedGlobalItems,
    sessionItems,
    recentlyUnpinnedWatch,
    globalHookIndex,
    sealedWatch,
    sessionTarget,
    globalTarget,
  }
}

/** Persist raw uploaded images onto local workspace `.dsh-chief/uploads/` so any agent can inspect raw files even when LLM vision is unavailable. */

registerPagerConfigGetter(() => {
  try {
    return loadChiefState().config.remotePager
  } catch {
    return null
  }
})

export function archiveStaleChiefWorkspaces(opts = {}) {
  let result = { archived: [], count: 0 }
  mutateChiefState((state) => {
    result = archiveStaleWorkspacesInState(state, opts)
    return result
  })
  return result
}

export function auditJsonlPath() {
  return safetyAuditJsonlPath()
}

export function pushAuditToWs(ws, entry = {}, sessionId = '') {
  if (!ws || typeof ws !== 'object') return null
  if (!Array.isArray(ws.auditLog)) ws.auditLog = []
  const norm = normalizeAuditEntry(entry)
  if (!norm) return null
  ws.auditLog.push(norm)
  if (ws.auditLog.length > AUDIT_LOG_CAP) ws.auditLog = ws.auditLog.slice(-AUDIT_LOG_CAP)
  appendAuditJsonlRecord(norm, sessionId)
  return norm
}

export function appendChiefAuditLog(sessionId = 'global', entry = {}) {
  const rootId = String(sessionId || 'global').trim() || 'global'
  return mutateChiefState((state) => {
    const ws = ensureWorkspace(state, rootId)
    return pushAuditToWs(ws, entry, rootId)
  })
}

export function enqueueApprovalToWs(ws, item = {}) {
  if (!ws || typeof ws !== 'object') return null
  if (!Array.isArray(ws.pendingApprovals)) ws.pendingApprovals = []
  const dKey = clamp(item.dedupeKey || '', 120)
  if (dKey) {
    const existing = ws.pendingApprovals.find(a => a && a.status === 'pending' && a.dedupeKey === dKey)
    if (existing) return existing
  }
  const kind = item.kind || 'tool'
  const payload = item.payload && typeof item.payload === 'object' ? item.payload : {}
  const now = Date.now()
  const norm = normalizePendingApproval({
    ...item,
    status: 'pending',
    dedupeKey: dKey,
    epoch: Math.max(1, Number(item.epoch || ws.controlEpoch) || 1),
    payloadHash: computeApprovalPayloadHash(kind, payload),
    expiresAt: Number(item.expiresAt) || (now + DEFAULT_RESUME_TTL_MS),
  })
  if (!norm) return null
  ws.pendingApprovals.push(norm)
  if (ws.pendingApprovals.length > APPROVALS_CAP) {
    ws.pendingApprovals = ws.pendingApprovals.slice(-APPROVALS_CAP)
  }
  pushAlertEventToWs(ws, {
    kind: 'pending_approval',
    level: 'warn',
    title: '🔐 等待人类逐项审批',
    body: clamp(`${norm.operationLabel}${norm.targetLabel ? ' · ' + norm.targetLabel : ''}`, 180),
    dedupeKey: 'apr:' + norm.id,
    at: now,
  })
  return norm
}

export function queueChiefApproval(sessionId = 'global', item = {}) {
  const rootId = String(sessionId || 'global').trim() || 'global'
  const out = mutateChiefState((state) => {
    const ws = ensureWorkspace(state, rootId)
    return enqueueApprovalToWs(ws, item)
  })
  const ap = out && out.approval ? out.approval : out
  if (ap && ap.id) {
    emitChiefLifecycleEvent('chief:approval-pending', {
      sessionId: rootId,
      approvalId: ap.id,
      kind: ap.kind || '',
      operationLabel: ap.operationLabel || '',
      targetLabel: ap.targetLabel || '',
    })
  }
  return out
}

export function enqueueElevationToWs(ws, req = {}) {
  if (!ws || typeof ws !== 'object') return null
  const currentMode = normalizePermissionMode(
    ws.config && ws.config.permissionMode ? ws.config.permissionMode : DEFAULT_CHIEF_PERMISSION_MODE,
    { requireAck: true, hasChiefRiskAck: hasValidChiefRiskAck(ws) },
  )
  const targetMode = normalizePermissionMode(req.targetMode || 'strategist')
  if (permissionRank(targetMode) <= permissionRank(currentMode)) return null
  const now = Date.now()
  const norm = normalizePendingElevation({
    fromMode: currentMode,
    targetMode,
    reason: req.reason || 'Agent 申请提升权限以继续当前任务',
    requestedActionSummary: req.requestedActionSummary || '',
    resumeTaskId: req.resumeTaskId || '',
    expiresAt: Number(req.expiresAt) || (now + DEFAULT_RESUME_TTL_MS),
    by: req.by || 'chief',
  })
  if (!norm) return null
  ws.pendingElevation = norm
  pushAuditToWs(ws, {
    mode: currentMode,
    stage: 'permission_gate',
    decision: 'elevation_requested',
    operation: '申请提权',
    target: `${CHIEF_PERMISSION_META[currentMode].level} -> ${CHIEF_PERMISSION_META[targetMode].level}`,
    reason: norm.reason,
    outcome: 'pending',
    by: norm.by,
  }, req.sessionId || '')
  pushAlertEventToWs(ws, {
    kind: 'pending_elevation',
    level: 'warn',
    title: '⬆️ 助手申请提权',
    body: clamp(`${CHIEF_PERMISSION_META[currentMode].level} -> ${CHIEF_PERMISSION_META[targetMode].level}：${norm.reason}`, 180),
    dedupeKey: 'elv:' + norm.id,
    at: now,
  })
  return norm
}

export function requestChiefElevation(sessionId = 'global', req = {}) {
  const rootId = String(sessionId || 'global').trim() || 'global'
  return mutateChiefState((state) => {
    const ws = ensureWorkspace(state, rootId)
    return enqueueElevationToWs(ws, { ...(req && typeof req === 'object' ? req : {}), sessionId: rootId })
  })
}

export function upsertTaskLedgerOnWs(ws, rawTask = {}) {
  if (!ws || typeof ws !== 'object') return null
  if (!Array.isArray(ws.taskLedger)) {
    ws.taskLedger = Array.isArray(ws.resumeTasks) ? ws.resumeTasks : []
  }
  ws.resumeTasks = ws.taskLedger
  const lookupId = rawTask.taskId || rawTask.id
  const existingIdx = lookupId ? ws.taskLedger.findIndex(t => t && (t.taskId === lookupId || t.id === lookupId)) : -1
  if (existingIdx >= 0) {
    const prev = ws.taskLedger[existingIdx]
    const merged = normalizeTaskLedgerEntry({
      ...prev,
      ...rawTask,
      updatedAt: Date.now(),
      completedActions: rawTask.appendCompletedAction
        ? [...(prev.completedActions || []), rawTask.appendCompletedAction]
        : (rawTask.completedActions || prev.completedActions),
      pendingApprovalIds: rawTask.pendingApprovalIds || prev.pendingApprovalIds,
    })
    if (merged) ws.taskLedger[existingIdx] = merged
    return merged
  }
  const created = normalizeTaskLedgerEntry(rawTask)
  if (!created) return null
  ws.taskLedger.push(created)
  if (ws.taskLedger.length > TASK_LEDGER_CAP) {
    ws.taskLedger = ws.taskLedger.slice(-TASK_LEDGER_CAP)
    ws.resumeTasks = ws.taskLedger
  }
  return created
}

export function upsertResumeTaskOnWs(ws, rawTask = {}) {
  return upsertTaskLedgerOnWs(ws, rawTask)
}

function expireInquiry(ws, q, now) {
  q.status = 'expired'
  for (const t of ws.taskLedger || []) {
    if (t.inquiryId === q.inquiryId && t.status === 'awaiting_inquiry') {
      Object.assign(t, { status: 'expired', resolvedAt: now, updatedAt: now })
    }
  }
}

export function expireDueInquiries(ws, now = Date.now()) {
  for (const q of ws.inquiries || []) {
    if (q && ['pending', 'delivered'].includes(q.status) && q.expiresAt && now >= q.expiresAt) expireInquiry(ws, q, now)
  }
}

export function enqueueChiefInquiryOnWs(ws, raw = {}) {
  if (!ws || typeof ws !== 'object') return null
  if (!Array.isArray(ws.inquiries)) ws.inquiries = []
  const norm = normalizeInquiryItem(raw)
  if (!norm) return null
  const now = Date.now()
  expireDueInquiries(ws, now)
  const dup = ws.inquiries.find(
    q => q
      && (q.status === 'pending' || q.status === 'delivered')
      && !(q.expiresAt && now > q.expiresAt)
      && (q.channel || 'chief_router') === norm.channel
      && q.question === norm.question
      && q.target === norm.target,
  )
  if (dup) return raw.newOnly ? null : dup
  if (raw.trackTask) {
    const task = upsertTaskLedgerOnWs(ws, {
      taskId: norm.taskId || undefined,
      kind: 'inquiry',
      status: 'awaiting_inquiry',
      originalText: '[' + norm.channel + ' @' + norm.target + '] ' + norm.question,
      forcedTarget: norm.target,
      inquiryId: norm.inquiryId,
      expiresAt: norm.expiresAt,
    })
    if (!task) return null
    norm.taskId = task.taskId
  }
  if (ws.inquiries.length >= 24 && ['pending', 'delivered'].includes(ws.inquiries[0]?.status)) {
    expireInquiry(ws, ws.inquiries[0], now)
  }
  ws.inquiries.push(norm)
  if (ws.inquiries.length > 24) ws.inquiries = ws.inquiries.slice(-24)
  return norm
}

export function answerChiefInquiry(sessionId = 'global', { inquiryId = '', answer = '', by = 'lead', channel = '', senderId = '' } = {}) {
  const rootId = String(sessionId || 'global').trim() || 'global'
  const cleanAns = cleanMultiline(answer || '', 1200)
  if (!cleanAns) return { ok: false, error: 'inquiry.reply 需要非空答复文本 (text)' }
  const cleanCh = channel === 'advisor' ? 'advisor' : (channel === 'chief_router' ? 'chief_router' : '')
  return mutateChiefState((state) => {
    const ws = ensureWorkspace(state, rootId)
    if (!Array.isArray(ws.inquiries)) ws.inquiries = []
    const now = Date.now()
    expireDueInquiries(ws, now)
    const canonical = value => String(value || '').trim().replace(/^@/, '').toLowerCase()
    const handles = new Set([canonical(by), canonical(senderId)].filter(Boolean))
    if (canonical(by) === 'lead') handles.add('主对话')
    const matchesTarget = q => {
      const target = canonical(q.target || 'lead')
      if (target === 'lead' || target === '主对话') return (!senderId || senderId === rootId) && canonical(by) === 'lead'
      return handles.has(target)
    }
    const matchesChannel = q => !cleanCh || (q.channel || 'chief_router') === cleanCh
    const idx = inquiryId
      ? ws.inquiries.findIndex(q => q && (q.inquiryId === inquiryId || q.id === inquiryId))
      : ws.inquiries.findLastIndex(q => q && ['pending', 'delivered'].includes(q.status) && matchesChannel(q) && matchesTarget(q))
    if (idx < 0) return { ok: false, error: '未找到本通道中可答复的问询' }
    const existing = ws.inquiries[idx]
    if (!matchesChannel(existing)) return { ok: false, code: 'inquiry_channel_mismatch', error: '请使用问询指定的通道答复' }
    if (!matchesTarget(existing)) return { ok: false, code: 'inquiry_target_mismatch', error: '当前调用者不是问询接收者' }
    if (existing.status === 'expired') return { ok: false, code: 'inquiry_expired', error: '问询已过期' }
    if (!existing || existing.status === 'answered' || (existing.status !== 'pending' && existing.status !== 'delivered')) {
      const prevId = (existing && existing.inquiryId) || inquiryId
      const prevStatus = (existing && existing.status) || 'unknown'
      pushAuditToWs(ws, {
        mode: resolveWorkspaceConfig(state, rootId).permissionMode,
        stage: 'inquiry_channel',
        rule: 'inquiry_reply_replay_rejected',
        decision: 'rejected',
        operation: '拦截重复问询答复',
        target: prevId,
        reason: `问询 #${prevId} 已结案 (status=${prevStatus})，拒绝重放覆写`,
        outcome: 'rejected',
        by: clamp(by || 'lead', 40),
      }, rootId)
      return {
        ok: false,
        alreadyAnswered: true,
        code: 'inquiry_already_answered',
        error: `问询 #${prevId} 已回复结案，拒绝重复应答`,
        inquiry: existing,
      }
    }
    const item = {
      ...existing,
      channel: existing.channel || cleanCh || 'chief_router',
      status: 'answered',
      answer: cleanAns,
      answeredBy: clamp(by || 'lead', 40),
      answeredAt: now,
    }
    ws.inquiries[idx] = item
    if (item.taskId) {
      upsertTaskLedgerOnWs(ws, {
        taskId: item.taskId,
        kind: 'inquiry',
        status: 'completed',
        inquiryId: item.inquiryId,
        lastReceipt: `已收到 ${item.answeredBy} 原路答复：${clamp(cleanAns, 120)}`,
        resolvedAt: now,
      })
    }
    const isAdvisor = item.channel === 'advisor'
    const channelBadge = isAdvisor ? '🩺 Advisor 只读通道' : '⚡ Chief+Router 通道'
    const rws = ensureMissionWorkspace(state, rootId)
    rws.chat.push({
      id: nextId('chat'),
      role: 'chief',
      kind: 'receipt',
      internalChannel: isAdvisor ? 'advisor_inquiry' : 'chief_inquiry',
      fromRole: item.answeredBy || 'lead',
      toRole: isAdvisor ? 'advisor' : 'chief',
      inquiryId: item.inquiryId,
      text: `- 【${channelBadge} · 优先问询回执 #${item.inquiryId}】已收到 \`${item.answeredBy}\` 不中断原路回复：\n- 【问】${item.question}\n- 【答】${cleanAns}`,
      actions: [`问询已回执 #${item.inquiryId}`],
      at: now,
    })
    if (rws.chat.length > CHAT_CAP) rws.chat = rws.chat.slice(-CHAT_CAP)
    pushAuditToWs(ws, {
      mode: resolveWorkspaceConfig(state, rootId).permissionMode,
      stage: isAdvisor ? 'advisor_inquiry' : 'inquiry_channel',
      rule: 'inquiry_reply',
      decision: 'answered',
      operation: isAdvisor ? 'advisor.inquiry_replied' : '优先问询原路回复',
      target: item.inquiryId,
      reason: clamp(cleanAns, 180),
      outcome: isAdvisor ? 'answered' : 'ok',
      by: item.answeredBy,
    }, rootId)
    return { ok: true, inquiry: item }
  })
}

const STATE_LOCK_WAIT_MS = 10000

const STATE_LOCK_STALE_MS = 15000

const STATE_LOCK_CONTENDED_CODES = new Set(['EEXIST', 'EPERM', 'EACCES', 'EBUSY'])

const heldStateLocks = new Set()

const stateLockSleeper = new Int32Array(new SharedArrayBuffer(4))

function sleepStateLockSync(ms) {
  try {
    Atomics.wait(stateLockSleeper, 0, 0, ms)
  } catch {}
}

function normalizeStateLockKey(file) {
  const resolved = path.resolve(String(file || ''))
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved
}

/** Cross-process O_EXCL lock around `chief-state.json` read-modify-write cycles (fixes red-team E1). */
function acquireStateLock(file = stateFilePath()) {
  const lockKey = normalizeStateLockKey(file)
  if (heldStateLocks.has(lockKey)) return () => {}
  const lock = file + '.lock'
  const lockToken = `${process.pid}:${threadId}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`
  const makeRelease = () => () => {
    heldStateLocks.delete(lockKey)
    try {
      const cur = fs.readFileSync(lock, 'utf8')
      if (cur === lockToken) fs.unlinkSync(lock)
    } catch {}
  }
  try {
    fs.mkdirSync(path.dirname(lock), { recursive: true })
  } catch {}
  const deadline = Date.now() + STATE_LOCK_WAIT_MS
  for (;;) {
    try {
      const fd = fs.openSync(lock, 'wx')
      try {
        fs.writeSync(fd, lockToken)
      } catch {}
      fs.closeSync(fd)
      heldStateLocks.add(lockKey)
      return makeRelease()
    } catch (error) {
      const code = error && error.code
      if (code === 'ENOENT' && Date.now() < deadline) {
        try {
          fs.mkdirSync(path.dirname(lock), { recursive: true })
        } catch {}
        sleepStateLockSync(2)
        continue
      }
      if (!error || !STATE_LOCK_CONTENDED_CODES.has(code)) {
        const lockErr = new Error(`ELOCKFAILED: cannot acquire chief-state lock (${code || 'unknown'})`)
        lockErr.code = code || 'ELOCKFAILED'
        throw lockErr
      }
      if (Date.now() >= deadline) {
        try {
          const st = fs.statSync(lock)
          if (Date.now() - st.mtimeMs > STATE_LOCK_STALE_MS) fs.unlinkSync(lock)
        } catch {}
        for (let retry = 0; retry < 2; retry += 1) {
          try {
            const fd = fs.openSync(lock, 'wx')
            try {
              fs.writeSync(fd, lockToken)
            } catch {}
            fs.closeSync(fd)
            heldStateLocks.add(lockKey)
            return makeRelease()
          } catch {
            sleepStateLockSync(2)
          }
        }
        const timeoutErr = new Error(`ELOCKTIMEOUT: chief-state lock busy (${lock})`)
        timeoutErr.code = 'ELOCKTIMEOUT'
        throw timeoutErr
      }
      if (code === 'EEXIST') {
        try {
          const stat = fs.statSync(lock)
          if (Date.now() - stat.mtimeMs > STATE_LOCK_STALE_MS) {
            fs.unlinkSync(lock)
            continue
          }
        } catch {}
      }
      sleepStateLockSync(2 + Math.floor(Math.random() * 4))
    }
  }
}

export function withChiefStateLock(fn) {
  const file = stateFilePath()
  const release = acquireStateLock(file)
  try {
    return fn()
  } finally {
    release()
  }
}

let cachedState = null

let cachedMtime = 0

export function expireStaleApprovalsInWs(ws, now = Date.now()) {
  if (!ws || typeof ws !== 'object') return false
  let changed = false
  if (Array.isArray(ws.pendingApprovals)) {
    for (const apr of ws.pendingApprovals) {
      if (!apr || typeof apr !== 'object') continue
      const exp = Number(apr.expiresAt) || 0
      if (apr.status === 'pending' && exp > 0 && now > exp) {
        apr.status = 'expired'
        apr.resolvedAt = now
        apr.resolvedBy = 'expired'
        apr.resultMessage = '审批请求已过期，已自动回收'
        changed = true
      } else if (apr.status === 'approved' && !apr.resolvedAt && now - (Number(apr.createdAt) || 0) > 10 * 60 * 1000) {
        apr.status = 'failed'
        apr.resolvedAt = now
        apr.resolvedBy = 'cold_recovery'
        apr.resultMessage = '上次执行在进程中断时未完成，已自动归档'
        changed = true
      }
    }
  }
  if (ws.pendingElevation && typeof ws.pendingElevation === 'object') {
    const exp = Number(ws.pendingElevation.expiresAt) || 0
    if (ws.pendingElevation.status === 'pending' && exp > 0 && now > exp) {
      ws.pendingElevation = null
      changed = true
    }
  }
  return changed
}

function applyColdLoadLedgerRecovery(state) {
  if (!state || !state.workspaces || typeof state.workspaces !== 'object') return false
  let changed = false
  const now = Date.now()
  for (const ws of Object.values(state.workspaces)) {
    if (!ws) continue
    if (expireStaleApprovalsInWs(ws, now)) changed = true
    if (!Array.isArray(ws.taskLedger) || ws.taskLedger.length === 0) continue
    const beforeStatuses = ws.taskLedger.map(t => t && t.status)
    const recovered = recoverTaskLedgerEntriesOnDiskLoad(ws.taskLedger, now)
    ws.taskLedger = recovered
    ws.resumeTasks = recovered
    for (let i = 0; i < recovered.length; i += 1) {
      if (recovered[i] && recovered[i].status !== beforeStatuses[i]) {
        changed = true
      }
    }
  }
  return changed
}

export function loadChiefState({ forceDisk = false } = {}) {
  const file = stateFilePath()
  let lastErr = null
  const maxAttempts = forceDisk ? 5 : 2
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      const stat = fs.statSync(file)
      if (!forceDisk && cachedState && stat.mtimeMs === cachedMtime) return cachedState
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
      const nextState = normalizeState(parsed)
      applyColdLoadLedgerRecovery(nextState)
      cachedState = nextState
      cachedMtime = stat.mtimeMs
      return cachedState
    } catch (err) {
      lastErr = err
      if (err && err.code === 'ENOENT') break
      const transient = err && (err.code === 'EBUSY' || err.code === 'EPERM' || err.code === 'EACCES' || err instanceof SyntaxError)
      if (transient && attempt < maxAttempts - 1) {
        sleepStateLockSync(6 + attempt * 10)
        continue
      }
      break
    }
  }
  if (lastErr && lastErr.code === 'ENOENT') {
    if (forceDisk) {
      cachedState = normalizeState({})
      cachedMtime = -1
      return cachedState
    }
    if (!cachedState) cachedState = normalizeState({})
    return cachedState
  }
  if (forceDisk) {
    try {
      console.error('[dsh-chief] loadChiefState(forceDisk) refused empty overwrite:', lastErr && lastErr.message ? lastErr.message : lastErr)
    } catch {}
    throw lastErr || new Error('chief_state_read_failed')
  }
  if (!cachedState) cachedState = normalizeState({})
  return cachedState
}

export function reconcileChiefStateOnBoot() {
  return mutateChiefState((state) => {
    const recovered = applyColdLoadLedgerRecovery(state)
    const arch = archiveStaleWorkspacesInState(state)
    return recovered || arch.count > 0
  })
}

export function saveChiefState(state) {
  const normalized = normalizeState(state)
  const file = stateFilePath()
  try {
    if (Object.keys(normalized.workspaces).length > getHotWorkspacesCap()) {
      archiveStaleWorkspacesInState(normalized)
    }
    const diskPayload = buildDiskStatePayload(normalized)
    writeFileAtomicSync(file, JSON.stringify(diskPayload))
    cleanupStaleArchivedCopies(Object.keys(normalized.workspaces))
    try {
      cachedMtime = fs.statSync(file).mtimeMs
    } catch {
      cachedMtime = -1
    }
    cachedState = normalized
    return normalized
  } catch (err) {
    try {
      console.error('[dsh-chief] saveChiefState failed:', err && err.message ? err.message : err)
    } catch {}
    throw err
  }
}

export function mutateChiefState(mutator) {
  return withChiefStateLock(() => {
    const state = loadChiefState({ forceDisk: true })
    const result = mutator(state)
    saveChiefState(state)
    return result
  })
}

/** Find connected component of linked root sessions (undirected graph). */
export function getLinkedCluster(state, rootSessionId) {
  const seed = String(rootSessionId || '').trim()
  if (!seed) return ['global']
  const visited = new Set([seed])
  const queue = [seed]
  const links = (state && state.links) || {}
  while (queue.length > 0) {
    const cur = queue.shift()
    const direct = Array.isArray(links[cur]) ? links[cur] : []
    for (const peer of direct) {
      if (peer && !visited.has(peer)) {
        visited.add(peer)
        queue.push(peer)
      }
    }
    for (const [other, list] of Object.entries(links)) {
      if (Array.isArray(list) && list.includes(cur) && !visited.has(other)) {
        visited.add(other)
        queue.push(other)
      }
    }
  }
  return [...visited].sort()
}

export function computeClusterSig(cluster = []) {
  return [...new Set((Array.isArray(cluster) ? cluster : []).map(x => String(x || '').trim()).filter(Boolean))].sort().join('|')
}

export function setPeerLink(rootA, rootB, linked) {
  const a = String(rootA || '').trim()
  const b = String(rootB || '').trim()
  if (!a || !b || a === b) return { ok: false, error: '需要两个不同的主会话才能建立协同连接' }
  return mutateChiefState((state) => {
    const affected = new Set([
      ...getLinkedCluster(state, a),
      ...getLinkedCluster(state, b),
    ])
    const setA = new Set(state.links[a] || [])
    const setB = new Set(state.links[b] || [])
    if (linked) {
      setA.add(b)
      setB.add(a)
      ensureWorkspaceSessionEnabledInState(state, a)
      ensureWorkspaceSessionEnabledInState(state, b)
    } else {
      setA.delete(b)
      setB.delete(a)
    }
    if (setA.size) state.links[a] = [...setA]
    else delete state.links[a]
    if (setB.size) state.links[b] = [...setB]
    else delete state.links[b]

    // Topology isolation guard: purge stale narrative caches on EVERY affected session whose cluster changed
    // so detaching from a peer cluster NEVER leaves residual peer context inside Chief's narrative digest!
    const now = Date.now()
    for (const sid of affected) {
      const ws = ensureWorkspace(state, sid)
      const rws = ensureMissionWorkspace(state, sid)
      const nextCluster = getLinkedCluster(state, sid)
      const nextSig = computeClusterSig(nextCluster)
      if (!rws.narrative || rws.narrative.clusterSig !== nextSig) {
        rws.narrative = { hash: '', text: '', at: 0, byModel: '', clusterSig: nextSig, formatRev: '', conciseBrief: false }
      }
      if (!linked) {
        ws.seenFactsAt = { [sid]: now }
      } else {
        ws.seenFactsAt = {}
      }
    }
    return { ok: true, cluster: getLinkedCluster(state, a) }
  })
}

export function registerRetiredSessionChecker(fn) {
  registerMissionRetiredChecker(fn)
}

export function ensureMissionWorkspace(state, rootId) {
  return ensureWorkspace(state, resolveMissionKey(rootId))
}

export function getMissionWorkspace(state, rootId) {
  const key = resolveMissionKey(rootId)
  if (!state || !state.workspaces) return null
  return state.workspaces[key] || hydrateArchivedWorkspace(state, key) || null
}

export function ensureWorkspace(state, rootId) {
  const key = String(rootId || 'global').trim() || 'global'
  if (!state.workspaces[key]) {
    state.workspaces[key] = readArchivedWorkspace(key) || emptyWorkspace()
  }
  return state.workspaces[key]
}

export const CHIEF_SERVER_BOOT_AT = Date.now()

function readHostSessionProjCacheMeta(sid) {
  const clean = String(sid || '').trim()
  if (!/^[A-Za-z0-9._-]{1,120}$/.test(clean)) return null
  try {
    const filePath = path.join(path.dirname(chiefDir()), 'storages', 'session_projcache', 'sessions', `${clean}.json`)
    if (!fs.existsSync(filePath)) return null
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'))
    const rows = parsed && parsed.record && parsed.record.rows
    if (!rows || typeof rows !== 'object') return null
    const meta = rows.sessionListMetadata && rows.sessionListMetadata.val
    const stats = rows.sessionStats && rows.sessionStats.val
    const tb = rows.turnBoundary && rows.turnBoundary.val
    return {
      blank: Boolean(meta && meta.blank === true),
      turns: Number(stats && stats.turns) || 0,
      lastTurn: Number(tb && tb.lastTurn) || 0,
      lastPromptAt: Number(meta && meta.lastPromptAt) || 0,
    }
  } catch {
    return null
  }
}

export function isHostSessionUnmaterializedBlank(runtime, sid) {
  const clean = String(sid || '').trim()
  if (!clean || clean === 'global') return false
  let s = null
  if (runtime && typeof runtime.get === 'function') {
    try {
      const sessSvc = runtime.get('sessions')
      if (sessSvc && typeof sessSvc.get === 'function') {
        s = sessSvc.get(clean) || null
      }
      if (!s && sessSvc && sessSvc.list && typeof sessSvc.list.getSnapshot === 'function') {
        const snap = sessSvc.list.getSnapshot()
        s = snap && snap.byId ? (snap.byId[clean] || null) : null
      }
      if (!s && sessSvc && typeof sessSvc.list === 'function') {
        const list = sessSvc.list()
        if (Array.isArray(list)) s = list.find(item => item && String(item.id || '').trim() === clean) || null
      }
    } catch {
      s = null
    }
  }
  if (s && typeof s === 'object') {
    if (s.blank === false) return false
    const turns = Number(s.turns ?? s.turnCount ?? s.userMessageCount ?? 0) || 0
    const lastPromptAt = Number(s.lastPromptAt || 0) || 0
    const msgCount = s.messageCount !== undefined ? (Number(s.messageCount) || 0) : 0
    if (turns > 0 || lastPromptAt > 0 || msgCount > 0) return false
    if (s.blank === true) return true
  }
  const proj = readHostSessionProjCacheMeta(clean)
  return Boolean(proj && proj.blank === true && proj.turns === 0 && proj.lastTurn === 0 && proj.lastPromptAt === 0)
}

export function hasWorkspaceScratchData(ws) {
  if (!ws || typeof ws !== 'object') return false
  return Boolean(
    (Array.isArray(ws.chat) && ws.chat.length > 0)
    || (ws.narrative && typeof ws.narrative.text === 'string' && ws.narrative.text.trim())
    || (Array.isArray(ws.suggestions) && ws.suggestions.length > 0)
    || (Array.isArray(ws.pendingApprovals) && ws.pendingApprovals.length > 0)
    || Boolean(ws.pendingElevation)
    || (Array.isArray(ws.taskLedger) && ws.taskLedger.length > 0)
    || (Array.isArray(ws.inquiries) && ws.inquiries.length > 0)
    || (Array.isArray(ws.mailbox) && ws.mailbox.length > 0)
    || (Array.isArray(ws.advisorHolds) && ws.advisorHolds.length > 0)
    || (Array.isArray(ws.advisorConsults) && ws.advisorConsults.length > 0),
  )
}

export function getWorkspaceScratchLatestAt(ws) {
  if (!ws || typeof ws !== 'object') return 0
  let latest = 0
  const bump = v => {
    const n = Number(v) || 0
    if (n > latest) latest = n
  }
  if (ws.narrative) bump(ws.narrative.at)
  if (ws.pendingElevation) {
    bump(ws.pendingElevation.at)
    bump(ws.pendingElevation.updatedAt)
    bump(ws.pendingElevation.createdAt)
  }
  for (const list of [ws.chat, ws.suggestions, ws.pendingApprovals, ws.taskLedger, ws.inquiries, ws.mailbox, ws.advisorHolds, ws.advisorConsults, ws.facts]) {
    if (!Array.isArray(list)) continue
    for (const item of list) {
      if (!item || typeof item !== 'object') continue
      bump(item.at)
      bump(item.addedAt)
      bump(item.updatedAt)
      bump(item.createdAt)
      bump(item.answeredAt)
      bump(item.resolvedAt)
    }
  }
  return latest
}

export function clearSessionScratchState(rootId, { clearFacts = false } = {}) {
  const clean = String(rootId || '').trim()
  if (!clean || clean === 'global') return { ok: false, cleared: false, reason: 'invalid_session' }
  if (resolveMissionKey(clean) !== clean) return { ok: false, cleared: false, reason: 'mission_bound' }
  let result = { ok: true, cleared: false, reason: 'empty' }
  mutateChiefState((state) => {
    const ws = state.workspaces && state.workspaces[clean]
    if (!ws) return
    const hasFacts = Array.isArray(ws.facts) && ws.facts.length > 0
    if (!hasWorkspaceScratchData(ws) && !(clearFacts && hasFacts)) return
    const sharedLedger = []
    ws.chat = []
    ws.narrative = { hash: '', text: '', at: 0, byModel: '', clusterSig: '', formatRev: '', conciseBrief: false }
    ws.suggestions = []
    ws.pendingApprovals = []
    ws.pendingElevation = null
    ws.taskLedger = sharedLedger
    ws.resumeTasks = sharedLedger
    ws.inquiries = []
    ws.mailbox = []
    ws.advisorHolds = []
    ws.advisorConsults = []
    ws.runtimeGuard = {
      ...(ws.runtimeGuard && typeof ws.runtimeGuard === 'object' ? ws.runtimeGuard : {}),
      circuitBroken: false,
      circuitReason: '',
      circuitKind: '',
      circuitDetail: '',
      hazardAlert: null,
    }
    if (clearFacts) {
      ws.facts = []
      removeArchivedWorkspaceFile(clean)
    }
    result = { ok: true, cleared: true, reason: 'cleared' }
  })
  return result
}

function hasSessionResultBooks(rootId) {
  const clean = String(rootId || '').trim()
  if (!clean || clean === 'global') return false
  try {
    const file = path.join(chiefDir(), 'results', createHash('sha256').update(clean).digest('hex') + '.json')
    if (!fs.existsSync(file)) return false
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
    return Boolean(parsed && Array.isArray(parsed.books) && parsed.books.length > 0)
  } catch {
    return false
  }
}

export function pruneStaleBlankSessionWorkspace(runtime, rootId, { maxTimestampExclusive = CHIEF_SERVER_BOOT_AT, force = false, onCleared = null } = {}) {
  const clean = String(rootId || '').trim()
  if (!clean || clean === 'global') return { ok: true, cleared: false, reason: 'invalid_session' }
  if (!isHostSessionUnmaterializedBlank(runtime, clean)) return { ok: true, cleared: false, reason: 'not_blank' }
  if (resolveMissionKey(clean) !== clean) return { ok: true, cleared: false, reason: 'mission_bound' }
  if (getChiefActiveWork(clean)) return { ok: true, cleared: false, reason: 'active_work' }
  if (!force && hasSessionResultBooks(clean)) return { ok: true, cleared: false, reason: 'has_results' }
  const state = loadChiefState()
  const ws = state.workspaces && state.workspaces[clean]
  if (!ws) {
    if (force && typeof onCleared === 'function') {
      try {
        const extra = onCleared(clean)
        if (extra) return { ok: true, cleared: true, reason: 'cleared_board' }
      } catch {}
    }
    return { ok: true, cleared: false, reason: 'empty' }
  }
  const hasFacts = Array.isArray(ws.facts) && ws.facts.length > 0
  if (!hasWorkspaceScratchData(ws) && !hasFacts) {
    if (force && typeof onCleared === 'function') {
      try {
        const extra = onCleared(clean)
        if (extra) return { ok: true, cleared: true, reason: 'cleared_board' }
      } catch {}
    }
    return { ok: true, cleared: false, reason: 'empty' }
  }
  if (!force) {
    const userMsgCount = Array.isArray(ws.chat) ? ws.chat.filter(m => m && m.role === 'user').length : 0
    if (userMsgCount >= 2) {
      return { ok: true, cleared: false, reason: 'substantive_chief_discussion' }
    }
    const latestAt = getWorkspaceScratchLatestAt(ws)
    if (!(latestAt > 0 && latestAt < maxTimestampExclusive)) {
      return { ok: true, cleared: false, reason: 'fresh_session' }
    }
  }
  const res = clearSessionScratchState(clean, { clearFacts: true })
  if (res.cleared && typeof onCleared === 'function') {
    try { onCleared(clean) } catch {}
  }
  return res
}

export function sweepStaleBlankWorkspaces(runtime, { excludeRootId = '', maxTimestampExclusive = CHIEF_SERVER_BOOT_AT, forceOtherBlank = false, onCleared = null } = {}) {
  const excluded = String(excludeRootId || '').trim()
  const state = loadChiefState()
  const keys = Object.keys((state && state.workspaces) || {})
  const swept = []
  for (const rawKey of keys) {
    const key = String(rawKey || '').trim()
    if (!key || key === 'global' || key === excluded) continue
    if (resolveMissionKey(key) !== key) continue
    if (getChiefActiveWork(key)) continue
    if (!forceOtherBlank && hasSessionResultBooks(key)) continue
    if (!isHostSessionUnmaterializedBlank(runtime, key)) continue
    const ws = state.workspaces[key]
    if (!ws) continue
    const hasFacts = Array.isArray(ws.facts) && ws.facts.length > 0
    if (!hasWorkspaceScratchData(ws) && !hasFacts) {
      if (forceOtherBlank && typeof onCleared === 'function') {
        try {
          if (onCleared(key)) swept.push(key)
        } catch {}
      }
      continue
    }
    if (!forceOtherBlank) {
      const userMsgCount = Array.isArray(ws.chat) ? ws.chat.filter(m => m && m.role === 'user').length : 0
      if (userMsgCount >= 2) continue
      const latestAt = getWorkspaceScratchLatestAt(ws)
      if (!(latestAt > 0 && latestAt < maxTimestampExclusive)) continue
    }
    const res = clearSessionScratchState(key, { clearFacts: true })
    if (res.cleared) {
      swept.push(key)
      if (typeof onCleared === 'function') {
        try { onCleared(key) } catch {}
      }
    }
  }
  return { ok: true, swept, count: swept.length }
}

function filterFactsForCluster(rawFacts, clusterSet, selfOrSet) {
  const isSelf = selfOrSet instanceof Set
    ? (pid => selfOrSet.has(pid))
    : (pid => pid === selfOrSet)
  return (Array.isArray(rawFacts) ? rawFacts : []).filter((f) => {
    if (!f || !f.text) return false
    if (f.originRootId && !clusterSet.has(f.originRootId)) return false
    if (f.category === 'team' && Array.isArray(f.peerRootIds) && f.peerRootIds.length > 0) {
      // A team fact created during multi-session collaboration stays ONLY if another participant besides self remains linked
      const participants = f.originRootId ? [f.originRootId, ...f.peerRootIds] : f.peerRootIds
      const peerStillLinked = participants.some(pid => pid && !isSelf(pid) && clusterSet.has(pid))
      if (!peerStillLinked) return false
    }
    return true
  })
}

function annotateMailClusterState(mail, clusterSet) {
  if (!mail || typeof mail !== 'object') return mail
  const isHarnessRoot = id => typeof id === 'string' && id.startsWith('harness:')
  const fromOut = Boolean(mail.fromRootId && !isHarnessRoot(mail.fromRootId) && !clusterSet.has(mail.fromRootId))
  const toOut = Boolean(mail.toRootId && mail.toRootId !== 'all' && !isHarnessRoot(mail.toRootId) && !clusterSet.has(mail.toRootId))
  const detachedFromCluster = fromOut || toOut
  return detachedFromCluster ? { ...mail, detachedFromCluster: true } : mail
}

/** Merge facts & mailbox across all linked peer sessions in the federation cluster, isolating detached artifacts. */
export function clusterView(state, rootId) {
  const cluster = getLinkedCluster(state, rootId)
  const clusterSig = computeClusterSig(cluster)
  const clusterSet = new Set(cluster)
  const allowedOriginSet = new Set()
  for (const cid of cluster) {
    if (!cid) continue
    allowedOriginSet.add(cid)
    const mk = resolveMissionKey(cid)
    if (mk) allowedOriginSet.add(mk)
  }
  const selfOriginSet = new Set([rootId, resolveMissionKey(rootId)].filter(Boolean))
  const primary = ensureWorkspace(state, rootId)
  const riverPrimary = ensureMissionWorkspace(state, rootId)
  if (cluster.length <= 1) {
    return {
      cluster,
      clusterSig,
      primary,
      facts: filterFactsForCluster(riverPrimary.facts, allowedOriginSet, selfOriginSet),
      mailbox: (primary.mailbox || []).map(m => annotateMailClusterState(m, clusterSet)),
      suggestions: primary.suggestions.filter(s => s.status === 'pending'),
      chat: riverPrimary.chat,
      narrative: riverPrimary.narrative,
    }
  }
  const factMap = new Map()
  const mailMap = new Map()
  for (const sid of cluster) {
    const ws = ensureWorkspace(state, sid)
    const rws = ensureMissionWorkspace(state, sid)
    for (const f of filterFactsForCluster(rws.facts, allowedOriginSet, selfOriginSet)) factMap.set(f.id, f)
    for (const m of ws.mailbox) {
      if (m && m.broadcastId && m.channelType === 'broadcast') {
        mailMap.set('bcast:' + m.broadcastId, annotateMailClusterState(m, clusterSet))
      } else {
        mailMap.set(m.id, annotateMailClusterState(m, clusterSet))
      }
    }
  }
  const facts = [...factMap.values()].sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0)).slice(-FACTS_CAP)
  const mailbox = [...mailMap.values()].sort((a, b) => (a.at || 0) - (b.at || 0)).slice(-MAIL_CAP)
  return {
    cluster,
    clusterSig,
    primary,
    facts,
    mailbox,
    suggestions: primary.suggestions.filter(s => s.status === 'pending'),
    chat: riverPrimary.chat,
    narrative: riverPrimary.narrative,
  }
}

/* -------------------------------------------------------------------------- */
/* Model Catalog & Auxiliary LLM Caller                                       */
/* -------------------------------------------------------------------------- */

/** Manage which cold precipitated-vault entries are explicitly unsealed/flipped into a single root session. */
export function updateWorkspaceFlippedIds(sessionId, { flippedId = '', sealId = '', clearAll = false } = {}) {
  const key = String(sessionId || 'global').trim() || 'global'
  return mutateChiefState((state) => {
    const ws = ensureMissionWorkspace(state, key)
    const set = new Set(ws.flippedPrecipitatedIds || [])
    if (clearAll) {
      set.clear()
    } else {
      if (flippedId) set.add(String(flippedId).trim())
      if (sealId) set.delete(String(sealId).trim())
    }
    ws.flippedPrecipitatedIds = [...set].slice(-20)
    return { ok: true, flippedPrecipitatedIds: ws.flippedPrecipitatedIds.slice() }
  })
}

/** One-click system deployment of Chief state (`facts`, `narrative`, `chat`/`mailbox` bridge) to a target Chief workspace (strictly keeping `flippedPrecipitatedIds = []`). */
export function deployChiefWorkspaceState(deps, {
  fromRootId = '',
  toRootId = '',
  fromTitle = '',
  customText = '',
  objective = '',
} = {}) {
  const fromKey = String(fromRootId || 'global').trim() || 'global'
  const toKey = String(toRootId || '').trim()
  if (!toKey) return { ok: false, error: '目标会话 ID 不能为空' }

  return mutateChiefState((state) => {
    const fromWs = ensureWorkspace(state, fromKey)
    const toWs = ensureWorkspace(state, toKey)

    const existingTexts = new Set(toWs.facts.map(f => f.text.trim()))
    let copiedFacts = 0
    for (const f of fromWs.facts) {
      if (!f || !f.text) continue
      const norm = f.text.trim()
      if (existingTexts.has(norm)) continue
      existingTexts.add(norm)
      toWs.facts.push({
        ...f,
        id: nextId('fact'),
        originRootId: toKey === 'global' ? (f.originRootId || '') : toKey,
        peerRootIds: [],
        source: f.source || `移交自 ${fromTitle || fromKey}`,
        updatedAt: Date.now(),
      })
      copiedFacts += 1
    }
    if (toWs.facts.length > FACTS_CAP) {
      const pinned = toWs.facts.filter(f => f.pinned)
      const rest = toWs.facts.filter(f => !f.pinned).slice(-(FACTS_CAP - pinned.length))
      toWs.facts = [...pinned, ...rest].slice(-FACTS_CAP)
    }

    if (fromWs.narrative && fromWs.narrative.text && !toWs.narrative.text) {
      toWs.narrative = {
        ...fromWs.narrative,
        hash: fromWs.narrative.hash || '',
        clusterSig: toKey,
        at: Date.now(),
      }
    }

    const briefLines = [
      `- 【跨会话接力部署】本会话助手状态已自 **${fromTitle || fromKey}** 系统级一键移交部署完成（新对话默认以 **L0 · 顾问模式** 安全启动）。`,
      objective ? `- 【继承总目标】${clamp(objective, 180)}` : '',
      copiedFacts > 0 ? `- 【继承纪律与事实】共继承 **${copiedFacts} 条**核心记忆与纪律。` : '',
      customText ? `- 【附带交接叮嘱】${clamp(customText, 240)}` : '',
    ].filter(Boolean).join('\n')

    const mailItem = normalizeMail({
      id: nextId('mail'),
      from: 'DSH 助手 (接力部署)',
      fromSession: fromKey,
      to: 'lead',
      toSession: toKey,
      subject: `跨会话助手部署：自 ${fromTitle || fromKey}`,
      text: briefLines,
      mode: 'silent',
      deliveredPhysical: false,
      at: Date.now(),
    })
    if (mailItem) {
      toWs.mailbox.push(mailItem)
      if (toWs.mailbox.length > MAIL_CAP) toWs.mailbox = toWs.mailbox.slice(-MAIL_CAP)
    }

    toWs.chat.push({
      id: nextId('chat'),
      role: 'chief',
      text: briefLines,
      actions: ['系统接力部署', '默认 L0 顾问', ...(copiedFacts > 0 ? [`继承记忆 ×${copiedFacts}`] : [])],
      at: Date.now(),
    })
    if (toWs.chat.length > CHAT_CAP) toWs.chat = toWs.chat.slice(-CHAT_CAP)

    // Clone safe workspace chief config (model, effort, tactical preferences), ALWAYS forcing intervention=false, runMode='off' & L0 advisor!
    const fromCfg = resolveWorkspaceConfig(state, fromKey)
    toWs.config = {
      modelRef: fromCfg.modelRef || '',
      paceMode: 'manual',
      runMode: 'off',
      thinkingEffort: fromCfg.thinkingEffort || 'auto',
      teamEffortMode: fromCfg.teamEffortMode || 'auto',
      managedIdleTimeoutMs: fromCfg.managedIdleTimeoutMs || DEFAULT_MANAGED_IDLE_TIMEOUT_MS,
      permissionMode: DEFAULT_CHIEF_PERMISSION_MODE,
      autoPilot: false,
      autoReview: false,
      tacticalModes: {
        ...normalizeTacticalModes(fromCfg.tacticalModes),
        intervention: false,
      },
    }
    toWs.chiefRiskAck = null
    toWs.pendingApprovals = []
    toWs.pendingElevation = null
    pushAuditToWs(toWs, {
      mode: DEFAULT_CHIEF_PERMISSION_MODE,
      stage: 'deploy',
      decision: 'reset_to_l0',
      operation: '跨会话接力部署',
      target: toKey,
      reason: '新对话强制从最低档 L0 顾问模式安全启动并清空高权限状态',
      outcome: 'ok',
      by: 'deploy',
    })
    toWs.runtimeGuard.interventionTurns = 0
    toWs.runtimeGuard.unchangedCount = 0
    toWs.runtimeGuard.circuitBroken = false
    toWs.runtimeGuard.circuitReason = ''
    toWs.runtimeGuard.circuitKind = ''
    toWs.runtimeGuard.circuitDetail = ''

    // Strictly keep precipitated cold vault isolated at 0-token default in destination session!
    toWs.flippedPrecipitatedIds = []

    return {
      ok: true,
      copiedFacts,
      narrativeCopied: Boolean(fromWs.narrative && fromWs.narrative.text),
      flippedPrecipitatedIds: [],
      config: { ...toWs.config, tacticalModes: { ...toWs.config.tacticalModes } },
    }
  })
}

/* -------------------------------------------------------------------------- */
/* Chief Command Bar: All-Seeing Strategist + Relay + Bounds + Board Ops  */
/* -------------------------------------------------------------------------- */


export function updateChiefConfig(patch) {
  return applyUpdateChiefConfig(patch, { mutateChiefState, ensureWorkspace, pushAuditToWs })
}

function pushFactHistorySnapshot(target, by = 'user') {
  if (!target || typeof target !== 'object') return
  const snap = {
    text: clamp(target.text || '', FACT_TEXT_MAX),
    category: target.category || 'discipline',
    origin: normalizeMemoryOrigin(target.origin, target.by === 'user' ? 'user' : 'shared'),
    pinned: Boolean(target.pinned),
    supersededBy: typeof target.supersededBy === 'string' ? target.supersededBy : '',
    supersededReason: typeof target.supersededReason === 'string' ? target.supersededReason : '',
    savedAt: Number(target.updatedAt) || Date.now(),
    by: clamp(by || target.by || 'user', 36),
  }
  const prev = Array.isArray(target.history) ? target.history : []
  target.history = [snap, ...prev].slice(0, 5)
}

export function mutateChiefFact(deps, {
  sessionId,
  op,
  id,
  text,
  category,
  pinned,
  origin,
  slot,
  replaces,
  supersededReason,
  versionIndex,
}) {
  const rootId = deps.resolveRootSessionId(sessionId) || String(sessionId || 'global')
  return mutateChiefState((state) => {
    const ws = ensureMissionWorkspace(state, rootId)
    const incomingOrigin = normalizeMemoryOrigin(origin, op === 'add' ? 'user' : 'shared')
    const hasExplicitOrigin = origin !== undefined && origin !== ''
    const normSlot = normalizeMemorySlot(slot)

    if (op === 'add') {
      const cat = category || 'discipline'
      const cleanTxt = clamp(text, FACT_TEXT_MAX)
      if (!cleanTxt || secretLike(cleanTxt)) return { ok: false, error: '条目无效或包含敏感凭据' }

      const replaceIds = Array.isArray(replaces)
        ? replaces.map(x => String(x || '').trim()).filter(Boolean)
        : (typeof replaces === 'string' && replaces.trim() ? [replaces.trim()] : [])
      const replaceTargets = replaceIds.map(rid => ws.facts.find(f => f.id === rid)).filter(Boolean)
      for (const oldFact of replaceTargets) {
        const auth = canOriginOverwrite(oldFact.origin, incomingOrigin)
        if (!auth.allowed) {
          return { ok: false, blocked: true, code: auth.code, error: auth.reason }
        }
      }

      if (normSlot) {
        const slotTarget = ws.facts.find(f => f.slot === normSlot && !f.supersededBy)
        if (slotTarget) {
          const auth = canOriginOverwrite(slotTarget.origin, incomingOrigin)
          if (!auth.allowed) {
            return { ok: false, blocked: true, code: auth.code, error: auth.reason }
          }
          pushFactHistorySnapshot(slotTarget, incomingOrigin === 'ai' ? 'chief' : 'user')
          slotTarget.text = cleanTxt
          if (category) slotTarget.category = cat
          slotTarget.origin = incomingOrigin
          slotTarget.pinned = typeof pinned === 'boolean' ? sanitizeOriginPin(incomingOrigin, pinned) : slotTarget.pinned
          slotTarget.updatedAt = Date.now()
          return { ok: true, fact: slotTarget, updatedExisting: true }
        }
      }

      const activeCluster = getLinkedCluster(state, rootId)
      const missionRoot = rootId === 'global' ? '' : resolveMissionKey(rootId)
      const selfOrigins = new Set([rootId, missionRoot].filter(Boolean))
      const fact = normalizeFact({
        text: cleanTxt,
        category: cat,
        by: incomingOrigin === 'ai' ? 'chief' : 'user',
        origin: incomingOrigin,
        slot: normSlot,
        pinned: sanitizeOriginPin(incomingOrigin, Boolean(pinned)),
        originRootId: missionRoot,
        peerRootIds: cat === 'team' ? activeCluster.filter(pid => pid && !selfOrigins.has(pid)) : [],
      })
      if (!fact) return { ok: false, error: '条目无效或包含敏感凭据' }
      ws.facts.push(fact)
      for (const oldFact of replaceTargets) {
        pushFactHistorySnapshot(oldFact, incomingOrigin === 'ai' ? 'chief' : 'user')
        oldFact.supersededBy = fact.id
        oldFact.supersededReason = clamp(supersededReason || `已被 ${fact.id} 替代`, 160)
        oldFact.updatedAt = Date.now()
      }
      if (ws.facts.length > FACTS_CAP) ws.facts = ws.facts.slice(-FACTS_CAP)
      return { ok: true, fact }
    }

    const target = ws.facts.find(f => f.id === id)
    if (!target) return { ok: false, error: '未找到该记忆条目' }

    if (hasExplicitOrigin) {
      const auth = canOriginOverwrite(target.origin, incomingOrigin)
      if (!auth.allowed) {
        return { ok: false, blocked: true, code: auth.code, error: auth.reason }
      }
    }

    if (op === 'remove') {
      ws.facts = ws.facts.filter(f => f.id !== id)
      return { ok: true }
    }
    if (op === 'pin') {
      if (hasExplicitOrigin && incomingOrigin === 'ai' && Boolean(pinned)) {
        return { ok: false, blocked: true, code: 'ORIGIN_AUTHORITY_DENIED', error: 'AI 推断不可强行置顶定论' }
      }
      pushFactHistorySnapshot(target, hasExplicitOrigin && incomingOrigin === 'ai' ? 'chief' : 'user')
      target.pinned = Boolean(pinned)
      target.updatedAt = Date.now()
      return { ok: true, fact: target }
    }
    if (op === 'edit') {
      const clean = clamp(text, FACT_TEXT_MAX)
      if (!clean || secretLike(clean)) return { ok: false, error: '内容无效或包含敏感凭据' }
      pushFactHistorySnapshot(target, hasExplicitOrigin && incomingOrigin === 'ai' ? 'chief' : 'user')
      target.text = clean
      if (category) target.category = category
      if (normSlot) target.slot = normSlot
      target.updatedAt = Date.now()
      return { ok: true, fact: target }
    }
    if (op === 'rollback') {
      const historyList = Array.isArray(target.history) ? target.history : []
      const vIdx = Math.max(0, Math.floor(Number(versionIndex) || 0))
      const snap = historyList[vIdx]
      if (!snap) return { ok: false, error: `历史快照版本 [${vIdx}] 不存在` }
      pushFactHistorySnapshot(target, 'user')
      target.text = snap.text || target.text
      target.category = snap.category || target.category
      target.pinned = Boolean(snap.pinned)
      target.supersededBy = snap.supersededBy || ''
      target.supersededReason = snap.supersededReason || ''
      target.updatedAt = Date.now()
      return { ok: true, fact: target, rolledBackFrom: { versionIndex: vIdx, savedAt: snap.savedAt } }
    }
    return { ok: false, error: '未知操作: ' + op }
  })
}


export function recordWorkspaceAlertEvent(rootSessionId, spec = {}) {
  return applyRecordWorkspaceAlertEvent(rootSessionId, spec, { mutateChiefState, ensureWorkspace })
}

export function checkManagedBudgetBeforeCall(rootSessionId, reasonKind = '', budgetOpts = {}) {
  return applyCheckManagedBudgetBeforeCall(rootSessionId, reasonKind, { loadChiefState, mutateChiefState, ensureWorkspace, pushAuditToWs }, budgetOpts)
}

export function authorizeManagedProviderAttempt(rootSessionId, attemptOpts = {}) {
  return applyAuthorizeManagedProviderAttempt(rootSessionId, attemptOpts, { mutateChiefState, ensureWorkspace })
}

export function renewManagedReservationLease(rootSessionId, reservationId = '') {
  return applyRenewManagedReservationLease(rootSessionId, reservationId, { mutateChiefState, ensureWorkspace })
}

export function recordChiefLlmUsage(rootSessionId, {
  reasonKind = '',
  tierRole = '',
  modelRef = '',
  inputTokens = 0,
  outputTokens = 0,
  estimated = false,
  ok = true,
  status = '',
  reservationId = '',
  reservationGeneration = 0,
  providerAttempts = 0,
} = {}) {
  return applyRecordChiefLlmUsage(
    rootSessionId,
    { reasonKind, tierRole, modelRef, inputTokens, outputTokens, estimated, ok, status, reservationId, reservationGeneration, providerAttempts },
    { mutateChiefState, ensureWorkspace, pushAuditToWs },
  )
}

export function setBubbleHarnessMembership(rootId, { provider, label = '', role = '', joined = true } = {}) {
  return applySetBubbleHarnessMembership(rootId, { provider, label, role, joined }, { mutateChiefState, ensureWorkspace, pushAuditToWs })
}

export function setBubbleManualLock(rootId, { locked = false, reason = '' } = {}) {
  return applySetBubbleManualLock(rootId, { locked, reason }, { mutateChiefState, ensureWorkspace, pushAuditToWs })
}
