/**
 * ChiefComposerBar component extracted from tabs/chief.js.
 */
import { React, h } from '../react-runtime.js'
import { RELAY_MODES, SEC_MAX_IMAGES, STATUS_HEX, COMPACT_MODES_META } from '../constants.js'
import { bi, chiefDisplayName, chiefShortName } from '../i18n.js'
import { store, patch, runtimeRefs, clearQuotedTask, focusSecInput } from '../store.js'
import { normalizeMaxTurnsVal, clampTitle, shortAgentName } from '../utils.js'
import {
  updateSecConfig,
  ingestSecImageFiles,
  submitChiefBar,
  refresh,
} from '../api.js'
import { stopChiefSpeech } from '../tts.js'
import { matchChiefWakeCall } from '../voice-recorder.js'
import { Icon, renderStructuredText } from '../components/common.js'
import { ChiefTacticalMenu } from './chief-tactical-menu.js'
import { ChiefBlockerBar } from '../v3/blocker-bar.js'

export function ChiefComposerBar({ view, barRef, board = null }) {
  const fileInputRef = React.useRef(null)
  const [composerFocused, setComposerFocused] = React.useState(false)
  const [voiceMenuOpen, setVoiceMenuOpen] = React.useState(false)
  React.useEffect(() => {
    if (!voiceMenuOpen || typeof document === 'undefined') return undefined
    const close = () => setVoiceMenuOpen(false)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [voiceMenuOpen])
  const secImages = Array.isArray(view.secImages) ? view.secImages : []
  const canSend = (Boolean((view.secInput || '').trim()) || secImages.length > 0) && !view.secBusy && view.voiceRecState !== 'transcribing'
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

  const activeTarget = view.secTarget || 'auto'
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
      shortLabel: 'L0 顾问',
      title: 'L0 · 顾问模式',
      badgeText: '默认模式',
      badgeTone: 'green',
      bullets: [
        '只看任务、看板和项目进展，随时给你分析与建议',
        '绝不修改你的代码、看板或档案，也不打断主对话',
      ],
      footer: '纯只读起点：只看不改，给建议不插手。',
    },
    {
      key: 'assistant',
      tier: 'L1',
      icon: '🧰',
      shortLabel: 'L1 助手',
      title: 'L1 · 助手模式',
      badgeText: '',
      badgeTone: '',
      bullets: [
        '包含 L0 全部只读分析与建议，另可整理看板、档案与记忆',
        '绝不修改你的项目代码，也不打断主对话或自动压缩',
      ],
      footer: '含 L0 全部能力 + 管好自己的笔记和看板，不碰项目代码。',
    },
    {
      key: 'strategist',
      tier: 'L2',
      icon: '🛡️',
      shortLabel: 'L2 参谋',
      title: 'L2 · 参谋模式',
      badgeText: '逐项问你',
      badgeTone: 'blue',
      bullets: [
        '包含 L0–L1 全部能力；改文件、跑命令、插话或压缩前都会弹窗问你',
        '只有你点同意后才会执行，全程可控',
      ],
      footer: '含 L1 全部能力 + 动手前先请示，点头再执行。',
    },
    {
      key: 'chief',
      tier: 'L3',
      icon: '⚡',
      shortLabel: 'L3 参谋长',
      title: 'L3 · 参谋长模式',
      badgeText: '需确认风险',
      badgeTone: 'amber',
      bullets: [
        '包含 L0–L2 全部能力，可自主改文件、推任务、压缩与协调子代理',
        '权限很高，开启前请先确认风险提示（仍受安全硬红线约束）',
      ],
      footer: '含 L2 全部能力 + 放手自主推进，开启前需确认风险。',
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
  const showUrgentStrip = Boolean(tm.intervention || isManagedMode || !effectiveSafetyOn || guard.circuitBroken)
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
          smartCompact: nextSmart,
          ...(nextSmart ? { autoCompact: true } : {}),
        },
      })
      if (nextSmart && (permMode === 'advisor' || permMode === 'assistant')) {
        patch({
          notice: bi(
            '已开启「✦ 智选压缩」偏好（当前为只读/助手档，切至 L2 参谋或 L3 参谋长后会自动执行）',
            'Saved "✦ Smart Compact" preference (switch to L2/L3 for automatic execution)',
          ),
        })
      } else {
        patch({
          notice: nextSmart
            ? bi('已开启「✦ 智选压缩」：每段任务收口时将先存档再自动压缩', 'Enabled "✦ Smart Compact": auto-save & compact on phase wrap-up')
            : bi('已关闭「✦ 智选压缩」', 'Disabled "✦ Smart Compact"'),
        })
      }
      return
    }
    if (key === 'thresholdCompact') {
      void updateSecConfig({
        tacticalModes: {
          smartCompact: false,
          autoCompact: true,
        },
      })
      patch({
        notice: bi(
          `已切至「📏 定额自动压缩」：${thresholdMode === 'tokens' ? thresholdInputVal : `${pct}%`} 时触发先存档再压缩`,
          `Switched to "📏 Quota Auto-Compact" (${thresholdMode === 'tokens' ? thresholdInputVal : `${pct}%`})`,
        ),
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

  const toggleWakeWord = () => {
    if (typeof runtimeRefs.toggleWakeWord === 'function') {
      return runtimeRefs.toggleWakeWord()
    }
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
    const rawText = String(store.secInput || '').trim()
    const imgs = Array.isArray(store.secImages) ? store.secImages : []
    if (!view.voiceModeActive && !overrideHasExplicitTarget(activeTarget) && rawText && !imgs.length) {
      const wakeHit = matchChiefWakeCall(rawText, getWakeNames())
      if (wakeHit.matched && typeof runtimeRefs.activateVoiceByWakeCall === 'function') {
        return runtimeRefs.activateVoiceByWakeCall(wakeHit, rawText, false)
      }
    }
    if (view.voiceModeActive && !overrideHasExplicitTarget(activeTarget)) {
      return submitChiefBar('', '', { voiceChat: true })
    }
    return submitChiefBar()
  }

  function overrideHasExplicitTarget(tgt) {
    return tgt && tgt !== 'auto'
  }

  const placeholder = view.voiceModeActive
    ? bi('✨ 极速口语模式（秒回并自动朗读）：打字回车或点上方开麦…', '✨ Voice Mode (fast chat + TTS): type or tap talk…')
    : (secImages.length > 0
        ? bi('已放 ' + secImages.length + ' 张图，按回车发送或补充说明…', `${secImages.length} image(s) attached. Enter to send…`)
        : (activeTarget === 'auto'
            ? bi(`向${chiefShortName(view)}发话或下达任务（同步左侧当前对话）…`, `Ask ${chiefShortName(view)} or assign a task (synced with active chat)…`)
            : activeTarget === 'all'
              ? bi('给所有人发消息（', 'Message everyone (') + modeObj.label + ')…'
              : (bi('给 @', 'To @') + shortAgentName(activePeer ? activePeer.name : activeTarget, true) + ' ' + modeObj.label + '…')))

  return h(
    'div',
    {
      ref: barRef,
      className: 'dnb-sec-bar',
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
    view.secLatestReply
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
              view.secLatestReply.memoryRecall && view.secLatestReply.memoryRecall.count
                ? h('div', { style: { marginTop: 5, fontSize: 10.5, color: 'var(--dnb-text-3)' } },
                    `🧠 ${bi(`已参考 ${view.secLatestReply.memoryRecall.count} 条外部记忆`, `Referenced ${view.secLatestReply.memoryRecall.count} external memor${view.secLatestReply.memoryRecall.count > 1 ? 'ies' : 'y'}`)}${view.secLatestReply.memoryRecall.provider ? ` (${view.secLatestReply.memoryRecall.provider})` : ''}${view.secLatestReply.moodBadge && view.secLatestReply.moodBadge.text ? ` · ${view.secLatestReply.moodBadge.glyph || '💫'} ${view.secLatestReply.moodBadge.text}` : ''}`)
                : (view.secLatestReply.moodBadge && view.secLatestReply.moodBadge.text
                    ? h('div', { style: { marginTop: 5, fontSize: 10.5, color: 'var(--dnb-text-3)' } },
                        `${view.secLatestReply.moodBadge.glyph || '💫'} ${view.secLatestReply.moodBadge.text}`)
                    : null),
              Array.isArray(view.secLatestReply.actions) && view.secLatestReply.actions.length
                ? h(
                    'div',
                    { style: { display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 5 } },
                    view.secLatestReply.actions.map((actStr, idx) =>
                      h('span', { key: idx, className: 'dnb-tag', style: { color: 'var(--dnb-accent)', fontSize: 10.5 } }, actStr)),
                  )
                : null,
            ),
            h('button', {
              className: 'dnb-icon-btn',
              style: { width: 20, height: 20, flexShrink: 0 },
              onClick: () => patch({ secLatestReply: null }),
            }, h(Icon, { name: 'x', size: 12 })),
          ),
        )
      : null,

    // Active Tactical Mode Strip (shows urgent modes only: intervention, safety off, circuit broken)
    showUrgentStrip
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
            ? h('button', {
                type: 'button',
                className: 'dnb-tac-chip',
                'data-tone': 'accent',
                title: '当前处于托管模式，点击右侧急停可随时刹停',
                onClick: () => patch({ settingsOpen: false }),
              }, h(Icon, { name: 'bolt', size: 11 }), '🤖 托管中')
            : null,
          !effectiveSafetyOn
            ? h('button', {
                type: 'button',
                className: 'dnb-tac-chip',
                'data-tone': 'red',
                onClick: () => patch({ tacticalMenuOpen: !view.tacticalMenuOpen }),
                title: '安全拦截当前已关闭，点开控制面板可一键开启',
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
                title: '马上打断托管与强介入推进，当前任务计划会保留',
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
            style: { position: 'fixed', inset: 0, zIndex: 68 },
            onClick: () => patch({ secPermMenuOpen: false }),
          }),
          h(
            'div',
            { className: 'dnb-menu dnb-perm-pop' },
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
                mismatchTip = '提示：当前处于 L0 纯只读档，托管或强介入只会在面板给建议，不会改看板或催促主对话（理档案选 L1，自动推进选 L2/L3）。'
              } else if (permMode === 'assistant' && (tm.autoCompact || tm.smartCompact)) {
                mismatchTip = '提示：当前处于 L1 助手档，不会主动触发主对话自动压缩（如需自动/智选压缩，请切至 L2 或 L3）。'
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

    // Unified Blocker Queue Strip (circuit break, pending approval, elevation, blocked tasks)
    h(ChiefBlockerBar, { view, board: board || store.board }),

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

    // Compact Target, Permission & Posture Strip (Targets expand on demand)
    (() => {
      const hasRunningSubagent = targetChips.some(p => p.key !== 'lead' && p.status === 'running')
      const showTargetChips = composerFocused || activeTarget !== 'auto' || hasRunningSubagent || String(view.secInput || '').includes('@')
      return h(
        'div',
        { className: 'dnb-sec-targets' },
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
          const smartActive = Boolean(isSmartCompact)
          const quotaActive = Boolean(!isSmartCompact && tm.autoCompact)
          const smartWaitingTier = smartActive && (permMode === 'advisor' || permMode === 'assistant')
          const smartMeta = COMPACT_MODES_META.smart
          const quotaMeta = COMPACT_MODES_META.threshold
          const smartStatusTip = smartActive
            ? (smartWaitingTier
                ? bi('当前状态：已开启偏好，但因当前为 L0/L1，切至 L2/L3 后才会自动触发。', 'Status: enabled (waiting for L2/L3 permission tier).')
                : bi('当前状态：已开启，正在活跃期按任务收口时机自动先存档再压缩。点击可关闭。', 'Status: ON. Will archive & compact on phase wrap-up. Click to turn off.'))
            : (quotaActive
                ? bi(`当前使用的是「📏 定额自动压缩（${thresholdMode === 'tokens' ? thresholdInputVal : `${pct}%`}）」。点击一键切至「✦ 智选压缩」。`, 'Currently using Quota Auto-Compact. Click to switch to Smart Compact.')
                : bi('当前状态：未开启。点击一键开启，也可在「+ 控制面板」切换定额压缩或裁剪冷缓存。', 'Status: OFF. Click to enable Smart Compact.'))
          return h(
            React.Fragment,
            null,
            h('button', {
              type: 'button',
              className: 'dnb-sec-chip',
              'data-cui-quick-smart-compact': '1',
              'data-active': smartActive ? '1' : '0',
              'data-cui-tip-title': bi(smartMeta.tipTitleZh, smartMeta.tipTitleEn),
              'data-cui-tip-meta': bi(smartMeta.tipMetaZh, smartMeta.tipMetaEn),
              'data-cui-tip': `${bi(smartMeta.tipZh, smartMeta.tipEn)} ${smartStatusTip}`,
              onClick: () => toggleTacticalField('smartCompact', !smartActive),
            },
              h('span', {
                style: {
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  flexShrink: 0,
                  background: smartActive
                    ? (smartWaitingTier ? 'var(--dnb-amber)' : 'var(--dnb-sage, #63d1b0)')
                    : 'var(--dnb-text-3)',
                },
              }),
              bi(smartMeta.labelZh, smartMeta.labelEn),
              smartWaitingTier ? h('span', { style: { fontSize: 9.5, color: 'var(--dnb-amber)', marginLeft: 1 } }, bi('·待L2', '·L2+')) : null,
            ),
            quotaActive
              ? h('button', {
                  type: 'button',
                  className: 'dnb-sec-chip',
                  'data-cui-quick-threshold-compact': '1',
                  'data-active': '1',
                  'data-cui-tip-title': bi(quotaMeta.tipTitleZh, quotaMeta.tipTitleEn),
                  'data-cui-tip-meta': bi(quotaMeta.tipMetaZh, quotaMeta.tipMetaEn),
                  'data-cui-tip': `${bi(quotaMeta.tipZh, quotaMeta.tipEn)} ${bi('点击打开控制面板调整阈值，或点左侧「✦ 智选压缩」改按任务收口触发。', 'Click to adjust quota or switch to Smart Compact.')}`,
                  onClick: () => patch({ tacticalMenuOpen: true, secPermMenuOpen: false, secModelMenuOpen: false, secPaceMenuOpen: false }),
                }, bi(`📏 定额 ${thresholdMode === 'tokens' ? thresholdInputVal : `${pct}%`}`, `📏 ${thresholdMode === 'tokens' ? thresholdInputVal : `${pct}%`}`))
              : null,
          )
        })(),
        showTargetChips
          ? h(
              React.Fragment,
              null,
              h('button', {
                className: 'dnb-sec-chip',
                'data-active': activeTarget === 'auto' ? '1' : '0',
                title: bi(`发给${chiefDisplayName(view)}处理：它会自动查进度、协调子代理或转达消息`, `Send to ${chiefDisplayName(view)} to check progress, coordinate subagents, or pass messages`),
                onClick: () => patch({ secTarget: 'auto' }),
              }, h(Icon, { name: 'sparkles', size: 10.5 }), `${bi('找', '')}${chiefShortName(view)}`),
              targetChips.map(p =>
                h('button', {
                  key: p.key,
                  className: 'dnb-sec-chip',
                  'data-active': activeTarget === p.key ? '1' : '0',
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
                    className: 'dnb-sec-chip',
                    'data-active': activeTarget === 'all' ? '1' : '0',
                    onClick: () => patch({ secTarget: activeTarget === 'all' ? 'auto' : 'all' }),
                  }, '@全体')
                : null,
              activeTarget !== 'auto'
                ? h('button', {
                    className: 'dnb-sec-chip',
                    style: { marginLeft: 'auto', color: 'var(--dnb-text-2)', borderColor: 'var(--dnb-border-strong)' },
                    title: modeObj.hint + '（点这里切换）',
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
                  h('div', { style: { fontWeight: 600, fontSize: 11.5 } },
                    view.voiceHandsFreeStandby
                      ? bi('语音免提静默待命中（喊名字即可继续）', 'Hands-Free Standby (Say Chief name to resume)')
                      : bi('语音面聊模式已收起（极速口语 · 自动朗读）', 'Voice Mode Minimized (Fast Chat + TTS)')),
                  h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)' } },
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
                }, bi('✨ 展开模糊舞台', '✨ Stage')),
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
              fontSize: 10.5,
              background: 'rgba(56, 189, 248, 0.08)',
              border: '1px solid rgba(56, 189, 248, 0.24)',
              color: 'var(--dnb-text-2)',
            },
          },
          h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
            bi(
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
                title: bi('取消引用任务 (Esc)', 'Clear quoted task (Esc)'),
                onClick: () => clearQuotedTask(),
              }, h(Icon, { name: 'x', size: 11 })),
            ),
          )
        })()
      : null,

    // DS-Bot Style Rounded Pill Input + Centered `+` Tactical Button + Attach Image + Voice Input + Voice Mode + Up-Arrow Send Button
    h(
      'div',
      {
        className: 'dnb-sec-shell',
        'data-voice-mode': view.voiceModeActive ? '1' : '0',
      },
      h('button', {
        type: 'button',
        className: 'dnb-plus-btn',
        'data-active': (view.tacticalMenuOpen || activeChipsCount > 0) ? '1' : '0',
        'data-danger': tm.intervention ? '1' : '0',
        title: '打开控制面板：可一键开关安全拦截、强介入、自动压缩和思考深度',
        onClick: () => patch({ tacticalMenuOpen: !view.tacticalMenuOpen, secPermMenuOpen: false, secModelMenuOpen: false, secPaceMenuOpen: false }),
      }, h(Icon, { name: view.tacticalMenuOpen ? 'x' : 'plus', size: 14, style: { display: 'block', verticalAlign: 0 } })),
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
      h('input', {
        ref: el => { runtimeRefs.secInputEl = el },
        className: 'dnb-sec-input',
        placeholder: view.secBusy ? bi(`${chiefShortName(view)}正在处理…`, `${chiefShortName(view)} is thinking…`) : placeholder,
        disabled: view.secBusy,
        value: view.secInput || '',
        onFocus: () => setComposerFocused(true),
        onBlur: () => setTimeout(() => setComposerFocused(false), 180),
        onChange: e => patch({ secInput: e.target.value }),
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
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            void submitCurrentComposer()
          }
        },
      }),
      h(
        'div',
        { className: 'cui-voice-hub-wrap', onClick: e => e.stopPropagation() },
        h('button', {
          type: 'button',
          className: 'dnb-voice-btn',
          'data-cui-voice-hub': '1',
          disabled: Boolean(view.secBusy) || view.voiceRecState === 'transcribing',
          'data-active': (view.voiceModeActive || view.voiceWakeEnabled) ? '1' : '0',
          'data-recording': view.voiceRecState === 'recording' ? '1' : '0',
          'data-wake': view.voiceWakeListening ? '1' : '0',
          title: view.voiceRecState === 'recording'
            ? bi('点击完成录音', 'Click to finish recording')
            : (view.voiceModeActive
                ? bi('语音模式运行中（点击查看语音选项或退出）', 'Voice Mode ON (click for options or exit)')
                : bi('语音功能（听写 / 叫名唤醒 / 语音舞台 Alt+V）', 'Voice Hub (Dictate / Wake Word / Voice Stage Alt+V)')),
          onClick: () => {
            if (view.voiceRecState === 'recording') {
              void triggerVoiceAction(view.voiceRecPurpose || 'dictation')
              return
            }
            setVoiceMenuOpen(v => !v)
          },
        }, h(Icon, { name: view.voiceModeActive ? 'voiceSpark' : (view.voiceWakeEnabled ? 'waves' : 'mic'), size: 15 })),
        voiceMenuOpen
          ? h(
              'div',
              { className: 'cui-voice-menu' },
              h('button', {
                type: 'button',
                className: 'dnb-more-item',
                onClick: () => {
                  setVoiceMenuOpen(false)
                  void triggerVoiceAction('dictation')
                },
              }, h('span', null, bi('🎙️ 语音输入（转文字入框）', '🎙️ Dictate into composer'))),
              h('button', {
                type: 'button',
                className: 'dnb-more-item',
                'data-active': view.voiceWakeEnabled ? '1' : '0',
                onClick: () => {
                  setVoiceMenuOpen(false)
                  void toggleWakeWord()
                },
              }, h('span', null, view.voiceWakeEnabled ? bi('〰 关闭叫名唤醒', '〰 Disable Wake Word') : bi(`〰 开启叫名唤醒（喊「${chiefShortName(view)}」）`, `〰 Enable Wake Word ("${chiefShortName(view)}")`))),
              h('button', {
                type: 'button',
                className: 'dnb-more-item',
                'data-active': view.voiceModeActive ? '1' : '0',
                onClick: () => {
                  setVoiceMenuOpen(false)
                  void toggleVoiceMode()
                },
              }, h('span', null, view.voiceModeActive ? bi('✨ 退出语音舞台 (Alt+V)', '✨ Exit Voice Stage (Alt+V)') : bi('✨ 开启语音舞台 (Alt+V)', '✨ Open Voice Stage (Alt+V)'))),
            )
          : null,
      ),
      h('button', {
        type: 'button',
        className: 'dnb-sec-send',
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
