// @ts-check
export const C4_STYLE_BASE = `
.dnb-panel .cui-root.c4-root,
.dnb-panel.cui-v3-host .cui-root.c4-root {
  --c4-bg: var(--cui-panel, var(--dsw-alias-bg-base, transparent));
  --c4-header-bg: var(--cui-rail, var(--c4-bg));
  --c4-surface: var(--cui-card, var(--dsw-alias-card-fill, var(--dsw-alias-bg-layer-1, transparent)));
  --c4-surface-hover: var(--cui-card-hover, color-mix(in srgb, var(--c4-text) 7%, var(--c4-surface)));
  --c4-surface-elev: var(--cui-card, var(--dsw-specific-menu, var(--dsw-alias-bg-elevated, Canvas)));
  --c4-well: var(--cui-well, color-mix(in srgb, var(--c4-text) 4%, var(--c4-bg)));
  --c4-text: var(--cui-text, var(--dsw-alias-label-primary, CanvasText));
  --c4-muted: var(--cui-muted, var(--dsw-alias-label-secondary, GrayText));
  --c4-faint: var(--cui-faint, color-mix(in srgb, var(--c4-muted) 75%, transparent));
  --c4-edge: var(--cui-border, var(--dsw-alias-border-l1));
  --c4-edge-strong: var(--cui-border-strong, var(--dsw-alias-border-l2));
  --c4-accent: var(--cui-accent, var(--dsw-alias-state-business-primary));
  --c4-accent-hi: var(--cui-accent-hi, var(--c4-accent));
  --c4-accent-edge: var(--cui-accent-border, color-mix(in srgb, var(--c4-accent) 45%, var(--c4-edge-strong)));
  --c4-primary-bg: var(--dnb-primary-bg, var(--c4-accent));
  --c4-primary-fg: var(--dnb-primary-fg, Canvas);
  --c4-soft: var(--cui-accent-soft, color-mix(in srgb, var(--c4-accent) 12%, transparent));
  --c4-wash: color-mix(in srgb, var(--c4-text) 6%, transparent);
  --c4-warn: var(--cui-amber, var(--dnb-amber));
  --c4-warn-soft: var(--cui-amber-soft, color-mix(in srgb, var(--c4-warn) 12%, transparent));
  --c4-danger: var(--cui-red, var(--dnb-coral));
  --c4-danger-soft: var(--cui-red-soft, color-mix(in srgb, var(--c4-danger) 12%, transparent));
  --c4-ok: var(--cui-green, var(--dnb-sage));
  --c4-ok-soft: var(--cui-green-soft, color-mix(in srgb, var(--c4-ok) 12%, transparent));
  --c4-font-sans: var(--cui-font-sans, inherit);
  --c4-font-title: var(--cui-font-title, var(--c4-font-sans));
  --c4-font-mono: var(--cui-font-mono, monospace);
  --c4-radius-box: var(--cui-radius, 14px);
  --c4-radius-card: var(--cui-card-radius, 10px);
  --c4-radius-btn: var(--cui-btn-radius, 8px);
  --c4-composer-radius: 16px;
  --c4-send-radius: 999px;

  display: flex;
  flex-direction: column;
  position: relative;
  width: 100%;
  min-width: 0;
  min-height: 0;
  flex: 1;
  padding: 0;
  box-sizing: border-box;
  overflow-x: hidden;
  font-family: var(--c4-font-sans);
  background: var(--c4-bg);
  color: var(--c4-text);
  color-scheme: dark;
  font-weight: 400;
  font-synthesis: none;
  container-type: inline-size;
}

/* 5-theme authentic adaptation using only host/V3 CSS variables */
.dnb-panel.cui-v3-host .cui-root.c4-root[data-cui-theme="class"] {
  --c4-composer-radius: 12px;
  --c4-radius-card: 8px;
  --c4-radius-btn: 7px;
  --c4-send-radius: 8px;
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-cui-theme="slate"] {
  --c4-composer-radius: 10px;
  --c4-radius-card: 8px;
  --c4-radius-btn: 6px;
  --c4-send-radius: 7px;
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-cui-theme="slate"] .c4-welcome-mark {
  border-radius: 8px;
  border-color: var(--c4-accent-edge);
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-cui-theme="linen"] {
  --c4-header-bg: var(--c4-bg);
  --c4-composer-radius: 20px;
  --c4-radius-card: 14px;
  --c4-radius-btn: 999px;
  --c4-send-radius: 999px;
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-cui-theme="linen"] .c4-head {
  border-bottom-color: color-mix(in srgb, var(--c4-edge) 70%, transparent);
}
.dnb-panel.cui-v3-host:not([data-cui-claude-font="system"]) .cui-root.c4-root[data-cui-theme="linen"] {
  font-family: var(--c4-font-title);
}
.dnb-panel.cui-v3-host:not([data-cui-claude-font="system"]) .cui-root.c4-root[data-cui-theme="linen"] :is(
  .c4-welcome h1,
  .c4-welcome p,
  .c4-head-name,
  .c4-output .out-head strong,
  .c4-stage-head-copy h2,
  .c4-stage-head-copy p,
  .c4-topo-title,
  .c4-deliver-head-main strong,
  .c4-deliver-empty strong,
  .c4-stat-v,
  .c4-live-pulse-text,
  .c4-live-feed-text,
  .cui-simple-qa-q,
  .cui-simple-qa-a-body,
  .cui-simple-qa-a-body p,
  .cui-simple-qa-a-body li,
  .cui-simple-qa-a-body div,
  .dnb-sec-shell .dnb-sec-input,
  .cui-wish-ghost
) {
  font-family: var(--c4-font-title);
}
.dnb-panel.cui-v3-host:not([data-cui-claude-font="system"]) .cui-root.c4-root[data-cui-theme="linen"] :is(code, pre, .c4-head-ver, .c4-dur-time) {
  font-family: var(--c4-font-mono);
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-cui-theme="glass"] {
  --c4-bg: var(--cui-mica-card, var(--cui-panel));
  --c4-header-bg: var(--cui-mica-card, var(--cui-rail));
  --c4-surface: var(--cui-mica-card-raised, var(--cui-card));
  --c4-surface-elev: var(--dnb-popover, var(--cui-card));
  --c4-edge: var(--cui-mica-rim-soft, var(--cui-border));
  --c4-edge-strong: var(--cui-mica-rim, var(--cui-border-strong));
  --c4-wash: var(--cui-mica-hover, color-mix(in srgb, var(--c4-text) 6%, transparent));
  --c4-composer-radius: 18px;
  --c4-radius-card: 12px;
  --c4-radius-btn: 8px;
  --c4-send-radius: 999px;
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-cui-theme="prism"] {
  --c4-composer-radius: 10px;
  --c4-radius-card: 6px;
  --c4-radius-btn: 5px;
  --c4-send-radius: 6px;
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-cui-theme="prism"] .c4-head {
  border-bottom-color: var(--c4-edge-strong);
}

.c4-root,
.c4-root * {
  box-shadow: none !important;
  text-shadow: none !important;
  box-sizing: border-box;
}
.c4-root :is(h1, h2, h3, strong, b, th, summary) {
  font-weight: 500;
}
.c4-root button {
  font: inherit;
  font-weight: 400;
  color: inherit;
  cursor: pointer;
  touch-action: manipulation;
}
.c4-root button:focus-visible,
.c4-root input:focus-visible,
.c4-root select:focus-visible,
.c4-root summary:focus-visible {
  outline: 2px solid var(--c4-accent);
  outline-offset: -2px;
}

/* Header */
.c4-root .c4-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  min-height: 46px;
  flex: none;
  font-size: 14px;
  line-height: 1.4;
  position: relative;
  z-index: 12;
  background: var(--c4-header-bg);
  border-bottom: 1px solid var(--c4-edge);
  min-width: 0;
}
.c4-root .c4-head-mark {
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  overflow: visible;
  color: var(--c4-accent);
  flex: none;
}
.c4-root .c4-head-brand {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
}
.c4-root .c4-head-name {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-weight: 500;
  color: var(--c4-text);
}
.c4-root .c4-head-ver {
  flex: none;
  font-size: 11px;
  font-weight: 400;
  line-height: 1.2;
  font-family: var(--c4-font-mono);
  padding: 1px 6px;
  border-radius: 999px;
  border: 1px solid var(--c4-edge);
  background: var(--c4-well);
  color: var(--c4-muted);
  white-space: nowrap;
}
.c4-root .c4-head .cui-star-icon-btn {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border-radius: var(--c4-radius-btn);
  color: var(--c4-muted);
  text-decoration: none;
}
.c4-root .c4-head .cui-star-icon-btn:hover {
  background: var(--c4-wash);
  color: var(--c4-text);
}
.c4-root .c4-menu-ver {
  padding: 4px 10px 6px;
  margin-bottom: 4px;
  border-bottom: 1px solid var(--c4-edge);
  font-size: 11px;
  font-family: var(--c4-font-mono);
  color: var(--c4-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.c4-root .c4-head > span:not(.c4-head-mark) {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-weight: 500;
  color: var(--c4-text);
}
.c4-root .c4-head button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 30px;
  min-height: 30px;
  padding: 5px;
  border: 0;
  border-radius: var(--c4-radius-btn);
  background: transparent;
  color: var(--c4-muted);
  flex: none;
}
.c4-root .c4-head button:hover {
  background: var(--c4-wash);
  color: var(--c4-text);
}
.c4-root .c4-menu {
  position: absolute;
  right: 12px;
  top: calc(100% + 4px);
  width: min(232px, calc(100% - 24px));
  max-height: 68vh;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  padding: 6px;
  border: 1px solid var(--c4-edge-strong);
  border-radius: var(--c4-radius-card);
  background: var(--c4-surface-elev);
  color: var(--c4-text);
  z-index: 30;
}
.c4-root .c4-menu[data-settings="true"] {
  width: min(336px, calc(100% - 24px));
}
.c4-root .c4-menu hr {
  border: 0;
  border-top: 1px solid var(--c4-edge);
  margin: 5px 8px;
}
.c4-root .c4-menu button {
  width: 100%;
  min-height: 34px;
  padding: 7px 10px;
  gap: 10px;
  justify-content: flex-start;
  font-size: 13px;
  font-weight: 400;
  text-align: left;
  color: var(--c4-text);
}
.c4-root .c4-menu button svg {
  color: var(--c4-muted);
  flex: none;
}
.c4-root .c4-menu [data-quick-theme] {
  padding-left: 16px;
}
.c4-root .c4-prefs-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 8px 6px;
}
.c4-root .c4-prefs-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 500;
  color: var(--c4-text);
}
.c4-root .c4-menu .c4-prefs-close {
  width: 26px;
  height: 26px;
  min-height: 26px;
  padding: 0;
  justify-content: center;
  border-radius: var(--c4-radius-btn);
  color: var(--c4-muted);
}
.c4-root .c4-menu .c4-prefs-close:hover {
  background: var(--c4-wash);
  color: var(--c4-text);
}
.c4-root .c4-prefs-tabs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
  padding: 3px;
  margin: 0 6px 6px;
  border: 1px solid var(--c4-edge);
  border-radius: var(--c4-radius-card);
  background: var(--c4-well);
}
.c4-root .c4-menu .c4-prefs-tab {
  width: 100%;
  min-height: 28px;
  padding: 4px 8px;
  justify-content: center;
  text-align: center;
  font-size: 12px;
  font-weight: 400;
  color: var(--c4-muted);
  border-radius: calc(var(--c4-radius-card) - 2px);
  border: 1px solid transparent;
  background: transparent;
}
.c4-root .c4-menu .c4-prefs-tab:hover {
  color: var(--c4-text);
}
.c4-root .c4-menu .c4-prefs-tab[data-active="1"] {
  background: var(--c4-surface);
  border-color: var(--c4-accent-edge);
  color: var(--c4-accent);
  font-weight: 500;
}
.c4-root .c4-menu .cui-vq-root button { width: auto; min-height: 0; justify-content: center; text-align: center; }
.c4-root .c4-menu .cui-vq-seg button { width: 100%; min-height: 26px; padding: 3px 5px; font-size: 11px; }
.c4-root .c4-menu .cui-vq-toggle, .c4-root .c4-menu .cui-vq-chip { min-height: 24px; padding: 2px 8px; font-size: 11px; border: 1px solid var(--c4-edge); border-radius: var(--c4-radius-btn); background: var(--c4-surface); color: var(--c4-muted); }
.c4-root .c4-menu .cui-vq-probe-btn { min-height: 28px; padding: 4px 10px; gap: 5px; font-size: 11.5px; border: 1px solid var(--c4-edge-strong); border-radius: var(--c4-radius-btn); background: var(--c4-surface); color: var(--c4-text); }
.c4-root .c4-menu .cui-vq-root :is(button[data-active="1"], button.is-accent) { border-color: var(--c4-accent-edge); background: var(--c4-accent-soft); color: var(--c4-accent); }
.c4-root .c4-menu .cui-vq-link { justify-content: flex-start; padding: 2px 0; font-size: 11px; color: var(--c4-muted); background: transparent; border: 0; }
.c4-root .c4-menu-confirm {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 9px 10px;
  margin: 2px 2px 0;
  border: 1px solid var(--c4-danger-edge, var(--c4-danger));
  border-radius: var(--c4-radius-card);
  background: var(--c4-danger-soft, var(--c4-well));
}
.c4-root .c4-menu-confirm-text {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--c4-text);
}
.c4-root .c4-menu-confirm-ops {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.c4-root .c4-menu .c4-menu-confirm-cancel {
  min-height: 30px;
  padding: 4px 8px;
  justify-content: center;
  text-align: center;
  font-size: 12px;
  border: 1px solid var(--c4-edge-strong);
  border-radius: var(--c4-radius-btn);
  background: var(--c4-surface);
  color: var(--c4-text);
}
.c4-root .c4-menu .c4-menu-confirm-cancel:hover {
  background: var(--c4-wash);
}
.c4-root .c4-menu .c4-menu-confirm-danger {
  min-height: 30px;
  padding: 4px 8px;
  justify-content: center;
  text-align: center;
  font-size: 12px;
  font-weight: 600;
  border: 1px solid var(--c4-danger);
  border-radius: var(--c4-radius-btn);
  background: var(--c4-danger-soft);
  color: var(--c4-danger);
}
.c4-root .c4-menu .c4-menu-confirm-danger:hover {
  filter: brightness(1.06);
}
.c4-root .c4-menu-prefs {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 6px 10px 8px;
}
.c4-root .c4-skin-center {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.c4-root .c4-skin-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
}
.c4-root .c4-skin-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 500;
  color: var(--c4-text);
}
.c4-root .c4-skin-current {
  font-size: 11px;
  color: var(--c4-accent);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.c4-root .c4-skin-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 5px;
}
.c4-root .c4-menu .c4-skin-tile {
  width: 100%;
  min-height: 30px;
  padding: 5px 8px;
  gap: 6px;
  border: 1px solid var(--c4-edge);
  border-radius: var(--c4-radius-card);
  background: var(--c4-well);
  color: var(--c4-text);
  font-size: 12px;
  font-weight: 400;
  justify-content: flex-start;
  transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
}
.c4-root .c4-menu .c4-skin-tile[data-quick-theme="class"] {
  grid-column: 1 / -1;
  justify-content: center;
}
.c4-root .c4-menu .c4-skin-tile[data-quick-theme="class"] .c4-skin-label {
  flex: 0 1 auto;
}
.c4-root .c4-menu .c4-skin-tile:hover {
  background: var(--c4-wash);
  border-color: var(--c4-edge-strong);
}
.c4-root .c4-menu .c4-skin-tile[data-active="1"] {
  background: var(--c4-soft);
  border-color: var(--c4-accent-edge);
  color: var(--c4-accent);
  font-weight: 500;
}
.c4-root .c4-skin-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.c4-root .c4-skin-dot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  flex: none;
  background: var(--c4-muted);
}
.c4-root .c4-skin-dot[data-skin-key="slate"] {
  border-radius: 2px;
  background: var(--c4-accent);
}
.c4-root .c4-skin-dot[data-skin-key="linen"] {
  background: var(--c4-warn);
}
.c4-root .c4-skin-dot[data-skin-key="glass"] {
  background: var(--c4-accent);
  opacity: 0.7;
  border: 1px solid var(--c4-text);
}
.c4-root .c4-skin-dot[data-skin-key="prism"] {
  background: linear-gradient(135deg, var(--c4-accent), var(--c4-ok), var(--c4-warn));
}
.c4-root .c4-diy-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.c4-root .c4-menu .c4-diy-btn {
  flex: 1 1 auto;
  width: auto;
  min-height: 32px;
  padding: 5px 9px;
  gap: 7px;
  border: 1px dashed var(--c4-accent-edge);
  border-radius: var(--c4-radius-card);
  background: var(--c4-wash);
  color: var(--c4-text);
  font-size: 12px;
  justify-content: flex-start;
  transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
}
.c4-root .c4-menu .c4-diy-btn:hover {
  background: var(--c4-soft);
  border-style: solid;
}
.c4-root .c4-menu .c4-diy-btn[data-active="1"] {
  border-style: solid;
  background: var(--c4-soft);
  color: var(--c4-accent);
  font-weight: 500;
}
.c4-root .c4-diy-sub {
  margin-left: auto;
  font-size: 11px;
  color: var(--c4-muted);
  white-space: nowrap;
}
.c4-root .c4-menu-prefs hr {
  margin: 2px 0;
}
.c4-root .c4-menu-pref-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: var(--c4-muted);
}
.c4-root .c4-menu-seg {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: var(--c4-radius-btn);
  border: 1px solid var(--c4-edge);
  background: var(--c4-well);
}
.c4-root .c4-menu .c4-menu-seg button {
  width: auto;
  min-height: 22px;
  padding: 1px 7px;
  gap: 0;
  justify-content: center;
  font-size: 11px;
  border-radius: calc(var(--c4-radius-btn) - 1px);
  color: var(--c4-muted);
}
.c4-root .c4-menu .c4-menu-seg button[data-active="1"] {
  background: var(--c4-surface-elev);
  color: var(--c4-accent);
  font-weight: 500;
}
.c4-root .c4-menu-name-row {
  display: flex;
  align-items: center;
  gap: 4px;
}
.c4-root .c4-menu-name-input {
  flex: 1 1 auto;
  min-width: 0;
  height: 26px;
  padding: 0 7px;
  border-radius: min(var(--c4-radius-card, 10px), 10px);
  border: 1px solid var(--c4-edge);
  background: var(--c4-well);
  color: var(--c4-text);
  font-size: 12px;
}
.c4-root .c4-menu .c4-menu-mini-btn {
  width: auto;
  min-height: 26px;
  padding: 0 7px;
  gap: 0;
  border-radius: var(--c4-radius-btn);
  border: 1px solid var(--c4-edge);
  background: var(--c4-wash);
  font-size: 11px;
  flex: none;
}
.c4-root .c4-menu-maint-note {
  margin: 0;
  font-size: 11px;
  line-height: 1.45;
  color: var(--c4-faint);
}
.c4-root .c4-menu-check {
  width: 14px;
  height: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--c4-accent);
  flex: none;
}

/* Main stage & conversation flow */
.dnb-panel.cui-v3-host .cui-root.c4-root .cui-stage {
  display: flex;
  flex-direction: column;
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;
  padding: 0;
  overflow-y: auto;
  overflow-x: hidden;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .cui-stage > .c4-flow {
  margin: 0 auto;
  padding: 16px 20px 20px;
  width: min(100%, 720px);
  max-width: min(100%, 720px);
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
  flex: 1 1 auto;
  min-height: 0;
  font-size: 14px;
  line-height: 1.6;
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"] .cui-stage > .c4-flow[data-welcome="1"] {
  width: min(100%, 720px);
  max-width: min(100%, 720px);
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"] .cui-stage > .c4-flow.c4-flow-page {
  width: min(100%, clamp(1180px, 92vw, 1840px));
  width: min(100%, clamp(1180px, 92cqw, 1840px));
  max-width: 100%;
  box-sizing: border-box;
  height: 100%;
  padding: var(--c4-page-pad, 18px) var(--c4-page-pad, 20px);
  gap: 0;
  overflow: hidden;
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"] .c4-alerts {
  width: min(100%, clamp(1180px, 92vw, 1840px));
  width: min(100%, clamp(1180px, 92cqw, 1840px));
  max-width: 100%;
  box-sizing: border-box;
  margin: 0 auto;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .cui-stage > .c4-flow[data-welcome="1"] {
  flex: 1 1 auto;
  min-height: 100%;
  justify-content: center;
  gap: 20px;
  padding: 24px 20px clamp(64px, 16vh, 148px);
}
.c4-root .c4-welcome {
  text-align: center;
  padding: 0 8px 4px;
}
.c4-root .c4-welcome-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  margin: 0 auto 14px;
  border-radius: var(--c4-radius-card);
  border: 1px solid var(--c4-accent-edge);
  background: var(--c4-soft);
  color: var(--c4-accent);
}
.c4-root .c4-welcome h1 {
  font-family: var(--c4-font-title);
  color: var(--c4-text);
  font-size: 24px;
  font-weight: 500;
  line-height: 1.32;
  letter-spacing: -0.01em;
  margin: 0;
}
.c4-root .c4-welcome p,
.c4-root .c4-empty-hint {
  color: var(--c4-muted);
  font-size: 13px;
  font-weight: 400;
  line-height: 1.55;
  margin: 8px auto 0;
}
.c4-root .c4-welcome p {
  max-width: 36ch;
}
.c4-root .c4-empty-hint {
  text-align: center;
  margin: 0;
}

/* Conversation feed */
.c4-root .c4-feed {
  flex: 1;
  min-height: 64px;
  min-width: 0;
  overflow-y: auto;
  overflow-x: hidden;
  overflow-wrap: anywhere;
  display: flex;
  flex-direction: column;
  gap: 14px;
  scrollbar-width: thin;
  overscroll-behavior: contain;
}
.c4-root .c4-feed > * {
  flex: none;
  min-width: 0;
  max-width: 100%;
}
.c4-root .c4-feed .cui-home-zone-hd:empty {
  display: none;
}
.c4-root .c4-feed .dnb-qa-stream {
  max-height: none;
  overflow: visible;
}
.c4-root .c4-feed .cui-simple-qa-card {
  background: transparent;
  border: 0;
  padding: 0;
}
.c4-root .c4-feed .cui-simple-qa-q {
  padding: 10px 14px;
  line-height: 1.65;
  font-size: 14px;
  font-weight: 400;
  border: 1px solid color-mix(in srgb, var(--c4-accent-edge) 50%, transparent);
  border-radius: var(--c4-radius-card);
  background: var(--c4-soft);
  color: var(--c4-text);
  margin-left: auto;
  width: fit-content;
  max-width: 90%;
  overflow-wrap: anywhere;
}
.c4-root .c4-feed .cui-simple-qa-q .dnb-qa-who {
  display: none;
}
.c4-root .c4-feed .cui-simple-qa-a {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.c4-root .c4-feed .cui-simple-qa-a-head {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--c4-muted);
  margin-bottom: 2px;
}
.c4-root .c4-feed .cui-simple-qa-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--c4-accent);
  flex: none;
}
.c4-root .c4-feed .cui-simple-qa-who {
  font-weight: 500;
  color: color-mix(in srgb, var(--c4-text) 82%, var(--c4-muted));
}
.c4-root .c4-feed .cui-simple-qa-time {
  font-variant-numeric: tabular-nums;
  opacity: 0.78;
}
.c4-root .c4-feed .cui-simple-qa-a-body {
  font-size: 14px;
  font-weight: 400;
  line-height: 1.7;
  color: var(--c4-text);
  overflow-wrap: anywhere;
}
.c4-root .c4-feed .cui-simple-qa-a-body blockquote {
  margin: 6px 0;
  padding: 6px 12px;
  border-left: 2px solid var(--c4-accent-edge);
  background: color-mix(in srgb, var(--c4-wash) 70%, transparent);
  border-radius: 0 min(var(--c4-radius-card, 10px), 10px) min(var(--c4-radius-card, 10px), 10px) 0;
  color: color-mix(in srgb, var(--c4-text) 88%, var(--c4-muted));
}
.c4-root .c4-feed .cui-simple-qa-a-body .cui-md-codeblock {
  margin: 6px 0;
  border: 1px solid var(--c4-edge);
  border-radius: min(var(--c4-radius-card, 10px), 10px);
  background: var(--c4-well);
  overflow: hidden;
}
.c4-root .c4-feed .cui-simple-qa-a-body pre {
  margin: 6px 0;
  padding: 10px 12px;
  border: 1px solid var(--c4-edge);
  border-radius: min(var(--c4-radius-card, 10px), 10px);
  background: var(--c4-well);
  overflow-x: auto;
  font-size: 12px;
  line-height: 1.55;
}
.c4-root .c4-feed .cui-simple-qa-a-body .cui-md-codeblock pre {
  margin: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  padding: 10px 12px;
}
.c4-root .c4-feed .cui-simple-qa-a-body code {
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--c4-wash);
  font-size: 12px;
}
.c4-root .c4-feed .cui-simple-qa-a-body pre code {
  padding: 0;
  background: transparent;
}
.c4-root .c4-feed .cui-simple-qa-a-body table {
  width: 100%;
  border-collapse: collapse;
  margin: 6px 0;
  font-size: 12px;
}
.c4-root .c4-feed .cui-simple-qa-a-body :is(th, td) {
  padding: 6px 8px;
  border-bottom: 1px solid var(--c4-edge);
  text-align: left;
  font-weight: 400;
}
.c4-root .c4-feed .cui-simple-qa-a-body th {
  font-weight: 500;
  background: var(--c4-wash);
}
.c4-root .c4-feed .cui-simple-qa-a-body :is(ul, ol) {
  padding-left: 18px;
  margin: 4px 0;
}
.c4-root .c4-feed .cui-simple-qa-deliver-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: min(100%, 460px);
  width: fit-content;
  margin-top: 4px;
  padding: 7px 11px;
  border-radius: var(--c4-radius-btn);
  border: 1px solid color-mix(in srgb, var(--c4-ok) 36%, var(--c4-edge));
  background: color-mix(in srgb, var(--c4-ok-soft) 55%, var(--c4-surface));
  color: var(--c4-text);
  font-size: 12px;
  cursor: pointer;
  text-align: left;
  transition: border-color 140ms ease, background-color 140ms ease, transform 140ms ease;
}
.c4-root .c4-feed .cui-simple-qa-deliver-chip:hover {
  border-color: var(--c4-ok);
  background: color-mix(in srgb, var(--c4-ok-soft) 78%, var(--c4-surface));
}
.c4-root .c4-feed .cui-simple-qa-deliver-title {
  font-weight: 500;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.c4-root .c4-feed .cui-simple-qa-deliver-ver {
  flex: none;
  padding: 1px 6px;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--c4-ok) 32%, transparent);
  background: var(--c4-surface);
  color: var(--c4-ok);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.c4-root .c4-feed .cui-simple-qa-deliver-go {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex: none;
  margin-left: auto;
  color: var(--c4-ok);
  font-weight: 500;
  white-space: nowrap;
}
.c4-root .c4-feed .cui-simple-qa-a-body[data-clamped="1"] {
  max-height: 240px;
  overflow: hidden;
  mask-image: linear-gradient(to bottom, var(--c4-text) 80%, transparent);
}
.c4-root .c4-feed .cui-simple-qa-a-ops {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}
.c4-root .c4-feed .cui-simple-qa-a-ops .dnb-mini-btn {
  font-size: 12px;
  font-weight: 400;
  min-height: 26px;
  padding: 3px 8px;
  border-radius: var(--c4-radius-btn);
  border: 1px solid transparent;
  background: transparent;
  color: var(--c4-muted);
}
.c4-root .c4-feed .cui-simple-qa-a-ops .dnb-mini-btn:hover {
  background: var(--c4-wash);
  color: var(--c4-text);
}
.c4-root .c4-feed .cui-simple-qa-a-ops .dnb-mini-btn[data-cui-expand-reply="1"] {
  color: var(--c4-accent);
  font-weight: 500;
}
.c4-root .c4-history-link {
  display: flex;
  align-items: center;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--c4-edge);
  border-radius: var(--c4-radius-card);
  background: var(--c4-surface);
  color: var(--c4-text);
  font-size: 13px;
  font-weight: 400;
  text-align: left;
}
.c4-root .c4-history-link:hover {
  background: var(--c4-surface-hover);
}

/* Shared semantic tags & buttons */
.c4-root .c4-tag {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.4;
  white-space: nowrap;
  background: var(--c4-wash);
  color: var(--c4-muted);
  flex: none;
}
.c4-root .c4-tag[data-tone="ok"] {
  background: var(--c4-ok-soft);
  color: var(--c4-ok);
}
.c4-root .c4-tag[data-tone="warn"] {
  background: var(--c4-warn-soft);
  color: var(--c4-warn);
}
.c4-root .c4-tag[data-tone="danger"] {
  background: var(--c4-danger-soft);
  color: var(--c4-danger);
}
.c4-root .c4-tag[data-tone="info"],
.c4-root .c4-tag[data-tone="active"] {
  background: var(--c4-soft);
  color: var(--c4-accent);
}
.c4-root .c4-btn,
.c4-root .c4-btn-ghost {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 28px;
  padding: 4px 10px;
  border-radius: var(--c4-radius-btn);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.3;
  white-space: nowrap;
  flex: none;
}
.c4-root .c4-btn {
  border: 1px solid var(--c4-edge);
  background: var(--c4-wash);
  color: var(--c4-text);
}
.c4-root .c4-btn[data-tone="accent"] {
  border-color: var(--c4-accent-edge);
  background: var(--c4-soft);
  color: var(--c4-accent-hi);
}
.c4-root .c4-btn[data-tone="danger"] {
  border-color: transparent;
  background: var(--c4-danger-soft);
  color: var(--c4-danger);
}
.c4-root .c4-btn-ghost {
  border: 0;
  background: transparent;
  color: var(--c4-muted);
  font-weight: 400;
}
.c4-root .c4-btn:disabled,
.c4-root .c4-btn-ghost:disabled {
  opacity: 0.48;
  cursor: default;
}

/* Unified single progress bar & status */
.c4-root .c4-status {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--c4-edge);
  border-radius: var(--c4-radius-card);
  background: var(--c4-surface);
  color: var(--c4-text);
  font-size: 13px;
  flex: none;
  min-width: 0;
  max-width: 100%;
}
.c4-root .c4-status[data-tone="warn"] {
  border-color: color-mix(in srgb, var(--c4-warn) 38%, var(--c4-edge));
}
.c4-root .c4-status[data-tone="danger"] {
  border-color: color-mix(in srgb, var(--c4-danger) 38%, var(--c4-edge));
}
.c4-root .c4-status[data-tone="ok"] {
  border-color: color-mix(in srgb, var(--c4-ok) 35%, var(--c4-edge));
}
.c4-root .c4-status-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}
.c4-root .c4-status-text {
  flex: 1 1 160px;
  min-width: 0;
  font-size: 13px;
  font-weight: 400;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.c4-root .c4-status-time {
  font-size: 11px;
  color: var(--c4-muted);
  font-variant-numeric: tabular-nums;
  flex: none;
}
.c4-root .c4-progress-wrap {
  position: relative;
  width: 100%;
  min-width: 0;
}
.c4-root .c4-sr-progress {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  opacity: 0;
  pointer-events: none;
}
.c4-root .c4-progress-track {
  width: 100%;
  height: 4px;
  border-radius: 999px;
  background: var(--c4-wash);
  overflow: hidden;
}
.c4-root .c4-progress-fill {
  width: 100%;
  height: 100%;
  border-radius: 999px;
  background: var(--c4-accent);
  transform-origin: left center;
}
.c4-root .c4-status[data-tone="warn"] .c4-progress-fill {
  background: var(--c4-warn);
}
.c4-root .c4-progress-fill[data-indeterminate="1"] {
  transform: translateX(0) scaleX(0.38);
  opacity: 0.72;
}
.c4-root .c4-fold summary {
  cursor: pointer;
  font-size: 12px;
  color: var(--c4-muted);
}
.c4-root .c4-fold-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}

/* Unified decision strip */
.c4-root .c4-decision {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 4px;
  padding: 10px 12px;
  border: 1px solid var(--c4-edge);
  border-radius: var(--c4-radius-card);
  background: var(--c4-surface-elev);
  color: var(--c4-text);
  font-size: 13px;
  flex: none;
  min-width: 0;
  max-width: 100%;
  max-height: 36vh;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
}
.c4-root .c4-decision[data-tone="warn"] {
  border-color: color-mix(in srgb, var(--c4-warn) 42%, var(--c4-edge));
}
.c4-root .c4-decision[data-tone="danger"] {
  border-color: color-mix(in srgb, var(--c4-danger) 42%, var(--c4-edge));
}
.c4-root .c4-decision-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.c4-root .c4-decision-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}
.c4-root .c4-decision-title {
  flex: 1 1 140px;
  min-width: 0;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.c4-root .c4-decision-detail {
  font-size: 12px;
  color: var(--c4-muted);
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.c4-root .c4-decision-tasks {
  font-size: 12px;
  color: var(--c4-text);
  padding: 4px 8px;
  border-radius: min(var(--c4-radius-card, 8px), 8px);
  background: var(--c4-wash);
  overflow-wrap: anywhere;
}
.c4-root .c4-decision-hint {
  font-size: 12px;
  color: var(--c4-muted);
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.c4-root .c4-decision-ops {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.c4-root .c4-decision-reply {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.c4-root .c4-decision-reply input {
  flex: 1;
  min-width: 0;
  min-height: 32px;
  padding: 5px 10px;
  border: 1px solid var(--c4-edge-strong);
  border-radius: min(var(--c4-radius-card, 10px), 10px);
  background: var(--c4-well);
  color: var(--c4-text);
  font: inherit;
  font-size: 13px;
}
.c4-root .c4-sug-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.c4-root .c4-sug-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 10px;
  border-radius: var(--c4-radius-card);
  background: var(--c4-wash);
  min-width: 0;
}
.c4-root .c4-sug-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1 1 160px;
  min-width: 0;
}
.c4-root .c4-sug-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--c4-text);
  overflow-wrap: anywhere;
}
.c4-root .c4-sug-reason {
  font-size: 12px;
  color: var(--c4-muted);
  overflow-wrap: anywhere;
}
.c4-root .c4-sug-ops {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: none;
}
.c4-root .c4-decision-more {
  padding-top: 2px;
}
.c4-root .c4-decision-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 8px;
  border-top: 1px solid var(--c4-edge);
}
.c4-root .c4-decision-stack > .c4-decision-body + .c4-decision-body {
  padding-top: 10px;
  border-top: 1px solid var(--c4-edge);
}
.c4-root .c4-host-subject {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border-radius: 999px;
  border: 1px solid var(--c4-accent-edge);
  background: var(--c4-soft);
  color: var(--c4-accent);
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
  flex: none;
}
.c4-root .c4-host-detail {
  font-size: 12px;
  line-height: 1.5;
  color: var(--c4-muted);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.c4-root .c4-host-detail-fold {
  font-size: 12px;
  color: var(--c4-muted);
}
.c4-root .c4-host-detail-fold > summary {
  cursor: pointer;
  color: var(--c4-text);
  font-weight: 500;
}
.c4-root .c4-host-q-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.c4-root .c4-host-q-title {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--c4-text);
}
.c4-root .c4-host-q-opts {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.c4-root .c4-host-opt-btn {
  min-height: 28px;
  padding: 3px 10px;
  border-radius: min(var(--c4-radius-card, 10px), 10px);
  border: 1px solid var(--c4-edge-strong);
  background: var(--c4-surface);
  color: var(--c4-text);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.c4-root .c4-host-opt-btn[aria-pressed="true"] {
  border-color: var(--c4-accent);
  background: var(--c4-soft);
  color: var(--c4-accent);
  font-weight: 500;
}
.c4-root .c4-host-q-custom {
  min-height: 30px;
  padding: 4px 9px;
  border-radius: min(var(--c4-radius-card, 10px), 10px);
  border: 1px solid var(--c4-edge-strong);
  background: var(--c4-surface);
  color: var(--c4-text);
  font: inherit;
  font-size: 12px;
  width: 100%;
  box-sizing: border-box;
}

/* Composer (single outer focus border, clean action row, unclipped voice popover) */
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .dnb-sec-bar {
  position: relative;
  flex: none;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  margin: 0;
  padding: 14px 14px 10px;
  border: 1px solid var(--c4-edge-strong);
  border-radius: var(--c4-composer-radius);
  background: var(--c4-surface);
  display: flex;
  flex-direction: column;
  gap: 6px;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .dnb-sec-bar:focus-within {
  border-color: var(--c4-accent-edge);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .dnb-sec-shell {
  --cui-well: transparent;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  row-gap: 10px;
  column-gap: 6px;
  border: 0;
  background: transparent;
  padding: 0;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}
.dnb-panel .c4-flow .cui-wish-input {
  order: -1;
  flex: 1 0 100%;
  width: 100%;
  min-width: 0;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .dnb-sec-shell .dnb-sec-input {
  font-family: inherit;
  font-size: 14px;
  font-weight: 400;
  line-height: 1.6;
  min-height: 46px;
  padding: 2px 4px;
  background: transparent;
  border: 0;
  outline: none;
  color: var(--c4-text);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .dnb-sec-shell:focus-within,
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .cui-wish-input:focus-within {
  border: 0 !important;
  border-color: transparent;
  outline: none !important;
  box-shadow: none;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .dnb-sec-shell .dnb-sec-input:focus,
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .dnb-sec-shell .dnb-sec-input:focus-visible {
  outline: none !important;
  border: 0;
  box-shadow: none;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .dnb-sec-shell .dnb-sec-input::placeholder {
  font-size: 14px;
  font-weight: 400;
  color: color-mix(in srgb, var(--c4-text) 76%, var(--c4-muted));
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .cui-wish-input[data-suggesting="1"] .dnb-sec-input::placeholder {
  color: transparent !important;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .cui-wish-ghost {
  inset: 0;
  padding: 2px 4px;
  box-sizing: border-box;
  font-family: inherit;
  font-size: 14px !important;
  font-weight: 400;
  line-height: 1.6;
  letter-spacing: inherit;
  color: var(--c4-faint);
  align-items: flex-start;
  overflow: hidden;
  white-space: nowrap;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .cui-wish-ghost > span {
  min-width: 0;
  white-space: pre;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .cui-wish-preview {
  padding: 2px 4px 6px;
  font-family: var(--c4-font-sans);
  font-size: 12px;
  font-weight: 400;
  line-height: 1.5;
  color: var(--c4-muted);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow :is(.cui-wish-ghost, .cui-wish-preview) kbd {
  font-family: var(--c4-font-sans);
  font-size: 11px;
  font-weight: 500;
  line-height: 1.3;
  margin-top: 2px;
  padding: 1px 5px;
  border: 1px solid var(--c4-edge-strong);
  border-radius: 5px;
  background: var(--c4-wash);
  color: var(--c4-muted);
}
@container composer (max-width: 550px) {
  .dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .cui-wish-ghost {
    display: none;
  }
  .dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .cui-wish-input[data-suggesting="1"] .dnb-sec-input::placeholder {
    color: var(--c4-faint);
  }
}
.dnb-panel .c4-root .c4-flow textarea.dnb-sec-input[data-natural="1"] {
  field-sizing: content;
  height: auto;
  max-height: 188px;
  overflow-y: auto;
  resize: none;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .dnb-sec-shell :is(.dnb-sec-attach, .dnb-voice-btn) {
  width: 32px;
  height: 32px;
  min-width: 32px;
  min-height: 32px;
  border-radius: var(--c4-radius-btn);
  background: transparent;
  border: 1px solid transparent;
  color: var(--c4-muted);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .dnb-sec-shell :is(.dnb-sec-attach, .dnb-voice-btn):hover {
  background: var(--c4-wash);
  color: var(--c4-text);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .dnb-sec-shell .dnb-voice-btn[data-active="1"] {
  background: var(--c4-soft);
  color: var(--c4-accent);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .dnb-sec-shell .dnb-voice-btn[data-recording="1"] {
  background: var(--c4-danger-soft);
  color: var(--c4-danger);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .dnb-sec-shell .dnb-sec-send {
  margin-left: auto;
  width: 32px;
  height: 32px;
  min-width: 32px;
  min-height: 32px;
  border-radius: var(--c4-send-radius);
  border: 1px solid transparent;
  background: var(--c4-primary-bg);
  color: var(--c4-primary-fg);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .c4-composer-models {
  display: inline-flex;
  align-items: center;
  flex: 0 1 auto;
  min-width: 0;
  margin-left: auto;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .c4-composer-models + .dnb-sec-send {
  margin-left: 10px;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .c4-model-trigger {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  max-width: 268px;
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--c4-edge);
  border-radius: var(--c4-radius-btn);
  background: var(--c4-surface);
  color: var(--c4-text);
  font-family: var(--c4-font-sans);
  font-size: 12px;
  font-weight: 400;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .c4-model-trigger:hover {
  background: var(--c4-surface-hover);
  border-color: var(--c4-accent-edge);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .c4-model-trigger[data-active="1"] {
  background: var(--c4-soft);
  border-color: var(--c4-accent);
  color: var(--c4-accent);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .c4-model-trigger-k {
  color: var(--c4-muted);
  font-size: 11px;
  flex: none;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .c4-model-trigger[data-active="1"] .c4-model-trigger-k {
  color: var(--c4-accent);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .c4-model-trigger-v {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  min-width: 0;
  font-weight: 500;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .c4-model-trigger-caret {
  display: inline-flex;
  color: var(--c4-muted);
  flex: none;
  transform: rotate(90deg);
  transition: transform 140ms ease;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .c4-model-trigger-caret[data-open="1"] {
  transform: rotate(-90deg);
  color: var(--c4-accent);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-sheet {
  position: fixed;
  z-index: 120;
  margin: 0;
  inset: auto;
  width: min(416px, calc(100vw - 16px));
  display: flex;
  flex-direction: column;
  border: 1px solid var(--c4-edge-strong);
  border-radius: var(--c4-radius-card);
  background: var(--c4-surface-elev);
  color: var(--c4-text);
  font-family: var(--c4-font-sans);
  overflow: hidden;
  box-sizing: border-box;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-sheet-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding: 11px 13px 9px;
  border-bottom: 1px solid var(--c4-edge);
  flex: none;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-sheet-head strong {
  font-size: 13.5px;
  font-weight: 500;
  color: var(--c4-text);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-sheet-sub {
  font-size: 11px;
  color: var(--c4-muted);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-role-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 9px;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-role-row {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 3px 5px 3px 3px;
  border: 1px solid var(--c4-edge);
  border-radius: min(var(--c4-radius-card, 10px), 10px);
  background: var(--c4-surface);
  transition: background-color 140ms ease, border-color 140ms ease;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-role-row:hover {
  background: var(--c4-surface-hover);
  border-color: var(--c4-accent-edge);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-role-btn {
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr) auto 12px;
  align-items: center;
  gap: 8px;
  padding: 7px 6px;
  border: 0;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-role-ico {
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--c4-radius-btn);
  border: 1px solid var(--c4-edge);
  background: var(--c4-well);
  color: var(--c4-accent);
  flex: none;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-role-copy {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-role-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--c4-text);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-role-copy small {
  font-size: 11px;
  color: var(--c4-muted);
  white-space: normal;
  line-height: 1.38;
  overflow-wrap: anywhere;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-role-val {
  max-width: 176px;
  font-size: 11.5px;
  color: var(--c4-accent);
  text-align: right;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-role-row[data-muted="1"] .c4-model-role-val {
  color: var(--c4-muted);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-role-toggle {
  flex: none;
  min-height: 24px;
  padding: 0 8px;
  border: 1px solid var(--c4-edge);
  border-radius: var(--c4-radius-btn);
  background: var(--c4-well);
  color: var(--c4-muted);
  font-size: 11px;
  cursor: pointer;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-role-toggle[data-on="1"] {
  border-color: var(--c4-accent-edge);
  background: var(--c4-soft);
  color: var(--c4-accent);
  font-weight: 500;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-picker-head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 9px;
  border-bottom: 1px solid var(--c4-edge);
  flex: none;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-back {
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--c4-edge);
  border-radius: var(--c4-radius-btn);
  background: var(--c4-well);
  color: var(--c4-text);
  cursor: pointer;
  flex: none;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-tabs {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 3px;
  padding: 2px;
  border: 1px solid var(--c4-edge);
  border-radius: var(--c4-radius-btn);
  background: var(--c4-well);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-tab {
  min-height: 24px;
  padding: 0 6px;
  border: 0;
  border-radius: calc(var(--c4-radius-btn) - 2px);
  background: transparent;
  color: var(--c4-muted);
  font-size: 11.5px;
  cursor: pointer;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-tab[data-active="1"] {
  background: var(--c4-soft);
  color: var(--c4-accent);
  font-weight: 500;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-effort {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 10px;
  border-bottom: 1px solid var(--c4-edge);
  flex: none;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-effort-k {
  font-size: 11px;
  color: var(--c4-muted);
  flex: none;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-effort-seg {
  display: inline-flex;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--c4-edge);
  border-radius: var(--c4-radius-btn);
  background: var(--c4-well);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-effort-btn {
  min-height: 22px;
  padding: 0 6px;
  border: 0;
  border-radius: calc(var(--c4-radius-btn) - 2px);
  background: transparent;
  color: var(--c4-muted);
  font-size: 11px;
  cursor: pointer;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-effort-btn[data-active="1"] {
  background: var(--c4-soft);
  color: var(--c4-accent);
  font-weight: 500;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-effort-btn:disabled {
  opacity: 0.45;
  cursor: default;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-hint {
  padding: 8px 10px;
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--c4-muted);
  background: var(--c4-well);
  border-radius: 8px;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-toggle-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 9px;
  border: 1px solid var(--c4-edge);
  border-radius: 8px;
  background: var(--c4-well);
  font-size: 11.5px;
  color: var(--c4-text);
  margin-bottom: 2px;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-group {
  margin-top: 4px;
  padding-top: 4px;
  border-top: 1px solid var(--c4-edge);
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-group[data-needs-key="1"] {
  opacity: 0.6;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 3px 8px;
  font-size: 11px;
  color: var(--c4-muted);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-group-head em {
  font-style: normal;
  font-size: 11px;
  color: var(--c4-accent);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-group-head em[data-muted="1"] {
  color: var(--c4-faint);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-opt {
  width: 100%;
  min-height: 32px;
  padding: 6px 9px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--c4-text);
  font-family: var(--c4-font-sans);
  font-size: 12.5px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  text-align: left;
  cursor: pointer;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-opt:hover:not(:disabled) {
  background: var(--c4-wash);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-opt[data-active="1"] {
  background: var(--c4-soft);
  color: var(--c4-accent);
  font-weight: 500;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-opt:disabled {
  opacity: 0.45;
  cursor: default;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-opt-main {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  flex: 1;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-opt-main small {
  font-size: 11px;
  color: var(--c4-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-opt-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-model-lead-badge {
  flex: none;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--c4-soft);
  color: var(--c4-accent);
  font-size: 11px;
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-cui-theme="slate"] :is(.c4-model-trigger, .c4-model-sheet, .c4-model-role-row, .c4-model-opt) {
  font-family: var(--c4-font-mono);
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-cui-theme="linen"] :is(.c4-model-sheet-head strong, .c4-model-role-name) {
  font-family: var(--c4-font-title);
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-motion="still"] :is(.c4-model-trigger, .c4-model-trigger-caret, .c4-model-role-row) {
  transition: none;
}
.dnb-panel.cui-v3-host .cui-root.c4-root > .dnb-menu {
  --dnb-border: var(--c4-edge);
  --dnb-border-strong: var(--c4-edge-strong);
  --dnb-popover: var(--c4-surface-elev);
  --dnb-card: var(--c4-surface);
  --dnb-fill: var(--c4-wash);
  --dnb-text: var(--c4-text);
  --dnb-text-1: var(--c4-text);
  --dnb-text-2: var(--c4-muted);
  --dnb-text-3: var(--c4-faint);
  --dnb-accent: var(--c4-accent);
  max-width: min(316px, calc(100% - 24px));
  background: var(--c4-surface-elev);
  color: var(--c4-text);
  border: 1px solid var(--c4-edge-strong);
  border-radius: var(--c4-radius-card);
  box-shadow: none;
  z-index: 9999;
}
.dnb-panel.cui-v3-host .cui-root.c4-root > .dnb-menu:not([data-c4-anchor="composer"]) {
  top: 50px;
  right: 12px;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .dnb-prose-kv-row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .dnb-prose-kv-key {
  width: auto;
  min-width: 64px;
  max-width: 100%;
  flex: 0 0 auto;
  white-space: nowrap;
  font-size: 12px;
  color: var(--c4-muted);
}
.dnb-panel.cui-v3-host .cui-root.c4-root .dnb-prose-kv-val {
  flex: 1 1 200px;
  min-width: 0;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .dnb-sec-shell .dnb-sec-send:disabled {
  background: var(--c4-wash);
  color: var(--c4-faint);
  border-color: var(--c4-edge);
  opacity: 1;
  cursor: default;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .cui-voice-menu {
  left: 0 !important;
  right: auto !important;
  bottom: calc(100% + 8px);
  min-width: 210px;
  max-width: min(260px, calc(100cqi - 36px));
  padding: 5px;
  border-radius: var(--c4-radius-card);
  background: var(--c4-surface-elev);
  border: 1px solid var(--c4-edge-strong);
  color: var(--c4-text);
  z-index: 40;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .cui-voice-menu .dnb-more-item {
  width: 100%;
  min-height: 32px;
  padding: 6px 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--c4-text);
  font-size: 13px;
  font-weight: 400;
  justify-content: flex-start;
  text-align: left;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .cui-voice-menu .dnb-more-item:hover { background: var(--c4-wash); }
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .cui-voice-menu .dnb-more-item[data-active="1"] { background: var(--c4-soft); color: var(--c4-accent); font-weight: 500; }
.c4-root .c4-flow .dnb-sec-usage-note { margin: 0; font-size: 11px; font-weight: 400; color: var(--c4-muted); }
`
