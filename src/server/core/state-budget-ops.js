/**
 * state-budget-ops.js — Managed budget circuit breaker, reservation leases, and LLM usage ledger helpers.
 * Extracted from state-config-ops.js.
 */
import {
  DEFAULT_CHIEF_PERMISSION_MODE,
  CHIEF_PERMISSION_META,
  normalizePermissionMode,
  permissionRank,
  appendAuditJsonlRecord,
  validatePolicyPluginList,
} from '../safety/index.js'
import {
  CHAT_CAP,
  CHIEF_RUN_MODES,
  DEFAULT_MANAGED_IDLE_TIMEOUT_MS,
  LLM_LEDGER_RECENT_CAP,
  DEFAULT_FINAL_GATE_RESERVE_CALLS,
  MANAGED_BUDGET_CALLS_MAX,
  FINAL_GATE_RESERVE_MAX,
  SUMMARY_MAX_TOKENS,
  isFinalGateReasonKind,
  DEFAULT_MANAGED_BUDGET_MAX_CALLS,
  DEFAULT_MANAGED_BUDGET_MAX_TOKENS,
  CHIEF_SCENARIO_PRESETS,
  normalizeUiLang,
  normalizeManagedBudgetCalls,
  normalizeManagedBudgetTokens,
  classifyChiefLlmCategory,
  LLM_LEDGER_CALLS_MAX,
  LLM_LEDGER_TOKENS_MAX,
  emptyLlmLedger,
  normalizeLlmLedger,
  summarizeLlmLedger,
  pushAlertEventToWs,
  normalizeRunMode,
  normalizeThinkingEffort,
  normalizeOptionalThinkingEffort,
  normalizeTeamEffortMode,
  nextId,
  clamp,
  containsChiefNameSecret,
  normalizeChiefName,
  normalizeChatterMode,
  hasValidChiefRiskAck,
  normalizeAuditEntry,
  COMPACT_PCT_WARN_FLOOR,
  COMPACT_TOKEN_HARD_MIN,
  COMPACT_TOKEN_WARN_FLOOR,
  formatCompactTokenShort,
  parseCompactTokensInput,
  resolveWorkspaceConfig,
  normalizeTacticalModes,
  normalizeBubbleHarness,
  normalizeExternalMemoryConfig,
  redactExternalMemoryConfigForUi,
  normalizeTtsConfig,
  redactTtsConfigForUi,
  normalizeSttConfig,
  redactSttConfigForUi,
  normalizePagerConfig,
  redactPagerConfigForUi,
  normalizeExtensionsConfig,
  normalizeUiSkinPref,
  normalizeServerCustomSkin,
  ADVISOR_MODEL_NONE,
  normalizeAdvisorContextTier,
} from './state-schema.js'
import { resolveModelTierRole } from './model-tier-router.js'

export function applyTripManagedBudgetCircuit(state, ws, rootId, reason, { pushAuditToWs } = {}) {
  const now = Date.now()
  const effNow = resolveWorkspaceConfig(state, rootId)
  if (!ws.config || typeof ws.config !== 'object') ws.config = { ...effNow }
  ws.config.runMode = 'off'
  ws.config.paceMode = 'manual'
  ws.config.autoPilot = false
  ws.config.autoReview = false
  ws.config.tacticalModes = { ...normalizeTacticalModes(ws.config.tacticalModes), intervention: false }
  if (rootId === 'global' && state.config && (state.config.runMode === 'managed' || state.config.paceMode === 'auto')) {
    state.config.runMode = 'off'
    state.config.paceMode = 'manual'
    state.config.autoPilot = false
    state.config.autoReview = false
  }
  ws.llmLedger = normalizeLlmLedger(ws.llmLedger)
  ws.llmLedger.managedRun.tripped = true
  ws.llmLedger.managedRun.awaitingResume = true
  ws.llmLedger.managedRun.trippedAt = now
  ws.llmLedger.managedRun.trippedReason = clamp(reason || '已触及托管硬预算上限，自动熔断休眠', 200)
  ws.chat.push({
    id: nextId('chat'),
    role: 'chief',
    kind: 'receipt',
    text: `- 【🛑 托管硬预算熔断】${ws.llmLedger.managedRun.trippedReason}\n- 已自动将运行模式退回「⏸ 关停」（人工问答仍可随时使用），保护 Token 费用。`,
    actions: ['🛑 硬预算熔断'],
    at: now,
  })
  if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
  pushAuditToWs(ws, {
    mode: effNow.permissionMode,
    stage: 'budget_guard',
    rule: 'managed_budget_exceeded',
    decision: 'tripped',
    operation: '托管硬预算上限熔断',
    target: rootId,
    reason: ws.llmLedger.managedRun.trippedReason,
    outcome: 'blocked',
    by: 'chief',
  }, rootId)
  pushAlertEventToWs(ws, {
    kind: 'budget_circuit_break',
    level: 'danger',
    title: '🛑 托管已达预算上限并熔断',
    body: ws.llmLedger.managedRun.trippedReason,
    dedupeKey: `budget:${rootId}:${ws.llmLedger.managedRun.startedAt || 0}`,
    at: now,
  })
  return ws.llmLedger.managedRun.trippedReason
}

