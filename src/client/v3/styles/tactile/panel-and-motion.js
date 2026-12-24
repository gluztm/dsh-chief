/**
 * src/client/v3/styles/tactile/panel-and-motion.js — 渠道 2：主面板全量控件触感与微交互动画。
 * Extracted from src/client/v3/styles/tactile-themes.js.
 */
import { cuiTacLightRules } from './tokens-and-host.js'

export const CSS_CUI_TAC_PANEL_AND_MOTION = `
  /* ============================================================================
   * 5. 主面板全量按钮、分页器、折叠卡与输入框触感统一 (.dnb-panel.cui-v3-host)
   * ============================================================================ */

  /* 5.1 标准按钮 (.cui-btn) 与主按钮 (.dnb-primary-btn) */
  .dnb-panel.cui-v3-host .cui-btn {
    border-radius: var(--cui-t-radius-btn, var(--cui-btn-radius, 6px));
    border-color: var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-btn-bg, var(--cui-card));
    color: var(--cui-t-btn-fg, var(--cui-text));
    box-shadow: var(--cui-t-btn-shadow, none);
    transition: background 150ms cubic-bezier(0.22, 1, 0.36, 1), border-color 150ms ease, color 150ms ease, box-shadow 160ms ease, transform 100ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .dnb-panel.cui-v3-host .cui-btn:hover:not(:disabled) {
    background: var(--cui-t-btn-bg-hover, var(--cui-card-hover));
    border-color: var(--cui-t-btn-border-hover, var(--cui-border-strong));
    box-shadow: var(--cui-t-btn-shadow-hover, none);
    transform: translateY(var(--cui-t-hover-y, -1px));
  }
  .dnb-panel.cui-v3-host .cui-btn:active:not(:disabled) {
    transform: scale(0.965);
  }
  .dnb-panel.cui-v3-host .cui-btn:focus-visible,
  .dnb-panel.cui-v3-host .dnb-primary-btn:focus-visible {
    outline: none;
    box-shadow: var(--cui-t-focus-ring);
  }
  .dnb-panel.cui-v3-host .cui-btn[data-tone="primary"],
  .dnb-panel.cui-v3-host .dnb-primary-btn {
    position: relative;
    overflow: hidden;
    border-radius: var(--cui-t-radius-btn, var(--cui-btn-radius, 6px));
    border: 1px solid var(--cui-t-pri-border, var(--cui-accent));
    background: var(--cui-t-pri-bg, var(--cui-accent));
    color: var(--cui-t-pri-fg, #FFFFFF);
    box-shadow: var(--cui-t-pri-shadow, none);
    transition: background 160ms ease, border-color 160ms ease, box-shadow 180ms cubic-bezier(0.22, 1, 0.36, 1), transform 110ms cubic-bezier(0.22, 1, 0.36, 1), opacity 140ms ease;
  }
  .dnb-panel.cui-v3-host .cui-btn[data-tone="primary"]:hover:not(:disabled),
  .dnb-panel.cui-v3-host .dnb-primary-btn:hover:not(:disabled) {
    background: var(--cui-t-pri-bg-hover, var(--cui-accent-hi));
    box-shadow: var(--cui-t-pri-shadow-hover, var(--cui-t-pri-shadow, none));
    transform: translateY(var(--cui-t-hover-y, -1px));
  }
  .dnb-panel.cui-v3-host .cui-btn[data-tone="primary"]:active:not(:disabled),
  .dnb-panel.cui-v3-host .dnb-primary-btn:active:not(:disabled) {
    transform: translateY(0.5px) scale(0.975);
  }

  /* 5.2 胶囊按钮 (.dnb-pill) 与迷你按钮 (.dnb-mini-btn) */
  .dnb-panel.cui-v3-host .dnb-pill,
  .dnb-panel.cui-v3-host .dnb-mini-btn {
    border-radius: var(--cui-t-radius-chip, var(--cui-btn-radius, 6px));
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-btn-bg, var(--cui-card));
    color: var(--cui-t-btn-fg, var(--cui-text));
    box-shadow: var(--cui-t-btn-shadow, none);
    transition: background 150ms cubic-bezier(0.22, 1, 0.36, 1), border-color 150ms ease, color 150ms ease, box-shadow 160ms ease, transform 100ms cubic-bezier(0.22, 1, 0.36, 1);
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .dnb-pill',
  '.dnb-panel.cui-v3-host .dnb-mini-btn',
], `    background: var(--cui-t-btn-bg, var(--cui-card));
    border-color: var(--cui-t-btn-border, var(--cui-border));
    color: var(--cui-t-btn-fg, var(--cui-text));`)}
  .dnb-panel.cui-v3-host .dnb-pill:hover:not(:disabled),
  .dnb-panel.cui-v3-host .dnb-mini-btn:hover:not(:disabled) {
    background: var(--cui-t-btn-bg-hover, var(--cui-card-hover));
    border-color: var(--cui-t-btn-border-hover, var(--cui-accent-border));
    box-shadow: var(--cui-t-btn-shadow-hover, none);
    transform: translateY(var(--cui-t-hover-y, -1px));
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .dnb-pill:hover:not(:disabled)',
  '.dnb-panel.cui-v3-host .dnb-mini-btn:hover:not(:disabled)',
], `    background: var(--cui-t-btn-bg-hover, var(--cui-card-hover));
    border-color: var(--cui-t-btn-border-hover, var(--cui-accent-border));`)}
  .dnb-panel.cui-v3-host .dnb-pill:active:not(:disabled),
  .dnb-panel.cui-v3-host .dnb-mini-btn:active:not(:disabled) {
    transform: scale(0.96);
  }
  .dnb-panel.cui-v3-host .dnb-pill:focus-visible,
  .dnb-panel.cui-v3-host .dnb-mini-btn:focus-visible {
    outline: none;
    box-shadow: var(--cui-t-focus-ring);
  }
  .dnb-panel.cui-v3-host .dnb-pill[data-active="1"],
  .dnb-panel.cui-v3-host .dnb-pill-accent,
  .dnb-panel.cui-v3-host .dnb-mini-btn[data-tone="accent"] {
    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    color: var(--cui-t-accent-fg, var(--cui-accent-hi));
    box-shadow: var(--cui-t-active-shadow, none);
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .dnb-pill[data-active="1"]',
  '.dnb-panel.cui-v3-host .dnb-pill-accent',
  '.dnb-panel.cui-v3-host .dnb-mini-btn[data-tone="accent"]',
], `    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    color: var(--cui-t-accent-fg, var(--cui-accent));`)}
  .dnb-panel.cui-v3-host .dnb-pill-danger,
  .dnb-panel.cui-v3-host .dnb-mini-btn[data-tone="danger"] {
    border-color: var(--cui-t-danger-border, rgba(239, 68, 68, 0.36));
    color: var(--cui-t-danger-fg, #EF4444);
  }
  .dnb-panel.cui-v3-host .dnb-pill-danger:hover:not(:disabled),
  .dnb-panel.cui-v3-host .dnb-mini-btn[data-tone="danger"]:hover:not(:disabled) {
    background: var(--cui-t-danger-bg, rgba(239, 68, 68, 0.14));
    border-color: var(--cui-t-danger-fg, #EF4444);
  }

  /* 5.3 分段导航器 (.dnb-seg / .cui-settings-seg) 与筛选芯片 (.cui-chip) */
  .dnb-panel.cui-v3-host .dnb-seg:not(.cui-ed-seg):not(.cui-cdx-seg):not(.cui-prm-seg):not(.cui-cls-seg) {
    border-radius: var(--cui-t-radius-card, 8px);
    background: var(--cui-t-well-bg, var(--cui-well));
    border: 1px solid var(--cui-t-well-border, var(--cui-border));
    box-shadow: var(--cui-t-well-shadow, none);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-seg.cui-settings-seg {
    border-radius: 999px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-seg.cui-settings-seg .dnb-seg-btn {
    border-radius: 999px;
  }
  .dnb-panel.cui-v3-host .dnb-seg-btn {
    border-radius: var(--cui-t-radius-chip, 6px);
    border: 1px solid transparent;
    transition: background 150ms ease, color 150ms ease, border-color 150ms ease, box-shadow 150ms ease, transform 90ms ease;
  }
  .dnb-panel.cui-v3-host .dnb-seg-btn:hover:not([data-active="1"]) {
    background: color-mix(in srgb, var(--cui-t-accent, var(--cui-accent)) 9%, transparent);
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .dnb-seg-btn:active {
    transform: scale(0.96);
  }
  .dnb-panel.cui-v3-host .dnb-seg-btn:focus-visible {
    outline: none;
    box-shadow: var(--cui-t-focus-ring);
  }
  .dnb-panel.cui-v3-host .dnb-seg-btn[data-active="1"] {
    background: var(--cui-t-active-bg, var(--cui-card));
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    color: var(--cui-t-accent-fg, var(--cui-text));
    box-shadow: var(--cui-t-active-shadow, none);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-seg-btn[data-active="1"] {
    background: var(--cui-t-card-bg, #FFFFFF);
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    color: var(--cui-t-accent-fg, var(--cui-accent));
    box-shadow: 0 1px 3px rgba(15, 23, 42, 0.10);
  }

  .dnb-panel.cui-v3-host .cui-chip,
  .dnb-panel.cui-v3-host .cui-sq-btn,
  .dnb-panel.cui-v3-host .cui-telemetry-btn,
  .dnb-panel.cui-v3-host .cui-mode-opt,
  .dnb-panel.cui-v3-host .cui-usage-cell,
  .dnb-panel.cui-v3-host .cui-usage-advisor-row {
    transition: background 150ms cubic-bezier(0.22, 1, 0.36, 1), border-color 150ms ease, color 150ms ease, box-shadow 160ms ease, transform 100ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .dnb-panel.cui-v3-host .cui-chip:hover,
  .dnb-panel.cui-v3-host .cui-sq-btn:hover,
  .dnb-panel.cui-v3-host .cui-mode-opt:hover,
  .dnb-panel.cui-v3-host .cui-usage-cell:hover,
  .dnb-panel.cui-v3-host .cui-usage-advisor-row:hover {
    border-color: var(--cui-t-btn-border-hover, var(--cui-accent-border));
  }
  .dnb-panel.cui-v3-host .cui-chip:active,
  .dnb-panel.cui-v3-host .cui-sq-btn:active,
  .dnb-panel.cui-v3-host .cui-telemetry-btn:active,
  .dnb-panel.cui-v3-host .cui-mode-opt:active,
  .dnb-panel.cui-v3-host .cui-usage-cell:active,
  .dnb-panel.cui-v3-host .cui-usage-advisor-row:active {
    transform: scale(0.965);
  }
  .dnb-panel.cui-v3-host .cui-chip:focus-visible,
  .dnb-panel.cui-v3-host .cui-sq-btn:focus-visible,
  .dnb-panel.cui-v3-host .cui-telemetry-btn:focus-visible {
    outline: none;
    box-shadow: var(--cui-t-focus-ring);
  }

  /* 5.4 折叠卡片 (.dnb-acc-card) 边框微交互（严格保护 linen 去框书卷发丝风） */
  .dnb-panel.cui-v3-host:not([data-cui-theme="linen"]) .dnb-acc-card {
    transition: border-color 160ms ease, box-shadow 180ms ease;
  }
  .dnb-panel.cui-v3-host:not([data-cui-theme="linen"]) .dnb-acc-card:hover {
    border-color: var(--cui-t-card-border-hover, var(--cui-border-strong));
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-card {
    transition: border-color 160ms ease;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-card:hover {
    border-top-color: var(--cui-t-card-border-hover);
    border-bottom-color: var(--cui-t-card-border-hover);
  }
  .dnb-panel.cui-v3-host .dnb-acc-head {
    transition: background 150ms ease;
  }
  .dnb-panel.cui-v3-host .dnb-acc-head:hover {
    background: color-mix(in srgb, var(--cui-t-accent, var(--cui-accent)) 5%, transparent);
  }

  /* 5.5 表单输入框边框与主题焦点环 */
  .dnb-panel.cui-v3-host .dnb-input,
  .dnb-panel.cui-v3-host .dnb-textarea,
  .dnb-panel.cui-v3-host .dnb-select,
  .dnb-panel.cui-v3-host .cui-well-input,
  .dnb-panel.cui-v3-host .cui-well-select,
  .dnb-panel.cui-v3-host .cui-well-textarea {
    transition: border-color 150ms ease, box-shadow 160ms ease, background 150ms ease;
  }
  .dnb-panel.cui-v3-host .dnb-input:hover,
  .dnb-panel.cui-v3-host .dnb-textarea:hover,
  .dnb-panel.cui-v3-host .dnb-select:hover,
  .dnb-panel.cui-v3-host .cui-well-input:hover,
  .dnb-panel.cui-v3-host .cui-well-select:hover,
  .dnb-panel.cui-v3-host .cui-well-textarea:hover {
    border-color: var(--cui-t-btn-border-hover, var(--cui-border-strong));
  }
  .dnb-panel.cui-v3-host .dnb-input:focus-visible,
  .dnb-panel.cui-v3-host .dnb-textarea:focus-visible,
  .dnb-panel.cui-v3-host .dnb-select:focus-visible,
  .dnb-panel.cui-v3-host .cui-well-input:focus-visible,
  .dnb-panel.cui-v3-host .cui-well-select:focus-visible,
  .dnb-panel.cui-v3-host .cui-well-textarea:focus-visible {
    outline: none;
    border-color: var(--cui-t-accent, var(--cui-accent));
    box-shadow: var(--cui-t-focus-ring);
  }

  /* 5.6 生产力组件（阻塞队列、引用纠偏胶囊、命令面板、空态徽标、微控件）五套主题统一 */
  .dnb-panel.cui-v3-host .cui-blocker-bar {
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding: 6px 9px;
    margin-bottom: 6px;
    border-radius: var(--cui-t-radius-card, 10px);
    border: 1px solid var(--cui-t-card-border, var(--cui-border));
    background: var(--cui-t-card-bg, var(--cui-card));
    box-shadow: var(--cui-t-card-shadow, none);
    backdrop-filter: var(--cui-t-card-backdrop, none);
    -webkit-backdrop-filter: var(--cui-t-card-backdrop, none);
    color: var(--cui-text);
    font-size: 12px;
    flex-shrink: 0;
  }
  .dnb-panel.cui-v3-host .cui-blocker-bar[data-cui-blocker-bar="compact"] {
    margin: 0 10px 4px;
    padding: 5px 9px;
  }
  .dnb-panel.cui-v3-host .cui-blocker-bar[data-severity="critical"] {
    border-color: var(--cui-t-danger-border, rgba(239, 68, 68, 0.44));
    background: color-mix(in srgb, var(--cui-red, #ef4444) 8%, var(--cui-t-card-bg, var(--cui-card)));
  }
  .dnb-panel.cui-v3-host .cui-blocker-bar[data-severity="warn"] {
    border-color: color-mix(in srgb, var(--cui-amber, #f59e0b) 42%, var(--cui-t-card-border, var(--cui-border)));
    background: color-mix(in srgb, var(--cui-amber, #f59e0b) 7%, var(--cui-t-card-bg, var(--cui-card)));
  }
  .dnb-panel.cui-v3-host .cui-blocker-bar[data-severity="accent"] {
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .cui-blocker-bar',
], `    background: var(--cui-t-card-bg, var(--cui-card));
    border-color: var(--cui-t-card-border, var(--cui-border));
    color: var(--cui-text);`)}
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .cui-blocker-bar[data-severity="critical"]',
], `    border-color: var(--cui-t-danger-border, rgba(220, 38, 38, 0.38));
    background: color-mix(in srgb, var(--cui-red, #dc2626) 7%, var(--cui-t-card-bg, var(--cui-card)));`)}
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .cui-blocker-bar[data-severity="warn"]',
], `    border-color: color-mix(in srgb, var(--cui-amber, #d97706) 40%, var(--cui-t-card-border, var(--cui-border)));
    background: color-mix(in srgb, var(--cui-amber, #d97706) 8%, var(--cui-t-card-bg, var(--cui-card)));`)}
  .dnb-panel.cui-v3-host .cui-blocker-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 22px;
  }
  .dnb-panel.cui-v3-host .cui-blocker-main {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    flex: 1;
  }
  .dnb-panel.cui-v3-host .cui-blocker-dot {
    width: 6.5px;
    height: 6.5px;
    border-radius: 50%;
    flex-shrink: 0;
    background: var(--cui-t-accent, var(--cui-accent));
  }
  .dnb-panel.cui-v3-host .cui-blocker-dot[data-severity="critical"] {
    background: var(--cui-red, #ef4444);
  }
  .dnb-panel.cui-v3-host .cui-blocker-dot[data-severity="warn"] {
    background: var(--cui-amber, #f59e0b);
  }
  .dnb-panel.cui-v3-host .cui-blocker-badge {
    font-size: 10px;
    font-weight: 700;
    padding: 1px 6px;
    border-radius: var(--cui-t-radius-chip, 999px);
    flex-shrink: 0;
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .cui-blocker-badge[data-severity="critical"] {
    color: var(--cui-t-danger-fg, var(--cui-red));
    border-color: var(--cui-t-danger-border, var(--cui-red));
    background: var(--cui-t-danger-bg, var(--cui-red-soft));
  }
  .dnb-panel.cui-v3-host .cui-blocker-badge[data-severity="warn"] {
    color: var(--cui-amber, #f59e0b);
    border-color: color-mix(in srgb, var(--cui-amber, #f59e0b) 38%, transparent);
    background: color-mix(in srgb, var(--cui-amber, #f59e0b) 12%, transparent);
  }
  .dnb-panel.cui-v3-host .cui-blocker-title {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 500;
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .cui-blocker-actions {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }
  .dnb-panel.cui-v3-host .cui-blocker-list {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-top: 4px;
    border-top: 1px dashed var(--cui-t-card-border, var(--cui-border));
  }

  /* Quote-to-Steer Active Task Capsule */
  .dnb-panel.cui-v3-host .cui-quote-pill {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
    padding: 5px 8px;
    margin-bottom: 5px;
    border-radius: var(--cui-t-radius-chip, 10px);
    border: 1px solid var(--cui-t-active-border, var(--cui-accent-border));
    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    color: var(--cui-text);
    font-size: 11.5px;
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .cui-quote-pill',
], `    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    color: var(--cui-text);`)}
  .dnb-panel.cui-v3-host .cui-quote-pill-main {
    display: flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
    flex: 1;
  }
  .dnb-panel.cui-v3-host .cui-quote-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  .dnb-panel.cui-v3-host .cui-quote-kicker {
    font-size: 10.5px;
    font-weight: 700;
    color: var(--cui-t-accent-fg, var(--cui-accent-hi));
    flex-shrink: 0;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-quote-kicker {
    color: var(--cui-t-accent, var(--cui-accent));
  }
  .dnb-panel.cui-v3-host .cui-quote-title {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 600;
  }
  .dnb-panel.cui-v3-host .cui-quote-agent {
    font-size: 10.5px;
    padding: 0 5px;
    border-radius: 999px;
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-card-bg, var(--cui-card));
    color: var(--cui-muted);
    flex-shrink: 0;
  }
  .dnb-panel.cui-v3-host .cui-quote-pill-actions {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }
  .dnb-panel.cui-v3-host .cui-quote-chip {
    appearance: none;
    height: 21px;
    padding: 0 7px;
    border-radius: var(--cui-t-radius-chip, 999px);
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-btn-bg, var(--cui-card));
    color: var(--cui-t-btn-fg, var(--cui-text));
    font-size: 10.5px;
    font-weight: 500;
    cursor: pointer;
    transition: background 140ms ease, border-color 140ms ease, transform 90ms ease;
  }
  .dnb-panel.cui-v3-host .cui-quote-chip:hover {
    background: var(--cui-t-btn-bg-hover, var(--cui-card-hover));
    border-color: var(--cui-t-btn-border-hover, var(--cui-accent-border));
    transform: translateY(var(--cui-t-hover-y, -1px));
  }
  .dnb-panel.cui-v3-host .cui-quote-chip:active {
    transform: scale(0.96);
  }
  .dnb-panel.cui-v3-host .cui-quote-close {
    width: 20px;
    height: 20px;
  }

  /* Command Palette & Search Drawer */
  .dnb-panel.cui-v3-host .cui-cmd-palette {
    margin: 4px 12px 8px;
    padding: 8px;
    border-radius: var(--cui-t-radius-card, 12px);
    border: 1px solid var(--cui-t-card-border-hover, var(--cui-border-strong));
    background: var(--cui-t-card-bg, var(--cui-card));
    box-shadow: 0 14px 36px rgba(0, 0, 0, 0.44), var(--cui-t-card-shadow, none);
    flex-shrink: 0;
    animation: none;
    opacity: 1;
    position: relative;
    z-index: 35;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .cui-cmd-palette {
    background: rgba(20, 28, 42, 0.92);
    backdrop-filter: blur(22px) saturate(140%);
    -webkit-backdrop-filter: blur(22px) saturate(140%);
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .cui-cmd-palette',
], `    background: var(--cui-t-card-bg, var(--cui-card));
    border-color: var(--cui-t-card-border-hover, var(--cui-border-strong));
    box-shadow: 0 12px 30px rgba(15, 23, 42, 0.14), var(--cui-t-card-shadow, none);`)}
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host[data-cui-theme="glass"] .cui-cmd-palette',
], `    background: rgba(251, 253, 255, 0.94);`)}
  .dnb-panel.cui-v3-host .cui-cmd-palette .dnb-input {
    color: var(--cui-text);
    background: var(--cui-t-well-bg, var(--cui-well));
    border-color: var(--cui-t-card-border-hover, var(--cui-border-strong));
  }
  .dnb-panel.cui-v3-host .cui-cmd-palette .dnb-input::placeholder {
    color: var(--cui-muted);
    opacity: 0.88;
  }
  .dnb-panel.cui-v3-host .cui-cmd-list {
    margin-top: 6px;
    border-radius: var(--cui-t-radius-card, 9px);
    border: 1px solid var(--cui-t-well-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
    box-shadow: var(--cui-t-well-shadow, none);
    max-height: 212px;
    overflow-y: auto;
    padding: 4px;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .cui-cmd-list',
], `    background: var(--cui-t-well-bg, var(--cui-well));
    border-color: var(--cui-t-well-border, var(--cui-border));`)}
  .dnb-panel.cui-v3-host .cui-cmd-item {
    appearance: none;
    width: 100%;
    text-align: left;
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 6px 8px;
    border-radius: var(--cui-t-radius-chip, 7px);
    border: 1px solid transparent;
    background: transparent;
    color: var(--cui-text);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition: background 120ms ease, border-color 120ms ease;
  }
  .dnb-panel.cui-v3-host .cui-cmd-item[data-active="1"],
  .dnb-panel.cui-v3-host .cui-cmd-item:hover,
  .dnb-panel.cui-v3-host .cui-cmd-hit[data-active="1"] {
    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .cui-cmd-badge {
    font-size: 10px;
    font-weight: 600;
    padding: 1px 6px;
    border-radius: var(--cui-t-radius-chip, 6px);
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-card-bg, var(--cui-card));
    color: var(--cui-t-accent-fg, var(--cui-accent-hi));
    flex-shrink: 0;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-cmd-badge {
    color: var(--cui-t-accent, var(--cui-accent));
  }
  .dnb-panel.cui-v3-host .cui-cmd-title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .cui-cmd-hint {
    font-family: var(--cui-font-mono);
    font-size: 10px;
    color: var(--cui-muted);
    flex-shrink: 0;
  }
  .dnb-panel.cui-v3-host .cui-cmd-foot {
    padding: 5px 4px 1px;
    margin-top: 6px;
    border-top: 1px solid var(--cui-t-well-border, var(--cui-border));
    font-size: 10.5px;
    color: var(--cui-muted);
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  /* Onboarding Meta Strip */
  .dnb-panel.cui-v3-host .cui-chief-onb-meta {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 5px;
    margin-top: 4px;
    padding-top: 7px;
    border-top: 1px dashed var(--cui-t-card-border, var(--cui-border));
    font-size: 10.5px;
    color: var(--cui-muted);
  }
  .dnb-panel.cui-v3-host .cui-chief-onb-badge {
    padding: 1px 7px;
    border-radius: var(--cui-t-radius-chip, 999px);
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
    color: var(--cui-text);
    font-weight: 500;
  }
  .dnb-panel.cui-v3-host .cui-chief-onb-kbd {
    color: var(--cui-faint);
    font-family: var(--cui-font-mono);
    font-size: 10px;
  }

  /* High-frequency micro controls harmonized across 5 themes x Dark/Light */
  .dnb-panel.cui-v3-host .dnb-flow-mini-btn,
  .dnb-panel.cui-v3-host .dnb-icon-btn,
  .dnb-panel.cui-v3-host .dnb-ghost-btn,
  .dnb-panel.cui-v3-host .dnb-sec-chip,
  .dnb-panel.cui-v3-host .dnb-text-filter-btn,
  .dnb-panel.cui-v3-host .cui-chief-desk-chip {
    border-radius: var(--cui-t-radius-chip, 6px);
    transition: background 140ms ease, border-color 140ms ease, color 140ms ease, transform 90ms ease;
  }
  .dnb-panel.cui-v3-host .dnb-flow-mini-btn:hover:not(:disabled),
  .dnb-panel.cui-v3-host .dnb-icon-btn:hover:not(:disabled),
  .dnb-panel.cui-v3-host .dnb-ghost-btn:hover:not(:disabled),
  .dnb-panel.cui-v3-host .dnb-sec-chip:hover:not(:disabled),
  .dnb-panel.cui-v3-host .dnb-text-filter-btn:hover:not(:disabled) {
    background: var(--cui-t-btn-bg-hover, var(--cui-card-hover));
    border-color: var(--cui-t-btn-border-hover, var(--cui-accent-border));
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .dnb-flow-mini-btn[data-active="1"],
  .dnb-panel.cui-v3-host .dnb-icon-btn[data-active="1"],
  .dnb-panel.cui-v3-host .dnb-sec-chip[data-active="1"],
  .dnb-panel.cui-v3-host .dnb-text-filter-btn[data-active="1"] {
    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    color: var(--cui-t-accent-fg, var(--cui-accent-hi));
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .dnb-flow-mini-btn[data-active="1"]',
  '.dnb-panel.cui-v3-host .dnb-icon-btn[data-active="1"]',
  '.dnb-panel.cui-v3-host .dnb-sec-chip[data-active="1"]',
  '.dnb-panel.cui-v3-host .dnb-text-filter-btn[data-active="1"]',
], `    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    color: var(--cui-t-accent, var(--cui-accent));`)}
  .dnb-panel.cui-v3-host .dnb-flow-mini-btn:focus-visible,
  .dnb-panel.cui-v3-host .dnb-icon-btn:focus-visible,
  .dnb-panel.cui-v3-host .dnb-ghost-btn:focus-visible,
  .dnb-panel.cui-v3-host .dnb-sec-chip:focus-visible,
  .dnb-panel.cui-v3-host .dnb-text-filter-btn:focus-visible,
  .dnb-panel.cui-v3-host .cui-cmd-item:focus-visible,
  .dnb-panel.cui-v3-host .cui-quote-chip:focus-visible {
    outline: none;
    box-shadow: var(--cui-t-focus-ring);
  }

  /* 5.7 Native Markdown Typography (.cui-md) */
  .dnb-panel.cui-v3-host .cui-md {
    position: relative;
    white-space: normal;
    word-break: break-word;
    overflow-wrap: anywhere;
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .dnb-panel.cui-v3-host .cui-md-toolbar {
    display: flex;
    justify-content: flex-end;
    margin-bottom: -3px;
  }
  .dnb-panel.cui-v3-host .cui-md-raw-btn {
    appearance: none;
    height: 20px;
    padding: 0 7px;
    border-radius: var(--cui-t-radius-chip, 999px);
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-btn-bg, var(--cui-card));
    color: var(--cui-muted);
    font-family: var(--cui-font-sans);
    font-size: 10.5px;
    font-weight: 500;
    cursor: pointer;
    transition: background 140ms ease, border-color 140ms ease, color 140ms ease, transform 90ms ease;
  }
  .dnb-panel.cui-v3-host .cui-md-raw-btn:hover {
    background: var(--cui-t-btn-bg-hover, var(--cui-card-hover));
    border-color: var(--cui-t-btn-border-hover, var(--cui-accent-border));
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .cui-md-raw-btn[data-active="1"] {
    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    color: var(--cui-t-accent-fg, var(--cui-accent-hi));
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .cui-md-raw-btn[data-active="1"]',
], `    color: var(--cui-t-accent, var(--cui-accent));`)}
  .dnb-panel.cui-v3-host .cui-md-raw {
    font-family: var(--cui-font-mono);
    font-size: 0.9em;
    line-height: 1.58;
    white-space: pre-wrap;
    word-break: break-word;
    color: var(--cui-text);
    padding: 8px 10px;
    border-radius: var(--cui-t-radius-card, 8px);
    border: 1px solid var(--cui-t-well-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
  }
  .dnb-panel.cui-v3-host .cui-md-h {
    font-family: var(--cui-font-title);
    color: var(--cui-text);
    font-weight: 700;
    line-height: 1.38;
    margin: 0;
  }
  .dnb-panel.cui-v3-host .cui-md-h1 {
    font-size: 1.18em;
    padding-bottom: 4px;
    border-bottom: 1px solid var(--cui-t-card-border, var(--cui-border));
  }
  .dnb-panel.cui-v3-host .cui-md-h2 {
    font-size: 1.08em;
    margin-top: 6px;
    padding-bottom: 3px;
    border-bottom: 1px dashed var(--cui-t-card-border, var(--cui-border));
    color: var(--cui-t-accent-fg, var(--cui-text));
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .cui-md-h2',
], `    color: var(--cui-t-accent, var(--cui-text));`)}
  .dnb-panel.cui-v3-host .cui-md-h3 {
    font-size: 1.02em;
    margin-top: 4px;
  }
  .dnb-panel.cui-v3-host .cui-md-h4 {
    font-size: 0.96em;
    margin-top: 3px;
    color: var(--cui-muted);
  }
  .dnb-panel.cui-v3-host .cui-md > .cui-md-h:first-child,
  .dnb-panel.cui-v3-host .cui-md-toolbar + .cui-md-h {
    margin-top: 0;
  }
  .dnb-panel.cui-v3-host .cui-md-p {
    margin: 0;
    line-height: 1.66;
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .cui-md-strong {
    font-weight: 700;
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .cui-md-em {
    font-style: italic;
  }
  .dnb-panel.cui-v3-host .cui-md-del {
    opacity: 0.72;
    text-decoration: line-through;
  }
  .dnb-panel.cui-v3-host .cui-md-code {
    display: inline-block;
    max-width: 100%;
    vertical-align: baseline;
    font-family: var(--cui-font-mono);
    font-size: 0.87em;
    line-height: 1.4;
    padding: 0 5px;
    margin: 1px 1px;
    border-radius: 5px;
    border: 1px solid var(--cui-t-well-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
    color: var(--cui-t-accent-fg, var(--cui-accent-hi));
    word-break: normal;
    overflow-wrap: anywhere;
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .cui-md-code',
], `    color: var(--cui-t-accent, var(--cui-accent));
    background: color-mix(in srgb, var(--cui-t-well-bg, var(--cui-well)) 82%, transparent);
    border-color: var(--cui-t-btn-border, var(--cui-border));`)}
  .dnb-panel.cui-v3-host .cui-md-link {
    color: var(--cui-t-accent-fg, var(--cui-accent-hi));
    text-decoration: underline;
    text-underline-offset: 2px;
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .cui-md-link',
], `    color: var(--cui-t-accent, var(--cui-accent));`)}
  .dnb-panel.cui-v3-host .cui-md-link:hover {
    opacity: 0.85;
  }
  .dnb-panel.cui-v3-host .cui-md-hr {
    border: none;
    border-top: 1px solid var(--cui-t-card-border, var(--cui-border));
    margin: 4px 0;
  }
  .dnb-panel.cui-v3-host .cui-md-quote {
    margin: 0;
    padding: 5px 10px;
    border-left: 3px solid var(--cui-t-accent, var(--cui-accent));
    border-radius: 0 var(--cui-t-radius-chip, 6px) var(--cui-t-radius-chip, 6px) 0;
    background: color-mix(in srgb, var(--cui-t-well-bg, var(--cui-well)) 72%, transparent);
    color: var(--cui-muted);
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .dnb-panel.cui-v3-host .cui-md-quote .cui-md-p {
    color: var(--cui-muted);
  }
  .dnb-panel.cui-v3-host .cui-md-ul,
  .dnb-panel.cui-v3-host .cui-md-ol {
    margin: 0;
    padding-left: 18px;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .dnb-panel.cui-v3-host .cui-md-li {
    line-height: 1.64;
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .cui-md-li-task {
    list-style: none;
    margin-left: -14px;
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 6px;
  }
  .dnb-panel.cui-v3-host .cui-md-task-box {
    width: 14px;
    height: 14px;
    margin-top: 3px;
    border-radius: 4px;
    border: 1px solid var(--cui-t-btn-border, var(--cui-border-strong));
    background: var(--cui-t-well-bg, var(--cui-well));
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 10px;
    font-weight: 700;
    flex-shrink: 0;
  }
  .dnb-panel.cui-v3-host .cui-md-task-box[data-checked="1"] {
    background: var(--cui-t-chk-bg, var(--cui-accent));
    border-color: var(--cui-t-chk-border, var(--cui-accent));
    color: var(--cui-t-chk-fg, #ffffff);
  }
  .dnb-panel.cui-v3-host .cui-md-li-text {
    flex: 1;
    min-width: 0;
  }
  .dnb-panel.cui-v3-host .cui-md-li-sub {
    width: 100%;
    margin-top: 4px;
    padding-left: 12px;
    display: flex;
    flex-direction: column;
    gap: 3px;
    color: var(--cui-muted);
    font-size: 0.96em;
  }
  .dnb-panel.cui-v3-host .cui-md-subitem {
    display: flex;
    align-items: flex-start;
    gap: 6px;
  }
  .dnb-panel.cui-v3-host .cui-md-subdot {
    color: var(--cui-faint);
    flex-shrink: 0;
  }
  .dnb-panel.cui-v3-host .cui-md-codeblock {
    border-radius: var(--cui-t-radius-card, 8px);
    border: 1px solid var(--cui-t-well-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
    box-shadow: var(--cui-t-well-shadow, none);
    overflow: hidden;
  }
  .dnb-panel.cui-v3-host .cui-md-codehead {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 4px 9px;
    border-bottom: 1px solid var(--cui-t-well-border, var(--cui-border));
    background: color-mix(in srgb, var(--cui-t-card-bg, var(--cui-card)) 56%, var(--cui-t-well-bg, var(--cui-well)));
  }
  .dnb-panel.cui-v3-host .cui-md-codelang {
    font-family: var(--cui-font-mono);
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.04em;
    color: var(--cui-muted);
  }
  .dnb-panel.cui-v3-host .cui-md-codecopy {
    appearance: none;
    height: 19px;
    padding: 0 7px;
    border-radius: var(--cui-t-radius-chip, 5px);
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-btn-bg, var(--cui-card));
    color: var(--cui-t-btn-fg, var(--cui-text));
    font-family: var(--cui-font-sans);
    font-size: 10px;
    font-weight: 500;
    cursor: pointer;
    transition: background 120ms ease, border-color 120ms ease, transform 90ms ease;
  }
  .dnb-panel.cui-v3-host .cui-md-codecopy:hover {
    background: var(--cui-t-btn-bg-hover, var(--cui-card-hover));
    border-color: var(--cui-t-btn-border-hover, var(--cui-accent-border));
  }
  .dnb-panel.cui-v3-host .cui-md-codecopy[data-copied="1"] {
    background: var(--cui-t-success-bg, var(--cui-green-soft));
    border-color: var(--cui-t-success-border, var(--cui-green));
    color: var(--cui-t-success-fg, var(--cui-green));
  }
  .dnb-panel.cui-v3-host .cui-md-pre {
    margin: 0;
    padding: 8px 10px;
    overflow-x: auto;
    font-family: var(--cui-font-mono);
    font-size: 0.87em;
    line-height: 1.52;
    color: var(--cui-text);
    white-space: pre;
    word-break: normal;
  }
  .dnb-panel.cui-v3-host .cui-md-table-wrap {
    width: 100%;
    overflow-x: auto;
    border-radius: var(--cui-t-radius-card, 8px);
    border: 1px solid var(--cui-t-well-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
  }
  .dnb-panel.cui-v3-host .cui-md-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.92em;
    line-height: 1.48;
  }
  .dnb-panel.cui-v3-host .cui-md-table th,
  .dnb-panel.cui-v3-host .cui-md-table td {
    padding: 5px 8px;
    border-bottom: 1px solid var(--cui-t-well-border, var(--cui-border));
    text-align: left;
    vertical-align: top;
  }
  .dnb-panel.cui-v3-host .cui-md-table th {
    font-weight: 600;
    color: var(--cui-text);
    background: color-mix(in srgb, var(--cui-t-card-bg, var(--cui-card)) 64%, var(--cui-t-well-bg, var(--cui-well)));
  }
  .dnb-panel.cui-v3-host .cui-md-table tbody tr:last-child td {
    border-bottom: none;
  }
  .dnb-panel.cui-v3-host .cui-hl-kw,
  .dnb-panel.cui-v3-host .cui-hl-tag { color: #c084fc; }
  .dnb-panel.cui-v3-host .cui-hl-str { color: #6ee7b7; }
  .dnb-panel.cui-v3-host .cui-hl-num { color: #fbbf24; }
  .dnb-panel.cui-v3-host .cui-hl-com { color: #94a3b8; font-style: italic; }
  .dnb-panel.cui-v3-host .cui-hl-fn { color: #38bdf8; }
  .dnb-panel.cui-v3-host .cui-hl-type { color: #2dd4bf; }
  .dnb-panel.cui-v3-host .cui-hl-prop,
  .dnb-panel.cui-v3-host .cui-hl-attr { color: #7dd3fc; }
  .dnb-panel.cui-v3-host .cui-hl-var { color: #f472b6; }
  .dnb-panel.cui-v3-host .cui-hl-meta { color: #fdba74; }
  .dnb-panel.cui-v3-host .cui-hl-op { color: rgba(226, 232, 240, 0.72); }
  .dnb-panel.cui-v3-host .cui-hl-add {
    color: #6ee7b7;
    background: rgba(16, 185, 129, 0.12);
  }
  .dnb-panel.cui-v3-host .cui-hl-del {
    color: #fca5a5;
    background: rgba(239, 68, 68, 0.12);
  }
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-kw', '.dnb-panel.cui-v3-host .cui-hl-tag'], '    color: #9333ea;')}
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-str'], '    color: #047857;')}
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-num'], '    color: #b45309;')}
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-com'], '    color: #64748b;')}
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-fn'], '    color: #0369a1;')}
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-type'], '    color: #0f766e;')}
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-prop', '.dnb-panel.cui-v3-host .cui-hl-attr'], '    color: #0284c7;')}
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-var'], '    color: #be185d;')}
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-meta'], '    color: #c2410c;')}
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-op'], '    color: #475569;')}
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-add'], '    color: #047857;\n    background: rgba(16, 185, 129, 0.10);')}
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-del'], '    color: #b91c1c;\n    background: rgba(220, 38, 38, 0.08);')}
  .dnb-panel.cui-v3-host .cui-md-math-block {
    position: relative;
    padding: 12px 14px;
    border-radius: var(--cui-t-radius-card, 8px);
    border: 1px solid var(--cui-t-well-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
    overflow: hidden;
  }
  .dnb-panel.cui-v3-host .cui-md-math-scroll {
    overflow-x: auto;
    overflow-y: hidden;
    text-align: center;
    padding: 2px 4px;
  }
  .dnb-panel.cui-v3-host .cui-md-mathml {
    font-family: "Cambria Math", "STIX Two Math", "Latin Modern Math", "Times New Roman", serif;
    font-size: 1.04em;
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .cui-md-mathml-block {
    font-size: 1.12em;
    padding: 2px 0;
  }
  .dnb-panel.cui-v3-host .cui-md-math-inline {
    display: inline-block;
    padding: 0 2px;
    vertical-align: middle;
  }
  .dnb-panel.cui-v3-host .cui-md-math-copy {
    position: absolute;
    top: 6px;
    right: 8px;
    appearance: none;
    height: 19px;
    padding: 0 7px;
    border-radius: var(--cui-t-radius-chip, 5px);
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-btn-bg, var(--cui-card));
    color: var(--cui-muted);
    font-family: var(--cui-font-sans);
    font-size: 10px;
    cursor: pointer;
    opacity: 0;
    transition: opacity 120ms ease, background 120ms ease, color 120ms ease;
  }
  .dnb-panel.cui-v3-host .cui-md-math-block:hover .cui-md-math-copy,
  .dnb-panel.cui-v3-host .cui-md-math-copy[data-copied="1"] {
    opacity: 1;
  }
  .dnb-panel.cui-v3-host .cui-md-math-copy[data-copied="1"] {
    background: var(--cui-t-success-bg, var(--cui-green-soft));
    border-color: var(--cui-t-success-border, var(--cui-green));
    color: var(--cui-t-success-fg, var(--cui-green));
  }
  .dnb-panel.cui-v3-host .dnb-structured-md {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  /* ============================================================================
   * 6. 微交互关键帧与无障碍减少动态效果兜底
   * ============================================================================ */
  @keyframes cui-tactile-pop {
    0% { transform: scale(0.5); opacity: 0.2; }
    65% { transform: scale(1.14); opacity: 1; }
    100% { transform: scale(1); opacity: 1; }
  }
  @keyframes cui-tactile-toast-in {
    0% { opacity: 0; transform: translateY(-4px); }
    100% { opacity: 1; transform: translateY(0); }
  }

  @media (prefers-reduced-motion: reduce) {
    .cui-port-toast,
    .cui-host-settings .cui-ns-note,
    .cui-port-scope-chip[data-checked="1"] .cui-port-chk svg,
    .cui-host-settings .cui-ns-option[data-active="1"] .cui-ns-radio::after {
      animation: none !important;
    }
    .cui-port-primary-btn::after {
      display: none !important;
    }
    .cui-port-primary-btn:hover,
    .cui-port-primary-btn:active,
    .cui-port-scope-chip:hover,
    .cui-port-scope-chip:active,
    .cui-port-ghost-btn:active,
    .cui-port-ghost-btn:hover .cui-port-refresh-ico,
    .cui-port-aux-link:active,
    .cui-port-dropzone:hover .cui-port-drop-icon,
    .cui-port-dropzone[data-drag="1"] .cui-port-drop-icon,
    .cui-port-seg-btn:active,
    .cui-host-settings .cui-ns-sticky-nav a:hover,
    .cui-host-settings .cui-ns-option:hover,
    .cui-host-settings .cui-ns-option:active,
    .cui-host-settings .cui-ns-chip:hover,
    .cui-host-settings .cui-ns-chip:active,
    .dnb-panel.cui-v3-host .cui-btn:hover,
    .dnb-panel.cui-v3-host .cui-btn:active,
    .dnb-panel.cui-v3-host .dnb-primary-btn:hover,
    .dnb-panel.cui-v3-host .dnb-primary-btn:active,
    .dnb-panel.cui-v3-host .dnb-pill:hover,
    .dnb-panel.cui-v3-host .dnb-pill:active,
    .dnb-panel.cui-v3-host .dnb-mini-btn:hover,
    .dnb-panel.cui-v3-host .dnb-mini-btn:active,
    .dnb-panel.cui-v3-host .dnb-seg-btn:active,
    .dnb-panel.cui-v3-host .cui-chip:active,
    .dnb-panel.cui-v3-host .cui-sq-btn:active,
    .dnb-panel.cui-v3-host .cui-quote-chip:hover,
    .dnb-panel.cui-v3-host .cui-quote-chip:active,
    .dnb-panel.cui-v3-host .dnb-flow-mini-btn:active,
    .dnb-panel.cui-v3-host .dnb-sec-chip:active,
    .dnb-panel.cui-v3-host .cui-md-raw-btn:active,
    .dnb-panel.cui-v3-host .cui-md-codecopy:active,
    .dnb-panel.cui-v3-host .cui-md-math-copy:active {
      transform: none;
      transition: background 120ms ease, border-color 120ms ease, color 120ms ease !important;
    }
  }
`
