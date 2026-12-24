/**
 * src/client/v3/styles/voice-settings/portability-extra.js — Extracted from v3/styles/pages-voice-settings.js.
 */
export const CSS_CUI_VS_PORTABILITY_EXTRA = `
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

`