const RESERVATION_TTL_MS = 10 * 60_000
const LIVE_PID_LEASE_TTL_MS = 30 * 60_000
const OFF_MODE_EXEMPT_REASONS = new Set(['strong_intervention', 'advisor_consult'])
const liveInProcessReservations = new Map()

function isProcessPidAlive(pid) {
  const n = Number(pid) || 0
  if (n <= 0) return false
  try {
    process.kill(n, 0)
    return true
  } catch (err) {
    return Boolean(err && err.code === 'EPERM')
  }
}

export function clearLiveReservationsForRoot(rootId, minValidGen = Infinity) {
  for (const [id, meta] of liveInProcessReservations.entries()) {
    if (meta && meta.rootId === rootId && meta.generation < minValidGen) {
      liveInProcessReservations.delete(id)
    }
  }
}

function prunePoolReservations(mr, gen, now, rootId) {
  if (!mr.pendingByPool || typeof mr.pendingByPool !== 'object') {
    mr.pendingByPool = { regular: [], dream: [], finalGate: [] }
  }
  for (const poolName of ['regular', 'dream', 'finalGate']) {
    const arr = Array.isArray(mr.pendingByPool[poolName]) ? mr.pendingByPool[poolName] : []
    mr.pendingByPool[poolName] = arr.filter((r) => {
      if (!r || r.generation !== gen) {
        if (r && r.id) liveInProcessReservations.delete(r.id)
        return false
      }
      // 本进程仍在途等待响应的活跃预占，绝不能因为超过 600s TTL 而被淘汰
      if (liveInProcessReservations.has(r.id)) return true
      const leaseTs = Number(r.leaseAt) || Number(r.reservedAt) || 0
      // 跨进程场景：若持有预占的外部进程仍在存活且租约未超时，绝不能在超过 600s 时被另一进程误淘汰
      if (r.pid > 0 && r.pid !== process.pid) {
        if (!isProcessPidAlive(r.pid)) return false
        return (now - leaseTs) <= LIVE_PID_LEASE_TTL_MS
      }
      const alive = (now - leaseTs) <= RESERVATION_TTL_MS
      if (!alive && r.id) liveInProcessReservations.delete(r.id)
      return alive
    })
  }
  clearLiveReservationsForRoot(rootId, gen)
}

export function applyRenewManagedReservationLease(rootSessionId, reservationId = '', { mutateChiefState, ensureWorkspace }) {
  const rootId = String(rootSessionId || 'global').trim() || 'global'
  const rid = String(reservationId || '').trim()
  if (!rid) return { ok: false }
  const now = Date.now()
  return mutateChiefState((state) => {
    const ws = ensureWorkspace(state, rootId)
    ws.llmLedger = normalizeLlmLedger(ws.llmLedger)
    const mr = ws.llmLedger.managedRun
    const pools = mr.pendingByPool || {}
    for (const poolName of ['regular', 'dream', 'finalGate']) {
      const arr = Array.isArray(pools[poolName]) ? pools[poolName] : []
      const hit = arr.find(r => r && r.id === rid)
      if (hit) {
        hit.leaseAt = now
        return { ok: true, leaseAt: now }
      }
    }
    return { ok: false }
  })
}

