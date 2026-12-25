// @ts-check
/**
 * src/client/v3/wave-field.js — v7 五套主题原生高定光感物理波动场
 *
 *   保留 v6 已验收的丰润底部极光、3–4 环同心减速波场（10 格吸收边界 + softCap 防炸亮）
 *   与活跃对话/窄侧栏下半区交互；在此之上为五套主题各自注入鲜明原生灵魂：
 *     1. linen（温润纸感）：编辑/代码字形随波纹平滑变形（· : ; / ( ) { } < > = λ § ¶ ✦）
 *     2. prism（星夜棱镜）：打破网格的有机异步微闪烁星野 + 波峰绽放四角星芒
 *     3. glass（晨雾琉璃）：彻底去掉点阵，纯光学磨砂焦散波纹 + 双色棱镜高光辉光
 *     4. slate（深海蓝图）：精准虚线声呐环（12 刻度）+ 拖尾水波纹 + DeepSeek 声波竖条 + 蓝图十字标
 *     5. class（经典纯粹）：告别寡淡，蓝宝石银缎面极光 + 切线水流微划 + 原生双层清澈水波纹
 */

import { React, h } from '../react-runtime.js'
import { isChristmasHoliday } from '../components/common.js'
import {
  HOLIDAY_BG_H,
  MAX_SNOW_SPLASHES,
  waveHash01,
  drawFourPointStar,
  snowbankHeightAt,
  buildSnowflakes,
  drawCrystalFlake,
  drawSnowmanScarfTail,
  drawPineTreeLights,
  renderHolidayBgStrip,
} from './wave-holiday.js'

const MAX_GRID_LONG = 148
const MIN_GRID_SIDE = 52
const MAX_CANVAS_DPR = 1.25
const AURORA_CACHE_W = 256
const AURORA_CACHE_H = 144
const AURORA_REFRESH_MS = 180
const AMBIENT_FRAME_MS = 50
const BLUR_AMBIENT_MS = 220
const COMPOSER_INPUT_SKIP = 'input,textarea,select,[contenteditable],.dnb-sec-bar,.cui-exp-composer,.cui-wish-input,.dnb-sec-input,.cui-well-input,.cui-well-textarea,.cui-diy-search-input,.dnb-input,.c4-collab-input,.c4-entry-rename-input,.c4-menu-name-input,.cui-dock-cold-input'
const POINTER_MOVE_SKIP = COMPOSER_INPUT_SKIP + ',.c4-menu,.cui-pop,.cui-popover,[role="dialog"]'
const POINTER_INTERACT_SKIP = 'button,a,label,pre,code,[role="button"],.c4-deliver-row,.cui-compass,.c4-horizon,.c4-sun,' + POINTER_MOVE_SKIP

const SPEED_NEAR = 0.36
const SPEED_FAR = 0.14
const SPEED_FALLOFF = 24
const DAMPING_CORE = 0.983
const HEIGHT_KNEE = 0.56
const HEIGHT_CAP = 1.05
const WAKE_LOAD_DECAY_S = 0.45
const CLICK_LOAD_DECAY_S = 0.90
const GLOW_DECAY_STEP = 0.974

const LINEN_GLYPHS = ['·', ':', ';', '/', '(', ')', '{', '}', '<', '>', '=', 'λ', '§', '¶', '✦']
const LINEN_FONT = '10px "Cascadia Mono", Consolas, ui-monospace, monospace'

/**
 * @typedef {{ r: number, g: number, b: number }} Rgb
 * @typedef {{ x: number, y: number, sx: number, sy: number, row: number, col: number, colIdx: number, jitter: number, phase: number, hero: boolean }} LatticeNode
 * @typedef {{ nodes: LatticeNode[], cols: number, rows: number, step: number, ox: number, oy: number, heroNodes: LatticeNode[] }} LatticeGrid
 * @typedef {{ x: number, y: number, r: number, vy: number, driftAmp: number, phase: number, alpha: number, layer: number, windFactor: number, crystal: boolean, rot: number, spin: number }} Snowflake
 * @typedef {{ x: number, y: number, vx: number, vy: number, r: number, age: number, life: number, kind: 'puff' | 'speck' }} SnowSplash
 */

const RGB_SLATE_500 = hexRgb('#64748b')
const RGB_SNOW_LIGHT = hexRgb('#f0f7ff')
const RGB_FAR_LIGHT = hexRgb('#94a3b8')
const RGB_FAR_DARK = hexRgb('#cfe0f8')
const RGB_SKY_400 = hexRgb('#38bdf8')
const RGB_WHITE = hexRgb('#ffffff')
const RGB_PUFF_LIGHT = hexRgb('#e2eef8')
const RGB_PUFF_DARK = hexRgb('#f4f9ff')

/** @param {string} hex @returns {Rgb} */
function hexRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16)
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}

/** @param {Rgb} c @param {number} a */
function rgba(c, a) {
  const clamped = a <= 0 ? 0 : (a >= 1 ? 1 : a)
  return 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',' + (Math.round(clamped * 1000) / 1000) + ')'
}

/** @param {number} v */
function clamp01(v) {
  return v <= 0 ? 0 : (v >= 1 ? 1 : v)
}

/** @param {number} edge0 @param {number} edge1 @param {number} x */
function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / Math.max(0.0001, edge1 - edge0))
  return t * t * (3 - 2 * t)
}

/**
 * Full-height vertical attenuation mask for the wave field.
 * Welcome keeps 1.0 everywhere; workspace softens the top softly without clipping pointer waves.
 * @param {number} yFrac
 * @param {boolean} welcome
 * @param {boolean} [isRest]
 */
export function computeWaveVerticalMask(yFrac, welcome, isRest = false) {
  if (welcome) return 1.0
  const ramp = smoothstep(0.08, 0.82, yFrac)
  return isRest ? (0.42 + 0.58 * ramp) : (0.72 + 0.28 * ramp)
}

/** @param {number} t */
function easeOutCubic(t) {
  const u = 1 - clamp01(t)
  return 1 - u * u * u
}

/** Smooth 2D value noise in [0, 1]. @param {number} x @param {number} y */
function valueNoise2D(x, y) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  const n00 = waveHash01(xi * 1.13 + yi * 57.1)
  const n10 = waveHash01((xi + 1) * 1.13 + yi * 57.1)
  const n01 = waveHash01(xi * 1.13 + (yi + 1) * 57.1)
  const n11 = waveHash01((xi + 1) * 1.13 + (yi + 1) * 57.1)
  const nx0 = n00 + (n10 - n00) * u
  const nx1 = n01 + (n11 - n01) * u
  return nx0 + (nx1 - nx0) * v
}

/** Two-octave organic noise in [0, 1]. @param {number} x @param {number} y */
function fbm2(x, y) {
  return valueNoise2D(x, y) * 0.65 + valueNoise2D(x * 2.05 + 13.7, y * 2.05 + 7.3) * 0.35
}

/** Soft-knee saturation curve (tanh) preventing harsh firework blowouts. @param {number} v */
function softCap(v) {
  const av = v < 0 ? -v : v
  if (av <= HEIGHT_KNEE) return v
  const span = HEIGHT_CAP - HEIGHT_KNEE
  const s = v < 0 ? -1 : 1
  return s * (HEIGHT_KNEE + span * Math.tanh((av - HEIGHT_KNEE) / span))
}

const VALID_THEMES = { slate: true, glass: true, prism: true, linen: true, class: true }

/** @param {string | undefined} raw */
function normalizeWaveTheme(raw) {
  const key = String(raw || '').trim().toLowerCase()
  return Object.prototype.hasOwnProperty.call(VALID_THEMES, key) ? key : 'prism'
}

