/**
 * components/Panel.js
 *
 * Root PanelInner layout, header, navigation tabs, shell slot wrappers, and ErrorBoundary-wrapped Panel.
 */

import { React, h } from '../react-runtime.js'
import {
  API,
  SIDE_ID,
  BRAND_NAME,
  EXPECTED_BACKEND_BUILD,
  STATUS_BG,
  TABS,
  DOCK_POLL_MS,
  RUN_MODE_OPTIONS,
  THINKING_EFFORT_OPTIONS,
  DEFAULT_UI_SKIN,
} from '../constants.js'
import { bi, tabLabel, runModeMeta, effortMeta, chiefDisplayName, chiefShortName } from '../i18n.js'
import {
  store,
  patch,
  subscribe,
  useStore,
  service,
  isSubagentSessionId,
  focusObjectiveInPyramid,
  selectPanel,
  rightbarExpanded,
  openChief,
  openChiefInMainPage,
  openChiefInRightbar,
  switchConversationView,
  closeChief,
  toggleChief,
  reserveCornerSpace,
  saveNavLayout,
  saveUiSkin,
  scrollWorkspaceSection,
  openThemeStudio,
  runtimeRefs,
} from '../store.js'
import {
  clampTitle,
  shortSession,
  shortModelName,
  fullModelWithChannel,
  isInternalProbeName,
  sessionIdFromUrl,
  normalizeCursorBlocked,
} from '../utils.js'
import {
  loadChiefView,
  loadChiefModels,
  updateSecConfig,
  loadArchives,
  refresh,
  adoptSession,
  fetchGithubStarStatus,
  toggleGithubStarApi,
  submitChiefBar,
} from '../api.js'
import { Style } from '../styles.js'
import { CuiStyle } from '../v3/styles.js'
import { cuiThemeFromSkin, cuiSkinFromTheme, cuiSaveTheme, CUI_THEMES } from '../v3/themes.js'
import { CuiWorkbench } from '../v3/shell.js'
import { speakChiefText, stopChiefSpeech } from '../tts.js'
import { Icon, ChiefErrorBoundary, SearchDrawer } from './common.js'
import {
  ModelPickerPopover,
  SuggestionBanner,
  InterventionConfirmModal,
  UnlimitedTurnsConfirmModal,
  AutoPilotConfirmModal,
  ArchiveRelayModal,
  DistillToGlobalModal,
  ChiefAdviceModal,
  HazardHaltModal,
  PrecipitateConfirmModal,
  PeerLinkConfirmModal,
  HandoffWarnModal,
  ChiefRiskConfirmModal,
  SafetyGuardConfirmModal,
  OperationApprovalModal,
  ElevationRequestModal,
  AuditLogModal,
  AwayPresetConfirmModal,
  CustomThemeModal,
  ThemeStudioView,
} from './modals.js'
import { TasksTab } from '../tabs/tasks.js'
import { ArchiveTab } from '../tabs/archives.js'
import { ExternalMemoryTab } from '../tabs/extmem.js'
import { BoundariesTab } from '../tabs/boundaries.js'
import { ChiefTab, ChiefComposerBar } from '../tabs/chief.js'
import { PeersTab } from '../tabs/peers.js'
import { HandoffTab } from '../tabs/plan.js'

const GITHUB_REPO_STAR_URL = 'https://github.com/gluztm/dsh-chief'
const GITHUB_STAR_STORAGE_KEY = 'dsh-chief:github-starred'

