/**
 * src/client/api/chief.js — 助手视图、模型目录、协同水泡联动、审批/提权与许愿盒对话 API
 *
 * 【核心职责】
 *   承载 `loadChiefView` / `loadChiefModels` / `updateSecConfig` / 场景预设一键套用、
 *   操作审批（`decideApproval`）与权限提权（`decideElevation`）、
 *   协同水泡加退队/外协调用/锁死急停/待命池刷新扫描（`refreshBubbleDiscovery`）、
 *   以及建议条采纳、红线合并、图片附件摄入与底部许愿盒提交（`submitChiefBar`）。
 *
 * 【边界约定】
 *   - 处于 `src/client/api/*` 业务上层，单向依赖 `transport.js`、`board.js` 与 `archives.js`。
 */

import { CHIEF_PERMISSION_LABELS, SEC_IMAGE_MIMES, SEC_MAX_IMAGES } from '../constants.js'
import { store, patch, runtimeRefs, saveUiSkin } from '../store.js'
import {
  clampTitle,
  shortSession,
  fullModelWithChannel,
  encodeImageForChief,
  detectChiefBrandFromName,
  detectChiefBrandFromModelRef,
  rollChiefBrandNickname,
} from '../utils.js'
import { bi, setRuntimeUiLang } from '../i18n.js'
import { speakChiefText } from '../tts.js'
import { apiBridge, call, applySecView, classifyChiefWorkFx, resolveChiefSuggestionWorkFx, withChiefWorkFx } from './transport.js'
import { refresh, loadHandoff } from './board.js'
import { loadArchives } from './archives.js'

export async function loadChiefView(regenerate = false, opts = {}) {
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
    if (regenerate) patch({ error: String((error && error.message) || error) })
    return null
  } finally {
    if (regenerate) patch({ secRegenerating: false })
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

export async function updateSecConfig(nextCfg, { preserveAppearance = false } = {}) {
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

    const value = await call('chief/config', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        ...effectiveCfg,
        ...(lockPatchPayload ? { lockedModelEfforts: lockPatchPayload } : {}),
        session: store.sessionId,
      }),
    })
    if (value && value.requireAutoPilotConfirm) {
      patch({ autoPilotConfirmOpen: true, secPaceMenuOpen: false })
      return null
    }
    if (value && value.requireSafetyGuardConfirm) {
      patch({
        safetyGuardModalOpen: true,
        safetyGuardModalScope: value.scope === 'global' ? 'global' : 'session',
        safetyGuardAgreed: false,
        safetyGuardPauseWalls: Array.isArray(store.guardWalls) && store.guardWalls.some(w => w && w.activeNow),
      })
      return null
    }
    if (!value || value.ok === false) {
      patch({ error: (value && value.error) || '保存设置失败' })
      return null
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
    patch({
      compactInputDraft: null,
      compactLowWarning: value.compactLowWarning || '',
      ...((resolvedLocks || resolvedTeamEffortMode || resolvedSessionEnabled !== null || resolvedDefaultAutoEnable !== null || resolvedRunMode !== null || resolvedPaceMode !== null || resolvedGlobalSafety !== null || resolvedSessionSafety !== null || resolvedTacticalModes || resolvedChiefName !== null || resolvedChatterMode !== null || resolvedExternalMemory !== null || resolvedTts !== null || resolvedStt !== null || resolvedPager !== null || resolvedAdvisorEnabled !== null || resolvedAdvisorDefaultModelRef !== null || resolvedAdvisorDisabled !== null || resolvedAdvisorEffective !== null || resolvedAdvisorTier !== null || resolvedAdvisorVision !== null || resolvedAdvisorModelRef !== null || resolvedExaminerModelRef !== null || resolvedExaminerEffort !== null)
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
            },
          }
        : {}),
      ...(updatedSubagents ? { subagents: updatedSubagents } : {}),
    })
    if (resolvedLocks) void refresh()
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
      patch({ notice: '⏹ 已急停：强介入和自动恢复都已停下' })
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
          notice: nextCfg.globalSafetyGuardEnabled
            ? '🛡 已开启全部对话与当前对话的安全拦截'
            : '⚠ 已关闭安全拦截：自动防误操作已放行',
        })
      } else if (typeof nextCfg.tacticalModes.safetyGuardEnabled === 'boolean' && Object.keys(nextCfg.tacticalModes).length === 1) {
        patch({
          notice: nextCfg.tacticalModes.safetyGuardEnabled
            ? '🛡 当前对话安全拦截已开启'
            : '⚠ 当前对话已关闭安全拦截：自动防误操作已放行',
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
      const effPerm = String(
        (value && value.view && value.view.config && value.view.config.permissionMode)
        || nextCfg.permissionMode
        || (store.chiefMeta && store.chiefMeta.permissionMode)
        || '',
      ).trim().toLowerCase()
      const rmMap = {
        off: '⏸ 已切换至手动响应：平时静默不耗额度，仅在你主动提问或操作时响应',
        patrol: effPerm === 'advisor'
          ? '🛡 已开启只读巡检（自动巡检）：当前 L0 仅观察提醒；如需自动整理看板或档案，请切至 L1 记事模式'
          : '🛡 已切换至自动巡检：平时静默不耗额度，仅在报错、断线或触发拦截规则时介入',
        managed: '⚡ 已切换至自动托管：持续跟进任务进度，空闲超时或达到用量上限时自动停止',
      }
      patch({ notice: rmMap[nextCfg.runMode] || '已更新运行方式' })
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
      const presetMap = {
        observer: bi('👁 已切换至「只读旁观」：L0 只读 · 手动响应 · 低思考', '👁 Switched to Observer: L0 · Off · Low thinking'),
        collab: bi('🤝 已切换至「日常协作」：L2 确认 · 自动巡检 · 执行前确认', '🤝 Switched to Co-Pilot: L2 · Patrol · Ask First'),
        away: bi('🚀 已切换至「离桌托管」：L3 自主 · 自动托管 · 80%自动压缩 · 30次/300K上限', '🚀 Switched to Away Mode: L3 · Managed · 80% compact · 30 calls/300K cap'),
      }
      patch({ notice: presetMap[nextCfg.preset] || bi('✦ 已套用预设模式', '✦ Preset applied') })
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
        notice: nextCfg.sessionEnabled
          ? bi('✅ 已在本对话启用参谋长（摘要、看板与安全拦截已生效）', '✅ Chief enabled for this chat (prompts, board & Safety Block active)')
          : bi('⏸ 已停用本对话参谋长（恢复普通零侵入状态）', '⏸ Chief disabled for this chat (zero-intrusion mode)'),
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

export async function decideApproval(approvalId, decision) {
  if (!approvalId) return null
  const pendingList = Array.isArray(store.chiefMeta && store.chiefMeta.pendingApprovals)
    ? store.chiefMeta.pendingApprovals
    : []
  const targetApr = pendingList.find(a => a && a.id === approvalId) || null
  const isCompactApprove = decision === 'approve' && targetApr && targetApr.kind === 'compact'
  const reqEpoch = Number(store.sessionEpoch || 0)
  const expectedEpoch = Number((store.chiefMeta && store.chiefMeta.controlEpoch) || 0)
  patch({
    approvalBusyId: approvalId,
    error: '',
    ...(isCompactApprove ? { notice: '✓ 已授权压缩：正在抢救细节并压缩主对话…' } : {}),
  })
  const runRequest = () => call('chief/approval', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      session: store.sessionId,
      id: approvalId,
      decision,
      expectedEpoch,
    }),
  })
  try {
    const value = isCompactApprove
      ? await withChiefWorkFx(
          {
            tone: 'archive',
            tab: store.tab || 'chief',
            label: '🗜️ 正在抢救细节并压缩主对话（大上下文约需数十秒）…',
          },
          runRequest,
        )
      : await runRequest()
    if (reqEpoch !== Number(store.sessionEpoch || 0)) return value
    patch({
      approvalBusyId: '',
      openApprovalModalId: '',
      notice: decision === 'approve'
        ? (value && value.resumed
            ? '✓ 已批准并继续完成了原任务'
            : ((value && value.executed) ? '✓ 已批准并执行这次操作' : '✓ 已批准操作'))
        : '已拒绝这次操作',
    })
    return value
  } catch (error) {
    patch({ approvalBusyId: '', error: String((error && error.message) || error) })
    return null
  }
}

