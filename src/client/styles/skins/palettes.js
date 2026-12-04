/**
 * src/client/styles/skins/palettes.js — Skin Tokens, Soft Overrides, Fan Gauge & Skin Cards
 */
export const CSS_SKINS_PALETTES = `
  /* ========================================================================
   * 1. Five Curated Built-In Themes (Dark Mode Base + Light Mode Expandable)
   * ======================================================================== */

  /* --- A. glass (Default): 纸墨静室 · Flexoki Paper & Ink (Things 3 x Minimal) --- */
  html[data-dnb-skin="glass"],
  html[data-dnb-skin="glass"] .dnb-menu,
  html[data-dnb-skin="glass"] .dnb-modal-card,
  html[data-dnb-skin="glass"] .dnb-toast,
  .dnb-panel[data-dnb-skin="glass"] {
    --dnb-skin-bg: #100F0F;
    --dnb-skin-ambient: none;
    --dnb-card: #1C1B1A;
    --dnb-card-hover: #282726;
    --dnb-surface-sub: #171615;
    --dnb-head-tint: transparent;
    --dnb-fill: rgba(206, 205, 195, 0.065);
    --dnb-elevated: #222120;
    --dnb-popover: #1C1B1A;
    --dnb-border: rgba(206, 205, 195, 0.10);
    --dnb-border-strong: rgba(206, 205, 195, 0.18);
    --dnb-text: #CECDC3;
    --dnb-text-2: #9F9D96;
    --dnb-text-3: #878580;
    --dnb-accent: #4385BE;
    --dnb-accent-soft: rgba(67, 133, 190, 0.14);
    --dnb-primary-bg: #205EA6;
    --dnb-primary-bg-hover: #4385BE;
    --dnb-primary-fg: #FFFCF0;
    --dnb-sage: #879A39;
    --dnb-sage-soft: rgba(135, 154, 57, 0.14);
    --dnb-amber: #D0A215;
    --dnb-amber-soft: rgba(208, 162, 21, 0.14);
    --dnb-coral: #D14D41;
    --dnb-coral-soft: rgba(209, 77, 65, 0.14);
    --dnb-switch-on: #879A39;
    --dnb-switch-off: rgba(206, 205, 195, 0.20);
    --dnb-radius-panel: 12px;
    --dnb-radius-card: 8px;
    --dnb-radius-pill: 8px;
    --dnb-font-display: inherit;
    --dnb-skin-shadow: none;
  }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin="glass"],
  html[data-ds-theme-source="light"][data-dnb-skin="glass"],
  html[data-ds-theme-source="light"][data-dnb-skin="glass"] .dnb-menu,
  html[data-ds-theme-source="light"][data-dnb-skin="glass"] .dnb-modal-card,
  html[data-ds-theme-source="light"][data-dnb-skin="glass"] .dnb-toast {
    /* legacy light mist ref: #dde3ee */
    --dnb-skin-bg: #E6EFFC;
    --dnb-skin-ambient: none;
    --dnb-card: #F0F6FE;
    --dnb-card-hover: #E4EFFD;
    --dnb-surface-sub: #DCE8FA;
    --dnb-head-tint: rgba(30, 99, 230, 0.045);
    --dnb-fill: rgba(18, 30, 51, 0.06);
    --dnb-elevated: #F0F6FE;
    --dnb-popover: #F0F6FE;
    --dnb-border: #C2D5F0;
    --dnb-border-strong: #9EBAE4;
    --dnb-text: #121E33;
    --dnb-text-2: #445978;
    --dnb-text-3: #6B80A0;
    --dnb-accent: #1E63E6;
    --dnb-accent-soft: rgba(30, 99, 230, 0.12);
    --dnb-primary-bg: #1E63E6;
    --dnb-primary-bg-hover: #1752C4;
    --dnb-primary-fg: #F0F6FE;
    --dnb-sage: #158D44;
    --dnb-sage-soft: rgba(21, 141, 68, 0.12);
    --dnb-amber: #A86B0D;
    --dnb-amber-soft: rgba(168, 107, 13, 0.12);
    --dnb-coral: #CE2A2A;
    --dnb-coral-soft: rgba(206, 42, 42, 0.11);
    --dnb-switch-on: #158D44;
    --dnb-switch-off: #B3C8E8;
    --dnb-skin-shadow: 0 14px 36px rgba(18, 30, 51, 0.12);
  }

  /* --- B. editorial: Claude x Craft Warm Paper Studio --- */
  html[data-dnb-skin="editorial"],
  html[data-dnb-skin="editorial"] .dnb-menu,
  html[data-dnb-skin="editorial"] .dnb-modal-card,
  html[data-dnb-skin="editorial"] .dnb-toast,
  .dnb-panel[data-dnb-skin="editorial"] {
    --dnb-skin-bg: #171412;
    --dnb-skin-ambient: none;
    --dnb-card: #24201c;
    --dnb-card-hover: #2d2824;
    --dnb-surface-sub: #1c1916;
    --dnb-head-tint: rgba(245, 232, 214, 0.045);
    --dnb-fill: rgba(245, 232, 214, 0.085);
    --dnb-elevated: #2e2925;
    --dnb-popover: #26221e;
    --dnb-border: rgba(245, 232, 214, 0.16);
    --dnb-border-strong: rgba(245, 232, 214, 0.28);
    --dnb-text: #f5efe6;
    --dnb-text-2: rgba(245, 239, 230, 0.76);
    --dnb-text-3: rgba(245, 239, 230, 0.48);
    --dnb-accent: #de825d;
    --dnb-accent-soft: rgba(222, 130, 93, 0.15);
    --dnb-primary-bg: #cf6e48;
    --dnb-primary-bg-hover: #bd5f3a;
    --dnb-primary-fg: #ffffff;
    --dnb-sage: #7aad8c;
    --dnb-sage-soft: rgba(122, 173, 140, 0.14);
    --dnb-amber: #d7af6b;
    --dnb-amber-soft: rgba(215, 175, 107, 0.14);
    --dnb-coral: #dd736a;
    --dnb-coral-soft: rgba(221, 115, 106, 0.13);
    --dnb-switch-on: #6fa381;
    --dnb-switch-off: rgba(245, 232, 214, 0.20);
    --dnb-radius-panel: 16px;
    --dnb-radius-card: 12px;
    --dnb-radius-pill: 8px;
    --dnb-font-display: "Source Han Serif SC", "Noto Serif SC", "PingFang SC", "Microsoft YaHei UI", sans-serif;
    --dnb-skin-shadow: 0 20px 44px rgba(10, 7, 5, 0.44);
  }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin="editorial"],
  html[data-ds-theme-source="light"][data-dnb-skin="editorial"],
  html[data-ds-theme-source="light"][data-dnb-skin="editorial"] .dnb-menu,
  html[data-ds-theme-source="light"][data-dnb-skin="editorial"] .dnb-modal-card,
  html[data-ds-theme-source="light"][data-dnb-skin="editorial"] .dnb-toast {
    /* legacy light editorial ref: #e4dcd0 #f3eee5 */
    --dnb-skin-bg: #F3E7DC;
    --dnb-skin-ambient: none;
    --dnb-card: #FAF1E8;
    --dnb-card-hover: #EFE0D3;
    --dnb-surface-sub: #EBD9CA;
    --dnb-head-tint: rgba(128, 70, 44, 0.05);
    --dnb-fill: rgba(128, 70, 44, 0.08);
    --dnb-elevated: #FAF1E8;
    --dnb-popover: #FAF1E8;
    --dnb-border: rgba(128, 70, 44, 0.18);
    --dnb-border-strong: rgba(128, 70, 44, 0.30);
    --dnb-text: #211814;
    --dnb-text-2: #523E34;
    --dnb-text-3: #82695C;
    --dnb-accent: #C96340;
    --dnb-accent-soft: rgba(201, 99, 64, 0.13);
    --dnb-primary-bg: #C96340;
    --dnb-primary-bg-hover: #AA4B2B;
    --dnb-primary-fg: #FAF1E8;
    --dnb-sage: #49754B;
    --dnb-sage-soft: rgba(73, 117, 75, 0.12);
    --dnb-amber: #A8661D;
    --dnb-amber-soft: rgba(168, 102, 29, 0.12);
    --dnb-coral: #9A2B2B;
    --dnb-coral-soft: rgba(154, 43, 43, 0.11);
    --dnb-switch-on: #C96340;
    --dnb-switch-off: #D9C3B1;
    --dnb-skin-shadow: 0 12px 32px rgba(72, 42, 26, 0.11);
  }

  /* --- C. botanical: MUJI x Things 3 Quiet Forest --- */
  html[data-dnb-skin="botanical"],
  html[data-dnb-skin="botanical"] .dnb-menu,
  html[data-dnb-skin="botanical"] .dnb-modal-card,
  html[data-dnb-skin="botanical"] .dnb-toast,
  .dnb-panel[data-dnb-skin="botanical"] {
    --dnb-skin-bg: #111614;
    --dnb-skin-ambient: none;
    --dnb-card: #1b2320;
    --dnb-card-hover: #222c28;
    --dnb-surface-sub: #151b18;
    --dnb-head-tint: rgba(218, 232, 223, 0.045);
    --dnb-fill: rgba(218, 232, 223, 0.085);
    --dnb-elevated: #252f2b;
    --dnb-popover: #1e2622;
    --dnb-border: rgba(218, 232, 223, 0.15);
    --dnb-border-strong: rgba(218, 232, 223, 0.26);
    --dnb-text: #ebf0ec;
    --dnb-text-2: rgba(226, 235, 229, 0.75);
    --dnb-text-3: rgba(226, 235, 229, 0.48);
    --dnb-accent: #71ad94;
    --dnb-accent-soft: rgba(113, 173, 148, 0.16);
    --dnb-primary-bg: #58967c;
    --dnb-primary-bg-hover: #49836a;
    --dnb-primary-fg: #ffffff;
    --dnb-sage: #71ad94;
    --dnb-sage-soft: rgba(113, 173, 148, 0.14);
    --dnb-amber: #cea575;
    --dnb-amber-soft: rgba(206, 165, 117, 0.14);
    --dnb-coral: #d97a78;
    --dnb-coral-soft: rgba(217, 122, 120, 0.13);
    --dnb-switch-on: #66a389;
    --dnb-switch-off: rgba(218, 232, 223, 0.18);
    --dnb-radius-panel: 18px;
    --dnb-radius-card: 13px;
    --dnb-radius-pill: 10px;
    --dnb-font-display: inherit;
    --dnb-skin-shadow: 0 18px 42px rgba(5, 10, 8, 0.42);
  }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin="botanical"],
  html[data-ds-theme-source="light"][data-dnb-skin="botanical"],
  html[data-ds-theme-source="light"][data-dnb-skin="botanical"] .dnb-menu,
  html[data-ds-theme-source="light"][data-dnb-skin="botanical"] .dnb-modal-card,
  html[data-ds-theme-source="light"][data-dnb-skin="botanical"] .dnb-toast {
    --dnb-skin-bg: #E4F2EA;
    --dnb-skin-ambient: none;
    --dnb-card: #EEF8F2;
    --dnb-card-hover: #E1F1E8;
    --dnb-surface-sub: #D9ECE2;
    --dnb-head-tint: rgba(18, 76, 52, 0.05);
    --dnb-fill: rgba(18, 76, 52, 0.075);
    --dnb-elevated: #EEF8F2;
    --dnb-popover: #EEF8F2;
    --dnb-border: rgba(18, 76, 52, 0.14);
    --dnb-border-strong: rgba(18, 76, 52, 0.24);
    --dnb-text: #10241C;
    --dnb-text-2: #3B5C4E;
    --dnb-text-3: #608273;
    --dnb-accent: #0E8A5E;
    --dnb-accent-soft: rgba(14, 138, 94, 0.11);
    --dnb-primary-bg: #142820;
    --dnb-primary-bg-hover: #1E3A2F;
    --dnb-primary-fg: #EEF8F2;
    --dnb-sage: #158450;
    --dnb-sage-soft: rgba(21, 132, 80, 0.11);
    --dnb-amber: #C47A10;
    --dnb-amber-soft: rgba(196, 122, 16, 0.12);
    --dnb-coral: #D13B3B;
    --dnb-coral-soft: rgba(209, 59, 59, 0.10);
    --dnb-switch-on: #0E8A5E;
    --dnb-switch-off: #B8D6C6;
    --dnb-skin-shadow: 0 10px 32px rgba(16, 48, 34, 0.10);
  }

  /* --- D. starlight: Velvet Twilight & Champagne Stars --- */
  html[data-dnb-skin="starlight"],
  html[data-dnb-skin="starlight"] .dnb-menu,
  html[data-dnb-skin="starlight"] .dnb-modal-card,
  html[data-dnb-skin="starlight"] .dnb-toast,
  .dnb-panel[data-dnb-skin="starlight"] {
    --dnb-skin-bg: #131220;
    --dnb-skin-ambient: radial-gradient(circle at 18% 10%, rgba(233, 144, 171, 0.13), transparent 44%), radial-gradient(circle at 84% 86%, rgba(140, 158, 255, 0.11), transparent 46%);
    --dnb-card: #1f1d32;
    --dnb-card-hover: #282540;
    --dnb-surface-sub: #171527;
    --dnb-head-tint: rgba(220, 208, 255, 0.055);
    --dnb-fill: rgba(220, 208, 255, 0.09);
    --dnb-elevated: #292642;
    --dnb-popover: #221f38;
    --dnb-border: rgba(220, 208, 255, 0.17);
    --dnb-border-strong: rgba(232, 164, 188, 0.30);
    --dnb-text: #f8f5fc;
    --dnb-text-2: rgba(238, 232, 249, 0.76);
    --dnb-text-3: rgba(238, 232, 249, 0.50);
    --dnb-accent: #e990ab;
    --dnb-accent-soft: rgba(233, 144, 171, 0.17);
    --dnb-primary-bg: #d46f90;
    --dnb-primary-bg-hover: #c35e7f;
    --dnb-primary-fg: #ffffff;
    --dnb-sage: #86d2ba;
    --dnb-sage-soft: rgba(134, 210, 186, 0.14);
    --dnb-amber: #ebc273;
    --dnb-amber-soft: rgba(235, 194, 115, 0.15);
    --dnb-coral: #f18b98;
    --dnb-coral-soft: rgba(241, 139, 152, 0.13);
    --dnb-switch-on: #7cc5ad;
    --dnb-switch-off: rgba(220, 208, 255, 0.20);
    --dnb-radius-panel: 22px;
    --dnb-radius-card: 16px;
    --dnb-radius-pill: 999px;
    --dnb-font-display: inherit;
    --dnb-skin-shadow: 0 22px 48px rgba(10, 8, 24, 0.50);
  }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin="starlight"],
  html[data-ds-theme-source="light"][data-dnb-skin="starlight"],
  html[data-ds-theme-source="light"][data-dnb-skin="starlight"] .dnb-menu,
  html[data-ds-theme-source="light"][data-dnb-skin="starlight"] .dnb-modal-card,
  html[data-ds-theme-source="light"][data-dnb-skin="starlight"] .dnb-toast {
    --dnb-skin-bg: #EDE7F8;
    --dnb-skin-ambient: radial-gradient(circle at 16% 12%, rgba(107, 76, 199, 0.10), transparent 46%), radial-gradient(circle at 85% 86%, rgba(75, 121, 214, 0.08), transparent 46%);
    --dnb-card: #F4F0FC;
    --dnb-card-hover: #EAE2F8;
    --dnb-surface-sub: #E4DCF3;
    --dnb-head-tint: rgba(74, 48, 122, 0.055);
    --dnb-fill: rgba(74, 48, 122, 0.08);
    --dnb-elevated: #F4F0FC;
    --dnb-popover: #F4F0FC;
    --dnb-border: rgba(74, 48, 122, 0.14);
    --dnb-border-strong: rgba(74, 48, 122, 0.26);
    --dnb-text: #1D162C;
    --dnb-text-2: #4E4268;
    --dnb-text-3: #766992;
    --dnb-accent: #6B4CC7;
    --dnb-accent-soft: rgba(107, 76, 199, 0.11);
    --dnb-primary-bg: #6B4CC7;
    --dnb-primary-bg-hover: #5A3DB3;
    --dnb-primary-fg: #F4F0FC;
    --dnb-sage: #2E8466;
    --dnb-sage-soft: rgba(46, 132, 102, 0.11);
    --dnb-amber: #B5771A;
    --dnb-amber-soft: rgba(181, 119, 26, 0.11);
    --dnb-coral: #C2465B;
    --dnb-coral-soft: rgba(194, 70, 91, 0.11);
    --dnb-switch-on: #6B4CC7;
    --dnb-switch-off: #CFC3E8;
    --dnb-skin-shadow: 0 14px 36px rgba(42, 28, 74, 0.11);
  }

  /* --- E. classic: Neutral Minimal Fallback --- */
  html[data-dnb-skin="classic"],
  html[data-dnb-skin="classic"] .dnb-menu,
  html[data-dnb-skin="classic"] .dnb-modal-card,
  html[data-dnb-skin="classic"] .dnb-toast,
  .dnb-panel[data-dnb-skin="classic"] {
    --dnb-skin-bg: #15161b;
    --dnb-skin-ambient: none;
    --dnb-card: #202229;
    --dnb-card-hover: #272a33;
    --dnb-surface-sub: #191b21;
    --dnb-head-tint: rgba(148, 163, 184, 0.06);
    --dnb-fill: rgba(148, 163, 184, 0.11);
    --dnb-elevated: #282b34;
    --dnb-popover: #23242a;
    --dnb-border: rgba(148, 163, 184, 0.20);
    --dnb-border-strong: rgba(148, 163, 184, 0.34);
    --dnb-text: #f3f4f6;
    --dnb-text-2: #cbd5e1;
    --dnb-text-3: #94a3b8;
    --dnb-accent: #60a5fa;
    --dnb-accent-soft: rgba(96, 165, 250, 0.15);
    --dnb-sage: #4ade80;
    --dnb-sage-soft: rgba(74, 222, 128, 0.13);
    --dnb-amber: #fbbf24;
    --dnb-amber-soft: rgba(251, 191, 36, 0.13);
    --dnb-coral: #f87171;
    --dnb-coral-soft: rgba(248, 113, 113, 0.13);
    --dnb-switch-on: #3b82f6;
    --dnb-switch-off: rgba(148, 163, 184, 0.25);
    --dnb-radius-panel: 18px;
    --dnb-radius-card: 12px;
    --dnb-radius-pill: 9px;
    --dnb-font-display: inherit;
    --dnb-skin-shadow: 0 20px 48px rgba(0, 0, 0, 0.28);
  }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin="classic"],
  html[data-ds-theme-source="light"][data-dnb-skin="classic"],
  html[data-ds-theme-source="light"][data-dnb-skin="classic"] .dnb-menu,
  html[data-ds-theme-source="light"][data-dnb-skin="classic"] .dnb-modal-card,
  html[data-ds-theme-source="light"][data-dnb-skin="classic"] .dnb-toast {
    --dnb-skin-bg: #E6EFFC;
    --dnb-skin-ambient: none;
    --dnb-card: #F0F6FE;
    --dnb-card-hover: #E4EFFD;
    --dnb-surface-sub: #DCE8FA;
    --dnb-head-tint: rgba(30, 99, 230, 0.045);
    --dnb-fill: rgba(18, 30, 51, 0.06);
    --dnb-elevated: #F0F6FE;
    --dnb-popover: #F0F6FE;
    --dnb-border: #C2D5F0;
    --dnb-border-strong: #9EBAE4;
    --dnb-text: #121E33;
    --dnb-text-2: #445978;
    --dnb-text-3: #6B80A0;
    --dnb-accent: #1E63E6;
    --dnb-accent-soft: rgba(30, 99, 230, 0.12);
    --dnb-primary-bg: #1E63E6;
    --dnb-primary-bg-hover: #1752C4;
    --dnb-primary-fg: #F0F6FE;
    --dnb-sage: #158D44;
    --dnb-sage-soft: rgba(21, 141, 68, 0.12);
    --dnb-amber: #A86B0D;
    --dnb-amber-soft: rgba(168, 107, 13, 0.12);
    --dnb-coral: #CE2A2A;
    --dnb-coral-soft: rgba(206, 42, 42, 0.11);
    --dnb-switch-on: #1E63E6;
    --dnb-switch-off: #B3C8E8;
    --dnb-skin-shadow: 0 14px 36px rgba(18, 30, 51, 0.12);
  }

  /* --- E2. tide: Deep Tide Blue & Mint (@iridiumgit) --- */
  html[data-dnb-skin="tide"],
  html[data-dnb-skin="tide"] .dnb-menu,
  html[data-dnb-skin="tide"] .dnb-modal-card,
  html[data-dnb-skin="tide"] .dnb-toast,
  .dnb-panel[data-dnb-skin="tide"] {
    --dnb-skin-bg: #0b1420;
    --dnb-skin-ambient: radial-gradient(circle at 18% 12%, rgba(122, 170, 240, 0.13), transparent 44%), radial-gradient(circle at 84% 86%, rgba(53, 201, 139, 0.09), transparent 46%);
    --dnb-card: #122033;
    --dnb-card-hover: #182a42;
    --dnb-surface-sub: #0f1a29;
    --dnb-head-tint: rgba(122, 170, 240, 0.06);
    --dnb-fill: rgba(122, 170, 240, 0.10);
    --dnb-elevated: #1a2d47;
    --dnb-popover: #142438;
    --dnb-border: rgba(122, 170, 240, 0.19);
    --dnb-border-strong: rgba(122, 170, 240, 0.34);
    --dnb-text: #eaf2fc;
    --dnb-text-2: rgba(218, 232, 248, 0.78);
    --dnb-text-3: rgba(186, 208, 234, 0.54);
    --dnb-accent: #7aaaf0;
    --dnb-accent-soft: rgba(122, 170, 240, 0.16);
    --dnb-primary-bg: #3b7be0;
    --dnb-primary-bg-hover: #2d6cd0;
    --dnb-primary-fg: #ffffff;
    --dnb-sage: #35c98b;
    --dnb-sage-soft: rgba(53, 201, 139, 0.14);
    --dnb-amber: #f2bc68;
    --dnb-amber-soft: rgba(242, 188, 104, 0.15);
    --dnb-coral: #f08080;
    --dnb-coral-soft: rgba(240, 128, 128, 0.14);
    --dnb-switch-on: #35c98b;
    --dnb-switch-off: rgba(122, 170, 240, 0.24);
    --dnb-radius-panel: 20px;
    --dnb-radius-card: 14px;
    --dnb-radius-pill: 999px;
    --dnb-font-display: inherit;
    --dnb-skin-shadow: 0 22px 48px rgba(4, 10, 22, 0.48);
    --dnb-canvas-bg: #08111e;
    --dnb-canvas-line: #6da0e8;
    --dnb-canvas-label: #eaf2fc;
    --dnb-canvas-label-meta: #9eb8da;
    --dnb-canvas-focus: #7aaaf0;
  }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin="tide"],
  html[data-ds-theme-source="light"][data-dnb-skin="tide"],
  html[data-ds-theme-source="light"][data-dnb-skin="tide"] .dnb-menu,
  html[data-ds-theme-source="light"][data-dnb-skin="tide"] .dnb-modal-card,
  html[data-ds-theme-source="light"][data-dnb-skin="tide"] .dnb-toast {
    --dnb-skin-bg: #f4f6f8;
    --dnb-skin-ambient: radial-gradient(circle at 16% 12%, rgba(36, 88, 182, 0.07), transparent 44%), radial-gradient(circle at 85% 86%, rgba(53, 201, 139, 0.06), transparent 46%);
    --dnb-card: #ffffff;
    --dnb-card-hover: #edf2f7;
    --dnb-surface-sub: #eaf0f6;
    --dnb-head-tint: rgba(36, 88, 182, 0.045);
    --dnb-fill: rgba(36, 88, 182, 0.075);
    --dnb-elevated: #ffffff;
    --dnb-popover: #ffffff;
    --dnb-border: #ccd7e5;
    --dnb-border-strong: #9fb5d1;
    --dnb-text: #0f1e30;
    --dnb-text-2: #3b5068;
    --dnb-text-3: #647b96;
    --dnb-accent: #2458b6;
    --dnb-accent-soft: rgba(36, 88, 182, 0.11);
    --dnb-primary-bg: #2458b6;
    --dnb-primary-bg-hover: #1c4796;
    --dnb-primary-fg: #ffffff;
    --dnb-sage: #1a9464;
    --dnb-sage-soft: rgba(26, 148, 100, 0.11);
    --dnb-amber: #b87615;
    --dnb-amber-soft: rgba(184, 118, 21, 0.12);
    --dnb-coral: #c94a58;
    --dnb-coral-soft: rgba(201, 74, 88, 0.11);
    --dnb-switch-on: #1f9e6c;
    --dnb-switch-off: #c2cedc;
    --dnb-skin-shadow: 0 14px 36px rgba(15, 30, 48, 0.10);
    --dnb-canvas-bg: #dcebfb;
    --dnb-canvas-line: #2b62be;
    --dnb-canvas-label: #0f1e30;
    --dnb-canvas-label-meta: #3b5068;
    --dnb-canvas-focus: #2458b6;
  }

  /* --- F. custom: Dynamic User / Image / Chief DIY Skin Base Fallback --- */
  html[data-dnb-skin="custom"],
  html[data-dnb-skin="custom"] .dnb-menu,
  html[data-dnb-skin="custom"] .dnb-modal-card,
  html[data-dnb-skin="custom"] .dnb-toast,
  .dnb-panel[data-dnb-skin="custom"] {
    --dnb-skin-bg: #161826;
    --dnb-skin-ambient: radial-gradient(circle at 14% 10%, rgba(139, 124, 246, 0.16), transparent 44%), radial-gradient(circle at 86% 18%, rgba(92, 201, 167, 0.12), transparent 44%);
    --dnb-card: #212438;
    --dnb-card-hover: #292c43;
    --dnb-surface-sub: #1b1d2e;
    --dnb-head-tint: rgba(235, 238, 252, 0.048);
    --dnb-fill: rgba(235, 238, 252, 0.085);
    --dnb-elevated: #2a2d45;
    --dnb-popover: #22253a;
    --dnb-border: rgba(235, 238, 252, 0.16);
    --dnb-border-strong: rgba(235, 238, 252, 0.28);
    --dnb-text: #f3f4fa;
    --dnb-text-2: rgba(236, 238, 250, 0.76);
    --dnb-text-3: rgba(236, 238, 250, 0.50);
    --dnb-accent: #9d90f8;
    --dnb-accent-soft: rgba(157, 144, 248, 0.165);
    --dnb-primary-bg: #7968ee;
    --dnb-primary-bg-hover: #6756df;
    --dnb-primary-fg: #ffffff;
    --dnb-sage: #5cc9a7;
    --dnb-sage-soft: rgba(92, 201, 167, 0.14);
    --dnb-amber: #f0b868;
    --dnb-amber-soft: rgba(240, 184, 104, 0.14);
    --dnb-coral: #ef8787;
    --dnb-coral-soft: rgba(239, 135, 135, 0.13);
    --dnb-switch-on: #5cc9a7;
    --dnb-switch-off: rgba(235, 238, 248, 0.19);
    --dnb-radius-panel: 22px;
    --dnb-radius-card: 15px;
    --dnb-radius-pill: 999px;
    --dnb-font-display: inherit;
    --dnb-skin-shadow: 0 20px 48px rgba(6, 8, 18, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.07);
  }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin="custom"],
  html[data-ds-theme-source="light"][data-dnb-skin="custom"],
  html[data-ds-theme-source="light"][data-dnb-skin="custom"] .dnb-menu,
  html[data-ds-theme-source="light"][data-dnb-skin="custom"] .dnb-modal-card,
  html[data-ds-theme-source="light"][data-dnb-skin="custom"] .dnb-toast {
    --dnb-skin-bg: #dfe3ef;
    --dnb-skin-ambient: radial-gradient(circle at 14% 10%, rgba(108, 92, 231, 0.08), transparent 45%), radial-gradient(circle at 86% 18%, rgba(45, 155, 123, 0.07), transparent 45%);
    --dnb-card: #f2f4fa;
    --dnb-card-hover: #eaeef7;
    --dnb-surface-sub: #e7ebf5;
    --dnb-head-tint: rgba(58, 66, 98, 0.055);
    --dnb-fill: rgba(58, 66, 98, 0.085);
    --dnb-elevated: #f5f6fb;
    --dnb-popover: #f5f6fb;
    --dnb-border: rgba(58, 66, 98, 0.22);
    --dnb-border-strong: rgba(58, 66, 98, 0.34);
    --dnb-text: #161b2e;
    --dnb-text-2: #3d4661;
    --dnb-text-3: #5d6782;
    --dnb-accent: #5e4bd8;
    --dnb-accent-soft: rgba(94, 75, 216, 0.12);
    --dnb-primary-bg: #5e4bd8;
    --dnb-primary-bg-hover: #4d3bc4;
    --dnb-primary-fg: #ffffff;
    --dnb-sage: #268468;
    --dnb-sage-soft: rgba(38, 132, 104, 0.115);
    --dnb-amber: #a86f21;
    --dnb-amber-soft: rgba(168, 111, 33, 0.115);
    --dnb-coral: #be4d4d;
    --dnb-coral-soft: rgba(190, 77, 77, 0.105);
    --dnb-switch-on: #268468;
    --dnb-switch-off: #bfc6da;
    --dnb-skin-shadow: 0 14px 36px rgba(32, 42, 68, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.5);
  }

  /* ========================================================================
   * 2. Whole-Plugin Refinement Overrides ("Wash Away Hard Boxes & Neon")
   * ======================================================================== */

  .dnb-panel[data-dnb-skin] {
    background-color: var(--dnb-skin-bg);
    background-image: var(--dnb-skin-ambient, none);
    border-radius: var(--dnb-radius-panel);
    box-shadow: var(--dnb-skin-shadow);
    border-color: var(--dnb-border-strong);
    transition: background-color 0.24s ease, border-color 0.24s ease, border-radius 0.24s ease, box-shadow 0.24s ease;
  }
  .dnb-panel[data-dnb-skin] > .dnb-head {
    position: relative;
    z-index: 80;
  }
  .dnb-panel[data-dnb-skin] > .dnb-sec-bar {
    position: relative;
    z-index: 70;
  }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin]:not(.dnb-main) {
    background-color: var(--dnb-skin-bg);
    background-image: var(--dnb-skin-ambient, none);
    box-shadow: var(--dnb-skin-shadow);
  }
  .dnb-panel.dnb-main[data-dnb-skin] {
    border-radius: 0;
    box-shadow: none;
  }

  /* Soften Headers, Prevent Narrow-Sidebar Cramping & Enforce Crisp Wrapping */
  .dnb-panel[data-dnb-skin] .dnb-head {
    border-bottom: 1px solid var(--dnb-border);
    flex-wrap: wrap;
    row-gap: 6px;
    column-gap: 5px;
    padding: 8px 10px 7px;
  }
  .dnb-panel[data-dnb-skin] .dnb-title {
    font-family: var(--dnb-font-display);
    font-weight: 500;
    letter-spacing: -0.01em;
    white-space: nowrap;
    flex-shrink: 0;
  }
  .dnb-panel[data-dnb-skin] .dnb-run-mode-pill,
  .dnb-panel[data-dnb-skin] .dnb-run-mode-btn {
    white-space: nowrap;
    flex-shrink: 0;
  }
  .dnb-panel[data-dnb-skin] .dnb-head-pill {
    min-width: 0;
    max-width: 175px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  @container dnb-head (max-width: 660px) {
    .dnb-panel[data-dnb-skin] .dnb-head-actions {
      flex: 1 1 100%;
      flex-wrap: wrap;
      row-gap: 4px;
      margin-left: 0;
      padding-top: 2px;
      justify-content: flex-end;
      min-width: 0;
    }
    .dnb-panel[data-dnb-skin] .dnb-head-actions > .dnb-head-pill {
      margin-right: auto;
      max-width: 162px;
    }
    .dnb-panel[data-dnb-skin] .dnb-head-actions > .dnb-model-pill {
      flex: 0 1 auto;
      min-width: 82px;
      max-width: 172px;
    }
  }
  @container dnb-head (max-width: 460px) {
    .dnb-panel[data-dnb-skin] .dnb-skin-pop {
      left: -64px;
      width: min(244px, calc(100vw - 24px));
    }
  }

  /* Unified Crisp Navigation Slot (Distinct Boundaries Without 5-Color Rainbow Noise) */
  .dnb-panel[data-dnb-skin] .dnb-seg {
    background: var(--dnb-card);
    border: 1px solid var(--dnb-border-strong);
    border-radius: 11px;
    padding: 3px;
    gap: 3px;
  }
  .dnb-panel[data-dnb-skin] .dnb-seg-btn {
    border: 1px solid transparent;
    border-radius: 8px;
    background: transparent;
    padding: 5px 6px;
    color: var(--dnb-text-2);
    font-weight: 450;
  }
  .dnb-panel[data-dnb-skin] .dnb-seg-btn:hover {
    color: var(--dnb-text);
    background: var(--dnb-fill);
  }
  .dnb-panel[data-dnb-skin] .dnb-seg-btn[data-active="1"],
  .dnb-panel[data-dnb-skin] .dnb-seg-btn[data-active="1"][data-tab="chief"],
  .dnb-panel[data-dnb-skin] .dnb-seg-btn[data-active="1"][data-tab="tasks"],
  .dnb-panel[data-dnb-skin] .dnb-seg-btn[data-active="1"][data-tab="peers"],
  .dnb-panel[data-dnb-skin] .dnb-seg-btn[data-active="1"][data-tab="archive"],
  .dnb-panel[data-dnb-skin] .dnb-seg-btn[data-active="1"][data-tab="boundaries"] {
    --dnb-tab-bar: var(--dnb-accent);
    background: var(--dnb-accent-soft);
    border-color: var(--dnb-border-strong);
    color: var(--dnb-text);
    font-weight: 600;
    box-shadow: none;
  }
  .dnb-panel[data-dnb-skin] .dnb-seg-btn[data-active="1"]::after {
    display: none;
  }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-seg {
    background: var(--dnb-card);
    border: 1px solid var(--dnb-border-strong);
  }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-seg-btn {
    color: var(--dnb-text-2);
    background: transparent;
    border-color: transparent;
  }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-seg-btn:hover {
    color: var(--dnb-text);
    background: var(--dnb-fill);
  }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-seg-btn[data-active="1"],
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-seg-btn[data-active="1"][data-tab="chief"],
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-seg-btn[data-active="1"][data-tab="tasks"],
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-seg-btn[data-active="1"][data-tab="peers"],
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-seg-btn[data-active="1"][data-tab="archive"],
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-seg-btn[data-active="1"][data-tab="boundaries"] {
    --dnb-tab-bar: var(--dnb-accent);
    background: var(--dnb-accent-soft);
    border-color: var(--dnb-accent);
    color: var(--dnb-accent);
    font-weight: 600;
    box-shadow: none;
  }

  /* Crisp L1 Accordion Card Boundaries + Distinct Header Band */
  .dnb-panel[data-dnb-skin] .dnb-acc-card,
  .dnb-panel[data-dnb-skin] .dnb-acc-card[data-tone="cyan"],
  .dnb-panel[data-dnb-skin] .dnb-acc-card[data-tone="blue"],
  .dnb-panel[data-dnb-skin] .dnb-acc-card[data-tone="indigo"],
  .dnb-panel[data-dnb-skin] .dnb-acc-card[data-tone="emerald"],
  .dnb-panel[data-dnb-skin] .dnb-acc-card[data-tone="violet"],
  .dnb-panel[data-dnb-skin] .dnb-acc-card[data-tone="amber"],
  .dnb-panel[data-dnb-skin] .dnb-acc-card[data-tone="rose"],
  .dnb-panel[data-dnb-skin] .dnb-acc-card[data-tone="slate"],
  .dnb-panel[data-dnb-skin] .dnb-acc-card.dnb-wall-box,
  .dnb-panel[data-dnb-skin] .dnb-acc-card.dnb-obj-card,
  .dnb-panel[data-dnb-skin] .dnb-acc-card.dnb-board-card,
  .dnb-panel[data-dnb-skin] .dnb-acc-card.dnb-handoff-card {
    background: var(--dnb-card);
    border: 1px solid var(--dnb-border-strong);
    border-radius: var(--dnb-radius-card);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.14);
  }
  .dnb-panel[data-dnb-skin] .dnb-acc-card[data-tone="rose"],
  .dnb-panel[data-dnb-skin] .dnb-acc-card.dnb-wall-box { border-left: 2.5px solid var(--dnb-coral); }

  .dnb-panel[data-dnb-skin] .dnb-acc-card > .dnb-acc-head {
    background: var(--dnb-head-tint);
    border-radius: calc(var(--dnb-radius-card, 14px) - 1px);
    padding: 8px 12px;
  }
  .dnb-panel[data-dnb-skin] .dnb-acc-card[data-open="1"] > .dnb-acc-head {
    border-radius: calc(var(--dnb-radius-card, 14px) - 1px) calc(var(--dnb-radius-card, 14px) - 1px) 0 0;
  }
  .dnb-panel[data-dnb-skin] .dnb-acc-card > .dnb-acc-head:hover {
    background: var(--dnb-fill);
  }
  .dnb-panel[data-dnb-skin] .dnb-acc-card > .dnb-acc-body {
    border-top: 1px solid var(--dnb-border);
  }
  .dnb-panel[data-dnb-skin] .dnb-acc-title {
    font-weight: 550;
    letter-spacing: -0.005em;
  }

  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-acc-card,
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-acc-card[data-tone="cyan"],
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-acc-card[data-tone="blue"],
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-acc-card[data-tone="indigo"],
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-acc-card[data-tone="emerald"],
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-acc-card[data-tone="violet"],
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-acc-card[data-tone="amber"],
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-acc-card[data-tone="rose"],
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-acc-card[data-tone="slate"],
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-acc-card.dnb-wall-box {
    background: var(--dnb-card);
    border-color: var(--dnb-border-strong);
    box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06);
  }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-acc-card[data-tone="rose"],
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-acc-card.dnb-wall-box { border-left-color: var(--dnb-coral); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-acc-card > .dnb-acc-head {
    background: var(--dnb-head-tint);
  }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-acc-card > .dnb-acc-body {
    border-top-color: var(--dnb-border);
  }

  /* Soften Safety Banner on Boundaries Page */
  .dnb-safety-banner {
    margin-bottom: 10px;
    padding: 9px 12px;
    border-radius: var(--dnb-radius-card);
    border: 1px solid var(--dnb-border-strong);
    border-left: 2.5px solid var(--dnb-sage);
    background: var(--dnb-card);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    transition: background 0.18s ease, border-color 0.18s ease;
  }
  .dnb-safety-banner[data-off="1"] {
    border-left-color: var(--dnb-coral);
    background: var(--dnb-coral-soft);
  }
  .dnb-safety-banner-title {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 500;
    color: var(--dnb-sage);
  }
  .dnb-safety-banner[data-off="1"] .dnb-safety-banner-title {
    color: var(--dnb-coral);
  }
  .dnb-safety-banner-sub {
    font-size: 11px;
    color: var(--dnb-text-3);
    margin-top: 2px;
    line-height: 1.45;
  }

  /* Unified Soft Radii & Surfaces on Pills, Switches, Popovers, Inputs, Presets */
  .dnb-panel[data-dnb-skin] .dnb-pill,
  .dnb-panel[data-dnb-skin] .dnb-head-pill,
  .dnb-panel[data-dnb-skin] .dnb-mini-btn,
  .dnb-panel[data-dnb-skin] .dnb-primary-btn,
  .dnb-panel[data-dnb-skin] .dnb-run-mode-pill,
  .dnb-panel[data-dnb-skin] .dnb-wall-scope-btn {
    border-radius: var(--dnb-radius-pill);
  }
  .dnb-panel[data-dnb-skin] .dnb-group,
  .dnb-panel[data-dnb-skin] .dnb-wall-item,
  .dnb-panel[data-dnb-skin] .dnb-preset-card,
  .dnb-panel[data-dnb-skin] .dnb-prose-card,
  .dnb-panel[data-dnb-skin] .dnb-qa-turn-box {
    border-radius: var(--dnb-radius-card);
    border-color: var(--dnb-border);
  }
  .dnb-panel[data-dnb-skin] .dnb-preset-card[data-active="1"] {
    border-color: var(--dnb-accent);
    background: var(--dnb-accent-soft);
  }
  .dnb-panel[data-dnb-skin] .dnb-switch {
    background: var(--dnb-switch-off);
  }
  .dnb-panel[data-dnb-skin] .dnb-switch[data-on="1"] {
    background: var(--dnb-switch-on);
  }
  .dnb-panel[data-dnb-skin] .dnb-switch[data-on="1"][data-tone="red"] {
    background: var(--dnb-coral);
  }
  .dnb-panel[data-dnb-skin] .dnb-tactical-pop {
    background: var(--dnb-popover);
    border: 1px solid var(--dnb-border-strong);
    border-radius: var(--dnb-radius-card);
    box-shadow: var(--dnb-skin-shadow);
    backdrop-filter: blur(22px) saturate(1.15);
  }
  .dnb-panel[data-dnb-skin] .dnb-tactical-head {
    background: transparent;
    border-bottom: 1px solid var(--dnb-border);
    padding: 9px 12px;
  }
  .dnb-panel[data-dnb-skin] .dnb-tactical-row {
    border-radius: 10px;
    padding: 7px 8px;
    border-bottom: 1px solid var(--dnb-border);
  }
  .dnb-panel[data-dnb-skin] .dnb-tactical-row:hover {
    background: var(--dnb-fill);
  }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-tactical-pop {
    background: var(--dnb-popover);
    border-color: var(--dnb-border-strong);
  }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-tactical-head {
    background: transparent;
    border-bottom-color: var(--dnb-border);
  }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-tactical-row {
    border-bottom-color: var(--dnb-border);
  }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-tactical-row:hover {
    background: var(--dnb-fill);
  }

  /* Star & Private Brain Harmony */
  .dnb-panel[data-dnb-skin] .dnb-star-btn {
    border-radius: var(--dnb-radius-pill);
    background: var(--dnb-card);
    border-color: var(--dnb-border);
    color: var(--dnb-text-2);
  }
  .dnb-panel[data-dnb-skin] .dnb-star-btn:hover {
    background: var(--dnb-amber-soft);
    border-color: var(--dnb-amber);
    color: var(--dnb-amber);
  }
  .dnb-panel[data-dnb-skin] .dnb-star-btn[data-starred="1"] {
    background: var(--dnb-amber-soft);
    border-color: var(--dnb-amber);
    color: var(--dnb-amber);
    box-shadow: none;
  }

  /* ========================================================================
   * 3. Skin-Harmonized Interactive Fan Effort Dial (.dnb-fan-gauge)
   * ======================================================================== */

  .dnb-panel[data-dnb-skin] .dnb-fan-gauge {
    width: 100%;
    padding: 2px 0;
  }
  .dnb-panel[data-dnb-skin] .dnb-fan-hub {
    background-color: var(--dnb-card);
    background-image: none;
    border: 1px solid var(--dnb-border-strong);
    color: var(--dnb-text);
    box-shadow: var(--dnb-skin-shadow);
  }
  .dnb-panel[data-dnb-skin] .dnb-fan-hub:hover {
    border-color: var(--dnb-accent);
  }
  .dnb-panel[data-dnb-skin] .dnb-fan-hub[data-active="1"] {
    background-color: var(--dnb-accent-soft);
    background-image: none;
    border-color: var(--dnb-accent);
    color: var(--dnb-accent);
    box-shadow: none;
  }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-fan-hub {
    background-color: var(--dnb-card);
    background-image: none;
    border-color: var(--dnb-border-strong);
    color: var(--dnb-text);
  }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-fan-hub[data-active="1"] {
    background-color: var(--dnb-accent-soft);
    background-image: none;
    border-color: var(--dnb-accent);
    color: var(--dnb-accent);
  }

  /* ========================================================================
   * 4. Top-Bar Quick Theme Popover & Settings Theme Card Grid
   * ======================================================================== */

  .dnb-skin-pop {
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    width: 248px;
    z-index: 140;
    padding: 6px;
    background: var(--dnb-popover, #1b1e31);
    opacity: 1;
    border: 1px solid var(--dnb-border-strong);
    border-radius: var(--dnb-radius-card, 14px);
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.56);
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  html[data-ds-theme-source="light"] .dnb-skin-pop {
    background: var(--dnb-popover, #ffffff);
    box-shadow: 0 18px 42px rgba(15, 23, 42, 0.16);
  }
  .dnb-skin-swatches {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    flex-shrink: 0;
  }
  .dnb-skin-swatch-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    border: 1px solid rgba(128, 128, 140, 0.25);
  }

  .dnb-skin-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 7px;
  }
  @media (max-width: 340px) {
    .dnb-skin-grid { grid-template-columns: 1fr; }
  }
  .dnb-skin-card {
    border: 1px solid var(--dnb-border);
    background: var(--dnb-fill);
    border-radius: var(--dnb-radius-card, 12px);
    padding: 9px 10px;
    text-align: left;
    cursor: pointer;
    font: inherit;
    color: var(--dnb-text);
    display: flex;
    flex-direction: column;
    gap: 4px;
    transition: border-color 0.15s ease, background 0.15s ease, transform 0.12s ease;
  }
  .dnb-skin-card:hover {
    border-color: var(--dnb-border-strong);
    background: var(--dnb-card-hover);
  }
  .dnb-skin-card:active {
    transform: scale(0.985);
  }
  .dnb-skin-card[data-active="1"] {
    border-color: var(--dnb-accent);
    background: var(--dnb-accent-soft);
  }
  .dnb-skin-card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .dnb-skin-card-name {
    font-size: 12px;
    font-weight: 500;
  }
  .dnb-skin-card-tag {
    font-size: 10.5px;
    color: var(--dnb-accent);
  }
  .dnb-skin-card-desc {
    font-size: 11px;
    line-height: 1.4;
    color: var(--dnb-text-3);
  }

`