export function applyCheckManagedBudgetBeforeCall(rootSessionId, reasonKind = '', { mutateChiefState, ensureWorkspace, pushAuditToWs }, budgetOpts = {}) {
  const rootId = String(rootSessionId || 'global').trim() || 'global'
  const rk = String(reasonKind || '').trim().toLowerCase()
  const category = classifyChiefLlmCategory(rk)
  if (category !== 'review' && category !== 'dream') {
    return { allowed: true, category }
  }
  const now = Date.now()
  return mutateChiefState((state) => {
    const ws = ensureWorkspace(state, rootId)
    const effCfg = resolveWorkspaceConfig(state, rootId)
    ws.llmLedger = normalizeLlmLedger(ws.llmLedger)
    const mr = ws.llmLedger.managedRun
    const gen = Math.max(1, Number(mr.generation) || 1)
    mr.generation = gen
    prunePoolReservations(mr, gen, now, rootId)

    // P0-08: 急停拦截优先于一切后台及终检调用，禁止 stopped=true 时绕过已耗尽的终检保底池
    if (effCfg.stopped) {
      return {
        allowed: false,
        tripped: false,
        stopped: true,
        runModeOff: true,
        category,
        reason: '当前已触发急停开关，已拦截所有后台与终检 LLM 调用',
      }
    }

    if (isFinalGateReasonKind(rk)) {
      if (effCfg.runMode === 'managed' || mr.tripped || mr.awaitingResume || mr.startedAt > 0) {
        const reserve = Math.min(FINAL_GATE_RESERVE_MAX, Math.max(1, Number(mr.finalGateReserve) || DEFAULT_FINAL_GATE_RESERVE_CALLS))
        const effFinal = (mr.finalGateCalls || 0) + mr.pendingByPool.finalGate.length
        if (effFinal >= reserve) {
          return {
            allowed: false,
            tripped: (mr.finalGateCalls || 0) >= reserve,
            capacityFull: (mr.finalGateCalls || 0) < reserve,
            finalGateExhausted: true,
            category,
            reason: `完工终检保底池已用尽 (${effFinal}/${reserve} 次)`,
          }
        }
        const reservationId = nextId('res')
        mr.pendingByPool.finalGate.push({
          id: reservationId,
          generation: gen,
          pool: 'finalGate',
          reservedAt: now,
          leaseAt: now,
          reservedTokens: 0,
          pid: process.pid,
        })
        liveInProcessReservations.set(reservationId, { rootId, pool: 'finalGate', generation: gen })
        return {
          allowed: true,
          category,
          reservedFinalGate: true,
          reservationId,
          reservationGeneration: gen,
        }
      }
      return { allowed: true, category, reservedFinalGate: true }
    }

    if (mr.tripped && effCfg.runMode !== 'patrol') {
      return {
        allowed: false,
        tripped: true,
        category,
        reason: mr.trippedReason || '本轮托管硬预算已触发熔断，请重置计数后再继续',
      }
    }
    const isManagedClosedOff = effCfg.runMode === 'off' && (mr.awaitingResume || (mr.startedAt || 0) > 0)
    if (isManagedClosedOff && !OFF_MODE_EXEMPT_REASONS.has(rk)) {
      return {
        allowed: false,
        tripped: false,
        runModeOff: true,
        category,
        reason: '当前处于关停待恢复状态，请重新切回「托管」或「巡逻」模式后再执行后台调用',
      }
    }
    if (effCfg.runMode !== 'managed') {
      return { allowed: true, category }
    }

    const maxCalls = normalizeManagedBudgetCalls(effCfg.managedBudgetMaxCalls)
    const maxTokens = normalizeManagedBudgetTokens(effCfg.managedBudgetMaxTokens)
    const inFlightDream = mr.pendingByPool.dream.length
    const inFlightRegular = mr.pendingByPool.regular.length + inFlightDream
    const effCalls = (mr.calls || 0) + inFlightRegular
    const effDream = (mr.dreamCalls || 0) + inFlightDream
    const inFlightTokens = mr.pendingByPool.regular.reduce((sum, r) => sum + (Number(r.reservedTokens) || 0), 0)
      + mr.pendingByPool.dream.reduce((sum, r) => sum + (Number(r.reservedTokens) || 0), 0)

    if (mr.tripped || (maxCalls > 0 && (mr.calls || 0) >= maxCalls) || (maxTokens > 0 && (mr.tokens || 0) >= maxTokens)) {
      const hardReason = mr.tripped
        ? (mr.trippedReason || '本轮托管硬预算已触发熔断，请重置计数后再继续')
        : (maxCalls > 0 && (mr.calls || 0) >= maxCalls
            ? `托管后台 LLM 调用已达上限 ${mr.calls}/${maxCalls} 次`
            : `托管后台 Token 消耗已达上限 ${formatCompactTokenShort(mr.tokens)}/${formatCompactTokenShort(maxTokens)}`)
      const trippedReason = applyTripManagedBudgetCircuit(state, ws, rootId, hardReason, { pushAuditToWs })
      return { allowed: false, tripped: true, category, reason: trippedReason }
    }

    if (category === 'dream' && maxCalls >= 10) {
      const dreamCap = Math.max(2, Math.floor(maxCalls * 0.2))
      const dreamRemainFloor = 5
      if (effDream >= dreamCap) {
        return {
          allowed: false,
          dreamCapped: true,
          tripped: false,
          category,
          reason: `后台巡检子配额已达上限 (${effDream}/${dreamCap} 次)，已保留常规督导与完工终检配额`,
        }
      }
      if ((maxCalls - effCalls) <= dreamRemainFloor) {
        return {
          allowed: false,
          dreamCapped: true,
          tripped: false,
          category,
          reason: `常规托管余量仅剩 ${Math.max(0, maxCalls - effCalls)} 次，已暂停后台巡检为督导与终检让路`,
        }
      }
    }

    // 区分“临时并发占满”与“已结算硬耗尽”：在途未结算占满仅返回 capacityFull，绝不永久熔断
    if (maxCalls > 0 && effCalls >= maxCalls) {
      return {
        allowed: false,
        tripped: false,
        capacityFull: true,
        category,
        reason: `当前并发在途调用已占满托管配额 (${effCalls}/${maxCalls} 次)，请等待结算或取消后重试`,
      }
    }

    let reservedTokens = 0
    let hardMaxOutputTokens = 0
    if (maxTokens > 0) {
      const estIn = Math.max(0, Math.round(Number(budgetOpts.estimatedInputTokens) || 0))
      const rawOutCap = Math.max(1, Math.round(Number(budgetOpts.maxTokens) || SUMMARY_MAX_TOKENS))
      const explicitOut = Boolean(budgetOpts.maxTokensExplicit)
      const remainAvail = Math.max(0, maxTokens - ((mr.tokens || 0) + inFlightTokens))

      let effectiveMaxTokens = rawOutCap
      // 若调用方未显式固定 maxTokens，仅按“输入全额 + 真实可承担输出上限”收缩 maxTokens 并同步下传给模型调用层
      if (!explicitOut && maxCalls > 0 && maxTokens >= maxCalls * 4000) {
        const perCallShare = Math.floor(maxTokens / maxCalls)
        if (estIn + 2048 <= perCallShare) {
          effectiveMaxTokens = Math.min(rawOutCap, Math.max(2048, perCallShare - estIn))
        }
      }
      if (estIn + effectiveMaxTokens > remainAvail) {
        if (!explicitOut && maxTokens >= 20_000 && (remainAvail - estIn) >= 2048) {
          effectiveMaxTokens = remainAvail - estIn
        } else if (!explicitOut && (mr.tokens || 0) === 0 && inFlightTokens === 0 && maxTokens < rawOutCap && estIn < maxTokens) {
          effectiveMaxTokens = Math.max(1, maxTokens - estIn)
        } else {
          return {
            allowed: false,
            tripped: false,
            capacityFull: inFlightTokens > 0,
            tokenCapacityFull: inFlightTokens > 0,
            tokenInsufficient: inFlightTokens === 0,
            category,
            reason: `剩余 Token 硬预算 (${formatCompactTokenShort(remainAvail)}) 不足以覆盖本单预计消耗 (${formatCompactTokenShort(estIn + effectiveMaxTokens)})`,
          }
        }
      }
      reservedTokens = estIn + effectiveMaxTokens
      hardMaxOutputTokens = effectiveMaxTokens
    }

    const targetPool = category === 'dream' ? 'dream' : 'regular'
    const poolLimit = MANAGED_BUDGET_CALLS_MAX
    if (mr.pendingByPool[targetPool].length >= poolLimit) {
      return {
        allowed: false,
        tripped: false,
        capacityFull: true,
        category,
        reason: `当前在途池容量已达上限 (${poolLimit})，请等待在途请求返回`,
      }
    }
    const reservationId = nextId('res')
    mr.pendingByPool[targetPool].push({
      id: reservationId,
      generation: gen,
      pool: targetPool,
      reservedAt: now,
      leaseAt: now,
      reservedTokens,
      pid: process.pid,
    })
    liveInProcessReservations.set(reservationId, { rootId, pool: targetPool, generation: gen })
    return {
      allowed: true,
      category,
      reservedTokens,
      ...(hardMaxOutputTokens > 0 ? { hardMaxOutputTokens } : {}),
      reservationId,
      reservationGeneration: gen,
    }
  })
}

