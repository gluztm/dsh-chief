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
    && payloadKeys.every(k => ['advisorEnabled', 'advisorDefaultModelRef', 'advisorContextTier', 'advisorVision'].includes(k)),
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
      ws.llmLedger.managedRun = {
        startedAt: now,
        calls: 0,
        tokens: 0,
        tripped: false,
        trippedAt: 0,
        trippedReason: '',
      }
    }
    if (ws && !wantsAutoPilot && safePatch.runMode === 'patrol' && ws.llmLedger && ws.llmLedger.managedRun && ws.llmLedger.managedRun.tripped) {
      ws.llmLedger.managedRun.tripped = false
      ws.llmLedger.managedRun.trippedAt = 0
      ws.llmLedger.managedRun.trippedReason = ''
    }
    if (ws && safePatch.resetManagedBudget === true) {
      ws.llmLedger = normalizeLlmLedger(ws.llmLedger)
      ws.llmLedger.managedRun = {
        startedAt: Date.now(),
        calls: 0,
        tokens: 0,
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
    const rawPatchModelRef = typeof safePatch.modelRef === 'string' ? safePatch.modelRef.trim() : undefined
    const allowGlobalModelRef = Boolean(
      sid === 'global'
      || safePatch.modelScope === 'global'
      || (rawPatchModelRef === '' && !safePatch.advisorDefaultModelRef && rawPatchModelRef !== ADVISOR_MODEL_NONE),
    )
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

export function applyCheckManagedBudgetBeforeCall(rootSessionId, reasonKind = '', { loadChiefState, mutateChiefState, ensureWorkspace, pushAuditToWs }) {
  const rootId = String(rootSessionId || 'global').trim() || 'global'
  const category = classifyChiefLlmCategory(reasonKind)
  if (category !== 'review' && category !== 'dream') {
    return { allowed: true, category }
  }
  const st = loadChiefState()
  const effCfg = resolveWorkspaceConfig(st, rootId)
  const wsSnap = st.workspaces && st.workspaces[rootId] ? st.workspaces[rootId] : null
  const ledger = normalizeLlmLedger(wsSnap && wsSnap.llmLedger)
  const mr = ledger.managedRun
  if (mr.tripped && !effCfg.stopped && effCfg.runMode !== 'patrol') {
    return {
      allowed: false,
      tripped: true,
      category,
      reason: mr.trippedReason || '本轮托管硬预算已触发熔断，请重置计数后再继续',
    }
  }
  if (effCfg.stopped || effCfg.runMode !== 'managed') {
    return { allowed: true, category }
  }
  const maxCalls = normalizeManagedBudgetCalls(effCfg.managedBudgetMaxCalls)
  const maxTokens = normalizeManagedBudgetTokens(effCfg.managedBudgetMaxTokens)
  let exceedReason = ''
  if (mr.tripped) {
    exceedReason = mr.trippedReason || '本轮托管硬预算已触发熔断，请重置计数后再继续'
  } else if (maxCalls > 0 && mr.calls >= maxCalls) {
    exceedReason = `托管后台 LLM 调用已达上限 ${mr.calls}/${maxCalls} 次`
  } else if (maxTokens > 0 && mr.tokens >= maxTokens) {
    exceedReason = `托管后台 Token 消耗已达上限 ${formatCompactTokenShort(mr.tokens)}/${formatCompactTokenShort(maxTokens)}`
  }
  if (!exceedReason) {
    return { allowed: true, category }
  }
  const trippedReason = mutateChiefState((state) => {
    const ws = ensureWorkspace(state, rootId)
    return applyTripManagedBudgetCircuit(state, ws, rootId, exceedReason, { pushAuditToWs })
  })
  return { allowed: false, tripped: true, category, reason: trippedReason }
}

export function applyRecordChiefLlmUsage(rootSessionId, {
  reasonKind = '',
  modelRef = '',
  inputTokens = 0,
  outputTokens = 0,
  estimated = false,
  ok = true,
} = {}, { mutateChiefState, ensureWorkspace, pushAuditToWs }) {
  const rootId = String(rootSessionId || 'global').trim() || 'global'
  const category = classifyChiefLlmCategory(reasonKind)
  const inTok = Math.min(LLM_LEDGER_TOKENS_MAX, Math.max(0, Math.round(Number(inputTokens) || 0)))
  const outTok = Math.min(LLM_LEDGER_TOKENS_MAX, Math.max(0, Math.round(Number(outputTokens) || 0)))
  const totTok = Math.min(LLM_LEDGER_TOKENS_MAX, inTok + outTok)
  const now = Date.now()
  return mutateChiefState((state) => {
    const ws = ensureWorkspace(state, rootId)
    const effCfg = resolveWorkspaceConfig(state, rootId)
    ws.llmLedger = normalizeLlmLedger(ws.llmLedger)
    const ledger = ws.llmLedger
    ledger.totalCalls = Math.min(LLM_LEDGER_CALLS_MAX, ledger.totalCalls + 1)
    ledger.totalInputTokens = Math.min(LLM_LEDGER_TOKENS_MAX, ledger.totalInputTokens + inTok)
    ledger.totalOutputTokens = Math.min(LLM_LEDGER_TOKENS_MAX, ledger.totalOutputTokens + outTok)
    ledger.totalTokens = Math.min(LLM_LEDGER_TOKENS_MAX, ledger.totalTokens + totTok)
    if (!ledger.byCategory[category]) ledger.byCategory[category] = { calls: 0, tokens: 0 }
    ledger.byCategory[category].calls = Math.min(LLM_LEDGER_CALLS_MAX, ledger.byCategory[category].calls + 1)
    ledger.byCategory[category].tokens = Math.min(LLM_LEDGER_TOKENS_MAX, ledger.byCategory[category].tokens + totTok)
    ledger.recent.push({
      id: nextId('llm'),
      at: now,
      category,
      reasonKind: clamp(reasonKind || '', 40),
      modelRef: clamp(modelRef || '', 80),
      inputTokens: inTok,
      outputTokens: outTok,
      totalTokens: totTok,
      estimated: Boolean(estimated),
      ok: ok !== false,
    })
    if (ledger.recent.length > LLM_LEDGER_RECENT_CAP) {
      ledger.recent = ledger.recent.slice(-LLM_LEDGER_RECENT_CAP)
    }

    let trippedReason = ''
    if (!effCfg.stopped && effCfg.runMode === 'managed' && (category === 'review' || category === 'dream')) {
      if (!ledger.managedRun.startedAt) ledger.managedRun.startedAt = now
      ledger.managedRun.calls = Math.min(LLM_LEDGER_CALLS_MAX, ledger.managedRun.calls + 1)
      ledger.managedRun.tokens = Math.min(LLM_LEDGER_TOKENS_MAX, ledger.managedRun.tokens + totTok)
      const maxCalls = normalizeManagedBudgetCalls(effCfg.managedBudgetMaxCalls)
      const maxTokens = normalizeManagedBudgetTokens(effCfg.managedBudgetMaxTokens)
      if (maxCalls > 0 && ledger.managedRun.calls >= maxCalls) {
        trippedReason = applyTripManagedBudgetCircuit(state, ws, rootId, `托管后台 LLM 调用已达硬预算上限 (${ledger.managedRun.calls}/${maxCalls} 次)`, { pushAuditToWs })
      } else if (maxTokens > 0 && ledger.managedRun.tokens >= maxTokens) {
        trippedReason = applyTripManagedBudgetCircuit(state, ws, rootId, `托管后台 Token 消耗已达硬预算上限 (${formatCompactTokenShort(ledger.managedRun.tokens)}/${formatCompactTokenShort(maxTokens)})`, { pushAuditToWs })
      }
    }
    return {
      ok: true,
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
