/**
 * src/client/api/chief.js — 助手视图、模型目录、配置切换、许愿盒提交与域 API 门面
 *
 * Domain submodules (re-exported via bundler-safe separate import + export):
 *   - ./chief/approvals-team.js
 *   - ./chief/extmem.js
 *   - ./chief/advisor-portability.js
 *   - ./chief/voice-pager.js
 */
import { SIDE_ID, CHIEF_PERMISSION_LABELS, SEC_IMAGE_MIMES, SEC_MAX_IMAGES } from '../constants.js'
import { store, patch, runtimeRefs, saveUiSkin, service, openChiefInMainPage, SESSION_SOURCES, rememberSessionOutput, clearSessionOutput } from '../store.js'
import {
  clampTitle,
  shortSession,
  shortModelName,
  fullModelWithChannel,
  encodeImageForChief,
  detectChiefBrandFromName,
  detectChiefBrandFromModelRef,
  rollChiefBrandNickname,
  normalizeMaxTurnsVal,
} from '../utils.js'
import { bi, setRuntimeUiLang } from '../i18n.js'
import { speakChiefText, stopChiefSpeech } from '../tts.js'
import { apiBridge, call, callChiefAction, applySecView, classifyChiefWorkFx, resolveChiefSuggestionWorkFx, withChiefWorkFx } from './transport.js'
import { refresh, loadHandoff } from './board.js'
import { loadArchives } from './archives.js'
import {
  decideApproval,
  decideElevation,
  togglePeerSessionLink,
  toggleBubbleHarness,
  toggleBubbleLock,
  emergencyStopBubble,
  dispatchBubbleHarness,
  refreshBubbleDiscovery,
  requestTogglePeerLink,
  decideSuggestion,
  executePendingSuggestions,
  dismissPendingSuggestions,
  requestConsolidateBounds,
  prefillSuggestion,
} from './chief/approvals-team.js'
import {
  probeExternalMemoryApi,
  retractExternalMemoryApi,
  discoverExternalMemoryApi,
  listExternalMemoryApi,
  addExternalMemoryApi,
  updateExternalMemoryApi,
  archiveExternalMemoryApi,
  restoreExternalMemoryApi,
  rollbackExternalMemoryApi,
  distillSopMemoryApi,
  adoptSopMemoryApi,
  removeExternalMemoryApi,
  designCustomThemeApi,
  probeEmbeddingApi,
  listMemoryDiaryApi,
  addMemoryDiaryApi,
  updateMemoryDiaryApi,
  deleteMemoryDiaryApi,
  getMemoryProfileApi,
  saveMemoryProfileApi,
  getMemoryPromptsApi,
  saveMemoryPromptApi,
  resetMemoryPromptApi,
  distillMemoryNowApi,
  importExternalMemorySourceApi,
} from './chief/extmem.js'
import {
  fetchGithubStarStatus,
  toggleGithubStarApi,
  cancelAdvisorConsultApi,
  triggerAdvisorConsultApi,
  fetchDiagnosticsSnapshotApi,
  exportChiefBundleApi,
  previewChiefBundleImportApi,
  importChiefBundleApi,
  rollbackChiefBundleApi,
} from './chief/advisor-portability.js'
import {
  fetchChiefTtsStatusApi,
  probeChiefTtsApi,
  recordBrowserVoiceTranscriptApi,
  deleteVoiceInboxApi,
  dreamDigestVoiceInboxApi,
  fetchRemotePagerStatusApi,
  testRemotePagerApi,
  sendRemotePagerDigestApi,
} from './chief/voice-pager.js'

export async function loadChiefView(regenerate = false, opts = {}) {
  const reqEpoch = Number(store.sessionEpoch || 0)
  if (regenerate) patch({ secRegenerating: true, error: '' })
  try {
    const qs = new URLSearchParams()
    if (store.sessionId) qs.set('session', store.sessionId)
    if (regenerate) qs.set('regenerate', '1')
    const syncHandoff = typeof opts.syncHandoff === 'boolean' ? opts.syncHandoff : undefined
    if (typeof syncHandoff === 'boolean') qs.set('syncHandoff', syncHandoff ? '1' : '0')
    const usePost = Boolean(regenerate || typeof syncHandoff === 'boolean')
    const value = await call(
      'chief/view' + (qs.toString() ? '?' + qs.toString() : ''),
      usePost
        ? {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              session: store.sessionId,
              ...(regenerate ? { regenerate: true } : {}),
              ...(typeof syncHandoff === 'boolean' ? { syncHandoff } : {}),
            }),
          }
        : undefined,
    )
    if (reqEpoch !== Number(store.sessionEpoch || 0)) return null
    if (value && value.ok) applySecView(value)
    if (value && value.handoffSyncResult) {
      if (value.handoffSyncResult.synced) {
        patch({ notice: '✦ 摘要已更新，并同步到了交接单' })
        void loadHandoff()
      } else if (value.handoffSyncResult.skipped === 'pinned-by-human') {
        patch({ notice: regenerate ? '摘要已更新（交接单已定住防改，没有覆盖）' : '交接单已定住防改，跳过同步' })
      } else if (regenerate) {
        patch({ notice: '摘要已更新' })
      }
    } else if (regenerate) {
      patch({ notice: '摘要已更新' })
    }
    return value
  } catch (error) {
    if (regenerate && reqEpoch === Number(store.sessionEpoch || 0)) patch({ error: String((error && error.message) || error) })
    return null
  } finally {
    if (regenerate && reqEpoch === Number(store.sessionEpoch || 0)) patch({ secRegenerating: false })
  }
}

export async function loadChiefModels(fresh = false) {
  const session = store.sessionId
  const selectedBefore = store.chiefMeta.modelRef
  try {
    const qs = new URLSearchParams()
    if (fresh) qs.set('fresh', '1')
    if (store.sessionId) qs.set('session', store.sessionId)
    const value = await call('chief/models' + (qs.toString() ? '?' + qs.toString() : ''))
    if (session !== store.sessionId || store.chiefMeta.modelRef !== selectedBefore) return null
    if (value && value.ok) {
      patch({
        secModelsCatalog: value,
        chiefMeta: {
          ...store.chiefMeta,
          modelRef: typeof value.selectedRef === 'string' ? value.selectedRef : store.chiefMeta.modelRef,
          followModelRef: value.followRef || value.defaultRef || store.chiefMeta.followModelRef || '',
          resolvedModelRef: value.resolvedRef || store.chiefMeta.resolvedModelRef || '',
        },
      })
    }
    return value
  } catch {
    return null
  }
}

export function formatChiefConfigToast(nextCfg, { isSimpleUi = false, effPerm = '' } = {}) {
  if (!isSimpleUi || !nextCfg || typeof nextCfg !== 'object') return ''
  const perm = String(effPerm || '').trim().toLowerCase()
  const readOnly = perm === 'advisor'
  if (nextCfg.emergencyStopIntervention) return bi('已暂停当前运行', 'Paused')
  if (nextCfg.tacticalModes && typeof nextCfg.tacticalModes.cleanIntermediateArtifacts === 'boolean' && Object.keys(nextCfg.tacticalModes).length === 1) {
    return nextCfg.tacticalModes.cleanIntermediateArtifacts
      ? bi('已开启：交付成品时清理中间产物', 'Enabled: clean temp files on delivery')
      : bi('已关闭：交付时保留中间产物', 'Disabled: keep temp files on delivery')
  }
  if (nextCfg.tacticalModes && typeof nextCfg.tacticalModes.safetyGuardEnabled === 'boolean' && (typeof nextCfg.globalSafetyGuardEnabled === 'boolean' || Object.keys(nextCfg.tacticalModes).length === 1)) {
    return nextCfg.tacticalModes.safetyGuardEnabled
      ? bi('已恢复安全保护', 'Safety protection restored')
      : bi('已关闭安全保护', 'Safety protection turned off')
  }
  if (typeof nextCfg.runMode === 'string') {
    if (nextCfg.runMode === 'patrol') {
      if (nextCfg.sessionEnabled === true) {
        return readOnly
          ? bi('已启用（当前只读，不修改文件）', 'Enabled (read-only, no file edits)')
          : bi('已在本对话启用', 'Enabled for this chat')
      }
      return readOnly
        ? bi('已开启自动关注（当前只读，不修改文件）', 'Auto-watch on (read-only, no file edits)')
        : bi('已开启自动关注', 'Auto-watch on')
    }
    if (nextCfg.runMode === 'off') {
      if (nextCfg.sessionEnabled === true) {
        return readOnly
          ? bi('已启用（当前只读，不修改文件）', 'Enabled (read-only, no file edits)')
          : bi('已在本对话启用', 'Enabled for this chat')
      }
      return bi('已切为按需响应', 'Switched to on-demand')
    }
    if (nextCfg.runMode === 'managed') return bi('已开启持续跟进', 'Continuous follow-up on')
    return bi('已更新运行方式', 'Run mode updated')
  }
  if (typeof nextCfg.sessionEnabled === 'boolean') {
    if (nextCfg.sessionEnabled === true) {
      return readOnly
        ? bi('已启用（当前只读，不修改文件）', 'Enabled (read-only, no file edits)')
        : bi('已在本对话启用', 'Enabled for this chat')
    }
    return bi('已在本对话停用', 'Turned off for this chat')
  }
  return ''
}

const OPTIMISTIC_TACTICAL_BOOL_KEYS = [
  'autoExternalHarness',
  'multiSessionCollab',
  'advisorReviewEnabled',
  'cleanIntermediateArtifacts',
  'conciseBrief',
  'strictVerify',
  'redlineSentinel',
]

