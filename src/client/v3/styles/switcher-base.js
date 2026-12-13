/**
 * src/client/v3/styles/switcher-base.js — V3 Theme Preset Switcher Base UI
 */
export const CSS_CUI_SWITCHER_BASE = `
  /* ------------------------------------------------ V3 Theme Preset Switcher UI */
  .cui-theme-grid {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .cui-theme-opt {
    width: 100%;
    padding: 11px 12px;
    border-radius: var(--cui-card-radius);
    border: 1px solid var(--cui-border);
    background: var(--cui-card);
    box-shadow: var(--cui-bevel);
    color: var(--cui-text);
    font-family: var(--cui-font-sans);
    display: flex;
    align-items: center;
    gap: 12px;
    text-align: left;
    cursor: pointer;
    transition: border-color .14s ease, background .14s ease, box-shadow .14s ease;
  }
  .cui-theme-opt:hover {
    border-color: var(--cui-border-strong);
    background: var(--cui-card-hover);
  }
  .cui-theme-opt[data-active="1"] {
    border-color: var(--cui-accent-border);
    box-shadow: inset 3px 0 0 var(--cui-accent), 0 0 0 1px var(--cui-accent-border), var(--cui-bevel);
  }
  .cui-theme-thumb {
    width: 60px;
    height: 44px;
    border-radius: 6px;
    overflow: hidden;
    flex-shrink: 0;
    display: flex;
    position: relative;
    background: var(--tp-bg, #12161F);
    border: 1px solid var(--tp-border, rgba(128, 138, 155, 0.28));
  }
  .cui-theme-thumb[data-thumb-theme="class"] {
    --tp-rail: #1A1B20;
    --tp-bg: #1E1F24;
    --tp-card: #262830;
    --tp-border: #323540;
    --tp-accent: #3B82F6;
    --tp-d2: #10B981;
    --tp-d3: #F59E0B;
  }
  html[data-ds-theme-source="light"] .cui-theme-thumb[data-thumb-theme="class"] {
    --tp-rail: #EBEEF5;
    --tp-bg: #F4F6FA;
    --tp-card: #FFFFFF;
    --tp-border: rgba(15, 23, 42, 0.16);
    --tp-accent: #2563EB;
    --tp-d2: #16A34A;
    --tp-d3: #D97706;
  }
  .cui-theme-thumb[data-thumb-theme="slate"] {
    --tp-rail: #0D1017;
    --tp-bg: #12161F;
    --tp-card: #171C26;
    --tp-border: #252E3F;
    --tp-accent: #2F7CF6;
    --tp-d2: #3BC868;
    --tp-d3: #F25C54;
  }
  html[data-ds-theme-source="light"] .cui-theme-thumb[data-thumb-theme="slate"] {
    --tp-rail: #D5E2F7;
    --tp-bg: #E1EBFA;
    --tp-card: #EAF2FD;
    --tp-border: #C2D5F0;
    --tp-accent: #1E63E6;
    --tp-d2: #158D44;
    --tp-d3: #CE2A2A;
  }
  .cui-theme-thumb[data-thumb-theme="linen"] {
    --tp-rail: #1F1E1D;
    --tp-bg: #262624;
    --tp-card: #30302E;
    --tp-border: rgba(222, 220, 209, 0.16);
    --tp-accent: #D97757;
    --tp-d2: #8CA87E;
    --tp-d3: #D4B06D;
  }
  html[data-ds-theme-source="light"] .cui-theme-thumb[data-thumb-theme="linen"] {
    --tp-rail: #EDE3D6;
    --tp-bg: #F3EADF;
    --tp-card: #F8F1E8;
    --tp-border: rgba(92, 60, 40, 0.15);
    --tp-accent: #C96442;
    --tp-d2: #2D6636;
    --tp-d3: #A8661D;
  }
  .cui-theme-thumb[data-thumb-theme="glass"] {
    --tp-rail: #101622;
    --tp-bg: #0D121B;
    --tp-card: #161E2C;
    --tp-border: rgba(206, 226, 248, 0.20);
    --tp-accent: #56B4D3;
    --tp-d2: #F1F5FA;
    --tp-d3: #22C55E;
  }
  html[data-ds-theme-source="light"] .cui-theme-thumb[data-thumb-theme="glass"] {
    --tp-rail: #E0E7F0;
    --tp-bg: #E9EEF4;
    --tp-card: #F7FAFC;
    --tp-border: rgba(34, 52, 78, 0.16);
    --tp-accent: #2E6F8E;
    --tp-d2: #172334;
    --tp-d3: #16A34A;
  }
  .cui-theme-thumb[data-thumb-theme="prism"] {
    --tp-rail: #09090B;
    --tp-bg: #0E0E11;
    --tp-card: #151519;
    --tp-border: rgba(255, 255, 255, 0.15);
    --tp-accent: #3D9BFF;
    --tp-d2: #B07CFF;
    --tp-d3: #FF5FA2;
    --tp-d4: #FFC24B;
  }
  html[data-ds-theme-source="light"] .cui-theme-thumb[data-thumb-theme="prism"] {
    --tp-rail: #E0D8F0;
    --tp-bg: #EAE3F7;
    --tp-card: #EFE9FA;
    --tp-border: rgba(74, 48, 122, 0.20);
    --tp-accent: #4B79D6;
    --tp-d2: #6B4CC7;
    --tp-d3: #C2465B;
    --tp-d4: #B5771A;
  }
  .cui-thumb-blueprint {
    background-image: linear-gradient(155deg, color-mix(in srgb, var(--tp-accent) 12%, transparent) 0%, transparent 65%), linear-gradient(to right, color-mix(in srgb, var(--tp-accent) 16%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--tp-accent) 16%, transparent) 1px, transparent 1px);
    background-size: 100% 100%, 8px 8px, 8px 8px;
  }
  .cui-thumb-plain {
    flex-direction: column;
    padding: 5px;
    gap: 4px;
    justify-content: space-between;
  }
  .cui-tp-seg {
    height: 9px;
    border-radius: 3px;
    background: var(--tp-rail);
    border: 1px solid var(--tp-border);
    padding: 1.5px;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 1.5px;
  }
  .cui-tp-seg-pill {
    border-radius: 2px;
    background: transparent;
  }
  .cui-tp-seg-pill.is-on {
    background: var(--tp-accent);
  }
  .cui-thumb-paper {
    flex-direction: column;
    padding: 6px;
    gap: 5px;
    justify-content: space-between;
  }
  .cui-tp-paper-head {
    display: flex;
    gap: 4px;
    padding-bottom: 4px;
    border-bottom: 1px solid var(--tp-border);
  }
  .cui-tp-paper-quote {
    padding-left: 5px;
    border-left: 2px solid var(--tp-accent);
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .cui-thumb-mica {
    padding: 4px;
    gap: 3.5px;
    background-image: radial-gradient(65% 75% at 15% 15%, color-mix(in srgb, var(--tp-accent) 22%, transparent), transparent 65%), radial-gradient(60% 70% at 88% 85%, rgba(216, 199, 222, 0.18), transparent 65%);
  }
  .cui-tp-mica-rail {
    width: 10px;
    border-radius: 3.5px;
    background: var(--tp-card);
    border: 1px solid var(--tp-border);
    padding: 3px 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
  }
  .cui-tp-mica-dot {
    width: 4px;
    height: 4px;
    border-radius: 2px;
    background: var(--tp-border);
  }
  .cui-tp-mica-dot.is-accent {
    background: var(--tp-accent);
  }
  .cui-tp-mica-col {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }
  .cui-tp-mica-top {
    height: 9px;
    border-radius: 3.5px;
    background: var(--tp-card);
    border: 1px solid var(--tp-border);
    padding: 0 3px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .cui-tp-mica-stage {
    flex: 1;
    border-radius: 3.5px;
    background: color-mix(in srgb, var(--tp-accent) 9%, var(--tp-card));
    border: 1px solid var(--tp-border);
    padding: 4px;
    display: flex;
    align-items: flex-end;
  }
  .cui-tp-rail {
    width: 13px;
    background: var(--tp-rail);
    border-right: 1px solid var(--tp-border);
    display: flex;
    flex-direction: column;
    align-items: center;
    padding-top: 6px;
    gap: 3.5px;
  }
  .cui-tp-rail-pill {
    width: 7px;
    height: 7px;
    border-radius: 2px;
    background: var(--tp-accent);
  }
  .cui-tp-rail-mini {
    width: 5px;
    height: 5px;
    border-radius: 1.5px;
    background: var(--tp-border);
  }
  .cui-tp-body {
    flex: 1;
    min-width: 0;
    padding: 5px 5.5px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    position: relative;
  }
  .cui-tp-prism-bar {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 1.5px;
    background: linear-gradient(90deg, var(--tp-accent), var(--tp-d2), var(--tp-d3), var(--tp-d4));
  }
  .cui-tp-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
  }
  .cui-tp-bar {
    width: 16px;
    height: 3px;
    border-radius: 2px;
    background: var(--tp-border);
  }
  .cui-tp-bar.is-accent {
    background: var(--tp-accent);
    width: 18px;
  }
  .cui-tp-dots {
    display: inline-flex;
    gap: 2px;
  }
  .cui-tp-dots > span {
    width: 3.5px;
    height: 3.5px;
    border-radius: 50%;
  }
  .cui-tp-card {
    height: 17px;
    border-radius: 3px;
    background: var(--tp-card);
    border: 1px solid var(--tp-border);
    padding: 3.5px 4px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 2.5px;
  }
  .cui-tp-line {
    display: block;
    height: 2.5px;
    border-radius: 2px;
    background: var(--tp-border);
    width: 82%;
  }
  .cui-tp-line.is-accent {
    background: color-mix(in srgb, var(--tp-accent) 72%, var(--tp-border));
    width: 68%;
  }
  .cui-tp-line.is-short {
    width: 52%;
  }
  .cui-tp-bento {
    height: 18px;
    border-radius: 2px;
    border: 1px solid var(--tp-border);
    background: var(--tp-card);
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: 1fr 1fr;
    overflow: hidden;
  }
  .cui-tp-bento > span {
    border-right: 0.5px solid var(--tp-border);
    border-bottom: 0.5px solid var(--tp-border);
  }
  .cui-tp-bento > span:first-child {
    box-shadow: inset 0 1.5px 0 var(--tp-d2);
  }
  .cui-tp-bento > span:nth-child(2n) {
    border-right: none;
  }
  .cui-tp-bento > span:nth-child(n+3) {
    border-bottom: none;
  }

  /* Blueprint Craft Dedicated Spec Picker + Main Blueprint Canvas Texture */
  .dnb-panel.cui-v3-host[data-cui-theme="slate"]:not([data-dnb-skin="custom"]):not([data-cui-host-glass="1"]) .cui-main {
    background-color: var(--cui-panel);
    background-image: linear-gradient(155deg, rgba(47, 124, 246, 0.065) 0%, rgba(11, 20, 38, 0.02) 55%, rgba(56, 189, 248, 0.045) 100%), linear-gradient(to right, rgba(110, 164, 245, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(110, 164, 245, 0.045) 1px, transparent 1px);
    background-size: 100% 100%, 120px 120px, 120px 120px;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="slate"]:not([data-dnb-skin="custom"]):not([data-cui-host-glass="1"]) .cui-main {
    background-color: var(--cui-panel);
    background-image: linear-gradient(155deg, rgba(255, 255, 255, 0.30) 0%, rgba(30, 99, 230, 0.025) 56%, rgba(30, 99, 230, 0.06) 100%), linear-gradient(to right, rgba(30, 99, 230, 0.048) 1px, transparent 1px), linear-gradient(to bottom, rgba(30, 99, 230, 0.048) 1px, transparent 1px);
    background-size: 100% 100%, 120px 120px, 120px 120px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .cui-topbar {
    box-shadow: inset 0 -1px 0 color-mix(in srgb, var(--cui-accent) 24%, transparent), var(--cui-bevel);
  }
  .cui-bp-wrap {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .cui-bp-ruler {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 6px 10px;
    border-radius: 6px;
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    box-shadow: var(--cui-well-shadow);
  }
  .cui-bp-ruler-code {
    font-family: var(--cui-font-mono);
    font-size: 10px;
    letter-spacing: 0.06em;
    color: var(--cui-cyan);
  }
  .cui-bp-ruler-leds {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .cui-bp-led {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  .cui-bp-ruler-meta {
    font-family: var(--cui-font-mono);
    font-size: 10px;
    color: var(--cui-faint);
    margin-left: 3px;
  }
  .cui-bp-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .cui-bp-grid > :first-child:nth-last-child(odd) {
    grid-column: 1 / -1;
  }
  @media (max-width: 560px) {
    .cui-bp-grid {
      grid-template-columns: 1fr;
    }
  }
  .dnb-panel.dnb-dock .cui-bp-grid {
    grid-template-columns: 1fr;
  }
  .cui-bp-card {
    padding: 10px 11px;
    border-radius: 7px;
    border: 1px solid var(--cui-border);
    background: var(--cui-card);
    box-shadow: var(--cui-bevel);
    color: var(--cui-text);
    font-family: var(--cui-font-sans);
    text-align: left;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 8px;
    transition: border-color 140ms ease, background 140ms ease, box-shadow 140ms ease;
  }
  .cui-bp-card:hover {
    border-color: var(--cui-border-strong);
    background: var(--cui-card-hover);
  }
  .cui-bp-card[data-active="1"] {
    border-color: var(--cui-accent-border);
    background: color-mix(in srgb, var(--cui-accent) 8%, var(--cui-card));
    box-shadow: inset 3px 0 0 var(--cui-accent), 0 0 0 1px var(--cui-accent-border), var(--cui-bevel);
  }
  .cui-bp-card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .cui-bp-spec-code {
    font-family: var(--cui-font-mono);
    font-size: 10px;
    letter-spacing: 0.05em;
    color: var(--cui-cyan);
  }
  .cui-bp-card-main {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }
  .cui-bp-card-text {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .cui-bp-card-name {
    font-family: var(--cui-font-sans);
    font-size: 13px;
    font-weight: 600;
    color: var(--cui-text);
  }
  .cui-bp-card-desc {
    font-size: 11px;
    line-height: 1.45;
    color: var(--cui-muted);
  }
  .cui-bp-diy {
    padding: 10px 12px;
    border-radius: 7px;
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    box-shadow: var(--cui-well-shadow);
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .cui-bp-diy[data-expanded="1"] {
    border-color: var(--cui-accent-border);
  }
  .cui-bp-diy-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .cui-theme-quick {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 4px;
    padding: 3px 4px;
  }
  .cui-theme-quick > :first-child:nth-last-child(odd) {
    grid-column: 1 / -1;
  }
  .cui-seg {
    display: grid;
    grid-template-columns: repeat(var(--cui-seg-cols, 2), minmax(0, 1fr));
    gap: 4px;
    padding: 3px;
    border-radius: var(--cui-card-radius);
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    box-shadow: var(--cui-well-shadow);
  }
  .cui-seg-btn {
    height: 30px;
    min-width: 0;
    padding: 0 9px;
    border-radius: var(--cui-btn-radius);
    border: 1px solid transparent;
    background: transparent;
    color: var(--cui-muted);
    font-family: var(--cui-font-sans);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    transition: background .14s ease, color .14s ease, border-color .14s ease, box-shadow .14s ease, transform .09s ease;
  }
  .cui-seg-btn:hover:not([data-active="1"]) {
    color: var(--cui-text);
    background: color-mix(in srgb, var(--cui-accent) 7%, transparent);
  }
  .cui-seg-btn:active {
    transform: scale(0.975);
  }
  .cui-seg-btn:focus-visible {
    outline: none;
    box-shadow: 0 0 0 2px var(--cui-accent-soft);
  }
  .cui-seg-btn[data-active="1"] {
    background: var(--cui-card);
    border-color: var(--cui-accent-border);
    color: var(--cui-text);
    font-weight: 600;
    box-shadow: var(--cui-bevel);
  }
  .cui-seg-cnt {
    font-family: var(--cui-font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 10px;
    line-height: 1.45;
    padding: 0 5px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--cui-border) 55%, transparent);
    color: var(--cui-muted);
    flex-shrink: 0;
  }
  .cui-seg-btn[data-active="1"] .cui-seg-cnt {
    background: var(--cui-accent-soft);
    color: var(--cui-accent-hi, var(--cui-accent));
  }

`
