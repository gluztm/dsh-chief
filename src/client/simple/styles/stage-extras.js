// @ts-check
export const C4_STYLE_STAGE_EXTRAS = `.c4-root .c4-head:has(.c4-menu) { z-index: 100; }
.c4-root:has(.c4-welcome-tiers) .c4-head .c4-autonomy { display: none; }
.c4-root details.c4-live-feed-list { display: block; }
.c4-root .c4-live-feed-list summary { cursor: pointer; color: var(--c4-muted); font-size: 12px; padding: 4px 0; }
.c4-root .c4-live-action-btn[aria-expanded="true"] { background: var(--c4-soft); color: var(--c4-accent); }
.c4-root .c4-live-action-btn[aria-expanded="true"] svg { transform: rotate(90deg); }
.c4-root .c4-tools { display: flex; gap: 4px; align-items: center; }
.c4-root .c4-tool-label { font-size: 13px; color: var(--c4-text); }
.c4-root .c4-head button[data-caption] { padding: 6px 10px; border-radius: 8px; }
.c4-root .c4-head .c4-tools > button[aria-expanded="true"] { color: var(--c4-accent); background: var(--c4-soft); }
.c4-root .c4-head .c4-menu {
  box-sizing: border-box; width: min(284px,calc(100% - 20px)); right: 10px;
  max-height: min(72vh,580px); padding: 7px; border-radius: 14px;
  box-shadow: 0 12px 36px var(--c4-depth),0 2px 6px var(--c4-depth);
  background: linear-gradient(var(--c4-surface-elev),var(--c4-surface-elev)),linear-gradient(var(--c4-bg),var(--c4-bg)),Canvas;
}
.c4-root .c4-head .c4-menu[data-settings="true"] { width: min(354px,calc(100% - 20px)); }
.c4-root .c4-menu button { border-radius: 7px; min-height: 36px; }
.c4-root .c4-menu .c4-settings-back { font-size: 15px; font-weight: 600; }
.c4-root .c4-menu .c4-settings-back svg { transform: rotate(180deg); }
.c4-root .c4-menu .c4-theme-current { margin-left: auto; color: var(--c4-muted); font-size: 12px; }
.c4-root .c4-menu [data-menu-item="themes"][aria-expanded="true"] svg:last-child { transform: rotate(90deg); }
.c4-root .c4-menu [data-menu-item="reset-chat"] { color: var(--c4-danger); }
.c4-root .c4-menu-prefs { gap: 12px; padding: 10px; }
.c4-root .c4-menu-prefs hr { border: 0; border-top: 1px solid var(--c4-edge); margin: 0; }
.c4-root .c4-menu-pref-row { color: var(--c4-text); font-size: 13px; flex-wrap: wrap; }
.c4-root .c4-pref-title { font-size: 12px; font-weight: 600; color: var(--c4-muted); }
.c4-root .c4-menu-name-input { height: 32px; }
.c4-root .c4-menu .c4-menu-mini-btn { min-height: 30px; font-size: 12px; border-radius: 7px; }
.c4-root .c4-menu .c4-menu-seg button { min-height: 26px; font-size: 12px; }
.c4-root .c4-menu button[aria-pressed="true"] { color: var(--c4-accent); background: var(--c4-soft); border-color: var(--c4-accent-edge); }
.c4-root .c4-menu [data-c4-safety-toggle][aria-pressed="false"] { color: var(--c4-danger); background: var(--c4-danger-soft); }
.c4-root .c4-command-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.c4-root .c4-command-row .c4-collab-ribbon { margin-inline-end: auto; }
.c4-root :is(.c4-jump,.c4-jump-latest) {
  display: inline-flex; align-items: center; justify-content: center; gap: 5px; cursor: pointer;
  border-radius: 8px; background: var(--c4-soft); color: var(--c4-accent);
  font: inherit; font-size: 12px; min-height: 30px; padding: 4px 10px; border: 1px solid var(--c4-accent-edge);
}
.c4-root :is(.c4-jump,.c4-jump-latest) svg { transform: rotate(90deg); }
.c4-root .c4-stage-links .c4-jump[data-c4-open-lead="1"] {
  background: var(--c4-surface);
  border-color: var(--c4-edge-strong);
  color: var(--c4-text);
}
.c4-root .c4-stage-links .c4-jump[data-c4-open-lead="1"]:hover {
  background: var(--c4-surface-hover);
  border-color: var(--c4-accent-edge);
}
.c4-root .c4-stage-links {
  display: flex; align-items: center; flex-wrap: wrap; gap: 6px; flex: none; max-width: 100%;
}
.c4-root .c4-process { min-width: 0; }
.c4-root .c4-process > summary {
  padding: 7px 2px; color: var(--c4-muted); font-size: 12px; cursor: pointer;
}
.c4-root .c4-process-count { margin-inline-start: 12px; font-variant-numeric: tabular-nums; color: var(--c4-text); }
.c4-root .c4-process-toggle { float: right; color: var(--c4-accent); }
.c4-root .c4-process[open] .c4-process-count,
.c4-root .c4-process[open] .c4-process-toggle > :first-child,
.c4-root .c4-process:not([open]) .c4-process-toggle > :last-child { display: none; }
.c4-root .c4-process > summary:hover { color: var(--c4-text); }
.c4-root :is(.c4-process > summary,.c4-native-summary):focus-visible {
  outline: 2px solid var(--c4-accent); outline-offset: -2px;
}
.c4-root .c4-native-summary > span:last-child { font-size: 14px; font-weight: 400; line-height: 1.7; }
.c4-root .c4-native-summary {
  width: 100%; text-align: left; display: grid; gap: 6px; padding: 12px;
  border: 1px solid var(--c4-edge); border-radius: var(--c4-radius-card);
  color: var(--c4-text); background: var(--c4-surface); font: inherit;
  cursor: pointer; overflow-wrap: anywhere; line-height: 1.6;
}
.c4-root .c4-native-summary:hover { border-color: var(--c4-accent-edge); }
.c4-root .c4-native-summary > span:first-child {
  display: flex; align-items: center; justify-content: space-between;
  color: var(--c4-accent); font-size: 12px; font-weight: 500;
}
.c4-root .c4-jump.is-decision { color: var(--c4-text); background: var(--c4-warn-soft); border-color: var(--c4-warn); }
.c4-root .c4-jump-latest { align-self: center; flex: none; }
.c4-root .c4-decision-anchor { min-width: 0; overflow: auto; max-height: 36vh; flex: none; }
.c4-root :is(.c4-decision-anchor,.c4-deliver-deck):focus { outline: 2px solid var(--c4-accent); outline-offset: -2px; border-radius: 10px; }
.c4-root[data-c4-page="1"] .c4-deliver-deck[data-has-files="0"] { flex: none; min-height: 0; }
.c4-root[data-c4-page="1"] .c4-deliver-empty { padding: 12px; flex-direction: row; border-radius: 10px; }
.c4-root .c4-deliver-row { flex-wrap: wrap; row-gap: 6px; }
.c4-root .c4-deliver-row .c4-deliver-menu {
  overscroll-behavior: contain;
}
.c4-root .c4-deliver-menu button { flex: none; }
.c4-root .c4-deliver-open-btn { gap: 6px; font-size: 12px; }
.c4-root .c4-deliver-split button { min-height: 32px; min-width: 32px; }
.c4-root .c4-deliver-caret-btn[aria-expanded="true"] { background: var(--c4-soft); }
.c4-root .c4-deliver-caret-btn[aria-expanded="true"] .c4-deliver-caret-glyph { transform: rotate(-90deg); }
.c4-root :is(.c4-live-action-btn,.c4-live-nudge-chip,.c4-collab-chip) { min-height: 30px; }
.c4-root .c4-head button:focus-visible,.c4-root .c4-flow :is(button,a):focus-visible { outline: 2px solid var(--c4-accent); outline-offset: -2px; }
@container (max-width: 760px) {
  .c4-root .c4-tool-label { display: none; }
  .c4-root .c4-head button[data-caption] { padding: 4px; }
}
@container (max-width: 540px) {
  .c4-root .c4-head .c4-head-library,.c4-root .c4-head .c4-head-collab,.c4-root .c4-head-mark { display: none; }
  .c4-root .c4-head { flex-wrap: wrap; gap: 4px; }
  .c4-root .c4-head-brand { min-width: 110px; }
  .c4-root .c4-head .c4-autonomy { order: 2; flex-basis: 100%; box-sizing: border-box; }
  .c4-root .c4-head .c4-autonomy button { flex: 1; min-height: 28px; }
  .c4-root .c4-head > button,.c4-root .c4-tools > button { min-width: 32px; min-height: 32px; }
  .c4-root .c4-menu button { min-height: 36px; }
  .c4-root .c4-deliver-open-btn svg { display: none; }
  .c4-root .c4-live-feed-list { max-height: 68px; overflow: auto; }
}
@media (prefers-reduced-motion: reduce) {
  .c4-root,
  .c4-root * {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
  .c4-root .c4-progress-fill[data-indeterminate="1"] {
    transform: translateX(0) scaleX(0.38);
    opacity: 0.72;
  }
}
.c4-root {
  --c4-ease: cubic-bezier(0.22, 1, 0.36, 1);
  --c4-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
  --c4-arrival: 380ms;
  --c4-shine: linear-gradient(108deg, transparent 36%, var(--c4-wash) 48%, var(--c4-soft) 52%, transparent 65%);
}
.c4-root[data-c4-page="1"] .c4-page-chat .c4-feed :is(.cui-simple-qa-q,.cui-simple-qa-a-body) {
  box-sizing: border-box;
  max-inline-size: min(100%, 76ch);
  overflow-wrap: anywhere;
}
@container (min-width: 1120px) {
  .c4-root[data-c4-page="1"] .c4-page-grid {
    grid-template-columns: minmax(360px, var(--c4-split-left, 48%)) 10px minmax(420px, 1fr);
    column-gap: clamp(8px, 1.2cqw, 18px);
  }
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme] .c4-page-grid {
  padding-block: clamp(4px, 1.8vh, 26px);
  box-sizing: border-box;
  & .c4-page-chat, & .c4-page-stage {
    box-sizing: border-box;
    border: none;
    background: transparent;
    padding: 4px 8px;
    box-shadow: none;
  }
  & .c4-page-stage {
    height: fit-content;
    max-height: 100%;
    padding: clamp(14px, 1.45cqw, 26px);
    background: linear-gradient(180deg, color-mix(in srgb, var(--c4-accent) 7%, var(--c4-surface)) 0%, var(--c4-surface) 24%, color-mix(in srgb, var(--c4-well) 58%, var(--c4-surface)) 100%);
    border: 1px solid color-mix(in srgb, var(--c4-accent) 24%, var(--c4-edge-strong));
    border-radius: var(--c4-radius-card);
    gap: 16px;
  }
  & .c4-stage-head { flex-direction: row; align-items: center; justify-content: space-between; }
  & .c4-stage-head-copy { min-width: 0; flex-wrap: wrap; gap: 4px 14px; }
  & .c4-stage-head-copy h2 { font-size: 16px; font-weight: 500; }
  & .c4-stage-head-copy p { margin: 0; line-height: 1.6; }
  & .c4-stage-head-copy p[data-alert="false"] { color: var(--c4-muted); }
  & .c4-stage-head-copy p[data-alert="true"] { color: var(--c4-warn); }
  & .c4-prism-bar { display: inline-grid; grid-template-columns: 1fr; grid-template-rows: repeat(4, 1fr); width: 4px; height: 14px; margin: 0 8px 0 0; gap: 1px; vertical-align: -2px; }
  & .c4-stage-card {
    padding: 0;
    background: none;
    border: none;
    outline: none;
    box-shadow: none;
    gap: 14px;
  }
  & .c4-stage-card::before { content: none; }
  & .c4-pipeline-rail[data-state="done"] { opacity: .32; }
  & .c4-stage-card .c4-pipeline-label { font-size: 12px; font-weight: 500; }
  & .c4-topo { padding: 34px 8px 12px; border-color: transparent; }
  & .c4-map-caption {
    position: absolute;
    inset: 9px auto auto 12px;
    font-size: 12px;
    color: var(--c4-muted);
  }
  & .c4-map-tools { position: absolute; inset: 4px 6px auto auto; display: inline-flex; align-items: center; gap: 4px; z-index: 2; }
  & .c4-map-size { position: static; border: none; background: transparent; }
  & .c4-topo-toggle { padding: 2px 7px; border-radius: 999px; border: 1px solid var(--c4-edge); background: var(--c4-surface); color: var(--c4-muted); font-size: 11px; line-height: 1.3; cursor: pointer; }
  & .c4-topo-toggle:hover { color: var(--c4-text); border-color: var(--c4-accent-edge); background: var(--c4-soft); }
  & .c4-topo-strip { display: flex; flex-wrap: wrap; gap: 6px; padding: 2px 4px 4px; }
  & .c4-topo-chip { display: inline-flex; align-items: center; gap: 5px; padding: 4px 9px; border-radius: 999px; border: 1px solid var(--c4-edge); background: var(--c4-surface); color: var(--c4-text); font-size: 11.5px; cursor: pointer; }
  & .c4-topo-chip:hover { border-color: var(--c4-accent-edge); background: var(--c4-soft); }
  & .c4-topo-chip-k { color: var(--c4-muted); }
  & .c4-topo-chip-v { font-weight: 500; }
  & .c4-topo-chip[data-tone="ok"] .c4-topo-chip-v { color: var(--c4-ok); }
  & .c4-topo-chip[data-tone="warn"] .c4-topo-chip-v { color: var(--c4-warn); }
  & .c4-topo-chip[data-tone="active"] .c4-topo-chip-v { color: var(--c4-accent); }
  & .c4-topo > .c4-topo-svg { max-width: 458px; max-height: 188px; margin: auto; }
  & .c4-cta-pill { display: inline-flex; align-items: center; margin-left: 8px; padding: 1px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; vertical-align: middle; border: 1px solid var(--c4-edge); background: var(--c4-well); color: var(--c4-muted); }
  & .c4-cta-pill[data-tone="warn"] { border-color: var(--c4-warn); background: var(--c4-warn-soft); color: var(--c4-warn); }
  & .c4-cta-pill[data-tone="active"] { border-color: var(--c4-accent-edge); background: var(--c4-soft); color: var(--c4-accent); }
  & .c4-cta-pill[data-tone="ok"] { border-color: var(--c4-ok); background: var(--c4-ok-soft); color: var(--c4-ok); }
  & .c4-freshness { color: var(--c4-muted); font-size: 11.5px; font-weight: 400; white-space: nowrap; }
  & .c4-dur-fold { flex: 1 0 100%; width: 100%; grid-column: 1 / -1; min-width: 0; }
  & .c4-dur-fold-sum { cursor: pointer; font-size: 11.5px; color: var(--c4-muted); user-select: none; padding: 2px 0; list-style: none; }
  & .c4-dur-fold-sum::before { content: "▸ "; display: inline-block; transition: transform .15s ease; }
  & .c4-dur-fold[open] > .c4-dur-fold-sum::before { transform: rotate(90deg); }
  & .c4-dur-fold-sum:hover { color: var(--c4-text); }
  & .c4-stat-chip { background: none; border: none; box-shadow: none; padding: 2px; }
  & .c4-stat-v { font-size: 15px; font-weight: 500; }
  & .c4-stat-v[data-wip="1"] { font-size: 12px; font-weight: 500; color: var(--c4-muted); }
  & .c4-metrics-stats:not(:has(> :nth-child(3))) { grid-template-columns: 1.5fr 1fr; }
  & .c4-dur-track { height: 6px; }
  & .c4-deliver-card {
    padding: 12px;
    border-radius: var(--c4-radius-card);
    border: 1px solid color-mix(in srgb, var(--c4-accent) 18%, var(--c4-edge));
    background: color-mix(in srgb, var(--c4-accent) 3%, var(--c4-surface));
  }
  & .c4-deliver-row[data-kind="web"] {
    border-inline-start: 3px solid var(--c4-accent);
    background: color-mix(in srgb, var(--c4-accent) 10%, var(--c4-well));
  }
  & .c4-deliver-row[data-kind="web"] .c4-deliver-ico {
    background: color-mix(in srgb, var(--c4-accent) 18%, var(--c4-surface));
    color: var(--c4-accent);
    border-color: var(--c4-accent-edge);
  }
  & .c4-deliver-row[data-kind="image"] {
    border-inline-start: 2px solid color-mix(in srgb, var(--c4-ok) 58%, transparent);
  }
  & .c4-deliver-row[data-kind="image"] .c4-deliver-ico {
    background: var(--c4-ok-soft);
    color: var(--c4-ok);
    border-color: color-mix(in srgb, var(--c4-ok) 40%, transparent);
  }
  & .c4-deliver-row[data-kind="code"],
  & .c4-deliver-row[data-kind="doc"] {
    border-inline-start: 2px solid color-mix(in srgb, var(--c4-warn) 58%, transparent);
  }
  & .c4-deliver-row[data-kind="code"] .c4-deliver-ico,
  & .c4-deliver-row[data-kind="doc"] .c4-deliver-ico {
    background: var(--c4-warn-soft);
    color: var(--c4-warn);
    border-color: color-mix(in srgb, var(--c4-warn) 40%, transparent);
  }
  & .c4-deliver-row:hover {
    border-color: color-mix(in srgb, var(--c4-accent) 38%, var(--c4-edge-strong));
  }
  & .c4-status[data-tone="active"] { padding: 0; border: none; background: none; }
  & .c4-dur-row:is(:hover,:focus-visible) .c4-dur-label { white-space: normal; overflow-wrap: anywhere; }
  & .c4-live-feed:empty { display: none; }
  & .c4-live-feed-list { max-height: none; }
  & .c4-live-feed-list summary { width: fit-content; }
  & .c4-live-feed-list summary:is(:hover,:focus-visible) { color: var(--c4-accent); }
  & .c4-live-feed-row { padding-block: 3px; font-size: 12px; }
  & .c4-deliver-deck[data-has-files="0"] { flex: none; min-height: 0; }
  @media (max-height: 840px) {
    padding-block: 0;
    & .c4-page-stage { gap: 10px; padding: 12px; }
    & .c4-stage-card { gap: 8px; }
    & .c4-instruments { gap: 6px; }
    & .c4-topo { padding-block: 30px 4px; }
    & .c4-topo > .c4-topo-svg { max-height: 204px; }
    & .c4-live-feed { padding-top: 2px; }
    & .c4-metrics-ring-wrap, & .c4-metrics-ring { width: 46px; height: 46px; }
  }
  & .c4-deliver-empty { padding: 6px; min-height: 0; border: none; background: none; font-size: 12px; }
}
@media (max-height: 840px) {
  @container (1120px <= width < 1550px) {
    .c4-root[data-c4-page="1"] .c4-page-grid {
      grid-template-columns: minmax(360px, var(--c4-split-left, 48%)) 10px minmax(420px, 1fr);
      column-gap: 10px;
    }
  }
}
@container stage (min-width: 504px) {
  .c4-root .c4-instruments {
    grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr);
    gap: clamp(16px, 3cqw, 30px);
  }
  .c4-root .c4-stage-card .c4-metrics { min-width: 0; gap: 12px; }
  .c4-root .c4-stage-card .c4-metrics-stats { min-width: 0; flex: 1; }
  .c4-root .c4-stage-card .c4-stat-chip { flex-direction: column; gap: 2px; }
  .c4-root .c4-stage-card .c4-dur-bars { grid-template-columns: minmax(0,1fr); gap: 4px; }
  .c4-root .c4-stage-card .c4-dur-row { min-height: 24px; grid-template-columns: minmax(0,40%) minmax(96px,1fr) max-content; }
}
@container (max-width: 879px) {
  .dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme] .c4-page-grid .c4-page-stage { max-height: none; }
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"] {
  background-image: var(--c4-sky, none);
  background-size: var(--c4-scale, auto);
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"] :is(.cui-stage,.c4-flow-page) { background: transparent; }
.c4-root[data-cui-theme="slate"] {
  --c4-arrival: 240ms;
  --c4-sky: radial-gradient(var(--c4-depth) 1px,transparent 1.2px),
    linear-gradient(var(--c4-depth) 1px,transparent 1px), linear-gradient(90deg,var(--c4-depth) 1px,transparent 1px),
    radial-gradient(ellipse at 75% 28%,var(--c4-soft),transparent 70%);
  --c4-scale: 16px 16px, 96px 96px, 96px 96px, auto;
}
.c4-root[data-cui-theme="slate"] .c4-topo {
  background-image: linear-gradient(var(--c4-glint),var(--c4-glint)), linear-gradient(var(--c4-glint),var(--c4-glint)),
    radial-gradient(var(--c4-haze) 1px,transparent 1.3px);
  background-size: 14px 1px,1px 14px,14px 14px;
  background-position: 12px 12px, 18.5px 5.5px, center;
  background-repeat: no-repeat,no-repeat,repeat;
  box-shadow: inset 0 2px 5px var(--c4-depth);
}
.c4-root[data-cui-theme="slate"] :is(.c4-stat-v,.c4-dur-time,.c4-metrics-ring-val) { font-family: var(--c4-font-mono); }
.c4-root[data-cui-theme="glass"] {
  --c4-sky: radial-gradient(ellipse at 8% 15%,var(--c4-glint),transparent 48%),
    radial-gradient(ellipse at 92% 86%,var(--c4-ok-soft),transparent 56%),
    linear-gradient(140deg,transparent 32%,var(--c4-wash) 52%,transparent 72%);
  --c4-arrival: 460ms;
}
.c4-root[data-cui-theme="glass"] :is(.c4-page-stage,.c4-page-chat,.c4-stage-card,.dnb-sec-bar) {
  box-shadow: inset 0 1px var(--c4-surface-hover),0 12px 32px var(--c4-depth);
}
.c4-root[data-cui-theme="linen"] {
  --c4-sky: radial-gradient(ellipse at 12% 18%,var(--c4-warn-soft),transparent 64%),
    linear-gradient(98deg,var(--c4-haze),transparent 32%,var(--c4-haze));
  --c4-arrival: 620ms;
  --c4-spring: var(--c4-ease);
}
.dnb-panel[data-cui-claude-font="system"] .cui-root.c4-root[data-cui-theme="linen"] {
  --c4-font-title: system-ui,sans-serif;
  --c4-font-sans: system-ui,sans-serif;
  font-family: var(--c4-font-sans);
}
.c4-root[data-cui-theme="linen"] .c4-stage-head-copy h2::before {
  content: ""; display: inline-block; width: .52em; height: 1.15em; margin-right: .55em;
  vertical-align: -.12em; background: var(--c4-accent); clip-path: polygon(0 0,100% 0,100% 100%,50% 77%,0 100%);
}
.c4-root[data-cui-theme="prism"] {
  --c4-spectrum: linear-gradient(105deg,var(--c4-accent),var(--c4-danger),var(--c4-warn),var(--c4-ok),var(--c4-accent));
  --c4-shine: linear-gradient(106deg,transparent 30%,var(--c4-haze),var(--c4-danger-soft),var(--c4-warn-soft),var(--c4-ok-soft),transparent 70%);
  --c4-sky: radial-gradient(circle at 15px 23px,var(--c4-glint) .8px,transparent 1.2px),
    radial-gradient(circle at 32px 8px,var(--c4-faint) .5px,transparent 1px),
    radial-gradient(ellipse at 4% 74%,var(--c4-haze),transparent 46%),
    radial-gradient(ellipse at 82% 2%,var(--c4-haze),transparent 52%);
  --c4-scale: 67px 83px,107px 91px,auto,auto;
}
.c4-root[data-cui-theme="prism"] .c4-stage-card { position: relative; }
.c4-root[data-cui-theme="prism"] .c4-stage-card::before {
  content: ""; position: absolute; inset: 0 4px auto; height: 2px; background: var(--c4-spectrum); background-size: 200% 100%;
}
.c4-root[data-cui-theme="class"] :is(.c4-stage-card,.c4-topo,.c4-dur-fill,.c4-progress-fill) {
  background-image: none; box-shadow: none;
}
.c4-root[data-cui-theme="class"] .c4-dur-fill { background: var(--c4-accent); }
.c4-root:is([data-cui-theme="linen"],[data-cui-theme="class"]) .c4-link :is(.c4-transit,.c4-transit-core) { filter: none; }
.c4-root .c4-page-chat .c4-feed:focus { outline: none; }
.c4-root .c4-page-chat .c4-feed:focus-visible { outline: 2px solid var(--c4-accent-edge); outline-offset: -2px; border-radius: var(--c4-radius-card); }
.c4-root .c4-lens {
  position: absolute; z-index: 3; inset-block-start: 6px; inset-inline-start: 50%; translate: -50% 0;
  pointer-events: none; width: max-content; max-width: min(290px, 84%); box-sizing: border-box;
  display: grid; gap: 3px; text-align: left; padding: 9px 13px; font-size: 12px; line-height: 1.45;
  color: var(--c4-muted); border: 1px solid var(--c4-accent-edge); border-radius: var(--c4-radius-card);
  background: var(--c4-surface-elev); box-shadow: 0 5px 20px var(--c4-depth);
}
.c4-root .c4-lens strong { color: var(--c4-text); font-weight: 600; }
.c4-root .c4-lens span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.c4-root .c4-lens[data-below="true"] { inset-block: auto 6px; }
.c4-root .c4-lens[data-side="left"] { inset-inline: 8% auto; translate: none; }
.c4-root .c4-lens[data-side="right"] { inset-inline: auto 8%; translate: none; }
.c4-root .c4-lens:is([data-side="right"],[data-side="left"]):not([data-below="true"]) { inset-block-start: 12%; }
.c4-root .c4-map-dialog .c4-lens:not([data-below="true"]) { top: 48px; }
.c4-root .c4-dur-row:is(:hover,:focus-visible) { background: var(--c4-haze); outline-color: var(--c4-accent); }
.c4-root .c4-topo-hub[data-lit="true"] .c4-topo-hub-bg { stroke-width: 2.4; }
.c4-root .c4-star { fill: var(--c4-text); filter: drop-shadow(0 0 3px var(--route,var(--c4-accent))); pointer-events: none; }
.c4-root .c4-orbit { fill: none; stroke-width: 1.7; pointer-events: none; transform-origin: 180px 114px; }
.c4-root .c4-orbit:nth-child(1) { stroke: var(--c4-accent); }
.c4-root .c4-orbit:nth-child(2) { stroke: var(--c4-danger); }
.c4-root .c4-orbit:nth-child(3) { stroke: var(--c4-warn); }
.c4-root .c4-orbit:nth-child(4) { stroke: var(--c4-ok); }
.c4-root .c4-ripple { fill: none; stroke: var(--c4-accent); opacity: 0; pointer-events: none; transform-box: fill-box; transform-origin: center; }
.c4-root .c4-autonomy { display: inline-grid; grid-template-columns: repeat(2,1fr); position: relative; }
.c4-root .c4-autonomy::before {
  content: ""; position: absolute; inset: 2px auto 2px 2px; width: calc(50% - 3px);
  border-radius: inherit;
  background: color-mix(in srgb, var(--c4-accent) 24%, var(--c4-surface-elev));
  border: 1px solid var(--c4-accent-edge);
  pointer-events: none;
}
.c4-root .c4-autonomy[data-away="1"]::before { transform: translateX(calc(100% + 2px)); background: var(--c4-warn); border-color: var(--c4-warn); }
.c4-root .c4-autonomy[data-manual="1"]::before {
  background: color-mix(in srgb, var(--c4-muted) 12%, var(--c4-surface-elev));
  border: 1px dashed var(--c4-edge-strong);
}
.c4-root .c4-autonomy[data-manual="1"] button.c4-autonomy-btn[data-autonomy="collab"] {
  color: var(--c4-muted);
  font-weight: 500;
}
.c4-root .c4-autonomy button.c4-autonomy-btn[aria-checked][data-autonomy] { position: relative; background: transparent; }
.c4-root .c4-autonomy button.c4-autonomy-btn[aria-checked="false"] { opacity: 0.54; }
.c4-root .c4-autonomy button.c4-autonomy-btn[aria-checked="true"] { font-weight: 600; opacity: 1; }
@keyframes c4-rise { from { opacity: 0; transform: translateY(12px); } }
@keyframes c4-wave { from { opacity: .8; transform: scale(.7); } to { opacity: 0; transform: scale(2.3); } }
@keyframes c4-shimmer { from { background-position: 110% center; } to { background-position: -10% center; } }
@keyframes c4-fade { from { opacity: .2; } to { opacity: .85; } }
@keyframes c4-prism-ring { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: no-preference) {
  .c4-root:not([data-motion="still"]) {
    & :is(.cui-simple-qa-card,.c4-deliver-row,.c4-pipeline-step,.c4-dur-row) {
      animation: c4-rise var(--c4-arrival) var(--c4-ease) backwards;
    }
    & :is(.cui-simple-qa-card,.c4-deliver-row,.c4-pipeline-step,.c4-dur-row):nth-child(2) { animation-delay: 45ms; }
    & :is(.cui-simple-qa-card,.c4-deliver-row,.c4-pipeline-step,.c4-dur-row):nth-child(n+3) { animation-delay: 90ms; }
    & .c4-autonomy::before { transition: transform .3s var(--c4-ease),background-color .2s; }
    & :is(.c4-deliver-row,.c4-entry-row,.c4-topo-node,.c4-topo-hub,.c4-live-nudge-chip,.c4-autonomy-btn,.c4-tier-card) {
      transition: transform .24s var(--c4-spring),opacity .2s var(--c4-ease);
    }
    & :is(.c4-topo-node,.c4-topo-hub):is(:hover,:focus-visible) { transform: translateY(-1px); }
    & :is(.c4-live-nudge-chip,.c4-autonomy-btn,.c4-tier-card):active { transform: scale(.97); }
    & .c4-collab-sec[data-focused="1"] { animation: c4-rise var(--c4-arrival) var(--c4-ease); }
    & .c4-live-nudge-chip {
      background-image: linear-gradient(var(--c4-soft),var(--c4-soft)); background-repeat: no-repeat;
      background-size: 0 100%; border-radius: 999px;
      transition: background-size .25s var(--c4-ease), transform .2s var(--c4-spring);
    }
    & .c4-live-nudge-chip:is(:hover,:focus-visible) { background-size: 100% 100%; }
    & .c4-lens { animation: c4-enter .2s var(--c4-ease); }
    & .c4-ripple { animation: c4-wave .6s var(--c4-ease); }
    & .c4-ring-fg { transition: stroke-dashoffset .58s var(--c4-ease); }
    & .c4-dur-fill { transition: width .48s var(--c4-ease); }
    & .c4-dur-row[data-running="true"] .c4-dur-fill {
      background-image: linear-gradient(112deg,transparent 40%,var(--c4-surface) 50%,transparent 60%);
      background-color: var(--c4-accent); background-size: 260% 100%; animation: c4-shimmer var(--c4-tempo) linear infinite;
    }
    &:not([data-cui-theme="class"]) .c4-entry-row:hover { transform: translateY(-2px); }
    &:is([data-cui-theme="glass"],[data-cui-theme="prism"],[data-cui-theme="slate"]) :is(.c4-deliver-row,.c4-entry-row,.dnb-sec-bar,.c4-metrics-ring-wrap) { position: relative; }
    &:is([data-cui-theme="glass"],[data-cui-theme="prism"],[data-cui-theme="slate"]) :is(.c4-deliver-row,.c4-entry-row,.dnb-sec-bar):hover::after {
      content: ""; position: absolute; inset: 0; pointer-events: none; border-radius: inherit;
      background: var(--c4-shine) 0 0 / 300% 100%; animation: c4-shimmer .85s var(--c4-ease) both;
    }
    &:not([data-cui-theme="class"]) :is(.dnb-sec-bar:focus-within,.c4-metrics[data-busy="true"] .c4-metrics-ring-wrap)::before {
      content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
      box-shadow: 0 0 0 2px var(--c4-haze),0 0 14px var(--c4-soft); animation: c4-fade var(--c4-tempo) ease-in-out infinite alternate;
    }
    &:not([data-cui-theme="class"]) .c4-metrics[data-busy="true"] .c4-metrics-ring-wrap::before { border-radius: 50%; }
    &[data-cui-theme="slate"] .c4-topo-pulse { animation: c4-topo-ripple 1.8s ease-out infinite; transform-origin: center; transform-box: fill-box; }
    &[data-cui-theme="slate"] .c4-live-pulse-dot { animation: c4-fade .8s ease-in-out infinite alternate; }
    &[data-cui-theme="prism"] .c4-stage-card::before { animation: c4-shimmer 9s ease-in-out infinite alternate; }
    &[data-cui-theme="prism"] .is-busy .c4-orbit { animation: c4-prism-ring 16s linear infinite; }
    &[data-cui-theme="prism"] .c4-star { animation: c4-fade 1.2s ease-in-out infinite alternate; }
    &[data-cui-theme="prism"] .c4-live-action-btn:hover { background-image: var(--c4-shine); background-size: 300% 100%; animation: c4-shimmer .85s both; }
  }
}
.c4-root[data-motion="still"] *,
.c4-root[data-motion="still"] *::before,.c4-root[data-motion="still"] *::after { animation: none !important; transition: none !important; }
@media (prefers-reduced-motion: reduce) {
  .c4-root *::before,.c4-root *::after { animation: none !important; transition: none !important; }
}

:is(html[data-dnb-theme="light"],html[data-ds-theme-source="light"],html:not([data-ds-theme="dark"]):not([data-ds-theme-source="dark"]):not([data-dnb-theme="dark"]) body:not([data-ds-dark-theme])) .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme] {
  color-scheme: light;
  --paper-ink: var(--c4-text);
  --paper-tint: var(--c4-text);
  &[data-cui-theme="slate"] { --paper-tint: var(--c4-accent); }
  &[data-cui-theme="linen"] { --paper-tint: var(--c4-warn); }
  &[data-cui-theme="glass"] { --paper-tint: var(--c4-ok); }
  &[data-cui-theme="prism"] { --paper-tint: var(--c4-accent-hi); }
  --paper-base: color-mix(in srgb, var(--paper-ink) 9%, Canvas);
  --c4-bg: color-mix(in srgb, var(--paper-tint) 6%, var(--paper-base));
  --c4-surface: color-mix(in srgb, Canvas 38%, var(--c4-bg));
  --c4-surface-elev: color-mix(in srgb, Canvas 52%, var(--c4-bg));
  --c4-header-bg: color-mix(in srgb, var(--c4-bg) 74%, var(--c4-surface));
  --c4-well: color-mix(in srgb, var(--paper-ink) 4%, var(--c4-bg));
  --c4-muted: color-mix(in srgb, var(--c4-text) 74%, var(--c4-bg));
  --c4-faint: color-mix(in srgb, var(--c4-text) 64%, var(--c4-bg));
  --c4-edge: color-mix(in srgb, var(--c4-text) 14%, transparent);
  --c4-edge-strong: color-mix(in srgb, var(--c4-text) 26%, transparent);
  background-color: var(--c4-bg);
  & .dnb-sec-bar { background-color: var(--c4-surface-elev); }
  & .c4-deliver-row { background: var(--c4-bg); }
  & .cui-stage { background-color: transparent; }
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"] .cui-stage > .c4-flow[data-welcome="1"] {
  width: min(100%, 820px);
  max-width: 100%;
  box-sizing: border-box;
  flex: 1 0 auto;
  justify-content: safe center;
  padding-block: 20px clamp(24px, 9vh, 112px);
  gap: clamp(12px, 2.2vh, 24px);
  & .is-page-welcome { width: 100%; padding: 0; }
  & .c4-welcome-tiers { margin-inline: auto; }
  & .is-page-welcome h1 { font-size: clamp(24px, 3cqw, 36px); letter-spacing: .015em; }
  & .is-page-welcome p { max-width: 100%; text-wrap: balance; font-size: 14px; }
  & .c4-horizon {
    width: 100%; height: clamp(66px, 14vh, 124px); display: block; margin: 0 auto 12px;
    color: var(--c4-accent);
    overflow: visible;
    user-select: none;
  }
  & .c4-collab-ribbon .c4-collab-chip:not(:hover):not(:focus-visible) { background: transparent; border-color: transparent; color: var(--c4-muted); }
}
.c4-root .c4-file-actions {
  display: flex;
  align-items: stretch;
  justify-content: center;
  gap: 10px;
  flex-wrap: wrap;
  & button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    background: transparent;
    border: 1px solid var(--c4-edge);
    border-radius: var(--c4-radius-btn);
    font: inherit;
    font-size: 13px;
    color: var(--c4-text);
    cursor: pointer;
    padding: 9px 17px;
    & svg { color: var(--c4-accent); }
    &:is(:hover,:focus-visible) { background: var(--c4-soft); border-color: var(--c4-accent-edge); }
    &:disabled { opacity: .5; cursor: wait; }
  }
}
.c4-root .c4-file-actions {
  margin-top: 8px;
  & button { flex: 1 1 auto; padding: 14px 12px; border-radius: min(var(--c4-radius-card, 10px), 10px); }
  & button[data-primary="1"],
  & button:first-child {
    background-color: color-mix(in srgb, var(--c4-accent) 14%, var(--c4-surface));
    border-color: var(--c4-accent-edge);
    font-weight: 500;
  }
  & button[data-primary="0"] {
    background-color: color-mix(in srgb, var(--c4-well) 62%, var(--c4-surface));
    border-color: var(--c4-edge-strong);
  }
}
@media (prefers-reduced-motion: no-preference) {
  .c4-root:not([data-motion="still"]) .c4-file-actions button:hover { transform: translateY(-2px); }
}
@container (max-width: 879px) {
  .c4-root .c4-file-actions { display: none; }
}
@media (max-height: 520px) {
  .dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"] .cui-stage > .c4-flow[data-welcome="1"] {
    padding-block: 10px;
    gap: 8px;
    & .c4-horizon, & .is-page-welcome > p { display: none; }
    & .is-page-welcome h1 { font-size: 22px; }
    & .c4-welcome-tiers { margin-top: 8px; }
  }
}
@media (max-height: 760px) {
  .c4-root .c4-file-actions button { padding-block: 8px; }
  .c4-root .is-page-welcome .c4-horizon { max-height: 62px; }
}

.c4-root .c4-recall {
  border-top: 1px solid var(--c4-edge);
  padding: 8px 12px;
  border-radius: var(--c4-radius-card);
  background: color-mix(in srgb, var(--c4-well) 62%, var(--c4-surface));
  border: 1px solid var(--c4-edge);
  & h3 { margin: 0 0 10px; font-size: 14px; font-weight: 500; }
  & .c4-recall-fold > summary.c4-recall-sum { cursor: pointer; font-size: 13px; font-weight: 500; color: var(--c4-muted); list-style: none; padding: 2px 0; user-select: none; }
  & .c4-recall-fold > summary.c4-recall-sum::before { content: "▸ "; display: inline-block; transition: transform .15s ease; }
  & .c4-recall-fold[open] > summary.c4-recall-sum { margin-bottom: 8px; color: var(--c4-text); }
  & .c4-recall-fold[open] > summary.c4-recall-sum::before { transform: rotate(90deg); }
  & button {
    display: grid;
    width: 100%;
    grid-template-columns: 6ch minmax(0,1fr) auto;
    align-items: center;
    text-align: start;
    color: var(--c4-text);
    font: inherit;
    font-size: 13px;
    background: transparent;
    border: none;
    border-radius: var(--c4-radius-card);
    gap: 12px;
    padding: 10px 8px;
    cursor: pointer;
    & span:first-child { font: 12px var(--c4-font-mono); color: color-mix(in srgb, var(--c4-accent) 68%, var(--c4-muted)); }
    & span:nth-child(2) { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    & svg { color: var(--c4-muted); transform: rotate(90deg); }
    &:is(:hover,:focus-visible) { background: var(--c4-soft); color: var(--c4-accent); }
  }
}
.c4-root .c4-page-chat .cui-simple-qa-q:focus { outline: 2px solid var(--c4-accent); outline-offset: -2px; }
@container (max-width: 879px) {
  .c4-root .c4-recall { display: none; }
}
@media (max-height: 800px) {
  .c4-root .c4-recall { display: none; }
}

.c4-root .c4-inspect-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 4px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--c4-text);
  font: inherit;
  font-size: 12px;
  line-height: 1.5;
  text-align: left;
  cursor: pointer;
}
.c4-root .c4-inspect-item + .c4-inspect-item {
  border-top: 1px solid var(--c4-edge);
  border-top-left-radius: 0;
  border-top-right-radius: 0;
}
.c4-root .c4-inspect-item:is(:hover,:focus-visible) {
  background: var(--c4-soft);
  color: var(--c4-accent);
  outline: none;
}
.c4-root .c4-inspect-item-text {
  flex: 1 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
}
.c4-root .c4-inspect-item-sub {
  flex: none;
  font-size: 11px;
  color: var(--c4-muted);
}
.c4-root .c4-route-label.is-clickable {
  pointer-events: all;
  cursor: pointer;
}
.c4-root .c4-route-label.is-clickable:hover {
  fill: var(--c4-accent);
}
.c4-root .c4-topo-node[data-selected="1"] rect,
.c4-root .c4-topo-hub[data-selected="1"] .c4-topo-hub-bg {
  stroke: var(--c4-accent);
  stroke-width: 2.2;
}
.c4-root .c4-topo-hub[data-selected="1"] .c4-topo-hub-focus,
.c4-root .c4-topo-node[data-selected="1"] .c4-topo-node-focus {
  opacity: 0.96;
  stroke-width: 2;
}
.c4-root .c4-dur-row[data-clickable="1"] {
  cursor: pointer;
  border-radius: 5px;
  padding: 2px 4px;
  margin-inline: 0;
}
.c4-root .c4-dur-row[data-clickable="1"]:is(:hover,:focus-visible),
.c4-root .c4-dur-row[data-selected="1"] {
  background: var(--c4-soft);
  outline: none;
}
.c4-root .c4-live-feed-row.is-clickable {
  width: 100%;
  border: 0;
  border-radius: 5px;
  padding: 4px 6px;
  background: transparent;
  color: var(--c4-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.c4-root .c4-live-feed-row.is-clickable:is(:hover,:focus-visible) {
  background: var(--c4-soft);
  color: var(--c4-accent);
  outline: none;
}
.c4-root .c4-live-feed-row.is-clickable .c4-live-feed-text {
  flex: 1 1 auto;
  min-width: 0;
}

.c4-root .c4-inspector-backdrop {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  max-width: none;
  max-height: none;
  margin: 0;
  border: none;
  z-index: 60;
  display: grid;
  place-items: center;
  padding: 24px;
  background: color-mix(in srgb, var(--c4-bg) 62%, transparent);
  backdrop-filter: blur(10px);
}
.c4-root .c4-inspector-modal {
  position: relative;
  width: min(860px, 92vw);
  max-width: calc(100% - 24px);
  max-height: min(82vh, 760px);
  display: flex;
  flex-direction: column;
  border: 1px solid var(--c4-edge-strong);
  border-radius: var(--c4-radius-card);
  background: var(--c4-surface-elev);
  color: var(--c4-text);
  box-shadow: 0 24px 64px -16px var(--c4-depth);
  overflow: hidden;
}
.c4-root .c4-inspector-prism {
  width: 100%;
  height: 3px;
  display: flex;
  flex: none;
  margin: 0;
  border-radius: 0;
}
.c4-root .c4-inspector-prism > span {
  flex: 1;
  height: 100%;
}
.c4-root[data-cui-theme="glass"] .c4-inspector-modal {
  box-shadow: inset 0 1px 0 var(--c4-surface), 0 28px 64px -16px var(--c4-depth);
}
.c4-root[data-cui-theme="slate"] .c4-inspector-modal {
  border-radius: 4px;
}
.c4-root[data-cui-theme="linen"] .c4-inspector-modal {
  border-color: var(--c4-accent-edge);
}
.c4-root[data-cui-theme="linen"] :is(.c4-conclusion-text, .c4-flow-node) {
  font-family: var(--c4-font-title);
}
.c4-root .c4-detail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--c4-edge);
  background: var(--c4-surface);
  flex: none;
}
.c4-root .c4-detail-tabs {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  min-width: 0;
}
.c4-root .c4-detail-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 29px;
  padding: 0 11px;
  border: 1px solid transparent;
  border-radius: var(--c4-radius-btn);
  background: transparent;
  color: var(--c4-muted);
  font: inherit;
  font-size: 12.5px;
  font-weight: 400;
  cursor: pointer;
}
.c4-root .c4-detail-tab:hover {
  background: var(--c4-wash);
  color: var(--c4-text);
}
.c4-root .c4-detail-tab[data-active="1"] {
  background: var(--c4-soft);
  border-color: var(--c4-accent-edge);
  color: var(--c4-accent);
  font-weight: 500;
}
.c4-root .c4-detail-tab-cnt {
  padding: 0 6px;
  border-radius: 999px;
  background: var(--c4-wash);
  color: var(--c4-muted);
  font-size: 11px;
}
.c4-root .c4-detail-close {
  flex: none;
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
  border-radius: var(--c4-radius-btn);
  background: transparent;
  color: var(--c4-muted);
  cursor: pointer;
}
.c4-root .c4-detail-close:hover {
  background: var(--c4-wash);
  border-color: var(--c4-edge);
  color: var(--c4-text);
}
.c4-root .c4-detail-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 18px 18px;
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  font-size: 13px;
  line-height: 1.6;
}
.c4-root .c4-flow-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 14px;
  padding: 11px 14px;
  border: 1px solid var(--c4-edge);
  border-radius: var(--c4-radius-card);
  background: linear-gradient(120deg, var(--c4-soft), var(--c4-well));
}
.c4-root .c4-flow-pair {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.c4-root .c4-flow-node {
  padding: 4px 10px;
  border-radius: var(--c4-radius-btn);
  border: 1px solid var(--c4-edge-strong);
  background: var(--c4-surface);
  color: var(--c4-text);
  font-size: 12.5px;
  font-weight: 500;
}
.c4-root .c4-flow-node.is-accent {
  border-color: var(--c4-accent-edge);
  color: var(--c4-accent);
  background: var(--c4-surface-elev);
}
.c4-root .c4-flow-arrow {
  color: var(--c4-accent);
  font-size: 13px;
  font-weight: 500;
}
.c4-root .c4-flow-stats {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.c4-root .c4-flow-kpi {
  display: inline-flex;
  align-items: baseline;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid var(--c4-edge);
  background: var(--c4-surface);
  font-size: 11px;
  color: var(--c4-muted);
}
.c4-root .c4-flow-kpi strong {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--c4-text);
  font-family: var(--c4-font-mono);
}
.c4-root .c4-flow-kpi[data-tone="info"] strong { color: var(--c4-accent); }
.c4-root .c4-flow-kpi[data-tone="ok"] strong { color: var(--c4-ok); }
.c4-root .c4-flow-kpi[data-tone="warn"] strong { color: var(--c4-warn); }
.c4-root .c4-dialog-pair {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.c4-root .c4-dialog-bubble {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 9px 11px;
  border-radius: var(--c4-radius-card);
  border: 1px solid var(--c4-edge);
  background: var(--c4-well);
}
.c4-root .c4-dialog-bubble.is-reply {
  background: var(--c4-surface);
  border-color: var(--c4-accent-edge);
}
.c4-root .c4-dialog-avatar {
  flex: none;
  width: 24px;
  height: 24px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11.5px;
  font-weight: 600;
  background: var(--c4-wash);
  color: var(--c4-text);
  border: 1px solid var(--c4-edge-strong);
}
.c4-root .c4-dialog-avatar[data-tone="info"] {
  background: var(--c4-soft);
  color: var(--c4-accent);
  border-color: var(--c4-accent-edge);
}
.c4-root .c4-dialog-avatar[data-tone="ok"] {
  background: var(--c4-ok-soft);
  color: var(--c4-ok);
  border-color: color-mix(in srgb, var(--c4-ok) 45%, transparent);
}
.c4-root .c4-dialog-avatar[data-tone="warn"] {
  background: color-mix(in srgb, var(--c4-warn) 16%, transparent);
  color: var(--c4-warn);
  border-color: color-mix(in srgb, var(--c4-warn) 45%, transparent);
}
.c4-root .c4-dialog-content {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.c4-root .c4-dialog-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.c4-root .c4-detail-rich {
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--c4-text);
  overflow-wrap: anywhere;
}
.c4-root .c4-detail-rich :is(h1, h2, h3, h4) {
  margin: 6px 0 3px;
  font-size: 13px;
  font-weight: 600;
  color: var(--c4-text);
}
.c4-root .c4-detail-rich p {
  margin: 0 0 4px;
}
.c4-root .c4-detail-rich ul,
.c4-root .c4-detail-rich ol {
  margin: 3px 0 5px;
  padding-inline-start: 18px;
}
.c4-root .c4-detail-rich code {
  padding: 1px 4px;
  border-radius: 4px;
  background: var(--c4-wash);
  font-family: var(--c4-font-mono);
  font-size: 11.5px;
}
.c4-root .c4-timeline {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-inline-start: 14px;
  border-inline-start: 1.5px solid var(--c4-edge-strong);
  margin-inline-start: 5px;
}
.c4-root .c4-timeline-item {
  position: relative;
}
.c4-root .c4-timeline-dot {
  position: absolute;
  inset-inline-start: -19px;
  top: 12px;
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: var(--c4-muted);
  border: 2px solid var(--c4-surface-elev);
}
.c4-root .c4-timeline-dot[data-tone="info"] { background: var(--c4-accent); }
.c4-root .c4-timeline-dot[data-tone="ok"] { background: var(--c4-ok); }
.c4-root .c4-timeline-dot[data-tone="warn"] { background: var(--c4-warn); }
.c4-root .c4-tool-steps {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.c4-root .c4-tool-step {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 9px;
  border-radius: var(--c4-radius-card);
  border: 1px solid var(--c4-edge);
  background: var(--c4-well);
}
.c4-root .c4-tool-step-idx {
  flex: none;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--c4-soft);
  color: var(--c4-accent);
  font-size: 11px;
  font-weight: 600;
  font-family: var(--c4-font-mono);
}
.c4-root .c4-tool-step-txt {
  flex: 1 1 auto;
  min-width: 0;
  font-family: var(--c4-font-mono);
  font-size: 11.5px;
  color: var(--c4-text);
  overflow-wrap: anywhere;
}
.c4-root .c4-conclusion-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  border: 1px solid color-mix(in srgb, var(--c4-ok) 36%, var(--c4-edge));
  border-radius: var(--c4-radius-card);
  background: linear-gradient(180deg, var(--c4-ok-soft), var(--c4-surface));
  color: var(--c4-text);
}
.c4-root .c4-conclusion-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px 10px;
}
.c4-root .c4-conclusion-text {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.65;
  color: var(--c4-text);
  overflow-wrap: anywhere;
}
.c4-root .c4-conclusion-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  padding-top: 4px;
  border-top: 1px solid var(--c4-edge);
}
.c4-root .c4-detail-meta-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 10px;
}
.c4-root .c4-detail-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--c4-wash);
  color: var(--c4-muted);
  font-size: 11px;
  font-weight: 500;
  flex: none;
}
.c4-root .c4-detail-badge[data-tone="info"] {
  background: var(--c4-soft);
  color: var(--c4-accent);
}
.c4-root .c4-detail-badge[data-tone="ok"] {
  background: var(--c4-ok-soft);
  color: var(--c4-ok);
}
.c4-root .c4-detail-badge[data-tone="warn"] {
  background: color-mix(in srgb, var(--c4-warn) 16%, transparent);
  color: var(--c4-warn);
}
.c4-root .c4-detail-muted {
  font-size: 11px;
  color: var(--c4-muted);
}
.c4-root .c4-detail-section {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.c4-root .c4-detail-section-hd {
  font-size: 11px;
  font-weight: 500;
  color: var(--c4-muted);
}
.c4-root .c4-detail-card {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 8px 10px;
  border: 1px solid var(--c4-edge);
  border-radius: var(--c4-radius-card);
  background: var(--c4-surface);
}
.c4-root .c4-detail-card.is-active {
  border-color: var(--c4-accent-edge);
}
.c4-root .c4-detail-card.is-warn {
  border-color: color-mix(in srgb, var(--c4-warn) 42%, transparent);
}
.c4-root .c4-detail-card-title {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--c4-text);
  overflow-wrap: anywhere;
}
.c4-root .c4-detail-line {
  font-size: 12px;
  color: var(--c4-muted);
  overflow-wrap: anywhere;
}
.c4-root .c4-detail-code {
  padding: 5px 8px;
  border-radius: 5px;
  background: var(--c4-well);
  border: 1px solid var(--c4-edge);
  font-family: var(--c4-font-mono);
  font-size: 11px;
  color: var(--c4-text);
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
.c4-root .c4-detail-text {
  font-size: 12px;
  line-height: 1.6;
  color: var(--c4-text);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.c4-root .c4-detail-text.is-reply {
  padding-inline-start: 8px;
  border-inline-start: 2px solid var(--c4-accent-edge);
}
.c4-root .c4-detail-fold {
  border: 1px solid var(--c4-edge);
  border-radius: var(--c4-radius-card);
  background: var(--c4-surface);
  padding: 6px 9px;
}
.c4-root .c4-detail-fold > summary {
  display: flex;
  align-items: center;
  gap: 7px;
  cursor: pointer;
  list-style: none;
  font-size: 12px;
  color: var(--c4-text);
}
.c4-root .c4-detail-fold > summary > span:last-child {
  margin-left: auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 48%;
}
.c4-root .c4-detail-fold[open] > summary {
  margin-bottom: 6px;
  padding-bottom: 5px;
  border-bottom: 1px solid var(--c4-edge);
}
.c4-root .c4-detail-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.c4-root .c4-detail-chip {
  padding: 2px 7px;
  border-radius: 5px;
  border: 1px solid var(--c4-edge);
  background: var(--c4-well);
  font-family: var(--c4-font-mono);
  font-size: 11px;
  color: var(--c4-muted);
  max-width: 100%;
  overflow-wrap: anywhere;
}
.c4-root .c4-detail-audit-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 4px 0;
  border-top: 1px solid var(--c4-edge);
  font-size: 12px;
  overflow-wrap: anywhere;
}
.c4-root .c4-detail-empty {
  padding: 10px 8px;
  color: var(--c4-muted);
  font-size: 12px;
}
.c4-root .c4-detail-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  padding-top: 4px;
  border-top: 1px solid var(--c4-edge);
}
.c4-root .c4-detail-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 28px;
  padding: 0 10px;
  border: 1px solid var(--c4-edge-strong);
  border-radius: var(--c4-radius-btn);
  background: var(--c4-surface);
  color: var(--c4-text);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.c4-root .c4-detail-btn:hover {
  background: var(--c4-wash);
}
.c4-root .c4-detail-btn.is-primary {
  background: color-mix(in srgb, var(--c4-accent) 22%, var(--c4-surface-elev));
  border-color: color-mix(in srgb, var(--c4-accent) 62%, var(--c4-edge));
  color: var(--c4-text);
  font-weight: 500;
}
.c4-root .c4-detail-btn.is-primary:hover:not(:disabled) {
  background: color-mix(in srgb, var(--c4-accent) 30%, var(--c4-surface-elev));
}
.c4-root .c4-detail-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.c4-root .c4-route-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 7px;
  border-radius: var(--c4-radius-btn);
  border: 1px solid var(--c4-accent-edge);
  background: var(--c4-soft);
  color: var(--c4-accent);
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
  flex: none;
}
.c4-root .c4-detail-msg-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px 8px;
  border-radius: var(--c4-radius-card);
  border: 1px solid var(--c4-edge);
  background: var(--c4-well);
}
.c4-root .c4-detail-msg-block.is-reply {
  border-inline-start: 2px solid var(--c4-accent-edge);
}
.c4-root .c4-detail-msg-head {
  display: flex;
  align-items: center;
  gap: 6px;
}
.c4-root .c4-detail-fold > summary > .c4-route-badge {
  flex: none;
}
@media (prefers-reduced-motion: no-preference) {
  .c4-root:not([data-motion="still"]) .c4-inspector-modal {
    animation: c4-enter .22s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .c4-root:not([data-motion="still"]) .c4-conclusion-card {
    animation: c4-enter .24s ease-out;
  }
}
@media (prefers-reduced-motion: reduce) {
  .c4-root .c4-inspector-modal,
  .c4-root .c4-conclusion-card { animation: none; }
}
/* Live Ticker, delivery completion ceremony, and 5-theme signature polish */
.c4-root button.c4-live-pulse-bar.is-clickable {
  width: 100%;
  box-sizing: border-box;
  text-align: left;
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
  transition: border-color 140ms ease, background-color 140ms ease;
}
.c4-root button.c4-live-pulse-bar.is-clickable:hover {
  border-color: var(--c4-accent);
  background: color-mix(in srgb, var(--c4-soft) 85%, var(--c4-surface));
}
@keyframes c4-ticker-in {
  from { opacity: 0; transform: translateY(3px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes c4-deliver-ring-bloom {
  0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--c4-ok) 48%, transparent); }
  60% { box-shadow: 0 0 0 10px color-mix(in srgb, var(--c4-ok-soft) 40%, transparent); }
  100% { box-shadow: 0 0 0 14px transparent; }
}
@keyframes c4-deliver-sweep {
  from { transform: translateX(-110%); opacity: 0.9; }
  to { transform: translateX(120%); opacity: 0; }
}
.c4-root .c4-page-stage {
  position: relative;
}
.c4-root[data-c4-page="1"][data-cui-theme="slate"] .c4-page-stage::after {
  content: "";
  position: absolute;
  top: 8px;
  right: 8px;
  width: 10px;
  height: 10px;
  border-top: 1px solid var(--c4-accent-edge);
  border-right: 1px solid var(--c4-accent-edge);
  pointer-events: none;
  opacity: 0.72;
}
.c4-root[data-c4-page="1"][data-cui-theme="slate"] .c4-page-splitter-grip,
.c4-root[data-cui-theme="slate"] .c4-out-dialog {
  border-radius: 4px;
}
.c4-root[data-c4-page="1"][data-cui-theme="linen"] .cui-simple-qa-a-head .cui-simple-qa-who {
  font-family: var(--c4-font-title, Georgia, serif);
  font-size: 12px;
}
.c4-root[data-c4-page="1"][data-cui-theme="linen"] .c4-output tbody tr[data-checked="1"] {
  background: color-mix(in srgb, var(--c4-warn-soft) 60%, var(--c4-surface));
}
.c4-root[data-c4-page="1"][data-cui-theme="glass"] .c4-out-dialog {
  box-shadow: inset 0 1px 0 var(--c4-surface-hover), 0 22px 52px var(--c4-depth);
  border-color: var(--cui-mica-rim, var(--c4-edge-strong));
}
.c4-root[data-c4-page="1"][data-cui-theme="prism"] .c4-page-stage:is([data-busy="1"], [data-just-delivered="1"]),
.c4-root[data-cui-theme="prism"] .c4-out-dialog {
  background-color: var(--c4-surface-elev);
  background-image: var(--c4-spectrum);
  background-size: 100% 2px;
  background-repeat: no-repeat;
  background-position: top center;
}
@media (prefers-reduced-motion: no-preference) {
  .c4-root:not([data-motion="still"]) .c4-live-pulse-text {
    animation: c4-ticker-in 220ms var(--c4-ease);
  }
  .c4-root:not([data-motion="still"]):not([data-cui-theme="class"]) .c4-stage-card[data-just-delivered="1"] .c4-metrics-ring-wrap {
    border-radius: 50%;
    animation: c4-deliver-ring-bloom 900ms var(--c4-ease) 1;
  }
  .c4-root:not([data-motion="still"]):not([data-cui-theme="class"]) .c4-deliver-deck.is-flash {
    position: relative;
    overflow: hidden;
  }
  .c4-root:not([data-motion="still"]):not([data-cui-theme="class"]) .c4-deliver-deck.is-flash::after {
    content: "";
    position: absolute;
    inset: 0;
    background: var(--c4-shine);
    pointer-events: none;
    animation: c4-deliver-sweep 880ms var(--c4-ease) 1;
  }
}
/* ResultCard expand modal, checklist row ergonomics, and custom meter */
.c4-root .c4-output .out-expand-btn {
  display: inline-grid;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border-radius: var(--c4-radius-btn);
  border: 1px solid var(--c4-edge);
  background: var(--c4-wash);
  color: var(--c4-muted);
  cursor: pointer;
  flex: none;
}
.c4-root .c4-output .out-expand-btn:hover {
  color: var(--c4-accent);
  border-color: var(--c4-accent-edge);
  background: var(--c4-soft);
}
.c4-root .c4-output .out-check-meter {
  display: inline-flex;
  width: 96px;
  height: 6px;
  border-radius: 999px;
  background: var(--c4-wash);
  border: 1px solid color-mix(in srgb, var(--c4-edge) 70%, transparent);
  overflow: hidden;
  flex: none;
}
.c4-root .c4-output .out-check-meter-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--c4-accent-edge), var(--c4-accent));
  transition: width 220ms cubic-bezier(0.22, 1, 0.36, 1);
}
.c4-root .c4-output tbody tr[data-checkable="1"] {
  cursor: pointer;
  transition: background-color 140ms ease;
}
.c4-root .c4-output tbody tr[data-checkable="1"]:hover {
  background: color-mix(in srgb, var(--c4-wash) 78%, transparent);
}
.c4-root .c4-output tbody tr[data-checked="1"] {
  background: color-mix(in srgb, var(--c4-accent) 9%, transparent);
}
.c4-root .c4-output tbody tr[data-checked="1"] td:first-child {
  border-left: 2px solid var(--c4-accent);
}
.c4-root .c4-output .out-item[data-checked="1"] {
  background: color-mix(in srgb, var(--c4-accent) 7%, transparent);
  border-radius: 8px;
  padding-inline: 6px;
}
.c4-root .c4-output .out-expanded-placeholder {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 14px;
  margin-top: 6px;
  border-radius: var(--c4-radius-card);
  border: 1px dashed var(--c4-edge-strong);
  background: var(--c4-well);
  color: var(--c4-muted);
  font-size: 12px;
}
.c4-root .c4-out-dialog {
  width: min(1040px, 94vw);
  max-height: 88vh;
  margin: auto;
  padding: 16px 18px;
  box-sizing: border-box;
  color: var(--c4-text);
  background-color: var(--c4-surface-elev);
  background-image: none;
  border-radius: var(--c4-radius-card);
  border: 1px solid var(--c4-edge-strong);
  box-shadow: 0 20px 48px var(--c4-depth);
  overflow: auto;
}
.c4-root .c4-out-dialog::backdrop {
  background: color-mix(in srgb, CanvasText 34%, transparent);
}
.c4-root .c4-out-dialog .out-dialog-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--c4-edge);
}
.c4-root .c4-out-dialog .out-dialog-head strong {
  flex: 1;
  min-width: 0;
  font-size: 16px;
  font-weight: 500;
}
.c4-root .c4-out-dialog .out-dialog-close {
  display: inline-grid;
  place-items: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border-radius: var(--c4-radius-btn);
  border: 1px solid var(--c4-edge);
  background: var(--c4-wash);
  color: var(--c4-text);
  cursor: pointer;
}
.c4-root .c4-out-dialog .out-dialog-close:hover {
  border-color: var(--c4-accent-edge);
  color: var(--c4-accent);
}
.c4-root .c4-out-dialog .out-content {
  max-height: min(60vh, 540px);
}
.c4-root .c4-out-dialog thead th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--c4-surface);
}
@media (prefers-reduced-motion: no-preference) {
  .c4-root:not([data-motion="still"]) .c4-out-dialog[open] {
    animation: c4-enter .2s ease-out;
  }
}
@media (prefers-reduced-motion: reduce) {
  .c4-root .c4-output .out-check-meter-fill { transition: none; }
}
`
