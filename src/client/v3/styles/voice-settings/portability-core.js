/**
 * src/client/v3/styles/voice-settings/portability-core.js — Extracted from v3/styles/pages-voice-settings.js.
 */
export const CSS_CUI_VS_PORTABILITY_CORE = `
  /* ============================================================================
   * 8. 数据与迁移 渐进式披露组件 (.cui-port-*)
   * ============================================================================ */
  .cui-port-root {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .cui-port-toast {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 6px 10px;
    border-radius: 9px;
    font-size: 11.5px;
    line-height: 1.4;
    background: color-mix(in srgb, var(--cui-green, #22c55e) 12%, var(--cui-card, rgba(255, 255, 255, 0.06)));
    border: 1px solid color-mix(in srgb, var(--cui-green, #22c55e) 32%, transparent);
    color: var(--cui-text, inherit);
  }
  .cui-port-toast[data-tone="error"] {
    background: color-mix(in srgb, var(--cui-coral, #ef4444) 12%, var(--cui-card, rgba(255, 255, 255, 0.06)));
    border-color: color-mix(in srgb, var(--cui-coral, #ef4444) 36%, transparent);
    color: var(--cui-coral, #ef4444);
  }
  .cui-port-toast-close {
    appearance: none;
    border: none;
    background: transparent;
    color: var(--cui-muted, var(--dnb-text-3));
    cursor: pointer;
    padding: 2px 4px;
    border-radius: 6px;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .cui-port-toast-close:hover {
    background: rgba(127, 127, 127, 0.14);
    color: var(--cui-text, var(--dnb-text));
  }

  .cui-port-card {
    border-radius: 11px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.22));
    background: var(--cui-card, rgba(255, 255, 255, 0.04));
    overflow: hidden;
  }
  html[data-ds-theme-source="light"] .cui-port-card {
    background: color-mix(in srgb, var(--cui-card, #f8f9fc) 88%, rgba(255, 255, 255, 0.72));
    border-color: color-mix(in srgb, var(--cui-border, rgba(30, 41, 59, 0.14)) 90%, transparent);
  }

  .cui-port-overview-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 11px;
  }
  .cui-port-overview-text {
    font-size: 11.5px;
    color: var(--cui-text-2, var(--dnb-text-2));
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
    font-variant-numeric: tabular-nums;
  }
  .cui-port-overview-actions {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }
  .cui-port-ghost-btn {
    appearance: none;
    border: 1px solid transparent;
    background: transparent;
    color: var(--cui-muted, var(--dnb-text-3));
    border-radius: 7px;
    padding: 3px 7px;
    font: inherit;
    font-size: 11px;
    line-height: 1.3;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
  }
  .cui-port-ghost-btn:hover:not(:disabled) {
    background: rgba(127, 127, 127, 0.11);
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-port-ghost-btn[data-active="1"] {
    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    color: var(--cui-t-accent-fg, var(--cui-text, var(--dnb-text)));
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
  }
  .cui-port-ghost-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .cui-port-chevron {
    transition: transform 160ms ease;
    color: var(--cui-muted, var(--dnb-text-3));
    flex-shrink: 0;
  }
  [data-open="1"] > .cui-port-chevron,
  [data-open="1"] .cui-port-card-chevron {
    transform: rotate(90deg);
    color: var(--cui-text, var(--dnb-text));
  }

  .cui-port-domain-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
    padding: 0 11px 10px;
    border-top: 1px solid color-mix(in srgb, var(--cui-border, rgba(148, 163, 184, 0.16)) 60%, transparent);
    padding-top: 9px;
  }
  @media (max-width: 440px) {
    .cui-port-domain-grid {
      grid-template-columns: 1fr;
    }
  }
  .dnb-panel.dnb-dock .cui-port-domain-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .cui-port-domain-cell {
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: 7px 9px;
    border-radius: 8px;
    background: var(--cui-well, rgba(0, 0, 0, 0.04));
    border: 1px solid color-mix(in srgb, var(--cui-border, rgba(148, 163, 184, 0.16)) 75%, transparent);
  }
  .cui-port-domain-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 4px;
    font-size: 11px;
    font-weight: 600;
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-port-domain-tag {
    font-size: 9.5px;
    font-weight: 500;
    color: var(--cui-faint, var(--dnb-text-3));
    letter-spacing: 0.02em;
  }

  .cui-port-card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 9px 11px;
    cursor: pointer;
    user-select: none;
  }
  .cui-port-card-head:hover {
    background: rgba(127, 127, 127, 0.04);
  }
  .cui-port-card-title-row {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }
  .cui-port-card-title {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-port-card-sub {
    font-size: 11px;
    color: var(--cui-muted, var(--dnb-text-3));
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-port-card-body {
    padding: 2px 11px 11px;
    display: flex;
    flex-direction: column;
    gap: 9px;
  }

  .cui-port-scope-row {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
  }
  @media (max-width: 390px) {
    .cui-port-scope-row {
      grid-template-columns: 1fr;
    }
  }
  .dnb-panel.dnb-dock .cui-port-scope-row {
    grid-template-columns: repeat(auto-fit, minmax(108px, 1fr));
  }
  .cui-port-scope-chip {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 6px 8px;
    border-radius: 8px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.24));
    background: var(--cui-well, rgba(127, 127, 127, 0.05));
    color: var(--cui-text-2, var(--dnb-text-2));
    font-size: 11.5px;
    font-weight: 500;
    cursor: pointer;
    user-select: none;
    transition: border-color 140ms ease, background 140ms ease, color 140ms ease;
  }
  .cui-port-scope-chip:hover {
    border-color: var(--cui-t-btn-border-hover, var(--cui-accent-border));
  }
  .cui-port-scope-chip[data-checked="1"] {
    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    color: var(--cui-t-accent-fg, var(--cui-text));
    font-weight: 600;
  }
  html[data-ds-theme-source="light"] .cui-port-scope-chip[data-checked="1"] {
    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    color: var(--cui-t-accent-fg, var(--cui-accent));
  }
  .cui-port-scope-chip:has(input:focus-visible) {
    outline: none;
    box-shadow: var(--cui-t-focus-ring, 0 0 0 2px var(--cui-accent-border));
  }
  .cui-port-chk {
    width: 14px;
    height: 14px;
    border-radius: 4px;
    border: 1.5px solid var(--cui-muted, rgba(148, 163, 184, 0.6));
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    background: transparent;
    color: var(--cui-t-chk-fg, #ffffff);
    transition: background 140ms ease, border-color 140ms ease;
  }
  .cui-port-scope-chip[data-checked="1"] .cui-port-chk {
    background: var(--cui-t-chk-bg, var(--cui-accent));
    border-color: var(--cui-t-chk-border, var(--cui-accent));
  }

  .cui-port-primary-btn {
    appearance: none;
    width: 100%;
    border: 1px solid var(--cui-t-pri-border, var(--cui-accent));
    border-radius: var(--cui-t-radius-btn, 8px);
    padding: 8px 14px;
    background: var(--cui-t-pri-bg, var(--cui-accent));
    color: var(--cui-t-pri-fg, #ffffff);
    font: inherit;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.3;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    box-shadow: var(--cui-t-pri-shadow, none);
    transition: background 140ms ease, transform 100ms ease, opacity 140ms ease;
  }
  .cui-port-primary-btn:hover:not(:disabled) {
    background: var(--cui-t-pri-bg-hover, var(--cui-accent-hi));
  }
  .cui-port-primary-btn:active:not(:disabled) {
    transform: translateY(0.5px);
  }
  .cui-port-primary-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    box-shadow: none;
  }

  .cui-port-aux-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
    font-size: 11px;
    color: var(--cui-muted, var(--dnb-text-3));
  }
  .cui-port-aux-links {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }
  .cui-port-aux-link {
    appearance: none;
    border: none;
    background: transparent;
    padding: 2px 4px;
    border-radius: 5px;
    color: var(--cui-text-2, var(--dnb-text-2));
    font: inherit;
    font-size: 11px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .cui-port-aux-link:hover:not(:disabled) {
    background: rgba(127, 127, 127, 0.12);
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-port-aux-link:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .cui-port-dropzone {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 15px 12px;
    border-radius: 10px;
    border: 1.5px dashed color-mix(in srgb, var(--cui-border-strong, rgba(148, 163, 184, 0.45)) 85%, transparent);
    background: var(--cui-well, rgba(127, 127, 127, 0.04));
    text-align: center;
    cursor: pointer;
    transition: border-color 140ms ease, background 140ms ease;
  }
  .cui-port-dropzone:hover,
  .cui-port-dropzone[data-drag="1"] {
    border-color: var(--cui-t-accent, var(--cui-accent));
    background: var(--cui-t-drop-bg-hover, var(--cui-accent-soft));
  }
  .cui-port-file-bar {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 7px 10px;
    border-radius: 8px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.24));
    background: var(--cui-well, rgba(127, 127, 127, 0.05));
    font-size: 11.5px;
  }

  .cui-port-seg {
    display: inline-flex;
    padding: 2px;
    border-radius: 8px;
    background: var(--cui-well, rgba(0, 0, 0, 0.06));
    border: 1px solid color-mix(in srgb, var(--cui-border, rgba(148, 163, 184, 0.22)) 80%, transparent);
    gap: 2px;
  }
  .cui-port-seg-btn {
    appearance: none;
    border: none;
    background: transparent;
    color: var(--cui-muted, var(--dnb-text-3));
    border-radius: 6px;
    padding: 3px 9px;
    font: inherit;
    font-size: 11px;
    font-weight: 500;
    cursor: pointer;
    transition: background 140ms ease, color 140ms ease, box-shadow 140ms ease;
  }
  .cui-port-seg-btn[data-active="1"] {
    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    color: var(--cui-t-accent-fg, var(--cui-text));
    font-weight: 600;
    box-shadow: var(--cui-t-active-shadow, 0 1px 2px rgba(0, 0, 0, 0.14));
  }
  html[data-ds-theme-source="light"] .cui-port-seg-btn[data-active="1"] {
    background: var(--cui-t-card-bg, #ffffff);
    color: var(--cui-t-accent-fg, var(--cui-accent));
    box-shadow: 0 1px 3px rgba(15, 23, 42, 0.12);
  }
  .cui-port-seg-btn[data-danger="1"][data-active="1"] {
    background: rgba(239, 68, 68, 0.18);
    color: #fca5a5;
  }
  html[data-ds-theme-source="light"] .cui-port-seg-btn[data-danger="1"][data-active="1"] {
    background: #fee2e2;
    color: #b91c1c;
  }
  .cui-port-seg-btn[data-danger="1"]:not([data-active="1"]):hover {
    color: var(--cui-coral, #ef4444);
  }

  .cui-port-preview-box {
    display: flex;
    flex-direction: column;
    gap: 7px;
    padding: 9px 10px;
    border-radius: 9px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.22));
    background: var(--cui-well, rgba(127, 127, 127, 0.04));
    font-size: 11.5px;
  }
  .cui-port-rb-foot {
    border-top: 1px solid color-mix(in srgb, var(--cui-border, rgba(148, 163, 184, 0.16)) 65%, transparent);
    padding-top: 7px;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .cui-port-footprint-strip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    padding: 8px 10px;
    border-top: 1px solid color-mix(in srgb, var(--cui-border, rgba(148, 163, 184, 0.16)) 65%, transparent);
    background: var(--cui-well, rgba(127, 127, 127, 0.03));
  }
  .cui-port-fp-metrics {
    font-size: 11px;
    color: var(--cui-text-2, var(--dnb-text-2));
    line-height: 1.4;
  }
  .cui-port-hygiene-feedback {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    padding: 7px 10px;
    border-top: 1px solid color-mix(in srgb, var(--cui-border, rgba(148, 163, 184, 0.16)) 65%, transparent);
    background: color-mix(in srgb, var(--dnb-sage, #34d399) 8%, transparent);
    font-size: 11px;
    line-height: 1.45;
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-port-hygiene-feedback[data-tone="warn"] {
    background: color-mix(in srgb, var(--dnb-amber, #f59e0b) 10%, transparent);
    color: var(--dnb-amber, #fbbf24);
  }
  .cui-port-hygiene-feedback[data-tone="err"] {
    background: color-mix(in srgb, #ef4444 10%, transparent);
    color: #fca5a5;
  }
  html[data-ds-theme-source="light"] .cui-port-hygiene-feedback[data-tone="warn"] {
    color: #b45309;
  }
  html[data-ds-theme-source="light"] .cui-port-hygiene-feedback[data-tone="err"] {
    color: #dc2626;
  }
  .cui-port-hygiene-feedback-text {
    flex: 1;
    min-width: 160px;
    word-break: break-word;
  }
  .cui-port-hygiene-feedback-actions {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }

  .cui-ext-card {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 11px 12px;
    border-radius: 10px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.22));
    background: var(--cui-well, rgba(127, 127, 127, 0.04));
  }
  html[data-ds-theme-source="light"] .cui-ext-card {
    background: var(--cui-t-card-bg, #ffffff);
  }
  .cui-ext-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
  }
  .cui-ext-pill {
    font-size: 10px;
    padding: 1px 6px;
    border-radius: 999px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.25));
    color: var(--cui-text-2, var(--dnb-text-2));
  }
  .cui-ext-pill[data-tone="ok"] {
    color: var(--dnb-sage, #34d399);
    border-color: color-mix(in srgb, var(--dnb-sage, #34d399) 45%, transparent);
  }
  .cui-ext-pill[data-tone="warn"] {
    color: var(--dnb-amber, #f59e0b);
    border-color: color-mix(in srgb, var(--dnb-amber, #f59e0b) 45%, transparent);
  }
  .cui-ext-empty {
    font-size: 11px;
    color: var(--cui-muted, var(--dnb-text-3));
    line-height: 1.45;
  }
  .cui-ext-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .cui-ext-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 7px 9px;
    border-radius: 8px;
    border: 1px solid color-mix(in srgb, var(--cui-border, rgba(148, 163, 184, 0.18)) 80%, transparent);
    background: var(--cui-panel-2, rgba(127, 127, 127, 0.03));
  }
  html[data-ds-theme-source="light"] .cui-ext-row {
    background: rgba(15, 23, 42, 0.025);
  }
  .cui-ext-ver {
    font-size: 10px;
    color: var(--cui-muted, var(--dnb-text-3));
  }
  .cui-ext-desc {
    font-size: 11px;
    color: var(--cui-muted, var(--dnb-text-3));
    margin-top: 2px;
    line-height: 1.35;
  }

  .cui-arch-sub-drawer {
    margin-top: 10px;
    border-radius: 10px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.22));
    background: var(--cui-well, rgba(127, 127, 127, 0.04));
    overflow: hidden;
  }
  html[data-ds-theme-source="light"] .cui-arch-sub-drawer {
    background: var(--cui-t-card-bg, #ffffff);
  }
  .cui-arch-sub-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 7px 10px;
  }
  .cui-arch-sub-toggle {
    appearance: none;
    border: none;
    background: transparent;
    color: var(--cui-text, var(--dnb-text));
    font: inherit;
    font-size: 11.5px;
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    padding: 0;
  }
  .cui-arch-sub-empty {
    padding: 8px 10px 10px;
    font-size: 11px;
    color: var(--cui-muted, var(--dnb-text-3));
    line-height: 1.45;
  }
  .cui-arch-sub-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 4px 10px 10px;
  }
  .cui-arch-sub-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 7px 9px;
    border-radius: 8px;
    border: 1px solid color-mix(in srgb, var(--cui-border, rgba(148, 163, 184, 0.18)) 80%, transparent);
  }
  .cui-arch-sub-sum {
    font-size: 11px;
    color: var(--cui-muted, var(--dnb-text-3));
    margin-top: 2px;
    line-height: 1.35;
  }

  /* ── External & DIY Workshop Hub (src/client/v3/diy-workshop.js) ── */
  .cui-diy-hub {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .cui-diy-hub > [role="tablist"] {
    display: grid;
    grid-template-columns: repeat(var(--cui-seg-cols, 4), minmax(0, 1fr));
    width: 100%;
    box-sizing: border-box;
    flex-wrap: nowrap;
  }
  .cui-diy-hub > [role="tablist"] > .cui-seg-btn {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    text-align: center;
    justify-content: center;
    padding-left: 5px;
    padding-right: 5px;
    font-size: 11.5px;
    min-width: 0;
  }
  .cui-diy-section-stack {
    display: flex;
    flex-direction: column;
    gap: 9px;
  }
  .cui-diy-hooks-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .cui-diy-hook-tile,
  .cui-diy-community-card,
  .cui-diy-quick-strip,
  .cui-diy-arch-bar,
  .cui-diy-contracts-box {
    border-radius: 10px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.22));
    background: var(--cui-well, rgba(127, 127, 127, 0.04));
  }
  html[data-ds-theme-source="light"] .cui-diy-hook-tile {
    background: var(--cui-t-card-bg, #ffffff);
  }
  html[data-ds-theme-source="light"] .cui-diy-community-card {
    background: var(--cui-t-card-bg, #ffffff);
  }
  html[data-ds-theme-source="light"] .cui-diy-quick-strip {
    background: var(--cui-t-card-bg, #ffffff);
  }
  html[data-ds-theme-source="light"] .cui-diy-arch-bar {
    background: var(--cui-t-card-bg, #ffffff);
  }
  html[data-ds-theme-source="light"] .cui-diy-contracts-box {
    background: var(--cui-t-card-bg, #ffffff);
  }
  .cui-diy-hook-tile {
    appearance: none;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 9px 10px;
    text-align: left;
    font: inherit;
    color: var(--cui-text, var(--dnb-text));
    cursor: pointer;
    transition: border-color 0.14s ease, background 0.14s ease;
  }
  .cui-diy-hook-tile:hover {
    border-color: var(--cui-accent-border, rgba(59, 130, 246, 0.45));
  }
  .cui-diy-tile-ico {
    width: 28px;
    height: 28px;
    border-radius: 8px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: var(--cui-accent-soft, rgba(59, 130, 246, 0.12));
    color: var(--cui-accent-hi, var(--cui-accent, #60a5fa));
    flex-shrink: 0;
  }
  .cui-diy-tile-meta {
    display: flex;
    flex-direction: column;
    min-width: 0;
    flex: 1;
    gap: 1px;
  }
  .cui-diy-tile-title {
    font-size: 12px;
    font-weight: 600;
    color: var(--cui-text, var(--dnb-text));
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-diy-tile-sub {
    font-size: 10.5px;
    color: var(--cui-muted, var(--dnb-text-3));
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-diy-community-card {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px 11px;
  }
  .cui-diy-comm-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    flex-wrap: wrap;
  }
  .cui-diy-comm-title {
    font-size: 12px;
    font-weight: 600;
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-diy-cat-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 5px;
  }
  .dnb-panel.dnb-dock .cui-diy-cat-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .cui-diy-cat-tile {
    appearance: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 8px 4px;
    border-radius: 8px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.2));
    background: transparent;
    color: var(--cui-muted, var(--dnb-text-2));
    font: inherit;
    font-size: 10.5px;
    cursor: pointer;
    transition: border-color 0.14s ease, background 0.14s ease, color 0.14s ease;
  }
  .cui-diy-cat-tile:hover {
    color: var(--cui-text, var(--dnb-text));
    border-color: var(--cui-border-strong, rgba(148, 163, 184, 0.4));
  }
  .cui-diy-cat-tile[data-active="1"] {
    background: var(--cui-accent-soft, rgba(59, 130, 246, 0.14));
    border-color: var(--cui-accent-border, rgba(59, 130, 246, 0.48));
    color: var(--cui-accent-hi, var(--cui-accent, #60a5fa));
    font-weight: 600;
  }
  .cui-diy-comm-actions {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }
  .cui-diy-comm-actions > .dnb-mini-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .cui-diy-quick-strip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    padding: 8px 11px;
  }
  .cui-diy-contracts-summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 11px;
    font-size: 11.5px;
    font-weight: 600;
    color: var(--cui-text, var(--dnb-text));
    cursor: pointer;
    list-style: none;
  }
  .cui-diy-contracts-summary::-webkit-details-marker {
    display: none;
  }
  .cui-diy-contract-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding: 0 11px 10px;
  }
  .cui-diy-contract-chip {
    appearance: none;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 8px;
    border-radius: 7px;
    border: 1px solid color-mix(in srgb, var(--cui-border, rgba(148, 163, 184, 0.2)) 85%, transparent);
    background: var(--cui-panel-2, rgba(127, 127, 127, 0.03));
    color: var(--cui-muted, var(--dnb-text-3));
    font: inherit;
    font-size: 10.5px;
    cursor: pointer;
  }
  .cui-diy-contract-chip:hover {
    border-color: var(--cui-accent-border, rgba(59, 130, 246, 0.45));
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-diy-contract-chip > code {
    font-family: var(--cui-mono, monospace);
    color: var(--cui-accent-hi, var(--cui-accent, #60a5fa));
  }
  .cui-diy-arch-bar {
    display: flex;
    flex-direction: column;
    gap: 7px;
    padding: 9px 11px;
  }
  .cui-diy-arch-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 6px;
  }
  .cui-diy-arch-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }
  .cui-diy-arch-pill {
    appearance: none;
    height: 24px;
    padding: 0 9px;
    border-radius: 999px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.24));
    background: transparent;
    color: var(--cui-muted, var(--dnb-text-2));
    font: inherit;
    font-size: 11px;
    cursor: pointer;
    transition: border-color 0.14s ease, background 0.14s ease, color 0.14s ease;
  }
  .cui-diy-arch-pill:hover {
    color: var(--cui-text, var(--dnb-text));
    border-color: var(--cui-border-strong, rgba(148, 163, 184, 0.42));
  }
  .cui-diy-arch-pill[data-active="1"] {
    background: var(--cui-accent-soft, rgba(59, 130, 246, 0.15));
    border-color: var(--cui-accent-border, rgba(59, 130, 246, 0.45));
    color: var(--cui-accent-hi, var(--cui-accent, #60a5fa));
    font-weight: 600;
  }
  .cui-diy-palette-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .cui-diy-palette-grid > :first-child:nth-last-child(odd) {
    grid-column: 1 / -1;
  }
  .cui-ext-pill[data-tone="official"] {
    background: var(--cui-amber-soft, rgba(245, 158, 11, 0.16));
    border-color: color-mix(in srgb, var(--cui-amber, #f59e0b) 48%, transparent);
    color: var(--cui-amber, #f59e0b);
    font-weight: 600;
  }
  .cui-diy-pill-row {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }
  .cui-diy-quick-tools {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 7px;
  }
  .cui-diy-palette-card {
    display: flex;
    flex-direction: column;
    gap: 7px;
    height: 100%;
    box-sizing: border-box;
    padding: 8px 9px;
    border-radius: 10px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.22));
    background: var(--cui-well, rgba(127, 127, 127, 0.04));
    transition: border-color 0.14s ease, transform 0.12s ease;
  }
  .cui-diy-palette-card:hover {
    border-color: var(--cui-border-strong, rgba(148, 163, 184, 0.4));
  }
`
