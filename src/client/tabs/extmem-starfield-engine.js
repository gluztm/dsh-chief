/**
 * External-Memory Starfield Topology Builder & Facade.
 * Re-exports shared palettes/helpers plus 2D/3D engines for extmem-starfield.js.
 */
import {
  EXTMEM_CAT_ORDER,
  EXTMEM_CAT_META,
  EXTMEM_GOLDEN_ANGLE,
  extMemCatMeta,
  extMemClamp,
  extMemLerp,
  extMemHashUnit,
  extMemDateMs,
  extMemCompactLabel,
  extMemExtractTokens,
  extMemVitalityColor,
  extMemResolve2DPalette,
  extMemResolve3DPalette,
} from './extmem-starfield-shared.js'
import { extMemCreate2DRenderer } from './extmem-starfield-2d.js'
import { extMemCreate3DEngine } from './extmem-starfield-3d.js'

export function extMemBuildConstellation(items = [], searchQuery = '', timelineRatio = 1, activeCategoryFilter = 'all') {
  const list = Array.isArray(items) ? items.filter(Boolean) : []
  const cx = 380
  const cy = 224

  if (list.length === 0) {
    return {
      cx,
      cy,
      nodes: [],
      nodeById: new Map(),
      edges: [],
      clusters: [],
      galaxyDust: [],
      galaxyStreams: [],
      galaxyCommunities: [],
      totalCount: 0,
      visibleCount: 0,
      matchCount: 0,
    }
  }

  const ordered = list.map((it, origIdx) => ({
    item: it,
    origIdx,
    ts: extMemDateMs(it.date || it.lastActive || '') || (Date.now() - origIdx * 86400000),
  })).sort((a, b) => a.ts - b.ts)

  const visibleCount = Math.max(1, Math.min(ordered.length, Math.ceil(ordered.length * extMemClamp(timelineRatio, 0.05, 1))))
  const visibleIdSet = new Set(ordered.slice(0, visibleCount).map((entry, idx) => String(entry.item.id || `idx-${entry.origIdx}-${idx}`)))

  const q = String(searchQuery || '').trim().toLowerCase()
  const byCatBuckets = new Map()
  for (const cat of EXTMEM_CAT_ORDER) byCatBuckets.set(cat, [])

  const nodes = []
  const nodeById = new Map()
  const docFreq = new Map()

  list.forEach((it, idx) => {
    const id = String(it.id || `idx-${idx}`)
    const cat = EXTMEM_CAT_META[it.category] ? it.category : 'preference'
    const meta = extMemCatMeta(cat)
    const vitality = Number.isFinite(Number(it.vitality)) ? extMemClamp(Number(it.vitality), 0, 100) : 85
    const hits = Math.max(0, Number(it.hits) || 0)
    const isSuperseded = Boolean(it.supersededBy)
    const pinned = Boolean(it.pinned)
    const tokens = extMemExtractTokens(it)
    for (const tk of tokens) docFreq.set(tk, (docFreq.get(tk) || 0) + 1)

    const textLower = `${it.title || ''} ${it.text || it.preview || ''}`.toLowerCase()
    const matchesSearch = !q || textLower.includes(q) || meta.labelZh.includes(q) || meta.labelEn.toLowerCase().includes(q)
    const matchesCat = activeCategoryFilter === 'all' || cat === activeCategoryFilter
    const visible = timelineRatio >= 0.999 || visibleIdSet.has(id)
    const shortLabel = extMemCompactLabel(it.text || it.preview || '', it.title || '')

    const node = {
      id,
      idx,
      item: it,
      cat,
      color: isSuperseded ? '#64748b' : meta.color,
      lightColor: isSuperseded ? '#94a3b8' : meta.lightColor,
      spaceColor: isSuperseded ? '#64748b' : meta.spaceColor,
      glyph: meta.glyph,
      wx: 0,
      wy: 0,
      x: cx,
      y: cy,
      x3: 0,
      y3: 0,
      z3: 0,
      homeX: 0,
      homeY: 0,
      homeZ: 0,
      r: isSuperseded ? 3.2 : (pinned ? 6.6 : 4.2 + (vitality / 100) * 2.4),
      vitality,
      hits,
      pinned,
      isSuperseded,
      supersededBy: it.supersededBy ? String(it.supersededBy) : '',
      visible,
      matchesSearch,
      dimmed: !matchesSearch || !matchesCat,
      keywords: Array.isArray(it.keywords) ? it.keywords : [],
      tokens,
      shortLabel,
      degree: 0,
      isHub: false,
      pulsar: (!isSuperseded && (pinned || vitality >= 92)) ? (pinned ? 1 : 0.85) : 0,
      labelScore: (pinned ? 14 : 0) + hits * 1.8 + vitality * 0.08,
      clusterLeadScore: (pinned ? 40 : 0) + hits * 6 + vitality * 0.35 + (isSuperseded ? -35 : 0),
    }
    nodes.push(node)
    nodeById.set(id, node)
    byCatBuckets.get(cat).push(node)
  })

  // Sort buckets deterministically: highest weight/vitality first -> primary hub at index 0
  for (const cat of EXTMEM_CAT_ORDER) {
    byCatBuckets.get(cat).sort((a, b) =>
      b.clusterLeadScore - a.clusterLeadScore || a.id.localeCompare(b.id))
  }

  // 1. Semantic & Constellation Edge Construction (built BEFORE force-directed physics!)
  const edges = []
  const edgeKeys = new Set()
  const addEdge = (a, b, kind, label = '', weight = 1) => {
    if (!a || !b || a.id === b.id) return
    const key = a.id < b.id ? `${a.id}::${b.id}` : `${b.id}::${a.id}`
    if (edgeKeys.has(key)) return
    edgeKeys.add(key)
    a.degree += 1
    b.degree += 1
    edges.push({
      id: `${kind}-${edges.length}`,
      a: a.id,
      b: b.id,
      kind,
      label,
      weight,
      bendSign: (edges.length % 2 === 0 ? 1 : -1),
    })
  }

  const pairSimilarity = (na, nb) => {
    if (!na.tokens.length || !nb.tokens.length) return { score: 0, kw: '' }
    const setB = new Set(nb.tokens)
    let score = 0
    let bestKw = ''
    let bestKwScore = 0
    for (const tk of na.tokens) {
      if (!setB.has(tk)) continue
      const df = docFreq.get(tk) || 1
      const idf = Math.log(1 + nodes.length / df)
      const kwBonus = (na.keywords.includes(tk) && nb.keywords.includes(tk)) ? 1.8 : 1.0
      const termScore = idf * kwBonus
      score += termScore
      if (termScore > bestKwScore) {
        bestKwScore = termScore
        bestKw = tk
      }
    }
    return { score, kw: bestKw }
  }

  // Intra-cluster semantic tree + optional secondary hub spine
  const catHubs = new Map()
  const nonEmptyCats = EXTMEM_CAT_ORDER
    .filter(c => byCatBuckets.get(c).length > 0)
    .sort((a, b) => byCatBuckets.get(b).length - byCatBuckets.get(a).length)

  for (const cat of nonEmptyCats) {
    const group = byCatBuckets.get(cat)
    const primaryHub = group[0]
    primaryHub.isHub = true
    primaryHub.r = Math.max(primaryHub.r, group.length >= 10 ? 8.8 : 7.6)
    catHubs.set(cat, [primaryHub])

    let secondaryHub = null
    if (group.length >= 14) {
      // Pick the highest-score node with minimal token overlap to primaryHub so branch splits naturally
      let bestAlt = null
      let bestAltScore = -Infinity
      for (let i = 1; i < Math.min(group.length, 10); i += 1) {
        const cand = group[i]
        const sim = pairSimilarity(primaryHub, cand).score
        const s = cand.clusterLeadScore - sim * 4
        if (s > bestAltScore) {
          bestAltScore = s
          bestAlt = cand
        }
      }
      if (bestAlt) {
        secondaryHub = bestAlt
        secondaryHub.isHub = true
        secondaryHub.r = Math.max(secondaryHub.r, 7.2)
        catHubs.get(cat).push(secondaryHub)
        addEdge(primaryHub, secondaryHub, 'cluster', '', 2.2)
      }
    }

    for (let i = 0; i < group.length; i += 1) {
      const cur = group[i]
      if (cur === primaryHub || cur === secondaryHub) continue
      let bestTarget = primaryHub
      let bestSim = -1
      let bestKw = ''
      for (let j = 0; j < i; j += 1) {
        const cand = group[j]
        if (cand.degree >= 4 && cand !== primaryHub && cand !== secondaryHub) continue
        const sim = pairSimilarity(cur, cand)
        const hubAffinity = cand.isHub ? 0.35 : 0
        const candScore = sim.score + hubAffinity
        if (candScore > bestSim) {
          bestSim = candScore
          bestTarget = cand
          bestKw = sim.kw
        }
      }
      if (bestSim <= 0.45 && secondaryHub && (i % 3 === 1)) {
        bestTarget = secondaryHub
      }
      addEdge(cur, bestTarget, 'cluster', bestKw, bestSim > 0.5 ? 1.4 : 0.9)
    }
  }

  // Top <= 8 Cross-Cluster Semantic Keyword Edges (never hairball)
  const crossCandidates = []
  for (let i = 0; i < nodes.length; i += 1) {
    const ni = nodes[i]
    if (!ni.tokens.length) continue
    for (let j = i + 1; j < nodes.length; j += 1) {
      const nj = nodes[j]
      if (ni.cat === nj.cat || !nj.tokens.length) continue
      const sim = pairSimilarity(ni, nj)
      if (sim.score > 0.3) {
        const weightBonus = (ni.pinned ? 1.4 : 0) + (nj.pinned ? 1.4 : 0) + (ni.vitality + nj.vitality) * 0.008
        crossCandidates.push({ ni, nj, kw: sim.kw, score: sim.score + weightBonus, weight: sim.score })
      }
    }
  }
  crossCandidates.sort((a, b) => b.score - a.score || a.ni.id.localeCompare(b.ni.id))
  const connectedCatPairs = new Set()
  const crossPerNode = new Map()
  for (const cand of crossCandidates) {
    if (edges.filter(e => e.kind === 'keyword').length >= 8) break
    const ca = crossPerNode.get(cand.ni.id) || 0
    const cb = crossPerNode.get(cand.nj.id) || 0
    if (ca >= 2 || cb >= 2) continue
    addEdge(cand.ni, cand.nj, 'keyword', cand.kw, Math.max(1, cand.weight))
    crossPerNode.set(cand.ni.id, ca + 1)
    crossPerNode.set(cand.nj.id, cb + 1)
    const ck = cand.ni.cat < cand.nj.cat ? `${cand.ni.cat}:${cand.nj.cat}` : `${cand.nj.cat}:${cand.ni.cat}`
    connectedCatPairs.add(ck)
  }

  // Minimal bridge only for disconnected non-empty clusters
  if (nonEmptyCats.length > 1) {
    const rootCat = nonEmptyCats[0]
    const rootHub = catHubs.get(rootCat)[0]
    for (let i = 1; i < nonEmptyCats.length; i += 1) {
      const cat = nonEmptyCats[i]
      const ck = rootCat < cat ? `${rootCat}:${cat}` : `${cat}:${rootCat}`
      if (!connectedCatPairs.has(ck)) {
        addEdge(rootHub, catHubs.get(cat)[0], 'bridge', '', 0.6)
      }
    }
  }

  // Finalize node labelScore & radius after degree calculation
  for (const n of nodes) {
    n.labelScore += n.degree * 2.8 + (n.isHub ? 14 : 0)
    if (n.isHub) n.r = Math.max(n.r, 7.6 + Math.min(2.2, Math.sqrt(n.degree) * 0.8))
  }

  // 2. 2D Topology Seed + 240-step Deterministic Force Simulation
  const placedCenters = []
  const communityCenterMap = new Map()
  nonEmptyCats.forEach((cat, idx) => {
    const count = byCatBuckets.get(cat).length
    const footprint = Math.max(96, Math.sqrt(count) * 28 + 38)
    if (idx === 0) {
      communityCenterMap.set(cat, { x: 0, y: 0, radius: footprint })
      placedCenters.push({ x: 0, y: 0, radius: footprint })
      return
    }
    let chosen = null
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const angle = (idx * 7 + attempt) * EXTMEM_GOLDEN_ANGLE - Math.PI * 0.42
      const rad = 98 + Math.sqrt(attempt + 1) * (footprint + 66)
      const cand = { x: Math.cos(angle) * rad * 1.15, y: Math.sin(angle) * rad * 0.76 }
      const ok = placedCenters.every(o => {
        const dx = cand.x - o.x
        const dy = cand.y - o.y
        const req = footprint + o.radius + 48
        return dx * dx + dy * dy >= req * req
      })
      if (ok) {
        chosen = cand
        break
      }
    }
    if (!chosen) {
      const ang = idx * EXTMEM_GOLDEN_ANGLE
      const r = (footprint + 210) * Math.sqrt(idx + 1)
      chosen = { x: Math.cos(ang) * r * 1.12, y: Math.sin(ang) * r * 0.76 }
    }
    communityCenterMap.set(cat, { x: chosen.x, y: chosen.y, radius: footprint })
    placedCenters.push({ x: chosen.x, y: chosen.y, radius: footprint })
  })

  const simNodes = nodes.map(n => {
    const group = byCatBuckets.get(n.cat)
    const rank = group.indexOf(n)
    const cPos = communityCenterMap.get(n.cat) || { x: 0, y: 0 }
    const seedAng = rank * EXTMEM_GOLDEN_ANGLE + extMemHashUnit(n.id, 17) * 0.55
    const seedRad = rank === 0 ? 0 : 20 * Math.sqrt(rank)
    return {
      node: n,
      x: cPos.x + Math.cos(seedAng) * seedRad,
      y: cPos.y + Math.sin(seedAng) * seedRad * 0.85,
      vx: 0,
      vy: 0,
      cx: cPos.x,
      cy: cPos.y,
    }
  })

  const simIndexById = new Map()
  simNodes.forEach((sn, i) => simIndexById.set(sn.node.id, i))
  const simEdges = edges.map(e => ({
    s: simIndexById.get(e.a),
    t: simIndexById.get(e.b),
    sameCat: nodeById.get(e.a)?.cat === nodeById.get(e.b)?.cat,
    weight: e.weight || 1,
    jitter: extMemHashUnit(e.id, 61),
  })).filter(e => e.s != null && e.t != null)

  const iterations = nodes.length > 140 ? 180 : 240
  const repulsionK = 1480
  const linkBaseDist = 66
  const linkStrength = 0.036
  const gravityK = 0.011
  const damping = 0.82
  const maxSpeed = 14

  if (simNodes.length > 1) {
    for (let step = 0; step < iterations; step += 1) {
      const alpha = 1 - step / iterations
      const cooled = 0.28 + alpha * 0.72
      const effectiveRange = 260 + Math.min(110, simNodes.length * 1.1)

      for (let i = 0; i < simNodes.length; i += 1) {
        const a = simNodes[i]
        for (let j = i + 1; j < simNodes.length; j += 1) {
          const b = simNodes[j]
          let dx = a.x - b.x
          let dy = a.y - b.y
          let distSq = dx * dx + dy * dy
          if (distSq < 0.01) {
            const kick = extMemHashUnit(`${a.node.id}:${b.node.id}`, 43) * Math.PI * 2
            dx = Math.cos(kick) * 0.2
            dy = Math.sin(kick) * 0.2
            distSq = dx * dx + dy * dy
          }
          const dist = Math.sqrt(distSq)
          const minSep = (a.node.r + b.node.r) * 2.5 + (a.node.cat === b.node.cat ? 18 : 26)
          let repulse = (repulsionK * cooled) / Math.max(distSq, minSep * minSep * 0.28)
          if (dist < effectiveRange) {
            const falloff = 1 - dist / effectiveRange
            repulse *= falloff * falloff
          } else {
            repulse *= 0.04
          }
          if (dist < minSep) repulse += (minSep - dist) * 0.38
          const fx = (dx / dist) * repulse
          const fy = (dy / dist) * repulse
          a.vx += fx
          a.vy += fy
          b.vx -= fx
          b.vy -= fy
        }
      }

      for (const se of simEdges) {
        const a = simNodes[se.s]
        const b = simNodes[se.t]
        const dx = b.x - a.x
        const dy = b.y - a.y
        const dist = Math.hypot(dx, dy) || 0.001
        const desired = (linkBaseDist + se.jitter * 24 - Math.min(14, Math.sqrt(se.weight) * 5)) * (se.sameCat ? 0.82 : 1.65)
        let k = linkStrength * cooled * (se.sameCat ? 1.0 : 0.26)
        if (dist > desired * 2) k *= 0.55
        const force = (dist - desired) * k
        const fx = (dx / dist) * force
        const fy = (dy / dist) * force
        a.vx += fx
        a.vy += fy
        b.vx -= fx
        b.vy -= fy
      }

      for (const sn of simNodes) {
        const massFactor = 1 + (sn.node.isHub ? 0.35 : 0) + Math.sqrt(sn.node.degree) * 0.08
        const g = (gravityK * cooled) / massFactor
        const anchorPull = g * 1.85
        sn.vx -= (sn.x - sn.cx) * anchorPull
        sn.vy -= (sn.y - sn.cy) * anchorPull
        sn.vx -= sn.x * g * 0.14
        sn.vy -= sn.y * g * 0.14
        sn.vx *= damping
        sn.vy *= damping
        const spd = Math.hypot(sn.vx, sn.vy)
        if (spd > maxSpeed) {
          sn.vx = (sn.vx / spd) * maxSpeed
          sn.vy = (sn.vy / spd) * maxSpeed
        }
        sn.x += sn.vx
        sn.y += sn.vy
      }
    }
  }

  // Center world coordinates and also compute canonical [96..664, 86..360] logical coordinates
  let minWX = Infinity
  let maxWX = -Infinity
  let minWY = Infinity
  let maxWY = -Infinity
  for (const sn of simNodes) {
    minWX = Math.min(minWX, sn.x)
    maxWX = Math.max(maxWX, sn.x)
    minWY = Math.min(minWY, sn.y)
    maxWY = Math.max(maxWY, sn.y)
  }
  const midWX = (minWX + maxWX) / 2
  const midWY = (minWY + maxWY) / 2
  const spanWX = Math.max(120, maxWX - minWX)
  const spanWY = Math.max(80, maxWY - minWY)
  const fitScale = Math.min(540 / spanWX, 260 / spanWY)

  for (const sn of simNodes) {
    sn.node.wx = sn.x - midWX
    sn.node.wy = sn.y - midWY
    sn.node.x = extMemClamp(cx + sn.node.wx * fitScale, 96, 664)
    sn.node.y = extMemClamp(cy + sn.node.wy * fitScale, 86, 360)
  }

  // Build Community Ellipses (world & canonical boxes)
  const clusters = []
  for (const cat of nonEmptyCats) {
    const grp = byCatBuckets.get(cat)
    const meta = extMemCatMeta(cat)
    let cMinX = Infinity
    let cMaxX = -Infinity
    let cMinY = Infinity
    let cMaxY = -Infinity
    let cMinWX = Infinity
    let cMaxWX = -Infinity
    let cMinWY = Infinity
    let cMaxWY = -Infinity
    for (const n of grp) {
      cMinX = Math.min(cMinX, n.x)
      cMaxX = Math.max(cMaxX, n.x)
      cMinY = Math.min(cMinY, n.y)
      cMaxY = Math.max(cMaxY, n.y)
      cMinWX = Math.min(cMinWX, n.wx)
      cMaxWX = Math.max(cMaxWX, n.wx)
      cMinWY = Math.min(cMinWY, n.wy)
      cMaxWY = Math.max(cMaxWY, n.wy)
    }
    const rx = Math.max(38, (cMaxX - cMinX) / 2 + 28)
    const ry = Math.max(30, (cMaxY - cMinY) / 2 + 24)
    const wrx = Math.max(54, (cMaxWX - cMinWX) / 2 + 38)
    const wry = Math.max(44, (cMaxWY - cMinWY) / 2 + 34)
    clusters.push({
      cat,
      labelZh: meta.labelZh,
      labelEn: meta.labelEn,
      color: meta.color,
      cx: (cMinX + cMaxX) / 2,
      cy: (cMinY + cMaxY) / 2,
      rx,
      ry,
      wcx: (cMinWX + cMaxWX) / 2,
      wcy: (cMinWY + cMaxWY) / 2,
      wrx,
      wry,
      haloR: Math.max(rx, ry),
      count: grp.length,
      dimmed: activeCategoryFilter !== 'all' && activeCategoryFilter !== cat,
    })
  }

  // 3. 3D Tilted Spiral Galaxies + Star Dust + Tidal Cosmic Filaments
  const galaxyCommunities = []
  const catToGalIdx = new Map()
  nonEmptyCats.forEach((cat, gi) => {
    const grp = byCatBuckets.get(cat)
    const radius = 64 + Math.sqrt(grp.length) * 26
    const hVal = gi === 0 ? 0 : (2 * ((gi * Math.SQRT2) % 1) - 1)
    const circle = Math.sqrt(Math.max(0, 1 - hVal * hVal))
    const ang = gi * EXTMEM_GOLDEN_ANGLE
    const dist = gi === 0 ? 0 : radius * 2.15 * Math.cbrt(gi)
    const gx = Math.cos(ang) * circle * dist
    const gy = Math.sin(ang) * circle * dist * 0.62
    const gz = hVal * dist * 0.85

    const yaw = gi * EXTMEM_GOLDEN_ANGLE + 0.35
    const tilt = gi === 0 ? 0.54 : 0.38 + ((gi * 0.61803398875) % 1) * 0.92
    const cyaw = Math.cos(yaw)
    const syaw = Math.sin(yaw)
    const ct = Math.cos(tilt)
    const st = Math.sin(tilt)
    const frame = [cyaw, syaw, 0, -syaw * ct, cyaw * ct, st, syaw * st, -cyaw * st, ct]

    catToGalIdx.set(cat, gi)
    galaxyCommunities.push({
      index: gi,
      cat,
      meta: extMemCatMeta(cat),
      hubNode: grp[0],
      members: grp,
      radius,
      x: gx,
      y: gy,
      z: gz,
      frame,
      isSpiral: grp.length >= 8,
      arms: grp.length >= 22 ? 3 : 2,
    })
  })

  // Relax 3D community centers so galaxies never intersect
  if (galaxyCommunities.length > 1) {
    for (let iter = 0; iter < 50; iter += 1) {
      for (let i = 0; i < galaxyCommunities.length; i += 1) {
        const a = galaxyCommunities[i]
        for (let j = i + 1; j < galaxyCommunities.length; j += 1) {
          const b = galaxyCommunities[j]
          let dx = b.x - a.x
          let dy = b.y - a.y
          let dz = b.z - a.z
          let d = Math.hypot(dx, dy, dz) || 1
          const minD = a.radius + b.radius + 58
          if (d < minD) {
            const push = ((minD - d) / d) * 0.45
            if (i > 0) {
              a.x -= dx * push
              a.y -= dy * push
              a.z -= dz * push
            }
            b.x += dx * push
            b.y += dy * push
            b.z += dz * push
          }
        }
      }
    }
  }

  for (const gal of galaxyCommunities) {
    const f = gal.frame
    const members = gal.members
    members.forEach((n, mIdx) => {
      n.communityIndex = gal.index
      if (mIdx === 0) {
        n.homeX = gal.x
        n.homeY = gal.y
        n.homeZ = gal.z
        n.x3 = n.homeX
        n.y3 = n.homeY
        n.z3 = n.homeZ
        return
      }
      const frac = (mIdx + 0.5) / members.length
      const seed1 = extMemHashUnit(n.id, 11)
      const seed2 = extMemHashUnit(n.id, 29)
      const seed3 = extMemHashUnit(n.id, 53)
      const bellZ = ((seed1 + seed2 + seed3) / 3) * 2 - 1
      let lx = 0
      let ly = 0
      let lz = 0

      if (!gal.isSpiral) {
        const rad = gal.radius * (0.24 + 0.66 * Math.sqrt(frac))
        const theta = mIdx * EXTMEM_GOLDEN_ANGLE
        const phi = 1 - 2 * frac
        const planar = Math.sqrt(Math.max(0, 1 - phi * phi))
        lx = Math.cos(theta) * planar * rad
        ly = Math.sin(theta) * planar * rad
        lz = phi * rad * 0.78
      } else {
        const arm = mIdx % gal.arms
        const rNorm = 0.14 + 0.82 * Math.pow(frac, 0.58)
        const rad = gal.radius * rNorm
        const bellAng = ((seed2 - seed3) * 0.55)
        const theta = (arm * Math.PI * 2) / gal.arms - 3.1 * Math.log(1 + 4.2 * rNorm) + bellAng * (0.28 + 0.35 * rNorm)
        const thickness = bellZ * (0.36 * Math.exp(-rNorm * rNorm * 10) + 0.045)
        const planar = 1 / Math.hypot(1, thickness)
        lx = Math.cos(theta) * planar * rad
        ly = Math.sin(theta) * planar * rad
        lz = thickness * planar * rad
      }

      n.homeX = gal.x + f[0] * lx + f[3] * ly + f[6] * lz
      n.homeY = gal.y + f[1] * lx + f[4] * ly + f[7] * lz
      n.homeZ = gal.z + f[2] * lx + f[5] * ly + f[8] * lz
      n.x3 = n.homeX
      n.y3 = n.homeY
      n.z3 = n.homeZ
    })
  }

  // Light 3D repulsion inside each galaxy so stars stay well separated
  for (const gal of galaxyCommunities) {
    const members = gal.members
    for (let iter = 0; iter < 32; iter += 1) {
      for (let i = 1; i < members.length; i += 1) {
        const a = members[i]
        for (let j = i + 1; j < members.length; j += 1) {
          const b = members[j]
          let dx = b.x3 - a.x3
          let dy = b.y3 - a.y3
          let dz = b.z3 - a.z3
          const d = Math.hypot(dx, dy, dz) || 0.1
          const minD = 18
          if (d < minD) {
            const push = ((minD - d) / d) * 0.32
            a.x3 -= dx * push
            a.y3 -= dy * push
            a.z3 -= dz * push
            b.x3 += dx * push
            b.y3 += dy * push
            b.z3 += dz * push
          }
        }
        a.x3 = extMemLerp(a.x3, a.homeX, 0.15)
        a.y3 = extMemLerp(a.y3, a.homeY, 0.15)
        a.z3 = extMemLerp(a.z3, a.homeZ, 0.15)
      }
    }
    for (const n of members) {
      n.homeX = n.x3
      n.homeY = n.y3
      n.homeZ = n.z3
    }
  }

  // 3D Star Dust (crystalline silver-white cosmic pinpoints, zero cloudy colored haze)
  const dustCount = Math.min(900, Math.max(320, nodes.length * 14))
  const galaxyDust = []
  const dustPalettes = [
    [[246, 249, 255], [220, 232, 250], [194, 210, 236]],
  ]
  for (let i = 0; i < dustCount; i += 1) {
    const node = nodes[i % nodes.length]
    const gi = node.communityIndex || 0
    const gal = galaxyCommunities[gi]
    if (!gal) continue
    const f = gal.frame
    const rad = gal.radius
    const seed = ((i * 0.61803398875) % 1)
    const u1 = (((i * 0.75487766625 + 0.19) % 1) * 2) - 1
    const u2 = (((i * 0.41421356237 + 0.47) % 1) * 2) - 1
    const u3 = (((i * 0.73205080757 + 0.83) % 1) * 2) - 1
    const bellW = (u1 + u2 + u3) / 3
    const [warm, mid, cool] = dustPalettes[0]

    let dx = 0
    let dy = 0
    let dz = 0
    let col = warm
    const isHaze = false
    let size = 1.0

    if (gal.isSpiral && i % 6 === 0) {
      // Galactic bulge around hub
      const ang = i * EXTMEM_GOLDEN_ANGLE
      const bFrac = Math.pow(seed, 1.35)
      const bR = rad * 0.25 * bFrac
      const bW = rad * 0.048 * bellW * (1 - 0.45 * bFrac)
      const ca = Math.cos(ang) * bR
      const sa = Math.sin(ang) * bR
      dx = gal.x + f[0] * ca + f[3] * sa + f[6] * bW
      dy = gal.y + f[1] * ca + f[4] * sa + f[7] * bW
      dz = gal.z + f[2] * ca + f[5] * sa + f[8] * bW
      col = [
        Math.round(extMemLerp(255, warm[0], bFrac)),
        Math.round(extMemLerp(255, warm[1], bFrac)),
        Math.round(extMemLerp(255, warm[2], bFrac)),
      ]
      size = 0.75 + seed * 1.15
    } else {
      const rx = node.x3 - gal.x
      const ry = node.y3 - gal.y
      const rz = node.z3 - gal.z
      const dNorm = Math.min(1, Math.hypot(rx, ry, rz) / Math.max(1, rad))
      const ang = i * EXTMEM_GOLDEN_ANGLE
      const elev = 1 - 2 * ((i * 0.41421356237) % 1)
      const circ = Math.sqrt(Math.max(0, 1 - elev * elev))
      const spread = rad * (gal.isSpiral ? 0.04 + 0.14 * seed * seed : 0.05 + 0.17 * seed * seed)
      const oz = gal.isSpiral ? elev * spread * 0.28 : elev * spread
      dx = node.x3 + (f[0] * Math.cos(ang) * circ + f[3] * Math.sin(ang) * circ) * spread + f[6] * oz
      dy = node.y3 + (f[1] * Math.cos(ang) * circ + f[4] * Math.sin(ang) * circ) * spread + f[7] * oz
      dz = node.z3 + (f[2] * Math.cos(ang) * circ + f[5] * Math.sin(ang) * circ) * spread + f[8] * oz
      const mixT = dNorm < 0.4 ? dNorm / 0.4 : (dNorm - 0.4) / 0.6
      const cA = dNorm < 0.4 ? warm : mid
      const cB = dNorm < 0.4 ? mid : cool
      col = [
        Math.round(extMemLerp(cA[0], cB[0], mixT)),
        Math.round(extMemLerp(cA[1], cB[1], mixT)),
        Math.round(extMemLerp(cA[2], cB[2], mixT)),
      ]
      size = 0.70 + seed * 1.10
    }

    galaxyDust.push({
      bx: dx,
      by: dy,
      bz: dz,
      community: gi,
      isHaze,
      size,
      alpha: 0.30 + seed * 0.34,
      rgb: `${col[0]},${col[1]},${col[2]}`,
    })
  }

  // Cross-Galaxy 3D Cubic Bezier Filaments & Tidal Star Streams
  const galaxyStreams = []
  if (galaxyCommunities.length > 1) {
    const bundleSet = new Set()
    const pairs = []
    for (const e of edges) {
      if (e.kind === 'cluster') continue
      const na = nodeById.get(e.a)
      const nb = nodeById.get(e.b)
      if (!na || !nb || na.communityIndex === nb.communityIndex) continue
      const lo = Math.min(na.communityIndex, nb.communityIndex)
      const hi = Math.max(na.communityIndex, nb.communityIndex)
      const bk = `${lo}:${hi}`
      if (!bundleSet.has(bk)) {
        bundleSet.add(bk)
        pairs.push([lo, hi])
      }
    }
    if (pairs.length === 0) {
      for (let gi = 1; gi < galaxyCommunities.length; gi += 1) pairs.push([0, gi])
    }
    pairs.forEach(([giA, giB], pi) => {
      const ga = galaxyCommunities[giA]
      const gb = galaxyCommunities[giB]
      if (!ga || !gb) return
      const ax = ga.x
      const ay = ga.y
      const az = ga.z
      const bx = gb.x
      const by = gb.y
      const bz = gb.z
      const dirX = bx - ax
      const dirY = by - ay
      const dirZ = bz - az
      // Cross with up-tilted axis (0.3, 0.8, 0.5)
      let nx = dirY * 0.5 - dirZ * 0.8
      let ny = dirZ * 0.3 - dirX * 0.5
      let nz = dirX * 0.8 - dirY * 0.3
      const nLen = Math.hypot(nx, ny, nz) || 1
      nx /= nLen
      ny /= nLen
      nz /= nLen
      const span = Math.hypot(dirX, dirY, dirZ)
      const bend = (pi % 2 === 0 ? 1 : -1) * Math.min(span * 0.16, (ga.radius + gb.radius) * 0.28)
      const c1 = { x: extMemLerp(ax, bx, 0.32) + nx * bend, y: extMemLerp(ay, by, 0.32) + ny * bend, z: extMemLerp(az, bz, 0.32) + nz * bend }
      const c2 = { x: extMemLerp(ax, bx, 0.68) + nx * bend, y: extMemLerp(ay, by, 0.68) + ny * bend, z: extMemLerp(az, bz, 0.68) + nz * bend }
      const pts = []
      const segs = 12
      for (let s = 0; s <= segs; s += 1) {
        const t = s / segs
        const mt = 1 - t
        pts.push({
          x: mt * mt * mt * ax + 3 * mt * mt * t * c1.x + 3 * mt * t * t * c2.x + t * t * t * bx,
          y: mt * mt * mt * ay + 3 * mt * mt * t * c1.y + 3 * mt * t * t * c2.y + t * t * t * by,
          z: mt * mt * mt * az + 3 * mt * mt * t * c1.z + 3 * mt * t * t * c2.z + t * t * t * bz,
          t,
        })
      }
      const streamMotes = []
      for (let s = 0; s < 18; s += 1) {
        const idxSeed = pi * 23 + s
        const t = 0.1 + 0.8 * ((idxSeed * 0.61803398875) % 1)
        const mt = 1 - t
        const px = mt * mt * mt * ax + 3 * mt * mt * t * c1.x + 3 * mt * t * t * c2.x + t * t * t * bx
        const py = mt * mt * mt * ay + 3 * mt * mt * t * c1.y + 3 * mt * t * t * c2.y + t * t * t * by
        const pz = mt * mt * mt * az + 3 * mt * mt * t * c1.z + 3 * mt * t * t * c2.z + t * t * t * bz
        const sAng = idxSeed * EXTMEM_GOLDEN_ANGLE
        const spread = Math.min(26, span * 0.05) * (((idxSeed * 0.754877666) % 1) ** 1.3)
        streamMotes.push({
          x: px + nx * Math.cos(sAng) * spread,
          y: py + ny * Math.cos(sAng) * spread + Math.sin(sAng) * spread * 0.5,
          z: pz + nz * Math.cos(sAng) * spread,
          size: 1.1 + ((idxSeed * 0.73205) % 1) * 1.4,
          t,
        })
      }
      galaxyStreams.push({ pts, streamMotes })
    })
  }

  const matchCount = q ? nodes.filter(n => n.visible && !n.dimmed).length : 0

  return {
    cx,
    cy,
    nodes,
    nodeById,
    edges,
    clusters,
    galaxyDust,
    galaxyStreams,
    galaxyCommunities,
    totalCount: list.length,
    visibleCount,
    matchCount,
  }
}

export {
  EXTMEM_CAT_ORDER,
  EXTMEM_CAT_META,
  extMemCatMeta,
  extMemVitalityColor,
  extMemResolve2DPalette,
  extMemResolve3DPalette,
  extMemCreate2DRenderer,
  extMemCreate3DEngine,
}
