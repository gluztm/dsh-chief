/**
 * ChiefComposerBar component extracted from tabs/chief.js.
 */
import { renderMinimalModelStrip } from '../simple/composer-minimal.js'
import { teamIntent,syncTeam } from '../simple/team.js'
import { sendDirectEdit, followsWork, followWork, transformTarget } from '../simple/direct-edit.js'
import { React, h } from '../react-runtime.js'
import { RELAY_MODES, SEC_MAX_IMAGES, STATUS_HEX, COMPACT_MODES_META } from '../constants.js'
import { bi, chiefDisplayName, chiefShortName } from '../i18n.js'
import { store, patch, runtimeRefs, clearQuotedTask, focusSecInput, saveUiExperienceMode } from '../store.js'
import { normalizeCursorBlocked, normalizeMaxTurnsVal, clampTitle, shortAgentName, shortModelName } from '../utils.js'
import {
  updateSecConfig,
  applyScenarioPreset,
  ingestSecImageFiles,
  submitChiefBar,
  refresh,
  loadChiefModels,
} from '../api.js'
import { stopChiefSpeech } from '../tts.js'
import { matchChiefWakeCall } from '../voice-recorder.js'
import { Icon, renderStructuredText, findChiefHistoryReply } from '../components/common.js'
import { ChiefTacticalMenu } from './chief-tactical-menu.js'
import { ChiefBlockerBar } from '../v3/blocker-bar.js'

const CUI_COMPOSER_DRAFTS_KEY = 'dsh-chief.composer-drafts.v1'
const CUI_COMPOSER_AUTOSAVE_PREFIX = 'dsh-chief.composer-autosave.v1:'

function cuiComposerReadDrafts() {
  try {
    if (typeof localStorage === 'undefined') return []
    const raw = localStorage.getItem(CUI_COMPOSER_DRAFTS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter(d => d && typeof d.text === 'string' && d.text.trim()) : []
  } catch {
    return []
  }
}

function cuiComposerWriteDrafts(list) {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(CUI_COMPOSER_DRAFTS_KEY, JSON.stringify((Array.isArray(list) ? list : []).slice(0, 6)))
  } catch {}
}

function cuiComposerReadAutosave(sid) {
  try {
    if (typeof localStorage === 'undefined') return ''
    return String(localStorage.getItem(CUI_COMPOSER_AUTOSAVE_PREFIX + (sid || 'global')) || '')
  } catch {
    return ''
  }
}

function cuiComposerWriteAutosave(sid, text) {
  try {
    if (typeof localStorage === 'undefined') return
    const key = CUI_COMPOSER_AUTOSAVE_PREFIX + (sid || 'global')
    const clean = String(text || '')
    if (clean.trim()) localStorage.setItem(key, clean.slice(0, 4000))
    else localStorage.removeItem(key)
  } catch {}
}

// Only infer intent locally. Never turn raw task or assistant text into a command.
export function suggestChiefWish(view, board) {
  const input = String(view.secInput || '')
  if (!view.sessionId || view.secBusy || view.chiefMeta?.sessionEnabled === false ||
      view.secTarget && view.secTarget !== 'auto' || view.secImages?.length || view.secQuoteTask?.id ||
      view.voiceModeActive || ['recording', 'transcribing'].includes(view.voiceRecState) ||
      input.length > 48 || /[\r\n@/]/.test(input)) return ''
  const sec = view.secView || {}
  const tasks = Array.isArray(board?.tasks) ? board.tasks : []
  const chat = Array.isArray(sec.chat) ? sec.chat : []
  const last = chat[chat.length - 1]
  const reply = last?.role === 'chief' ? String(last.text || '').slice(-600) : ''
  const receipt = view.chiefMeta?.receipts?.latest
  const candidates = []
  const latest = view.secLatestReply
  if (latest?.sessionId === view.sessionId && latest.chatId && last?.id === latest.chatId &&
      last.role === 'chief' && typeof latest.nextQuestion === 'string' && latest.nextQuestion) {
    candidates.push(latest.nextQuestion)
  }
  if (sec.advisorHolds?.length || view.chiefMeta?.advisorConsults?.holds?.length) {
    candidates.push(bi('还需要补充哪些确认？', 'What still needs confirmation?'))
  }
  if (receipt?.testMutated || receipt?.status === 'failed') {
    candidates.push(bi('帮我查一下为什么没通过。', 'Why did the check fail?'))
  }
  if (normalizeCursorBlocked(board?.cursor?.blocked) || tasks.some(t => t?.status === 'blocked')) {
    candidates.push(bi('现在卡在哪，需要我决定什么？', 'What is blocked and what do I need to decide?'))
  }
  if (/方案|选项|取舍|options|alternatives/i.test(reply)) {
    candidates.push(bi('你推荐哪个方案，为什么？', 'Which option do you recommend and why?'))
  }
  if (/报错|失败|异常|failed|error/i.test(reply)) {
    candidates.push(bi('帮我定位原因，先别改文件。', 'Find the cause without editing files.'))
  }
  if ((tasks.length && tasks.every(t => t?.status === 'done')) || /已完成|已修复|已实现|fixed|completed/i.test(reply)) {
    candidates.push(bi('帮我检查还有哪些遗漏。', 'Check for anything we missed.'))
  }
  if (tasks.some(t => t?.status === 'doing')) candidates.push(bi('现在进展怎么样了？', 'How is the work progressing?'))
  if (reply || tasks.length || board?.objective) candidates.push(bi('下一步建议怎么做？', 'What should we do next?'))
  if (input) candidates.push(
    bi('帮我总结一下当前进度。', 'Summarize the progress so far.'),
    bi('帮我检查一下风险。', 'Check for risks.'),
    bi('还有哪些问题没解决？', 'What is still unresolved?'),
    bi('请用简单的话解释一下。', 'Please explain that in plain language.'),
    bi('继续检查剩下的任务。', 'Continue reviewing the remaining tasks.'))
  const match = candidates.find(text => text.length > input.length && text.toLowerCase().startsWith(input.toLowerCase()))
  return match ? input + match.slice(input.length) : ''
}

