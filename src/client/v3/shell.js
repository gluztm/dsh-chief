/**
 * src/client/v3/shell.js — V3 四套独立主题工作台外壳引擎 (`CuiWorkbench`)
 *
 * 根据当前 `v3Theme` 分派 4 套截然不同的 React 组件骨架（而非仅改 CSS）：
 *   1. `slate` & `custom-diy` (`原生简约`): 44px 机械停靠左轨 + 40px 硬件仪表顶栏 + 贴底凹槽输入栏
 *   2. `linen` (`温润纸感`): 无左侧轨！双层书页顶栏（下划线文字导航）+ 宽留白阅读区 + 暖纸浮卡圆钮输入区
 *   3. `glass`      (`晨雾琉璃`): 云母三岛悬浮布局（左导轨岛 + 独立悬浮圆角顶栏岛 + 主内容岛）+ 24px 悬浮输入胶囊
 *   4. `prism`     (`星夜幻想`): 52px 禅意晶石轨 (glide 滑块) + 38px 蚀刻顶条 + 四色折射输入坞 + 24px 光学状态底栏
 */

import { React, h } from '../react-runtime.js'
import {
  BRAND_NAME,
  EXPECTED_BACKEND_BUILD,
  RUN_MODE_OPTIONS,
  THINKING_EFFORT_OPTIONS,
  STATUS_BG,
} from '../constants.js'
import { bi, tabLabel, runModeMeta, effortMeta, chiefDisplayName, chiefShortName } from '../i18n.js'
import {
  patch,
  focusObjectiveInPyramid,
  selectPanel,
  openChiefInMainPage,
  openChiefInRightbar,
  switchConversationView,
  closeChief,
  openThemeStudio,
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
  loadArchives,
  refresh,
  fetchVoiceInboxApi,
} from '../api.js'
import { stopChiefSpeech } from '../tts.js'
import { Icon, ChiefErrorBoundary, SearchDrawer } from '../components/common.js'
import { ModelPickerPopover, SuggestionBanner, ThemeDiyWorkshop } from '../components/modals.js'
import { TasksTab } from '../tabs/tasks.js'
import { HandoffTab } from '../tabs/plan.js'
import { BoundariesTab } from '../tabs/boundaries.js'
import { ChiefTab, ChiefComposerBar } from '../tabs/chief.js'
import { PeersTab } from '../tabs/peers.js'
import { CUI_THEMES, CUI_THEME_ORDER, CUI_DEFAULT_THEME } from './themes.js'
import { CuiPageLeadBand, CuiTooltipLayer, cuiSegClassForTheme } from './page-chrome.js'
import { CuiMemoryView } from './memory-view.js'
import { CuiDocsView } from './docs-view.js'
import { CuiThemePickerGallery } from './theme-pickers.js'

const CUI_PRIMARY_NAV = [
  {
    key: 'chief',
    icon: 'sparkles',
    zh: '参谋',
    en: 'Chief',
    subZh: '汇报与建议',
    subEn: 'Briefing',
    tipTitleZh: '参谋长主工作台',
    tipTitleEn: 'Chief Briefing',
    tipMetaZh: '随时待命',
    tipMetaEn: 'Standby',
    tipZh: '查看参谋汇报、实时建议与对话沟通；默认只看、不动你的代码。',
    tipEn: 'View Chief status reports, proactive tips & chat. Read-only by default.',
  },
  {
    key: 'tasks',
    icon: 'list',
    zh: '任务',
    en: 'Tasks',
    subZh: '推进追踪',
    subEn: 'Progress',
    tipTitleZh: '任务进度看板',
    tipTitleEn: 'Task Board',
    tipMetaZh: '推进追踪',
    tipMetaEn: 'Live Flow',
    tipZh: '追踪主对话与子代理拆解的待办步骤、执行断点与卡点。',
    tipEn: 'Track steps, cursor progress & blockers across main chat and subagents.',
  },
  {
    key: 'peers',
    icon: 'network',
    zh: '协同',
    en: 'Peers',
    subZh: '协作编队',
    subEn: 'Squad',
    tipTitleZh: '多代理协作编队',
    tipTitleEn: 'Agent Squad',
    tipMetaZh: '团队视图',
    tipMetaEn: 'Multi-Agent',
    tipZh: '查看子代理、关联窗口及本机外部 CLI 的分工与派单状态。',
    tipEn: 'Inspect active subagents, linked windows & local CLI teammates.',
  },
  {
    key: 'archive',
    icon: 'archive',
    zh: '资料',
    en: 'Docs',
    subZh: '可复现经验与避坑',
    subEn: 'Playbooks & pitfalls',
    tipTitleZh: '经验与档案柜',
    tipTitleEn: 'Playbooks & Archives',
    tipMetaZh: '可递主对话',
    tipMetaEn: 'Shared Vault',
    tipZh: '存放可复现的排障步骤、避坑清单与专题 Wiki；平时 0 字节不打扰，按需放上桌面或递给主对话。',
    tipEn: 'Stores reusable playbooks, pitfalls & Wikis. 0-byte until pinned to Desk or relayed.',
  },
  {
    key: 'extmem',
    icon: 'brain',
    zh: '记忆',
    en: 'Memory',
    subZh: '大概细节与偏好',
    subEn: 'Light clues & prefs',
    tipTitleZh: '参谋专属记忆',
    tipTitleEn: 'Chief Private Memory',
    tipMetaZh: '仅参谋私密',
    tipMetaEn: '0-Byte Isolated',
    tipZh: '只记你的习惯偏好、沟通节奏与轻量线索；对主对话物理隔离 0 字节，有复用价值可一键沉淀为资料。',
    tipEn: 'Remembers habits & light clues privately (0-byte isolated from @lead). Promote lessons to Docs anytime.',
  },
]

