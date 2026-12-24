/**
 * src/client/v3/shell/chrome-and-modals.js — 渠道 1：导航常量、顶栏工具组、模式切换器与更多模块拖拽浮层。
 * Extracted from src/client/v3/shell.js.
 */
import { React, h } from '../../react-runtime.js'
import { bi, chiefShortName } from '../../i18n.js'
import { store, patch, saveUiExperienceMode, normalizeCustomNavIcons, CUI_ALL_PRIMARY_NAV_KEYS, CUI_ALL_TOOL_NAV_KEYS, saveCustomNavIcons, pinCustomNavIconAt, unpinCustomNavIcon, resetCustomNavIcons, reorderCustomNavIcon } from '../../store.js'
import { stopChiefSpeech } from '../../tts.js'
import { Icon } from '../../components/common.js'

export const CUI_CHATTER_CYCLE = ['silent', 'keypoint', 'chatty']

export const CUI_CHATTER_META = {
  silent: {
    badge: '🤫',
    labelZh: '沉默',
    labelEn: 'Silent',
    descZh: '仅硬阻塞、高危急停与必守红线时打扰，日常零旁白',
    descEn: 'Silent by default; alerts only on hard blockers or hazards',
    linesZh: [
      '嘘——收到摸头，乖乖闭麦待命。',
      '摸头确认🤫 非紧要关头绝不啰嗦！',
    ],
    linesEn: [
      'Shh—pat received. Staying quiet unless critical.',
      'Quiet mode locked🤫 Speaking only on hard blockers.',
    ],
  },
  keypoint: {
    badge: '✦',
    labelZh: '关键点插话',
    labelEn: 'Keypoint',
    descZh: '卡点与关键转折主动提示，平时安静值守不打扰',
    descEn: 'Interjects on blockers and milestones without noise',
    linesZh: [
      '舒服～切回关键点插话，卡点一定提醒你！',
      '收到摸头✦ 关键时刻才开口，不打乱节奏～',
    ],
    linesEn: [
      'Nice pat~ Back to keypoint alerts when it counts!',
      'Keypoint cadence✦ Quietly watching, ready on turns.',
    ],
  },
  chatty: {
    badge: '💬',
    labelZh: '话痨',
    labelEn: 'Chatty',
    descZh: '每轮积极点评亮点、提醒细节并主动陪你多聊几句',
    descEn: 'Chimes in every turn with lively commentary & tips',
    linesZh: [
      '欸嘿～话痨参谋长上线！等会儿多陪你唠几句～',
      '摸头充能完毕💬 待会儿每轮都来汇报新发现！',
    ],
    linesEn: [
      'Hehe~ Chatty mode! Ready to chime in every turn~',
      'Pat power-up💬 Expect lively commentary after each turn!',
    ],
  },
}

export const CUI_PRIMARY_NAV = [
  {
    key: 'chief',
    icon: 'sparkles',
    zh: '主页',
    en: 'Home',
    subZh: '汇报与建议',
    subEn: 'Briefing',
    tipTitleZh: '主工作台',
    tipTitleEn: 'Home Workbench',
    tipMetaZh: '随时待命',
    tipMetaEn: 'Standby',
    tipZh: '查看参谋长汇报、实时建议与对话沟通；默认仅只读分析，不修改代码。',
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
    key: 'missions',
    icon: 'layers',
    zh: '任务线',
    en: 'Task Lines',
    subZh: '跨对话接力',
    subEn: 'Task Lines',
    tipTitleZh: '任务线与多对话接力',
    tipTitleEn: 'Task Lines & Chat Handoff',
    tipMetaZh: '换对话不丢进度',
    tipMetaEn: 'Continue in New Chat',
    tipZh: '管理独立任务线、查看正在后台运行的对话，可带着进度换新对话。',
    tipEn: 'Manage independent task lines, monitor running sessions, and continue in a new chat.',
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
    tipZh: '查看子代理、关联窗口、本机外协与任务线接力。',
    tipEn: 'Inspect subagents, linked windows, local CLIs & task line continuations.',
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
    tipZh: '存放可复现步骤、避坑清单与专题 Wiki，平时 0 字节不打扰。',
    tipEn: 'Stores reusable playbooks, pitfalls & Wikis. 0-byte until pinned to Desk or relayed.',
  },
  {
    key: 'extmem',
    icon: 'brain',
    zh: '记忆',
    en: 'Memory',
    subZh: '大概细节与偏好',
    subEn: 'Light clues & prefs',
    tipTitleZh: '私密记忆',
    tipTitleEn: 'Private Memory',
    tipMetaZh: '参谋长私密',
    tipMetaEn: '0-Byte Isolated',
    tipZh: '仅记习惯偏好与轻量线索，对主对话 0 字节隔离，可一键沉淀为资料。',
    tipEn: 'Remembers habits & light clues privately (0-byte isolated from @lead). Promote lessons to Docs anytime.',
  },
]

