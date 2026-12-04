/**
 * Interactive 3D orbital projection engine for the external-memory Starfield atlas.
 */
import {
  EXTMEM_PALETTE_3D_SPACE,
  EXTMEM_GOLDEN_ANGLE,
  extMemClamp,
  extMemLerp,
  extMemHashUnit,
  extMemHexToRgba,
} from './extmem-starfield-shared.js'


/* ============================================================================
 * Zero-Dependency Deep-Space 3D Starfield Canvas Renderer
 * ============================================================================ */

export function extMemCreate3DEngine() {
  const st = {
    cam: { yaw: 0.36, pitch: 0.20, dist: 560, tx: 0, ty: 0, tz: 0, offX: 0, offY: 0 },
    home: { yaw: 0.36, pitch: 0.20, dist: 560, tx: 0, ty: 0, tz: 0, offX: 0, offY: 0 },
    flight: null,
    sprites: null,
    bgStars: null,
    projected: [],
    projById: new Map(),
    communityAngles: [],
    communityPositions: [],
    labelPool: [],
  }

  const buildSprites = () => {
    if (st.sprites || typeof document === 'undefined') return
    const mk = (size, drawFn) => {
      const c = document.createElement('canvas')
      c.width = size
      c.height = size
      const g = c.getContext('2d')
      if (g) drawFn(g, size)
      return c
    }
    const glow = mk(64, (g, s) => {
      const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
      grad.addColorStop(0, 'rgba(255,255,255,1)')
      grad.addColorStop(0.18, 'rgba(255,255,255,0.75)')
      grad.addColorStop(0.45, 'rgba(255,255,255,0.22)')
      grad.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = grad
      g.fillRect(0, 0, s, s)
    })
    const mist = mk(64, (g, s) => {
      const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
      grad.addColorStop(0, 'rgba(255,255,255,0.34)')
      grad.addColorStop(0.5, 'rgba(255,255,255,0.12)')
      grad.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = grad
      g.fillRect(0, 0, s, s)
    })
    const spike = mk(96, (g, s) => {
      const h = s / 2
      g.translate(h, h)
      const drawRay = angle => {
        g.save()
        g.rotate(angle)
        const gr = g.createLinearGradient(-h, 0, h, 0)
        gr.addColorStop(0, 'rgba(255,255,255,0)')
        gr.addColorStop(0.35, 'rgba(255,255,255,0.22)')
        gr.addColorStop(0.5, 'rgba(255,255,255,0.95)')
        gr.addColorStop(0.65, 'rgba(255,255,255,0.22)')
        gr.addColorStop(1, 'rgba(255,255,255,0)')
        g.fillStyle = gr
        g.beginPath()
        g.moveTo(-h, 0)
        g.quadraticCurveTo(0, -1.6, h, 0)
        g.quadraticCurveTo(0, 1.6, -h, 0)
        g.fill()
        g.restore()
      }
      drawRay(0)
      drawRay(Math.PI / 2)
    })
    st.sprites = { glow, mist, spike }
  }

  const ensureBgStars = () => {
    if (st.bgStars) return st.bgStars
    const stars = []
    const colors = ['#ffffff', '#eef4ff', '#dde8fb', '#cfdcf2']
    const count = 240
    for (let i = 0; i < count; i += 1) {
      const ang = i * EXTMEM_GOLDEN_ANGLE
      const hVal = 1 - (2 * (i + 0.5)) / count
      const seed = (i * 0.61803398875) % 1
      const rad = 1100 + (i % 23) * 85
      const circ = Math.sqrt(Math.max(0, 1 - hVal * hVal))
      stars.push({
        x: Math.cos(ang) * circ * rad,
        y: hVal * rad,
        z: Math.sin(ang) * circ * rad,
        size: 0.9 + seed * 1.5,
        alpha: 0.24 + seed * 0.38,
        color: colors[i % colors.length],
        isWisp: false,
      })
    }
    st.bgStars = stars
    return stars
  }

  const computeHome = (graph, w, h) => {
    if (!graph || !graph.nodes.length) {
      st.home = { yaw: 0.36, pitch: 0.20, dist: 520, tx: 0, ty: 0, tz: 0, offX: 0, offY: 0 }
      return st.home
    }
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    let minZ = Infinity
    let maxZ = -Infinity
    for (const n of graph.nodes) {
      minX = Math.min(minX, n.homeX)
      maxX = Math.max(maxX, n.homeX)
      minY = Math.min(minY, n.homeY)
      maxY = Math.max(maxY, n.homeY)
      minZ = Math.min(minZ, n.homeZ)
      maxZ = Math.max(maxZ, n.homeZ)
    }
    const tx = (minX + maxX) / 2
    const ty = (minY + maxY) / 2
    const tz = (minZ + maxZ) / 2
    let radius = 80
    for (const gal of graph.galaxyCommunities) {
      const d = Math.hypot(gal.x - tx, gal.y - ty, gal.z - tz) + gal.radius
      if (d > radius) radius = d
    }
    const aspect = Math.max(0.6, w / Math.max(200, h))
    const fov = (46 * Math.PI) / 180
    const halfTan = Math.min(Math.tan(fov / 2), Math.tan(fov / 2) * aspect)
    const dist = extMemClamp((radius / Math.max(0.25, halfTan)) * 1.12, 260, 2200)
    st.home = { yaw: 0.36, pitch: 0.20, dist, tx, ty, tz, offX: 0, offY: 0 }
    return st.home
  }

  const snapHome = (graph, w, h) => {
    const hm = computeHome(graph, w, h)
    st.cam = { ...hm }
    st.flight = null
  }

  const flyToNode = (graph, nodeId, w, h, hasDrawer) => {
    const n = graph && graph.nodeById.get(nodeId)
    if (!n) return
    const hm = computeHome(graph, w, h)
    const targetDist = Math.max(150, Math.min(hm.dist * 0.52, 290))
    const offX = hasDrawer ? (w < 520 ? 0 : Math.min(126, w * 0.21)) : 0
    const offY = hasDrawer && w < 520 ? -Math.min(76, h * 0.14) : 0
    st.flight = {
      from: { ...st.cam },
      to: { yaw: st.cam.yaw, pitch: st.cam.pitch, dist: targetDist, tx: n.x3, ty: n.y3, tz: n.z3, offX, offY },
      start: typeof performance !== 'undefined' ? performance.now() : Date.now(),
      duration: 700,
    }
  }

  const flyHome = (graph, w, h) => {
    const hm = computeHome(graph, w, h)
    st.flight = {
      from: { ...st.cam },
      to: { yaw: st.cam.yaw, pitch: hm.pitch, dist: hm.dist, tx: hm.tx, ty: hm.ty, tz: hm.tz, offX: 0, offY: 0 },
      start: typeof performance !== 'undefined' ? performance.now() : Date.now(),
      duration: 720,
    }
  }

  const rotateAroundAxis = (px, py, pz, cx, cy, cz, ax, ay, az, angle) => {
    if (!angle) return { x: px, y: py, z: pz }
    const rx = px - cx
    const ry = py - cy
    const rz = pz - cz
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    const dot = ax * rx + ay * ry + az * rz
    return {
      x: cx + rx * c + (ay * rz - az * ry) * s + ax * dot * (1 - c),
      y: cy + ry * c + (az * rx - ax * rz) * s + ay * dot * (1 - c),
      z: cz + rz * c + (ax * ry - ay * rx) * s + az * dot * (1 - c),
    }
  }

  const drawFrame = (canvas, labelLayerEl, graph, opts) => {
    if (!canvas || !graph) return
    buildSprites()
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const w = canvas.clientWidth || 680
    const hPx = canvas.clientHeight || 480
    const dpr = Math.max(1, Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1))
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(hPx * dpr)) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(hPx * dpr)
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, hPx)

    const {
      selectedId = '',
      hoverId = '',
      focusNeighbors = new Set(),
      showAllRelations = false,
      showLines = true,
      motionEnabled = true,
      dt = 0.016,
      pulseClock = 0,
      labelZhFn = zh => zh,
    } = opts || {}

    const focusId = hoverId || selectedId
    const hasFocus = Boolean(focusId)
    const focusNode = focusId ? graph.nodeById.get(focusId) : null
    const heldCommunity = focusNode ? focusNode.communityIndex : -1

    // Advance camera flight
    if (st.flight) {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
      const rawT = extMemClamp((now - st.flight.start) / st.flight.duration, 0, 1)
      const eased = rawT < 0.5 ? 16 * (rawT ** 5) : 1 - ((-2 * rawT + 2) ** 5) / 2
      for (const k of ['yaw', 'pitch', 'dist', 'tx', 'ty', 'tz', 'offX', 'offY']) {
        st.cam[k] = extMemLerp(st.flight.from[k], st.flight.to[k], eased)
      }
      if (rawT >= 1) st.flight = null
    }

    // Advance per-galaxy orbital rotation (holds focused/hovered galaxy still while siblings spin)
    const gals = graph.galaxyCommunities || []
    while (st.communityAngles.length < gals.length) st.communityAngles.push(0)
    if (motionEnabled) {
      for (let gi = 0; gi < gals.length; gi += 1) {
        if (gi === heldCommunity) continue
        const spinSpeed = 0.048 + 0.016 / (1 + gals[gi].radius / 180)
        st.communityAngles[gi] += dt * spinSpeed
      }
      if (!hasFocus && !opts?.isDragging) {
        st.cam.yaw += dt * 0.032
      }
    }

    // Build camera projection matrix
    const cam = st.cam
    const cosY = Math.cos(cam.yaw)
    const sinY = Math.sin(cam.yaw)
    const cosP = Math.cos(cam.pitch)
    const sinP = Math.sin(cam.pitch)
    const fovLen = (hPx * 0.5) / Math.tan((23 * Math.PI) / 180)

    const project = (wx, wy, wz) => {
      const dx = wx - cam.tx
      const dy = wy - cam.ty
      const dz = wz - cam.tz
      const rx = dx * cosY - dz * sinY
      const rz1 = dx * sinY + dz * cosY
      const ry = dy * cosP - rz1 * sinP
      const rz2 = dy * sinP + rz1 * cosP
      const zCam = cam.dist + rz2
      if (zCam <= 18) return null
      const scale = fovLen / zCam
      return {
        sx: w / 2 - cam.offX + rx * scale,
        sy: hPx / 2 - cam.offY - ry * scale,
        scale,
        depth: zCam,
      }
    }

    // 1. Background Distant Starfield (strictly razor-sharp cool star pinpoints for deep-space clarity)
    const bgStars = ensureBgStars()
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const s of bgStars) {
      const p = project(s.x + cam.tx * 0.15, s.y + cam.ty * 0.15, s.z + cam.tz * 0.15)
      if (!p || p.sx < -40 || p.sx > w + 40 || p.sy < -40 || p.sy > hPx + 40) continue
      const r = extMemClamp(s.size * 0.50, 0.45, 1.05)
      ctx.globalAlpha = s.alpha * 0.58
      ctx.fillStyle = s.color
      ctx.beginPath()
      ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()

    // 2. Galaxy Star Dust (fine starlight silver-white pinpoints, zero cloudy haze circles)
    const dustOp = hasFocus ? 0.40 : 1.0
    const zoomFade = extMemClamp((cam.dist - 190) / 260, 0.08, 1)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const mote of graph.galaxyDust || []) {
      const gal = gals[mote.community]
      if (!gal) continue
      const ang = st.communityAngles[mote.community] || 0
      const f = gal.frame
      const pos = rotateAroundAxis(mote.bx, mote.by, mote.bz, gal.x, gal.y, gal.z, f[6], f[7], f[8], ang)
      const p = project(pos.x, pos.y, pos.z)
      if (!p || p.sx < -48 || p.sx > w + 48 || p.sy < -48 || p.sy > hPx + 48) continue
      const fade = 1 - extMemClamp((p.depth / cam.dist - 1.35) / 2.2, 0, 0.85)
      if (fade <= 0.02) continue
      const microR = extMemClamp(0.45 + (mote.size - 0.70) * 0.38, 0.45, 0.95)
      ctx.globalAlpha = mote.alpha * dustOp * fade * zoomFade * 0.28
      ctx.fillStyle = `rgb(${mote.rgb})`
      ctx.beginPath()
      ctx.arc(p.sx, p.sy, microR, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()

    // 3. Cross-Galaxy Cosmic Filaments & Silver Star Streams
    if (showLines && !showAllRelations) {
      ctx.save()
      const streamOp = hasFocus ? 0.12 : 0.30
      ctx.lineWidth = 1.0
      for (const stream of graph.galaxyStreams || []) {
        const pts = stream.pts
        for (let i = 0; i < pts.length - 1; i += 1) {
          const pa = project(pts[i].x, pts[i].y, pts[i].z)
          const pb = project(pts[i + 1].x, pts[i + 1].y, pts[i + 1].z)
          if (!pa || !pb) continue
          const arcFade = 0.3 + 0.7 * Math.sin(Math.PI * ((pts[i].t + pts[i + 1].t) * 0.5))
          ctx.strokeStyle = `rgba(218, 230, 248, ${(streamOp * arcFade).toFixed(3)})`
          ctx.beginPath()
          ctx.moveTo(pa.sx, pa.sy)
          ctx.lineTo(pb.sx, pb.sy)
          ctx.stroke()
        }
        ctx.globalCompositeOperation = 'lighter'
        for (const m of stream.streamMotes) {
          const pm = project(m.x, m.y, m.z)
          if (!pm) continue
          const mFade = Math.sin(Math.PI * m.t)
          const microStreamR = extMemClamp(0.45 + m.size * 0.20, 0.45, 0.92)
          ctx.globalAlpha = (hasFocus ? 0.06 : 0.16) * mFade * zoomFade
          ctx.fillStyle = m.t > 0.35 && m.t < 0.65 ? '#eef4ff' : '#d6e4fa'
          ctx.beginPath()
          ctx.arc(pm.sx, pm.sy, microStreamR, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.globalCompositeOperation = 'source-over'
      }
      ctx.restore()
    }

    // 4. Update Live 3D Node Positions (galaxy rotation + subtle local drift) & Project
    const projected = []
    const projById = new Map()
    for (const n of graph.nodes) {
      if (!n.visible) continue
      const gal = gals[n.communityIndex]
      const ang = gal ? (st.communityAngles[n.communityIndex] || 0) : 0
      let wx = n.homeX
      let wy = n.homeY
      let wz = n.homeZ
      if (gal && ang) {
        const f = gal.frame
        const rot = rotateAroundAxis(n.homeX, n.homeY, n.homeZ, gal.x, gal.y, gal.z, f[6], f[7], f[8], ang)
        wx = rot.x
        wy = rot.y
        wz = rot.z
      }
      n.x3 = wx
      n.y3 = wy
      n.z3 = wz
      const p = project(wx, wy, wz)
      if (!p) continue
      const sr = extMemClamp(n.r * p.scale * 1.15, 2.6, 20)
      const entry = { node: n, ...p, sr }
      projected.push(entry)
      projById.set(n.id, entry)
    }

    // 5. Progressive Star Links (overview backbone vs All Relations vs Focus Highlight)
    if (showLines) {
      ctx.save()
      for (const e of graph.edges) {
        const pa = projById.get(e.a)
        const pb = projById.get(e.b)
        if (!pa || !pb) continue
        const isFocusEdge = hasFocus && (e.a === focusId || e.b === focusId)
        if (hasFocus && !isFocusEdge) continue
        if (!hasFocus && !showAllRelations && e.kind === 'bridge') continue

        ctx.beginPath()
        ctx.moveTo(pa.sx, pa.sy)
        const midX = (pa.sx + pb.sx) / 2
        const midY = (pa.sy + pb.sy) / 2 - 14
        ctx.quadraticCurveTo(midX, midY, pb.sx, pb.sy)
        if (isFocusEdge) {
          const farTop = Math.min(pa.sy, pb.sy) < 76
          const farOther = Math.max(pa.sy, pb.sy) > hPx - 36 || Math.min(pa.sx, pb.sx) < 12 || Math.max(pa.sx, pb.sx) > w - 12
          const grad = ctx.createLinearGradient(pa.sx, pa.sy, pb.sx, pb.sy)
          const endAlpha = farTop ? 0.04 : (farOther ? 0.12 : 0.68)
          const aFocus = e.a === focusId
          if (aFocus) {
            grad.addColorStop(0, 'rgba(244, 248, 255, 0.78)')
            if (farTop) grad.addColorStop(0.55, 'rgba(244, 248, 255, 0.20)')
            grad.addColorStop(1, `rgba(244, 248, 255, ${endAlpha.toFixed(2)})`)
          } else {
            grad.addColorStop(0, `rgba(244, 248, 255, ${endAlpha.toFixed(2)})`)
            if (farTop) grad.addColorStop(0.45, 'rgba(244, 248, 255, 0.20)')
            grad.addColorStop(1, 'rgba(244, 248, 255, 0.78)')
          }
          ctx.strokeStyle = grad
          ctx.lineWidth = 1.25
        } else if (showAllRelations) {
          ctx.strokeStyle = e.kind === 'cluster' ? 'rgba(214, 226, 246, 0.20)' : 'rgba(214, 226, 246, 0.12)'
          ctx.lineWidth = 0.85
        } else {
          ctx.strokeStyle = 'rgba(214, 226, 246, 0.12)'
          ctx.lineWidth = 0.75
        }
        ctx.stroke()
      }
      ctx.restore()
    }

    // 6. Depth-Sorted Star Nodes with Restrained Starlight Corona & Crisp 4-Point Spikes
    projected.sort((a, b) => b.depth - a.depth)
    st.projected = projected
    st.projById = projById

    ctx.save()
    for (const p of projected) {
      const n = p.node
      const isSel = n.id === selectedId
      const isHov = n.id === hoverId
      const isNeighbor = !hasFocus || focusNeighbors.has(n.id)
      const dimmed = n.dimmed || !isNeighbor
      const baseColor = n.isSuperseded ? EXTMEM_PALETTE_3D_SPACE.superseded : (EXTMEM_PALETTE_3D_SPACE.nodes[n.cat] || n.spaceColor)

      const alpha = dimmed ? 0.14 : (n.isSuperseded ? 0.36 : 1)
      const sr = isSel ? p.sr * 1.35 : (isHov ? p.sr * 1.18 : p.sr)

      // Crisp category-tinted starlight corona (clear deep-space clarity, vivid category hue without whiteout)
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      if (!dimmed) {
        const coronaR = sr * (isSel || isHov ? 2.8 : (n.isHub ? 2.4 : 1.85))
        const cGrad = ctx.createRadialGradient(p.sx, p.sy, 0, p.sx, p.sy, coronaR)
        cGrad.addColorStop(0, extMemHexToRgba(baseColor, (isSel || isHov) ? 0.56 : 0.40))
        cGrad.addColorStop(0.38, extMemHexToRgba(baseColor, (isSel || isHov) ? 0.24 : 0.16))
        cGrad.addColorStop(1, extMemHexToRgba(baseColor, 0))
        ctx.globalAlpha = 1
        ctx.fillStyle = cGrad
        ctx.beginPath()
        ctx.arc(p.sx, p.sy, coronaR, 0, Math.PI * 2)
        ctx.fill()

        if (st.sprites) {
          const pinGlowR = sr * (isSel || isHov ? 1.54 : (n.isHub ? 1.32 : 0.94))
          ctx.globalAlpha = (isSel || isHov) ? 0.18 : (n.isHub ? 0.12 : 0.10)
          ctx.drawImage(st.sprites.glow, p.sx - pinGlowR, p.sy - pinGlowR, pinGlowR * 2, pinGlowR * 2)
        }

        // Crisp 4-point diffraction spikes tinted with category hue
        if ((n.isHub || isSel || isHov || n.pinned) && !n.isSuperseded) {
          const armLen = sr * (isSel || isHov ? 3.5 : (n.isHub ? 2.9 : 2.0))
          const armThick = isSel || isHov ? 1.35 : 0.95
          const spAlpha = (isSel || isHov ? 0.88 : (n.isHub ? 0.65 : 0.34)) * (0.9 + 0.1 * Math.sin(pulseClock * 1.5 + n.idx))
          ctx.save()
          ctx.translate(p.sx, p.sy)
          ctx.globalAlpha = spAlpha
          for (let ray = 0; ray < 2; ray += 1) {
            if (ray === 1) ctx.rotate(Math.PI / 2)
            const rGrad = ctx.createLinearGradient(-armLen, 0, armLen, 0)
            rGrad.addColorStop(0, extMemHexToRgba(baseColor, 0))
            rGrad.addColorStop(0.32, extMemHexToRgba(baseColor, 0.60))
            rGrad.addColorStop(0.5, 'rgba(255,255,255,0.92)')
            rGrad.addColorStop(0.68, extMemHexToRgba(baseColor, 0.60))
            rGrad.addColorStop(1, extMemHexToRgba(baseColor, 0))
            ctx.fillStyle = rGrad
            ctx.beginPath()
            ctx.moveTo(-armLen, 0)
            ctx.quadraticCurveTo(0, -armThick, armLen, 0)
            ctx.quadraticCurveTo(0, armThick, -armLen, 0)
            ctx.fill()
          }
          ctx.restore()
        }

        // Expanding subtle pulsar ring for high-importance / pinned hubs
        if (n.pulsar >= 0.8 && (n.isHub || isSel) && !n.isSuperseded) {
          const ringPhase = (pulseClock * 0.26 + extMemHashUnit(n.id, 3)) % 1
          const ringR = sr * (1.2 + ringPhase * 2.6)
          ctx.globalAlpha = (1 - ringPhase) * 0.26
          ctx.strokeStyle = baseColor
          ctx.lineWidth = 1.0
          ctx.beginPath()
          ctx.arc(p.sx, p.sy, ringR, 0, Math.PI * 2)
          ctx.stroke()
        }
      }
      ctx.restore()

      // Crystal-clear incandescent star core preserving rich category hue around pinpoint hot center
      ctx.save()
      ctx.globalAlpha = alpha
      const coreR = Math.max(1.85, sr * 0.80)
      const coreGrad = ctx.createRadialGradient(p.sx, p.sy, 0, p.sx, p.sy, coreR)
      if (isSel) {
        coreGrad.addColorStop(0, '#ffffff')
        coreGrad.addColorStop(0.30, extMemHexToRgba(baseColor, 0.96))
        coreGrad.addColorStop(0.68, baseColor)
        coreGrad.addColorStop(1, baseColor)
      } else {
        coreGrad.addColorStop(0, '#ffffff')
        coreGrad.addColorStop(0.24, extMemHexToRgba(baseColor, 0.94))
        coreGrad.addColorStop(0.55, baseColor)
        coreGrad.addColorStop(1, baseColor)
      }
      ctx.fillStyle = coreGrad
      ctx.beginPath()
      ctx.arc(p.sx, p.sy, coreR, 0, Math.PI * 2)
      ctx.fill()

      if (n.pinned && !n.isSuperseded && !dimmed) {
        ctx.strokeStyle = 'rgba(245, 198, 102, 0.85)'
        ctx.lineWidth = 1.0
        ctx.beginPath()
        ctx.arc(p.sx, p.sy, sr + 2.4, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.restore()
    }
    ctx.restore()

    // 7. DOM Frosted Capsule Space Labels (pooled, 0 React re-renders, AABB overlap culling)
    if (labelLayerEl && typeof document !== 'undefined') {
      const focusSet = new Set()
      if (selectedId) focusSet.add(selectedId)
      if (hoverId) focusSet.add(hoverId)
      const candidates = []
      const seenIds = new Set()
      const pushCand = (p, role) => {
        if (!p || seenIds.has(p.node.id) || p.node.dimmed) return
        seenIds.add(p.node.id)
        candidates.push({ p, role })
      }
      if (hoverId) pushCand(projById.get(hoverId), 'focus')
      if (selectedId) pushCand(projById.get(selectedId), 'focus')
      if (hasFocus) {
        for (const nid of focusNeighbors) pushCand(projById.get(nid), focusSet.has(nid) ? 'focus' : 'neighbor')
      }
      const byImportance = projected
        .filter(p => !p.node.dimmed && (p.node.isHub || p.node.pinned))
        .sort((a, b) => ((b.node.isHub ? 100 : 0) + b.node.labelScore) - ((a.node.isHub ? 100 : 0) + a.node.labelScore))
      const maxCands = hasFocus ? 10 : 8
      for (const p of byImportance) {
        if (candidates.length >= maxCands) break
        pushCand(p, p.node.isHub ? 'hub' : '')
      }

      while (st.labelPool.length < 12) {
        const el = document.createElement('span')
        el.className = 'dnb-extmem-space-label'
        el.hidden = true
        labelLayerEl.appendChild(el)
        st.labelPool.push(el)
      }

      const placedBoxes = []
      let usedIdx = 0
      const drawerCutoff = (selectedId && w >= 520) ? (w - 252) : w

      for (const { p, role } of candidates) {
        if (usedIdx >= st.labelPool.length) break
        const force = role === 'focus'
        if (!force && (p.sx < 14 || p.sx > drawerCutoff - 14 || p.sy < 50 || p.sy > hPx - 44)) continue

        const label = p.node.shortLabel || labelZhFn('未命名', 'Untitled')
        const bw = Math.min(164, label.length * 11.5 + 28)
        const bh = 21
        const maxSafeY = (selectedId && w < 520) ? Math.max(70, Math.round(hPx * 0.50) - 32) : (hPx - 58)
        const sx = extMemClamp(p.sx, bw / 2 + 10, drawerCutoff - bw / 2 - 10)
        const sy = extMemClamp(p.sy + p.sr + 10, 56, maxSafeY)
        const box = { x: sx - bw / 2 - 4, y: sy - 3, w: bw + 8, h: bh + 6 }
        const overlaps = placedBoxes.some(o => box.x < o.x + o.w && box.x + box.w > o.x && box.y < o.y + o.h && box.y + box.h > o.y)
        if (!force && overlaps) continue

        placedBoxes.push(box)
        const el = st.labelPool[usedIdx]
        usedIdx += 1
        el.hidden = false
        el.dataset.cat = p.node.cat
        el.className = `dnb-extmem-space-label${role === 'focus' ? ' is-focus' : (role === 'hub' ? ' is-hub' : '')}`
        if (el.textContent !== label) el.textContent = label
        el.style.transform = `translate(${Math.round(sx)}px,${Math.round(sy)}px) translateX(-50%)`
      }
      for (let i = usedIdx; i < st.labelPool.length; i += 1) {
        st.labelPool[i].hidden = true
      }
    }
  }

  const hitTest = (lx, ly, radius = 10) => {
    let best = ''
    let bestD = Infinity
    let bestDepth = Infinity
    for (let i = st.projected.length - 1; i >= 0; i -= 1) {
      const p = st.projected[i]
      if (p.node.dimmed) continue
      const d = Math.hypot(p.sx - lx, p.sy - ly)
      const thr = Math.max(radius, p.sr + 6)
      if (d <= thr && (d < bestD - 2 || (Math.abs(d - bestD) <= 2 && p.depth < bestDepth))) {
        bestD = d
        bestDepth = p.depth
        best = p.node.id
      }
    }
    return best
  }

  const clearLabels = () => {
    for (const el of st.labelPool) el.hidden = true
  }

  return {
    state: st,
    snapHome,
    flyToNode,
    flyHome,
    drawFrame,
    hitTest,
    clearLabels,
    resetFlight: () => { st.flight = null },
  }
}