export function CuiWorkbench({
  view,
  board,
  isPage,
  isDock,
  inConversationView,
  openView,
  secBarRef,
  composerExpanded,
  setComposerExpanded,
  v3Theme = CUI_DEFAULT_THEME,
  onSelectV3Theme,
  githubStarNode,
  voiceStageNode,
}) {
  const [moreOpen, setMoreOpen] = React.useState(false)
  const [viewTelemetry, setViewTelemetry] = React.useState({})
  const [addSignals, setAddSignals] = React.useState({ extmem: 0, archive: 0 })

  React.useEffect(() => {
    setMoreOpen(false)
  }, [view.tab, view.settingsOpen, view.themeOpen])

  React.useEffect(() => {
    if (!view.voiceInboxData) void fetchVoiceInboxApi()
  }, [])

  React.useEffect(() => {
    if (!moreOpen || typeof document === 'undefined') return undefined
    const close = () => setMoreOpen(false)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [moreOpen])

  const meta = view.chiefMeta || {}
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
  const voicePendingCount = Number((view.voiceInboxData && view.voiceInboxData.pendingCount) || 0)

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

  const curTabKey = view.tab === 'plan' ? 'tasks' : (view.tab || 'chief')
  const curNavMeta = CUI_PRIMARY_NAV.find(x => x.key === curTabKey)
  const chiefNameText = chiefDisplayName(view)
  const activeTitle = view.settingsOpen
    ? bi('偏好设置', 'Settings')
    : view.themeOpen
      ? bi('外观样式', 'Appearance')
      : curTabKey === 'boundaries'
        ? bi('安全边界', 'Guards')
        : (tabLabel(curTabKey) || chiefNameText)
  const pageContextSub = view.settingsOpen
    ? bi('偏好设置', 'Settings')
    : view.themeOpen
      ? bi('外观样式', 'Appearance')
      : curTabKey === 'boundaries'
        ? bi('安全边界', 'Guards')
        : (curTabKey !== 'chief' ? (tabLabel(curTabKey) || '') : '')

  const activeSub = view.settingsOpen
    ? bi('名称、通知与上限', 'Name & limits')
    : view.themeOpen
      ? ''
      : curTabKey === 'boundaries'
        ? bi('护栏与权限', 'Safety rules')
        : (curNavMeta ? bi(curNavMeta.subZh, curNavMeta.subEn) : '')

  const dotState = meta.stopped || meta.sessionEnabled === false
    ? 'idle'
    : (panelWorking ? 'working' : 'on')

  const renderBrandIdentity = (titleClass = 'cui-topbar-title') => h(
    React.Fragment,
    null,
    h('span', { className: 'cui-status-dot', 'data-state': dotState, 'aria-hidden': 'true' }),
    h('span', {
      className: `${titleClass} cui-chief-name`,
      'data-cui-tip-title': chiefNameText,
      'data-cui-tip': bi('当前参谋长称呼（可在「偏好设置」里随时自定义）。', 'Active Chief nickname (customizable in Settings).'),
    }, chiefNameText),
    h('span', {
      className: 'cui-head-ver',
      'data-stale': view.staleBackendDetected ? '1' : '0',
      'data-cui-tip-title': view.staleBackendDetected ? bi(`后台版本未同步 (v${EXPECTED_BACKEND_BUILD})`, 'Backend Restart Needed') : `${BRAND_NAME} v${EXPECTED_BACKEND_BUILD}`,
      'data-cui-tip': view.staleBackendDetected
        ? bi(`面板 v${EXPECTED_BACKEND_BUILD}，后台 ${meta.backendBuild || '旧版'}，重启 DSH 后完整生效。`, `Panel v${EXPECTED_BACKEND_BUILD}, backend ${meta.backendBuild || 'old'}. Restart DSH to sync.`)
        : bi('当前运行版本；右旁星星可点亮 GitHub Star 或查看仓库。', 'Current plugin build; click the star beside it to Star on GitHub.'),
    }, `v${EXPECTED_BACKEND_BUILD}`),
    githubStarNode,
    pageContextSub
      ? h('span', { className: 'cui-topbar-sub cui-head-ctx' }, `· ${pageContextSub}`)
      : null,
  )

  const ttsPlayer = view.ttsPlayer || {}
  const isTtsActive = ttsPlayer.status === 'playing' || ttsPlayer.status === 'loading'
  const cat = view.secModelsCatalog || (view.secView && view.secView.models) || null
  const eff = meta.modelRef || meta.resolvedModelRef || meta.followModelRef || ''
  const effortKey = meta.thinkingEffort || 'auto'
  const effortOpt = effortMeta(effortKey) || THINKING_EFFORT_OPTIONS.find(x => x.key === effortKey)
  const effBadge = effortOpt ? effortOpt.shortLabel : bi('自动', 'Auto')
  const rawShort = eff ? shortModelName(eff, cat, false).replace(/^deepseek[\s\-_]*/i, '').trim() : ''
  const modelShort = rawShort ? clampTitle(rawShort, 16) : (eff ? clampTitle(shortModelName(eff, cat, false), 16) : bi('跟随主对话', 'Auto'))

  const curRunMode = meta.stopped
    ? 'off'
    : (meta.runMode && ['off', 'patrol', 'managed'].includes(meta.runMode)
        ? meta.runMode
        : (meta.paceMode === 'auto' ? 'managed' : (meta.paceMode === 'smart' ? 'patrol' : 'off')))

  const navigateTab = nextTab => {
    setMoreOpen(false)
    patch({
      tab: nextTab,
      settingsOpen: false,
      themeOpen: false,
      secModelMenuOpen: false,
      secPaceMenuOpen: false,
      secPermMenuOpen: false,
      tacticalMenuOpen: false,
      boundMoreMenuOpen: false,
    })
  }

  const navBadgeCount = key => {
    if (key === 'tasks') return openCount
    if (key === 'peers') return peersBadge
    if (key === 'chief') return secBadge
    if (key === 'archive') return archiveBadge
    return 0
  }

  const telemetryText = (() => {
    if (view.settingsOpen) return `v${EXPECTED_BACKEND_BUILD}`
    if (view.themeOpen) return `${CUI_THEME_ORDER.length} 套主题`
    if (curTabKey === 'extmem') return viewTelemetry.extmem || (extMemBadge ? bi('已开启', 'ON') : bi('待机', 'Idle'))
    if (curTabKey === 'archive') return viewTelemetry.archive || bi(`${archiveBadge} 桌面`, `${archiveBadge} desk`)
    if (curTabKey === 'tasks') return `${doneCount} / ${tasks.length}`
    if (curTabKey === 'peers') return `${peersBadge}`
    if (curTabKey === 'chief') return secBadge > 0 ? bi(`${secBadge} 建议`, `${secBadge} tips`) : (runModeMeta(curRunMode).shortLabel || 'OK')
    return bi('保护中', 'Guarded')
  })()

  const cursorBlocked = normalizeCursorBlocked(board && board.cursor && board.cursor.blocked)
  const cursorText = board && board.cursor && (board.cursor.next || board.cursor.step || cursorBlocked)
    ? (cursorBlocked ? bi('卡住了：', 'Blocked: ') + cursorBlocked : (board.cursor.next || board.cursor.step))
    : ''

  const showVoiceStage = Boolean(view.voiceModeActive && !view.voiceStageMinimized)

  const segClass = cuiSegClassForTheme(v3Theme)

  const bodyNode = view.settingsOpen
    ? h('div', { className: 'dnb-view' }, h(HandoffTab, { view, themeId: v3Theme }))
    : view.themeOpen
      ? (() => {
          const studioTab = view.themeStudioTab === 'diy' ? 'diy' : 'presets'
          return h(
            'div',
            { style: { display: 'flex', flexDirection: 'column', gap: 11 } },
            h(
              'div',
              { className: segClass, role: 'tablist' },
              h('button', {
                type: 'button',
                className: 'cui-seg-btn',
                'data-active': studioTab === 'presets' ? '1' : '0',
                onClick: () => patch({ themeStudioTab: 'presets' }),
              }, bi(`外观预设 (${CUI_THEME_ORDER.length})`, `Theme Presets (${CUI_THEME_ORDER.length})`)),
              h('button', {
                type: 'button',
                className: 'cui-seg-btn',
                'data-active': studioTab === 'diy' ? '1' : '0',
                onClick: () => patch({ themeStudioTab: 'diy' }),
              }, bi('DIY 工坊', 'DIY Workshop')),
            ),
            studioTab === 'presets'
              ? h(CuiThemePickerGallery, { v3Theme, view, onSelectV3Theme })
              : h(ThemeDiyWorkshop, {
                  view,
                  embedded: true,
                  active: studioTab === 'diy',
                  onRequestClose: () => patch({ themeStudioTab: 'presets' }),
                  onCommitted: () => patch({ themeStudioTab: 'presets' }),
                }),
          )
        })()
      : curTabKey === 'extmem'
        ? h(CuiMemoryView, {
            view,
            themeId: v3Theme,
            addSignal: addSignals.extmem,
            onTelemetry: txt => setViewTelemetry(prev => (prev.extmem === txt ? prev : { ...prev, extmem: txt })),
          })
        : curTabKey === 'archive'
          ? h(CuiDocsView, {
              board,
              view,
              themeId: v3Theme,
              addSignal: addSignals.archive,
              onTelemetry: txt => setViewTelemetry(prev => (prev.archive === txt ? prev : { ...prev, archive: txt })),
            })
          : curTabKey === 'chief'
            ? h(ChiefTab, { board, view, themeId: v3Theme })
            : curTabKey === 'peers'
              ? h(PeersTab, { view, themeId: v3Theme })
              : curTabKey === 'boundaries'
                ? h(BoundariesTab, { store: view, themeId: v3Theme })
                : h(TasksTab, { board, view, themeId: v3Theme })

  const activeRailSub = !view.settingsOpen && !view.themeOpen && curTabKey === 'peers'
    ? `peers:${view.peersSubTab || 'all'}`
    : ''

  const showFullComposer = Boolean(
    (!view.settingsOpen && !view.themeOpen && (curTabKey === 'chief' || !curTabKey))
    || composerExpanded
    || view.secBusy
    || (view.secInput && view.secInput.trim())
    || view.voiceModeActive,
  )

  const toggleVoiceAction = () => {
    if (typeof runtimeRefs.toggleVoiceMode === 'function') void runtimeRefs.toggleVoiceMode()
    else patch({ voiceModeActive: !view.voiceModeActive, voiceStageMinimized: false })
  }

  const headerUtilityBtns = (btnClass = 'cui-sq-btn') => h(
    React.Fragment,
    null,
    (curTabKey === 'extmem' || curTabKey === 'archive') && !view.settingsOpen && !view.themeOpen
      ? h('button', {
          type: 'button',
          className: btnClass,
          'aria-label': curTabKey === 'extmem' ? bi('记一条新记忆', 'New Memory') : bi('新建资料', 'New Doc'),
          'data-cui-tip-title': curTabKey === 'extmem' ? bi('记一条轻量记忆', 'New Private Memory') : bi('新建工程资料', 'New Playbook / Archive'),
          'data-cui-tip': curTabKey === 'extmem'
            ? bi('记下习惯偏好、个人底线或轻量阶段线索（仅参谋长可见）。', 'Save personal preferences or light clues privately for Chief.')
            : bi('记录可复现排障步骤、避坑清单或工程坐标，供日后复用。', 'Record reusable playbooks, pitfalls, or project anchors.'),
          onClick: () => setAddSignals(prev => ({ ...prev, [curTabKey]: (prev[curTabKey] || 0) + 1 })),
        }, h(Icon, { name: 'plus', size: 13.5 }))
      : null,
    h('button', {
      type: 'button',
      className: btnClass,
      'data-active': view.searchOpen ? '1' : '0',
      'aria-label': bi('全局搜索或问参谋', 'Search Board'),
      'data-cui-tip-title': bi('搜索或问参谋', 'Search or Ask Chief'),
      'data-cui-tip': bi('快速检索当前看板、档案资料与跨会话线索。', 'Quickly search tasks, playbooks & cross-session clues.'),
      onClick: () => patch({ searchOpen: !view.searchOpen, askHits: null }),
    }, h(Icon, { name: 'search', size: 13 })),
    isTtsActive
      ? h('button', {
          type: 'button',
          className: btnClass,
          'data-active': '1',
          'aria-label': bi('停止语音播报', 'Stop Speech'),
          'data-cui-tip-title': bi('停止语音播报', 'Stop Voice Playback'),
          'data-cui-tip': bi('立即打断当前参谋长的语音朗读。', 'Immediately stop the current voice output.'),
          onClick: () => stopChiefSpeech(),
        }, h(Icon, { name: 'waves', size: 13 }))
      : h('button', {
          type: 'button',
          className: `${btnClass} cui-voice-head-btn`,
          'data-active': view.voiceModeActive ? '1' : '0',
          'aria-label': bi(`语音面聊 (Alt+V · ${chiefShortName(view)})`, 'Voice Chat (Alt+V)'),
          'data-cui-tip-title': bi(`语音面聊与手记箱 · ${chiefShortName(view)}`, 'Voice Stage & Inbox'),
          'data-cui-tip-meta': voicePendingCount > 0 ? `${voicePendingCount} ${bi('条待分拣', 'pending')} · Alt+V` : 'Alt+V',
          'data-cui-tip': bi('打开语音对话舞台；口述手记自动暂存「手记箱」，经梦境整理分拣入记忆或资料。', 'Open Voice Stage; spoken notes queue in Voice Inbox until sorted into Memory or Docs.'),
          onClick: toggleVoiceAction,
        },
        h(Icon, { name: 'voiceSpark', size: 13 }),
        voicePendingCount > 0 ? h('span', { className: 'cui-voice-inbox-dot', 'aria-hidden': 'true' }, voicePendingCount > 9 ? '9+' : String(voicePendingCount)) : null),
    h('button', {
      type: 'button',
      className: `${btnClass} dnb-head-rail-moved`,
      'data-active': moreOpen ? '1' : '0',
      'aria-label': bi('工作台控制', 'Workbench Controls'),
      'data-cui-tip-title': bi('工作台与模型控制', 'Model & Workbench Controls'),
      'data-cui-tip': bi('切换参谋模型、后台守护模式、外观速切、刷新状态或切换全屏视图。', 'Switch model, run mode, quick theme, refresh or full-page view.'),
      onClick: () => setMoreOpen(v => !v),
    }, '⋯'),
  )

  const morePopoverNode = moreOpen
    ? h(
        'div',
        { className: 'cui-popover' },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '3px 6px 5px', fontSize: 11, color: 'var(--cui-muted)' } },
          h('span', null, `${chiefNameText} · v${EXPECTED_BACKEND_BUILD}`),
        ),
        h('button', {
          type: 'button',
          className: 'cui-pop-item',
          onClick: () => {
            setMoreOpen(false)
            const nextOpen = !view.secModelMenuOpen
            patch({ secModelMenuOpen: nextOpen, secPaceMenuOpen: false, secPermMenuOpen: false })
            if (nextOpen) void loadChiefModels(true)
          },
        },
        h('span', { style: { color: 'var(--cui-muted)' } }, bi('模型', 'Model')),
        h('span', { style: { color: 'var(--cui-accent)', fontWeight: 500 } }, `${modelShort} / ${effBadge}`)),
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, padding: '4px 6px' } },
          h('span', { style: { fontSize: 11.5, color: 'var(--cui-muted)' } }, bi('后台模式', 'Run Mode')),
          h(
            'div',
            { className: 'cui-btn-group' },
            RUN_MODE_OPTIONS.map(opt => {
              const rm = runModeMeta(opt.key)
              const isRm = curRunMode === opt.key
              return h('button', {
                key: opt.key,
                type: 'button',
                className: 'cui-btn',
                'data-tone': isRm ? 'accent' : undefined,
                style: { height: 21, padding: '0 6px', fontSize: 10.5 },
                title: rm.hint || opt.hint,
                onClick: () => {
                  setMoreOpen(false)
                  if (opt.key === 'managed' && curRunMode !== 'managed') {
                    patch({ autoPilotConfirmOpen: true, secPaceMenuOpen: false })
                    return
                  }
                  patch({ secPaceMenuOpen: false })
                  void updateSecConfig({
                    runMode: opt.key,
                    ...(opt.key === 'off' ? { paceMode: 'manual', autoPilot: false } : {}),
                  })
                },
              }, rm.shortLabel || opt.shortLabel)
            }),
          ),
        ),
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
              style: { justifyContent: 'center', height: 22, padding: '0 4px', fontSize: 10.5 },
              onClick: () => {
                setMoreOpen(false)
                if (onSelectV3Theme) onSelectV3Theme(tid)
              },
            }, bi(spec.shortZh, spec.shortEn))
          }),
        ),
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
        }, bi('↻ 刷新状态', '↻ Refresh')),
        h('button', {
          type: 'button',
          className: 'cui-pop-item',
          onClick: () => {
            setMoreOpen(false)
            if (isPage) openChiefInRightbar()
            else openChiefInMainPage()
          },
        }, isPage ? bi('切回右侧栏', 'Switch to Sidebar') : bi('在主页面全屏打开', 'Open Full Page')),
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
        }, isPage ? bi('回到对话', 'Back to Chat') : bi('收起面板', 'Collapse Panel')),
      )
    : null

  const bannersNode = h(
    React.Fragment,
    null,
    cursorText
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
    h(SuggestionBanner, { view }),
    h(SearchDrawer, { view }),
    view.sessionId && meta.sessionEnabled === false
      ? h(
          'div',
          { className: 'cui-banner' },
          h('span', { style: { color: 'var(--cui-muted)' } }, bi('普通模式，参谋待命中（不打扰也不触发拦截）', 'Standard mode, Chief idle')),
          h('button', {
            type: 'button',
            className: 'cui-btn',
            'data-tone': 'primary',
            onClick: () => void updateSecConfig({ sessionEnabled: true }),
          }, bi('启用参谋', 'Enable')),
        )
      : null,
    view.staleBackendDetected && !view.staleBackendDismissed
      ? h(
          'div',
          { className: 'cui-banner', 'data-tone': 'warn' },
          h('span', null, `⚠ 后台还在跑旧版本（面板 v${EXPECTED_BACKEND_BUILD}），重启 DSH 后生效。`),
          h('button', { type: 'button', className: 'cui-btn', onClick: () => patch({ staleBackendDismissed: true }) }, '×'),
        )
      : null,
    view.hostCompat && view.hostCompat.present && view.hostCompat.namedSubagentsSupported === false && !view.hostCompatDismissed
      ? h(
          'div',
          { className: 'cui-banner', 'data-tone': 'warn' },
          h('span', null, `⚠ ${view.hostCompat.warning || '当前 DSH 版本过旧，不支持命名子代理。'}`),
          h('button', { type: 'button', className: 'cui-btn', onClick: () => patch({ hostCompatDismissed: true }) }, '×'),
        )
      : null,
    view.error
      ? h(
          'div',
          { className: 'cui-banner', 'data-tone': 'danger', style: { background: STATUS_BG.blocked } },
          h('span', null, /^failed to fetch$/i.test(String(view.error).trim())
            ? bi('与本地服务暂时断开连接，正在自动重连…', 'Reconnecting to local service…')
            : view.error),
          h('button', { type: 'button', className: 'cui-btn', onClick: () => patch({ error: '' }) }, '×'),
        )
      : null,
  )

  const ledger = (view.secView && view.secView.llmLedger) || meta.llmLedgerSummary || {}
  const kpiCardsNode = isPage && !isDock && !showVoiceStage && !view.settingsOpen && !view.themeOpen
    ? h(
        'div',
        { className: 'cui-kpi-grid', role: 'region', 'aria-label': bi('工作台概览', 'Workbench Overview') },
        [
          {
            key: 'tasks',
            label: bi('待办任务', 'Open Tasks'),
            val: `${openCount}`,
            sub: tasks.length > 0 ? bi(`已完成 ${doneCount}/${tasks.length}`, `${doneCount}/${tasks.length} done`) : bi('暂无任务', 'No tasks'),
          },
          {
            key: 'archive',
            label: bi('桌面在用', 'Active Desk'),
            val: `${archiveBadge}/6`,
            sub: bi('主对话自动可读上限', 'Shared hot slots'),
          },
          {
            key: 'extmem',
            label: bi('参谋记忆', 'Private Memory'),
            val: viewTelemetry.extmem || (extMemBadge ? bi('已就绪', 'Ready') : bi('待机', 'Idle')),
            sub: bi('对主对话 0 字节隔离', '0-byte isolated'),
          },
          {
            key: 'settings',
            label: bi('本轮参谋用量', 'Chief Usage'),
            val: `${ledger.totalCalls || 0}`,
            sub: bi(`累计 ${Math.round((Number(ledger.totalTokens) || 0) / 1000)}K tokens`, `${Math.round((Number(ledger.totalTokens) || 0) / 1000)}K tokens`),
          },
        ].map(k =>
          h(
            'button',
            {
              key: k.key,
              type: 'button',
              className: 'cui-kpi-card',
              'data-active': k.key !== 'settings' && curTabKey === k.key ? '1' : '0',
              onClick: () => {
                if (k.key === 'settings') patch({ settingsOpen: true, themeOpen: false })
                else navigateTab(k.key)
              },
            },
            h('span', { className: 'cui-kpi-label' }, k.label),
            h('span', { className: 'cui-kpi-val' }, k.val),
            h('span', { className: 'cui-kpi-sub' }, k.sub),
          ),
        ),
      )
    : null

  const stageNode = showVoiceStage
    ? h('div', { className: 'cui-stage', style: { padding: 0, display: 'flex', flexDirection: 'column' } }, voiceStageNode)
    : h(
        'div',
        { className: 'cui-stage' },
        kpiCardsNode,
        h(ChiefErrorBoundary, { key: (view.tab || 'chief') + ':' + (view.sessionId || 'none') }, bodyNode),
      )

  const renderLeftRail = (withZenGlide = false) => h(
    'aside',
    {
      className: withZenGlide ? 'cui-rail cui-prm-rail' : 'cui-rail',
      'aria-label': bi('主导航', 'Navigation'),
    },
    CUI_PRIMARY_NAV.map(nav => {
      const isCur = !view.settingsOpen && !view.themeOpen && curTabKey === nav.key
      const cnt = navBadgeCount(nav.key)
      return h(
        'button',
        {
          key: nav.key,
          type: 'button',
          className: withZenGlide ? 'cui-rail-btn cui-prm-rail-btn' : 'cui-rail-btn',
          'data-tab': nav.key,
          'data-active': isCur ? '1' : '0',
          'aria-label': `${bi(nav.zh, nav.en)} ${bi(nav.subZh, nav.subEn)}`,
          'data-cui-tip-title': bi(nav.tipTitleZh, nav.tipTitleEn),
          'data-cui-tip-meta': bi(nav.tipMetaZh, nav.tipMetaEn),
          'data-cui-tip': bi(nav.tipZh, nav.tipEn),
          onClick: () => navigateTab(nav.key),
        },
        withZenGlide && isCur ? h('span', { className: 'cui-prm-glide', 'aria-hidden': 'true' }) : null,
        h(Icon, { name: nav.icon, size: 15.5 }),
        nav.key === 'extmem' && extMemBadge
          ? h('span', { className: 'cui-rail-dot', 'data-tone': extMemDegraded ? 'warn' : undefined })
          : (cnt > 0 ? h('span', { className: 'cui-rail-cnt' }, cnt > 99 ? '99+' : String(cnt)) : null),
      )
    }),
    h('div', { className: 'cui-rail-spacer' }),
    h('div', { className: 'cui-rail-div' }),
    h(
      'button',
      {
        type: 'button',
        className: withZenGlide ? 'cui-rail-btn cui-prm-rail-btn' : 'cui-rail-btn',
        'data-tab': 'boundaries',
        'data-active': !view.settingsOpen && !view.themeOpen && curTabKey === 'boundaries' ? '1' : '0',
        'aria-label': bi('安全边界', 'Guards & Permissions'),
        'data-cui-tip-title': bi('安全边界与拦截墙', 'Safety Guards & Boundaries'),
        'data-cui-tip-meta': bi('执行前门禁', 'Pre-Execute'),
        'data-cui-tip': bi('配置 4 档权限与事前物理拦截墙，管住主对话、子代理和参谋长的高危操作。', 'Configure 4 permission levels and physical pre-execute guard walls.'),
        onClick: () => navigateTab('boundaries'),
      },
      withZenGlide && !view.settingsOpen && !view.themeOpen && curTabKey === 'boundaries' ? h('span', { className: 'cui-prm-glide', 'aria-hidden': 'true' }) : null,
      h(Icon, { name: 'shield', size: 15 }),
    ),
    h(
      'button',
      {
        type: 'button',
        className: withZenGlide ? 'cui-rail-btn cui-prm-rail-btn' : 'cui-rail-btn',
        'data-active': view.themeOpen ? '1' : '0',
        'aria-label': bi('外观样式', 'Appearance'),
        'data-cui-tip-title': bi('外观样式与主题工坊', 'Appearance & Theme Studio'),
        'data-cui-tip': bi('切换 4 套完全不同结构的界面风格，或进入 DIY 工坊自定义壁纸与配色。', 'Switch among 4 distinct UI architectures or open DIY wallpaper studio.'),
        onClick: () => {
          if (view.themeOpen) patch({ themeOpen: false })
          else openThemeStudio()
        },
      },
      withZenGlide && view.themeOpen ? h('span', { className: 'cui-prm-glide', 'aria-hidden': 'true' }) : null,
      h(Icon, { name: 'palette', size: 15 }),
    ),
    h(
      'button',
      {
        type: 'button',
        className: withZenGlide ? 'cui-rail-btn cui-prm-rail-btn' : 'cui-rail-btn',
        'data-active': view.settingsOpen ? '1' : '0',
        'aria-label': bi('偏好设置', 'Settings'),
        'data-cui-tip-title': bi('偏好设置与传呼告警', 'Preferences & Remote Pager'),
        'data-cui-tip': bi('设置参谋称呼、语音音色、手机远程传呼与上下文安全上限。', 'Configure Chief name, TTS voice, mobile pager & safety caps.'),
        onClick: () => patch({ settingsOpen: !view.settingsOpen, themeOpen: false }),
      },
      withZenGlide && view.settingsOpen ? h('span', { className: 'cui-prm-glide', 'aria-hidden': 'true' }) : null,
      h(Icon, { name: 'settings', size: 15 }),
    ),
  )

  /* ==========================================================================
   * SHELL ARCHITECTURE B: Warm Paper (温润纸感 — 无左侧轨 + 双层书页顶栏 + 悬浮纸卡)
   * ======================================================================== */
  if (v3Theme === 'linen') {
    return h(
      React.Fragment,
      null,
      h(
        'div',
        {
          className: 'cui-root cui-ed-shell',
          'data-cui-theme': v3Theme,
          ...(activeRailSub ? { 'data-rail-sub': activeRailSub } : {}),
        },
        h(
          'header',
          { className: 'cui-ed-header', onClick: e => e.stopPropagation() },
          h(
            'div',
            { className: 'cui-ed-header-top' },
            h(
              'div',
              { className: 'cui-topbar-left' },
              renderBrandIdentity('cui-ed-title'),
            ),
            h(
              'div',
              { className: 'cui-topbar-right' },
              h('span', { className: 'cui-ed-telemetry' }, telemetryText),
              headerUtilityBtns('cui-ed-icon-btn'),
              h('button', {
                type: 'button',
                className: 'cui-ed-icon-btn',
                'data-tab': 'boundaries',
                'data-active': !view.settingsOpen && !view.themeOpen && curTabKey === 'boundaries' ? '1' : '0',
                'aria-label': bi('安全边界', 'Guards & Permissions'),
                'data-cui-tip-title': bi('安全边界与拦截墙', 'Safety Guards & Boundaries'),
                'data-cui-tip-meta': bi('执行前门禁', 'Pre-Execute'),
                'data-cui-tip': bi('配置 4 档权限与事前物理拦截墙，管住主对话、子代理和参谋长的高危操作。', 'Configure 4 permission levels and physical pre-execute guard walls.'),
                onClick: () => navigateTab('boundaries'),
              }, h(Icon, { name: 'shield', size: 13.5 })),
              h('button', {
                type: 'button',
                className: 'cui-ed-icon-btn',
                'data-active': view.themeOpen ? '1' : '0',
                'aria-label': bi('外观样式', 'Appearance'),
                'data-cui-tip-title': bi('外观样式与主题工坊', 'Appearance & Theme Studio'),
                'data-cui-tip': bi('切换 4 套完全不同结构的界面风格，或进入 DIY 工坊自定义壁纸与配色。', 'Switch among 4 distinct UI architectures or open DIY wallpaper studio.'),
                onClick: () => {
                  if (view.themeOpen) patch({ themeOpen: false })
                  else openThemeStudio()
                },
              }, h(Icon, { name: 'palette', size: 13.5 })),
              h('button', {
                type: 'button',
                className: 'cui-ed-icon-btn',
                'data-active': view.settingsOpen ? '1' : '0',
                'aria-label': bi('偏好设置', 'Settings'),
                'data-cui-tip-title': bi('偏好设置与传呼告警', 'Preferences & Remote Pager'),
                'data-cui-tip': bi('设置参谋称呼、语音音色、手机远程传呼与上下文安全上限。', 'Configure Chief name, TTS voice, mobile pager & safety caps.'),
                onClick: () => patch({ settingsOpen: !view.settingsOpen, themeOpen: false }),
              }, h(Icon, { name: 'settings', size: 13.5 })),
            ),
            morePopoverNode,
            h(ModelPickerPopover, { view }),
          ),
          h(
            'nav',
            { className: 'cui-ed-nav-tabs', 'aria-label': bi('书页导航', 'Sections') },
            CUI_PRIMARY_NAV.map(nav => {
              const isCur = !view.settingsOpen && !view.themeOpen && curTabKey === nav.key
              const cnt = navBadgeCount(nav.key)
              return h(
                'button',
                {
                  key: nav.key,
                  type: 'button',
                  className: 'cui-ed-tab',
                  'data-tab': nav.key,
                  'data-active': isCur ? '1' : '0',
                  'data-cui-tip-title': bi(nav.tipTitleZh, nav.tipTitleEn),
                  'data-cui-tip-meta': bi(nav.tipMetaZh, nav.tipMetaEn),
                  'data-cui-tip': bi(nav.tipZh, nav.tipEn),
                  onClick: () => navigateTab(nav.key),
                },
                h('span', null, bi(nav.zh, nav.en)),
                nav.key === 'extmem' && extMemBadge
                  ? h('span', { className: 'cui-ed-tab-dot', 'data-tone': extMemDegraded ? 'warn' : undefined })
                  : (cnt > 0 ? h('span', { className: 'cui-ed-tab-cnt' }, cnt > 99 ? '99+' : String(cnt)) : null),
              )
            }),
          ),
        ),
        bannersNode,
        stageNode,
      ),
      showFullComposer
        ? h('div', { className: 'cui-ed-composer-shell' }, h(ChiefComposerBar, { view, barRef: secBarRef }))
        : h(
            'div',
            { ref: secBarRef, className: 'cui-ed-composer-wrap' },
            h(
              'div',
              { className: 'cui-ed-composer-card' },
              h(
                'button',
                {
                  type: 'button',
                  className: 'cui-ed-composer-prompt',
                  onClick: () => setComposerExpanded(true),
                },
                h(Icon, { name: 'plus', size: 13.5, style: { color: 'var(--cui-faint)' } }),
                h('span', null, bi('向参谋长说点什么…', 'Reply to Chief…')),
              ),
              h(
                'div',
                { className: 'cui-ed-composer-actions' },
                h('button', {
                  type: 'button',
                  className: 'cui-ed-icon-btn',
                  title: bi('语音模式 (Alt+V)', 'Voice Mode (Alt+V)'),
                  onClick: () => {
                    if (typeof runtimeRefs.toggleVoiceMode === 'function') void runtimeRefs.toggleVoiceMode()
                    else patch({ voiceModeActive: true, voiceStageMinimized: false })
                  },
                }, h(Icon, { name: 'mic', size: 13.5 })),
                h('button', {
                  type: 'button',
                  className: 'cui-ed-send-circle',
                  title: bi('展开对话输入', 'Open Composer'),
                  onClick: () => setComposerExpanded(true),
                }, '↑'),
              ),
            ),
          ),
      h(CuiTooltipLayer, null),
    )
  }

  /* ==========================================================================
   * SHELL ARCHITECTURE C: Frosted Mist (晨雾琉璃 — 悬浮云母三岛 + 24px 胶囊)
   * ======================================================================== */
  if (v3Theme === 'glass') {
    return h(
      React.Fragment,
      null,
      h(
        'div',
        {
          className: 'cui-root cui-cdx-shell',
          'data-cui-theme': v3Theme,
          ...(activeRailSub ? { 'data-rail-sub': activeRailSub } : {}),
        },
        renderLeftRail(false),
        h(
          'div',
          { className: 'cui-cdx-col' },
          h(
            'header',
            { className: 'cui-topbar cui-cdx-float-bar', onClick: e => e.stopPropagation() },
            h(
              'div',
              { className: 'cui-topbar-left' },
              renderBrandIdentity('cui-topbar-title'),
            ),
            h(
              'div',
              { className: 'cui-topbar-right' },
              h('span', { className: 'cui-telemetry' }, telemetryText),
              headerUtilityBtns('cui-sq-btn'),
            ),
            morePopoverNode,
            h(ModelPickerPopover, { view }),
          ),
          h(
            'div',
            { className: 'cui-main cui-cdx-float-stage' },
            bannersNode,
            stageNode,
          ),
        ),
      ),
      showFullComposer
        ? h(ChiefComposerBar, { view, barRef: secBarRef })
        : h(
            'div',
            { ref: secBarRef, className: 'cui-cdx-composer-dock' },
            h(
              'div',
              { className: 'cui-cdx-composer-pill' },
              h(
                'button',
                {
                  type: 'button',
                  className: 'cui-cdx-composer-prompt',
                  onClick: () => setComposerExpanded(true),
                },
                h(Icon, { name: 'sparkles', size: 12.5, style: { color: 'var(--cui-accent)' } }),
                h('span', null, bi('向参谋长发送指令…', 'Message Chief…')),
              ),
              h('button', {
                type: 'button',
                className: 'cui-sq-btn',
                title: bi('语音模式 (Alt+V)', 'Voice Mode (Alt+V)'),
                onClick: () => {
                  if (typeof runtimeRefs.toggleVoiceMode === 'function') void runtimeRefs.toggleVoiceMode()
                  else patch({ voiceModeActive: true, voiceStageMinimized: false })
                },
              }, h(Icon, { name: 'mic', size: 13 })),
              h('button', {
                type: 'button',
                className: 'cui-cdx-send-circle',
                title: bi('展开对话输入', 'Open Composer'),
                onClick: () => setComposerExpanded(true),
              }, '↑'),
            ),
          ),
      h(CuiTooltipLayer, null),
    )
  }

  /* ==========================================================================
   * SHELL ARCHITECTURE D: Starlight (星夜幻想 — 52px 禅意晶石轨 + 四色折射 + 24px 光谱底栏)
   * ======================================================================== */
  if (v3Theme === 'prism') {
    return h(
      React.Fragment,
      null,
      h(
        'div',
        {
          className: 'cui-root cui-prm-shell',
          'data-cui-theme': v3Theme,
          ...(activeRailSub ? { 'data-rail-sub': activeRailSub } : {}),
        },
        h(
          'div',
          { className: 'cui-prm-workspace' },
          renderLeftRail(true),
          h(
            'div',
            { className: 'cui-main cui-prm-main' },
            h(
              'header',
              { className: 'cui-topbar cui-prm-topbar', onClick: e => e.stopPropagation() },
              h(
                'div',
                { className: 'cui-topbar-left' },
                renderBrandIdentity('cui-topbar-title'),
              ),
              h(
                'div',
                { className: 'cui-topbar-right' },
                h('span', { className: 'cui-telemetry' }, telemetryText),
                headerUtilityBtns('cui-sq-btn'),
              ),
              morePopoverNode,
              h(ModelPickerPopover, { view }),
            ),
            bannersNode,
            stageNode,
            showFullComposer
              ? h('div', { className: 'cui-prm-rim cui-prm-composer-wrap' }, h(ChiefComposerBar, { view, barRef: secBarRef }))
              : h(
                  'div',
                  { ref: secBarRef, className: 'cui-prm-slim-wrap' },
                  h(
                    'div',
                    { className: 'cui-prm-rim cui-prm-slim-box' },
                    h(
                      'button',
                      {
                        type: 'button',
                        className: 'cui-prm-slim-prompt',
                        onClick: () => setComposerExpanded(true),
                      },
                      h(Icon, { name: 'sparkles', size: 12, style: { color: 'var(--cui-accent-hi)' } }),
                      h('span', null, bi('向参谋长提问…', 'Ask Chief…')),
                    ),
                    h('button', {
                      type: 'button',
                      className: 'cui-sq-btn',
                      style: { width: 26, height: 26 },
                      title: bi('语音模式 (Alt+V)', 'Voice Mode (Alt+V)'),
                      onClick: () => {
                        if (typeof runtimeRefs.toggleVoiceMode === 'function') void runtimeRefs.toggleVoiceMode()
                        else patch({ voiceModeActive: true, voiceStageMinimized: false })
                      },
                    }, h(Icon, { name: 'mic', size: 12.5 })),
                  ),
                ),
          ),
        ),
        h(
          'footer',
          { className: 'cui-prm-statusbar' },
          h(
            'div',
            { className: 'cui-prm-status-left' },
            h('span', { className: 'cui-prm-dots', 'aria-hidden': 'true' },
              h('span', { style: { background: '#4C8DF6' } }),
              h('span', { style: { background: '#9B72CB' } }),
              h('span', { style: { background: '#D96570' } }),
              h('span', { style: { background: '#F2B84B' } })),
            h('span', null, `${activeTitle}${activeSub ? `  ${activeSub}` : ''}`),
          ),
          h(
            'div',
            { className: 'cui-prm-status-right' },
            h('span', null, telemetryText),
            h('span', { className: 'cui-prm-kbd' }, 'ALT+V'),
          ),
        ),
      ),
      h(CuiTooltipLayer, null),
    )
  }

  /* ==========================================================================
   * SHELL ARCHITECTURE A: Classic Clean & Custom DIY (原生简约 — 44px 停靠左轨)
   * ======================================================================== */
  return h(
    React.Fragment,
    null,
    h(
      'div',
      {
        className: 'cui-root',
        'data-cui-theme': v3Theme,
        ...(activeRailSub ? { 'data-rail-sub': activeRailSub } : {}),
      },
      renderLeftRail(false),
      h(
        'div',
        { className: 'cui-main' },
        h(
          'header',
          { className: 'cui-topbar', onClick: e => e.stopPropagation() },
          h(
            'div',
            { className: 'cui-topbar-left' },
            renderBrandIdentity('cui-topbar-title'),
          ),
          h(
            'div',
            { className: 'cui-topbar-right' },
            h('span', { className: 'cui-telemetry' }, telemetryText),
            headerUtilityBtns('cui-sq-btn'),
          ),
          morePopoverNode,
          h(ModelPickerPopover, { view }),
        ),
        bannersNode,
        stageNode,
      ),
    ),
    showFullComposer
      ? h(ChiefComposerBar, { view, barRef: secBarRef })
      : h(
          'div',
          { ref: secBarRef, className: 'cui-slim-bar' },
          h(
            'button',
            {
              type: 'button',
              className: 'cui-slim-trigger',
              onClick: () => setComposerExpanded(true),
            },
            h(Icon, { name: 'sparkles', size: 12, style: { color: 'var(--cui-cyan)' } }),
            h('span', null, bi('问问参谋长…', 'Ask Chief…')),
          ),
          h('button', {
            type: 'button',
            className: 'cui-sq-btn',
            style: { width: 30, height: 30 },
            title: bi('语音模式 (Alt+V)', 'Voice Mode (Alt+V)'),
            onClick: () => {
              if (typeof runtimeRefs.toggleVoiceMode === 'function') void runtimeRefs.toggleVoiceMode()
              else patch({ voiceModeActive: true, voiceStageMinimized: false })
            },
          }, h(Icon, { name: 'mic', size: 13 })),
        ),
    h(CuiTooltipLayer, null),
  )
}