export async function decideElevation(elevationId, decision, targetMode, confirmedChiefRisk = false) {
  if (!elevationId) return null
  patch({ elevationBusy: true, error: '' })
  try {
    const value = await call('chief/elevation', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId,
        id: elevationId,
        decision,
        ...(targetMode ? { targetMode } : {}),
        confirmedChiefRisk: Boolean(confirmedChiefRisk),
      }),
    })
    patch({
      elevationBusy: false,
      elevationAgreed: false,
      elevationChosenMode: '',
      ...(decision === 'approve' ? { secLatestReply: null } : {}),
      notice: decision === 'approve'
        ? (value && value.resumed
            ? ('已批准升到 ' + (CHIEF_PERMISSION_LABELS[value.permissionMode || targetMode] || targetMode) + ' 并继续运行')
            : ('已批准升到 ' + (CHIEF_PERMISSION_LABELS[value.permissionMode || targetMode] || targetMode)))
        : '已拒绝提升权限',
    })
    return value
  } catch (error) {
    const payload = error && error.payload
    if (payload && payload.requireChiefRiskConfirm) {
      patch({ elevationBusy: false, error: '开启 L3 自主前，请先勾选下方的风险确认框' })
      return null
    }
    patch({ elevationBusy: false, error: String((error && error.message) || error) })
    return null
  }
}

export async function togglePeerSessionLink(peerId, linked) {
  try {
    const value = await call('chief/link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ session: store.sessionId, peerSession: peerId, linked }),
    })
    patch({
      notice: linked
        ? '已连上该对话，两边会同步进度和消息'
        : '已断开连接，两边的摘要和记录已分开',
    })
    return value
  } catch (error) {
    patch({ error: String((error && error.message) || error) })
    void loadChiefView(false)
    return null
  }
}

export async function toggleBubbleHarness(provider, joined, meta = {}) {
  try {
    const value = await call('chief/link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId,
        op: 'harness_toggle',
        provider,
        label: meta.label || '',
        role: meta.role || '',
        joined: Boolean(joined),
      }),
    })
    patch({
      notice: joined
        ? bi(`🫧 已将 ${meta.label || provider} 拖入协同水泡`, `🫧 Added ${meta.label || provider} to Bubble`)
        : bi(`🫧 已将 ${meta.label || provider} 移出协同水泡`, `🫧 Removed ${meta.label || provider} from Bubble`),
    })
    return value
  } catch (error) {
    patch({ error: String((error && error.message) || error) })
    void loadChiefView(false)
    return null
  }
}

export async function toggleBubbleLock(locked, reason = '') {
  try {
    const value = await call('chief/link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId,
        op: 'bubble_lock',
        locked: Boolean(locked),
        reason,
      }),
    })
    patch({
      notice: locked
        ? bi('🔒 协同水泡结构已锁死，禁止工作期间拆解成员', '🔒 Bubble structure locked while active')
        : bi('🔓 已解除协同水泡结构锁定', '🔓 Bubble structure unlocked'),
    })
    return value
  } catch (error) {
    patch({ error: String((error && error.message) || error) })
    void loadChiefView(false)
    return null
  }
}

export async function emergencyStopBubble() {
  try {
    const value = await call('chief/link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId,
        op: 'bubble_emergency_stop',
      }),
    })
    patch({
      notice: bi(
        `⏹ 已急停解体并停止 ${(value && value.stoppedCount) || 0} 个在途执行，水泡结构已解锁`,
        `⏹ Stopped ${(value && value.stoppedCount) || 0} active run(s) & unlocked Bubble`,
      ),
    })
    return value
  } catch (error) {
    patch({ error: String((error && error.message) || error) })
    void loadChiefView(false)
    return null
  }
}

