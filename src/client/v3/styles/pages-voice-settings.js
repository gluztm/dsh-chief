/**
 * src/client/v3/styles/pages-voice-settings.js — Facade joining 5 modular voice/settings/portability stylesheets.
 */
import { CSS_CUI_VS_VOICE_SURFACE } from './voice-settings/voice-surface.js'
import { CSS_CUI_VS_HOST_SETTINGS } from './voice-settings/host-settings.js'
import { CSS_CUI_VS_PORTABILITY_CORE } from './voice-settings/portability-core.js'
import { CSS_CUI_VS_PORTABILITY_EXTRA } from './voice-settings/portability-extra.js'
import { CSS_CUI_VS_PROGRESSIVE_DISCLOSURE } from './voice-settings/progressive-disclosure.js'

const CSS_CUI_VS_LAYOUT_CAPS = `
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-stage > .cui-kpi-grid,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-stage > .cui-page-wrap,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-stage > .dnb-view,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-stage > div,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-slim-bar,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-ed-composer-card,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-cdx-composer-pill,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-prm-slim-box {
    max-width: 1120px; width: 100%; margin-left: auto; margin-right: auto;
  }
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-banner {
    max-width: min(860px, calc(100% - 28px)); width: 100%; margin-left: auto; margin-right: auto;
  }
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .dnb-composer > .dnb-sec-bar {
    max-width: 920px; width: 100%; margin-left: auto; margin-right: auto;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"].dnb-main:not(.dnb-dock) .cui-stage > .cui-page-wrap,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"].dnb-main:not(.dnb-dock) .cui-stage > .dnb-view,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"].dnb-main:not(.dnb-dock) .cui-stage > div,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"].dnb-main:not(.dnb-dock) .cui-ed-composer-card,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"].dnb-main:not(.dnb-dock) .cui-ed-header-top,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"].dnb-main:not(.dnb-dock) .cui-ed-nav-tabs {
    max-width: 860px; width: 100%; margin-left: auto; margin-right: auto;
  }
`

export const CSS_CUI_PAGES_VOICE_SETTINGS = [
  CSS_CUI_VS_VOICE_SURFACE,
  CSS_CUI_VS_LAYOUT_CAPS,
  CSS_CUI_VS_HOST_SETTINGS,
  CSS_CUI_VS_PORTABILITY_CORE,
  CSS_CUI_VS_PORTABILITY_EXTRA,
  CSS_CUI_VS_PROGRESSIVE_DISCLOSURE,
].join('\n')
