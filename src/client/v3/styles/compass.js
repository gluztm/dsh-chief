const scrollScope = ':is(.dnb-panel,.cui-root,.dnb-page,.dnb-panel *,.cui-root *,.dnb-page *)'
export const CSS_CUI_COMPASS = `
.cui-compass :is(.cui-rose,.cui-sight,.cui-orbit,.cui-spectrum,.cui-prism-sparkle,.cui-slate-core,.cui-linen-core,.cui-glass-core) { display:none }
[data-cui-theme="linen"] .cui-compass .cui-rose,
[data-cui-theme="slate"] .cui-compass .cui-sight,
[data-cui-theme="glass"] .cui-compass .cui-orbit,
[data-cui-theme="prism"] .cui-compass .cui-spectrum,
[data-cui-theme="prism"] .cui-compass .cui-prism-sparkle,
[data-cui-theme="slate"] .cui-compass .cui-slate-core,
[data-cui-theme="linen"] .cui-compass .cui-linen-core,
[data-cui-theme="glass"] .cui-compass .cui-glass-core { display:inline }
.cui-prism-sparkle-star { transform-origin:32px 32px; opacity:.95; filter:drop-shadow(0 0 2.5px rgba(49,134,255,.58)) drop-shadow(0 0 5px rgba(96,165,250,.26)) }
.cui-linen-star { transform-origin:32px 32px }
.cui-glass-gem { transform-origin:32px 32px }
.cui-slate-core { transform-origin:32px 32px }
.cui-root[data-cui-theme="prism"] .cui-compass .cui-needle-n { fill:url(#cui-gem-nn) }
.cui-root[data-cui-theme="prism"] .cui-compass .cui-needle-s { fill:url(#cui-gem-ns); opacity:.94 }
.cui-root[data-cui-theme="prism"] .cui-compass .cui-needle-shade { opacity:.15 }
.cui-root[data-cui-theme="slate"] .cui-compass .cui-needle-n { fill:url(#cui-slt-nn) }
.cui-root[data-cui-theme="slate"] .cui-compass .cui-needle-s { fill:url(#cui-slt-ns); opacity:.92 }
.cui-root[data-cui-theme="slate"] .cui-compass .cui-needle-shade { opacity:.18 }
.cui-root[data-cui-theme="linen"] .cui-compass .cui-needle-n { fill:url(#cui-lin-nn) }
.cui-root[data-cui-theme="linen"] .cui-compass .cui-needle-s { fill:url(#cui-lin-ns); opacity:.92 }
.cui-root[data-cui-theme="linen"] .cui-compass .cui-needle-shade { opacity:.18 }
.cui-root[data-cui-theme="glass"] .cui-compass .cui-needle-n { fill:url(#cui-gls-nn) }
.cui-root[data-cui-theme="glass"] .cui-compass .cui-needle-s { fill:url(#cui-gls-ns); opacity:.9 }
.cui-root[data-cui-theme="glass"] .cui-compass .cui-needle-shade { opacity:.16 }
.cui-root[data-cui-theme="class"] .cui-compass .cui-needle-n { fill:url(#cui-cls-nn) }
.cui-root[data-cui-theme="class"] .cui-compass .cui-needle-s { fill:url(#cui-cls-ns); opacity:.94 }
.cui-root[data-cui-theme="class"] .cui-compass .cui-needle-shade { opacity:.18 }
.cui-root[data-cui-theme="class"] .cui-compass .cui-pivot { filter:drop-shadow(0 0 2px rgba(59,130,246,.42)) }
.cui-root[data-cui-theme="prism"] .cui-compass:has(.cui-prism-sparkle) .cui-pivot,
.cui-root[data-cui-theme="slate"] .cui-compass:has(.cui-slate-core) .cui-pivot,
.cui-root[data-cui-theme="linen"] .cui-compass:has(.cui-linen-core) .cui-pivot,
.cui-root[data-cui-theme="glass"] .cui-compass:has(.cui-glass-core) .cui-pivot { display:none }
.cui-bearing { color:var(--cui-accent); align-self:center }
.cui-bearing.is-idle { color:var(--cui-muted) }
.cui-compass :is(.cui-needle,.cui-dial-ring,.cui-orbit,.cui-spectrum,.cui-rose,.cui-sight,.cui-pivot) { transform-origin:32px 32px }
.cui-horizon-halo { transform-origin:360px 66px }
.cui-compass { overflow:visible; cursor:pointer; pointer-events:auto; transition:transform .25s ease }
.cui-compass-body { transform-origin:32px 32px }
.cui-santa-hat { transform-origin:39px 15px }
.cui-scarf-tails { transform-origin:22px 57.5px }
.cui-needle { transform:rotate(28deg); transition:transform .25s ease }
.cui-bearing .cui-needle,.c4-head-mark .cui-needle { transform:rotate(0deg) }
.cui-root .cui-dial-ticks { fill:none; stroke:var(--cui-accent); stroke-width:2; opacity:.7 }
.cui-root .c4-welcome .c4-welcome-mark { width:64px; height:64px; background:none; border:none }
.cui-root .c4-horizon .cui-compass { color:var(--cui-accent) }
.cui-root .c4-horizon > path { opacity:.22 }
.cui-root .c4-head-mark,.cui-root .cui-bearing:not(.is-idle) { color:var(--nav-ink) }
.c4-root .c4-head-mark .cui-compass { display:block; overflow:visible }
.c4-root .c4-head .c4-head-name.cui-chief-pat-btn {
  min-width:0; min-height:24px; padding:1px 4px; gap:3px;
  flex:0 1 auto; max-width:100%; font-weight:600; color:var(--c4-text);
}
.c4-root .c4-head .c4-head-name.cui-chief-pat-btn:hover { background:var(--c4-wash); color:var(--c4-text) }
.cui-root .cui-bearing.is-working { color:var(--cui-accent-hi) }
.cui-root .cui-head-ver { font-size:11px }
@container chief-bar (max-width:460px) {
  .cui-root .cui-head-ver[data-stale="0"] { display:none }
}
.cui-root[data-cui-theme="linen"] .dnb-liquid-canvas { padding-top:24px }
.cui-root[data-cui-theme="slate"] .cui-exp-pulse { --nav-grain:color-mix(in srgb,var(--cui-accent) 8%,transparent) }
.cui-root :is(.cui-exp-topo-node[data-tone="active"],.cui-exp-topo-node[data-tone="ready"]) .cui-exp-topo-sub,
.cui-root :is(.cui-exp-pulse-state[data-busy="1"][data-blocked="0"],.cui-digest-sig[data-tone="next"],.cui-digest-row[data-tone="next"] .cui-digest-row-key) { color:var(--nav-ink) }
.cui-root .cui-digest-row-val { overflow-wrap:anywhere }
.cui-root .c4-pipeline-step[data-state="active"] .c4-pipeline-node { outline:1px solid var(--nav-line); outline-offset:2px }
.cui-root[data-cui-theme="slate"] .c4-recall h3::after {
  content:""; display:inline-block; width:56px; height:6px; margin-inline-start:10px;
  background:repeating-linear-gradient(90deg,var(--nav-line) 0 1px,transparent 1px 5px);
}
.cui-root[data-cui-theme="linen"] .c4-recall h3::after {
  content:""; display:inline-block; width:6px; height:6px; margin:0 10px 2px;
  background:var(--cui-accent); transform:rotate(45deg);
}
.cui-root[data-cui-theme="class"] .c4-horizon > path { opacity:.08 }
.cui-root {
  --nav-line:color-mix(in srgb,var(--cui-accent) 28%,var(--cui-border));
  --nav-ink:color-mix(in srgb,var(--cui-accent) 66%,var(--cui-text));
  --nav-grain:color-mix(in srgb,var(--cui-accent) 15%,transparent);
  --nav-paper:color-mix(in srgb,var(--cui-accent) 4%,var(--cui-card));
  --nav-radius:var(--cui-card-radius,12px);
}
html[data-ds-theme-source="light"] .cui-root {
  --nav-grain:color-mix(in srgb,var(--cui-accent) 10%,transparent);
  --nav-ink:color-mix(in srgb,var(--cui-accent) 52%,var(--cui-text));
}
.cui-root[data-cui-theme="slate"] {
  --nav-radius:9px;
  --nav-chart:radial-gradient(circle at 1px 1px,var(--nav-grain) .85px,transparent 1px);
  --nav-grid:13px 13px;
}
.cui-root[data-cui-theme="linen"] {
  --nav-radius:14px;
  --nav-chart:repeating-linear-gradient(7deg,transparent 0 5px,color-mix(in srgb,var(--nav-grain) 24%,transparent) 5px 6px),
    repeating-linear-gradient(94deg,transparent 0 8px,color-mix(in srgb,var(--nav-grain) 20%,transparent) 8px 9px);
}
.cui-root[data-cui-theme="glass"] {
  --nav-radius:18px;
  --nav-chart:linear-gradient(115deg,transparent 20%,color-mix(in srgb,white 10%,transparent) 32%,transparent 48%),
    radial-gradient(ellipse at 90% 0%,var(--nav-grain),transparent 66%);
}
.cui-root[data-cui-theme="prism"] {
  --nav-chart:radial-gradient(circle at 16% 24%,var(--nav-grain) 1px,transparent 1.3px),
    radial-gradient(circle at 76% 60%,var(--nav-grain) .8px,transparent 1px),
    radial-gradient(ellipse at 100% 0%,var(--nav-grain),transparent 56%);
  --nav-grid:71px 53px,43px 67px,100% 100%;
}
.dnb-panel .cui-root :is(.c4-stage-card,.cui-exp-pulse,.dnb-liquid-canvas) {
  position:relative;
  border-radius:var(--nav-radius);
  background-image:var(--nav-chart,none);
  background-size:var(--nav-grid,auto);
}
.dnb-panel .cui-root :is(.c4-stage-card,.cui-exp-pulse,.dnb-liquid-canvas):not([data-blocked="1"],[data-locked="1"],[data-dragover="1"]) {
  border-color:var(--nav-line);
  background-color:var(--nav-paper);
}
.cui-root .dnb-liquid-hub { color:var(--cui-text) }
.cui-root .dnb-liquid-hub-model,.cui-root .dnb-liquid-hub-badge:not([data-alert]) { color:var(--nav-ink) }
.cui-root .dnb-liquid-membrane:not([data-locked="1"]) { border-color:var(--nav-line) }
.cui-root[data-cui-theme="linen"] .dnb-liquid-membrane:not([data-locked="1"]) { border-style:dashed; background:var(--cui-accent-soft) }
.cui-root[data-cui-theme="slate"] .dnb-liquid-membrane { border-radius:12px }
.cui-root[data-cui-theme="class"] :is(.dnb-liquid-membrane,.dnb-liquid-hub,.dnb-liquid-canvas):not([data-locked="1"],[data-dragover="1"]) { box-shadow:none; background-image:none }
.cui-root[data-cui-theme="glass"] :is(.c4-stage-card,.cui-exp-pulse,.dnb-liquid-hub,.c4-menu,.cui-popover) {
  backdrop-filter:blur(10px) saturate(115%);
  border-top-color:color-mix(in srgb,white 56%,var(--nav-line));
}
.cui-root :is(.c4-stage-card,.cui-exp-pulse,.dnb-liquid-canvas)::after {
  position:absolute; content:""; pointer-events:none; right:7px; top:6px;
  width:10px; height:10px; background:var(--cui-accent); opacity:.6;
}
.cui-root[data-cui-theme="slate"] :is(.c4-stage-card,.cui-exp-pulse,.dnb-liquid-canvas)::after {
  clip-path:polygon(44% 0,56% 0,56% 44%,100% 44%,100% 56%,56% 56%,56% 100%,44% 100%,44% 56%,0 56%,0 44%,44% 44%);
}
.cui-root[data-cui-theme="linen"] :is(.c4-stage-card,.cui-exp-pulse,.dnb-liquid-canvas)::after {
  top:0; right:19px; height:13px; opacity:.82;
  clip-path:polygon(0 0,100% 0,100% 100%,50% 69%,0 100%);
}
.cui-root[data-cui-theme="prism"] :is(.c4-stage-card,.cui-exp-pulse,.dnb-liquid-canvas)::after {
  clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%);
}
.cui-root[data-cui-theme="glass"] :is(.c4-stage-card,.cui-exp-pulse,.dnb-liquid-canvas)::after {
  top:0; right:12%; width:76%; height:1px; background:linear-gradient(90deg,transparent,white,transparent);
}
.cui-root[data-cui-theme="class"] :is(.c4-stage-card,.cui-exp-pulse,.dnb-liquid-canvas)::after { content:none }
.cui-root :is(.c4-deliver-empty,.c4-detail-empty,.c4-collab-empty,.dnb-empty,.cui-empty,.cui-watch-empty,.dnb-squad-sub-empty,.cui-arch-sub-empty,.dnb-dock-empty) {
  position:relative; isolation:isolate; color:var(--cui-muted);
}
.cui-root:not([data-cui-theme="class"]) :is(.c4-deliver-empty,.c4-detail-empty,.c4-collab-empty,.dnb-empty,.cui-empty,.cui-watch-empty,.dnb-squad-sub-empty,.cui-arch-sub-empty,.dnb-dock-empty)::after {
  content:""; position:absolute; inset:0; z-index:-1; pointer-events:none;
  background:var(--cui-accent); opacity:.11;
  mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' fill='none' stroke='black' stroke-width='2'%3E%3Ccircle cx='50' cy='50' r='40'/%3E%3Ccircle cx='50' cy='50' r='35' stroke-dasharray='1 4'/%3E%3Cpath d='M50 0V23M50 77V100M0 50H23M77 50H100M30 74L41 42L70 26L59 58Z M30 74L70 26'/%3E%3Cpath fill='black' d='M41 42L70 26L59 58Z'/%3E%3C/svg%3E") right 8% center / 84px auto no-repeat;
}
.cui-root :is(.c4-dur-time,.c4-metrics-ring-val,.cui-digest-sig,.cui-exp-ring-wrap,.c4-recall time) { font-variant-numeric:tabular-nums }
.cui-root[data-cui-theme="slate"] :is(.c4-dur-time,.c4-metrics-ring-val,.cui-digest-sig,.cui-exp-ring-wrap) { font-family:var(--cui-font-mono,monospace) }
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme] .c4-stage-card {
  background-image:var(--nav-chart,none);
  background-size:var(--nav-grid,auto);
  border-radius:var(--nav-radius);
}
.cui-root .c4-dur-track { background-color:var(--cui-well); outline:1px solid var(--cui-border) }
.cui-root:not([data-cui-theme="class"]) .c4-dur-fill { mask-image:repeating-linear-gradient(90deg,black 0 11px,transparent 11px 12px) }
.cui-root .c4-recall button { border-inline-start:2px solid var(--nav-line); border-radius:0 8px 8px 0 }
.cui-root .c4-recall button:is(:hover,:focus-visible) { border-inline-start-color:var(--cui-accent); background-color:var(--cui-accent-soft) }
.cui-root .cui-digest-sig { font-size:11px; border-radius:var(--cui-btn-radius); border:1px solid color-mix(in srgb,currentColor 22%,transparent) }
.cui-root .cui-digest-sig-dot { outline:2px solid color-mix(in srgb,currentColor 14%,transparent) }
.cui-root[data-cui-theme="linen"] .cui-digest-sig-dot { border-radius:1px; transform:rotate(45deg) }
.dnb-panel .cui-root :is(.c4-menu,.cui-popover) {
  background-color:color-mix(in srgb,var(--cui-card) 90%,Canvas);
  border:1px solid var(--nav-line); border-radius:var(--nav-radius); color:var(--cui-text);
}
.dnb-panel .cui-root :is(.cui-simple-qa-q,.dnb-qa-q) {
  background-color:var(--nav-paper); border-inline-start:2px solid var(--nav-line); color:var(--cui-text);
}
.dnb-panel .cui-root :is(.c4-decision[data-tone="warn"],.c4-decision[data-tone="danger"],.cui-blocker-bar) {
  --signal:var(--cui-amber);
  border:1px solid color-mix(in srgb,var(--signal) 30%,var(--cui-border));
  background:color-mix(in srgb,var(--signal) 7%,var(--c4-surface,var(--cui-card)));
  box-shadow:inset 0 1px 0 rgba(255,255,255,.06);
  color:var(--cui-text);
}
.dnb-panel .cui-root .c4-decision[data-tone="danger"] { --signal:var(--cui-red) }
.dnb-panel.cui-v3-host .cui-root[data-cui-theme="glass"] .c4-decision[data-tone="warn"],
.dnb-panel.cui-v3-host .cui-root[data-cui-theme="glass"] .c4-decision[data-tone="danger"],
.dnb-panel.cui-v3-host .cui-root[data-cui-theme="glass"] .cui-blocker-bar {
  background:color-mix(in srgb,var(--signal) 10%,rgba(16,25,39,.68));
  backdrop-filter:blur(10px) saturate(120%);
  -webkit-backdrop-filter:blur(10px) saturate(120%);
  border:1px solid color-mix(in srgb,var(--signal) 34%,rgba(206,226,248,.22));
  border-top-color:rgba(255,255,255,.26);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 6px 18px -8px rgba(2,10,22,.32);
}
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-root[data-cui-theme="glass"] .c4-decision[data-tone="warn"],
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-root[data-cui-theme="glass"] .c4-decision[data-tone="danger"],
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-root[data-cui-theme="glass"] .cui-blocker-bar {
  background:color-mix(in srgb,var(--signal) 8%,rgba(247,250,252,.80));
  backdrop-filter:blur(10px) saturate(118%);
  -webkit-backdrop-filter:blur(10px) saturate(118%);
  border:1px solid color-mix(in srgb,var(--signal) 32%,rgba(46,111,142,.20));
  border-top-color:rgba(255,255,255,.90);
}
.dnb-panel.cui-v3-host .cui-root[data-cui-holiday="xmas"] .c4-decision { margin-bottom:10px }
.cui-root :is(.c4-menu button,.cui-pop-item,.c4-pipeline-step,.c4-recall button,.dnb-liquid-hub):enabled:hover {
  background-color:var(--cui-card-hover); outline:1px solid var(--nav-line); outline-offset:-1px;
}
@keyframes cui-compass-idle { 0%,100% { transform:rotate(22deg) } 28% { transform:rotate(34deg) } 56% { transform:rotate(25deg) } 80% { transform:rotate(31deg) } }
@keyframes cui-compass-topbar-idle { 0%,100% { transform:rotate(-9deg) } 30% { transform:rotate(11deg) } 60% { transform:rotate(-4deg) } 82% { transform:rotate(7deg) } }
@keyframes cui-seek { 0%,100% { transform:rotate(-18deg) } 30% { transform:rotate(42deg) } 58% { transform:rotate(8deg) } 82% { transform:rotate(54deg) } }
@keyframes cui-ring-spin { from { transform:rotate(0deg) } to { transform:rotate(360deg) } }
@keyframes cui-rose-breathe { 0%,100% { opacity:.76; transform:scale(.97) } 50% { opacity:1; transform:scale(1.03) } }
@keyframes cui-sight-pulse { 0%,100% { opacity:.52 } 50% { opacity:.96 } }
@keyframes cui-pivot-gleam { 0%,100% { opacity:.86; transform:scale(1) } 50% { opacity:1; transform:scale(1.18) } }
@keyframes cui-twinkle { from { opacity:.35 } to { opacity:1 } }
@keyframes cui-gemini-glow {
  0%,100% { opacity:.9; transform:scale(.96); filter:drop-shadow(0 0 2.5px rgba(49,134,255,.52)) drop-shadow(0 0 5px rgba(96,165,250,.22)) }
  50% { opacity:1; transform:scale(1.06); filter:drop-shadow(0 0 4.5px rgba(49,134,255,.88)) drop-shadow(0 0 9px rgba(56,189,248,.42)) }
}
@keyframes cui-linen-glow {
  0%,100% { opacity:.86; transform:scale(.95) rotate(0deg); filter:drop-shadow(0 0 2px rgba(217,119,87,.36)) }
  50% { opacity:1; transform:scale(1.06) rotate(8deg); filter:drop-shadow(0 0 4px rgba(212,176,109,.62)) }
}
@keyframes cui-glass-glow {
  0%,100% { opacity:.84; transform:scale(.95); filter:drop-shadow(0 0 2px rgba(124,204,230,.46)) }
  50% { opacity:1; transform:scale(1.06); filter:drop-shadow(0 0 4.5px rgba(255,255,255,.64)) drop-shadow(0 0 6px rgba(52,211,153,.3)) }
}
@keyframes cui-slate-glow {
  0%,100% { opacity:.84; filter:drop-shadow(0 0 1.8px rgba(75,184,240,.38)) }
  50% { opacity:1; filter:drop-shadow(0 0 4px rgba(75,184,240,.72)) }
}
@keyframes cui-glint { from { transform:translateX(-12%); opacity:.3 } to { transform:translateX(12%); opacity:1 } }
@keyframes cui-hat-bob { 0%,100% { transform:translate(29px,-.5px) rotate(26deg) } 50% { transform:translate(29px,-1.5px) rotate(28deg) } }
@keyframes cui-scarf-flutter { 0%,100% { transform:rotate(-4deg) } 50% { transform:rotate(6deg) } }
@keyframes cui-compass-hop { 0% { transform:translateY(0) scale(1,1) } 24% { transform:translateY(-7px) scale(1.08,.94) } 48% { transform:translateY(-1.5px) scale(.97,1.04) } 72% { transform:translateY(-3.5px) scale(1.02,.99) } 100% { transform:translateY(0) scale(1,1) } }
@media (prefers-reduced-motion:no-preference) {
  .cui-compass .cui-needle { animation:cui-compass-idle 6.8s ease-in-out infinite }
  .cui-compass .cui-santa-hat { animation:cui-hat-bob 4.2s ease-in-out infinite }
  .cui-compass .cui-scarf-tails { animation:cui-scarf-flutter 3.8s ease-in-out infinite }
  .cui-compass[data-cui-hop="1"] .cui-compass-body { animation:cui-compass-hop .54s cubic-bezier(.22,1.28,.36,1) }
  .cui-compass[data-cui-hop="1"] .cui-needle { animation:cui-seek .54s ease-out }
  .cui-compass[data-cui-hop="1"] .cui-scarf-tails { animation-duration:.5s }
  :is(.cui-bearing,.c4-head-mark) .cui-needle { animation:cui-compass-topbar-idle 7.2s ease-in-out infinite }
  .cui-bearing.is-working .cui-needle,.c4-root:has(.c4-stage-card[data-busy="1"],.c4-status[data-tone="active"]) .c4-head-mark .cui-needle,
  .c4-pipeline-step[data-state="active"] .cui-needle { animation:cui-seek 2.8s ease-in-out infinite }
  .cui-dial-ring { animation:cui-ring-spin 48s linear infinite }
  .cui-horizon-halo { animation:cui-ring-spin 64s linear infinite reverse }
  :is(.cui-bearing.is-working,.c4-pipeline-step[data-state="active"]) .cui-dial-ring,
  .c4-root:has(.c4-stage-card[data-busy="1"],.c4-status[data-tone="active"]) .c4-head-mark .cui-dial-ring { animation-duration:16s }
  .cui-root[data-cui-theme="glass"] .cui-orbit { animation:cui-ring-spin 22s linear infinite }
  .cui-root[data-cui-theme="prism"] .cui-spectrum { animation:cui-ring-spin 18s linear infinite }
  .cui-root[data-cui-theme="prism"] .cui-prism-sparkle-star { animation:cui-gemini-glow 3.6s ease-in-out infinite }
  .cui-root[data-cui-theme="linen"] .cui-linen-star { animation:cui-linen-glow 4.6s ease-in-out infinite }
  .cui-root[data-cui-theme="glass"] .cui-glass-gem { animation:cui-glass-glow 4.2s ease-in-out infinite }
  .cui-root[data-cui-theme="slate"] .cui-slate-core { animation:cui-slate-glow 3.8s ease-in-out infinite }
  .cui-root[data-cui-theme="linen"] .cui-rose { animation:cui-rose-breathe 7s ease-in-out infinite }
  .cui-root[data-cui-theme="slate"] .cui-sight { animation:cui-sight-pulse 4.4s ease-in-out infinite }
  .cui-horizon-star { animation:cui-twinkle 5.2s ease-in-out infinite alternate }
  :is(.cui-bearing.is-working,.c4-pipeline-step[data-state="active"]) .cui-pivot,
  .c4-root:has(.c4-stage-card[data-busy="1"],.c4-status[data-tone="active"]) .c4-head-mark .cui-pivot { animation:cui-pivot-gleam 2.2s ease-in-out infinite }
  :is(.c4-welcome-mark,.c4-horizon,.cui-bearing,.c4-head-mark):hover .cui-compass { transform:scale(1.04) }
  :is(.c4-welcome-mark,.c4-horizon,.cui-bearing,.c4-head-mark):hover .cui-needle { animation-duration:2.6s }
  .cui-root[data-cui-theme="glass"] :is(.c4-stage-card,.cui-exp-pulse,.dnb-liquid-canvas):hover::after { animation:cui-glint .7s ease-out }
  .cui-root :is(.c4-menu button,.cui-pop-item,.c4-pipeline-step,.c4-recall button,.dnb-liquid-hub):enabled:active { scale:.98 }
}
[data-motion="still"] :is(.cui-compass-body,.cui-needle,.cui-santa-hat,.cui-santa-scarf,.cui-scarf-tails,.cui-dial-ring,.cui-orbit,.cui-spectrum,.cui-prism-sparkle,.cui-prism-sparkle-star,.cui-slate-core,.cui-linen-core,.cui-linen-star,.cui-glass-core,.cui-glass-gem,.cui-rose,.cui-sight,.cui-pivot,.cui-horizon-halo,.cui-horizon-star,.c4-sun),
[data-motion="still"] :is(.cui-stage-card,.cui-exp-pulse)::before,
[data-motion="still"] :is(.c4-stage-card,.cui-exp-pulse,.dnb-liquid-canvas)::after { animation:none !important; transition:none !important }
[data-motion="still"] .cui-root button:active,.cui-root[data-motion="still"] button:active { scale:none !important }

/* Universal Christmas composer snow-cap + stage frame (active Dec 20 – Jan 4 via data-cui-holiday="xmas") */
.dnb-panel.cui-v3-host .cui-root[data-cui-holiday="xmas"] :is(.dnb-sec-bar,.cui-exp-composer) {
  position:relative;
  overflow:visible;
}
.dnb-panel.cui-v3-host .cui-root[data-cui-holiday="xmas"] :is(.dnb-sec-bar,.dnb-sec-bar:focus-within,.cui-exp-composer,.cui-exp-composer:focus-within)::before,
.dnb-panel.cui-v3-host .cui-root.c4-root[data-cui-holiday="xmas"]:not([data-cui-theme="class"]) :is(.dnb-sec-bar,.dnb-sec-bar:focus-within)::before {
  content:"";
  position:absolute;
  top:-13px !important;
  bottom:auto !important;
  left:8px !important;
  right:8px !important;
  height:14px;
  border-radius:0;
  box-shadow:none;
  opacity:1 !important;
  animation:none !important;
  pointer-events:none;
  z-index:3;
  background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 360 18' preserveAspectRatio='none'%3E%3Cdefs%3E%3ClinearGradient id='sd' x1='0' y1='0' x2='0' y2='1'%3E%3Cstop offset='0%25' stop-color='%23ffffff'/%3E%3Cstop offset='62%25' stop-color='%23e8f2ff'/%3E%3Cstop offset='100%25' stop-color='%23c4daf5'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cpath d='M0 18 C8 11 18 9 28 11 C40 4 56 3 70 9 C84 5 98 3 114 8 C128 2 146 3 160 10 C174 5 190 4 206 9 C220 3 238 4 252 10 C266 5 282 3 298 9 C312 4 328 5 340 10 C348 11 355 13 360 18 Z' fill='url(%23sd)'/%3E%3Cpath d='M0 18 C8 11 18 9 28 11 C40 4 56 3 70 9 C84 5 98 3 114 8 C128 2 146 3 160 10 C174 5 190 4 206 9 C220 3 238 4 252 10 C266 5 282 3 298 9 C312 4 328 5 340 10 C348 11 355 13 360 18' fill='none' stroke='%23ffffff' stroke-opacity='0.9' stroke-width='1.1'/%3E%3Cpath d='M2 17.5 H358' stroke='%23a6c5ea' stroke-opacity='0.55' stroke-width='1'/%3E%3C/svg%3E") center bottom / 100% 100% no-repeat;
}
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-root[data-cui-holiday="xmas"] .dnb-sec-bar::before,
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-root[data-cui-holiday="xmas"] .dnb-sec-bar:focus-within::before,
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-root[data-cui-holiday="xmas"] .cui-exp-composer::before,
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-root[data-cui-holiday="xmas"] .cui-exp-composer:focus-within::before {
  background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 360 18' preserveAspectRatio='none'%3E%3Cdefs%3E%3ClinearGradient id='sl' x1='0' y1='0' x2='0' y2='1'%3E%3Cstop offset='0%25' stop-color='%23ffffff'/%3E%3Cstop offset='68%25' stop-color='%23f4f8fc'/%3E%3Cstop offset='100%25' stop-color='%23dbe7f5'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cpath d='M0 18 C8 11 18 9 28 11 C40 4 56 3 70 9 C84 5 98 3 114 8 C128 2 146 3 160 10 C174 5 190 4 206 9 C220 3 238 4 252 10 C266 5 282 3 298 9 C312 4 328 5 340 10 C348 11 355 13 360 18 Z' fill='url(%23sl)'/%3E%3Cpath d='M0 18 C8 11 18 9 28 11 C40 4 56 3 70 9 C84 5 98 3 114 8 C128 2 146 3 160 10 C174 5 190 4 206 9 C220 3 238 4 252 10 C266 5 282 3 298 9 C312 4 328 5 340 10 C348 11 355 13 360 18' fill='none' stroke='%23cbd5e1' stroke-width='1'/%3E%3C/svg%3E") center bottom / 100% 100% no-repeat;
}

/* Christmas festive stage card frame: frost rim + snow-cap + pine garland/lights + holly corner */
@container (min-width: 880px) {
  .dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-holiday="xmas"] .c4-page-grid {
    overflow:visible;
  }
}
.dnb-panel.cui-v3-host .cui-root[data-cui-holiday="xmas"] :is(.c4-page-stage,.cui-exp-pulse) {
  position:relative;
  border-color:color-mix(in srgb,#e6f2ff 34%,var(--cui-accent-border,var(--cui-border)));
  box-shadow:inset 0 1px 0 rgba(255,255,255,.24),0 10px 26px -12px rgba(148,197,255,.22);
}
.dnb-panel.cui-v3-host .cui-root[data-cui-holiday="xmas"] .c4-page-stage::before {
  content:"";
  position:absolute;
  top:-10px;
  left:10px;
  right:10px;
  bottom:auto;
  height:22px;
  pointer-events:none;
  z-index:5;
  background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 480 26' preserveAspectRatio='none'%3E%3Cdefs%3E%3ClinearGradient id='gs' x1='0' y1='0' x2='0' y2='1'%3E%3Cstop offset='0%25' stop-color='%23ffffff'/%3E%3Cstop offset='65%25' stop-color='%23e8f2ff'/%3E%3Cstop offset='100%25' stop-color='%23c4daf5'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cpath d='M0 14 Q36 22 72 15 T144 15 T216 15 T288 15 T360 15 T432 15 L480 14' fill='none' stroke='%231b4d3e' stroke-width='4.2' stroke-linecap='round'/%3E%3Cpath d='M0 14 Q36 22 72 15 T144 15 T216 15 T288 15 T360 15 T432 15 L480 14' fill='none' stroke='%232f7d64' stroke-width='1.8' stroke-dasharray='5 6' stroke-linecap='round'/%3E%3Cpath d='M0 13 C14 5 28 4 42 8 C58 2 76 3 92 8 C110 4 128 3 144 9 C162 3 182 3 198 9 C216 4 236 3 252 8 C270 3 288 3 306 9 C322 4 342 3 358 8 C376 3 394 4 412 9 C428 4 446 4 462 8 C470 9 476 11 480 13 Z' fill='url(%23gs)'/%3E%3Ccircle cx='38' cy='18.5' r='2.3' fill='%23fde68a'/%3E%3Ccircle cx='106' cy='18.5' r='2.2' fill='%23f87171'/%3E%3Ccircle cx='178' cy='18.5' r='2.2' fill='%237dd3fc'/%3E%3Ccircle cx='248' cy='18.5' r='2.3' fill='%23fde68a'/%3E%3Ccircle cx='320' cy='18.5' r='2.2' fill='%23f87171'/%3E%3Ccircle cx='392' cy='18.5' r='2.2' fill='%237dd3fc'/%3E%3Ccircle cx='446' cy='17.5' r='2.1' fill='%23fde68a'/%3E%3C/svg%3E") center top / 100% 100% no-repeat;
}
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-root[data-cui-holiday="xmas"] .c4-page-stage::before {
  background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 480 26' preserveAspectRatio='none'%3E%3Cpath d='M0 14 Q36 22 72 15 T144 15 T216 15 T288 15 T360 15 T432 15 L480 14' fill='none' stroke='%231f5e4b' stroke-width='4.2' stroke-linecap='round'/%3E%3Cpath d='M0 13 C14 5 28 4 42 8 C58 2 76 3 92 8 C110 4 128 3 144 9 C162 3 182 3 198 9 C216 4 236 3 252 8 C270 3 288 3 306 9 C322 4 342 3 358 8 C376 3 394 4 412 9 C428 4 446 4 462 8 C470 9 476 11 480 13 Z' fill='%23ffffff' stroke='%23cbd5e1' stroke-width='0.9'/%3E%3Ccircle cx='38' cy='18.5' r='2.3' fill='%23f59e0b'/%3E%3Ccircle cx='106' cy='18.5' r='2.2' fill='%23dc2626'/%3E%3Ccircle cx='178' cy='18.5' r='2.2' fill='%230284c7'/%3E%3Ccircle cx='248' cy='18.5' r='2.3' fill='%23f59e0b'/%3E%3Ccircle cx='320' cy='18.5' r='2.2' fill='%23dc2626'/%3E%3Ccircle cx='392' cy='18.5' r='2.2' fill='%230284c7'/%3E%3Ccircle cx='446' cy='17.5' r='2.1' fill='%23f59e0b'/%3E%3C/svg%3E") center top / 100% 100% no-repeat;
}
.dnb-panel.cui-v3-host .cui-root[data-cui-holiday="xmas"] .c4-page-stage::after {
  content:"";
  position:absolute;
  top:-9px;
  right:10px;
  width:28px;
  height:22px;
  border:none;
  border-radius:0;
  opacity:1;
  pointer-events:none;
  z-index:6;
  background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 26'%3E%3Cpath d='M16 12 C11 5 4 5 2 10 C6 12 7 15 5 18 C10 17 14 15 16 12 Z' fill='%23166534' stroke='%2322c55e' stroke-opacity='0.45' stroke-width='0.7'/%3E%3Cpath d='M16 12 C21 5 28 5 30 10 C26 12 25 15 27 18 C22 17 18 15 16 12 Z' fill='%2315803d' stroke='%234ade80' stroke-opacity='0.4' stroke-width='0.7'/%3E%3Ccircle cx='14' cy='13.5' r='2.6' fill='%23dc2626'/%3E%3Ccircle cx='18.2' cy='13.5' r='2.5' fill='%23ef4444'/%3E%3Ccircle cx='16' cy='17.2' r='2.4' fill='%23b91c1c'/%3E%3Ccircle cx='13.2' cy='12.6' r='0.7' fill='%23fecaca'/%3E%3Ccircle cx='17.5' cy='12.6' r='0.7' fill='%23fecaca'/%3E%3C/svg%3E") center / contain no-repeat;
}

@supports selector(::-webkit-scrollbar) {
  ${scrollScope} {
    scrollbar-width:auto !important;
    scrollbar-color:auto !important;
    --cui-thumb:transparent;
  }
  ${scrollScope}::-webkit-scrollbar {
    display:block; width:4px; height:4px; background:transparent;
  }
  ${scrollScope}::-webkit-scrollbar-button {
    display:none; width:0; height:0;
  }
  ${scrollScope}::-webkit-scrollbar-track,
  ${scrollScope}::-webkit-scrollbar-corner {
    background:transparent;
  }
  ${scrollScope}::-webkit-scrollbar-thumb {
    background:var(--cui-thumb); border:0; border-radius:999px;
  }
  ${scrollScope}:is(:hover,[data-cui-scrolling]) {
    --cui-thumb:color-mix(in srgb,var(--cui-muted,var(--dnb-text-2,currentColor)) 52%,transparent);
  }
  ${scrollScope}::-webkit-scrollbar-thumb:hover,
  ${scrollScope}::-webkit-scrollbar-thumb:active {
    background:var(--cui-accent,var(--dnb-accent,currentColor));
  }
}
@supports not selector(::-webkit-scrollbar) {
  ${scrollScope} {
    scrollbar-width:thin;
    scrollbar-color:transparent transparent;
  }
  ${scrollScope}:is(:hover,[data-cui-scrolling]) {
    scrollbar-color:color-mix(in srgb,var(--cui-muted,var(--dnb-text-2,currentColor)) 52%,transparent) transparent;
  }
}

/* R3 visual review fixes: prevent narrow-rail truncation/breaks & unify contrast */
.cui-root .cui-digest-row,
.cui-root .dnb-prose-kv-row {
  grid-template-columns: minmax(58px, max-content) minmax(0, 1fr);
}
.cui-root .cui-digest-row-key,
.cui-root .dnb-prose-kv-key {
  white-space: nowrap;
}
.cui-root .cui-head :is(.cui-head-mode, .cui-topbar-mode, .cui-mute-pill, button[aria-haspopup]) {
  flex-shrink: 0;
  white-space: nowrap;
}
html:not([data-ds-theme-source="light"]) .cui-root .dnb-text-filter-btn:not([data-active="1"]) {
  color: color-mix(in srgb, var(--cui-text) 72%, var(--cui-muted));
}
html[data-ds-theme-source="light"] .cui-root .c4-welcome p,
html[data-ds-theme-source="light"] .cui-root .c4-welcome-tiers,
html[data-ds-theme-source="light"] .cui-root .c4-stat-k,
html[data-ds-theme-source="light"] .cui-root .c4-deliver-subline {
  color: color-mix(in srgb, var(--cui-text) 72%, var(--cui-muted));
}
html[data-ds-theme-source="light"] .cui-root.c4-root[data-cui-theme="linen"] .c4-decision .c4-btn[data-tone="accent"] {
  background: var(--cui-accent);
  border-color: var(--cui-accent);
  color: #FAF9F5;
}
html[data-ds-theme-source="light"] .cui-root.c4-root[data-cui-theme="linen"] .c4-decision .c4-btn[data-tone="accent"]:hover {
  background: var(--cui-accent-hi);
  border-color: var(--cui-accent-hi);
}

/* Draggable welcome horizon compass (rides the two background wave ribbons) */
.cui-root .c4-horizon .c4-sun {
  cursor: grab;
  touch-action: none;
  transform-origin: 360px 66px;
  will-change: transform;
  outline: none;
}
.cui-root .c4-horizon .c4-sun:focus,
.cui-root .c4-horizon .c4-sun:focus-visible {
  outline: none;
}
.cui-root .c4-horizon .c4-sun[data-dragging="1"] {
  cursor: grabbing;
}
.cui-root .c4-horizon .c4-sun .cui-compass {
  cursor: inherit;
}
.cui-root .c4-horizon .c4-sun[data-dragging="1"] .cui-compass {
  transform: scale(1.06);
}
.cui-root .c4-horizon .c4-sun[data-dragging="1"] .cui-needle {
  animation: none;
}

/* ============================================================================
 * 5-Theme Brand Parity Tokens (Simple + Expert × Dark + Light × Top-layer Popovers)
 * Zero !important · Preserves Christmas ::before snow-cap · No :is() in light selectors
 * ============================================================================ */
.dnb-panel.cui-v3-host[data-cui-theme="prism"],
.c4-inspector-backdrop[data-cui-theme="prism"] {
  --cui-brand-border: linear-gradient(125deg, #4285F4 0%, #EA4335 34%, #FBBC05 66%, #34A853 100%);
  --cui-brand-border-soft: linear-gradient(125deg, rgba(66, 133, 244, 0.44) 0%, rgba(234, 67, 53, 0.34) 34%, rgba(251, 188, 5, 0.34) 66%, rgba(52, 168, 83, 0.42) 100%);
  --cui-brand-glow: 0 0 0 1px rgba(66, 133, 244, 0.16), 0 0 16px -4px rgba(66, 133, 244, 0.28), 0 0 12px -6px rgba(52, 168, 83, 0.22);
  --cui-brand-bar: linear-gradient(90deg, #4285F4 0%, #EA4335 36%, #FBBC05 68%, #34A853 100%);
  --cui-brand-title-a: #60A5FA;
  --cui-brand-title-b: #34D399;
}
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"],
html[data-ds-theme-source="light"] .c4-inspector-backdrop[data-cui-theme="prism"] {
  --cui-brand-border: linear-gradient(125deg, #2563EB 0%, #DC2626 34%, #D97706 66%, #16A34A 100%);
  --cui-brand-border-soft: linear-gradient(125deg, rgba(37, 99, 235, 0.36) 0%, rgba(220, 38, 38, 0.28) 34%, rgba(217, 119, 6, 0.28) 66%, rgba(22, 163, 74, 0.34) 100%);
  --cui-brand-glow: 0 0 0 1px rgba(37, 99, 235, 0.14), 0 0 14px -4px rgba(37, 99, 235, 0.22), 0 0 10px -6px rgba(22, 163, 74, 0.16);
  --cui-brand-bar: linear-gradient(90deg, #2563EB 0%, #DC2626 36%, #D97706 68%, #16A34A 100%);
  --cui-brand-title-a: #2563EB;
  --cui-brand-title-b: #16A34A;
}

.dnb-panel.cui-v3-host[data-cui-theme="slate"],
.c4-inspector-backdrop[data-cui-theme="slate"] {
  --cui-brand-border: linear-gradient(125deg, #2F7CF6 0%, #4BB8F0 52%, #1D6FF2 100%);
  --cui-brand-border-soft: linear-gradient(125deg, rgba(47, 124, 246, 0.42) 0%, rgba(75, 184, 240, 0.38) 52%, rgba(29, 111, 242, 0.40) 100%);
  --cui-brand-glow: 0 0 0 1px rgba(47, 124, 246, 0.18), 0 0 16px -4px rgba(75, 184, 240, 0.28);
  --cui-brand-bar: linear-gradient(90deg, #1D4ED8 0%, #2F7CF6 48%, #4BB8F0 100%);
  --cui-brand-title-a: #60A5FA;
  --cui-brand-title-b: #38BDF8;
}
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="slate"],
html[data-ds-theme-source="light"] .c4-inspector-backdrop[data-cui-theme="slate"] {
  --cui-brand-border: linear-gradient(125deg, #1E63E6 0%, #0284C7 55%, #2563EB 100%);
  --cui-brand-border-soft: linear-gradient(125deg, rgba(30, 99, 230, 0.34) 0%, rgba(2, 132, 199, 0.30) 55%, rgba(37, 99, 235, 0.32) 100%);
  --cui-brand-glow: 0 0 0 1px rgba(30, 99, 230, 0.14), 0 0 14px -4px rgba(2, 132, 199, 0.20);
  --cui-brand-bar: linear-gradient(90deg, #1E40AF 0%, #1E63E6 50%, #0284C7 100%);
  --cui-brand-title-a: #1E63E6;
  --cui-brand-title-b: #0284C7;
}

.dnb-panel.cui-v3-host[data-cui-theme="linen"],
.c4-inspector-backdrop[data-cui-theme="linen"] {
  --cui-brand-border: linear-gradient(125deg, #D97757 0%, #D4B06D 56%, #C96442 100%);
  --cui-brand-border-soft: linear-gradient(125deg, rgba(217, 119, 87, 0.44) 0%, rgba(212, 176, 109, 0.36) 56%, rgba(201, 100, 66, 0.40) 100%);
  --cui-brand-glow: 0 0 0 1px rgba(217, 119, 87, 0.18), 0 0 16px -4px rgba(212, 176, 109, 0.24);
  --cui-brand-bar: linear-gradient(90deg, #B45309 0%, #D97757 52%, #E2B86B 100%);
  --cui-brand-title-a: #E38D70;
  --cui-brand-title-b: #D4B06D;
}
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="linen"],
html[data-ds-theme-source="light"] .c4-inspector-backdrop[data-cui-theme="linen"] {
  --cui-brand-border: linear-gradient(125deg, #C96442 0%, #B88635 56%, #D97757 100%);
  --cui-brand-border-soft: linear-gradient(125deg, rgba(201, 100, 66, 0.36) 0%, rgba(184, 134, 53, 0.30) 56%, rgba(217, 119, 87, 0.34) 100%);
  --cui-brand-glow: 0 0 0 1px rgba(201, 100, 66, 0.15), 0 0 14px -4px rgba(184, 134, 53, 0.20);
  --cui-brand-bar: linear-gradient(90deg, #A14A2A 0%, #C96442 52%, #C9973E 100%);
  --cui-brand-title-a: #B35535;
  --cui-brand-title-b: #A8661D;
}

.dnb-panel.cui-v3-host[data-cui-theme="glass"],
.c4-inspector-backdrop[data-cui-theme="glass"] {
  --cui-brand-border: linear-gradient(125deg, #67D4E8 0%, rgba(255, 255, 255, 0.72) 48%, #34D399 100%);
  --cui-brand-border-soft: linear-gradient(125deg, rgba(103, 212, 232, 0.44) 0%, rgba(255, 255, 255, 0.36) 48%, rgba(52, 211, 153, 0.38) 100%);
  --cui-brand-glow: 0 0 0 1px rgba(124, 204, 230, 0.18), 0 0 16px -4px rgba(103, 212, 232, 0.28), 0 0 12px -6px rgba(52, 211, 153, 0.22);
  --cui-brand-bar: linear-gradient(90deg, #38BDF8 0%, #99F6E4 52%, #34D399 100%);
  --cui-brand-title-a: #7CCCE6;
  --cui-brand-title-b: #34D399;
}
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"],
html[data-ds-theme-source="light"] .c4-inspector-backdrop[data-cui-theme="glass"] {
  --cui-brand-border: linear-gradient(125deg, #2E6F8E 0%, #56B4D3 50%, #16A34A 100%);
  --cui-brand-border-soft: linear-gradient(125deg, rgba(46, 111, 142, 0.34) 0%, rgba(86, 180, 211, 0.30) 50%, rgba(22, 163, 74, 0.30) 100%);
  --cui-brand-glow: 0 0 0 1px rgba(46, 111, 142, 0.14), 0 0 14px -4px rgba(86, 180, 211, 0.22);
  --cui-brand-bar: linear-gradient(90deg, #2E6F8E 0%, #38BDF8 52%, #16A34A 100%);
  --cui-brand-title-a: #2E6F8E;
  --cui-brand-title-b: #15803D;
}

.dnb-panel.cui-v3-host[data-cui-theme="class"],
.c4-inspector-backdrop[data-cui-theme="class"] {
  --cui-brand-border: linear-gradient(125deg, #3B82F6 0%, #93C5FD 52%, #60A5FA 100%);
  --cui-brand-border-soft: linear-gradient(125deg, rgba(59, 130, 246, 0.34) 0%, rgba(147, 197, 253, 0.30) 52%, rgba(96, 165, 250, 0.32) 100%);
  --cui-brand-glow: 0 0 0 1px rgba(59, 130, 246, 0.16), 0 0 12px -4px rgba(96, 165, 250, 0.24);
  --cui-brand-bar: linear-gradient(90deg, #2563EB 0%, #60A5FA 100%);
  --cui-brand-title-a: #60A5FA;
  --cui-brand-title-b: #93C5FD;
}
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="class"],
html[data-ds-theme-source="light"] .c4-inspector-backdrop[data-cui-theme="class"] {
  --cui-brand-border: linear-gradient(125deg, #2563EB 0%, #60A5FA 52%, #3B82F6 100%);
  --cui-brand-border-soft: linear-gradient(125deg, rgba(37, 99, 235, 0.28) 0%, rgba(96, 165, 250, 0.26) 52%, rgba(59, 130, 246, 0.28) 100%);
  --cui-brand-glow: 0 0 0 1px rgba(37, 99, 235, 0.12), 0 0 10px -4px rgba(59, 130, 246, 0.18);
  --cui-brand-bar: linear-gradient(90deg, #2563EB 0%, #60A5FA 100%);
  --cui-brand-title-a: #2563EB;
  --cui-brand-title-b: #3B82F6;
}

/* Unified Composers (Simple + Expert; opaque themes use padding-box + border-box, glass uses native Mica below) */
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-flow .dnb-sec-bar,
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root[data-cui-theme]:not([data-cui-theme="glass"]) .cui-exp-composer,
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-prm-rim,
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-ed-composer-card {
  border: 1px solid transparent;
  background: linear-gradient(var(--c4-surface, var(--cui-card)), var(--c4-surface, var(--cui-card))) padding-box, var(--cui-brand-border-soft) border-box;
}
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-flow .dnb-sec-bar:hover,
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-flow .dnb-sec-bar:focus-within,
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root[data-cui-theme]:not([data-cui-theme="glass"]) .cui-exp-composer:hover,
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root[data-cui-theme]:not([data-cui-theme="glass"]) .cui-exp-composer:focus-within,
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-prm-rim:hover,
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-prm-rim:focus-within,
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-ed-composer-card:hover,
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-ed-composer-card:focus-within {
  border-color: transparent;
  background: linear-gradient(var(--c4-surface, var(--cui-card)), var(--c4-surface, var(--cui-card))) padding-box, var(--cui-brand-border) border-box;
  box-shadow: var(--cui-brand-glow);
}
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-holiday="xmas"]) .dnb-sec-bar:focus-within::before {
  box-shadow: var(--cui-brand-glow);
}
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-flow .dnb-sec-bar,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root[data-cui-theme]:not([data-cui-theme="glass"]) .cui-exp-composer,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-prm-rim,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-ed-composer-card {
  border: 1px solid transparent;
  background: linear-gradient(var(--c4-surface-elev, var(--cui-card)), var(--c4-surface-elev, var(--cui-card))) padding-box, var(--cui-brand-border-soft) border-box;
}
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-flow .dnb-sec-bar:hover,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-flow .dnb-sec-bar:focus-within,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root[data-cui-theme]:not([data-cui-theme="glass"]) .cui-exp-composer:hover,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root[data-cui-theme]:not([data-cui-theme="glass"]) .cui-exp-composer:focus-within,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-prm-rim:hover,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-prm-rim:focus-within,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-ed-composer-card:hover,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-ed-composer-card:focus-within {
  border-color: transparent;
  background: linear-gradient(var(--c4-surface-elev, var(--cui-card)), var(--c4-surface-elev, var(--cui-card))) padding-box, var(--cui-brand-border) border-box;
  box-shadow: var(--cui-brand-glow);
}

/* Unified Chat Feed keyboard focus (no harsh rectangle on mouse click) */
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme] .c4-page-chat .c4-feed:focus-visible {
  outline: none;
  box-shadow: var(--cui-brand-glow);
}

/* Unified Duration Progress Bars across all 5 themes */
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme] .c4-dur-fill {
  background: var(--cui-brand-bar);
}

/* Unified Deliverable Action Buttons (Fig 4 — opaque themes) */
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-file-actions button[data-primary="1"],
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-file-actions button:first-child {
  border-color: transparent;
  background: linear-gradient(var(--c4-surface), var(--c4-surface)) padding-box, var(--cui-brand-border) border-box;
  box-shadow: var(--cui-brand-glow);
}
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-file-actions button[data-primary="0"] {
  border-color: transparent;
  background: linear-gradient(var(--c4-surface), var(--c4-surface)) padding-box, var(--cui-brand-border-soft) border-box;
}
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-file-actions button:hover,
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-file-actions button:focus-visible {
  border-color: transparent;
  background: linear-gradient(var(--c4-surface), var(--c4-surface)) padding-box, var(--cui-brand-border) border-box;
  box-shadow: var(--cui-brand-glow);
}
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-file-actions button[data-primary="1"],
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-file-actions button:first-child {
  border-color: transparent;
  background: linear-gradient(var(--c4-surface-elev), var(--c4-surface-elev)) padding-box, var(--cui-brand-border) border-box;
  box-shadow: var(--cui-brand-glow);
}
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-file-actions button[data-primary="0"] {
  border-color: transparent;
  background: linear-gradient(var(--c4-surface-elev), var(--c4-surface-elev)) padding-box, var(--cui-brand-border-soft) border-box;
}
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-file-actions button:hover,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-file-actions button:focus-visible {
  border-color: transparent;
  background: linear-gradient(var(--c4-surface-elev), var(--c4-surface-elev)) padding-box, var(--cui-brand-border) border-box;
  box-shadow: var(--cui-brand-glow);
}

/* Unified Inspector Modal Tabs & Frame (Fig 3 — top-layer popover inherits .c4-inspector-backdrop) */
.c4-inspector-backdrop[data-cui-theme]:not([data-cui-theme="glass"]) .c4-detail-tab[data-active="1"],
.c4-inspector-backdrop[data-cui-theme]:not([data-cui-theme="glass"]) .c4-detail-tab[aria-selected="true"],
.c4-inspector-backdrop[data-cui-theme]:not([data-cui-theme="glass"]) .c4-detail-tab:hover {
  border-color: transparent;
  background: linear-gradient(var(--cui-card, var(--c4-surface)), var(--cui-card, var(--c4-surface))) padding-box, var(--cui-brand-border) border-box;
  box-shadow: var(--cui-brand-glow);
  color: var(--cui-text, var(--c4-text));
}
.c4-inspector-backdrop[data-cui-theme]:not([data-cui-theme="glass"]) .c4-inspector-modal {
  border-color: transparent;
  background: linear-gradient(var(--cui-panel, var(--c4-bg)), var(--cui-panel, var(--c4-bg))) padding-box, var(--cui-brand-border-soft) border-box;
}
html[data-ds-theme-source="light"] .c4-inspector-backdrop[data-cui-theme]:not([data-cui-theme="glass"]) .c4-detail-tab[data-active="1"],
html[data-ds-theme-source="light"] .c4-inspector-backdrop[data-cui-theme]:not([data-cui-theme="glass"]) .c4-detail-tab[aria-selected="true"],
html[data-ds-theme-source="light"] .c4-inspector-backdrop[data-cui-theme]:not([data-cui-theme="glass"]) .c4-detail-tab:hover {
  border-color: transparent;
  background: linear-gradient(var(--cui-card, var(--c4-surface-elev)), var(--cui-card, var(--c4-surface-elev))) padding-box, var(--cui-brand-border) border-box;
  box-shadow: var(--cui-brand-glow);
  color: var(--cui-text, var(--c4-text));
}
html[data-ds-theme-source="light"] .c4-inspector-backdrop[data-cui-theme]:not([data-cui-theme="glass"]) .c4-inspector-modal {
  border-color: transparent;
  background: linear-gradient(var(--cui-panel, var(--c4-bg)), var(--cui-panel, var(--c4-bg))) padding-box, var(--cui-brand-border-soft) border-box;
}

/* Unified Collab Chips, Model Pills, Autonomy Toggle, Tier Cards, Deliver & Entry Rows (opaque themes) */
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-collab-ribbon .c4-collab-chip:hover,
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-collab-ribbon .c4-collab-chip:focus-visible,
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-flow[data-welcome="0"] .c4-collab-ribbon .c4-collab-chip[data-active="1"],
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-collab-ribbon.is-compact .c4-collab-chip[data-active="1"] {
  border-color: transparent;
  background: linear-gradient(var(--c4-surface), var(--c4-surface)) padding-box, var(--cui-brand-border) border-box;
  box-shadow: var(--cui-brand-glow);
  color: var(--c4-text);
}
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-collab-ribbon .c4-collab-chip:hover,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-collab-ribbon .c4-collab-chip:focus-visible,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-flow[data-welcome="0"] .c4-collab-ribbon .c4-collab-chip[data-active="1"],
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-collab-ribbon.is-compact .c4-collab-chip[data-active="1"] {
  border-color: transparent;
  background: linear-gradient(var(--c4-surface-elev), var(--c4-surface-elev)) padding-box, var(--cui-brand-border) border-box;
  box-shadow: var(--cui-brand-glow);
  color: var(--c4-text);
}

.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) :is(.c4-model-pill,.c4-deliver-row,.c4-entry-row):is(:hover,:focus-visible),
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-autonomy {
  border-color: transparent;
  background: linear-gradient(var(--c4-surface), var(--c4-surface)) padding-box, var(--cui-brand-border-soft) border-box;
}
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-model-pill:hover,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-model-pill:focus-visible,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-deliver-row:hover,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-entry-row:hover,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-autonomy {
  border-color: transparent;
  background: linear-gradient(var(--c4-surface-elev), var(--c4-surface-elev)) padding-box, var(--cui-brand-border-soft) border-box;
}

.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-tier-card:hover,
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-tier-card[aria-checked="true"] {
  border-color: transparent;
  background: linear-gradient(var(--c4-surface), var(--c4-surface)) padding-box, var(--cui-brand-border) border-box;
  box-shadow: var(--cui-brand-glow);
}
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme] .c4-tier-card[aria-checked="true"][data-autonomy="collab"] .c4-tier-title {
  color: var(--cui-brand-title-a);
}
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme] .c4-tier-card[aria-checked="true"][data-autonomy="away"] .c4-tier-title {
  color: var(--cui-brand-title-b);
}
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-tier-card:hover,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-root.c4-root[data-cui-theme]:not([data-cui-theme="glass"]) .c4-tier-card[aria-checked="true"] {
  border-color: transparent;
  background: linear-gradient(var(--c4-surface-elev), var(--c4-surface-elev)) padding-box, var(--cui-brand-border) border-box;
  box-shadow: var(--cui-brand-glow);
}
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme] .c4-tier-card[aria-checked="true"][data-autonomy="collab"] .c4-tier-title {
  color: var(--cui-brand-title-a);
}
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme] .c4-tier-card[aria-checked="true"][data-autonomy="away"] .c4-tier-title {
  color: var(--cui-brand-title-b);
}

/* Expert Mode Controls — Dark + Light Brand Parity (opaque themes) */
.dnb-panel.cui-v3-host[data-cui-theme]:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-seg-btn[data-active="1"],
.dnb-panel.cui-v3-host[data-cui-theme]:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-prm-cell[data-active="1"],
.dnb-panel.cui-v3-host[data-cui-theme]:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-exp-topo-node[data-tone="active"],
.dnb-panel.cui-v3-host[data-cui-theme]:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-well-input:focus,
.dnb-panel.cui-v3-host[data-cui-theme]:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-well-textarea:focus {
  border-color: transparent;
  background: linear-gradient(var(--cui-card-hover, var(--cui-card)), var(--cui-card-hover, var(--cui-card))) padding-box, var(--cui-brand-border) border-box;
  box-shadow: var(--cui-brand-glow);
}
.dnb-panel.cui-v3-host[data-cui-theme]:not([data-dnb-skin="custom"]) .cui-seg-btn[data-active="1"]::before {
  background: var(--cui-brand-bar);
}
.dnb-panel.cui-v3-host[data-cui-theme]:not([data-dnb-skin="custom"]) .cui-btn[data-tone="primary"],
.dnb-panel.cui-v3-host[data-cui-theme]:not([data-dnb-skin="custom"]) .dnb-primary-btn {
  border-color: transparent;
  background: var(--cui-brand-bar) border-box;
  color: #FFFFFF;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.24), var(--cui-brand-glow);
}
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme]:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-seg-btn[data-active="1"],
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme]:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-prm-cell[data-active="1"],
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme]:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-exp-topo-node[data-tone="active"],
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme]:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-well-input:focus,
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme]:not([data-dnb-skin="custom"]):not([data-cui-theme="glass"]) .cui-well-textarea:focus {
  border-color: transparent;
  background: linear-gradient(var(--cui-card), var(--cui-card)) padding-box, var(--cui-brand-border) border-box;
  box-shadow: var(--cui-brand-glow);
}
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme]:not([data-dnb-skin="custom"]) .cui-btn[data-tone="primary"],
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme]:not([data-dnb-skin="custom"]) .dnb-primary-btn {
  border-color: transparent;
  background: var(--cui-brand-bar) border-box;
  color: #FFFFFF;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.24), var(--cui-brand-glow);
}

/* Native Frosted Mica Surfaces & Refractive Edges for 'glass' (zero border-box bleed-through) */
.dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme="glass"] .c4-flow .dnb-sec-bar,
.dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root[data-cui-theme="glass"] .cui-exp-composer {
  background: rgba(16, 25, 39, 0.72);
  backdrop-filter: blur(10px) saturate(125%);
  -webkit-backdrop-filter: blur(10px) saturate(125%);
  border: 1px solid rgba(154, 212, 238, 0.28);
  border-top-color: rgba(255, 255, 255, 0.34);
  border-bottom-color: rgba(86, 180, 211, 0.22);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 8px 24px -10px rgba(2, 10, 22, 0.45);
}
.dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme="glass"] .c4-flow .dnb-sec-bar:hover,
.dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme="glass"] .c4-flow .dnb-sec-bar:focus-within,
.dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root[data-cui-theme="glass"] .cui-exp-composer:hover,
.dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root[data-cui-theme="glass"] .cui-exp-composer:focus-within {
  background: rgba(18, 29, 44, 0.78);
  border-color: rgba(124, 204, 230, 0.58);
  border-top-color: rgba(255, 255, 255, 0.52);
  border-bottom-color: rgba(52, 211, 153, 0.42);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22), inset 0 -1px 0 rgba(52, 211, 153, 0.14), 0 0 18px -4px rgba(103, 212, 232, 0.28);
}
.dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme="glass"] :is(.c4-tier-card[aria-checked="true"],.c4-tier-card:hover,.c4-file-actions button[data-primary="1"],.c4-file-actions button:hover,.c4-file-actions button:focus-visible,.c4-collab-ribbon .c4-collab-chip:hover,.c4-collab-ribbon .c4-collab-chip:focus-visible,.c4-collab-ribbon .c4-collab-chip[data-active="1"],.c4-model-pill:hover,.c4-model-pill:focus-visible,.c4-deliver-row:hover,.c4-entry-row:hover,.c4-autonomy),
.c4-inspector-backdrop[data-cui-theme="glass"] .c4-detail-tab[data-active="1"],
.c4-inspector-backdrop[data-cui-theme="glass"] .c4-detail-tab[aria-selected="true"],
.c4-inspector-backdrop[data-cui-theme="glass"] .c4-detail-tab:hover,
.dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-seg-btn[data-active="1"],
.dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-exp-topo-node[data-tone="active"],
.dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-well-input:focus,
.dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-well-textarea:focus {
  background: rgba(20, 32, 48, 0.72);
  border-color: rgba(124, 204, 230, 0.46);
  border-top-color: rgba(255, 255, 255, 0.44);
  border-bottom-color: rgba(52, 211, 153, 0.34);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 0 14px -4px rgba(103, 212, 232, 0.24);
}
.dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme="glass"] .c4-file-actions button[data-primary="0"] {
  background: rgba(18, 28, 42, 0.60);
  border-color: rgba(154, 212, 238, 0.24);
  border-top-color: rgba(255, 255, 255, 0.28);
}
.c4-inspector-backdrop[data-cui-theme="glass"] .c4-inspector-modal {
  background: rgba(14, 22, 34, 0.88);
  backdrop-filter: blur(14px) saturate(125%);
  -webkit-backdrop-filter: blur(14px) saturate(125%);
  border-color: rgba(154, 212, 238, 0.28);
  border-top-color: rgba(255, 255, 255, 0.36);
}
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme="glass"] .c4-flow .dnb-sec-bar,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root[data-cui-theme="glass"] .cui-exp-composer {
  background: rgba(247, 250, 252, 0.80);
  backdrop-filter: blur(10px) saturate(118%);
  -webkit-backdrop-filter: blur(10px) saturate(118%);
  border: 1px solid rgba(46, 111, 142, 0.22);
  border-top-color: rgba(255, 255, 255, 0.90);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.92), 0 6px 18px -8px rgba(24, 38, 62, 0.10);
}
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme="glass"] .c4-flow .dnb-sec-bar:hover,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme="glass"] .c4-flow .dnb-sec-bar:focus-within,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root[data-cui-theme="glass"] .cui-exp-composer:hover,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root[data-cui-theme="glass"] .cui-exp-composer:focus-within {
  background: rgba(250, 252, 255, 0.88);
  border-color: rgba(46, 111, 142, 0.50);
  border-top-color: rgba(255, 255, 255, 0.96);
  border-bottom-color: rgba(22, 163, 74, 0.34);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.96), 0 0 14px -4px rgba(46, 111, 142, 0.22);
}
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme="glass"] .c4-tier-card[aria-checked="true"],
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme="glass"] .c4-tier-card:hover,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme="glass"] .c4-file-actions button[data-primary="1"],
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme="glass"] .c4-file-actions button:hover,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme="glass"] .c4-file-actions button:focus-visible,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme="glass"] .c4-collab-ribbon .c4-collab-chip:hover,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme="glass"] .c4-collab-ribbon .c4-collab-chip:focus-visible,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme="glass"] .c4-collab-ribbon .c4-collab-chip[data-active="1"],
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme="glass"] .c4-model-pill:hover,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme="glass"] .c4-model-pill:focus-visible,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme="glass"] .c4-deliver-row:hover,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme="glass"] .c4-entry-row:hover,
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme="glass"] .c4-autonomy,
html[data-ds-theme-source="light"] .c4-inspector-backdrop[data-cui-theme="glass"] .c4-detail-tab[data-active="1"],
html[data-ds-theme-source="light"] .c4-inspector-backdrop[data-cui-theme="glass"] .c4-detail-tab[aria-selected="true"],
html[data-ds-theme-source="light"] .c4-inspector-backdrop[data-cui-theme="glass"] .c4-detail-tab:hover,
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-seg-btn[data-active="1"],
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-exp-topo-node[data-tone="active"],
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-well-input:focus,
html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-well-textarea:focus {
  background: rgba(250, 252, 255, 0.88);
  border-color: rgba(46, 111, 142, 0.46);
  border-top-color: rgba(255, 255, 255, 0.96);
  border-bottom-color: rgba(22, 163, 74, 0.30);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.94), 0 0 12px -4px rgba(46, 111, 142, 0.20);
}
html[data-ds-theme-source="light"] body .dnb-panel.cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-cui-theme="glass"] .c4-file-actions button[data-primary="0"] {
  background: rgba(244, 248, 252, 0.72);
  border-color: rgba(46, 111, 142, 0.22);
  border-top-color: rgba(255, 255, 255, 0.88);
}
html[data-ds-theme-source="light"] .c4-inspector-backdrop[data-cui-theme="glass"] .c4-inspector-modal {
  background: rgba(247, 250, 252, 0.92);
  backdrop-filter: blur(14px) saturate(118%);
  -webkit-backdrop-filter: blur(14px) saturate(118%);
  border-color: rgba(46, 111, 142, 0.24);
  border-top-color: rgba(255, 255, 255, 0.94);
}
`
