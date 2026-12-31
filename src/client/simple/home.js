// @ts-check
import { syncTeam } from './team.js'
import { aggregateSimpleProgress, aggregateSimpleDecisions, SimpleProgressBar, SimpleDecisionStrip, isDuplicateSimpleStatusText } from './progress.js'
import { C4StagePipeline, C4LiveTopology, C4ProgressMetrics, C4LiveActivityFeed } from './stage-visuals.js'
import { C4StageInspector, C4ConclusionCard } from './stage-inspector.js'
import { C4TelemetryPill } from './telemetry-pill.js'
import { C4CollabRibbon, C4AutonomySwitch, c4CollabIsAwayManaged } from './collab-controls.js'
import { c4StageHumanLiveAction, deriveSimpleConsoleState, c4StagePlain, c4StageFormatFreshness, currentLeadConversation, leadReplyPreview, isPassiveUnboundJobWait } from './console-state.js'
import { C4DeliveredFilesCard } from './deliverables.js'
import { DirectStatus } from './direct-edit.js'
import { accessResults, ResultShelf } from './result-library.js'
import { ResultCard } from './result-card.js'
import { React, h } from '../react-runtime.js'
import { bi, chiefShortName } from '../i18n.js'
import { patch, focusSecInput, saveFontScale, saveClaudeFont, openSimpleDiyModal, clearCustomSkin, runtimeRefs } from '../store.js'
import { loadChiefView, updateSecConfig, submitChiefBar } from '../api/chief.js'
import { rollChiefBrandNickname } from '../utils.js'
import { Icon } from '../components/common.js'
import { CuiVoiceQuickSettings } from '../v3/voice-quick-settings.js'
import { copyText } from '../api.js'
import { EXPECTED_BACKEND_BUILD } from '../constants.js'

const QUICK_PROMPT_PREFIXES = [
  '补充一点要求：',
  '请调整配色风格：',
  '请补充更多细节：',
  '请把内容精简一些：',
  'Additional note: ',
  'Please adjust the color style: ',
  'Please add more details: ',
  'Please make the result more concise: ',
]

export function applyQuickPromptPrefix(current, prefix) {
  let rest = String(current || '')
  let stripped = true
  while (stripped) {
    stripped = false
    for (const p of QUICK_PROMPT_PREFIXES) {
      if (rest.startsWith(p)) {
        rest = rest.slice(p.length)
        stripped = true
        break
      }
    }
  }
  return String(prefix || '') + rest
}


function sampleCubicAxis(p0, p1, p2, p3, t) {
  const mt = 1 - t
  return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3
}

function sampleCubicDeriv(p0, p1, p2, p3, t) {
  const mt = 1 - t
  return 3 * mt * mt * (p1 - p0) + 6 * mt * t * (p2 - p1) + 3 * t * t * (p3 - p2)
}

function sampleRibbonPoint(x) {
  const clamped = Math.max(0, Math.min(720, x))
  // Centerline (i = 5.5) of the 12 flowing wave ribbons in StartHorizon
  const seg = clamped <= 320
    ? { x0: 0, x1: 150, x2: 188, x3: 320, y0: 98, y1: 46, y2: 70.5, y3: 95 }
    : { x0: 320, x1: 452, x2: 560, x3: 720, y0: 95, y1: 119.5, y2: 64.5, y3: 90 }
  let t = (clamped - seg.x0) / (seg.x3 - seg.x0)
  for (let i = 0; i < 6; i++) {
    const err = sampleCubicAxis(seg.x0, seg.x1, seg.x2, seg.x3, t) - clamped
    const dxdt = sampleCubicDeriv(seg.x0, seg.x1, seg.x2, seg.x3, t)
    if (Math.abs(dxdt) < 1e-4) break
    t = Math.max(0, Math.min(1, t - err / dxdt))
  }
  const y = sampleCubicAxis(seg.y0, seg.y1, seg.y2, seg.y3, t)
  const dxdt = sampleCubicDeriv(seg.x0, seg.x1, seg.x2, seg.x3, t)
  const dydt = sampleCubicDeriv(seg.y0, seg.y1, seg.y2, seg.y3, t)
  const dydx = Math.abs(dxdt) > 1e-4 ? dydt / dxdt : 0
  return { y, dydx }
}

const HORIZON_BASE_Y = sampleRibbonPoint(360).y

function evalHorizonTrack(dx) {
  const pt = sampleRibbonPoint(360 + dx)
  const dy = (pt.y - HORIZON_BASE_Y) * 0.62
  const tilt = Math.max(-13, Math.min(13, Math.atan(pt.dydx * 0.62) * (180 / Math.PI)))
  const needleBias = Math.max(-24, Math.min(24, dx * 0.085))
  return { dy, tilt, needleBias }
}

function rubberBandHorizon(raw) {
  const limit = 215
  const abs = Math.abs(raw)
  if (abs <= limit) return raw
  return Math.sign(raw) * (limit + Math.tanh((abs - limit) / 55) * 32)
}

