// @ts-check
import { C4_STYLE_BASE } from './styles/base.js'
import { C4_STYLE_CARDS } from './styles/cards.js'
import { C4_STYLE_STAGE } from './styles/stage.js'
import { C4_STYLE_STAGE_EXTRAS } from './styles/stage-extras.js'
import { C4_STYLE_TELEMETRY, CSS_MODEL_PRICES } from './styles/telemetry.js'

export const simpleStyle = [C4_STYLE_BASE, C4_STYLE_CARDS, C4_STYLE_STAGE, C4_STYLE_STAGE_EXTRAS, C4_STYLE_TELEMETRY, CSS_MODEL_PRICES].join('\n')
