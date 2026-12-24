// @ts-check
/**
 * src/client/v3/wave-holiday.js — 通用圣诞雪景纯绘制与基础几何辅助模块
 *
 * 由 `wave-field.js` 单向导入，负责：
 *   - 确定性哈希与四角星芒绘制
 *   - 3 层景深飘雪粒子生成与六角冰晶雪花
 *   - 底部静态雪景条（双层雪堆、角落松树主体、雪人主体、礼物雪橇）
 *   - 轻量动态层（松树闪烁彩灯、雪人围巾尾摆动）
 */

export const HOLIDAY_BG_H = 104
export const MAX_SNOW_SPLASHES = 110

export const PINE_BULBS = [
  { fx: -0.22, fy: 0.42, c: '#fde68a' },
  { fx: 0.24, fy: 0.50, c: '#f87171' },
  { fx: -0.34, fy: 0.66, c: '#7dd3fc' },
  { fx: 0.14, fy: 0.70, c: '#fde68a' },
  { fx: 0.38, fy: 0.80, c: '#f87171' },
  { fx: -0.18, fy: 0.82, c: '#fde68a' },
]

/**
 * @typedef {{ x: number, y: number, r: number, vy: number, driftAmp: number, phase: number, alpha: number, layer: number, windFactor: number, crystal: boolean, rot: number, spin: number }} HolidaySnowflake
 */

/** Deterministic pseudo-random float in [0, 1). @param {number} n */
export function waveHash01(n) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453123
  return v - Math.floor(v)
}

/**
 * Draw a crisp tapered 4-point diamond star centered at (cx, cy).
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 * @param {number} outerR
 * @param {number} innerR
 */
export function drawFourPointStar(ctx, cx, cy, outerR, innerR) {
  ctx.beginPath()
  ctx.moveTo(cx, cy - outerR)
  ctx.lineTo(cx + innerR, cy - innerR)
  ctx.lineTo(cx + outerR, cy)
  ctx.lineTo(cx + innerR, cy + innerR)
  ctx.lineTo(cx, cy + outerR)
  ctx.lineTo(cx - innerR, cy + innerR)
  ctx.lineTo(cx - outerR, cy)
  ctx.lineTo(cx - innerR, cy - innerR)
  ctx.closePath()
  ctx.fill()
}

/** Deterministic foreground snowbank height at normalized horizontal coordinate u in [0, 1]. @param {number} u */
export function snowbankHeightAt(u) {
  const edgeBoost = Math.pow(Math.abs(u - 0.5) * 2, 2.2)
  const wave = Math.sin(u * Math.PI * 4.5 + 0.6) * 2.5 + Math.cos(u * Math.PI * 9.0) * 1.4
  return 9 + wave + edgeBoost * 12
}

/**
 * Realistic 3-layer depth-of-field winter snowflake pool (far specks + feathered mid + near bokeh/crystals).
 * @param {number} width
 * @param {number} height
 * @returns {HolidaySnowflake[]}
 */
export function buildSnowflakes(width, height) {
  const count = width <= 540 ? 46 : 118
  let crystalLeft = width <= 540 ? 4 : 10
  /** @type {HolidaySnowflake[]} */
  const flakes = []
  for (let i = 0; i < count; i++) {
    const h1 = waveHash01(i * 5.13 + 2.3)
    const h2 = waveHash01(i * 9.71 + 6.1)
    const h3 = waveHash01(i * 13.37 + 1.9)
    const h4 = waveHash01(i * 17.83 + 4.7)
    const layer = h3 < 0.38 ? 0 : (h3 < 0.82 ? 1 : 2)
    const crystal = layer === 2 && crystalLeft > 0 && h4 > 0.35
    if (crystal) crystalLeft--
    const r = layer === 0
      ? (0.65 + h4 * 0.60)
      : layer === 1
        ? (1.40 + h4 * 1.00)
        : (2.60 + h4 * 1.80)
    const vy = layer === 0
      ? (10 + h2 * 7)
      : layer === 1
        ? (20 + h2 * 15)
        : (34 + h2 * 18)
    const alpha = layer === 0
      ? (0.24 + h4 * 0.22)
      : layer === 1
        ? (0.44 + h4 * 0.36)
        : (0.18 + h4 * 0.20)
    const windFactor = layer === 0 ? 0.45 : (layer === 1 ? 0.85 : 1.25)
    flakes.push({
      x: h1 * Math.max(1, width),
      y: h2 * Math.max(1, height),
      r,
      vy,
      driftAmp: (layer === 0 ? 4 : (layer === 1 ? 10 : 16)) + h2 * 9,
      phase: h1 * 6.283185,
      alpha,
      layer,
      windFactor,
      crystal,
      rot: h2 * 6.283185,
      spin: (h4 - 0.5) * 0.9,
    })
  }
  return flakes
}

