/**
 * src/client/tabs/extmem-starfield.js — 星云图谱 (2D/3D) 与艾宾浩斯遗忘曲线
 *
 * 【核心职责】
 *   1. 对接 `extmem-starfield-engine.js` 的力导向拓扑与 3D 旋臂星系引擎，以高分屏双模 Canvas 呈现场景；
 *   2. 2D 平面支持平移、以鼠标为中心缩放、单星拖拽固定、虚线社区边界与防重叠标签渐进揭示；
 *   3. 3D 星空支持拖拽旋转、右键平移、滚轮缩放、点击星辰平滑飞行聚焦、局部星系停转与悬浮星标胶囊；
 *   4. 保留 `EXTMEM_*` / `ExtMem*` / `extMem*` 全量导出、`ExtMemVitalityRing` 与 `ExtMemDecayChart`。
 */

import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { Icon } from '../components/common.js'
import {
  EXTMEM_CAT_ORDER,
  EXTMEM_CAT_META,
  extMemCatMeta,
  extMemVitalityColor,
  extMemBuildConstellation,
  extMemCreate2DRenderer,
  extMemCreate3DEngine,
} from './extmem-starfield-engine.js'

export {
  EXTMEM_CAT_ORDER,
  EXTMEM_CAT_META,
  extMemCatMeta,
  extMemBuildConstellation,
}

export function ExtMemVitalityRing({ percent = 100, size = 42 }) {
  const p = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)))
  const stroke = 3.8
  const r = (size - stroke * 2) / 2
  const circ = 2 * Math.PI * r
  const offset = circ * (1 - p / 100)
  const color = p >= 72 ? 'var(--dnb-sage, #58c9a8)' : (p >= 40 ? 'var(--dnb-accent, #8f9df8)' : 'var(--dnb-amber, #e6b865)')
  return h(
    'div',
    { className: 'dnb-extmem-ring-wrap', style: { width: size, height: size } },
    h(
      'svg',
      { width: size, height: size, viewBox: `0 0 ${size} ${size}`, style: { transform: 'rotate(-90deg)' } },
      h('circle', {
        cx: size / 2,
        cy: size / 2,
        r,
        fill: 'none',
        stroke: 'var(--dnb-fill, rgba(148,163,184,0.22))',
        strokeWidth: stroke,
      }),
      h('circle', {
        cx: size / 2,
        cy: size / 2,
        r,
        fill: 'none',
        stroke: color,
        strokeWidth: stroke,
        strokeLinecap: 'round',
        strokeDasharray: `${circ.toFixed(1)} ${circ.toFixed(1)}`,
        strokeDashoffset: offset.toFixed(1),
        style: { transition: 'stroke-dashoffset 0.4s ease' },
      }),
    ),
    h('span', { className: 'dnb-extmem-ring-val' }, `${p}%`),
  )
}

