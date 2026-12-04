/**
 * 2D Canvas renderer for the external-memory Starfield atlas.
 */
import { isHostLightTheme } from '../styles.js'
import {
  extMemColorToRgba,
  extMemResolve2DPalette,
  extMemClamp,
  extMemHash32,
  extMemHashUnit,
  extMemHexToRgba,
} from './extmem-starfield-shared.js'


/* ============================================================================
 * High-DPI 2D Starfield Canvas Renderer
 * ============================================================================ */

export function extMemCreate2DRenderer() {
  const st = {
    viewport: { ox: 0, oy: 0, scale: 1 },
    width: 680,
    height: 460,
    dpr: 1,
    bgCanvas: null,
    bgKey: '',
    paletteCache: null,
    paletteTs: 0,
    themeSig: '',
    labelGrid: new Map(),
    widthCache: new Map(),
    drawnNodes: [],
    particleOffsets: new Map(),
    fixedOffsets: new Map(),
  }

  const getTilePeriod = (palette, step) => {
    const pat = palette.pattern || 'blueprint'
    if (pat === 'blueprint') {
      return { tx: step * 5, ty: step * 5 }
    }
    return { tx: step, ty: step }
  }

  const rebuildBg = (palette, step) => {
    const { tx, ty } = getTilePeriod(palette, step)
    const w = Math.ceil(st.width + tx)
    const h = Math.ceil(st.height + ty)
    if (!st.bgCanvas && typeof document !== 'undefined') {
      st.bgCanvas = document.createElement('canvas')
    }
    if (!st.bgCanvas) return
    st.bgCanvas.width = w
    st.bgCanvas.height = h
    const bctx = st.bgCanvas.getContext('2d')
    if (!bctx) return

    bctx.clearRect(0, 0, w, h)
    if (palette.surfaceAlpha >= 0.99) {
      bctx.fillStyle = palette.surface
      bctx.fillRect(0, 0, w, h)
    }

    const pat = palette.pattern || 'blueprint'
    if (pat !== 'blueprint') {
      return
    }

    // Smooth Blueprint drafting lines only (continuous hairlines + major frame lines, ZERO dots)
    bctx.strokeStyle = extMemColorToRgba(palette.line, palette.dark ? 0.055 : 0.065)
    bctx.lineWidth = 1
    for (let x = 0; x <= w; x += step) {
      bctx.beginPath()
      bctx.moveTo(x + 0.5, 0)
      bctx.lineTo(x + 0.5, h)
      bctx.stroke()
    }
    for (let y = 0; y <= h; y += step) {
      bctx.beginPath()
      bctx.moveTo(0, y + 0.5)
      bctx.lineTo(w, y + 0.5)
      bctx.stroke()
    }
    const major = step * 5
    bctx.strokeStyle = extMemColorToRgba(palette.line, palette.dark ? 0.145 : 0.155)
    for (let mx = 0; mx <= w; mx += major) {
      bctx.beginPath()
      bctx.moveTo(mx + 0.5, 0)
      bctx.lineTo(mx + 0.5, h)
      bctx.stroke()
    }
    for (let my = 0; my <= h; my += major) {
      bctx.beginPath()
      bctx.moveTo(0, my + 0.5)
      bctx.lineTo(w, my + 0.5)
      bctx.stroke()
    }
  }

  const worldToScreen = (wx, wy) => ({
    x: (wx + st.viewport.ox) * st.viewport.scale + st.width / 2,
    y: (wy + st.viewport.oy) * st.viewport.scale + st.height / 2,
  })

  const screenToWorld = (sx, sy) => ({
    x: (sx - st.width / 2) / st.viewport.scale - st.viewport.ox,
    y: (sy - st.height / 2) / st.viewport.scale - st.viewport.oy,
  })

  const fitViewport = (graph, w, h, focusNodeId = '') => {
    st.width = Math.max(200, w)
    st.height = Math.max(200, h)
    if (!graph || !graph.nodes.length) {
      st.viewport = { ox: 0, oy: 0, scale: 1 }
      return
    }
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    for (const n of graph.nodes) {
      if (!n.visible) continue
      const pad = n.r + 34
      const lblPad = (n.isHub || n.pinned) ? 68 : 16
      minX = Math.min(minX, n.wx - pad)
      maxX = Math.max(maxX, n.wx + pad + lblPad)
      minY = Math.min(minY, n.wy - pad)
      maxY = Math.max(maxY, n.wy + pad)
    }
    if (!Number.isFinite(minX)) return
    const boundsW = Math.max(120, maxX - minX)
    const boundsH = Math.max(100, maxY - minY)
    const fitScale = Math.min((st.width * 0.88) / boundsW, (st.height * 0.82) / boundsH)
    const scale = extMemClamp(fitScale, 0.25, 1.55)
    let cx = (minX + maxX) / 2
    let cy = (minY + maxY) / 2
    if (focusNodeId) {
      const fn = graph.nodeById.get(focusNodeId)
      if (fn) {
        const pos = st.fixedOffsets.get(fn.id) || { wx: fn.wx, wy: fn.wy }
        cx = pos.wx
        cy = pos.wy
      }
    }
    st.viewport.scale = scale
    st.viewport.ox = -cx
    st.viewport.oy = -cy
  }

  const labelIntersects = box => {
    const cell = 120
    const x1 = Math.floor(box.x1 / cell)
    const x2 = Math.floor(box.x2 / cell)
    const y1 = Math.floor(box.y1 / cell)
    const y2 = Math.floor(box.y2 / cell)
    for (let gx = x1; gx <= x2; gx += 1) {
      for (let gy = y1; gy <= y2; gy += 1) {
        const bucket = st.labelGrid.get(`${gx}:${gy}`)
        if (!bucket) continue
        for (const o of bucket) {
          if (box.x1 <= o.x2 && box.x2 >= o.x1 && box.y1 <= o.y2 && box.y2 >= o.y1) return true
        }
      }
    }
    return false
  }

  const insertLabelGrid = box => {
    const cell = 120
    const x1 = Math.floor(box.x1 / cell)
    const x2 = Math.floor(box.x2 / cell)
    const y1 = Math.floor(box.y1 / cell)
    const y2 = Math.floor(box.y2 / cell)
    for (let gx = x1; gx <= x2; gx += 1) {
      for (let gy = y1; gy <= y2; gy += 1) {
        const key = `${gx}:${gy}`
        let bucket = st.labelGrid.get(key)
        if (!bucket) {
          bucket = []
          st.labelGrid.set(key, bucket)
        }
        bucket.push(box)
      }
    }
  }

  const draw = (canvas, graph, opts) => {
    if (!canvas || !graph) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const w = canvas.clientWidth || 680
    const hPx = canvas.clientHeight || 460
    const dpr = Math.max(1, Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1))
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(hPx * dpr)) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(hPx * dpr)
    }
    st.width = w
    st.height = hPx
    st.dpr = dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const hostPanel = typeof canvas.closest === 'function' ? canvas.closest('.dnb-panel') : null
    const themeSig = `${isHostLightTheme() ? 'L' : 'D'}:${hostPanel ? hostPanel.getAttribute('data-cui-theme') : ''}:${hostPanel ? hostPanel.getAttribute('data-dnb-skin') : ''}:${hostPanel ? hostPanel.getAttribute('data-cui-host-glass') : ''}`
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
    if (!st.paletteCache || st.themeSig !== themeSig || nowMs - st.paletteTs > 220) {
      st.paletteCache = extMemResolve2DPalette(canvas)
      st.themeSig = themeSig
      st.paletteTs = nowMs
    }
    const palette = st.paletteCache
    const scale = st.viewport.scale
    const {
      selectedId = '',
      hoverId = '',
      focusNeighbors = new Set(),
      showLines = true,
      motionEnabled = true,
      clock = 0,
      hasSelectionDrawer = false,
      labelZhFn = (zh, en) => zh,
    } = opts || {}

    const focusId = hoverId || selectedId
    const hasFocus = Boolean(focusId)

    // 1. Theme-aware background surface + smooth material overlays (blueprint / paper / glass / prism)
    const step = extMemClamp(30 * scale, 22, 42)
    const { tx: tileW, ty: tileH } = getTilePeriod(palette, step)
    const ox = ((st.viewport.ox * scale) % tileW + tileW) % tileW
    const oy = ((st.viewport.oy * scale) % tileH + tileH) % tileH
    const bgKey = `${w}x${hPx}:s${step.toFixed(1)}:${palette.pattern}:${palette.surfaceAlpha}:${palette.surface}:${palette.line}:${palette.focus}`
    if (st.bgKey !== bgKey) {
      st.bgKey = bgKey
      rebuildBg(palette, step)
    }
    ctx.clearRect(0, 0, w, hPx)
    if (palette.surfaceAlpha >= 0.99 && !st.bgCanvas) {
      ctx.fillStyle = palette.surface
      ctx.fillRect(0, 0, w, hPx)
    }
    if (st.bgCanvas) {
      ctx.drawImage(st.bgCanvas, ox - tileW, oy - tileH)
    }
    if (palette.pattern === 'blueprint') {
      ctx.save()
      const bpWash = ctx.createLinearGradient(0, 0, w, hPx)
      bpWash.addColorStop(0, palette.dark ? 'rgba(47, 124, 246, 0.10)' : 'rgba(236, 244, 254, 0.18)')
      bpWash.addColorStop(0.55, 'rgba(0, 0, 0, 0)')
      bpWash.addColorStop(1, palette.dark ? 'rgba(56, 189, 248, 0.07)' : 'rgba(30, 99, 230, 0.07)')
      ctx.fillStyle = bpWash
      ctx.fillRect(0, 0, w, hPx)
      const inset = 10.5
      const arm = 12
      ctx.strokeStyle = extMemColorToRgba(palette.focus, palette.dark ? 0.34 : 0.30)
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(inset, inset + arm)
      ctx.lineTo(inset, inset)
      ctx.lineTo(inset + arm, inset)
      ctx.moveTo(w - inset - arm, inset)
      ctx.lineTo(w - inset, inset)
      ctx.lineTo(w - inset, inset + arm)
      ctx.moveTo(inset, hPx - inset - arm)
      ctx.lineTo(inset, hPx - inset)
      ctx.lineTo(inset + arm, hPx - inset)
      ctx.moveTo(w - inset - arm, hPx - inset)
      ctx.lineTo(w - inset, hPx - inset)
      ctx.lineTo(w - inset, hPx - inset - arm)
      ctx.stroke()
      ctx.restore()
    } else if (palette.pattern === 'ledger') {
      ctx.save()
      const paperWash = ctx.createLinearGradient(0, 0, w, hPx)
      paperWash.addColorStop(0, palette.dark ? 'rgba(235, 198, 164, 0.055)' : 'rgba(250, 241, 228, 0.42)')
      paperWash.addColorStop(0.55, 'rgba(0, 0, 0, 0)')
      paperWash.addColorStop(1, palette.dark ? 'rgba(10, 8, 6, 0.22)' : 'rgba(182, 158, 122, 0.14)')
      ctx.fillStyle = paperWash
      ctx.fillRect(0, 0, w, hPx)
      const rad = Math.max(w, hPx) * 0.72
      const vig = ctx.createRadialGradient(w * 0.5, hPx * 0.46, rad * 0.35, w * 0.5, hPx * 0.46, rad)
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)')
      vig.addColorStop(1, palette.dark ? 'rgba(8, 6, 4, 0.24)' : 'rgba(138, 112, 76, 0.05)')
      ctx.fillStyle = vig
      ctx.fillRect(0, 0, w, hPx)
      ctx.strokeStyle = extMemColorToRgba(palette.line, palette.dark ? 0.15 : 0.17)
      ctx.lineWidth = 1
      ctx.strokeRect(9.5, 9.5, Math.max(0, w - 19), Math.max(0, hPx - 19))
      ctx.restore()
    } else if (palette.pattern === 'mica' || palette.surfaceAlpha < 0.99) {
      ctx.save()
      if (palette.surfaceAlpha < 0.99) {
        ctx.fillStyle = extMemColorToRgba(palette.surface, palette.surfaceAlpha * 0.55)
        ctx.fillRect(0, 0, w, hPx)
      }
      const radA = Math.max(w, hPx) * 0.65
      const gA = ctx.createRadialGradient(w * 0.14, hPx * 0.12, 0, w * 0.14, hPx * 0.12, radA)
      gA.addColorStop(0, palette.glowA)
      gA.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = gA
      ctx.fillRect(0, 0, w, hPx)
      const radB = Math.max(w, hPx) * 0.60
      const gB = ctx.createRadialGradient(w * 0.86, hPx * 0.88, 0, w * 0.86, hPx * 0.88, radB)
      gB.addColorStop(0, palette.glowB)
      gB.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = gB
      ctx.fillRect(0, 0, w, hPx)
      const sheen = ctx.createLinearGradient(0, 0, w * 0.78, hPx * 0.72)
      sheen.addColorStop(0, palette.dark ? 'rgba(255, 255, 255, 0.11)' : 'rgba(238, 248, 242, 0.40)')
      sheen.addColorStop(0.34, palette.dark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(238, 248, 242, 0.22)')
      sheen.addColorStop(0.45, palette.dark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(238, 248, 242, 0.28)')
      sheen.addColorStop(0.62, palette.dark ? 'rgba(45, 212, 168, 0.035)' : 'rgba(180, 222, 200, 0.12)')
      sheen.addColorStop(1, 'rgba(255, 255, 255, 0)')
      ctx.fillStyle = sheen
      ctx.fillRect(0, 0, w, hPx)
      ctx.strokeStyle = palette.dark ? 'rgba(255, 255, 255, 0.20)' : 'rgba(240, 250, 244, 0.60)'
      ctx.lineWidth = 1.25
      ctx.beginPath()
      ctx.moveTo(0, 0.6)
      ctx.lineTo(w, 0.6)
      ctx.stroke()
      ctx.restore()
    } else if (palette.pattern === 'prism') {
      ctx.save()
      const radA = Math.max(w, hPx) * 0.62
      const gA = ctx.createRadialGradient(w * 0.14, hPx * 0.14, 0, w * 0.14, hPx * 0.14, radA)
      gA.addColorStop(0, palette.glowA)
      gA.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = gA
      ctx.fillRect(0, 0, w, hPx)
      const radB = Math.max(w, hPx) * 0.58
      const gB = ctx.createRadialGradient(w * 0.86, hPx * 0.86, 0, w * 0.86, hPx * 0.86, radB)
      gB.addColorStop(0, palette.glowB)
      gB.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = gB
      ctx.fillRect(0, 0, w, hPx)
      const prismBand = ctx.createLinearGradient(0, 0, w, hPx * 0.55)
      prismBand.addColorStop(0.16, palette.dark ? 'rgba(61, 155, 255, 0)' : 'rgba(75, 121, 214, 0)')
      prismBand.addColorStop(0.32, palette.dark ? 'rgba(61, 155, 255, 0.11)' : 'rgba(75, 121, 214, 0.08)')
      prismBand.addColorStop(0.46, palette.dark ? 'rgba(160, 107, 255, 0.13)' : 'rgba(107, 76, 199, 0.09)')
      prismBand.addColorStop(0.60, palette.dark ? 'rgba(255, 95, 162, 0.09)' : 'rgba(217, 101, 112, 0.07)')
      prismBand.addColorStop(0.72, palette.dark ? 'rgba(255, 194, 75, 0.055)' : 'rgba(242, 184, 75, 0.05)')
      prismBand.addColorStop(0.86, palette.dark ? 'rgba(255, 194, 75, 0)' : 'rgba(242, 184, 75, 0)')
      ctx.fillStyle = prismBand
      ctx.fillRect(0, 0, w, hPx)
      const rim = ctx.createLinearGradient(0, 0, w, 0)
      rim.addColorStop(0, palette.dark ? 'rgba(61, 155, 255, 0)' : 'rgba(75, 121, 214, 0)')
      rim.addColorStop(0.15, palette.dark ? 'rgba(61, 155, 255, 0.80)' : 'rgba(75, 121, 214, 0.68)')
      rim.addColorStop(0.40, palette.dark ? 'rgba(160, 107, 255, 0.85)' : 'rgba(107, 76, 199, 0.72)')
      rim.addColorStop(0.65, palette.dark ? 'rgba(255, 95, 162, 0.78)' : 'rgba(194, 70, 91, 0.64)')
      rim.addColorStop(0.85, palette.dark ? 'rgba(255, 194, 75, 0.70)' : 'rgba(181, 119, 26, 0.56)')
      rim.addColorStop(1, palette.dark ? 'rgba(255, 194, 75, 0)' : 'rgba(181, 119, 26, 0)')
      ctx.fillStyle = rim
      ctx.fillRect(0, 0, w, 1.5)
      ctx.restore()
    }

    // 2. Ambient floating motion (pauses automatically on hover, selection, zoomed-in reading, or user pause)
    const shouldFloat = motionEnabled && !hasFocus && scale <= 1.32 && graph.nodes.length > 0
    const nodePos = new Map()
    for (const n of graph.nodes) {
      if (!n.visible) continue
      const fixed = st.fixedOffsets.get(n.id)
      let wx = fixed ? fixed.wx : n.wx
      let wy = fixed ? fixed.wy : n.wy
      if (shouldFloat && !fixed) {
        const amp = n.isHub ? 1.1 : (2.0 + Math.sqrt(n.degree) * 0.4)
        const phase = (extMemHash32(n.id) % 19) * 0.34
        wx += Math.sin(clock * 0.62 + phase) * amp
        wy += Math.cos(clock * 0.54 + phase) * amp
      }
      nodePos.set(n.id, worldToScreen(wx, wy))
    }

    // 3. Neutral Dashed Community Boundaries + Micro Tags
    const groupPts = new Map()
    for (const n of graph.nodes) {
      if (!n.visible) continue
      const sp = nodePos.get(n.id)
      if (!sp) continue
      if (!groupPts.has(n.cat)) groupPts.set(n.cat, [])
      groupPts.get(n.cat).push(sp)
    }

    ctx.save()
    for (const cl of graph.clusters) {
      const pts = groupPts.get(cl.cat)
      if (!pts || pts.length < 2) continue
      let minX = Infinity
      let maxX = -Infinity
      let minY = Infinity
      let maxY = -Infinity
      for (const p of pts) {
        minX = Math.min(minX, p.x)
        maxX = Math.max(maxX, p.x)
        minY = Math.min(minY, p.y)
        maxY = Math.max(maxY, p.y)
      }
      const ecx = (minX + maxX) / 2
      const ecy = (minY + maxY) / 2
      const rx = Math.max(36, (maxX - minX) / 2 + 28 * Math.min(1.25, Math.max(0.75, scale)))
      const ry = Math.max(28, (maxY - minY) / 2 + 24 * Math.min(1.25, Math.max(0.75, scale)))

      const commOp = (cl.dimmed || hasFocus) ? 0.34 : 1
      ctx.save()
      ctx.globalAlpha = commOp
      ctx.setLineDash([5, 8])
      ctx.beginPath()
      ctx.ellipse(ecx, ecy, rx, ry, 0, 0, Math.PI * 2)
      ctx.fillStyle = extMemHexToRgba(palette.line, palette.dark ? 0.045 : 0.04)
      ctx.strokeStyle = extMemHexToRgba(palette.line, palette.dark ? 0.26 : 0.28)
      ctx.lineWidth = 1
      ctx.fill()
      ctx.stroke()

      // Subtle community title above top of ellipse
      ctx.setLineDash([])
      const tag = `${labelZhFn(cl.labelZh, cl.labelEn)} · ${cl.count}`
      ctx.font = '550 10px -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'bottom'
      ctx.fillStyle = extMemHexToRgba(palette.labelMeta, palette.dark ? 0.85 : 0.88)
      const tagY = Math.max(58, ecy - ry - 5)
      if (tagY < hPx - 30) {
        ctx.fillText(tag, ecx, tagY)
      }
      ctx.restore()
    }
    ctx.restore()

    // 4. Curved Bezier Edges + Flowing Signal Particles
    const drawnEdges = []
    if (showLines) {
      ctx.save()
      ctx.lineCap = 'round'
      for (const e of graph.edges) {
        const ssp = nodePos.get(e.a)
        const tsp = nodePos.get(e.b)
        if (!ssp || !tsp) continue
        const dx = tsp.x - ssp.x
        const dy = tsp.y - ssp.y
        const len = Math.hypot(dx, dy) || 1
        const isFocusEdge = hasFocus && (e.a === focusId || e.b === focusId)
        const na = graph.nodeById.get(e.a)
        const nb = graph.nodeById.get(e.b)
        const anyDim = (na && na.dimmed) || (nb && nb.dimmed)
        if (hasFocus && !isFocusEdge) continue
        if (anyDim && !isFocusEdge) continue

        const sameCat = e.kind === 'cluster'
        const bend = e.bendSign * Math.min(26, len * 0.075) * (sameCat ? 1 : 0.42)
        const cpx = (ssp.x + tsp.x) / 2 - (dy / len) * bend
        const cpy = (ssp.y + tsp.y) / 2 + (dx / len) * bend

        const isPrismLight = palette.pattern === 'prism' && !palette.dark
        let opacity = isFocusEdge ? 0.82 : (e.kind === 'cluster' ? (palette.dark ? 0.34 : (isPrismLight ? 0.36 : 0.28)) : (e.kind === 'keyword' ? (palette.dark ? 0.22 : (isPrismLight ? 0.25 : 0.18)) : (isPrismLight ? 0.17 : 0.12)))
        let width = isFocusEdge ? 1.85 : (e.kind === 'keyword' ? 1.05 : 0.85)

        ctx.beginPath()
        ctx.moveTo(ssp.x, ssp.y)
        ctx.quadraticCurveTo(cpx, cpy, tsp.x, tsp.y)
        ctx.strokeStyle = extMemHexToRgba(isFocusEdge ? palette.focus : palette.line, opacity)
        ctx.lineWidth = width
        ctx.stroke()

        drawnEdges.push({ edge: e, sx: ssp.x, sy: ssp.y, tx: tsp.x, ty: tsp.y, cx: cpx, cy: cpy, isFocusEdge })
      }
      ctx.restore()

      // Flowing particles along active/highlighted edges (paused when zoom > 1.32 or paused)
      if (motionEnabled || hasFocus) {
        ctx.save()
        for (const de of drawnEdges) {
          if (de.edge.kind === 'bridge' && !de.isFocusEdge) continue
          const count = de.isFocusEdge ? 3 : (de.edge.kind === 'keyword' ? 2 : 1)
          if (!st.particleOffsets.has(de.edge.id)) {
            st.particleOffsets.set(de.edge.id, extMemHashUnit(de.edge.id, 91))
          }
          const baseOff = st.particleOffsets.get(de.edge.id)
          for (let i = 0; i < count; i += 1) {
            const t = ((clock * 0.12 + baseOff + i / count) % 1 + 1) % 1
            const mt = 1 - t
            const px = mt * mt * de.sx + 2 * mt * t * de.cx + t * t * de.tx
            const py = mt * mt * de.sy + 2 * mt * t * de.cy + t * t * de.ty
            ctx.beginPath()
            ctx.arc(px, py, de.isFocusEdge ? 2.1 : 1.35, 0, Math.PI * 2)
            ctx.fillStyle = extMemHexToRgba(de.isFocusEdge ? palette.focus : palette.line, de.isFocusEdge ? 0.86 : 0.38)
            ctx.fill()
          }
        }
        ctx.restore()
      }

      // Keyword badge at curve midpoint when hovering/selecting cross-cluster keyword link
      if (hasFocus) {
        ctx.save()
        ctx.font = '500 9.5px -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        for (const de of drawnEdges) {
          if (!de.isFocusEdge || !de.edge.label) continue
          const mx = 0.25 * de.sx + 0.5 * de.cx + 0.25 * de.tx
          const my = 0.25 * de.sy + 0.5 * de.cy + 0.25 * de.ty
          const kw = de.edge.label
          const tw = ctx.measureText(kw).width + 10
          ctx.fillStyle = extMemColorToRgba(palette.surface, 0.90)
          ctx.strokeStyle = extMemColorToRgba(palette.focus, 0.52)
          ctx.lineWidth = 0.8
          ctx.beginPath()
          if (ctx.roundRect) ctx.roundRect(mx - tw / 2, my - 8, tw, 16, 8)
          else ctx.rect(mx - tw / 2, my - 8, tw, 16)
          ctx.fill()
          ctx.stroke()
          ctx.fillStyle = palette.focus
          ctx.fillText(kw, mx, my + 0.5)
        }
        ctx.restore()
      }
    }

    // 5. Nodes
    st.drawnNodes = []
    st.labelGrid.clear()
    const labelCandidates = []
    const margin = 36

    ctx.save()
    for (const n of graph.nodes) {
      if (!n.visible) continue
      const sp = nodePos.get(n.id)
      if (!sp) continue
      if (sp.x < -margin || sp.x > w + margin || sp.y < -margin || sp.y > hPx + margin) continue

      const isSelected = n.id === selectedId
      const isHovered = n.id === hoverId
      const isFocused = !hasFocus || focusNeighbors.has(n.id)
      const isMuted = n.dimmed || !isFocused
      const sr = extMemClamp(n.r * Math.pow(scale, 0.72), 2.8, 15) + (isSelected ? 1.8 : (isHovered ? 1.2 : 0))
      const nodeColor = n.isSuperseded ? palette.superseded : (palette.nodes[n.cat] || n.color)

      const drawInfo = {
        node: n,
        sx: sp.x,
        sy: sp.y,
        sr,
        color: nodeColor,
        isSelected,
        isHovered,
        isMuted,
        hasFocus,
      }
      st.drawnNodes.push(drawInfo)

      if (isMuted) {
        ctx.globalAlpha = 0.20
        ctx.beginPath()
        ctx.arc(sp.x, sp.y, Math.max(2.2, sr * 0.65), 0, Math.PI * 2)
        ctx.fillStyle = palette.line
        ctx.fill()
        ctx.globalAlpha = 1
        continue
      }

      // Soft outer halo for prominent/active stars (soft radial bloom for prism theme)
      const pulse = 0.5 + 0.5 * Math.sin(clock * 2.1 + (extMemHash32(n.id) % 31) * 0.4)
      if (palette.pattern === 'prism') {
        const bloomR = isSelected ? sr * 2.8 : (isHovered ? sr * 2.5 : (n.isHub || n.pinned ? sr * 2.5 : sr * 2.2))
        const bloomA = isSelected
          ? (palette.dark ? 0.36 : 0.26)
          : (isHovered
              ? (palette.dark ? 0.30 : 0.22)
              : (n.isHub || n.pinned
                  ? (palette.dark ? 0.26 + pulse * 0.06 : 0.19 + pulse * 0.04)
                  : (palette.dark ? 0.16 : 0.13)))
        const bloomGrad = ctx.createRadialGradient(sp.x, sp.y, sr * 0.35, sp.x, sp.y, bloomR)
        bloomGrad.addColorStop(0, extMemHexToRgba(nodeColor, bloomA))
        bloomGrad.addColorStop(1, extMemHexToRgba(nodeColor, 0))
        ctx.beginPath()
        ctx.arc(sp.x, sp.y, bloomR, 0, Math.PI * 2)
        ctx.fillStyle = bloomGrad
        ctx.fill()
      } else {
        const haloR = isSelected ? sr + 8 : (isHovered ? sr + 6 : (n.isHub ? sr + 4 + pulse * 1.6 : (n.pinned ? sr + 2.5 : 0)))
        if (haloR > 0) {
          ctx.beginPath()
          ctx.arc(sp.x, sp.y, haloR, 0, Math.PI * 2)
          ctx.fillStyle = extMemHexToRgba(nodeColor, isSelected ? 0.22 : (isHovered ? 0.18 : (0.07 + pulse * 0.04)))
          ctx.fill()
        }
      }

      // Core disk
      ctx.globalAlpha = n.isSuperseded ? 0.58 : (0.62 + (n.vitality / 100) * 0.38)
      ctx.beginPath()
      ctx.arc(sp.x, sp.y, sr, 0, Math.PI * 2)
      ctx.fillStyle = nodeColor
      ctx.fill()

      // Crisp border against background surface (prevents edge line bleed)
      ctx.globalAlpha = 1
      ctx.lineWidth = isSelected ? 2 : (isHovered || n.isHub ? 1.5 : 1)
      ctx.strokeStyle = isSelected ? (palette.dark ? '#ffffff' : palette.label) : (isHovered || n.isHub ? nodeColor : extMemColorToRgba(palette.surface, 0.96))
      ctx.stroke()

      if (n.pinned && !n.isSuperseded) {
        ctx.beginPath()
        ctx.arc(sp.x, sp.y, sr + 3.2, 0, Math.PI * 2)
        ctx.strokeStyle = palette.pinnedRing
        ctx.lineWidth = 1.15
        ctx.stroke()
      }
      if (n.isSuperseded) {
        ctx.save()
        ctx.setLineDash([2, 2])
        ctx.beginPath()
        ctx.arc(sp.x, sp.y, sr + 2.6, 0, Math.PI * 2)
        ctx.strokeStyle = palette.superseded
        ctx.lineWidth = 0.9
        ctx.stroke()
        ctx.restore()
      }

      const prominent = n.isHub || n.pinned || n.degree >= 2 || scale >= 1.1
      if (isHovered || isSelected || (!hasFocus && scale > 0.34 && prominent) || (hasFocus && focusNeighbors.has(n.id))) {
        labelCandidates.push(drawInfo)
      }
    }

    // 6. Priority-sorted non-overlapping Labels (checks label-label & label-node collisions, auto-flips near right edge)
    labelCandidates.sort((a, b) => {
      const pa = (a.isHovered ? 8 : 0) + (a.isSelected ? 4 : 0) + (a.node.isHub ? 2 : 0) + (a.node.pinned ? 1 : 0)
      const pb = (b.isHovered ? 8 : 0) + (b.isSelected ? 4 : 0) + (b.node.isHub ? 2 : 0) + (b.node.pinned ? 1 : 0)
      return pb - pa || b.node.labelScore - a.node.labelScore || a.node.id.localeCompare(b.node.id)
    })

    const drawerLeftEdge = hasSelectionDrawer && w >= 520 ? (w - 252) : w
    const fontSize = Math.round(extMemClamp(11 * Math.pow(scale, 0.28), 10.5, 13.5))
    const metaFs = Math.max(9, fontSize - 2)

    const hitsOtherNode = (box, selfId) => {
      for (const other of st.drawnNodes) {
        if (other.node.id === selfId || other.isMuted) continue
        const rPad = other.sr + 3
        if (other.sx + rPad >= box.x1 && other.sx - rPad <= box.x2 && other.sy + rPad >= box.y1 && other.sy - rPad <= box.y2) {
          return true
        }
      }
      return false
    }

    for (const dn of labelCandidates) {
      const n = dn.node
      const force = dn.isHovered || dn.isSelected
      const font = `${(dn.isSelected || dn.isHovered || n.isHub) ? 600 : 500} ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif`
      ctx.font = font
      const label = n.shortLabel
      const widthKey = `${font}|${label}`
      let textW = st.widthCache.get(widthKey)
      if (textW == null) {
        textW = ctx.measureText(label).width
        if (st.widthCache.size > 2000) st.widthCache.clear()
        st.widthCache.set(widthKey, textW)
      }
      const hasMeta = dn.isHovered || dn.isSelected
      const metaText = hasMeta
        ? `${n.pinned ? '常驻' : `活力 ${n.vitality}%`} · ${n.degree} 关联`
        : ''
      let boxW = textW
      if (hasMeta) {
        ctx.font = `${metaFs}px ui-monospace, Consolas, monospace`
        boxW = Math.max(boxW, ctx.measureText(metaText).width)
      }
      const gap = extMemClamp(7 * scale, 5, 10)
      const rightX = dn.sx + dn.sr + gap
      const leftX = dn.sx - dn.sr - gap
      const flipLeft = rightX + boxW + 10 > drawerLeftEdge && leftX - boxW >= 8
      const x1 = flipLeft ? (leftX - boxW - 4) : (rightX - 4)
      const x2 = flipLeft ? (leftX + 4) : (rightX + boxW + 6)
      const box = {
        x1,
        y1: dn.sy - (fontSize + 4) / 2 - 2,
        x2,
        y2: hasMeta ? (dn.sy + fontSize / 2 + metaFs + 6) : (dn.sy + (fontSize + 4) / 2 + 2),
      }
      const inBounds = box.x1 >= 6 && box.x2 <= drawerLeftEdge - 8 && box.y1 >= 54 && box.y2 <= hPx - 50
      if (!force && (!inBounds || labelIntersects(box) || hitsOtherNode(box, n.id))) continue

      insertLabelGrid(box)

      // Readable soft pill/halo behind label
      if (dn.isHovered || dn.isSelected) {
        ctx.fillStyle = extMemColorToRgba(palette.surface, 0.92)
        ctx.beginPath()
        if (ctx.roundRect) ctx.roundRect(box.x1, box.y1, box.x2 - box.x1, box.y2 - box.y1, 5)
        else ctx.rect(box.x1, box.y1, box.x2 - box.x1, box.y2 - box.y1)
        ctx.fill()
      }

      const drawX = flipLeft ? leftX : rightX
      ctx.font = font
      ctx.textAlign = flipLeft ? 'right' : 'left'
      ctx.textBaseline = 'middle'
      ctx.lineJoin = 'round'
      ctx.lineWidth = 3.6
      ctx.strokeStyle = extMemColorToRgba(palette.surface, 0.92)
      ctx.strokeText(label, drawX, dn.sy)
      ctx.fillStyle = (dn.isHovered || dn.isSelected || n.isHub) ? palette.label : extMemColorToRgba(palette.label, 0.92)
      ctx.fillText(label, drawX, dn.sy)

      if (hasMeta) {
        ctx.font = `${metaFs}px ui-monospace, Consolas, monospace`
        ctx.textBaseline = 'top'
        ctx.fillStyle = palette.labelMeta
        ctx.fillText(metaText, drawX, dn.sy + fontSize / 2 + 3)
      }
    }
    ctx.restore()
  }

  const hitTest = (sx, sy) => {
    let best = ''
    let bestD = Infinity
    for (let i = st.drawnNodes.length - 1; i >= 0; i -= 1) {
      const dn = st.drawnNodes[i]
      if (dn.isMuted) continue
      const d = Math.hypot(sx - dn.sx, sy - dn.sy)
      if (d <= dn.sr + 9 && d < bestD) {
        bestD = d
        best = dn.node.id
      }
    }
    return best
  }

  const zoomAt = (sx, sy, factor) => {
    const before = screenToWorld(sx, sy)
    st.viewport.scale = extMemClamp(st.viewport.scale * factor, 0.35, 3.6)
    const after = screenToWorld(sx, sy)
    st.viewport.ox += after.x - before.x
    st.viewport.oy += after.y - before.y
    return st.viewport.scale
  }

  return {
    state: st,
    draw,
    hitTest,
    fitViewport,
    screenToWorld,
    worldToScreen,
    zoomAt,
    setFixedNodePos: (id, wx, wy) => st.fixedOffsets.set(id, { wx, wy }),
    clearFixedNodes: () => st.fixedOffsets.clear(),
  }
}
