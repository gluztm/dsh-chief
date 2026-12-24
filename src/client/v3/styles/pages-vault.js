/**
 * src/client/v3/styles/pages-vault.js — Memory/Docs Dual-Track, Tooltips, Scope Menu & Identity Header
 */
export const CSS_CUI_PAGES_VAULT = `
  /* ============================================================================
   * 6. 记忆 (随身轻便签 + 活力条) VS 档案 (双层工程卷宗 + 桌面在用横带) 差异化视觉
   * ============================================================================ */

  /* 6.1 助手记忆: 轻便签脉络流 */
  .cui-mem-list {
    gap: 5px;
  }
  .cui-mem-note-head {
    flex-direction: row;
    align-items: stretch;
    gap: 9px;
    padding: 8px 10px;
  }
  .cui-mem-stem {
    width: 3px;
    border-radius: 99px;
    flex-shrink: 0;
    background: var(--cui-cyan);
    opacity: 0.85;
  }
  .cui-mem-stem[data-cat="rule"] {
    background: var(--cui-red);
  }
  .cui-mem-stem[data-cat="decision"] {
    background: var(--cui-accent-hi);
  }
  .cui-mem-stem[data-cat="lesson"] {
    background: var(--cui-amber);
  }
  .cui-mem-stem[data-cat="bond"] {
    background: var(--cui-magenta);
  }
  .cui-mem-note-main {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .cui-mem-note-title {
    font-size: 12.25px;
    font-weight: 500;
  }
  .cui-mem-cat-txt {
    font-size: 10px;
    color: var(--cui-faint);
    white-space: nowrap;
  }
  .cui-mem-vital {
    position: relative;
    width: 32px;
    height: 5px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--cui-well) 60%, transparent);
    border: 1px solid color-mix(in srgb, var(--cui-border) 82%, transparent);
    overflow: hidden;
    flex-shrink: 0;
  }
  .cui-mem-vital-fill {
    display: block;
    height: 100%;
    border-radius: 999px;
    background: linear-gradient(90deg, #22c55e, #4ade80);
    transition: width 180ms ease, background 180ms ease;
  }
  .cui-mem-vital-fill[data-level="low"] {
    background: linear-gradient(90deg, #ef4444, #f87171);
    box-shadow: 0 0 6px rgba(248, 113, 113, 0.35);
  }
  .cui-mem-vital-fill[data-level="orange"] {
    background: linear-gradient(90deg, #f97316, #fb923c);
    box-shadow: 0 0 6px rgba(251, 146, 60, 0.32);
  }
  .cui-mem-vital-fill[data-level="yellow"] {
    background: linear-gradient(90deg, #eab308, #facc15);
    box-shadow: 0 0 6px rgba(250, 204, 21, 0.30);
  }
  .cui-mem-vital-fill[data-level="high"] {
    background: linear-gradient(90deg, #22c55e, #4ade80);
    box-shadow: 0 0 6px rgba(74, 222, 128, 0.30);
  }
  html[data-ds-theme-source="light"] .cui-mem-vital-fill[data-level="low"] {
    background: #dc2626;
    box-shadow: none;
  }
  html[data-ds-theme-source="light"] .cui-mem-vital-fill[data-level="orange"] {
    background: #ea580c;
    box-shadow: none;
  }
  html[data-ds-theme-source="light"] .cui-mem-vital-fill[data-level="yellow"] {
    background: #ca8a04;
    box-shadow: none;
  }
  html[data-ds-theme-source="light"] .cui-mem-vital-fill[data-level="high"] {
    background: #16a34a;
    box-shadow: none;
  }

  /* 6.2 经验与档案柜: 认知桌面工作台 (Always-visible Core RAM Desk Stage) */
  .cui-desk-strip,
  .cui-desk-stage {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px 12px;
    margin-bottom: 10px;
    border-radius: var(--cui-card-radius);
    border: 1px solid color-mix(in srgb, var(--cui-accent) 26%, var(--cui-border));
    border-left: 3px solid var(--cui-accent);
    background: color-mix(in srgb, var(--cui-accent) 7%, var(--cui-card));
  }
  .cui-desk-stage[data-empty="1"] {
    border-style: dashed;
    border-left-style: solid;
    background: color-mix(in srgb, var(--cui-accent) 4%, var(--cui-card));
  }
  .cui-desk-stage-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }
  .cui-desk-stage-title-row {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    flex-wrap: wrap;
  }
  .cui-desk-label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 650;
    color: var(--cui-accent-hi);
  }
  .cui-desk-status-tag {
    display: inline-flex;
    align-items: center;
    height: 19px;
    padding: 0 7px;
    border-radius: 999px;
    font-size: 10px;
    font-weight: 500;
    border: 1px solid color-mix(in srgb, var(--cui-border) 85%, transparent);
    background: color-mix(in srgb, var(--cui-well) 70%, transparent);
    color: var(--cui-muted);
    white-space: nowrap;
  }
  .cui-desk-status-tag[data-active="1"] {
    border-color: color-mix(in srgb, var(--cui-green) 42%, var(--cui-border));
    background: color-mix(in srgb, var(--cui-green) 14%, transparent);
    color: var(--cui-green);
  }
  .cui-desk-head-right {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    flex-shrink: 0;
  }
  .cui-desk-budget {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    flex-shrink: 0;
  }
  .cui-desk-budget-text {
    font-size: 10.5px;
    font-family: var(--cui-font-mono);
    font-variant-numeric: tabular-nums;
    color: var(--cui-muted);
  }
  .cui-desk-meter {
    width: 56px;
    height: 5px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--cui-border) 75%, transparent);
    overflow: hidden;
  }
  .cui-desk-meter-fill {
    display: block;
    height: 100%;
    border-radius: 999px;
    background: linear-gradient(90deg, var(--cui-accent), var(--cui-cyan, var(--cui-accent-hi)));
    transition: width 180ms ease;
  }
  .cui-desk-meter-fill[data-warn="1"] {
    background: linear-gradient(90deg, var(--cui-amber), var(--cui-red));
  }
  .cui-desk-empty-slot {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 8px;
    border-radius: calc(var(--cui-card-radius) - 2px);
    background: color-mix(in srgb, var(--cui-well) 55%, transparent);
    border: 1px dashed color-mix(in srgb, var(--cui-border) 90%, transparent);
  }
  .cui-desk-empty-dots {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }
  .cui-desk-empty-dot {
    width: 14px;
    height: 10px;
    border-radius: 3px;
    border: 1px dashed color-mix(in srgb, var(--cui-accent) 45%, var(--cui-border));
  }
  .cui-desk-empty-hint {
    font-size: 11px;
    line-height: 1.45;
    color: var(--cui-muted);
  }
  .cui-desk-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(186px, 1fr));
    gap: 7px;
  }
  .cui-desk-slot-card,
  .cui-desk-pill {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 7px 9px;
    border-radius: calc(var(--cui-card-radius) - 1px);
    border: 1px solid color-mix(in srgb, var(--cui-border) 88%, transparent);
    background: color-mix(in srgb, var(--cui-card) 86%, var(--cui-panel));
    color: var(--cui-text);
    font-family: inherit;
    cursor: pointer;
    text-align: left;
    transition: border-color 120ms ease, background 120ms ease, transform 120ms ease;
  }
  .cui-desk-slot-card:hover,
  .cui-desk-slot-card[data-active="1"],
  .cui-desk-pill:hover,
  .cui-desk-pill[data-active="1"] {
    border-color: var(--cui-accent);
    background: var(--cui-accent-soft);
  }
  .cui-desk-slot-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .cui-desk-slot-scope {
    font-size: 9.5px;
    font-weight: 600;
    padding: 1px 5px;
    border-radius: 4px;
    background: color-mix(in srgb, var(--cui-cyan) 14%, transparent);
    color: var(--cui-cyan);
  }
  .cui-desk-slot-scope[data-scope="global"] {
    background: color-mix(in srgb, var(--cui-magenta) 14%, transparent);
    color: var(--cui-magenta);
  }
  .cui-desk-slot-right {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .cui-desk-slot-tok {
    font-size: 9.5px;
    font-family: var(--cui-font-mono);
    font-variant-numeric: tabular-nums;
    color: var(--cui-muted);
  }
  .cui-desk-slot-unpin {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    padding: 0;
    border-radius: 5px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--cui-muted);
    cursor: pointer;
    transition: color 120ms ease, background 120ms ease, border-color 120ms ease;
  }
  .cui-desk-slot-unpin:hover {
    color: var(--cui-red);
    background: color-mix(in srgb, var(--cui-red) 14%, transparent);
    border-color: color-mix(in srgb, var(--cui-red) 35%, transparent);
  }
  .cui-desk-slot-title {
    font-size: 11.75px;
    font-weight: 600;
    line-height: 1.35;
    color: var(--cui-text);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    white-space: normal;
    word-break: break-word;
  }
  [data-cui-theme="linen"] .cui-desk-stage {
    border-radius: 10px;
    border: 1px solid color-mix(in srgb, var(--cui-border) 85%, transparent);
    border-left: 2.5px solid var(--cui-accent);
    background: color-mix(in srgb, var(--cui-accent) 4%, var(--cui-card));
    padding: 9px 11px;
  }
  [data-cui-theme="linen"] .cui-desk-slot-card {
    border-radius: 7px;
    background: var(--cui-card);
  }
  [data-cui-theme="linen"] .cui-desk-slot-card:hover,
  [data-cui-theme="linen"] .cui-desk-slot-card[data-active="1"] {
    border-color: var(--cui-accent);
    background: var(--cui-accent-soft);
  }
  [data-cui-theme="prism"] .cui-desk-stage {
    border-radius: 0;
    border-top: 2px solid transparent;
    border-image: linear-gradient(90deg, var(--cui-accent), var(--cui-cyan), var(--cui-green)) 1;
  }
  [data-cui-theme="prism"] .cui-desk-slot-card {
    border-radius: 0;
  }
  [data-cui-theme="glass"] .cui-desk-stage {
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  /* 6.2b 认知桌面原地调控设置面板 */
  .cui-desk-cfg-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 22px;
    padding: 0 7px;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--cui-border) 90%, transparent);
    background: color-mix(in srgb, var(--cui-card) 82%, transparent);
    color: var(--cui-muted);
    font-family: inherit;
    font-size: 10.25px;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition: border-color 120ms ease, background 120ms ease, color 120ms ease;
  }
  .cui-desk-cfg-btn:hover,
  .cui-desk-cfg-btn[data-active="1"] {
    border-color: var(--cui-accent);
    background: var(--cui-accent-soft);
    color: var(--cui-accent-hi);
  }
  [data-cui-theme="prism"] .cui-desk-cfg-btn {
    border-radius: 2px;
  }
  .cui-desk-settings {
    display: flex;
    flex-direction: column;
    gap: 7px;
    padding: 8px 10px;
    border-radius: calc(var(--cui-card-radius) - 1px);
    border: 1px solid color-mix(in srgb, var(--cui-accent) 20%, var(--cui-border));
    background: color-mix(in srgb, var(--cui-well) 74%, var(--cui-card));
  }
  [data-cui-theme="linen"] .cui-desk-settings {
    border-radius: 8px;
    background: color-mix(in srgb, var(--cui-well) 85%, var(--cui-card));
  }
  [data-cui-theme="prism"] .cui-desk-settings {
    border-radius: 0;
  }
  .cui-desk-settings-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .cui-desk-settings-lbl {
    font-size: 10.5px;
    font-weight: 600;
    color: var(--cui-muted);
    white-space: nowrap;
  }
  .cui-desk-presets {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
  }
  .cui-desk-preset-btn {
    height: 22px;
    padding: 0 8px;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--cui-border) 90%, transparent);
    background: var(--cui-card);
    color: var(--cui-muted);
    font-family: inherit;
    font-size: 10.25px;
    font-weight: 500;
    cursor: pointer;
    transition: border-color 120ms ease, background 120ms ease, color 120ms ease;
  }
  .cui-desk-preset-btn:hover:not(:disabled),
  .cui-desk-preset-btn[data-active="1"] {
    border-color: var(--cui-accent);
    background: var(--cui-accent-soft);
    color: var(--cui-accent-hi);
    font-weight: 600;
  }
  .cui-desk-preset-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  [data-cui-theme="prism"] .cui-desk-preset-btn {
    border-radius: 2px;
  }
  .cui-desk-steppers {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }
  .cui-desk-stepper-group {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .cui-desk-stepper-ctrl {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .cui-desk-step-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    padding: 0;
    border-radius: 5px;
    border: 1px solid color-mix(in srgb, var(--cui-border) 92%, transparent);
    background: var(--cui-card);
    color: var(--cui-text);
    font-family: var(--cui-font-mono);
    font-size: 12px;
    line-height: 1;
    cursor: pointer;
  }
  .cui-desk-step-btn:hover:not(:disabled) {
    border-color: var(--cui-accent);
    color: var(--cui-accent-hi);
    background: var(--cui-accent-soft);
  }
  .cui-desk-step-btn:disabled {
    opacity: 0.38;
    cursor: not-allowed;
  }
  .cui-desk-step-val {
    min-width: 44px;
    text-align: center;
    font-size: 10.75px;
    font-weight: 600;
    font-family: var(--cui-font-mono);
    font-variant-numeric: tabular-nums;
    color: var(--cui-text);
  }
  .cui-desk-settings-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
    padding-top: 5px;
    border-top: 1px dashed color-mix(in srgb, var(--cui-border) 82%, transparent);
  }
  .cui-desk-settings-note {
    font-size: 10.5px;
    color: var(--cui-muted);
  }
  .cui-desk-settings-actions {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }
  .cui-desk-action-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 22px;
    padding: 0 8px;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--cui-border) 92%, transparent);
    background: var(--cui-card);
    color: var(--cui-accent-hi);
    font-family: inherit;
    font-size: 10.25px;
    font-weight: 500;
    cursor: pointer;
  }
  .cui-desk-action-btn:hover:not(:disabled) {
    border-color: var(--cui-accent);
    background: var(--cui-accent-soft);
  }
  .cui-desk-action-btn[data-tone="danger"] {
    color: var(--cui-red);
  }
  .cui-desk-action-btn[data-tone="danger"]:hover:not(:disabled) {
    border-color: color-mix(in srgb, var(--cui-red) 48%, var(--cui-border));
    background: color-mix(in srgb, var(--cui-red) 12%, transparent);
  }
  [data-cui-theme="prism"] .cui-desk-action-btn,
  [data-cui-theme="prism"] .cui-desk-step-btn {
    border-radius: 2px;
  }

  /* 6.3 经验与档案柜: 轻盈发丝双层卷宗卡片 (去盒中盒 + 等宽计数) */
  .cui-doc-list {
    gap: 10px;
  }
  .cui-doc-dossier {
    overflow: hidden;
  }
  .cui-doc-dossier[data-cat="wiki"] {
    border-left: 3px solid var(--cui-accent);
  }
  .cui-doc-dossier[data-cat="desktop"] {
    border-left: 3px solid var(--cui-green);
  }
  .cui-doc-dossier[data-cat="global"] {
    border-left: 3px solid var(--cui-magenta);
  }
  .cui-doc-dossier[data-cat="session"] {
    border-left: 3px solid var(--cui-cyan);
  }
  .cui-doc-dossier[data-cat="cold"] {
    border-left: 3px solid color-mix(in srgb, var(--cui-cyan) 65%, var(--cui-muted));
  }
  .cui-doc-ribbon {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 13px 6px;
    background: transparent;
    border-bottom: 1px solid color-mix(in srgb, var(--cui-border) 55%, transparent);
    cursor: pointer;
  }
  .cui-doc-ribbon[data-flat="1"] {
    background: transparent;
    border-bottom: none;
    padding: 6px 13px 0;
  }
  [data-cui-theme="linen"] .cui-doc-ribbon[data-flat="1"] {
    padding: 0 0 3px;
  }
  .cui-doc-ribbon-left {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    flex-wrap: wrap;
  }
  .cui-doc-kind {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 0;
    border-radius: 0;
    background: transparent;
    border: none;
    font-size: 10.5px;
    font-weight: 600;
    color: var(--cui-cyan);
    white-space: nowrap;
  }
  .cui-doc-kind-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
    background: var(--cui-cyan);
  }
  .cui-doc-kind-dot[data-cat="wiki"] {
    background: var(--cui-accent-hi);
  }
  .cui-doc-kind-dot[data-cat="desktop"] {
    background: var(--cui-green);
  }
  .cui-doc-kind-dot[data-cat="global"] {
    background: var(--cui-magenta);
  }
  .cui-doc-kind-dot[data-cat="cold"] {
    background: color-mix(in srgb, var(--cui-cyan) 70%, var(--cui-muted));
  }
  .cui-doc-kind[data-cat="wiki"] {
    color: var(--cui-accent-hi);
  }
  .cui-doc-kind[data-cat="desktop"] {
    color: var(--cui-green);
  }
  .cui-doc-kind[data-cat="global"] {
    color: var(--cui-magenta);
  }
  .cui-doc-kind[data-cat="cold"] {
    color: color-mix(in srgb, var(--cui-cyan) 82%, var(--cui-muted));
  }
  .cui-cold-points {
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 11.5px;
    line-height: 1.5;
  }
  .cui-cold-point strong {
    color: var(--cui-text);
  }
  .cui-editor-card {
    padding: 11px 12px;
    display: flex;
    flex-direction: column;
    gap: 7px;
    border-color: color-mix(in srgb, var(--cui-accent) 42%, var(--cui-border));
  }
  .cui-editor-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .cui-editor-title {
    font-size: 12px;
    font-weight: 600;
    color: var(--cui-accent-hi, var(--cui-accent));
  }
  .cui-editor-row {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }
  .cui-editor-select {
    flex: 1 1 140px;
    min-width: 120px;
    height: 30px;
    padding: 0 8px;
  }
  .cui-editor-select-sm {
    flex: 0 1 132px;
  }
  .cui-editor-title-input {
    font-weight: 600;
  }
  .cui-editor-textarea {
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
    padding: 7px 9px;
    line-height: 1.55;
    resize: vertical;
  }
  .cui-editor-foot {
    display: flex;
    justify-content: flex-end;
    gap: 6px;
  }
  .cui-voice-inbox-card {
    margin-bottom: 10px;
    padding: 9px 12px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .cui-voice-inbox-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  .cui-voice-inbox-title {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    font-size: 12px;
    color: var(--cui-text);
  }
  .cui-voice-inbox-title svg {
    color: var(--cui-accent);
  }
  .cui-voice-inbox-path,
  .cui-voice-inbox-meta,
  .cui-voice-inbox-empty {
    font-size: 11px;
    color: var(--cui-muted);
    line-height: 1.45;
    overflow-wrap: anywhere;
  }
  .cui-voice-inbox-meta {
    color: var(--cui-green);
  }
  .cui-voice-inbox-empty {
    padding-top: 6px;
    border-top: 1px solid color-mix(in srgb, var(--cui-border) 60%, transparent);
  }
  .cui-voice-inbox-list {
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding-top: 4px;
    border-top: 1px solid color-mix(in srgb, var(--cui-border) 60%, transparent);
  }
  .cui-voice-inbox-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
    padding: 6px 8px;
    border-radius: 7px;
    border: 1px solid color-mix(in srgb, var(--cui-border) 65%, transparent);
    background: color-mix(in srgb, var(--cui-text) 2.5%, transparent);
  }
  .cui-voice-inbox-body {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .cui-voice-inbox-tags {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }
  .cui-voice-inbox-provider {
    font-size: 10.5px;
    color: var(--cui-faint);
  }
  .cui-voice-inbox-text {
    font-size: 12px;
    line-height: 1.45;
    color: var(--cui-text);
    overflow-wrap: anywhere;
  }
  .cui-voice-inbox-reply {
    font-size: 11px;
    color: var(--cui-muted);
    overflow-wrap: anywhere;
  }
  .cui-voice-section-head {
    margin: 4px 2px 6px;
    font-size: 11.5px;
    font-weight: 600;
    color: var(--cui-muted);
  }
  .cui-doc-kind-text {
    font-size: 10.5px;
    color: var(--cui-faint);
    white-space: nowrap;
  }
  .cui-doc-tag {
    font-family: var(--cui-font-mono);
    font-size: 9.5px;
    padding: 1px 7px;
    border-radius: 999px;
    border: 1px solid var(--cui-border);
    background: transparent;
    color: var(--cui-muted);
    white-space: nowrap;
  }
  .cui-doc-ribbon-actions {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    flex-shrink: 0;
  }
  .cui-doc-desk-mini {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    flex-shrink: 0;
    height: 21px;
    padding: 0 8px;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--cui-border) 95%, transparent);
    background: transparent;
    color: var(--cui-muted);
    font-family: inherit;
    font-size: 10px;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition: background 120ms ease, border-color 120ms ease, color 120ms ease;
  }
  .cui-doc-desk-mini:hover:not(:disabled) {
    border-color: var(--cui-accent-border);
    background: var(--cui-accent-soft);
    color: var(--cui-accent-hi);
  }
  .cui-doc-desk-mini[data-pinned="1"] {
    border-color: color-mix(in srgb, var(--cui-green) 46%, var(--cui-border));
    background: color-mix(in srgb, var(--cui-green) 14%, transparent);
    color: var(--cui-green);
    font-weight: 600;
  }
  .cui-doc-desk-mini:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  [data-cui-theme="linen"] .cui-doc-desk-mini {
    height: auto;
    padding: 0 3px;
    border: none;
    background: transparent;
  }
  .cui-doc-relay-mini {
    flex-shrink: 0;
    height: 21px;
    padding: 0 8px;
    border-radius: 999px;
    border: 1px solid var(--cui-border);
    background: transparent;
    color: var(--cui-accent-hi);
    font-family: inherit;
    font-size: 10px;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition: background 120ms ease, border-color 120ms ease;
  }
  .cui-doc-relay-mini:hover {
    border-color: var(--cui-accent-border);
    background: var(--cui-accent-soft);
  }
  [data-cui-theme="linen"] .cui-doc-relay-mini {
    height: auto;
    padding: 0 2px;
    border: none;
    background: transparent;
    color: var(--cui-accent-hi);
  }
  .cui-doc-title {
    font-size: 13px;
    font-weight: 600;
  }
  .cui-doc-summary {
    font-size: 11.75px;
    line-height: 1.54;
    color: var(--cui-muted);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    word-break: break-word;
  }
  .cui-doc-footmeta {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 2px;
    font-family: var(--cui-font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 10px;
    color: var(--cui-faint);
  }
  /* 6.4 参谋页紧凑认知桌面状态条 (仅当有在桌资料时显现) */
  .cui-chief-desk-bar {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
    padding: 3px 6px;
    margin-bottom: 1px;
    border-radius: var(--cui-card-radius);
    border: 1px solid color-mix(in srgb, var(--cui-border) 55%, transparent);
    background: transparent;
    opacity: 0.88;
    transition: opacity 140ms ease, border-color 140ms ease;
  }
  .cui-chief-desk-bar:hover {
    opacity: 1;
    border-color: var(--cui-border);
  }
  [data-cui-theme="glass"] .cui-chief-desk-bar {
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }
  [data-cui-theme="prism"] .cui-chief-desk-bar {
    border-radius: 0;
  }
  [data-cui-theme="linen"] .cui-chief-desk-bar {
    border-radius: 2px;
    background: transparent;
  }
  .cui-chief-desk-head-row {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }
  .cui-chief-desk-tune {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 21px;
    height: 21px;
    padding: 0;
    border-radius: 6px;
    border: 1px solid color-mix(in srgb, var(--cui-border) 88%, transparent);
    background: color-mix(in srgb, var(--cui-card) 80%, transparent);
    color: var(--cui-muted);
    cursor: pointer;
    transition: border-color 120ms ease, color 120ms ease, background 120ms ease;
  }
  .cui-chief-desk-tune:hover {
    border-color: var(--cui-accent);
    color: var(--cui-accent-hi);
    background: var(--cui-accent-soft);
  }
  [data-cui-theme="prism"] .cui-chief-desk-tune {
    border-radius: 2px;
  }
  .cui-chief-desk-head {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 2px 6px 2px 2px;
    border: none;
    background: transparent;
    color: var(--cui-accent-hi);
    font-family: inherit;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    flex-shrink: 0;
  }
  .cui-chief-desk-head:hover {
    text-decoration: underline;
  }
  .cui-chief-desk-count,
  .cui-chief-desk-tok {
    font-size: 10px;
    font-family: var(--cui-font-mono);
    font-variant-numeric: tabular-nums;
    padding: 0 5px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--cui-accent) 14%, transparent);
    color: var(--cui-accent-hi);
  }
  .cui-chief-desk-sep {
    font-size: 10px;
    color: var(--cui-faint);
    line-height: 1;
  }
  .cui-chief-desk-tok {
    background: color-mix(in srgb, var(--cui-well) 80%, transparent);
    color: var(--cui-muted);
  }
  .cui-chief-desk-chips {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    min-width: 0;
  }
  .cui-chief-desk-chip {
    display: inline-flex;
    align-items: center;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--cui-border) 92%, transparent);
    background: color-mix(in srgb, var(--cui-card) 85%, var(--cui-panel));
    overflow: hidden;
  }
  [data-cui-theme="prism"] .cui-chief-desk-chip {
    border-radius: 2px;
  }
  .cui-chief-desk-chip-btn {
    border: none;
    background: transparent;
    color: var(--cui-text);
    font-family: inherit;
    font-size: 10.75px;
    font-weight: 500;
    padding: 3px 7px 3px 9px;
    cursor: pointer;
    max-width: 170px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cui-chief-desk-chip-btn:hover {
    color: var(--cui-accent-hi);
  }
  .cui-chief-desk-chip-x {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 19px;
    height: 22px;
    padding: 0 2px 0 0;
    border: none;
    background: transparent;
    color: var(--cui-faint);
    cursor: pointer;
  }
  .cui-chief-desk-chip-x:hover {
    color: var(--cui-red);
    background: color-mix(in srgb, var(--cui-red) 12%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-doc-ribbon:not([data-flat="1"]) {
    background: var(--cui-well);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-doc-kind {
    background: var(--cui-card);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-desk-slot-card {
    background: var(--cui-card);
    border-color: color-mix(in srgb, var(--cui-border) 95%, rgba(0, 0, 0, 0.08));
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-desk-pill {
    background: var(--cui-card);
    border-color: color-mix(in srgb, var(--cui-border) 95%, rgba(0, 0, 0, 0.08));
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-chief-desk-chip {
    background: var(--cui-card);
    border-color: color-mix(in srgb, var(--cui-border) 95%, rgba(0, 0, 0, 0.08));
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-desk-stage {
    background: color-mix(in srgb, var(--cui-accent) 6%, var(--cui-card));
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-chief-desk-bar {
    background: transparent;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-desk-status-tag[data-active="1"] {
    color: #0e7c3e;
    border-color: color-mix(in srgb, #16a34a 45%, var(--cui-border));
    background: color-mix(in srgb, #16a34a 11%, #ffffff);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-doc-desk-mini[data-pinned="1"] {
    color: #0e7c3e;
    border-color: color-mix(in srgb, #16a34a 45%, var(--cui-border));
    background: color-mix(in srgb, #16a34a 11%, #ffffff);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-desk-slot-tok {
    color: var(--cui-muted);
    opacity: 0.92;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-desk-cfg-btn {
    background: var(--cui-card);
    color: var(--cui-muted);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-desk-cfg-btn[data-active="1"] {
    background: var(--cui-accent-soft);
    color: var(--cui-accent-hi);
    border-color: var(--cui-accent);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-desk-settings {
    background: color-mix(in srgb, var(--cui-well) 70%, #ffffff);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-desk-preset-btn {
    background: var(--cui-card);
    color: var(--cui-muted);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-desk-preset-btn[data-active="1"] {
    background: var(--cui-accent-soft);
    color: var(--cui-accent-hi);
    border-color: var(--cui-accent);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-desk-step-btn {
    background: var(--cui-card);
    color: var(--cui-text);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-desk-action-btn {
    background: var(--cui-card);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-chief-desk-tune {
    background: var(--cui-card);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-desk-slot-card:hover {
    background: var(--cui-accent-soft);
    border-color: var(--cui-accent);
  }

  /* ============================================================================
   * 7. 全局自定义悬停提示卡 (CuiTooltipLayer) + 主题化范围菜单 (.cui-scope-*)
   * ============================================================================ */
  @keyframes cuiTipIn {
    from { opacity: 0; transform: translateY(2px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .cui-tooltip {
    position: fixed;
    margin: 0;
    inset: auto;
    overflow: visible;
    z-index: 9999;
    pointer-events: none;
    max-width: min(304px, calc(100vw - 24px));
    padding: 8px 10px;
    border-radius: var(--cui-card-radius);
    background: var(--cui-card);
    border: 1px solid var(--cui-border-strong);
    color: var(--cui-text);
    box-shadow: var(--cui-bevel), 0 12px 28px rgba(0, 0, 0, 0.36);
    animation: cuiTipIn 120ms ease-out;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-tooltip {
    background: var(--cui-card);
    border-color: var(--cui-border-strong);
    box-shadow: var(--cui-bevel), 0 10px 24px rgba(18, 30, 51, 0.14);
  }
  .cui-tooltip-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    row-gap: 4px;
    column-gap: 8px;
    margin-bottom: 5px;
  }
  .cui-tooltip-title {
    flex: 1 1 176px;
    min-width: 0;
    font-family: var(--cui-font-title);
    font-size: 12px;
    font-weight: 600;
    color: var(--cui-text);
    line-height: 1.35;
    word-break: break-word;
  }
  .cui-tooltip-meta {
    flex-shrink: 0;
    padding: 1px 5px;
    border-radius: 4px;
    background: var(--cui-accent-soft);
    border: 1px solid var(--cui-accent-border);
    font-family: var(--cui-font-mono);
    font-size: 9.5px;
    color: var(--cui-accent-hi);
    white-space: nowrap;
  }
  .cui-tooltip-body {
    font-size: 11.5px;
    line-height: 1.52;
    color: var(--cui-muted);
    white-space: pre-line;
    word-break: break-word;
  }

  /* 4 套主题专属悬停提示卡质感 */
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-tooltip {
    border-radius: 11px;
    border-width: 0.5px;
    box-shadow: var(--cui-ed-shadow);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-tooltip-title,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-tooltip-body {
    font-family: var(--cui-font-title);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-tooltip-meta {
    border-radius: 999px;
    border-width: 0.5px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .cui-tooltip {
    border-radius: 12px;
    background: var(--cui-mica-card-raised);
    border-color: var(--cui-mica-rim);
    backdrop-filter: blur(20px) saturate(140%);
    -webkit-backdrop-filter: blur(20px) saturate(140%);
    box-shadow: var(--cui-mica-edge), 0 12px 30px rgba(0, 0, 0, 0.42);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .cui-tooltip {
    background: rgba(252, 253, 255, 0.90);
    border-color: rgba(255, 255, 255, 0.88);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.96), 0 10px 26px rgba(24, 38, 62, 0.14);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .cui-tooltip {
    border-radius: 6px;
    overflow: hidden;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .cui-tooltip::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 1.5px;
    background: var(--cui-prism-grad);
  }

  /* 可提示元素鼠标手型微提示 (不破坏按钮自身 cursor) */
  .cui-pg-classic-meta[data-cui-tip],
  .cui-pg-ed-meta[data-cui-tip],
  .cui-pg-cdx-meta[data-cui-tip],
  .cui-pg-prm-meta[data-cui-tip],
  .cui-desk-label[data-cui-tip],
  .cui-mem-vital[data-cui-tip] {
    cursor: help;
  }

  /* 主题化资料范围选择器 (.cui-scope-*) */
  .cui-scope-wrap {
    position: relative;
    flex-shrink: 0;
  }
  .cui-scope-btn {
    height: 28px;
    padding: 0 9px;
    border-radius: var(--cui-btn-radius);
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    box-shadow: var(--cui-well-shadow);
    color: var(--cui-text);
    font-family: var(--cui-font-sans);
    font-size: 12px;
    font-weight: 500;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    white-space: nowrap;
    transition: border-color 140ms ease, background 140ms ease;
  }
  .cui-scope-btn:hover,
  .cui-scope-btn[data-open="1"] {
    border-color: var(--cui-accent-border);
    background: var(--cui-card-hover);
  }
  .cui-scope-btn-lbl {
    white-space: nowrap;
  }
  .cui-scope-caret {
    font-size: 10px;
    color: var(--cui-faint);
    transition: transform 140ms ease;
  }
  .cui-scope-btn[data-open="1"] .cui-scope-caret {
    transform: rotate(180deg);
    color: var(--cui-accent-hi);
  }
  .cui-scope-menu {
    position: absolute;
    top: calc(100% + 5px);
    right: 0;
    width: 248px;
    padding: 5px;
    border-radius: var(--cui-radius);
    border: 1px solid var(--cui-border-strong);
    background: var(--cui-card);
    box-shadow: var(--cui-bevel), 0 16px 38px rgba(0, 0, 0, 0.50);
    z-index: 45;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-scope-menu {
    background: var(--cui-card);
    border-color: var(--cui-border-strong);
    box-shadow: var(--cui-bevel), 0 12px 30px rgba(18, 30, 51, 0.14);
  }
  .cui-scope-opt {
    width: 100%;
    padding: 6px 8px;
    border-radius: min(var(--cui-card-radius, 10px), 10px);
    border: 1px solid transparent;
    background: transparent;
    color: var(--cui-text);
    font-family: inherit;
    text-align: left;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 2px;
    transition: background 120ms ease, border-color 120ms ease;
  }
  .cui-scope-opt:hover {
    background: var(--cui-well);
    border-color: var(--cui-border);
  }
  .cui-scope-opt[data-active="1"] {
    background: var(--cui-accent-soft);
    border-color: var(--cui-accent-border);
  }
  .cui-scope-opt-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .cui-scope-opt-name {
    font-size: 12px;
    font-weight: 600;
    color: var(--cui-text);
  }
  .cui-scope-opt[data-active="1"] .cui-scope-opt-name {
    color: var(--cui-accent-hi);
  }
  .cui-scope-opt-badge {
    font-family: var(--cui-font-mono);
    font-size: 9.5px;
    padding: 1px 5px;
    border-radius: 4px;
    background: var(--cui-well);
    border: 1px solid var(--cui-border);
    color: var(--cui-faint);
    white-space: nowrap;
  }
  .cui-scope-opt[data-active="1"] .cui-scope-opt-badge {
    color: var(--cui-accent-hi);
    border-color: var(--cui-accent-border);
  }
  .cui-scope-opt-sub {
    font-size: 10.5px;
    line-height: 1.4;
    color: var(--cui-muted);
  }

  /* 4 套主题专属 .cui-scope-menu 细节 */
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-scope-btn {
    border-radius: 999px;
    padding: 0 11px;
    font-family: var(--cui-font-title);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-scope-menu {
    border-radius: 13px;
    border-width: 0.5px;
    box-shadow: var(--cui-ed-shadow);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-scope-opt-name {
    font-family: var(--cui-font-title);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-scope-opt-sub {
    font-family: var(--cui-font-sans);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .cui-scope-menu {
    border-radius: 13px;
    background: var(--cui-mica-card-raised);
    border-color: var(--cui-mica-rim);
    backdrop-filter: blur(22px) saturate(145%);
    -webkit-backdrop-filter: blur(22px) saturate(145%);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .cui-scope-menu {
    background: rgba(252, 253, 255, 0.90);
    border-color: rgba(255, 255, 255, 0.88);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .cui-scope-menu {
    border-radius: 6px;
    border-top: 1.5px solid var(--cui-magenta);
  }

  /* ============================================================================
   * 8. 顶栏首位「助手昵称 + 版本号 + 极简星星图标」
   * ============================================================================ */
  .cui-chief-name {
    flex-shrink: 0;
    max-width: 136px;
    overflow: visible;
    white-space: nowrap;
  }
  .cui-chief-name.cui-chief-pat-btn {
    max-width: none;
    overflow: visible;
  }
  .cui-head-ver {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    height: 22px;
    padding: 0 6px;
    border-radius: 5px;
    font-family: var(--cui-font-mono);
    font-size: 10px;
    line-height: 1;
    background: var(--cui-well);
    border: 1px solid var(--cui-border);
    color: var(--cui-faint);
    white-space: nowrap;
    cursor: help;
  }
  .cui-head-ver[data-stale="1"] {
    color: var(--cui-amber);
    border-color: var(--cui-amber);
    background: var(--cui-amber-soft);
  }
  .dnb-panel.cui-v3-host .dnb-star-btn.cui-star-icon-btn {
    width: 26px;
    height: 26px;
    padding: 0;
    gap: 0;
    border-radius: 999px;
    border-color: transparent;
    background: transparent;
    color: var(--cui-faint);
    box-shadow: none;
  }
  .dnb-panel.cui-v3-host .dnb-star-btn.cui-star-icon-btn:hover {
    background: rgba(250, 204, 21, 0.14);
    border-color: rgba(250, 204, 21, 0.45);
    color: #FDE047;
  }
  .dnb-panel.cui-v3-host .dnb-star-btn.cui-star-icon-btn[data-starred="1"] {
    background: transparent;
    border-color: transparent;
    color: #FACC15;
    box-shadow: none;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-star-btn.cui-star-icon-btn {
    background: transparent;
    border-color: transparent;
    color: var(--cui-faint);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-star-btn.cui-star-icon-btn:hover {
    background: rgba(234, 179, 8, 0.16);
    border-color: rgba(234, 179, 8, 0.45);
    color: #B45309;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-star-btn.cui-star-icon-btn[data-starred="1"] {
    background: transparent;
    border-color: transparent;
    color: #D97706;
    box-shadow: none;
  }
  .cui-head-ctx {
    font-size: 11px;
    color: var(--cui-faint);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* ============================================================================
   * 9. 正交收束增强：记忆 3 桶、资料正交栏、可折叠画像与语音手记角标
   * ============================================================================ */
  .cui-chip-dot[data-cat="clue"] {
    background: var(--cui-green);
  }
  .cui-ed-kicker-dot[data-cat="clue"] {
    background: var(--cui-green);
  }
  .cui-mem-stem[data-cat="clue"] {
    background: var(--cui-green);
  }
  .cui-prm-micro-badge[data-cat="clue"] {
    color: var(--cui-green);
    background: var(--cui-green-soft);
    border-color: var(--cui-green);
  }
  .cui-mem-profile-toggle {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    flex: 1 1 auto;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .cui-mem-profile-inline {
    font-size: 11px;
    color: var(--cui-faint);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
    flex: 1 1 auto;
  }
  .cui-docs-scope-bar {
    margin-bottom: 6px;
    align-items: center;
  }
  .cui-scope-divider {
    width: 1px;
    height: 14px;
    background: var(--cui-border);
    margin: 0 2px;
    flex-shrink: 0;
  }
  .cui-cold-toggle {
    flex-shrink: 0;
    font-size: 11px;
  }
  .cui-cold-toggle[data-active="1"] {
    border-color: var(--cui-accent-border);
    background: var(--cui-accent-soft);
    color: var(--cui-accent-hi);
  }
  .cui-voice-head-btn {
    position: relative;
  }
  .cui-voice-inbox-dot {
    position: absolute;
    top: -1px;
    right: -1px;
    min-width: 13px;
    height: 13px;
    padding: 0 3px;
    border-radius: 999px;
    background: var(--cui-accent);
    color: #f8fafc;
    font-family: var(--cui-font-mono);
    font-size: 8.5px;
    font-weight: 700;
    line-height: 13px;
    text-align: center;
    pointer-events: none;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
  }

`