export const CUI_TOOL_NAV_META = [
  {
    key: 'boundaries',
    icon: 'shield',
    zh: '安全边界',
    en: 'Guards & Limits',
    descZh: '调 L0–L3 权限与执行前防误操作拦截墙',
    descEn: 'Permission tiers L0–L3 & pre-execute safety walls',
    tipTitleZh: '安全边界与拦截墙',
    tipTitleEn: 'Safety Guards & Boundaries',
    tipMetaZh: '执行前门禁',
    tipMetaEn: 'Pre-Execute',
    tipZh: '配置 4 档权限与执行前拦截规则。',
    tipEn: 'Configure 4 permission levels and pre-execute guard walls.',
    kind: 'tab',
  },
  {
    key: 'extensions',
    icon: 'puzzle',
    zh: 'DIY 工坊',
    en: 'DIY workshop',
    descZh: '壁纸、配色、提示词、拦截墙和插件',
    descEn: 'Wallpapers, colors, prompts, guard walls and plugins',
    tipTitleZh: 'DIY 工坊',
    tipTitleEn: 'DIY workshop',
    tipMetaZh: '插件 · 色板 · 皮肤',
    tipMetaEn: 'Add-ons · Skins',
    tipZh: '调整壁纸和配色，管理提示词、拦截墙和插件。',
    tipEn: 'Customize colors and wallpaper, manage prompts, guard walls and plugins.',
    kind: 'tab',
  },
  {
    key: 'portability',
    icon: 'package',
    zh: '备份与迁移',
    en: 'Backup & Transfer',
    descZh: '脱敏导出配置包、跨端恢复与回滚',
    descEn: 'Redacted ZIP backup, restore & rollback',
    tipTitleZh: '备份与换机迁移',
    tipTitleEn: 'Backup, Export & Rollback',
    tipMetaZh: '脱敏导出',
    tipMetaEn: 'Redacted ZIP',
    tipZh: '导出配置/档案包、换机恢复、体积体检与回滚快照。',
    tipEn: 'Export redacted backups, restore and inspect snapshots.',
    kind: 'tab',
  },
  {
    key: 'settings',
    icon: 'settings',
    zh: '偏好设置',
    en: 'Settings',
    descZh: '参谋长名称、语音音色、传呼告警与边栏设置',
    descEn: 'Chief name, voice, remote pager & preferences',
    tipTitleZh: '偏好设置与传呼告警',
    tipTitleEn: 'Preferences & Remote Pager',
    tipMetaZh: '系统偏好',
    tipMetaEn: 'Preferences',
    tipZh: '设置参谋长称呼、语音音色、手机远程传呼与安全上限。',
    tipEn: 'Configure Chief name, TTS voice, mobile pager & safety caps.',
    kind: 'settings',
  },
]

