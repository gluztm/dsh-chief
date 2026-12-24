/**
 * src/client/v3/styles/voice-settings/host-settings.js — Extracted from v3/styles/pages-voice-settings.js.
 */
export const CSS_CUI_VS_HOST_SETTINGS = `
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
    border-radius: 8px;
    box-shadow: none;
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
    font-size: 15px;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .dnb-editorial-goal-text,
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .dnb-bento-goal-text,
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .dnb-six-row,
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .dnb-turn-reply-item,
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .dnb-sec-reply {
    font-size: 14.5px;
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

`