export function ExtMemStarCanvas({
  items = [],
  writable = true,
  mode: externalMode,
  onModeChange,
  resetSignal = 0,
  activeCategoryFilter = 'all',
  onCategoryFilterChange,
  sampleNotes = [],
  onQuickAddSample,
  onReinforce,
  onTogglePin,
  onUpdateItem,
  onForget,
}) {
  const [innerMode, setInnerMode] = React.useState('2d')
  const mode = externalMode === '3d' || externalMode === '2d' ? externalMode : innerMode
  const setMode = next => {
    setInnerMode(next)
    if (onModeChange) onModeChange(next)
  }

  const [showLines, setShowLines] = React.useState(true)
  const [showAllRelations, setShowAllRelations] = React.useState(false)
  const [motionEnabled, setMotionEnabled] = React.useState(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    }
    return true
  })
  const [timelineOpen, setTimelineOpen] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState('')
  const [timelineRatio, setTimelineRatio] = React.useState(1)
  const [playing, setPlaying] = React.useState(false)
  const [selectedId, setSelectedId] = React.useState('')
  const [hoverId, setHoverId] = React.useState('')
  const [dragging, setDragging] = React.useState(false)
  const [editingText, setEditingText] = React.useState(null)
  const [busyAction, setBusyAction] = React.useState(false)

  const stageRef = React.useRef(null)
  const canvas2dRef = React.useRef(null)
  const canvas3dRef = React.useRef(null)
  const labelLayer3dRef = React.useRef(null)
  const renderer2dRef = React.useRef(null)
  const engine3dRef = React.useRef(null)
  const gesture2dRef = React.useRef(null)
  const gesture3dRef = React.useRef(null)
  const searchIdxRef = React.useRef(0)
  const pulseClockRef = React.useRef(0)
  const clock2dRef = React.useRef(0)
  const needFit2dRef = React.useRef(true)
  const needFit3dRef = React.useRef(true)
  const lastDimsRef = React.useRef({ w: 0, h: 0 })

  if (!renderer2dRef.current) renderer2dRef.current = extMemCreate2DRenderer()
  if (!engine3dRef.current) engine3dRef.current = extMemCreate3DEngine()

  const graph = React.useMemo(
    () => extMemBuildConstellation(items, searchQuery, timelineRatio, activeCategoryFilter),
    [items, searchQuery, timelineRatio, activeCategoryFilter],
  )

  const catCounts = React.useMemo(() => {
    const map = new Map()
    for (const c of EXTMEM_CAT_ORDER) map.set(c, 0)
    for (const n of graph.nodes) map.set(n.cat, (map.get(n.cat) || 0) + 1)
    return map
  }, [graph.nodes])

  const selectedNode = selectedId ? (graph.nodeById.get(selectedId) || null) : null
  const hoveredNode = hoverId ? (graph.nodeById.get(hoverId) || null) : null
  const focusId = hoverId || selectedId

  const focusNeighbors = React.useMemo(() => {
    const s = new Set()
    if (!focusId) return s
    s.add(focusId)
    for (const e of graph.edges) {
      if (e.a === focusId) s.add(e.b)
      if (e.b === focusId) s.add(e.a)
    }
    return s
  }, [focusId, graph.edges])

  const latestRef = React.useRef({})
  latestRef.current = {
    mode,
    graph,
    selectedId,
    hoverId,
    focusNeighbors,
    showLines,
    showAllRelations,
    motionEnabled,
    dragging,
    hasSelectionDrawer: Boolean(selectedNode),
  }

  React.useEffect(() => {
    setEditingText(null)
  }, [selectedId])

  React.useEffect(() => {
    needFit2dRef.current = true
    needFit3dRef.current = true
    renderer2dRef.current?.clearFixedNodes()
  }, [items])

  React.useEffect(() => {
    searchIdxRef.current = 0
  }, [searchQuery])

  React.useEffect(() => {
    if (!resetSignal) return
    setSearchQuery('')
    setTimelineRatio(1)
    setPlaying(false)
    setSelectedId('')
    setHoverId('')
    renderer2dRef.current?.clearFixedNodes()
    const stEl = stageRef.current
    const w = stEl ? stEl.clientWidth : 680
    const hPx = stEl ? stEl.clientHeight : 480
    renderer2dRef.current?.fitViewport(graph, w, hPx, '')
    engine3dRef.current?.snapHome(graph, w, hPx)
  }, [resetSignal])

  React.useEffect(() => {
    if (!playing) return undefined
    const timer = setInterval(() => {
      setTimelineRatio(prev => {
        const next = prev + 0.08
        if (next >= 1) {
          setPlaying(false)
          return 1
        }
        return next
      })
    }, 180)
    return () => clearInterval(timer)
  }, [playing])

  const focusStarById = id => {
    if (!id) return
    setSelectedId(id)
    const node = graph.nodeById.get(id)
    if (!node) return
    const stEl = stageRef.current
    const w = stEl ? stEl.clientWidth : 680
    const hPx = stEl ? stEl.clientHeight : 480
    if (mode === '2d') {
      const r2 = renderer2dRef.current
      if (r2) {
        r2.state.viewport.scale = Math.max(r2.state.viewport.scale, 1.18)
        r2.state.viewport.ox = -node.wx
        r2.state.viewport.oy = -node.wy
      }
    } else {
      engine3dRef.current?.flyToNode(graph, id, w, hPx, true)
    }
  }

  const triggerFocusMatch = () => {
    const hits = graph.nodes.filter(n => n.visible && !n.dimmed)
    if (!hits.length) return
    const idx = searchIdxRef.current % hits.length
    searchIdxRef.current = idx + 1
    focusStarById(hits[idx].id)
  }

  const resetCamera = () => {
    setSelectedId('')
    setHoverId('')
    renderer2dRef.current?.clearFixedNodes()
    const stEl = stageRef.current
    const w = stEl ? stEl.clientWidth : 680
    const hPx = stEl ? stEl.clientHeight : 480
    if (mode === '2d') {
      renderer2dRef.current?.fitViewport(graph, w, hPx, '')
    } else {
      engine3dRef.current?.snapHome(graph, w, hPx)
    }
  }

  // Main high-DPI Canvas animation & ResizeObserver loop (2D + 3D unified cleanly per mode)
  React.useEffect(() => {
    let active = true
    let rafId = 0
    let lastStamp = 0

    const frame = now => {
      if (!active) return
      const snap = latestRef.current
      const dt = lastStamp ? Math.min(0.05, Math.max(0.004, (now - lastStamp) / 1000)) : 0.016
      lastStamp = now

      if (typeof document !== 'undefined' && document.hidden) {
        rafId = requestAnimationFrame(frame)
        return
      }

      if (snap.mode === '2d') {
        const canvas = canvas2dRef.current
        const r2 = renderer2dRef.current
        if (canvas && r2) {
          const w = canvas.clientWidth || 680
          const hPx = canvas.clientHeight || 480
          if (needFit2dRef.current || Math.abs(w - lastDimsRef.current.w) > 12 || Math.abs(hPx - lastDimsRef.current.h) > 12) {
            r2.fitViewport(snap.graph, w, hPx, '')
            needFit2dRef.current = false
            lastDimsRef.current = { w, h: hPx }
          }
          if (snap.motionEnabled) clock2dRef.current += dt
          r2.draw(canvas, snap.graph, {
            selectedId: snap.selectedId,
            hoverId: snap.hoverId,
            focusNeighbors: snap.focusNeighbors,
            showLines: snap.showLines,
            motionEnabled: snap.motionEnabled,
            clock: clock2dRef.current,
            hasSelectionDrawer: snap.hasSelectionDrawer,
            labelZhFn: bi,
          })
        }
      } else {
        const canvas = canvas3dRef.current
        const e3 = engine3dRef.current
        if (canvas && e3) {
          const w = canvas.clientWidth || 680
          const hPx = canvas.clientHeight || 480
          if (needFit3dRef.current || Math.abs(w - lastDimsRef.current.w) > 12 || Math.abs(hPx - lastDimsRef.current.h) > 12) {
            e3.snapHome(snap.graph, w, hPx)
            needFit3dRef.current = false
            lastDimsRef.current = { w, h: hPx }
          }
          if (snap.motionEnabled) pulseClockRef.current += dt
          e3.drawFrame(canvas, labelLayer3dRef.current, snap.graph, {
            selectedId: snap.selectedId,
            hoverId: snap.hoverId,
            focusNeighbors: snap.focusNeighbors,
            showAllRelations: snap.showAllRelations,
            showLines: snap.showLines,
            motionEnabled: snap.motionEnabled,
            isDragging: snap.dragging,
            dt,
            pulseClock: pulseClockRef.current,
            labelZhFn: bi,
          })
        }
      }

      rafId = requestAnimationFrame(frame)
    }

    rafId = requestAnimationFrame(frame)
    return () => {
      active = false
      if (rafId) cancelAnimationFrame(rafId)
      if (mode !== '3d') engine3dRef.current?.clearLabels()
    }
  }, [mode])

  // Native non-passive wheel listeners for cursor-centered 2D zoom & 3D distance zoom
  React.useEffect(() => {
    const el = mode === '2d' ? canvas2dRef.current : canvas3dRef.current
    if (!el || !el.addEventListener) return undefined
    const onWheel = e => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      const lx = e.clientX - rect.left
      const ly = e.clientY - rect.top
      const factor = e.deltaY > 0 ? 0.89 : 1.12
      if (mode === '2d') {
        renderer2dRef.current?.zoomAt(lx, ly, factor)
      } else {
        const e3 = engine3dRef.current
        if (e3) {
          e3.resetFlight()
          e3.state.cam.dist = Math.max(95, Math.min(2400, e3.state.cam.dist * (e.deltaY > 0 ? 1.1 : 0.9)))
        }
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [mode])

  // 2D Pointer Handlers (drag node fixes position, drag background pans, click selects/focuses)
  const handle2dPointerDown = e => {
    const canvas = canvas2dRef.current
    const r2 = renderer2dRef.current
    if (!canvas || !r2) return
    const rect = canvas.getBoundingClientRect()
    const lx = e.clientX - rect.left
    const ly = e.clientY - rect.top
    const hit = r2.hitTest(lx, ly)
    gesture2dRef.current = {
      type: hit ? 'node' : 'pan',
      nodeId: hit,
      startX: lx,
      startY: ly,
      lastX: lx,
      lastY: ly,
      ox0: r2.state.viewport.ox,
      oy0: r2.state.viewport.oy,
      moved: false,
    }
    setDragging(true)
  }

  const handle2dPointerMove = e => {
    const canvas = canvas2dRef.current
    const r2 = renderer2dRef.current
    if (!canvas || !r2) return
    const rect = canvas.getBoundingClientRect()
    const lx = e.clientX - rect.left
    const ly = e.clientY - rect.top
    const g = gesture2dRef.current
    if (g) {
      if (Math.hypot(lx - g.startX, ly - g.startY) > 3.5) g.moved = true
      if (g.type === 'node' && g.nodeId) {
        const world = r2.screenToWorld(lx, ly)
        r2.setFixedNodePos(g.nodeId, world.x, world.y)
      } else if (g.type === 'pan') {
        const sc = r2.state.viewport.scale || 1
        r2.state.viewport.ox = g.ox0 + (lx - g.startX) / sc
        r2.state.viewport.oy = g.oy0 + (ly - g.startY) / sc
      }
      g.lastX = lx
      g.lastY = ly
      return
    }
    const hit = r2.hitTest(lx, ly)
    if (hit !== hoverId) setHoverId(hit)
    canvas.style.cursor = hit ? 'pointer' : 'grab'
  }

  const handle2dPointerUp = e => {
    const g = gesture2dRef.current
    gesture2dRef.current = null
    setDragging(false)
    if (!g || g.moved) return
    const canvas = canvas2dRef.current
    const r2 = renderer2dRef.current
    if (!canvas || !r2) return
    const rect = canvas.getBoundingClientRect()
    const hit = r2.hitTest(e.clientX - rect.left, e.clientY - rect.top)
    setSelectedId(prev => (prev === hit ? '' : hit))
  }

  // 3D Pointer Handlers (orbit left-drag, shift/right-drag pan, click flyToNode)
  const handle3dPointerDown = e => {
    const e3 = engine3dRef.current
    if (!e3) return
    e3.resetFlight()
    gesture3dRef.current = {
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      pan: e.button === 2 || e.shiftKey,
      moved: false,
    }
    setDragging(true)
  }

  const handle3dPointerMove = e => {
    const canvas = canvas3dRef.current
    const e3 = engine3dRef.current
    if (!canvas || !e3) return
    const rect = canvas.getBoundingClientRect()
    const lx = e.clientX - rect.left
    const ly = e.clientY - rect.top
    const g = gesture3dRef.current
    if (g) {
      const dx = e.clientX - g.x
      const dy = e.clientY - g.y
      if (Math.hypot(e.clientX - g.startX, e.clientY - g.startY) > 4) g.moved = true
      g.x = e.clientX
      g.y = e.clientY
      if (g.pan) {
        const cam = e3.state.cam
        const panStep = cam.dist * 0.0018
        const cosY = Math.cos(cam.yaw)
        const sinY = Math.sin(cam.yaw)
        cam.tx -= dx * panStep * cosY
        cam.tz -= dx * panStep * sinY
        cam.ty += dy * panStep
      } else {
        e3.state.cam.yaw += dx * 0.0075
        e3.state.cam.pitch = Math.max(-1.25, Math.min(1.25, e3.state.cam.pitch + dy * 0.0065))
      }
      return
    }
    const hit = e3.hitTest(lx, ly, 10)
    if (hit !== hoverId) setHoverId(hit)
    canvas.style.cursor = hit ? 'pointer' : 'grab'
  }

  const handle3dPointerUp = e => {
    const g = gesture3dRef.current
    gesture3dRef.current = null
    setDragging(false)
    if (!g || g.moved) return
    const canvas = canvas3dRef.current
    const e3 = engine3dRef.current
    if (!canvas || !e3) return
    const rect = canvas.getBoundingClientRect()
    const hit = e3.hitTest(e.clientX - rect.left, e.clientY - rect.top, 11)
    if (hit) {
      if (selectedId === hit) {
        setSelectedId('')
        e3.flyHome(graph, rect.width, rect.height)
      } else {
        setSelectedId(hit)
        e3.flyToNode(graph, hit, rect.width, rect.height, true)
      }
    } else if (selectedId) {
      setSelectedId('')
      e3.flyHome(graph, rect.width, rect.height)
    }
  }

  return h(
    'div',
    { className: 'dnb-extmem-sky', 'data-sky-mode': mode },

    // Interactive Canvas Stage
    h(
      'div',
      { className: 'dnb-extmem-sky-stage', ref: stageRef },

      // Top-Center Floating Starfield Search Bar
      h(
        'div',
        { className: 'dnb-extmem-float-search', onPointerDown: e => e.stopPropagation() },
        h('input', {
          className: 'dnb-extmem-float-search-input',
          placeholder: bi('搜索人物、主题或记忆…', 'Search stars, rules, notes…'),
          value: searchQuery,
          onChange: e => setSearchQuery(e.target.value),
          onKeyDown: e => {
            if (e.key === 'Enter') triggerFocusMatch()
          },
        }),
        searchQuery
          ? h(
              React.Fragment,
              null,
              h('span', { className: 'dnb-extmem-search-hit' },
                graph.matchCount > 0 ? `${graph.matchCount} ${bi('命中', 'hit')}` : bi('0 命中', '0 hit')),
              h('button', {
                type: 'button',
                className: 'dnb-extmem-ctrl-btn',
                style: { minWidth: 20, height: 22, padding: '0 4px' },
                onClick: () => setSearchQuery(''),
              }, h(Icon, { name: 'x', size: 11 })),
            )
          : null,
        h('button', {
          type: 'button',
          className: 'dnb-extmem-float-search-btn',
          onClick: triggerFocusMatch,
        }, h(Icon, { name: 'search', size: 11.5 }), bi('检索图谱', 'Locate')),
      ),

      // 2D High-DPI Starfield Canvas OR 3D Deep-Space Galaxy Canvas + DOM Label Pool
      mode === '3d'
        ? h(
            React.Fragment,
            null,
            h('canvas', {
              ref: canvas3dRef,
              className: 'dnb-extmem-sky-canvas3d',
              'data-dragging': dragging ? '1' : '0',
              onContextMenu: e => e.preventDefault(),
              onPointerDown: handle3dPointerDown,
              onPointerMove: handle3dPointerMove,
              onPointerUp: handle3dPointerUp,
              onPointerLeave: () => { gesture3dRef.current = null; setDragging(false); setHoverId('') },
            }),
            h('div', { ref: labelLayer3dRef, className: 'dnb-extmem-space-labels', 'aria-hidden': 'true' }),
          )
        : h('canvas', {
            ref: canvas2dRef,
            className: 'dnb-extmem-sky-canvas2d',
            'data-dragging': dragging ? '1' : '0',
            onContextMenu: e => e.preventDefault(),
            onPointerDown: handle2dPointerDown,
            onPointerMove: handle2dPointerMove,
            onPointerUp: handle2dPointerUp,
            onPointerLeave: () => { gesture2dRef.current = null; setDragging(false); setHoverId('') },
          }),

      // Empty State Guide Card
      graph.nodes.length === 0
        ? h(
            'div',
            { className: 'dnb-extmem-empty-float', onPointerDown: e => e.stopPropagation() },
            h('div', { style: { fontSize: 12.5, fontWeight: 600 } },
              bi('星图尚在等待第一束光', 'Memory galaxy awaits its first star')),
            h('div', { style: { fontSize: 11, opacity: 0.78, lineHeight: 1.45 } },
              bi('点下方任一示例，或在列表右上角点「+」写下你的习惯与规矩。', 'Pick a starter below or click Add Note to light your first cluster.')),
            sampleNotes.length > 0
              ? h(
                  'div',
                  { style: { display: 'flex', flexWrap: 'wrap', gap: 5, justifyContent: 'center', marginTop: 2 } },
                  sampleNotes.map((sample, idx) =>
                    h('button', {
                      key: idx,
                      type: 'button',
                      className: 'dnb-mini-btn',
                      style: { fontSize: 10.5, textAlign: 'left' },
                      onClick: () => onQuickAddSample && onQuickAddSample(sample),
                    }, `+ ${String(sample).slice(0, 22)}${String(sample).length > 22 ? '…' : ''}`)),
                )
              : null,
          )
        : null,

      // Lightweight Hover Tooltip
      hoveredNode
        ? h(
            'div',
            { className: 'dnb-extmem-sky-tooltip' },
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 } },
              h('span', { style: { width: 7, height: 7, borderRadius: '50%', background: hoveredNode.color, boxShadow: `0 0 8px ${hoveredNode.color}` } }),
              h('span', { style: { fontWeight: 600 } }, bi(extMemCatMeta(hoveredNode.cat).labelZh, extMemCatMeta(hoveredNode.cat).labelEn)),
              h('span', { style: { opacity: 0.75, fontVariantNumeric: 'tabular-nums' } }, `${hoveredNode.vitality}%`),
              hoveredNode.pinned ? h('span', { style: { color: '#f0b95a', fontWeight: 600 } }, bi('常驻', 'Pinned')) : null,
            ),
            h('div', null, hoveredNode.item.text || hoveredNode.item.preview),
          )
        : null,

      // Bottom-Left Floating Category Legend Pill (auto-hides 0-count categories so it fits cleanly on 1 line)
      h(
        'div',
        { className: 'dnb-extmem-float-legend', onPointerDown: e => e.stopPropagation() },
        EXTMEM_CAT_ORDER.map(cat => {
          const m = extMemCatMeta(cat)
          const active = activeCategoryFilter === cat
          const cnt = catCounts.get(cat) || 0
          if (cnt === 0 && !active && graph.totalCount > 0) return null
          return h('button', {
            key: cat,
            type: 'button',
            className: 'dnb-extmem-legend-chip',
            'data-active': active ? '1' : '0',
            onClick: () => onCategoryFilterChange && onCategoryFilterChange(active ? 'all' : cat),
          },
          h('span', {
            className: 'dnb-extmem-legend-dot',
            style: { background: mode === '3d' ? m.spaceColor : m.color, color: mode === '3d' ? m.spaceColor : m.color },
          }),
          `${bi(m.labelZh, m.labelEn)}${cnt > 0 ? ` ${cnt}` : ''}`)
        }),
      ),

      // Bottom-Right Floating Controls (3D Space Controls + 2D Zoom/Replay)
      h(
        'div',
        { className: 'dnb-extmem-float-controls', onPointerDown: e => e.stopPropagation() },
        timelineOpen && graph.totalCount >= 2
          ? h(
              'div',
              { className: 'dnb-extmem-timeline-pop' },
              h('button', {
                type: 'button',
                className: 'dnb-extmem-ctrl-btn',
                onClick: () => {
                  if (playing) setPlaying(false)
                  else {
                    if (timelineRatio >= 0.99) setTimelineRatio(0.15)
                    setPlaying(true)
                  }
                },
              }, h(Icon, { name: playing ? 'stop' : 'play', size: 10.5 })),
              h('input', {
                type: 'range',
                min: 0.1,
                max: 1,
                step: 0.05,
                value: timelineRatio,
                className: 'dnb-extmem-timeline-slider',
                onChange: e => {
                  setPlaying(false)
                  setTimelineRatio(Number(e.target.value))
                },
              }),
              h('span', { style: { fontVariantNumeric: 'tabular-nums', minWidth: 32, textAlign: 'right' } }, `${graph.visibleCount}/${graph.totalCount}`),
            )
          : null,
        h(
          'div',
          { className: 'dnb-extmem-ctrl-bar' },
          onModeChange
            ? null
            : h(
                'div',
                { className: 'dnb-extmem-dim-seg' },
                h('button', {
                  type: 'button',
                  className: 'dnb-extmem-dim-btn',
                  'data-active': mode === '2d' ? '1' : '0',
                  onClick: () => setMode('2d'),
                }, bi('2D 平面', '2D')),
                h('button', {
                  type: 'button',
                  className: 'dnb-extmem-dim-btn',
                  'data-active': mode === '3d' ? '1' : '0',
                  onClick: () => setMode('3d'),
                }, bi('3D 星空', '3D')),
              ),
          h('button', {
            type: 'button',
            className: 'dnb-extmem-ctrl-btn',
            'data-active': motionEnabled ? '1' : '0',
            title: motionEnabled ? bi('暂停运转', 'Pause motion') : bi('继续运转', 'Resume motion'),
            onClick: () => setMotionEnabled(v => !v),
          },
          h('span', { className: 'dnb-extmem-ctrl-dot' }),
          motionEnabled ? bi('运转', 'Orbit') : bi('已暂停', 'Paused')),
          mode === '3d'
            ? h('button', {
                type: 'button',
                className: 'dnb-extmem-ctrl-btn',
                'data-active': showAllRelations ? '1' : '0',
                title: bi('显示全部星系间连线', 'Show all links'),
                onClick: () => setShowAllRelations(v => !v),
              },
              h('span', { className: 'dnb-extmem-ctrl-dot' }),
              bi('全部关系', 'All links'))
            : h('button', {
                type: 'button',
                className: 'dnb-extmem-ctrl-btn',
                'data-active': showLines ? '1' : '0',
                onClick: () => setShowLines(v => !v),
              }, bi('连线', 'Links')),
          graph.totalCount >= 2
            ? h('button', {
                type: 'button',
                className: 'dnb-extmem-ctrl-btn',
                'data-active': timelineOpen ? '1' : '0',
                title: bi('时间年轮回放', 'Timeline replay'),
                onClick: () => setTimelineOpen(v => !v),
              }, bi('年轮', 'Replay'))
            : null,
          mode === '2d'
            ? h(
                React.Fragment,
                null,
                h('button', {
                  type: 'button',
                  className: 'dnb-extmem-ctrl-btn',
                  title: bi('放大', 'Zoom in'),
                  onClick: () => {
                    const c = canvas2dRef.current
                    if (c) renderer2dRef.current?.zoomAt(c.clientWidth / 2, c.clientHeight / 2, 1.2)
                  },
                }, '+'),
                h('button', {
                  type: 'button',
                  className: 'dnb-extmem-ctrl-btn',
                  title: bi('缩小', 'Zoom out'),
                  onClick: () => {
                    const c = canvas2dRef.current
                    if (c) renderer2dRef.current?.zoomAt(c.clientWidth / 2, c.clientHeight / 2, 0.83)
                  },
                }, '−'),
              )
            : null,
          h('button', {
            type: 'button',
            className: 'dnb-extmem-ctrl-btn',
            title: bi('重置视角', 'Reset'),
            onClick: resetCamera,
          }, h(Icon, { name: 'refresh', size: 11 })),
        ),
      ),

      // Selected Star Floating Inspector Drawer (Non-modal, allows comparing stars directly)
      selectedNode
        ? h(
            'div',
            { className: 'dnb-extmem-inspector dnb-extmem-inspector-float', onPointerDown: e => e.stopPropagation() },
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 } },
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', minWidth: 0 } },
                h('span', {
                  className: 'dnb-extmem-cat-pill',
                  'data-active': '1',
                  style: { '--cat-color': mode === '3d' ? selectedNode.spaceColor : selectedNode.color, cursor: 'default', fontSize: 10.5 },
                },
                h('span', { className: 'dnb-extmem-cat-dot' }),
                bi(extMemCatMeta(selectedNode.cat).labelZh, extMemCatMeta(selectedNode.cat).labelEn)),
                h('span', { style: { fontSize: 10.5, opacity: 0.72, fontVariantNumeric: 'tabular-nums' } },
                  selectedNode.isSuperseded
                    ? bi('⚠️ 已替代', '⚠️ Superseded')
                    : (selectedNode.pinned ? bi('常驻 · 100%', 'Pinned · 100%') : `${selectedNode.vitality}%`)),
              ),
              h('button', {
                type: 'button',
                className: 'dnb-extmem-ctrl-btn',
                onClick: resetCamera,
              }, h(Icon, { name: 'x', size: 12 })),
            ),

            h('div', { className: 'dnb-extmem-vitalbar' },
              h('div', {
                className: 'dnb-extmem-vitalfill',
                style: {
                  width: `${selectedNode.vitality}%`,
                  background: extMemVitalityColor(selectedNode.vitality, selectedNode.pinned),
                },
              }),
            ),

            editingText !== null
              ? h(
                  'div',
                  { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
                  h('textarea', {
                    className: 'dnb-input',
                    rows: 3,
                    style: { width: '100%', padding: '7px 9px', fontSize: 11.5, lineHeight: 1.45, boxSizing: 'border-box' },
                    value: editingText,
                    onChange: e => setEditingText(e.target.value),
                  }),
                  h(
                    'div',
                    { style: { display: 'flex', gap: 6, justifyContent: 'flex-end' } },
                    h('button', {
                      type: 'button',
                      className: 'dnb-mini-btn',
                      onClick: () => setEditingText(null),
                    }, bi('取消', 'Cancel')),
                    h('button', {
                      type: 'button',
                      className: 'dnb-primary-btn',
                      style: { height: 26, padding: '0 10px', fontSize: 11 },
                      disabled: busyAction || !editingText.trim(),
                      onClick: async () => {
                        if (!onUpdateItem) return
                        setBusyAction(true)
                        try {
                          await onUpdateItem({ id: selectedNode.id, text: editingText.trim() })
                          setEditingText(null)
                        } finally {
                          setBusyAction(false)
                        }
                      },
                    }, bi('保存', 'Save')),
                  ),
                )
              : h('div', { style: { fontSize: 12, lineHeight: 1.58, wordBreak: 'break-word' } },
                  selectedNode.item.text || selectedNode.item.preview),

            selectedNode.item.date || selectedNode.item.hits > 0
              ? h('div', { style: { fontSize: 10.5, opacity: 0.68, display: 'flex', gap: 8 } },
                  selectedNode.item.date ? h('span', null, selectedNode.item.date) : null,
                  selectedNode.item.hits > 0 ? h('span', null, bi(`激活 ${selectedNode.item.hits} 次`, `${selectedNode.item.hits} recalls`)) : null)
              : null,

            writable && selectedNode.id
              ? h(
                  'div',
                  { className: 'dnb-extmem-cat-pills' },
                  EXTMEM_CAT_ORDER.map(cat => {
                    const m = extMemCatMeta(cat)
                    return h('button', {
                      key: cat,
                      type: 'button',
                      className: 'dnb-extmem-cat-pill',
                      style: { '--cat-color': mode === '3d' ? m.spaceColor : m.color, fontSize: 10, padding: '2px 7px' },
                      'data-active': selectedNode.cat === cat ? '1' : '0',
                      disabled: busyAction,
                      onClick: async () => {
                        if (!onUpdateItem || selectedNode.cat === cat) return
                        setBusyAction(true)
                        try { await onUpdateItem({ id: selectedNode.id, category: cat }) } finally { setBusyAction(false) }
                      },
                    }, h('span', { className: 'dnb-extmem-cat-dot' }), bi(m.labelZh, m.labelEn))
                  }),
                )
              : null,

            focusNeighbors.size > 1
              ? h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' } },
                  h('span', { style: { fontSize: 10, opacity: 0.72 } }, bi('关联星辰：', 'Linked:')),
                  [...focusNeighbors].filter(nid => nid !== selectedNode.id).slice(0, 4).map(nid => {
                    const nb = graph.nodeById.get(nid)
                    if (!nb) return null
                    return h('button', {
                      key: nid,
                      type: 'button',
                      className: 'dnb-mini-btn',
                      style: { fontSize: 10, padding: '2px 6px' },
                      onClick: () => focusStarById(nid),
                    }, nb.shortLabel)
                  }),
                )
              : null,

            selectedNode.isSuperseded && selectedNode.supersededBy
              ? h('div', {
                  style: {
                    fontSize: 11,
                    color: '#f59e0b',
                    background: 'rgba(245, 158, 11, 0.1)',
                    border: '1px solid rgba(245, 158, 11, 0.28)',
                    borderRadius: 7,
                    padding: '4px 8px',
                  },
                }, bi(`⚠️ 已被替代 → ${selectedNode.supersededBy}`, `⚠️ Superseded by → ${selectedNode.supersededBy}`))
              : null,

            writable && selectedNode.id
              ? h(
                  'div',
                  { style: { display: 'flex', gap: 5, flexWrap: 'wrap', paddingTop: 6, marginTop: 'auto', borderTop: '1px solid var(--dnb-border)' } },
                  h('button', {
                    type: 'button',
                    className: 'dnb-mini-btn',
                    'data-tone': 'accent',
                    disabled: busyAction || !onReinforce,
                    onClick: async () => {
                      if (!onReinforce) return
                      setBusyAction(true)
                      try { await onReinforce(selectedNode.id) } finally { setBusyAction(false) }
                    },
                  }, h(Icon, { name: 'bolt', size: 11 }), bi('强化', 'Boost')),
                  h('button', {
                    type: 'button',
                    className: 'dnb-mini-btn',
                    'data-tone': selectedNode.pinned ? 'amber' : undefined,
                    disabled: busyAction,
                    onClick: async () => {
                      if (!onTogglePin) return
                      setBusyAction(true)
                      try { await onTogglePin(selectedNode.id, !selectedNode.pinned) } finally { setBusyAction(false) }
                    },
                  }, h(Icon, { name: 'pin', size: 11 }), selectedNode.pinned ? bi('取消', 'Unpin') : bi('常驻', 'Pin')),
                  h('button', {
                    type: 'button',
                    className: 'dnb-mini-btn',
                    disabled: busyAction,
                    onClick: () => setEditingText(selectedNode.item.text || selectedNode.item.preview || ''),
                  }, h(Icon, { name: 'edit', size: 11 })),
                  h('button', {
                    type: 'button',
                    className: 'dnb-mini-btn',
                    style: { marginLeft: 'auto', color: 'var(--dnb-coral, #f28b88)' },
                    disabled: busyAction,
                    onClick: async () => {
                      if (!onForget) return
                      setBusyAction(true)
                      try {
                        await onForget(selectedNode.id)
                        setSelectedId('')
                      } finally {
                        setBusyAction(false)
                      }
                    },
                  }, h(Icon, { name: 'trash', size: 11 })),
                )
              : null,
          )
        : null,
    ),
  )
}