const PALETTES = {
  prism: {
    dark: {
      dot: hexRgb('#a5b4fc'),
      glowBlue: hexRgb('#4285F4'),
      glowRed: hexRgb('#EA4335'),
      glowYellow: hexRgb('#FBBC05'),
      glowGreen: hexRgb('#34A853'),
      tints: [hexRgb('#4DA3FF'), hexRgb('#F25C54'), hexRgb('#FFD13B'), hexRgb('#34D374')],
      aurora: [hexRgb('#4285F4'), hexRgb('#34A853'), hexRgb('#FBBC05'), hexRgb('#EA4335')],
      auroraAlpha: 0.30,
      glowAlpha: 0.56,
      restAlpha: 0.095,
      activeAlpha: 0.92,
    },
    light: {
      dot: hexRgb('#475569'),
      glowBlue: hexRgb('#1A73E8'),
      glowRed: hexRgb('#D93025'),
      glowYellow: hexRgb('#E37400'),
      glowGreen: hexRgb('#188038'),
      tints: [hexRgb('#1A73E8'), hexRgb('#D93025'), hexRgb('#E37400'), hexRgb('#188038')],
      aurora: [hexRgb('#1A73E8'), hexRgb('#188038'), hexRgb('#F29900'), hexRgb('#D93025')],
      auroraAlpha: 0.20,
      glowAlpha: 0.44,
      restAlpha: 0.08,
      activeAlpha: 0.84,
    },
  },
  slate: {
    dark: {
      dot: hexRgb('#6d89ab'),
      cross: hexRgb('#38bdf8'),
      glowA: hexRgb('#38bdf8'),
      glowB: hexRgb('#0284c7'),
      caustic: hexRgb('#67e8f9'),
      deep: hexRgb('#0369a1'),
      accent: hexRgb('#38bdf8'),
      crest: hexRgb('#e0f4ff'),
      ringWater: hexRgb('#bae6fd'),
      aurora: [hexRgb('#0ea5e9'), hexRgb('#06b6d4'), hexRgb('#2563eb')],
      auroraAlpha: 0.28,
      glowAlpha: 0.60,
      restAlpha: 0.068,
      activeAlpha: 0.84,
    },
    light: {
      dot: hexRgb('#486581'),
      cross: hexRgb('#0284c7'),
      glowA: hexRgb('#0284c7'),
      glowB: hexRgb('#0369a1'),
      caustic: hexRgb('#0891b2'),
      deep: hexRgb('#1e3a8a'),
      accent: hexRgb('#0284c7'),
      crest: hexRgb('#0c4a6e'),
      ringWater: hexRgb('#0284c7'),
      aurora: [hexRgb('#0284c7'), hexRgb('#0891b2'), hexRgb('#2563eb')],
      auroraAlpha: 0.19,
      glowAlpha: 0.46,
      restAlpha: 0.062,
      activeAlpha: 0.80,
    },
  },
  glass: {
    dark: {
      hi: hexRgb('#ffffff'),
      rimA: hexRgb('#7ef9ec'),
      rimB: hexRgb('#8cd4ff'),
      aurora: [hexRgb('#5eead4'), hexRgb('#38bdf8'), hexRgb('#a5f3fc')],
      auroraAlpha: 0.34,
      glowAlpha: 0.78,
      restAlpha: 0.0,
      activeAlpha: 0.74,
    },
    light: {
      hi: hexRgb('#0369a1'),
      rimA: hexRgb('#0d9488'),
      rimB: hexRgb('#0284c7'),
      aurora: [hexRgb('#0d9488'), hexRgb('#0284c7'), hexRgb('#38bdf8')],
      auroraAlpha: 0.22,
      glowAlpha: 0.44,
      restAlpha: 0.0,
      activeAlpha: 0.74,
    },
  },
  linen: {
    dark: {
      dot: hexRgb('#b08d72'),
      hi: hexRgb('#f8e0be'),
      mid: hexRgb('#d9824c'),
      aurora: [hexRgb('#d97745'), hexRgb('#c49562'), hexRgb('#e8a87c')],
      auroraAlpha: 0.25,
      glowAlpha: 0.42,
      restAlpha: 0.072,
      activeAlpha: 0.84,
    },
    light: {
      dot: hexRgb('#78553a'),
      hi: hexRgb('#7c2d12'),
      mid: hexRgb('#c25724'),
      aurora: [hexRgb('#d97745'), hexRgb('#b4865b'), hexRgb('#e09f6d')],
      auroraAlpha: 0.16,
      glowAlpha: 0.36,
      restAlpha: 0.064,
      activeAlpha: 0.82,
    },
  },
  class: {
    dark: {
      dot: hexRgb('#7f93b0'),
      hi: hexRgb('#f1f5ff'),
      sh: hexRgb('#60a5fa'),
      pearlCyan: hexRgb('#7dd3fc'),
      pearlLilac: hexRgb('#c4b5fd'),
      pearlBlush: hexRgb('#f5b8da'),
      ring: hexRgb('#bfdbfe'),
      aurora: [hexRgb('#60a5fa'), hexRgb('#a78bfa'), hexRgb('#7dd3fc')],
      auroraAlpha: 0.30,
      glowAlpha: 0.62,
      restAlpha: 0.048,
      activeAlpha: 0.78,
    },
    light: {
      dot: hexRgb('#64748b'),
      hi: hexRgb('#1e40af'),
      sh: hexRgb('#2563eb'),
      pearlCyan: hexRgb('#0284c7'),
      pearlLilac: hexRgb('#6366f1'),
      pearlBlush: hexRgb('#db2777'),
      ring: hexRgb('#2563eb'),
      aurora: [hexRgb('#3b82f6'), hexRgb('#8b5cf6'), hexRgb('#0ea5e9')],
      auroraAlpha: 0.18,
      glowAlpha: 0.42,
      restAlpha: 0.044,
      activeAlpha: 0.76,
    },
  },
}

/**
 * Lush feathered bottom aurora curtain matching 2026-12-23 01-09-34.mp4 atmosphere.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 * @param {Rgb[]} colors
 * @param {number} alpha
 * @param {number} t
 * @param {boolean} staticOnly
 * @param {boolean} isConv
 */
function drawCalmAurora(ctx, width, height, colors, alpha, t, staticOnly, isConv) {
  if (!colors || colors.length === 0 || alpha <= 0) return
  const drift = staticOnly ? 0 : 1
  const heightRatio = isConv ? 0.35 : 0.42
  const auroraH = Math.max(150, height * heightRatio)
  const baseY = height + auroraH * 0.24

  /** @type {{ x: number, rx: number, ry: number, amp: number, yShift?: number }[]} */
  const slots = colors.length === 2
    ? [
        { x: 0.26 + 0.055 * Math.sin(t * 0.20) * drift, rx: 0.46, ry: 0.72, amp: 1.0 },
        { x: 0.74 + 0.060 * Math.cos(t * 0.16) * drift, rx: 0.42, ry: 0.66, amp: 0.86 },
      ]
    : colors.length === 3
      ? [
          { x: 0.22 + 0.055 * Math.sin(t * 0.19) * drift, rx: 0.42, ry: 0.72, amp: 1.0 },
          { x: 0.78 + 0.060 * Math.cos(t * 0.15) * drift, rx: 0.40, ry: 0.68, amp: 0.90 },
          { x: 0.50 + 0.075 * Math.sin(t * 0.12 + 1.4) * drift, rx: 0.36, ry: 0.60, amp: 0.68, yShift: -0.04 },
        ]
      : [
          { x: 0.20 + 0.050 * Math.sin(t * 0.19) * drift, rx: 0.40, ry: 0.74, amp: 1.0 },
          { x: 0.52 + 0.065 * Math.sin(t * 0.13 + 1.2) * drift, rx: 0.36, ry: 0.64, amp: 0.72, yShift: -0.03 },
          { x: 0.80 + 0.055 * Math.cos(t * 0.15) * drift, rx: 0.40, ry: 0.70, amp: 0.92 },
          { x: 0.40 + 0.080 * Math.cos(t * 0.11 + 2.4) * drift, rx: 0.28, ry: 0.48, amp: 0.42, yShift: 0.02 },
        ]

  for (let i = 0; i < slots.length && i < colors.length; i++) {
    const s = slots[i]
    const cx = width * s.x
    const cy = baseY + height * (s.yShift || 0)
    const r = Math.max(210, Math.min(width * s.rx, height * s.ry))
    const a = alpha * s.amp
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    grad.addColorStop(0, rgba(colors[i], a))
    grad.addColorStop(0.42, rgba(colors[i], a * 0.46))
    grad.addColorStop(0.75, rgba(colors[i], a * 0.12))
    grad.addColorStop(1, rgba(colors[i], 0))
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, width, height)
  }
}

/**
 * Build high-density micro-lattice carrying both aligned grid (x, y)
 * and organically jittered star/bokeh coordinates (sx, sy).
 * @param {number} width
 * @param {number} height
 * @returns {LatticeGrid}
 */
function buildLattice(width, height) {
  let step = 12
  const est = (width / step) * (height / step)
  if (est > 7200) {
    step = Math.ceil(Math.sqrt((width * height) / 6800))
  }
  const cols = Math.max(1, Math.floor(width / step))
  const rows = Math.max(1, Math.floor(height / step))
  const ox = (width - (cols - 1) * step) * 0.5
  const oy = (height - (rows - 1) * step) * 0.5
  /** @type {LatticeNode[]} */
  const nodes = []
  /** @type {LatticeNode[]} */
  const heroNodes = []
  let idx = 0
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const h1 = waveHash01(idx * 3.17 + 1.7)
      const h2 = waveHash01(idx * 7.31 + 4.9)
      const h3 = waveHash01(idx * 11.43 + 9.2)
      const h4 = waveHash01(idx * 17.83 + 13.7)
      const gx = ox + c * step
      const gy = oy + r * step
      const node = {
        x: gx,
        y: gy,
        sx: gx + (h1 - 0.5) * 9.0,
        sy: gy + (h2 - 0.5) * 9.0,
        row: r,
        col: c,
        colIdx: Math.floor(h4 * 4) % 4,
        jitter: h1,
        phase: h2 * 6.283185,
        hero: h3 > 0.962,
      }
      nodes.push(node)
      if (node.hero) heroNodes.push(node)
      idx++
    }
  }
  return { nodes, cols, rows, step, ox, oy, heroNodes }
}

/**
 * Create a tiny radial-glow sprite canvas to replace per-frame createRadialGradient allocations.
 * @param {number} size
 * @param {Rgb} c0
 * @param {Rgb} c1
 * @param {number} a0
 * @param {number} midStop
 * @param {number} aMid
 */
function buildGlowSprite(size, c0, c1, a0, midStop, aMid) {
  const cv = document.createElement('canvas')
  cv.width = size
  cv.height = size
  const c = cv.getContext('2d')
  if (c) {
    const half = size * 0.5
    const g = c.createRadialGradient(half, half, 0, half, half, half)
    g.addColorStop(0, rgba(c0, a0))
    g.addColorStop(midStop, rgba(c1, aMid))
    g.addColorStop(1, rgba(c1, 0))
    c.fillStyle = g
    c.fillRect(0, 0, size, size)
  }
  return cv
}