export async function updateSecConfig(nextCfg, { preserveAppearance = false } = {}) {
  const reqSid = String(store.sessionId || '')
  const reqEpoch = Number(store.sessionEpoch || 0)
  let optimisticPrevTactical = null
  let optimisticKeys = []
  const rollbackOptimisticTactical = () => {
    if (!optimisticPrevTactical || !optimisticKeys.length) return
    if (reqSid !== String(store.sessionId || '') || reqEpoch !== Number(store.sessionEpoch || 0)) return
    const curMeta = (store && store.chiefMeta) || {}
    const curTm = { ...(curMeta.tacticalModes || {}) }
    for (const k of optimisticKeys) {
      if (Object.prototype.hasOwnProperty.call(optimisticPrevTactical, k)) {
        curTm[k] = optimisticPrevTactical[k]
      } else {
        delete curTm[k]
      }
    }
    patch({ chiefMeta: { ...curMeta, tacticalModes: curTm } })
  }
  try {
    if (nextCfg && typeof nextCfg.uiLang === 'string') {
      const normLang = setRuntimeUiLang(nextCfg.uiLang)
      patch({
        uiLangPref: normLang,
        chiefMeta: { ...store.chiefMeta, uiLang: normLang },
      })
    }
    let lockPatchPayload = null
    if (nextCfg && nextCfg.toggleLockAgentEffort && typeof nextCfg.toggleLockAgentEffort === 'object') {
      const t = String(nextCfg.toggleLockAgentEffort.target || 'lead').trim()
      const l = Boolean(nextCfg.toggleLockAgentEffort.locked)
      const aliases = Array.isArray(nextCfg.toggleLockAgentEffort.aliases)
        ? nextCfg.toggleLockAgentEffort.aliases.map(x => String(x || '').trim()).filter(Boolean)
        : []
      const shortT = t.includes('/') ? t.split('/').pop() : ''
      const keys = Array.from(new Set([t, shortT, ...aliases].filter(Boolean)))
      if (keys.length) {
        lockPatchPayload = {}
        for (const k of keys) lockPatchPayload[k] = l
      }
    }
    const catBefore = (store && (store.secModelsCatalog || (store.secView && store.secView.models))) || null
    const metaBefore = (store && store.chiefMeta) || {}
    let effectiveCfg = (nextCfg && typeof nextCfg === 'object') ? { ...nextCfg } : {}
    const isResumeOp = Boolean(
      nextCfg && (
        nextCfg.resumeFromPause === true
        || nextCfg.runMode === 'patrol'
        || nextCfg.runMode === 'managed'
        || nextCfg.paceMode === 'smart'
        || nextCfg.paceMode === 'auto'
        || (nextCfg.sessionEnabled === true && nextCfg.stopped === false)
      ),
    )
    if (isResumeOp) {
      const prevRg = (metaBefore && metaBefore.runtimeGuard && typeof metaBefore.runtimeGuard === 'object')
        ? metaBefore.runtimeGuard
        : {}
      patch({
        chiefMeta: {
          ...metaBefore,
          stopped: false,
          ...(metaBefore.paceMode === 'stopped' ? { paceMode: 'smart' } : {}),
          runtimeGuard: {
            ...prevRg,
            circuitBroken: false,
            circuitReason: '',
            circuitKind: '',
            circuitDetail: '',
            hazardAlert: null,
          },
        },
      })
    }
    let autoBrandEgg = null
    let autoRolledName = ''

    if (!preserveAppearance && typeof effectiveCfg.modelRef === 'string' && effectiveCfg.modelRef !== '__none__' && effectiveCfg.advisorDisabled !== true && !('chiefName' in effectiveCfg)) {
      const targetModelRef = effectiveCfg.modelRef
        || (catBefore && (catBefore.followRef || catBefore.defaultRef))
        || metaBefore.followModelRef
        || ''
      autoBrandEgg = detectChiefBrandFromModelRef(targetModelRef, catBefore)
      if (autoBrandEgg) {
        const curName = String(metaBefore.chiefName || '').trim()
        const curNameBrand = detectChiefBrandFromName(curName)
        if (!curName || !curNameBrand || curNameBrand.key !== autoBrandEgg.key) {
          autoRolledName = rollChiefBrandNickname(autoBrandEgg.key, curName)
          effectiveCfg.chiefName = autoRolledName
        }
      }
    }

    const reqTactical = effectiveCfg.tacticalModes && typeof effectiveCfg.tacticalModes === 'object'
      ? effectiveCfg.tacticalModes
      : null
    const hasProtectedTactical = Boolean(
      reqTactical && (
        Object.prototype.hasOwnProperty.call(reqTactical, 'intervention')
        || Object.prototype.hasOwnProperty.call(reqTactical, 'safetyGuardEnabled')
        || Object.prototype.hasOwnProperty.call(reqTactical, 'maxInterventionTurns')
      ),
    )
    if (reqTactical && !hasProtectedTactical) {
      const optPatch = {}
      for (const k of OPTIMISTIC_TACTICAL_BOOL_KEYS) {
        if (typeof reqTactical[k] === 'boolean') {
          optPatch[k] = reqTactical[k]
          optimisticKeys.push(k)
        }
      }
      if (optimisticKeys.length > 0) {
        optimisticPrevTactical = { ...((metaBefore && metaBefore.tacticalModes) || {}) }
        patch({
          chiefMeta: {
            ...metaBefore,
            tacticalModes: {
              ...optimisticPrevTactical,
              ...optPatch,
            },
          },
        })
      }
    }

    const value = await call('chief/config', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      timeoutMs: 15000,
      body: JSON.stringify({
        ...effectiveCfg,
        ...(lockPatchPayload ? { lockedModelEfforts: lockPatchPayload } : {}),
        session: store.sessionId,
      }),
    })
    if (value && value.requireAutoPilotConfirm) {
      rollbackOptimisticTactical()
      patch({ autoPilotConfirmOpen: true, secPaceMenuOpen: false })
      return null
    }
    if (value && value.requireSafetyGuardConfirm) {
      rollbackOptimisticTactical()
      patch({
        safetyGuardModalOpen: true,
        safetyGuardModalScope: value.scope === 'global' ? 'global' : 'session',
        safetyGuardAgreed: false,
        safetyGuardPauseWalls: Array.isArray(store.guardWalls) && store.guardWalls.some(w => w && w.activeNow),
      })
      return null
    }
    if (!value || value.ok === false) {
      rollbackOptimisticTactical()
      patch({ error: (value && value.error) || '保存设置失败' })
      return null
    }
    if (value.viewDeferred === true) {
      void loadChiefView(false)
    }
    if (nextCfg.directSwitchMainModel && typeof nextCfg.directSwitchMainModel === 'object') {
      const sw = value.switchModelRes
      if (!sw || sw.ok === false) {
        patch({ notice: (sw && sw.error) || bi('切换主对话模型失败', 'Failed to switch main chat model') })
        return null
      }
      const cat = (value && value.view && value.view.models) || store.secModelsCatalog
      const targetRef = String(nextCfg.directSwitchMainModel.modelRef || '').trim()
      const label = targetRef ? shortModelName(targetRef, cat, false) : ''
      patch({
        chiefMeta: {
          ...(store.chiefMeta || {}),
          ...(targetRef ? { followModelRef: targetRef } : {}),
        },
        notice: label
          ? bi(`主对话已切换为：${label}`, `Main chat switched to: ${label}`)
          : bi('已切换主对话模型', 'Main chat model switched'),
      })
      void loadChiefModels(true)
      void loadChiefView(false)
      return value
    }
    const resolvedLocks = (value.config && value.config.lockedModelEfforts && typeof value.config.lockedModelEfforts === 'object')
      ? value.config.lockedModelEfforts
      : ((value.view && value.view.config && value.view.config.lockedModelEfforts && typeof value.view.config.lockedModelEfforts === 'object')
          ? value.view.config.lockedModelEfforts
          : null)
    const resolvedTeamEffortMode = (value.config && typeof value.config.teamEffortMode === 'string')
      ? value.config.teamEffortMode
      : ((value.view && value.view.config && typeof value.view.config.teamEffortMode === 'string')
          ? value.view.config.teamEffortMode
          : null)
    const resolvedSessionEnabled = (value.config && typeof value.config.sessionEnabled === 'boolean')
      ? value.config.sessionEnabled
      : ((value.view && value.view.config && typeof value.view.config.sessionEnabled === 'boolean')
          ? value.view.config.sessionEnabled
          : null)
    const resolvedDefaultAutoEnable = (value.config && typeof value.config.defaultAutoEnableSessions === 'boolean')
      ? value.config.defaultAutoEnableSessions
      : ((value.view && value.view.config && typeof value.view.config.defaultAutoEnableSessions === 'boolean')
          ? value.view.config.defaultAutoEnableSessions
          : null)
    const resolvedRunMode = (value.config && typeof value.config.runMode === 'string')
      ? value.config.runMode
      : ((value.view && value.view.config && typeof value.view.config.runMode === 'string')
          ? value.view.config.runMode
          : null)
    const resolvedPaceMode = (value.config && typeof value.config.paceMode === 'string')
      ? value.config.paceMode
      : ((value.view && value.view.config && typeof value.view.config.paceMode === 'string')
          ? value.view.config.paceMode
          : null)
    const cfgObj = value.config || (value.view && value.view.config) || null
    const resolvedGlobalSafety = cfgObj && typeof cfgObj.globalSafetyGuardEnabled === 'boolean'
      ? cfgObj.globalSafetyGuardEnabled
      : null
    const resolvedSessionSafety = cfgObj && typeof cfgObj.sessionSafetyGuardEnabled === 'boolean'
      ? cfgObj.sessionSafetyGuardEnabled
      : null
    const resolvedTacticalModes = cfgObj && cfgObj.tacticalModes && typeof cfgObj.tacticalModes === 'object'
      ? cfgObj.tacticalModes
      : null
    const resolvedRuntimeGuard = (value.runtimeGuard && typeof value.runtimeGuard === 'object')
      ? value.runtimeGuard
      : ((value.view && value.view.runtimeGuard && typeof value.view.runtimeGuard === 'object')
          ? value.view.runtimeGuard
          : null)
    const resolvedChiefName = (typeof value.chiefName === 'string')
      ? value.chiefName
      : (cfgObj && typeof cfgObj.chiefName === 'string' ? cfgObj.chiefName : null)
    const resolvedChatterMode = (cfgObj && typeof cfgObj.chatterMode === 'string' && cfgObj.chatterMode)
      ? cfgObj.chatterMode
      : (typeof value.chatterMode === 'string' && value.chatterMode ? value.chatterMode : null)
    const resolvedExternalMemory = cfgObj && cfgObj.externalMemory && typeof cfgObj.externalMemory === 'object'
      ? cfgObj.externalMemory
      : null
    const resolvedTts = cfgObj && cfgObj.tts && typeof cfgObj.tts === 'object'
      ? cfgObj.tts
      : null
    const resolvedStt = cfgObj && cfgObj.stt && typeof cfgObj.stt === 'object'
      ? cfgObj.stt
      : null
    const resolvedPager = cfgObj && cfgObj.remotePager && typeof cfgObj.remotePager === 'object'
      ? cfgObj.remotePager
      : null
    const resolvedAdvisorEnabled = cfgObj && typeof cfgObj.advisorEnabled === 'boolean' ? cfgObj.advisorEnabled : null
    const resolvedAdvisorDefaultModelRef = cfgObj && typeof cfgObj.advisorDefaultModelRef === 'string' ? cfgObj.advisorDefaultModelRef : null
    const resolvedAdvisorDisabled = cfgObj && typeof cfgObj.advisorDisabled === 'boolean' ? cfgObj.advisorDisabled : null
    const resolvedAdvisorEffective = cfgObj && typeof cfgObj.advisorEffectiveEnabled === 'boolean' ? cfgObj.advisorEffectiveEnabled : null
    const resolvedAdvisorTier = cfgObj && ['compact', 'standard', 'wide'].includes(cfgObj.advisorContextTier) ? cfgObj.advisorContextTier : null
    const resolvedAdvisorVision = cfgObj && typeof cfgObj.advisorVision === 'boolean' ? cfgObj.advisorVision : null
    const resolvedAdvisorModelRef = cfgObj && typeof cfgObj.modelRef === 'string' ? cfgObj.modelRef : null
    const resolvedExaminerModelRef = cfgObj && typeof cfgObj.advisorModelRef === 'string' ? cfgObj.advisorModelRef : null
    const resolvedExaminerEffort = cfgObj && typeof cfgObj.advisorThinkingEffort === 'string' ? cfgObj.advisorThinkingEffort : null
    const updatedSubagents = resolvedLocks && Array.isArray(store.subagents)
      ? store.subagents.map(ag => {
          if (!ag || typeof ag !== 'object') return ag
          const nm = String(ag.name || '').replace(/^@/, '')
          const shortNm = nm.split('/').pop()
          const lockedNow = Boolean(
            (nm && resolvedLocks[nm])
            || (shortNm && resolvedLocks[shortNm])
            || (ag.id && resolvedLocks[ag.id]),
          )
          return { ...ag, effortLocked: lockedNow }
        })
      : null
    if (reqSid !== String(store.sessionId || '') || reqEpoch !== Number(store.sessionEpoch || 0)) {
      return value
    }
    patch({
      compactInputDraft: null,
      compactLowWarning: value.compactLowWarning || '',
      ...((resolvedLocks || resolvedTeamEffortMode || resolvedSessionEnabled !== null || resolvedDefaultAutoEnable !== null || resolvedRunMode !== null || resolvedPaceMode !== null || resolvedGlobalSafety !== null || resolvedSessionSafety !== null || resolvedTacticalModes || resolvedRuntimeGuard || isResumeOp || resolvedChiefName !== null || resolvedChatterMode !== null || resolvedExternalMemory !== null || resolvedTts !== null || resolvedStt !== null || resolvedPager !== null || resolvedAdvisorEnabled !== null || resolvedAdvisorDefaultModelRef !== null || resolvedAdvisorDisabled !== null || resolvedAdvisorEffective !== null || resolvedAdvisorTier !== null || resolvedAdvisorVision !== null || resolvedAdvisorModelRef !== null || resolvedExaminerModelRef !== null || resolvedExaminerEffort !== null)
        ? {
            chiefMeta: {
              ...store.chiefMeta,
              ...(resolvedChiefName !== null ? { chiefName: resolvedChiefName } : {}),
              ...(resolvedChatterMode !== null ? { chatterMode: resolvedChatterMode } : {}),
              ...(resolvedExternalMemory !== null ? { externalMemory: resolvedExternalMemory } : {}),
              ...(resolvedTts !== null ? { tts: resolvedTts } : {}),
              ...(resolvedStt !== null ? { stt: resolvedStt } : {}),
              ...(resolvedPager !== null ? { remotePager: resolvedPager } : {}),
              ...(resolvedAdvisorEnabled !== null ? { advisorEnabled: resolvedAdvisorEnabled } : {}),
              ...(resolvedAdvisorDefaultModelRef !== null ? { advisorDefaultModelRef: resolvedAdvisorDefaultModelRef } : {}),
              ...(resolvedAdvisorDisabled !== null ? { advisorDisabled: resolvedAdvisorDisabled } : {}),
              ...(resolvedAdvisorEffective !== null ? { advisorEffectiveEnabled: resolvedAdvisorEffective } : {}),
              ...(resolvedAdvisorTier !== null ? { advisorContextTier: resolvedAdvisorTier } : {}),
              ...(resolvedAdvisorVision !== null ? { advisorVision: resolvedAdvisorVision } : {}),
              ...(resolvedAdvisorModelRef !== null ? { modelRef: resolvedAdvisorModelRef } : {}),
              ...(resolvedExaminerModelRef !== null ? { advisorModelRef: resolvedExaminerModelRef } : {}),
              ...(resolvedExaminerEffort !== null ? { advisorThinkingEffort: resolvedExaminerEffort } : {}),
              ...(resolvedLocks ? { lockedModelEfforts: resolvedLocks } : {}),
              ...(resolvedTeamEffortMode ? { teamEffortMode: resolvedTeamEffortMode === 'manual' ? 'manual' : 'auto' } : {}),
              ...(resolvedSessionEnabled !== null ? { sessionEnabled: resolvedSessionEnabled } : {}),
              ...(resolvedDefaultAutoEnable !== null ? { defaultAutoEnableSessions: resolvedDefaultAutoEnable } : {}),
              ...(resolvedRunMode !== null ? { runMode: resolvedRunMode } : {}),
              ...(resolvedPaceMode !== null ? { paceMode: resolvedPaceMode, stopped: resolvedPaceMode === 'stopped' } : {}),
              ...(resolvedGlobalSafety !== null ? { globalSafetyGuardEnabled: resolvedGlobalSafety } : {}),
              ...(resolvedSessionSafety !== null ? { sessionSafetyGuardEnabled: resolvedSessionSafety } : {}),
              ...(resolvedTacticalModes
                ? { tacticalModes: { ...(store.chiefMeta.tacticalModes || {}), ...resolvedTacticalModes } }
                : {}),
              ...((resolvedRuntimeGuard || isResumeOp)
                ? {
                    runtimeGuard: {
                      ...((store.chiefMeta && store.chiefMeta.runtimeGuard) || {}),
                      ...(resolvedRuntimeGuard || {}),
                      ...(isResumeOp ? {
                        circuitBroken: false,
                        circuitReason: '',
                        circuitKind: '',
                        circuitDetail: '',
                        hazardAlert: null,
                      } : {}),
                    },
                    ...(isResumeOp ? { stopped: false } : {}),
                  }
                : {}),
            },
          }
        : {}),
      ...(updatedSubagents ? { subagents: updatedSubagents } : {}),
    })
    if (resolvedLocks) void refresh()
    const isSimpleConfigUi = store.uiExperienceMode !== 'expert' && !store.classicSimple
    const effPermForToast = String(
      (value && value.view && value.view.config && value.view.config.permissionMode)
      || (value && value.config && value.config.permissionMode)
      || nextCfg.permissionMode
      || (store.chiefMeta && store.chiefMeta.permissionMode)
      || '',
    ).trim().toLowerCase()
    if (nextCfg.ackHazardAlertId || nextCfg._quietToast) {
      // Quietly acknowledged (or interactive head-pat bubble handles its own feedback)
    } else if (typeof nextCfg.chatterMode === 'string') {
      const chatterMap = {
        silent: bi('🤫 已切到「沉默模式」：仅硬阻塞或高危红线时打扰', '🤫 Silent mode: only alerts on hard blockers or hazards'),
        keypoint: bi('✦ 已切到「关键点插话」：卡点或转折主动提示', '✦ Keypoint mode: interjects on blockers and milestones'),
        chatty: bi('💬 已切换至「话痨模式」：每轮主动补充点评与细节提醒', '💬 Chatty mode: active commentary after turns'),
      }
      patch({ notice: chatterMap[nextCfg.chatterMode] || bi('✦ 已更新交互频率', '✦ Chatter cadence updated') })
    } else if (nextCfg.emergencyStopIntervention) {
      patch({ notice: isSimpleConfigUi ? formatChiefConfigToast(nextCfg, { isSimpleUi: true, effPerm: effPermForToast }) : '⏹ 已急停：强介入和自动恢复都已停下' })
    } else if (typeof nextCfg.permissionMode === 'string') {
      const savedPerm = (value.config && value.config.permissionMode)
        || (value.view && value.view.config && value.view.config.permissionMode)
        || ''
      if (savedPerm && savedPerm !== nextCfg.permissionMode) {
        patch({
          staleBackendDetected: true,
          staleBackendDismissed: false,
          error: '权限设置没生效，后台还在跑旧版本。请重启一下 DeepSeek Harness 客户端。',
        })
        return null
      }
      const permMap = {
        advisor: '已切换至 L0 只读模式：仅分析与提供建议，不修改文件、看板或档案',
        assistant: '已切换至 L1 记事模式：包含 L0 能力，可整理记忆、档案与看板（不修改代码）',
        strategist: '已切换至 L2 确认模式：包含 L1 能力，修改文件、发送消息或压缩前均会弹窗确认',
        chief: '已切换至 L3 自主模式：包含 L2 能力，可自主推进与修改文件（仍受安全规则约束）',
      }
      patch({ notice: permMap[nextCfg.permissionMode] || '已更新权限设置' })
    } else if (nextCfg.tacticalModes && typeof nextCfg.tacticalModes === 'object') {
      if (value.compactLowWarning) {
        patch({ notice: '⚠️ ' + value.compactLowWarning })
      } else if (normalizeMaxTurnsVal(nextCfg.tacticalModes.maxInterventionTurns) === 0 && Object.prototype.hasOwnProperty.call(nextCfg.tacticalModes, 'maxInterventionTurns') && !nextCfg.confirmedInterventionRisk) {
        patch({ notice: '♾️ 已开启不限轮数：参谋长将持续跟进直至任务完成' })
      } else if (typeof nextCfg.tacticalModes.intervention === 'boolean' && nextCfg.confirmedInterventionRisk) {
        const ko = value.immediateKickoff
        patch({
          notice: nextCfg.tacticalModes.intervention
            ? (ko && ko.triggered
                ? '⚡ 已开启强介入并锁好目标，马上开始推进'
                : (ko && ko.queuedApproval
                    ? '⚡ 已开启强介入，请在弹窗里同意第一步操作'
                    : '⚡ 已开启强介入并锁好目标'))
            : '已关闭强介入',
        })
      } else if (typeof nextCfg.tacticalModes.intervention === 'boolean' && Object.keys(nextCfg.tacticalModes).length === 1) {
        patch({ notice: nextCfg.tacticalModes.intervention ? '⚡ 已开启强介入' : '已关闭强介入' })
      } else if (typeof nextCfg.globalSafetyGuardEnabled === 'boolean' && nextCfg.tacticalModes && typeof nextCfg.tacticalModes.safetyGuardEnabled === 'boolean') {
        patch({
          notice: isSimpleConfigUi
            ? formatChiefConfigToast(nextCfg, { isSimpleUi: true, effPerm: effPermForToast })
            : (nextCfg.globalSafetyGuardEnabled
                ? '🛡 已开启全部对话与当前对话的安全拦截'
                : '⚠ 已关闭安全拦截：自动防误操作已放行'),
        })
      } else if (typeof nextCfg.tacticalModes.safetyGuardEnabled === 'boolean' && Object.keys(nextCfg.tacticalModes).length === 1) {
        patch({
          notice: isSimpleConfigUi
            ? formatChiefConfigToast(nextCfg, { isSimpleUi: true, effPerm: effPermForToast })
            : (nextCfg.tacticalModes.safetyGuardEnabled
                ? '🛡 当前对话安全拦截已开启'
                : '⚠ 当前对话已关闭安全拦截：自动防误操作已放行'),
        })
      } else if (typeof nextCfg.tacticalModes.cleanIntermediateArtifacts === 'boolean' && Object.keys(nextCfg.tacticalModes).length === 1) {
        if (!resolvedTacticalModes || typeof resolvedTacticalModes.cleanIntermediateArtifacts !== 'boolean') {
          rollbackOptimisticTactical()
          patch({
            staleBackendDetected: true,
            staleBackendDismissed: false,
            error: bi(
              '后台插件仍在运行旧版本，请重启 DeepSeek Harness 后再切换「交付时清理中间产物」开关。',
              'Backend is still running an older build. Restart DeepSeek Harness to toggle clean-artifacts.',
            ),
          })
          return null
        }
        patch({
          notice: isSimpleConfigUi
            ? formatChiefConfigToast(nextCfg, { isSimpleUi: true, effPerm: effPermForToast })
            : (nextCfg.tacticalModes.cleanIntermediateArtifacts
                ? bi('已开启：交付成品时自动提醒清理中间产物', 'Enabled: clean temp files on delivery')
                : bi('已关闭：交付时保留中间产物', 'Disabled: keep temp files on delivery')),
        })
      } else if (typeof nextCfg.tacticalModes.autoExternalHarness === 'boolean' && Object.keys(nextCfg.tacticalModes).length === 1) {
        if (!resolvedTacticalModes || typeof resolvedTacticalModes.autoExternalHarness !== 'boolean') {
          rollbackOptimisticTactical()
          patch({
            staleBackendDetected: true,
            staleBackendDismissed: false,
            error: bi(
              '后台插件仍在运行旧版本，请重启 DeepSeek Harness 后再切换「外部自主协同」开关。',
              'Backend is still running an older build. Restart DeepSeek Harness to toggle auto external collaboration.',
            ),
          })
          return null
        }
        patch({
          notice: nextCfg.tacticalModes.autoExternalHarness
            ? bi('⚡ 已开启外部自主协同：允许主对话与参谋长按需自动调遣 Codex / Claude Code', '⚡ Auto external collaboration enabled')
            : bi('已关闭外部自主协同：仅手动派单或显式 @ 点名时调用外部工具', 'Auto external collaboration disabled'),
        })
      } else if (typeof nextCfg.tacticalModes.multiSessionCollab === 'boolean' && Object.keys(nextCfg.tacticalModes).length === 1) {
        if (!resolvedTacticalModes || typeof resolvedTacticalModes.multiSessionCollab !== 'boolean') {
          rollbackOptimisticTactical()
          patch({
            staleBackendDetected: true,
            staleBackendDismissed: false,
            error: bi(
              '后台插件仍在运行旧版本，请重启 DeepSeek Harness 后再切换「多会话协同」开关。',
              'Backend is still running an older build. Restart DeepSeek Harness to toggle multi-session collaboration.',
            ),
          })
          return null
        }
        patch({
          notice: nextCfg.tacticalModes.multiSessionCollab
            ? bi('已开启多会话协同', 'Multi-session collaboration enabled')
            : bi('已关闭多会话协同', 'Multi-session collaboration disabled'),
        })
      } else {
        patch({ notice: '✦ 已更新自动控制开关' })
      }
    } else if (typeof nextCfg.globalSafetyGuardEnabled === 'boolean') {
      patch({
        notice: nextCfg.globalSafetyGuardEnabled
          ? '🛡 已开启全部对话安全拦截总开关'
          : '⚠ 已关闭全部对话安全拦截总开关：自动防误操作已放行',
      })
    } else if (typeof nextCfg.runMode === 'string') {
      const effPerm = effPermForToast
      const rmMap = {
        off: '⏸ 已切换至手动响应：平时静默不耗额度，仅在你主动提问或操作时响应',
        patrol: effPerm === 'advisor'
          ? '🛡 已开启只读巡检（自动巡检）：当前 L0 仅观察提醒；如需自动整理看板或档案，请切至 L1 记事模式'
          : '🛡 已切换至自动巡检：平时静默不耗额度，仅在报错、断线或触发拦截规则时介入',
        managed: '⚡ 已切换至自动托管：持续跟进任务进度，空闲超时或达到用量上限时自动停止',
      }
      patch({ notice: isSimpleConfigUi ? formatChiefConfigToast(nextCfg, { isSimpleUi: true, effPerm }) : (rmMap[nextCfg.runMode] || '已更新运行方式') })
    } else if (typeof nextCfg.thinkingEffort === 'string') {
      patch({ notice: `🧠 思考深度已切到「${nextCfg.thinkingEffort === 'auto' ? '自动' : nextCfg.thinkingEffort}」` })
    } else if (typeof nextCfg.advisorThinkingEffort === 'string') {
      patch({ notice: `🩺 顾问模型思考深度已设为「${nextCfg.advisorThinkingEffort ? nextCfg.advisorThinkingEffort : '跟随参谋模型'}」` })
    } else if (typeof nextCfg.advisorModelRef === 'string') {
      const cat = (value && value.view && value.view.models) || store.secModelsCatalog
      const examLabel = nextCfg.advisorModelRef ? fullModelWithChannel(nextCfg.advisorModelRef, cat) : ''
      patch({
        notice: nextCfg.advisorModelRef
          ? `🩺 顾问模型已设为：${examLabel}`
          : '🩺 顾问模型已切回「跟随参谋模型」',
      })
    } else if (typeof nextCfg.modelRef === 'string') {
      const cat = (value && value.view && value.view.models) || store.secModelsCatalog
      const followHint = (cat && (cat.followLabel || fullModelWithChannel(cat.followRef || cat.defaultRef, cat))) || ''
      const modelEgg = !preserveAppearance && (autoBrandEgg || detectChiefBrandFromModelRef(
        nextCfg.modelRef || (cat && (cat.followRef || cat.defaultRef)) || (store.chiefMeta && store.chiefMeta.followModelRef) || '',
        cat,
      ))
      if (modelEgg) saveUiSkin(modelEgg.skin)
      const modelLabel = nextCfg.modelRef ? fullModelWithChannel(nextCfg.modelRef, cat) : followHint
      if (autoRolledName && modelEgg) {
        patch({
          notice: nextCfg.modelRef
            ? `彩蛋触发！已切到 ${modelLabel} · 化身「${autoRolledName}」，主题已切至「${modelEgg.skinLabelZh}」`
            : `彩蛋触发！已切回跟随主对话（${modelLabel || '主模型'}）· 化身「${autoRolledName}」，主题已切至「${modelEgg.skinLabelZh}」`,
        })
      } else if (modelEgg) {
        patch({
          notice: nextCfg.modelRef
            ? `彩蛋触发！已切到 ${modelLabel}，主题已切至「${modelEgg.skinLabelZh}」`
            : `彩蛋触发！已切回跟随主对话模型${followHint ? '（' + followHint + '）' : ''}，主题已切至「${modelEgg.skinLabelZh}」`,
        })
      } else {
        patch({
          notice: nextCfg.modelRef
            ? '参谋模型已切换：' + modelLabel
            : '已切回跟随主对话模型' + (followHint ? '（' + followHint + '）' : ''),
        })
      }
    } else if (typeof nextCfg.chiefName === 'string') {
      const nameEgg = resolvedChiefName ? detectChiefBrandFromName(resolvedChiefName) : null
      if (nameEgg) saveUiSkin(nameEgg.skin)
      patch({
        notice: nameEgg
          ? `彩蛋触发！「${resolvedChiefName}」已自动切换主题至「${nameEgg.skinLabelZh}」`
          : resolvedChiefName
            ? `🏷️ 参谋长专属名称已设为「${resolvedChiefName}」`
            : '🏷️ 已恢复默认名称「参谋长」',
      })
    } else if (typeof nextCfg.teamEffortMode === 'string') {
      patch({
        notice: nextCfg.teamEffortMode === 'manual'
          ? '✋ 团队思考深度已设为手动，参谋长不会自动调整'
          : '🪄 团队思考深度已设为自动，参谋长会按任务复杂度自动调整',
      })
    } else if (nextCfg.directSetAgentEffort && typeof nextCfg.directSetAgentEffort === 'object') {
      const t = nextCfg.directSetAgentEffort.target || 'lead'
      const e = nextCfg.directSetAgentEffort.reasoningEffort || nextCfg.directSetAgentEffort.effort || 'medium'
      patch({ notice: `🧠 已把 @${t} 的思考深度调成 ${e}` })
    } else if (nextCfg.toggleLockAgentEffort && typeof nextCfg.toggleLockAgentEffort === 'object') {
      const t = nextCfg.toggleLockAgentEffort.target || 'lead'
      const l = Boolean(nextCfg.toggleLockAgentEffort.locked)
      patch({ notice: l ? `🔒 已锁定 @${t} 的思考深度，参谋长不能自动修改` : `🔓 已解锁 @${t} 的思考深度` })
    } else if (nextCfg.preset) {
      const presetMap = isSimpleConfigUi
        ? {
            observer: bi('已切换至「只读旁观」：只查看进展，不修改文件', 'Switched to Observer: read-only, no file edits'),
            collab: bi('已切换至「人机协作」：关键步骤会先请你确认', 'Switched to Collab Mode: asks confirmation before key steps'),
            away: bi('已切换至「离桌托管」：自动推进免确认（达上限或空闲会自动暂停）', 'Switched to Away Mode: auto-runs with budget & idle guardrails'),
          }
        : {
            observer: bi('👁 已切换至「只读旁观」：L0 只读 · 手动响应 · 低思考', '👁 Switched to Observer: L0 · Off · Low thinking'),
            collab: bi('🤝 已切换至「日常协作」：L2 确认 · 自动巡检 · 执行前确认', '🤝 Switched to Co-Pilot: L2 · Patrol · Ask First'),
            away: bi('🚀 已切换至「离桌托管」：L3 自主 · 自动托管 · 80%自动压缩 · 默认不限次数与额度', '🚀 Switched to Away Mode: L3 · Managed · 80% compact · Unlimited by default'),
          }
      patch({ notice: presetMap[nextCfg.preset] || (isSimpleConfigUi ? bi('已更新工作模式', 'Work mode updated') : bi('✦ 已套用预设模式', '✦ Preset applied')) })
    } else if (typeof nextCfg.uiLang === 'string') {
      const langNames = { auto: bi('自动', 'Auto'), zh: '简体中文', en: 'English' }
      patch({ notice: bi('🌐 语言已切到：', '🌐 Language: ') + (langNames[nextCfg.uiLang] || nextCfg.uiLang) })
    } else if (nextCfg.resetManagedBudget) {
      patch({ notice: bi('↺ 已清零本轮托管额度计数', '↺ Managed usage counter reset') })
    } else if (typeof nextCfg.notifyEnabled === 'boolean') {
      patch({ notice: nextCfg.notifyEnabled ? bi('🔔 已开启桌面通知提醒', '🔔 Desktop alerts on') : bi('🔕 已关闭桌面通知提醒', '🔕 Desktop alerts off') })
    } else if (typeof nextCfg.notifySound === 'boolean') {
      patch({ notice: nextCfg.notifySound ? bi('🔊 已开启提示音', '🔊 Sound on') : bi('🔇 已关闭提示音', '🔇 Sound off') })
    } else if (nextCfg.tts && typeof nextCfg.tts === 'object') {
      patch({ notice: bi('🎙️ 已保存语音播报设置', '🎙️ Chief voice settings saved') })
    } else if (nextCfg.stt && typeof nextCfg.stt === 'object') {
      patch({ notice: bi('🎤 已保存开放语音识别（Open STT）配置', '🎤 Open STT config saved') })
    } else if (nextCfg.remotePager && typeof nextCfg.remotePager === 'object') {
      patch({ notice: bi('📱 已保存手机远程传呼设置', '📱 Remote pager settings saved') })
    } else if (typeof nextCfg.sessionEnabled === 'boolean') {
      patch({
        notice: isSimpleConfigUi
          ? formatChiefConfigToast(nextCfg, { isSimpleUi: true, effPerm: effPermForToast })
          : (nextCfg.sessionEnabled
              ? bi('✅ 已在本对话启用参谋长（摘要、看板与安全拦截已生效）', '✅ Chief enabled for this chat (prompts, board & Safety Block active)')
              : bi('⏸ 已停用本对话参谋长（恢复普通零侵入状态）', '⏸ Chief disabled for this chat (zero-intrusion mode)')),
      })
      void refresh()
      void loadChiefView(false)
    } else if (typeof nextCfg.defaultAutoEnableSessions === 'boolean') {
      patch({
        notice: nextCfg.defaultAutoEnableSessions
          ? bi('⚡ 新对话将默认自动启用参谋长', '⚡ New sessions will auto-enable Chief by default')
          : bi('🛡 新对话已恢复按需手动启用（普通窗口零打扰）', '🛡 New sessions stay opt-in by default (zero intrusion)'),
      })
      void refresh()
    } else if (nextCfg.managedBudgetMaxCalls !== undefined || nextCfg.managedBudgetMaxTokens !== undefined) {
      patch({ notice: bi('💰 已更新自动托管用量上限', '💰 Spending limits updated') })
    } else if (typeof nextCfg.paceMode === 'string') {
      const paceNotice = nextCfg.paceMode === 'stopped'
        ? '⏹ 已切换至手动响应：自动推进与后台巡检均已暂停'
        : nextCfg.paceMode === 'auto'
          ? '⚡ 已开启本对话自动托管：仅监管当前对话，空闲超时或完成后自动停止'
          : nextCfg.paceMode === 'smart'
            ? '🛡 已切换至自动巡检：平时静默不耗额度，遇报错或拦截时自动介入'
            : '⏸ 已切换至手动响应：平时不自动运行，仅在你主动提问或操作时响应'
      patch({ notice: paceNotice })
    } else if (typeof nextCfg.autoPilot === 'boolean') {
      patch({ notice: nextCfg.autoPilot ? '⚡ 已开启本对话自动托管' : '已切换至手动响应' })
    }
    return value
  } catch (error) {
    if (reqEpoch !== Number(store.sessionEpoch || 0)) return null
    rollbackOptimisticTactical()
    const payload = error && error.payload
    if (payload && payload.requireChiefRiskConfirm) {
      if (nextCfg && nextCfg.preset === 'away') {
        patch({ awayPresetModalOpen: true, awayPresetAgreed: false, secPermMenuOpen: false, secPaceMenuOpen: false })
        return null
      }
      patch({ chiefRiskModalOpen: true, chiefRiskAgreed: false, secPermMenuOpen: false })
      return null
    }
    if (payload && payload.requireAutoPilotConfirm) {
      if (nextCfg && nextCfg.preset === 'away') {
        patch({ awayPresetModalOpen: true, awayPresetAgreed: false, secPermMenuOpen: false, secPaceMenuOpen: false })
        return null
      }
      patch({ autoPilotConfirmOpen: true, secPaceMenuOpen: false })
      return null
    }
    if (payload && payload.requireSafetyGuardConfirm) {
      patch({
        safetyGuardModalOpen: true,
        safetyGuardModalScope: payload.scope === 'global' ? 'global' : 'session',
        safetyGuardAgreed: false,
        safetyGuardPauseWalls: Array.isArray(store.guardWalls) && store.guardWalls.some(w => w && w.activeNow),
        tacticalMenuOpen: false,
      })
      return null
    }
    patch({ error: String((error && error.message) || error) })
    return null
  }
}