function readSavedStarState() {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(GITHUB_STAR_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function formatGithubStarCount(n) {
  const num = Number(n)
  if (!Number.isFinite(num) || num < 0) return ''
  if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'k'
  return String(Math.round(num))
}

function GithubStarButton({ ghState }) {
  const gs = ghState && typeof ghState === 'object' ? ghState : {}
  const [localStarred, setLocalStarred] = React.useState(readSavedStarState)
  const [burstKey, setBurstKey] = React.useState(0)
  const [bursting, setBursting] = React.useState(false)
  const pendingWebReturnRef = React.useRef(false)
  const countAtLeaveRef = React.useRef(null)

  const ghSynced = gs.syncedVia === 'gh' && typeof gs.starred === 'boolean'
  const starred = ghSynced ? Boolean(gs.starred) : localStarred

  React.useEffect(() => {
    const t = setTimeout(() => {
      void fetchGithubStarStatus({ checkPersonal: true })
    }, 180)
    return () => clearTimeout(t)
  }, [])

  React.useEffect(() => {
    if (!ghSynced) return
    setLocalStarred(Boolean(gs.starred))
    try {
      if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
        localStorage.setItem(GITHUB_STAR_STORAGE_KEY, gs.starred ? '1' : '0')
      }
    } catch {}
  }, [ghSynced, gs.starred])

  React.useEffect(() => {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return undefined
    const onFocus = async () => {
      if (!pendingWebReturnRef.current) return
      pendingWebReturnRef.current = false
      const prevCnt = countAtLeaveRef.current
      const res = await fetchGithubStarStatus({ checkPersonal: true, force: true })
      if (res && typeof res.starCount === 'number' && typeof prevCnt === 'number' && res.starCount > prevCnt) {
        setBurstKey(k => k + 1)
        patch({
          notice: bi('🎉 检测到仓库 Star +1，感谢你的支持！', '🎉 Star count increased — thanks for supporting dsh-chief!'),
        })
      }
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [])

  React.useEffect(() => {
    if (!burstKey) return undefined
    setBursting(true)
    const timer = setTimeout(() => setBursting(false), 720)
    return () => clearTimeout(timer)
  }, [burstKey])

  const handleStarClick = (e) => {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation()

    // Case A: Local GitHub CLI authenticated & Shift+Click when already starred -> unstar cleanly
    if (ghSynced && starred && e && e.shiftKey) {
      e.preventDefault()
      setBurstKey(k => k + 1)
      void toggleGithubStarApi({ desired: false }).then(res => {
        if (res && res.mode === 'gh_direct') {
          patch({ notice: bi('☆ 已通过本机 gh CLI 取消仓库 Star 同步', '☆ Unstarred via local GitHub CLI') })
        }
      })
      return
    }

    // Case B: Local GitHub CLI available & not yet starred -> Direct 1-click real GitHub star!
    if (gs.ghAvailable && gs.ghAuthenticated && !starred) {
      if (e && typeof e.preventDefault === 'function') e.preventDefault()
      setBurstKey(k => k + 1)
      setLocalStarred(true)
      void toggleGithubStarApi({ desired: true }).then(res => {
        if (res && res.mode === 'gh_direct') {
          try {
            if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
              localStorage.setItem(GITHUB_STAR_STORAGE_KEY, '1')
            }
          } catch {}
          patch({
            notice: bi(
              '⭐ 已通过本机 GitHub CLI 直连为 gluztm/dsh-chief 点亮 Star！',
              '⭐ Starred gluztm/dsh-chief directly via local GitHub CLI!',
            ),
          })
          return
        }
        if (res && res.mode === 'already_starred') {
          patch({ notice: bi('✨ 你的 GitHub 账号此前已点亮过本仓库～', '✨ You already starred gluztm/dsh-chief on GitHub!') })
          return
        }
        // Fallback: open GitHub repo page if CLI lacked scope or failed
        pendingWebReturnRef.current = true
        countAtLeaveRef.current = typeof gs.starCount === 'number' ? gs.starCount : null
        try {
          if (typeof window !== 'undefined' && typeof window.open === 'function') {
            window.open(GITHUB_REPO_STAR_URL, '_blank', 'noopener,noreferrer')
          }
        } catch {}
        patch({ notice: bi('已打开 GitHub 仓库页，顺手点亮 Star 支持一下～', 'Opened GitHub repo — tap Star to support us!') })
      })
      return
    }

    // Case C: Already starred (normal click) or web fallback -> open GitHub repo directly
    setBurstKey(k => k + 1)
    if (!starred) {
      setLocalStarred(true)
      try {
        if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
          localStorage.setItem(GITHUB_STAR_STORAGE_KEY, '1')
        }
      } catch {}
      pendingWebReturnRef.current = true
      countAtLeaveRef.current = typeof gs.starCount === 'number' ? gs.starCount : null
    }
    patch({
      notice: ghSynced && starred
        ? bi('✨ 已通过 GitHub CLI 同步点亮状态 · 正在前往仓库主页', '✨ Synced via gh CLI · Opening repository')
        : bi('⭐ 感谢点亮！已直达 GitHub 仓库，点亮后切回自动同步人数～', '⭐ Opened GitHub repo — count syncs when you return!'),
    })
  }

  return h(
    'a',
    {
      href: GITHUB_REPO_STAR_URL,
      target: '_blank',
      rel: 'noopener noreferrer',
      className: 'dnb-star-btn cui-star-icon-btn',
      'data-starred': starred ? '1' : '0',
      'data-burst': bursting ? '1' : '0',
      'data-synced': ghSynced ? 'gh' : 'web',
      'aria-label': bi('前往 GitHub 点赞 Star', 'Star on GitHub'),
      'data-cui-tip-title': starred
        ? bi('⭐ 已为 dsh-chief 点亮 Star', '⭐ Starred dsh-chief')
        : bi('☆ 点亮 GitHub Star', '☆ Star dsh-chief on GitHub'),
      'data-cui-tip-meta': ghSynced ? 'gh CLI' : 'GitHub',
      'data-cui-tip': ghSynced
        ? (starred
            ? bi('已通过本机 GitHub CLI 同步点亮（点击打开仓库 / Shift+点击可取消）', 'Starred via local gh CLI (click to open repo / Shift+click to unstar).')
            : bi('检测到本机已登录 gh CLI：点一下直接为 gluztm/dsh-chief 点亮真实 Star！', 'Local gh CLI ready: click to star gluztm/dsh-chief directly!'))
        : (starred
            ? bi('感谢你的支持！（点击前往 GitHub 仓库）', 'Thanks for the Star! Click to visit GitHub repo.')
            : bi('觉得顺手的话点一下去 GitHub 亮颗星支持一下～', 'Click to light up this star and support gluztm/dsh-chief on GitHub.')),
      onClick: handleStarClick,
    },
    bursting && burstKey > 0
      ? h(
          React.Fragment,
          { key: 'burst-' + burstKey },
          h('span', { className: 'dnb-star-ring', 'aria-hidden': true }),
          [0, 60, 120, 180, 240, 300].map(ang =>
            h('span', {
              key: ang,
              className: 'dnb-star-spark',
              'aria-hidden': true,
              style: { '--ang': ang + 'deg' },
            })),
        )
      : null,
    h(
      'span',
      { className: 'dnb-star-svg', key: 'icon-' + burstKey },
      h(Icon, { name: 'star', size: 13, filled: starred }),
    ),
  )
}

function ChiefWorkStageOverlay({ fx }) {
  const fxKey = fx && fx.label ? String(fx.token || fx.id || (fx.tone || 'neon') + ':' + String(fx.label)) : ''
  const [dismissedKey, setDismissedKey] = React.useState('')
  React.useEffect(() => {
    if (!fxKey && dismissedKey) setDismissedKey('')
  }, [fxKey, dismissedKey])
  if (!fxKey) return null
  const stageDismissed = dismissedKey === fxKey
  const tone = fx.tone || 'neon'
  const chars = Array.from(String(fx.label))
  return h(
    React.Fragment,
    null,
    h('div', {
      className: 'dnb-chief-fx-border',
      'data-tone': tone,
      'data-dismissed': stageDismissed ? '1' : '0',
      'aria-hidden': true,
    }),
    !stageDismissed
      ? h(
          'div',
          {
            className: 'dnb-chief-fx-stage',
            'data-tone': tone,
            role: 'status',
            'aria-live': 'polite',
            title: '点任意处收起遮罩继续操作（外框亮着说明后台还在跑）',
            onClick: e => {
              e.stopPropagation()
              setDismissedKey(fxKey)
            },
          },
          h(
            'div',
            { className: 'dnb-chief-fx-pill' },
            h('span', { className: 'dnb-chief-fx-ring', 'aria-hidden': true }),
            h(
              'div',
              { className: 'dnb-chief-fx-text' },
              chars.map((ch, idx) =>
                h(
                  'span',
                  {
                    key: idx,
                    className: 'dnb-wave-char',
                    style: { '--char-i': idx },
                  },
                  ch === ' ' ? '\u00A0' : ch,
                ),
              ),
            ),
          ),
          h(
            'div',
            { className: 'dnb-chief-fx-hint' },
            bi('点任意处收起遮罩，外框亮着说明后台还在跑', 'Click anywhere to hide overlay. Glowing border means still working.'),
          ),
        )
      : null,
  )
}

function ChiefVoiceModeStage({ view }) {
  if (!view || !view.voiceModeActive || view.voiceStageMinimized) return null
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

  const statusTitle = stageState === 'recording'
    ? bi(`正在聆听 · ${secElapsed}s`, `Listening · ${secElapsed}s`)
    : (stageState === 'thinking'
        ? (view.voiceRecState === 'transcribing'
            ? bi('正在转写语音手记…', 'Transcribing voice note…')
            : bi(`${chiefDisplayName(view)} 正在组织口语回复…`, `${chiefDisplayName(view)} is replying…`))
        : (stageState === 'speaking'
            ? bi(`${chiefDisplayName(view)} 正在语音回答…`, `${chiefDisplayName(view)} is speaking…`)
            : bi(`与 ${chiefDisplayName(view)} 语音面聊中`, `Voice Chat with ${chiefDisplayName(view)}`)))

  const isHandsFree = Boolean(view.voiceHandsFree)
  const vadHeard = Boolean(view.voiceVadHeardSpeech)
  const handoffDraft = typeof view.voiceHandoffDraft === 'string' ? view.voiceHandoffDraft.trim() : ''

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
            : bi('轻触光球开口说话 · 语音自动存入手记待梦境整理', 'Tap the orb to speak · queued for Dream Roam')))

  const onOrbClick = () => {
    if (stageState === 'thinking') return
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
    patch({ voiceHandsFree: next })
    if (next && stageState === 'idle' && typeof runtimeRefs.triggerVoiceAction === 'function') {
      void runtimeRefs.triggerVoiceAction('voice_chat')
    }
  }

  return h(
    'div',
    {
      className: 'dnb-voice-stage',
      'data-state': stageState,
      role: 'dialog',
      'aria-label': bi('语音面聊舞台', 'Voice Chat Stage'),
    },
    h('div', { className: 'dnb-voice-stage-glow', 'aria-hidden': true }),
    h(
      'div',
      { className: 'dnb-voice-orb-wrap' },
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
                    : h(Icon, { name: 'voiceSpark', size: 32 }))),
        ),
      ),
    ),
    h('div', { className: 'dnb-voice-stage-title' }, statusTitle),
    h('div', { className: 'dnb-voice-stage-sub' }, statusSub),
    captionText
      ? h('div', { className: 'dnb-voice-caption' }, captionText)
      : null,
    handoffDraft
      ? h(
          'div',
          { className: 'dnb-voice-handoff-card' },
          h('div', { style: { fontSize: 11, fontWeight: 650, opacity: 0.9 } },
            bi('🎯 参谋长整理好的待办（需你点确认再发给主对话）：', '🎯 Task Draft for @lead (confirm to send):')),
          h('div', { style: { fontSize: 11.5, lineHeight: 1.45, opacity: 0.95, wordBreak: 'break-word' } }, handoffDraft),
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end' } },
            h('button', {
              type: 'button',
              className: 'dnb-mini-btn',
              'data-tone': 'accent',
              disabled: Boolean(view.secBusy),
              onClick: () => {
                const msg = handoffDraft
                patch({ voiceHandoffDraft: '', voiceStageMinimized: true })
                void submitChiefBar(msg, '', { voiceChat: false })
              },
            }, bi('📨 确认发给 @主对话', '📨 Send to @lead')),
            h('button', {
              type: 'button',
              className: 'dnb-mini-btn',
              onClick: () => patch({ voiceHandoffDraft: '' }),
            }, bi('忽略', 'Dismiss')),
          ),
        )
      : null,
    h(
      'div',
      { className: 'dnb-voice-stage-actions' },
      h('button', {
        type: 'button',
        className: 'dnb-voice-stage-pill-btn',
        'data-active': isHandsFree ? '1' : '0',
        onClick: toggleHandsFree,
      }, h(Icon, { name: 'waves', size: 12 }), isHandsFree ? bi('免提连续：开', 'Hands-Free: ON') : bi('免提连续：关', 'Hands-Free: OFF')),
      h('button', {
        type: 'button',
        className: 'dnb-voice-stage-pill-btn',
        'data-active': view.voiceWakeEnabled ? '1' : '0',
        title: bi('开启后喊参谋长名字会自动回复并进入语音模式', 'Say Chief name to wake and start voice chat'),
        onClick: () => {
          if (typeof runtimeRefs.toggleWakeWord === 'function') void runtimeRefs.toggleWakeWord()
        },
      }, h(Icon, { name: 'mic', size: 12 }), view.voiceWakeEnabled ? bi('叫名唤醒：开', 'Wake Call: ON') : bi('叫名唤醒：关', 'Wake Call: OFF')),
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
          else patch({ voiceModeActive: false, voiceStageMinimized: false, voiceHandsFree: false, voiceHandoffDraft: '' })
        },
      }, h(Icon, { name: 'x', size: 12 }), bi('退出语音', 'Exit Voice')),
    ),
  )
}