export function applyAuthorizeManagedProviderAttempt(rootSessionId, attemptOpts = {}, { mutateChiefState, ensureWorkspace }) {
  const rootId = String(rootSessionId || 'global').trim() || 'global'
  const rk = String(attemptOpts.reasonKind || '').trim().toLowerCase()
  const category = classifyChiefLlmCategory(rk)
  const rid = String(attemptOpts.reservationId || '').trim()
  const resGen = Math.max(0, Math.round(Number(attemptOpts.reservationGeneration) || 0))
  const consumedSoFar = Math.max(0, Math.round(Number(attemptOpts.consumedTokensSoFar) || 0))
  const isRetry = Boolean(attemptOpts.isRetry)
  const now = Date.now()
  return mutateChiefState((state) => {
    const ws = ensureWorkspace(state, rootId)
    const effCfg = resolveWorkspaceConfig(state, rootId)
    ws.llmLedger = normalizeLlmLedger(ws.llmLedger)
    const mr = ws.llmLedger.managedRun
    const currentGen = Math.max(1, Number(mr.generation) || 1)
    mr.generation = currentGen

    // 无论处于何种模式或池，实际发往供应商前都必须重新检查急停状态
    if (effCfg.stopped && (category === 'review' || category === 'dream')) {
      return {
        allowed: false,
        stopped: true,
        category,
        reason: '当前已触发急停开关，已中止后续模型请求与重试',
      }
    }

    if (resGen > 0 && resGen !== currentGen) {
      return {
        allowed: false,
        staleGeneration: true,
        category,
        reason: '托管预算已重置，旧请求禁止继续重试或切换模型',
      }
    }

    if (category !== 'review' && category !== 'dream') {
      return { allowed: true, category }
    }

    let matchedReservation = null
    if (rid) {
      for (const poolName of ['regular', 'dream', 'finalGate']) {
        const arr = mr.pendingByPool && Array.isArray(mr.pendingByPool[poolName]) ? mr.pendingByPool[poolName] : []
        const hit = arr.find(r => r && r.id === rid)
        if (hit) {
          hit.leaseAt = now
          matchedReservation = hit
          break
        }
      }
    }

    if (isFinalGateReasonKind(rk)) {
      return { allowed: true, category }
    }

    if (mr.tripped && effCfg.runMode !== 'patrol') {
      return {
        allowed: false,
        tripped: true,
        category,
        reason: mr.trippedReason || '本轮托管硬预算已触发熔断',
      }
    }

    const isManagedClosedOff = effCfg.runMode === 'off' && (mr.awaitingResume || (mr.startedAt || 0) > 0)
    if (isManagedClosedOff && !OFF_MODE_EXEMPT_REASONS.has(rk)) {
      return {
        allowed: false,
        runModeOff: true,
        category,
        reason: '当前处于关停待恢复状态，已中止后续模型重试',
      }
    }

    if (effCfg.runMode !== 'managed') {
      return { allowed: true, category }
    }

    const maxTokens = normalizeManagedBudgetTokens(effCfg.managedBudgetMaxTokens)
    if (maxTokens <= 0) {
      return { allowed: true, category }
    }

    let otherInFlightTokens = 0
    for (const poolName of ['regular', 'dream']) {
      const arr = mr.pendingByPool && Array.isArray(mr.pendingByPool[poolName]) ? mr.pendingByPool[poolName] : []
      for (const r of arr) {
        if (!r || r.generation !== currentGen) continue
        if (rid && r.id === rid) continue
        otherInFlightTokens += Math.max(0, Number(r.reservedTokens) || 0)
      }
    }

    const remainForNext = maxTokens - ((mr.tokens || 0) + otherInFlightTokens + consumedSoFar)
    const estIn = Math.max(0, Math.round(Number(attemptOpts.estimatedInputTokens) || 0))
    const rawOutCap = Math.max(1, Math.round(Number(attemptOpts.requestedMaxTokens) || SUMMARY_MAX_TOKENS))
    const explicitOut = Boolean(attemptOpts.maxTokensExplicit)

    // 首次请求与后续重试统一执行完整余额校验（防止模型列表解析期下调预算导致首次请求超支）
    let allowedOut = rawOutCap
    if (estIn + allowedOut > remainForNext) {
      if (!explicitOut && (remainForNext - estIn) >= 256) {
        allowedOut = remainForNext - estIn
      } else {
        return {
          allowed: false,
          tokenInsufficient: true,
          category,
          reason: `剩余 Token 硬预算 (${formatCompactTokenShort(Math.max(0, remainForNext))}) 不足以覆盖本单预计消耗 (${formatCompactTokenShort(estIn + rawOutCap)})`,
        }
      }
    }

    if (matchedReservation) {
      const nextReserve = Math.max(0, consumedSoFar + estIn + allowedOut)
      matchedReservation.reservedTokens = nextReserve
      matchedReservation.leaseAt = now
    }

    return {
      allowed: true,
      category,
      hardMaxOutputTokens: allowedOut,
    }
  })
}

