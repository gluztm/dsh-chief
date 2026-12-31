/**
 * src/client/v3/shell.js — 五套独立主题工作台总控门面（1 总控 + 2 渠道）
 *
 *   - 渠道 1：./shell/chrome-and-modals.js （导航常量、顶栏工具组、模式切换、更多模块浮层）
 *   - 渠道 2：./shell/theme-layouts.js     （linen / glass / prism / class / slate 骨架布局）
 */
import { SimpleHeader } from '../simple/home.js'
import { C4CollabDrawer } from '../simple/collab-controls.js'
import { simpleStyle } from '../simple/style.js'
import { ensureHeadStyleTag } from '../styles/theme.js'
import { syncTeam } from '../simple/team.js'
import { React, h } from '../react-runtime.js'
import {
  BRAND_NAME,
  EXPECTED_BACKEND_BUILD,
  THINKING_EFFORT_OPTIONS,
  STATUS_BG,
} from '../constants.js'
import { bi, tabLabel, effortMeta, chiefDisplayName, chiefShortName } from '../i18n.js'
import {
  store,
  patch,
  focusObjectiveInPyramid,
  selectPanel,
  openChiefInMainPage,
  openChiefInRightbar,
  switchConversationView,
  closeChief,
  saveFontScale,
  saveClaudeFont,
  openSimpleDiyModal,
  clearCustomSkin,
  saveUiExperienceMode,
  CUI_ALL_PRIMARY_NAV_KEYS,
  CUI_ALL_TOOL_NAV_KEYS,
  normalizeCustomNavIcons,
  saveCustomNavIcons,
  reorderCustomNavIcon,
  pinCustomNavIconAt,
  unpinCustomNavIcon,
  resetCustomNavIcons,
  runtimeRefs,
} from '../store.js'
import {
  clampTitle,
  shortModelName,
  isInternalProbeName,
  normalizeCursorBlocked,
} from '../utils.js'
import {
  loadChiefView,
  loadChiefModels,
  updateSecConfig,
  applyScenarioPreset,
  loadArchives,
  resetSimpleChiefChat,
  refresh,
  fetchVoiceInboxApi,
  listMissionsApi,
  triggerAdvisorConsultApi,
} from '../api.js'
import { stopChiefSpeech } from '../tts.js'
import { Icon, ChiefErrorBoundary, SearchDrawer } from '../components/common.js'
import { PortabilityPanel } from '../components/PortabilityPanel.js'
import { ModelPickerPopover, SuggestionBanner } from '../components/modals.js'
import { TasksTab } from '../tabs/tasks.js'
import { HandoffTab } from '../tabs/plan.js'
import { BoundariesTab } from '../tabs/boundaries.js'
import { ChiefTab, ChiefComposerBar } from '../tabs/chief.js'
import { PeersTab } from '../tabs/peers.js'
import { CUI_THEMES, CUI_THEME_ORDER, CUI_DEFAULT_THEME } from './themes.js'
import { CuiPageLeadBand, CuiTooltipLayer } from './page-chrome.js'
import { CuiSatellitesCard, renderChiefChildSlot } from './extension-slots.js'
import { CuiMemoryView } from './memory-view.js'
import { CuiDocsView } from './docs-view.js'
import { ChiefBlockerBar } from './blocker-bar.js'
import { CuiMissionBanner, CuiMissionCommandRoom } from './mission-room.js'
import { CuiReceiptSummary } from './receipt-summary.js'
import { CuiDiyWorkshopHub } from './diy-workshop.js'
import { CuiWaveField } from './wave-field.js'
import {
  CUI_CHATTER_CYCLE,
  CUI_CHATTER_META,
  CUI_PRIMARY_NAV,
  CUI_TOOL_NAV_META,
  renderShellHeaderUtilityBtns,
  renderShellMoreGridSvg,
  renderShellExperienceSegSwitch,
  renderShellMoreModulesPopover,
  useShellNavDnd,
} from './shell/chrome-and-modals.js'
import { renderShellThemeLayout } from './shell/theme-layouts.js'

const SimpleStyle = (typeof React.memo === 'function' ? React.memo : fn => fn)(function SimpleStyle() {
  const mountedInHead = ensureHeadStyleTag('dnb-chief-simple-style', 'data-c4-style', '1', simpleStyle)
  React.useEffect(() => {
    ensureHeadStyleTag('dnb-chief-simple-style', 'data-c4-style', '1', simpleStyle)
  }, [])
  return mountedInHead ? null : h('style', { 'data-c4-style': '1' }, simpleStyle)
})