export async function applyScenarioPreset(presetId, extra = {}) {
  const id = String(presetId || '').trim().toLowerCase()
  if (!id) return null
  if (id === 'away' && !(extra && extra.confirmedChiefRisk && extra.confirmedAutoPilot)) {
    const meta = store.chiefMeta || {}
    const alreadyReady = Boolean(meta.chiefRiskVerified) && meta.permissionMode === 'chief' && meta.runMode === 'managed'
    if (!alreadyReady) {
      patch({ awayPresetModalOpen: true, awayPresetAgreed: false, secPermMenuOpen: false, secPaceMenuOpen: false })
      return null
    }
  }
  return updateSecConfig({ preset: id, ...extra })
}

export async function ingestSecImageFiles(fileList) {
  const incoming = Array.from(fileList || []).filter(f => {
    if (!f) return false
    const t = String(f.type || '').toLowerCase()
    if (t === 'image/jpg' || SEC_IMAGE_MIMES.has(t)) return true
    return /\.(png|jpe?g|webp|gif)$/i.test(String(f.name || ''))
  })
  if (!incoming.length) {
    patch({ notice: '只支持 PNG、JPG、WebP、GIF 图片' })
    return
  }
  const existing = Array.isArray(store.secImages) ? store.secImages : []
  const slots = Math.max(0, SEC_MAX_IMAGES - existing.length)
  if (!slots) {
    patch({ notice: `最多一次上传 ${SEC_MAX_IMAGES} 张图片` })
    return
  }
  const picked = incoming.slice(0, slots)
  if (incoming.length > slots) {
    patch({ notice: `一次最多传 ${SEC_MAX_IMAGES} 张，已选前 ${slots} 张` })
  }
  const encoded = []
  for (const file of picked) {
    try {
      encoded.push(await encodeImageForChief(file))
    } catch (err) {
      patch({ error: String((err && err.message) || err) })
    }
  }
  if (encoded.length) {
    const latest = Array.isArray(store.secImages) ? store.secImages : []
    patch({ secImages: [...latest, ...encoded].slice(0, SEC_MAX_IMAGES) })
  }
}