export async function dispatchBubbleHarness(provider, text, label = '', chainNext = null, readOnly = false) {
  const session = store.sessionId
  try {
    const bodyObj = {
      session,
      op: 'harness_dispatch',
      readOnly: readOnly === true,
      provider,
      text,
      label,
    }
    if (chainNext && typeof chainNext === 'object' && chainNext.provider) {
      bodyObj.chainNext = {
        provider: chainNext.provider,
        instruction: chainNext.instruction || '',
      }
    }
    const value = await call('chief/link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(bodyObj),
    })
    if (store.sessionId !== bodyObj.session) return value
    if (!value?.ok) throw new Error(bi('未收到派单确认', 'Dispatch not confirmed'))
    const scope = value.sandbox === 'read-only' ? bi('（只读）', ' (read-only)')
      : value.sandbox === 'workspace-write' ? bi('（可写入项目）', ' (workspace write)') : ''
    patch({
      notice: chainNext && chainNext.provider
        ? bi(
            `⚡ 已派发给 @${provider}（完成后将自动转交 @${chainNext.provider}）`,
            `⚡ Dispatched to @${provider} (will chain to @${chainNext.provider})`,
          )
        : bi(
            `@${provider} 已启动${scope}，完成后会发回结果`,
            `@${provider} started${scope}. Results will follow.`,
          ),
    })
    return value
  } catch (error) {
    const reason = String(error?.message || error)
    const message = error?.status >= 400 && error.status < 500 && error.status !== 408
      ? reason : bi('派单结果未确认，请先检查运行记录再重试。', 'Check recent runs before retrying. ') + ' ' + reason
    if (store.sessionId === session) {
      patch({ error: message })
      void loadChiefView(false)
    }
    return { ok: false, error: message }
  }
}

export async function refreshBubbleDiscovery() {
  try {
    const value = await call('chief/link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId,
        op: 'bubble_refresh',
      }),
    })
    const ref = (value && value.refreshed) || {}
    const hCount = Number(ref.harnesses) || 0
    const sCount = Number(ref.otherSessions) || 0
    patch({
      notice: bi(
        `↻ 已刷新待命池：发现 ${hCount} 个外部工具 · ${sCount} 个其他对话窗口`,
        `↻ Refreshed Standby: ${hCount} external tool(s) · ${sCount} conversation window(s)`,
      ),
    })
    return value
  } catch (error) {
    patch({ error: String((error && error.message) || error) })
    return null
  }
}

export function requestTogglePeerLink(sess, nextLinked) {
  if (!sess || !sess.id) return
  if (nextLinked) {
    patch({
      peerLinkConfirmModal: {
        peerId: sess.id,
        peerTitle: sess.name || shortSession(sess.id),
        peerObjective: sess.objective || '',
      },
    })
    return
  }
  void togglePeerSessionLink(sess.id, false)
}

export async function decideSuggestion(sug, decision, editedText = '', boundField = '', pinGlobal = undefined) {
  if (!sug || !sug.id) return null
  patch({ secBusy: true, error: '' })
  try {
    const value = await call('chief/suggestion', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId,
        id: sug.id,
        decision,
        ...(editedText ? { text: editedText } : {}),
        ...(boundField ? { boundField } : {}),
        ...(typeof pinGlobal === 'boolean' ? { pinGlobal } : {}),
      }),
    })
    if (decision === 'approve') {
      if (sug.kind === 'bound') {
        const applied = (value && value.boundApplied) || {}
        const label = applied.label || sug.targetLabel || '边界'
        const isPinned = Boolean(applied.pinned)
        const replacedN = Number(applied.replacedCount || (Array.isArray(sug.replaces) ? sug.replaces.length : 0))
        if (replacedN > 0) {
          patch({ notice: `${isPinned ? '📌 ' : ''}已把 ${replacedN} 条规则合并进【${label}】${isPinned ? '（所有任务通用）' : '（只限这次）'}` })
        } else {
          patch({ notice: `${isPinned ? '📌 已添加到全局' : '已添加到本对话'}【${label}】` })
        }
      } else if (sug.kind === 'guard_wall') {
        const applied = value && value.wallApplied
        patch({ notice: '🚧 已启用自定义拦截规则：' + ((applied && applied.title) || sug.title || '') })
      } else if (sug.kind === 'wall_removal') {
        const removed = value && value.wallRemoved
        patch({
          notice: removed && removed.action === 'remove'
            ? `🚧 已删除自定义拦截规则：${removed.title || sug.title || ''}`
            : `⏸ 已暂停自定义拦截规则：${(removed && removed.title) || sug.title || ''}`,
        })
      } else if (sug.kind === 'advice') {
        patch({ notice: '💡 已采纳建议并发送 → @' + (sug.targetLabel || sug.target || '主对话') })
      } else {
        patch({ notice: '已发送 → @' + (sug.targetLabel || sug.target) })
      }
      void refresh()
    }
    return value
  } catch (error) {
    patch({ error: String((error && error.message) || error) })
    return null
  } finally {
    patch({ secBusy: false })
  }
}

export async function executePendingSuggestions(opts = {}) {
  const allPending = (store.secView && Array.isArray(store.secView.suggestions))
    ? store.secView.suggestions.filter(s => s && s.status === 'pending')
    : []
  const targetList = (Array.isArray(opts.ids) && opts.ids.length)
    ? allPending.filter(s => opts.ids.includes(s.id))
    : allPending
  const fxSpec = resolveChiefSuggestionWorkFx(targetList)
  return await withChiefWorkFx({ ...fxSpec, minMs: 480 }, async () => {
    patch({ secBusy: true, error: '' })
    try {
      const value = await call('chief/suggestion', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          session: store.sessionId,
          decision: 'execute_batch',
          batch: true,
          ...(Array.isArray(opts.ids) && opts.ids.length ? { ids: opts.ids } : {}),
          ...(typeof opts.includeGoalApproval === 'boolean' ? { includeGoalApproval: opts.includeGoalApproval } : {}),
          ...(typeof opts.pinGlobalDefault === 'boolean' ? { pinGlobalDefault: opts.pinGlobalDefault } : {}),
        }),
      })
      const execCount = Number(value && value.executedCount) || 0
      const blockedCount = Number(value && value.blockedCount) || 0
      const skippedGoals = Number(value && value.skippedGoalCount) || 0
      const parts = [`✓ 已执行 ${execCount} 条建议`]
      if (blockedCount > 0) parts.push(`拦住 ${blockedCount} 条越界建议`)
      if (skippedGoals > 0) parts.push(`还有 ${skippedGoals} 条完成确认需要你单独点`)
      patch({ notice: parts.join(' · ') })
      void refresh()
      return value
    } catch (error) {
      patch({ error: String((error && error.message) || error) })
      return null
    } finally {
      patch({ secBusy: false })
    }
  })
}

