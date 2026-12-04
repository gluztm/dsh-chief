/**
 * src/client/styles/skins.js — 主题皮肤变量与视觉层聚合门面
 */

import { CSS_SKINS_PALETTES } from './skins/palettes.js'
import { CSS_SKINS_FLOW_BENTO } from './skins/flow-bento.js'
import { CSS_SKINS_SURFACES } from './skins/surfaces.js'

export const CSS_SKINS = [
  CSS_SKINS_PALETTES,
  CSS_SKINS_FLOW_BENTO,
  CSS_SKINS_SURFACES,
].join('\n')