export function renderShellHeaderUtilityBtns({ view, meta, mode, menus, counts, actions }, btnClass = 'cui-sq-btn') {
  const { isSimpleMode, uiExperienceMode, curTabKey, isTtsActive } = mode
  const { moreOpen, setMoreOpen, setUsageOpen, setMoreModulesOpen, setAddSignals } = menus
  const { tasks, voicePendingCount, voiceOtherPendingCount } = counts
  const { renderChiefMutePill, toggleVoiceAction } = actions
  return h(
    React.Fragment,
    null,
    isSimpleMode && view.classicSimple && h('button', {
      type: 'button', className: 'cui-mode-track-btn',
      onClick: () => patch({ classicSimple: false, tab: 'chief', settingsOpen: false }),
    }, bi('新版', 'New UI')),
    renderChiefMutePill(),
    h('button', {
      type: 'button',
      className: 'cui-mode-track-btn',
      'data-cui-mode-track-toggle': '1',
      'data-mode': uiExperienceMode,
      'aria-label': isSimpleMode
        ? bi('当前精简模式，点击切到专家模式', 'Simple mode active, click for Expert mode')
        : bi('当前专家模式，点击切回精简模式', 'Expert mode active, click for Simple mode'),
      'data-cui-tip-title': isSimpleMode
        ? bi('精简模式（开箱即用）', 'Simple Mode (Quick Start)')
        : bi('专家模式（全能工作台）', 'Expert Mode (Full Controls)'),
      'data-cui-tip-meta': bi('前端双轨 · 1 键切换', 'Dual-Track Toggle'),
      'data-cui-tip': isSimpleMode
        ? bi('显示全部工具，不改变权限。', 'Show all tools without changing permissions.')
        : bi('只显示常用工具，不改变权限。', 'Show essentials without changing permissions.'),
      onClick: e => {
        if (e && e.stopPropagation) e.stopPropagation()
        setMoreOpen(false)
        setUsageOpen(false)
        setMoreModulesOpen(false)
        saveUiExperienceMode(isSimpleMode ? 'expert' : 'simple')
      },
    }, isSimpleMode ? bi('精简', 'Simple') : bi('专家', 'Expert')),
    (curTabKey === 'extmem' || curTabKey === 'archive') && !view.settingsOpen
      ? h('button', {
          type: 'button',
          className: btnClass,
          'aria-label': curTabKey === 'extmem' ? bi('记一条新记忆', 'New Memory') : bi('新建资料', 'New Doc'),
          'data-cui-tip-title': curTabKey === 'extmem' ? bi('记一条轻量记忆', 'New Private Memory') : bi('新建工程资料', 'New Playbook / Archive'),
          'data-cui-tip': curTabKey === 'extmem'
            ? bi('记下习惯偏好、个人底线或轻量线索（只给参谋长看）。', 'Save personal preferences or light clues privately for Chief.')
            : bi('记录可复现排障步骤、避坑清单或工程坐标，供日后复用。', 'Record reusable playbooks, pitfalls, or project anchors.'),
          onClick: () => setAddSignals(prev => ({ ...prev, [curTabKey]: (prev[curTabKey] || 0) + 1 })),
        }, h(Icon, { name: 'plus', size: 13.5 }))
      : null,
    !isSimpleMode
      ? h('button', {
          type: 'button',
          className: btnClass,
          'data-cui-search-toggle': '1',
          'data-active': view.searchOpen ? '1' : '0',
          'aria-label': bi('全局搜索或问参谋长', 'Search Board'),
          'data-cui-tip-title': bi('搜索或问参谋长', 'Search or Ask Chief'),
          'data-cui-tip': bi('快速检索当前看板、档案资料与跨会话线索。', 'Quickly search tasks, playbooks & cross-session clues.'),
          onClick: e => {
            if (e && e.stopPropagation) e.stopPropagation()
            patch({ searchOpen: !store.searchOpen, askHits: null })
          },
        }, h(Icon, { name: 'search', size: 13 }))
      : null,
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
      : ((!isSimpleMode || view.voiceModeActive || voicePendingCount > 0)
          ? h('button', {
              type: 'button',
              className: `${btnClass} cui-voice-head-btn`,
              'data-active': view.voiceModeActive ? '1' : '0',
              'aria-label': bi(`语音面聊 (Alt+V · ${chiefShortName(view)})`, 'Voice Chat (Alt+V)'),
              'data-cui-tip-title': bi(`语音面聊与手记箱 · ${chiefShortName(view)}`, 'Voice Stage & Inbox'),
              'data-cui-tip-meta': voicePendingCount > 0 && voiceOtherPendingCount > 0
                ? bi(`本对话 ${voicePendingCount} 条 · 另 ${voiceOtherPendingCount} 条在历史对话 · Alt+V`, `${voicePendingCount} here · ${voiceOtherPendingCount} other · Alt+V`)
                : (voicePendingCount > 0
                    ? bi(`本对话 ${voicePendingCount} 条待分拣 · Alt+V`, `${voicePendingCount} pending here · Alt+V`)
                    : (voiceOtherPendingCount > 0
                        ? bi(`本对话 0 条 · 另有 ${voiceOtherPendingCount} 条在历史对话 · Alt+V`, `0 here · ${voiceOtherPendingCount} in other chats · Alt+V`)
                        : 'Alt+V')),
              'data-cui-tip': bi('打开语音舞台与口述手记箱；默认仅显示当前对话手记（可切全部），经梦境整理入库。', 'Open Voice Stage; defaults to active session notes (switch to All in Inbox drawer).'),
              onClick: toggleVoiceAction,
            },
            h(Icon, { name: 'voiceSpark', size: 13 }),
            voicePendingCount > 0 ? h('span', { className: 'cui-voice-inbox-dot', 'aria-hidden': 'true' }, voicePendingCount > 9 ? '9+' : String(voicePendingCount)) : null)
          : null),
    h('button', {
      type: 'button',
      className: `${btnClass} dnb-head-rail-moved`,
      'data-active': moreOpen ? '1' : '0',
      'aria-label': bi('工作台控制', 'Workbench Controls'),
      'data-cui-tip-title': bi('工作台与模型控制', 'Model & Workbench Controls'),
      'data-cui-tip': bi('切模型、切换精简/专家视图、换主题或切全屏。', 'Switch model, Simple/Expert view, quick theme, refresh or full-page view.'),
      onClick: () => {
        setUsageOpen(false)
        setMoreModulesOpen(false)
        setMoreOpen(v => !v)
      },
    }, h(Icon, { name: 'more', size: 14 })),
  )
}