export function CuiWorkbench({
  view,
  board,
  isPage,
  isDock,
  inConversationView,
  openView,
  renderSlot,
  childSlotPrefix = 'chief.panel',
  simpleSurface = 'classic',
  secBarRef,
  composerExpanded,
  setComposerExpanded,
  v3Theme = CUI_DEFAULT_THEME,
  onSelectV3Theme,
  githubStarNode,
  voiceStageNode,
}) {
  const [briefOpen, setBriefOpen] = React.useState(false)
  const [collabDrawer, setCollabDrawer] = React.useState({ open: false, section: '' })
  React.useEffect(() => {
    setBriefOpen(false)
    setCollabDrawer({ open: false, section: '' })
  }, [view.sessionId, view.tab, view.uiExperienceMode])
  const onOpenCollab = React.useCallback((section = '') => {
    const targetSec = typeof section === 'string' ? section : ''
    setCollabDrawer(prev => (prev.open && (!targetSec || prev.section === targetSec)
      ? { open: false, section: '' }
      : { open: true, section: targetSec }))
  }, [])
  const [moreOpen, setMoreOpen] = React.useState(false)
  const [usageOpen, setUsageOpen] = React.useState(false)
  const [moreModulesOpen, setMoreModulesOpen] = React.useState(false)
  const [wakeLockActive, setWakeLockActive] = React.useState(false)
  const [addSignals, setAddSignals] = React.useState({ extmem: 0, archive: 0 })
  const [patFx, setPatFx] = React.useState(null)
  const patTimerRef = React.useRef(null)
  const patSeqRef = React.useRef(0)
  const preMuteRunModeRef = React.useRef('')

  React.useEffect(() => () => {
    if (patTimerRef.current) clearTimeout(patTimerRef.current)
  }, [])

  React.useEffect(() => {
    if (typeof document === 'undefined') return undefined
    const timers = new WeakMap()
    const activeEls = new Set()
    const onScroll = (ev) => {
      const target = ev && ev.target
      if (!target || target.nodeType !== 1 || typeof target.setAttribute !== 'function') return
      if (!target.closest || !target.closest('.cui-root, .dnb-panel, .dnb-page')) return
      target.setAttribute('data-cui-scrolling', '1')
      activeEls.add(target)
      const prev = timers.get(target)
      if (prev) clearTimeout(prev)
      const tid = setTimeout(() => {
        timers.delete(target)
        activeEls.delete(target)
        try { target.removeAttribute('data-cui-scrolling') } catch {}
      }, 850)
      timers.set(target, tid)
    }
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => {
      document.removeEventListener('scroll', onScroll, { capture: true })
      for (const el of activeEls) {
        const tid = timers.get(el)
        if (tid) clearTimeout(tid)
        try { el.removeAttribute('data-cui-scrolling') } catch {}
      }
      activeEls.clear()
    }
  }, [])

  React.useEffect(() => {
    setMoreOpen(false)
    setUsageOpen(false)
    setMoreModulesOpen(false)
    dragSessionRef.current = null
    setDragNav(null)
    setRemoveDropOver(false)
    setDiyZoneOver(null)
  }, [view.tab, view.settingsOpen])

  React.useEffect(() => {
    if (!view.sessionId) return undefined
    void fetchVoiceInboxApi(40, 'session')
    return undefined
  }, [view.sessionId])

  React.useEffect(() => {
    if ((!moreOpen && !usageOpen && !moreModulesOpen) || typeof document === 'undefined') return undefined
    const close = () => {
      setMoreOpen(false)
      setUsageOpen(false)
      setMoreModulesOpen(false)
      dragSessionRef.current = null
      setDragNav(null)
      setRemoveDropOver(false)
      setDiyZoneOver(null)
    }
    const timer = setTimeout(() => document.addEventListener('click', close), 0)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('click', close)
    }
  }, [moreOpen, usageOpen, moreModulesOpen])

  const meta = view.chiefMeta || {}
  const guardReminder = view.secView?.safetyGuardReminder
  const pendingSuggestions = (Array.isArray(view.secView?.suggestions) ? view.secView.suggestions : []).filter(s => s?.status === 'pending')
  const needsDecision = pendingSuggestions.some(s => ['goal_approval', 'wall_removal', 'support_request', 'guard_wall', 'bound'].includes(s.kind))
  const backgroundJobs = (view.secView?.hostJobs || []).filter(j => j && ['running', 'stopping'].includes(j.status))
  const tasks = (board && Array.isArray(board.tasks)) ? board.tasks : []
  const openCount = tasks.filter(t => t && t.status !== 'done').length
  const doneCount = tasks.filter(t => t && t.status === 'done').length

  const subagentChildrenCount = Array.isArray(view.subagents)
    ? view.subagents.filter(a => (
        a
        && a.name
        && a.name !== 'lead'
        && (view.showInternalProbes || a.status === 'running' || !isInternalProbeName(a.name))
      )).length
    : 0
  const peersBadge = subagentChildrenCount + (meta.linkedPeersCount || 0)
  const secBadge = meta.pendingSuggestions || 0
  const archMeta = view.archiveMeta || {}
  const archiveBadge = archMeta.takenOutCount || 0
  const livePulseList = Array.isArray(view.liveSessionsPulse) ? view.liveSessionsPulse : []
  const missionsCatalogList = Array.isArray(view.missionsCatalog) ? view.missionsCatalog : []
  const runningSessionIds = new Set(livePulseList.filter(s => s && s.running && s.sessionId).map(s => String(s.sessionId)))
  let missionsLiveCount = livePulseList.filter(s => s && s.running).length
  for (const m of missionsCatalogList) {
    if (m && m.liveState && m.liveState.running) {
      const mSid = String(m.activeSessionId || '')
      if (!mSid || !runningSessionIds.has(mSid)) missionsLiveCount += 1
    }
  }
  const missionsActiveCount = missionsCatalogList.filter(m => m && m.status === 'active').length
  const missionsBadge = missionsLiveCount > 0 ? missionsLiveCount : missionsActiveCount
  const voiceInboxRaw = view.voiceInboxData && typeof view.voiceInboxData === 'object' ? view.voiceInboxData : null
  const voiceInboxMatched = Boolean(
    voiceInboxRaw
    && (!view.sessionId || !voiceInboxRaw.sessionId || voiceInboxRaw.sessionId === view.sessionId || voiceInboxRaw.scope === 'all'),
  )
  const voicePendingCount = voiceInboxMatched
    ? Number(voiceInboxRaw.sessionPendingCount ?? voiceInboxRaw.pendingCount ?? 0)
    : 0
  const voiceOtherPendingCount = voiceInboxMatched
    ? Math.max(0, Number(voiceInboxRaw.otherSessionPendingCount) || 0)
    : 0

  const extMemBadge = Boolean(
    meta.externalMemory
    && meta.externalMemory.enabled
    && meta.externalMemory.memorySlot
    && meta.externalMemory.memorySlot.kind !== 'none'
    && (!meta.externalMemoryStatus || meta.externalMemoryStatus.policy !== 'disabled'),
  )

  const chiefSelfWorking = Boolean(
    meta.sessionEnabled !== false
    && (
      view.chiefWorkFx
      || (meta && meta.activeWork)
      || (meta && meta.advisorConsults && meta.advisorConsults.active)
      || view.secBusy
      || view.secRegenerating
    ),
  )

  const panelWorking = Boolean(
    chiefSelfWorking
    || (meta.sessionEnabled !== false && Array.isArray(view.subagents) && view.subagents.some(a => a && a.status === 'running')),
  )

  const curTabKey = view.tab === 'plan' ? 'tasks' : (view.tab || 'chief')
  const uiExperienceMode = (view.uiExperienceMode || store.uiExperienceMode || 'simple') === 'expert' ? 'expert' : 'simple'
  const isSimpleMode = uiExperienceMode !== 'expert'
  const isTopTabArch = v3Theme === 'linen' || v3Theme === 'class'
  const navDnd = useShellNavDnd({
    view,
    isSimpleMode,
    isTopTabArch,
    curTabKey,
    counts: { openCount, missionsBadge, peersBadge, secBadge, archiveBadge, backgroundJobs },
    setMoreOpen,
    setMoreModulesOpen,
  })
  const {
    dragNav, setDragNav,
    setRemoveDropOver,
    diyZoneOver, setDiyZoneOver,
    dragSessionRef, justDraggedUntilRef,
    customNavCfg, isCustomNav,
    visiblePrimaryNav, pinnedPrimarySet,
    visibleToolKeys, pinnedToolsSet,
    fallbackCurrentForDiy,
    navigateTab, navBadgeCount,
    parseDragPayload, clearDragState, startDragSession, liveSwapNav,
    bindBarContainerDropProps, bindBarDragProps, bindRemoveDropProps,
  } = navDnd
  React.useEffect(() => {
    void listMissionsApi(view.sessionId)
  }, [curTabKey === 'missions' ? 'missions' : '', view.sessionId])
  const curNavMeta = CUI_PRIMARY_NAV.find(x => x.key === curTabKey)
  const chiefNameText = chiefDisplayName(view)
  const activeTitle = view.settingsOpen
    ? bi('偏好设置', 'Settings')
    : curTabKey === 'boundaries'
        ? bi('安全边界', 'Guards')
        : curTabKey === 'extensions'
          ? bi('DIY 工坊', 'DIY workshop')
          : curTabKey === 'portability'
            ? bi('备份与迁移', 'Transfer')
            : (tabLabel(curTabKey) || chiefNameText)
  const pageContextSub = view.settingsOpen
    ? bi('偏好设置', 'Settings')
    : curTabKey === 'boundaries'
        ? bi('安全边界', 'Guards')
        : curTabKey === 'extensions'
          ? bi('DIY 工坊', 'DIY workshop')
          : curTabKey === 'portability'
            ? bi('备份与迁移', 'Transfer')
            : (curTabKey !== 'chief' ? (tabLabel(curTabKey) || '') : '')

  const activeSub = view.settingsOpen
    ? bi('名称、通知与上限', 'Name & limits')
    : curTabKey === 'boundaries'
        ? bi('护栏与权限', 'Safety rules')
        : curTabKey === 'extensions'
          ? bi('社区资源、本地定制与插件', 'Add-ons, palettes & skin DIY')
          : curTabKey === 'portability'
            ? bi('导出、导入与回滚', 'Export, import & rollback')
            : (curNavMeta ? bi(curNavMeta.subZh, curNavMeta.subEn) : '')

  const dotState = meta.stopped || meta.sessionEnabled === false
    ? 'idle'
    : (panelWorking ? 'working' : 'on')

  const curChatterMode = CUI_CHATTER_CYCLE.includes(meta.chatterMode) ? meta.chatterMode : 'keypoint'
  const curChatterInfo = CUI_CHATTER_META[curChatterMode] || CUI_CHATTER_META.keypoint

  const handleChiefHeadPat = (e) => {
    if (e && e.stopPropagation) e.stopPropagation()
    const curIdx = CUI_CHATTER_CYCLE.indexOf(curChatterMode)
    const nextMode = CUI_CHATTER_CYCLE[(curIdx + 1) % CUI_CHATTER_CYCLE.length]
    const nextInfo = CUI_CHATTER_META[nextMode] || CUI_CHATTER_META.keypoint
    const nextSeq = (patSeqRef.current || 0) + 1
    patSeqRef.current = nextSeq
    const lines = bi(nextInfo.linesZh, nextInfo.linesEn)
    const line = Array.isArray(lines) && lines.length ? lines[nextSeq % lines.length] : bi(nextInfo.labelZh, nextInfo.labelEn)
    let anchor = { btnLeft: 18, btnWidth: 84, btnTop: 10, btnBottom: 34, panelWidth: 380 }
    try {
      if (e && e.currentTarget && typeof e.currentTarget.getBoundingClientRect === 'function') {
        const btnR = e.currentTarget.getBoundingClientRect()
        const hostEl = runtimeRefs.panelEl || (typeof e.currentTarget.closest === 'function' ? e.currentTarget.closest('.dnb-panel') : null)
        const hostR = hostEl && typeof hostEl.getBoundingClientRect === 'function' ? hostEl.getBoundingClientRect() : null
        if (btnR && hostR && hostR.width > 0) {
          anchor = {
            btnLeft: Math.round(btnR.left - hostR.left),
            btnWidth: Math.round(btnR.width),
            btnTop: Math.round(btnR.top - hostR.top),
            btnBottom: Math.round(btnR.bottom - hostR.top),
            panelWidth: Math.round(hostR.width),
          }
        }
      }
    } catch {}
    setPatFx({
      id: nextSeq,
      mode: nextMode,
      badge: nextInfo.badge,
      modeLabel: bi(nextInfo.labelZh, nextInfo.labelEn),
      line,
      anchor,
    })
    if (patTimerRef.current) clearTimeout(patTimerRef.current)
    patTimerRef.current = setTimeout(() => setPatFx(null), 2150)
    patch({ chiefMeta: { ...meta, chatterMode: nextMode } })
    void updateSecConfig({ chatterMode: nextMode, _quietToast: true })
  }

  const renderPatOverlay = () => {
    if (!patFx) return null
    const anc = patFx.anchor || { btnLeft: 18, btnWidth: 84, btnTop: 10, btnBottom: 34, panelWidth: 380 }
    const maxPanelW = Math.max(260, Number(anc.panelWidth) || 380)
    const bubbleLeft = Math.max(10, Math.min(Number(anc.btnLeft) || 18, maxPanelW - 246))
    const bubbleTop = Math.max(36, (Number(anc.btnBottom) || 34) + 7)
    const arrowX = Math.max(14, Math.min(200, Math.round((Number(anc.btnLeft) || 18) + Math.min(Number(anc.btnWidth) || 72, 96) * 0.42 - bubbleLeft)))
    return h(
      'div',
      { key: 'pat-' + patFx.id, className: 'cui-pat-layer', 'aria-live': 'polite' },
      h(
        'div',
        {
          className: 'cui-pat-bubble',
          'data-chatter': patFx.mode,
          style: {
            left: `${bubbleLeft}px`,
            top: `${bubbleTop}px`,
            '--cui-pat-arrow-x': `${arrowX}px`,
          },
        },
        h('span', { className: 'cui-pat-badge', 'data-chatter': patFx.mode }, `${patFx.badge} ${patFx.modeLabel}`),
        h('span', { className: 'cui-pat-line' }, patFx.line),
      ),
    )
  }

  const renderChiefPatButton = (titleClass = 'cui-topbar-title') => {
    const chiefChars = Array.from(String(chiefNameText || '参谋长'))
    return h(
      'button',
      {
        type: 'button',
        className: `${titleClass} cui-chief-name cui-chief-pat-btn`,
        'data-cui-pat-toggle': '1',
        'data-default-name': chiefNameText === chiefShortName(view) ? '0' : '1',
        'data-chatter': curChatterMode,
        'data-patting': patFx ? '1' : '0',
        'data-pat-mode': patFx ? patFx.mode : '',
        'aria-label': bi(
          `摸头切换参谋长闲聊频率（当前：${curChatterInfo.labelZh}）`,
          `Pat Chief to switch chatter mode (current: ${curChatterInfo.labelEn})`,
        ),
        ...(patFx
          ? {}
          : {
              'data-cui-tip-title': `${chiefNameText} · ${curChatterInfo.badge} ${bi(curChatterInfo.labelZh, curChatterInfo.labelEn)}`,
              'data-cui-tip-meta': bi('点击摸头切换', 'Head-Pat Toggle'),
              'data-cui-tip': `${bi(curChatterInfo.descZh, curChatterInfo.descEn)} ${bi('点一下名字摸头，在「沉默 → 关键点插话 → 话痨」间循环切换。', 'Click name to head-pat and cycle Silent → Keypoint → Chatty.')}`,
            }),
        onClick: handleChiefHeadPat,
      },
      h(
        'span',
        { key: patFx ? 'pat-' + patFx.id : 'idle', className: 'cui-chief-name-txt' },
        ...chiefChars.map((ch, idx) =>
          h(
            'span',
            {
              key: 'ch-' + idx,
              className: 'cui-chief-char',
              style: { '--cui-char-i': idx },
            },
            ch,
          ),
        ),
      ),
      h('span', { className: 'cui-chatter-pip', 'data-chatter': curChatterMode, 'aria-hidden': 'true' },
        curChatterMode === 'silent'
          ? h('svg', { width: 13, height: 13, viewBox: '0 0 16 16', fill: 'none' },
              h('circle', { cx: 8, cy: 8, r: 2.3, stroke: 'currentColor', strokeWidth: 1.45 }),
              h('path', { d: 'M5.2 10.8 10.8 5.2', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }))
          : curChatterMode === 'chatty'
            ? h('svg', { width: 13, height: 13, viewBox: '0 0 16 16', fill: 'none' },
                h('path', {
                  d: 'M2.6 9.8V6.2a2.2 2.2 0 0 1 2.2-2.2h6.4a2.2 2.2 0 0 1 2.2 2.2v2.7a2.2 2.2 0 0 1-2.2 2.2H7.1l-2.6 2.1v-2.1h-.1a1.8 1.8 0 0 1-1.8-1.3Z',
                  fill: 'currentColor',
                  fillOpacity: 0.18,
                  stroke: 'currentColor',
                  strokeWidth: 1.35,
                  strokeLinejoin: 'round',
                }),
                h('circle', { cx: 5.7, cy: 7.6, r: 0.85, fill: 'currentColor', stroke: 'none' }),
                h('circle', { cx: 8, cy: 7.6, r: 0.85, fill: 'currentColor', stroke: 'none' }),
                h('circle', { cx: 10.3, cy: 7.6, r: 0.85, fill: 'currentColor', stroke: 'none' }))
            : h('svg', { width: 13, height: 13, viewBox: '0 0 16 16', fill: 'none' },
                h('path', { d: 'M8 2.1l1.35 3.65L13 7.1l-3.65 1.35L8 12.1l-1.35-3.65L3 7.1l3.65-1.35L8 2.1z', fill: 'currentColor' }))),
    )
  }

  const renderBrandIdentity = (titleClass = 'cui-topbar-title') => {
    return h(
      React.Fragment,
      null,
      h(Icon, { name: 'compass', size: 24, className: 'cui-bearing is-' + dotState }),
      renderChiefPatButton(titleClass),
      h('span', {
        className: 'cui-head-ver',
        'data-stale': view.staleBackendDetected ? '1' : '0',
        'data-cui-tip-title': view.staleBackendDetected ? bi(`后台版本未同步 (v${EXPECTED_BACKEND_BUILD})`, 'Backend Restart Needed') : `${BRAND_NAME} v${EXPECTED_BACKEND_BUILD}`,
        'data-cui-tip': view.staleBackendDetected
          ? bi(`面板 v${EXPECTED_BACKEND_BUILD}，后台 ${meta.backendBuild || '旧版'}，重启 DSH 后完整生效。`, `Panel v${EXPECTED_BACKEND_BUILD}, backend ${meta.backendBuild || 'old'}. Restart DSH to sync.`)
          : bi('当前运行版本；右旁星星可点亮 GitHub Star 或查看仓库。', 'Current plugin build; click the star beside it to Star on GitHub.'),
      }, `v${EXPECTED_BACKEND_BUILD}`),
      githubStarNode,
      renderChiefChildSlot(renderSlot, `${childSlotPrefix}.statusBadges`, {
        view,
        meta,
        extensions: meta.extensionsMeta || {},
        presenceMode: meta.presenceMode || (meta.extensionsMeta && meta.extensionsMeta.presenceMode) || 'casual',
      }),
      pageContextSub
        ? h('span', { className: 'cui-topbar-sub cui-head-ctx' }, `· ${pageContextSub}`)
        : null,
    )
  }

  const ttsPlayer = view.ttsPlayer || {}
  const isTtsActive = ttsPlayer.status === 'playing' || ttsPlayer.status === 'loading'
  const cat = view.secModelsCatalog || (view.secView && view.secView.models) || null
  const eff = meta.modelRef || meta.resolvedModelRef || meta.followModelRef || ''
  const effortKey = meta.thinkingEffort || 'auto'
  const effortOpt = effortMeta(effortKey) || THINKING_EFFORT_OPTIONS.find(x => x.key === effortKey)
  const effBadge = effortOpt ? effortOpt.shortLabel : bi('自动', 'Auto')
  const rawShort = (eff && eff !== '__none__') ? shortModelName(eff, cat, false).replace(/^deepseek[\s\-_]*/i, '').trim() : ''
  const modelShort = meta.advisorEnabled === false
    ? bi('顾问已关', 'Adv Off')
    : ((meta.advisorDisabled === true || meta.modelRef === '__none__')
        ? bi('顾问：无', 'No Adv')
        : (rawShort ? clampTitle(rawShort, 16) : ((eff && eff !== '__none__') ? clampTitle(shortModelName(eff, cat, false), 16) : bi('跟随主对话', 'Auto'))))

  const curRunMode = meta.stopped
    ? 'off'
    : (meta.runMode && ['off', 'patrol', 'managed'].includes(meta.runMode)
        ? meta.runMode
        : (meta.paceMode === 'auto' ? 'managed' : (meta.paceMode === 'smart' ? 'patrol' : 'off')))

  const isChiefMuted = meta.sessionEnabled === false
  const isExplicitlyStopped = !isChiefMuted && Boolean(meta.stopped)
  const isChiefStopped = !isChiefMuted && (Boolean(meta.stopped) || curRunMode === 'off')
  const managedWakeLockWanted = curRunMode === 'managed' && !isChiefMuted && !isChiefStopped

  React.useEffect(() => {
    if (!managedWakeLockWanted) {
      setWakeLockActive(false)
      return undefined
    }
    if (typeof navigator === 'undefined' || !navigator.wakeLock || typeof navigator.wakeLock.request !== 'function') {
      setWakeLockActive(false)
      return undefined
    }
    let cancelled = false
    let sentinel = null
    const acquire = async () => {
      if (cancelled || sentinel) return
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      try {
        const lock = await navigator.wakeLock.request('screen')
        if (cancelled) {
          try { await lock.release() } catch {}
          return
        }
        sentinel = lock
        setWakeLockActive(true)
        lock.addEventListener('release', () => {
          if (sentinel === lock) sentinel = null
          if (!cancelled) setWakeLockActive(false)
        }, { once: true })
      } catch {
        if (!cancelled) setWakeLockActive(false)
      }
    }
    const onVis = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible' && !sentinel) {
        void acquire()
      }
    }
    void acquire()
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelled = true
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVis)
      if (sentinel) {
        const toRelease = sentinel
        sentinel = null
        try { void toRelease.release() } catch {}
      }
      setWakeLockActive(false)
    }
  }, [managedWakeLockWanted])
  const mutePillState = isChiefMuted
    ? 'muted'
    : (chiefSelfWorking ? 'working' : (isChiefStopped ? 'off' : (curRunMode === 'managed' ? 'managed' : 'on')))
  const mutePillLabel = isChiefMuted
    ? bi('未启用', 'Off')
    : (isSimpleMode && meta.permissionMode === 'chief'
        ? bi('可自主修改', 'Can edit')
        : (chiefSelfWorking ? bi('思考中', 'Busy')
          : (isChiefStopped ? bi('手动响应', 'Manual')
            : (curRunMode === 'managed' ? bi('自动托管', 'Managed') : bi('自动巡检', 'Patrol')))))
  const handleSessionMuteToggle = e => {
    if (e && e.stopPropagation) e.stopPropagation()
    setUsageOpen(false)
    if (isChiefMuted) {
      const restoreMode = preMuteRunModeRef.current === 'off' ? 'off' : 'patrol'
      void updateSecConfig({
        sessionEnabled: true,
        runMode: restoreMode,
        paceMode: restoreMode === 'off' ? 'manual' : 'smart',
      })
      return
    }
    preMuteRunModeRef.current = curRunMode
    void updateSecConfig({ sessionEnabled: false })
  }
  const renderChiefMutePill = () => h(
    'button',
    {
      type: 'button',
      className: 'cui-mute-pill',
      'data-cui-mute-toggle': '1',
      'data-cui-usage-trigger': '1',
      'data-state': mutePillState,
      'data-cui-wake-lock': wakeLockActive ? '1' : '0',
      'data-active': usageOpen ? '1' : '0',
      'aria-expanded': usageOpen ? 'true' : 'false',
      'aria-pressed': isChiefMuted ? 'true' : 'false',
      'data-cui-tip-title': `${mutePillLabel} · ${bi('模式与用量控制', 'Mode & Usage Controls')}`,
      'data-cui-tip-meta': isChiefMuted
        ? bi('未启用', 'Off')
        : (wakeLockActive ? bi('防休眠守护中', 'Wake Lock Active') : bi('点击展开', 'Open Menu')),
      'data-cui-tip': wakeLockActive
        ? bi('离桌托管中：已启用防休眠守护，退出托管或停用时自动释放。', 'Managed mode: Wake Lock active to prevent system sleep; released automatically on exit.')
        : (isSimpleMode
            ? bi('查看本对话状态、今日用量或停用参谋长；运行方式可在左下角随时切换。', 'Check status, usage, or disable Chief; switch posture at bottom-left.')
            : bi('切换运行模式（手动响应 / 自动巡检 / 自动托管）、停用参谋长或查看今日用量。', 'Switch run mode, disable Chief, or inspect usage.')),
      onClick: e => {
        if (e && e.stopPropagation) e.stopPropagation()
        setMoreOpen(false)
        setMoreModulesOpen(false)
        setUsageOpen(v => !v)
      },
    },
    h('span', { className: 'cui-mute-pill-dot', 'aria-hidden': 'true' }),
    h('span', { className: 'cui-mute-pill-txt' }, mutePillLabel),
    h('span', { className: 'cui-mute-pill-caret', 'aria-hidden': 'true' }, '▾'),
  )



  const cursorBlocked = normalizeCursorBlocked(board && board.cursor && board.cursor.blocked)
  const cursorText = board && board.cursor && (board.cursor.next || board.cursor.step || cursorBlocked)
    ? (cursorBlocked ? bi('卡住了：', 'Blocked: ') + cursorBlocked : (board.cursor.next || board.cursor.step))
    : ''
  const liveAct = meta && meta.liveToolActivity && typeof meta.liveToolActivity === 'object' ? meta.liveToolActivity : null
  const liveActUpdatedAt = Number(liveAct && liveAct.updatedAt) || 0
  const liveActRecent = Boolean(liveAct && liveAct.toolCalls > 0 && (liveAct.running || (liveActUpdatedAt > 0 && Date.now() - liveActUpdatedAt < 10 * 60_000)))
  const formatLiveActAge = ts => {
    const sec = Math.max(0, Math.round((Date.now() - ts) / 1000))
    if (sec < 60) return bi(`${sec}s 前`, `${sec}s ago`)
    const min = Math.floor(sec / 60)
    return bi(`${min}m 前`, `${min}m ago`)
  }
  const liveActivityText = liveActRecent
    ? [
        liveAct.running ? bi('⚡ 主会话执行中', '⚡ Active') : bi('✓ 上轮执行', '✓ Last turn'),
        liveAct.editedFilesCount > 0
          ? bi(`改 ${liveAct.editedFilesCount} 文件`, `${liveAct.editedFilesCount} files`)
          : bi(`${liveAct.toolCalls} 次工具`, `${liveAct.toolCalls} tools`),
        liveAct.lastCommand
          ? clampTitle(liveAct.lastCommand, 32)
          : (liveAct.lastTarget ? clampTitle(liveAct.lastTarget, 26) : (liveAct.lastTool || '')),
        liveActUpdatedAt > 0 ? formatLiveActAge(liveActUpdatedAt) : '',
      ].filter(Boolean).join(' · ')
    : ''

  const showVoiceStage = Boolean(view.voiceModeActive && !view.voiceStageMinimized)

  const simpleHome = simpleSurface === 'conversation' && isSimpleMode && curTabKey === 'chief' && !view.settingsOpen
  const useConversation = simpleHome && !briefOpen
  const onRestoreSafetyGuard = info => void updateSecConfig(
    info?.globalDisabled
      ? { globalSafetyGuardEnabled: true, ...(info?.sessionDisabled ? { tacticalModes: { safetyGuardEnabled: true } } : {}) }
      : { tacticalModes: { safetyGuardEnabled: true } },
  )
  const onResumeStopped = () => updateSecConfig({ sessionEnabled: true, runMode: 'patrol', paceMode: 'smart', resumeFromPause: true })
  const onStopManaged = () => updateSecConfig({ emergencyStopIntervention: true })
  const conversation = useConversation ? {
    isPage: Boolean(isPage),
    v3Theme,
    onOpenCollab,
    onToggleSession: handleSessionMuteToggle,
    onStopManaged,
    onResumeStopped,
    onRestoreSafetyGuard,
    composer: h(ChiefComposerBar, { view, barRef: secBarRef, board, minimal: true, allowNewSession: true, usageOpen }),
  } : null
  const bodyNode = view.settingsOpen
    ? h('div', { className: 'dnb-view' }, h(HandoffTab, { view, themeId: v3Theme }))
    : curTabKey === 'extmem'
        ? h(CuiMemoryView, {
            view,
            themeId: v3Theme,
            addSignal: addSignals.extmem,
          })
        : curTabKey === 'archive'
          ? h(CuiDocsView, {
              board,
              view,
              themeId: v3Theme,
              addSignal: addSignals.archive,
            })
          : curTabKey === 'chief'
            ? h(ChiefTab, { board, view, themeId: v3Theme, conversation })
            : curTabKey === 'peers'
              ? h(PeersTab, {
                  key: view.sessionId,
                  view,
                  themeId: v3Theme,
                })
              : curTabKey === 'boundaries'
                ? h(BoundariesTab, { store: view, themeId: v3Theme })
                : curTabKey === 'extensions'
                  ? h(CuiDiyWorkshopHub, {
                      view,
                      v3Theme,
                      onSelectV3Theme,
                      satellitesNode: h(CuiSatellitesCard, { view }),
                      extensionSlotNode: renderChiefChildSlot(renderSlot, 'chief.settings.extensions', {
                        view,
                        meta,
                        extensions: meta.extensionsMeta || {},
                      }),
                    })
                  : curTabKey === 'missions'
                    ? h(CuiMissionCommandRoom, {
                        view,
                        themeId: v3Theme,
                        compact: !isPage,
                        onBackToWorkbench: null,
                        onExpandMainPage: !isPage
                          ? () => {
                              patch({ tab: 'missions', mainPageMode: 'workbench' })
                              openChiefInMainPage()
                            }
                          : null,
                      })
                  : curTabKey === 'portability'
                    ? h(
                        'div',
                        {
                          className: 'cui-page-wrap',
                          'data-cui-page': 'portability',
                          'data-cui-theme': v3Theme,
                          style: { display: 'flex', flexDirection: 'column', gap: 9 },
                        },
                        h(PortabilityPanel, { view, themeId: v3Theme }),
                      )
                    : h(TasksTab, { board, view, themeId: v3Theme })

  const activeRailSub = ''

  const showFullComposer = Boolean(
    (!view.settingsOpen && (curTabKey === 'chief' || !curTabKey))
    || composerExpanded
    || view.secBusy
    || Boolean(view.secQuoteTask && view.secQuoteTask.id)
    || (view.secInput && view.secInput.trim())
    || view.voiceModeActive,
  )
  const collapsedBlockerDock = !showFullComposer
    ? h(ChiefBlockerBar, { view, board, compact: true })
    : null

  const toggleVoiceAction = () => {
    if (typeof runtimeRefs.toggleVoiceMode === 'function') void runtimeRefs.toggleVoiceMode()
    else patch({ voiceModeActive: !view.voiceModeActive, voiceStageMinimized: false })
  }

  const morePopoverNode = moreOpen
    ? h(
        'div',
        { className: 'cui-popover' },
        h(
          'div',
          { className: 'cui-pop-brand-row' },
          h('span', null, `${chiefNameText} · v${EXPECTED_BACKEND_BUILD}`),
        ),
        !isSimpleMode
          ? h(
              React.Fragment,
              null,
              h(
                'div',
                { className: 'cui-exp-row' },
                h('span', { className: 'cui-exp-row-label' }, bi('界面视图', 'Layout Mode')),
                renderShellExperienceSegSwitch({ uiExperienceMode }, 'compact'),
              ),
              h('button', {
                type: 'button',
                className: 'cui-pop-item',
                'data-cui-open-nav-diy': '1',
                onClick: e => {
                  if (e && e.stopPropagation) e.stopPropagation()
                  setMoreOpen(false)
                  setUsageOpen(false)
                  setMoreModulesOpen(true)
                },
              },
              h('span', { className: 'cui-pop-item-main' },
                renderShellMoreGridSvg(13.5),
                h('span', null, bi('自定义边栏', 'Customize sidebar'))),
              isCustomNav ? h('span', { style: { fontSize: 10.5, color: 'var(--cui-accent)' } }, bi('已定制', 'DIY')) : null),
            )
          : null,
        isSimpleMode
          ? h('button', {
              type: 'button',
              className: 'cui-pop-item',
              'data-cui-search-toggle': '1',
              onClick: e => {
                if (e && e.stopPropagation) e.stopPropagation()
                setMoreOpen(false)
                patch({ searchOpen: !store.searchOpen, askHits: null })
              },
            },
            h('span', { className: 'cui-pop-item-main' },
              h(Icon, { name: 'search', size: 13.5, className: 'cui-pop-ico' }),
              h('span', null, view.searchOpen ? bi('收起全局搜索', 'Close Search') : bi('全局搜索 / 问参谋长', 'Search / Ask Chief'))))
          : null,
        h('div', { className: 'cui-pop-sep' }),
        h('button', {
          type: 'button',
          className: 'cui-pop-item',
          onClick: () => {
            setMoreOpen(false)
            const nextOpen = !view.secModelMenuOpen
            patch({ secModelMenuOpen: nextOpen, ...(nextOpen ? { secModelMenuSlot: 'chief' } : {}), secPaceMenuOpen: false, secPermMenuOpen: false })
            if (nextOpen) void loadChiefModels(true)
          },
        },
        h('span', { className: 'cui-pop-item-main', style: { color: 'var(--cui-muted)' } },
          h(Icon, { name: 'sliders', size: 13.5, className: 'cui-pop-ico' }),
          h('span', null, bi('模型', 'Model'))),
        h('span', { style: { color: 'var(--cui-accent)', fontWeight: 500 } }, `${modelShort} / ${effBadge}`)),
        h('div', { className: 'cui-pop-sep' }),
        h('div', { style: { padding: '3px 6px 2px', fontSize: 10.5, color: 'var(--cui-faint)' } }, bi('外观主题', 'Themes')),
        h(
          'div',
          { className: 'cui-theme-quick' },
          CUI_THEME_ORDER.map(tid => {
            const spec = CUI_THEMES[tid]
            if (!spec) return null
            const isCur = v3Theme === tid
            return h('button', {
              key: tid,
              type: 'button',
              className: 'cui-btn',
              'data-quick-theme': tid,
              'data-tone': isCur ? 'primary' : undefined,
              style: { justifyContent: 'center', height: 24, padding: '0 4px', fontSize: 11 },
              onClick: () => {
                setMoreOpen(false)
                if (onSelectV3Theme) onSelectV3Theme(tid)
              },
            }, bi(spec.shortZh, spec.shortEn))
          }),
        ),
        h('div', { className: 'cui-pop-sep' }),
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, padding: '4px 6px' } },
          h('span', { style: { fontSize: 11.5, color: 'var(--cui-muted)' } }, bi('字号', 'Font size')),
          h(
            'div',
            { className: 'cui-btn-group' },
            [
              { key: 'compact', zh: '紧凑', en: 'S' },
              { key: 'standard', zh: '标准', en: 'M' },
              { key: 'large', zh: '大字', en: 'L' },
            ].map(sc => {
              const curScale = view.fontScale || 'standard'
              return h('button', {
                key: sc.key,
                type: 'button',
                className: 'cui-btn',
                'data-quick-scale': sc.key,
                'data-tone': curScale === sc.key ? 'primary' : undefined,
                style: { height: 21, padding: '0 7px', fontSize: 10.5 },
                onClick: () => saveFontScale(sc.key),
              }, bi(sc.zh, sc.en))
            }),
          ),
        ),
        v3Theme === 'linen'
          ? h(
              'div',
              { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, padding: '4px 6px' } },
              h('span', { style: { fontSize: 11.5, color: 'var(--cui-muted)' } }, bi('纸感字体', 'Paper Font')),
              h(
                'div',
                { className: 'cui-btn-group' },
                [
                  { key: 'official', zh: '衬线混排', en: 'Serif' },
                  { key: 'system', zh: '纯无衬线', en: 'Sans' },
                ].map(cf => {
                  const curFont = view.claudeFont || 'official'
                  return h('button', {
                    key: cf.key,
                    type: 'button',
                    className: 'cui-btn',
                    'data-quick-claude-font': cf.key,
                    'data-tone': curFont === cf.key ? 'primary' : undefined,
                    style: { height: 21, padding: '0 6px', fontSize: 10.5 },
                    onClick: () => saveClaudeFont(cf.key),
                  }, bi(cf.zh, cf.en))
                }),
              ),
            )
          : null,
        !isSimpleMode
          ? h(
              React.Fragment,
              null,
              h('div', { className: 'cui-pop-sep' }),
              view.sessionId && !(meta.missionMeta && meta.missionMeta.retired)
                ? h('button', {
                    type: 'button',
                    className: 'cui-pop-item',
                    onClick: () => {
                      setMoreOpen(false)
                      patch({ missionSwapModalOpen: true })
                    },
                  },
                  h('span', { className: 'cui-pop-item-main' },
                    h(Icon, { name: 'cornerDownRight', size: 13.5, className: 'cui-pop-ico' }),
                    h('span', null, bi('在新对话中继续', 'Continue in New Chat'))))
                : null,
              h('button', {
                type: 'button',
                className: 'cui-pop-item',
                onClick: () => {
                  setMoreOpen(false)
                  navigateTab('missions')
                },
              },
              h('span', { className: 'cui-pop-item-main' },
                h(Icon, { name: 'layers', size: 13.5, className: 'cui-pop-ico' }),
                h('span', null, bi('任务线', 'Task Lines')))),
              h('div', { className: 'cui-pop-sep' }),
              h('div', { style: { padding: '3px 6px 2px', fontSize: 10.5, color: 'var(--cui-faint)' } }, bi('工具', 'Tools')),
              h('button', {
                type: 'button',
                className: 'cui-pop-item',
                'data-pop-tool': 'extensions',
                'data-cui-tip': bi('壁纸、自由调色、提示词、拦截墙和插件', 'Wallpaper, colors, prompts, guard walls and plugins'),
                onClick: () => {
                  setMoreOpen(false)
                  navigateTab('extensions')
                },
              },
              h('span', { className: 'cui-pop-item-main', style: !view.settingsOpen && curTabKey === 'extensions' ? { color: 'var(--cui-accent)', fontWeight: 600 } : undefined },
                h(Icon, { name: 'puzzle', size: 13.5, className: 'cui-pop-ico' }),
                h('span', null, bi('DIY 工坊', 'DIY workshop'))),
              !view.settingsOpen && curTabKey === 'extensions'
                ? h('span', { style: { fontSize: 10.5, color: 'var(--cui-accent)' } }, bi('当前', 'Active'))
                : null),
              h('button', {
                type: 'button',
                className: 'cui-pop-item',
                'data-pop-tool': 'portability',
                'data-cui-tip': bi('导出脱敏配置包、跨端恢复备份与查看回滚点', 'Export redacted ZIP backups, migrate or rollback'),
                onClick: () => {
                  setMoreOpen(false)
                  navigateTab('portability')
                },
              },
              h('span', { className: 'cui-pop-item-main', style: !view.settingsOpen && curTabKey === 'portability' ? { color: 'var(--cui-accent)', fontWeight: 600 } : undefined },
                h(Icon, { name: 'package', size: 13.5, className: 'cui-pop-ico' }),
                h('span', null, bi('备份与迁移', 'Backup & Transfer'))),
              !view.settingsOpen && curTabKey === 'portability'
                ? h('span', { style: { fontSize: 10.5, color: 'var(--cui-accent)' } }, bi('当前', 'Active'))
                : null),
            )
          : null,
        h('div', { className: 'cui-pop-sep' }),
        h('button', {
          type: 'button',
          className: 'cui-pop-item',
          onClick: () => {
            setMoreOpen(false)
            void refresh()
            if (curTabKey === 'archive') void loadArchives(true)
            else void loadChiefView(false)
          },
        },
        h('span', { className: 'cui-pop-item-main' },
          h(Icon, { name: 'refresh', size: 13.5, className: 'cui-pop-ico' }),
          h('span', null, bi('刷新状态', 'Refresh')))),
        h('button', {
          type: 'button',
          className: 'cui-pop-item',
          onClick: () => {
            setMoreOpen(false)
            if (isPage) openChiefInRightbar()
            else openChiefInMainPage()
          },
        },
        h('span', { className: 'cui-pop-item-main' },
          h(Icon, { name: isPage ? 'sidebarRight' : 'maximize', size: 13.5, className: 'cui-pop-ico' }),
          h('span', null, isPage ? bi('切回右侧栏', 'Switch to Sidebar') : bi('在主页面全屏打开', 'Open Full Page')))),
        h('button', {
          type: 'button',
          className: 'cui-pop-item',
          onClick: () => {
            setMoreOpen(false)
            if (inConversationView) {
              if (typeof openView === 'function') {
                try { openView('chat', ''); return } catch {}
              }
              if (switchConversationView('chat')) return
            }
            if (closeChief()) return
            if (isPage) { selectPanel(null); return }
            patch({ open: false })
          },
        },
        h('span', { className: 'cui-pop-item-main' },
          h(Icon, { name: isPage ? 'arrowLeft' : 'panelClose', size: 13.5, className: 'cui-pop-ico' }),
          h('span', null, isPage ? bi('回到对话', 'Back to Chat') : bi('收起面板', 'Collapse Panel')))),
      )
    : null

  const bannersNode = h(
    React.Fragment,
    null,
    cursorText && (!isSimpleMode || cursorBlocked)
      ? h(
          'div',
          {
            className: 'cui-banner',
            'data-tone': cursorBlocked ? 'danger' : undefined,
            style: { cursor: 'pointer' },
            onClick: () => {
              const targetTask = (board.cursor.expectedTaskId && tasks.find(t => t && t.id === board.cursor.expectedTaskId))
                || tasks.find(t => t && (cursorBlocked ? t.status === 'blocked' : t.status === 'doing'))
              if (targetTask) focusObjectiveInPyramid(targetTask.id)
              else patch({ tab: 'tasks', taskBoardMode: 'beam', settingsOpen: false })
            },
          },
          h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, cursorText),
        )
      : null,
    !isSimpleMode && curTabKey !== 'chief' && curTabKey !== 'peers' && liveActivityText
      ? h(
          'div',
          {
            className: 'cui-banner',
            style: { cursor: 'pointer', color: 'var(--cui-muted)', fontSize: 11 },
            title: Array.isArray(liveAct && liveAct.recentFiles) && liveAct.recentFiles.length
              ? bi('最近改动：', 'Recent files: ') + liveAct.recentFiles.join(', ')
              : bi('主会话工具执行脉搏（零模型开销）', 'Zero-token live tool pulse'),
            onClick: () => patch({ tab: 'tasks', taskBoardMode: 'beam', settingsOpen: false }),
          },
          h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, liveActivityText),
        )
      : null,
    h(
      'div',
      { className: 'cui-top-alerts-zone', 'data-cui-top-alerts': '1', key: view.sessionId },
      guardReminder && guardReminder.disabled
        ? h(
            'div',
            { className: 'cui-banner', 'data-tone': 'warn', 'data-cui-safety-reminder': '1' },
            h('span', null, guardReminder.globalDisabled
              ? bi('全局安全护栏已关闭', 'Global safety guard is off')
              : bi('本对话安全护栏已关闭', 'Session safety guard is off')),
            h('button', {
              type: 'button',
              className: 'cui-btn',
              'data-tone': 'primary',
              onClick: () => void updateSecConfig(
                guardReminder.globalDisabled
                  ? { globalSafetyGuardEnabled: true, ...(guardReminder.sessionDisabled ? { tacticalModes: { safetyGuardEnabled: true } } : {}) }
                  : { tacticalModes: { safetyGuardEnabled: true } },
              ),
            }, bi('恢复护栏', 'Re-enable')),
          )
        : null,
      h('div', {
        className: 'cui-alert-list',
        onToggleCapture: e => {
          const opened = e.target
          if (opened.parentElement !== e.currentTarget || !opened.open) return
          for (const panel of e.currentTarget.querySelectorAll(':scope > details[open]')) {
            if (panel !== opened) panel.open = false
          }
        },
      },
        pendingSuggestions.length > 0 && h('details', { className: 'cui-notice', 'data-priority': needsDecision ? 'decision' : 'normal' },
          h('summary', null, needsDecision ? bi('等你决定', 'Your decision') : bi('行动建议', 'Suggestions'), ' · ', pendingSuggestions.length),
          h(SuggestionBanner, { view })),
        meta.sessionEnabled && meta.receipts && !meta.missionMeta?.retired
          ? h(CuiReceiptSummary, { key: view.sessionId, view, expert: !isSimpleMode }) : null,
        h(CuiMissionBanner, { view, board }),
      !isSimpleMode && view.tab === 'chief' && backgroundJobs.length > 0
        ? h('button', {
            type: 'button', className: 'cui-banner cui-job-link', 'data-cui-host-jobs-banner': '1',
            onClick: () => patch({ tab: 'peers', settingsOpen: false }),
          },
          h('span', null, bi(`后台作业 ${backgroundJobs.length} 项`, `Background jobs ${backgroundJobs.length}`)),
          h('span', { className: 'cui-job-label', title: backgroundJobs[0].label }, backgroundJobs[0].label),
          h('span', null, bi('查看协同', 'View activity')),
        ) : null,
      ),
    ),
    h(SearchDrawer, { view }),
    view.sessionId && meta.sessionEnabled === false && !(meta.missionMeta && meta.missionMeta.retired)
      ? h(
          'div',
          { className: 'cui-banner' },
          h('span', { style: { color: 'var(--cui-muted)' } }, useConversation ? bi('当前已停用，可先写草稿。', 'Off · Drafts only') : bi('本对话未启用参谋长，插件拦截已关闭。', 'Chief and its checks are off in this chat.')),
          h('button', {
            type: 'button',
            className: 'cui-btn',
            'data-tone': 'primary',
            onClick: handleSessionMuteToggle,
          }, bi('启用参谋长', 'Enable Chief')),
        )
      : null,
    view.sessionId && meta.sessionEnabled !== false && isExplicitlyStopped && (!isSimpleMode || useConversation)
      ? h(
          'div',
          { className: 'cui-banner' },
          h('span', { style: { color: 'var(--cui-muted)' } }, bi('已急停暂停', 'Stopped')),
          h('button', {
            type: 'button',
            className: 'cui-btn',
            'data-tone': 'primary',
            onClick: () => void updateSecConfig({ sessionEnabled: true, runMode: 'patrol', paceMode: 'smart' }),
          }, bi('恢复巡检', 'Resume patrol')),
        )
      : null,
    view.staleBackendDetected && !view.staleBackendDismissed
      ? h(
          'div',
          { className: 'cui-banner', 'data-tone': 'warn' },
          h('span', null, `⚠ 后台还在跑旧版本（面板 v${EXPECTED_BACKEND_BUILD}），重启 DSH 后生效。`),
          h('button', {
            type: 'button',
            className: 'cui-btn',
            'aria-label': bi('关闭提示', 'Dismiss notice'),
            'data-cui-tip': bi('暂不提示此版本更新通知', 'Dismiss this notice'),
            onClick: () => patch({ staleBackendDismissed: true }),
          }, '×'),
        )
      : null,
    view.hostCompat && view.hostCompat.present && view.hostCompat.namedSubagentsSupported === false && !view.hostCompatDismissed
      ? h(
          'div',
          { className: 'cui-banner', 'data-tone': 'warn' },
          h('span', null, `⚠ ${view.hostCompat.warning || '当前 DSH 版本过旧，不支持命名子代理。'}`),
          h('button', {
            type: 'button',
            className: 'cui-btn',
            'aria-label': bi('关闭提示', 'Dismiss warning'),
            'data-cui-tip': bi('关闭兼容性提示', 'Dismiss compatibility warning'),
            onClick: () => patch({ hostCompatDismissed: true }),
          }, '×'),
        )
      : null,
    (view.error || view.networkError)
      ? h(
          'div',
          { className: 'cui-banner', 'data-tone': 'danger', style: { background: STATUS_BG.blocked } },
          h('span', null, /^failed to fetch$/i.test(String(view.error || view.networkError).trim())
            ? bi('与本地服务暂时断开连接，正在自动重连…', 'Reconnecting to local service…')
            : (view.error || view.networkError)),
          h('button', {
            type: 'button',
            className: 'cui-btn',
            'aria-label': bi('清除报错提示', 'Dismiss error'),
            'data-cui-tip': bi('关闭报错提示条', 'Dismiss error banner'),
            onClick: () => patch({ error: '', networkError: '' }),
          }, '×'),
        )
      : null,
  )

  const ledger = (view.secView && view.secView.llmLedger) || meta.llmLedgerSummary || {}
  const ledgerBuckets = (ledger && ledger.buckets) || {}
  const deskCap = Math.max(1, Number((view.archiveDesktop && view.archiveDesktop.maxItems) || (archMeta && archMeta.desktopMaxItems)) || 6)
  const advState = meta.advisorConsults || (view.secView && view.secView.advisorConsults) || null
  const advHist = advState && Array.isArray(advState.history) ? advState.history : []
  const advAct = advState && advState.active && typeof advState.active === 'object' ? advState.active : null
  const advTotal = advHist.length + (advAct ? 1 : 0)
  const advLatest = advAct || (advHist.length > 0 ? advHist[advHist.length - 1] : null)
  const advLatestSec = advLatest ? Math.max(0, Math.round((Number(advLatest.elapsedMs) || 0) / 1000)) : 0
  const advTone = meta.advisorEnabled === false || meta.advisorDisabled === true || meta.modelRef === '__none__'
    ? 'muted'
    : (advAct ? 'running' : (advTotal > 0 ? 'ready' : 'idle'))
  const advSummary = meta.advisorEnabled === false
    ? bi('全局已暂停', 'Global Off')
    : ((meta.advisorDisabled === true || meta.modelRef === '__none__')
        ? bi('本对话已关', 'Off Here')
        : (advAct
            ? bi('把关中…', 'Reviewing…')
            : (advTotal > 0
                ? `${advTotal} ${bi('次', 'x')}${advLatestSec > 0 ? ` · ${advLatestSec}s` : ''}${advLatest && advLatest.truncated ? ` · ${bi('截断', 'Trimmed')}` : ''}`
                : bi('待命 · 0 次', 'Ready · 0'))))
  const CUI_RUNMODE_CARDS = [
    {
      key: 'off',
      titleZh: '手动响应',
      titleEn: 'Manual',
      descZh: '平时静默不耗额度，仅在你主动提问或操作时响应',
      descEn: 'Idle until you explicitly ask',
    },
    {
      key: 'patrol',
      titleZh: '自动巡检',
      titleEn: 'Patrol',
      descZh: '平时静默不耗额度，仅在报错、断线或触发拦截规则时介入',
      descEn: 'Zero idle cost; intervenes on errors, drops or guard blocks',
    },
    {
      key: 'managed',
      titleZh: '自动托管',
      titleEn: 'Managed',
      descZh: '持续跟进进度与整理，空闲超时或达到预算上限后自动停止',
      descEn: 'Stops on idle timeout or budget limit',
    },
  ]



  const renderUsagePopover = (bottomPos = false) => renderShellUsagePopover({
    meta, isSimpleMode, usageOpen, setUsageOpen, isChiefMuted, handleSessionMuteToggle,
    ledger, ledgerBuckets, deskCap, openCount, tasks, archiveBadge, extMemBadge,
    advAct, advTone, advSummary,
    runModeCards: CUI_RUNMODE_CARDS, curRunMode,
    navigateTab,
  }, bottomPos)

  const stageNode = h(
    'div',
    { className: 'cui-stage' },
    h(CuiWaveField, { theme: v3Theme }),
    h(ChiefErrorBoundary, { key: (view.tab || 'chief') + ':' + (view.sessionId || 'none') }, bodyNode),
    (!simpleHome && showVoiceStage) ? voiceStageNode : null,
  )

  if (simpleHome) {
    const onClose = () => {
      if (inConversationView) {
        if (typeof openView === 'function') {
          try { openView('chat', ''); return } catch {}
        }
        if (switchConversationView('chat')) return
      }
      if (!closeChief()) {
        if (isPage) selectPanel(null)
        else patch({ open: false })
      }
    }
    const onOpenModelSlot = (slotKey = 'chief') => {
      const targetSlot = slotKey === 'advisor' ? 'advisor' : 'chief'
      const sameOpen = Boolean(view.secModelMenuOpen && (view.secModelMenuSlot || 'chief') === targetSlot && !view.secModelMenuPos)
      patch({
        secModelMenuOpen: !sameOpen,
        secModelMenuSlot: targetSlot,
        secModelMenuPos: null,
        secPaceMenuOpen: false,
        secPermMenuOpen: false,
        tacticalMenuOpen: false,
      })
      if (!sameOpen) void loadChiefModels(true)
    }
    return h(React.Fragment, null,
      h('div', { className: 'cui-root c4-root', 'data-cui-theme': v3Theme, 'data-c4-page': isPage ? '1' : '0' },
        h(SimpleStyle, null),
      briefOpen
        ? h('header', { className: 'c4-head' }, h('button', {
            type: 'button', onClick: () => setBriefOpen(false),
          }, h(Icon, { name: 'arrowLeft', size: 15 }), bi('返回对话', 'Back to chat')))
        : h(SimpleHeader, {
            key: view.sessionId, view, board, name: chiefNameText, version: EXPECTED_BACKEND_BUILD, githubStarNode, isPage, onClose,
            dotState,
            brandNameNode: renderChiefPatButton('c4-head-name'),
            onLayout: () => {
              if (isPage) return openChiefInRightbar()
              runtimeRefs.simplePageRequest = {
                session: view.sessionId, epoch: view.sessionEpoch, at: Date.now(),
              }
              return openChiefInMainPage()
            },
            onExpert: () => { setUsageOpen(false); saveUiExperienceMode('expert') },
            onOpenModelSlot,
            onOpenCollab,
            onResetChat: () => void resetSimpleChiefChat(),
            onToggleSession: handleSessionMuteToggle,
            onStopActive: () => {
              const teamRunning = view.c4Team?.sid === view.sessionId && ['running', 'decision'].includes(view.c4Team?.run?.status)
              if (teamRunning) void syncTeam('stop')
              if (meta.runMode === 'managed' || meta.tacticalModes?.intervention) return onStopManaged()
            },
            onResumeStopped,
            onRestoreSafetyGuard,
            onAuditLog: () => patch({ auditLogModalOpen: true }),
            themes: CUI_THEME_ORDER.map(key => ({
              key, active: key === v3Theme, label: bi(CUI_THEMES[key].shortZh, CUI_THEMES[key].shortEn),
            })),
            onTheme: onSelectV3Theme,
            v3Theme,
            onClaudeFont: saveClaudeFont,
            onOpenDiy: openSimpleDiyModal,
            onClearDiy: () => clearCustomSkin(),
            onFontScale: saveFontScale,
            onUpdateConfig: updateSecConfig,
          }),
      !useConversation && renderUsagePopover(),
      !useConversation && h('div', { className: 'c4-alerts' }, bannersNode),
      stageNode,
      briefOpen && h(ChiefComposerBar, { view, barRef: secBarRef, board }),
      h(C4CollabDrawer, {
        view,
        open: collabDrawer.open,
        focusSection: collabDrawer.section,
        onClose: () => setCollabDrawer({ open: false, section: '' }),
        onStopManaged,
      }),
      h(ModelPickerPopover, { view, simple: true }),
      h(CuiTooltipLayer, null),
      renderPatOverlay()),
      showVoiceStage ? voiceStageNode : null)
  }

  const { renderLeftRail, renderTopToolIcons } = buildShellRailRenderers({
    view,
    meta,
    mode: { isSimpleMode },
    nav: {
      curTabKey, isCustomNav, visiblePrimaryNav, visibleToolKeys,
      extMemBadge, justDraggedUntilRef,
      navigateTab, navBadgeCount,
      bindBarContainerDropProps, bindBarDragProps, bindRemoveDropProps,
    },
    menus: { moreModulesOpen, setMoreOpen, setUsageOpen, setMoreModulesOpen },
    host: { renderSlot, childSlotPrefix },
  })

  const moreModulesPopoverNode = renderShellMoreModulesPopover({
    view,
    open: moreModulesOpen,
    setOpen: setMoreModulesOpen,
    tasks,
    nav: {
      dragNav, diyZoneOver, setDiyZoneOver, curTabKey, isTopTabArch,
      customNavCfg, isCustomNav, pinnedPrimarySet, pinnedToolsSet,
      fallbackCurrentForDiy, navigateTab, navBadgeCount,
      parseDragPayload, clearDragState, startDragSession, liveSwapNav,
    },
  })

  const headerUtilityProps = {
    view,
    meta,
    mode: { isSimpleMode, uiExperienceMode, curTabKey, isTtsActive },
    menus: { moreOpen, setMoreOpen, setUsageOpen, setMoreModulesOpen, setAddSignals },
    counts: { tasks, voicePendingCount, voiceOtherPendingCount },
    actions: { renderChiefMutePill, toggleVoiceAction },
  }

  return renderShellThemeLayout({
    view,
    board,
    v3Theme,
    header: { setMoreOpen, usageOpen, setUsageOpen, meta, activeTitle, renderPatOverlay, renderBrandIdentity, effBadge, modelShort, toggleVoiceAction, utilityProps: headerUtilityProps },
    nav: { justDraggedUntilRef, extMemBadge, curTabKey, visiblePrimaryNav, navigateTab, navBadgeCount, activeRailSub, bindBarContainerDropProps, bindBarDragProps, renderLeftRail, renderTopToolIcons },
    content: { showFullComposer, collapsedBlockerDock, bannersNode, ledger, stageNode },
    overlays: { morePopoverNode, renderUsagePopover, moreModulesPopoverNode },
    host: { renderSlot, childSlotPrefix, secBarRef, setComposerExpanded },
  })
}

