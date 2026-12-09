/**
 * src/client/v3/voice-stage.js — V3 四套独立视觉架构语音对话舞台与独立「语音手记箱」
 *
 * 【设计对齐】
 *   - 保留 `ChiefVoiceModeStage` 导出名及 `.dnb-voice-stage` / `.dnb-voice-orb` /
 *     `.dnb-voice-inbox-card` / `.dnb-voice-inbox-row` 等既有测试钩子；
 *   - 根据 `themeId` (`slate` | `linen` | `glass` | `prism`) 呈现 4 套差异化结构与光影语言；
 *   - 独立收纳「语音手记箱」：语音口述不再混入「资料」页签，在此一处暂存并经梦境整理
 *     自动分拣入「助手记忆」或「经验与档案柜」。
 */

import { React, h } from '../react-runtime.js'
import { bi, chiefDisplayName, chiefShortName } from '../i18n.js'
import { patch, store, runtimeRefs } from '../store.js'
import {
  submitChiefBar,
  fetchVoiceInboxApi,
  deleteVoiceInboxApi,
  dreamDigestVoiceInboxApi,
  loadArchives,
} from '../api.js'
import { speakChiefText, stopChiefSpeech } from '../tts.js'
import { Icon } from '../components/common.js'
import { CUI_DEFAULT_THEME, cuiNormalizeThemeId } from './themes.js'

function cuiVoiceStateCode(stageState, isStandby = false) {
  if (stageState === 'recording') return 'REC'
  if (stageState === 'thinking') return 'PROC'
  if (stageState === 'speaking') return 'SPEAK'
  if (isStandby) return 'STANDBY'
  return 'READY'
}

