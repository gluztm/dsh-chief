/**
 * src/client/styles/tts.js — 助手 TTS 语音播报与设置工作台双模样式
 */

export const CSS_TTS = `
  .dnb-panel[data-dnb-skin] .dnb-reply-summary-row {
    display: flex;
    align-items: center;
    gap: 6px;
    width: 100%;
  }
  .dnb-panel[data-dnb-skin] .dnb-reply-summary-row .dnb-reply-summary-btn {
    flex: 1;
    min-width: 0;
  }
  .dnb-panel[data-dnb-skin] .dnb-tts-btn {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    height: 21px;
    padding: 0 6px;
    border-radius: 999px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--dnb-text-3);
    font-size: 10.5px;
    line-height: 1;
    cursor: pointer;
    flex-shrink: 0;
    transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
  }
  .dnb-panel[data-dnb-skin] .dnb-tts-btn:hover {
    background: var(--dnb-hover);
    color: var(--dnb-accent);
    border-color: var(--dnb-border);
  }
  .dnb-panel[data-dnb-skin] .dnb-tts-btn[data-active="1"] {
    background: var(--dnb-accent-soft);
    color: var(--dnb-accent);
    border-color: var(--dnb-accent);
  }
  .dnb-panel[data-dnb-skin] .dnb-tts-head-btn {
    color: var(--dnb-accent);
    background: var(--dnb-accent-soft);
    border-color: var(--dnb-accent);
  }
  .dnb-panel[data-dnb-skin] .dnb-tts-nowbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 5px 10px;
    margin-bottom: 6px;
    border-radius: 10px;
    border: 1px solid var(--dnb-border-strong);
    background: var(--dnb-accent-soft);
    color: var(--dnb-text);
    font-size: 11px;
  }
  .dnb-panel[data-dnb-skin] .dnb-tts-nowbar-left {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
    flex: 1;
  }
  .dnb-panel[data-dnb-skin] .dnb-tts-nowbar-label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 500;
  }
  .dnb-panel[data-dnb-skin] .dnb-tts-nowbar-tag {
    font-size: 10px;
    padding: 1px 6px;
    border-radius: 999px;
    background: var(--dnb-surface-2, rgba(127, 127, 127, 0.12));
    color: var(--dnb-text-2);
    flex-shrink: 0;
  }
  .dnb-panel[data-dnb-skin] .dnb-tts-wave {
    display: inline-flex;
    align-items: flex-end;
    gap: 2px;
    height: 11px;
    flex-shrink: 0;
  }
  .dnb-panel[data-dnb-skin] .dnb-tts-wave > span {
    width: 2px;
    height: 4px;
    border-radius: 2px;
    background: var(--dnb-accent);
    animation: dnb-tts-eq 0.9s ease-in-out infinite;
  }
  .dnb-panel[data-dnb-skin] .dnb-tts-wave > span:nth-child(2) {
    height: 9px;
    animation-delay: 0.18s;
  }
  .dnb-panel[data-dnb-skin] .dnb-tts-wave > span:nth-child(3) {
    height: 6px;
    animation-delay: 0.36s;
  }
  @keyframes dnb-tts-eq {
    0%, 100% { transform: scaleY(0.5); opacity: 0.75; }
    50% { transform: scaleY(1.25); opacity: 1; }
  }
  @media (prefers-reduced-motion: reduce) {
    .dnb-panel[data-dnb-skin] .dnb-tts-wave > span {
      animation: none;
    }
  }
  .dnb-panel[data-dnb-skin] .dnb-tts-field-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(196px, 1fr));
    gap: 8px;
  }
  .dnb-panel[data-dnb-skin] .dnb-tts-status-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 8px;
    border-radius: 8px;
    font-size: 11px;
    border: 1px solid var(--dnb-border);
    background: var(--dnb-surface-2, rgba(127, 127, 127, 0.08));
    color: var(--dnb-text-2);
  }
  .dnb-panel[data-dnb-skin] .dnb-tts-status-pill[data-tone="green"] {
    border-color: var(--dnb-sage);
    background: rgba(48, 209, 88, 0.1);
    color: var(--dnb-sage);
  }
  .dnb-panel[data-dnb-skin] .dnb-tts-status-pill[data-tone="amber"] {
    border-color: var(--dnb-amber);
    background: var(--dnb-amber-soft);
    color: var(--dnb-amber);
  }
  .dnb-panel[data-dnb-skin] .dnb-voice-btn {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border: 1px solid transparent;
    border-radius: 50%;
    background: transparent;
    color: var(--dnb-text-3);
    cursor: pointer;
    flex-shrink: 0;
    transition: background-color 0.14s ease, color 0.14s ease, border-color 0.14s ease, transform 0.14s ease;
  }
  .dnb-panel[data-dnb-skin] .dnb-voice-btn:hover:not(:disabled) {
    background: var(--dnb-surface-2, rgba(127, 127, 127, 0.12));
    color: var(--dnb-text);
  }
  .dnb-panel[data-dnb-skin] .dnb-voice-btn:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }
  .dnb-panel[data-dnb-skin] .dnb-voice-btn[data-recording="1"] {
    background: rgba(239, 68, 68, 0.16);
    border-color: rgba(239, 68, 68, 0.55);
    color: #ef4444;
    animation: dnb-voice-pulse 1.25s ease-in-out infinite;
  }
  .dnb-panel[data-dnb-skin] .dnb-voice-btn[data-active="1"] {
    background: var(--dnb-accent-soft, rgba(99, 102, 241, 0.16));
    border-color: var(--dnb-accent);
    color: var(--dnb-accent);
  }
  .dnb-panel[data-dnb-skin] .dnb-voice-btn[data-wake="1"] {
    background: var(--dnb-sage-soft, rgba(45, 212, 191, 0.14));
    border-color: var(--dnb-sage, #2dd4bf);
    color: var(--dnb-sage, #2dd4bf);
  }
  @keyframes dnb-voice-pulse {
    0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.35); }
    50% { box-shadow: 0 0 0 5px rgba(239, 68, 68, 0); }
  }
  .dnb-panel[data-dnb-skin] .dnb-voice-rec-strip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 7px 11px;
    margin-bottom: 6px;
    border-radius: 13px;
    border: 1px solid rgba(239, 68, 68, 0.44);
    background: linear-gradient(135deg, rgba(239, 68, 68, 0.16), rgba(245, 158, 11, 0.1));
    backdrop-filter: blur(16px) saturate(1.45);
    -webkit-backdrop-filter: blur(16px) saturate(1.45);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 8px 22px rgba(0, 0, 0, 0.16);
    font-size: 11.5px;
    color: var(--dnb-text);
  }
  .dnb-panel[data-dnb-skin] .dnb-voice-mode-dock {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 7px 11px;
    margin-bottom: 6px;
    border-radius: 13px;
    border: 1px solid rgba(99, 102, 241, 0.48);
    background: linear-gradient(135deg, rgba(99, 102, 241, 0.18), rgba(56, 189, 248, 0.12));
    backdrop-filter: blur(16px) saturate(1.45);
    -webkit-backdrop-filter: blur(16px) saturate(1.45);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 8px 24px rgba(0, 0, 0, 0.16);
    font-size: 11.5px;
    color: var(--dnb-text);
  }
  .dnb-panel[data-dnb-skin] .dnb-sec-shell[data-voice-mode="1"] {
    border-color: var(--dnb-accent);
    box-shadow: 0 0 0 1px rgba(99, 102, 241, 0.25), 0 6px 22px rgba(99, 102, 241, 0.16);
  }
  .dnb-panel[data-dnb-skin] .dnb-workspace-shell {
    position: relative;
  }
`