export function renderShellMoreGridSvg(size = 14) {
  return h(
    'svg',
    {
      width: size,
      height: size,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.7,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': 'true',
      style: { display: 'inline-block', verticalAlign: '-2px', flexShrink: 0 },
    },
    h('rect', { x: 3.5, y: 3.5, width: 7, height: 7, rx: 1.6 }),
    h('rect', { x: 13.5, y: 3.5, width: 7, height: 7, rx: 1.6 }),
    h('rect', { x: 3.5, y: 13.5, width: 7, height: 7, rx: 1.6 }),
    h('rect', { x: 13.5, y: 13.5, width: 7, height: 7, rx: 1.6 }),
  )
}

export function renderShellExperienceSegSwitch(ctx, variant = 'compact') {
  const { uiExperienceMode } = ctx
  return h(
    'div',
    {
      className: 'cui-exp-seg',
      'data-variant': variant,
      'data-cui-exp-toggle': '1',
      onClick: e => e.stopPropagation(),
    },
    [
      { key: 'simple', zh: '精简视图', en: 'Simple' },
      { key: 'expert', zh: '专家视图', en: 'Expert' },
    ].map(opt => h('button', {
      key: opt.key,
      type: 'button',
      className: 'cui-exp-seg-btn',
      'data-cui-exp-switch': opt.key,
      'data-active': uiExperienceMode === opt.key ? '1' : '0',
      onClick: () => saveUiExperienceMode(opt.key),
    }, bi(opt.zh, opt.en))),
  )
}