export async function submitChiefBar(overrideText = '', quickTag = '', extraOpts = null) {
  const opts = extraOpts && typeof extraOpts === 'object' ? extraOpts : {}
  const voiceChat = Boolean(opts.voiceChat)
  const voiceTranscriptId = typeof opts.voiceTranscriptId === 'string' ? opts.voiceTranscriptId : ''
  const rawInput = String(overrideText || store.secInput || '').trim()
  const imgs = overrideText ? [] : (Array.isArray(store.secImages) ? store.secImages : [])
  if ((!rawInput && !imgs.length) || store.secBusy) return
  const quoted = !overrideText && store.secQuoteTask && typeof store.secQuoteTask === 'object'
    ? store.secQuoteTask
    : null
  const quoteHeader = quoted
    ? `[引用任务「${clampTitle(quoted.title || quoted.id, 48)}」(${quoted.status || 'todo'}${quoted.agent ? `, @${quoted.agent}` : ''})]`
    : ''
  const text = quoteHeader
    ? (rawInput ? `${quoteHeader}\n${rawInput}` : quoteHeader)
    : rawInput
  const target = (overrideText || voiceChat || (opts.interactiveResult && store.uiExperienceMode !== 'expert')) ? 'auto' : (store.secTarget || 'auto')
  const mode = store.secMode || 'steer'
  const interactive = opts.interactiveResult && target==='auto' && !voiceChat && !quoted && !quickTag &&
    !/^[@/]/.test(rawInput) && store.uiExperienceMode!=='expert' && (!store.sessionId || store.chiefMeta?.sessionEnabled!==false)
  const previous = interactive && !store.c4Shelf && store.c4Output?.sid===store.sessionId && store.c4Output.edit ? store.c4Output.spec : null
  const priorOutput=previous?store.c4Output:null
  const resultBase=priorOutput?.book?{id:priorOutput.book.id,version:priorOutput.version,revision:priorOutput.book.revision}:null
  const fxSpec = interactive ? {tone:'neon',tab:'chief',label:'参谋长正在处理…'} : classifyChiefWorkFx(text, quickTag)
  let reqEpoch = Number(store.sessionEpoch || 0)
  let activeSessionId = String(store.sessionId || '').trim()
  const runSubmit = async () => {
    let deferredVoiceSpeak = false
    if (voiceChat) {
      runtimeRefs.ttsSuppressAutoSpeakUntil = Date.now() + 30000
    }
    const startedAt = Date.now()
    const askReqId = 'ask-' + startedAt + '-' + Math.random().toString(36).slice(2, 6)
    const setInFlight = (sidVal) => {
      const cleanSid = String(sidVal || '').trim()
      if (!cleanSid) return
      if (!(runtimeRefs.inFlightAskBySession instanceof Map)) {
        runtimeRefs.inFlightAskBySession = new Map()
      }
      runtimeRefs.inFlightAskBySession.set(cleanSid, {
        reqId: askReqId,
        text: rawInput || text,
        startedAt,
        quickAction: quickTag || '',
      })
    }
    const isLatestForTarget = () => {
      if (!activeSessionId) return reqEpoch === Number(store.sessionEpoch || 0)
      const cur = runtimeRefs.inFlightAskBySession instanceof Map
        ? runtimeRefs.inFlightAskBySession.get(activeSessionId)
        : null
      return !cur || cur.reqId === askReqId
    }
    const isOnTargetSession = () => activeSessionId
      ? store.sessionId === activeSessionId
      : reqEpoch === Number(store.sessionEpoch || 0)
    if (activeSessionId) setInFlight(activeSessionId)
    patch({
      secBusy: true,
      secBusyStartedAt: startedAt,
      lastTurnDispatchedAt: startedAt,
      secPendingPrompt: {
        text: rawInput || text,
        at: startedAt,
        sessionId: activeSessionId,
      },
      chiefQuickAction: quickTag || '',
      ...(overrideText ? {} : { secInput: '', secImages: [], secQuoteTask: null }),
      ...(voiceChat ? { voiceHandsFreeStandby: false } : {}),
      error: '',
    })
    if (store.uiExperienceMode !== 'expert' && !activeSessionId) {
      const wasInMainPage = Boolean(store.panel === SIDE_ID || store.convView)
      let preferredWorkspaceId = ''
      try {
        const wsSvc = service('workspaces')
        const snap = wsSvc && wsSvc.list && typeof wsSvc.list.getSnapshot === 'function' ? wsSvc.list.getSnapshot() : null
        const activeWs = snap && (snap.activeWorkspaceId || snap.currentWorkspaceId || (Array.isArray(snap.workspaces) ? (snap.workspaces.find(w => w && w.active)?.id || snap.workspaces[0]?.id) : ''))
        if (activeWs) preferredWorkspaceId = String(activeWs).trim()
      } catch {}
      const created = await call('chief/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          session: '',
          quickAction: 'create_simple_session',
          ...(preferredWorkspaceId ? { workspaceId: preferredWorkspaceId } : {}),
        }),
      }).catch(err => ({ ok: false, error: String((err && err.message) || err || '') }))
      const newSid = created && created.ok && created.sessionId ? String(created.sessionId).trim() : ''
      if (!newSid) {
        patch({
          secBusy: false,
          secBusyStartedAt: 0,
          secPendingPrompt: null,
          chiefQuickAction: '',
          ...(overrideText ? {} : { secInput: rawInput, secImages: imgs, ...(quoted ? { secQuoteTask: quoted } : {}) }),
          error: (created && created.error) || '暂时无法自动新建对话，请先点击左侧「新会话」后再发送。',
        })
        return
      }
      activeSessionId = newSid
      setInFlight(newSid)
      if (typeof apiBridge.adoptSession === 'function') {
        apiBridge.adoptSession('simple-page', newSid)
      } else {
        if (SESSION_SOURCES && typeof SESSION_SOURCES.set === 'function') SESSION_SOURCES.set('simple-page', newSid)
        store.sessionId = newSid
      }
      patch({
        sessionId: newSid,
        secBusy: true,
        secBusyStartedAt: startedAt,
        secPendingPrompt: { text: rawInput || text, at: startedAt, sessionId: newSid },
        chiefQuickAction: quickTag || '',
        chiefMeta: {
          ...(store.chiefMeta || {}),
          sessionEnabled: true,
          permissionMode: 'strategist',
        },
        error: '',
      })
      reqEpoch = Number(store.sessionEpoch || 0)
      try {
        const sessionsSvc = service('sessions') || (runtimeRefs.navigation && runtimeRefs.navigation.sessions) || null
        if (sessionsSvc && typeof sessionsSvc.refresh === 'function') {
          void sessionsSvc.refresh()
        }
        if (wasInMainPage) {
          runtimeRefs.simplePageRequest = { session: newSid, epoch: reqEpoch, at: Date.now() }
        }
        if (sessionsSvc && typeof sessionsSvc.open === 'function') {
          sessionsSvc.open(newSid)
        } else if (runtimeRefs.navigation && typeof runtimeRefs.navigation.openSession === 'function') {
          runtimeRefs.navigation.openSession(newSid)
        }
        if (wasInMainPage) {
          openChiefInMainPage()
          setTimeout(() => {
            if (store.uiExperienceMode !== 'expert' && store.sessionId === newSid && !store.convView && store.panel !== SIDE_ID) {
              openChiefInMainPage()
            }
          }, 80)
        }
      } catch {}
    }
    if (interactive && activeSessionId) {
      const curPerm = String((store.chiefMeta && store.chiefMeta.permissionMode) || 'advisor').trim().toLowerCase()
      if (['advisor', 'assistant', ''].includes(curPerm)) {
        try {
          const elevCfg = await call('chief/config', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              session: activeSessionId,
              permissionMode: 'strategist',
            }),
          })
          if (elevCfg && elevCfg.ok !== false) {
            patch({
              chiefMeta: {
                ...(store.chiefMeta || {}),
                permissionMode: 'strategist',
              },
            })
          }
        } catch {}
      }
    }
    try {
      const value = await call('chief/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          session: activeSessionId,
          text,
          target,
          mode,
          ...(interactive ? {interactiveResult:true,...(resultBase?{resultBase}:previous?{previousResult:previous}:{})} : {}),
          ...(quickTag ? { quickAction: quickTag } : {}),
          ...(voiceChat ? { voiceChat: true } : {}),
          ...(voiceTranscriptId ? { voiceTranscriptId } : {}),
          images: imgs.map(({ name, mediaType, data }) => ({ name, mediaType, data })),
        }),
      })
      const nextOutputObj = (interactive && store.uiExperienceMode !== 'expert' && (value?.artifact || value?.artifactError || previous))
        ? {
            ...(!value.artifact && priorOutput ? priorOutput : value.resultMeta || {}),
            sid: activeSessionId,
            spec: value.artifact || previous,
            error: value.artifactError || '',
            edit: false,
            id: !value.artifact && priorOutput ? priorOutput.id : Date.now(),
          }
        : null
      if (activeSessionId && nextOutputObj && nextOutputObj.spec) {
        rememberSessionOutput(activeSessionId, nextOutputObj)
      }
      if (!isLatestForTarget()) return
      if (!isOnTargetSession()) {
        if (value && (value.reply || nextOutputObj)) {
          patch({
            notice: nextOutputObj
              ? '另一会话的清单/成品已生成，切回该对话即可查看'
              : '另一会话的参谋长任务已处理完成，切回该对话即可查看',
          })
        }
        return
      }
      if (value) {
        const actions = []
        const seenActions = new Set()
        const pushAction = (label) => {
          const clean = typeof label === 'string' ? label.trim() : ''
          if (!clean || seenActions.has(clean)) return
          seenActions.add(clean)
          actions.push(clean)
        }
        for (const b of (value.actionBadges || [])) pushAction(b)
        for (const r of (value.relays || [])) {
          if (r && r.ok) pushAction('→ ' + (r.target || target))
        }
        for (const b of (value.boardOps || [])) pushAction(b)
        for (const a of (value.archiveOps || [])) pushAction(a)
        for (const n of (value.networkOps || [])) pushAction(n)
        for (const m of (value.memoryChanges || [])) {
          if (m && m.text) pushAction((m.op === 'remove' ? '移除：' : '记入：') + clampTitle(m.text, 14))
        }
        for (const wp of (value.wallProposals || [])) {
          if (wp && wp.title) pushAction('新拦截规则：' + clampTitle(wp.title, 14))
        }
        for (const wr of (value.wallRemovalProposals || [])) {
          if (wr && wr.title) pushAction('⚠️ 申请关规则：' + clampTitle(wr.title, 14))
        }
        for (const bp of (value.boundProposals || [])) {
          if (bp && bp.draftText) pushAction('建议改边界：' + clampTitle(bp.draftText, 12))
        }
        const createdSugCount = (Array.isArray(value.wallProposals) ? value.wallProposals.length : 0)
          + (Array.isArray(value.wallRemovalProposals) ? value.wallRemovalProposals.length : 0)
          + (Array.isArray(value.boundProposals) ? value.boundProposals.length : 0)
        const hasWallRemovalOnly = (Array.isArray(value.wallRemovalProposals) && value.wallRemovalProposals.length > 0)
          && !(Array.isArray(value.wallProposals) && value.wallProposals.length > 0)
          && !(Array.isArray(value.boundProposals) && value.boundProposals.length > 0)
        const isViewingChief = !store.settingsOpen && (store.tab || 'chief') === 'chief'
        const isSimpleUi = store.uiExperienceMode !== 'expert'
        const autoDestTab = (!isSimpleUi && isViewingChief)
          ? (createdSugCount > 0
              ? (hasWallRemovalOnly ? 'chief' : 'boundaries')
              : ((Array.isArray(value.archiveOps) && value.archiveOps.length > 0 && fxSpec.tab === 'chief') ? 'archive' : ''))
          : ''
        patch({
          ...(autoDestTab && autoDestTab !== store.tab ? { tab: autoDestTab, ...(autoDestTab === 'boundaries' ? { boundSubTab: 'rules' } : {}) } : {}),
          ...(interactive && store.uiExperienceMode!=='expert' && store.chiefMeta?.sessionEnabled!==false
            ? {...(value.teamRun?{c4Team:{sid:activeSessionId,run:value.teamRun,expanded:true}}:{}),c4Shelf:null,c4Output:nextOutputObj
              ? nextOutputObj
              : (value.teamRun?.status==='done'&&value.teamRun.result?store.c4Output:null)} : {}),
          secLatestReply: {
            sessionId: activeSessionId,
            chatId: value.view?.chat?.at(-1)?.id,
            ...(value.nextQuestion && target === 'auto' && !voiceChat && !quoted && !imgs.length
              ? { nextQuestion: value.nextQuestion }
              : {}),
            text: value.reply || '- 【已处理】已按吩咐执行完毕。',
            actions,
            ...(value.memoryRecall ? { memoryRecall: value.memoryRecall } : {}),
            ...(value.moodBadge ? { moodBadge: value.moodBadge } : {}),
            at: Date.now(),
          },
          ...(createdSugCount > 0
            ? {
                notice: isSimpleUi
                  ? '有新的建议待你确认'
                  : (hasWallRemovalOnly
                      ? `⚠️ 参谋长申请关闭 ${value.wallRemovalProposals.length} 条自定义拦截规则，请在上方建议卡片里决定`
                      : `✨ 已生成 ${createdSugCount} 条待确认建议，点顶部「▶ 执行建议」就能生效`),
              }
            : {}),
        })
        if (createdSugCount > 0 && runtimeRefs.panelEl) {
          try {
            const scroller = runtimeRefs.panelEl.querySelector('.dnb-body')
            if (scroller && typeof scroller.scrollTo === 'function') {
              scroller.scrollTo({ top: 0, behavior: 'smooth' })
            } else if (typeof runtimeRefs.panelEl.scrollTo === 'function') {
              runtimeRefs.panelEl.scrollTo({ top: 0, behavior: 'smooth' })
            }
          } catch {}
        }
        if (Array.isArray(value.archiveOps) && value.archiveOps.length > 0) {
          void loadArchives(true)
        }
        if (actions.length) void refresh()
        if (voiceChat && value.voiceHandoffDraft) {
          patch({ voiceHandoffDraft: String(value.voiceHandoffDraft) })
        }
        if (voiceChat && value.reply) {
          deferredVoiceSpeak = true
          runtimeRefs.ttsSuppressAutoSpeakUntil = Date.now() + 5000
          void (async () => {
            const speakRes = await speakChiefText(value.reply, {
              itemId: `voice-chat:${Date.now()}`,
              label: bi('语音唠嗑', 'Voice Chat'),
              style: 'full',
            })
            const canResumeHandsFree = Boolean(
              store.voiceModeActive
              && store.voiceHandsFree
              && !store.secBusy
              && store.voiceRecState === 'idle',
            )
            if (
              canResumeHandsFree
              && !(speakRes && speakRes.cancelled)
              && typeof runtimeRefs.triggerVoiceAction === 'function'
            ) {
              patch({ voiceHandsFreeStandby: false })
              setTimeout(() => {
                if (
                  store.voiceModeActive
                  && store.voiceHandsFree
                  && !store.secBusy
                  && store.voiceRecState === 'idle'
                  && typeof runtimeRefs.triggerVoiceAction === 'function'
                ) {
                  patch({ voiceHandsFreeStandby: false })
                  void runtimeRefs.triggerVoiceAction('voice_chat')
                }
              }, 380)
            } else if (canResumeHandsFree) {
              patch({ voiceHandsFreeStandby: true })
            }
          })()
        }
      }
    } catch (error) {
      if (isOnTargetSession() && isLatestForTarget()) {
        patch({
          ...(overrideText ? {} : { secInput: rawInput, secImages: imgs, ...(quoted ? { secQuoteTask: quoted } : {}) }),
          error: String((error && error.message) || error),
        })
      }
    } finally {
      if (activeSessionId && runtimeRefs.inFlightAskBySession instanceof Map) {
        const cur = runtimeRefs.inFlightAskBySession.get(activeSessionId)
        if (cur && cur.reqId === askReqId) {
          runtimeRefs.inFlightAskBySession.delete(activeSessionId)
        }
      }
      if (!isOnTargetSession() || !isLatestForTarget()) return
      if (voiceChat && !deferredVoiceSpeak) {
        runtimeRefs.ttsSuppressAutoSpeakUntil = 0
      }
      const enterStandbyNow = Boolean(
        voiceChat
        && !deferredVoiceSpeak
        && store.voiceModeActive
        && store.voiceHandsFree
        && store.voiceRecState === 'idle',
      )
      patch({
        secBusy: false,
        secBusyStartedAt: 0,
        secPendingPrompt: null,
        chiefQuickAction: '',
        ...(enterStandbyNow ? { voiceHandsFreeStandby: true } : {}),
      })
    }
  }
  if (voiceChat) {
    await runSubmit()
    return
  }
  await withChiefWorkFx(fxSpec, runSubmit)
}

