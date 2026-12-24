/**
 * src/client/v3/styles/core/glass-prism-top.js — Extracted from v3/styles/pages-core.js.
 */
export const CSS_CUI_CORE_GLASS_PRISM_TOP = `
  /* ============================================================================
   * 4. THEME C: 晨雾琉璃 ('glass') 云母玻璃与终端舱内页精装
   * ============================================================================ */
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-card,
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-card[data-tone],
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-card.dnb-wall-box {
    border-radius: 12px;
    border: 1px solid var(--cui-mica-rim-soft);
    background: var(--cui-mica-card-raised);
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
    box-shadow: var(--cui-mica-edge), 0 4px 16px rgba(2, 14, 10, 0.16);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-card {
    background: var(--cui-mica-card-raised);
    border-color: var(--cui-mica-rim-soft);
    box-shadow: var(--cui-mica-edge), 0 3px 14px rgba(14, 46, 34, 0.06);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-card[data-tone] {
    background: var(--cui-mica-card-raised);
    border-color: var(--cui-mica-rim-soft);
    box-shadow: var(--cui-mica-edge), 0 3px 14px rgba(14, 46, 34, 0.06);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-card.dnb-obj-card {
    background: var(--cui-mica-card-raised);
    border-color: var(--cui-mica-rim-soft);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-card.dnb-board-card {
    background: var(--cui-mica-card-raised);
    border-color: var(--cui-mica-rim-soft);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-card.dnb-handoff-card {
    background: var(--cui-mica-card-raised);
    border-color: var(--cui-mica-rim-soft);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-card.dnb-qa-section {
    background: var(--cui-mica-card-raised);
    border-color: var(--cui-mica-rim-soft);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-head {
    background: var(--dnb-head-tint);
    border-bottom: 1px solid var(--cui-border);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-editorial-goal,
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-six-row,
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-qa-turn-box {
    border-radius: 10px;
    border: 1px solid var(--cui-border-strong);
    background: var(--cui-well);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-qa-turn-box {
    margin: 7px 8px;
    padding: 8px 10px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-turn-reply-item {
    border-radius: 8px;
    border: 1px solid var(--cui-border-strong);
    background: var(--cui-mica-card);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-sec-shell {
    border-radius: 22px;
    border: 1px solid var(--cui-mica-rim);
    background: var(--cui-well);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-sec-shell[data-multiline="1"] {
    border-radius: 16px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-sec-send {
    border-radius: 50%;
    background: var(--dnb-primary-bg);
    color: var(--dnb-primary-fg);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-sec-chip {
    border-radius: 8px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-sec-chip[data-active="1"] {
    background: var(--dnb-primary-bg);
    border-color: var(--dnb-primary-bg);
    color: var(--dnb-primary-fg);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-bento-hero,
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-canvas,
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-beam-drawer {
    border-radius: 12px;
    border: 1px solid var(--dnb-canvas-border, var(--cui-mica-rim-soft));
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-flow-stage {
    border-radius: 10px;
    background: var(--cui-mica-card);
    border: 1px solid var(--cui-mica-rim-soft);
    box-shadow: var(--cui-mica-edge);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-flow-stage {
    background: var(--cui-mica-card);
    border-color: var(--cui-mica-rim-soft);
    box-shadow: var(--cui-mica-edge);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-liquid-canvas {
    border-radius: 14px;
    border: 1px solid var(--cui-mica-rim-soft);
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-liquid-membrane {
    border-radius: 12px;
    border: 1px solid var(--cui-border-strong);
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-preset-card,
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-ledger-chip,
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-safety-banner,
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-bound-quickbar {
    border-radius: 10px;
    background: var(--cui-mica-card);
    border: 1px solid var(--cui-mica-rim-soft);
    box-shadow: var(--cui-mica-edge);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-preset-card {
    background: var(--cui-mica-card);
    border-color: var(--cui-mica-rim-soft);
    box-shadow: var(--cui-mica-edge);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-preset-card[data-active="1"] {
    background: color-mix(in srgb, var(--cui-accent) 14%, var(--cui-card));
    border-color: var(--cui-accent);
    box-shadow: 0 0 0 1px var(--cui-accent), 0 2px 10px color-mix(in srgb, var(--cui-accent) 18%, transparent);
    color: var(--cui-text);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-preset-card[data-active="1"] {
    background: color-mix(in srgb, var(--cui-accent) 15%, var(--cui-card));
    border-color: var(--cui-accent);
    box-shadow: 0 0 0 1px var(--cui-accent), 0 2px 10px color-mix(in srgb, var(--cui-accent) 16%, transparent);
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-preset-card[data-active="1"] .dnb-preset-title {
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-preset-card[data-active="1"] .dnb-preset-desc {
    color: var(--cui-muted);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-preset-card[data-active="1"] .dnb-preset-tag {
    color: var(--cui-accent);
    border-color: var(--cui-accent-border);
    background: var(--cui-accent-soft);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-budget-fill {
    background: var(--cui-green);
  }

  /* ============================================================================
   * 5. THEME D: 星夜幻想 ('prism') 零缝蚀刻便当盒 + 四色棱镜折光内页精装
   * ============================================================================ */
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-acc-card,
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-acc-card[data-tone],
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-acc-card.dnb-wall-box {
    border-radius: 6px;
    border: 1px solid var(--cui-border);
    background: var(--cui-card);
    box-shadow: var(--cui-bevel);
    overflow: hidden;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-acc-card:has(.dnb-more-menu) {
    overflow: visible;
    z-index: 20;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-acc-card[data-open="1"] {
    position: relative;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-acc-card[data-open="1"]::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 1.5px;
    background: var(--cui-prism-grad);
    opacity: 0.78;
    pointer-events: none;
    z-index: 2;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-acc-card[data-open="1"] > .dnb-acc-head {
    border-bottom: 1px solid var(--cui-border);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-six-brief {
    display: flex;
    flex-direction: column;
    gap: 0;
    border: 1px solid var(--cui-border);
    border-radius: 6px;
    overflow: hidden;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-six-row {
    border-radius: 0 !important;
    border: none;
    border-bottom: 1px solid var(--cui-border);
    background: var(--cui-well);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-six-row:last-child {
    border-bottom: none;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-editorial-goal {
    border-radius: 6px;
    border: 1px solid var(--cui-border);
    border-top: 2px solid var(--cui-magenta);
    background: var(--cui-well);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-qa-turn-box {
    margin: 0;
    border-radius: 0 !important;
    border: none;
    border-bottom: 1px solid var(--cui-border);
    padding: 9px 10px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-turn-reply-item {
    border-radius: 4px;
    border: 1px solid var(--cui-border);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-sec-shell {
    border-radius: 6px;
    border: 1px solid var(--cui-border);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-sec-send {
    border-radius: 5px;
    background: var(--cui-prism-grad);
    color: #FFFFFF;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-bento-hero {
    position: relative;
    overflow: hidden;
    border-radius: 6px;
    border: 1px solid var(--cui-border);
    box-shadow: var(--cui-bevel);
  }
`
