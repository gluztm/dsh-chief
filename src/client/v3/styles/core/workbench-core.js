/**
 * src/client/v3/styles/core/workbench-core.js — Extracted from v3/styles/pages-core.js.
 */
export const CSS_CUI_WB_CORE = `
  .cui-simple-home {
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .cui-simple-desk-strip {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 5px 9px;
    border-radius: var(--cui-radius, 10px);
    border: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 64%, transparent);
    background: color-mix(in srgb, var(--cui-card, var(--dnb-card)) 66%, transparent);
  }
  .cui-simple-desk-head-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 22px;
  }
  .cui-simple-desk-ops {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }
  .cui-simple-desk-toggle {
    font-size: 11px;
    padding: 1px 5px;
    border-radius: 6px;
    background: color-mix(in srgb, var(--cui-text, var(--dnb-text)) 5%, transparent);
  }
  .cui-simple-hero {
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding: 10px 12px;
    border-radius: var(--cui-card-radius, 11px);
    border: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 68%, transparent);
    background: color-mix(in srgb, var(--cui-card, var(--dnb-card)) 84%, transparent);
    box-shadow: none;
  }
  .cui-simple-hero-badge {
    align-self: flex-start;
    font-size: 11px;
    font-weight: 500;
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--cui-accent-soft, var(--dnb-accent-soft));
    color: var(--cui-accent-hi, var(--dnb-accent));
    border: 1px solid var(--cui-accent-border, var(--dnb-accent-border));
  }
  .cui-simple-hero-title {
    font-size: 13.5px;
    font-weight: 500;
    line-height: 1.35;
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-simple-hero-sub {
    font-size: 11.5px;
    line-height: 1.48;
    color: var(--cui-muted, var(--dnb-text-2));
  }
  .cui-simple-progress-hd {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
  }
  .cui-simple-progress-toggle {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: flex-start;
    gap: 6px;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .cui-simple-progress-toggle:hover .cui-simple-hero-title {
    color: var(--cui-accent-hi, var(--dnb-accent));
  }
  .cui-simple-progress-chevron {
    flex-shrink: 0;
    font-size: 11px;
    line-height: 1.75;
    color: var(--cui-muted, var(--dnb-text-2));
  }
  .cui-simple-progress-titles {
    min-width: 0;
    flex: 1;
  }
  .cui-simple-progress-preview {
    font-size: 12px;
    line-height: 1.45;
    color: var(--cui-muted, var(--dnb-text-2));
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    padding-left: 14px;
  }
  .cui-simple-editorial {
    gap: 7px;
  }
  .cui-simple-editorial .dnb-editorial-goal {
    margin: 0;
    padding: 7px 10px;
  }
  .cui-simple-editorial .dnb-six-brief {
    gap: 5px;
  }
  .cui-simple-editorial .dnb-six-row {
    font-size: 12px;
    line-height: 1.5;
  }
  .cui-simple-quiet-line {
    font-size: 11px;
    line-height: 1.4;
    color: var(--cui-muted, var(--dnb-text-2));
    opacity: 0.84;
  }
  .cui-simple-progress-meter {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-top: 2px;
  }
  .cui-simple-progress-nums {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11.5px;
    font-weight: 500;
    color: var(--cui-muted, var(--dnb-text-2));
    font-variant-numeric: tabular-nums;
  }
  .cui-simple-progress-pct {
    color: var(--cui-accent-hi, var(--dnb-accent));
  }
  .cui-simple-progress-warn {
    color: var(--cui-red, var(--dnb-coral));
  }
  .cui-simple-progress-track {
    height: 4px;
    border-radius: 999px;
    background: var(--cui-well, var(--dnb-fill));
    overflow: hidden;
  }
  .cui-simple-progress-fill {
    height: 100%;
    border-radius: 999px;
    background: var(--cui-accent-hi, var(--dnb-accent));
    transition: width 220ms ease;
  }
  .cui-simple-summary-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-top: 4px;
    padding-top: 8px;
    border-top: 1px solid var(--cui-border, var(--dnb-border));
  }
  .cui-simple-summary-item {
    display: flex;
    align-items: baseline;
    gap: 7px;
    font-size: 12px;
    line-height: 1.5;
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-simple-summary-tag {
    flex-shrink: 0;
    font-size: 11px;
    font-weight: 500;
    padding: 1px 6px;
    border-radius: 5px;
    background: var(--cui-well, var(--dnb-fill));
    color: var(--cui-muted, var(--dnb-text-2));
  }
  .cui-simple-summary-body {
    flex: 1;
    min-width: 0;
  }
  .cui-simple-fold-btn {
    align-self: flex-start;
    appearance: none;
    border: none;
    background: transparent;
    padding: 2px 0;
    font: inherit;
    font-size: 11.5px;
    color: var(--cui-muted, var(--dnb-text-2));
    cursor: pointer;
    transition: color 120ms ease;
  }
  .cui-simple-fold-btn:hover {
    color: var(--cui-accent-hi, var(--dnb-accent));
  }
  .cui-simple-big-section {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .cui-simple-sec-label {
    font-size: 11.5px;
    font-weight: 500;
    color: var(--cui-muted, var(--dnb-text-2));
    padding: 0 2px;
  }
  .cui-home-model-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  @container (max-width: 229px) {
    .cui-home-model-grid {
      grid-template-columns: 1fr;
    }
  }
  .cui-home-model-tile {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 6px 9px;
    border-radius: var(--cui-btn-radius, 10px);
    border: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 76%, transparent);
    background: color-mix(in srgb, var(--cui-card, var(--dnb-card)) 84%, transparent);
    color: var(--cui-text, var(--dnb-text));
    text-align: left;
    font: inherit;
    cursor: pointer;
    transition: border-color 140ms ease, background 140ms ease;
  }
  .cui-home-model-tile:hover {
    background: var(--cui-card-hover, var(--dnb-card-hover));
    border-color: var(--cui-accent-border, var(--dnb-accent-border));
  }
  .cui-home-model-tile[data-off="1"] {
    opacity: 0.62;
  }
  .cui-home-model-hd {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .cui-home-model-role {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 11px;
    font-weight: 500;
    color: var(--cui-muted, var(--dnb-text-2));
    white-space: nowrap;
  }
  .cui-home-model-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
    background: var(--cui-accent-hi, var(--dnb-accent));
  }
  .cui-home-model-tile[data-role="advisor"] .cui-home-model-dot {
    background: var(--cui-amber, var(--dnb-amber, var(--dnb-accent)));
  }
  .cui-home-model-tile[data-off="1"] .cui-home-model-dot {
    background: var(--cui-muted, var(--dnb-text-3));
  }
  .cui-home-model-badge {
    font-size: 11px;
    font-weight: 500;
    padding: 1px 6px;
    border-radius: 999px;
    background: var(--cui-well, var(--dnb-fill));
    color: var(--cui-muted, var(--dnb-text-2));
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-home-model-name {
    font-size: 11.5px;
    font-weight: 500;
    letter-spacing: -0.01em;
    color: var(--cui-text, var(--dnb-text));
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-home-model-sub {
    font-size: 10px;
    color: var(--cui-faint, var(--dnb-text-3));
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-simple-big-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }
  @container (max-width: 280px) {
    .cui-simple-big-grid {
      grid-template-columns: 1fr;
    }
  }
  .cui-simple-big-btn {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 7px 10px;
    border-radius: var(--cui-btn-radius, 10px);
    border: 1px solid var(--cui-border, var(--dnb-border));
    background: var(--cui-card, var(--dnb-card));
    color: var(--cui-text, var(--dnb-text));
    text-align: left;
    font: inherit;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition: border-color 140ms ease, background 140ms ease, color 140ms ease;
  }
  .cui-simple-big-btn:hover:not(:disabled) {
    background: var(--cui-card-hover, var(--dnb-card-hover));
    border-color: var(--cui-accent-border, var(--dnb-accent-border));
  }
  .cui-simple-big-btn[data-tone="accent"] {
    border-color: var(--cui-accent-border, var(--dnb-accent-border));
    background: var(--cui-accent-soft, var(--dnb-accent-soft));
  }
  .cui-simple-big-btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
  .cui-simple-big-ico {
    font-size: 13.5px;
    line-height: 1;
    flex-shrink: 0;
  }
  .cui-simple-big-label {
    flex: 1;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-simple-qa-card {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 9px 11px;
    border-radius: var(--cui-radius, 10px);
    border: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 74%, transparent);
    background: color-mix(in srgb, var(--cui-card, var(--dnb-card)) 84%, transparent);
  }
  .cui-simple-qa-card[data-latest="1"] {
    border-color: color-mix(in srgb, var(--cui-accent-border, var(--dnb-accent-border)) 64%, var(--cui-border, var(--dnb-border)));
    background: var(--cui-card, var(--dnb-card));
  }
  .cui-simple-qa-card[data-latest="0"] {
    opacity: 0.9;
  }
  .cui-simple-qa-a-body[data-clamped="1"] {
    max-height: 168px;
    overflow: hidden;
    overflow-wrap: anywhere;
    -webkit-mask-image: linear-gradient(180deg, #000 70%, transparent 100%);
    mask-image: linear-gradient(180deg, #000 70%, transparent 100%);
  }
  .cui-simple-qa-q {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    padding-bottom: 5px;
    border-bottom: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 52%, transparent);
    font-size: 12.5px;
    font-weight: 500;
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-simple-qa-a {
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 12.5px;
    line-height: 1.6;
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-simple-qa-a-ops {
    display: flex;
    align-items: center;
    gap: 6px;
    justify-content: flex-end;
    opacity: 0.8;
    transition: opacity 140ms ease;
  }
  .cui-simple-qa-card:hover .cui-simple-qa-a-ops {
    opacity: 1;
  }
  .cui-host-teams-bridge {
    min-width: 0;
    margin-bottom: 8px;
    border: 1px solid var(--cui-border);
    border-radius: 10px;
    color: var(--cui-text);
    font-size: 12px;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }
  .cui-host-teams-bridge summary {
    padding: 8px 10px;
    cursor: pointer;
    font-weight: 500;
  }
  .cui-host-teams-bridge summary span {
    display: inline-block;
    margin-inline-end: 10px;
    white-space: nowrap;
  }
  .cui-host-teams-bridge summary span:last-child { margin-inline-end: 0; }
  .cui-host-teams-bridge summary:focus-visible {
    outline: 2px solid var(--cui-accent);
    outline-offset: -2px;
    border-radius: 9px;
  }
  .cui-host-teams-bridge summary::marker { color: var(--cui-muted); }
  .cui-host-teams-bridge[data-warn="1"] summary::marker { color: var(--cui-amber); }
  .cui-host-activity {
    max-height: 16rem;
    overflow: auto;
    padding: 0 10px;
  }
  .cui-host-activity-row {
    display: grid;
    grid-template-columns: 6em minmax(0, 1fr);
    gap: 8px;
    padding: 7px 0;
    border-top: 1px solid var(--cui-border);
  }
  .cui-host-activity-row > span, .cui-host-activity-row > div > div {
    color: var(--cui-muted);
    font-size: 11px;
  }
  .cui-job-link {
    width: auto;
    align-self: stretch;
    box-shadow: none;
    cursor: pointer;
    font: inherit;
    font-size: 12px;
    color: var(--cui-text);
    text-align: start;
  }
  .cui-job-link span:nth-child(2) {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--cui-muted);
  }
  .cui-job-link span:last-child { color: var(--cui-accent); }
  .cui-host-team-alert {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    padding: 8px 10px;
    margin: 0 0 10px;
    border-radius: 10px;
    border: 1px solid var(--cui-border);
    background: var(--cui-amber-soft);
    color: var(--cui-text, var(--dnb-text));
    font-size: 11.5px;
    line-height: 1.45;
  }
  .cui-host-team-alert-text {
    overflow-wrap: anywhere;
    flex: 1 1 200px;
    min-width: 0;
  }
  .cui-host-team-alert-actions {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }
  .cui-home-model-badge[data-alert="block"],
  .cui-v3-host .dnb-liquid-hub-wrap .dnb-liquid-hub-badge[data-alert="block"] {
    background: var(--cui-red-soft, rgba(239, 68, 68, 0.14));
    color: var(--cui-red, #ef4444);
    font-weight: 500;
  }
  .cui-home-model-badge[data-alert="inquiry"],
  .cui-v3-host .dnb-liquid-hub-wrap .dnb-liquid-hub-badge[data-alert="inquiry"] {
    background: var(--cui-accent-soft, rgba(56, 189, 248, 0.15));
    color: var(--cui-accent, var(--dnb-accent, #38bdf8));
    font-weight: 500;
  }
  .cui-home-model-tile[data-blocked="1"],
  .cui-v3-host .dnb-liquid-hub[data-blocked="1"] {
    border-color: var(--cui-red, rgba(239, 68, 68, 0.45));
  }
  .cui-mini-chip-btn {
    height: 22px;
    padding: 0 8px;
    border-radius: var(--cui-btn-radius, 6px);
    border: 1px solid var(--cui-border, var(--dnb-border));
    background: var(--cui-card, var(--dnb-card));
    color: var(--cui-text, var(--dnb-text));
    font-family: inherit;
    font-size: 11px;
    font-weight: 500;
    line-height: 20px;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    cursor: pointer;
    white-space: nowrap;
    transition: border-color .12s ease, background .12s ease, color .12s ease;
  }
  .cui-mini-chip-btn:hover:not(:disabled) {
    background: var(--cui-card-hover, var(--cui-well));
    border-color: var(--cui-border-strong, var(--cui-accent-border));
    color: var(--cui-accent-hi, var(--cui-accent));
  }
  .cui-mini-chip-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  [data-cui-theme="prism"] .cui-mini-chip-btn {
    border-radius: 4px;
  }
  [data-cui-theme="linen"] .cui-mini-chip-btn {
    border-radius: 999px;
  }
  [data-cui-theme="glass"] .cui-mini-chip-btn {
    border-radius: 999px;
    background: color-mix(in srgb, var(--cui-card) 82%, transparent);
  }
  .cui-dual-channel-strip {
    display: flex;
    flex-direction: column;
    gap: 5px;
    margin: 0 0 10px;
    padding: 8px 10px;
    border-radius: var(--cui-radius, 10px);
    border: 1px solid var(--cui-border, var(--dnb-border));
    background: var(--cui-card, var(--dnb-card));
    font-size: 11.5px;
    line-height: 1.45;
  }
  .cui-dual-channel-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  .cui-dual-channel-row[data-kind="hold"] {
    border-left: 2.5px solid var(--cui-red, #ef4444);
    padding-left: 7px;
  }
  .cui-dual-channel-row[data-kind="inquiry"] {
    border-left: 2.5px solid var(--cui-accent, var(--dnb-accent, #38bdf8));
    padding-left: 7px;
  }
  .cui-dual-channel-row[data-kind="inquiry"][data-channel="advisor"] {
    border-left-color: var(--cui-amber, #f59e0b);
  }
  .cui-dual-channel-main {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    flex: 1 1 180px;
    min-width: 0;
  }
  .cui-dual-channel-tag {
    font-size: 11px;
    font-weight: 500;
    padding: 1px 6px;
    border-radius: 999px;
    white-space: nowrap;
    background: var(--cui-accent-soft, rgba(56, 189, 248, 0.14));
    color: var(--cui-accent, var(--dnb-accent));
  }
  .cui-dual-channel-tag[data-kind="hold"] {
    background: var(--cui-red-soft, rgba(239, 68, 68, 0.14));
    color: var(--cui-red, #ef4444);
  }
  .cui-dual-channel-tag[data-kind="inquiry"][data-channel="advisor"] {
    background: var(--cui-amber-soft, rgba(245, 158, 11, 0.15));
    color: var(--cui-amber, #d97706);
  }
  .cui-dual-channel-text {
    color: var(--cui-text, var(--dnb-text));
    overflow-wrap: anywhere;
    min-width: 0;
  }
  .cui-dual-channel-state {
    font-size: 11px;
    color: var(--cui-muted, var(--dnb-text-3));
    white-space: nowrap;
  }
`