export async function dismissPendingSuggestions(list = []) {
  const targets = (Array.isArray(list) ? list : []).filter(s => s && s.id && s.status === 'pending')
  if (!targets.length) return true
  patch({ secBusy: true, error: '' })
  try {
    for (const sug of targets) {
      await call('chief/suggestion', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ session: store.sessionId, id: sug.id, decision: 'dismiss' }),
      })
    }
    patch({ notice: `已忽略 ${targets.length} 条建议` })
    void refresh()
    return true
  } catch (error) {
    patch({ error: String((error && error.message) || error) })
    return false
  } finally {
    patch({ secBusy: false })
  }
}

export async function requestConsolidateBounds(field = '', items = []) {
  if (store.secBusy || store.boundConsolidating) return null
  const tag = field || 'all'
  return await withChiefWorkFx(
    { tone: 'bounds', tab: 'boundaries', boundSubTab: 'rules', label: '正在合并边界规则…' },
    async () => {
      patch({ boundConsolidating: tag, secBusy: true, error: '' })
      try {
        const cleanItems = Array.isArray(items) ? items.filter(Boolean) : []
        const value = await call('chief/consolidate-bounds', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            session: store.sessionId,
            field,
            items: cleanItems,
          }),
        })
        if (value && value.ok) {
          const nextSel = { ...(store.boundSelected || { allowed: [], forbidden: [], notes: [] }) }
          if (field && nextSel[field]) nextSel[field] = []
          else {
            nextSel.allowed = []
            nextSel.forbidden = []
            nextSel.notes = []
          }
          patch({
            boundSelected: nextSel,
            notice: '🏛 边界规则已合并成 1 条，请在上方建议卡片里确认',
          })
        }
        return value
      } catch (error) {
        patch({ error: String((error && error.message) || error) })
        return null
      } finally {
        patch({ boundConsolidating: '', secBusy: false })
      }
    },
  )
}

export function prefillSuggestion(sug) {
  if (!sug) return
  patch({
    secTarget: sug.target || 'lead',
    secMode: sug.mode || 'steer',
    secInput: sug.draftText || '',
    notice: '已填到下面输入框，改好就能发',
  })
  if (sug.id && !sug.isSynthetic) void decideSuggestion(sug, 'dismiss')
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
  const target = (overrideText || voiceChat) ? 'auto' : (store.secTarget || 'auto')
  const mode = store.secMode || 'steer'
  const fxSpec = classifyChiefWorkFx(text, quickTag)
  const reqEpoch = Number(store.sessionEpoch || 0)
  const runSubmit = async () => {
    let deferredVoiceSpeak = false
    if (voiceChat) {
      runtimeRefs.ttsSuppressAutoSpeakUntil = Date.now() + 30000
    }
    patch({
      secBusy: true,
      chiefQuickAction: quickTag || '',
      ...(overrideText ? {} : { secInput: '', secImages: [], secQuoteTask: null }),
      ...(voiceChat ? { voiceHandsFreeStandby: false } : {}),
      error: '',
    })
    try {
      const value = await call('chief/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          session: store.sessionId,
          text,
          target,
          mode,
          ...(quickTag ? { quickAction: quickTag } : {}),
          ...(voiceChat ? { voiceChat: true } : {}),
          ...(voiceTranscriptId ? { voiceTranscriptId } : {}),
          images: imgs.map(({ name, mediaType, data }) => ({ name, mediaType, data })),
        }),
      })
      if (reqEpoch !== Number(store.sessionEpoch || 0)) return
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
        if (value.view) applySecView(value.view)
        const createdSugCount = (Array.isArray(value.wallProposals) ? value.wallProposals.length : 0)
          + (Array.isArray(value.wallRemovalProposals) ? value.wallRemovalProposals.length : 0)
          + (Array.isArray(value.boundProposals) ? value.boundProposals.length : 0)
        const hasWallRemovalOnly = (Array.isArray(value.wallRemovalProposals) && value.wallRemovalProposals.length > 0)
          && !(Array.isArray(value.wallProposals) && value.wallProposals.length > 0)
          && !(Array.isArray(value.boundProposals) && value.boundProposals.length > 0)
        const isViewingChief = !store.settingsOpen && (store.tab || 'chief') === 'chief'
        const autoDestTab = isViewingChief
          ? (createdSugCount > 0
              ? (hasWallRemovalOnly ? 'chief' : 'boundaries')
              : ((Array.isArray(value.archiveOps) && value.archiveOps.length > 0 && fxSpec.tab === 'chief') ? 'archive' : ''))
          : ''
        patch({
          ...(autoDestTab && autoDestTab !== store.tab ? { tab: autoDestTab, ...(autoDestTab === 'boundaries' ? { boundSubTab: 'rules' } : {}) } : {}),
          secLatestReply: {
            sessionId: store.sessionId,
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
                notice: hasWallRemovalOnly
                  ? `⚠️ 参谋长申请关闭 ${value.wallRemovalProposals.length} 条自定义拦截规则，请在上方建议卡片里决定`
                  : `✨ 已生成 ${createdSugCount} 条待确认建议，点顶部「▶ 执行建议」就能生效`,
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
      if (reqEpoch === Number(store.sessionEpoch || 0)) {
        patch({
          ...(overrideText ? {} : { secInput: rawInput, secImages: imgs, ...(quoted ? { secQuoteTask: quoted } : {}) }),
          error: String((error && error.message) || error),
        })
      }
    } finally {
      if (reqEpoch !== Number(store.sessionEpoch || 0)) return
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


export async function fetchGithubStarStatus({ checkPersonal = true, force = false, syncLocalStar = null, syncSeq = 0 } = {}) {
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'github.star_status',
        checkPersonal: Boolean(checkPersonal),
        force: Boolean(force),
        ...(typeof syncLocalStar === 'boolean' ? { syncLocalStar } : {}),
        ...(Number(syncSeq) > 0 ? { syncSeq: Math.round(Number(syncSeq)) } : {}),
      }),
    })
    if (value && value.ok) {
      const curStar = store.githubStarState || {}
      const prevRev = Number(curStar.persistedRevision) || 0
      const nextRev = Number(value.persistedRevision) || 0
      const isStaleRev = prevRev > 0 && nextRev < prevRev
      patch({
        githubStarState: {
          ...curStar,
          starCount: typeof value.starCount === 'number' ? value.starCount : curStar.starCount ?? null,
          starred: isStaleRev ? (curStar.starred ?? null) : (typeof value.starred === 'boolean' ? value.starred : null),
          persistedStarred: isStaleRev ? Boolean(curStar.persistedStarred) : Boolean(value.persistedStarred),
          persistedState: isStaleRev ? (curStar.persistedState || 'unset') : (value.persistedState || 'unset'),
          persistedRevision: isStaleRev ? prevRev : nextRev,
          persistStatus: isStaleRev ? (curStar.persistStatus || 'unchanged') : (value.persistStatus || 'unchanged'),
          ghAvailable: Boolean(value.ghAvailable),
          ghAuthenticated: Boolean(value.ghAuthenticated),
          syncedVia: value.syncedVia || 'public',
          busy: false,
        },
      })
      if (isStaleRev) {
        return { ...value, staleIgnoredByClient: true }
      }
    }
    return value
  } catch {
    return null
  }
}