function PanelInner(props) {
  const view = useStore()
  const [composerExpanded, setComposerExpanded] = React.useState(false)
  const isPage = !!(props && props.variant === 'main')
  const isDock = !!(props && props.variant === 'dock')
  const inConvView = !!(props && props.inConversationView)
  const selfRef = React.useRef(null)

  const secBarRef = React.useRef(null)
  const activeSkin = (view && view.uiSkin) || DEFAULT_UI_SKIN
  const v3Theme = cuiThemeFromSkin(activeSkin)

  React.useEffect(() => {
    if (['classic', 'glass', 'editorial', 'botanical', 'starlight'].includes(activeSkin)) {
      cuiSaveTheme(cuiThemeFromSkin(activeSkin))
    }
  }, [activeSkin])

  const selectV3Theme = nextId => {
    cuiSaveTheme(nextId)
    const skinKey = cuiSkinFromTheme(nextId)
    saveUiSkin(skinKey)
    const spec = CUI_THEMES[nextId]
    if (spec) patch({ notice: bi(`已切换：${spec.nameZh}`, `Theme: ${spec.nameEn}`) })
  }

  React.useEffect(() => {
    setComposerExpanded(false)
  }, [view && view.tab, view && view.settingsOpen, view && view.themeOpen])

  React.useEffect(() => {
    try {
      if (typeof document !== 'undefined') {
        if (document.documentElement) document.documentElement.setAttribute('data-dnb-skin', activeSkin)
        if (document.body) document.body.setAttribute('data-dnb-skin', activeSkin)
      }
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        window.dispatchEvent(new CustomEvent('dnb-skin-change', { detail: { skin: activeSkin } }))
      }
    } catch {}
  }, [activeSkin])

  React.useEffect(() => {
    if (!isDock && !isPage && !view.open) return undefined
    const onShortcut = e => {
      if (e && e.altKey && !e.ctrlKey && !e.metaKey && String(e.key || '').toLowerCase() === 'v') {
        e.preventDefault()
        if (typeof runtimeRefs.toggleVoiceMode === 'function') {
          void runtimeRefs.toggleVoiceMode()
        } else {
          patch({ voiceModeActive: !store.voiceModeActive, voiceStageMinimized: false })
        }
      }
    }
    document.addEventListener('keydown', onShortcut)
    return () => document.removeEventListener('keydown', onShortcut)
  }, [isDock, isPage, view.open])

  React.useEffect(() => {
    const host = isDock || isPage || view.open ? selfRef.current : null
    if (!host) return undefined
    const measure = () => {
      try {
        host.style.removeProperty('--dnb-safe-top')
        host.style.removeProperty('--dnb-safe-bottom')
        const reserve = reserveCornerSpace(host, secBarRef.current)
        const key = String(reserve.right || 0)
        if (key === host.dataset.dnbReserve) return
        host.dataset.dnbReserve = key
        host.style.setProperty('--dnb-safe-right', (reserve.right || 0) + 'px')
      } catch {}
    }
    const timer = setInterval(measure, 3500)
    const first = setTimeout(measure, 450)
    return () => {
      clearInterval(timer)
      clearTimeout(first)
    }
  }, [view.open, isDock, isPage])

  if (!isPage && !isDock && !view.open) return null

  const board = view.board
  const tasks = (board && Array.isArray(board.tasks)) ? board.tasks : []
  const openCount = tasks.filter(t => t && t.status !== 'done').length
  const meta = view.chiefMeta || {}
  const subagentChildrenCount = Array.isArray(view.subagents)
    ? view.subagents.filter(a => (
        a
        && a.name
        && a.name !== 'lead'
        && (view.showInternalProbes || a.status === 'running' || !isInternalProbeName(a.name))
      )).length
    : 0
  const peersBadge = subagentChildrenCount + (meta.linkedPeersCount || 0)
  const secBadge = (meta.pendingSuggestions || 0)
  const archMeta = view.archiveMeta || {}
  const archiveBadge = archMeta.takenOutCount || 0
  const extMemBadge = Boolean(
    meta.externalMemory
    && meta.externalMemory.enabled
    && meta.externalMemory.memorySlot
    && meta.externalMemory.memorySlot.kind !== 'none'
    && (!meta.externalMemoryStatus || meta.externalMemoryStatus.policy !== 'disabled'),
  )
  const extMemDegraded = Boolean(meta.externalMemoryStatus && meta.externalMemoryStatus.memory && meta.externalMemoryStatus.memory.degraded)
  const panelWorking = Boolean(
    meta.sessionEnabled !== false
    && (
      view.chiefWorkFx
      || (meta && meta.activeWork)
      || view.secBusy
      || view.secRegenerating
      || (Array.isArray(view.subagents) && view.subagents.some(a => a && a.status === 'running'))
    ),
  )

  const chiefTitleLabel = chiefDisplayName(view)

  return h(
    React.Fragment,
    null,
    h(Style, null),
    h(CuiStyle, null),
    h(
      'div',
      {
        className: isDock ? 'dnb-panel dnb-main dnb-dock cui-v3-host' : isPage ? 'dnb-panel dnb-main cui-v3-host' : 'dnb-panel cui-v3-host',
        'data-dnb-skin': activeSkin,
        'data-cui-theme': v3Theme,
        'data-dnb-nav-layout': view.navLayout || 'sidebar',
        role: isPage || isDock ? 'region' : 'dialog',
        'aria-label': BRAND_NAME,
        ref: node => {
          runtimeRefs.panelEl = node
          selfRef.current = node
        },
      },
      h(CuiWorkbench, {
        view,
        board,
        isPage,
        isDock,
        inConversationView: inConvView,
        openView: props && props.openView,
        secBarRef,
        composerExpanded,
        setComposerExpanded,
        v3Theme,
        onSelectV3Theme: selectV3Theme,
        githubStarNode: h(GithubStarButton, { ghState: view.githubStarState }),
        voiceStageNode: h(ChiefVoiceModeStage, { view }),
      }),

      // Chief System Active Working Stage FX Overlay (suppressed while inline Voice Stage is open)
      h(ChiefWorkStageOverlay, {
        fx: (view.voiceModeActive && !view.voiceStageMinimized)
          ? null
          : (view.chiefWorkFx || (meta && meta.activeWork) || null),
      }),

      // Scoped Modal Overlays (Strictly bounded inside .dnb-panel)
      h(ChiefRiskConfirmModal, { view }),
      h(SafetyGuardConfirmModal, { view }),
      h(OperationApprovalModal, { view }),
      h(ElevationRequestModal, { view }),
      h(AuditLogModal, { view }),
      h(InterventionConfirmModal, { view, board }),
      h(HazardHaltModal, { view }),
      h(UnlimitedTurnsConfirmModal, { view }),
      h(AutoPilotConfirmModal, { view }),
      h(AwayPresetConfirmModal, { view }),
      h(ArchiveRelayModal, { view }),
      h(DistillToGlobalModal, { view }),
      h(ChiefAdviceModal, { view }),
      h(PrecipitateConfirmModal, { view }),
      h(PeerLinkConfirmModal, { view }),
      h(HandoffWarnModal, { view }),
      h(CustomThemeModal, { view }),

      // Floating iOS Toast
      view.notice ? h('div', { className: 'dnb-toast' }, view.notice) : null,
    ),
  )
}

