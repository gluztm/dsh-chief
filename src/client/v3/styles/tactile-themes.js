/**
 * src/client/v3/styles/tactile-themes.js — 五套主题触感总控门面（1 总控 + 2 渠道）
 *
 *   - 渠道 1：./tactile/tokens-and-host.js   （令牌桥接、触感变量、迁移组件、原生设置页）
 *   - 渠道 2：./tactile/panel-and-motion.js  （主面板控件触感与微交互关键帧）
 */
import { CSS_CUI_TAC_TOKENS_AND_HOST } from './tactile/tokens-and-host.js'
import { CSS_CUI_TAC_PANEL_AND_MOTION } from './tactile/panel-and-motion.js'

const CSS_CUI_TAC_BACKDROP_CONTRACT = `
  :where(.cui-v3-host) { --cui-t-card-backdrop: none; }
`

export const CSS_CUI_TACTILE_THEMES = [
  CSS_CUI_TAC_BACKDROP_CONTRACT,
  CSS_CUI_TAC_TOKENS_AND_HOST,
  CSS_CUI_TAC_PANEL_AND_MOTION,
].join('\n')