function StartHorizon() {
  const svgRef = React.useRef(null)
  const sunRef = React.useRef(null)
  const dragRef = React.useRef({
    active: false,
    pointerId: null,
    startClientX: 0,
    lastClientX: 0,
    lastTime: 0,
    startDx: 0,
    dx: 0,
    vx: 0,
    moved: false,
    rafId: 0,
    clearTimer: 0,
  })

  const applyPose = (dx) => {
    const sun = sunRef.current
    if (!sun) return
    const needle = sun.querySelector('.cui-needle')
    if (Math.abs(dx) < 0.01) {
      sun.style.transform = ''
      sun.style.removeProperty('--cui-drag-dx')
      if (needle) needle.style.transform = ''
      return
    }
    const { dy, tilt, needleBias } = evalHorizonTrack(dx)
    sun.style.transform = 'translate(' + dx.toFixed(2) + 'px, ' + dy.toFixed(2) + 'px) rotate(' + tilt.toFixed(2) + 'deg)'
    sun.style.setProperty('--cui-drag-dx', dx.toFixed(2))
    if (needle) needle.style.transform = 'rotate(' + (28 + needleBias).toFixed(2) + 'deg)'
  }

  const prefersStill = () => {
    const svg = svgRef.current
    if (svg && svg.closest && svg.closest('[data-motion="still"]')) return true
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  }

  const cancelSpring = () => {
    const st = dragRef.current
    if (st.rafId) {
      cancelAnimationFrame(st.rafId)
      st.rafId = 0
    }
  }

  const startSpringBack = () => {
    cancelSpring()
    const st = dragRef.current
    if (prefersStill() || Math.abs(st.dx) < 0.25) {
      st.dx = 0
      st.vx = 0
      applyPose(0)
      return
    }
    let lastTs = 0
    const k = 260
    const c = 27
    const step = (ts) => {
      if (!lastTs) lastTs = ts
      const dt = Math.min(0.032, Math.max(0.001, (ts - lastTs) / 1000))
      lastTs = ts
      const acc = -k * st.dx - c * st.vx
      st.vx += acc * dt
      st.dx += st.vx * dt
      if (Math.abs(st.dx) < 0.25 && Math.abs(st.vx) < 1.2) {
        st.dx = 0
        st.vx = 0
        st.rafId = 0
        applyPose(0)
        return
      }
      applyPose(st.dx)
      st.rafId = requestAnimationFrame(step)
    }
    st.rafId = requestAnimationFrame(step)
  }

  React.useEffect(() => () => {
    cancelSpring()
    if (dragRef.current.clearTimer) {
      clearTimeout(dragRef.current.clearTimer)
      dragRef.current.clearTimer = 0
    }
  }, [])

  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const sun = sunRef.current
    if (!sun) return
    cancelSpring()
    const st = dragRef.current
    st.active = true
    st.pointerId = e.pointerId
    st.startClientX = e.clientX
    st.lastClientX = e.clientX
    st.lastTime = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()
    st.startDx = st.dx
    st.vx = 0
    st.moved = false
    if (st.clearTimer) {
      clearTimeout(st.clearTimer)
      st.clearTimer = 0
    }
    delete sun.dataset.cuiJustDragged
    sun.dataset.dragging = '1'
    if (typeof e.currentTarget.setPointerCapture === 'function') {
      try { e.currentTarget.setPointerCapture(e.pointerId) } catch (_) {}
    }
    e.stopPropagation()
  }

  const onPointerMove = (e) => {
    const st = dragRef.current
    if (!st.active || st.pointerId !== e.pointerId) return
    const svg = svgRef.current
    if (!svg) return
    const rect = svg.getBoundingClientRect()
    const scaleX = rect.width > 1 ? 720 / rect.width : 1
    const rawDelta = (e.clientX - st.startClientX) * scaleX
    if (!st.moved && Math.abs(e.clientX - st.startClientX) > 5) st.moved = true
    const nextDx = rubberBandHorizon(st.startDx + rawDelta)
    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()
    const dt = Math.max(0.008, (now - st.lastTime) / 1000)
    const instV = (nextDx - st.dx) / dt
    st.vx = Math.max(-900, Math.min(900, st.vx * 0.4 + instV * 0.6))
    st.dx = nextDx
    st.lastClientX = e.clientX
    st.lastTime = now
    applyPose(nextDx)
    e.stopPropagation()
  }

  const finishDrag = (e) => {
    const st = dragRef.current
    if (!st.active || (e && st.pointerId !== null && e.pointerId !== st.pointerId)) return
    const sun = sunRef.current
    st.active = false
    if (e && e.currentTarget && typeof e.currentTarget.releasePointerCapture === 'function' && st.pointerId !== null) {
      try { e.currentTarget.releasePointerCapture(st.pointerId) } catch (_) {}
    }
    st.pointerId = null
    if (sun) {
      delete sun.dataset.dragging
      if (st.moved) {
        sun.dataset.cuiJustDragged = '1'
        st.clearTimer = setTimeout(() => {
          if (sunRef.current) delete sunRef.current.dataset.cuiJustDragged
          st.clearTimer = 0
        }, 120)
      }
    }
    startSpringBack()
  }

  return h('svg', { ref: svgRef, className: 'c4-horizon', viewBox: '0 0 720 122', fill: 'none', stroke: 'currentColor' },
    h('defs', null,
      h('linearGradient', { id: 'c4-horizon-fade-g', x1: '0%', y1: '0%', x2: '100%', y2: '0%' },
        h('stop', { offset: '0%', stopColor: 'white', stopOpacity: 0 }),
        h('stop', { offset: '14%', stopColor: 'white', stopOpacity: 1 }),
        h('stop', { offset: '86%', stopColor: 'white', stopOpacity: 1 }),
        h('stop', { offset: '100%', stopColor: 'white', stopOpacity: 0 })),
      h('mask', { id: 'c4-horizon-wave-mask', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 720, height: 122 },
        h('rect', { x: 0, y: 0, width: 720, height: 122, fill: 'url(#c4-horizon-fade-g)', stroke: 'none' }))),
    h('g', { className: 'c4-horizon-waves', 'aria-hidden': 'true', mask: 'url(#c4-horizon-wave-mask)' },
      [[125,39],[269,24],[459,48],[611,32]].map(([x,y], idx) => h('path',{key:x,className:'cui-horizon-star',style:{animationDelay:(idx*1.1)+'s'},transform:'translate('+x+' '+y+')',d:'M-5 0Q0 0 0-6Q0 0 5 0Q0 0 0 6Q0 0-5 0',opacity:.56})),
      Array.from({ length: 12 }, (_,i) => h('path', { key:i,
        d: 'M0 98 C150 '+(90-i*8)+' 188 '+(10+i*11)+' 320 '+(84+i*2)+' S560 '+(4+i*11)+' 720 90',
        opacity: .14 + i * .029 })),
      h('path', { d:'M32 89 Q170 123 300 92 T560 88 T710 98', strokeDasharray:'3 6', opacity:.6 })),
    h('g', {
      ref: sunRef,
      className: 'c4-sun',
      role: 'slider',
      tabIndex: -1,
      'aria-label': bi('按住左右拖动指南针，松开自动回位', 'Drag the compass along the waves; release to spring back'),
      onPointerDown,
      onPointerMove,
      onPointerUp: finishDrag,
      onPointerCancel: finishDrag,
    },
      h('circle', { className: 'cui-horizon-halo', cx: 360, cy: 66, r: 49, opacity: .36, strokeDasharray: '1 4' }),
      h('circle', { cx: 360, cy: 66, r: 34, fill: 'var(--c4-bg)', fillOpacity: .86, stroke: 'none' }),
      h('path', { d: 'M300 66H320 M400 66H420 M360 9V23 M360 109V120', opacity: .62 }),
      h('g', { transform: 'translate(324 30)' }, h(Icon, { name: 'compass', size: 72 }))))
}

const StableResult = React.memo ? React.memo(ResultCard) : ResultCard
const StableShelf = React.memo ? React.memo(ResultShelf) : ResultShelf