export async function fetchVoiceInboxApi(limit = 40, scope = 'session') {
  const reqSid = String(store.sessionId || '').trim()
  const cleanScope = scope === 'all' ? 'all' : 'session'
  try {
    const out = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: reqSid,
        op: 'tts.voice_inbox_list',
        limit,
        scope: cleanScope,
      }),
    })
    if (out && out.ok && String(store.sessionId || '').trim() === reqSid) {
      patch({ voiceInboxData: out })
    }
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '加载语音收件区失败') }
  }
}

let themeSyncTimer = null
let pendingThemeSyncPatch = {}

runtimeRefs.syncThemeToServer = (themePatch = {}) => {
  if (!themePatch || typeof themePatch !== 'object') return
  pendingThemeSyncPatch = { ...pendingThemeSyncPatch, ...themePatch }
  if (themeSyncTimer) clearTimeout(themeSyncTimer)
  themeSyncTimer = setTimeout(() => {
    const payload = { ...pendingThemeSyncPatch }
    pendingThemeSyncPatch = {}
    themeSyncTimer = null
    if (!Object.keys(payload).length) return
    void call('chief/config', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || 'global',
        ...payload,
      }),
    }).catch(() => null)
  }, 240)
}

apiBridge.loadChiefView = loadChiefView

