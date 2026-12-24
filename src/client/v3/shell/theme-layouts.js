/**
 * src/client/v3/shell/theme-layouts.js — 渠道 2：五套主题工作台骨架布局（linen / glass / prism / class / slate）。
 * Extracted from src/client/v3/shell.js.
 */
import { React, h } from '../../react-runtime.js'
import { bi } from '../../i18n.js'
import { patch, runtimeRefs } from '../../store.js'
import { loadChiefModels } from '../../api.js'
import { Icon } from '../../components/common.js'
import { ModelPickerPopover } from '../../components/modals.js'
import { ChiefComposerBar } from '../../tabs/chief.js'
import { CuiTooltipLayer } from '../page-chrome.js'
import { renderChiefChildSlot } from '../extension-slots.js'
import { renderShellHeaderUtilityBtns } from './chrome-and-modals.js'

export function renderShellThemeLayout({ view, board, v3Theme, header, nav, content, overlays, host }) {
  const { setMoreOpen, usageOpen, setUsageOpen, meta, activeTitle, renderPatOverlay, renderBrandIdentity, effBadge, modelShort, toggleVoiceAction, utilityProps } = header
  const { justDraggedUntilRef, extMemBadge, curTabKey, visiblePrimaryNav, navigateTab, navBadgeCount, activeRailSub, bindBarContainerDropProps, bindBarDragProps, renderLeftRail, renderTopToolIcons } = nav
  const { showFullComposer, collapsedBlockerDock, bannersNode, ledger, stageNode } = content
  const { morePopoverNode, renderUsagePopover, moreModulesPopoverNode } = overlays
  const { renderSlot, childSlotPrefix, secBarRef, setComposerExpanded } = host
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
              renderShellHeaderUtilityBtns(utilityProps, 'cui-ed-icon-btn'),
            ),
            morePopoverNode,
            moreModulesPopoverNode,
            renderUsagePopover(false),
            h(ModelPickerPopover, { view }),
          ),
          h(
            'div',
            { className: 'cui-ed-nav-row' },
            h(
              'nav',
              {
                className: 'cui-ed-nav-tabs',
                'aria-label': bi('书页导航', 'Sections'),
                ...bindBarContainerDropProps(),
              },
              visiblePrimaryNav.map(nav => {
                const isCur = !view.settingsOpen && curTabKey === nav.key
                const cnt = navBadgeCount(nav.key)
                const memOff = nav.key === 'extmem' && !extMemBadge
                return h(
                  'button',
                  {
                    key: nav.key,
                    type: 'button',
                    className: 'cui-ed-tab',
                    'data-tab': nav.key,
                    'data-active': isCur ? '1' : '0',
                    ...(memOff ? { 'data-mem-off': '1' } : {}),
                    'data-cui-tip-title': bi(nav.tipTitleZh, nav.tipTitleEn),
                    'data-cui-tip-meta': bi(nav.tipMetaZh, nav.tipMetaEn),
                    'data-cui-tip': bi(nav.tipZh, nav.tipEn),
                    ...bindBarDragProps('primary', nav.key, nav.key === 'chief'),
                    onClick: () => {
                      if (Date.now() < justDraggedUntilRef.current) return
                      navigateTab(nav.key)
                    },
                  },
                  h('span', null, bi(nav.zh, nav.en)),
                  cnt > 0 ? h('span', { className: 'cui-ed-tab-cnt' }, cnt > 99 ? '99+' : String(cnt)) : null,
                )
              }),
              renderChiefChildSlot(renderSlot, `${childSlotPrefix}.tabs`, { view, meta, activeTab: curTabKey, navigateTab }),
            ),
            h('div', { className: 'cui-ed-nav-tools', ...bindBarContainerDropProps() }, renderTopToolIcons('cui-ed-icon-btn', 13.5)),
          ),
        ),
        bannersNode,
        stageNode,
      ),
      showFullComposer
        ? h('div', { className: 'cui-ed-composer-shell' }, h(ChiefComposerBar, { view, barRef: secBarRef, board, usageOpen }))
        : h(
            React.Fragment,
            null,
            collapsedBlockerDock,
            h(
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
                  h('span', null, bi('给当前对话参谋长发消息…', 'Message Chief for this chat…')),
                ),
                h(
                  'div',
                  { className: 'cui-ed-composer-actions' },
                  h('button', {
                    type: 'button',
                    className: 'cui-ed-icon-btn',
                    'aria-label': bi('语音模式 (Alt+V)', 'Voice Mode (Alt+V)'),
                    'data-cui-tip': bi('打开语音面聊模式 (Alt+V)', 'Open Voice Mode (Alt+V)'),
                    onClick: () => {
                      if (typeof runtimeRefs.toggleVoiceMode === 'function') void runtimeRefs.toggleVoiceMode()
                      else patch({ voiceModeActive: true, voiceStageMinimized: false })
                    },
                  }, h(Icon, { name: 'mic', size: 13.5 })),
                  h('button', {
                    type: 'button',
                    className: 'cui-ed-send-circle',
                    'aria-label': bi('展开对话输入', 'Open Composer'),
                    'data-cui-tip': bi('展开完整输入框，支持 @指定目标与快捷指令', 'Expand full composer'),
                    onClick: () => setComposerExpanded(true),
                  }, '↑'),
                ),
              ),
            ),
          ),
      renderPatOverlay(),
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
              renderShellHeaderUtilityBtns(utilityProps, 'cui-sq-btn'),
            ),
            morePopoverNode,
            moreModulesPopoverNode,
            renderUsagePopover(false),
            h(ModelPickerPopover, { view }),
          ),
          h(
            'div',
            { className: 'cui-main cui-cdx-float-stage' },
            bannersNode,
            stageNode,
          ),
          showFullComposer
            ? h(ChiefComposerBar, { view, barRef: secBarRef, board, usageOpen })
            : h(
                React.Fragment,
                null,
                collapsedBlockerDock,
                h(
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
                      h('span', null, bi('向参谋长发消息…', 'Message Chief…')),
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
              ),
        ),
      ),
      renderPatOverlay(),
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
                renderShellHeaderUtilityBtns(utilityProps, 'cui-sq-btn'),
              ),
              morePopoverNode,
              moreModulesPopoverNode,
              renderUsagePopover(false),
              h(ModelPickerPopover, { view }),
            ),
            bannersNode,
            stageNode,
            showFullComposer
              ? h('div', { className: 'cui-prm-rim cui-prm-composer-wrap' }, h(ChiefComposerBar, { view, barRef: secBarRef, board, usageOpen }))
              : h(
                  React.Fragment,
                  null,
                  collapsedBlockerDock,
                  h(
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
                      h('button', {
                        type: 'button',
                        className: 'cui-sq-btn',
                        style: { width: 26, height: 26 },
                        'aria-label': bi('展开对话输入', 'Open Composer'),
                        'data-cui-tip': bi('展开完整输入框，支持 @指定目标与快捷指令', 'Expand full composer'),
                        onClick: () => setComposerExpanded(true),
                      }, '↑'),
                    ),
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
              h('span', { style: { background: '#4285F4' } }),
              h('span', { style: { background: '#EA4335' } }),
              h('span', { style: { background: '#FBBC05' } }),
              h('span', { style: { background: '#34A853' } })),
            h('span', { className: 'cui-prm-status-page' }, activeTitle),
            h('span', { className: 'cui-prm-status-sep', 'aria-hidden': 'true' }, '·'),
            h(
              'button',
              {
                type: 'button',
                className: 'cui-prm-status-btn',
                title: bi('切换参谋模型与思考档位', 'Switch Chief model & effort'),
                onClick: e => {
                  e.stopPropagation()
                  setMoreOpen(false)
                  setUsageOpen(false)
                  const nextOpen = !view.secModelMenuOpen
                  patch({ secModelMenuOpen: nextOpen, ...(nextOpen ? { secModelMenuSlot: 'chief' } : {}), secPaceMenuOpen: false, secPermMenuOpen: false })
                  if (nextOpen) void loadChiefModels(true)
                },
              },
              `${modelShort} / ${effBadge}`,
            ),
          ),
          h(
            'div',
            { className: 'cui-prm-status-right' },
            h(
              'button',
              {
                type: 'button',
                className: 'cui-prm-status-btn',
                title: bi('查看 Token 用量与账本详情', 'Inspect token usage & ledger'),
                onClick: e => {
                  e.stopPropagation()
                  setMoreOpen(false)
                  setUsageOpen(v => !v)
                },
              },
              `${ledger.totalCalls || 0}x · ${Math.round((Number(ledger.totalTokens) || 0) / 1000)}K`,
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'cui-prm-kbd',
                style: { cursor: 'pointer', background: 'transparent', border: 'none' },
                'data-cui-tip-title': bi('语音对话快捷键', 'Voice Mode Shortcut'),
                'data-cui-tip': bi('点击切换语音界面（快捷键 Alt+V）', 'Click to toggle voice mode (Alt+V)'),
                onClick: toggleVoiceAction,
              },
              'ALT+V',
            ),
          ),
        ),
      ),
      renderPatOverlay(),
    h(CuiTooltipLayer, null),
    )
  }

  /* ==========================================================================
   * SHELL ARCHITECTURE E: Class Theme (Class 主题 — 无左侧轨 + 顶部分段胶囊 + 零纹理)
   * ======================================================================== */
  if (v3Theme === 'class') {
    return h(
      React.Fragment,
      null,
      h(
        'div',
        {
          className: 'cui-root cui-cls-shell',
          'data-cui-theme': v3Theme,
          ...(activeRailSub ? { 'data-rail-sub': activeRailSub } : {}),
        },
        h(
          'header',
          { className: 'cui-cls-header', onClick: e => e.stopPropagation() },
          h(
            'div',
            { className: 'cui-cls-header-top' },
            h(
              'div',
              { className: 'cui-topbar-left' },
              renderBrandIdentity('cui-cls-title'),
            ),
            h(
              'div',
              { className: 'cui-topbar-right' },
              renderShellHeaderUtilityBtns(utilityProps, 'cui-cls-icon-btn'),
            ),
            morePopoverNode,
            moreModulesPopoverNode,
            renderUsagePopover(false),
            h(ModelPickerPopover, { view }),
          ),
          h(
            'div',
            { className: 'cui-cls-nav-row' },
            h(
              'nav',
              {
                className: 'cui-cls-seg-tabs',
                'aria-label': bi('分段导航', 'Segmented Navigation'),
                ...bindBarContainerDropProps(),
              },
              visiblePrimaryNav.map(nav => {
                const isCur = !view.settingsOpen && curTabKey === nav.key
                const cnt = navBadgeCount(nav.key)
                const memOff = nav.key === 'extmem' && !extMemBadge
                return h(
                  'button',
                  {
                    key: nav.key,
                    type: 'button',
                    className: 'cui-cls-seg-tab',
                    'data-tab': nav.key,
                    'data-active': isCur ? '1' : '0',
                    ...(memOff ? { 'data-mem-off': '1' } : {}),
                    'data-cui-tip-title': bi(nav.tipTitleZh, nav.tipTitleEn),
                    'data-cui-tip-meta': bi(nav.tipMetaZh, nav.tipMetaEn),
                    'data-cui-tip': bi(nav.tipZh, nav.tipEn),
                    ...bindBarDragProps('primary', nav.key, nav.key === 'chief'),
                    onClick: () => {
                      if (Date.now() < justDraggedUntilRef.current) return
                      navigateTab(nav.key)
                    },
                  },
                  h('span', null, bi(nav.zh, nav.en)),
                  cnt > 0 ? h('span', { className: 'cui-cls-seg-cnt' }, cnt > 99 ? '99+' : String(cnt)) : null,
                )
              }),
              renderChiefChildSlot(renderSlot, `${childSlotPrefix}.tabs`, { view, meta, activeTab: curTabKey, navigateTab }),
            ),
            h('div', { className: 'cui-cls-nav-tools', ...bindBarContainerDropProps() }, renderTopToolIcons('cui-cls-icon-btn', 13.5)),
          ),
        ),
        bannersNode,
        stageNode,
      ),
      showFullComposer
        ? h('div', { className: 'cui-cls-composer-shell' }, h(ChiefComposerBar, { view, barRef: secBarRef, board, usageOpen }))
        : h(
            React.Fragment,
            null,
            collapsedBlockerDock,
            h(
              'div',
              { ref: secBarRef, className: 'cui-cls-composer-bar' },
              h(
                'button',
                {
                  type: 'button',
                  className: 'cui-cls-composer-prompt',
                  onClick: () => setComposerExpanded(true),
                },
                h(Icon, { name: 'sparkles', size: 12.5, style: { color: 'var(--cui-accent)' } }),
                h('span', null, bi('向当前对话参谋长发消息…', 'Message Chief for this chat…')),
              ),
              h('button', {
                type: 'button',
                className: 'cui-cls-icon-btn',
                'aria-label': bi('语音模式 (Alt+V)', 'Voice Mode (Alt+V)'),
                'data-cui-tip': bi('打开语音面聊模式 (Alt+V)', 'Open Voice Mode (Alt+V)'),
                onClick: () => {
                  if (typeof runtimeRefs.toggleVoiceMode === 'function') void runtimeRefs.toggleVoiceMode()
                  else patch({ voiceModeActive: true, voiceStageMinimized: false })
                },
              }, h(Icon, { name: 'mic', size: 13 })),
              h('button', {
                type: 'button',
                className: 'cui-cls-send-btn',
                'aria-label': bi('展开对话输入', 'Open Composer'),
                'data-cui-tip': bi('展开完整输入框，支持 @指定目标与快捷指令', 'Expand full composer'),
                onClick: () => setComposerExpanded(true),
              }, '↑'),
            ),
          ),
      renderPatOverlay(),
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
            renderShellHeaderUtilityBtns(utilityProps, 'cui-sq-btn'),
          ),
          morePopoverNode,
          moreModulesPopoverNode,
          renderUsagePopover(false),
          h(ModelPickerPopover, { view }),
        ),
        bannersNode,
        stageNode,
      ),
    ),
    showFullComposer
      ? h(ChiefComposerBar, { view, barRef: secBarRef, board, usageOpen })
      : h(
          React.Fragment,
          null,
          collapsedBlockerDock,
          h(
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
              h('span', null, bi('向参谋长提问…', 'Ask Chief…')),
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
            h('button', {
              type: 'button',
              className: 'cui-sq-btn',
              style: { width: 30, height: 30 },
              'aria-label': bi('展开对话输入', 'Open Composer'),
              'data-cui-tip': bi('展开完整输入框，支持 @指定目标与快捷指令', 'Expand full composer'),
              onClick: () => setComposerExpanded(true),
            }, '↑'),
          ),
        ),
    renderPatOverlay(),
    h(CuiTooltipLayer, null),
  )
}
