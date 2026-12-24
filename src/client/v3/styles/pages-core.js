/**
 * src/client/v3/styles/pages-core.js — Facade joining modular core & workbench stylesheets.
 */
import { CSS_CUI_CORE_BASE_SLATE_LINEN } from './core/base-slate-linen.js'
import { CSS_CUI_CORE_GLASS_PRISM_TOP } from './core/glass-prism-top.js'
import { CSS_CUI_CORE_PRISM_MISSION_BOTTOM } from './core/prism-mission-bottom.js'
import { CSS_CUI_WB_CORE } from './core/workbench-core.js'
import { CSS_CUI_WB_EXTRA } from './core/workbench-extra.js'
import { CSS_CUI_EXPERT_VISUALS } from './core/expert-visuals.js'

const CSS_CUI_CORE_BENTO_MENU_OVERFLOW = `
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-bento-hero:has(.dnb-more-menu) {
    overflow: visible;
    z-index: 20;
  }
`

const CSS_CUI_ROUTES_SHARED = `
  @keyframes c4-transit {
    from { stroke-dashoffset: 0; }
    to { stroke-dashoffset: -100; }
  }
  .cui-routes [data-flow] { --route: var(--cui-accent); --speed: 1.5s; --pattern: 14 36; }
  .cui-routes [data-flow="working"] { --speed: 1.75s; --pattern: 12 38; }
  .cui-routes [data-flow="review"] { --route: color-mix(in srgb, var(--cui-accent) 52%, var(--cui-red, #ef4444)); --pattern: 16 34; --speed: 1.35s; }
  .cui-routes [data-flow="inquiry"] { --route: var(--cui-amber, #f59e0b); --pattern: 12 38; --speed: 1.25s; }
  .cui-routes [data-flow="dispatch"] { --pattern: 12 18 6 14; --speed: 1.05s; }
  .cui-routes [data-flow="worker"] { --pattern: 8 17; --speed: 1.65s; }
  .cui-routes [data-flow="harness"] { --route: var(--cui-amber, #f59e0b); --pattern: 8 10 8 24; --speed: 1.25s; }
  .cui-routes :is([data-flow="receive"], [data-flow="send"], [data-flow="deliver"]) { --route: var(--cui-green, #10b981); --pattern: 18 32; --speed: 1.15s; }
  .cui-routes { flex: none; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); gap: 3px 8px; margin: 6px 0 10px; }
  .cui-routes button {
    display: grid; align-items: center; grid-template-columns: 3.5em minmax(18px, 1fr) 5em auto;
    text-align: left; gap: 1px 5px; padding: 6px 8px; min-width: 0; cursor: pointer;
    background: var(--cui-well); border: 1px solid transparent; border-radius: 7px;
    color: var(--cui-text); font-size: 12px; line-height: 1.4;
  }
  .cui-routes button:hover, .cui-routes button:focus-visible { border-color: var(--route); }
  .cui-routes button span:last-of-type, .cui-routes button small { color: var(--cui-muted); }
  .cui-routes button small { grid-column: 1 / -1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 11px; }
  .cui-routes svg { width: 100%; max-height: 14px; stroke: var(--cui-muted); fill: none; stroke-width: 1.5; }
  .cui-routes button[data-tone="active"] { background: color-mix(in srgb, var(--route) 9%, var(--cui-card)); }
  .cui-routes button[data-tone="active"] svg { stroke: var(--route); }
  .cui-routes button[data-tone="active"] span:last-of-type { color: var(--cui-text); font-weight: 600; }
  .cui-routes .c4-transit { display: none; pointer-events: none; stroke-linecap: round; }
  .cui-routes [data-flow] .c4-transit { stroke: var(--route); stroke-dasharray: var(--pattern); stroke-width: 2.8; opacity: .92; filter: drop-shadow(0 0 2px var(--route)); }
  @media (prefers-reduced-motion: no-preference) {
    .cui-routes [data-flow] .c4-transit { display: inline; animation: c4-transit var(--speed) linear infinite; }
  }
  @media (prefers-reduced-motion: reduce) {
    .cui-routes [data-flow] .c4-transit { display: none; }
  }
`

export const CSS_CUI_PAGES_CORE = [
  CSS_CUI_CORE_BASE_SLATE_LINEN,
  CSS_CUI_CORE_GLASS_PRISM_TOP,
  CSS_CUI_CORE_BENTO_MENU_OVERFLOW,
  CSS_CUI_CORE_PRISM_MISSION_BOTTOM,
  CSS_CUI_ROUTES_SHARED,
].join('\n')

export const CSS_CUI_WORKBENCH = [
  CSS_CUI_WB_CORE,
  CSS_CUI_WB_EXTRA,
  CSS_CUI_EXPERT_VISUALS,
].join('\n')
