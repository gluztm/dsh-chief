/**
 * src/client/v3/styles/pages-voice-settings.js — V3 Voice Stage, Widescreen, Native Settings & Scale Constraints
 */
export const CSS_CUI_PAGES_VOICE_SETTINGS = `
  .cui-v3-host .dnb-seg.cui-setup-language {
    flex: 1 0 100%;
    width: 100%;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    padding: 2px;
    box-sizing: border-box;
  }
  .cui-host-settings #cui-ns-session {
    min-width: 0;
    padding: 12px;
    border-radius: 10px;
    background: var(--dnb-card);
  }
  .cui-host-settings .cui-setup-field select {
    background: var(--dnb-card);
    color: var(--dnb-text);
  }
  .cui-host-settings:has(#cui-ns-session) { grid-template-columns: minmax(0, 1fr); }
  .cui-host-settings:has(#cui-ns-session) .cui-ns-row { flex-wrap: wrap; }
  .cui-setup, .cui-setup-box, .cui-setup-field, .cui-setup-field label {
    display: flex;
    flex-direction: column;
    min-width: 0;
    gap: 9px;
    font-size: 12px;
    color: var(--cui-text);
    line-height: 1.45;
  }
  .cui-setup-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    font-size: 12px;
  }
  .cui-setup-box {
    border-radius: 10px;
    border: 1px solid var(--cui-border);
    background: var(--cui-card);
    padding: 10px;
    margin: 0;
  }
  .cui-setup-field, .cui-setup-field label { gap: 3px; }
  .cui-setup-field + .cui-setup-field { border-top: 1px solid var(--cui-border); padding-top: 9px; }
  .cui-setup-title { display: block; font-size: 13px; font-weight: 500; }
  .cui-setup-hint { display: block; font-size: 11.5px; color: var(--dnb-text-2); overflow-wrap: anywhere; }
  .cui-setup-field select {
    width: 100%;
    min-width: 0;
    margin-top: 3px;
    border: 1px solid var(--cui-border);
    border-radius: 6px;
    padding: 6px;
    font: inherit;
    color: var(--cui-text);
    background: var(--dnb-elevated);
    text-overflow: ellipsis;
  }
  .cui-setup-option {
    display: flex;
    align-items: flex-start;
    gap: 7px;
    padding: 6px;
    border-radius: 6px;
    cursor: pointer;
  }
  .cui-setup-option input { margin: 3px 0 0; accent-color: var(--cui-accent); }
  .cui-setup-option[data-chosen="1"] { background: var(--cui-accent-soft, var(--dnb-fill)); }
  .cui-setup-option[data-chosen="1"] .cui-setup-title { color: var(--cui-accent); }
  .cui-setup fieldset { gap: 2px; padding: 6px; }
  .cui-setup legend { padding: 0 4px; }
  .cui-setup fieldset > .cui-setup-hint { padding: 6px; }

  /* ============================================================================
   * 10. V3 四套独立视觉架构语音界面 (slate / linen / glass / prism) + 手记箱
   * ============================================================================ */
  .dnb-panel.cui-v3-host .dnb-voice-stage.cui-voice-stage {
    background: var(--cui-panel);
    color: var(--cui-text);
    font-family: var(--cui-font-sans);
    justify-content: flex-start;
    overflow-x: hidden;
    overflow-y: auto;
    padding: 16px 16px 18px;
    gap: 10px;
  }
  .dnb-panel.cui-v3-host .cui-voice-stage .dnb-voice-stage-glow {
    inset: 0;
  }
  .dnb-panel.cui-v3-host .cui-voice-stage .dnb-voice-stage-title {
    color: var(--cui-text);
    font-family: var(--cui-font-title);
    text-shadow: none;
    letter-spacing: -0.01em;
  }
  .dnb-panel.cui-v3-host .cui-voice-stage .dnb-voice-stage-sub {
    color: var(--cui-muted);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage .dnb-voice-caption {
    background: var(--cui-card);
    border-color: var(--cui-border-strong);
    border-radius: var(--cui-card-radius);
    color: var(--cui-text);
    box-shadow: var(--cui-bevel);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage .dnb-voice-handoff-card {
    background: var(--cui-card);
    border-color: var(--cui-accent-border);
    border-radius: var(--cui-card-radius);
    color: var(--cui-text);
    box-shadow: var(--cui-shadow);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage .dnb-voice-orb {
    border-radius: 50% !important;
  }
  .dnb-panel.cui-v3-host .cui-voice-stage .dnb-voice-stage-pill-btn {
    border-radius: var(--cui-btn-radius);
    border: 1px solid var(--cui-border);
    background: var(--cui-card);
    color: var(--cui-text);
    padding: 4px 10px;
    font-size: 11px;
  }
  .dnb-panel.cui-v3-host .cui-voice-stage .dnb-voice-stage-pill-btn:hover {
    background: var(--cui-card-hover);
    border-color: var(--cui-accent-border);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage .dnb-voice-stage-pill-btn[data-active="1"] {
    background: var(--cui-accent-soft);
    border-color: var(--cui-accent);
    color: var(--cui-accent-hi);
  }
  .cui-vs-head {
    position: relative;
    z-index: 2;
    flex-shrink: 0;
  }
  .cui-vs-state-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--cui-green);
    box-shadow: 0 0 8px var(--cui-green-soft);
    flex-shrink: 0;
  }
  .cui-vs-state-dot[data-state="recording"] {
    background: var(--cui-red);
    box-shadow: 0 0 9px var(--cui-red-soft);
  }
  .cui-vs-state-dot[data-state="thinking"] {
    background: var(--cui-amber);
    box-shadow: 0 0 9px var(--cui-amber-soft);
  }
  .cui-vs-state-dot[data-state="speaking"] {
    background: var(--cui-cyan);
    box-shadow: 0 0 9px var(--cui-cyan-soft);
  }
  .cui-vs-state-dot[data-state="idle"][data-standby="1"] {
    background: var(--cui-cyan);
    box-shadow: 0 0 9px var(--cui-cyan-soft);
    opacity: 0.92;
  }
  .cui-vs-standby-heard {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    margin-top: -2px;
    padding: 3px 10px;
    border-radius: 999px;
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    color: var(--cui-muted);
    font-size: 11px;
    max-width: 88%;
  }
  .cui-vs-standby-heard > span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cui-vs-tag {
    display: inline-flex;
    align-items: center;
    padding: 1px 6px;
    border-radius: 4px;
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    color: var(--cui-muted);
    font-family: var(--cui-font-mono);
    font-size: 9.5px;
    line-height: 1.3;
  }
  .cui-vs-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 15px;
    height: 15px;
    padding: 0 4px;
    border-radius: 999px;
    background: var(--cui-accent);
    color: #f8fafc;
    font-family: var(--cui-font-mono);
    font-size: 9.5px;
    font-weight: 700;
  }

  /* Theme A: slate (原生简约 — 机械遥测与精密刻度) */
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="slate"] .cui-vs-slate-bar {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 4px 10px;
    border-radius: 6px;
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    box-shadow: var(--cui-well-shadow);
    margin-bottom: 4px;
  }
  .cui-vs-slate-mono {
    font-family: var(--cui-font-mono);
    font-size: 10.5px;
    letter-spacing: 0.06em;
    color: var(--cui-cyan);
  }
  .cui-vs-dial-ticks {
    position: absolute;
    inset: 4px;
    border-radius: 50%;
    border: 1.5px dashed var(--cui-border-strong);
    opacity: 0.65;
    pointer-events: none;
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="slate"] .dnb-voice-orb {
    border-color: var(--cui-border-strong);
    box-shadow: 0 12px 34px rgba(15, 23, 42, 0.34), inset 0 1px 0 rgba(190, 218, 255, 0.25);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="slate"] .dnb-voice-caption {
    background: var(--cui-well);
    box-shadow: var(--cui-well-shadow);
  }

  /* Theme B: linen (温润纸感 — 零霓虹陶土印章与衬线对谈室) */
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .dnb-voice-stage-glow {
    opacity: 0.24;
    background:
      radial-gradient(circle at 26% 24%, rgba(217, 119, 87, 0.24), transparent 46%),
      radial-gradient(circle at 78% 72%, rgba(212, 176, 109, 0.22), transparent 48%);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .cui-vs-ed-head {
    width: min(92%, 400px);
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding: 0 2px 6px;
    border-bottom: 0.5px solid var(--cui-border);
    margin-bottom: 4px;
  }
  .cui-vs-ed-kicker {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-family: var(--cui-font-title);
    font-size: 12.5px;
    font-weight: 600;
    color: var(--cui-text);
  }
  .cui-vs-ed-meta {
    font-family: var(--cui-font-mono);
    font-size: 10px;
    color: var(--cui-accent-hi);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .dnb-voice-orb {
    background: radial-gradient(circle at 35% 30%, rgba(217, 119, 87, 0.45), rgba(38, 38, 36, 0.72));
    border-color: var(--cui-accent-border);
    box-shadow: 0 12px 32px rgba(92, 46, 26, 0.24), inset 0 1px 2px rgba(250, 241, 232, 0.35);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .dnb-voice-orb-halo {
    background: conic-gradient(from 0deg, #D97757, #D4B06D, #8CA87E, #D97757);
    opacity: 0.38;
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .dnb-voice-orb-blob-a { background: #D97757; }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .dnb-voice-orb-blob-b { background: #D4B06D; }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .dnb-voice-orb-blob-c { background: #8CA87E; }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .dnb-voice-orb-ring,
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .dnb-voice-orb-ring-2 {
    border-color: rgba(217, 119, 87, 0.48);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .dnb-voice-caption {
    border: 0;
    border-left: 2.5px solid var(--cui-accent);
    border-radius: 0 10px 10px 0;
    background: var(--cui-card);
    font-family: var(--cui-font-title);
    text-align: left;
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .dnb-voice-stage-pill-btn {
    border-radius: 999px;
  }

  /* Theme C: glass (晨雾琉璃 — 悬浮云母胶囊 + 液态玻璃控制岛) */
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="glass"] .cui-vs-glass-pill {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 4px 11px;
    border-radius: 999px;
    border: 1px solid var(--cui-border-strong);
    background: var(--cui-card);
    backdrop-filter: blur(18px) saturate(145%);
    -webkit-backdrop-filter: blur(18px) saturate(145%);
    box-shadow: var(--cui-bevel);
  }
  .cui-vs-glass-cube {
    width: 8px;
    height: 8px;
    border-radius: 2px;
    background: var(--cui-accent);
    box-shadow: 0 0 8px var(--cui-accent-soft);
  }
  .cui-vs-glass-cube[data-state="recording"] { background: var(--cui-red); }
  .cui-vs-glass-cube[data-state="speaking"] { background: var(--cui-green); }
  .cui-vs-glass-lbl {
    font-size: 11px;
    font-weight: 500;
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="glass"] .dnb-voice-orb {
    background: rgba(22, 30, 44, 0.42);
    border-color: var(--cui-border-strong);
    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="glass"] .dnb-voice-orb {
    background: rgba(251, 253, 255, 0.72);
    border-color: rgba(255, 255, 255, 0.85);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="glass"] .cui-vs-glass-dock {
    padding: 7px 10px;
    border-radius: 16px;
    border: 1px solid var(--cui-border-strong);
    background: var(--cui-card);
    backdrop-filter: blur(18px) saturate(145%);
    -webkit-backdrop-filter: blur(18px) saturate(145%);
    box-shadow: var(--cui-shadow);
  }

  /* Theme D: prism (星夜幻想 — 四色光谱折光 + 零缝蚀刻便当盒) */
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="prism"] .cui-vs-prism-head {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 4px 10px;
    border-radius: 6px;
    border: 1px solid var(--cui-border);
    background: var(--cui-card);
    box-shadow: var(--cui-bevel);
  }
  .cui-vs-prism-dots {
    display: inline-flex;
    align-items: center;
    gap: 3px;
  }
  .cui-vs-prism-dots > span {
    width: 6px;
    height: 6px;
    border-radius: 50%;
  }
  .cui-vs-prism-title {
    font-family: var(--cui-font-mono);
    font-size: 10px;
    letter-spacing: 0.08em;
    color: var(--cui-muted);
  }
  .cui-vs-prism-code {
    font-family: var(--cui-font-mono);
    font-size: 10px;
    font-weight: 600;
    color: var(--cui-accent-hi);
  }
  .cui-vs-prism-rim {
    position: absolute;
    inset: 9px;
    border-radius: 50%;
    padding: 1.5px;
    background: var(--cui-prism-conic, conic-gradient(from 0deg, #4C8DF6, #9B72CB, #D96570, #F2B84B, #4C8DF6));
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
    -webkit-mask-composite: xor;
    mask-composite: exclude;
    opacity: 0.55;
    pointer-events: none;
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="prism"] .dnb-voice-orb-halo {
    background: var(--cui-prism-conic, conic-gradient(from 0deg, #4C8DF6, #9B72CB, #D96570, #F2B84B, #4C8DF6));
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="prism"] .dnb-voice-caption {
    border-radius: 6px;
    border-top: 1.5px solid var(--cui-magenta);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="prism"] .dnb-voice-stage-pill-btn {
    border-radius: 5px;
    font-size: 11px;
  }

  /* 独立内嵌语音手记收件箱 (.cui-voice-inbox-panel) */
  .dnb-panel.cui-v3-host .dnb-voice-inbox-card.cui-voice-inbox-panel {
    position: relative;
    z-index: 2;
    width: min(94%, 440px);
    max-height: 210px;
    display: flex;
    flex-direction: column;
    border-radius: var(--cui-card-radius);
    border: 1px solid var(--cui-border-strong);
    background: var(--cui-card);
    box-shadow: var(--cui-shadow);
    overflow: hidden;
    flex-shrink: 0;
  }
  .dnb-panel.cui-v3-host .cui-voice-inbox-panel[data-cui-theme="linen"] {
    border-left: 2.5px solid var(--cui-accent);
  }
  .dnb-panel.cui-v3-host .cui-voice-inbox-panel[data-cui-theme="glass"] {
    border-radius: 13px;
    backdrop-filter: blur(18px) saturate(145%);
    -webkit-backdrop-filter: blur(18px) saturate(145%);
  }
  .dnb-panel.cui-v3-host .cui-voice-inbox-panel[data-cui-theme="prism"] {
    border-radius: 6px;
    border-top: 1.5px solid var(--cui-cyan);
  }
  .cui-vs-inbox-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 7px 10px;
    border-bottom: 1px solid var(--cui-border);
    background: var(--cui-well);
    flex-wrap: wrap;
  }
  .cui-vs-inbox-meta {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
    color: var(--cui-text);
    flex-wrap: wrap;
  }
  .cui-vs-inbox-cnt {
    font-family: var(--cui-font-mono);
    font-size: 10px;
    color: var(--cui-muted);
  }
  .cui-vs-inbox-dir {
    padding: 5px 10px;
    font-family: var(--cui-font-mono);
    font-size: 10px;
    color: var(--cui-faint);
    border-bottom: 1px solid var(--cui-border);
    word-break: break-all;
  }
  .cui-vs-inbox-digest {
    padding: 5px 10px;
    font-size: 10.5px;
    color: var(--cui-green);
    border-bottom: 1px solid var(--cui-border);
  }
  .cui-vs-inbox-list {
    overflow-y: auto;
    max-height: 156px;
  }
  .dnb-panel.cui-v3-host .dnb-voice-inbox-row.cui-vs-inbox-row {
    border-top: 1px solid var(--cui-border);
    padding: 7px 10px;
    align-items: center;
    font-size: 11.5px;
  }
  .dnb-panel.cui-v3-host .dnb-voice-inbox-row.cui-vs-inbox-row:first-child {
    border-top: 0;
  }
  .cui-vs-inbox-empty {
    padding: 10px 12px;
    font-size: 11px;
    line-height: 1.5;
    color: var(--cui-muted);
  }

  /* 浅色去纯白保护 (单行前缀，无逗号，适配 4 套有色浅底) */
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-voice-stage .dnb-voice-stage-title {
    color: var(--cui-text);
    text-shadow: none;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-voice-stage .dnb-voice-stage-sub {
    color: var(--cui-muted);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="slate"] .dnb-voice-orb {
    background: rgba(30, 64, 132, 0.24);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .dnb-voice-orb {
    background: radial-gradient(circle at 35% 30%, rgba(201, 99, 64, 0.56), rgba(82, 62, 52, 0.72));
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="prism"] .dnb-voice-orb {
    background: rgba(68, 46, 128, 0.28);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-voice-inbox-dot {
    color: #F4F7FC;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-vs-badge {
    color: #F4F7FC;
  }

  /* ============================================================================
   * 11. 数值等宽对齐 + 全屏宽屏工作台 (max-width 1120px + 4 格 KPI + 2 列栅格)
   * ============================================================================ */
  .cui-rail-cnt,
  .cui-ed-tab-cnt,
  .cui-head-ver,
  .cui-pg-classic-meta,
  .cui-pg-ed-meta,
  .cui-pg-cdx-meta,
  .cui-pg-prm-meta,
  .cui-vs-badge,
  .cui-vs-inbox-cnt,
  .cui-voice-inbox-dot,
  .dnb-acc-badge,
  .dnb-ledger-chip-val,
  .dnb-budget-meta {
    font-variant-numeric: tabular-nums;
  }

  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-stage {
    padding: 20px 26px 72px;
  }
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-stage > .cui-kpi-grid,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-stage > .cui-page-wrap,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-stage > .dnb-view,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-stage > div,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-banner,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-slim-bar,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-ed-composer-card,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-cdx-composer-pill,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-prm-slim-box {
    max-width: 1120px;
    width: 100%;
    margin-left: auto;
    margin-right: auto;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"].dnb-main:not(.dnb-dock) .cui-stage > .cui-page-wrap,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"].dnb-main:not(.dnb-dock) .cui-stage > .dnb-view,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"].dnb-main:not(.dnb-dock) .cui-stage > div,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"].dnb-main:not(.dnb-dock) .cui-ed-composer-card,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"].dnb-main:not(.dnb-dock) .cui-ed-header-top,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"].dnb-main:not(.dnb-dock) .cui-ed-nav-tabs {
    max-width: 860px;
    width: 100%;
    margin-left: auto;
    margin-right: auto;
  }

  .cui-kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 14px;
  }
  .cui-kpi-card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
    padding: 11px 14px;
    border-radius: var(--cui-card-radius);
    border: 1px solid var(--cui-border);
    background: var(--cui-card);
    color: var(--cui-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: border-color 140ms ease, background 140ms ease;
  }
  .cui-kpi-card:hover {
    border-color: var(--cui-border-strong);
    background: var(--cui-card-hover);
  }
  .cui-kpi-card[data-active="1"] {
    border-color: var(--cui-accent-border);
  }
  .cui-kpi-label {
    font-size: 11px;
    color: var(--cui-faint);
  }
  .cui-kpi-val {
    font-size: 20px;
    font-weight: 600;
    line-height: 1.2;
    font-variant-numeric: tabular-nums;
    color: var(--cui-text);
  }
  .cui-kpi-sub {
    font-size: 11px;
    color: var(--cui-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .cui-kpi-card {
    background: rgb(22 30 44 / min(.72, calc(var(--dsh-skin-bubble-alpha, .52) * .80)));
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    border-color: var(--cui-mica-rim-soft);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .cui-kpi-card {
    background: rgb(252 253 255 / min(.80, calc(var(--dsh-skin-bubble-alpha, .58) * 1.18)));
    border-color: rgba(255, 255, 255, 0.82);
  }

  @media (max-width: 720px) {
    .cui-kpi-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  .dnb-panel.dnb-dock .cui-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  @media (min-width: 860px) {
    .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-doc-list,
    .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-mem-list {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      align-items: stretch;
    }
    .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-doc-list > [data-expanded="1"],
    .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-mem-list > [data-expanded="1"] {
      grid-column: 1 / -1;
    }
  }

  /* ============================================================================
   * 12. DSH 原生 settings.section 页样式 (.cui-host-settings / .cui-ns-*)
   * ============================================================================ */
  .cui-host-settings {
    max-width: 760px;
    margin: 0 auto;
    padding: 6px 2px 26px;
    display: grid;
    gap: 16px;
    color: #e7ecf7;
    font-size: 13px;
  }
  .cui-ns-head h2 {
    font-size: 19px;
    font-weight: 600;
    margin: 0 0 4px;
    color: #f1f5ff;
  }
  .cui-ns-head p {
    margin: 0;
    font-size: 12px;
    line-height: 1.6;
    color: #9aa7c4;
  }
  .cui-ns-section {
    border: 1px solid rgba(150, 170, 220, 0.20);
    border-radius: 12px;
    padding: 15px 18px;
    background: rgba(18, 24, 42, 0.94);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }
  html[data-ds-theme-source="light"] .cui-host-settings {
    color: #172133;
  }
  html[data-ds-theme-source="light"] .cui-ns-head h2 {
    color: #172133;
  }
  html[data-ds-theme-source="light"] .cui-ns-head p {
    color: #5b6982;
  }
  html[data-ds-theme-source="light"] .cui-ns-sec-head p {
    color: #5b6982;
  }
  html[data-ds-theme-source="light"] .cui-ns-hint {
    color: #5b6982;
  }
  html[data-ds-theme-source="light"] .cui-ns-section {
    background: rgba(246, 248, 253, 0.96);
    border-color: rgba(44, 58, 115, 0.14);
    color: #172133;
  }
  .cui-ns-sec-head h3 {
    font-size: 14px;
    font-weight: 600;
    margin: 0 0 3px;
  }
  .cui-ns-sec-head p {
    margin: 0;
    font-size: 12px;
    line-height: 1.55;
    color: #9aa7c4;
  }
  .cui-ns-body {
    margin-top: 12px;
    display: grid;
    gap: 12px;
  }
  .cui-ns-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 8px 0;
    border-top: 1px solid var(--dsw-alias-border-l1, rgba(150, 170, 220, 0.14));
  }
  .cui-ns-row:first-child {
    border-top: 0;
    padding-top: 0;
  }
  .cui-ns-row-text {
    flex: 1 1 auto;
    min-width: 0;
    display: grid;
    gap: 2px;
  }
  .cui-ns-label {
    font-size: 12.5px;
    font-weight: 500;
  }
  .cui-ns-hint {
    font-size: 11.5px;
    line-height: 1.5;
    color: #9aa7c4;
  }
  .cui-ns-grid-2 {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .cui-ns-grid-2 > :first-child:nth-last-child(odd) {
    grid-column: 1 / -1;
  }
  .cui-ns-grid-3 {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  @media (max-width: 640px) {
    .cui-ns-grid-2,
    .cui-ns-grid-3 {
      grid-template-columns: 1fr;
    }
  }
  .cui-ns-option {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    padding: 10px 12px;
    border-radius: 10px;
    border: 1px solid var(--dsw-alias-border-l2, rgba(150, 170, 220, 0.20));
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: border-color 140ms ease, background 140ms ease;
  }
  .cui-ns-option:hover {
    background: rgba(110, 140, 230, 0.06);
  }
  .cui-ns-option[data-active="1"] {
    border-color: rgba(96, 132, 235, 0.65);
    background: rgba(96, 132, 235, 0.10);
  }
  .cui-ns-radio {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    border: 1.5px solid var(--dsw-alias-border-l2, rgba(150, 170, 220, 0.45));
    margin-top: 2px;
    flex-shrink: 0;
    position: relative;
  }
  .cui-ns-option[data-active="1"] .cui-ns-radio {
    border-color: var(--dsw-alias-state-business-primary, #4b7cf0);
  }
  .cui-ns-option[data-active="1"] .cui-ns-radio::after {
    content: "";
    position: absolute;
    inset: 3px;
    border-radius: 50%;
    background: var(--dsw-alias-state-business-primary, #4b7cf0);
  }
  .cui-ns-opt-body {
    display: grid;
    gap: 3px;
    min-width: 0;
  }
  .cui-ns-opt-head {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }
  .cui-ns-opt-body b {
    font-size: 12.5px;
    font-weight: 600;
  }
  .cui-ns-opt-body > span:last-child {
    font-size: 11px;
    line-height: 1.45;
    color: var(--dsw-alias-label-tertiary, #7f8ca8);
  }
  .cui-ns-opt-body .cui-style-pill {
    font-size: 10px;
    padding: 1px 6px;
    border-radius: 999px;
    border: 1px solid var(--dsw-alias-border-l2, rgba(150, 170, 220, 0.28));
    background: rgba(150, 170, 220, 0.12);
    color: var(--dsw-alias-label-secondary, #9aa7c4);
  }
  html[data-ds-theme-source="light"] .cui-ns-opt-body .cui-style-pill {
    border-color: rgba(30, 41, 59, 0.18);
    background: rgba(30, 41, 59, 0.06);
    color: #475569;
  }
  .cui-ns-input-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .cui-ns-input {
    box-sizing: border-box;
    padding: 7px 11px;
    border-radius: 8px;
    border: 1px solid var(--dsw-alias-border-l2, rgba(150, 170, 220, 0.24));
    background: var(--dsw-alias-bg-input, rgba(0, 0, 0, 0.18));
    color: inherit;
    font-size: 12.5px;
    font-family: inherit;
    outline: none;
  }
  html[data-ds-theme-source="light"] .cui-ns-input {
    background: #E6ECF6;
    border-color: rgba(44, 58, 115, 0.20);
    color: #172133;
  }
  .cui-ns-input:focus {
    border-color: rgba(96, 132, 235, 0.8);
  }
  .cui-ns-num {
    width: 86px;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .cui-ns-chips {
    display: inline-flex;
    flex-wrap: nowrap;
    flex-shrink: 0;
    align-items: center;
    gap: 6px;
  }
  @media (max-width: 520px) {
    .cui-ns-chips {
      flex-wrap: wrap;
      flex-shrink: 1;
    }
  }
  .cui-ns-chip {
    border: 1px solid var(--dsw-alias-border-l1, rgba(150, 170, 220, 0.22));
    border-radius: 999px;
    padding: 4px 11px;
    font: inherit;
    font-size: 11.5px;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    flex-shrink: 0;
    color: inherit;
    background: transparent;
    cursor: pointer;
  }
  .cui-ns-chip:hover {
    background: rgba(110, 140, 230, 0.08);
  }
  .cui-ns-chip[data-active="1"] {
    background: rgba(96, 132, 235, 0.15);
    border-color: rgba(96, 132, 235, 0.65);
    font-weight: 500;
  }
  .cui-ns-stat-strip {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .cui-ns-stat-cell {
    padding: 8px 10px;
    border-radius: 8px;
    border: 1px solid var(--dsw-alias-border-l1, rgba(150, 170, 220, 0.14));
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 6px;
    font-size: 11.5px;
    font-variant-numeric: tabular-nums;
  }
  .cui-ns-note {
    position: sticky;
    bottom: 10px;
    justify-self: end;
    font-size: 11.5px;
    padding: 5px 12px;
    border-radius: 999px;
    background: rgba(64, 201, 119, 0.15);
    border: 1px solid rgba(64, 201, 119, 0.35);
    color: #5ee099;
  }
  html[data-ds-theme-source="light"] .cui-ns-note {
    color: #166534;
    background: rgba(22, 163, 74, 0.12);
    border-color: rgba(22, 163, 74, 0.30);
  }

  /* Progressive Disclosure: On-demand Usage Popover, Onboarding, Voice Hub & Settings Details */
  .cui-telemetry-btn {
    appearance: none;
    background: transparent;
    border: 1px solid transparent;
    border-radius: 999px;
    padding: 2px 8px;
    cursor: pointer;
    font: inherit;
    font-size: 11px;
    color: var(--cui-muted);
    font-variant-numeric: tabular-nums;
    transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
  }
  .cui-telemetry-btn:hover {
    background: var(--cui-surface-2, rgba(127, 127, 127, 0.10));
    color: var(--cui-text);
  }
  .cui-telemetry-btn[data-active="1"] {
    border-color: var(--cui-accent-border, rgba(56, 189, 248, 0.4));
    color: var(--cui-accent-hi, var(--cui-accent));
  }
  .cui-usage-popover {
    position: absolute;
    top: calc(100% + 6px);
    right: 10px;
    z-index: 60;
    width: 292px;
    padding: 10px 11px;
    border-radius: 12px;
    background: var(--cui-card, #141925);
    border: 1px solid var(--cui-border-strong, rgba(148, 163, 184, 0.24));
    box-shadow: 0 14px 36px rgba(0, 0, 0, 0.38);
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .cui-usage-popover[data-pos="bottom"] {
    top: auto;
    bottom: calc(100% + 6px);
  }
  html[data-ds-theme-source="light"] .cui-usage-popover {
    background: var(--cui-card, #F4F6FA);
    border-color: var(--cui-border-strong, rgba(30, 41, 59, 0.16));
    box-shadow: 0 14px 34px rgba(15, 23, 42, 0.14);
  }
  .cui-mode-pop-mute {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 6px 8px;
    border-radius: 8px;
    background: var(--cui-well);
    border: 1px solid var(--cui-border);
  }
  .cui-mode-pop-mute-info {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  .cui-mode-pop-mute-title {
    font-size: 11.5px;
    font-weight: 600;
    color: var(--cui-text);
  }
  .cui-mode-pop-mute-sub {
    font-size: 10px;
    color: var(--cui-muted);
    line-height: 1.35;
  }
  .cui-mode-pop-hd {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11px;
    font-weight: 600;
    color: var(--cui-text);
    padding: 0 2px;
  }
  .cui-mode-pop-scope {
    font-size: 10px;
    font-weight: 400;
    color: var(--cui-faint);
  }
  .cui-mode-pop-list {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .cui-mode-opt {
    width: 100%;
    padding: 6px 8px;
    border-radius: 8px;
    border: 1px solid var(--cui-border);
    background: transparent;
    color: var(--cui-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 2px;
    transition: background 120ms ease, border-color 120ms ease;
  }
  .cui-mode-opt:hover {
    background: var(--cui-well);
    border-color: var(--cui-border-strong);
  }
  .cui-mode-opt[data-active="1"] {
    background: var(--cui-accent-soft);
    border-color: var(--cui-accent-border);
  }
  .cui-mode-opt-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    font-size: 11.5px;
    font-weight: 600;
  }
  .cui-mode-opt[data-active="1"] .cui-mode-opt-top {
    color: var(--cui-accent-hi);
  }
  .cui-mode-opt-tag {
    font-size: 10px;
    font-weight: 500;
    color: var(--cui-accent-hi);
  }
  .cui-mode-opt-desc {
    font-size: 10.5px;
    line-height: 1.38;
    color: var(--cui-muted);
  }
  .cui-usage-section {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .cui-usage-pop-hd {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11.5px;
    font-weight: 600;
    color: var(--cui-text);
  }
  .cui-usage-pop-tok {
    font-variant-numeric: tabular-nums;
    color: var(--cui-accent);
  }
  .cui-usage-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }
  .cui-usage-cell {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 7px 9px;
    border-radius: 8px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.14));
    background: var(--cui-surface-2, rgba(255, 255, 255, 0.03));
    color: inherit;
    font: inherit;
    font-size: 11.5px;
    cursor: pointer;
    font-variant-numeric: tabular-nums;
  }
  .cui-usage-cell:hover {
    border-color: var(--cui-accent-border, rgba(56, 189, 248, 0.4));
  }
  .cui-usage-buckets {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 4px;
    flex-wrap: wrap;
    font-size: 11px;
    color: var(--cui-muted);
    font-variant-numeric: tabular-nums;
  }
  .cui-usage-bucket-item {
    cursor: help;
    padding: 1px 3px;
    border-radius: 4px;
    border-bottom: 1px dotted rgba(148, 163, 184, 0.38);
    transition: color 0.14s ease, background 0.14s ease;
  }
  .cui-usage-bucket-item:hover {
    color: var(--cui-text, inherit);
    background: var(--cui-surface-2, rgba(255, 255, 255, 0.06));
  }
  .cui-usage-advisor-row {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 6px 9px;
    border-radius: 8px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.14));
    background: var(--cui-surface-2, rgba(255, 255, 255, 0.03));
    color: inherit;
    font: inherit;
    font-size: 11.5px;
    cursor: pointer;
    font-variant-numeric: tabular-nums;
  }
  .cui-usage-advisor-row:hover {
    border-color: var(--cui-accent-border, rgba(56, 189, 248, 0.4));
  }
  .cui-usage-advisor-row[data-tone="running"] {
    border-color: var(--cui-accent, #38bdf8);
  }
  .cui-usage-advisor-row[data-tone="running"] .cui-usage-advisor-val {
    color: var(--cui-accent, #38bdf8);
  }
  .cui-usage-advisor-row[data-tone="muted"] .cui-usage-advisor-val {
    color: var(--cui-muted);
    font-weight: 500;
  }

  .cui-chief-onboarding {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
    padding: 6px 2px 2px;
  }
  .cui-chief-onb-title {
    font-size: 12.5px;
    color: var(--cui-muted);
    line-height: 1.5;
  }
  .cui-chief-onb-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .cui-chief-onb-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .cui-voice-hub-wrap {
    position: relative;
    display: inline-flex;
    align-items: center;
    flex-shrink: 0;
  }
  .cui-voice-menu {
    position: absolute;
    bottom: calc(100% + 8px);
    right: 0;
    z-index: 65;
    min-width: 214px;
    padding: 5px;
    border-radius: 11px;
    background: var(--dnb-surface-elev, #141925);
    border: 1px solid var(--dnb-border-strong, rgba(148, 163, 184, 0.25));
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.36);
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  html[data-ds-theme-source="light"] .cui-voice-menu {
    background: #F4F6FA;
    border-color: rgba(30, 41, 59, 0.16);
  }
  .dnb-pipe-details {
    margin-top: 6px;
    font-size: 11px;
    color: var(--dnb-text-3);
  }
  .dnb-pipe-details summary {
    cursor: pointer;
    user-select: none;
    padding: 4px 2px;
    font-size: 11px;
  }

  .cui-ns-sticky-nav {
    position: sticky;
    top: 0;
    z-index: 12;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding: 8px 10px;
    border-radius: 10px;
    border: 1px solid rgba(150, 170, 220, 0.22);
    background: rgba(18, 24, 42, 0.94);
    color: #e2e8f0;
    backdrop-filter: blur(8px);
  }
  html[data-ds-theme-source="light"] .cui-ns-sticky-nav {
    background: rgba(242, 245, 252, 0.96);
    border-color: rgba(44, 58, 115, 0.14);
    color: #1e293b;
  }
  .cui-ns-sticky-nav a {
    font-size: 11.5px;
    padding: 3px 10px;
    border-radius: 999px;
    border: 1px solid var(--dsw-alias-border-l1, rgba(150, 170, 220, 0.22));
    color: inherit;
    text-decoration: none;
  }
  .cui-ns-sticky-nav a:hover {
    background: rgba(110, 140, 230, 0.12);
  }
  .cui-ns-details {
    border-radius: 12px;
    border: 1px solid rgba(150, 170, 220, 0.20);
    background: rgba(18, 24, 42, 0.90);
    color: #e7ecf7;
    padding: 10px 14px;
  }
  html[data-ds-theme-source="light"] .cui-ns-details {
    background: rgba(242, 245, 252, 0.94);
    border-color: rgba(44, 58, 115, 0.14);
    color: #172133;
  }
  .cui-ns-details-sum {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    cursor: pointer;
    font-size: 13px;
    font-weight: 600;
    list-style: none;
  }
  .cui-ns-details-tag {
    font-size: 11px;
    font-weight: 500;
    opacity: 0.75;
  }
  .cui-ns-details-body {
    margin-top: 12px;
    display: grid;
    gap: 14px;
  }

  /* ============================================================================
   * 7. Class 主题内页卡片约束 + 全局三档字号内页精调
   * ========================================================================== */
  .dnb-panel.cui-v3-host[data-cui-theme="class"] .dnb-acc-card,
  .dnb-panel.cui-v3-host[data-cui-theme="class"] .dnb-six-row,
  .dnb-panel.cui-v3-host[data-cui-theme="class"] .dnb-turn-reply-item,
  .dnb-panel.cui-v3-host[data-cui-theme="class"] .dnb-qa-turn-box {
    border-radius: 8px !important;
    box-shadow: none !important;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="standard"] .dnb-acc-title {
    font-size: 13.5px;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="standard"] .dnb-editorial-goal-text,
  .dnb-panel.cui-v3-host[data-cui-scale="standard"] .dnb-bento-goal-text,
  .dnb-panel.cui-v3-host[data-cui-scale="standard"] .dnb-six-row,
  .dnb-panel.cui-v3-host[data-cui-scale="standard"] .dnb-turn-reply-item,
  .dnb-panel.cui-v3-host[data-cui-scale="standard"] .dnb-sec-reply {
    font-size: 13px;
    line-height: 1.62;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .dnb-acc-title {
    font-size: 15px !important;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .dnb-editorial-goal-text,
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .dnb-bento-goal-text,
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .dnb-six-row,
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .dnb-turn-reply-item,
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .dnb-sec-reply {
    font-size: 14.5px !important;
    line-height: 1.72;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .cui-ns-label {
    font-size: 13.5px;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .cui-ns-hint {
    font-size: 12.5px;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .cui-ns-option {
    font-size: 13.5px;
  }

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
  html[data-ds-theme-source="light"] .cui-diy-palette-card {
    background: var(--cui-t-card-bg, #ffffff);
  }
  .cui-diy-palette-card[data-active="1"] {
    border-color: var(--cui-accent-border, rgba(59, 130, 246, 0.56));
  }
  .cui-diy-mini-preview {
    display: flex;
    gap: 5px;
    height: 46px;
    padding: 5px;
    border-radius: 7px;
    background: var(--mp-bg, #141925);
    border: 1px solid rgba(255, 255, 255, 0.10);
    overflow: hidden;
  }
  .cui-diy-mp-rail {
    width: 11px;
    border-radius: 4px;
    background: rgba(255, 255, 255, 0.06);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    flex-shrink: 0;
  }
  .cui-diy-mp-dot {
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.24);
  }
  .cui-diy-mp-dot.is-on {
    background: var(--mp-accent, #7aaaf0);
  }
  .cui-diy-mp-main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .cui-diy-mp-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
  }
  .cui-diy-mp-pill {
    width: 28px;
    height: 5px;
    border-radius: 999px;
    background: var(--mp-accent, #7aaaf0);
  }
  .cui-diy-mp-dots {
    display: inline-flex;
    gap: 3px;
  }
  .cui-diy-mp-dots > span {
    width: 5px;
    height: 5px;
    border-radius: 50%;
  }
  .cui-diy-mp-card {
    flex: 1;
    border-radius: 5px;
    background: rgba(255, 255, 255, 0.06);
    padding: 5px 6px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 4px;
  }
  .cui-diy-mp-line {
    height: 3.5px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.22);
    width: 82%;
  }
  .cui-diy-mp-line.is-accent {
    background: color-mix(in srgb, var(--mp-sec, #35c98b) 75%, white);
    width: 66%;
  }
  .cui-diy-mp-line.is-short {
    width: 46%;
  }
  .cui-diy-palette-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
  }
  .cui-diy-palette-name {
    font-size: 12px;
    font-weight: 600;
    color: var(--cui-text, var(--dnb-text));
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-diy-palette-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 5px;
    margin-top: auto;
    padding-top: 2px;
  }
  .cui-diy-sort-select {
    height: 29px;
    max-width: 100%;
    padding: 0 8px;
    border-radius: 8px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.24));
    background: var(--cui-well, rgba(127, 127, 127, 0.05));
    color: var(--cui-text, var(--dnb-text));
    font: inherit;
    font-size: 11px;
    cursor: pointer;
    outline: none;
    transition: border-color 0.14s ease;
  }
  .cui-diy-sort-select:focus {
    border-color: var(--cui-accent-border, rgba(59, 130, 246, 0.48));
  }
  html[data-ds-theme-source="light"] .cui-diy-sort-select {
    background: var(--cui-t-card-bg, #ffffff);
  }
  .cui-diy-card-footer {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-top: auto;
    padding-top: 6px;
    border-top: 1px solid color-mix(in srgb, var(--cui-border, rgba(148, 163, 184, 0.2)) 65%, transparent);
  }
  .cui-diy-action-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    flex-wrap: wrap;
  }
  .cui-diy-action-primary {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
  }
  .cui-diy-act-pill {
    appearance: none;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 22px;
    padding: 0 7px;
    border-radius: 999px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.24));
    background: transparent;
    color: var(--cui-muted, var(--dnb-text-2));
    font: inherit;
    font-size: 10.5px;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
    transition: border-color 0.14s ease, background 0.14s ease, color 0.14s ease;
  }
  .cui-diy-act-pill:hover:not([data-active="1"]) {
    color: var(--cui-text, var(--dnb-text));
    border-color: var(--cui-border-strong, rgba(148, 163, 184, 0.42));
  }
  .cui-diy-act-pill[data-kind="like"][data-active="1"] {
    background: color-mix(in srgb, var(--cui-red, #ef4444) 14%, transparent);
    border-color: color-mix(in srgb, var(--cui-red, #ef4444) 48%, transparent);
    color: var(--cui-red, #ef4444);
    font-weight: 600;
  }
  .cui-diy-act-pill[data-kind="like"][data-active="1"] svg {
    fill: currentColor;
  }
  .cui-diy-act-pill[data-kind="fav"][data-active="1"] {
    background: var(--cui-amber-soft, rgba(245, 158, 11, 0.16));
    border-color: color-mix(in srgb, var(--cui-amber, #f59e0b) 48%, transparent);
    color: var(--cui-amber, #f59e0b);
    font-weight: 600;
  }
  .cui-diy-act-pill[data-kind="discuss"]:hover {
    border-color: var(--cui-accent-border, rgba(59, 130, 246, 0.48));
    color: var(--cui-accent-hi, var(--cui-accent));
  }
  .cui-diy-card-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    margin-top: auto;
    padding-top: 6px;
    border-top: 1px solid color-mix(in srgb, var(--cui-border, rgba(148, 163, 184, 0.18)) 60%, transparent);
  }
  .cui-diy-engage-compact {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    min-width: 0;
  }
  .cui-diy-ico-act {
    appearance: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 3px;
    height: 22px;
    min-width: 22px;
    padding: 0 5px;
    border-radius: 6px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--cui-muted, var(--dnb-text-3));
    font: inherit;
    font-size: 10.5px;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
    transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
  }
  .cui-diy-ico-act:hover {
    background: var(--cui-hover, rgba(148, 163, 184, 0.12));
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-diy-ico-act[data-kind="like"][data-active="1"] {
    color: var(--cui-red, #ef4444);
  }
  .cui-diy-ico-act[data-kind="like"][data-active="1"] svg {
    fill: currentColor;
  }
  .cui-diy-ico-act[data-kind="fav"][data-active="1"] {
    color: var(--cui-amber, #f59e0b);
  }
  .cui-diy-ico-act[data-kind="discuss"]:hover {
    color: var(--cui-accent-hi, var(--cui-accent));
  }
  .cui-diy-wp-preview {
    position: relative;
    height: 46px;
    border-radius: 7px;
    border: 1px solid rgba(255, 255, 255, 0.10);
    overflow: hidden;
    display: flex;
    align-items: flex-end;
    padding: 5px;
    box-sizing: border-box;
  }
  .cui-diy-wp-preview-scrim {
    width: 100%;
    padding: 4px 6px;
    border-radius: 5px;
    background: rgba(15, 23, 42, 0.34);
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .cui-diy-wp-preview-bar {
    height: 3.5px;
    width: 68%;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.68);
  }
  .cui-diy-wp-preview-bar.is-short {
    width: 42%;
    background: rgba(255, 255, 255, 0.36);
  }
  .cui-diy-wp-preset-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }
  .cui-diy-wp-chip {
    appearance: none;
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 5px 7px;
    border-radius: 8px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.22));
    background: transparent;
    color: var(--cui-text, var(--dnb-text));
    font: inherit;
    font-size: 11px;
    text-align: left;
    cursor: pointer;
    transition: border-color 0.14s ease, background 0.14s ease;
  }
  .cui-diy-wp-chip:hover {
    border-color: var(--cui-border-strong, rgba(148, 163, 184, 0.42));
  }
  .cui-diy-wp-chip[data-active="1"] {
    border-color: var(--cui-accent-border, rgba(59, 130, 246, 0.52));
    background: var(--cui-accent-soft, rgba(59, 130, 246, 0.12));
    font-weight: 600;
  }
  .cui-diy-wp-swatch {
    width: 22px;
    height: 22px;
    border-radius: 5px;
    border: 1px solid rgba(255, 255, 255, 0.14);
    flex-shrink: 0;
  }
  .cui-diy-wp-label {
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-diy-inspect-box {
    padding: 6px 8px;
    border-radius: 7px;
    background: var(--cui-panel-2, rgba(127, 127, 127, 0.06));
    border: 1px solid color-mix(in srgb, var(--cui-border, rgba(148, 163, 184, 0.2)) 75%, transparent);
    font-size: 10.5px;
    line-height: 1.45;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .cui-diy-inspect-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .cui-diy-inspect-tags > code {
    padding: 1px 5px;
    border-radius: 4px;
    background: rgba(148, 163, 184, 0.14);
    font-family: var(--cui-font-mono, monospace);
    font-size: 10px;
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-diy-inspect-prompt {
    display: flex;
    flex-direction: column;
    gap: 2px;
    color: var(--cui-muted, var(--dnb-text-2));
  }
  .cui-diy-inspect-prompt > code {
    font-family: var(--cui-font-mono, monospace);
    font-size: 10px;
    color: var(--cui-accent-hi, var(--cui-accent));
  }
  .cui-diy-studio-rail {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
    padding: 6px 8px;
    border-radius: 10px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.2));
    background: var(--cui-panel-2, rgba(127, 127, 127, 0.04));
  }
  .cui-diy-studio-chip {
    appearance: none;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 25px;
    padding: 0 9px;
    border-radius: 999px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.24));
    background: transparent;
    color: var(--cui-muted, var(--dnb-text-2));
    font: inherit;
    font-size: 11px;
    font-weight: 500;
    cursor: pointer;
    transition: border-color 0.14s ease, color 0.14s ease, background 0.14s ease;
  }
  .cui-diy-studio-chip:hover {
    border-color: var(--cui-accent-border, rgba(59, 130, 246, 0.45));
    color: var(--cui-text, var(--dnb-text));
    background: var(--cui-accent-soft, rgba(59, 130, 246, 0.08));
  }
  .cui-diy-studio-chip[data-active="1"] {
    border-color: var(--cui-accent-border, rgba(59, 130, 246, 0.55));
    background: var(--cui-accent-soft, rgba(59, 130, 246, 0.14));
    color: var(--cui-accent-hi, var(--cui-accent));
    font-weight: 600;
    cursor: default;
  }
  .cui-wall-packs, .cui-wall-grid {
    min-width: 0;
    width: 100%;
    box-sizing: border-box;
    color: var(--cui-text);
    font: 400 12px/1.45 var(--cui-font-sans);
  }
  .cui-wall-heading, .cui-wall-main, .cui-wall-scope, .cui-wall-details summary {
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .cui-wall-main {
    align-items: flex-start;
    gap: 10px;
    margin-bottom: 12px;
  }
  .cui-wall-heading {
    margin: 3px 0 9px;
    font: 500 13px/1.5 var(--cui-font-title);
  }
  .cui-wall-heading > svg { color: var(--cui-accent-hi); }
  .cui-wall-heading > span {
    margin-left: auto;
    color: var(--cui-muted);
    font: 400 11px var(--cui-font-sans);
    font-variant-numeric: tabular-nums;
  }
  .cui-wall-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 232px), 1fr));
    gap: 10px;
    align-items: stretch;
    container-type: inline-size;
  }
  .cui-wall-custom { padding: 10px; }
  .cui-wall-tile {
    --wall-fg: var(--cui-muted);
    --wall-fill: var(--cui-well);
    --wall-line: var(--cui-border);
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: 12px 12px 10px;
    background: var(--cui-card);
    border: 1px solid var(--wall-line);
    border-radius: var(--cui-card-radius);
    transition: border-color 0.14s ease, background 0.14s ease;
    container-type: inline-size;
  }
  .cui-wall-tile[data-active="1"] {
    --wall-fg: var(--cui-accent-hi);
    --wall-fill: var(--cui-accent-soft);
    --wall-line: var(--cui-accent-border);
  }
  .cui-wall-tile:focus-within, .cui-wall-tile:hover { border-color: var(--cui-border-strong); }
  .cui-wall-mark {
    display: grid;
    place-items: center;
    flex: 0 0 30px;
    height: 30px;
    background: var(--wall-fill);
    color: var(--wall-fg);
    border-radius: var(--cui-radius);
  }
  .cui-wall-tile[data-active="0"] .cui-wall-mark { opacity: 0.72; }
  .cui-wall-title {
    display: flex;
    flex-direction: column;
    gap: 3px;
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
    font: 600 13px/1.4 var(--cui-font-title);
  }
  .cui-wall-name, .cui-wall-parts {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }
  .cui-wall-parts {
    margin: 0;
    color: var(--cui-muted);
    font: 400 11.5px/1.45 var(--cui-font-sans);
  }
  .cui-wall-title small {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 6px;
    color: var(--cui-muted);
    font: 400 11px/1.45 var(--cui-font-sans);
  }
  .cui-wall-merged {
    padding: 0 6px;
    border: 1px solid var(--cui-border);
    border-radius: 99px;
    background: var(--cui-well);
    font-size: 10.5px;
    line-height: 16px;
    font-variant-numeric: tabular-nums;
  }
  .cui-wall-tools {
    display: flex;
    align-items: center;
    gap: 2px;
    flex-shrink: 0;
    margin: -3px -4px 0 0;
  }
  .cui-wall-main button {
    display: inline-grid;
    place-items: center;
    min-width: 26px;
    height: 26px;
    padding: 0 4px;
    background: transparent;
    color: var(--cui-muted);
    border: 0;
    border-radius: var(--cui-btn-radius);
    font: 400 11px var(--cui-font-sans);
    cursor: pointer;
  }
  .cui-wall-main .cui-wall-pick {
    min-width: 17px;
    height: 17px;
    padding: 0;
    border: 1px solid var(--cui-border-strong);
    border-radius: 5px;
  }
  .cui-wall-pick[aria-pressed="false"] svg { opacity: 0; }
  .cui-wall-main .cui-wall-pick:is(:hover,[aria-pressed="true"]) {
    background: var(--cui-accent-soft);
    color: var(--cui-accent-hi);
    border-color: var(--cui-accent);
  }
  .cui-wall-main .cui-wall-remove:is(:hover,:focus-visible) {
    background: var(--cui-red-soft);
    color: var(--cui-red);
  }
  .cui-wall-foot {
    position: relative;
    margin-top: auto;
    padding-top: 10px;
    border-top: 1px solid var(--cui-border);
  }
  .cui-wall-scope {
    position: absolute;
    top: 10px;
    left: 0;
    background: var(--wall-fill);
    color: var(--wall-fg);
    border: 1px solid var(--wall-line);
    border-radius: var(--cui-btn-radius);
    font-size: 11px;
    font-weight: 500;
    gap: 5px;
    height: 26px;
    box-sizing: border-box;
    padding: 0 7px;
  }
  .cui-wall-scope .cui-wall-down, .cui-wall-details[open] summary svg { transform: rotate(90deg); }
  .cui-wall-scope select {
    position: absolute;
    inset: 0;
    opacity: 0;
    width: 100%;
    height: 100%;
    cursor: pointer;
  }
  .cui-wall-scope:hover { border-color: var(--cui-accent); }
  .cui-wall-scope:focus-within, .cui-wall-tile :is(button,summary):focus-visible {
    outline: 2px solid var(--cui-accent);
    outline-offset: 2px;
  }
  .cui-wall-details summary {
    margin-left: auto;
    width: fit-content;
    min-height: 26px;
    color: var(--cui-muted);
    font-size: 11px;
    gap: 3px;
    cursor: pointer;
    list-style: none;
  }
  .cui-wall-details summary:hover { color: var(--cui-accent-hi); }
  .cui-wall-body {
    display: grid;
    gap: 4px;
    padding-top: 9px;
    margin-top: 8px;
    border-top: 1px solid var(--cui-border);
    font-size: 11px;
    color: var(--cui-muted);
    overflow-wrap: anywhere;
  }
  .cui-wall-body code { font: 400 11px/1.5 var(--cui-font-mono); white-space: pre-wrap; }
  .cui-wall-empty { color: var(--cui-muted); font-size: 12px; padding-bottom: 6px; }
  [data-cui-theme="class"] .cui-wall-scope { border-radius: 99px; }
  [data-cui-theme="slate"] .cui-wall-tile { border-inline-start: 3px solid var(--wall-line); }
  [data-cui-theme="slate"] .cui-wall-tile[data-active="1"] { border-inline-start-color: var(--cui-accent); }
  [data-cui-theme="linen"] .cui-wall-tile {
    background: transparent;
    border: 0;
    border-top: 1px solid var(--cui-border-strong);
    border-radius: 0;
    padding-inline: 5px;
  }
  [data-cui-theme="linen"] .cui-wall-foot { border-top-style: dashed; }
  [data-cui-theme="linen"] .cui-wall-title { font-size: 14px; }
  [data-cui-theme="linen"] .cui-wall-mark { background: transparent; flex-basis: 21px; }
  [data-cui-theme="glass"] .cui-wall-mark { border-radius: 50%; }
  [data-cui-theme="glass"] .cui-wall-tile[data-active="1"] {
    background: color-mix(in srgb, var(--cui-accent) 6%, var(--cui-card));
  }
  [data-cui-theme="prism"] .cui-wall-grid { gap: 8px; }
  [data-cui-theme="prism"] .cui-wall-tile { border-radius: 2px; border-top: 2px solid var(--wall-line); }
  [data-cui-theme="prism"] .cui-wall-tile[data-active="1"] { border-top-color: var(--cui-accent); }
  @container (max-width: 187px) {
    .cui-wall-foot .cui-wall-scope { position: relative; top: 0; width: fit-content; }
    .cui-wall-details summary { margin-left: 0; }
    .cui-wall-main { flex-wrap: wrap; }
    .cui-wall-title { min-width: 80px; }
  }
  .cui-free-palette {
    display: flex;
    flex-direction: column;
    gap: 9px;
    min-width: 0;
    container-type: inline-size;
  }
  .cui-free-palette .dnb-diy-color-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    border-top: 1px solid var(--dnb-border);
    padding-top: 10px;
  }
  .cui-free-palette .dnb-diy-slot-btn { border-radius: var(--cui-btn-radius, 8px); }
  .cui-free-palette .dnb-diy-color-input { width: 32px; height: 26px; }
  .cui-free-palette :is(.dnb-diy-chip, .dnb-input) { min-width: 0; font-size: 11px; }
  @container (max-width: 438px) {
    .cui-free-palette .dnb-diy-color-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  .dnb-diy-tab {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
  }
  .cui-diy-market-toolbar {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }
  .cui-diy-search-wrap {
    flex: 1 1 160px;
    min-width: 0;
    position: relative;
    display: flex;
    align-items: center;
  }
  .cui-diy-search-ico {
    position: absolute;
    left: 9px;
    color: var(--cui-faint, var(--dnb-text-3));
    pointer-events: none;
  }
  .cui-diy-search-input {
    width: 100%;
    height: 29px;
    padding: 0 26px 0 27px;
    border-radius: 8px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.22));
    background: var(--cui-well, rgba(127, 127, 127, 0.04));
    color: var(--cui-text, var(--dnb-text));
    font: inherit;
    font-size: 11.5px;
    box-sizing: border-box;
    outline: none;
    transition: border-color 0.14s ease;
  }
  .cui-diy-search-input:focus {
    border-color: var(--cui-accent-border, rgba(59, 130, 246, 0.45));
  }
  html[data-ds-theme-source="light"] .cui-diy-search-input {
    background: var(--cui-t-card-bg, #ffffff);
  }
  .cui-diy-search-clear {
    position: absolute;
    right: 5px;
    appearance: none;
    border: none;
    background: transparent;
    color: var(--cui-faint, var(--dnb-text-3));
    cursor: pointer;
    padding: 2px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 4px;
  }
  .cui-diy-search-clear:hover {
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-diy-filter-pills {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
  }
  .cui-diy-filter-pill {
    appearance: none;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 24px;
    padding: 0 8px;
    border-radius: 999px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.22));
    background: transparent;
    color: var(--cui-muted, var(--dnb-text-2));
    font: inherit;
    font-size: 11px;
    cursor: pointer;
    transition: border-color 0.14s ease, background 0.14s ease, color 0.14s ease;
  }
  .cui-diy-filter-pill:hover:not([data-active="1"]) {
    color: var(--cui-text, var(--dnb-text));
    border-color: var(--cui-border-strong, rgba(148, 163, 184, 0.4));
  }
  .cui-diy-filter-pill[data-active="1"] {
    background: var(--cui-accent-soft, rgba(59, 130, 246, 0.14));
    border-color: var(--cui-accent-border, rgba(59, 130, 246, 0.48));
    color: var(--cui-accent-hi, var(--cui-accent));
    font-weight: 600;
  }
  .cui-diy-filter-cnt {
    font-family: var(--cui-font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 10px;
    opacity: 0.78;
  }
  .cui-diy-market-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(218px, 100%), 1fr));
    gap: 8px;
  }
  .cui-diy-market-card {
    display: flex;
    flex-direction: column;
    gap: 7px;
    min-width: 0;
    padding: 9px 10px;
    border-radius: 10px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.22));
    background: var(--cui-well, rgba(127, 127, 127, 0.04));
    transition: border-color 0.14s ease;
  }
  html[data-ds-theme-source="light"] .cui-diy-market-card {
    background: var(--cui-t-card-bg, #ffffff);
  }
  .cui-diy-market-card:hover {
    border-color: var(--cui-border-strong, rgba(148, 163, 184, 0.42));
  }
  .cui-diy-market-card[data-active="1"] {
    border-color: var(--cui-accent-border, rgba(59, 130, 246, 0.56));
  }
  .cui-diy-market-head {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .cui-diy-market-ico {
    width: 28px;
    height: 28px;
    border-radius: 8px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: var(--cui-accent-soft, rgba(59, 130, 246, 0.12));
    color: var(--cui-accent-hi, var(--cui-accent));
    flex-shrink: 0;
  }
  .cui-diy-market-title-wrap {
    display: flex;
    flex-direction: column;
    min-width: 0;
    flex: 1;
    gap: 1px;
  }
  .cui-diy-market-title {
    font-size: 12px;
    font-weight: 600;
    color: var(--cui-text, var(--dnb-text));
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-diy-market-meta {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 10.5px;
    color: var(--cui-muted, var(--dnb-text-3));
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-diy-market-desc {
    margin: 0;
    font-size: 11px;
    line-height: 1.45;
    color: var(--cui-muted, var(--dnb-text-2));
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    overflow-wrap: anywhere;
  }
  .cui-diy-market-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    margin-top: auto;
    padding-top: 4px;
    border-top: 1px solid color-mix(in srgb, var(--cui-border, rgba(148, 163, 184, 0.2)) 65%, transparent);
  }
  .cui-diy-market-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 20px 14px;
    border-radius: 10px;
    border: 1px dashed var(--cui-border, rgba(148, 163, 184, 0.28));
    color: var(--cui-muted, var(--dnb-text-3));
    font-size: 11.5px;
    text-align: center;
  }

  /* Bridge --dnb-* tokens inside DSH host settings container so embedded STT & Extension panels match host dark/light theme */
  .cui-host-settings {
    --dnb-card: var(--dsw-alias-card-fill, var(--dsw-alias-bg-layer-1, rgba(128, 128, 136, 0.08)));
    --dnb-card-hover: var(--dsw-alias-card-fill-hover, var(--dsw-alias-bg-layer-2, rgba(128, 128, 136, 0.13)));
    --dnb-fill: var(--dsw-alias-fill-l1, var(--dsw-alias-bg-layer-2, rgba(120, 120, 128, 0.16)));
    --dnb-popover: var(--dsw-alias-bg-elevated, var(--dsw-alias-bg-layer-3, #252528));
    --dnb-border: var(--dsw-alias-border-l1, rgba(128, 128, 136, 0.20));
    --dnb-border-strong: var(--dsw-alias-border-l2, rgba(128, 128, 136, 0.30));
    --dnb-text: var(--dsw-alias-label-primary, #f2f2f7);
    --dnb-text-2: var(--dsw-alias-label-secondary, rgba(235, 235, 245, 0.72));
    --dnb-text-3: var(--dsw-alias-label-tertiary, rgba(235, 235, 245, 0.48));
    --dnb-accent: var(--dsw-alias-state-business-primary, #2563eb);
    --dnb-primary-bg: #2563eb;
    --dnb-primary-bg-hover: #1d4ed8;
    --dnb-primary-fg: #ffffff;
  }
  html[data-ds-theme-source="light"] .cui-host-settings {
    --dnb-card: #f2f5f9;
    --dnb-card-hover: #e9eef5;
    --dnb-fill: rgba(15, 23, 42, 0.082);
    --dnb-popover: #f4f6fa;
    --dnb-border: #c5d0df;
    --dnb-border-strong: #a7b6cb;
    --dnb-text: #0f172a;
    --dnb-text-2: #334155;
    --dnb-text-3: #52627a;
  }
  .cui-host-settings select.dnb-select,
  .cui-host-settings .dnb-input {
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
    border: 1px solid var(--dnb-border);
    border-radius: 8px;
    background: var(--dnb-card);
    color: var(--dnb-text);
    font: inherit;
    font-size: 12.5px;
  }
  .cui-host-settings select.dnb-select {
    height: 30px;
    min-height: 30px;
    padding: 0 24px 0 10px;
  }
  .cui-host-settings .dnb-input {
    padding: 6px 10px;
  }
  .cui-host-settings select.dnb-select option {
    background: var(--dnb-popover);
    color: var(--dnb-text);
  }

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
    border-left: 3px solid var(--cui-green, #34d399) !important;
    background: color-mix(in srgb, var(--cui-green, #34d399) 6%, var(--cui-card));
  }
  .cui-v3-host .dnb-squad-sub-grid .dnb-squad-sub-card[data-hot="1"] {
    border-color: color-mix(in srgb, var(--cui-amber, #f59e0b) 55%, var(--cui-border));
    border-left: 3px solid var(--cui-amber, #f59e0b) !important;
    background: color-mix(in srgb, var(--cui-amber, #f59e0b) 8%, var(--cui-card));
  }
  html[data-ds-theme-source="light"] .cui-v3-host .dnb-squad-sub-grid .dnb-squad-sub-card[data-running="1"] {
    border-color: rgba(16, 185, 129, 0.55) !important;
    border-left: 3px solid #059669 !important;
    background: rgba(236, 253, 245, 0.96) !important;
  }
  html[data-ds-theme-source="light"] .cui-v3-host .dnb-squad-sub-grid .dnb-squad-sub-card[data-hot="1"] {
    border-color: rgba(245, 158, 11, 0.58) !important;
    border-left: 3px solid #d97706 !important;
    background: rgba(255, 251, 235, 0.98) !important;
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