function renderShellUsagePopover(props, bottomPos = false) {
  const {
    meta, isSimpleMode, usageOpen, setUsageOpen, isChiefMuted, handleSessionMuteToggle,
    ledger, ledgerBuckets, deskCap, openCount, tasks, archiveBadge, extMemBadge,
    advAct, advTone, advSummary,
    runModeCards: CUI_RUNMODE_CARDS, curRunMode,
    navigateTab,
  } = props
  return (usageOpen
    ? h(
        'div',
        {
          className: 'cui-usage-popover',
          'data-pos': bottomPos ? 'bottom' : 'top',
          onClick: e => e.stopPropagation(),
        },
        h(
          'div',
          { className: 'cui-mode-pop-mute' },
          h(
            'div',
            { className: 'cui-mode-pop-mute-info' },
            h('span', { className: 'cui-mode-pop-mute-title' }, bi('本对话状态', 'This Chat')),
            h(
              'span',
              { className: 'cui-mode-pop-mute-sub' },
              isChiefMuted
                ? bi('本对话未启用参谋长，拦截已关闭', 'Chief and its checks are off')
                : bi('停用后，本对话不再拦截', 'Disabling also stops checks here'),
            ),
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'cui-btn',
              'data-cui-session-mute-btn': '1',
              'data-tone': isChiefMuted ? 'primary' : undefined,
              onClick: handleSessionMuteToggle,
            },
            isChiefMuted ? bi('启用参谋长', 'Enable') : bi('停用参谋长', 'Disable Chief'),
          ),
        ),
        !isSimpleMode
          ? h(
              React.Fragment,
              null,
              h('div', { className: 'cui-mode-pop-hd' },
                h('span', null, bi('工作模式', 'Work Mode')),
                h('span', { className: 'cui-mode-pop-scope' }, bi('当前窗口', 'This Chat'))),
              h(
                'div',
                { className: 'cui-mode-pop-list' },
                CUI_RUNMODE_CARDS.map(opt => {
                  const isCur = !isChiefMuted && curRunMode === opt.key
                  return h(
                    'button',
                    {
                      key: opt.key,
                      type: 'button',
                      className: 'cui-mode-opt',
                      'data-cui-runmode-opt': opt.key,
                      'data-active': isCur ? '1' : '0',
                      onClick: () => {
                        setUsageOpen(false)
                        if (opt.key === 'managed' && curRunMode !== 'managed') {
                          patch({ autoPilotConfirmOpen: true, secPaceMenuOpen: false })
                          return
                        }
                        patch({ secPaceMenuOpen: false })
                        void updateSecConfig({
                          sessionEnabled: true,
                          runMode: opt.key,
                          ...(opt.key === 'off' ? { paceMode: 'manual', autoPilot: false } : { paceMode: 'smart' }),
                        })
                      },
                    },
                    h('div', { className: 'cui-mode-opt-top' },
                      h('span', null, bi(opt.titleZh, opt.titleEn)),
                      isCur ? h('span', { className: 'cui-mode-opt-tag' }, bi('当前', 'Active')) : null),
                    h('div', { className: 'cui-mode-opt-desc' }, bi(opt.descZh, opt.descEn)),
                  )
                }),
              ),
            )
          : null,
        h('div', { className: 'cui-pop-sep' }),
        h(
          'div',
          { className: 'cui-usage-section' },
          h('div', { className: 'cui-usage-pop-hd' },
            h('span', null, isSimpleMode ? bi('本对话概览', 'Chat Overview') : bi('工作台概览 & 用量', 'Workbench & Usage')),
            h('span', { className: 'cui-usage-pop-tok' }, `${ledger.totalCalls || 0} ${bi('次', 'x')} · ${Math.round((Number(ledger.totalTokens) || 0) / 1000)}K`)),
          h(
            'div',
            { className: 'cui-usage-grid' },
            h('button', {
              type: 'button',
              className: 'cui-usage-cell',
              'data-cui-tip-title': bi('待办任务（当前进度）', 'Open & Total Tasks'),
              'data-cui-tip': bi('任务板进度（未完成 / 总数），点此切到「任务」页。', 'Progress of the task board (open / total). Click to jump to the Tasks tab.'),
              onClick: () => { setUsageOpen(false); navigateTab('tasks') },
            },
            h('span', null, bi('待办任务', 'Tasks')),
            h('b', null, `${openCount} / ${tasks.length}`)),
            !isSimpleMode
              ? h('button', {
                  type: 'button',
                  className: 'cui-usage-cell',
                  'data-cui-tip-title': bi('认知桌面（在读资料）', 'Cognitive Desk'),
                  'data-cui-tip': bi('当前置顶桌面的共享资料数（上限 6 份），点此切到「资料」页调整。', 'Pinned playbooks shared live with @lead (up to 6). Click to open Docs.'),
                  onClick: () => { setUsageOpen(false); navigateTab('archive') },
                },
                h('span', null, bi('认知桌面', 'Desk')),
                h('b', null, `${archiveBadge}/${deskCap}`))
              : null,
            !isSimpleMode
              ? h('button', {
                  type: 'button',
                  className: 'cui-usage-cell',
                  'data-cui-tip-title': bi('私密记忆（外接连接器）', 'Private Memory Connectors'),
                  'data-cui-tip': bi('参谋长独立记忆与外接连接器状态（不占主对话空间），点此去「记忆」页管理。', 'Status of Chief private memory & connectors (0-byte isolated). Click to open Memory.'),
                  onClick: () => { setUsageOpen(false); navigateTab('extmem') },
                },
                h('span', null, bi('私密记忆', 'Memory')),
                h('b', null, extMemBadge ? bi('就绪', 'ON') : bi('待机', 'Idle')))
              : null,
            h('button', {
              type: 'button',
              className: 'cui-usage-cell',
              'data-cui-tip-title': bi('费用账本（本对话用量）', 'Usage & Budget Ledger'),
              'data-cui-tip': bi('参谋长本对话累计 Token（不含主模型），点此调上限。', 'Cumulative Chief LLM tokens in this chat (excludes main chat). Click to open Settings.'),
              onClick: () => { setUsageOpen(false); patch({ settingsOpen: true, settingsSubTab: 'safety' }) },
            },
            h('span', null, isSimpleMode ? bi('本局用量', 'Usage') : bi('费用账本', 'Budget')),
            h('b', null, `${Math.round((Number(ledger.totalTokens) || 0) / 1000)}K`)),
          ),
          h('div', {
            className: 'cui-usage-advisor-row',
            'data-cui-advisor-usage': '1',
            'data-tone': advTone,
          },
          h('button', {
            type: 'button',
            style: {
              flex: 1,
              minWidth: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 6,
              border: 'none',
              background: 'transparent',
              color: 'inherit',
              font: 'inherit',
              padding: 0,
              cursor: 'pointer',
              textAlign: 'left',
            },
            'data-cui-tip-title': bi('🩺 顾问把关（独立只读顾问）', '🩺 Advisor Review (Read-Only)'),
            'data-cui-tip-meta': bi('四档权限通用', 'All Tiers L0–L3'),
            'data-cui-tip': bi('主对话遇关键节点向独立只读顾问请求第二意见，L0–L3 通用，不改代码。', 'Main chat asks a read-only advisor model for a second opinion at key points (all tiers L0–L3).'),
            onClick: () => {
              setUsageOpen(false)
              if (meta.advisorEnabled === false) patch({ settingsOpen: true, settingsSubTab: 'safety' })
              else navigateTab('chief')
            },
          },
          h('span', null, `🩺 ${bi('顾问把关', 'Advisor Consults')}`),
          h('b', { className: 'cui-usage-advisor-val' }, advSummary)),
          (meta.advisorEnabled !== false && meta.advisorDisabled !== true && !advAct)
            ? h('button', {
                type: 'button',
                className: 'dnb-ghost-btn',
                style: { flexShrink: 0, fontSize: 10.5, padding: '2px 7px', marginLeft: 6 },
                'data-cui-usage-advisor-trigger': '1',
                'data-cui-tip': bi('立即让独立只读顾问给当前工作把关一次', 'Trigger an immediate read-only advisor review now'),
                onClick: e => {
                  e.stopPropagation()
                  setUsageOpen(false)
                  navigateTab('chief')
                  void triggerAdvisorConsultApi({ stage: 'general' })
                },
              }, bi('立即把关', 'Review'))
            : null),
          !isSimpleMode
            ? h('div', { className: 'cui-usage-buckets' },
                h('span', {
                  className: 'cui-usage-bucket-item',
                  'data-cui-usage-bucket': 'chat',
                  'data-cui-tip-title': bi('对话次数', 'Chat Calls'),
                  'data-cui-tip-meta': bi('人工交互', 'Direct'),
                  'data-cui-tip': bi('你在侧栏提问、下指令或语音聊天的调用次数。', 'Model calls triggered when you directly ask or voice-chat with Chief.'),
                }, `${bi('对话', 'Chat')} ${(ledgerBuckets.chat && ledgerBuckets.chat.calls) || 0}`),
                h('span', { 'aria-hidden': 'true' }, '·'),
                h('span', {
                  className: 'cui-usage-bucket-item',
                  'data-cui-usage-bucket': 'review',
                  'data-cui-tip-title': bi('后台巡检次数', 'Background Review Calls'),
                  'data-cui-tip-meta': bi('巡检 / 托管', 'Patrol / Managed'),
                  'data-cui-tip': bi('后台自动复盘、排障核验与巡检的调用次数（手动响应时为 0）。', 'Background review calls for progress, errors & guardrails (0 in Manual mode).'),
                }, `${bi('巡检', 'Review')} ${(ledgerBuckets.review && ledgerBuckets.review.calls) || 0}`),
                h('span', { 'aria-hidden': 'true' }, '·'),
                h('span', {
                  className: 'cui-usage-bucket-item',
                  'data-cui-usage-bucket': 'dream',
                  'data-cui-tip-title': bi('梦境漫游（空闲整理）', 'Dream Roam (Idle Tidying)'),
                  'data-cui-tip-meta': bi('托管空闲整理', 'Idle Consolidation'),
                  'data-cui-tip': bi('自动托管空闲时，后台将零散记录与结论整理进记忆或资料的次数。', 'Idle-time consolidation in Managed mode into Memory & Wiki docs.'),
                }, `${bi('梦境', 'Dream')} ${(ledgerBuckets.dream && ledgerBuckets.dream.calls) || 0}`),
              )
            : null,
          !isSimpleMode
            ? h('button', {
                type: 'button',
                className: 'cui-posture-mode-link',
                'data-cui-usage-exp-btn': '1',
                onClick: () => {
                  setUsageOpen(false)
                  saveUiExperienceMode('simple')
                },
              }, bi('✨ 想简化界面？切回精简视图 →', '✨ Simplify controls? Switch back to Simple View →'))
            : null,
        ),
      )
    : null)
}


