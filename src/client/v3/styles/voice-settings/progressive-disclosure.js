/**
 * src/client/v3/styles/voice-settings/progressive-disclosure.js — Extracted from v3/styles/pages-voice-settings.js.
 */
export const CSS_CUI_VS_PROGRESSIVE_DISCLOSURE = `
  /* ==========================================================================
   * Plan B: Simple / Expert Progressive Disclosure Controls & Quick-Start Guide
   * ======================================================================== */
  .cui-exp-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 4px 6px;
  }
  .cui-exp-row-label {
    font-size: 11px;
    color: var(--cui-muted);
    white-space: nowrap;
  }
  .cui-exp-seg {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 2px;
    border-radius: 999px;
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    flex-shrink: 0;
  }
  .cui-exp-seg-btn {
    border: none;
    background: transparent;
    color: var(--cui-muted);
    font: inherit;
    font-size: 10.5px;
    font-weight: 500;
    padding: 2px 8px;
    border-radius: 999px;
    cursor: pointer;
    white-space: nowrap;
    transition: background 140ms ease, color 140ms ease;
  }
  .cui-exp-seg-btn[data-active="1"] {
    background: var(--cui-accent-soft);
    color: var(--cui-accent-hi);
    font-weight: 600;
    box-shadow: inset 0 0 0 1px var(--cui-accent-border);
  }

  .cui-more-modules-pop {
    width: min(352px, calc(100vw - 20px));
    padding: 9px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .cui-more-mod-hd {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  .cui-more-mod-title {
    font-size: 12px;
    font-weight: 600;
    color: var(--cui-text);
  }
  .cui-more-mod-sub {
    font-size: 10.5px;
    color: var(--cui-faint);
    margin-top: 1px;
  }
  .cui-more-mod-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 5px;
    max-height: 310px;
    overflow-y: auto;
  }
  .cui-more-mod-ico {
    width: 24px;
    height: 24px;
    border-radius: 7px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: var(--cui-card);
    color: var(--cui-accent-hi);
    border: 1px solid var(--cui-border);
    flex-shrink: 0;
    margin-top: 1px;
  }
  .cui-more-mod-txt {
    flex: 1;
    min-width: 0;
  }
  .cui-more-mod-name {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 11.5px;
    font-weight: 600;
    color: var(--cui-text);
  }
  .cui-more-mod-badge {
    font-size: 9.5px;
    font-weight: 600;
    padding: 0 5px;
    border-radius: 999px;
    background: var(--cui-accent-soft);
    color: var(--cui-accent-hi);
    border: 1px solid var(--cui-accent-border);
    font-variant-numeric: tabular-nums;
  }
  .cui-more-mod-desc {
    font-size: 10.5px;
    color: var(--cui-muted);
    line-height: 1.35;
    margin-top: 2px;
  }

  .cui-posture-hint {
    font-size: 9.5px;
    font-weight: 500;
    color: var(--cui-faint);
    padding: 1px 5px;
    border-radius: 999px;
    border: 1px solid var(--cui-border);
  }
  .cui-posture-custom-note {
    font-size: 10.5px;
    color: var(--cui-muted);
    padding: 4px 6px;
    border-radius: 7px;
    background: var(--cui-well);
    border: 1px dashed var(--cui-border);
    line-height: 1.4;
  }
  .cui-posture-mode-link {
    width: 100%;
    margin-top: 4px;
    padding: 5px 6px 2px;
    border: none;
    border-top: 1px solid var(--cui-border);
    background: transparent;
    color: var(--cui-accent-hi);
    font: inherit;
    font-size: 10.5px;
    font-weight: 500;
    text-align: left;
    cursor: pointer;
  }
  .cui-posture-mode-link:hover {
    text-decoration: underline;
  }

  .dnb-sec-bar {
    position: relative;
  }
  .cui-mode-track-btn {
    height: 24px;
    padding: 0 8px;
    border-radius: 999px;
    border: 1px solid var(--cui-border-strong);
    background: var(--cui-well);
    color: var(--cui-text);
    font: inherit;
    font-size: 10.5px;
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    gap: 3px;
    cursor: pointer;
    white-space: nowrap;
    flex-shrink: 0;
    transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
  }
  .cui-mode-track-btn:hover {
    background: var(--cui-card-hover);
    border-color: var(--cui-accent-border);
  }
  .cui-mode-track-btn[data-mode="simple"] {
    background: var(--cui-accent-soft);
    border-color: var(--cui-accent-border);
    color: var(--cui-accent-hi);
  }
  .cui-mode-track-btn[data-mode="expert"] {
    background: var(--cui-amber-soft, rgba(245, 158, 11, 0.14));
    border-color: rgba(245, 158, 11, 0.36);
    color: var(--cui-amber);
  }

  .cui-posture-pop {
    position: absolute;
    left: 12px;
    bottom: calc(100% + 6px);
    z-index: 70;
    width: min(304px, calc(100% - 24px));
    padding: 9px;
    border-radius: 12px;
    border: 1px solid var(--cui-border-strong, var(--dnb-border-strong));
    background: var(--cui-card, var(--dnb-popover));
    box-shadow: 0 14px 36px rgba(0, 0, 0, 0.42);
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  html[data-ds-theme-source="light"] .cui-posture-pop {
    background: #F4F6FA;
    border-color: rgba(30, 41, 59, 0.22);
    box-shadow: 0 12px 30px rgba(15, 23, 42, 0.16);
  }
  .cui-posture-pop-hd {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11.5px;
    font-weight: 600;
    color: var(--cui-text, var(--dnb-text));
    padding: 0 2px;
  }
  .cui-posture-pop-scope {
    font-size: 10px;
    font-weight: 400;
    color: var(--cui-faint, var(--dnb-text-3));
  }
  .cui-posture-pop-foot {
    padding-top: 2px;
  }

  /* Sidebar Live-Swap Drag Feedback & Dual-Zone DIY Popover (no guide lines) */
  .cui-rail-btn[draggable="true"],
  .cui-ed-tab[draggable="true"],
  .cui-ed-icon-btn[draggable="true"],
  .cui-cls-seg-tab[draggable="true"],
  .cui-cls-icon-btn[draggable="true"],
  .cui-diy-chip-row[draggable="true"] {
    cursor: grab;
    transition: transform 160ms cubic-bezier(0.22, 1, 0.36, 1), opacity 140ms ease, background 140ms ease, border-color 140ms ease, color 140ms ease;
  }
  .cui-rail-btn[draggable="true"]:active,
  .cui-ed-tab[draggable="true"]:active,
  .cui-ed-icon-btn[draggable="true"]:active,
  .cui-cls-seg-tab[draggable="true"]:active,
  .cui-cls-icon-btn[draggable="true"]:active,
  .cui-diy-chip-row[draggable="true"]:active {
    cursor: grabbing;
  }
  .cui-rail-btn[data-dragging="1"],
  .cui-ed-tab[data-dragging="1"],
  .cui-ed-icon-btn[data-dragging="1"],
  .cui-cls-seg-tab[data-dragging="1"],
  .cui-cls-icon-btn[data-dragging="1"],
  .cui-diy-chip-row[data-dragging="1"] {
    opacity: 0.32;
    transform: scale(0.92);
  }
  .cui-rail-btn[data-drop-remove="1"],
  .cui-ed-icon-btn[data-drop-remove="1"],
  .cui-cls-icon-btn[data-drop-remove="1"] {
    background: var(--cui-red-soft);
    color: var(--cui-red);
    box-shadow: 0 0 0 1.5px var(--cui-red);
    transform: scale(1.06);
  }

  .cui-diy-nav-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    flex-wrap: wrap;
    padding: 5px 7px;
    border-radius: 8px;
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
  }
  .cui-diy-nav-status {
    font-size: 10.5px;
    color: var(--cui-muted);
    font-weight: 500;
  }
  .cui-diy-nav-status[data-custom="1"] {
    color: var(--cui-accent-hi);
    font-weight: 600;
  }
  .cui-diy-nav-actions {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-wrap: wrap;
  }
  .cui-diy-nav-act-btn {
    border: 1px solid var(--cui-border);
    background: var(--cui-card);
    color: var(--cui-muted);
    font: inherit;
    font-size: 10px;
    font-weight: 500;
    padding: 2px 7px;
    border-radius: 999px;
    cursor: pointer;
    transition: border-color 140ms ease, color 140ms ease, background 140ms ease;
  }
  .cui-diy-nav-act-btn:hover {
    color: var(--cui-text);
    border-color: var(--cui-border-strong);
  }
  .cui-diy-drop-zone {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 6px;
    border-radius: 9px;
    border: 1px dashed var(--cui-border);
    background: rgba(128, 136, 152, 0.04);
    transition: border-color 140ms ease, background 140ms ease;
  }
  .cui-diy-drop-zone[data-drop-active="1"] {
    border-style: solid;
    border-color: var(--cui-accent-border);
    background: var(--cui-accent-soft);
  }
  .cui-diy-empty-tip {
    font-size: 10.5px;
    color: var(--cui-faint);
    padding: 6px 4px;
    text-align: center;
  }
  .cui-diy-drag-handle {
    font-size: 11px;
    line-height: 1;
    color: var(--cui-faint);
    cursor: grab;
    user-select: none;
    padding: 2px 2px;
    flex-shrink: 0;
  }
  .cui-diy-drag-handle:active {
    cursor: grabbing;
  }
  .cui-diy-drag-handle[data-locked="1"] {
    cursor: default;
    opacity: 0.45;
  }
  .cui-more-mod-sec {
    font-size: 10px;
    font-weight: 600;
    color: var(--cui-faint);
    padding: 1px 2px 2px;
    letter-spacing: 0.02em;
  }
  .cui-more-mod-row {
    display: flex;
    align-items: center;
    gap: 5px;
    width: 100%;
    padding: 5px 6px;
    border-radius: 9px;
    border: 1px solid var(--cui-border);
    background: var(--cui-card);
    transition: border-color 140ms ease, background 140ms ease, opacity 140ms ease;
  }
  .cui-more-mod-row:hover {
    background: var(--cui-card-hover);
    border-color: var(--cui-border-strong);
  }
  .cui-more-mod-row[data-active="1"] {
    background: var(--cui-accent-soft);
    border-color: var(--cui-accent-border);
  }
  .cui-more-mod-main {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: flex-start;
    gap: 7px;
    border: none;
    background: transparent;
    color: var(--cui-text);
    text-align: left;
    padding: 1px 0;
    cursor: pointer;
    font: inherit;
  }
  .cui-more-mod-ops {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    flex-shrink: 0;
  }
  .cui-nav-pin-btn {
    border: 1px dashed var(--cui-border-strong, var(--dnb-border-strong));
    background: transparent;
    color: var(--cui-muted, var(--dnb-text-2));
    font: inherit;
    font-size: 11px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 999px;
    cursor: pointer;
    white-space: nowrap;
    transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
  }
  .cui-nav-pin-btn:hover:not(:disabled) {
    color: var(--cui-text, var(--dnb-text));
    border-color: var(--cui-accent-border, var(--dnb-accent-border));
  }
  .cui-nav-pin-btn[data-pinned="1"] {
    border-style: solid;
    background: var(--cui-accent-soft, var(--dnb-accent-soft));
    color: var(--cui-accent-hi, var(--dnb-accent));
    border-color: var(--cui-accent-border, var(--dnb-accent-border));
  }
  .cui-nav-pin-btn:disabled {
    cursor: default;
    opacity: 0.72;
  }
  .cui-nav-lock-tag {
    font-size: 10px;
    font-weight: 500;
    color: var(--cui-faint, var(--dnb-text-3));
    padding: 2px 7px;
    border-radius: 999px;
    border: 1px solid var(--cui-border, var(--dnb-border));
    white-space: nowrap;
  }
  .cui-settings-nav-diy {
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px dashed var(--dnb-border);
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .cui-settings-nav-diy-hd {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    flex-wrap: wrap;
  }
  .cui-settings-nav-diy-sub {
    font-size: 10.5px;
    color: var(--dnb-text-3);
    margin-top: 1px;
  }
  .cui-settings-nav-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }

  .cui-v3-host .dnb-sec-bar {
    container: composer / inline-size;
    flex-wrap: nowrap;
  }
  .cui-wish-input { position: relative; flex: 1 1 0; min-width: 0; }
  .cui-wish-input .dnb-sec-input { width: 100%; }
  .cui-wish-ghost, .cui-wish-preview {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--dnb-text-2);
    font: inherit;
    font-family: var(--cui-font-sans);
    font-size: 12.5px;
    line-height: 1.48;
    text-align: left;
  }
  .cui-wish-ghost { position: absolute; inset: 0; pointer-events: none; padding: 4px 4px 4px 2px; align-items: flex-start; }
  .cui-wish-ghost > span { white-space: pre; overflow: hidden; text-overflow: ellipsis; }
  .cui-wish-ghost kbd, .cui-wish-preview kbd {
    font: inherit;
    font-size: 11px;
    border: 1px solid var(--dnb-border-strong);
    border-radius: 4px;
    padding: 0 4px;
    flex-shrink: 0;
  }
  .cui-wish-preview { display: none; width: 100%; border: 0; background: none; cursor: pointer; padding: 3px 0 5px; font-size: 12px; }
  .cui-wish-preview[data-long="1"] { display: flex; }
  .cui-wish-preview > span { overflow-wrap: anywhere; }
  .cui-wish-input[data-suggesting="1"] textarea::placeholder { color: transparent; }
  @container composer (max-width: 550px) {
    .cui-wish-preview { display: flex; }
    .cui-wish-ghost { display: none; }
    .cui-wish-input[data-suggesting="1"] textarea::placeholder { color: var(--dnb-text-3); }
  }
  .cui-v3-host .dnb-sec-shell .dnb-voice-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    cursor: pointer;
    color: var(--cui-muted);
    border: 1px solid transparent;
    border-radius: 8px;
    background: transparent;
  }
  .cui-v3-host .dnb-sec-shell .dnb-voice-btn:is(:hover,[data-active="1"]) {
    color: var(--cui-accent);
    background: var(--cui-accent-soft);
  }
  .cui-v3-host .dnb-sec-shell .dnb-voice-btn[data-recording="1"] {
    color: var(--cui-red);
    background: var(--cui-red-soft);
  }
  @container composer (max-width: 390px) {
    .dnb-panel.cui-v3-host .dnb-sec-shell {
      gap: 4px;
      padding: 5px 6px;
    }
    .dnb-panel.cui-v3-host .dnb-sec-shell .dnb-sec-input {
      font-size: 12px;
    }
    .dnb-panel.cui-v3-host .dnb-sec-shell :is(.dnb-plus-btn, .dnb-sec-attach, .dnb-voice-btn, .dnb-sec-send) {
      width: 24px;
      height: 24px;
    }
  }
  .cui-v3-host .cui-topbar, .cui-v3-host .cui-ed-header-top { container: chief-bar / inline-size; }
  @container chief-bar (max-width: 410px) {
    .cui-v3-host .cui-topbar-right { gap: 3px; }
    .cui-v3-host .cui-topbar-left { gap: 4px; }
    .cui-v3-host .cui-topbar-left .cui-head-ver[data-stale="0"],
    .cui-v3-host .cui-topbar-left .cui-head-ctx { display: none; }
    .cui-v3-host .cui-topbar-right :is(.cui-mute-pill,.cui-mode-track-btn) {
      padding-inline: 6px;
      gap: 3px;
      font-size: 11px;
      min-width: 0;
    }
  }
  @container chief-bar (max-width: 301px) {
    .cui-v3-host .cui-topbar-right .cui-sq-btn { width: 22px; }
    .cui-v3-host .cui-topbar-left .cui-chief-name { font-size: 12px; }
    .cui-v3-host .cui-topbar-right .cui-mute-pill-dot { display: none; }
  }
  .cui-cls-header { container: chief-header / inline-size; }
  @container chief-header (max-width: 420px) {
    .cui-cls-header .cui-head-ver[data-stale="0"], .cui-cls-header .cui-head-ctx { display: none; }
    .cui-cls-header .cui-topbar-right { gap: 4px; }
    .cui-cls-header .cui-topbar-left { gap: 4px; }
    .cui-cls-nav-row { gap: 4px; }
    .cui-cls-seg-tabs { gap: 1px; padding: 2px; }
    .cui-cls-seg-tab { padding: 0 2px; gap: 2px; font-size: 11px; }
    .cui-cls-nav-tools { gap: 1px; }
    .cui-cls-nav-tools .cui-cls-icon-btn { width: 24px; }
  }
  @container chief-header (max-width: 321px) {
    .cui-cls-header .cui-cls-title { font-size: 12px; }
    .cui-cls-header .cui-topbar-right { gap: 2px; }
    .cui-cls-header .cui-topbar-right .cui-cls-icon-btn { width: 22px; }
    .cui-cls-seg-cnt { font-size: 9px; padding: 0 3px; }
    .cui-cls-seg-tab { padding: 0 1px; }
  }
  .cui-v3-host .cui-banner > button { flex: none; white-space: nowrap; }
  .cui-v3-host .dnb-ghost-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    justify-content: center;
    min-height: 26px;
    padding: 3px 8px;
    font: inherit;
    font-size: 11px;
    font-weight: 500;
    border: 1px solid var(--cui-border);
    border-radius: 7px;
    color: var(--cui-text);
    background: var(--cui-well);
    cursor: pointer;
    white-space: nowrap;
  }
  .cui-v3-host .dnb-ghost-btn:enabled:hover { background: var(--cui-accent-soft); }
  .cui-v3-host .dnb-ghost-btn:disabled {
    cursor: default;
    color: var(--cui-muted);
    opacity: 0.48;
    background: transparent;
    border-color: color-mix(in srgb, var(--cui-border) 60%, transparent);
  }
  .cui-v3-host .dnb-liquid-hub-wrap {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
    width: min(100%, 480px);
    margin-inline: auto;
  }
  .cui-v3-host .dnb-liquid-hub-wrap .dnb-liquid-hub {
    display: flex;
    align-items: center;
    gap: 5px;
    min-height: 28px;
    width: 100%;
    max-width: none;
    padding: 4px 9px;
    border-radius: 999px;
    text-align: start;
    background: var(--cui-card);
    border: 1px solid color-mix(in srgb, var(--cui-border) 82%, transparent);
    box-shadow: none;
    animation: none;
  }
  .cui-v3-host .dnb-liquid-hub-wrap .dnb-liquid-hub:is(:hover,:focus-visible) { border-color: var(--cui-accent); }
  .cui-v3-host .dnb-liquid-hub-wrap .dnb-liquid-hub-name {
    flex-shrink: 0;
    font-size: 10.5px;
    font-weight: 500;
    color: var(--cui-accent);
    white-space: nowrap;
  }
  .cui-v3-host .dnb-liquid-hub-wrap .dnb-liquid-advisor-hub .dnb-liquid-hub-name { color: var(--cui-muted); }
  .cui-v3-host .dnb-liquid-hub-wrap .dnb-liquid-hub-model {
    flex: 1 1 auto;
    min-width: 0;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--cui-text);
    font-size: 11.5px;
    font-weight: 500;
    line-height: 16px;
  }
  .cui-v3-host .dnb-liquid-hub-wrap .dnb-liquid-hub-badge {
    flex-shrink: 0;
    padding: 1px 5px;
    border-radius: 999px;
    color: var(--cui-muted);
    background: var(--cui-well);
    font-size: 10px;
    font-weight: 400;
    white-space: nowrap;
  }
  .cui-v3-host .dnb-liquid-core-frame { container: squad / inline-size; }
  .cui-v3-host .dnb-liquid-membrane {
    border-color: color-mix(in srgb, var(--cui-border) 48%, transparent);
  }
  .cui-v3-host .dnb-squad-sub-empty {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .cui-v3-host :is(.cui-cls-seg-tab,.cui-ed-tab,.cui-rail-btn)[data-mem-off="1"][data-active="0"] {
    color: var(--cui-muted);
    opacity: 0.85;
  }
  @container squad (max-width: 244px) {
    .cui-v3-host .dnb-liquid-hub-wrap .dnb-liquid-hub {
      gap: 3px;
      padding: 3px 6px;
    }
    .cui-v3-host .dnb-liquid-hub-wrap .dnb-liquid-hub-model {
      font-size: 10.5px;
    }
    .cui-v3-host .dnb-liquid-hub-wrap .dnb-liquid-hub-badge {
      font-size: 9.5px;
      padding: 0 4px;
    }
  }
  .cui-v3-host .dnb-squad-sub-grid {
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 195px), 1fr));
    gap: 8px;
  }
  .cui-v3-host .dnb-squad-sub-grid .dnb-squad-sub-card {
    min-width: 0;
    padding: 8px 10px;
    gap: 6px;
    background: var(--cui-card);
    border-color: var(--cui-border);
    box-shadow: none;
    transition: opacity 0.14s ease, border-color 0.14s ease, background 0.14s ease;
  }
  .cui-v3-host .dnb-squad-sub-grid .dnb-squad-sub-card[data-running="1"] {
    border-color: color-mix(in srgb, var(--cui-green, #34d399) 50%, var(--cui-border));
    border-left: 3px solid var(--cui-green, #34d399);
    background: color-mix(in srgb, var(--cui-green, #34d399) 6%, var(--cui-card));
  }
  .cui-v3-host .dnb-squad-sub-grid .dnb-squad-sub-card[data-hot="1"] {
    border-color: color-mix(in srgb, var(--cui-amber, #f59e0b) 55%, var(--cui-border));
    border-left: 3px solid var(--cui-amber, #f59e0b);
    background: color-mix(in srgb, var(--cui-amber, #f59e0b) 8%, var(--cui-card));
  }
  html[data-ds-theme-source="light"] .cui-v3-host .dnb-squad-sub-grid .dnb-squad-sub-card[data-running="1"] {
    border-color: rgba(16, 185, 129, 0.55);
    border-left: 3px solid #059669;
    background: rgba(236, 253, 245, 0.96);
  }
  html[data-ds-theme-source="light"] .cui-v3-host .dnb-squad-sub-grid .dnb-squad-sub-card[data-hot="1"] {
    border-color: rgba(245, 158, 11, 0.58);
    border-left: 3px solid #d97706;
    background: rgba(255, 251, 235, 0.98);
  }
  .cui-v3-host .dnb-squad-sub-grid .dnb-squad-sub-card[data-running="0"][data-hot="0"] {
    border-color: color-mix(in srgb, var(--cui-border) 55%, transparent);
    opacity: 0.84;
  }
  .cui-v3-host .dnb-squad-sub-grid .dnb-squad-sub-card[data-running="0"][data-hot="0"]:hover {
    opacity: 1;
  }
  .cui-v3-host .dnb-squad-sub-grid :is(.dnb-squad-sub-role,.dnb-squad-sub-model,.dnb-squad-sub-metrics,.dnb-squad-sub-ctx,.dnb-sat-btn,.dnb-squad-sub-id),
  .cui-v3-host .dnb-squad-sub-toolbar :is(.dnb-squad-filter-btn,.dnb-squad-sub-stat) {
    font-size: 11px;
    font-weight: 400;
  }
  .cui-v3-host .dnb-squad-sub-grid .dnb-squad-sub-name { font-size: 12px; font-weight: 500; }
  .cui-v3-host .dnb-squad-sub-grid .dnb-sat-btn { min-width: 24px; min-height: 22px; color: var(--cui-muted); }
  .cui-v3-host .dnb-squad-sub-grid .dnb-sat-btn:hover { color: var(--cui-accent); }
  .cui-v3-host .dnb-squad-sub-grid .dnb-squad-sub-desc {
    display: flex;
    flex-direction: column-reverse;
    align-items: start;
    min-width: 0;
    gap: 4px;
  }
  .cui-v3-host .dnb-squad-sub-grid .dnb-squad-sub-role { max-width: 100%; color: var(--cui-text); }
  .cui-v3-host .dnb-squad-sub-grid .dnb-squad-sub-model { max-width: 100%; color: var(--cui-muted); background: none; padding: 0; }
  .cui-v3-host .dnb-liquid-core-frame .dnb-squad-sub-stat[data-tone="run"] {
    color: var(--cui-text);
    background: var(--cui-green-soft);
  }
  .cui-v3-host .dnb-squad-sub-grid .dnb-squad-sub-metrics { color: var(--cui-muted); }
`