export function renderShellMoreModulesPopover({ view, open: moreModulesOpen, setOpen: setMoreModulesOpen, tasks, nav }) {
  const {
    dragNav, diyZoneOver, setDiyZoneOver, curTabKey, isTopTabArch,
    customNavCfg, isCustomNav, pinnedPrimarySet, pinnedToolsSet,
    fallbackCurrentForDiy, navigateTab, navBadgeCount,
    parseDragPayload, clearDragState, startDragSession, liveSwapNav,
  } = nav
  return moreModulesOpen
    ? (() => {
        const primaryMetaByKey = new Map(CUI_PRIMARY_NAV.map(n => [n.key, n]))
        const toolMetaByKey = new Map(CUI_TOOL_NAV_META.map(n => [n.key, n]))
        const pinnedPrimaryArr = customNavCfg ? customNavCfg.primary : fallbackCurrentForDiy.primary
        const pinnedToolsArr = customNavCfg ? customNavCfg.tools : fallbackCurrentForDiy.tools
        const pinnedEntries = [
          ...pinnedPrimaryArr.map(k => ({ group: 'primary', item: primaryMetaByKey.get(k) })).filter(e => e.item),
          ...pinnedToolsArr.map(k => ({ group: 'tools', item: toolMetaByKey.get(k) })).filter(e => e.item),
        ]
        const unpinnedEntries = [
          ...CUI_ALL_PRIMARY_NAV_KEYS.filter(k => !pinnedPrimarySet.has(k)).map(k => ({ group: 'primary', item: primaryMetaByKey.get(k) })).filter(e => e.item),
          ...CUI_ALL_TOOL_NAV_KEYS.filter(k => !pinnedToolsSet.has(k)).map(k => ({ group: 'tools', item: toolMetaByKey.get(k) })).filter(e => e.item),
        ]

        const jumpToModule = (item) => {
          setMoreModulesOpen(false)
          clearDragState()
          if (item.key === 'settings') {
            patch({ settingsOpen: !view.settingsOpen })
          } else {
            navigateTab(item.key)
          }
        }

        const renderDiyCardRow = ({ group, item }, isPinned) => {
          const isCur = item.key === 'settings'
            ? Boolean(view.settingsOpen)
            : (!view.settingsOpen && curTabKey === item.key)
          const badge = group === 'primary' ? navBadgeCount(item.key) : 0
          const isAnchoredChief = group === 'primary' && item.key === 'chief'
          const itemTitle = bi(item.zh, item.en)
          const itemDesc = group === 'primary'
            ? bi(item.subZh || item.tipZh, item.subEn || item.tipEn)
            : bi(item.descZh, item.descEn)
          const isBeingDragged = Boolean(dragNav && dragNav.group === group && dragNav.key === item.key)
          return h(
            'div',
            {
              key: `${group}:${item.key}`,
              className: 'cui-more-mod-row cui-diy-chip-row',
              draggable: !isAnchoredChief,
              'data-active': isCur ? '1' : '0',
              'data-pinned': isPinned ? '1' : '0',
              'data-mod-key': item.key,
              'data-dragging': isBeingDragged ? '1' : undefined,
              onDragStart: isAnchoredChief
                ? undefined
                : e => startDragSession(e, group, item.key, isPinned),
              onDragOver: isPinned
                ? e => {
                    const payload = parseDragPayload(e)
                    if (!payload) return
                    e.preventDefault()
                    try {
                      if (e && e.dataTransfer) e.dataTransfer.dropEffect = 'move'
                    } catch {}
                    if (diyZoneOver !== 'pinned') setDiyZoneOver('pinned')
                    if (payload.group === group && payload.key !== item.key && !isAnchoredChief) {
                      liveSwapNav(group, item.key)
                    }
                  }
                : undefined,
              onDrop: isPinned
                ? e => {
                    const payload = parseDragPayload(e)
                    if (!payload) return
                    if (payload.group === group && payload.key !== item.key) {
                      e.preventDefault()
                      e.stopPropagation()
                      if (!isAnchoredChief) liveSwapNav(group, item.key)
                      clearDragState(true)
                    }
                  }
                : undefined,
              onDragEnd: () => clearDragState(true),
            },
            !isAnchoredChief
              ? h('span', { className: 'cui-diy-drag-handle', 'aria-hidden': 'true', title: bi('按住拖动', 'Drag to move') }, '⋮⋮')
              : h('span', { className: 'cui-diy-drag-handle', 'data-locked': '1', 'aria-hidden': 'true' }, '•'),
            h(
              'button',
              {
                type: 'button',
                className: 'cui-more-mod-main',
                onClick: () => jumpToModule(item),
              },
              h('div', { className: 'cui-more-mod-ico' }, h(Icon, { name: item.icon, size: 13.5 })),
              h(
                'div',
                { className: 'cui-more-mod-txt' },
                h(
                  'div',
                  { className: 'cui-more-mod-name' },
                  h('span', null, itemTitle),
                  badge > 0 ? h('span', { className: 'cui-more-mod-badge' }, badge > 99 ? '99+' : String(badge)) : null,
                ),
                h('div', { className: 'cui-more-mod-desc' }, itemDesc),
              ),
            ),
            h(
              'div',
              { className: 'cui-more-mod-ops' },
              isAnchoredChief
                ? h('span', { className: 'cui-nav-lock-tag' }, bi('常驻', 'Lock'))
                : h('button', {
                    type: 'button',
                    className: 'cui-nav-pin-btn',
                    'data-cui-nav-pin': item.key,
                    'data-pinned': isPinned ? '1' : '0',
                    title: isPinned
                      ? bi(`将「${itemTitle}」从边栏撤回`, `Remove ${itemTitle}`)
                      : bi(`将「${itemTitle}」放到边栏`, `Add ${itemTitle}`),
                    onClick: e => {
                      e.stopPropagation()
                      if (isPinned) unpinCustomNavIcon(group, item.key, fallbackCurrentForDiy, itemTitle)
                      else pinCustomNavIconAt(group, item.key, -1, fallbackCurrentForDiy, itemTitle)
                    },
                  }, isPinned ? '×' : '+'),
            ),
          )
        }

        return h(
          'div',
          {
            className: 'cui-popover cui-more-modules-pop',
            'data-cui-more-modules': '1',
            'data-arch': isTopTabArch ? 'top' : 'rail',
            onClick: e => e.stopPropagation(),
          },
          h(
            'div',
            { className: 'cui-more-mod-hd' },
            h(
              'div',
              null,
              h('div', { className: 'cui-more-mod-title' }, bi('自由 DIY 边栏图标', 'Drag & DIY Sidebar Icons')),
              h('div', { className: 'cui-more-mod-sub' }, bi('按住 ⋮⋮ 拖动可跨区放进/撤出边栏，或直接在边栏上拖动换顺序', 'Drag ⋮⋮ between zones or right on the sidebar to reorder')),
            ),
            renderShellExperienceSegSwitch({ uiExperienceMode: (view && view.uiExperienceMode) || 'simple' }, 'compact'),
          ),
          h(
            'div',
            { className: 'cui-diy-nav-bar' },
            h('span', { className: 'cui-diy-nav-status', 'data-custom': isCustomNav ? '1' : '0' },
              isCustomNav ? bi('✦ 已自定义布局', '✦ Custom Layout') : bi('当前默认布局', 'Default Layout')),
            h(
              'div',
              { className: 'cui-diy-nav-actions' },
              h('button', {
                type: 'button',
                className: 'cui-diy-nav-act-btn',
                'data-cui-nav-preset': 'minimal',
                onClick: () => saveCustomNavIcons(
                  { primary: ['chief', 'tasks', 'missions'], tools: ['settings'] },
                  { noticeText: '✦ 已套用精简 4 图标布局' },
                ),
              }, bi('精简', 'Min')),
              h('button', {
                type: 'button',
                className: 'cui-diy-nav-act-btn',
                'data-cui-nav-preset': 'all',
                onClick: () => saveCustomNavIcons(
                  { primary: [...CUI_ALL_PRIMARY_NAV_KEYS], tools: [...CUI_ALL_TOOL_NAV_KEYS] },
                  { noticeText: '✦ 已将全部图标放到边栏' },
                ),
              }, bi('全放', 'All')),
              isCustomNav
                ? h('button', {
                    type: 'button',
                    className: 'cui-diy-nav-act-btn',
                    'data-cui-nav-reset': '1',
                    onClick: () => resetCustomNavIcons(),
                  }, bi('恢复默认', 'Reset'))
                : null,
            ),
          ),
          h(
            'div',
            { className: 'cui-more-mod-grid' },
            h(
              'div',
              {
                className: 'cui-diy-drop-zone',
                'data-cui-diy-zone': 'pinned',
                'data-drop-active': diyZoneOver === 'pinned' ? '1' : undefined,
                onDragOver: e => {
                  const payload = parseDragPayload(e)
                  if (!payload) return
                  e.preventDefault()
                  try {
                    if (e && e.dataTransfer) e.dataTransfer.dropEffect = 'move'
                  } catch {}
                  if (diyZoneOver !== 'pinned') setDiyZoneOver('pinned')
                },
                onDragLeave: e => {
                  if (diyZoneOver === 'pinned' && e.currentTarget && !e.currentTarget.contains(e.relatedTarget)) {
                    setDiyZoneOver(null)
                  }
                },
                onDrop: e => {
                  const payload = parseDragPayload(e)
                  if (!payload) return
                  e.preventDefault()
                  const alreadyPinned = payload.group === 'tools'
                    ? pinnedToolsSet.has(payload.key)
                    : pinnedPrimarySet.has(payload.key)
                  if (alreadyPinned) {
                    clearDragState(true)
                    return
                  }
                  const metaList = payload.group === 'tools' ? CUI_TOOL_NAV_META : CUI_PRIMARY_NAV
                  const found = metaList.find(m => m.key === payload.key)
                  const label = found ? bi(found.zh, found.en) : payload.key
                  pinCustomNavIconAt(payload.group, payload.key, -1, fallbackCurrentForDiy, label)
                  clearDragState(false)
                },
              },
              h('div', { className: 'cui-more-mod-sec' }, `📌 ${bi('已在边栏（按住拖动换顺序 · 点 × 撤出）', 'Pinned in Bar (Drag to reorder)')}`),
              pinnedEntries.map(ent => renderDiyCardRow(ent, true)),
            ),
            h(
              'div',
              {
                className: 'cui-diy-drop-zone',
                'data-cui-diy-zone': 'unpinned',
                'data-drop-active': diyZoneOver === 'unpinned' ? '1' : undefined,
                onDragOver: e => {
                  const payload = parseDragPayload(e)
                  if (!payload || (payload.group === 'primary' && payload.key === 'chief')) return
                  e.preventDefault()
                  try {
                    if (e && e.dataTransfer) e.dataTransfer.dropEffect = 'move'
                  } catch {}
                  if (diyZoneOver !== 'unpinned') setDiyZoneOver('unpinned')
                },
                onDragLeave: e => {
                  if (diyZoneOver === 'unpinned' && e.currentTarget && !e.currentTarget.contains(e.relatedTarget)) {
                    setDiyZoneOver(null)
                  }
                },
                onDrop: e => {
                  const payload = parseDragPayload(e)
                  if (!payload || (payload.group === 'primary' && payload.key === 'chief')) return
                  e.preventDefault()
                  const isCurPinned = payload.group === 'tools'
                    ? pinnedToolsSet.has(payload.key)
                    : pinnedPrimarySet.has(payload.key)
                  if (!isCurPinned) {
                    clearDragState(false)
                    return
                  }
                  const metaList = payload.group === 'tools' ? CUI_TOOL_NAV_META : CUI_PRIMARY_NAV
                  const found = metaList.find(m => m.key === payload.key)
                  const label = found ? bi(found.zh, found.en) : payload.key
                  unpinCustomNavIcon(payload.group, payload.key, fallbackCurrentForDiy, label)
                  clearDragState(false)
                },
              },
              h('div', { className: 'cui-more-mod-sec' }, `📦 ${bi('更多功能（按住拖到上方放边栏，或点 + / 点名称打开）', 'Available Modules (Drag up to pin or click)')}`),
              unpinnedEntries.length > 0
                ? unpinnedEntries.map(ent => renderDiyCardRow(ent, false))
                : h('div', { className: 'cui-diy-empty-tip' }, bi('所有功能图标都已放到边栏啦！按住任意图标拖下来可撤出。', 'All icons pinned! Drag any down here to unpin.')),
            ),
          ),
        )
      })()
    : null
}