export function Panel(props) {
  return h(ChiefErrorBoundary, null, h(PanelInner, props))
}

/* -------------------------------------------------- Session & Triggers */

function useIsSubagentSession(sessionId) {
  const [isSub, setIsSub] = React.useState(isSubagentSessionId(sessionId))
  React.useEffect(() => {
    const check = () => {
      const next = isSubagentSessionId(sessionId)
      setIsSub(prev => (prev === next ? prev : next))
    }
    check()
    const unsubStore = subscribe(check)
    const sessions = service('sessions')
    let unsubSessions = null
    try {
      if (sessions && sessions.list && typeof sessions.list.subscribe === 'function') {
        unsubSessions = sessions.list.subscribe(check)
      } else if (sessions && typeof sessions.subscribe === 'function') {
        unsubSessions = sessions.subscribe(check)
      }
    } catch {}
    return () => {
      unsubStore()
      if (typeof unsubSessions === 'function') {
        try { unsubSessions() } catch {}
      }
    }
  }, [sessionId])
  return isSub
}

export function SessionProbe(props) {
  const sessionId = props && props.sessionId ? String(props.sessionId) : ''
  const inputActions = props ? props.inputActions : null
  const isSubagent = useIsSubagentSession(sessionId)
  React.useEffect(() => {
    if (!sessionId || isSubagent) {
      adoptSession('header', '')
      return undefined
    }
    adoptSession('header', sessionId, inputActions)
    return () => adoptSession('header', '')
  }, [sessionId, inputActions, isSubagent])
  return null
}