/**
 * Draw a delicate rotating 6-branch crystalline snowflake.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 * @param {number} rad
 * @param {number} rot
 * @param {string} strokeCol
 */
export function drawCrystalFlake(ctx, cx, cy, rad, rot, strokeCol) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(rot)
  ctx.strokeStyle = strokeCol
  ctx.lineWidth = 0.85
  ctx.lineCap = 'round'
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, -rad)
    ctx.moveTo(0, -rad * 0.58)
    ctx.lineTo(-rad * 0.26, -rad * 0.78)
    ctx.moveTo(0, -rad * 0.58)
    ctx.lineTo(rad * 0.26, -rad * 0.78)
    ctx.stroke()
  }
  ctx.restore()
}

/**
 * Draw the static portion of the cute snowman (shadow, arms, snowballs, buttons, face, collar, hat).
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} baseY
 * @param {number} scale
 * @param {boolean} light
 */
export function drawSnowmanStatic(ctx, cx, baseY, scale, light) {
  ctx.save()
  ctx.translate(cx, baseY)
  ctx.scale(scale, scale)

  // Soft snow contact shadow
  ctx.fillStyle = light ? 'rgba(100,116,139,0.22)' : 'rgba(15,23,42,0.34)'
  ctx.beginPath()
  ctx.ellipse(0, 0, 17, 4, 0, 0, Math.PI * 2)
  ctx.fill()

  // Twig arms
  ctx.strokeStyle = light ? '#6b4c35' : '#7c5840'
  ctx.lineWidth = 1.6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-11, -18)
  ctx.lineTo(-22, -25)
  ctx.moveTo(-18, -22.5)
  ctx.lineTo(-21, -27)
  ctx.moveTo(11, -18)
  ctx.lineTo(22, -24)
  ctx.moveTo(18, -21.8)
  ctx.lineTo(22, -21)
  ctx.stroke()

  // Body snowball with subtle shading
  const bodyGrad = ctx.createRadialGradient(-4, -18, 2, 0, -13, 15)
  bodyGrad.addColorStop(0, '#ffffff')
  bodyGrad.addColorStop(1, light ? '#d8e4f0' : '#c7d9ec')
  ctx.fillStyle = bodyGrad
  ctx.beginPath()
  ctx.arc(0, -13, 14, 0, Math.PI * 2)
  ctx.fill()
  if (light) {
    ctx.strokeStyle = 'rgba(148,163,184,0.45)'
    ctx.lineWidth = 0.8
    ctx.stroke()
  }

  // Two tiny buttons
  ctx.fillStyle = '#1e293b'
  ctx.beginPath()
  ctx.arc(0, -16, 1.35, 0, Math.PI * 2)
  ctx.arc(0, -10.5, 1.35, 0, Math.PI * 2)
  ctx.fill()

  // Head snowball
  const headGrad = ctx.createRadialGradient(-3, -34, 1.5, 0, -30, 11)
  headGrad.addColorStop(0, '#ffffff')
  headGrad.addColorStop(1, light ? '#d8e4f0' : '#c7d9ec')
  ctx.fillStyle = headGrad
  ctx.beginPath()
  ctx.arc(0, -30, 9.8, 0, Math.PI * 2)
  ctx.fill()
  if (light) {
    ctx.strokeStyle = 'rgba(148,163,184,0.45)'
    ctx.lineWidth = 0.8
    ctx.stroke()
  }

  // Eyes & smile dots
  ctx.fillStyle = '#0f172a'
  ctx.beginPath()
  ctx.arc(-3.2, -32.2, 1.25, 0, Math.PI * 2)
  ctx.arc(3.2, -32.2, 1.25, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#334155'
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath()
    ctx.arc(i * 1.9, -26.8 + (i === 0 ? 0.6 : Math.abs(i) === 1 ? 0.35 : -0.35), 0.75, 0, Math.PI * 2)
    ctx.fill()
  }

  // Carrot nose
  ctx.fillStyle = '#f97316'
  ctx.beginPath()
  ctx.moveTo(0, -30.5)
  ctx.lineTo(8.5, -28.6)
  ctx.lineTo(0, -27.8)
  ctx.closePath()
  ctx.fill()

  // Cozy crimson scarf collar & gold stripes
  ctx.fillStyle = '#dc2626'
  ctx.beginPath()
  ctx.roundRect(-8.8, -23.5, 17.6, 4.2, 2.1)
  ctx.fill()
  ctx.strokeStyle = '#fde68a'
  ctx.lineWidth = 1.0
  ctx.beginPath()
  ctx.moveTo(-4, -23.2)
  ctx.lineTo(-4, -19.6)
  ctx.moveTo(1.5, -23.2)
  ctx.lineTo(1.5, -19.6)
  ctx.stroke()

  // Dark top hat with crimson band
  ctx.fillStyle = '#1e293b'
  ctx.fillRect(-10.5, -39.5, 21, 2.6)
  ctx.fillRect(-7.0, -50.5, 14, 11.5)
  ctx.fillStyle = '#dc2626'
  ctx.fillRect(-7.0, -42.5, 14, 2.7)

  ctx.restore()
}