export function ChiefComposerBar({ view, barRef, board = null, usageOpen = false, minimal = false, allowNewSession = false }) {
  const fileInputRef = React.useRef(null)
  const [composerFocused, setComposerFocused] = React.useState(false)
  const [atInputEnd, setAtInputEnd] = React.useState(false)
  const [composing, setComposing] = React.useState(false)
  const [dismissedWish, setDismissedWish] = React.useState('')
  const [composerMultiline, setComposerMultiline] = React.useState(false)
  const [postureMenuOpen, setPostureMenuOpen] = React.useState(false)
  const [draftMenuOpen, setDraftMenuOpen] = React.useState(false)
  const [draftList, setDraftList] = React.useState(() => cuiComposerReadDrafts())
  React.useEffect(() => {
    if (view?.secPermMenuOpen || usageOpen) setPostureMenuOpen(false)
  }, [Boolean(view?.secPermMenuOpen), usageOpen])
  React.useEffect(() => {
    if (!minimal || !postureMenuOpen || typeof document === 'undefined') return undefined
    const closePosture = e => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !e.target.closest?.('[data-cui-posture-pop],[data-cui-simple-posture-btn]')) {
        setPostureMenuOpen(false)
      }
    }
    document.addEventListener('pointerdown', closePosture)
    document.addEventListener('keydown', closePosture)
    return () => {
      document.removeEventListener('pointerdown', closePosture)
      document.removeEventListener('keydown', closePosture)
    }
  }, [minimal, postureMenuOpen])
  const [,refreshDraft] = React.useState(0)
  const nativeSizing = minimal && typeof CSS !== 'undefined' && CSS.supports?.('field-sizing','content') && typeof ResizeObserver === 'function'
  const syncComposerHeight = React.useCallback(el => {
    if(nativeSizing)return
    if (!el || !el.style) return
    const MAX_COMPOSER_HEIGHT = 188
    el.style.height = 'auto'
    const sh = Number(el.scrollHeight) || 26
    const nextH = Math.min(Math.max(sh, 26), MAX_COMPOSER_HEIGHT)
    el.style.height = `${nextH}px`
    el.style.overflowY = sh > MAX_COMPOSER_HEIGHT ? 'auto' : 'hidden'
    const isMulti = String(el.value || '').includes('\n') || sh > 40
    setComposerMultiline(prev => (prev === isMulti ? prev : isMulti))
  }, [nativeSizing])
  const bindDraft=React.useCallback(el=>{
    runtimeRefs.secInputEl=el
    if(el)syncComposerHeight(el)
  },[syncComposerHeight])
  React.useLayoutEffect(() => {
    if(!nativeSizing)syncComposerHeight(runtimeRefs.secInputEl)
  }, [view.secInput, view.fontScale, syncComposerHeight])
  React.useEffect(() => {
    const el = runtimeRefs.secInputEl
    if (!el || typeof ResizeObserver !== 'function') return undefined
    const ro = new ResizeObserver(entries => {
      if(nativeSizing)setComposerMultiline(entries[0].contentRect.height>46)
      else syncComposerHeight(el)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [syncComposerHeight])
  React.useEffect(() => {
    if (!draftMenuOpen || typeof document === 'undefined') return undefined
    const close = () => setDraftMenuOpen(false)
    const timer = setTimeout(() => document.addEventListener('click', close), 0)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('click', close)
    }
  }, [draftMenuOpen])
  React.useEffect(() => {
    cuiComposerWriteAutosave(store.sessionId || 'global', view.secInput || '')
  }, [view.secInput])
  const secImages = Array.isArray(view.secImages) ? view.secImages : []
  const direct = minimal && !view.c4Shelf && !view.voiceModeActive && view.c4Output?.sid===view.sessionId && view.c4Output?.direct
  const conversion=minimal&&!direct&&transformTarget(view)
  const teamMode = false
  const locked = (direct && (direct.busy||direct.token||secImages.length||view.secQuoteTask||view.secTarget&&view.secTarget!=='auto')) || minimal && Boolean(view.sessionId && view.chiefMeta?.sessionEnabled === false)
  const canStartChat = minimal && allowNewSession && view.uiExperienceMode !== 'expert'
  const canSend = !locked && (!minimal || Boolean(view.sessionId) || canStartChat) && (Boolean((view.secInput || '').trim()) || secImages.length > 0) && !view.secBusy && view.voiceRecState !== 'transcribing'
  const peers = (view.secView && Array.isArray(view.secView.peers)) ? view.secView.peers : []
  const fallbackChildren = Array.isArray(view.subagents)
    ? view.subagents.filter(a => a && a.name && a.name !== 'lead').map(a => ({
        key: a.name,
        name: a.name,
        kind: 'subagent',
        status: a.status,
      }))
    : []
  const rawTargetChips = peers.length
    ? peers
    : [{ key: 'lead', name: '主对话', kind: 'lead', status: 'idle' }, ...fallbackChildren]
  // Keep running & lead targets first, and hide idle internal mnemon probes so horizontal bar stays crisp
  const targetChips = [...rawTargetChips]
    .filter(p => p.key === 'lead' || p.status === 'running' || p.key === (view.secTarget || '') || !/^mnemon-review/i.test(String(p.name || p.key || '')))
    .sort((a, b) => {
      if (a.key === 'lead') return -1
      if (b.key === 'lead') return 1
      const ra = a.status === 'running' ? 1 : 0
      const rb = b.status === 'running' ? 1 : 0
      return rb - ra
    })

  const activeTarget = minimal ? 'auto' : (view.secTarget || 'auto')
  const activePeer = targetChips.find(p => p.key === activeTarget) || null
  const modeObj = RELAY_MODES.find(m => m.key === (view.secMode || 'steer')) || RELAY_MODES[0]
  const meta = view.chiefMeta || {}
  const tm = meta.tacticalModes || {}
  const guard = meta.runtimeGuard || {}
  const permMode = ['advisor', 'assistant', 'strategist', 'chief'].includes(meta.permissionMode)
    ? meta.permissionMode
    : 'advisor'
  const PERM_OPTIONS = [
    {
      key: 'advisor',
      tier: 'L0',
      icon: '👁',
      shortLabel: 'L0 只读',
      title: 'L0 · 只读模式',
      badgeText: '默认模式',
      badgeTone: 'green',
      bullets: [
        '仅查看任务、看板与项目进展，提供分析与建议',
        '不修改代码、看板或档案，不打断当前对话',
      ],
      footer: '只读起点：仅观察分析与建议，不执行任何写入操作。',
    },
    {
      key: 'assistant',
      tier: 'L1',
      icon: '🧰',
      shortLabel: 'L1 记事',
      title: 'L1 · 记事模式',
      badgeText: '',
      badgeTone: '',
      bullets: [
        '包含 L0 全部只读分析与建议，并可整理看板、档案与记忆',
        '不修改项目代码，不打断当前对话或自动压缩',
      ],
      footer: '包含 L0 全部能力：可维护看板与笔记，不改动项目代码。',
    },
    {
      key: 'strategist',
      tier: 'L2',
      icon: '🛡️',
      shortLabel: 'L2 确认',
      title: 'L2 · 确认模式',
      badgeText: '执行前确认',
      badgeTone: 'blue',
      bullets: [
        '包含 L0–L1 全部能力；修改文件、执行命令、介入对话或压缩前均会弹窗确认',
        '仅在你确认同意后执行，每一步均清晰可控',
      ],
      footer: '包含 L1 全部能力：涉及变更或介入前先请示，确认后再执行。',
    },
    {
      key: 'chief',
      tier: 'L3',
      icon: '⚡',
      shortLabel: 'L3 自主',
      title: 'L3 · 自主模式',
      badgeText: '需确认风险',
      badgeTone: 'amber',
      bullets: [
        '包含 L0–L2 全部能力，可自主修改文件、推进任务、压缩与协调子代理',
        '权限较高，开启前需阅读并确认风险提示（仍受硬性安全规则约束）',
      ],
      footer: '包含 L2 全部能力：允许自主推进执行，开启前需确认风险。',
    },
  ]
  const activePermObj = PERM_OPTIONS.find(p => p.key === permMode) || PERM_OPTIONS[0]
  const auditCount = Array.isArray(meta.auditLog) ? meta.auditLog.length : 0
  const maxTurns = normalizeMaxTurnsVal(tm.maxInterventionTurns)
  const isUnlimitedTurns = maxTurns === 0
  const pct = Math.min(95, Math.max(10, Math.round(Number(tm.compactThresholdPct) || 80)))
  const thresholdMode = tm.compactThresholdMode === 'tokens' ? 'tokens' : 'pct'
  const thresholdTokensNum = Math.max(4000, Number(tm.compactThresholdTokens) || 64000)
  const thresholdInputVal = view.compactInputDraft !== null && view.compactInputDraft !== undefined
    ? String(view.compactInputDraft)
    : String(tm.compactThresholdInput || '64K')
  const isLowTokenThreshold = thresholdMode === 'tokens' && thresholdTokensNum < 32000
  const isLowPctThreshold = thresholdMode === 'pct' && pct < 25
  const pctPresetList = [
    { val: 65, label: '65% 稳妥' },
    { val: 80, label: '80% 推荐' },
    { val: 90, label: '90% 极限' },
  ]
  const isCustomPct = ![65, 80, 90].includes(pct)
  const isSmartCompact = Boolean(tm.smartCompact)
  const globalSafetyOn = meta.globalSafetyGuardEnabled !== false
  const sessionSafetyOn = meta.sessionSafetyGuardEnabled !== false
  const effectiveSafetyOn = Boolean(globalSafetyOn && sessionSafetyOn && tm.safetyGuardEnabled !== false)
  const customWallsList = Array.isArray(view.guardWalls) ? view.guardWalls : []
  const activeWallCount = customWallsList.filter(w => w && w.activeNow).length
  const totalWallCount = customWallsList.length
  const activeChipsCount = (tm.intervention ? 1 : 0)
    + (tm.autoCompact ? 1 : 0)
    + (!effectiveSafetyOn ? 1 : 0)
  const curRunMode = meta.stopped
    ? 'off'
    : (meta.runMode && ['off', 'patrol', 'managed'].includes(meta.runMode)
        ? meta.runMode
        : (meta.paceMode === 'auto' ? 'managed' : (meta.paceMode === 'smart' ? 'patrol' : 'off')))
  const isManagedMode = curRunMode === 'managed' || Boolean(meta.autoPilot)
  const isSimpleMode = (view.uiExperienceMode || store.uiExperienceMode || 'simple') !== 'expert'
  const activePosture = (permMode === 'advisor' && curRunMode === 'off')
    ? { id: 'observer', icon: '👁', labelZh: '只读旁观', labelEn: 'Observer', color: 'var(--dnb-sage)' }
    : ((permMode === 'advisor' && curRunMode === 'patrol')
        ? { id: 'observer', icon: '👁', labelZh: '只读旁观 · 异常提醒', labelEn: 'Observer · Alerts', color: 'var(--dnb-sage)' }
        : ((permMode === 'strategist' && curRunMode === 'patrol')
            ? { id: 'collab', icon: '🤝', labelZh: '日常协作', labelEn: 'Partner', color: 'var(--dnb-accent)' }
            : ((permMode === 'chief' && curRunMode === 'managed')
                ? { id: 'away', icon: '🚀', labelZh: '离桌托管', labelEn: 'Autopilot', color: 'var(--dnb-amber)' }
                : { id: 'custom', icon: '🤝', labelZh: permMode === 'chief' ? '可自主修改' : (permMode === 'strategist' ? '修改前确认' : (permMode === 'advisor' ? '只读模式' : '看板和笔记')),
                    labelEn: permMode === 'chief' ? 'Can edit' : (permMode === 'strategist' ? 'Ask first' : (permMode === 'advisor' ? 'Read only' : 'Board and notes')), color: 'var(--dnb-accent)' })))
  const SIMPLE_COMPOSER_POSTURES = [
    {
      id: 'observer',
      icon: '👁',
      titleZh: '只读旁观',
      titleEn: 'Quiet Observer',
      tagZh: '默认',
      tagEn: 'Default',
      descZh: '只看不改、零后台消耗；你有问题随时问我',
      descEn: 'Read-only & zero idle cost; replies when asked',
    },
    {
      id: 'collab',
      icon: '🤝',
      titleZh: '日常协作',
      titleEn: 'Active Partner',
      tagZh: '推荐',
      tagEn: 'Daily',
      descZh: '报错或卡住自动盯；改文件前先弹窗确认',
      descEn: 'Watches blockers; asks before editing files',
    },
    {
      id: 'away',
      icon: '🚀',
      titleZh: '离桌托管',
      titleEn: 'Autopilot',
      tagZh: '离席',
      tagEn: 'Auto',
      descZh: '可自主修改文件，达到预算或空闲超时后停止',
      descEn: 'Can edit files. Stops on idle timeout or budget limit.',
    },
  ]
  const showGuardChip = !effectiveSafetyOn && !view.secView?.safetyGuardReminder?.disabled
  const showUrgentStrip = Boolean(tm.intervention || isManagedMode || showGuardChip || guard.circuitBroken)
  const commitTokenThresholdInput = (rawText) => {
    const valStr = String(rawText ?? '').trim() || '64K'
    void updateSecConfig({
      tacticalModes: {
        compactThresholdMode: 'tokens',
        compactThresholdInput: valStr,
      },
    })
  }
  const toggleTacticalField = (key, val) => {
    if (key === 'intervention' && val === true) {
      patch({ tacticalMenuOpen: false, unlimitedTurnsModalOpen: false, interventionModalOpen: true, interventionAgreed: false })
      return
    }
    if (key === 'maxInterventionTurns') {
      if (val === 0 || val === '0') {
        if (!isUnlimitedTurns) {
          patch({ tacticalMenuOpen: false, unlimitedTurnsModalOpen: true })
        }
        return
      }
      const safeN = Math.min(30, Math.max(1, Math.round(Number(val) || 1)))
      void updateSecConfig({ tacticalModes: { maxInterventionTurns: safeN } })
      return
    }
    if (key === 'compactThresholdPct') {
      const targetPct = Math.min(95, Math.max(10, Math.round(Number(val) || 80)))
      void updateSecConfig({ tacticalModes: { compactThresholdMode: 'pct', compactThresholdPct: targetPct } })
      return
    }
    if (key === 'compactThresholdMode') {
      const nextM = val === 'tokens' ? 'tokens' : 'pct'
      patch({ compactInputDraft: null })
      void updateSecConfig({ tacticalModes: { compactThresholdMode: nextM } })
      return
    }
    if (key === 'smartCompact') {
      const nextSmart = Boolean(val)
      void updateSecConfig({
        tacticalModes: {
          autoCompact: nextSmart,
          smartCompact: nextSmart,
        },
      })
      if (nextSmart && (permMode === 'advisor' || permMode === 'assistant')) {
        patch({
          notice: bi(
            '已切至「✦ 智选压缩」，需 L2/L3 才会自动执行',
            'Switched to "✦ Smart Compact" (active in L2/L3)',
          ),
        })
      } else {
        patch({
          notice: nextSmart
            ? bi('已切至「✦ 智选压缩」：事毕自动存档压缩并归档冷子代理', 'Switched to "✦ Smart Compact"')
            : bi('已关闭自动压缩', 'Auto compaction turned off'),
        })
      }
      return
    }
    if (key === 'thresholdCompact') {
      void updateSecConfig({
        tacticalModes: {
          autoCompact: true,
          smartCompact: false,
        },
      })
      patch({
        notice: bi(
          `已切至「📏 定额压缩」：达 ${thresholdMode === 'tokens' ? thresholdInputVal : `${pct}%`} 时存档压缩并归档冷子代理`,
          `Switched to "📏 Quota Compact" (${thresholdMode === 'tokens' ? thresholdInputVal : `${pct}%`})`,
        ),
      })
      return
    }
    if (key === 'compactOff') {
      void updateSecConfig({
        tacticalModes: {
          autoCompact: false,
          smartCompact: false,
        },
      })
      patch({
        notice: bi('已关闭自动压缩', 'Auto compaction turned off'),
      })
      return
    }
    void updateSecConfig({ tacticalModes: { [key]: val } })
  }
  const getWakeNames = () => {
    const customView = String((view && view.chiefMeta && view.chiefMeta.chiefName) || '').trim()
    const customStore = String((store.chiefMeta && store.chiefMeta.chiefName) || '').trim()
    const shortN = chiefShortName(view || store)
    const dispN = chiefDisplayName(view || store)
    return Array.from(new Set([customView, customStore, shortN, dispN, '助手', '小助手', '参谋长', '小参谋'].filter(Boolean)))
  }

  const triggerVoiceAction = (purpose = 'dictation') => {
    if (typeof runtimeRefs.triggerVoiceAction === 'function') {
      return runtimeRefs.triggerVoiceAction(purpose)
    }
    return undefined
  }

  const toggleVoiceMode = () => {
    if (typeof runtimeRefs.toggleVoiceMode === 'function') {
      return runtimeRefs.toggleVoiceMode()
    }
    patch({ voiceModeActive: !store.voiceModeActive, voiceStageMinimized: false, voiceHandsFreeStandby: false })
    return undefined
  }

  const exitVoiceModeAll = () => {
    if (typeof runtimeRefs.exitVoiceMode === 'function') {
      runtimeRefs.exitVoiceMode()
      return
    }
    stopChiefSpeech()
    patch({
      voiceModeActive: false,
      voiceStageMinimized: false,
      voiceHandsFree: false,
      voiceHandsFreeStandby: false,
      voiceVadHeardSpeech: false,
      voiceHandoffDraft: '',
      voiceRecState: 'idle',
      voiceRecPurpose: '',
      voiceRecLevel: 0,
      voiceRecElapsedMs: 0,
      voiceInterimText: '',
    })
  }

  const cancelVoiceCapture = (opts = {}) => {
    if (typeof runtimeRefs.cancelVoiceCapture === 'function') {
      runtimeRefs.cancelVoiceCapture(opts)
      return
    }
    patch({ voiceRecState: 'idle', voiceRecPurpose: '', voiceRecLevel: 0, voiceRecElapsedMs: 0, voiceInterimText: '', voiceHandsFreeStandby: false })
  }

  const submitCurrentComposer = () => {
    if (minimal && !canSend) return
    if (direct) {
      cuiComposerWriteAutosave(store.sessionId || 'global', '')
      return sendDirectEdit(view.c4Output)
    }
    if (minimal && !teamMode && (conversion || followsWork(view))) {
      cuiComposerWriteAutosave(store.sessionId || 'global','')
      return followWork(view.c4Output,conversion)
    }
    if(teamMode){
      cuiComposerWriteAutosave(store.sessionId || 'global', '')
      return syncTeam('start')
    }
    const rawText = String(store.secInput || '').trim()
    const imgs = Array.isArray(store.secImages) ? store.secImages : []
    cuiComposerWriteAutosave(store.sessionId || 'global', '')
    if (!view.voiceModeActive && !overrideHasExplicitTarget(activeTarget) && rawText && !imgs.length) {
      const wakeHit = matchChiefWakeCall(rawText, getWakeNames())
      if (wakeHit.matched && typeof runtimeRefs.activateVoiceByWakeCall === 'function') {
        return runtimeRefs.activateVoiceByWakeCall(wakeHit, rawText, false)
      }
    }
    if (view.voiceModeActive && !overrideHasExplicitTarget(activeTarget)) {
      return submitChiefBar('', '', { voiceChat: true })
    }
    return minimal ? submitChiefBar('', '', { interactiveResult:true }) : submitChiefBar()
  }

  const autosavedDraft = cuiComposerReadAutosave(store.sessionId || 'global')
  const saveCurrentAsDraft = () => {
    const txt = String(view.secInput || '').trim()
    if (!txt) return
    const next = [
      { id: 'd-' + Date.now().toString(36), text: txt.slice(0, 4000), at: Date.now(), sessionId: store.sessionId || '' },
      ...cuiComposerReadDrafts().filter(d => d.text !== txt),
    ].slice(0, 6)
    cuiComposerWriteDrafts(next)
    setDraftList(next)
    patch({ notice: bi('已暂存到草稿盒', 'Saved to draft box') })
  }
  const restoreDraftText = txt => {
    patch({ secInput: String(txt || '') })
    setDraftMenuOpen(false)
    focusSecInput()
  }
  const deleteDraftEntry = id => {
    const next = cuiComposerReadDrafts().filter(d => d.id !== id)
    cuiComposerWriteDrafts(next)
    setDraftList(next)
  }

  function overrideHasExplicitTarget(tgt) {
    return tgt && tgt !== 'auto'
  }

  const checkCaret = el => el.selectionStart === el.value.length && el.selectionEnd === el.value.length
  const wish = atInputEnd && !composing && !composerMultiline && !draftMenuOpen && !postureMenuOpen &&
    !view.secPermMenuOpen && !view.tacticalMenuOpen && !view.secModelMenuOpen
    ? suggestChiefWish(view, board) : ''
  const wishKey = JSON.stringify([view.sessionId, view.secInput || '', wish])
  const showWish = Boolean(wish && dismissedWish !== wishKey)
  const longWish = wish.replace(/[^\x00-\x7f]/g, 'xx').length > 40
  const acceptWish = el => {
    if (!showWish || !el || !checkCaret(el) || el.value !== (view.secInput || '') ||
        el.value !== (store.secInput || '') || store.secTarget && store.secTarget !== 'auto' ||
        view.sessionId !== store.sessionId || store.secBusy) return false
    patch({ secInput: wish })
    return true
  }
  const placeholder = direct ? '想怎么改'+direct.label+'？' : view.voiceModeActive
    ? bi('语音模式：打字回车或点击开口…', 'Voice mode: type or tap talk…')
    : (secImages.length > 0
        ? bi('已放 ' + secImages.length + ' 张图，按回车发送或补充说明…', `${secImages.length} image(s) attached. Enter to send…`)
        : (activeTarget === 'auto'
            ? (isSimpleMode
                ? minimal
                    ? (!view.sessionId && canStartChat
                        ? bi('直接输入需求，回车会自动新建对话并开工…', 'Describe your task and press Enter to start a new chat automatically…')
                        : bi('说说你想完成的事…', 'What would you like to do?'))
                    : bi(`问${chiefShortName(view)}…`, `Ask ${chiefShortName(view)} for progress or ideas…`)
                : bi(`提问或布置任务…`, `Ask ${chiefShortName(view)} or assign a task (synced with active chat)…`))
            : activeTarget === 'all'
              ? bi('给所有人发消息（', 'Message everyone (') + modeObj.label + ')…'
              : (bi('给 @', 'To @') + shortAgentName(activePeer ? activePeer.name : activeTarget, true) + ' ' + modeObj.label + '…')))

  return h(
    'div',
    {
      ref: barRef,
      className: 'dnb-sec-bar',
      'data-compact-target': minimal && activeTarget === 'auto' && !String(view.secInput || '').includes('@') ? '1' : undefined,
      onFocusCapture: () => setComposerFocused(true),
      onBlurCapture: e => {
        if (!e.currentTarget.contains(e.relatedTarget)) setComposerFocused(false)
      },
      'data-dragover': view.secDragOver ? '1' : '0',
      onDragOver: e => {
        if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
          e.preventDefault()
          if (!view.secDragOver) patch({ secDragOver: true })
        }
      },
      onDragLeave: e => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          if (view.secDragOver) patch({ secDragOver: false })
        }
      },
      onDrop: e => {
        e.preventDefault()
        patch({ secDragOver: false })
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
          void ingestSecImageFiles(e.dataTransfer.files)
        }
      },
    },
    // Tactical Cockpit Popover (Anchored above `+` button)
    view.tacticalMenuOpen
      ? h(ChiefTacticalMenu, {
          view,
          meta,
          tm,
          permMode,
          maxTurns,
          isUnlimitedTurns,
          pct,
          thresholdMode,
          thresholdInputVal,
          isLowTokenThreshold,
          isLowPctThreshold,
          pctPresetList,
          isCustomPct,
          isSmartCompact,
          globalSafetyOn,
          sessionSafetyOn,
          effectiveSafetyOn,
          activeWallCount,
          totalWallCount,
          commitTokenThresholdInput,
          toggleTacticalField,
        })
      : null,


    // Dismissible Structured Latest Reply Bubble
    !usageOpen && view.secLatestReply &&
    (!view.secLatestReply.sessionId || view.secLatestReply.sessionId === view.sessionId) &&
    !findChiefHistoryReply(view)
      ? h(
          'div',
          { className: 'dnb-sec-reply' },
          h(
            'div',
            { style: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 } },
            h(
              'div',
              { style: { flex: 1, minWidth: 0 } },
              renderStructuredText(view.secLatestReply.text),
              !minimal && view.secLatestReply.memoryRecall && view.secLatestReply.memoryRecall.count
                ? h('div', { style: { marginTop: 5, fontSize: 10.5, color: 'var(--dnb-text-3)' } },
                    `🧠 ${bi(`已参考 ${view.secLatestReply.memoryRecall.count} 条外部记忆`, `Referenced ${view.secLatestReply.memoryRecall.count} external memor${view.secLatestReply.memoryRecall.count > 1 ? 'ies' : 'y'}`)}${view.secLatestReply.memoryRecall.provider ? ` (${view.secLatestReply.memoryRecall.provider})` : ''}${view.secLatestReply.moodBadge && view.secLatestReply.moodBadge.text ? ` · ${view.secLatestReply.moodBadge.glyph || '💫'} ${view.secLatestReply.moodBadge.text}` : ''}`)
                : (!minimal && view.secLatestReply.moodBadge && view.secLatestReply.moodBadge.text
                    ? h('div', { style: { marginTop: 5, fontSize: 10.5, color: 'var(--dnb-text-3)' } },
                        `${view.secLatestReply.moodBadge.glyph || '💫'} ${view.secLatestReply.moodBadge.text}`)
                    : null),
              !minimal && Array.isArray(view.secLatestReply.actions) && view.secLatestReply.actions.length
                ? h(
                    'div',
                    { style: { display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 5 } },
                    view.secLatestReply.actions.map((actStr, idx) =>
                      h('span', { key: idx, className: 'dnb-tag', style: { color: 'var(--dnb-accent)', fontSize: 10.5 } }, actStr)),
                  )
                : null,
            ),
            h('button', {
              type: 'button',
              className: 'dnb-icon-btn',
              style: { width: 20, height: 20, flexShrink: 0 },
              'aria-label': bi('收起回复卡片', 'Dismiss reply'),
              'data-cui-tip': bi('收起这条最新回复卡片', 'Dismiss latest reply card'),
              onClick: () => patch({ secLatestReply: null }),
            }, h(Icon, { name: 'x', size: 12 })),
          ),
        )
      : null,

    // Active Tactical Mode Strip (shows urgent modes only: intervention, safety off, circuit broken)
    !minimal && showUrgentStrip
      ? h(
          'div',
          { className: 'dnb-tactical-strip' },
          tm.intervention
            ? h('button', {
                type: 'button',
                className: 'dnb-tac-chip',
                'data-tone': 'amber',
                onClick: () => patch({ tacticalMenuOpen: !view.tacticalMenuOpen }),
              }, h(Icon, { name: 'zap', size: 11 }), `强介入 ${Number(guard.interventionTurns ?? guard.consecutiveInterventionTurns ?? 0)}/${isUnlimitedTurns ? '∞' : maxTurns}`)
            : null,
          isManagedMode
            ? h('span', {
                className: 'dnb-tac-chip',
                'data-tone': 'accent',
                'data-cui-tip': bi('当前处于自动托管模式，点击右侧「急停」可随时停止', 'Managed mode active — click Stop on the right anytime'),
              }, h(Icon, { name: 'bolt', size: 11 }), bi('自动托管', 'Managed'))
            : null,
          showGuardChip
            ? h('button', {
                type: 'button',
                className: 'dnb-tac-chip',
                'data-tone': 'red',
                onClick: () => patch({ tacticalMenuOpen: !view.tacticalMenuOpen }),
                title: '当前环境配置已关闭安全拦截 · 点击打开控制面板可一键重新开启',
              }, h(Icon, { name: 'shieldOff', size: 11 }), '安全拦截已关')
            : null,
          guard.circuitBroken
            ? h('span', {
                className: 'dnb-tac-chip',
                style: { borderColor: 'var(--dnb-coral)', color: 'var(--dnb-coral)', background: 'var(--dnb-coral-soft)' },
                title: guard.circuitReason || '连续出错太多次，已自动停下',
              }, h(Icon, { name: 'alert', size: 11 }), '已停机')
            : null,
          (tm.intervention || isManagedMode)
            ? h('button', {
                type: 'button',
                className: 'dnb-stop-btn',
                title: '立即停止自动托管与连续推进，当前任务计划将保留',
                onClick: () => void updateSecConfig({ emergencyStopIntervention: true }),
              }, h(Icon, { name: 'stop', size: 10.5 }), '急停')
            : null,
        )
      : null,

    // Permission Picker Popover (Fig 1: L0-L3 4-Tier Permission Cards + 6-Stage Pipeline & Audit)
    view.secPermMenuOpen
      ? h(
          React.Fragment,
          null,
          h('div', {
            style: { position: 'fixed', inset: 0, zIndex: 78 },
            onClick: () => patch({ secPermMenuOpen: false }),
          }),
          h(
            'div',
            {
              className: 'dnb-menu dnb-perm-pop',
              style: { zIndex: 80 },
              onClick: e => e.stopPropagation(),
            },
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '2px 2px 2px' } },
              h('span', { style: { fontSize: 12.5, fontWeight: 600, color: 'var(--dnb-text)' } }, '权限档位（只对当前对话有效）'),
              h('button', {
                type: 'button',
                className: 'dnb-mini-btn',
                title: '查看每次操作的安全检查记录',
                onClick: () => patch({ secPermMenuOpen: false, auditLogModalOpen: true }),
              }, h(Icon, { name: 'fileText', size: 11 }), `安全记录 (${auditCount})`),
            ),
            h(
              'div',
              {
                'data-cui-perm-overview': '1',
                style: { fontSize: 11, lineHeight: 1.45, color: 'var(--dnb-text-3)', padding: '0 2px 2px' },
              },
              '权限逐级包含（高档位自动带有低档位全部能力）；请顾问把关、提建议与只读查代码在四档都可用。',
            ),
            PERM_OPTIONS.map(opt => {
              const active = permMode === opt.key
              return h(
                'div',
                {
                  key: opt.key,
                  className: 'dnb-perm-card',
                  'data-active': active ? '1' : '0',
                  'data-tier': opt.key,
                  onClick: () => {
                    if (opt.key === 'chief') {
                      if (permMode === 'chief') {
                        patch({ secPermMenuOpen: false })
                        return
                      }
                      patch({
                        secPermMenuOpen: false,
                        chiefRiskModalOpen: true,
                        chiefRiskAgreed: false,
                      })
                      return
                    }
                    patch({ secPermMenuOpen: false })
                    void updateSecConfig({ permissionMode: opt.key })
                  },
                },
                h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
                  h('span', { style: { fontSize: 12.5, fontWeight: 600, color: opt.key === 'chief' ? 'var(--dnb-amber)' : 'var(--dnb-text)' } }, opt.title),
                  h(
                    'div',
                    { style: { display: 'inline-flex', alignItems: 'center', gap: 5 } },
                    opt.badgeText
                      ? h('span', { className: 'dnb-perm-badge', 'data-tone': opt.badgeTone }, opt.badgeText)
                      : null,
                    active ? h(Icon, { name: 'check', size: 13, style: { color: opt.key === 'chief' ? 'var(--dnb-amber)' : 'var(--dnb-accent)' } }) : null,
                  ),
                ),
                h(
                  'ul',
                  { className: 'dnb-perm-bullets' },
                  opt.bullets.map((line, i) => h('li', { key: i }, line)),
                ),
                h('div', { className: 'dnb-perm-foot' }, opt.footer),
              )
            }),
            (() => {
              let mismatchTip = ''
              if (permMode === 'advisor' && (meta.runMode === 'managed' || tm.intervention)) {
                mismatchTip = 'L0 仅给建议不改文件也不督促主对话（理档案选 L1，自动推进选 L2/L3）。'
              } else if (permMode === 'assistant' && (tm.autoCompact || tm.smartCompact)) {
                mismatchTip = 'L1 不触发自动压缩（切 L2/L3 后生效）。'
              }
              return mismatchTip
                ? h(
                    'div',
                    {
                      'data-cui-perm-mismatch': '1',
                      style: {
                        fontSize: 10.5,
                        lineHeight: 1.45,
                        color: 'var(--dnb-amber)',
                        padding: '6px 8px',
                        borderRadius: 8,
                        background: 'rgba(245, 158, 11, 0.10)',
                        border: '1px solid rgba(245, 158, 11, 0.25)',
                      },
                    },
                    mismatchTip,
                  )
                : null
            })(),
            h(
              'details',
              { className: 'dnb-pipe-details', onClick: e => e.stopPropagation() },
              h('summary', null, bi('查看 6 步安全检查流程', 'View 6-step safety pipeline')),
              h(
                'div',
                { className: 'dnb-pipe-bar', title: '每次操作都要经过这 6 道安全检查' },
                h('span', { style: { fontWeight: 600, color: 'var(--dnb-text-2)', marginRight: 2 } }, '检查流程:'),
                ['当前权限', '发起请求', '硬红线检查', '权限检查', '执行操作', '记入日志'].map((step, idx, arr) =>
                  h(
                    React.Fragment,
                    { key: step },
                    h('span', { className: 'dnb-pipe-node' }, step),
                    idx < arr.length - 1 ? h('span', null, '→') : null,
                  ),
                ),
              ),
            ),
          ),
        )
      : null,

    // Simple Mode 3-in-1 Posture Picker Popover (direct child of .dnb-sec-bar so overflow-x never clips it)
    !minimal && isSimpleMode && postureMenuOpen && !view.secPermMenuOpen
      ? h(
          React.Fragment,
          null,
          !minimal && h('div', {
            style: { position: 'fixed', inset: 0, zIndex: 78 },
            onClick: () => setPostureMenuOpen(false),
          }),
          h(
            'div',
            {
              className: 'dnb-menu cui-posture-pop',
              style: { zIndex: 80 },
              'data-cui-posture-pop': '1',
              onClick: e => e.stopPropagation(),
            },
            h('div', { className: 'cui-posture-pop-hd' },
              h('span', null, meta.sessionEnabled === false ? bi('选择后启用参谋长', 'Choose to enable Chief') : bi('选择参谋长工作方式', 'Choose work mode')),
              h('span', { className: 'cui-posture-pop-scope' }, bi('当前对话', 'This Chat'))),
            h('div', { className: 'cui-posture-list' },
              SIMPLE_COMPOSER_POSTURES.map(opt => {
                const isCur = meta.sessionEnabled !== false && activePosture.id === opt.id
                return h(
                  'button',
                  {
                    key: opt.id,
                    type: 'button',
                    className: 'cui-mode-opt cui-posture-card',
                    'data-cui-posture-choice': opt.id,
                    'data-active': isCur ? '1' : '0',
                    onClick: () => {
                      setPostureMenuOpen(false)
                      void applyScenarioPreset(opt.id)
                    },
                  },
                  h('div', { className: 'cui-mode-opt-top' },
                    h('span', null, minimal ? bi(opt.titleZh, opt.titleEn) : `${opt.icon} ${bi(opt.titleZh, opt.titleEn)}`),
                    isCur
                      ? h('span', { className: 'cui-mode-opt-tag' }, bi('当前', 'Active'))
                      : h('span', { className: 'cui-posture-hint' }, bi(opt.tagZh, opt.tagEn))),
                  h('div', { className: 'cui-mode-opt-desc' }, bi(opt.descZh, opt.descEn)),
                )
              }),
            ),
            h('div', { className: 'cui-posture-pop-foot' },
              h('button', {
                type: 'button',
                className: 'cui-posture-mode-link',
                onClick: () => {
                  setPostureMenuOpen(false)
                  saveUiExperienceMode('expert')
                },
              }, bi('查看专家设置（不改变权限）', 'Expert settings (permissions unchanged)')),
            ),
          ),
        )
      : null,

    // Unified Blocker Queue Strip (circuit break, pending approval, elevation, blocked tasks)
    !minimal && h(ChiefBlockerBar, { view, board: board || store.board }),

    // Active TTS Speech Mini Now-Playing Bar (only when loading or playing)
    (view.ttsPlayer && view.ttsPlayer.status !== 'idle')
      ? h(
          'div',
          { className: 'dnb-tts-nowbar' },
          h(
            'div',
            { className: 'dnb-tts-nowbar-left' },
            h('span', { className: 'dnb-tts-wave', 'aria-hidden': true },
              h('span', null),
              h('span', null),
              h('span', null),
            ),
            h('span', { className: 'dnb-tts-nowbar-label' },
              view.ttsPlayer.status === 'loading'
                ? bi('正在合成语音…', 'Synthesizing voice…')
                : `${bi('正在播报', 'Speaking')}: ${view.ttsPlayer.label || bi('助手', 'Chief')}`),
            view.ttsPlayer.provider
              ? h('span', { className: 'dnb-tts-nowbar-tag' },
                  view.ttsPlayer.provider === 'deepseek'
                    ? 'DeepSeek'
                    : (view.ttsPlayer.provider === 'openai-compat' ? 'OpenAI TTS' : bi('系统语音', 'System')))
              : null,
          ),
          h('button', {
            type: 'button',
            className: 'dnb-mini-btn',
            style: { flexShrink: 0, padding: '2px 8px' },
            onClick: () => stopChiefSpeech(),
          }, h(Icon, { name: 'stop', size: 10 }), bi('停止', 'Stop')),
        )
      : null,

    (!minimal || direct) && h('div', {
      className: 'dnb-sec-usage-note',
      'data-quiet': (!direct && activeTarget === 'auto') ? '1' : '0',
      style: {
        fontSize: (!direct && activeTarget === 'auto') ? 10 : 11,
        lineHeight: 1.25,
        opacity: (!direct && activeTarget === 'auto') ? 0.72 : 1,
        color: 'var(--dnb-text-2, var(--cui-muted))',
        marginBottom: 2,
      },
    },
      direct ? (direct.target.kind==='transform'?'成果转换 · 保留原版':'局部修改 · 确认后才保存')
        : activeTarget === 'lead'
        ? bi('主对话按宿主权限执行，可能修改文件并消耗模型额度。', 'The main chat uses host permissions and may edit files and consume model credits.')
        : activeTarget === 'auto'
          ? bi('提问消耗模型额度', 'Uses model credits')
          : bi('接收方可能调用模型并按自身权限执行任务。', 'Recipients may use model credits and act with their own permissions.')),
    // Compact Target, Permission & Posture Strip (Simple unified posture vs Expert full chips)
    (() => {
      if (minimal) return null
      const hasRunningSubagent = targetChips.some(p => p.key !== 'lead' && p.status === 'running')
      const showTargetChips = isSimpleMode
        ? (activeTarget !== 'auto' || (!minimal && composerFocused) || String(view.secInput || '').includes('@'))
        : (composerFocused || activeTarget !== 'auto' || hasRunningSubagent || String(view.secInput || '').includes('@'))
      if (!minimal && isSimpleMode && !composerFocused && !postureMenuOpen && !showTargetChips && !view.secPermMenuOpen) {
        return null
      }
      return h(
        'div',
        { className: 'dnb-sec-targets' },
        isSimpleMode
          ? h('button', {
              type: 'button',
              className: 'dnb-sec-chip',
              'data-cui-simple-posture-btn': '1',
              'data-active': postureMenuOpen ? '1' : '0',
              'data-cui-tip-title': meta.sessionEnabled === false ? bi('工作方式', 'Work mode') : bi(activePosture.labelZh, activePosture.labelEn),
              'data-cui-tip': bi('点击在「只读旁观 / 日常协作 / 离桌托管」三种工作方式间切换。', 'Click to switch between Quiet Observer, Active Partner, and Autopilot.'),
              onClick: e => {
                if (e && e.stopPropagation) e.stopPropagation()
                patch({ secPermMenuOpen: false, tacticalMenuOpen: false, secModelMenuOpen: false, secPaceMenuOpen: false })
                setPostureMenuOpen(v => !v)
              },
            },
              h('span', {
                style: {
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  flexShrink: 0,
                  background: activePosture.color,
                },
              }),
              meta.sessionEnabled === false ? bi('工作方式', 'Work mode') : bi(activePosture.labelZh, activePosture.labelEn),
              h('span', { style: { opacity: 0.65, fontSize: 10, marginLeft: 2 } }, '▾'),
            )
          : h(
              React.Fragment,
              null,
              h('button', {
                type: 'button',
                className: 'dnb-sec-chip',
                'data-active': view.secPermMenuOpen ? '1' : '0',
                title: `${activePermObj.title} — ${activePermObj.footer}（点这里切权限）`,
                onClick: () => patch({ secPermMenuOpen: !view.secPermMenuOpen, tacticalMenuOpen: false, secModelMenuOpen: false, secPaceMenuOpen: false }),
              },
                h('span', {
                  style: {
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    flexShrink: 0,
                    background: permMode === 'chief'
                      ? 'var(--dnb-amber)'
                      : (permMode === 'strategist' ? 'var(--dnb-accent)' : (permMode === 'advisor' ? 'var(--dnb-sage)' : 'var(--dnb-text-3)')),
                  },
                }),
                activePermObj.shortLabel,
              ),
              (() => {
                const activePolicy = tm.autoCompact
                  ? (isSmartCompact ? 'smart' : 'threshold')
                  : 'off'
                const smartWaitingTier = activePolicy === 'smart' && (permMode === 'advisor' || permMode === 'assistant')
                const policyMeta = activePolicy === 'smart'
                  ? COMPACT_MODES_META.smart
                  : activePolicy === 'threshold'
                    ? COMPACT_MODES_META.threshold
                    : null
                const dotColor = activePolicy === 'smart'
                  ? (smartWaitingTier ? 'var(--dnb-amber)' : 'var(--dnb-sage, #63d1b0)')
                  : activePolicy === 'threshold'
                    ? 'var(--dnb-accent, #38bdf8)'
                    : 'var(--dnb-text-3)'
                const chipLabel = activePolicy === 'smart'
                  ? bi('✦ 智选压缩', '✦ Smart')
                  : activePolicy === 'threshold'
                    ? bi(`📏 定额 ${thresholdMode === 'tokens' ? thresholdInputVal : `${pct}%`}`, `📏 ${thresholdMode === 'tokens' ? thresholdInputVal : `${pct}%`}`)
                    : bi('自动压缩：关', 'Compact: Off')
                const policyTip = policyMeta
                  ? `${bi(policyMeta.tipZh, policyMeta.tipEn)} ${bi('点此打开控制面板调整。', 'Click to open Control Panel.')}`
                  : bi('当前已关闭自动压缩（隔夜冷对话轻提醒在设置中独立开关）。点此打开控制面板开启智选或定额。', 'Auto compaction is OFF (idle reminder stays independent in Settings). Click to enable Smart or Quota.')
                return h('button', {
                  type: 'button',
                  className: 'dnb-sec-chip',
                  'data-cui-quick-smart-compact': '1',
                  'data-active': activePolicy !== 'off' ? '1' : '0',
                  'data-cui-tip-title': policyMeta ? bi(policyMeta.tipTitleZh, policyMeta.tipTitleEn) : bi('上下文自动压缩', 'Auto Context Compaction'),
                  'data-cui-tip-meta': policyMeta ? bi(policyMeta.tipMetaZh, policyMeta.tipMetaEn) : bi('已关闭', 'Off'),
                  'data-cui-tip': policyTip,
                  onClick: () => patch({ tacticalMenuOpen: !view.tacticalMenuOpen, secPermMenuOpen: false, secModelMenuOpen: false, secPaceMenuOpen: false }),
                },
                  h('span', {
                    style: {
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      flexShrink: 0,
                      background: dotColor,
                    },
                  }),
                  chipLabel,
                  smartWaitingTier ? h('span', { style: { fontSize: 9.5, color: 'var(--dnb-amber)', marginLeft: 1 } }, bi('·待L2', '·L2+')) : null,
                )
              })(),
            ),
        showTargetChips
          ? h(
              React.Fragment,
              null,
              h('button', {
                type: 'button',
                className: 'dnb-sec-chip',
                'data-active': activeTarget === 'auto' ? '1' : '0',
                'data-cui-tip': bi(`发给${chiefDisplayName(view)}处理：它会自动查进度、协调子代理或转达消息`, `Send to ${chiefDisplayName(view)} to check progress, coordinate subagents, or pass messages`),
                onClick: () => patch({ secTarget: 'auto' }),
              }, h(Icon, { name: 'sparkles', size: 10.5 }), `${bi('找', '')}${chiefShortName(view)}`),
              targetChips.map(p =>
                h('button', {
                  key: p.key,
                  type: 'button',
                  className: 'dnb-sec-chip',
                  'data-active': activeTarget === p.key ? '1' : '0',
                  'data-cui-tip': p.key === 'lead'
                    ? bi('直接把消息递给当前主对话窗口处理', 'Send directly to the main chat window')
                    : bi(`直接把消息递给子代理「${shortAgentName(p.name, true)}」`, `Send directly to subagent "${shortAgentName(p.name, true)}"`),
                  onClick: () => patch({
                    secTarget: activeTarget === p.key ? 'auto' : p.key,
                    secMode: p.status === 'running' ? 'steer' : 'followup',
                  }),
                },
                  p.status === 'running'
                    ? h('span', { className: 'dnb-spin-ring', style: { '--dnb-spin-size': '7.5px', color: 'var(--dnb-accent)' } })
                    : h(Icon, { name: p.key === 'lead' ? 'agentLead' : 'agentSub', size: 10.5 }),
                  '@' + clampTitle(p.key === 'lead' ? '主对话' : shortAgentName(p.name, true), 9.5),
                ),
              ),
              targetChips.length > 1
                ? h('button', {
                    type: 'button',
                    className: 'dnb-sec-chip',
                    'data-active': activeTarget === 'all' ? '1' : '0',
                    'data-cui-tip': bi('同时广播给主对话和当前所有活跃子代理', 'Broadcast to main chat and all active subagents'),
                    onClick: () => patch({ secTarget: activeTarget === 'all' ? 'auto' : 'all' }),
                  }, bi('@全体', '@All'))
                : null,
              activeTarget !== 'auto'
                ? h('button', {
                    type: 'button',
                    className: 'dnb-sec-chip',
                    style: { marginLeft: 'auto', color: 'var(--dnb-text-2)', borderColor: 'var(--dnb-border-strong)' },
                    'data-cui-tip': modeObj.hint + bi('（点此切换送达方式）', ' (Click to cycle delivery mode)'),
                    onClick: () => {
                      const idx = RELAY_MODES.findIndex(m => m.key === modeObj.key)
                      const next = RELAY_MODES[(idx + 1) % RELAY_MODES.length]
                      patch({ secMode: next.key })
                    },
                  }, modeObj.label + ' ↻')
                : null,
            )
          : null,
      )
    })(),

    // Attached Image Preview Strip (only when attached)
    secImages.length > 0
      ? h(
          'div',
          { className: 'dnb-sec-img-strip' },
          secImages.map(img =>
            h(
              'div',
              { key: img.id, className: 'dnb-sec-img-thumb', title: img.name || '附图' },
              h('img', {
                src: img.previewUrl || ('data:' + img.mediaType + ';base64,' + img.data),
                alt: img.name || '附图',
              }),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dnb-sec-img-rm',
                  title: '移除图片',
                  onClick: () => {
                    const next = (store.secImages || []).filter(item => item.id !== img.id)
                    patch({ secImages: next })
                  },
                },
                '×',
              ),
            ),
          ),
          h(
            'span',
            { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', marginLeft: 'auto', alignSelf: 'center', flexShrink: 0 } },
            '附图 ' + secImages.length + '/' + SEC_MAX_IMAGES,
          ),
        )
      : null,

    // Voice Capture Active Strip OR Minimized Voice Mode Dock
    ((view.voiceRecState === 'recording' || view.voiceRecState === 'transcribing')
      && !(view.voiceModeActive && !view.voiceStageMinimized && view.voiceRecPurpose === 'voice_chat'))
      ? h(
          'div',
          { className: 'dnb-voice-rec-strip' },
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 } },
            h('span', { className: 'dnb-tts-wave' }, h('span'), h('span'), h('span')),
            h('span', { style: { fontWeight: 600 } },
              view.voiceRecState === 'transcribing'
                ? bi('正在转文字并存入语音手记…', 'Transcribing & saving to Voice Inbox…')
                : (view.voiceRecPurpose === 'voice_chat'
                    ? bi(`正在聆听唠嗑 ${Math.round((Number(view.voiceRecElapsedMs) || 0) / 1000)}s…`, `Listening ${Math.round((Number(view.voiceRecElapsedMs) || 0) / 1000)}s…`)
                    : bi(`语音输入录音中 ${Math.round((Number(view.voiceRecElapsedMs) || 0) / 1000)}s…`, `Dictating ${Math.round((Number(view.voiceRecElapsedMs) || 0) / 1000)}s…`))),
            view.voiceInterimText
              ? h('span', { style: { color: 'var(--dnb-text-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, view.voiceInterimText)
              : null,
          ),
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 } },
            view.voiceRecState === 'recording'
              ? h('button', {
                  type: 'button',
                  className: 'dnb-mini-btn',
                  'data-tone': 'accent',
                  onClick: () => void triggerVoiceAction(view.voiceRecPurpose || 'dictation'),
                }, view.voiceRecPurpose === 'voice_chat' ? bi('✔ 说完发送', '✔ Send') : bi('✔ 完成转文字', '✔ Transcribe'))
              : null,
            h('button', {
              type: 'button',
              className: 'dnb-mini-btn',
              onClick: () => cancelVoiceCapture({ enterStandby: false }),
            }, bi('取消', 'Cancel')),
          ),
        )
      : ((view.voiceModeActive && view.voiceStageMinimized)
          ? h(
              'div',
              { className: 'dnb-voice-mode-dock' },
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 } },
                h(Icon, { name: 'voiceSpark', size: 15, style: { color: 'var(--dnb-accent)', flexShrink: 0 } }),
                h('div', { style: { minWidth: 0 } },
                  h('div', { style: { fontWeight: minimal ? 500 : 600, fontSize: minimal ? 12 : 11.5 } },
                    view.voiceHandsFreeStandby
                      ? bi('语音免提静默待命中（喊名字即可继续）', 'Hands-Free Standby (Say Chief name to resume)')
                      : bi('语音面聊模式已收起（极速口语 · 自动朗读）', 'Voice Mode Minimized (Fast Chat + TTS)')),
                  h('div', { style: { fontSize: minimal ? 11 : 10.5, color: minimal ? 'var(--c4-muted)' : 'var(--dnb-text-3)' } },
                    view.voiceHandsFreeStandby
                      ? bi(`直接喊「${chiefShortName(view)} / 助手」或点「开口唠嗑」继续对话。`, `Say "${chiefShortName(view)}" or click Talk to resume.`)
                      : bi('当前可直接打字或开麦，对话自动存入语音手记待梦境整理。', 'Type or speak anytime; queued for Dream Roam.')),
                ),
              ),
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 } },
                h('button', {
                  type: 'button',
                  className: 'dnb-mini-btn',
                  'data-tone': 'accent',
                  disabled: Boolean(view.secBusy),
                  onClick: () => void triggerVoiceAction('voice_chat'),
                }, h(Icon, { name: 'mic', size: 11.5 }), bi('开口唠嗑', 'Talk')),
                h('button', {
                  type: 'button',
                  className: 'dnb-mini-btn',
                  onClick: () => patch({ voiceStageMinimized: false }),
                }, minimal ? bi('展开语音舞台', 'Stage') : bi('✨ 展开模糊舞台', '✨ Stage')),
                h('button', {
                  type: 'button',
                  className: 'dnb-mini-btn',
                  onClick: exitVoiceModeAll,
                }, bi('退出语音', 'Exit')),
              ),
            )
          : null),

    ((!view.voiceModeActive || view.voiceStageMinimized) && (view.voiceWakeEnabled || view.voiceHandsFreeStandby) && view.voiceWakeLastHeard)
      ? h(
          'div',
          {
            style: {
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 6,
              padding: '4px 10px',
              marginBottom: 4,
              borderRadius: 99,
              fontSize: minimal ? 11 : 10.5,
              background: minimal ? 'var(--c4-soft)' : 'rgba(56, 189, 248, 0.08)',
              border: minimal ? '1px solid var(--c4-edge)' : '1px solid rgba(56, 189, 248, 0.24)',
              color: minimal ? 'var(--c4-muted)' : 'var(--dnb-text-2)',
            },
          },
          h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
            minimal
              ? bi(
                  `待命中（喊「${chiefShortName(view)}」/「助手」唤醒）· 刚听到「${view.voiceWakeLastHeard}」`,
                  `Wake listening ("${chiefShortName(view)}") · Heard "${view.voiceWakeLastHeard}"`,
                )
              : bi(
                  `🎙️ 待命中（喊「${chiefShortName(view)}」/「助手」唤醒）· 刚听到「${view.voiceWakeLastHeard}」`,
                  `🎙️ Wake listening ("${chiefShortName(view)}") · Heard "${view.voiceWakeLastHeard}"`,
                )),
        )
      : null,

    // Quote-to-Steer Active Task Capsule
    view.secQuoteTask && view.secQuoteTask.id
      ? (() => {
          const qt = view.secQuoteTask
          const qtStatusColor = STATUS_HEX[qt.status] || STATUS_HEX.todo
          const hasDraftText = Boolean(String(view.secInput || '').trim())
          const steerChips = [
            { label: bi('改方向', 'Redirect'), prefill: bi('请调整方向：', 'Please redirect: ') },
            { label: bi('先暂停', 'Pause'), prefill: bi('请先暂停此任务，', 'Please pause this task: ') },
            { label: bi('查卡点', 'Diagnose'), prefill: bi('请排查当前卡点并给出恢复方案：', 'Diagnose blocker and propose next step: ') },
          ]
          return h(
            'div',
            { className: 'cui-quote-pill', 'data-cui-quote-pill': '1', 'data-status': qt.status || 'todo' },
            h(
              'div',
              { className: 'cui-quote-pill-main' },
              h(Icon, { name: 'reply', size: 12, style: { color: 'var(--cui-accent, var(--dnb-accent))', flexShrink: 0 } }),
              h('span', { className: 'cui-quote-dot', style: { background: qtStatusColor } }),
              h('span', { className: 'cui-quote-kicker' }, bi('引用任务', 'Quoted')),
              h('span', { className: 'cui-quote-title', title: qt.title }, clampTitle(qt.title, 34)),
              qt.agent
                ? h('span', { className: 'cui-quote-agent' }, '@' + shortAgentName(qt.agent, true))
                : null,
            ),
            h(
              'div',
              { className: 'cui-quote-pill-actions' },
              !hasDraftText
                ? steerChips.map(ch =>
                    h('button', {
                      key: ch.label,
                      type: 'button',
                      className: 'cui-quote-chip',
                      'data-cui-tip': bi('点击将常用话术填入输入框（不会直接发送）', 'Fill template text into input (will not auto-send)'),
                      onClick: () => {
                        patch({ secInput: ch.prefill })
                        focusSecInput()
                      },
                    }, ch.label),
                  )
                : null,
              h('button', {
                type: 'button',
                className: 'dnb-icon-btn cui-quote-close',
                'aria-label': bi('取消引用任务', 'Clear quoted task'),
                'data-cui-tip': bi('取消引用任务 (Esc)', 'Clear quoted task (Esc)'),
                onClick: () => clearQuotedTask(),
              }, h(Icon, { name: 'x', size: 11 })),
            ),
          )
        })()
      : null,

    showWish && h('button', {
      className: 'cui-wish-preview', type: 'button', tabIndex: -1, 'data-long': longWish ? '1' : '0',
      onMouseDown: e => e.preventDefault(),
      onClick: () => acceptWish(runtimeRefs.secInputEl),
    }, h('span', null, wish), h('kbd', null, 'Tab')),
    // DS-Bot Style Rounded Pill Input + Centered `+` Tactical Button + Attach Image + Voice Input + Voice Mode + Up-Arrow Send Button
    h(
      'div',
      {
        className: 'dnb-sec-shell',
        'data-voice-mode': view.voiceModeActive ? '1' : '0',
        'data-multiline': composerMultiline ? '1' : '0',
      },
      !isSimpleMode
        ? h('button', {
            type: 'button',
            className: 'dnb-plus-btn',
            'data-active': (view.tacticalMenuOpen || activeChipsCount > 0) ? '1' : '0',
            'data-danger': tm.intervention ? '1' : '0',
            title: '打开控制面板：可一键开关安全拦截、强介入、自动压缩和思考深度',
            onClick: () => patch({ tacticalMenuOpen: !view.tacticalMenuOpen, secPermMenuOpen: false, secModelMenuOpen: false, secPaceMenuOpen: false }),
          }, h(Icon, { name: view.tacticalMenuOpen ? 'x' : 'plus', size: 14, style: { display: 'block', verticalAlign: 0 } }))
        : null,
      h('input', {
        ref: fileInputRef,
        type: 'file',
        accept: 'image/png,image/jpeg,image/webp,image/gif',
        multiple: true,
        style: { display: 'none' },
        onChange: e => {
          const files = e.target && e.target.files
          if (files && files.length) void ingestSecImageFiles(files)
          if (e.target) e.target.value = ''
        },
      }),
      h(
        'button',
        {
          type: 'button',
          className: 'dnb-sec-attach',
          disabled: Boolean(view.secBusy) || secImages.length >= SEC_MAX_IMAGES,
          title: secImages.length >= SEC_MAX_IMAGES
            ? `最多可附 ${SEC_MAX_IMAGES} 张图片`
            : '上传图片（可直接拖进来，或按 Ctrl+V 粘贴截图）',
          onClick: () => {
            if (fileInputRef.current) fileInputRef.current.click()
          },
        },
        h(Icon, { name: 'image', size: 15 }),
        secImages.length > 0
          ? h('span', { className: 'dnb-sec-attach-badge' }, String(secImages.length))
          : null,
      ),
      !minimal && h(
        'div',
        { className: 'cui-voice-hub-wrap', onClick: e => e.stopPropagation() },
        h('button', {
          type: 'button',
          className: 'dnb-sec-attach',
          'data-cui-draft-box': '1',
          'data-active': (draftMenuOpen || draftList.length > 0) ? '1' : '0',
          title: bi('草稿暂存盒（切页或重连防丢失）', 'Draft box (localStorage persistence)'),
          onClick: () => {
            setDraftList(cuiComposerReadDrafts())
            setDraftMenuOpen(v => !v)
          },
        },
          h(Icon, { name: 'fileText', size: 14 }),
          draftList.length > 0 ? h('span', { className: 'dnb-sec-attach-badge' }, String(draftList.length)) : null,
        ),
        draftMenuOpen
          ? h(
              'div',
              { className: 'cui-voice-menu', style: { minWidth: 230, maxWidth: 290, padding: 6 } },
              h('button', {
                type: 'button',
                className: 'dnb-more-item',
                disabled: !String(view.secInput || '').trim(),
                onClick: () => saveCurrentAsDraft(),
              }, h('span', null, bi('暂存当前输入内容', 'Save current input as draft'))),
              (!String(view.secInput || '').trim() && autosavedDraft.trim())
                ? h('button', {
                    type: 'button',
                    className: 'dnb-more-item',
                    onClick: () => restoreDraftText(autosavedDraft),
                  }, h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
                    bi('恢复未发送草稿：', 'Restore unsent: ') + autosavedDraft.trim().slice(0, 28)))
                : null,
              draftList.length > 0
                ? draftList.map(d => h(
                    'div',
                    { key: d.id, style: { display: 'flex', alignItems: 'center', gap: 4, padding: '3px 4px', borderTop: '1px solid var(--dnb-border)' } },
                    h('button', {
                      type: 'button',
                      className: 'dnb-more-item',
                      style: { flex: 1, minWidth: 0, textAlign: 'left', padding: '3px 4px' },
                      title: d.text,
                      onClick: () => restoreDraftText(d.text),
                    }, h('span', { style: { display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 11 } }, d.text)),
                    h('button', {
                      type: 'button',
                      className: 'dnb-mini-btn',
                      style: { fontSize: 10, padding: '1px 5px', flexShrink: 0 },
                      onClick: () => deleteDraftEntry(d.id),
                    }, bi('删', 'Del')),
                  ))
                : h('div', { style: { fontSize: 11, color: 'var(--dnb-text-3)', padding: '6px 8px' } },
                    bi('暂无手动保存的草稿', 'No saved drafts yet')),
            )
          : null,
      ),
      h('div', { className: 'cui-wish-input', 'data-suggesting': showWish && !longWish ? '1' : '0' },
        h('textarea', {
          ref: minimal ? bindDraft : el => {
            runtimeRefs.secInputEl = el
            if (el) syncComposerHeight(el)
          },
          'data-natural':nativeSizing?'1':undefined,
          rows: 1,
          className: 'dnb-sec-input',
          'aria-label': placeholder,
          'aria-autocomplete': 'inline',
          'aria-description': showWish ? bi('按 Tab 填入建议，按 Esc 忽略。', 'Tab to complete, Escape to dismiss.') + wish : undefined,
          onFocus: e => { setAtInputEnd(checkCaret(e.currentTarget)); setDismissedWish('') },
          onBlur: () => { setAtInputEnd(false); setComposing(false) },
          onSelect: e => setAtInputEnd(checkCaret(e.currentTarget)),
          onCompositionStart: () => setComposing(true),
          onCompositionEnd: e => { setComposing(false); setAtInputEnd(checkCaret(e.currentTarget)) },
          placeholder: view.secBusy ? bi(`${chiefShortName(view)}正在处理…`, `${chiefShortName(view)} is thinking…`) : placeholder,
          disabled: view.secBusy,
          value: view.secInput || '',
          onChange: e => {
            setDismissedWish('')
            setAtInputEnd(checkCaret(e.target))
            const value=e.target.value
            if(minimal && view===store && Boolean(value)===Boolean(store.secInput)){
              store.secInput=value
              refreshDraft(n=>n+1)
            }else patch({secInput:value})
            if(!minimal)syncComposerHeight(e.target)
          },
          onPaste: e => {
            const items = (e.clipboardData && e.clipboardData.items) ? Array.from(e.clipboardData.items) : []
            let imgFiles = items
              .filter(it => it && it.kind === 'file' && String(it.type || '').startsWith('image/'))
              .map(it => it.getAsFile())
              .filter(Boolean)
            if (!imgFiles.length && e.clipboardData && e.clipboardData.files) {
              imgFiles = Array.from(e.clipboardData.files).filter(f => f && String(f.type || '').startsWith('image/'))
            }
            if (imgFiles.length) {
              e.preventDefault()
              void ingestSecImageFiles(imgFiles)
            }
          },
          onKeyDown: e => {
            if (composing || e.isComposing || e.nativeEvent?.isComposing || e.keyCode === 229) return
            if (showWish && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
              if (e.key === 'Escape' || (e.key === 'Tab' && acceptWish(e.currentTarget))) {
                e.preventDefault()
                e.stopPropagation()
                setDismissedWish(wishKey)
                return
              }
            }
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              void submitCurrentComposer()
            }
          },
        }),
        showWish && !longWish && h('div', { className: 'cui-wish-ghost', 'aria-hidden': 'true' },
          h('span', null, h('span', { style: { visibility: 'hidden' } }, view.secInput || ''), wish.slice((view.secInput || '').length)),
          h('kbd', null, 'Tab')),
      ),
      h('button', {
        type: 'button',
        className: 'dnb-voice-btn',
        'data-cui-voice-dictate': '1',
        disabled: Boolean(view.secBusy) || view.voiceRecState === 'transcribing',
        'data-recording': (view.voiceRecState === 'recording' && (view.voiceRecPurpose || 'dictation') !== 'voice_chat') ? '1' : '0',
        'aria-label': bi('录制音频（语音转文字）', 'Record audio (voice to text)'),
        title: (view.voiceRecState === 'recording' && (view.voiceRecPurpose || 'dictation') !== 'voice_chat')
          ? bi('点击完成录音并转文字', 'Click to finish dictation')
          : bi('录制音频（语音转文字入框）', 'Record audio (dictate into composer)'),
        onClick: () => void triggerVoiceAction('dictation'),
      }, h(Icon, { name: 'mic', size: 15 })),
      h('button', {
        type: 'button',
        className: 'dnb-voice-btn',
        'data-cui-voice-mode': '1',
        'data-cui-voice-hub': '1',
        disabled: Boolean(view.secBusy) && !view.voiceModeActive,
        'data-active': view.voiceModeActive ? '1' : '0',
        'data-wake': view.voiceWakeListening ? '1' : '0',
        'aria-label': bi('语音模式（与参谋语音聊天）', 'Voice mode (chat with Chief)'),
        title: view.voiceModeActive
          ? bi('退出语音模式 (Alt+V)', 'Exit Voice Mode (Alt+V)')
          : bi('语音模式（与参谋聊天 · Alt+V）', 'Voice Mode (Chat with Chief · Alt+V)'),
        onClick: () => void toggleVoiceMode(),
      }, h(Icon, { name: 'waves', size: 15 })),
      minimal && renderMinimalModelStrip(view),
      h('button', {
        type: 'button',
        className: 'dnb-sec-send',
        'aria-label': bi('发送', 'Send'),
        disabled: !canSend,
        title: bi(`发给 ${chiefDisplayName(view)}`, `Send to ${chiefDisplayName(view)}`),
        onClick: () => void submitCurrentComposer(),
      },
        view.secBusy
          ? h(Icon, { name: 'refresh', size: 13, style: { animation: 'dnb-spin 0.9s linear infinite' } })
          : h(Icon, { name: 'arrowUp', size: 15 }),
      ),
    ),
  )
}
