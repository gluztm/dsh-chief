/**
 * src/client/v3/styles/switcher-base.js — V3 Theme Preset Switcher Base UI
 */
export const CSS_CUI_SWITCHER_BASE = `
  /* Blueprint Craft Main Canvas Texture & Topbar Highlight */
  .dnb-panel.cui-v3-host[data-cui-theme="slate"]:not([data-dnb-skin="custom"]):not([data-cui-host-glass="1"]) .cui-main {
    background-color: var(--cui-panel);
    background-image: linear-gradient(155deg, rgba(47, 124, 246, 0.065) 0%, rgba(11, 20, 38, 0.02) 55%, rgba(56, 189, 248, 0.045) 100%), linear-gradient(to right, rgba(110, 164, 245, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(110, 164, 245, 0.045) 1px, transparent 1px);
    background-size: 100% 100%, 120px 120px, 120px 120px;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="slate"]:not([data-dnb-skin="custom"]):not([data-cui-host-glass="1"]) .cui-main {
    background-color: var(--cui-panel);
    background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.30) 0%, rgba(30, 99, 230, 0.025) 56%, rgba(30, 99, 230, 0.06) 100%), linear-gradient(to right, rgba(30, 99, 230, 0.048) 1px, transparent 1px), linear-gradient(to bottom, rgba(30, 99, 230, 0.048) 1px, transparent 1px);
    background-size: 100% 100%, 120px 120px, 120px 120px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .cui-topbar {
    box-shadow: inset 0 -1px 0 color-mix(in srgb, var(--cui-accent) 24%, transparent), var(--cui-bevel);
  }
  .cui-theme-quick {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 4px;
    padding: 3px 4px;
  }
  .cui-theme-quick > :first-child:nth-last-child(odd) {
    grid-column: 1 / -1;
  }
  .cui-seg {
    display: grid;
    grid-template-columns: repeat(var(--cui-seg-cols, 2), minmax(0, 1fr));
    gap: 4px;
    padding: 3px;
    border-radius: var(--cui-card-radius);
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    box-shadow: var(--cui-well-shadow);
  }
  .cui-seg-btn {
    height: 30px;
    min-width: 0;
    padding: 0 9px;
    border-radius: var(--cui-btn-radius);
    border: 1px solid transparent;
    background: transparent;
    color: var(--cui-muted);
    font-family: var(--cui-font-sans);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    transition: background .14s ease, color .14s ease, border-color .14s ease, box-shadow .14s ease, transform .09s ease;
  }
  .cui-seg-btn:hover:not([data-active="1"]) {
    color: var(--cui-text);
    background: color-mix(in srgb, var(--cui-accent) 7%, transparent);
  }
  .cui-seg-btn:active {
    transform: scale(0.975);
  }
  .cui-seg-btn:focus-visible {
    outline: none;
    box-shadow: 0 0 0 2px var(--cui-accent-soft);
  }
  .cui-seg-btn[data-active="1"] {
    background: var(--cui-card);
    border-color: var(--cui-accent-border);
    color: var(--cui-text);
    font-weight: 600;
    box-shadow: var(--cui-bevel);
  }
  .cui-seg-cnt {
    font-family: var(--cui-font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 10px;
    line-height: 1.45;
    padding: 0 5px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--cui-border) 55%, transparent);
    color: var(--cui-muted);
    flex-shrink: 0;
  }
  .cui-seg-btn[data-active="1"] .cui-seg-cnt {
    background: var(--cui-accent-soft);
    color: var(--cui-accent-hi, var(--cui-accent));
  }

`