export async function toggleGithubStarApi({ desired = null } = {}) {
  const prevState = store.githubStarState || {}
  patch({ githubStarState: { ...prevState, busy: true } })
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'github.star_toggle',
        ...(typeof desired === 'boolean' ? { desired } : {}),
      }),
    })
    if (value && value.ok) {
      const curStar = store.githubStarState || prevState
      const prevRev = Number(curStar.persistedRevision) || 0
      const nextRev = Number(value.persistedRevision) || 0
      const isStaleRev = prevRev > 0 && nextRev < prevRev
      patch({
        githubStarState: {
          ...curStar,
          starCount: typeof value.starCount === 'number' ? value.starCount : curStar.starCount ?? null,
          starred: isStaleRev ? (curStar.starred ?? null) : (typeof value.starred === 'boolean' ? value.starred : curStar.starred ?? null),
          ...(!isStaleRev && typeof value.persistedStarred === 'boolean' ? { persistedStarred: value.persistedStarred } : {}),
          ...(!isStaleRev && value.persistedState ? { persistedState: value.persistedState } : {}),
          ...(!isStaleRev && nextRev > 0 ? { persistedRevision: nextRev } : {}),
          ghAvailable: Boolean(value.ghAvailable),
          ghAuthenticated: Boolean(value.ghAuthenticated),
          syncedVia: value.syncedVia || 'public',
          busy: false,
        },
      })
    }
    return value
  } catch {
    patch({ githubStarState: { ...prevState, busy: false } })
    return null
  }
}

export async function probeExternalMemoryApi({ slot = 'memory', query = '', config = null } = {}) {
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.probe',
        slot,
        query,
        ...(config && typeof config === 'object' ? { config } : {}),
      }),
    })
    if (value && value.externalMemoryStatus) {
      patch({
        chiefMeta: {
          ...(store.chiefMeta || {}),
          externalMemoryStatus: value.externalMemoryStatus,
        },
      })
    }
    return value
  } catch (error) {
    return {
      ok: false,
      error: String((error && error.message) || error || '连通测试失败'),
    }
  }
}

export async function retractExternalMemoryApi(ids = []) {
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.retract',
        ids: Array.isArray(ids) ? ids : [ids],
      }),
    })
    if (value && value.ok) {
      patch({ notice: bi('↩️ 已从外部记忆库撤回指定条目', '↩️ Retracted item from external memory') })
    }
    return value
  } catch (error) {
    const msg = String((error && error.message) || error || '撤回失败')
    patch({ error: msg })
    return { ok: false, error: msg }
  }
}

export async function discoverExternalMemoryApi() {
  try {
    return await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.discover',
      }),
    })
  } catch (error) {
    return { ok: false, sources: [], error: String((error && error.message) || error) }
  }
}

export async function listExternalMemoryApi(config = null, opts = {}) {
  try {
    return await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.list',
        ...(opts && Number.isFinite(Number(opts.limit)) && Number(opts.limit) > 0 ? { limit: Number(opts.limit) } : {}),
        ...(opts && typeof opts.scope === 'string' && opts.scope ? { scope: opts.scope } : {}),
        ...(config && typeof config === 'object' ? { config } : {}),
      }),
    })
  } catch (error) {
    return { ok: false, items: [], error: String((error && error.message) || error) }
  }
}

export async function addExternalMemoryApi(text, opts = {}) {
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.add',
        text: String(text || ''),
        ...(typeof opts.category === 'string' && opts.category ? { category: opts.category } : {}),
        ...(typeof opts.pinned === 'boolean' ? { pinned: opts.pinned } : {}),
        ...(typeof opts.scope === 'string' && opts.scope ? { scope: opts.scope } : {}),
      }),
    })
    if (value && value.ok) {
      patch({ notice: bi('✨ 新记忆星辰已点亮并写入记事本', '✨ New star lit & saved to Chief memory') })
    }
    return value
  } catch (error) {
    const msg = String((error && error.message) || error || '写入失败')
    patch({ error: msg })
    return { ok: false, error: msg }
  }
}