export function ExtMemDecayChart({ items = [], halfLifeDays = 21, onReinforce }) {
  const [pickedItem, setPickedItem] = React.useState(null)
  const W = 540
  const H = 196
  const padL = 36
  const padR = 16
  const padT = 18
  const padB = 28
  const plotW = W - padL - padR
  const plotH = H - padT - padB
  const maxDays = 60

  const xForDay = d => padL + (Math.max(0, Math.min(maxDays, d)) / maxDays) * plotW
  const yForPct = p => padT + (1 - Math.max(0, Math.min(100, p)) / 100) * plotH

  const { naturalPath, boostedPath, boostedArea } = React.useMemo(() => {
    const natPts = []
    const bstPts = []
    for (let d = 0; d <= maxDays; d += 2) {
      const rNat = Math.max(12, Math.round(Math.exp((-d * Math.LN2) / halfLifeDays) * 100))
      const rBst = Math.max(12, Math.round(Math.exp((-d * Math.LN2) / (halfLifeDays * 1.9)) * 100))
      natPts.push(`${xForDay(d).toFixed(1)},${yForPct(rNat).toFixed(1)}`)
      bstPts.push(`${xForDay(d).toFixed(1)},${yForPct(rBst).toFixed(1)}`)
    }
    const nPath = `M ${natPts.join(' L ')}`
    const bPath = `M ${bstPts.join(' L ')}`
    const bArea = `${bPath} L ${xForDay(maxDays).toFixed(1)},${yForPct(0).toFixed(1)} L ${xForDay(0).toFixed(1)},${yForPct(0).toFixed(1)} Z`
    return { naturalPath: nPath, boostedPath: bPath, boostedArea: bArea }
  }, [halfLifeDays])

  const plottedItems = (Array.isArray(items) ? items : []).slice(0, 24)

  return h(
    'div',
    { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
    h(
      'svg',
      { viewBox: `0 0 ${W} ${H}`, style: { width: '100%', height: 'auto', display: 'block', overflow: 'visible' } },
      h(
        'defs',
        null,
        h(
          'linearGradient',
          { id: 'dnbExtMemCurveFill', x1: '0%', y1: '0%', x2: '0%', y2: '100%' },
          h('stop', { offset: '0%', stopColor: '#8f9df8', stopOpacity: '0.24' }),
          h('stop', { offset: '100%', stopColor: '#8f9df8', stopOpacity: '0.02' }),
        ),
      ),

      [100, 72, 40, 12].map(pct =>
        h(
          'g',
          { key: pct },
          h('line', {
            x1: padL,
            y1: yForPct(pct),
            x2: W - padR,
            y2: yForPct(pct),
            stroke: pct === 40 ? 'rgba(230,184,101,0.34)' : 'var(--dnb-border, rgba(148,163,184,0.18))',
            strokeDasharray: pct === 100 ? undefined : '3 4',
            strokeWidth: 1,
          }),
          h('text', {
            x: padL - 6,
            y: yForPct(pct) + 3.5,
            textAnchor: 'end',
            fontSize: 9.5,
            fill: 'var(--dnb-text-3, #94a3b8)',
          }, `${pct}%`),
        )),

      [0, 15, 30, 45, 60].map(day =>
        h('text', {
          key: day,
          x: xForDay(day),
          y: H - 8,
          textAnchor: 'middle',
          fontSize: 9.5,
          fill: 'var(--dnb-text-3, #94a3b8)',
        }, day === 0 ? bi('今天', 'Today') : `${day}${bi('天', 'd')}`)),

      h('path', { d: boostedArea, fill: 'url(#dnbExtMemCurveFill)' }),
      h('path', { d: boostedPath, fill: 'none', stroke: '#8f9df8', strokeWidth: 2, strokeLinecap: 'round' }),
      h('path', { d: naturalPath, fill: 'none', stroke: '#5eb8e5', strokeWidth: 1.5, strokeDasharray: '5 4', opacity: 0.78 }),

      plottedItems.map((it, idx) => {
        const meta = extMemCatMeta(it.category)
        const d = Math.min(maxDays, Math.max(0, Number(it.daysSince) || 0))
        const px = xForDay(d)
        const py = yForPct(Number(it.vitality) || 80)
        const isSel = pickedItem && pickedItem.id === it.id
        return h(
          'g',
          {
            key: it.id || idx,
            style: { cursor: 'pointer' },
            onClick: () => setPickedItem(prev => (prev && prev.id === it.id ? null : it)),
          },
          it.pinned
            ? h('circle', { cx: px, cy: py, r: 7.2, fill: 'none', stroke: '#e6b865', strokeWidth: 1.3 })
            : null,
          h('circle', {
            cx: px,
            cy: py,
            r: isSel ? 5.8 : 4.2,
            fill: meta.color,
            stroke: isSel ? '#ffffff' : 'rgba(255,255,255,0.55)',
            strokeWidth: isSel ? 1.6 : 0.8,
          }),
        )
      }),
    ),

    h(
      'div',
      { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', fontSize: 10.5, color: 'var(--dnb-text-3)' } },
      h(
        'div',
        { style: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' } },
        h('span', null, h('span', { style: { color: '#5eb8e5' } }, '┈ '), bi(`自然遗忘（半衰期 ${halfLifeDays} 天）`, `Natural (H=${halfLifeDays}d)`)),
        h('span', null, h('span', { style: { color: '#8f9df8' } }, '━ '), bi('多次召回巩固曲线', 'Reinforced recall')),
      ),
      h('span', null, bi('点击散点查看或强化记忆', 'Click any dot to inspect')),
    ),

    pickedItem
      ? h(
          'div',
          {
            style: {
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              padding: '8px 10px',
              borderRadius: 9,
              border: '1px solid var(--dnb-border)',
              background: 'var(--dnb-surface-sub)',
              fontSize: 11.5,
            },
          },
          h('div', { style: { flex: 1, minWidth: 0 } },
            h('div', { style: { fontWeight: 550, color: 'var(--dnb-text)', wordBreak: 'break-word' } }, pickedItem.text || pickedItem.preview),
            h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', marginTop: 2 } },
              `${bi('当前活力', 'Vitality')} ${pickedItem.vitality}% · ${pickedItem.pinned ? bi('常驻不衰减', 'Pinned') : bi(`距上次活跃 ${pickedItem.daysSince || 0} 天`, `${pickedItem.daysSince || 0}d idle`)}`),
          ),
          !pickedItem.pinned && onReinforce
            ? h('button', {
                type: 'button',
                className: 'dnb-mini-btn',
                'data-tone': 'accent',
                onClick: () => {
                  void onReinforce(pickedItem.id)
                  setPickedItem(null)
                },
              }, h(Icon, { name: 'bolt', size: 11 }), bi('立即巩固', 'Boost'))
            : null,
        )
      : null,
  )
}