/**
 * Draw only the fluttering scarf tail on top of the cached snowman body.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} baseY
 * @param {number} scale
 * @param {number} t
 * @param {boolean} staticOnly
 */
export function drawSnowmanScarfTail(ctx, cx, baseY, scale, t, staticOnly) {
  const sway = staticOnly ? 0 : Math.sin(t * 2.4) * 2.2
  ctx.save()
  ctx.translate(cx, baseY)
  ctx.scale(scale, scale)
  ctx.fillStyle = '#dc2626'
  ctx.beginPath()
  ctx.moveTo(4.2, -20.5)
  ctx.lineTo(8.5 + sway, -12.0)
  ctx.lineTo(4.6 + sway * 0.8, -11.4)
  ctx.lineTo(2.0, -20.2)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/**
 * Draw a charming Santa sleigh with golden ski runners and wrapped gift boxes.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} baseY
 * @param {number} scale
 * @param {boolean} light
 */
export function drawSleigh(ctx, cx, baseY, scale, light) {
  ctx.save()
  ctx.translate(cx, baseY)
  ctx.scale(scale, scale)

  // Snow shadow
  ctx.fillStyle = light ? 'rgba(100,116,139,0.22)' : 'rgba(15,23,42,0.34)'
  ctx.beginPath()
  ctx.ellipse(2, 0, 32, 4.5, 0, 0, Math.PI * 2)
  ctx.fill()

  // Gift boxes tucked inside sleigh
  ctx.fillStyle = '#059669'
  ctx.fillRect(-16, -32, 13, 13)
  ctx.fillStyle = '#fde68a'
  ctx.fillRect(-10.7, -32, 2.4, 13)
  ctx.fillRect(-16, -26.8, 13, 2.4)
  ctx.save()
  ctx.translate(0, -25)
  ctx.rotate(0.18)
  ctx.fillStyle = '#f59e0b'
  ctx.fillRect(-5, -10, 11, 11)
  ctx.fillStyle = '#dc2626'
  ctx.fillRect(-0.8, -10, 2.2, 11)
  ctx.restore()

  // Golden ski runner & struts
  ctx.strokeStyle = '#fbbf24'
  ctx.lineWidth = 2.6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-26, -2)
  ctx.lineTo(19, -2)
  ctx.quadraticCurveTo(32, -2, 33, -12)
  ctx.quadraticCurveTo(33.5, -16, 29, -15)
  ctx.stroke()
  ctx.lineWidth = 2.0
  ctx.beginPath()
  ctx.moveTo(-14, -2)
  ctx.lineTo(-14, -10)
  ctx.moveTo(10, -2)
  ctx.lineTo(10, -10)
  ctx.stroke()

  // Sculpted crimson sleigh body
  const bodyGrad = ctx.createLinearGradient(-24, -26, 22, -8)
  bodyGrad.addColorStop(0, '#991b1b')
  bodyGrad.addColorStop(0.5, '#dc2626')
  bodyGrad.addColorStop(1, '#ef4444')
  ctx.fillStyle = bodyGrad
  ctx.beginPath()
  ctx.moveTo(-25, -26)
  ctx.quadraticCurveTo(-18, -26, -15, -18)
  ctx.lineTo(10, -18)
  ctx.quadraticCurveTo(20, -18, 26, -23)
  ctx.quadraticCurveTo(28, -17, 21, -9)
  ctx.lineTo(-19, -9)
  ctx.quadraticCurveTo(-28, -9, -25, -26)
  ctx.closePath()
  ctx.fill()

  // Golden decorative trim along upper rim
  ctx.strokeStyle = '#fde68a'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(-25, -25.5)
  ctx.quadraticCurveTo(-18, -25.5, -15, -17.5)
  ctx.lineTo(10, -17.5)
  ctx.quadraticCurveTo(20, -17.5, 25.5, -22.5)
  ctx.stroke()

  ctx.restore()
}

