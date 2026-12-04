/**
 * src/client/v3/pages-styles.js — V3 剩余全页面四套独立架构样式聚合门面
 */

import { CSS_CUI_PAGES_CORE } from './styles/pages-core.js'
import { CSS_CUI_PAGES_VAULT } from './styles/pages-vault.js'
import { CSS_CUI_PAGES_VOICE_SETTINGS } from './styles/pages-voice-settings.js'

export const CSS_CUI_PAGES = [
  CSS_CUI_PAGES_CORE,
  CSS_CUI_PAGES_VAULT,
  CSS_CUI_PAGES_VOICE_SETTINGS,
].join('\n')
