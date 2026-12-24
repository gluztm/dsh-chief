/**
 * src/client/v3/styles/voice-settings/voice-surface.js — Extracted from v3/styles/pages-voice-settings.js.
 */
export const CSS_CUI_VS_VOICE_SURFACE = `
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
   * 10. Classic iOS Frosted Glass + Layered Glowing Sound-Wave Voice Overlay
   *     Replaces the legacy enclosed room / orb / inbox stage across all 5 themes
   * ============================================================================ */
  .dnb-panel.cui-v3-host {
    position: relative;
  }
  .dnb-panel.cui-v3-host .cui-root.c4-root {
    position: relative;
  }
  .dnb-panel.cui-v3-host .cui-root.c4-root .cui-stage {
    position: relative;
  }
  .dnb-panel.cui-v3-host .dnb-voice-stage.cui-voice-stage.cui-ios-voice {
    position: absolute;
    inset: 0;
    z-index: 60;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: center;
    padding: 24px 20px 22px;
    gap: 14px;
    overflow: hidden;
    font-family: var(--cui-font-sans);
    color: rgba(244, 247, 255, 0.96);
    background: radial-gradient(ellipse 92% 76% at 50% 62%, rgba(16, 22, 34, 0.44), rgba(8, 11, 18, 0.68));
    -webkit-backdrop-filter: blur(28px) saturate(165%);
    backdrop-filter: blur(28px) saturate(165%);
    animation: cui-ios-voice-in 240ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-voice-stage.cui-voice-stage.cui-ios-voice {
    color: rgba(15, 23, 42, 0.94);
    background: radial-gradient(ellipse 92% 76% at 50% 62%, rgba(255, 255, 255, 0.56), rgba(241, 245, 251, 0.72));
    -webkit-backdrop-filter: blur(30px) saturate(180%);
    backdrop-filter: blur(30px) saturate(180%);
  }
  @keyframes cui-ios-voice-in {
    from {
      opacity: 0;
      -webkit-backdrop-filter: blur(0px) saturate(100%);
      backdrop-filter: blur(0px) saturate(100%);
    }
    to {
      opacity: 1;
      -webkit-backdrop-filter: blur(28px) saturate(165%);
      backdrop-filter: blur(28px) saturate(165%);
    }
  }

  /* Ambient bottom aurora tint matched to each theme brand palette */
  .dnb-panel.cui-v3-host .cui-ios-voice-aurora {
    position: absolute;
    inset: -12% -10% -18%;
    pointer-events: none;
    z-index: 0;
    filter: blur(52px);
    opacity: 0.76;
    background:
      radial-gradient(ellipse 46% 36% at 32% 88%, rgba(59, 130, 246, 0.34), transparent 72%),
      radial-gradient(ellipse 44% 34% at 68% 90%, rgba(56, 189, 248, 0.28), transparent 72%);
  }
  .dnb-panel.cui-v3-host .cui-ios-voice[data-cui-theme="prism"] .cui-ios-voice-aurora {
    background:
      radial-gradient(ellipse 36% 30% at 22% 90%, rgba(66, 133, 244, 0.36), transparent 72%),
      radial-gradient(ellipse 34% 28% at 44% 92%, rgba(234, 67, 53, 0.26), transparent 72%),
      radial-gradient(ellipse 34% 28% at 64% 92%, rgba(251, 188, 5, 0.22), transparent 72%),
      radial-gradient(ellipse 36% 30% at 82% 89%, rgba(52, 168, 83, 0.30), transparent 72%);
  }
  .dnb-panel.cui-v3-host .cui-ios-voice[data-cui-theme="slate"] .cui-ios-voice-aurora {
    background:
      radial-gradient(ellipse 48% 36% at 30% 90%, rgba(47, 124, 246, 0.38), transparent 72%),
      radial-gradient(ellipse 44% 34% at 72% 88%, rgba(56, 189, 248, 0.34), transparent 72%);
  }
  .dnb-panel.cui-v3-host .cui-ios-voice[data-cui-theme="linen"] .cui-ios-voice-aurora {
    background:
      radial-gradient(ellipse 46% 36% at 30% 90%, rgba(217, 119, 87, 0.36), transparent 72%),
      radial-gradient(ellipse 46% 34% at 70% 88%, rgba(212, 176, 109, 0.30), transparent 72%);
  }
  .dnb-panel.cui-v3-host .cui-ios-voice[data-cui-theme="glass"] .cui-ios-voice-aurora {
    background:
      radial-gradient(ellipse 46% 36% at 28% 90%, rgba(56, 189, 248, 0.36), transparent 72%),
      radial-gradient(ellipse 44% 34% at 72% 88%, rgba(52, 211, 153, 0.30), transparent 72%);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-ios-voice-aurora {
    opacity: 0.42;
  }

  .dnb-panel.cui-v3-host .cui-ios-voice-top {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    text-align: center;
    max-width: min(640px, 100%);
    padding-top: 6px;
  }
  .dnb-panel.cui-v3-host .cui-ios-status-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 6px 14px;
    border-radius: 999px;
    font-size: 13px;
    font-weight: 560;
    letter-spacing: -0.01em;
    color: rgba(248, 250, 255, 0.96);
    background: rgba(255, 255, 255, 0.11);
    border: 1px solid rgba(255, 255, 255, 0.18);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
    -webkit-backdrop-filter: blur(18px);
    backdrop-filter: blur(18px);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-ios-status-pill {
    color: rgba(15, 23, 42, 0.92);
    background: rgba(255, 255, 255, 0.68);
    border-color: rgba(15, 23, 42, 0.12);
    box-shadow: 0 8px 22px rgba(15, 23, 42, 0.08);
  }
  .dnb-panel.cui-v3-host .cui-ios-status-dot {
    width: 8px;
    height: 8px;
    border-radius: 999px;
    background: #60A5FA;
    box-shadow: 0 0 10px rgba(96, 165, 250, 0.72);
    flex-shrink: 0;
  }
  .dnb-panel.cui-v3-host .cui-ios-status-pill[data-state="recording"] .cui-ios-status-dot {
    background: #F87171;
    box-shadow: 0 0 12px rgba(248, 113, 113, 0.85);
    animation: cui-ios-dot-pulse 1.15s ease-in-out infinite;
  }
  .dnb-panel.cui-v3-host .cui-ios-status-pill[data-state="speaking"] .cui-ios-status-dot {
    background: #34D399;
    box-shadow: 0 0 12px rgba(52, 211, 153, 0.85);
    animation: cui-ios-dot-pulse 0.9s ease-in-out infinite;
  }
  .dnb-panel.cui-v3-host .cui-ios-status-pill[data-state="thinking"] .cui-ios-status-dot {
    background: #FBBF24;
    box-shadow: 0 0 12px rgba(251, 191, 36, 0.82);
    animation: cui-ios-dot-pulse 0.7s ease-in-out infinite;
  }
  .dnb-panel.cui-v3-host .cui-ios-status-pill[data-standby="1"] .cui-ios-status-dot {
    background: rgba(148, 163, 184, 0.85);
    box-shadow: none;
  }
  @keyframes cui-ios-dot-pulse {
    0%, 100% { transform: scale(1); opacity: 1; }
    50% { transform: scale(1.38); opacity: 0.65; }
  }
  .dnb-panel.cui-v3-host .cui-ios-voice-sub {
    font-size: 12px;
    line-height: 1.45;
    color: rgba(226, 232, 240, 0.76);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-ios-voice-sub {
    color: rgba(51, 65, 85, 0.78);
  }
  .dnb-panel.cui-v3-host .cui-ios-heard {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 10px;
    border-radius: 999px;
    font-size: 11px;
    color: rgba(226, 232, 240, 0.82);
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.14);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-ios-heard {
    color: rgba(30, 41, 59, 0.82);
    background: rgba(15, 23, 42, 0.05);
    border-color: rgba(15, 23, 42, 0.10);
  }

  /* Frameless floating live caption area */
  .dnb-panel.cui-v3-host .cui-ios-voice-center {
    position: relative;
    z-index: 2;
    flex: 1 1 auto;
    width: 100%;
    max-width: min(680px, 100%);
    min-height: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    gap: 14px;
    overflow-y: auto;
    padding: 6px 8px;
  }
  .dnb-panel.cui-v3-host .cui-ios-voice .cui-ios-caption.dnb-voice-caption {
    width: 100%;
    max-width: 620px;
    background: transparent;
    border: 0;
    box-shadow: none;
    padding: 0 4px;
    text-align: center;
    font-size: clamp(16px, 2.35vw, 22px);
    font-weight: 500;
    line-height: 1.55;
    letter-spacing: -0.015em;
    color: rgba(248, 250, 255, 0.96);
    text-shadow: 0 2px 20px rgba(0, 0, 0, 0.32);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-ios-voice .cui-ios-caption.dnb-voice-caption {
    color: rgba(15, 23, 42, 0.94);
    text-shadow: 0 1px 16px rgba(255, 255, 255, 0.72);
  }
  .dnb-panel.cui-v3-host .cui-ios-voice .cui-ios-handoff.dnb-voice-handoff-card {
    width: 100%;
    max-width: 480px;
    padding: 12px 15px;
    border-radius: 16px;
    background: rgba(255, 255, 255, 0.11);
    border: 1px solid rgba(255, 255, 255, 0.22);
    box-shadow: 0 14px 34px rgba(0, 0, 0, 0.22);
    color: rgba(248, 250, 255, 0.96);
    -webkit-backdrop-filter: blur(22px);
    backdrop-filter: blur(22px);
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-ios-voice .cui-ios-handoff.dnb-voice-handoff-card {
    background: rgba(255, 255, 255, 0.76);
    border-color: rgba(15, 23, 42, 0.14);
    box-shadow: 0 12px 28px rgba(15, 23, 42, 0.10);
    color: rgba(15, 23, 42, 0.94);
  }
  .dnb-panel.cui-v3-host .cui-ios-handoff-k {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
    font-weight: 600;
    opacity: 0.84;
  }
  .dnb-panel.cui-v3-host .cui-ios-handoff-t {
    font-size: 13px;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }
  .dnb-panel.cui-v3-host .cui-ios-handoff-ops {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
  .dnb-panel.cui-v3-host .cui-ios-mini-btn {
    padding: 5px 13px;
    border-radius: 999px;
    font: inherit;
    font-size: 12px;
    font-weight: 550;
    cursor: pointer;
    color: rgba(248, 250, 255, 0.92);
    background: rgba(255, 255, 255, 0.12);
    border: 1px solid rgba(255, 255, 255, 0.22);
    transition: background 140ms ease, transform 120ms ease;
  }
  .dnb-panel.cui-v3-host .cui-ios-mini-btn:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.20);
  }
  .dnb-panel.cui-v3-host .cui-ios-mini-btn.is-primary {
    background: rgba(59, 130, 246, 0.82);
    border-color: rgba(147, 197, 253, 0.45);
    color: #FFFFFF;
  }
  .dnb-panel.cui-v3-host .cui-ios-mini-btn.is-primary:hover:not(:disabled) {
    background: rgba(37, 99, 235, 0.92);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-ios-mini-btn {
    color: rgba(15, 23, 42, 0.88);
    background: rgba(15, 23, 42, 0.06);
    border-color: rgba(15, 23, 42, 0.14);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-ios-mini-btn.is-primary {
    color: #FFFFFF;
    background: rgba(37, 99, 235, 0.90);
    border-color: rgba(37, 99, 235, 0.55);
  }

  /* Bottom wave canvas + classic circular iOS controls */
  .dnb-panel.cui-v3-host .cui-ios-voice-bottom {
    position: relative;
    z-index: 2;
    width: 100%;
    max-width: min(760px, 100%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    padding-bottom: 22px;
  }
  .dnb-panel.cui-v3-host .cui-ios-wave-trigger {
    position: relative;
    width: 100%;
    height: clamp(160px, 28vh, 240px);
    padding: 0;
    margin: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 28px;
    transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease;
  }
  .dnb-panel.cui-v3-host .cui-ios-wave-trigger:hover:not(:disabled) {
    transform: scale(1.018);
  }
  .dnb-panel.cui-v3-host .cui-ios-wave-trigger:active:not(:disabled) {
    transform: scale(0.985);
  }
  .dnb-panel.cui-v3-host .cui-ios-wave-trigger:focus-visible {
    outline: 1.5px solid rgba(147, 197, 253, 0.65);
    outline-offset: 2px;
  }
  .dnb-panel.cui-v3-host .cui-ios-wave-trigger:disabled {
    cursor: default;
    opacity: 0.92;
  }
  .dnb-panel.cui-v3-host .cui-ios-wave-canvas {
    width: 100%;
    height: 100%;
    display: block;
    pointer-events: none;
  }
  .dnb-panel.cui-v3-host .cui-ios-controls.dnb-voice-stage-actions {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 34px;
    padding: 0;
    margin: 0;
    background: transparent;
    border: 0;
  }
  .dnb-panel.cui-v3-host .cui-ios-circle-btn {
    position: relative;
    width: 56px;
    height: 56px;
    padding: 0;
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    color: rgba(248, 250, 255, 0.94);
    background: rgba(255, 255, 255, 0.14);
    border: 1px solid rgba(255, 255, 255, 0.24);
    box-shadow: 0 10px 26px rgba(0, 0, 0, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.22);
    -webkit-backdrop-filter: blur(20px);
    backdrop-filter: blur(20px);
    transition: transform 150ms cubic-bezier(0.22, 1, 0.36, 1), background 150ms ease, border-color 150ms ease;
  }
  .dnb-panel.cui-v3-host .cui-ios-circle-btn:hover:not(:disabled) {
    transform: translateY(-2px) scale(1.04);
    background: rgba(255, 255, 255, 0.22);
  }
  .dnb-panel.cui-v3-host .cui-ios-circle-btn:active:not(:disabled) {
    transform: scale(0.95);
  }
  .dnb-panel.cui-v3-host .cui-ios-circle-btn:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .dnb-panel.cui-v3-host .cui-ios-circle-btn[data-active="1"] {
    background: rgba(56, 189, 248, 0.28);
    border-color: rgba(125, 211, 252, 0.56);
    color: #E0F2FE;
    box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.16), 0 10px 26px rgba(0, 0, 0, 0.22);
  }
  .dnb-panel.cui-v3-host .cui-ios-circle-btn.is-primary {
    width: 62px;
    height: 62px;
    background: rgba(255, 255, 255, 0.90);
    border-color: rgba(255, 255, 255, 0.96);
    color: #0F172A;
    box-shadow: 0 12px 30px rgba(0, 0, 0, 0.26);
  }
  .dnb-panel.cui-v3-host .cui-ios-circle-btn.is-primary:hover:not(:disabled) {
    background: #FFFFFF;
  }
  .dnb-panel.cui-v3-host .cui-ios-circle-btn.is-primary .cui-ios-btn-lbl {
    top: calc(100% + 4px);
  }
  .dnb-panel.cui-v3-host .cui-ios-circle-btn.is-hangup {
    background: rgba(239, 68, 68, 0.86);
    border-color: rgba(254, 202, 202, 0.42);
    color: #FFFFFF;
    box-shadow: 0 10px 26px rgba(239, 68, 68, 0.34);
  }
  .dnb-panel.cui-v3-host .cui-ios-circle-btn.is-hangup:hover:not(:disabled) {
    background: rgba(220, 38, 38, 0.94);
  }
  .dnb-panel.cui-v3-host .cui-ios-btn-lbl {
    position: absolute;
    top: calc(100% + 7px);
    left: 50%;
    transform: translateX(-50%);
    font-size: 11px;
    font-weight: 500;
    white-space: nowrap;
    color: rgba(226, 232, 240, 0.84);
    pointer-events: none;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-ios-circle-btn {
    color: rgba(15, 23, 42, 0.90);
    background: rgba(255, 255, 255, 0.72);
    border-color: rgba(15, 23, 42, 0.14);
    box-shadow: 0 10px 24px rgba(15, 23, 42, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.9);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-ios-circle-btn:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.92);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-ios-circle-btn[data-active="1"] {
    background: rgba(37, 99, 235, 0.16);
    border-color: rgba(37, 99, 235, 0.42);
    color: #1D4ED8;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-ios-circle-btn.is-primary {
    background: #0F172A;
    border-color: #0F172A;
    color: #F8FAFC;
    box-shadow: 0 12px 28px rgba(15, 23, 42, 0.20);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-ios-circle-btn.is-hangup {
    background: #EF4444;
    border-color: #EF4444;
    color: #FFFFFF;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-ios-btn-lbl {
    color: rgba(30, 41, 59, 0.80);
  }

  /* Two direct composer voice buttons (Dictate + Voice Mode) subtle active polish */
  .dnb-panel.cui-v3-host .dnb-voice-btn[data-cui-voice-dictate="1"][data-recording="1"] {
    color: #FFFFFF;
    background: rgba(239, 68, 68, 0.88);
    border-color: rgba(254, 202, 202, 0.45);
  }
  .dnb-panel.cui-v3-host .dnb-voice-btn[data-cui-voice-mode="1"][data-active="1"] {
    color: var(--cui-accent);
    background: var(--cui-accent-soft);
    border-color: var(--cui-accent-border);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-voice-btn[data-cui-voice-dictate="1"][data-recording="1"] {
    color: #FFFFFF;
    background: #DC2626;
    border-color: #DC2626;
  }

  @media (prefers-reduced-motion: reduce) {
    .dnb-panel.cui-v3-host .dnb-voice-stage.cui-voice-stage.cui-ios-voice {
      animation: none;
    }
    .dnb-panel.cui-v3-host .cui-ios-status-dot {
      animation: none;
    }
  }
  .dnb-panel.cui-v3-host[data-motion="still"] .dnb-voice-stage.cui-voice-stage.cui-ios-voice {
    animation: none;
  }
  .dnb-panel.cui-v3-host[data-motion="still"] .cui-ios-status-dot {
    animation: none;
  }

  /* Anytime voice quick settings (shared by Simple Settings tab & iOS Voice Mode sheet) */
  .dnb-panel.cui-v3-host .cui-ios-settings-btn {
    position: absolute;
    top: 20px;
    right: 20px;
    z-index: 6;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border-radius: 999px;
    font: inherit;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    color: rgba(244, 247, 255, 0.90);
    background: rgba(255, 255, 255, 0.11);
    border: 1px solid rgba(255, 255, 255, 0.20);
    -webkit-backdrop-filter: blur(18px);
    backdrop-filter: blur(18px);
    transition: background 140ms ease, border-color 140ms ease, transform 140ms ease;
  }
  .dnb-panel.cui-v3-host .cui-ios-settings-btn:hover {
    background: rgba(255, 255, 255, 0.20);
  }
  .dnb-panel.cui-v3-host .cui-ios-settings-btn[data-active="1"] {
    background: rgba(59, 130, 246, 0.30);
    border-color: rgba(147, 197, 253, 0.56);
    color: #EFF6FF;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-ios-settings-btn {
    color: rgba(15, 23, 42, 0.88);
    background: rgba(255, 255, 255, 0.72);
    border-color: rgba(15, 23, 42, 0.14);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-ios-settings-btn:hover {
    background: rgba(255, 255, 255, 0.92);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-ios-settings-btn[data-active="1"] {
    background: rgba(37, 99, 235, 0.16);
    border-color: rgba(37, 99, 235, 0.44);
    color: #1D4ED8;
  }
  .dnb-panel.cui-v3-host .cui-ios-settings-sheet {
    position: absolute;
    top: 58px;
    right: 20px;
    z-index: 7;
    width: min(352px, calc(100% - 40px));
    max-height: calc(100% - 110px);
    overflow-y: auto;
    overflow-x: hidden;
    padding: 12px 13px 13px;
    border-radius: 18px;
    background: rgba(15, 21, 34, 0.74);
    border: 1px solid rgba(255, 255, 255, 0.20);
    box-shadow: 0 22px 48px rgba(0, 0, 0, 0.40);
    -webkit-backdrop-filter: blur(28px) saturate(165%);
    backdrop-filter: blur(28px) saturate(165%);
    color: rgba(244, 247, 255, 0.94);
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-ios-settings-sheet {
    background: rgba(255, 255, 255, 0.84);
    border-color: rgba(15, 23, 42, 0.14);
    box-shadow: 0 18px 42px rgba(15, 23, 42, 0.16);
    color: rgba(15, 23, 42, 0.94);
  }
  .dnb-panel.cui-v3-host .cui-ios-settings-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding-bottom: 8px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.14);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-ios-settings-head {
    border-bottom-color: rgba(15, 23, 42, 0.10);
  }
  .dnb-panel.cui-v3-host .cui-ios-settings-title {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    font-weight: 600;
  }
  .dnb-panel.cui-v3-host .cui-ios-settings-close {
    width: 26px;
    height: 26px;
    padding: 0;
    border-radius: 999px;
    border: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: rgba(255, 255, 255, 0.10);
    color: inherit;
    cursor: pointer;
  }
  .dnb-panel.cui-v3-host .cui-ios-settings-close:hover {
    background: rgba(255, 255, 255, 0.20);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-ios-settings-close {
    background: rgba(15, 23, 42, 0.06);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-ios-settings-close:hover {
    background: rgba(15, 23, 42, 0.12);
  }

  .cui-vq-root {
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 11.5px;
    min-width: 0;
  }
  .cui-vq-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-width: 0;
  }
  .cui-vq-lbl {
    font-size: 12px;
    color: var(--c4-text, var(--cui-text));
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cui-vq-sub-lbl {
    font-size: 11px;
    color: var(--c4-muted, var(--cui-muted));
    flex-shrink: 0;
  }
  .cui-vq-sec {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-top: 8px;
    border-top: 1px solid var(--c4-edge, var(--cui-border));
    min-width: 0;
  }
  .cui-vq-head {
    font-size: 11.5px;
    font-weight: 600;
    color: var(--c4-text, var(--cui-text));
  }
  .cui-vq-seg {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 3px;
    padding: 3px;
    border-radius: 9px;
    border: 1px solid var(--c4-edge, var(--cui-border));
    background: var(--c4-well, var(--cui-well));
  }
  .cui-vq-seg-btn {
    border: 1px solid transparent;
    border-radius: 6px;
    background: transparent;
    color: var(--c4-muted, var(--cui-muted));
    font: inherit;
    font-size: 11px;
    padding: 4px 5px;
    cursor: pointer;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-vq-seg-btn[data-active="1"] {
    background: var(--c4-surface, var(--cui-card));
    border-color: var(--c4-accent-edge, var(--cui-accent-border));
    color: var(--c4-accent, var(--cui-accent));
    font-weight: 550;
  }
  .cui-vq-pane {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }
  .cui-vq-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    min-width: 0;
  }
  .cui-vq-toggle,
  .cui-vq-chip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 1px solid var(--c4-edge, var(--cui-border));
    border-radius: 7px;
    background: var(--c4-surface, var(--cui-card));
    color: var(--c4-muted, var(--cui-muted));
    font: inherit;
    font-size: 11px;
    line-height: 1.25;
    padding: 3px 8px;
    cursor: pointer;
    white-space: nowrap;
    flex-shrink: 0;
  }
  .cui-vq-toggle[data-active="1"],
  .cui-vq-chip[data-active="1"],
  .cui-vq-chip.is-accent {
    border-color: var(--c4-accent-edge, var(--cui-accent-border));
    background: var(--c4-accent-soft, var(--cui-accent-soft));
    color: var(--c4-accent, var(--cui-accent));
    font-weight: 550;
  }
  .cui-vq-status,
  .cui-vq-hint {
    font-size: 11px;
    line-height: 1.4;
    padding: 5px 8px;
    border-radius: 8px;
    background: var(--c4-well, var(--cui-well));
    border: 1px solid var(--c4-edge, var(--cui-border));
    color: var(--c4-muted, var(--cui-muted));
    overflow-wrap: anywhere;
  }
  .cui-vq-status[data-tone="ok"] {
    color: var(--c4-ok, var(--cui-green));
  }
  .cui-vq-status[data-tone="warn"] {
    color: var(--c4-warn, var(--cui-amber));
  }
  .cui-vq-link {
    align-self: flex-start;
    border: 0;
    background: transparent;
    padding: 1px 0;
    font: inherit;
    font-size: 11px;
    color: var(--c4-muted, var(--cui-muted));
    cursor: pointer;
    text-decoration: underline;
    text-underline-offset: 2px;
  }
  .cui-vq-fields {
    display: flex;
    flex-direction: column;
    gap: 5px;
    min-width: 0;
  }
  .cui-vq-grid2 {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 5px;
  }
  .cui-vq-input,
  .cui-vq-select {
    width: 100%;
    min-width: 0;
    height: 29px;
    padding: 3px 8px;
    border-radius: 7px;
    border: 1px solid var(--c4-edge, var(--cui-border));
    background: var(--c4-surface, var(--cui-card));
    color: var(--c4-text, var(--cui-text));
    font: inherit;
    font-size: 11.5px;
    box-sizing: border-box;
  }
  .cui-vq-ops {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
  }
  .cui-vq-probe-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .cui-vq-probe-btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 5px 11px;
    border-radius: 8px;
    border: 1px solid var(--c4-edge-strong, var(--cui-border-strong));
    background: var(--c4-surface, var(--cui-card));
    color: var(--c4-text, var(--cui-text));
    font: inherit;
    font-size: 11.5px;
    font-weight: 500;
    cursor: pointer;
    flex-shrink: 0;
  }
  .cui-vq-probe-btn:disabled {
    opacity: 0.6;
    cursor: default;
  }
  .cui-vq-msg {
    font-size: 11px;
    color: var(--c4-ok, var(--cui-green));
    overflow-wrap: anywhere;
  }
  .cui-vq-msg[data-tone="warn"] {
    color: var(--c4-warn, var(--cui-amber));
  }

  /* High-contrast frosted overrides when inside the iOS Voice Mode sheet */
  .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-lbl {
    color: rgba(244, 247, 255, 0.94);
  }
  .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-head {
    color: rgba(244, 247, 255, 0.96);
  }
  .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-sub-lbl {
    color: rgba(226, 232, 240, 0.74);
  }
  .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-sec {
    border-top-color: rgba(255, 255, 255, 0.14);
  }
  .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-seg {
    background: rgba(255, 255, 255, 0.08);
    border-color: rgba(255, 255, 255, 0.14);
  }
  .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-seg-btn {
    color: rgba(226, 232, 240, 0.78);
  }
  .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-seg-btn[data-active="1"] {
    background: rgba(255, 255, 255, 0.20);
    border-color: rgba(147, 197, 253, 0.50);
    color: #FFFFFF;
  }
  .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-toggle {
    background: rgba(255, 255, 255, 0.10);
    border-color: rgba(255, 255, 255, 0.18);
    color: rgba(226, 232, 240, 0.84);
  }
  .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-chip {
    background: rgba(255, 255, 255, 0.10);
    border-color: rgba(255, 255, 255, 0.18);
    color: rgba(226, 232, 240, 0.86);
  }
  .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-toggle[data-active="1"] {
    background: rgba(59, 130, 246, 0.34);
    border-color: rgba(147, 197, 253, 0.56);
    color: #EFF6FF;
  }
  .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-chip[data-active="1"] {
    background: rgba(59, 130, 246, 0.34);
    border-color: rgba(147, 197, 253, 0.56);
    color: #EFF6FF;
  }
  .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-chip.is-accent {
    background: rgba(59, 130, 246, 0.82);
    border-color: rgba(147, 197, 253, 0.55);
    color: #FFFFFF;
  }
  .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-status {
    background: rgba(255, 255, 255, 0.08);
    border-color: rgba(255, 255, 255, 0.12);
    color: rgba(226, 232, 240, 0.86);
  }
  .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-hint {
    background: rgba(255, 255, 255, 0.08);
    border-color: rgba(255, 255, 255, 0.12);
    color: rgba(226, 232, 240, 0.80);
  }
  .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-status[data-tone="ok"] {
    color: #6EE7B7;
  }
  .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-status[data-tone="warn"] {
    color: #FCD34D;
  }
  .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-input {
    background: rgba(255, 255, 255, 0.10);
    border-color: rgba(255, 255, 255, 0.20);
    color: #F8FAFC;
  }
  .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-select {
    background: rgba(20, 27, 42, 0.90);
    border-color: rgba(255, 255, 255, 0.20);
    color: #F8FAFC;
  }
  .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-probe-btn {
    background: rgba(255, 255, 255, 0.14);
    border-color: rgba(255, 255, 255, 0.24);
    color: #F8FAFC;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-lbl {
    color: rgba(15, 23, 42, 0.92);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-head {
    color: rgba(15, 23, 42, 0.94);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-sub-lbl {
    color: rgba(51, 65, 85, 0.80);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-sec {
    border-top-color: rgba(15, 23, 42, 0.10);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-seg {
    background: rgba(15, 23, 42, 0.05);
    border-color: rgba(15, 23, 42, 0.10);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-seg-btn {
    color: rgba(51, 65, 85, 0.80);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-seg-btn[data-active="1"] {
    background: #FFFFFF;
    border-color: rgba(37, 99, 235, 0.42);
    color: #1D4ED8;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-toggle {
    background: rgba(15, 23, 42, 0.05);
    border-color: rgba(15, 23, 42, 0.14);
    color: rgba(30, 41, 59, 0.86);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-chip {
    background: rgba(15, 23, 42, 0.05);
    border-color: rgba(15, 23, 42, 0.14);
    color: rgba(30, 41, 59, 0.86);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-toggle[data-active="1"] {
    background: rgba(37, 99, 235, 0.14);
    border-color: rgba(37, 99, 235, 0.42);
    color: #1D4ED8;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-chip[data-active="1"] {
    background: rgba(37, 99, 235, 0.14);
    border-color: rgba(37, 99, 235, 0.42);
    color: #1D4ED8;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-chip.is-accent {
    background: #2563EB;
    border-color: #2563EB;
    color: #FFFFFF;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-status {
    background: rgba(15, 23, 42, 0.04);
    border-color: rgba(15, 23, 42, 0.10);
    color: rgba(30, 41, 59, 0.84);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-hint {
    background: rgba(15, 23, 42, 0.04);
    border-color: rgba(15, 23, 42, 0.10);
    color: rgba(51, 65, 85, 0.80);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-status[data-tone="ok"] {
    color: #047857;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-status[data-tone="warn"] {
    color: #B45309;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-input {
    background: rgba(255, 255, 255, 0.86);
    border-color: rgba(15, 23, 42, 0.16);
    color: #0F172A;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-select {
    background: rgba(255, 255, 255, 0.90);
    border-color: rgba(15, 23, 42, 0.16);
    color: #0F172A;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-vq-root[data-surface="ios"] .cui-vq-probe-btn {
    background: rgba(255, 255, 255, 0.88);
    border-color: rgba(15, 23, 42, 0.18);
    color: #0F172A;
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

`