function useDockShown() {
  const view = useStore()
  const [expanded, setExpanded] = React.useState(() => rightbarExpanded())
  React.useEffect(() => {
    const read = () => {
      const next = rightbarExpanded()
      setExpanded(prev => (prev === next ? prev : next))
    }
    read()
    const timer = setInterval(read, DOCK_POLL_MS)
    return () => clearInterval(timer)
  }, [])
  return !!(view.dock && expanded)
}

export function ChiefIcon(props) {
  const size = props && typeof props.size === 'number' && props.size > 0 ? props.size : 18
  const active = !!(props && props.active)
  return h(
    'svg',
    {
      width: size,
      height: size,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: active ? 2 : 1.65,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': true,
      focusable: false,
      style: { display: 'block' },
    },
    h('path', { d: 'M13 3.5H7.5A2.5 2.5 0 0 0 5 6v12a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 18v-5.5' }),
    h('path', { d: 'M8.5 10h5.5M8.5 13.5h7M8.5 17h4' }),
    h('path', { d: 'M18 3l.9 2.1L21 6l-2.1.9L18 9l-.9-2.1L15 6l2.1-.9L18 3z' }),
  )
}

function TriggerButton(props) {
  const view = useStore()
  const tasks = (view.board && Array.isArray(view.board.tasks)) ? view.board.tasks : []
  const openCount = tasks.filter(t => t && t.status !== 'done').length
  const pendingSug = (view.chiefMeta && view.chiefMeta.pendingSuggestions) || 0
  const badgeCount = openCount + pendingSug
  const dockShown = useDockShown()
  const showing = view.panel === SIDE_ID || dockShown
  const compact = !!(props && props.compact)
  return h(
    'button',
    {
      className: 'dnb-btn',
      'data-active': showing || view.open ? '1' : '0',
      title: (showing || view.open) ? (bi('收起 ', 'Collapse ') + bi(BRAND_NAME, 'DSH Chief')) : (bi('打开 ', 'Open ') + bi(BRAND_NAME, 'DSH Chief')),
      'aria-label': bi(BRAND_NAME, 'DSH Chief'),
      'aria-expanded': showing || view.open ? 'true' : 'false',
      onClick: () => {
        toggleChief()
      },
    },
    h(ChiefIcon, { size: 16, active: showing || view.open }),
    compact ? null : h('span', null, bi(BRAND_NAME, 'DSH Chief')),
    badgeCount ? h('span', { className: 'dnb-count' }, String(badgeCount)) : null,
  )
}