export async function updateExternalMemoryApi({ id = '', text, category, pinned, reinforce = false, status, archivedReason, origin, slot, importance, ttlCategory, scope, currentScope } = {}) {
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.update',
        id: String(id || ''),
        ...(typeof text === 'string' ? { text } : {}),
        ...(typeof category === 'string' && category ? { category } : {}),
        ...(typeof pinned === 'boolean' ? { pinned } : {}),
        ...(typeof status === 'string' && status ? { status } : {}),
        ...(typeof archivedReason === 'string' ? { archivedReason } : {}),
        ...(typeof origin === 'string' && origin ? { origin } : {}),
        ...(typeof slot === 'string' ? { slot } : {}),
        ...(importance !== undefined ? { importance } : {}),
        ...(typeof ttlCategory === 'string' && ttlCategory ? { ttlCategory } : {}),
        ...(typeof scope === 'string' && scope ? { scope } : {}),
        ...(typeof currentScope === 'string' && currentScope ? { currentScope } : {}),
        ...(reinforce ? { reinforce: true } : {}),
      }),
    })
    if (value && value.ok) {
      patch({
        notice: reinforce
          ? bi('⚡ 记忆已强化，活力恢复 100%', '⚡ Memory reinforced to 100% vitality')
          : typeof pinned === 'boolean'
            ? (pinned ? bi('📌 已钉选为常驻星辰（永不衰减）', '📌 Pinned as permanent memory') : bi('已取消常驻钉选', 'Unpinned memory'))
            : bi('✅ 记忆内容与分类已更新', '✅ Memory updated'),
      })
    }
    return value
  } catch (error) {
    const msg = String((error && error.message) || error || '更新失败')
    patch({ error: msg })
    return { ok: false, error: msg }
  }
}

export async function archiveExternalMemoryApi({ id = '', reason = '', currentScope = '' } = {}) {
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.archive',
        id: String(id || ''),
        ...(reason ? { reason } : {}),
        ...(currentScope ? { currentScope } : {}),
      }),
    })
    if (value && value.ok) {
      patch({ notice: bi('📦 已退索引软归档（真值保留，可随时恢复）', '📦 Soft-archived (truth preserved)') })
    }
    return value
  } catch (error) {
    const msg = String((error && error.message) || error || '归档失败')
    patch({ error: msg })
    return { ok: false, error: msg }
  }
}

export async function restoreExternalMemoryApi({ id = '', currentScope = '' } = {}) {
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.restore',
        id: String(id || ''),
        ...(currentScope ? { currentScope } : {}),
      }),
    })
    if (value && value.ok) {
      patch({ notice: bi('♻️ 已恢复为活跃记忆并重新加入检索索引', '♻️ Restored to active memory') })
    }
    return value
  } catch (error) {
    const msg = String((error && error.message) || error || '恢复失败')
    patch({ error: msg })
    return { ok: false, error: msg }
  }
}

export async function rollbackExternalMemoryApi({ id = '', versionIndex = 0, currentScope = '' } = {}) {
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.rollback',
        id: String(id || ''),
        versionIndex: Number(versionIndex) || 0,
        ...(currentScope ? { currentScope } : {}),
      }),
    })
    if (value && value.ok) {
      patch({ notice: bi('已回滚到历史版本', 'Rolled back to previous snapshot') })
    }
    return value
  } catch (error) {
    const msg = String((error && error.message) || error || '回滚失败')
    patch({ error: msg })
    return { ok: false, error: msg }
  }
}

export async function distillSopMemoryApi({ missionId = '', title = '', notes = '', scope = 'workspace' } = {}) {
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.distill_sop',
        ...(missionId ? { missionId: String(missionId) } : {}),
        ...(title ? { title: String(title) } : {}),
        ...(notes ? { notes: String(notes) } : {}),
        ...(scope ? { scope: String(scope) } : {}),
      }),
    })
    if (value && value.ok) {
      patch({ notice: bi('已生成规程草案，可在记忆页一键采用', 'SOP draft saved. Review & adopt it in Memory.') })
    }
    return value
  } catch (error) {
    const msg = String((error && error.message) || error || '沉淀规程失败')
    patch({ error: msg })
    return { ok: false, error: msg }
  }
}

export async function adoptSopMemoryApi({ id = '', currentScope = '', promoteTo = 'user', targetSlot = '' } = {}) {
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.adopt_sop',
        id: String(id || ''),
        ...(currentScope ? { currentScope } : {}),
        promoteTo: promoteTo === 'shared' ? 'shared' : 'user',
        ...(targetSlot ? { targetSlot: String(targetSlot) } : {}),
      }),
    })
    if (value && value.ok) {
      patch({ notice: bi('已采用规程并升格为确认定论（保留回滚快照）', 'SOP adopted as confirmed rule (rollback kept)') })
    }
    return value
  } catch (error) {
    const msg = String((error && error.message) || error || '采用规程失败')
    patch({ error: msg })
    return { ok: false, error: msg }
  }
}

export async function removeExternalMemoryApi(id, opts = {}) {
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'ext_mem.remove',
        id: String(id || ''),
        ...(opts && typeof opts.scope === 'string' && opts.scope ? { scope: opts.scope } : {}),
      }),
    })
    if (value && value.ok) {
      patch({ notice: bi('🧹 已忘掉这条记忆', '🧹 Removed from Chief memory') })
    }
    return value
  } catch (error) {
    const msg = String((error && error.message) || error || '删除失败')
    patch({ error: msg })
    return { ok: false, error: msg }
  }
}

export async function designCustomThemeApi({ prompt = '', currentTheme = null, images = [], extractedSwatches = [] } = {}) {
  try {
    return await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'theme.diy',
        prompt: String(prompt || ''),
        ...(currentTheme && typeof currentTheme === 'object' ? { currentTheme } : {}),
        ...(Array.isArray(images) && images.length > 0 ? { images: images.slice(0, 1) } : {}),
        ...(Array.isArray(extractedSwatches) && extractedSwatches.length > 0 ? { extractedSwatches: extractedSwatches.slice(0, 8) } : {}),
      }),
    })
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '自定义配色生成失败') }
  }
}