apiBridge.fetchVoiceInboxApi = fetchVoiceInboxApi

export function cuiFormatColdCompactFeedback(res) {
  if (res && res.ok) {
    const prunedCount = Math.max(0, Number(res.prunedCount) || 0)
    const charsRemoved = Math.max(0, Number(res.charsRemoved) || 0)
    const retiredSubagentCount = Math.max(0, Number(res.retiredSubagentCount) || 0)
    const harvestId = String(res.harvestId || '').trim()
    const stepsZh = []
    const stepsEn = []
    if (prunedCount > 0) {
      stepsZh.push(`已剪枝 ${prunedCount} 条旧工具输出（释放 ${charsRemoved} 字符）`)
      stepsEn.push(`pruned ${prunedCount} old tool output(s) (${charsRemoved} chars)`)
    } else {
      stepsZh.push('无需剪枝旧输出')
      stepsEn.push('no old tool output needed pruning')
    }
    if (harvestId) {
      stepsZh.push(`已抢救关键细节至本局档案柜 #${harvestId}`)
      stepsEn.push(`archived highlights to #${harvestId}`)
    }
    if (res.noop) {
      stepsZh.push('当前上下文较短暂无需压缩')
      stepsEn.push('host history short (compact skipped)')
    } else {
      stepsZh.push('已完成宿主合规压缩')
      stepsEn.push('host compaction completed')
    }
    if (retiredSubagentCount > 0) {
      stepsZh.push(`顺带归档 ${retiredSubagentCount} 个冷掉的子代理`)
      stepsEn.push(`archived ${retiredSubagentCount} idle subagent(s)`)
    }
    return {
      tone: 'ok',
      canForce: false,
      text: bi(`🧊 冷对话压缩完成：${stepsZh.join(' → ')}`, `🧊 Cold Compact: ${stepsEn.join(' -> ')}`),
    }
  }
  if (res && (res.skipped === 'cache-still-warm' || res.skipped === 'idle-unknown')) {
    const st = (res && res.state) || {}
    const reason = String(res.error || '').trim() || bi(
      `前缀缓存仍在热窗口内（已闲置 ${st.idleMin ?? '?'}m < ${st.ttlMin ?? '?'}m），已自动跳过以保护 KV 缓存命中`,
      `KV prefix cache is still warm (${st.idleMin ?? '?'}m < ${st.ttlMin ?? '?'}m); skipped to protect hit rate`,
    )
    return {
      tone: 'warn',
      canForce: true,
      text: bi(`⏸ 已跳过冷对话压缩：${reason}`, `⏸ Cold Compact skipped: ${reason}`),
    }
  }
  if (res && res.skipped) {
    const reason = String(res.error || res.skipped).trim()
    return {
      tone: 'warn',
      canForce: false,
      text: bi(`⏸ 暂不可冷对话压缩：${reason}`, `⏸ Cold Compact skipped: ${reason}`),
    }
  }
  const errMsg = String((res && res.error) || bi('执行失败，请稍后重试', 'Failed to compact'))
  return {
    tone: 'err',
    canForce: false,
    text: bi(`⚠️ 冷对话压缩失败：${errMsg}`, `⚠️ Cold Compact failed: ${errMsg}`),
  }
}