export function ChiefVoiceModeStage({ view, themeId = CUI_DEFAULT_THEME }) {
  const activeTheme = cuiNormalizeThemeId(themeId)
  const isOpen = Boolean(view && view.voiceModeActive && !view.voiceStageMinimized)
  const [inboxOpen, setInboxOpen] = React.useState(false)
  const [inboxScope, setInboxScope] = React.useState('session')
  const [inboxBusy, setInboxBusy] = React.useState(false)
  const [showDirPath, setShowDirPath] = React.useState(false)

  React.useEffect(() => {
    if (!isOpen) return undefined
    void fetchVoiceInboxApi(40, inboxScope)
    return undefined
  }, [isOpen, view.sessionId, inboxScope])

  if (!isOpen) return null

  const isRecording = view.voiceRecState === 'recording'
  const isThinking = view.voiceRecState === 'transcribing' || Boolean(view.secBusy)
  const ttsPlayer = view.ttsPlayer || {}
  const isSpeaking = ttsPlayer.status === 'playing' || ttsPlayer.status === 'loading'
  const stageState = isRecording
    ? 'recording'
    : (isThinking ? 'thinking' : (isSpeaking ? 'speaking' : 'idle'))

  const secElapsed = Math.max(0, Math.round((Number(view.voiceRecElapsedMs) || 0) / 1000))
  const lv = isRecording ? Math.min(1, Math.max(0, Number(view.voiceRecLevel) || 0)) : 0
  const rawCaption = view.voiceInterimText
    || (view.secLatestReply && view.secLatestReply.text ? view.secLatestReply.text : '')
  const captionText = String(rawCaption || '')
    .replace(/^\s*[-•]\s*【[^】]+】\s*/gm, '')
    .trim()

  const isHandsFree = Boolean(view.voiceHandsFree)
  const isStandby = stageState === 'idle' && Boolean(
    view.voiceHandsFreeStandby || (view.voiceWakeEnabled && view.voiceWakeListening),
  )
  const vadHeard = Boolean(view.voiceVadHeardSpeech)
  const handoffDraft = typeof view.voiceHandoffDraft === 'string' ? view.voiceHandoffDraft.trim() : ''
  const wakeHint = (() => {
    const shortN = chiefShortName(view)
    return shortN && shortN !== '助手' ? `${shortN} / 助手` : '助手'
  })()

  const statusTitle = stageState === 'recording'
    ? bi(`正在聆听 · ${secElapsed}s`, `Listening · ${secElapsed}s`)
    : (stageState === 'thinking'
        ? (view.voiceRecState === 'transcribing'
            ? bi('正在转写语音手记…', 'Transcribing voice note…')
            : bi(`${chiefDisplayName(view)} 正在组织口语回复…`, `${chiefDisplayName(view)} is replying…`))
        : (stageState === 'speaking'
            ? bi(`${chiefDisplayName(view)} 正在语音回答…`, `${chiefDisplayName(view)} is speaking…`)
            : (isStandby
                ? bi('静默待命中 · 喊名字随时继续', 'Standby · Say Chief Name to Resume')
                : bi(`与 ${chiefDisplayName(view)} 语音面聊中`, `Voice Chat with ${chiefDisplayName(view)}`))))

  const vData = view.voiceInboxData || {}
  const vPending = Array.isArray(vData.pending) ? vData.pending : []
  const vSessionPendingCount = Number(vData.sessionPendingCount ?? vData.pendingCount ?? vPending.length ?? 0)
  const vAllPendingCount = Number(vData.allPendingCount ?? vSessionPendingCount)
  const vOtherPendingCount = Math.max(0, vAllPendingCount - vSessionPendingCount)
  const vPendingCount = inboxScope === 'all' ? vAllPendingCount : vSessionPendingCount
  const vProcessedCount = Number(
    inboxScope === 'all'
      ? (vData.allProcessedCount ?? vData.processedCount ?? 0)
      : (vData.sessionProcessedCount ?? vData.processedCount ?? 0),
  )

  const statusSub = stageState === 'recording'
    ? (isHandsFree
        ? (vadHeard
            ? bi('已听见声音 · 说完停顿约 1.3 秒自动发送', 'Speech detected · pauses auto-send')
            : bi('免提倾听中 · 请直接开口说话（停顿自动发送）', 'Hands-free listening · speak naturally'))
        : bi('轻触光球结束录音并发送（极速口语 · 秒回不写长文）', 'Tap the orb to send your voice note'))
    : (stageState === 'thinking'
        ? bi('极速口语快答，完成后自动语音播报', 'Fast spoken reply · auto-speaks result')
        : (stageState === 'speaking'
            ? bi(isHandsFree ? '轻触光球随时插话打断 · 播完自动继续听' : '轻触光球可随时打断当前播报', 'Tap orb to interrupt speech')
            : (isStandby
                ? bi(`喊「${wakeHint}」自动唤起继续聊，或轻触光球直接开口`, `Say "${wakeHint}" anytime to resume, or tap the orb to speak`)
                : bi('轻触光球开口说话 · 口述自动暂存下方手记箱待分拣', 'Tap the orb to speak · queued in Voice Inbox'))))

  const onOrbClick = () => {
    if (stageState === 'thinking') return
    if (store.voiceHandsFreeStandby) patch({ voiceHandsFreeStandby: false })
    if (stageState === 'speaking') {
      stopChiefSpeech()
      if (isHandsFree && typeof runtimeRefs.triggerVoiceAction === 'function') {
        setTimeout(() => {
          if (store.voiceModeActive && store.voiceRecState === 'idle' && typeof runtimeRefs.triggerVoiceAction === 'function') {
            void runtimeRefs.triggerVoiceAction('voice_chat')
          }
        }, 120)
      }
      return
    }
    if (typeof runtimeRefs.triggerVoiceAction === 'function') {
      void runtimeRefs.triggerVoiceAction('voice_chat')
    }
  }

  const toggleHandsFree = () => {
    const next = !isHandsFree
    patch({ voiceHandsFree: next, voiceHandsFreeStandby: false })
    if (!next && stageState === 'recording' && typeof runtimeRefs.cancelVoiceCapture === 'function') {
      runtimeRefs.cancelVoiceCapture({ enterStandby: false })
      return
    }
    if (next && stageState === 'idle' && typeof runtimeRefs.triggerVoiceAction === 'function') {
      void runtimeRefs.triggerVoiceAction('voice_chat')
    }
  }

  const runVoiceInboxDigest = async () => {
    if (inboxBusy) return
    setInboxBusy(true)
    try {
      const res = await dreamDigestVoiceInboxApi(inboxScope)
      await Promise.all([
        fetchVoiceInboxApi(40, inboxScope),
        loadArchives(true, '', 'global'),
        ...(view.sessionId && !view.archiveUnboundSession ? [loadArchives(true, '', 'session')] : []),
      ])
      if (res && res.ok) {
        patch({
          notice: res.voiceProcessed > 0
            ? bi(`梦境分拣完成：消化 ${res.voiceProcessed} 条语音手记`, `Digested ${res.voiceProcessed} voice note(s)`)
            : bi('当前没有待整理的语音手记', 'Voice Inbox is already clean'),
        })
      }
    } finally {
      setInboxBusy(false)
    }
  }

  // Theme-specific header emblem bar
  const themeHeaderNode = activeTheme === 'linen'
    ? h(
        'div',
        { className: 'cui-vs-head cui-vs-ed-head' },
        h('span', { className: 'cui-vs-ed-kicker' },
          h('span', { className: 'cui-vs-state-dot', 'data-state': stageState, 'data-standby': isStandby ? '1' : '0' }),
          bi('口述手记 · 对谈室', 'Voice Salon')),
        h('span', { className: 'cui-vs-ed-meta' },
          isHandsFree
            ? (view.voiceHandsFreeStandby ? bi('静默待命', 'Standby') : bi('免提连麦', 'Hands-Free'))
            : bi('轻触对话', 'Tap to Talk')),
      )
    : activeTheme === 'glass'
      ? h(
          'div',
          { className: 'cui-vs-head cui-vs-glass-pill' },
          h('span', { className: 'cui-vs-glass-cube', 'data-state': stageState, 'aria-hidden': 'true' }),
          h('span', { className: 'cui-vs-glass-lbl' },
            `${chiefDisplayName(view)} · ${cuiVoiceStateCode(stageState, isStandby)}`),
          isHandsFree
            ? h('span', { className: 'cui-vs-tag' }, view.voiceHandsFreeStandby ? 'WAKE' : 'VAD')
            : null,
        )
      : activeTheme === 'prism'
        ? h(
            'div',
            { className: 'cui-vs-head cui-vs-prism-head' },
            h('span', { className: 'cui-vs-prism-dots', 'aria-hidden': 'true' },
              h('span', { style: { background: '#4C8DF6' } }),
              h('span', { style: { background: '#9B72CB' } }),
              h('span', { style: { background: '#D96570' } }),
              h('span', { style: { background: '#F2B84B' } })),
            h('span', { className: 'cui-vs-prism-title' }, 'STARLIGHT VOICE'),
            h('span', { className: 'cui-vs-prism-code' }, cuiVoiceStateCode(stageState, isStandby)),
          )
        : h(
            'div',
            { className: 'cui-vs-head cui-vs-slate-bar' },
            h('span', { className: 'cui-vs-state-dot', 'data-state': stageState, 'data-standby': isStandby ? '1' : '0' }),
            h('span', { className: 'cui-vs-slate-mono' },
              `AUDIO · ${cuiVoiceStateCode(stageState, isStandby)}${isHandsFree ? ' · VAD' : ''}`),
            (view.voiceWakeEnabled || view.voiceHandsFreeStandby)
              ? h('span', { className: 'cui-vs-tag' }, isStandby ? bi('待命中', 'WAKE') : bi('唤醒中', 'WAKE'))
              : null,
          )

  const actionsContent = h(
    React.Fragment,
    null,
    h('button', {
      type: 'button',
      className: 'dnb-voice-stage-pill-btn',
      'data-active': isHandsFree ? '1' : '0',
      onClick: toggleHandsFree,
    }, h(Icon, { name: 'waves', size: 12 }), isHandsFree
      ? (view.voiceHandsFreeStandby ? bi('免提连续：待命', 'Hands-Free: Standby') : bi('免提连续：开', 'Hands-Free: ON'))
      : bi('免提连续：关', 'Hands-Free: OFF')),
    h('button', {
      type: 'button',
      className: 'dnb-voice-stage-pill-btn',
      'data-active': view.voiceWakeEnabled ? '1' : '0',
      title: bi('开启后喊助手名字会自动回复并进入语音模式', 'Say Chief name to wake and start voice chat'),
      onClick: () => {
        if (typeof runtimeRefs.toggleWakeWord === 'function') void runtimeRefs.toggleWakeWord()
      },
    }, h(Icon, { name: 'mic', size: 12 }), view.voiceWakeEnabled ? bi('叫名唤醒：开', 'Wake Call: ON') : bi('叫名唤醒：关', 'Wake Call: OFF')),
    h('button', {
      type: 'button',
      className: 'dnb-voice-stage-pill-btn',
      'data-active': inboxOpen ? '1' : '0',
      title: bi('查看待梦境分拣的语音手记', 'Open Voice Notes Inbox'),
      onClick: () => {
        const next = !inboxOpen
        setInboxOpen(next)
        if (next) void fetchVoiceInboxApi(40, inboxScope)
      },
    },
    h(Icon, { name: 'archive', size: 12 }),
    bi('手记箱', 'Inbox'),
    vSessionPendingCount > 0 ? h('span', { className: 'cui-vs-badge' }, vSessionPendingCount > 99 ? '99+' : String(vSessionPendingCount)) : null),
    h('button', {
      type: 'button',
      className: 'dnb-voice-stage-pill-btn',
      onClick: () => patch({ voiceStageMinimized: true }),
    }, h(Icon, { name: 'eye', size: 12 }), bi('收起看内容', 'Show Panel')),
    stageState === 'speaking'
      ? h('button', {
          type: 'button',
          className: 'dnb-voice-stage-pill-btn',
          onClick: () => stopChiefSpeech(),
        }, h(Icon, { name: 'stop', size: 11.5 }), bi('停止播报', 'Stop Speech'))
      : (view.secLatestReply && view.secLatestReply.text
          ? h('button', {
              type: 'button',
              className: 'dnb-voice-stage-pill-btn',
              onClick: () => void speakChiefText(view.secLatestReply.text, {
                itemId: `voice-replay:${view.secLatestReply.at || 1}`,
                label: bi('重听回答', 'Replay'),
                style: 'full',
              }),
            }, h(Icon, { name: 'volume', size: 12 }), bi('重听上句', 'Replay'))
          : null),
    h('button', {
      type: 'button',
      className: 'dnb-voice-stage-pill-btn',
      onClick: () => {
        if (typeof runtimeRefs.exitVoiceMode === 'function') runtimeRefs.exitVoiceMode()
        else patch({ voiceModeActive: false, voiceStageMinimized: false, voiceHandsFree: false, voiceHandsFreeStandby: false, voiceHandoffDraft: '' })
      },
    }, h(Icon, { name: 'x', size: 12 }), bi('退出语音', 'Exit Voice')),
  )

  return h(
    'div',
    {
      className: 'dnb-voice-stage cui-voice-stage',
      'data-state': stageState,
      'data-standby': isStandby ? '1' : '0',
      'data-cui-theme': activeTheme,
      role: 'dialog',
      'aria-label': bi('语音面聊舞台', 'Voice Chat Stage'),
    },
    h('div', { className: 'dnb-voice-stage-glow', 'aria-hidden': true }),
    themeHeaderNode,
    h(
      'div',
      { className: 'dnb-voice-orb-wrap' },
      activeTheme === 'slate' ? h('span', { className: 'cui-vs-dial-ticks', 'aria-hidden': true }) : null,
      activeTheme === 'prism' ? h('span', { className: 'cui-vs-prism-rim', 'aria-hidden': true }) : null,
      h('span', { className: 'dnb-voice-orb-ring', 'aria-hidden': true }),
      h('span', { className: 'dnb-voice-orb-ring-2', 'aria-hidden': true }),
      h(
        'button',
        {
          type: 'button',
          className: 'dnb-voice-orb',
          disabled: stageState === 'thinking',
          style: { '--voice-lv': lv.toFixed(3) },
          title: statusSub,
          onClick: onOrbClick,
        },
        h('span', { className: 'dnb-voice-orb-halo', 'aria-hidden': true }),
        h(
          'span',
          { className: 'dnb-voice-orb-blobs', 'aria-hidden': true },
          h('span', { className: 'dnb-voice-orb-blob-a' }),
          h('span', { className: 'dnb-voice-orb-blob-b' }),
          h('span', { className: 'dnb-voice-orb-blob-c' }),
        ),
        h('span', { className: 'dnb-voice-orb-glass', 'aria-hidden': true }),
        h(
          'span',
          { className: 'dnb-voice-orb-core' },
          stageState === 'recording'
            ? h(Icon, { name: 'mic', size: 30 })
            : (stageState === 'thinking'
                ? h(Icon, { name: 'refresh', size: 28, style: { animation: 'dnb-spin 0.9s linear infinite' } })
                : (stageState === 'speaking'
                    ? h('span', { className: 'dnb-tts-wave', style: { transform: 'scale(1.85)' } }, h('span'), h('span'), h('span'))
                    : h(Icon, { name: activeTheme === 'prism' ? 'sparkles' : 'voiceSpark', size: 32 }))),
        ),
      ),
    ),
    h('div', { className: 'dnb-voice-stage-title' }, statusTitle),
    h('div', { className: 'dnb-voice-stage-sub' }, statusSub),
    isStandby && view.voiceWakeLastHeard
      ? h('div', { className: 'cui-vs-standby-heard' },
          h(Icon, { name: 'mic', size: 11 }),
          h('span', null, bi(`刚听到「${view.voiceWakeLastHeard}」`, `Heard "${view.voiceWakeLastHeard}"`)))
      : null,
    captionText
      ? h('div', { className: 'dnb-voice-caption' }, captionText)
      : null,
    handoffDraft
      ? h(
          'div',
          { className: 'dnb-voice-handoff-card' },
          h('div', { style: { display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 650, opacity: 0.9 } },
            h(Icon, { name: 'target', size: 12 }),
            bi('助手整理好的待办（需你点确认再发给主对话）：', 'Task Draft for @lead (confirm to send):')),
          h('div', { style: { fontSize: 11.5, lineHeight: 1.45, opacity: 0.95, wordBreak: 'break-word' } }, handoffDraft),
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end' } },
            h('button', {
              type: 'button',
              className: 'cui-btn',
              'data-tone': 'primary',
              disabled: Boolean(view.secBusy),
              onClick: () => {
                const msg = handoffDraft
                patch({ voiceHandoffDraft: '', voiceStageMinimized: true })
                void submitChiefBar(msg, '', { voiceChat: false })
              },
            }, h(Icon, { name: 'send', size: 11 }), bi('确认发给 @主对话', 'Send to @lead')),
            h('button', {
              type: 'button',
              className: 'cui-btn',
              onClick: () => patch({ voiceHandoffDraft: '' }),
            }, bi('忽略', 'Dismiss')),
          ),
        )
      : null,
    inboxOpen
      ? h(
          'div',
          { className: 'dnb-voice-inbox-card cui-voice-inbox-panel', 'data-cui-theme': activeTheme },
          h(
            'div',
            { className: 'cui-vs-inbox-head' },
            h(
              'div',
              { className: 'cui-vs-inbox-meta' },
              h(Icon, { name: 'mic', size: 12 }),
              h('span', { style: { fontWeight: 600 } }, bi('语音手记收件箱', 'Voice Inbox')),
              h('span', { className: 'cui-vs-inbox-cnt' },
                inboxScope === 'all'
                  ? bi(`全部待整理 ${vPendingCount} · 已分拣 ${vProcessedCount}`, `${vPendingCount} pending all · ${vProcessedCount} sorted`)
                  : bi(`本对话待整理 ${vSessionPendingCount} · 已分拣 ${vProcessedCount}`, `${vSessionPendingCount} pending here · ${vProcessedCount} sorted`)),
            ),
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' } },
              h(
                'div',
                { 'data-cui-voice-inbox-scope': '1', style: { display: 'inline-flex', borderRadius: 7, overflow: 'hidden', border: '1px solid var(--cui-border, rgba(148,163,184,0.28))' } },
                h('button', {
                  type: 'button',
                  className: 'cui-btn',
                  'data-active': inboxScope === 'session' ? '1' : '0',
                  'data-tone': inboxScope === 'session' ? 'primary' : undefined,
                  style: { border: 'none', borderRadius: 0 },
                  onClick: () => setInboxScope('session'),
                }, bi(`本对话 (${vSessionPendingCount})`, `Here (${vSessionPendingCount})`)),
                h('button', {
                  type: 'button',
                  className: 'cui-btn',
                  'data-active': inboxScope === 'all' ? '1' : '0',
                  'data-tone': inboxScope === 'all' ? 'primary' : undefined,
                  style: { border: 'none', borderRadius: 0 },
                  onClick: () => setInboxScope('all'),
                }, bi(`全部 (${vAllPendingCount})`, `All (${vAllPendingCount})`)),
              ),
              vData && vData.dir
                ? h('button', {
                    type: 'button',
                    className: 'cui-btn',
                    onClick: () => setShowDirPath(v => !v),
                  }, showDirPath ? bi('隐藏路径', 'Hide Path') : bi('目录', 'Folder'))
                : null,
              vPendingCount > 0
                ? h('button', {
                    type: 'button',
                    className: 'cui-btn',
                    'data-tone': 'primary',
                    disabled: inboxBusy,
                    onClick: () => void runVoiceInboxDigest(),
                  }, h(Icon, { name: 'sparkles', size: 11 }), inboxBusy ? bi('分拣中…', 'Sorting…') : bi('梦境分拣', 'Sort Notes'))
                : null,
              h('button', {
                type: 'button',
                className: 'cui-btn',
                onClick: () => setInboxOpen(false),
              }, '✕'),
            ),
          ),
          showDirPath && vData && vData.dir
            ? h('div', { className: 'cui-vs-inbox-dir' }, `${bi('暂存目录：', 'Dir: ')}${vData.dir}`)
            : null,
          vOtherPendingCount > 0 && inboxScope === 'session'
            ? h('div', { className: 'cui-vs-inbox-digest' },
                bi(`另有 ${vOtherPendingCount} 条旧对话遗留手记未分拣，点上方「全部 (${vAllPendingCount})」即可集中查看或一键分拣。`,
                  `${vOtherPendingCount} older note(s) live in other sessions; click "All (${vAllPendingCount})" above to view or sort them.`))
            : null,
          vData && vData.lastDigest && vData.lastDigest.processedCount > 0
            ? h('div', { className: 'cui-vs-inbox-digest' },
                bi(`上次梦境分拣：消化 ${vData.lastDigest.processedCount} 条 → ${(vData.lastDigest.targets || []).join(' · ')}`,
                  `Last Dream Roam: ${vData.lastDigest.processedCount} sorted → ${(vData.lastDigest.targets || []).join(' · ')}`))
            : null,
          h(
            'div',
            { className: 'cui-vs-inbox-list' },
            vPending.length > 0
              ? vPending.map(row =>
                  h(
                    'div',
                    { key: row.id, className: 'dnb-voice-inbox-row cui-vs-inbox-row' },
                    h(
                      'div',
                      { style: { flex: 1, minWidth: 0 } },
                      h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2, flexWrap: 'wrap' } },
                        h('span', { className: 'cui-vs-tag' },
                          row.mode === 'voice_chat' ? bi('语音面聊', 'Voice Chat') : bi('语音输入', 'Dictation')),
                        inboxScope === 'all' && row.sessionId && view.sessionId && row.sessionId !== view.sessionId
                          ? h('span', { className: 'cui-vs-tag' }, row.sessionId === 'global' ? bi('全局', 'Global') : bi('历史对话', 'Other Chat'))
                          : null,
                        row.provider ? h('span', { style: { fontSize: 10, color: 'var(--cui-faint)' } }, row.provider) : null),
                      h('div', { style: { color: 'var(--cui-text)', lineHeight: 1.45, wordBreak: 'break-word' } }, row.preview || ''),
                      row.replyPreview
                        ? h('div', { style: { fontSize: 10.5, color: 'var(--cui-muted)', marginTop: 2 } }, `↳ ${row.replyPreview}`)
                        : null,
                    ),
                    h('button', {
                      type: 'button',
                      className: 'cui-btn',
                      'data-tone': 'danger',
                      title: bi('删除此条手记', 'Delete note'),
                      onClick: () => void deleteVoiceInboxApi(row.id, inboxScope),
                    }, h(Icon, { name: 'trash', size: 11 })),
                  ))
              : h('div', { className: 'cui-vs-inbox-empty' },
                  bi('当前无待分拣手记；平时语音聊过或口述的内容会先落在此处，经梦境漫游自动归入「记忆」或「资料」。',
                    'Inbox is empty. Spoken thoughts queue here until Dream Roam sorts them into Memory or Docs.')),
          ),
        )
      : null,
    activeTheme === 'glass'
      ? h('div', { className: 'dnb-voice-stage-actions cui-vs-glass-dock' }, actionsContent)
      : h('div', { className: 'dnb-voice-stage-actions' }, actionsContent),
  )
}