export function ComposerEntry(props) {
  const view = useStore()
  const sessionId = props && props.sessionId ? String(props.sessionId) : ''
  const inputActions = props ? props.inputActions : null
  const isSubagent = useIsSubagentSession(sessionId)
  React.useEffect(() => {
    if (!sessionId || isSubagent) {
      adoptSession('composer', '')
      return undefined
    }
    adoptSession('composer', sessionId, inputActions)
    return () => adoptSession('composer', '')
  }, [sessionId, inputActions, isSubagent])
  const pref = view.placementPref || {}
  if (isSubagent && pref.hideInSubagent !== false) return null
  if (pref.showComposerEntry === false) return null
  return h(React.Fragment, null, h(Style, null), h(TriggerButton, { compact: true }))
}

export function CornerTrigger() {
  const view = useStore()
  const dockShown = useDockShown()
  const urlSid = sessionIdFromUrl()
  const isSubagent = useIsSubagentSession(urlSid)
  const placement = (view.placementPref && view.placementPref.placement) || 'both'
  const showCorner = (view.placementPref && view.placementPref.showCornerTrigger) !== false
  const hideSub = (view.placementPref && view.placementPref.hideInSubagent) !== false
  const showing = view.open || view.convView || view.panel === SIDE_ID || dockShown || (placement === 'topTab' && Boolean(urlSid || view.sessionId))
  if (!showCorner || showing || (isSubagent && hideSub)) return null
  return h(
    'button',
    {
      className: 'dnb-btn',
      title: '打开 ' + BRAND_NAME,
      'aria-label': BRAND_NAME,
      onClick: () => {
        if (!urlSid && !view.sessionId) {
          if (selectPanel(SIDE_ID)) {
            setTimeout(() => {
              if (!store.panel && !store.open && !store.convView) patch({ open: true })
            }, 110)
            return
          }
          patch({ open: true })
          return
        }
        if (openChief()) return
        patch({ open: true })
      },
      style: {
        position: 'fixed',
        right: '20px',
        bottom: '20px',
        zIndex: 30,
        width: '34px',
        height: '34px',
        borderRadius: '17px',
        border: '1px solid var(--dsw-alias-border-l2, rgba(128,128,136,0.25))',
        background: 'var(--dsw-alias-bg-elevated, rgba(38,38,42,0.9))',
        backdropFilter: 'blur(12px)',
        boxShadow: '0 4px 14px rgba(0,0,0,0.2)',
        color: 'var(--dsw-alias-label-primary)',
      },
    },
    h(ChiefIcon, { size: 17 }),
  )
}