export function cuiFormatRetireSubagentsFeedback(res) {
  if (res && res.ok) {
    const count = Math.max(0, Number(res.retiredCount) || 0)
    if (count > 0) {
      return {
        tone: 'ok',
        text: bi(
          `📦 已沉淀归档 ${count} 个已完成子代理，结论已写入本局档案柜（未改动原 DSH 日志）`,
          `📦 Archived ${count} completed subagent(s) into Session Cabinet (host JSONL untouched)`,
        ),
      }
    }
    return {
      tone: 'warn',
      text: bi(
        '📦 暂无可沉淀的已完成子代理（运行中或已归档条目已自动跳过）',
        '📦 No completed subagents ready to archive (running/already-archived skipped)',
      ),
    }
  }
  const errMsg = String((res && res.error) || bi('执行失败，请稍后重试', 'Failed to archive subagents'))
  return {
    tone: 'err',
    text: bi(`⚠️ 子代理沉淀失败：${errMsg}`, `⚠️ Subagent archiving failed: ${errMsg}`),
  }
}

export async function runColdCompactApi({ sessionId = '', force = false, inspectOnly = false, trigger = 'manual' } = {}) {
  try {
    const out = await call('hygiene/cold-compact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: sessionId || store.sessionId || '',
        force: Boolean(force),
        inspectOnly: Boolean(inspectOnly),
        trigger,
      }),
    })
    if (!inspectOnly && out && out.ok) void loadChiefView(false)
    return out
  } catch (error) {
    const payload = error && error.payload && typeof error.payload === 'object' ? error.payload : {}
    return {
      ...payload,
      ok: false,
      error: String((error && error.message) || payload.error || error || '执行冷对话压缩失败'),
    }
  }
}

