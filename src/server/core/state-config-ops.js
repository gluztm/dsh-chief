/**
 * Config mutation, managed budget circuit, and bubble harness state helpers extracted from chief-state.js.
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

const presenceConfigListeners = new Set()

export function registerPresenceConfigListener(fn) {
  if (typeof fn !== 'function') return () => {}
  presenceConfigListeners.add(fn)
  return () => presenceConfigListeners.delete(fn)
}

function notifyPresenceConfigChange(info) {
  for (const fn of presenceConfigListeners) {
    try { fn(info) } catch {}
  }
}

export function applyUpdateChiefConfig(patch, { mutateChiefState, ensureWorkspace, pushAuditToWs }) {
  const rawInput = patch && typeof patch === 'object' ? patch : {}
  const rawPreset = typeof rawInput.preset === 'string' ? rawInput.preset.trim().toLowerCase() : ''
  const presetSpec = CHIEF_SCENARIO_PRESETS[rawPreset] || null
  const safePatch = presetSpec
    ? {
        ...presetSpec,
        ...rawInput,
        tacticalModes: {
          ...(presetSpec.tacticalModes || {}),
          ...(rawInput.tacticalModes && typeof rawInput.tacticalModes === 'object' ? rawInput.tacticalModes : {}),
        },
      }
    : rawInput
  const sid = String(safePatch.sessionId || safePatch.session || '').trim() || 'global'
  if (typeof safePatch.chiefName === 'string' && containsChiefNameSecret(safePatch.chiefName)) {
    return {
      ok: false,
      blocked: true,
      error: '助手名称检测到疑似密钥/令牌，已硬拦截拒绝写入',
    }
  }
  const GLOBAL_ONLY_CFG_KEYS = new Set([
    'defaultAutoEnableSessions',
    'uiLang',
    'uiSkin',
    'customSkin',
    'notifyEnabled',
    'notifySound',
    'chiefName',
    'chatterMode',
    'externalMemory',
    'tts',
    'stt',
    'remotePager',
    'extensions',
    'presenceDnd',
    'advisorEnabled',
    'advisorDefaultModelRef',
    ...((sid === 'global' || safePatch.advisorScope === 'global') ? ['advisorModelRef', 'advisorThinkingEffort'] : []),
  ])
  const META_CFG_KEYS = new Set([
    'sessionId',
    'session',
    'by',
    'byUser',
    '_fromUiPanel',
    'confirmedDisableSafetyGuard',
    'safetyGuardScope',
    'advisorScope',
  ])
  const payloadKeys = Object.keys(safePatch).filter(k => !META_CFG_KEYS.has(k) && safePatch[k] !== undefined)
  const callerBy = typeof safePatch.by === 'string' ? safePatch.by.trim() : ''
  const isHumanBy = !callerBy || /^(?:user|human|operator|ui_panel)$/i.test(callerBy)
  const isHumanLockCaller = safePatch._fromUiPanel === true
    || (safePatch.byUser === true && isHumanBy)

  const incomingTacticalRaw = safePatch.tacticalModes && typeof safePatch.tacticalModes === 'object'
    ? safePatch.tacticalModes
    : null
  const hasTacticalSafetyField = Boolean(incomingTacticalRaw && typeof incomingTacticalRaw.safetyGuardEnabled === 'boolean')
  const wantsGlobalSafetyToggle = typeof safePatch.globalSafetyGuardEnabled === 'boolean'
    || Boolean(hasTacticalSafetyField && (sid === 'global' || safePatch.safetyGuardScope === 'global'))
  const targetGlobalSafetyVal = typeof safePatch.globalSafetyGuardEnabled === 'boolean'
    ? safePatch.globalSafetyGuardEnabled
    : (wantsGlobalSafetyToggle && hasTacticalSafetyField ? Boolean(incomingTacticalRaw.safetyGuardEnabled) : undefined)
  const wantsSessionSafetyToggle = Boolean(hasTacticalSafetyField && sid !== 'global' && safePatch.safetyGuardScope !== 'global')
  const targetSessionSafetyVal = wantsSessionSafetyToggle
    ? Boolean(incomingTacticalRaw.safetyGuardEnabled)
    : undefined

  const isGlobalSafetyOnly = payloadKeys.length > 0 && payloadKeys.every(k =>
    k === 'globalSafetyGuardEnabled'
    || (k === 'tacticalModes' && wantsGlobalSafetyToggle && !wantsSessionSafetyToggle && Object.keys(incomingTacticalRaw || {}).length === 1),
  )
  const isAdvisorGlobalOnly = Boolean(
    safePatch.advisorScope === 'global'
    && payloadKeys.length > 0
    && payloadKeys.every(k => ['advisorEnabled', 'advisorDefaultModelRef', 'advisorModelRef', 'advisorThinkingEffort', 'advisorContextTier', 'advisorVision'].includes(k)),
  )
  const isGlobalPrefOnly = isAdvisorGlobalOnly || (payloadKeys.length > 0 && payloadKeys.every(k => GLOBAL_ONLY_CFG_KEYS.has(k)))
  const isDefaultAutoOnly = payloadKeys.length === 1 && payloadKeys[0] === 'defaultAutoEnableSessions'
  let presenceChangeInfo = null
  const out = mutateChiefState((state) => {
    const existingWs = state.workspaces && state.workspaces[sid] ? state.workspaces[sid] : null
    const effBeforeCheck = resolveWorkspaceConfig(state, sid)
    const prevGlobalSafety = !(state.config && state.config.tacticalModes && state.config.tacticalModes.safetyGuardEnabled === false)
    const prevSessionSafety = !(existingWs && existingWs.config && existingWs.config.tacticalModes && existingWs.config.tacticalModes.safetyGuardEnabled === false)
    const isActualGlobalChange = wantsGlobalSafetyToggle && (Boolean(targetGlobalSafetyVal) !== prevGlobalSafety)
    const isActualSessionChange = wantsSessionSafetyToggle && (Boolean(targetSessionSafetyVal) !== prevSessionSafety)
    const actuallyDisablingGlobal = wantsGlobalSafetyToggle && targetGlobalSafetyVal === false && prevGlobalSafety === true
    const actuallyDisablingSession = wantsSessionSafetyToggle && targetSessionSafetyVal === false && prevSessionSafety === true
    if (wantsGlobalSafetyToggle || wantsSessionSafetyToggle) {
      if (!isHumanLockCaller) {
        const blockEntry = {
          mode: effBeforeCheck.permissionMode,
          stage: 'safety_guard_toggle',
          rule: 'safety_guard_human_only',
          decision: 'blocked',
          operation: wantsGlobalSafetyToggle ? '修改全局安全拦截开关' : '修改会话安全拦截开关',
          target: wantsGlobalSafetyToggle ? 'global' : sid,
          reason: `未授权来源 (${callerBy || 'unknown'}) 试图修改安全拦截开关，仅允许人类通过控制或设置面板显式操作`,
          outcome: 'rejected',
          by: clamp(callerBy || 'unknown', 40),
        }
        if (existingWs) pushAuditToWs(existingWs, blockEntry, sid)
        else {
          const normBlock = normalizeAuditEntry(blockEntry)
          if (normBlock) appendAuditJsonlRecord(normBlock, sid)
        }
        return {
          ok: false,
          blocked: true,
          code: 'safety_guard_human_only',
          error: '安全拦截开关仅允许人类通过面板显式操作，已拦截非人类来源修改',
        }
      }
      if ((actuallyDisablingGlobal || actuallyDisablingSession) && safePatch.confirmedDisableSafetyGuard !== true) {
        return {
          ok: false,
          requireSafetyGuardConfirm: true,
          scope: actuallyDisablingGlobal ? 'global' : 'session',
          error: '关闭安全拦截需先在确认弹窗中勾选确认（confirmedDisableSafetyGuard: true）',
        }
      }
    }
    if (isGlobalSafetyOnly) {
      const nextGlobalVal = Boolean(targetGlobalSafetyVal)
      state.config.tacticalModes = {
        ...normalizeTacticalModes(state.config.tacticalModes),
        safetyGuardEnabled: nextGlobalVal,
      }
      if (isActualGlobalChange) {
        const toggleEntry = {
          mode: effBeforeCheck.permissionMode,
          stage: 'safety_guard_toggle',
          rule: 'safety_guard_toggled',
          decision: nextGlobalVal ? 'executed' : 'disabled',
          operation: '切换全局安全拦截总开关',
          target: 'global',
          reason: nextGlobalVal ? '人类显式开启全局安全拦截总开关' : '人类确认风险后关闭全局安全拦截总开关',
          outcome: 'ok',
          by: clamp(callerBy || 'operator', 40),
        }
        if (existingWs) pushAuditToWs(existingWs, toggleEntry, sid)
        else {
          const normToggle = normalizeAuditEntry(toggleEntry)
          if (normToggle) appendAuditJsonlRecord(normToggle, sid)
        }
      }
      const nextCfg = resolveWorkspaceConfig(state, sid)
      return {
        ok: true,
        config: { ...nextCfg, tacticalModes: { ...nextCfg.tacticalModes } },
        llmLedger: summarizeLlmLedger(existingWs && existingWs.llmLedger, nextCfg),
      }
    }
    if (isDefaultAutoOnly || (isGlobalPrefOnly && !(existingWs && existingWs.config))) {
      if (typeof safePatch.defaultAutoEnableSessions === 'boolean') {
        state.config.defaultAutoEnableSessions = safePatch.defaultAutoEnableSessions
      }
      if (typeof safePatch.uiLang === 'string') {
        state.config.uiLang = normalizeUiLang(safePatch.uiLang)
      }
      if (typeof safePatch.uiSkin === 'string') {
        state.config.uiSkin = normalizeUiSkinPref(safePatch.uiSkin)
      }
      if (safePatch.customSkin !== undefined) {
        state.config.customSkin = normalizeServerCustomSkin(safePatch.customSkin)
      }
      if (typeof safePatch.notifyEnabled === 'boolean') {
        state.config.notifyEnabled = safePatch.notifyEnabled
      }
      if (typeof safePatch.notifySound === 'boolean') {
        state.config.notifySound = safePatch.notifySound
      }
      if (typeof safePatch.chiefName === 'string') {
        state.config.chiefName = normalizeChiefName(safePatch.chiefName)
      }
      if (typeof safePatch.chatterMode === 'string') {
        state.config.chatterMode = normalizeChatterMode(safePatch.chatterMode)
      }
      if (safePatch.externalMemory && typeof safePatch.externalMemory === 'object') {
        state.config.externalMemory = normalizeExternalMemoryConfig(safePatch.externalMemory, state.config.externalMemory)
      }
      if (safePatch.tts && typeof safePatch.tts === 'object') {
        state.config.tts = normalizeTtsConfig(safePatch.tts, state.config.tts)
      }
      if (safePatch.stt && typeof safePatch.stt === 'object') {
        state.config.stt = normalizeSttConfig(safePatch.stt, state.config.stt)
      }
      if (safePatch.remotePager && typeof safePatch.remotePager === 'object') {
        state.config.remotePager = normalizePagerConfig(safePatch.remotePager, state.config.remotePager)
      }
      if ((safePatch.extensions && typeof safePatch.extensions === 'object') || typeof safePatch.presenceDnd === 'boolean') {
        const extPatch = {
          ...(safePatch.extensions && typeof safePatch.extensions === 'object' ? safePatch.extensions : {}),
          ...(typeof safePatch.presenceDnd === 'boolean' ? { presenceDnd: safePatch.presenceDnd } : {}),
        }
        state.config.extensions = normalizeExtensionsConfig(extPatch, state.config.extensions)
      }
      if (typeof safePatch.advisorEnabled === 'boolean') {
        state.config.advisorEnabled = safePatch.advisorEnabled
      }
      if (typeof safePatch.advisorDefaultModelRef === 'string') {
        const defRef = safePatch.advisorDefaultModelRef.trim()
        state.config.advisorDefaultModelRef = defRef === ADVISOR_MODEL_NONE ? '' : defRef
      }
      if (typeof safePatch.advisorModelRef === 'string') {
        const advRef = safePatch.advisorModelRef.trim()
        state.config.advisorModelRef = (advRef === ADVISOR_MODEL_NONE || advRef === 'follow') ? '' : advRef
      }
      if (typeof safePatch.advisorThinkingEffort === 'string') {
        state.config.advisorThinkingEffort = normalizeOptionalThinkingEffort(safePatch.advisorThinkingEffort)
      }
      if (safePatch.advisorScope === 'global' || sid === 'global') {
        if (typeof safePatch.advisorContextTier === 'string') {
          state.config.advisorContextTier = normalizeAdvisorContextTier(safePatch.advisorContextTier)
        }
        if (typeof safePatch.advisorVision === 'boolean') {
          state.config.advisorVision = safePatch.advisorVision
        }
      }
      const nextCfg = resolveWorkspaceConfig(state, sid)
      if (
        typeof safePatch.chatterMode === 'string'
        || typeof safePatch.presenceDnd === 'boolean'
        || (safePatch.extensions && typeof safePatch.extensions.presenceDnd === 'boolean')
      ) {
        presenceChangeInfo = {
          sessionId: sid,
          runMode: nextCfg.runMode,
          chatterMode: nextCfg.chatterMode,
          presenceDnd: Boolean(nextCfg.extensions && nextCfg.extensions.presenceDnd),
        }
      }
      const redactedExt = redactExternalMemoryConfigForUi(nextCfg.externalMemory)
      const redactedTts = redactTtsConfigForUi(nextCfg.tts)
      const redactedStt = redactSttConfigForUi(nextCfg.stt)
      const redactedPager = redactPagerConfigForUi(nextCfg.remotePager)
      return {
        ok: true,
        config: {
          ...nextCfg,
          externalMemory: redactedExt,
          tts: redactedTts,
          stt: redactedStt,
          remotePager: redactedPager,
          tacticalModes: { ...nextCfg.tacticalModes },
        },
        llmLedger: summarizeLlmLedger(existingWs && existingWs.llmLedger, nextCfg),
      }
    }
    const ws = ensureWorkspace(state, sid)
    const effBefore = resolveWorkspaceConfig(state, sid)
    const prevTactical = normalizeTacticalModes(effBefore.tacticalModes)
    if (typeof safePatch.ackHazardAlertId === 'string' && safePatch.ackHazardAlertId.trim()) {
      const ackId = safePatch.ackHazardAlertId.trim()
      if (ws && ws.runtimeGuard && ws.runtimeGuard.hazardAlert && (ackId === '*' || ws.runtimeGuard.hazardAlert.id === ackId)) {
        ws.runtimeGuard.hazardAlert = null
      }
      const hasOtherKeys = Object.keys(safePatch).some(
        k => k !== 'sessionId' && k !== 'session' && k !== 'ackHazardAlertId',
      )
      if (!hasOtherKeys) {
        const curCfg = resolveWorkspaceConfig(state, sid)
        return {
          ok: true,
          clearedHazardAlert: true,
          config: { ...curCfg, tacticalModes: { ...curCfg.tacticalModes } },
          runtimeGuard: ws ? { ...ws.runtimeGuard } : null,
        }
      }
    }

    if (safePatch.emergencyStopIntervention === true) {
      if (ws) {
        if (!ws.config || typeof ws.config !== 'object') ws.config = { ...effBefore }
        ws.config.tacticalModes = { ...normalizeTacticalModes(ws.config.tacticalModes), intervention: false }
        ws.config.runMode = 'off'
        ws.config.autoPilot = false
        ws.config.paceMode = 'manual'
        ws.config.stopped = true
        ws.runtimeGuard.interventionTurns = 0
        ws.controlEpoch = Math.max(1, Number(ws.controlEpoch) || 1) + 1
        const stopAt = Date.now()
        if (Array.isArray(ws.pendingApprovals)) {
          for (const pending of ws.pendingApprovals) {
            if (pending && pending.status === 'pending') {
              pending.status = 'expired'
              pending.resolvedAt = stopAt
              pending.resolvedBy = 'emergency_stop'
              pending.resultMessage = '紧急刹车已推进控制纪元，历史待审批已作废'
            }
          }
        }
        ws.pendingElevation = null
        if (Array.isArray(ws.suggestions)) {
          for (const sug of ws.suggestions) {
            if (sug && sug.status === 'pending') {
              sug.status = 'dismissed'
              sug.resolvedAt = stopAt
              sug.resolvedBy = 'emergency_stop'
            }
          }
        }
        ws.runtimeGuard.pendingSmartCompact = false
        ws.runtimeGuard.unchangedCount = 0
        ws.runtimeGuard.circuitBroken = false
        ws.runtimeGuard.circuitReason = ''
        ws.runtimeGuard.hazardAlert = null
      }
      if (sid === 'global' && state.config) {
        state.config.tacticalModes = { ...normalizeTacticalModes(state.config.tacticalModes), intervention: false }
        state.config.runMode = 'off'
        state.config.autoPilot = false
        state.config.paceMode = 'manual'
      }
      const stoppedCfg = resolveWorkspaceConfig(state, sid)
      return {
        ok: true,
        emergencyStopped: true,
        config: { ...stoppedCfg, tacticalModes: { ...stoppedCfg.tacticalModes } },
        runtimeGuard: ws ? { ...ws.runtimeGuard } : null,
      }
    }

    // Hard gate on model thinking effort lock mutations (human UI / explicit byUser only)
    const wantsLockMutation = safePatch.lockedModelEfforts !== undefined
      || safePatch.toggleLockAgentEffort !== undefined
      || safePatch.teamEffortMode !== undefined
    if (wantsLockMutation && !isHumanLockCaller) {
      pushAuditToWs(ws, {
        mode: effBefore.permissionMode,
        stage: 'model_effort_lock',
        rule: 'effort_lock_human_only',
        decision: 'blocked',
        operation: '修改模型思考强度锁挡',
        target: sid,
        reason: `未授权来源 (${callerBy || 'unknown'}) 试图修改 lockedModelEfforts，仅允许人类面板显式操作`,
        outcome: 'rejected',
        by: clamp(callerBy || 'unknown', 40),
      }, sid)
      return {
        ok: false,
        blocked: true,
        lockedByUser: true,
        code: 'effort_lock_human_only',
        error: '思考强度锁挡 (lockedModelEfforts) 仅允许人类通过面板或显式 byUser 授权修改，已拦截越权变更',
      }
    }
    if (
      typeof safePatch.thinkingEffort === 'string'
      && effBefore.lockedModelEfforts
      && effBefore.lockedModelEfforts.chief === true
      && !isHumanLockCaller
    ) {
      pushAuditToWs(ws, {
        mode: effBefore.permissionMode,
        stage: 'model_effort_lock',
        rule: 'effort_lock_human_only',
        decision: 'blocked',
        operation: '修改思考强度',
        target: sid,
        reason: `思考强度已被用户锁定 (lockedModelEfforts.chief)，拒绝非人类来源 (${callerBy || 'unknown'}) 修改`,
        outcome: 'rejected',
        by: clamp(callerBy || 'unknown', 40),
      }, sid)
      return {
        ok: false,
        blocked: true,
        lockedByUser: true,
        code: 'effort_lock_human_only',
        error: '思考强度已被用户锁定 (lockedModelEfforts.chief)，仅允许人类显式修改',
      }
    }

    // Check explicit Policy Plugin list (restrict-only) BEFORE applying any changes
    let validatedPlugins = null
    if (safePatch.policyPlugins !== undefined) {
      const plugCheck = validatePolicyPluginList(safePatch.policyPlugins)
      if (!plugCheck.ok) {
        pushAuditToWs(ws, {
          mode: effBefore.permissionMode,
          stage: 'policy_plugin',
          rule: plugCheck.code || 'policy_plugin_rejected',
          decision: 'rejected',
          operation: '配置只紧不松策略插件',
          target: sid,
          reason: plugCheck.error,
          outcome: 'rejected',
          by: clamp(safePatch.by || 'operator', 40),
        }, sid)
        return {
          ok: false,
          code: plugCheck.code || 'POLICY_PLUGIN_WEAKENING_FORBIDDEN',
          error: plugCheck.error,
        }
      }
      validatedPlugins = plugCheck.plugins
    }

    // Check explicit permission mode transition BEFORE applying any changes
    let normalizedReqPerm = ''
    if (typeof safePatch.permissionMode === 'string' && safePatch.permissionMode.trim()) {
      normalizedReqPerm = normalizePermissionMode(safePatch.permissionMode)
      if (normalizedReqPerm === 'chief' && safePatch.confirmedChiefRisk !== true && !hasValidChiefRiskAck(ws)) {
        pushAuditToWs(ws, {
          mode: effBefore.permissionMode,
          stage: 'permission_gate',
          decision: 'deny_unacknowledged_l3',
          operation: '切换 L3 参谋长模式',
          target: sid,
          reason: '未阅读并勾选确认高权限风险告知（confirmedChiefRisk: true）',
          outcome: 'denied',
          by: 'operator',
        }, sid)
        return {
          ok: false,
          requireChiefRiskConfirm: true,
          error: '启用「L3 · 参谋长模式」前必须阅读高权限风险告知并主动勾选确认（confirmedChiefRisk: true）',
        }
      }
    }

    let incomingTactical = incomingTacticalRaw ? { ...incomingTacticalRaw } : null
    if (incomingTactical && incomingTactical.intervention === true && !prevTactical.intervention) {
      if (safePatch.confirmedInterventionRisk !== true) {
        return {
          ok: false,
          error: '开启「接管督导模式」需先确认双项风险免责声明（confirmedInterventionRisk: true）',
        }
      }
      if (ws) {
        ws.runtimeGuard.interventionTurns = 0
        ws.runtimeGuard.unchangedCount = 0
        ws.runtimeGuard.circuitBroken = false
        ws.runtimeGuard.circuitReason = ''
        ws.runtimeGuard.hazardAlert = null
        ws.runtimeGuard.lastGoalAchievedSig = ''
      }
    }

    const wantsUnlimitedTurns = Boolean(
      incomingTactical
      && (incomingTactical.maxInterventionTurns === 0 || incomingTactical.maxInterventionTurns === '0')
    )
    if (wantsUnlimitedTurns && prevTactical.maxInterventionTurns !== 0 && safePatch.confirmedUnlimitedTurns !== true) {
      return {
        ok: false,
        error: '切换至「♾️ 无限督导轮次」需先通过作者风险确认弹窗（confirmedUnlimitedTurns: true）',
      }
    }

    const wantsAutoPilot = Boolean(
      safePatch.runMode === 'managed'
      || safePatch.paceMode === 'auto'
      || (typeof safePatch.paceMode !== 'string' && typeof safePatch.runMode !== 'string' && safePatch.stopped !== true && safePatch.autoPilot === true)
    )
    if (wantsAutoPilot && effBefore.runMode !== 'managed' && effBefore.paceMode !== 'auto' && safePatch.confirmedAutoPilot !== true) {
      return {
        ok: false,
        requireAutoPilotConfirm: true,
        error: '开启「🤖 托管模式」需先确认本会话自治范围与 5 条件自动休眠保护（confirmedAutoPilot: true）',
      }
    }
    if (ws && wantsAutoPilot && (effBefore.runMode !== 'managed' || effBefore.paceMode !== 'auto')) {
      const now = Date.now()
      ws.runtimeGuard.autoPilotStartedAt = now
      ws.runtimeGuard.managedStartedAt = now
      ws.runtimeGuard.lastActivityAt = now
      ws.runtimeGuard.autoPilotHadTurn = false
      ws.llmLedger = normalizeLlmLedger(ws.llmLedger)
      const nextGen = Math.max(1, Number(ws.llmLedger.managedRun.generation) || 1) + 1
      clearLiveReservationsForRoot(sid, nextGen)
      ws.llmLedger.managedRun = {
        startedAt: now,
        generation: nextGen,
        calls: 0,
        tokens: 0,
        providerAttempts: 0,
        finalGateCalls: 0,
        finalGateReserve: DEFAULT_FINAL_GATE_RESERVE_CALLS,
        dreamCalls: 0,
        abortedCalls: 0,
        failedCalls: 0,
        expiredCalls: 0,
        pendingByPool: { regular: [], dream: [], finalGate: [] },
        awaitingResume: false,
        tripped: false,
        trippedAt: 0,
        trippedReason: '',
      }
    }
    if (ws && safePatch.runMode === 'patrol' && ws.llmLedger && ws.llmLedger.managedRun) {
      ws.llmLedger.managedRun.awaitingResume = false
      if (!wantsAutoPilot && ws.llmLedger.managedRun.tripped) {
        ws.llmLedger.managedRun.tripped = false
        ws.llmLedger.managedRun.trippedAt = 0
        ws.llmLedger.managedRun.trippedReason = ''
      }
    }
    if (ws && safePatch.runMode === 'off') {
      ws.llmLedger = normalizeLlmLedger(ws.llmLedger)
      if (effBefore.runMode === 'managed' || (ws.llmLedger.managedRun.startedAt || 0) > 0 || ws.llmLedger.managedRun.tripped) {
        ws.llmLedger.managedRun.awaitingResume = true
      }
    }
    if (ws && safePatch.resetManagedBudget === true) {
      ws.llmLedger = normalizeLlmLedger(ws.llmLedger)
      const prevMr = ws.llmLedger.managedRun
      const nextGen = Math.max(1, Number(prevMr.generation) || 1) + 1
      clearLiveReservationsForRoot(sid, nextGen)
      const effAfterReset = resolveWorkspaceConfig(state, sid)
      const keepAwaiting = Boolean(
        !wantsAutoPilot
        && safePatch.runMode !== 'patrol'
        && (effAfterReset.runMode === 'off' || prevMr.tripped || prevMr.awaitingResume),
      )
      ws.llmLedger.managedRun = {
        startedAt: Date.now(),
        generation: nextGen,
        calls: 0,
        tokens: 0,
        providerAttempts: 0,
        finalGateCalls: 0,
        finalGateReserve: DEFAULT_FINAL_GATE_RESERVE_CALLS,
        dreamCalls: 0,
        abortedCalls: 0,
        failedCalls: 0,
        expiredCalls: 0,
        pendingByPool: { regular: [], dream: [], finalGate: [] },
        awaitingResume: effAfterReset.runMode === 'off' ? keepAwaiting : false,
        tripped: false,
        trippedAt: 0,
        trippedReason: '',
      }
    }
    if (ws && safePatch.resetLlmLedger === true) {
      ws.llmLedger = emptyLlmLedger()
    }

    let compactLowWarning = ''
    if (incomingTactical && typeof incomingTactical.compactThresholdInput === 'string') {
      const parsedTok = parseCompactTokensInput(incomingTactical.compactThresholdInput)
      if (!parsedTok.ok) {
        return { ok: false, error: parsedTok.error }
      }
      incomingTactical.compactThresholdTokens = parsedTok.tokens
      incomingTactical.compactThresholdInput = parsedTok.displayInput
      compactLowWarning = parsedTok.lowWarning || ''
    } else if (incomingTactical && typeof incomingTactical.compactThresholdTokens === 'number') {
      const safeTok = Math.max(COMPACT_TOKEN_HARD_MIN, Math.round(incomingTactical.compactThresholdTokens))
      incomingTactical.compactThresholdTokens = safeTok
      incomingTactical.compactThresholdInput = formatCompactTokenShort(safeTok)
      if (safeTok < COMPACT_TOKEN_WARN_FLOOR) {
        compactLowWarning = `当前阈值（${incomingTactical.compactThresholdInput}）低于安全建议线 32K，可能导致上下文频繁压缩丢失现场细节`
      }
    }

    const applyPatchTo = (targetCfg, allowIntervention, allowAutoPilot = allowIntervention, allowPermSync = false, allowLocks = false, allowSafetyGuardToggle = false, allowModelRef = true, isGlobalTarget = false) => {
      if (allowModelRef && typeof safePatch.modelRef === 'string') {
        const rawMod = safePatch.modelRef.trim()
        if (rawMod === ADVISOR_MODEL_NONE) {
          if (!isGlobalTarget) {
            targetCfg.advisorDisabled = true
            if (targetCfg.modelRef === ADVISOR_MODEL_NONE) targetCfg.modelRef = ''
          }
        } else {
          targetCfg.modelRef = rawMod
          if (!isGlobalTarget && safePatch.advisorDisabled === undefined) {
            targetCfg.advisorDisabled = false
          }
        }
      }
      const allowAdvisorSlotWrite = (!isGlobalTarget && safePatch.advisorScope !== 'global')
        || (isGlobalTarget && (sid === 'global' || safePatch.advisorScope === 'global'))
      if (allowAdvisorSlotWrite && (allowModelRef || safePatch.advisorScope === 'global') && typeof safePatch.advisorModelRef === 'string') {
        const rawAdvMod = safePatch.advisorModelRef.trim()
        targetCfg.advisorModelRef = (rawAdvMod === ADVISOR_MODEL_NONE || rawAdvMod === 'follow') ? '' : rawAdvMod
        if (!isGlobalTarget && rawAdvMod && rawAdvMod !== ADVISOR_MODEL_NONE && rawAdvMod !== 'follow' && safePatch.advisorDisabled === undefined) {
          targetCfg.advisorDisabled = false
        }
      }
      if (allowAdvisorSlotWrite && typeof safePatch.advisorThinkingEffort === 'string') {
        targetCfg.advisorThinkingEffort = normalizeOptionalThinkingEffort(safePatch.advisorThinkingEffort)
      }
      if (!isGlobalTarget && typeof safePatch.advisorDisabled === 'boolean') {
        targetCfg.advisorDisabled = safePatch.advisorDisabled
      }
      if ((!isGlobalTarget && safePatch.advisorScope !== 'global') || (isGlobalTarget && (sid === 'global' || safePatch.advisorScope === 'global'))) {
        if (typeof safePatch.advisorContextTier === 'string') {
          targetCfg.advisorContextTier = normalizeAdvisorContextTier(safePatch.advisorContextTier)
        }
        if (typeof safePatch.advisorVision === 'boolean') {
          targetCfg.advisorVision = safePatch.advisorVision
        }
      }
      if (typeof safePatch.thinkingEffort === 'string') {
        targetCfg.thinkingEffort = normalizeThinkingEffort(safePatch.thinkingEffort)
      }
      if (allowLocks && typeof safePatch.teamEffortMode === 'string') {
        targetCfg.teamEffortMode = normalizeTeamEffortMode(safePatch.teamEffortMode)
      }
      if (Number.isFinite(Number(safePatch.managedIdleTimeoutMs)) && Number(safePatch.managedIdleTimeoutMs) >= 50) {
        targetCfg.managedIdleTimeoutMs = Math.min(2 * 60 * 60 * 1000, Math.round(Number(safePatch.managedIdleTimeoutMs)))
      }
      if (typeof safePatch.notifyEnabled === 'boolean') targetCfg.notifyEnabled = safePatch.notifyEnabled
      if (typeof safePatch.notifySound === 'boolean') targetCfg.notifySound = safePatch.notifySound
      if (typeof safePatch.waitingReminderEnabled === 'boolean') targetCfg.waitingReminderEnabled = safePatch.waitingReminderEnabled
      if (safePatch.waitingTimeoutMin !== undefined && Number.isFinite(Number(safePatch.waitingTimeoutMin))) {
        targetCfg.waitingTimeoutMin = Math.min(60, Math.max(1, Math.round(Number(safePatch.waitingTimeoutMin))))
      }
      if (typeof safePatch.uiLang === 'string') targetCfg.uiLang = normalizeUiLang(safePatch.uiLang)
      if (safePatch.managedBudgetMaxCalls !== undefined) {
        targetCfg.managedBudgetMaxCalls = normalizeManagedBudgetCalls(safePatch.managedBudgetMaxCalls)
      }
      if (safePatch.managedBudgetMaxTokens !== undefined) {
        targetCfg.managedBudgetMaxTokens = normalizeManagedBudgetTokens(safePatch.managedBudgetMaxTokens)
      }
      if (allowLocks && (
        (safePatch.lockedModelEfforts && typeof safePatch.lockedModelEfforts === 'object')
        || (safePatch.toggleLockAgentEffort && typeof safePatch.toggleLockAgentEffort === 'object')
      )) {
        const curLocks = { ...(targetCfg.lockedModelEfforts || {}) }
        if (safePatch.lockedModelEfforts && typeof safePatch.lockedModelEfforts === 'object') {
          for (const [lk, lv] of Object.entries(safePatch.lockedModelEfforts)) {
            const ck = String(lk || '').trim().slice(0, 64)
            if (!ck) continue
            if (lv === true) curLocks[ck] = true
            else delete curLocks[ck]
          }
        }
        if (safePatch.toggleLockAgentEffort && typeof safePatch.toggleLockAgentEffort === 'object') {
          const lk = String(safePatch.toggleLockAgentEffort.target || 'lead').trim().slice(0, 64)
          if (lk) {
            if (safePatch.toggleLockAgentEffort.locked === true) curLocks[lk] = true
            else delete curLocks[lk]
          }
        }
        targetCfg.lockedModelEfforts = curLocks
      }
      if (allowPermSync && normalizedReqPerm) {
        targetCfg.permissionMode = normalizedReqPerm
      }
      if (typeof safePatch.runMode === 'string' && CHIEF_RUN_MODES.includes(safePatch.runMode)) {
        const nextRun = (!allowAutoPilot && safePatch.runMode === 'managed') ? 'off' : safePatch.runMode
        targetCfg.runMode = nextRun
        targetCfg.stopped = false
        targetCfg.paceMode = nextRun === 'managed' ? 'auto' : (nextRun === 'patrol' ? 'smart' : 'manual')
        targetCfg.autoPilot = nextRun === 'managed' && allowAutoPilot
        targetCfg.autoReview = nextRun === 'managed' && allowAutoPilot
      } else if (typeof safePatch.paceMode === 'string' && ['manual', 'smart', 'auto', 'stopped'].includes(safePatch.paceMode)) {
        const nextPace = (!allowAutoPilot && safePatch.paceMode === 'auto') ? 'manual' : safePatch.paceMode
        targetCfg.paceMode = nextPace
        const isStopped = nextPace === 'stopped'
        targetCfg.stopped = isStopped
        targetCfg.runMode = isStopped ? 'off' : (nextPace === 'auto' ? 'managed' : (nextPace === 'smart' ? 'patrol' : 'off'))
        targetCfg.autoPilot = !isStopped && nextPace === 'auto' && allowAutoPilot
        targetCfg.autoReview = !isStopped && nextPace === 'auto' && allowAutoPilot
      } else if (typeof safePatch.stopped === 'boolean') {
        targetCfg.stopped = safePatch.stopped
        if (safePatch.stopped) {
          targetCfg.paceMode = 'stopped'
          targetCfg.runMode = 'off'
          targetCfg.autoPilot = false
          targetCfg.autoReview = false
        } else {
          if (targetCfg.paceMode === 'stopped') targetCfg.paceMode = 'manual'
          if (!allowAutoPilot && targetCfg.paceMode === 'auto') targetCfg.paceMode = 'manual'
          targetCfg.runMode = normalizeRunMode(targetCfg.runMode, targetCfg)
          targetCfg.autoPilot = targetCfg.paceMode === 'auto' && allowAutoPilot
          targetCfg.autoReview = targetCfg.paceMode === 'auto' && allowAutoPilot
        }
      } else if (typeof safePatch.autoPilot === 'boolean') {
        const nextAuto = Boolean(safePatch.autoPilot && allowAutoPilot)
        targetCfg.stopped = false
        targetCfg.paceMode = nextAuto ? 'auto' : 'manual'
        targetCfg.runMode = nextAuto ? 'managed' : 'off'
        targetCfg.autoPilot = nextAuto
        targetCfg.autoReview = nextAuto
      }
      if (!allowAutoPilot && (targetCfg.paceMode === 'auto' || targetCfg.runMode === 'managed')) {
        targetCfg.paceMode = 'manual'
        targetCfg.runMode = 'off'
        targetCfg.autoPilot = false
        targetCfg.autoReview = false
      }
      if (typeof safePatch.autoReview === 'boolean' && typeof safePatch.paceMode !== 'string' && typeof safePatch.runMode !== 'string' && typeof safePatch.stopped !== 'boolean') {
        targetCfg.autoReview = safePatch.autoReview
        if (!safePatch.autoReview) {
          targetCfg.stopped = false
          targetCfg.paceMode = 'manual'
          targetCfg.runMode = 'off'
        }
      }
      if (incomingTactical) {
        const prevTargetTactical = normalizeTacticalModes(targetCfg.tacticalModes)
        const merged = normalizeTacticalModes({
          ...prevTargetTactical,
          ...incomingTactical,
        })
        if (!allowIntervention) merged.intervention = false
        if (!allowSafetyGuardToggle) {
          merged.safetyGuardEnabled = prevTargetTactical.safetyGuardEnabled !== false
        }
        targetCfg.tacticalModes = merged
      } else if (!allowIntervention && targetCfg.tacticalModes) {
        targetCfg.tacticalModes = { ...normalizeTacticalModes(targetCfg.tacticalModes), intervention: false }
      }
    }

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
      }
    }
    applyPatchTo(ws.config, true, true, true, isHumanLockCaller, wantsSessionSafetyToggle)
    if (wantsGlobalSafetyToggle) {
      state.config.tacticalModes = {
        ...normalizeTacticalModes(state.config.tacticalModes),
        safetyGuardEnabled: Boolean(targetGlobalSafetyVal),
      }
      if (isActualGlobalChange) {
        pushAuditToWs(ws, {
          mode: resolveWorkspaceConfig(state, sid).permissionMode,
          stage: 'safety_guard_toggle',
          rule: 'safety_guard_toggled',
          decision: targetGlobalSafetyVal ? 'executed' : 'disabled',
          operation: '切换全局安全拦截总开关',
          target: 'global',
          reason: targetGlobalSafetyVal ? '人类显式开启全局安全拦截总开关' : '人类确认风险后关闭全局安全拦截总开关',
          outcome: 'ok',
          by: clamp(callerBy || 'operator', 40),
        }, sid)
      }
    }
    if (wantsSessionSafetyToggle && isActualSessionChange) {
      pushAuditToWs(ws, {
        mode: resolveWorkspaceConfig(state, sid).permissionMode,
        stage: 'safety_guard_toggle',
        rule: 'safety_guard_toggled',
        decision: targetSessionSafetyVal ? 'executed' : 'disabled',
        operation: '切换会话安全拦截开关',
        target: sid,
        reason: targetSessionSafetyVal ? '人类显式开启本会话安全拦截' : '人类确认风险后关闭本会话安全拦截',
        outcome: 'ok',
        by: clamp(callerBy || 'operator', 40),
      }, sid)
    }
    if (typeof safePatch.defaultAutoEnableSessions === 'boolean') {
      state.config.defaultAutoEnableSessions = safePatch.defaultAutoEnableSessions
    }
    if (typeof safePatch.chiefName === 'string') {
      state.config.chiefName = normalizeChiefName(safePatch.chiefName)
    }
    if (typeof safePatch.chatterMode === 'string') {
      state.config.chatterMode = normalizeChatterMode(safePatch.chatterMode)
    }
    if (typeof safePatch.uiSkin === 'string') {
      state.config.uiSkin = normalizeUiSkinPref(safePatch.uiSkin)
    }
    if (safePatch.customSkin !== undefined) {
      state.config.customSkin = normalizeServerCustomSkin(safePatch.customSkin)
    }
    if (safePatch.externalMemory && typeof safePatch.externalMemory === 'object') {
      state.config.externalMemory = normalizeExternalMemoryConfig(safePatch.externalMemory, state.config.externalMemory)
    }
    if (safePatch.tts && typeof safePatch.tts === 'object') {
      state.config.tts = normalizeTtsConfig(safePatch.tts, state.config.tts)
    }
    if (safePatch.stt && typeof safePatch.stt === 'object') {
      state.config.stt = normalizeSttConfig(safePatch.stt, state.config.stt)
    }
    if (safePatch.remotePager && typeof safePatch.remotePager === 'object') {
      state.config.remotePager = normalizePagerConfig(safePatch.remotePager, state.config.remotePager)
    }
    if ((safePatch.extensions && typeof safePatch.extensions === 'object') || typeof safePatch.presenceDnd === 'boolean') {
      const extPatch = {
        ...(safePatch.extensions && typeof safePatch.extensions === 'object' ? safePatch.extensions : {}),
        ...(typeof safePatch.presenceDnd === 'boolean' ? { presenceDnd: safePatch.presenceDnd } : {}),
      }
      state.config.extensions = normalizeExtensionsConfig(extPatch, state.config.extensions)
    }
    if (typeof safePatch.advisorEnabled === 'boolean') {
      state.config.advisorEnabled = safePatch.advisorEnabled
    }
    if (typeof safePatch.advisorDefaultModelRef === 'string') {
      const defRef = safePatch.advisorDefaultModelRef.trim()
      state.config.advisorDefaultModelRef = defRef === ADVISOR_MODEL_NONE ? '' : defRef
    }
    if (typeof safePatch.advisorModelRef === 'string' && (sid === 'global' || safePatch.advisorScope === 'global')) {
      const advRef = safePatch.advisorModelRef.trim()
      state.config.advisorModelRef = (advRef === ADVISOR_MODEL_NONE || advRef === 'follow') ? '' : advRef
    }
    if (typeof safePatch.advisorThinkingEffort === 'string' && (sid === 'global' || safePatch.advisorScope === 'global')) {
      state.config.advisorThinkingEffort = normalizeOptionalThinkingEffort(safePatch.advisorThinkingEffort)
    }
    if (typeof safePatch.sessionEnabled === 'boolean') {
      ws.config.sessionEnabled = safePatch.sessionEnabled
      if (!safePatch.sessionEnabled) {
        ws.config.runMode = 'off'
        ws.config.paceMode = 'manual'
        ws.config.stopped = false
        ws.config.autoPilot = false
        ws.config.autoReview = false
        ws.config.tacticalModes = { ...normalizeTacticalModes(ws.config.tacticalModes), intervention: false }
      }
    } else if (!isGlobalPrefOnly && sid !== 'global') {
      ws.config.sessionEnabled = true
    }
    if (validatedPlugins !== null) {
      if (safePatch.policyPluginsScope === 'global') {
        state.config.policyPlugins = validatedPlugins
      } else {
        ws.config.policyPlugins = validatedPlugins
      }
      pushAuditToWs(ws, {
        mode: resolveWorkspaceConfig(state, sid).permissionMode,
        stage: 'policy_plugin',
        rule: 'policy_plugin_updated',
        decision: 'executed',
        operation: '更新安全策略插件',
        target: `${safePatch.policyPluginsScope === 'global' ? 'global' : sid} (${validatedPlugins.length} 个)`,
        reason: `已加载 ${validatedPlugins.length} 个只紧不松安全策略插件`,
        outcome: 'ok',
        by: clamp(safePatch.by || 'operator', 40),
      }, sid)
    }
    // Session permissionMode, intervention, lockedModelEfforts, autoPilot, and explicit modelRef pins NEVER leak globally across new sessions!
    state.config.permissionMode = DEFAULT_CHIEF_PERMISSION_MODE
    const allowGlobalModelRef = sid === 'global' || safePatch.modelScope === 'global'
    applyPatchTo(state.config, false, false, false, false, false, allowGlobalModelRef, true)

    if (normalizedReqPerm) {
      if (normalizedReqPerm === 'chief' && safePatch.confirmedChiefRisk === true) {
        ws.chiefRiskAck = {
          acknowledged: true,
          at: Date.now(),
          by: clamp(safePatch.by || 'operator', 40),
          version: '1.2.1',
        }
      } else if (normalizedReqPerm !== 'chief') {
        ws.chiefRiskAck = null
      }
      if (normalizedReqPerm !== effBefore.permissionMode) {
        if (permissionRank(normalizedReqPerm) < 2 && permissionRank(effBefore.permissionMode) >= 2) {
          ws.runtimeGuard = {
            ...(ws.runtimeGuard && typeof ws.runtimeGuard === 'object' ? ws.runtimeGuard : {}),
            lastDowngradedAt: Date.now(),
          }
        }
        if (ws.pendingElevation && permissionRank(normalizedReqPerm) >= permissionRank(ws.pendingElevation.targetMode)) {
          ws.pendingElevation = null
        }
        pushAuditToWs(ws, {
          mode: normalizedReqPerm,
          stage: 'permission_gate',
          decision: 'mode_changed',
          operation: '切换权限等级',
          target: `${CHIEF_PERMISSION_META[effBefore.permissionMode].level} -> ${CHIEF_PERMISSION_META[normalizedReqPerm].level}`,
          reason: normalizedReqPerm === 'chief'
            ? '用户勾选风险声明并确认启用 L3 参谋长模式'
            : `用户主动切换至 ${CHIEF_PERMISSION_META[normalizedReqPerm].title}`,
          outcome: 'ok',
          by: clamp(safePatch.by || 'operator', 40),
        }, sid)
      }
    }

    const finalCfg = resolveWorkspaceConfig(state, sid)
    if (
      finalCfg.runMode !== effBefore.runMode
      || finalCfg.chatterMode !== effBefore.chatterMode
      || Boolean(finalCfg.extensions && finalCfg.extensions.presenceDnd) !== Boolean(effBefore.extensions && effBefore.extensions.presenceDnd)
    ) {
      presenceChangeInfo = {
        sessionId: sid,
        runMode: finalCfg.runMode,
        chatterMode: finalCfg.chatterMode,
        presenceDnd: Boolean(finalCfg.extensions && finalCfg.extensions.presenceDnd),
      }
    }
    if (!compactLowWarning && finalCfg.tacticalModes.compactThresholdMode === 'tokens' && finalCfg.tacticalModes.compactThresholdTokens < COMPACT_TOKEN_WARN_FLOOR) {
      compactLowWarning = `当前阈值（${finalCfg.tacticalModes.compactThresholdInput}）低于安全建议线 32K，可能导致上下文频繁压缩丢失现场细节`
    } else if (!compactLowWarning && finalCfg.tacticalModes.compactThresholdMode !== 'tokens' && finalCfg.tacticalModes.compactThresholdPct < COMPACT_PCT_WARN_FLOOR) {
      compactLowWarning = `当前触发比例（${finalCfg.tacticalModes.compactThresholdPct}%）低于安全建议线 ${COMPACT_PCT_WARN_FLOOR}%，可能导致上下文频繁提前归档压缩`
    }
    return {
      ok: true,
      ...(presetSpec ? { appliedPreset: presetSpec.id } : {}),
      ...(compactLowWarning ? { compactLowWarning } : {}),
      config: {
        ...finalCfg,
        externalMemory: redactExternalMemoryConfigForUi(finalCfg.externalMemory),
        tts: redactTtsConfigForUi(finalCfg.tts),
        stt: redactSttConfigForUi(finalCfg.stt),
        remotePager: redactPagerConfigForUi(finalCfg.remotePager),
        tacticalModes: { ...finalCfg.tacticalModes },
      },
      llmLedger: summarizeLlmLedger(ws.llmLedger, finalCfg),
    }
  })
  if (out && out.ok !== false && presenceChangeInfo) {
    notifyPresenceConfigChange(presenceChangeInfo)
  }
  return out
}

export function applyRecordWorkspaceAlertEvent(rootSessionId, spec = {}, { mutateChiefState, ensureWorkspace }) {
  const key = String(rootSessionId || 'global').trim() || 'global'
  try {
    return mutateChiefState((state) => {
      const ws = ensureWorkspace(state, key)
      return pushAlertEventToWs(ws, spec)
    })
  } catch {
    return null
  }
}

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

function clearLiveReservationsForRoot(rootId, minValidGen = Infinity) {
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

export function applySetBubbleHarnessMembership(rootId, { provider, label = '', role = '', joined = true } = {}, { mutateChiefState, ensureWorkspace, pushAuditToWs }) {
  const rid = String(rootId || '').trim()
  const pName = clamp(String(provider || '').trim(), 64)
  if (!rid) return { ok: false, error: '当前会话尚未绑定，无法调整协同水泡' }
  if (!pName || pName === 'spawn' || pName === 'fork') {
    return { ok: false, error: '无效的外部 Harness Provider 名称' }
  }
  return mutateChiefState((state) => {
    const ws = ensureWorkspace(state, rid)
    const cur = Array.isArray(ws.bubbleHarnesses) ? ws.bubbleHarnesses : []
    if (joined) {
      const entry = normalizeBubbleHarness({ provider: pName, label, role, joinedAt: Date.now() })
      const next = cur.filter(item => item && item.provider !== pName)
      next.push(entry)
      ws.bubbleHarnesses = next.slice(-12)
      pushAuditToWs(ws, {
        kind: 'bubble_harness_join',
        decision: 'allowed',
        tool: pName,
        reason: `将外部 Harness「${entry.label}」拖入协同作战水泡`,
      }, rid)
    } else {
      ws.bubbleHarnesses = cur.filter(item => item && item.provider !== pName)
      pushAuditToWs(ws, {
        kind: 'bubble_harness_leave',
        decision: 'allowed',
        tool: pName,
        reason: `将外部 Harness「${pName}」移出协同作战水泡`,
      }, rid)
    }
    return { ok: true, bubbleHarnesses: ws.bubbleHarnesses.slice() }
  })
}

export function applySetBubbleManualLock(rootId, { locked = false, reason = '' } = {}, { mutateChiefState, ensureWorkspace, pushAuditToWs }) {
  const rid = String(rootId || '').trim()
  if (!rid) return { ok: false, error: '当前会话尚未绑定' }
  return mutateChiefState((state) => {
    const ws = ensureWorkspace(state, rid)
    ws.bubbleLock = {
      manualLocked: Boolean(locked),
      lockedAt: locked ? Date.now() : 0,
      reason: locked ? clamp(reason || '手动锁定编队结构，防止工作中拆散', 120) : '',
    }
    pushAuditToWs(ws, {
      kind: 'bubble_lock_set',
      decision: 'allowed',
      tool: 'bubble_lock',
      reason: locked ? `锁定协同水泡结构：${ws.bubbleLock.reason}` : '解除协同水泡手动结构锁',
    }, rid)
    return { ok: true, bubbleLock: { ...ws.bubbleLock } }
  })
}