export function MainPanel() {
  React.useEffect(() => {
    patch({ panel: SIDE_ID })
    return () => {
      if (store.panel === SIDE_ID) patch({ panel: '' })
    }
  }, [])
  return h('div', { className: 'dnb-page' }, h(Panel, { variant: 'main' }))
}

export function ConversationChiefView(props) {
  const view = useStore()
  const sessionId = props && props.sessionId ? String(props.sessionId) : ''
  const inputActions = props ? props.inputActions : null
  const openView = props && typeof props.openView === 'function' ? props.openView : null
  const isSubagent = useIsSubagentSession(sessionId)
  const [allowSubPreview, setAllowSubPreview] = React.useState(false)

  React.useEffect(() => {
    runtimeRefs.convViewOpenView = openView
    patch({ convView: true })
    return () => {
      if (runtimeRefs.convViewOpenView === openView) runtimeRefs.convViewOpenView = null
      if (store.convView) patch({ convView: false })
    }
  }, [openView])

  React.useEffect(() => {
    if (!sessionId || isSubagent) {
      adoptSession('conv-view', '')
      return undefined
    }
    adoptSession('conv-view', sessionId, inputActions)
    return () => adoptSession('conv-view', '')
  }, [sessionId, inputActions, isSubagent])

  const hideSub = (view.placementPref && view.placementPref.hideInSubagent) !== false
  if (isSubagent && hideSub && !allowSubPreview) {
    return h(
      'div',
      {
        className: 'dnb-page dnb-conv-page',
        'data-conversation-composer-overlay': '',
        'data-dnb-conv-view': '1',
        style: { alignItems: 'center', justifyContent: 'center', padding: 24 },
      },
      h(Style, null),
      h(
        'div',
        {
          className: 'dnb-group',
          style: { maxWidth: 420, padding: '18px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 10 },
        },
        h('div', { style: { fontSize: 13.5, fontWeight: 600, color: 'var(--dnb-text)' } },
          bi('当前处于子代理会话窗口', 'This is a subagent chat window')),
        h('div', { style: { fontSize: 12, color: 'var(--dnb-text-2)', lineHeight: 1.55 } },
          bi('为避免混淆各子代理进度，DSH 参谋长主页面默认只在主对话窗口绑定展示。', 'To keep main-session state clean, DSH Chief binds to your primary conversation by default.')),
        h(
          'div',
          { style: { display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4 } },
          openView
            ? h('button', {
                type: 'button',
                className: 'dnb-primary-btn',
                onClick: () => openView('chat', ''),
              }, bi('返回子代理对话', 'Back to Chat'))
            : null,
          h('button', {
            type: 'button',
            className: 'dnb-pill',
            onClick: () => setAllowSubPreview(true),
          }, bi('仍在此查看主会话看板', 'View Main Board Anyway')),
        ),
      ),
    )
  }

  return h(
    'div',
    {
      className: 'dnb-page dnb-conv-page',
      'data-conversation-composer-overlay': '',
      'data-dnb-conv-view': '1',
    },
    h(Panel, { variant: 'main', inConversationView: true, openView }),
  )
}

export function SidebarChiefTab(props) {
  const sessionId = props && props.sessionId ? String(props.sessionId) : ''
  const isSubagent = useIsSubagentSession(sessionId)
  React.useEffect(() => {
    runtimeRefs.dockMountCount += 1
    patch({ dock: true })
    return () => {
      runtimeRefs.dockMountCount = Math.max(0, runtimeRefs.dockMountCount - 1)
      if (runtimeRefs.dockMountCount === 0 && store.dock) patch({ dock: false })
    }
  }, [])
  React.useEffect(() => {
    if (!sessionId || isSubagent) {
      adoptSession('dock', '')
      return undefined
    }
    adoptSession('dock', sessionId, null)
    return () => adoptSession('dock', '')
  }, [sessionId, isSubagent])
  return h('div', { className: 'dnb-page dnb-dock-page' }, h(Panel, { variant: 'dock' }))
}