function buildShellRailRenderers({
  view,
  meta,
  mode,
  nav,
  menus,
  host,
}) {
  const { isSimpleMode } = mode
  const {
    curTabKey, isCustomNav, visiblePrimaryNav, visibleToolKeys,
    extMemBadge, justDraggedUntilRef,
    navigateTab, navBadgeCount,
    bindBarContainerDropProps, bindBarDragProps, bindRemoveDropProps,
  } = nav
  const { moreModulesOpen, setMoreOpen, setUsageOpen, setMoreModulesOpen } = menus
  const { renderSlot, childSlotPrefix } = host

  const toolMetaByKeyMap = new Map(CUI_TOOL_NAV_META.map(t => [t.key, t]))

  const renderToolIconBtn = (toolKey, btnClass, iconSize, withZenGlide = false, horizontal = false) => {
    const spec = toolMetaByKeyMap.get(toolKey)
    if (!spec) return null
    const isCur = spec.key === 'settings'
      ? Boolean(view.settingsOpen)
      : (!view.settingsOpen && curTabKey === spec.key)
    return h(
      'button',
      {
        key: spec.key,
        type: 'button',
        className: btnClass,
        ...(spec.kind === 'tab' ? { 'data-tab': spec.key } : {}),
        ...(spec.key === 'settings' ? { 'data-tool-key': spec.key } : {}),
        'data-active': isCur ? '1' : '0',
        'aria-label': bi(spec.zh, spec.en),
        'data-cui-tip-title': bi(spec.tipTitleZh, spec.tipTitleEn),
        ...(spec.tipMetaZh ? { 'data-cui-tip-meta': bi(spec.tipMetaZh, spec.tipMetaEn) } : {}),
        'data-cui-tip': bi(spec.tipZh, spec.tipEn) + ' · ' + bi('按住拖动换序', 'Drag to reorder'),
        ...bindBarDragProps('tools', spec.key, false),
        onClick: () => {
          if (Date.now() < justDraggedUntilRef.current) return
          if (spec.key === 'settings') patch({ settingsOpen: !view.settingsOpen })
          else navigateTab(spec.key)
        },
      },
      withZenGlide && isCur ? h('span', { className: 'cui-prm-glide', 'aria-hidden': 'true' }) : null,
      h(Icon, { name: spec.icon, size: iconSize }),
    )
  }

  const showMoreModulesBtn = !isSimpleMode || isCustomNav

  const renderLeftRail = (withZenGlide = false) => h(
    'aside',
    {
      className: withZenGlide ? 'cui-rail cui-prm-rail' : 'cui-rail',
      'aria-label': bi('主导航', 'Navigation'),
      ...bindBarContainerDropProps(),
    },
    visiblePrimaryNav.map(nav => {
      const isCur = !view.settingsOpen && curTabKey === nav.key
      const cnt = navBadgeCount(nav.key)
      const memOff = nav.key === 'extmem' && !extMemBadge
      const isLocked = nav.key === 'chief'
      return h(
        'button',
        {
          key: nav.key,
          type: 'button',
          className: withZenGlide ? 'cui-rail-btn cui-prm-rail-btn' : 'cui-rail-btn',
          'data-tab': nav.key,
          'data-active': isCur ? '1' : '0',
          ...(memOff ? { 'data-mem-off': '1' } : {}),
          'aria-label': `${bi(nav.zh, nav.en)} ${bi(nav.subZh, nav.subEn)}`,
          'data-cui-tip-title': bi(nav.tipTitleZh, nav.tipTitleEn),
          'data-cui-tip-meta': bi(nav.tipMetaZh, nav.tipMetaEn),
          'data-cui-tip': isLocked
            ? bi(nav.tipZh, nav.tipEn)
            : `${bi(nav.tipZh, nav.tipEn)} · ${bi('按住拖动换序，或拖到 ⊞ 收起', 'Drag to reorder, or drop on ⊞ to remove')}`,
          ...bindBarDragProps('primary', nav.key, isLocked),
          onClick: () => {
            if (Date.now() < justDraggedUntilRef.current) return
            navigateTab(nav.key)
          },
        },
        withZenGlide && isCur ? h('span', { className: 'cui-prm-glide', 'aria-hidden': 'true' }) : null,
        h(Icon, { name: nav.icon, size: 15.5 }),
        !isSimpleMode && h('span', { className: 'cui-rail-caption', 'aria-hidden': 'true' },
          ({ chief: bi('看板', 'Home'), tasks: bi('任务', 'Map'), missions: bi('任务线', 'Plans'), peers: bi('协同', 'Team'), archive: bi('资料', 'Docs'), extmem: bi('记忆', 'Mem') })[nav.key] || bi(nav.zh, nav.en)),
        cnt > 0 ? h('span', { className: 'cui-rail-cnt' }, cnt > 99 ? '99+' : String(cnt)) : null,
      )
    }),
    renderChiefChildSlot(renderSlot, `${childSlotPrefix}.tabs`, { view, meta, activeTab: curTabKey, navigateTab }),
    h('div', { className: 'cui-rail-spacer' }),
    h('div', { className: 'cui-rail-div' }),
    visibleToolKeys.map(toolKey => renderToolIconBtn(
      toolKey,
      withZenGlide ? 'cui-rail-btn cui-prm-rail-btn' : 'cui-rail-btn',
      15,
      withZenGlide,
      false,
    )),
    showMoreModulesBtn
      ? h(
          'button',
          {
            type: 'button',
            className: withZenGlide ? 'cui-rail-btn cui-prm-rail-btn' : 'cui-rail-btn',
            'data-cui-more-modules-btn': '1',
            'data-active': moreModulesOpen ? '1' : '0',
            'aria-label': bi('更多功能与边栏 DIY', 'All Modules & Sidebar DIY'),
            'data-cui-tip-title': bi('更多功能 & 拖拽 DIY 边栏', 'Modules & Drag DIY'),
            'data-cui-tip-meta': bi('拖动放/撤/换序', 'Drag Pin / Order'),
            'data-cui-tip': bi('点击打开双区拖拽面板；也可直接把边栏图标拖到此处收起。', 'Open drag-and-drop DIY drawer, or drop an icon here to unpin.'),
            ...bindRemoveDropProps(),
            onClick: e => {
              if (e && e.stopPropagation) e.stopPropagation()
              setMoreOpen(false)
              setUsageOpen(false)
              setMoreModulesOpen(v => !v)
            },
          },
          withZenGlide && moreModulesOpen ? h('span', { className: 'cui-prm-glide', 'aria-hidden': 'true' }) : null,
          renderShellMoreGridSvg(15),
        )
      : null,
  )

  const renderTopToolIcons = (btnClass, iconSize = 13.5) => h(
    React.Fragment,
    null,
    visibleToolKeys.map(toolKey => renderToolIconBtn(toolKey, btnClass, iconSize, false, true)),
    showMoreModulesBtn
      ? h('button', {
          type: 'button',
          className: btnClass,
          'data-cui-more-modules-btn': '1',
          'data-active': moreModulesOpen ? '1' : '0',
          'aria-label': bi('更多功能与导航 DIY', 'More Modules & Nav DIY'),
          'data-cui-tip-title': bi('更多功能 & 拖拽 DIY 导航', 'Modules & Drag DIY'),
          'data-cui-tip': bi('打开双区拖拽面板自由挑选并排序图标，或把图标拖到此处收起。', 'Open drag-and-drop DIY drawer, or drop an icon here to unpin.'),
          ...bindRemoveDropProps(),
          onClick: e => {
            if (e && e.stopPropagation) e.stopPropagation()
            setMoreOpen(false)
            setUsageOpen(false)
            setMoreModulesOpen(v => !v)
          },
        }, renderShellMoreGridSvg(iconSize))
      : null,
  )

  return { renderLeftRail, renderTopToolIcons }
}