/**
 * Draw the static geometric pine tree body (trunk, 3 tiers, snow tips, golden star topper).
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} baseY
 * @param {number} hgt
 * @param {boolean} light
 */
export function drawPineTreeStatic(ctx, cx, baseY, hgt, light) {
  const halfW = hgt * 0.38
  const trunkW = Math.max(3, hgt * 0.11)
  const trunkH = Math.max(5, hgt * 0.16)
  ctx.fillStyle = light ? '#6b4c35' : '#5c3f2e'
  ctx.fillRect(cx - trunkW * 0.5, baseY - trunkH, trunkW, trunkH)

  const tiers = [
    { top: 0.0, bot: 0.44, w: 0.52 },
    { top: 0.25, bot: 0.69, w: 0.78 },
    { top: 0.49, bot: 0.88, w: 1.0 },
  ]
  const bodyCol = light ? '#1f5e4b' : '#1b4d3e'
  const highlightCol = light ? '#2b735d' : '#26614f'
  const snowTip = light ? '#f8fafc' : '#e2effc'

  for (let i = tiers.length - 1; i >= 0; i--) {
    const tr = tiers[i]
    const yTop = baseY - hgt + hgt * tr.top
    const yBot = baseY - hgt + hgt * tr.bot
    const hw = halfW * tr.w
    ctx.fillStyle = i % 2 === 0 ? highlightCol : bodyCol
    ctx.beginPath()
    ctx.moveTo(cx, yTop)
    ctx.lineTo(cx + hw, yBot)
    ctx.lineTo(cx - hw, yBot)
    ctx.closePath()
    ctx.fill()

    ctx.strokeStyle = snowTip
    ctx.globalAlpha = light ? 0.82 : 0.66
    ctx.lineWidth = Math.max(1.0, hgt * 0.032)
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(cx - hw * 0.76, yBot - (yBot - yTop) * 0.24)
    ctx.quadraticCurveTo(cx - hw * 0.25, yBot - (yBot - yTop) * 0.52, cx, yTop + 1.2)
    ctx.quadraticCurveTo(cx + hw * 0.25, yBot - (yBot - yTop) * 0.52, cx + hw * 0.76, yBot - (yBot - yTop) * 0.24)
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  ctx.fillStyle = '#fde68a'
  const sr = Math.max(3.6, hgt * 0.095)
  drawFourPointStar(ctx, cx, baseY - hgt - sr * 0.15, sr, sr * 0.28)
}

/**
 * Draw only the twinkling fairy lights on top of a cached pine tree.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} baseY
 * @param {number} hgt
 * @param {number} t
 * @param {boolean} staticOnly
 * @param {number} seed
 */
export function drawPineTreeLights(ctx, cx, baseY, hgt, t, staticOnly, seed) {
  const halfW = hgt * 0.38
  const r = Math.max(1.2, hgt * 0.036)
  for (let i = 0; i < PINE_BULBS.length; i++) {
    const b = PINE_BULBS[i]
    const bx = cx + halfW * b.fx
    const by = baseY - hgt + hgt * b.fy
    const pulse = staticOnly ? 0.85 : (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * (2.1 + i * 0.4) + seed + i * 1.7)))
    ctx.globalAlpha = pulse
    ctx.fillStyle = b.c
    ctx.beginPath()
    ctx.arc(bx, by, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

/**
 * Paint the complete static bottom Christmas strip (snowdrifts, pine bodies, snowman body, sleigh)
 * into a pre-sized `width x HOLIDAY_BG_H` offscreen context.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {boolean} light
 */
export function renderHolidayBgStrip(ctx, width, light) {
  const hLoc = HOLIDAY_BG_H
  const steps = 20
  ctx.beginPath()
  ctx.moveTo(0, hLoc)
  for (let i = 0; i <= steps; i++) {
    const u = i / steps
    const x = u * width
    const edgeBoost = Math.pow(Math.abs(u - 0.5) * 2, 2.0)
    const wave = Math.sin(u * Math.PI * 3.8 + 1.5) * 3.2 + Math.cos(u * Math.PI * 7.6) * 1.6
    const bankH = 12 + wave + edgeBoost * 15
    ctx.lineTo(x, hLoc - bankH)
  }
  ctx.lineTo(width, hLoc)
  ctx.closePath()
  ctx.fillStyle = light ? 'rgba(226,238,250,0.72)' : 'rgba(176,208,245,0.44)'
  ctx.fill()

  ctx.beginPath()
  ctx.moveTo(0, hLoc)
  for (let i = 0; i <= steps; i++) {
    const u = i / steps
    ctx.lineTo(u * width, hLoc - snowbankHeightAt(u))
  }
  ctx.lineTo(width, hLoc)
  ctx.closePath()
  const snowGrad = ctx.createLinearGradient(0, hLoc - 28, 0, hLoc)
  if (light) {
    snowGrad.addColorStop(0, '#ffffff')
    snowGrad.addColorStop(1, '#e8f0f8')
  } else {
    snowGrad.addColorStop(0, 'rgba(246,250,255,0.96)')
    snowGrad.addColorStop(1, 'rgba(207,224,245,0.88)')
  }
  ctx.fillStyle = snowGrad
  ctx.fill()
  ctx.strokeStyle = light ? 'rgba(148,163,184,0.52)' : 'rgba(255,255,255,0.68)'
  ctx.lineWidth = 1.0
  ctx.stroke()

  if (width >= 760) {
    drawPineTreeStatic(ctx, 42, hLoc - 10, 58, light)
    drawPineTreeStatic(ctx, 84, hLoc - 8, 42, light)
    drawSnowmanStatic(ctx, 132, hLoc - 9, 1.0, light)
    drawSleigh(ctx, width - 118, hLoc - 10, 1.0, light)
    drawPineTreeStatic(ctx, width - 48, hLoc - 10, 50, light)
  } else {
    drawSnowmanStatic(ctx, 34, hLoc - 8, 0.78, light)
    drawPineTreeStatic(ctx, width - 38, hLoc - 8, 40, light)
  }
}