export async function retireSubagentsApi({ sessionId = '', target = '', autoOnly = false } = {}) {
  try {
    const out = await call('hygiene/retire-subagents', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        op: 'retire',
        session: sessionId || store.sessionId || '',
        ...(target ? { target } : {}),
        autoOnly: Boolean(autoOnly),
      }),
    })
    if (out && out.ok) void loadChiefView(false)
    return out
  } catch (error) {
    const payload = error && error.payload && typeof error.payload === 'object' ? error.payload : {}
    return {
      ...payload,
      ok: false,
      error: String((error && error.message) || payload.error || error || '子代理沉淀收纳失败'),
    }
  }
}

export async function restoreArchivedSubagentApi({ sessionId = '', target = '' } = {}) {
  try {
    const out = await call('hygiene/retire-subagents', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        op: 'restore',
        session: sessionId || store.sessionId || '',
        target,
      }),
    })
    if (out && out.ok) void loadChiefView(false)
    return out
  } catch (error) {
    const payload = error && error.payload && typeof error.payload === 'object' ? error.payload : {}
    return {
      ...payload,
      ok: false,
      error: String((error && error.message) || payload.error || error || '还原归档子代理失败'),
    }
  }
}

export async function fetchExtensionsStatusApi({ sessionId = '', includeSummary = false } = {}) {
  try {
    return await call('extensions/status', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: sessionId || store.sessionId || '',
        includeSummary: Boolean(includeSummary),
      }),
    })
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '读取扩展总线状态失败') }
  }
}

export async function controlExtensionsApi({ sessionId = '', action = '', id = '', enabled, extContextMaxTokens } = {}) {
  try {
    const out = await call('extensions/control', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: sessionId || store.sessionId || '',
        action,
        ...(id ? { id } : {}),
        ...(typeof enabled === 'boolean' ? { enabled } : {}),
        ...(extContextMaxTokens !== undefined ? { extContextMaxTokens } : {}),
      }),
    })
    if (out && out.ok) {
      const prevMeta = (store && store.chiefMeta) || {}
      const prevExt = (prevMeta.extensionsMeta && typeof prevMeta.extensionsMeta === 'object') ? prevMeta.extensionsMeta : {}
      const nextExt = {
        ...prevExt,
        ...(typeof out.allDisconnected === 'boolean' ? { allDisconnected: out.allDisconnected } : {}),
        ...(typeof out.presenceDnd === 'boolean' ? { presenceDnd: out.presenceDnd } : {}),
        ...(typeof out.presenceMode === 'string' && out.presenceMode ? { presenceMode: out.presenceMode } : {}),
        ...(Array.isArray(out.satellites) ? { satellites: out.satellites } : {}),
        ...(out.extensionsMeta && typeof out.extensionsMeta === 'object' ? out.extensionsMeta : {}),
      }
      patch({
        chiefMeta: {
          ...prevMeta,
          extensionsMeta: nextExt,
        },
      })
      void loadChiefView(false)
    } else {
      patch({ error: String((out && out.error) || '更新扩展总线控制失败') })
    }
    return out
  } catch (error) {
    const msg = String((error && error.message) || error || '更新扩展总线控制失败')
    patch({ error: msg })
    return { ok: false, error: msg }
  }
}

export async function ensureSimpleSession({ openInHost = true } = {}) {
  if (store.sessionId && store.sessionId !== 'global') {
    return { ok: true, sessionId: store.sessionId, created: false }
  }
  const wasInMainPage = Boolean(store.panel === SIDE_ID || store.convView)
  let preferredWorkspaceId = ''
  try {
    const wsSvc = service('workspaces')
    const snap = wsSvc && wsSvc.list && typeof wsSvc.list.getSnapshot === 'function' ? wsSvc.list.getSnapshot() : null
    const activeWs = snap && (snap.activeWorkspaceId || snap.currentWorkspaceId || (Array.isArray(snap.workspaces) ? (snap.workspaces.find(w => w && w.active)?.id || snap.workspaces[0]?.id) : ''))
    if (activeWs) preferredWorkspaceId = String(activeWs).trim()
  } catch {}
  const created = await call('chief/ask', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      session: '',
      quickAction: 'create_simple_session',
      ...(preferredWorkspaceId ? { workspaceId: preferredWorkspaceId } : {}),
    }),
  }).catch(err => ({ ok: false, error: String((err && err.message) || err || '') }))
  const newSid = created && created.ok && created.sessionId ? String(created.sessionId).trim() : ''
  if (!newSid) {
    return {
      ok: false,
      error: (created && created.error) || '暂时无法自动新建对话，请先点击左侧「新会话」。',
    }
  }
  if (typeof apiBridge.adoptSession === 'function') {
    apiBridge.adoptSession('simple-page', newSid)
  } else {
    if (SESSION_SOURCES && typeof SESSION_SOURCES.set === 'function') SESSION_SOURCES.set('simple-page', newSid)
    store.sessionId = newSid
  }
  patch({
    sessionId: newSid,
    chiefMeta: {
      ...(store.chiefMeta || {}),
      sessionEnabled: true,
      permissionMode: 'strategist',
    },
    error: '',
  })
  if (openInHost) {
    const reqEpoch = Number(store.sessionEpoch || 0)
    try {
      const sessionsSvc = service('sessions') || (runtimeRefs.navigation && runtimeRefs.navigation.sessions) || null
      if (sessionsSvc && typeof sessionsSvc.refresh === 'function') {
        void sessionsSvc.refresh()
      }
      if (wasInMainPage) {
        runtimeRefs.simplePageRequest = { session: newSid, epoch: reqEpoch, at: Date.now() }
      }
      if (sessionsSvc && typeof sessionsSvc.open === 'function') {
        sessionsSvc.open(newSid)
      }
    } catch {}
  }
  return { ok: true, sessionId: newSid, created: true }
}

export async function resetSimpleChiefChat() {
  const sid = store.sessionId
  if (!sid || sid === 'global') return null
  stopChiefSpeech()
  const reqEpoch = Number(store.sessionEpoch || 0)
  try {
    const res = await callChiefAction(sid, 'reset_chat', { onlyIfBlank: false, clearBoard: true, sweepAllBlank: true })
    if (reqEpoch !== Number(store.sessionEpoch || 0) || store.sessionId !== sid) return null
    if (!res || res.ok === false) {
      patch({ error: String((res && res.error) || '未能清空当前对话记录') })
      return res
    }
    const sweptCount = Number(res.sweptBlankCount) || 0
    clearSessionOutput(sid)
    if (runtimeRefs.inFlightAskBySession instanceof Map) runtimeRefs.inFlightAskBySession.delete(sid)
    const prevSec = (store.secView && typeof store.secView === 'object') ? store.secView : null
    const nextSecView = (res.view && res.view.secView)
      ? res.view.secView
      : (prevSec ? { ...prevSec, chat: [], deliveredFiles: [], lastConclusion: null, suggestions: [] } : null)
    const prevMeta = store.chiefMeta || {}
    patch({
      board: null,
      c4Visual: null,
      secQuoteTask: null,
      secPendingPrompt: null,
      lastTurnDispatchedAt: 0,
      resolvedApprovalIds: {},
      resolvedElevationIds: {},
      dismissedApprovalIds: {},
      dismissedElevationIds: {},
      dismissedWaitIds: {},
      dismissedReceiptWarningIds: {},
      openApprovalModalId: '',
      secLatestReply: null,
      secView: nextSecView,
      c4Output: null,
      c4Shelf: null,
      c4Team: null,
      chiefMeta: {
        ...prevMeta,
        receipts: null,
        waitingCenter: null,
        conclusionSummary: null,
        lastConclusion: null,
        runtimeGuard: null,
        deliveredFiles: [],
      },
      error: '',
      notice: sweptCount > 0 ? `已清空当前对话并清理 ${sweptCount} 条残留草稿` : '已清空当前对话记录',
    })
    void refresh()
    return res
  } catch (error) {
    if (reqEpoch === Number(store.sessionEpoch || 0)) {
      patch({ error: String((error && error.message) || error || '未能清空当前对话记录') })
    }
    return { ok: false, error: String((error && error.message) || error) }
  }
}

export {
  decideApproval,
  decideElevation,
  togglePeerSessionLink,
  toggleBubbleHarness,
  toggleBubbleLock,
  emergencyStopBubble,
  dispatchBubbleHarness,
  refreshBubbleDiscovery,
  requestTogglePeerLink,
  decideSuggestion,
  executePendingSuggestions,
  dismissPendingSuggestions,
  requestConsolidateBounds,
  prefillSuggestion,
  probeExternalMemoryApi,
  retractExternalMemoryApi,
  discoverExternalMemoryApi,
  listExternalMemoryApi,
  addExternalMemoryApi,
  updateExternalMemoryApi,
  archiveExternalMemoryApi,
  restoreExternalMemoryApi,
  rollbackExternalMemoryApi,
  distillSopMemoryApi,
  adoptSopMemoryApi,
  removeExternalMemoryApi,
  designCustomThemeApi,
  probeEmbeddingApi,
  listMemoryDiaryApi,
  addMemoryDiaryApi,
  updateMemoryDiaryApi,
  deleteMemoryDiaryApi,
  getMemoryProfileApi,
  saveMemoryProfileApi,
  getMemoryPromptsApi,
  saveMemoryPromptApi,
  resetMemoryPromptApi,
  distillMemoryNowApi,
  importExternalMemorySourceApi,
  fetchGithubStarStatus,
  toggleGithubStarApi,
  cancelAdvisorConsultApi,
  triggerAdvisorConsultApi,
  fetchDiagnosticsSnapshotApi,
  exportChiefBundleApi,
  previewChiefBundleImportApi,
  importChiefBundleApi,
  rollbackChiefBundleApi,
  fetchChiefTtsStatusApi,
  probeChiefTtsApi,
  recordBrowserVoiceTranscriptApi,
  deleteVoiceInboxApi,
  dreamDigestVoiceInboxApi,
  fetchRemotePagerStatusApi,
  testRemotePagerApi,
  sendRemotePagerDigestApi,
}
