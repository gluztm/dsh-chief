/**
 * src/client/v3/styles/interactions.js — Font Scale, Host Glass Transparency & Head-Pat Wave FX
 */
export const CSS_CUI_INTERACTIONS = `
  /* ============================================================================
   * Global 3-Tier Font Scale ('compact' | 'standard' | 'large')
   * Never uses CSS zoom so 2D/3D canvas coordinates & pointer hit-tests stay exact.
   * ========================================================================== */
  .dnb-panel.cui-v3-host[data-cui-scale="compact"] .dnb-view {
    font-size: 12px;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="compact"] .cui-card-title {
    font-size: 12px;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="compact"] .cui-card-preview {
    font-size: 11px;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="compact"] .cui-well-body {
    font-size: 11.5px;
    line-height: 1.52;
  }

  .dnb-panel.cui-v3-host[data-cui-scale="standard"] .dnb-view {
    font-size: 13px;
    line-height: 1.56;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="standard"] .cui-card-title {
    font-size: 13.5px;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="standard"] .cui-card-preview {
    font-size: 12px;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="standard"] .cui-well-body {
    font-size: 12.75px;
    line-height: 1.66;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="standard"] .cui-ed-entry-title {
    font-size: 15px;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="standard"] .cui-ed-quote-body {
    font-size: 13.5px;
    line-height: 1.78;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="standard"] .cui-wish-ghost,
  .dnb-panel.cui-v3-host[data-cui-scale="standard"] .dnb-sec-input {
    font-size: 13px !important;
  }

  .dnb-panel.cui-v3-host[data-cui-scale="large"] .dnb-view {
    font-size: 14.5px;
    line-height: 1.64;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .cui-card-title {
    font-size: 15px !important;
    line-height: 1.44;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .cui-card-preview {
    font-size: 13.5px !important;
    line-height: 1.54;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .cui-well-body {
    font-size: 14.25px !important;
    line-height: 1.74;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .cui-ed-entry-title {
    font-size: 16.5px !important;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .cui-ed-entry-preview {
    font-size: 13.5px !important;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .cui-ed-quote-body {
    font-size: 14.5px !important;
    line-height: 1.82;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .cui-ed-tab {
    font-size: 15px;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .cui-cls-seg-tab {
    font-size: 13.5px;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .cui-btn {
    font-size: 12.5px;
    height: 27px;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .cui-chip {
    font-size: 12px;
    height: 26px;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .cui-wish-ghost,
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .dnb-sec-input {
    font-size: 14.5px !important;
  }
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .cui-slim-trigger,
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .cui-cls-composer-prompt,
  .dnb-panel.cui-v3-host[data-cui-scale="large"] .cui-ed-composer-prompt {
    font-size: 13.5px;
  }

  /* Interactive Chief Name Head-Pat & 3-Tier Chatter Cadence */
  .cui-chief-pat-btn {
    appearance: none;
    -webkit-appearance: none;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 26px;
    margin: 0;
    padding: 0 5px 0 0;
    border: 0;
    border-radius: 0;
    background: transparent;
    box-shadow: none;
    outline: none;
    line-height: 1;
    cursor: pointer;
    user-select: none;
    min-width: 0;
    overflow: visible;
  }
  .cui-chief-pat-btn:hover,
  .cui-chief-pat-btn:active,
  .cui-chief-pat-btn:focus {
    background: transparent;
    border: 0;
    box-shadow: none;
    outline: none;
  }
  .cui-chief-pat-btn:focus-visible {
    text-decoration: underline;
    text-underline-offset: 3px;
    text-decoration-color: var(--cui-accent-hi);
  }
  .cui-chief-name-txt {
    display: inline-flex;
    align-items: baseline;
    white-space: pre;
    max-width: 116px;
    overflow: hidden;
    text-overflow: ellipsis;
    padding: 4px 1px;
    margin: -4px -1px;
  }
  .cui-chief-pat-btn[data-patting="1"] .cui-chief-name-txt {
    overflow: visible;
  }
  .cui-chief-char {
    display: inline-block;
    white-space: pre;
    transform-origin: 50% 88%;
    transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1), color 180ms ease;
  }
  .cui-chief-pat-btn[data-patting="1"] .cui-chief-char {
    will-change: transform, opacity;
  }
  .cui-chief-pat-btn:hover .cui-chief-char {
    transform: translateY(-0.6px);
  }
  .cui-chief-pat-btn:active .cui-chief-char {
    transform: translateY(1.8px) scale(1.09, 0.80);
  }
  .cui-chief-pat-btn[data-patting="1"][data-pat-mode="silent"] .cui-chief-char {
    animation: cui-pat-char-silent 580ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }
  .cui-chief-pat-btn[data-patting="1"][data-pat-mode="keypoint"] .cui-chief-char {
    animation: cui-pat-char-keypoint 620ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }
  .cui-chief-pat-btn[data-patting="1"][data-pat-mode="chatty"] .cui-chief-char {
    animation: cui-pat-char-chatty 760ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }
  .cui-chief-pat-btn[data-patting="1"] .cui-chief-char {
    animation-delay: calc(var(--cui-char-i, 0) * 34ms);
  }
  .cui-chatter-pip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 15px;
    height: 15px;
    margin-left: 2px;
    margin-right: 1px;
    border-radius: 0;
    background: transparent;
    box-shadow: none;
    flex-shrink: 0;
    transition: color 160ms ease, transform 160ms ease, opacity 160ms ease;
  }
  .cui-chatter-pip svg {
    display: block;
    vertical-align: 0 !important;
  }
  .cui-chatter-pip[data-chatter="silent"] {
    color: var(--cui-faint);
    opacity: 0.62;
    background: transparent;
    box-shadow: none;
  }
  .cui-chatter-pip[data-chatter="keypoint"] {
    color: var(--cui-accent-hi);
    background: transparent;
    box-shadow: none;
  }
  .cui-chatter-pip[data-chatter="chatty"] {
    color: var(--cui-magenta);
    background: transparent;
    box-shadow: none;
    filter: drop-shadow(0 0 4px color-mix(in srgb, var(--cui-magenta) 34%, transparent));
    animation: cui-pat-pip-pulse 2.2s ease-in-out infinite;
  }

  .cui-pat-layer {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 42;
    overflow: visible;
  }
  .cui-pat-bubble {
    position: absolute;
    max-width: min(232px, calc(100% - 20px));
    padding: 6px 9px;
    border-radius: 10px;
    border: 1px solid var(--cui-border-strong);
    background: var(--cui-panel);
    color: var(--cui-text);
    box-shadow: 0 10px 26px rgba(0, 0, 0, 0.28), 0 0 0 1px var(--cui-accent-soft);
    display: inline-flex;
    flex-direction: column;
    gap: 2px;
    font-family: var(--cui-font-sans);
    font-size: 11.5px;
    line-height: 1.42;
    animation: cui-pat-bubble-pop 2.15s cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }
  html[data-ds-theme-source="light"] .cui-pat-bubble {
    box-shadow: 0 8px 20px rgba(24, 24, 28, 0.14), 0 0 0 1px var(--cui-accent-soft);
  }
  .cui-pat-bubble::before {
    content: "";
    position: absolute;
    top: -5px;
    left: var(--cui-pat-arrow-x, 22px);
    width: 8px;
    height: 8px;
    background: var(--cui-panel);
    border-left: 1px solid var(--cui-border-strong);
    border-top: 1px solid var(--cui-border-strong);
    transform: rotate(45deg);
  }
  .cui-pat-badge {
    font-size: 10.5px;
    font-weight: 600;
    color: var(--cui-accent-hi);
    letter-spacing: 0.01em;
  }
  .cui-pat-badge[data-chatter="silent"] {
    color: var(--cui-muted);
  }
  .cui-pat-badge[data-chatter="chatty"] {
    color: var(--cui-magenta);
  }
  .cui-pat-line {
    color: var(--cui-text);
    font-weight: 500;
    word-break: break-word;
  }

  @keyframes cui-pat-char-silent {
    0% { transform: translateY(0) scale(1, 1); opacity: 1; }
    28% { transform: translateY(2.8px) scale(1.12, 0.74); opacity: 0.72; }
    68% { transform: translateY(0.8px) scale(1.03, 0.94); opacity: 0.88; }
    100% { transform: translateY(0) scale(1, 1); opacity: 1; }
  }
  @keyframes cui-pat-char-keypoint {
    0% { transform: translateY(0) scale(1, 1); }
    24% { transform: translateY(2.8px) scale(1.16, 0.72); }
    58% { transform: translateY(-3.6px) scale(0.92, 1.14); color: var(--cui-accent-hi); }
    82% { transform: translateY(0.5px) scale(1.02, 0.98); }
    100% { transform: translateY(0) scale(1, 1); }
  }
  @keyframes cui-pat-char-chatty {
    0% { transform: translateY(0) scale(1, 1) rotate(0deg); }
    20% { transform: translateY(3px) scale(1.18, 0.70) rotate(0deg); }
    48% { transform: translateY(-4.2px) scale(0.92, 1.15) rotate(-5.5deg); color: var(--cui-magenta); }
    72% { transform: translateY(-1.8px) scale(1.04, 0.96) rotate(4.5deg); color: var(--cui-accent-hi); }
    88% { transform: translateY(0.4px) scale(1.01, 0.99) rotate(-1deg); }
    100% { transform: translateY(0) scale(1, 1) rotate(0deg); }
  }
  @keyframes cui-pat-bubble-pop {
    0% { opacity: 0; transform: translateY(-4px) scale(0.94); }
    8% { opacity: 1; transform: translateY(0) scale(1); }
    84% { opacity: 1; transform: translateY(0) scale(1); }
    100% { opacity: 0; transform: translateY(-3px) scale(0.97); }
  }
  @keyframes cui-pat-pip-pulse {
    0%, 100% { transform: scale(1); opacity: 1; }
    50% { transform: scale(1.12); opacity: 0.78; }
  }
  @media (prefers-reduced-motion: reduce) {
    .cui-chief-pat-btn[data-patting="1"],
    .cui-chief-pat-btn[data-patting="1"] .cui-chief-char,
    .cui-pat-bubble,
    .cui-chatter-pip[data-chatter="chatty"] {
      animation: none !important;
    }
  }
`