export function applyRecordChiefLlmUsage(rootSessionId, {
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
} = {}, { mutateChiefState, ensureWorkspace, pushAuditToWs }) {
  const rootId = String(rootSessionId || 'global').trim() || 'global'
  const category = classifyChiefLlmCategory(reasonKind)
  const effectiveTierRole = (tierRole === 'advisor' || tierRole === 'chief')
    ? tierRole
    : resolveModelTierRole({ reasonKind }).role
  const inTok = Math.min(LLM_LEDGER_TOKENS_MAX, Math.max(0, Math.round(Number(inputTokens) || 0)))
  const outTok = Math.min(LLM_LEDGER_TOKENS_MAX, Math.max(0, Math.round(Number(outputTokens) || 0)))
  const totTok = Math.min(LLM_LEDGER_TOKENS_MAX, inTok + outTok)
  const attemptsCount = Math.max(0, Math.round(Number(providerAttempts) || 0))
  const now = Date.now()
  const callStatus = status || (ok === false ? 'failed' : 'completed')
  if (reservationId) liveInProcessReservations.delete(reservationId)
  return mutateChiefState((state) => {
    const ws = ensureWorkspace(state, rootId)
    const effCfg = resolveWorkspaceConfig(state, rootId)
    ws.llmLedger = normalizeLlmLedger(ws.llmLedger)
    const ledger = ws.llmLedger
    const mr = ledger.managedRun
    const currentGen = Math.max(1, Number(mr.generation) || 1)
    mr.generation = currentGen
    if (!mr.pendingByPool || typeof mr.pendingByPool !== 'object') {
      mr.pendingByPool = { regular: [], dream: [], finalGate: [] }
    }

    let matchedReservation = null
    if (reservationId) {
      for (const poolName of ['regular', 'dream', 'finalGate']) {
        const arr = mr.pendingByPool[poolName]
        if (!Array.isArray(arr)) continue
        const idx = arr.findIndex(r => r && r.id === reservationId)
        if (idx >= 0) {
          matchedReservation = arr[idx]
          arr.splice(idx, 1)
          break
        }
      }
    }

    const genMismatch = Boolean(reservationGeneration > 0 && reservationGeneration !== currentGen)
    if (callStatus === 'aborted') {
      if (!genMismatch) {
        mr.abortedCalls = Math.min(LLM_LEDGER_CALLS_MAX, (mr.abortedCalls || 0) + 1)
      }
      // 仅当取消/急停前已完成过真实请求且产生实际 Token 消耗时才计入账本，纯在途取消绝不占用 calls 配额
      if (totTok <= 0) {
        return {
          ok: true,
          aborted: true,
          staleGeneration: genMismatch,
          category,
          tripped: false,
          trippedReason: '',
          ledger: summarizeLlmLedger(ledger, effCfg),
        }
      }
    }

    ledger.totalCalls = Math.min(LLM_LEDGER_CALLS_MAX, ledger.totalCalls + 1)
    ledger.totalInputTokens = Math.min(LLM_LEDGER_TOKENS_MAX, ledger.totalInputTokens + inTok)
    ledger.totalOutputTokens = Math.min(LLM_LEDGER_TOKENS_MAX, ledger.totalOutputTokens + outTok)
    ledger.totalTokens = Math.min(LLM_LEDGER_TOKENS_MAX, ledger.totalTokens + totTok)
    if (!ledger.byCategory[category]) ledger.byCategory[category] = { calls: 0, tokens: 0 }
    ledger.byCategory[category].calls = Math.min(LLM_LEDGER_CALLS_MAX, ledger.byCategory[category].calls + 1)
    ledger.byCategory[category].tokens = Math.min(LLM_LEDGER_TOKENS_MAX, ledger.byCategory[category].tokens + totTok)
    if (!ledger.byRole || typeof ledger.byRole !== 'object') {
      ledger.byRole = {
        chief: { calls: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
        advisor: { calls: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 },
      }
    }
    const roleStat = ledger.byRole[effectiveTierRole] || (ledger.byRole[effectiveTierRole] = { calls: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 })
    roleStat.calls = Math.min(LLM_LEDGER_CALLS_MAX, (roleStat.calls || 0) + 1)
    roleStat.inputTokens = Math.min(LLM_LEDGER_TOKENS_MAX, (roleStat.inputTokens || 0) + inTok)
    roleStat.outputTokens = Math.min(LLM_LEDGER_TOKENS_MAX, (roleStat.outputTokens || 0) + outTok)
    roleStat.totalTokens = Math.min(LLM_LEDGER_TOKENS_MAX, (roleStat.totalTokens || 0) + totTok)
    ledger.recent.push({
      id: nextId('llm'),
      at: now,
      category,
      tierRole: effectiveTierRole,
      reasonKind: clamp(reasonKind || '', 40),
      modelRef: clamp(modelRef || '', 80),
      inputTokens: inTok,
      outputTokens: outTok,
      totalTokens: totTok,
      estimated: Boolean(estimated),
      ok: ok !== false && callStatus !== 'aborted',
    })
    if (ledger.recent.length > LLM_LEDGER_RECENT_CAP) {
      ledger.recent = ledger.recent.slice(-LLM_LEDGER_RECENT_CAP)
    }

    if (genMismatch) {
      return {
        ok: true,
        ...(callStatus === 'aborted' ? { aborted: true } : {}),
        staleGeneration: true,
        category,
        tripped: false,
        trippedReason: '',
        ledger: summarizeLlmLedger(ledger, effCfg),
      }
    }

    const reservationMissingAfterWait = Boolean(reservationId && !matchedReservation)
    if (reservationMissingAfterWait) {
      mr.expiredCalls = Math.min(LLM_LEDGER_CALLS_MAX, (mr.expiredCalls || 0) + 1)
    }

    if (callStatus === 'failed' || ok === false) {
      if (callStatus !== 'aborted') {
        mr.failedCalls = Math.min(LLM_LEDGER_CALLS_MAX, (mr.failedCalls || 0) + 1)
      }
    }

    let trippedReason = ''
    const hasSameGenReservation = Boolean(matchedReservation && matchedReservation.generation === currentGen)
    const reserve = Math.min(FINAL_GATE_RESERVE_MAX, Math.max(1, Number(mr.finalGateReserve) || DEFAULT_FINAL_GATE_RESERVE_CALLS))
    const maxCalls = normalizeManagedBudgetCalls(effCfg.managedBudgetMaxCalls)
    const maxTokens = normalizeManagedBudgetTokens(effCfg.managedBudgetMaxTokens)
    if (isFinalGateReasonKind(reasonKind)) {
      if (hasSameGenReservation || (!effCfg.stopped && !reservationMissingAfterWait && (effCfg.runMode === 'managed' || mr.tripped || mr.startedAt > 0))) {
        if (!mr.startedAt) mr.startedAt = now
        if ((mr.finalGateCalls || 0) < reserve) {
          mr.finalGateCalls = Math.min(LLM_LEDGER_CALLS_MAX, (mr.finalGateCalls || 0) + 1)
        }
        mr.providerAttempts = Math.min(LLM_LEDGER_CALLS_MAX, (mr.providerAttempts || 0) + Math.max(1, attemptsCount))
      }
    } else if ((hasSameGenReservation || (!effCfg.stopped && !reservationMissingAfterWait && effCfg.runMode === 'managed')) && (category === 'review' || category === 'dream')) {
      if (!mr.startedAt) mr.startedAt = now
      if (maxCalls <= 0 || (mr.calls || 0) < maxCalls) {
        mr.calls = Math.min(LLM_LEDGER_CALLS_MAX, mr.calls + 1)
      }
      mr.tokens = Math.min(LLM_LEDGER_TOKENS_MAX, mr.tokens + totTok)
      mr.providerAttempts = Math.min(LLM_LEDGER_CALLS_MAX, (mr.providerAttempts || 0) + Math.max(1, attemptsCount))
      if (category === 'dream') {
        mr.dreamCalls = Math.min(LLM_LEDGER_CALLS_MAX, (mr.dreamCalls || 0) + 1)
      }
      if (!mr.tripped && maxCalls > 0 && mr.calls >= maxCalls) {
        trippedReason = applyTripManagedBudgetCircuit(state, ws, rootId, `托管后台 LLM 调用已达硬预算上限 (${mr.calls}/${maxCalls} 次)`, { pushAuditToWs })
      } else if (!mr.tripped && maxTokens > 0 && mr.tokens >= maxTokens) {
        trippedReason = applyTripManagedBudgetCircuit(state, ws, rootId, `托管后台 Token 消耗已达硬预算上限 (${formatCompactTokenShort(mr.tokens)}/${formatCompactTokenShort(maxTokens)})`, { pushAuditToWs })
      }
    }
    return {
      ok: true,
      ...(callStatus === 'aborted' ? { aborted: true } : {}),
      category,
      tripped: Boolean(ws.llmLedger.managedRun.tripped && trippedReason),
      trippedReason,
      ledger: summarizeLlmLedger(ws.llmLedger, resolveWorkspaceConfig(state, rootId)),
    }
  })
}