/** @param {{ theme?: string }} props */
export function CuiWaveField({ theme }) {
  const themeKey = normalizeWaveTheme(theme)
  const anchorRef = React.useRef(/** @type {HTMLSpanElement | null} */ (null))
  const canvasRef = React.useRef(/** @type {HTMLCanvasElement | null} */ (null))
  const themeRef = React.useRef(themeKey)
  const wakeRef = React.useRef(/** @type {(() => void) | null} */ (null))
  themeRef.current = themeKey

  React.useEffect(() => {
    if (wakeRef.current) wakeRef.current()
  }, [themeKey])

  React.useEffect(() => {
    const anchor = anchorRef.current
    const canvas = canvasRef.current
    if (!anchor || !canvas) return undefined
    const stage = anchor.parentElement
    if (!stage) return undefined
    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return undefined

    const offCanvas = document.createElement('canvas')
    const offCtx = offCanvas.getContext('2d', { alpha: true })
    if (!offCtx) return undefined

    const auroraCanvas = document.createElement('canvas')
    auroraCanvas.width = AURORA_CACHE_W
    auroraCanvas.height = AURORA_CACHE_H
    const auroraCtx = auroraCanvas.getContext('2d', { alpha: true })
    let auroraCacheKey = ''
    let lastAuroraAt = -Infinity
    const restCanvas = document.createElement('canvas')
    const restCtx = restCanvas.getContext('2d', { alpha: true })
    const holidayBgCanvas = document.createElement('canvas')
    const holidayBgCtx = holidayBgCanvas.getContext('2d', { alpha: true })
    /** @type {HTMLCanvasElement | null} */
    let flakeMidSprite = null
    /** @type {HTMLCanvasElement | null} */
    let flakeNearSprite = null
    /** @type {HTMLCanvasElement[]} */
    let prismHaloSprites = []
    let spriteKey = ''
    let restCacheKey = ''
    let holidayCacheKey = ''

    let disposed = false
    let rafId = 0
    let idleTimer = 0
    let windowFocused = true
    let width = 0
    let height = 0
    let dpr = 1
    let lastOffX = NaN
    let lastOffY = NaN
    let lastOffsetSyncAt = 0
    let paused = false
    let lastThemeKey = ''
    let lastAttrPaused = ''
    let lastAttrActive = ''
    let lastAttrTrails = ''

    // Variable-speed wave field + slow-decaying optical glow layer
    let cols = 0
    let rows = 0
    let prev = new Float32Array(0)
    let curr = new Float32Array(0)
    let next = new Float32Array(0)
    let glow = new Float32Array(0)
    let speedSq = new Float32Array(0)
    let turb = new Float32Array(0)
    let cloudMask = new Float32Array(0)
    /** @type {ImageData | null} */
    let imgData = null
    let activeMinGx = 999999
    let activeMaxGx = -1
    let activeMinGy = 999999
    let activeMaxGy = -1
    let lattice = buildLattice(800, 600)
    let snowflakes = buildSnowflakes(800, 600)
    /** @type {SnowSplash[]} */
    const snowSplashes = []
    const holidayActive = isChristmasHoliday()
    const rootHost = stage.closest('.cui-root')
    if (rootHost) {
      if (holidayActive) rootHost.setAttribute('data-cui-holiday', 'xmas')
      else rootHost.removeAttribute('data-cui-holiday')
    }

    let wakeLoad = 0
    let clickLoad = 0
    let lastPtrX = NaN
    let lastPtrY = NaN
    let lastPtrAt = 0
    let lastTickAt = performance.now()
    let maxEnergy = 0
    /** @type {number[]} */
    const recentClicks = []

    const reducedMq = typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null

    const getThemeKey = () => {
      const themed = stage.closest('[data-cui-theme]')
      const attr = themed && themed.getAttribute('data-cui-theme')
      return normalizeWaveTheme(attr || themeRef.current)
    }

    const isLightMode = () => {
      const el = document.documentElement
      return el.getAttribute('data-ds-theme-source') === 'light'
        || el.getAttribute('data-ds-theme') === 'light'
        || el.getAttribute('data-dnb-theme') === 'light'
    }
    const isWelcomePage = () => Boolean(stage.querySelector('.c4-flow[data-welcome="1"]'))
    const isMotionPaused = () => {
      if (reducedMq && reducedMq.matches) return true
      if (stage.closest('[data-motion="still"]')) return true
      return false
    }

    const initGrid = (/** @type {number} */ w, /** @type {number} */ hgt) => {
      const aspect = Math.max(0.25, Math.min(4, w / Math.max(1, hgt)))
      if (aspect >= 1) {
        cols = MAX_GRID_LONG
        rows = Math.max(MIN_GRID_SIDE, Math.round(MAX_GRID_LONG / aspect))
      } else {
        rows = MAX_GRID_LONG
        cols = Math.max(MIN_GRID_SIDE, Math.round(MAX_GRID_LONG * aspect))
      }
      const total = cols * rows
      prev = new Float32Array(total)
      curr = new Float32Array(total)
      next = new Float32Array(total)
      glow = new Float32Array(total)
      speedSq = new Float32Array(total)
      turb = new Float32Array(total)
      cloudMask = new Float32Array(total)

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const idx = y * cols + x
          const tn = fbm2(x * 0.075 + 3.1, y * 0.075 + 7.4)
          turb[idx] = 0.72 + tn * 0.56
          const cm = fbm2(x * 0.042 + 19.2, y * 0.042 + 4.8)
          cloudMask[idx] = 0.46 + cm * 0.54
          speedSq[idx] = SPEED_FAR * turb[idx]
        }
      }

      offCanvas.width = cols
      offCanvas.height = rows
      imgData = offCtx.createImageData(cols, rows)
      maxEnergy = 0
      wakeLoad = 0
      clickLoad = 0
      activeMinGx = 999999
      activeMaxGx = -1
      activeMinGy = 999999
      activeMaxGy = -1
    }

    const ensureSprites = (/** @type {boolean} */ light) => {
      const nextKey = light ? '1' : '0'
      if (spriteKey === nextKey && flakeMidSprite && flakeNearSprite && prismHaloSprites.length === 4) return
      spriteKey = nextKey
      const flakeRgb = light ? RGB_SLATE_500 : RGB_SNOW_LIGHT
      flakeMidSprite = buildGlowSprite(24, flakeRgb, flakeRgb, 1.0, 0.55, 0.52)
      flakeNearSprite = buildGlowSprite(32, flakeRgb, flakeRgb, 0.85, 0.50, 0.32)
      for (let i = 0; i < prismHaloSprites.length; i++) {
        prismHaloSprites[i].width = 0
        prismHaloSprites[i].height = 0
      }
      const prismPal = light ? PALETTES.prism.light : PALETTES.prism.dark
      prismHaloSprites = prismPal.tints.map(c => buildGlowSprite(24, c, c, light ? 0.58 : 0.72, 0.44, light ? 0.20 : 0.28))
    }

    const clearField = () => {
      prev.fill(0)
      curr.fill(0)
      next.fill(0)
      glow.fill(0)
      wakeLoad = 0
      clickLoad = 0
      maxEnergy = 0
      activeMinGx = 999999
      activeMaxGx = -1
      activeMinGy = 999999
      activeMaxGy = -1
      recentClicks.length = 0
      snowSplashes.length = 0
    }

    /**
     * Raise local wave speed near an interaction point so 3–4 concentric rings bloom gracefully.
     * @param {number} gx
     * @param {number} gy
     * @param {number} ratio
     * @param {number} falloff
     */
    const boostLocalSpeed = (gx, gy, ratio, falloff) => {
      const reach = Math.ceil(falloff * 2.5)
      const x0 = Math.max(1, Math.floor(gx - reach))
      const x1 = Math.min(cols - 2, Math.ceil(gx + reach))
      const y0 = Math.max(1, Math.floor(gy - reach))
      const y1 = Math.min(rows - 2, Math.ceil(gy + reach))
      const delta = (SPEED_NEAR - SPEED_FAR) * ratio
      for (let y = y0; y <= y1; y++) {
        const dy = y - gy
        const dy2 = dy * dy
        const rowOff = y * cols
        for (let x = x0; x <= x1; x++) {
          const dx = x - gx
          const d = Math.sqrt(dx * dx + dy2)
          const idx = rowOff + x
          const s = (SPEED_FAR + delta * Math.exp(-d / falloff)) * turb[idx]
          if (s > speedSq[idx]) speedSq[idx] = s
        }
      }
    }

    /**
     * Inject a soft-knee Gaussian impulse into wave heightfield and optical glow layer.
     * @param {number} px
     * @param {number} py
     * @param {number} amp
     * @param {number} radiusCells
     * @param {number} glowGain
     * @param {number} speedRatio
     * @param {number} [maxAmp]
     * @param {number} [maxGlow]
     */
    const injectSoft = (px, py, amp, radiusCells, glowGain, speedRatio, maxAmp = HEIGHT_CAP, maxGlow = 1.0) => {
      if (cols <= 4 || rows <= 4 || width <= 0 || height <= 0) return
      const gx = (px / width) * (cols - 1)
      const gy = (py / height) * (rows - 1)
      const rInt = Math.ceil(radiusCells * 2.5)
      const x0 = Math.max(2, Math.floor(gx - rInt))
      const x1 = Math.min(cols - 3, Math.ceil(gx + rInt))
      const y0 = Math.max(2, Math.floor(gy - rInt))
      const y1 = Math.min(rows - 3, Math.ceil(gy + rInt))
      const inv2s2 = 1 / (2 * radiusCells * radiusCells)

      boostLocalSpeed(gx, gy, speedRatio, SPEED_FALLOFF * (0.60 + 0.40 * speedRatio))

      for (let y = y0; y <= y1; y++) {
        const dy = y - gy
        const rowOff = y * cols
        for (let x = x0; x <= x1; x++) {
          const dx = x - gx
          const w = Math.exp(-(dx * dx + dy * dy) * inv2s2)
          if (w < 0.015) continue
          const idx = rowOff + x
          const prevC = curr[idx]
          if (Math.abs(prevC) < maxAmp) {
            const nextC = softCap(prevC + amp * w)
            curr[idx] = nextC > maxAmp ? maxAmp : (nextC < -maxAmp ? -maxAmp : nextC)
          }
          const prevG = glow[idx]
          if (prevG < maxGlow) {
            const gNext = prevG + Math.abs(amp) * glowGain * w
            glow[idx] = gNext > maxGlow ? maxGlow : gNext
          }
        }
      }
      if (x0 < activeMinGx) activeMinGx = x0
      if (x1 > activeMaxGx) activeMaxGx = x1
      if (y0 < activeMinGy) activeMinGy = y0
      if (y1 > activeMaxGy) activeMaxGy = y1
      const injPeak = Math.min(maxAmp, Math.abs(amp))
      if (injPeak > maxEnergy) maxEnergy = injPeak
    }

    /**
     * Inject a Mexican-hat fluid wave packet (bright crest + gentle outer trough)
     * so the 2D PDE naturally breeds 2–3 undulating liquid waves with no hard circle drawing.
     * @param {number} px
     * @param {number} py
     * @param {number} amp
     * @param {number} radiusCells
     * @param {number} glowGain
     * @param {number} speedRatio
     */
    const injectWavePacket = (px, py, amp, radiusCells, glowGain, speedRatio) => {
      if (cols <= 4 || rows <= 4 || width <= 0 || height <= 0) return
      const gx = (px / width) * (cols - 1)
      const gy = (py / height) * (rows - 1)
      const rInt = Math.ceil(radiusCells * 2.6)
      const x0 = Math.max(2, Math.floor(gx - rInt))
      const x1 = Math.min(cols - 3, Math.ceil(gx + rInt))
      const y0 = Math.max(2, Math.floor(gy - rInt))
      const y1 = Math.min(rows - 3, Math.ceil(gy + rInt))
      const inv2s2 = 1 / (2 * radiusCells * radiusCells)
      const invR = 1 / Math.max(0.5, radiusCells * 1.45)

      boostLocalSpeed(gx, gy, speedRatio, SPEED_FALLOFF * (0.65 + 0.35 * speedRatio))

      for (let y = y0; y <= y1; y++) {
        const dy = y - gy
        const rowOff = y * cols
        for (let x = x0; x <= x1; x++) {
          const dx = x - gx
          const d2 = dx * dx + dy * dy
          const env = Math.exp(-d2 * inv2s2)
          if (env < 0.012) continue
          const rNorm = Math.sqrt(d2) * invR
          const wavelet = env * Math.cos(rNorm * Math.PI * 1.15)
          const idx = rowOff + x
          curr[idx] = softCap(curr[idx] + amp * wavelet)
          const gNext = glow[idx] + Math.abs(amp) * glowGain * Math.abs(wavelet)
          glow[idx] = gNext > 1.0 ? 1.0 : gNext
        }
      }
      if (x0 < activeMinGx) activeMinGx = x0
      if (x1 > activeMaxGx) activeMaxGx = x1
      if (y0 < activeMinGy) activeMinGy = y0
      if (y1 > activeMaxGy) activeMaxGy = y1
      if (Math.abs(amp) > maxEnergy) maxEnergy = Math.abs(amp)
    }

    /** Single smooth variable-speed wave step with 10-cell absorbing sponge boundary & dirty bounds tracking. */
    const stepWaveField = () => {
      if (cols <= 4 || rows <= 4) return
      let peak = 0
      let minX = 999999
      let maxX = -1
      let minY = 999999
      let maxY = -1
      const margin = 10
      for (let y = 1; y < rows - 1; y++) {
        const rowOff = y * cols
        const edgeY = y < margin ? y / margin : (y >= rows - margin ? (rows - 1 - y) / margin : 1)
        for (let x = 1; x < cols - 1; x++) {
          const idx = rowOff + x
          const c = curr[idx]
          const lap = (curr[idx - 1] + curr[idx + 1] + curr[idx - cols] + curr[idx + cols]) - 4 * c
          const edgeX = x < margin ? x / margin : (x >= cols - margin ? (cols - 1 - x) / margin : 1)
          const absorb = edgeX < edgeY ? edgeX : edgeY
          const damp = absorb < 1 ? DAMPING_CORE * (0.84 + 0.16 * absorb) : DAMPING_CORE

          let s = speedSq[idx]
          const farTarget = SPEED_FAR * turb[idx]
          if (s > farTarget) {
            s = farTarget + (s - farTarget) * 0.992
            speedSq[idx] = s
          }

          let v = (2 * c - prev[idx] + lap * s) * damp
          v = softCap(v)
          if (v > -0.0002 && v < 0.0002) v = 0
          next[idx] = v

          const gAvg = (glow[idx] * 4 + glow[idx - 1] + glow[idx + 1] + glow[idx - cols] + glow[idx + cols]) * 0.125
          let gNext = gAvg * GLOW_DECAY_STEP + Math.abs(v) * 0.032
          if (absorb < 1) gNext *= 0.88 + 0.12 * absorb
          if (gNext < 0.0008) gNext = 0
          glow[idx] = gNext > 1.0 ? 1.0 : gNext

          const av = v < 0 ? -v : v
          const e = av > gNext ? av : gNext
          if (e > peak) peak = e
          if (e >= 0.006) {
            if (x < minX) minX = x
            if (x > maxX) maxX = x
            if (y < minY) minY = y
            if (y > maxY) maxY = y
          }
        }
      }
      const tmp = prev
      prev = curr
      curr = next
      next = tmp
      maxEnergy = peak
      activeMinGx = minX
      activeMaxGx = maxX
      activeMinGy = minY
      activeMaxGy = maxY
    }

    /**
     * Layer 2: Render volumetric caustic/glow field within the active dirty rectangle.
     * @param {string} activeTheme
     * @param {boolean} light
     * @param {boolean} welcome
     * @param {number} dockScale
     */
    const blitOpticalLayer = (activeTheme, light, welcome, dockScale) => {
      if (!imgData || cols <= 2 || rows <= 2 || maxEnergy < 0.0012 || activeMaxGx < activeMinGx || activeMaxGy < activeMinGy) return
      const x0 = Math.max(1, activeMinGx - 1)
      const x1 = Math.min(cols - 2, activeMaxGx + 1)
      const y0 = Math.max(1, activeMinGy - 1)
      const y1 = Math.min(rows - 2, activeMaxGy + 1)
      const data = imgData.data
      data.fill(0)

      for (let y = y0; y <= y1; y++) {
        const yFrac = y / Math.max(1, rows - 1)
        const yMask = computeWaveVerticalMask(yFrac, welcome, false)
        if (yMask <= 0.004) continue
        const rowOff = y * cols
        for (let x = x0; x <= x1; x++) {
          const idx = rowOff + x
          const hVal = curr[idx]
          const gVal = glow[idx]
          const gx = curr[idx + 1] - curr[idx - 1]
          const gy = curr[idx + cols] - curr[idx - cols]
          const slope = Math.sqrt(gx * gx + gy * gy)
          const cm = cloudMask[idx]
          const p = idx * 4
          const alphaMul = yMask * dockScale

          if (activeTheme === 'glass') {
            const pal = light ? PALETTES.glass.light : PALETTES.glass.dark
            const oxA = Math.max(1, Math.min(cols - 2, x + (gx > 0 ? 1 : -1)))
            const oyA = Math.max(1, Math.min(rows - 2, y + (gy > 0 ? 1 : -1)))
            const oxB = Math.max(1, Math.min(cols - 2, x - (gx > 0 ? 1 : -1)))
            const oyB = Math.max(1, Math.min(rows - 2, y - (gy > 0 ? 1 : -1)))
            const hA = curr[oyA * cols + oxA]
            const hB = curr[oyB * cols + oxB]
            const dispMix = clamp01(0.5 + (hA - hB) * 3.8)
            const caustic = Math.pow(clamp01(slope * 2.55), 1.35)
            const spec = Math.pow(clamp01(-gx * 0.75 - gy * 0.65), 1.4)
            const waveShade = 0.56 + 0.44 * clamp01(Math.abs(Math.sin(hVal * 9.0)))
            const lum = clamp01((gVal * 0.58 + Math.abs(hVal) * 0.88 + caustic * 1.38 + spec * 0.65) * (0.62 + cm * 0.38) * waveShade)
            if (lum < 0.008) continue
            const hiMix = clamp01(light
              ? (caustic * 0.72 + spec * 0.82)
              : (caustic * 0.92 + spec * 1.15 + Math.max(0, hVal) * 0.42))
            const cr = pal.rimB.r + (pal.rimA.r - pal.rimB.r) * dispMix
            const cg = pal.rimB.g + (pal.rimA.g - pal.rimB.g) * dispMix
            const cb = pal.rimB.b + (pal.rimA.b - pal.rimB.b) * dispMix
            const r = Math.round(cr + (pal.hi.r - cr) * hiMix)
            const g = Math.round(cg + (pal.hi.g - cg) * hiMix)
            const b = Math.round(cb + (pal.hi.b - cb) * hiMix)
            const a = clamp01(lum * pal.glowAlpha * alphaMul)
            data[p] = r; data[p + 1] = g; data[p + 2] = b; data[p + 3] = Math.round(a * 255)
            continue
          }

          const lum = clamp01((gVal * 0.68 + Math.abs(hVal) * 0.85 + slope * 1.15) * cm)
          if (lum < 0.008) continue
          const lit = -gx * 0.7 - gy * 0.7

          if (activeTheme === 'prism') {
            const pal = light ? PALETTES.prism.light : PALETTES.prism.dark
            const ang = Math.atan2(gy, gx)
            const u = (ang + Math.PI) / (Math.PI * 2)
            const c0 = u < 0.25 ? pal.glowBlue : (u < 0.5 ? pal.glowGreen : (u < 0.75 ? pal.glowYellow : pal.glowRed))
            const c1 = u < 0.25 ? pal.glowGreen : (u < 0.5 ? pal.glowYellow : (u < 0.75 ? pal.glowRed : pal.glowBlue))
            const frac = (u * 4) - Math.floor(u * 4)
            const r = Math.round(c0.r + (c1.r - c0.r) * frac)
            const g = Math.round(c0.g + (c1.g - c0.g) * frac)
            const b = Math.round(c0.b + (c1.b - c0.b) * frac)
            const a = clamp01(lum * pal.glowAlpha * alphaMul)
            data[p] = r; data[p + 1] = g; data[p + 2] = b; data[p + 3] = Math.round(a * 255)
          } else if (activeTheme === 'slate') {
            const pal = light ? PALETTES.slate.light : PALETTES.slate.dark
            const oxA = Math.max(1, Math.min(cols - 2, x + (gx > 0 ? 1 : -1)))
            const oyA = Math.max(1, Math.min(rows - 2, y + (gy > 0 ? 1 : -1)))
            const oxB = Math.max(1, Math.min(cols - 2, x - (gx > 0 ? 1 : -1)))
            const oyB = Math.max(1, Math.min(rows - 2, y - (gy > 0 ? 1 : -1)))
            const hA = curr[oyA * cols + oxA]
            const hB = curr[oyB * cols + oxB]
            const causticFlow = clamp01(0.5 + (hA - hB) * 3.4)
            const waterSpec = Math.pow(clamp01(-gx * 0.72 - gy * 0.68), 1.5)
            const contour = Math.pow(clamp01(Math.abs(Math.sin(hVal * 10.5)) * slope * 2.5), 1.25)
            const swellLum = clamp01((gVal * 0.56 + Math.abs(hVal) * 0.92 + contour * 1.28 + waterSpec * 0.72) * (0.56 + cm * 0.44))
            if (swellLum < 0.008) continue
            const baseCol = hVal >= 0 ? pal.glowA : pal.deep
            const midR = baseCol.r + (pal.caustic.r - baseCol.r) * (causticFlow * 0.78 + contour * 0.35)
            const midG = baseCol.g + (pal.caustic.g - baseCol.g) * (causticFlow * 0.78 + contour * 0.35)
            const midB = baseCol.b + (pal.caustic.b - baseCol.b) * (causticFlow * 0.78 + contour * 0.35)
            const hiMix = clamp01(waterSpec * 1.15 + contour * 0.58 + Math.max(0, hVal) * 0.36)
            const r = Math.round(midR + (pal.crest.r - midR) * hiMix)
            const g = Math.round(midG + (pal.crest.g - midG) * hiMix)
            const b = Math.round(midB + (pal.crest.b - midB) * hiMix)
            const a = clamp01(swellLum * pal.glowAlpha * alphaMul)
            data[p] = r; data[p + 1] = g; data[p + 2] = b; data[p + 3] = Math.round(a * 255)
          } else if (activeTheme === 'linen') {
            const pal = light ? PALETTES.linen.light : PALETTES.linen.dark
            const hiMix = clamp01(lit * 1.45 + 0.42)
            const r = Math.round(pal.mid.r + (pal.hi.r - pal.mid.r) * hiMix)
            const g = Math.round(pal.mid.g + (pal.hi.g - pal.mid.g) * hiMix)
            const b = Math.round(pal.mid.b + (pal.hi.b - pal.mid.b) * hiMix)
            const a = clamp01(lum * pal.glowAlpha * alphaMul)
            data[p] = r; data[p + 1] = g; data[p + 2] = b; data[p + 3] = Math.round(a * 255)
          } else {
            const pal = light ? PALETTES.class.light : PALETTES.class.dark
            const silkLit = -gx * 0.78 - gy * 0.62
            const ridge = Math.pow(clamp01(slope * 2.35), 1.25)
            const waveLum = clamp01((gVal * 0.56 + Math.abs(hVal) * 0.88 + ridge * 1.22) * (0.58 + cm * 0.42))
            if (waveLum < 0.008) continue
            const film = 0.5 + 0.5 * Math.sin(hVal * 8.5 + Math.atan2(gy, gx) * 1.5)
            const cA = film < 0.5 ? pal.pearlCyan : pal.pearlLilac
            const cB = film < 0.5 ? pal.pearlLilac : pal.pearlBlush
            const ft = film < 0.5 ? film * 2 : (film - 0.5) * 2
            const pr = cA.r + (cB.r - cA.r) * ft
            const pg = cA.g + (cB.g - cA.g) * ft
            const pb = cA.b + (cB.b - cA.b) * ft
            const iridMix = clamp01(ridge * 0.72 + Math.abs(hVal) * 0.42)
            const br = pal.sh.r + (pr - pal.sh.r) * iridMix
            const bg = pal.sh.g + (pg - pal.sh.g) * iridMix
            const bb = pal.sh.b + (pb - pal.sh.b) * iridMix
            const hiMix = clamp01(light
              ? (ridge * 0.42 + Math.max(0, silkLit) * 0.85)
              : (ridge * 0.48 + Math.max(0, silkLit) * 1.45 + Math.max(0, hVal) * 0.34))
            const r = Math.round(br + (pal.hi.r - br) * hiMix)
            const g = Math.round(bg + (pal.hi.g - bg) * hiMix)
            const b = Math.round(bb + (pal.hi.b - bb) * hiMix)
            const a = clamp01(waveLum * pal.glowAlpha * alphaMul)
            data[p] = r; data[p + 1] = g; data[p + 2] = b; data[p + 3] = Math.round(a * 255)
          }
        }
      }

      offCtx.clearRect(0, 0, cols, rows)
      offCtx.putImageData(imgData, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1)
      ctx.save()
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(offCanvas, 0, 0, width, height)
      ctx.restore()
    }

    /** Sample wave height, glow, and local slope gradient at pixel (px, py). @param {number} px @param {number} py */
    const sampleWave = (px, py) => {
      if (cols <= 3 || rows <= 3 || width <= 0 || height <= 0) return { h: 0, g: 0, gx: 0, gy: 0, slope: 0 }
      const ix = Math.max(1, Math.min(cols - 2, Math.round((px / width) * (cols - 1))))
      const iy = Math.max(1, Math.min(rows - 2, Math.round((py / height) * (rows - 1))))
      const idx = iy * cols + ix
      const h = curr[idx]
      const g = glow[idx]
      const gx = curr[idx + 1] - curr[idx - 1]
      const gy = curr[idx + cols] - curr[idx - cols]
      return { h, g, gx, gy, slope: Math.sqrt(gx * gx + gy * gy) }
    }

    /**
     * Render static rest-state lattice once per theme/mode/size into restCanvas.
     * @param {string} activeTheme
     * @param {boolean} light
     * @param {boolean} welcome
     * @param {number} dockScale
     */
    const ensureRestCache = (activeTheme, light, welcome, dockScale) => {
      if (!restCtx) return
      const restDpr = 1
      const key = `${width}x${height}@${restDpr}:${activeTheme}:${light ? 1 : 0}:${welcome ? 1 : 0}:${dockScale}`
      if (restCacheKey === key) return
      restCacheKey = key
      restCanvas.width = Math.max(1, Math.round(width * restDpr))
      restCanvas.height = Math.max(1, Math.round(height * restDpr))
      restCtx.setTransform(restDpr, 0, 0, restDpr, 0, 0)
      restCtx.clearRect(0, 0, width, height)
      if (activeTheme === 'glass') return

      const palSet = PALETTES[activeTheme] || PALETTES.prism
      const modePal = light ? palSet.light : palSet.dark
      const restBase = modePal.restAlpha * dockScale
      const nodes = lattice.nodes
      const nCount = nodes.length

      if (activeTheme === 'linen') {
        const p = light ? PALETTES.linen.light : PALETTES.linen.dark
        restCtx.font = LINEN_FONT
        restCtx.textAlign = 'center'
        restCtx.textBaseline = 'middle'
        for (let i = 0; i < nCount; i++) {
          const d = nodes[i]
          const yMask = computeWaveVerticalMask(d.y / Math.max(1, height), welcome, true)
          if (yMask <= 0.02) continue
          const alpha = clamp01(restBase * 0.85 * yMask)
          if (alpha < 0.015) continue
          restCtx.fillStyle = rgba(p.dot, alpha)
          restCtx.fillText('·', d.x, d.y)
        }
        return
      }

      if (activeTheme === 'prism') {
        const p = light ? PALETTES.prism.light : PALETTES.prism.dark
        for (let i = 0; i < nCount; i++) {
          const d = nodes[i]
          if (d.hero || d.jitter <= 0.86) continue
          const yMask = computeWaveVerticalMask(d.sy / Math.max(1, height), welcome, true)
          if (yMask <= 0.02) continue
          const alpha = clamp01(restBase * (0.75 + (d.jitter - 0.86) * 4.5) * yMask)
          if (alpha < 0.015) continue
          restCtx.fillStyle = rgba(p.tints[d.colIdx], alpha)
          restCtx.beginPath()
          restCtx.arc(d.sx, d.sy, 0.92, 0, Math.PI * 2)
          restCtx.fill()
        }
        return
      }

      if (activeTheme === 'slate') {
        const p = light ? PALETTES.slate.light : PALETTES.slate.dark
        for (let i = 0; i < nCount; i++) {
          const d = nodes[i]
          const yMask = computeWaveVerticalMask(d.y / Math.max(1, height), welcome, true)
          if (yMask <= 0.02) continue
          const alpha = clamp01(restBase * 0.85 * yMask)
          if (alpha < 0.014) continue
          if (d.row % 4 === 0 && d.col % 4 === 0) {
            restCtx.fillStyle = rgba(p.cross, alpha * 1.65)
            restCtx.fillRect(Math.round(d.x - 2.5), Math.round(d.y - 0.5), 5, 1)
            restCtx.fillRect(Math.round(d.x - 0.5), Math.round(d.y - 2.5), 1, 5)
          } else {
            restCtx.fillStyle = rgba(p.dot, alpha)
            restCtx.fillRect(Math.round(d.x), Math.round(d.y - 0.5), 1.2, 1.4)
          }
        }
        return
      }

      // class rest dots
      const p = light ? PALETTES.class.light : PALETTES.class.dark
      for (let i = 0; i < nCount; i++) {
        const d = nodes[i]
        const yMask = computeWaveVerticalMask(d.y / Math.max(1, height), welcome, true)
        if (yMask <= 0.02) continue
        const alpha = clamp01(restBase * 0.85 * yMask)
        if (alpha < 0.014) continue
        restCtx.fillStyle = rgba(p.dot, alpha)
        restCtx.fillRect(d.x - 0.7, d.y - 0.5, 1.4, 1.0)
      }
    }

    /**
     * Render static bottom Christmas strip (snowdrifts, pine bodies, snowman body, sleigh) once per size/polarity.
     * @param {boolean} light
     */
    const ensureHolidayBgCache = (light) => {
      if (!holidayBgCtx || width <= 0) return
      const key = `${width}@${dpr}:${light ? 1 : 0}`
      if (holidayCacheKey === key) return
      holidayCacheKey = key
      holidayBgCanvas.width = Math.max(1, Math.round(width * dpr))
      holidayBgCanvas.height = Math.max(1, Math.round(HOLIDAY_BG_H * dpr))
      holidayBgCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
      holidayBgCtx.clearRect(0, 0, width, HOLIDAY_BG_H)
      renderHolidayBgStrip(holidayBgCtx, width, light)
    }

    /** Compute lattice row/col slice intersecting current active wave dirty rectangle. */
    const getActiveLatticeSlice = () => {
      if (activeMaxGx < activeMinGx || activeMaxGy < activeMinGy || cols <= 1 || rows <= 1) return null
      const cellW = width / (cols - 1)
      const cellH = height / (rows - 1)
      const px0 = (activeMinGx - 2) * cellW
      const px1 = (activeMaxGx + 2) * cellW
      const py0 = (activeMinGy - 2) * cellH
      const py1 = (activeMaxGy + 2) * cellH
      const invStep = 1 / Math.max(1, lattice.step)
      const c0 = Math.max(0, Math.floor((px0 - lattice.ox) * invStep))
      const c1 = Math.min(lattice.cols - 1, Math.ceil((px1 - lattice.ox) * invStep))
      const r0 = Math.max(0, Math.floor((py0 - lattice.oy) * invStep))
      const r1 = Math.min(lattice.rows - 1, Math.ceil((py1 - lattice.oy) * invStep))
      if (c1 < c0 || r1 < r0) return null
      return { r0, r1, c0, c1 }
    }

    /**
     * Layer 3: Five distinct native theme visual languages (rest cached + active dirty slice).
     * @param {string} activeTheme
     * @param {boolean} light
     * @param {boolean} welcome
     * @param {number} dockScale
     * @param {number} t
     * @param {boolean} staticOnly
     */
    const drawThemeLattice = (activeTheme, light, welcome, dockScale, t, staticOnly) => {
      const palSet = PALETTES[activeTheme] || PALETTES.prism
      const modePal = light ? palSet.light : palSet.dark
      const restBase = modePal.restAlpha * dockScale
      const activePeak = modePal.activeAlpha * dockScale
      const activeField = !staticOnly && maxEnergy >= 0.0012

      if (activeTheme === 'glass') {
        if (restCanvas.width || restCanvas.height) {
          restCanvas.width = 0
          restCanvas.height = 0
          restCacheKey = ''
        }
      } else if (restCtx) {
        ensureRestCache(activeTheme, light, welcome, dockScale)
        ctx.drawImage(restCanvas, 0, 0, width, height)
      }

      if (activeTheme === 'prism') {
        ensureSprites(light)
        const p = light ? PALETTES.prism.light : PALETTES.prism.dark
        const heroes = lattice.heroNodes
        for (let i = 0; i < heroes.length; i++) {
          const d = heroes[i]
          const yMask = computeWaveVerticalMask(d.sy / Math.max(1, height), welcome, true)
          if (yMask <= 0.02) continue
          const s = activeField ? sampleWave(d.sx, d.sy) : { h: 0, g: 0, gx: 0, gy: 0, slope: 0 }
          const e = clamp01(Math.abs(s.h) * 1.45 + s.g * 0.65 + s.slope * 1.15)
          if (e > 0.16) continue
          const twBase = staticOnly ? 0.65 : Math.pow(0.5 + 0.5 * Math.sin(t * (1.0 + d.jitter * 2.1) + d.phase), 2)
          const alpha = clamp01((restBase * (0.48 + twBase * 1.85) + e * activePeak) * yMask)
          if (alpha < 0.018) continue
          const col = p.tints[d.colIdx]
          const halo = prismHaloSprites[d.colIdx]
          if (halo && (staticOnly || twBase > 0.22)) {
            const hr = 6.0 + twBase * 5.5
            ctx.globalAlpha = Math.min(1, alpha * 1.25)
            ctx.drawImage(halo, d.sx - hr, d.sy - hr, hr * 2, hr * 2)
            ctx.globalAlpha = 1
          }
          if (staticOnly || twBase > 0.30) {
            const outerR = 2.8 + twBase * 3.2
            ctx.fillStyle = rgba(col, Math.min(1, alpha * 1.65))
            drawFourPointStar(ctx, d.sx, d.sy, outerR, outerR * 0.24)
            ctx.fillStyle = light
              ? rgba(col, Math.min(0.92, alpha * 1.25))
              : rgba(RGB_WHITE, Math.min(0.88, alpha * 1.05))
            ctx.beginPath()
            ctx.arc(d.sx, d.sy, light ? 0.55 : 0.72, 0, Math.PI * 2)
            ctx.fill()
          } else {
            ctx.fillStyle = rgba(col, alpha * 1.2)
            ctx.beginPath()
            ctx.arc(d.sx, d.sy, 1.35 + e * 0.85, 0, Math.PI * 2)
            ctx.fill()
          }
        }
        if (!activeField) return
        const slice = getActiveLatticeSlice()
        if (!slice) return
        const nodes = lattice.nodes
        const lCols = lattice.cols
        for (let r = slice.r0; r <= slice.r1; r++) {
          const rowOff = r * lCols
          for (let c = slice.c0; c <= slice.c1; c++) {
            const d = nodes[rowOff + c]
            if (!d.hero && d.jitter < 0.84) continue
            const yMask = computeWaveVerticalMask(d.sy / Math.max(1, height), welcome, false)
            if (yMask <= 0.02) continue
            const s = sampleWave(d.sx, d.sy)
            const e = clamp01(Math.abs(s.h) * 1.45 + s.g * 0.65 + s.slope * 1.15)
            if (e <= 0.09) continue
            const twBase = Math.pow(0.5 + 0.5 * Math.sin(t * (1.1 + d.jitter * 2.2) + d.phase), 2)
            const shimmer = 0.76 + 0.24 * Math.sin(t * 4.8 + d.phase)
            const alpha = clamp01((restBase * (0.4 + twBase * 1.4) + e * activePeak * shimmer) * yMask)
            if (alpha < 0.018) continue
            const col = p.tints[d.colIdx]
            const halo = prismHaloSprites[d.colIdx]
            if (halo) {
              const hr = 7.5 + e * 10.5
              ctx.globalAlpha = Math.min(1, alpha * 0.92)
              ctx.drawImage(halo, d.sx - hr, d.sy - hr, hr * 2, hr * 2)
              ctx.globalAlpha = 1
            }
            if (e > 0.14) {
              const outerR = 3.8 + e * 6.4
              ctx.fillStyle = rgba(col, alpha)
              drawFourPointStar(ctx, d.sx, d.sy, outerR, outerR * 0.22)
              if (e > 0.42) {
                ctx.fillStyle = light
                  ? rgba(col, Math.min(0.88, alpha * 0.92))
                  : rgba(RGB_WHITE, Math.min(0.92, alpha * 0.85))
                ctx.beginPath()
                ctx.arc(d.sx, d.sy, light ? (0.58 + e * 0.45) : (0.85 + e * 0.65), 0, Math.PI * 2)
                ctx.fill()
              }
            } else {
              ctx.fillStyle = rgba(col, alpha)
              ctx.beginPath()
              ctx.arc(d.sx, d.sy, 1.05 + e * 1.15, 0, Math.PI * 2)
              ctx.fill()
            }
          }
        }
        return
      }

      // Slate: sparse 48px refracted blueprint crosshairs & crest corner ticks (water + engineering)
      if (activeTheme === 'slate') {
        if (!activeField) return
        const slice = getActiveLatticeSlice()
        if (!slice) return
        const nodes = lattice.nodes
        const lCols = lattice.cols
        const p = light ? PALETTES.slate.light : PALETTES.slate.dark
        const rStart = slice.r0 + ((4 - (slice.r0 % 4)) % 4)
        const cStart = slice.c0 + ((4 - (slice.c0 % 4)) % 4)
        ctx.save()
        ctx.lineCap = 'round'
        for (let r = rStart; r <= slice.r1; r += 4) {
          const rowOff = r * lCols
          for (let c = cStart; c <= slice.c1; c += 4) {
            const d = nodes[rowOff + c]
            const yMask = computeWaveVerticalMask(d.y / Math.max(1, height), welcome, false)
            if (yMask <= 0.02) continue
            const s = sampleWave(d.x, d.y)
            const e = clamp01(Math.abs(s.h) * 1.45 + s.g * 0.65 + s.slope * 1.15)
            if (e <= 0.12) continue
            const alpha = clamp01((0.18 + e * 0.78) * yMask * dockScale)
            const rx = d.x + s.gx * 6.5
            const ry = d.y + s.gy * 6.5
            const arm = 3.2 + e * 4.4
            ctx.strokeStyle = rgba(e > 0.36 ? p.crest : p.caustic, alpha)
            ctx.lineWidth = e > 0.36 ? 1.15 : 0.95
            ctx.beginPath()
            ctx.moveTo(rx - arm, ry)
            ctx.lineTo(rx + arm, ry)
            ctx.moveTo(rx, ry - arm)
            ctx.lineTo(rx, ry + arm)
            ctx.stroke()

            if (e > 0.34) {
              const br = 5.5 + e * 3.2
              const tk = 2.6
              ctx.strokeStyle = rgba(p.crest, alpha * 0.72)
              ctx.lineWidth = 0.85
              ctx.beginPath()
              ctx.moveTo(rx - br, ry - br + tk); ctx.lineTo(rx - br, ry - br); ctx.lineTo(rx - br + tk, ry - br)
              ctx.moveTo(rx + br - tk, ry - br); ctx.lineTo(rx + br, ry - br); ctx.lineTo(rx + br, ry - br + tk)
              ctx.moveTo(rx - br, ry + br - tk); ctx.lineTo(rx - br, ry + br); ctx.lineTo(rx - br + tk, ry + br)
              ctx.moveTo(rx + br - tk, ry + br); ctx.lineTo(rx + br, ry + br); ctx.lineTo(rx + br, ry + br - tk)
              ctx.stroke()
            }
          }
        }
        ctx.restore()
        return
      }

      // Only linen retains glyph morph symbols on hover/click; class/glass rely on pure optical waves
      if (activeTheme !== 'linen' || !activeField) return
      const slice = getActiveLatticeSlice()
      if (!slice) return
      const nodes = lattice.nodes
      const lCols = lattice.cols

      const p = light ? PALETTES.linen.light : PALETTES.linen.dark
      const maxGlyphIdx = LINEN_GLYPHS.length - 1
      ctx.save()
      ctx.font = LINEN_FONT
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      for (let r = slice.r0; r <= slice.r1; r++) {
        const rowOff = r * lCols
        for (let c = slice.c0; c <= slice.c1; c++) {
          const d = nodes[rowOff + c]
          const yMask = computeWaveVerticalMask(d.y / Math.max(1, height), welcome, false)
          if (yMask <= 0.02) continue
          const s = sampleWave(d.x, d.y)
          const e = clamp01(Math.abs(s.h) * 1.48 + s.g * 0.65 + s.slope * 1.15)
          if (e < 0.08) continue
          const breathe = 0.76 + 0.24 * Math.sin(t * 0.55 + d.phase)
          const alpha = clamp01((restBase * breathe + e * activePeak) * yMask)
          if (alpha < 0.015) continue
          const rawIdx = Math.floor(e * maxGlyphIdx + 0.5 * Math.sin(t * 1.4 + d.phase))
          const gi = rawIdx < 1 ? 1 : (rawIdx > maxGlyphIdx ? maxGlyphIdx : rawIdx)
          ctx.fillStyle = rgba(e > 0.44 ? p.hi : p.mid, alpha)
          ctx.fillText(LINEN_GLYPHS[gi], d.x, d.y)
        }
      }
      ctx.restore()
    }

    const syncOffset = () => {
      const sRect = stage.getBoundingClientRect()
      const aRect = anchor.getBoundingClientRect()
      const ox = Math.round(sRect.left + stage.clientLeft - aRect.left)
      const oy = Math.round(sRect.top + stage.clientTop - aRect.top)
      if (ox !== lastOffX) {
        lastOffX = ox
        canvas.style.left = ox + 'px'
      }
      if (oy !== lastOffY) {
        lastOffY = oy
        canvas.style.top = oy + 'px'
      }
    }

    const syncSize = () => {
      const w = stage.clientWidth
      const hgt = stage.clientHeight
      if (w <= 0 || hgt <= 0) {
        width = 0
        height = 0
        return
      }
      const nextDpr = Math.min(window.devicePixelRatio || 1, MAX_CANVAS_DPR)
      if (w !== width || hgt !== height || nextDpr !== dpr) {
        const sizeChanged = w !== width || hgt !== height
        width = w
        height = hgt
        dpr = nextDpr
        canvas.width = Math.max(1, Math.round(w * dpr))
        canvas.height = Math.max(1, Math.round(hgt * dpr))
        canvas.style.width = w + 'px'
        canvas.style.height = hgt + 'px'
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        if (sizeChanged) {
          initGrid(w, hgt)
          lattice = buildLattice(w, hgt)
          snowflakes = buildSnowflakes(w, hgt)
        }
      }
      syncOffset()
    }

    /**
     * Draw aurora curtain into a tiny low-res offscreen canvas refreshed at ~5.5fps and hardware-upscaled.
     * @param {string} activeTheme
     * @param {boolean} light
     * @param {boolean} welcome
     * @param {number} dockScale
     * @param {Rgb[]} colors
     * @param {number} alpha
     * @param {number} t
     * @param {number} now
     * @param {boolean} staticOnly
     */
    const drawAuroraCached = (activeTheme, light, welcome, dockScale, colors, alpha, t, now, staticOnly) => {
      if (!auroraCtx) {
        drawCalmAurora(ctx, width, height, colors, alpha, t, staticOnly, !welcome)
        return
      }
      const key = `${activeTheme}:${light ? 1 : 0}:${welcome ? 1 : 0}:${dockScale}:${staticOnly ? 1 : 0}`
      if (auroraCacheKey !== key || (!staticOnly && now - lastAuroraAt >= AURORA_REFRESH_MS)) {
        auroraCacheKey = key
        lastAuroraAt = now
        auroraCtx.clearRect(0, 0, AURORA_CACHE_W, AURORA_CACHE_H)
        drawCalmAurora(auroraCtx, AURORA_CACHE_W, AURORA_CACHE_H, colors, alpha, t, staticOnly, !welcome)
      }
      ctx.drawImage(auroraCanvas, 0, 0, width, height)
    }

    /** @param {number} now @param {boolean} staticOnly */
    const drawFrame = (now, staticOnly) => {
      if (width <= 0 || height <= 0) return
      const activeTheme = getThemeKey()
      lastThemeKey = activeTheme

      const light = isLightMode()
      const pal = PALETTES[activeTheme] || PALETTES.prism
      const modePal = light ? pal.light : pal.dark
      const compactDock = width > 0 && width <= 540
      const welcome = isWelcomePage()
      const dockScale = compactDock ? 0.78 : 1.0
      const auroraScale = (welcome ? 1.0 : 0.88) * dockScale
      const t = now * 0.001

      for (let i = recentClicks.length - 1; i >= 0; i--) {
        if (now - recentClicks[i] > 2800) recentClicks.splice(i, 1)
      }

      const ptrRecent = !staticOnly && lastPtrAt > 0 && (now - lastPtrAt) < 420
      const attrPaused = staticOnly ? '1' : '0'
      const attrActive = String(staticOnly ? 0 : recentClicks.length)
      const attrTrails = ptrRecent ? '1' : '0'
      if (attrPaused !== lastAttrPaused) { lastAttrPaused = attrPaused; canvas.setAttribute('data-wave-paused', attrPaused) }
      if (attrActive !== lastAttrActive) { lastAttrActive = attrActive; canvas.setAttribute('data-wave-active', attrActive) }
      if (attrTrails !== lastAttrTrails) { lastAttrTrails = attrTrails; canvas.setAttribute('data-wave-trails', attrTrails) }

      ctx.clearRect(0, 0, width, height)

      // Layer 1: Lush feathered bottom aurora curtain (low-res cached, hardware-upscaled)
      drawAuroraCached(activeTheme, light, welcome, dockScale, modePal.aurora, modePal.auroraAlpha * auroraScale, t, now, staticOnly)

      // Layer 2: Volumetric organic fluid wave field (pure implicit waves, no hard circles)
      if (!staticOnly) {
        blitOpticalLayer(activeTheme, light, welcome, dockScale)
      }

      // Layer 3: Five distinct native theme visual languages (rest cached + active dirty slice)
      drawThemeLattice(activeTheme, light, welcome, dockScale, t, staticOnly)

      // Layer 4: Universal realistic 3-layer Christmas snow, cached snowdrifts/trees/snowman/sleigh & dynamic lights/splashes
      if (holidayActive) {
        ensureSprites(light)
        const flakeRgb = light ? RGB_SLATE_500 : RGB_SNOW_LIGHT
        const farRgb = light ? RGB_FAR_LIGHT : RGB_FAR_DARK
        const readingDim = welcome ? 1.0 : 0.50
        for (let i = 0; i < snowflakes.length; i++) {
          const f = snowflakes[i]
          const yAtten = (!welcome && f.y < height * 0.55) ? readingDim : 1.0
          const a = f.alpha * (light ? 0.62 : 0.92) * yAtten
          if (a < 0.015) continue
          const flutter = staticOnly ? 0 : (Math.sin(t * 0.9 + f.phase) * f.driftAmp * 0.35 + Math.cos(t * 1.9 + f.phase * 1.7) * 2.2)
          const fx = ((f.x + flutter) % width + width) % width
          const fy = f.y
          if (f.layer === 0) {
            ctx.fillStyle = rgba(farRgb, a)
            ctx.beginPath()
            ctx.arc(fx, fy, f.r, 0, Math.PI * 2)
            ctx.fill()
          } else if (f.layer === 1) {
            if (flakeMidSprite) {
              const rad = f.r * 1.45
              ctx.globalAlpha = a
              ctx.drawImage(flakeMidSprite, fx - rad, fy - rad, rad * 2, rad * 2)
            }
          } else if (f.crystal) {
            ctx.globalAlpha = 1
            const rot = staticOnly ? f.rot : (f.rot + f.spin * t)
            drawCrystalFlake(ctx, fx, fy, f.r * 1.55, rot, rgba(flakeRgb, Math.min(0.85, a * 2.0)))
          } else if (flakeNearSprite) {
            const rad = f.r * 1.8
            ctx.globalAlpha = a
            ctx.drawImage(flakeNearSprite, fx - rad, fy - rad, rad * 2, rad * 2)
          }
        }
        ctx.globalAlpha = 1

        // Cached static bottom holiday strip (snowdrifts + pine bodies + snowman body + sleigh)
        if (holidayBgCtx) {
          ensureHolidayBgCache(light)
          ctx.drawImage(holidayBgCanvas, 0, height - HOLIDAY_BG_H, width, HOLIDAY_BG_H)
        }

        // Dynamic snow-surface sparkle glints
        const glintRgb = light ? RGB_SKY_400 : RGB_WHITE
        for (let i = 0; i < 14; i++) {
          const u = waveHash01(i * 7.77 + 3.1)
          const gx = u * width
          const edgeBoost = Math.pow(Math.abs(u - 0.5) * 2, 2.2)
          const gy = height - (4 + edgeBoost * 9 + waveHash01(i * 11.3) * 5)
          const gl = staticOnly ? 0.6 : Math.pow(0.5 + 0.5 * Math.sin(t * (1.8 + (i % 3) * 0.7) + i * 2.1), 4)
          if (gl < 0.25) continue
          ctx.fillStyle = rgba(glintRgb, gl * 0.78)
          ctx.beginPath()
          ctx.arc(gx, gy, 1.05, 0, Math.PI * 2)
          ctx.fill()
        }

        // Powdery snow-landing puffs & bouncing specks right along snowbank crest
        if (!staticOnly && snowSplashes.length > 0) {
          const puffRgb = light ? RGB_PUFF_LIGHT : RGB_PUFF_DARK
          const speckRgb = light ? RGB_SLATE_500 : RGB_WHITE
          for (let i = 0; i < snowSplashes.length; i++) {
            const sp = snowSplashes[i]
            const prog = sp.age / sp.life
            if (prog >= 1) continue
            const fade = Math.pow(1 - prog, 1.45)
            if (sp.kind === 'puff') {
              const rad = sp.r + prog * 4.3
              ctx.fillStyle = rgba(puffRgb, fade * (light ? 0.58 : 0.42))
              ctx.beginPath()
              ctx.arc(sp.x, sp.y - prog * 1.8, rad, 0, Math.PI * 2)
              ctx.fill()
            } else {
              ctx.fillStyle = rgba(speckRgb, fade * (light ? 0.68 : 0.88))
              ctx.beginPath()
              ctx.arc(sp.x, sp.y, sp.r * (1 - prog * 0.35), 0, Math.PI * 2)
              ctx.fill()
            }
          }
        }

        // Lightweight dynamic overlays: twinkling pine lights & fluttering snowman scarf tail
        if (width >= 760) {
          drawPineTreeLights(ctx, 42, height - 10, 58, t, staticOnly, 0.3)
          drawPineTreeLights(ctx, 84, height - 8, 42, t, staticOnly, 1.9)
          drawSnowmanScarfTail(ctx, 132, height - 9, 1.0, t, staticOnly)
          drawPineTreeLights(ctx, width - 48, height - 10, 50, t, staticOnly, 3.4)
        } else {
          drawSnowmanScarfTail(ctx, 34, height - 8, 0.78, t, staticOnly)
          drawPineTreeLights(ctx, width - 38, height - 8, 40, t, staticOnly, 2.1)
        }
      }
    }

    const clearSchedule = () => {
      if (rafId) {
        cancelAnimationFrame(rafId)
        rafId = 0
      }
      if (idleTimer) {
        clearTimeout(idleTimer)
        idleTimer = 0
      }
    }

    const scheduleNext = (/** @type {number} */ delayMs) => {
      if (disposed || paused || document.hidden) return
      clearSchedule()
      if (delayMs <= 0) {
        rafId = requestAnimationFrame(tick)
      } else {
        idleTimer = window.setTimeout(() => {
          idleTimer = 0
          if (!disposed && !paused && !document.hidden) {
            rafId = requestAnimationFrame(tick)
          }
        }, delayMs)
      }
    }

    /** @param {number} now */
    const tick = (now) => {
      rafId = 0
      if (disposed) return
      if (isMotionPaused()) {
        paused = true
        clearField()
        syncSize()
        drawFrame(now, true)
        return
      }
      paused = false

      const dtS = Math.min(0.12, Math.max(0.001, (now - lastTickAt) * 0.001))
      lastTickAt = now
      wakeLoad *= Math.exp(-dtS / WAKE_LOAD_DECAY_S)
      clickLoad *= Math.exp(-dtS / CLICK_LOAD_DECAY_S)

      // Waves trigger strictly on user interaction (auto idle pulses disabled)
      if (maxEnergy >= 0.0008) {
        stepWaveField()
      }

      if (holidayActive && height > 0 && width > 0) {
        const tSec = now * 0.001
        const wind = 6 + 11 * Math.sin(tSec * 0.22) + 5 * Math.cos(tSec * 0.53)
        for (let i = 0; i < snowflakes.length; i++) {
          const f = snowflakes[i]
          f.y += f.vy * dtS
          f.x += wind * f.windFactor * dtS
          if (f.x > width + 8) f.x -= (width + 16)
          else if (f.x < -8) f.x += (width + 16)
          const groundY = height - snowbankHeightAt(clamp01(f.x / width)) + 1
          if (f.layer >= 1 && f.y >= groundY && f.y <= height + 10) {
            if (snowSplashes.length < MAX_SNOW_SPLASHES - 5) {
              snowSplashes.push({ x: f.x, y: groundY - 0.5, vx: 0, vy: 0, r: 1.5, age: 0, life: 0.38, kind: 'puff' })
              const speckCount = 3 + (i % 3)
              for (let k = 0; k < speckCount; k++) {
                const sh = waveHash01(f.phase * 13.7 + tSec * 7.3 + k * 4.1 + i)
                const sv = waveHash01(f.phase * 5.9 + tSec * 3.1 + k * 9.7)
                snowSplashes.push({
                  x: f.x,
                  y: groundY - 0.5,
                  vx: (sh - 0.5) * 52,
                  vy: -(24 + sv * 28),
                  r: 0.75 + sh * 0.70,
                  age: 0,
                  life: 0.34 + sv * 0.24,
                  kind: 'speck',
                })
              }
            }
            f.y = -8
            f.x = waveHash01(f.phase * 19.3 + tSec + i) * width
          } else if (f.y > height + 8) {
            f.y = -8
            f.x = waveHash01(f.phase * 19.3 + tSec + i) * width
          }
        }
        for (let i = snowSplashes.length - 1; i >= 0; i--) {
          const sp = snowSplashes[i]
          sp.age += dtS
          if (sp.age >= sp.life) {
            snowSplashes.splice(i, 1)
            continue
          }
          if (sp.kind === 'speck') {
            sp.vy += 130 * dtS
            sp.x += sp.vx * dtS
            sp.y += sp.vy * dtS
          }
        }
      }

      if (now - lastOffsetSyncAt > 250) {
        lastOffsetSyncAt = now
        syncOffset()
      }
      drawFrame(now, false)

      const activeThemeNow = getThemeKey()
      const waveActive =
        maxEnergy >= 0.0015 ||
        recentClicks.length > 0 ||
        (lastPtrAt > 0 && (now - lastPtrAt) < 420)
      if (waveActive) {
        scheduleNext(0)
      } else if (holidayActive || activeThemeNow === 'prism') {
        scheduleNext(windowFocused ? AMBIENT_FRAME_MS : BLUR_AMBIENT_MS)
      }
    }

    const wakeLoop = () => {
      if (disposed || document.hidden) return
      if (isMotionPaused()) {
        paused = true
        clearField()
        syncSize()
        drawFrame(performance.now(), true)
        return
      }
      paused = false
      clearSchedule()
      lastTickAt = performance.now()
      rafId = requestAnimationFrame(tick)
    }

    /** @param {PointerEvent} event */
    const toLocalCoords = (event) => {
      const rect = stage.getBoundingClientRect()
      const x = event.clientX - rect.left - stage.clientLeft
      const y = event.clientY - rect.top - stage.clientTop
      if (x < 0 || y < 0 || x > width || y > height) return null
      return { x, y }
    }

    /** @param {PointerEvent} event */
    const onPointerMove = (event) => {
      if (!event.isPrimary || event.pointerType === 'touch' || paused || document.hidden) return
      windowFocused = true
      const target = /** @type {HTMLElement | null} */ (event.target instanceof Element ? event.target : null)
      if (target && target.closest(POINTER_MOVE_SKIP)) {
        lastPtrX = NaN
        lastPtrY = NaN
        return
      }
      const pt = toLocalCoords(event)
      if (!pt) return
      const welcome = isWelcomePage()
      const now = performance.now()
      if (!Number.isFinite(lastPtrX)) {
        lastPtrX = pt.x
        lastPtrY = pt.y
        lastPtrAt = now
        return
      }
      const dx = pt.x - lastPtrX
      const dy = pt.y - lastPtrY
      const dist = Math.hypot(dx, dy)
      if (dist >= 9) {
        const gain = 1 / (1 + wakeLoad * 2.8)
        const sceneAmp = welcome ? 1.0 : 0.82
        const lightNow = isLightMode()
        const baseAmp = Math.min(lightNow ? 0.145 : 0.11, (lightNow ? 0.072 : 0.055) + dist * 0.0014) * gain * sceneAmp
        const wakeMaxAmp = lightNow ? 0.44 : 0.34
        const wakeMaxGlow = lightNow ? 0.46 : 0.34
        const steps = Math.min(4, Math.max(1, Math.floor(dist / 22)))
        for (let i = 1; i <= steps; i++) {
          const k = i / steps
          injectSoft(lastPtrX + dx * k, lastPtrY + dy * k, baseAmp / steps, 1.85, 0.58, 0.36, wakeMaxAmp, wakeMaxGlow)
        }
        wakeLoad = Math.min(3.5, wakeLoad + 0.36)
        lastPtrX = pt.x
        lastPtrY = pt.y
        lastPtrAt = now
        if (!rafId) wakeLoop()
      }
    }

    const onPointerLeave = () => {
      lastPtrX = NaN
      lastPtrY = NaN
      lastPtrAt = 0
    }

    /** @param {PointerEvent} event */
    const onPointerDown = (event) => {
      if (!event.isPrimary || event.button !== 0 || isMotionPaused()) return
      windowFocused = true
      const target = /** @type {HTMLElement | null} */ (event.target instanceof Element ? event.target : null)
      if (target && target.closest(POINTER_INTERACT_SKIP)) return
      const pt = toLocalCoords(event)
      if (!pt) return
      const welcome = isWelcomePage()
      const now = performance.now()
      const gain = 1 / (1 + clickLoad * 1.15)
      const sceneAmp = welcome ? 1.0 : 0.82
      const amp = 0.96 * gain * sceneAmp
      injectWavePacket(pt.x, pt.y, amp, 3.4, 1.35, 1.0)
      clickLoad = Math.min(2.8, clickLoad + 0.55)
      recentClicks.push(now)
      if (recentClicks.length > 8) recentClicks.shift()
      wakeLoop()
    }

    const onScroll = () => {
      lastOffsetSyncAt = performance.now()
      syncOffset()
    }
    const onVisibility = () => {
      if (document.hidden) clearSchedule()
      else wakeLoop()
    }
    const onWinFocus = () => {
      windowFocused = true
      if (!disposed && !document.hidden) wakeLoop()
    }
    const onWinBlur = () => {
      windowFocused = false
    }
    const onReducedChange = () => wakeLoop()

    const resizeObs = typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => {
          syncSize()
          drawFrame(performance.now(), isMotionPaused())
        })
      : null
    if (resizeObs) resizeObs.observe(stage)

    const mutObs = typeof MutationObserver === 'function'
      ? new MutationObserver(() => {
          if (isMotionPaused()) {
            paused = true
            clearSchedule()
            clearField()
            drawFrame(performance.now(), true)
          } else {
            wakeLoop()
          }
        })
      : null
    if (mutObs) {
      mutObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-ds-theme-source', 'data-ds-theme', 'data-dnb-theme'] })
      const motionHost = stage.closest('[data-cui-theme]') || stage.closest('.cui-root')
      if (motionHost) {
        mutObs.observe(motionHost, { attributes: true, attributeFilter: ['data-cui-theme', 'data-motion'] })
      }
    }

    stage.addEventListener('pointermove', onPointerMove, { passive: true })
    stage.addEventListener('pointerleave', onPointerLeave, { passive: true })
    stage.addEventListener('pointerdown', onPointerDown, { passive: true })
    stage.addEventListener('scroll', onScroll, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', onWinFocus)
    window.addEventListener('blur', onWinBlur)
    if (reducedMq && typeof reducedMq.addEventListener === 'function') {
      reducedMq.addEventListener('change', onReducedChange)
    }

    wakeRef.current = wakeLoop
    syncSize()
    wakeLoop()

    return () => {
      disposed = true
      wakeRef.current = null
      clearSchedule()
      offCanvas.width = 0; offCanvas.height = 0
      auroraCanvas.width = 0; auroraCanvas.height = 0
      restCanvas.width = 0; restCanvas.height = 0
      holidayBgCanvas.width = 0; holidayBgCanvas.height = 0
      if (flakeMidSprite) { flakeMidSprite.width = 0; flakeMidSprite.height = 0; flakeMidSprite = null }
      if (flakeNearSprite) { flakeNearSprite.width = 0; flakeNearSprite.height = 0; flakeNearSprite = null }
      for (let i = 0; i < prismHaloSprites.length; i++) {
        prismHaloSprites[i].width = 0
        prismHaloSprites[i].height = 0
      }
      prismHaloSprites = []
      if (rootHost && rootHost.getAttribute('data-cui-holiday') === 'xmas') {
        rootHost.removeAttribute('data-cui-holiday')
      }
      if (resizeObs) resizeObs.disconnect()
      if (mutObs) mutObs.disconnect()
      stage.removeEventListener('pointermove', onPointerMove)
      stage.removeEventListener('pointerleave', onPointerLeave)
      stage.removeEventListener('pointerdown', onPointerDown)
      stage.removeEventListener('scroll', onScroll)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', onWinFocus)
      window.removeEventListener('blur', onWinBlur)
      if (reducedMq && typeof reducedMq.removeEventListener === 'function') {
        reducedMq.removeEventListener('change', onReducedChange)
      }
    }
  }, [])

  return h(
    'span',
    {
      ref: anchorRef,
      className: 'cui-wave-anchor',
      'aria-hidden': 'true',
      'data-wave-theme': themeKey,
    },
    h('canvas', {
      ref: canvasRef,
      className: 'cui-wave-canvas',
      'aria-hidden': 'true',
      'data-wave-paused': '0',
      'data-wave-active': '0',
      'data-wave-trails': '0',
    }),
  )
}
