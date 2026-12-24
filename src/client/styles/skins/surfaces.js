/**
 * src/client/styles/skins/surfaces.js — Opaque Layering Guard, DIY Workshop, Layout Helpers & Calm Rhythm
 */
export const CSS_SKINS_SURFACES = `
  /* ========================================================================
   * 8. Popover & Modal Opaque Layering Guard (Zero Bleed / Crisp Hierarchy)
   * ======================================================================== */

  .dnb-panel[data-dnb-skin] .dnb-menu,
  .dnb-panel[data-dnb-skin] .dnb-perm-pop,
  .dnb-panel[data-dnb-skin] .dnb-more-menu,
  .dnb-panel[data-dnb-skin] .dnb-tactical-pop,
  .dnb-panel[data-dnb-skin] .dnb-modal-card {
    background-color: var(--dnb-popover);
    background-image: none;
    border-color: var(--dnb-border-strong);
  }
  .dnb-panel[data-dnb-skin] .dnb-skin-pop { z-index: 145; background-color: var(--dnb-popover); background-image: none; }
  .dnb-panel[data-dnb-skin] .dnb-menu { z-index: 150; }
  .dnb-panel[data-dnb-skin] .dnb-perm-pop { z-index: 135; border-radius: var(--dnb-radius-card, 14px); }
  .dnb-panel[data-dnb-skin] .dnb-more-menu { z-index: 130; border-radius: var(--dnb-radius-card, 12px); }
  .dnb-panel[data-dnb-skin] .dnb-tactical-pop { z-index: 130; }
  .dnb-panel[data-dnb-skin] .dnb-modal-backdrop { z-index: 200; }
  .dnb-panel[data-dnb-skin] .dnb-perm-card {
    border-radius: calc(var(--dnb-radius-card, 12px) - 2px);
    border-color: var(--dnb-border);
    background: var(--dnb-fill);
  }
  .dnb-panel[data-dnb-skin] .dnb-perm-card[data-active="1"] {
    border-color: var(--dnb-accent);
    background: var(--dnb-accent-soft);
  }
  .dnb-panel[data-dnb-skin] .dnb-perm-card[data-tier="chief"][data-active="1"] {
    border-color: var(--dnb-amber);
    background: var(--dnb-amber-soft);
  }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-menu { background-color: var(--dnb-popover); background-image: none; }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-perm-pop { background-color: var(--dnb-popover); background-image: none; }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-more-menu { background-color: var(--dnb-popover); background-image: none; }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-tactical-pop { background-color: var(--dnb-popover); background-image: none; }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-modal-card { background-color: var(--dnb-popover); background-image: none; }

  /* ========================================================================
   * 9. Custom DIY Theme Workshop Modal (.dnb-diy-modal)
   * ======================================================================== */

  .dnb-diy-modal {
    width: min(100%, 720px);
    max-width: min(760px, calc(100% - 24px));
    gap: 11px;
  }
  .dnb-diy-tabs {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 5px;
    padding: 4px;
    border-radius: calc(var(--dnb-radius-card, 12px) - 2px);
    background: var(--dnb-surface-sub);
    border: 1px solid var(--dnb-border);
  }
  .dnb-diy-tab {
    border: 1px solid transparent;
    background: transparent;
    color: var(--dnb-text-2);
    border-radius: calc(var(--dnb-radius-card, 12px) - 5px);
    padding: 7px 10px;
    font: inherit;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
  }
  .dnb-diy-tab:hover {
    color: var(--dnb-text);
  }
  .dnb-diy-tab[data-active="1"] {
    background: var(--dnb-card);
    border-color: var(--dnb-border-strong);
    color: var(--dnb-accent);
    font-weight: 600;
  }
  .dnb-diy-dropzone {
    border: 1.5px dashed var(--dnb-border-strong);
    border-radius: var(--dnb-radius-card, 12px);
    background: var(--dnb-surface-sub);
    padding: 12px;
    display: flex;
    align-items: center;
    gap: 12px;
    cursor: pointer;
    transition: border-color 0.15s ease, background 0.15s ease;
  }
  .dnb-diy-dropzone:hover,
  .dnb-diy-dropzone[data-over="1"] {
    border-color: var(--dnb-accent);
    background: var(--dnb-accent-soft);
  }
  .dnb-diy-thumb {
    width: 56px;
    height: 56px;
    border-radius: 10px;
    object-fit: cover;
    border: 1px solid var(--dnb-border-strong);
    flex-shrink: 0;
  }
  .dnb-diy-swatch-row {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }
  .dnb-diy-swatch-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 8px 4px 5px;
    border-radius: 999px;
    border: 1px solid var(--dnb-border);
    background: var(--dnb-fill);
    color: var(--dnb-text-2);
    font: inherit;
    font-size: 11px;
    cursor: pointer;
    transition: border-color 0.14s ease, transform 0.12s ease;
  }
  .dnb-diy-swatch-chip:hover {
    border-color: var(--dnb-accent);
    transform: translateY(-1px);
  }
  .dnb-diy-swatch-dot {
    width: 13px;
    height: 13px;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, 0.25);
    flex-shrink: 0;
  }
  .dnb-diy-color-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(118px, 1fr));
    gap: 6px;
  }
  .dnb-diy-slot-btn {
    border: 1px solid var(--dnb-border);
    background: var(--dnb-surface-sub);
    border-radius: 10px;
    padding: 6px 8px;
    min-width: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    cursor: pointer;
    font: inherit;
    color: var(--dnb-text-2);
    font-size: 11px;
    white-space: nowrap;
    transition: border-color 0.14s ease, background 0.14s ease;
  }
  .dnb-diy-slot-btn > span {
    white-space: nowrap;
  }
  .dnb-diy-slot-btn[data-active="1"] {
    border-color: var(--dnb-accent);
    background: var(--dnb-accent-soft);
    color: var(--dnb-text);
  }
  .dnb-diy-color-input {
    width: 22px;
    height: 22px;
    padding: 0;
    border: none;
    border-radius: 6px;
    background: transparent;
    cursor: pointer;
    flex-shrink: 0;
  }
  .dnb-diy-prompt-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }
  .dnb-diy-chip {
    border: 1px solid var(--dnb-border);
    background: var(--dnb-fill);
    color: var(--dnb-text-2);
    border-radius: 999px;
    padding: 3px 9px;
    font: inherit;
    font-size: 11px;
    cursor: pointer;
    transition: border-color 0.14s ease, color 0.14s ease, background 0.14s ease;
  }
  .dnb-diy-chip:hover {
    border-color: var(--dnb-accent);
    color: var(--dnb-accent);
    background: var(--dnb-accent-soft);
  }
  .dnb-diy-preview {
    position: relative;
    overflow: hidden;
    isolation: isolate;
    border: 1px solid var(--dnb-border-strong);
    background-color: var(--dnb-skin-bg);
    background-image: var(--dnb-skin-ambient, none);
    border-radius: var(--dnb-radius-card, 14px);
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .dnb-diy-preview-card {
    background: var(--dnb-card);
    border: 1px solid var(--dnb-border);
    border-radius: calc(var(--dnb-radius-card, 14px) - 3px);
    padding: 8px 10px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .dnb-diy-bg-box {
    display: flex;
    flex-direction: column;
    gap: 7px;
    padding: 8px 10px;
    border-radius: 10px;
    background: var(--dnb-surface-sub);
    border: 1px solid var(--dnb-border);
  }
  .dnb-diy-slider-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  @media (max-width: 380px) {
    .dnb-diy-slider-grid { grid-template-columns: 1fr; }
  }
  .dnb-panel.dnb-dock .dnb-diy-slider-grid {
    grid-template-columns: 1fr;
  }
  .dnb-diy-slider-row {
    display: flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
  }
  .dnb-diy-range {
    flex: 1 1 auto;
    min-width: 0;
    accent-color: var(--dnb-accent);
    cursor: pointer;
  }

  /* ========================================================================
   * 10. Global Dual Navigation Layout (Top Classic Tabs vs Left Minimalist Studio Rail)
   * ======================================================================== */

  .dnb-workspace-host {
    container-type: inline-size;
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .dnb-workspace-shell {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .dnb-workspace-rail {
    display: none;
  }
  @container (min-width: 680px) {
    .dnb-workspace-host[data-layout="sidebar"] > .dnb-seg-wrap {
      display: none;
    }
    .dnb-workspace-host[data-layout="sidebar"] > .dnb-workspace-shell {
      display: grid;
      grid-template-columns: 168px minmax(0, 1fr);
      gap: 0;
      padding: 6px 10px 0;
    }
    .dnb-workspace-host[data-layout="sidebar"] > .dnb-workspace-shell > .dnb-workspace-rail {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 12px;
      padding: 10px 8px;
      border-radius: var(--dnb-radius-card, 14px);
      border: 1px solid var(--dnb-border);
      background: var(--dnb-card);
      box-shadow: var(--dnb-skin-shadow);
      overflow: visible;
      position: relative;
      z-index: 40;
    }
    .dnb-workspace-host[data-layout="sidebar"] > .dnb-workspace-shell > .dnb-body {
      padding: 0 4px 14px 12px;
      height: 100%;
      width: 100%;
      min-width: 0;
      box-sizing: border-box;
    }
    .dnb-panel.dnb-main .dnb-workspace-host[data-layout="sidebar"] > .dnb-workspace-shell > .dnb-body > .dnb-view {
      max-width: none;
      width: 100%;
      margin-left: 0;
      margin-right: 0;
      box-sizing: border-box;
    }
    /* Hide duplicate horizontal sub-tab bars in left-rail studio mode */
    .dnb-workspace-host[data-layout="sidebar"] .dnb-vault-seg {
      display: none;
    }
    /* Single-card view when clicking left-rail sub-tabs */
    .dnb-workspace-host[data-layout="sidebar"][data-rail-sub="chief:digest"] [data-dnb-section="chief-chat"] { display: none; }
    .dnb-workspace-host[data-layout="sidebar"][data-rail-sub="chief:chat"] [data-dnb-section="chief-digest"] { display: none; }
    .dnb-workspace-host[data-layout="sidebar"][data-rail-sub="tasks:plan"] [data-dnb-section="tasks-handoff"] { display: none; }
    .dnb-workspace-host[data-layout="sidebar"][data-rail-sub="tasks:board"] [data-dnb-section="tasks-plan"],
    .dnb-workspace-host[data-layout="sidebar"][data-rail-sub="tasks:board"] [data-dnb-section="tasks-handoff"] { display: none; }
    .dnb-workspace-host[data-layout="sidebar"][data-rail-sub="tasks:handoff"] [data-dnb-section="tasks-plan"],
    .dnb-workspace-host[data-layout="sidebar"][data-rail-sub="tasks:handoff"] [data-dnb-section="tasks-board"] { display: none; }
    .dnb-workspace-host[data-layout="sidebar"][data-rail-sub="peers:net"] [data-dnb-section="peers-mail"] { display: none; }
    .dnb-workspace-host[data-layout="sidebar"][data-rail-sub="peers:mail"] [data-dnb-section="peers-net"] { display: none; }
    .dnb-workspace-host[data-layout="sidebar"][data-rail-sub="boundaries:walls"] [data-dnb-section="bound-rules"],
    .dnb-workspace-host[data-layout="sidebar"][data-rail-sub="boundaries:walls"] [data-dnb-section="bound-env"] { display: none; }
    .dnb-workspace-host[data-layout="sidebar"][data-rail-sub="boundaries:rules"] [data-dnb-section="bound-walls"],
    .dnb-workspace-host[data-layout="sidebar"][data-rail-sub="boundaries:rules"] [data-dnb-section="bound-env"] { display: none; }
    .dnb-workspace-host[data-layout="sidebar"][data-rail-sub="boundaries:rules"] [data-dnb-section="bound-rules"] .dnb-bound-sec-head { margin-top: 0 !important; }
    .dnb-workspace-host[data-layout="sidebar"][data-rail-sub="boundaries:env"] [data-dnb-section="bound-walls"],
    .dnb-workspace-host[data-layout="sidebar"][data-rail-sub="boundaries:env"] [data-dnb-section="bound-rules"] { display: none; }
  }
  .dnb-head-rail-moved {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    flex-shrink: 0;
  }
  @container dnb-head (min-width: 680px) {
    .dnb-panel[data-dnb-nav-layout="sidebar"] .dnb-head-rail-moved {
      display: none;
    }
  }
  .dnb-skin-pop.dnb-skin-pop-rail {
    top: auto;
    bottom: 0;
    left: calc(100% + 8px);
    z-index: 160;
  }

  /* Dedicated DIY Theme Embedded Panels */
  .dnb-theme-diy-embedded {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .dnb-theme-community-box {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px 10px;
    border-radius: var(--dnb-radius-card, 12px);
    border: 1px solid var(--dnb-border);
    background: var(--dnb-fill);
  }
  .dnb-theme-json-box {
    padding: 8px 10px;
    border-radius: var(--dnb-radius-md, 10px);
    border: 1px dashed var(--dnb-border-strong, var(--dnb-border));
    background: var(--dnb-fill);
  }

  /* ========================================================================
   * 3. 纸墨静室 Global Calm Rhythm & Borderless Whitespace Polish
   * ======================================================================== */
  .dnb-panel[data-dnb-skin="glass"] {
    font-size: 13px;
    line-height: 1.6;
  }
  .dnb-panel[data-dnb-skin="glass"] .dnb-head {
    border-bottom: none;
    background: transparent;
    flex-wrap: nowrap;
    padding: 12px 16px 8px;
  }
  .dnb-panel[data-dnb-skin="glass"] .dnb-body {
    padding: 4px 16px 18px;
  }
  .dnb-panel[data-dnb-skin="glass"] .dnb-session-optin-wrap {
    padding: 0 16px 6px;
  }
  .dnb-panel[data-dnb-skin="glass"] .dnb-session-optin-banner {
    background: transparent;
    border: none;
    padding: 4px 2px;
    box-shadow: none;
  }
  .dnb-panel[data-dnb-skin="glass"] .dnb-acc-card,
  .dnb-panel[data-dnb-skin="glass"] .dnb-group,
  .dnb-panel[data-dnb-skin="glass"] .dnb-section {
    border-color: transparent;
    box-shadow: none;
    background: var(--dnb-card);
    border-radius: 8px;
  }
  .dnb-panel[data-dnb-skin="glass"] .dnb-acc-card[data-tone] {
    border-left-width: 0 !important;
    background: var(--dnb-card) !important;
  }
  .dnb-panel[data-dnb-skin="glass"] .dnb-composer-slim {
    border-top: 1px solid var(--dnb-border);
    background: transparent;
    padding: 8px 16px 11px;
  }
  .dnb-panel[data-dnb-skin="glass"] .dnb-composer-slim-btn {
    border: none;
    border-radius: 8px;
    background: var(--dnb-card);
    height: 32px;
    font-size: 12.5px;
    color: var(--dnb-text-3);
  }
  .dnb-panel[data-dnb-skin="glass"] .dnb-composer-slim-btn:hover {
    background: var(--dnb-card-hover);
    color: var(--dnb-text);
  }
`