async function callExtMemStudioOp(op, payload = {}) {
  try {
    return await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op,
        ...payload,
      }),
    })
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '请求失败') }
  }
}

export function probeEmbeddingApi(embedding = null) {
  return callExtMemStudioOp('ext_mem.embedding_probe', embedding ? { embedding } : {})
}

export function listMemoryDiaryApi(limit = 40) {
  return callExtMemStudioOp('ext_mem.diary_list', { limit })
}

export function addMemoryDiaryApi({ title = '', summary = '', highlights = [], moodTag = '日常' } = {}) {
  return callExtMemStudioOp('ext_mem.diary_add', { title, summary, highlights, moodTag })
}

export function updateMemoryDiaryApi({ id = '', title, summary, highlights, moodTag } = {}) {
  return callExtMemStudioOp('ext_mem.diary_update', {
    id,
    ...(typeof title === 'string' ? { title } : {}),
    ...(typeof summary === 'string' ? { summary } : {}),
    ...(Array.isArray(highlights) ? { highlights } : {}),
    ...(typeof moodTag === 'string' ? { moodTag } : {}),
  })
}

export function deleteMemoryDiaryApi(id) {
  return callExtMemStudioOp('ext_mem.diary_delete', { id })
}

export function getMemoryProfileApi() {
  return callExtMemStudioOp('ext_mem.profile_get', {})
}

export function saveMemoryProfileApi(profile) {
  return callExtMemStudioOp('ext_mem.profile_save', { profile })
}

export function getMemoryPromptsApi() {
  return callExtMemStudioOp('ext_mem.prompts_get', {})
}

export function saveMemoryPromptApi(key, content) {
  return callExtMemStudioOp('ext_mem.prompts_save', { key, content })
}

export function resetMemoryPromptApi(key = 'all') {
  return callExtMemStudioOp('ext_mem.prompts_reset', { key })
}

export function distillMemoryNowApi(turns = null) {
  return callExtMemStudioOp('ext_mem.distill_now', Array.isArray(turns) ? { turns } : {})
}

export function importExternalMemorySourceApi(source, maxItems = 60) {
  return callExtMemStudioOp('ext_mem.import_source', {
    source: source && typeof source === 'object' ? source : {},
    maxItems,
  })
}

export async function fetchChiefTtsStatusApi() {
  try {
    const out = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'tts.status',
      }),
    })
    if (out && out.ok) {
      patch({ ttsStatusInfo: out })
    }
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '读取语音状态失败') }
  }
}

export async function probeChiefTtsApi({ config = null, text = '' } = {}) {
  try {
    const out = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'tts.probe',
        ...(config && typeof config === 'object' ? { config } : {}),
        ...(typeof text === 'string' && text.trim() ? { text: text.trim() } : {}),
      }),
    })
    if (out && out.ttsStatus) {
      patch({ ttsStatusInfo: out.ttsStatus })
    }
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '试听请求失败') }
  }
}

export async function recordBrowserVoiceTranscriptApi({
  text = '',
  mode = 'dictation',
  provider = 'browser',
  durationMs = 0,
  chiefReply = '',
} = {}) {
  try {
    return await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'tts.voice_inbox_record',
        text,
        mode,
        provider,
        durationMs,
        ...(chiefReply ? { chiefReply } : {}),
      }),
    })
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error) }
  }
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

export async function deleteVoiceInboxApi(id = '', scope = 'session') {
  try {
    const out = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'tts.voice_inbox_delete',
        id,
      }),
    })
    if (out && out.ok) void fetchVoiceInboxApi(40, scope)
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '删除失败') }
  }
}

export async function dreamDigestVoiceInboxApi(scope = 'session') {
  const cleanScope = scope === 'all' ? 'all' : 'session'
  try {
    const out = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'tts.voice_inbox_dream_now',
        scope: cleanScope,
      }),
    })
    if (out && out.ok) void fetchVoiceInboxApi(40, cleanScope)
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '梦境整理失败') }
  }
}

export async function fetchRemotePagerStatusApi() {
  try {
    const out = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'pager.status',
      }),
    })
    if (out && out.ok) {
      patch({ pagerStatusInfo: out })
    }
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '读取传呼状态失败') }
  }
}

export async function testRemotePagerApi({ config = null, text = '' } = {}) {
  try {
    const out = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'pager.test',
        ...(config && typeof config === 'object' ? { config } : {}),
        ...(typeof text === 'string' && text.trim() ? { text: text.trim() } : {}),
      }),
    })
    if (out && out.pagerStatus) {
      patch({ pagerStatusInfo: out.pagerStatus })
    }
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '传呼测试失败') }
  }
}

export async function sendRemotePagerDigestApi({ title = '', body = '', level = 'info', config = null } = {}) {
  try {
    const out = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'pager.send',
        ...(title ? { title } : {}),
        ...(body ? { body } : {}),
        level,
        ...(config && typeof config === 'object' ? { config } : {}),
      }),
    })
    if (out && out.pagerStatus) {
      patch({ pagerStatusInfo: out.pagerStatus })
    }
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '发送远程传呼失败') }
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

export async function cancelAdvisorConsultApi(sessionId = '') {
  const sid = String(sessionId || store.sessionId || '').trim() || 'global'
  try {
    const out = await call('chief/config', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: sid,
        cancelAdvisorConsult: true,
        reason: 'user_cancelled',
      }),
    })
    if (out && out.advisorConsults) {
      patch({
        chiefMeta: {
          ...(store.chiefMeta || {}),
          advisorConsults: out.advisorConsults,
        },
      })
    }
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '停止顾问咨询失败') }
  }
}

