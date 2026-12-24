// @ts-check
/**
 * src/client/v3/styles.js — V3 四套独立前端组件视觉系统聚合门面 ('.cui-*')
 */

import { React, h } from '../react-runtime.js'
import { expandLightThemeSelectors, ensureHeadStyleTag } from '../styles/theme.js'
import { CSS_CUI_SHELL_BASE } from './styles/shell-base.js'
import { CSS_CUI_SWITCHER_BASE } from './styles/switcher-base.js'
import { CSS_CUI_LINEN } from './styles/linen.js'
import { CSS_CUI_GLASS } from './styles/glass.js'
import { CSS_CUI_PRISM } from './styles/prism.js'
import { CSS_CUI_CLASS } from './styles/class-theme.js'
import { CSS_CUI_INTERACTIONS } from './styles/interactions.js'
import { CSS_CUI_AMBIENT } from './styles/ambient.js'
import { CSS_CUI_COMPASS } from './styles/compass.js'
import { CSS_CUI_PAGES_MAIN, CSS_CUI_TACTILE_THEMES } from './pages-styles.js'

export const CSS_CUI_V3 = [
  CSS_CUI_SHELL_BASE,
  CSS_CUI_SWITCHER_BASE,
  CSS_CUI_LINEN,
  CSS_CUI_GLASS,
  CSS_CUI_PRISM,
  CSS_CUI_CLASS,
  CSS_CUI_INTERACTIONS,
].join('\n')

const CUI_RESOLVED_CSS = [
  '@layer dsh-base, dsh-v3, dsh-v3-pages, dsh-v3-tactile;',
  '@layer dsh-v3 {\n' + expandLightThemeSelectors(CSS_CUI_V3) + '\n}',
  '@layer dsh-v3-pages {\n' + expandLightThemeSelectors(CSS_CUI_PAGES_MAIN) + '\n}',
  expandLightThemeSelectors(CSS_CUI_COMPASS),
  expandLightThemeSelectors(CSS_CUI_AMBIENT),
  '@layer dsh-v3-tactile {\n' + expandLightThemeSelectors(CSS_CUI_TACTILE_THEMES) + '\n}',
].join('\n')

export const CuiStyle = (typeof React.memo === 'function' ? React.memo : (fn) => fn)(function CuiStyle() {
  const mountedInHead = ensureHeadStyleTag('dnb-chief-v3-style', 'data-cui', '3', CUI_RESOLVED_CSS)
  React.useEffect(() => {
    ensureHeadStyleTag('dnb-chief-v3-style', 'data-cui', '3', CUI_RESOLVED_CSS)
  }, [])
  return mountedInHead ? null : h('style', { 'data-cui': '3' }, CUI_RESOLVED_CSS)
})