export function useShellNavDnd({
  view,
  isSimpleMode,
  isTopTabArch,
  curTabKey,
  counts,
  setMoreOpen,
  setMoreModulesOpen,
}) {
  const { openCount = 0, missionsBadge = 0, peersBadge = 0, secBadge = 0, archiveBadge = 0, backgroundJobs = [] } = counts || {}
  const meta = view.chiefMeta || {}
  const [dragNav, setDragNav] = React.useState(null)
  const [removeDropOver, setRemoveDropOver] = React.useState(false)
  const [diyZoneOver, setDiyZoneOver] = React.useState(null)
  const dragSessionRef = React.useRef(null)
  const justDraggedUntilRef = React.useRef(0)

  const customNavCfg = normalizeCustomNavIcons(
    view.customNavIcons !== undefined ? view.customNavIcons : store.customNavIcons,
  )
  const isCustomNav = Boolean(customNavCfg)
  const defaultPrimaryNav = isSimpleMode
    ? CUI_PRIMARY_NAV.filter(n => (
        n.key === 'chief'
        || n.key === 'tasks'
        || n.key === 'missions'
        || (n.key === 'peers' && (peersBadge > 0 || backgroundJobs.length > 0 || view.secView?.hostTeamSummary?.counts?.total > 0
          || view.secView?.waitingCenter?.counts?.total > 0 || meta.waitingCenter?.counts?.total > 0))
        || (!view.settingsOpen && curTabKey === n.key)
      ))
    : CUI_PRIMARY_NAV
  const visiblePrimaryNav = (() => {
    if (!customNavCfg) return defaultPrimaryNav
    const mapByKey = new Map(CUI_PRIMARY_NAV.map(n => [n.key, n]))
    const list = customNavCfg.primary.map(k => mapByKey.get(k)).filter(Boolean)
    if (!view.settingsOpen && mapByKey.has(curTabKey) && !list.some(n => n.key === curTabKey)) {
      list.push(mapByKey.get(curTabKey))
    }
    return list
  })()
  const pinnedPrimarySet = new Set(customNavCfg ? customNavCfg.primary : defaultPrimaryNav.map(n => n.key))
  const defaultToolsBase = isTopTabArch
    ? (isSimpleMode ? ['settings'] : ['boundaries', 'settings'])
    : (isSimpleMode ? ['settings'] : [...CUI_ALL_TOOL_NAV_KEYS])
  const visibleToolKeys = (() => {
    const activeToolKey = view.settingsOpen
      ? 'settings'
      : (['boundaries', 'extensions', 'portability'].includes(curTabKey) ? curTabKey : '')
    if (customNavCfg) {
      const list = [...customNavCfg.tools]
      if (activeToolKey && !list.includes(activeToolKey)) list.push(activeToolKey)
      return list
    }
    const list = [...defaultToolsBase]
    if (activeToolKey && !list.includes(activeToolKey)) {
      if (activeToolKey !== 'settings' && list.includes('settings')) {
        const sIdx = list.indexOf('settings')
        list.splice(sIdx, 0, activeToolKey)
      } else {
        list.push(activeToolKey)
      }
    }
    return list
  })()
  const pinnedToolsSet = new Set(customNavCfg ? customNavCfg.tools : defaultToolsBase)
  const fallbackCurrentForDiy = {
    primary: defaultPrimaryNav.map(n => n.key),
    tools: defaultToolsBase,
  }

  const navigateTab = nextTab => {
    setMoreOpen(false)
    setMoreModulesOpen(false)
    patch({
      tab: nextTab,
      settingsOpen: false,
      secModelMenuOpen: false,
      secPaceMenuOpen: false,
      secPermMenuOpen: false,
      tacticalMenuOpen: false,
      boundMoreMenuOpen: false,
    })
  }

  const navBadgeCount = key => {
    if (key === 'tasks') return openCount
    if (key === 'missions') return missionsBadge
    if (key === 'peers') return peersBadge
    if (key === 'chief') return secBadge
    if (key === 'archive') return archiveBadge
    return 0
  }

  const parseDragPayload = e => {
    if (dragSessionRef.current && dragSessionRef.current.key) return dragSessionRef.current
    if (dragNav && dragNav.key) return dragNav
    try {
      const raw = e && e.dataTransfer ? e.dataTransfer.getData('text/plain') : ''
      const idx = raw.indexOf(':')
      if (idx > 0) {
        return {
          group: raw.slice(0, idx) === 'tools' ? 'tools' : 'primary',
          key: raw.slice(idx + 1).trim(),
          fromBar: true,
        }
      }
    } catch {}
    return null
  }

  const clearDragState = (commitToast = false) => {
    const sess = dragSessionRef.current
    if (commitToast && sess && sess.moved) {
      patch({ notice: '✦ 已调整边栏图标顺序' })
    }
    if (sess) {
      justDraggedUntilRef.current = Date.now() + 140
    }
    dragSessionRef.current = null
    setDragNav(null)
    setRemoveDropOver(false)
    setDiyZoneOver(null)
  }

  const startDragSession = (e, group, key, fromBar) => {
    const payload = {
      group,
      key,
      fromBar,
      moved: false,
      lastTargetKey: '',
      lastSwapAt: 0,
    }
    dragSessionRef.current = payload
    setDragNav({ group, key })
    setRemoveDropOver(false)
    setDiyZoneOver(null)
    try {
      if (e && e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', `${group}:${key}`)
      }
    } catch {}
  }

  const liveSwapNav = (group, targetKey) => {
    const sess = dragSessionRef.current
    if (!sess || sess.group !== group || !targetKey || sess.key === targetKey) return false
    const now = Date.now()
    if (sess.lastTargetKey === targetKey && now - sess.lastSwapAt < 160) return true
    const beforeCfg = store.customNavIcons
    reorderCustomNavIcon(group, sess.key, targetKey, fallbackCurrentForDiy, { silent: true })
    sess.lastTargetKey = targetKey
    sess.lastSwapAt = now
    if (store.customNavIcons !== beforeCfg) {
      sess.moved = true
      sess.fromBar = true
    }
    return true
  }

  const bindBarContainerDropProps = () => ({
    onDragOver: e => {
      if (!dragSessionRef.current) return
      e.preventDefault()
      try {
        if (e && e.dataTransfer) e.dataTransfer.dropEffect = 'move'
      } catch {}
    },
    onDrop: e => {
      if (!dragSessionRef.current) return
      e.preventDefault()
      clearDragState(true)
    },
  })

  const bindBarDragProps = (group, key, isLocked = false) => ({
    draggable: !isLocked,
    'data-dragging': dragNav && dragNav.group === group && dragNav.key === key ? '1' : undefined,
    onDragStart: isLocked
      ? undefined
      : e => startDragSession(e, group, key, true),
    onDragEnter: e => {
      const payload = parseDragPayload(e)
      if (!payload) return
      e.preventDefault()
      try {
        if (e && e.dataTransfer) e.dataTransfer.dropEffect = 'move'
      } catch {}
      if (payload.group === group && payload.key !== key) {
        liveSwapNav(group, key)
      }
    },
    onDragOver: e => {
      const payload = parseDragPayload(e)
      if (!payload) return
      e.preventDefault()
      try {
        if (e && e.dataTransfer) e.dataTransfer.dropEffect = 'move'
      } catch {}
      if (payload.group === group && payload.key !== key) {
        liveSwapNav(group, key)
      }
    },
    onDrop: e => {
      const payload = parseDragPayload(e)
      if (!payload) return
      e.preventDefault()
      e.stopPropagation()
      if (payload.group === group && payload.key !== key) {
        liveSwapNav(group, key)
      }
      clearDragState(true)
    },
    onDragEnd: () => clearDragState(true),
  })

  const bindRemoveDropProps = () => ({
    'data-drop-remove': removeDropOver ? '1' : undefined,
    onDragOver: e => {
      const payload = parseDragPayload(e)
      if (!payload || !payload.fromBar) return
      if (payload.group === 'primary' && payload.key === 'chief') return
      e.preventDefault()
      e.stopPropagation()
      try {
        if (e && e.dataTransfer) e.dataTransfer.dropEffect = 'move'
      } catch {}
      if (!removeDropOver) setRemoveDropOver(true)
    },
    onDragLeave: e => {
      if (removeDropOver && e.currentTarget && !e.currentTarget.contains(e.relatedTarget)) {
        setRemoveDropOver(false)
      }
    },
    onDrop: e => {
      const payload = parseDragPayload(e)
      if (!payload || !payload.fromBar) return
      if (payload.group === 'primary' && payload.key === 'chief') return
      e.preventDefault()
      e.stopPropagation()
      const metaList = payload.group === 'tools' ? CUI_TOOL_NAV_META : CUI_PRIMARY_NAV
      const found = metaList.find(m => m.key === payload.key)
      const label = found ? bi(found.zh, found.en) : payload.key
      unpinCustomNavIcon(payload.group, payload.key, fallbackCurrentForDiy, label)
      clearDragState(false)
    },
  })

  return {
    dragNav, setDragNav,
    removeDropOver, setRemoveDropOver,
    diyZoneOver, setDiyZoneOver,
    dragSessionRef, justDraggedUntilRef,
    customNavCfg, isCustomNav,
    defaultPrimaryNav, visiblePrimaryNav, pinnedPrimarySet,
    defaultToolsBase, visibleToolKeys, pinnedToolsSet,
    fallbackCurrentForDiy,
    navigateTab, navBadgeCount,
    parseDragPayload, clearDragState, startDragSession, liveSwapNav,
    bindBarContainerDropProps, bindBarDragProps, bindRemoveDropProps,
  }
}
