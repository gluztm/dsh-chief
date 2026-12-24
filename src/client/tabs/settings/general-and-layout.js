/**
 * src/client/tabs/settings/general-and-layout.js — 渠道 1：称呼与布局、常用场景预设、面板显示位置与导航自定。
 * Extracted from src/client/tabs/settings.js.
 */
import { React, h } from '../../react-runtime.js'
import { EXPECTED_BACKEND_BUILD } from '../../constants.js'
import { bi, chiefDisplayName } from '../../i18n.js'
import { store, patch, savePlacementPref, CUI_ALL_PRIMARY_NAV_KEYS, CUI_ALL_TOOL_NAV_KEYS, normalizeCustomNavIcons, saveCustomNavIcons, toggleCustomNavIcon, resetCustomNavIcons } from '../../store.js'
import { updateSecConfig, applyScenarioPreset } from '../../api.js'
import { Icon, Switch, AccCard } from '../../components/common.js'
import { renderCuiPlacementSelectorBlock } from '../../v3/settings-shared.js'

export function renderSettingsGeneralAndLayout({ view, meta, mode, sections, layout }) {
  const { isSimpleMode, settingsTab } = mode
  const { appearanceOpen, setAppearanceOpen, presetsOpen, setPresetsOpen, placementOpen, setPlacementOpen } = sections
  const { activePreset, presets, langSummary, placementPref, placementMode, subOpenMode, placementLabel, personalSettings } = layout
  return     // ---------------- TAB 1: BASICS & LAYOUT ----------------
    !isSimpleMode && settingsTab === 'basics'
      ? h(
          React.Fragment,
          null,
          h(
            AccCard,
            {
              open: appearanceOpen,
              onToggle: () => setAppearanceOpen(v => !v),
              tone: 'violet',
              icon: h(Icon, { name: 'sliders', size: 13.5, style: { color: 'var(--dnb-accent)' } }),
              title: bi('称呼与布局', 'Identity & Layout'),
              badges: h('span', { className: 'dnb-acc-badge' }, 'v' + EXPECTED_BACKEND_BUILD),
              preview: `${chiefDisplayName(view)} · ${langSummary}`,
              bodyStyle: { padding: '8px 11px 10px', display: 'flex', flexDirection: 'column', gap: 10 },
            },
      personalSettings,
    ),

    // 2. Scenario Presets (Default Expanded)
    h(
      AccCard,
      {
        open: presetsOpen,
        onToggle: () => setPresetsOpen(v => !v),
        tone: 'cyan',
        title: bi('常用场景预设', 'Scenario Presets'),
        badges: h('span', { className: 'dnb-acc-badge', 'data-tone': activePreset ? 'accent' : undefined },
          activePreset
            ? (presets.find(p => p.id === activePreset)?.title || activePreset)
            : bi('自定义', 'Custom')),
        preview: presets.map(p => p.title).join(' / '),
        bodyStyle: { padding: 0 },
      },
      h(
        'div',
        { className: 'dnb-preset-grid' },
        presets.map(p => {
          const isCur = activePreset === p.id
          return h(
            'button',
            {
              key: p.id,
              type: 'button',
              className: 'dnb-preset-card',
              'data-active': isCur ? '1' : '0',
              title: p.desc,
              onClick: () => void applyScenarioPreset(p.id),
            },
            h('div', { className: 'dnb-preset-title' }, h('span', null, p.icon), h('span', null, p.title)),
            h('span', { className: 'dnb-preset-tag' }, p.tag),
            h('div', { className: 'dnb-preset-desc' }, p.desc),
          )
        }),
      ),
    ),

    // 3. Panel Placement Mode & Session Opt-In (Collapsed by default)
    h(
      AccCard,
      {
        open: placementOpen,
        onToggle: () => setPlacementOpen(v => !v),
        tone: 'indigo',
        icon: h(Icon, { name: 'sidebarRight', size: 13.5, style: { color: 'var(--dnb-accent)' } }),
        title: bi('面板显示位置与会话开关', 'Placement & Session Opt-In'),
        badges: h('span', { className: 'dnb-acc-badge', 'data-tone': 'accent' }, placementLabel),
        preview: bi(
          `${meta.sessionEnabled !== false ? '本对话已启用' : '本对话未启用'} · 新会话${meta.defaultAutoEnableSessions ? '自动开' : '默认关'}`,
          `${meta.sessionEnabled !== false ? 'Session ON' : 'Session OFF'} · New chats ${meta.defaultAutoEnableSessions ? 'Auto' : 'Manual'}`,
        ),
        bodyStyle: { padding: '8px 11px 10px' },
      },
      renderCuiPlacementSelectorBlock({
        variant: 'panel',
        key: 'basics-placement',
        placementMode,
        onSelect: (k, label) => {
          savePlacementPref({ placement: k })
          patch({ notice: bi('已切换显示位置：', 'Updated placement: ') + label })
        },
      }),
      h(
        'div',
        { className: 'dnb-cell', style: { justifyContent: 'space-between', padding: '7px 2px' } },
        h('span', { style: { fontSize: 12 } }, bi('输入框旁保留参谋长快捷按钮', 'Keep shortcut button next to composer')),
        h(Switch, {
          checked: placementPref.showComposerEntry !== false,
          onChange: on => savePlacementPref({ showComposerEntry: on }),
        }),
      ),
      h(
        'div',
        { className: 'dnb-cell', style: { justifyContent: 'space-between', padding: '7px 2px' } },
        h('span', { style: { fontSize: 12 } }, bi('右下角保留浮动快捷按钮', 'Keep floating corner button')),
        h(Switch, {
          checked: placementPref.showCornerTrigger === true,
          onChange: on => savePlacementPref({ showCornerTrigger: on }),
        }),
      ),
      h(
        'div',
        { className: 'dnb-cell', style: { justifyContent: 'space-between', padding: '7px 2px' } },
        h('span', { style: { fontSize: 12 } }, bi('子代理窗口隐藏参谋长页面', 'Hide Chief view in subagent sessions')),
        h(Switch, {
          checked: placementPref.hideInSubagent !== false,
          onChange: on => savePlacementPref({ hideInSubagent: on }),
        }),
      ),
      h(
        'div',
        { className: 'dnb-cell', style: { justifyContent: 'space-between', padding: '7px 2px', gap: 8 } },
        h('span', { style: { fontSize: 12 } }, bi('子代理对话打开方式', 'Open subagent chat in')),
        h(
          'div',
          { className: 'dnb-seg', style: { padding: 2, flexShrink: 0 } },
          [
            { key: 'tab', label: bi('现有栏加页签', 'Sidebar Tab') },
            { key: 'split', label: bi('新开分屏', 'New Split Pane') },
          ].map(opt =>
            h('button', {
              key: opt.key,
              type: 'button',
              className: 'dnb-seg-btn',
              style: { padding: '3px 8px', fontSize: 11 },
              'data-active': subOpenMode === opt.key ? '1' : '0',
              onClick: () => {
                savePlacementPref({ subagentOpenMode: opt.key })
                patch({ notice: bi('已切换子代理打开方式：', 'Subagent open mode: ') + opt.label })
              },
            }, opt.label),
          ),
        ),
      ),
      view && view.sessionId
        ? h(
            'div',
            { className: 'dnb-cell', style: { justifyContent: 'space-between', padding: '7px 2px', gap: 8 } },
            h('div', { style: { minWidth: 0 } },
              h('div', { style: { fontSize: 12 } }, bi('本对话启用参谋长', 'Enable Chief for this session')),
              h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', marginTop: 1 } },
                bi('关闭后本对话恢复普通聊天窗口，不打扰也不自动拦截', 'When off, this chat runs clean with no prompts or safety blocking')),
            ),
            h(Switch, {
              checked: meta.sessionEnabled !== false,
              onChange: on => void updateSecConfig({ sessionEnabled: on }),
            }),
          )
        : null,
      h(
        'div',
        { className: 'dnb-cell', style: { justifyContent: 'space-between', padding: '7px 2px', gap: 8 } },
        h('div', { style: { minWidth: 0 } },
          h('div', { style: { fontSize: 12 } }, bi('新对话默认自动启用参谋长', 'Auto-enable Chief in new sessions')),
          h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', marginTop: 1 } },
            bi('默认关闭，仅在开启或用过参谋长的对话里生效', 'Off by default: applies only to enabled sessions')),
        ),
        h(Switch, {
          checked: Boolean(meta.defaultAutoEnableSessions),
          onChange: on => void updateSecConfig({ defaultAutoEnableSessions: on }),
        }),
      ),
      h(
        'div',
        { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', lineHeight: 1.45, marginTop: 4 } },
        bi('修改后立即同步顶部入口与侧栏，无需重启。', 'Updates top tab and sidebar immediately.'),
      ),
      (() => {
        const customNavCfg = normalizeCustomNavIcons(
          view && view.customNavIcons !== undefined ? view.customNavIcons : store.customNavIcons,
        )
        const isCustomNav = Boolean(customNavCfg)
        const isExpert = (view && view.uiExperienceMode ? view.uiExperienceMode : store.uiExperienceMode) === 'expert'
        const fallbackDiy = {
          primary: isExpert ? [...CUI_ALL_PRIMARY_NAV_KEYS] : ['chief', 'tasks', 'missions'],
          tools: isExpert ? [...CUI_ALL_TOOL_NAV_KEYS] : ['settings'],
        }
        const pinnedPrimary = new Set(customNavCfg ? customNavCfg.primary : fallbackDiy.primary)
        const pinnedTools = new Set(customNavCfg ? customNavCfg.tools : fallbackDiy.tools)
        const primaryOpts = [
          { key: 'chief', zh: '主页', en: 'Home', locked: true },
          { key: 'tasks', zh: '任务', en: 'Tasks' },
          { key: 'missions', zh: '任务线', en: 'Task Lines' },
          { key: 'peers', zh: '协同', en: 'Peers' },
          { key: 'archive', zh: '资料', en: 'Docs' },
          { key: 'extmem', zh: '记忆', en: 'Memory' },
        ]
        const toolOpts = [
          { key: 'boundaries', zh: '安全边界', en: 'Guards' },
          { key: 'extensions', zh: 'DIY 工坊', en: 'DIY Hub' },
          { key: 'portability', zh: '备份迁移', en: 'Backup' },
          { key: 'settings', zh: '偏好设置', en: 'Settings' },
        ]
        return h(
          'div',
          { className: 'cui-settings-nav-diy', 'data-cui-settings-nav-diy': '1' },
          h(
            'div',
            { className: 'cui-settings-nav-diy-hd' },
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
              h('span', { style: { fontSize: 12, fontWeight: 600, color: 'var(--dnb-text)' } }, bi('自定义边栏', 'Customize Sidebar Icons')),
              h('span', { className: 'dnb-acc-badge', 'data-tone': isCustomNav ? 'accent' : undefined },
                isCustomNav ? bi('已自定义', 'Custom') : bi('自动跟随视图', 'Auto')),
            ),
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 4 } },
              h('button', {
                type: 'button',
                className: 'dnb-mini-btn',
                onClick: () => saveCustomNavIcons({
                  primary: [...CUI_ALL_PRIMARY_NAV_KEYS],
                  tools: [...CUI_ALL_TOOL_NAV_KEYS],
                }, { noticeText: '✦ 已将全部功能图标放到边栏' }),
              }, bi('全部放入', 'Pin All')),
              isCustomNav
                ? h('button', {
                    type: 'button',
                    className: 'dnb-mini-btn',
                    onClick: () => resetCustomNavIcons(),
                  }, bi('恢复默认', 'Reset'))
                : null,
            ),
          ),
          h('div', { className: 'cui-settings-nav-diy-sub' }, bi('主导航图标', 'Primary Nav')),
          h(
            'div',
            { className: 'cui-settings-nav-chips' },
            primaryOpts.map(opt => {
              const pinned = pinnedPrimary.has(opt.key)
              const label = bi(opt.zh, opt.en)
              return h('button', {
                key: opt.key,
                type: 'button',
                className: 'cui-nav-pin-btn',
                disabled: Boolean(opt.locked),
                'data-cui-settings-pin': opt.key,
                'data-pinned': pinned ? '1' : '0',
                onClick: () => toggleCustomNavIcon('primary', opt.key, fallbackDiy, label),
              }, opt.locked ? `${label} · ${bi('常驻', 'Lock')}` : `${pinned ? '✓' : '+'} ${label}`)
            }),
          ),
          h('div', { className: 'cui-settings-nav-diy-sub' }, bi('底部工具图标（或顶栏工具）', 'Tool Icons')),
          h(
            'div',
            { className: 'cui-settings-nav-chips' },
            toolOpts.map(opt => {
              const pinned = pinnedTools.has(opt.key)
              const label = bi(opt.zh, opt.en)
              return h('button', {
                key: opt.key,
                type: 'button',
                className: 'cui-nav-pin-btn',
                'data-cui-settings-pin': opt.key,
                'data-pinned': pinned ? '1' : '0',
                onClick: () => toggleCustomNavIcon('tools', opt.key, fallbackDiy, label),
              }, `${pinned ? '✓' : '+'} ${label}`)
            }),
          ),
          h(
            'div',
            { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', lineHeight: 1.4, marginTop: 2 } },
            bi('提示：点边栏左下角（或顶栏右侧）⊞ 图标，还可按住拖动调整图标排列顺序。', 'Tip: Open the ⊞ drawer on the sidebar or top nav to reorder icons as well.'),
          ),
        )
      })(),
    ),
        )
      : null
}