export function SimpleHeader({
  view,
  board,
  name,
  version = EXPECTED_BACKEND_BUILD,
  githubStarNode = null,
  dotState = 'idle',
  brandNameNode = null,
  isPage,
  onLayout,
  onClose,
  onExpert,
  onOpenModelSlot,
  onOpenCollab,
  onResetChat,
  themes,
  onTheme,
  v3Theme = '',
  onClaudeFont = null,
  onOpenDiy = null,
  onClearDiy = null,
  onFontScale = null,
  onUpdateConfig = null,
  onToggleSession,
  onStopActive,
  onResumeStopped,
  onRestoreSafetyGuard,
  onAuditLog,
}) {
  const [prefsOpen, setPrefsOpen] = React.useState(false)
  const [prefsTab, setPrefsTab] = React.useState('appearance')
  const [confirmReset, setConfirmReset] = React.useState(false)
  const [nameDraft, setNameDraft] = React.useState(() => String((view.chiefMeta && view.chiefMeta.chiefName) || '').trim())
  const [open, setOpen] = React.useState(false)
  React.useEffect(() => {
    setNameDraft(String((view.chiefMeta && view.chiefMeta.chiefName) || '').trim())
  }, [view.chiefMeta && view.chiefMeta.chiefName])
  React.useEffect(() => {
    if (!open || prefsOpen) setConfirmReset(false)
  }, [open, prefsOpen])
  const anchor = React.useRef(null)
  const opener = React.useRef(null)
  const menuRef = React.useRef(null)
  const toggleMenu = (event, settings) => {
    opener.current = event.currentTarget
    setConfirmReset(false)
    setOpen(!open || settings !== prefsOpen)
    setPrefsOpen(settings)
  }
  React.useLayoutEffect(() => {
    if (!open || !menuRef.current) return
    const menu = menuRef.current
    const root = menu.closest('.c4-root')
    const fit = () => {
      if (root) menu.style.maxHeight = Math.max(0, root.getBoundingClientRect().bottom - menu.getBoundingClientRect().top - 12) + 'px'
    }
    fit()
    const observer = typeof ResizeObserver === 'function' && root ? new ResizeObserver(fit) : null
    if (observer) observer.observe(root)
    menuRef.current.scrollTop = 0
    menuRef.current.querySelector('button')?.focus({ preventScroll: true })
    return () => observer?.disconnect()
  }, [open, prefsOpen])
  React.useEffect(() => {
    if (!open) return undefined
    const outside = e => {
      if (!anchor.current?.contains(e.target)) {
        setOpen(false)
        setConfirmReset(false)
      }
    }
    const onEsc = e => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setConfirmReset(false)
        setOpen(false)
        opener.current?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', onEsc)
    }
  }, [open])

  const meta = view.chiefMeta || {}
  const headerState = deriveSimpleConsoleState({ view, board })
  const sessionEnabled = headerState.sessionEnabled
  const teamRunning = view.c4Team?.sid === view.sessionId && ['running', 'decision'].includes(view.c4Team?.run?.status)
  const isStopped = headerState.isStopped
  const isManaged = headerState.isManaged
  const canStop = Boolean(view.sessionId && sessionEnabled && (teamRunning || isManaged))
  const guardReminder = meta.safetyGuardReminder || view.secView?.safetyGuardReminder
  const hasCustomCollab = headerState.hasCustomCollab
  const hasBookOpen = Boolean(view.c4Shelf || view.c4Output)
  const hasChatOrWork = Boolean(
    (view.secView?.chat?.length > 0)
    || (view.secLatestReply && (!view.secLatestReply.sessionId || view.secLatestReply.sessionId === view.sessionId))
    || (Array.isArray(board?.tasks) && board.tasks.length > 0)
    || (Array.isArray(meta.pendingApprovals) && meta.pendingApprovals.some(a => a && a.status === 'pending'))
    || Boolean(meta.pendingElevation && meta.pendingElevation.status === 'pending')
    || Boolean(board?.cursor && (board.cursor.step || board.cursor.next || board.cursor.blocked))
    || hasBookOpen,
  )

  const item = (label, action, glyph, opts = {}) => h('button', {
    type: 'button',
    'data-menu-item': opts.id,
    onClick: () => {
      if (!opts.keepOpen) setOpen(false)
      action()
    },
  }, glyph && h(Icon, { name: glyph, size: 15 }), label)

  const icon = (label, glyph, action, props = {}) => h('button', {
    type: 'button', title: label, 'aria-label': label, onClick: action, ...props,
  }, h(Icon, { name: glyph, size: 16 }), props['data-caption'] && h('span', { className: 'c4-tool-label' }, props['data-caption']))

  return h('header', { className: 'c4-head' },
    h('div', { className: 'c4-head-brand' },
      h('span', { className: 'c4-head-mark', 'aria-hidden': 'true' },
        h(Icon, { name: 'compass', size: 24, className: 'cui-bearing is-' + (dotState || 'idle') })),
      brandNameNode || h('span', { className: 'c4-head-name' }, name),
      version ? h('span', {
        className: 'c4-head-ver',
        'data-c4-ver': '1',
        title: bi(`当前版本 v${version}`, `Version v${version}`),
      }, `v${version}`) : null,
      githubStarNode),
    view.sessionId && sessionEnabled && h(C4AutonomySwitch, { view, compact: true, onStopManaged: onStopActive }),
    view.sessionId && sessionEnabled && !view.c4Output && (() => {
      const libCount = Math.max(0, Number(view.secView?.librarySummary?.count ?? meta.librarySummary?.count ?? 0) || 0)
      const isShelfOpen = Boolean(view.c4Shelf && view.c4Shelf.sid === view.sessionId)
      return h('button', {
        type: 'button',
        className: 'c4-head-library',
        'aria-expanded': isShelfOpen,
        'data-active': isShelfOpen ? '1' : '0',
        title: isShelfOpen ? bi('关闭作品库', 'Close library') : bi('打开作品库', 'Open library'),
        'aria-label': isShelfOpen ? bi('关闭作品库', 'Close library') : bi('打开作品库', 'Open library'),
        'data-caption': bi('作品库', 'Library'),
        onClick: () => (isShelfOpen ? patch({ c4Shelf: null }) : void accessResults('list')),
      },
        h(Icon, { name: 'layers', size: 16 }),
        h('span', { className: 'c4-tool-label' }, bi('作品库', 'Library')),
        libCount > 0 ? h('span', { className: 'c4-head-lib-count', 'data-c4-lib-count': String(libCount) }, String(libCount)) : null)
    })(),
    onOpenCollab && icon(
      bi('能力与协同', 'Capabilities'),
      'network',
      () => onOpenCollab(''),
      { className: 'c4-head-collab' + (hasCustomCollab ? ' has-active' : ''), 'data-c4-open-collab': '1', 'data-caption': bi('协同', 'Team') },
    ),
    h('div', {
      ref: anchor, className: 'c4-tools',
      onKeyDown: e => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation()
          setConfirmReset(false)
          setOpen(false)
          opener.current?.focus()
        }
      },
      onBlur: e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false) },
    },
      icon(bi('手感与偏好', 'Preferences'), 'settings', e => toggleMenu(e, true), {
        'data-caption': bi('设置', 'Settings'), 'aria-expanded': open && prefsOpen,
      }),
      icon(bi('更多选项', 'More options'), 'more', e => toggleMenu(e, false), { 'aria-expanded': open && !prefsOpen }),
      open && h('div', { className: 'c4-menu', ref: menuRef, 'data-settings': prefsOpen, role: 'group',
        'aria-label': prefsOpen ? bi('设置', 'Settings') : bi('更多选项', 'More options') },
        !prefsOpen && (() => {
          const showCompactLibrary = Boolean(!isPage && view.sessionId && sessionEnabled && !view.c4Shelf)
          const showCompactCollab = Boolean(!isPage && onOpenCollab)
          return h(React.Fragment, null,
            showCompactLibrary && item(bi('作品库', 'Library'), () => accessResults('list'), 'layers', { id: 'library' }),
            showCompactCollab && item(bi('能力与协同', 'Capabilities'), () => onOpenCollab(''), 'network', { id: 'collab' }),
            (showCompactLibrary || showCompactCollab) && h('hr'),
            canStop && onStopActive && item(teamRunning ? (isManaged ? bi('停止团队并结束托管', 'Stop team and exit managed mode') : bi('停止团队任务', 'Stop team task')) : bi('结束托管', 'End managed mode'), onStopActive, 'stop', { id: 'stop' }),
            view.sessionId && sessionEnabled && isStopped && onResumeStopped &&
              item(bi('继续执行', 'Resume'), onResumeStopped, 'refresh', { id: 'resume' }),
            onAuditLog && item(bi('安全记录', 'Safety log'), onAuditLog, 'fileText', { id: 'audit-log' }),
            item(bi('切换到专家模式', 'Switch to Expert'), onExpert, 'sliders', { id: 'expert' }),
            view.sessionId && sessionEnabled && hasChatOrWork && onResetChat && h('hr'),
            view.sessionId && sessionEnabled && hasChatOrWork && onResetChat && (
              confirmReset
                ? h('div', { className: 'c4-menu-confirm', 'data-c4-reset-confirm-box': '1', role: 'alertdialog', 'aria-label': bi('确认清空对话', 'Confirm clear chat') },
                    h('p', { className: 'c4-menu-confirm-text' },
                      bi('将清空本对话的参谋记录与任务看板，无法撤销（不影响已保存文件）。', 'Clears Chief chat & task board for this session. Cannot be undone (saved files stay intact).')),
                    h('div', { className: 'c4-menu-confirm-ops' },
                      h('button', {
                        type: 'button',
                        className: 'c4-menu-confirm-cancel',
                        'data-c4-reset-cancel': '1',
                        onClick: () => setConfirmReset(false),
                      }, bi('取消', 'Cancel')),
                      h('button', {
                        type: 'button',
                        className: 'c4-menu-confirm-danger',
                        'data-c4-reset-confirm': '1',
                        onClick: () => {
                          setConfirmReset(false)
                          setOpen(false)
                          onResetChat()
                        },
                      }, bi('确认清空', 'Clear'))))
                : item(bi('清空当前对话', 'Clear chat'), () => setConfirmReset(true), 'trash', { id: 'reset-chat', keepOpen: true })))
        })(),
        prefsOpen && h('div', { className: 'c4-prefs-head' },
          h('span', { className: 'c4-prefs-title' }, h(Icon, { name: 'settings', size: 14 }), bi('设置', 'Settings')),
          h('button', {
            type: 'button',
            className: 'c4-prefs-close',
            'aria-label': bi('关闭设置', 'Close settings'),
            onClick: () => setOpen(false),
          }, h(Icon, { name: 'x', size: 14 }))),
        prefsOpen && h('div', { className: 'c4-prefs-tabs', role: 'tablist', 'aria-label': bi('设置分类', 'Settings sections') },
          [
            { key: 'appearance', label: bi('外观', 'Appearance') },
            { key: 'voice', label: bi('语音', 'Voice') },
            { key: 'general', label: bi('偏好与安全', 'Safety & Prefs') },
          ].map(tab => h('button', {
            key: tab.key,
            type: 'button',
            role: 'tab',
            className: 'c4-prefs-tab',
            'data-c4-prefs-tab': tab.key,
            'aria-selected': prefsTab === tab.key,
            'data-active': prefsTab === tab.key ? '1' : '0',
            onClick: () => setPrefsTab(tab.key),
          }, tab.label))),
        prefsOpen && (() => {
          const activeTheme = themes?.find(t => t.active)
          const currentThemeKey = v3Theme || activeTheme?.key || ''
          const isCustomDiy = Boolean(view.uiSkin === 'custom' && view.customSkin)
          const currentSkinLabel = isCustomDiy
            ? bi(`DIY · ${view.customSkin.name || '自定义'}`, `DIY · ${view.customSkin.name || 'Custom'}`)
            : (activeTheme?.label || bi('默认', 'Default'))
          const applyClaudeFont = onClaudeFont || saveClaudeFont
          const handleOpenDiy = onOpenDiy || openSimpleDiyModal
          const handleClearDiy = onClearDiy || (() => clearCustomSkin())
          const curScale = view.fontScale || 'standard'
          const curClaudeFont = view.claudeFont || 'official'
          const applyScale = onFontScale || saveFontScale
          const saveCfg = onUpdateConfig || updateSecConfig
          return h('div', { className: 'c4-menu-prefs', 'data-c4-prefs-panel': '1' },
            prefsTab === 'appearance' && h(React.Fragment, null,
              h('div', { className: 'c4-skin-center', 'data-c4-skin-center': '1' },
                h('div', { className: 'c4-skin-head' },
                  h('span', { className: 'c4-skin-title' }, h(Icon, { name: 'palette', size: 13 }), bi('主题', 'Themes')),
                  h('span', { className: 'c4-skin-current' }, currentSkinLabel)),
                h('div', { className: 'c4-skin-grid' },
                  (themes || []).map(t => {
                    const isAct = Boolean(!isCustomDiy && t.active)
                    return h('button', {
                      key: t.key,
                      type: 'button',
                      className: 'c4-skin-tile',
                      'data-quick-theme': t.key,
                      'data-active': isAct ? '1' : '0',
                      'aria-pressed': isAct,
                      onClick: () => {
                        onTheme(t.key)
                      },
                    },
                      h('span', { className: 'c4-skin-dot', 'data-skin-key': t.key, 'aria-hidden': 'true' }),
                      h('span', { className: 'c4-skin-label' }, t.label),
                      isAct ? h('span', { className: 'c4-menu-check', 'aria-hidden': 'true' }, h(Icon, { name: 'check', size: 12 })) : null)
                  })),
                currentThemeKey === 'linen' && !isCustomDiy && h('div', { className: 'c4-menu-pref-row' },
                  h('span', null, bi('纸感字体', 'Paper font')),
                  h('div', { className: 'c4-menu-seg' },
                    [
                      { key: 'official', label: bi('衬线混排', 'Serif') },
                      { key: 'system', label: bi('纯无衬线', 'Sans') },
                    ].map(cf => h('button', {
                      key: cf.key,
                      type: 'button',
                      'data-c4-claude-font': cf.key,
                      'aria-pressed': curClaudeFont === cf.key,
                      'data-active': curClaudeFont === cf.key ? '1' : '0',
                      onClick: () => applyClaudeFont(cf.key),
                    }, cf.label)))),
                h('div', { className: 'c4-diy-row', 'data-c4-diy-center': '1' },
                  h('button', {
                    type: 'button',
                    className: 'c4-diy-btn',
                    'data-c4-open-diy': '1',
                    'data-active': isCustomDiy ? '1' : '0',
                    onClick: () => { setOpen(false); handleOpenDiy() },
                  },
                    h(Icon, { name: 'sliders', size: 13 }),
                    h('span', null, bi('自定义主题', 'Custom theme')),
                    h('span', { className: 'c4-diy-sub' }, bi('调色 · 壁纸', 'Color · BG'))),
                  isCustomDiy && h('button', {
                    type: 'button',
                    className: 'c4-menu-mini-btn',
                    'data-c4-clear-diy': '1',
                    onClick: () => handleClearDiy(),
                  }, bi('恢复预设', 'Reset')))),
              h('hr'),
              h('div', { className: 'c4-menu-pref-row' },
                h('span', null, bi('界面字号', 'Text size')),
                h('div', { className: 'c4-menu-seg' },
                  [
                    { key: 'compact', label: bi('紧凑', 'Compact') },
                    { key: 'standard', label: bi('标准', 'Std') },
                    { key: 'large', label: bi('大字', 'Large') },
                  ].map(opt => h('button', {
                    key: opt.key,
                    type: 'button',
                    'data-c4-font-scale': opt.key,
                    'aria-pressed': curScale === opt.key,
                    'data-active': curScale === opt.key ? '1' : '0',
                    onClick: () => applyScale(opt.key),
                  }, opt.label))))),
            prefsTab === 'voice' && h(CuiVoiceQuickSettings, { view, surface: 'popover', onSaveConfig: saveCfg }),
            prefsTab === 'general' && h(React.Fragment, null,
              h('span', { className: 'c4-pref-title' }, bi('助手称呼', 'Assistant name')),
              h('div', { className: 'c4-menu-name-row' },
                h('input', {
                  type: 'text',
                  className: 'c4-menu-name-input',
                  maxLength: 24,
                  'aria-label': bi('助手称呼', 'Assistant name'),
                  placeholder: bi('自定义称呼…', 'Custom name…'),
                  value: nameDraft,
                  onChange: e => setNameDraft(e.target.value),
                  onKeyDown: e => {
                    if (e.key === 'Enter' && !e.nativeEvent?.isComposing && !e.isComposing) void saveCfg({ chiefName: nameDraft.trim() })
                  },
                }),
                h('button', {
                  type: 'button',
                  className: 'c4-menu-mini-btn',
                  onClick: () => void saveCfg({ chiefName: nameDraft.trim() }),
                }, bi('保存', 'Save')),
                h('button', {
                  type: 'button',
                  className: 'c4-menu-mini-btn',
                  onClick: () => {
                    const rolled = rollChiefBrandNickname('', nameDraft)
                    setNameDraft(rolled)
                    void saveCfg({ chiefName: rolled })
                  },
                }, bi('随一个', 'Roll'))),
              h('hr'),
              h('span', { className: 'c4-pref-title' }, bi('安全与交付', 'Safety and delivery')),
              h('div', { className: 'c4-menu-pref-row' },
                h('span', null, bi('安全保护（高危拦截）', 'Safety guard')),
                h('button', {
                  type: 'button',
                  className: 'c4-menu-mini-btn',
                  'aria-label': bi('安全保护（高危拦截）', 'Safety guard'),
                  'data-c4-safety-toggle': '1',
                  'aria-pressed': Boolean(meta.globalSafetyGuardEnabled !== false && meta.sessionSafetyGuardEnabled !== false && meta.tacticalModes?.safetyGuardEnabled !== false),
                  onClick: () => {
                    const globalOn = meta.globalSafetyGuardEnabled !== false
                    const curOn = Boolean(globalOn && meta.sessionSafetyGuardEnabled !== false && meta.tacticalModes?.safetyGuardEnabled !== false)
                    if (curOn) {
                      setOpen(false)
                      patch({
                        safetyGuardModalOpen: true,
                        safetyGuardModalScope: 'session',
                        safetyGuardAgreed: false,
                        safetyGuardPauseWalls: Array.isArray(view.guardWalls) && view.guardWalls.some(w => w && w.activeNow),
                      })
                    } else {
                      void saveCfg({
                        ...(!globalOn ? { globalSafetyGuardEnabled: true } : {}),
                        tacticalModes: { safetyGuardEnabled: true },
                      })
                    }
                  },
                }, Boolean(meta.globalSafetyGuardEnabled !== false && meta.sessionSafetyGuardEnabled !== false && meta.tacticalModes?.safetyGuardEnabled !== false) ? bi('已开启', 'On') : bi('已关闭', 'Off'))),
              h('div', { className: 'c4-menu-pref-row' },
                h('span', null, bi('交付时清理中间产物', 'Clean temp files')),
                h('button', {
                  type: 'button',
                  className: 'c4-menu-mini-btn',
                  'aria-label': bi('交付时清理中间产物', 'Clean temp files'),
                  'data-c4-clean-artifacts': '1',
                  'aria-pressed': meta.tacticalModes?.cleanIntermediateArtifacts !== false,
                  onClick: () => {
                    const curClean = meta.tacticalModes?.cleanIntermediateArtifacts !== false
                    void saveCfg({ tacticalModes: { cleanIntermediateArtifacts: !curClean } })
                  },
                }, meta.tacticalModes?.cleanIntermediateArtifacts !== false ? bi('已开启', 'On') : bi('已关闭', 'Off'))),
              h('p', { className: 'c4-menu-maint-note', 'data-c4-auto-maint-note': '1' },
                bi('点击进展下方的用量条，可调整对话压缩方式。', 'Open the usage bar under Progress to change compression settings.'))))
        })())),
    icon(isPage ? bi('切回右侧栏', 'Sidebar') : bi('全屏打开', 'Full page'), isPage ? 'sidebarRight' : 'maximize', onLayout),
    icon(isPage ? bi('回到对话', 'Back to chat') : bi('收起面板', 'Close panel'), 'x', onClose))
}