export async function triggerAdvisorConsultApi({ stage = 'general', question = '', sessionId = '' } = {}) {
  const sid = String(sessionId || store.sessionId || '').trim()
  if (!sid || sid === 'global') {
    patch({ notice: bi('请先绑定一个具体对话，再请顾问把关', 'Bind a conversation first before requesting advisor review') })
    return { ok: false, error: 'no_session' }
  }
  const prevMeta = (store && store.chiefMeta) || {}
  if (prevMeta.advisorEnabled === false) {
    patch({
      settingsOpen: true,
      settingsSubTab: 'safety',
      themeOpen: false,
      notice: bi('全局顾问开关已关闭，请先开启后再试', 'Global advisor switch is off; enable it in Settings'),
    })
    return { ok: false, disabledBy: 'global' }
  }
  if (prevMeta.advisorDisabled === true) {
    patch({
      notice: bi('当前对话已单独停用顾问，请在顶栏重新选回模型', 'Advisor is disabled for this chat; re-enable in model picker'),
    })
    return { ok: false, disabledBy: 'session' }
  }
  const prevConsults = (prevMeta.advisorConsults && typeof prevMeta.advisorConsults === 'object')
    ? prevMeta.advisorConsults
    : { enabled: prevMeta.sessionEnabled !== false, history: [] }
  const optimisticId = 'advc-ui-' + Date.now()
  patch({
    chiefMeta: {
      ...prevMeta,
      advisorConsults: {
        ...prevConsults,
        enabled: true,
        active: {
          id: optimisticId,
          turn: 0,
          stage,
          stageLabel: stage === 'before_done' ? '完工前终检' : (stage === 'before_edit' ? '动手前复核' : '手动复核把关'),
          modelRef: prevMeta.advisorModelRef || prevMeta.advisorDefaultModelRef || prevMeta.modelRef || '',
          modelLabel: prevMeta.advisorModelRef || prevMeta.advisorDefaultModelRef || prevMeta.modelRef || '顾问模型',
          question: String(question || '').trim(),
          contextTier: prevMeta.advisorContextTier || 'standard',
          imageCount: 0,
          startedAt: Date.now(),
          elapsedMs: 0,
          status: 'running',
        },
      },
    },
  })
  const reqEpochAdv = Number(store.sessionEpoch || 0)
  try {
    const out = await call('chief/ask', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: sid,
        quickAction: 'advisor_consult',
        stage,
        text: String(question || '').trim(),
      }),
    })
    if (reqEpochAdv !== Number(store.sessionEpoch || 0)) return out
    if (out && out.view) applySecView(out.view)
    if (out && out.advisorConsults) {
      patch({
        chiefMeta: {
          ...(store.chiefMeta || {}),
          advisorConsults: out.advisorConsults,
        },
      })
    } else {
      const curMeta = (store && store.chiefMeta) || {}
      const curAdv = curMeta.advisorConsults || prevConsults
      if (curAdv && curAdv.active && curAdv.active.id === optimisticId) {
        patch({ chiefMeta: { ...curMeta, advisorConsults: { ...curAdv, active: null } } })
      }
    }
    const consult = out && out.consult ? out.consult : null
    if (consult && consult.available) {
      patch({ notice: bi('🩺 顾问把关已完成，意见已呈现在首页上方与状态条', '🩺 Advisor review complete') })
    } else if (consult && consult.aborted) {
      patch({ notice: bi('已停止本次顾问把关', 'Advisor review stopped') })
    } else {
      patch({ notice: '⚠️ ' + String((consult && (consult.advice || consult.error)) || (out && out.error) || bi('顾问暂时未响应', 'Advisor unavailable')) })
    }
    return out
  } catch (error) {
    if (reqEpochAdv !== Number(store.sessionEpoch || 0)) return { ok: false, aborted: true }
    const curMeta = (store && store.chiefMeta) || {}
    const curAdv = curMeta.advisorConsults || prevConsults
    if (curAdv && curAdv.active && curAdv.active.id === optimisticId) {
      patch({ chiefMeta: { ...curMeta, advisorConsults: { ...curAdv, active: null } } })
    }
    const msg = String((error && error.message) || error || '发起顾问把关失败')
    patch({ error: msg })
    return { ok: false, error: msg }
  }
}

export async function fetchDiagnosticsSnapshotApi({ sessionId = '', scopes, auditLimit = 200 } = {}) {
  try {
    return await call('diagnostics/snapshot', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: sessionId || store.sessionId || '',
        ...(Array.isArray(scopes) ? { scopes } : {}),
        auditLimit,
      }),
    })
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '获取运行态观测失败') }
  }
}

export async function exportChiefBundleApi({ mode = 'full', scopes, sessionId = '', auditLimit = 200 } = {}) {
  try {
    return await call('bundle/export', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        mode,
        ...(Array.isArray(scopes) ? { scopes } : {}),
        session: sessionId || store.sessionId || '',
        auditLimit,
      }),
    })
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '导出迁移包失败') }
  }
}

export async function previewChiefBundleImportApi({ base64 = '', configMode = 'overwrite', vaultMode = 'merge', selectedScopes } = {}) {
  try {
    return await call('bundle/preview-import', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        base64,
        configMode,
        vaultMode,
        ...(Array.isArray(selectedScopes) ? { selectedScopes } : {}),
      }),
    })
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '预览导入包失败') }
  }
}

export async function importChiefBundleApi({
  base64 = '',
  configMode = 'overwrite',
  vaultMode = 'merge',
  selectedScopes,
  confirmSecurityChanges = false,
  _byUserClick = true,
} = {}) {
  try {
    return await call('bundle/import', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        base64,
        configMode,
        vaultMode,
        ...(Array.isArray(selectedScopes) ? { selectedScopes } : {}),
        confirmSecurityChanges: Boolean(confirmSecurityChanges),
        _byUserClick: Boolean(_byUserClick),
      }),
    })
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '执行安全导入失败') }
  }
}

export async function rollbackChiefBundleApi({ rollbackId = '', action = 'restore' } = {}) {
  try {
    return await call('bundle/rollback', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action, rollbackId }),
    })
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '执行回滚失败') }
  }
}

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