export const C4_SPLIT_STORAGE_KEY = 'dsh-chief:c4-split-pct'
/**
 * Clamp Full-Page split pane left column percentage safely within [32, 68].
 * @param {unknown} value
 * @returns {number}
 */
export function c4ClampSplitPct(value) {
  const num = Number(value)
  if (!Number.isFinite(num)) return 48
  return Math.min(68, Math.max(32, Math.round(num * 10) / 10))
}
function readSavedSplitPct() {
  try {
    const raw = typeof window !== 'undefined' ? window?.localStorage?.getItem(C4_SPLIT_STORAGE_KEY) : null
    if (raw == null || raw === '') return 48
    return c4ClampSplitPct(raw)
  } catch {
    return 48
  }
}

export function SimpleConversation({
  view,
  board,
  composer,
  feed,
  displayedTurns = [],
  allTurns = [],
  onExpandAllTurns = null,
  isPage = false,
  v3Theme = 'class',
  onOpenCollab,
  onToggleSession,
  onStopManaged,
  onResumeStopped,
  onRestoreSafetyGuard,
}) {
  if (view.secView?.sessionId && view.secView.sessionId !== view.sessionId) {
    view = { ...view, secView: null }
    feed = null
    displayedTurns = []
    allTurns = []
  }
  const [recallOpen, setRecallOpen] = React.useState(false)
  const flowRef = React.useRef(null)
  const deliverDeckRef = React.useRef(null)
  const [awayFromLatest, setAwayFromLatest] = React.useState(false)
  const [phaseIndex, setPhaseIndex] = React.useState(-1)
  const [inspector, setInspector] = React.useState(null)
  const decisionRef = React.useRef(null)
  const pendingJumpTurnIdRef = React.useRef('')
  const reveal = el => {
    if (!el) return
    const still = el.closest('.c4-root')?.dataset.motion === 'still' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ block: 'nearest', behavior: still ? 'instant' : 'smooth' })
    el.focus({ preventScroll: true })
  }
  const jumpToTurnId = React.useCallback((turnId, fallbackIndex = -1) => {
    const els = feedRef.current ? Array.from(feedRef.current.querySelectorAll('.cui-simple-qa-q')) : []
    const matched = turnId ? els.find(el => el.dataset && el.dataset.turnId === turnId) : null
    if (matched) { reveal(matched); return }
    if (turnId && typeof onExpandAllTurns === 'function') {
      pendingJumpTurnIdRef.current = turnId
      onExpandAllTurns()
      return
    }
    if (fallbackIndex >= 0 && els[fallbackIndex]) reveal(els[fallbackIndex])
  }, [onExpandAllTurns])
  const [deliverFlash, setDeliverFlash] = React.useState(false)
  const [splitPct, setSplitPct] = React.useState(() => readSavedSplitPct())
  const [resizingSplit, setResizingSplit] = React.useState(false)
  const pageGridRef = React.useRef(null)
  const splitDragRef = React.useRef(false)
  const flashTimerRef = React.useRef(null)
  React.useEffect(() => () => { if (flashTimerRef.current) clearTimeout(flashTimerRef.current) }, [])
  const persistSplitPct = React.useCallback(next => {
    const clamped = c4ClampSplitPct(next)
    setSplitPct(clamped)
    try {
      if (typeof window !== 'undefined') window?.localStorage?.setItem(C4_SPLIT_STORAGE_KEY, String(clamped))
    } catch {}
  }, [])
  const handleSplitPointerDown = React.useCallback(e => {
    if (e.button !== undefined && e.button !== 0) return
    splitDragRef.current = true
    setResizingSplit(true)
    e.currentTarget?.setPointerCapture?.(e.pointerId)
    e.preventDefault?.()
  }, [])
  const handleSplitPointerMove = React.useCallback(e => {
    if (!splitDragRef.current || !pageGridRef.current) return
    const rect = pageGridRef.current.getBoundingClientRect()
    if (!rect || rect.width <= 0) return
    const pct = ((e.clientX - rect.left) / rect.width) * 100
    setSplitPct(c4ClampSplitPct(pct))
  }, [])
  const handleSplitPointerEnd = React.useCallback(e => {
    if (!splitDragRef.current) return
    splitDragRef.current = false
    setResizingSplit(false)
    if (e?.currentTarget?.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture?.(e.pointerId)
    }
    if (pageGridRef.current && typeof e?.clientX === 'number') {
      const rect = pageGridRef.current.getBoundingClientRect()
      if (rect && rect.width > 0) {
        persistSplitPct(((e.clientX - rect.left) / rect.width) * 100)
        return
      }
    }
    persistSplitPct(splitPct)
  }, [persistSplitPct, splitPct])
  const handleSplitKeyDown = React.useCallback(e => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); persistSplitPct(splitPct - 3) }
    else if (e.key === 'ArrowRight') { e.preventDefault(); persistSplitPct(splitPct + 3) }
    else if (e.key === 'Home') { e.preventDefault(); persistSplitPct(32) }
    else if (e.key === 'End') { e.preventDefault(); persistSplitPct(68) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); persistSplitPct(48) }
  }, [persistSplitPct, splitPct])
  const focusLeadComposer = React.useCallback(() => {
    const input = flowRef.current?.querySelector('.dnb-sec-input:enabled')
    if (input) reveal(input)
    else if (feedRef.current) {
      const el = feedRef.current
      el.scrollTop = el.scrollHeight
      stickBottomRef.current = true
      setAwayFromLatest(false)
      reveal(el)
    } else focusSecInput()
  }, [])
  const deliverHintRef = React.useRef('')
  const revealDeliverDeck = React.useCallback(() => {
    const el = deliverDeckRef.current
    reveal(el)
    if (deliverHintRef.current) {
      patch({ notice: deliverHintRef.current })
    }
    setDeliverFlash(true)
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current)
    flashTimerRef.current = setTimeout(() => setDeliverFlash(false), 1200)
  }, [])
  const handleInspect = React.useCallback(next => {
    if (!next || !next.kind) return
    if (next.kind === 'deliver') {
      setInspector(null)
      revealDeliverDeck()
      return
    }
    setInspector(cur => {
      if (cur && cur.kind === next.kind && String(cur.id || '') === String(next.id || '')) return null
      return next
    })
  }, [revealDeliverDeck])
  const handleSelectTopoNode = React.useCallback(nodeId => {
    if (nodeId === 'deliver') {
      handleInspect({ kind: 'deliver' })
      return
    }
    handleInspect({ kind: nodeId })
  }, [handleInspect])
  const handleQuickPrompt = React.useCallback(prefix => {
    patch({ secInput: applyQuickPromptPrefix(view.secInput, prefix) })
    focusSecInput()
  }, [view.secInput])
  const isAwayNow = c4CollabIsAwayManaged(view)
  React.useLayoutEffect(() => {
    const root = flowRef.current?.closest('.c4-root')
    if (!root || typeof requestAnimationFrame !== 'function') return undefined
    let frame, timeout, settleTimer, recoverTimer, last = -Infinity, retries = 0, badStreak = 0, disposed = false
    const stop = () => { cancelAnimationFrame(frame); clearTimeout(timeout) }
    const sample = () => {
      if (disposed || document.hidden) return
      stop()
      clearTimeout(recoverTimer)
      last = performance.now()
      let prev, good = 0, count = 0
      const finish = smooth => {
        if (disposed) return
        stop()
        if (smooth) {
          badStreak = 0
          retries = 0
          if (root.dataset.motion !== 'smooth') root.dataset.motion = 'smooth'
          return
        }
        badStreak += 1
        if (badStreak >= 2) {
          root.dataset.motion = 'still'
        }
        if (retries < 3 && !document.hidden) {
          retries += 1
          recoverTimer = setTimeout(sample, 3500)
        }
      }
      const step = t => {
        if (prev !== undefined) {
          if (t - prev <= 70) good++
          if (++count === 8) return finish(good >= 3)
        }
        prev = t
        frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
      timeout = setTimeout(() => finish(false), 650)
    }
    const retry = () => {
      if (document.hidden || root.dataset.motion !== 'still') return
      if (performance.now() - last > 8000) sample()
    }
    const onVisibility = () => {
      if (document.hidden) {
        stop()
        clearTimeout(recoverTimer)
        return
      }
      if (root.dataset.motion === 'still') sample()
    }
    root.dataset.motion = 'smooth'
    if (!document.hidden) settleTimer = setTimeout(sample, 450)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', retry)
    root.addEventListener('pointerdown', retry, true)
    return () => {
      disposed = true
      stop()
      clearTimeout(settleTimer)
      clearTimeout(recoverTimer)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', retry)
      root.removeEventListener('pointerdown', retry, true)
      delete root.dataset.motion
    }
  }, [])

  const sid = view.sessionId
  const sessionEnabled = view.chiefMeta?.sessionEnabled !== false
  const team = sid && view.c4Team?.sid === sid ? view.c4Team : null
  const teamStatus = team?.run?.status
  const teamRunId = team?.run?.id

  React.useEffect(() => {
    if (!sid || !sessionEnabled) return undefined
    void syncTeam()
    return undefined
  }, [sid, sessionEnabled])

  React.useEffect(() => {
    if (!sid || !sessionEnabled || teamStatus !== 'running') return undefined
    const timer = setInterval(() => { void syncTeam() }, 1100)
    return () => clearInterval(timer)
  }, [sid, sessionEnabled, teamRunId, teamStatus])

  const liveBgActive = Boolean(
    view.chiefMeta?.liveToolActivity?.running
    || view.chiefMeta?.advisorConsults?.active
    || (Number(view.c4DeliveryWatchUntil) > Date.now())
    || (Array.isArray(view.chiefMeta?.waitingCenter?.items)
      && view.chiefMeta.waitingCenter.items.some(it => it && !isPassiveUnboundJobWait(it) && ['waiting', 'running'].includes(it.overallStatus)))
    || (Array.isArray(view.secView?.bubble?.activeExternalRuns) && view.secView.bubble.activeExternalRuns.length > 0)
    || (Array.isArray(view.subagents) && view.subagents.some(a => a && a.id !== sid && a.status === 'running'))
    || (Array.isArray(view.secView?.peers) && view.secView.peers.some(p => p && p.kind === 'peer-session' && p.status === 'running')),
  )

  React.useEffect(() => {
    if (!sid || !sessionEnabled || !liveBgActive) return undefined
    const timer = setInterval(() => { void loadChiefView(false) }, 2800)
    return () => clearInterval(timer)
  }, [sid, sessionEnabled, liveBgActive])

  const feedRef = React.useRef(null)
  const stickBottomRef = React.useRef(true)
  const lastSessionRef = React.useRef(sid)
  const lastMessage = view.secView?.chat?.at(-1)
  const latestTurn = displayedTurns.at(-1)
  const latestQuestion = String(latestTurn?.question?.text || '').trim()
  const lead = currentLeadConversation(view)
  const unanswered = Boolean(lead?.repliedToLastUser === true && latestQuestion && latestQuestion === lead.lastUser?.trim()
    && Array.isArray(latestTurn.replies) && !latestTurn.replies.length
    && !allTurns.some((turn, i) => i < allTurns.length - 1 && turn.question?.text?.trim() === latestQuestion))

  const handleFeedScroll = React.useCallback(() => {
    const el = feedRef.current
    if (!el) return
    stickBottomRef.current = (el.scrollHeight - el.scrollTop - el.clientHeight) <= 96
    setAwayFromLatest(!stickBottomRef.current)
  }, [])

  React.useLayoutEffect(() => {
    const sessionChanged = lastSessionRef.current !== sid
    lastSessionRef.current = sid
    if (sessionChanged) {
      setPhaseIndex(-1)
      setInspector(null)
      setAwayFromLatest(false)
      setRecallOpen(false)
      pendingJumpTurnIdRef.current = ''
      stickBottomRef.current = true
    }
    const el = feedRef.current
    if (!el) return
    if (!isPage && view.c4Shelf?.sid === sid && el.querySelector('.c4-shelf')) {
      const card = el.querySelector('.c4-shelf')
      el.scrollTop = Math.max(0, card.offsetTop - (el.firstElementChild?.offsetTop || 0))
      return
    }
    if (!isPage && view.c4Output?.sid === sid && el.querySelector('.c4-output')) {
      const card = el.querySelector('.c4-output')
      el.scrollTop += card.getBoundingClientRect().top - el.getBoundingClientRect().top
      return
    }
    if (lastMessage && (sessionChanged || stickBottomRef.current)) {
      const latest = el.querySelector('[data-latest="1"]')
      if (latest) el.scrollTop += latest.getBoundingClientRect().top - el.getBoundingClientRect().top
    }
  }, [sid, isPage, lastMessage?.id, view.c4Output?.id, view.c4Shelf])

  const output = !view.voiceModeActive && sessionEnabled && view.c4Output?.sid === sid && view.c4Output
  const shelf = !view.voiceModeActive && sessionEnabled && view.c4Shelf?.sid === sid && view.c4Shelf

  const files = view.secView?.deliveredFiles ?? view.chiefMeta?.deliveredFiles
  const deliveredFiles = sid && Array.isArray(files) ? files : []
  const progress = sid ? aggregateSimpleProgress({ view, board, team, output }) : null
  const decisions = sid ? aggregateSimpleDecisions({ view, board, team }) : []
  const consoleState = deriveSimpleConsoleState({ view, board, team, output, deliveredFiles, progress })
  const showDirectBar = Boolean(sid && !shelf && output && ((output.direct && !output.direct.busy) || output.receipt))
  const hasLatestReply = Boolean(sid && view.secLatestReply && (!view.secLatestReply.sessionId || view.secLatestReply.sessionId === sid))
  const AMBIENT_EMPTY_DECISIONS = new Set(['session_disabled', 'safety_guard', 'host_interaction_other'])
  const onlyAmbientDecisions = decisions.length > 0 && decisions.every(d => d && AMBIENT_EMPTY_DECISIONS.has(d.kind))
  const hasPendingPrompt = Boolean(
    sid
    && view.secBusy
    && view.secPendingPrompt
    && typeof view.secPendingPrompt === 'object'
    && String(view.secPendingPrompt.text || '').trim()
    && (!view.secPendingPrompt.sessionId || view.secPendingPrompt.sessionId === sid),
  )
  const nativeLead = (!feed || unanswered) && !hasPendingPrompt && !hasLatestReply && !consoleState.freshTurnPending
    ? lead : null
  const candidate = nativeLead?.repliedToLastUser === false ? '' : leadReplyPreview(nativeLead)
  const nativeText = candidate && (!feed || !displayedTurns.slice(-3).some(turn =>
    turn.replies?.some(reply => c4StagePlain(reply?.text, '', 420) === candidate))) ? candidate : ''
  React.useLayoutEffect(() => {
    const el = feedRef.current
    if (nativeText && feed && el && stickBottomRef.current) el.scrollTop = el.scrollHeight
  }, [sid, nativeText, Boolean(feed)])
  const nativeSummary = nativeText
    ? h('button', {
        type: 'button', className: 'c4-native-summary', 'data-c4-native-reply': '1',
        onClick: () => handleInspect({ kind: 'lead' }),
      },
        h('span', null, bi('主对话最近回复', 'Latest main chat reply'), h(Icon, { name: 'chevron', size: 12 })),
        h('span', null, nativeText))
    : null
  const empty = !sid || (!nativeSummary && !(nativeLead && consoleState.busy) && !progress && (!decisions.length || onlyAmbientDecisions) && !output && !feed && !hasLatestReply && !hasPendingPrompt && !deliveredFiles.length)

  React.useLayoutEffect(() => {
    if (!pendingJumpTurnIdRef.current) return
    const targetId = pendingJumpTurnIdRef.current
    pendingJumpTurnIdRef.current = ''
    const els = feedRef.current ? Array.from(feedRef.current.querySelectorAll('.cui-simple-qa-q')) : []
    const matched = els.find(el => el.dataset && el.dataset.turnId === targetId)
    if (matched) reveal(matched)
  }, [displayedTurns.length])

  React.useLayoutEffect(() => {
    if (isPage && output && deliverDeckRef.current?.scrollIntoView) {
      deliverDeckRef.current.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    }
  }, [isPage, sid, output?.id])

  const handleStop = kind => {
    if (kind === 'team') return void syncTeam('stop')
    if (onStopManaged) return void onStopManaged()
    return undefined
  }
  const handleResume = id => void syncTeam('resume', undefined, id)
  const handleOpenResult = res => void accessResults('open', res, res.version)
  const handleRestoreDraft = brief => {
    patch({ secInput: brief + (view.secInput ? '\n' + view.secInput : '') })
    focusSecInput()
  }

  const live = consoleState.live
  const doneTaskIds = new Set(consoleState.tasks.filter(t => t && t.status === 'done' && t.id).map(t => t.id))
  const blocked = consoleState.tasks.find(t => (
    t
    && t.status === 'blocked'
    && !(
      Array.isArray(t.blockedBy)
      && t.blockedBy.length > 0
      && t.blockedBy.some(id => !doneTaskIds.has(id))
      && !t.error
      && !t.blockerReason
    )
  ))
  const headline = blocked ? bi('受阻 · ', 'Blocked · ') + c4StagePlain(blocked.title, bi('需要处理', 'Needs attention'))
    : consoleState.waitingUser ? bi('等待你的确认', 'Waiting for your approval')
    : consoleState.advActive ? bi('顾问复核中', 'Advisor reviewing')
    : live?.running ? c4StagePlain(consoleState.tasks.find(t => t.status === 'doing')?.title,
      live.editedFilesCount > 0 ? bi('已修改 ' + live.editedFilesCount + ' 个文件', live.editedFilesCount + ' files edited') : c4StageHumanLiveAction(live))
    : consoleState.caption
  const prismBar = v3Theme === 'prism'
    ? h('span', { className: 'c4-prism-bar', 'aria-hidden': 'true' },
        h('span', { className: 'c4-pb-1' }),
        h('span', { className: 'c4-pb-2' }),
        h('span', { className: 'c4-pb-3' }),
        h('span', { className: 'c4-pb-4' }))
    : null

  const handleApplySelection = React.useCallback(text => {
    void submitChiefBar(text, '', { target: 'auto', interactiveResult: true })
  }, [])
  const deliverableNodes = h(React.Fragment, null,
    output && h(StableResult, { key: output.id, output, onApplySelection: handleApplySelection, busy: Boolean(view.secBusy) }),
    deliveredFiles.length > 0 && h(C4DeliveredFilesCard, { key: 'files-' + sid, view, files: deliveredFiles, showActions: isPage && !consoleState.busy && sessionEnabled, isFinal: consoleState.deliverablesFinal }))

  const hasAnyDeliverable = Boolean(output || deliveredFiles.length > 0)
  deliverHintRef.current = (!hasAnyDeliverable && !consoleState.hasConclusion && (consoleState.busy || consoleState.doingTasks > 0))
    ? (() => {
        const total = Array.isArray(consoleState.tasks) ? consoleState.tasks.length : 0
        const stepIdx = total > 0 ? Math.min(consoleState.doneTasks + 1, total) : 0
        return total > 0
          ? bi(`正在推进第 ${stepIdx}/${total} 步，完成后成品会自动落在这里`, `Working on step ${stepIdx}/${total} — results will land here`)
          : bi('正在制作中，完成后成品会自动落在这里', 'In progress — results will appear here once ready')
      })()
    : ''
  const deliverSig = output
    ? ('out:' + String(output.id || '') + ':' + String(output.version || output.updatedAt || ''))
    : (deliveredFiles.length > 0
        ? ('files:' + deliveredFiles.map(f => `${f.relPath}:${f.size || 0}:${f.mtimeMs || 0}`).join('|'))
        : (consoleState.hasConclusion && consoleState.conclusion
            ? ('conc:' + String(consoleState.conclusion.at || 0) + ':' + String(consoleState.conclusion.summary || '').slice(0, 80))
            : ''))
  const prevBusyRef = React.useRef({ sid, busy: consoleState.busy })
  const lastFlashedSigRef = React.useRef({ sid, sig: deliverSig })
  React.useEffect(() => {
    const prev = prevBusyRef.current
    if (prev.sid !== sid) {
      prevBusyRef.current = { sid, busy: consoleState.busy }
      lastFlashedSigRef.current = { sid, sig: deliverSig }
      if (flashTimerRef.current) { clearTimeout(flashTimerRef.current); flashTimerRef.current = null }
      setDeliverFlash(false)
      return
    }
    if (consoleState.busy) {
      if (flashTimerRef.current) { clearTimeout(flashTimerRef.current); flashTimerRef.current = null }
      setDeliverFlash(false)
      prevBusyRef.current = { sid, busy: true }
      return
    }
    if (deliverSig && deliverSig !== lastFlashedSigRef.current.sig && (prev.busy || lastFlashedSigRef.current.sig !== '')) {
      lastFlashedSigRef.current = { sid, sig: deliverSig }
      setDeliverFlash(true)
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current)
      flashTimerRef.current = setTimeout(() => setDeliverFlash(false), 1200)
    } else if (deliverSig && !lastFlashedSigRef.current.sig) {
      lastFlashedSigRef.current = { sid, sig: deliverSig }
    }
    prevBusyRef.current = { sid, busy: false }
  }, [sid, consoleState.busy, deliverSig])

  const decisionNode = decisions.length > 0 && h(SimpleDecisionStrip, {
    items: decisions,
    view,
    onEnableSession: onToggleSession,
    onResumeStopped,
    onReplyAndResume: async text => {
      const clean = String(text || '').trim()
      if (!clean) return
      const curMeta = (view && view.chiefMeta && typeof view.chiefMeta === 'object') ? view.chiefMeta : {}
      const prevRg = (curMeta.runtimeGuard && typeof curMeta.runtimeGuard === 'object') ? curMeta.runtimeGuard : {}
      patch({
        chiefMeta: {
          ...curMeta,
          stopped: false,
          ...(curMeta.paceMode === 'stopped' ? { paceMode: 'smart' } : {}),
          runtimeGuard: {
            ...prevRg,
            circuitBroken: false,
            circuitReason: '',
            circuitKind: '',
            circuitDetail: '',
            hazardAlert: null,
          },
        },
      })
      if (onResumeStopped) {
        const res = await onResumeStopped()
        if (res === false || (res && res.ok === false)) return
      }
      void submitChiefBar(clean, '', { target: 'auto', keepInputOnError: false, interactiveResult: true })
    },
    onInspectBlocker: () => setInspector({ kind: 'lead' }),
    onRestoreSafetyGuard,
    onStopTeam: () => void syncTeam('stop'),
    onAnswerTeam: answer => void syncTeam('answer', answer),
  })

  const jumpLatest = awayFromLatest && h('button', {
    type: 'button', className: 'c4-jump-latest',
    onClick: () => {
      const el = feedRef.current
      if (el) el.scrollTop = el.scrollHeight
      stickBottomRef.current = true
      setAwayFromLatest(false)
    },
  }, h(Icon, { name: 'chevron', size: 13 }), bi('回到最新', 'Latest'))
  const foldProcess = consoleState.deliverablesFinal || consoleState.hasConclusion
    || (!consoleState.busy && (consoleState.waitingUser || consoleState.isStopped))
  const progressNode = progress && SimpleProgressBar({
    progress: { ...progress, elapsedFrom: consoleState.timing.elapsedAnchor },
    showTimer: !isPage,
    hideStatusText: Boolean(isPage && progress && isDuplicateSimpleStatusText(progress.statusText, headline)),
    onStop: handleStop,
    onResume: handleResume,
    onOpenResult: handleOpenResult,
    onRestoreDraft: handleRestoreDraft,
  })

  const shelfModalNode = shelf && h(StableShelf, {
    shelf,
    deliveredFiles,
    v3Theme,
    onClose: () => patch({ c4Shelf: null }),
  })

  const inspectorModalNode = inspector && h(C4StageInspector, {
    view,
    board,
    team,
    deliveredFiles,
    consoleState,
    v3Theme,
    inspector,
    onSelectInspect: setInspector,
    onClose: () => setInspector(null),
    onFocusInput: () => { setInspector(null); focusLeadComposer() },
    onQuickPrompt: p => { setInspector(null); handleQuickPrompt(p) },
    onOpenCollab: sec => { setInspector(null); if (onOpenCollab) onOpenCollab(sec) },
    onRevealDeliver: () => { setInspector(null); revealDeliverDeck() },
    onStopActive: onStopManaged,
    onResumeStopped,
  })

  if (isPage && !empty) {
    const sourceTurns = Array.isArray(allTurns) && allTurns.length ? allTurns : displayedTurns
    const requests = sourceTurns.filter(turn => turn.question?.text)
    const recall = requests.length > 1 && h('nav', { className: 'c4-recall', 'aria-label': bi('历史提问', 'Requests') },
      h('details', {
        key: sid, className: 'c4-recall-fold', 'data-c4-recall-fold': '1',
        onToggle: e => setRecallOpen(e.currentTarget.open),
      },
        h('summary', { className: 'c4-recall-sum' }, bi(`历史需求（${requests.length}）`, `Requests (${requests.length})`)),
        recallOpen && requests.map(({ id, question }, index) => {
          const time = new Date(Number(question.at))
          const label = Number(question.at) > 0 && Number.isFinite(time.valueOf())
            ? time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
            : String(index + 1).padStart(2, '0')
          return h('button', {
            key: id, type: 'button', title: bi('定位到原文', 'Jump to request'),
            onClick: () => jumpToTurnId(id, index),
          }, h('span', null, label), h('span', null, question.text), h(Icon, { name: 'chevron', size: 12 }))
        })))

    const ctaMeta = (blocked || consoleState.waitingUser)
      ? { tone: 'warn', text: bi('待处理', 'Action needed') }
      : consoleState.busy
        ? { tone: 'active', text: consoleState.isAwayManaged ? bi('离桌托管中', 'Away running') : bi('进行中', 'Running') }
        : consoleState.phase === 'delivered'
          ? { tone: 'ok', text: bi('已完成', 'Done') }
          : null
    const freshnessText = (consoleState.busy || consoleState.doingTasks > 0)
      ? c4StageFormatFreshness(consoleState.lastActivityAt)
      : ''

    return h('div', {
      className: 'c4-flow c4-flow-page',
      ref: flowRef,
      'data-welcome': '0',
      'data-cui-simple-home': '1',
      'data-c4-page': '1',
    },
    h('div', {
      className: 'c4-page-grid',
      ref: pageGridRef,
      'data-resizing': resizingSplit ? '1' : '0',
      style: { '--c4-split-left': splitPct.toFixed(1) + '%' },
    },
      h('section', { className: 'c4-page-chat', 'aria-label': bi('任务对话', 'Task conversation') },
        h('div', { className: 'c4-feed', ref: feedRef, tabIndex: -1, onScroll: handleFeedScroll },
          feed, nativeSummary, !feed && !nativeSummary && (consoleState.busy && h('p', { role: 'status', className: 'c4-empty-hint c4-native-sync-hint' },
            bi('任务进行中，可以在下方补充要求。', 'Work is underway. Add instructions below.')))),
        jumpLatest,
        !sid && !composer?.props?.allowNewSession && h('p', { role: 'status', className: 'c4-empty-hint' }, bi('请先打开一个对话，草稿会保留。', 'Open a chat to send. Your draft is kept.')),
        decisionNode && h('div', { ref: decisionRef, className: 'c4-decision-anchor', tabIndex: -1 }, decisionNode),
        showDirectBar && h(DirectStatus, { output }),
        composer),
      h('div', {
        className: 'c4-page-splitter',
        role: 'separator',
        'aria-orientation': 'vertical',
        'aria-label': bi('拖动调节左右栏宽度，双击恢复默认', 'Drag to resize panes, double-click to reset'),
        'aria-valuemin': 32,
        'aria-valuemax': 68,
        'aria-valuenow': Math.round(splitPct),
        tabIndex: 0,
        onPointerDown: handleSplitPointerDown,
        onPointerMove: handleSplitPointerMove,
        onPointerUp: handleSplitPointerEnd,
        onPointerCancel: handleSplitPointerEnd,
        onDoubleClick: () => persistSplitPct(48),
        onKeyDown: handleSplitKeyDown,
      }, h('span', { className: 'c4-page-splitter-grip', 'aria-hidden': 'true' })),
      h('aside', {
        className: 'c4-page-stage',
        'data-busy': consoleState.busy ? '1' : '0',
        'data-just-delivered': deliverFlash ? '1' : '0',
        'aria-label': bi('进展与成品', 'Progress and results'),
      },
        h('div', { className: 'c4-page-stage-scroll' },
          h('div', { className: 'c4-stage-head' },
          h('div', { className: 'c4-stage-head-copy' },
            h('h2', null, prismBar, bi('任务进展', 'Progress'),
              ctaMeta && h('span', { className: 'c4-cta-pill', 'data-c4-cta-pill': '1', 'data-tone': ctaMeta.tone }, ctaMeta.text)),
            h('p', { role: 'status', 'data-alert': Boolean(blocked || consoleState.waitingUser) },
              headline,
              freshnessText && !String(headline || '').includes(freshnessText) && h('span', { className: 'c4-freshness', 'data-c4-freshness': '1' }, ' · ' + freshnessText))),
          h('div', { className: 'c4-stage-links' },
            decisionNode && (blocked || consoleState.waitingUser) && decisions[0].kind !== 'suggestions'
              ? h('button', { type: 'button', className: 'c4-jump is-decision', onClick: () => reveal(decisionRef.current) }, bi('去处理', 'Review'))
              : (hasAnyDeliverable || consoleState.hasConclusion) && h('button', {
                  type: 'button', className: 'c4-jump', onClick: revealDeliverDeck,
                }, !hasAnyDeliverable ? bi('查看结论', 'Summary')
                  : consoleState.deliverablesFinal || output ? bi('查看成品', 'Results') : bi('查看文件', 'Files')),
            sessionEnabled && h('button', {
              type: 'button', className: 'c4-jump', 'data-c4-open-lead': '1',
              onClick: () => handleInspect({ kind: 'lead' }),
            }, bi('主对话', 'Main chat')))),
        h('section', {
          className: 'c4-stage-card',
          'data-busy': consoleState.busy ? '1' : '0',
          'data-just-delivered': deliverFlash ? '1' : '0',
        },
          h(C4StagePipeline, {
            key: 'pipeline-' + sid,
            view,
            board,
            team,
            output,
            deliveredFiles,
            consoleState,
            phaseIndex,
            onPhase: setPhaseIndex,
            onInspect: handleInspect,
            onJumpRequest: () => {
              const latestQ = feedRef.current?.querySelector('.cui-simple-qa-card[data-latest="1"] .cui-simple-qa-q')
                || Array.from(feedRef.current?.querySelectorAll('.cui-simple-qa-q') || []).at(-1)
              reveal(latestQ)
            },
            showCaption: !progress && headline !== consoleState.caption,
          }),
          progressNode,
          sessionEnabled && h(C4TelemetryPill, {
            key: 'tel-' + sid,
            view,
            isPage: true,
            onOpenInspector: kind => setInspector({ kind }),
            onOpenLeadDrawer: () => setInspector({ kind: 'lead' }),
            onStopActive: onStopManaged,
            onResumeStopped,
          }),
          h('details', { className: 'c4-process', open: !foldProcess, key: 'process-' + sid + (foldProcess ? '-summary' : '-live') },
            h('summary', null, bi('协作与耗时', 'Activity and timing'),
              !consoleState.freshTurnPending && consoleState.tasks.length > 0 &&
                h('span', { className: 'c4-process-count' },
                  bi('完成 ', 'Done ') + consoleState.doneTasks + '/' + consoleState.tasks.length),
              h('span', { className: 'c4-process-toggle', 'aria-hidden': 'true' },
                h('span', null, bi('展开', 'Show')), h('span', null, bi('收起', 'Hide')))),
            h('div', { className: 'c4-instruments' },
              h(C4LiveTopology, { view, board, team, output, deliveredFiles, consoleState, v3Theme, onSelectNode: handleSelectTopoNode, activeInspect: inspector?.kind || '' }),
              h(C4ProgressMetrics, { view, board, team, output, progress, deliveredFiles, consoleState, onInspect: handleInspect, activeInspectId: inspector?.kind === 'phase' ? String(inspector.id || '') : '' }))),
          h(C4LiveActivityFeed, { key: 'activity-' + sid, view, board, team, progress, consoleState, embedded: true, compact: true, overview: true, onOpenCollab: null, onStop: progress?.canStop ? null : handleStop, onInspect: handleInspect, onQuickPrompt: handleQuickPrompt })),
        h('section', {
          ref: deliverDeckRef, tabIndex: -1, 'aria-label': bi('成品', 'Results'),
          'data-has-files': (hasAnyDeliverable || consoleState.hasConclusion) ? '1' : '0',
          className: 'c4-deliver-deck' + (deliverFlash ? ' is-flash' : ''),
        },
          hasAnyDeliverable
            ? deliverableNodes
            : (consoleState.hasConclusion
                ? h(C4ConclusionCard, {
                    conclusion: consoleState.conclusion,
                    onOpenDetail: () => setInspector({ kind: 'lead' }),
                    onCopy: txt => copyText(txt, bi('已复制结论', 'Conclusion copied')),
                    onFollowup: focusLeadComposer,
                  })
                : h('div', { className: 'c4-deliver-empty' },
                    bi('成品将在这里显示', 'Results will appear here')))),
          recall))),
    shelfModalNode,
    inspectorModalNode)
  }

  return h('div', {
    className: 'c4-flow',
    ref: flowRef,
    'data-welcome': empty ? '1' : '0',
    'data-cui-simple-home': '1',
    'data-c4-page': isPage ? '1' : '0',
  },
    empty && h('div', { className: 'c4-welcome' + (isPage ? ' is-page-welcome' : '') },
      isPage ? h(StartHorizon, null) : prismBar,
      !isPage && h('div', { className: 'c4-welcome-mark', 'aria-hidden': 'true' },
        h(Icon, { name: 'compass', size: 52 })),
      h('h1', null, bi('今天想做点什么？', 'What shall we make today?')),
      h('p', null, bi('说说想要的成品和用途，细节可以边做边补。', 'Describe the result you want and who it’s for. Add details as you go.')),
      sid && sessionEnabled && h(C4AutonomySwitch, { view, variant: 'cards', onStopManaged })),
    !empty && h('div', { className: 'c4-feed', ref: feedRef, onScroll: handleFeedScroll },
      feed, nativeSummary,
      deliverableNodes),
    jumpLatest,
    !sid && !composer?.props?.allowNewSession && h('p', { role: 'status', className: 'c4-empty-hint' }, bi('请先打开一个对话，草稿会保留。', 'Open a chat to send. Your draft is kept.')),
    !empty && progress && h(C4StagePipeline, { key: 'pipeline-' + sid, view, board, team, output, deliveredFiles, consoleState, compact: true }),
    !empty && sid && sessionEnabled && h(C4TelemetryPill, {
      key: 'tel-' + sid,
      view,
      isPage: false,
      onOpenInspector: kind => setInspector({ kind }),
      onOpenLeadDrawer: () => setInspector({ kind: 'lead' }),
      onStopActive: onStopManaged,
      onResumeStopped,
    }),
    progressNode,
    !empty && (progress || isAwayNow) && h(C4LiveActivityFeed, { key: 'activity-' + sid, view, board, team, progress, consoleState, embedded: true, compact: true, onOpenCollab, onStop: progress?.canStop ? null : handleStop, onQuickPrompt: handleQuickPrompt }),
    decisionNode,
    showDirectBar && h(DirectStatus, { output }),
    composer,
    empty && onOpenCollab && h(C4CollabRibbon, { view, onOpenCollab, compact: !isPage }),
    shelfModalNode,
    inspectorModalNode)
}
