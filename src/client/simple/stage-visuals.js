// @ts-check
import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { Icon } from '../components/common.js'
import { c4StageHumanLiveAction, deriveSimpleConsoleState, c4StagePlain, c4StageFormatElapsed, c4StageFormatFreshness } from './console-state.js'
import { stagePhaseLabel } from './stage-inspector.js'

export function C4StagePipeline({ view, board, team, output, deliveredFiles, consoleState = null, compact = false, showCaption = true, phaseIndex = null, onPhase = null, onInspect = null, onJumpRequest = null }) {
  const snap = consoleState || deriveSimpleConsoleState({ view, board, team, output, deliveredFiles })
  const [localPhase, setLocalPhase] = React.useState(-1)
  const selected = phaseIndex ?? localPhase
  const select = onPhase || setLocalPhase
  const live = snap.live
  const review = view?.chiefMeta?.advisorConsults || view?.secView?.advisorConsults
  const advHist = Array.isArray(review?.history) ? review.history.slice(-2).reverse() : []
  const advInqs = (Array.isArray(view?.secView?.inquiries) ? view.secView.inquiries : []).filter(q => q && q.channel === 'advisor').slice(0, 2)
  const tasks = snap.freshTurnPending ? [] : snap.tasks
  const details = [
    () => {
      const req = (!view?.secPendingPrompt?.sessionId || view.secPendingPrompt.sessionId === snap.sid) && view?.secPendingPrompt?.text
        || [...(view?.secView?.chat || [])].reverse().find(m => m.role === 'user')?.text
      return req ? [{ text: req, sub: bi('点击定位原文', 'Jump to request'), action: 'jump_request' }] : []
    },
    () => [
      ...snap.links.runningAgents.map(a => ({ text: bi('子代理 · ', 'Agent · ') + a.name, inspect: { kind: 'workers', id: a.id } })),
      ...tasks.filter(t => t.status === 'blocked').map(t => ({ text: bi('受阻 · ', 'Blocked · ') + t.title, inspect: { kind: 'phase', id: t.id, title: t.title } })),
      ...tasks.filter(t => t.status === 'doing').map(t => ({ text: [t.owner, t.title].filter(Boolean).join(' · '), inspect: { kind: 'phase', id: t.id, title: t.title } })),
      ...snap.events.filter(e => e.kind === 'worker').map(e => ({ text: [e.status === 'running' ? bi('执行中', 'Running') : e.status === 'done' ? bi('完成', 'Done') : e.status === 'failed' ? bi('失败', 'Failed') : '', e.title || e.detail].filter(Boolean).join(' · '), inspect: { kind: 'workers' } })),
      ...(live?.phases || []).filter(p => p && p.key !== 'verify').map(p => {
        const pLabel = stagePhaseLabel(p.key)
        const target = c4VisibleTarget(p.lastTarget)
        const parts = [pLabel, target, p.count ? bi(p.count + ' 次', p.count + ' calls') : '', p.ms > 0 ? c4StageFormatElapsed(p.ms) : ''].filter(Boolean)
        return { text: parts.join(' · '), inspect: { kind: 'phase', id: p.key, phaseKey: p.key, title: pLabel } }
      }),
      ...tasks.filter(t => t.status === 'todo').map(t => ({ text: bi('待办 · ', 'Pending · ') + t.title, inspect: { kind: 'phase', id: t.id, title: t.title } })),
      ...tasks.filter(t => t.status === 'done').map(t => ({ text: bi('完成 · ', 'Done · ') + t.title, inspect: { kind: 'phase', id: t.id, title: t.title } })),
      { text: bi('查看主对话实时动态与往来记录', 'Inspect main chat & messages'), sub: bi('打开详情', 'Open'), inspect: { kind: 'lead' } },
    ],
    () => [
      review?.active && { text: bi('顾问复核中 · ', 'Reviewing · ') + (review.active.stageLabel || bi('复核', 'Review')), inspect: { kind: 'advisor' } },
      ...(review?.holds || []).map(item => ({ text: bi('待补证 · ', 'On hold · ') + (item?.reason || ''), inspect: { kind: 'advisor' } })),
      ...advInqs.map(inq => ({ text: bi('顾问 → 主对话 · 问询：', 'Advisor → Main · ') + (inq.question || ''), sub: inq.answer ? bi('已答复', 'Answered') : bi('待答复', 'Waiting'), inspect: { kind: 'advisor' } })),
      ...advHist.map(item => ({ text: (item.stageLabel || bi('顾问核查', 'Advisor review')) + (item.advice ? ' · ' + item.advice : ''), inspect: { kind: 'advisor' } })),
      ...snap.events.filter(e => ['check','review','repair'].includes(e.kind)).map(e => ({ text: e.title || e.detail, inspect: { kind: 'advisor' } })),
      ...(live?.phases || []).filter(p => p?.key === 'verify').map(p => ({
        text: [stagePhaseLabel('verify'), c4VisibleTarget(p.lastTarget), p.count ? bi(p.count + ' 次', p.count + ' calls') : '', p.ms > 0 ? c4StageFormatElapsed(p.ms) : ''].filter(Boolean).join(' · '),
        inspect: { kind: 'phase', id: 'verify', phaseKey: 'verify', title: stagePhaseLabel('verify') },
      })),
      { text: bi('查看全部顾问核查对话', 'Open advisor dialogue'), sub: bi('打开详情', 'Open'), inspect: { kind: 'advisor' } },
    ],
    () => [
      snap.hasOutput && { text: bi('结构化成品已就绪', 'Result ready'), inspect: { kind: 'deliver' } },
      ...(deliveredFiles || view?.secView?.deliveredFiles || view?.chiefMeta?.deliveredFiles || []).map(f => ({ text: f.name || f.relPath, inspect: { kind: 'deliver' } })),
      !snap.hasOutput && !(deliveredFiles?.length || snap.fileCount) && snap.hasConclusion && {
        text: bi('结论已出 · ', 'Conclusion · ') + (snap.conclusion.headline || snap.conclusion.summary),
        inspect: { kind: 'deliver' },
      },
    ],
  ]
  const rawItems = selected < 0 ? [] : details[selected]().filter(Boolean)
  const items = rawItems.map(it => ({ ...it, text: c4StagePlain(it.text, '', 112) })).filter(it => it.text)
  const labels = [
    bi('收到目标', 'Request'),
    bi('协同推进', 'Progress'),
    snap.advisorOn ? bi('核验把关', 'Review') : bi('本机核验', 'Verify'),
    bi('交付成品', 'Deliver'),
  ]
  return h('div', {
    className: 'c4-pipeline' + (compact ? ' is-compact' : ''),
    'data-c4-pipeline': '1',
    'data-busy': snap.busy ? '1' : '0',
    role: 'region',
    'aria-label': bi('任务处理阶段', 'Task progress pipeline'),
  },
  h('div', { className: 'c4-pipeline-track' },
    labels.map((label, idx) => {
      const st = snap.stepStates[idx] || 'idle'
      const lineActive = st === 'done' || st === 'active'
      return h(React.Fragment, { key: idx },
        h('button', {
          type: 'button', className: 'c4-pipeline-step', 'data-state': st,
          'aria-expanded': selected === idx, onClick: () => select(selected === idx ? -1 : idx),
        },
          h('span', { className: 'c4-pipeline-node', 'aria-hidden': 'true' },
            st === 'done'
              ? h(Icon, { name: 'check', size: 11 })
              : st === 'active' ? h(Icon, { name: 'compass', size: 14 }) : h('span', { className: 'c4-pipeline-dot' })),
          h('span', { className: 'c4-pipeline-label' }, label)),
        idx < labels.length - 1 && h('span', {
          className: 'c4-pipeline-rail',
          'data-state': snap.stepStates[idx + 1] === 'active' ? 'active' : (lineActive && snap.stepStates[idx + 1] === 'done' ? 'done' : 'idle'),
          'aria-hidden': 'true',
        }))
    })),
  selected >= 0 && h('div', { key: selected, className: 'c4-inspect', role: 'status' },
    items.length
      ? items.map((it, i) => (onInspect || onJumpRequest)
          ? h('button', {
              key: i,
              type: 'button',
              className: 'c4-inspect-item',
              onClick: () => {
                if (it.action === 'jump_request' && onJumpRequest) onJumpRequest()
                else if (it.inspect && onInspect) onInspect(it.inspect)
                else if (onInspect) onInspect({ kind: selected === 2 ? 'advisor' : 'lead' })
              },
            },
              h('span', { className: 'c4-inspect-item-text' }, it.text),
              it.sub && h('span', { className: 'c4-inspect-item-sub' }, it.sub),
              h(Icon, { name: 'chevron', size: 11 }))
          : h('div', { key: i }, it.text))
      : bi('暂无阶段记录', 'No records yet')),
  !compact && showCaption && h('div', { className: 'c4-pipeline-caption', 'aria-live': 'polite' }, snap.caption))
}

export function useCollaborationRoutes(snap) {
  const { links: l } = snap
  const [, tick] = React.useState(0)
  const now = Date.now()
  const dispatchUntil = l.dispatchAt + 6000
  const mailUntil = Number(l.mail?.at || 0) + 6000
  const until = Math.min(...[dispatchUntil, mailUntil, Number(l.inquiry?.expiresAt || 0)].filter(at => at > now))
  React.useEffect(() => {
    if (!Number.isFinite(until)) return
    const timer = setTimeout(() => tick(n => n + 1), Math.max(1, until - Date.now() + 1))
    return () => clearTimeout(timer)
  }, [until])
  const dispatch = dispatchUntil > now
  const mail = mailUntil > now ? l.mail : null
  const inbound = mail?.toRootId === snap.sid
  const agents = l.agents.length || dispatch
  const team = snap.run?.status === 'running'
  const building = team && snap.activeWorkers > 0
  const delivering = team && snap.events.some(e => e.kind === 'deliver' && e.status === 'running')
  const active = l.runningAgents.length
  const tools = l.tools.length
  const rows = []
  function add(id, source, label, sub, signal, tone, verb, detail = '') {
    rows.push({ id, source, label, sub, signal, tone: signal ? 'active' : tone, verb, detail })
  }
  const leadSignal = l.chief ? 'control' : (l.lead ? 'working' : '')
  const leadTone = (l.chief || l.lead || dispatch) ? 'active' : 'normal'
  add('lead', 'mode', bi('主对话', 'Main Chat'),
    dispatch ? bi('已分配','Assigned') : l.lead ? bi('执行中','Working') : bi('待命','Ready'),
    leadSignal, leadTone, l.lead && !l.chief ? bi('执行','Run') : bi('协调','Guide'))
  if (agents) {
    add('workers','lead',bi('子代理','Agents'),
      active ? bi(active + ' 个执行中',active + ' active') : dispatch ? bi('等待启动','Starting') : bi(l.agents.length + ' 个待命',l.agents.length + ' idle'),
      dispatch ? 'dispatch' : active ? 'worker' : '', 'normal', dispatch ? bi('派遣','Send') : bi('分工','Delegate'),
      (active ? l.runningAgents : l.agents).map(a => a.name).join(' · '))
  } else if (snap.totalWorkers) {
    add('workers','mode',bi('协作小组','Team'), snap.doneWorkers + '/' + snap.totalWorkers,
      building ? 'worker' : '', snap.failed ? 'danger' : 'normal', bi('分工','Assign'))
  }
  const asking = l.inquiry && (!l.inquiry.expiresAt || l.inquiry.expiresAt > now)
  const advIdleLabel = snap.advisorSummary?.label || bi('已开启', 'On')
  add('advisor','mode',bi('顾问把关','Advisor'),
    snap.advActive ? bi('复核中','Reviewing') : asking ? bi('问询中','Asking') : l.holds ? bi('待补证','On hold') : snap.advisorOn ? advIdleLabel : bi('已关闭','Off'),
    l.reviewSource === 'chief' ? 'review' : '', snap.advActive || asking ? 'active' : l.holds ? 'warn' : snap.advisorOn ? 'ready' : 'muted', bi('送审','Review'), l.review)
  if (l.reviewSource === 'lead' || asking) {
    add('directReview','lead',bi('顾问把关','Advisor'), asking ? bi('等待答复','Await reply') : bi('复核中','Reviewing'),
      asking ? 'inquiry' : 'review','active', bi('核查','Check'), asking ? '' : l.review)
  }
  add('deliver','mode',bi('成品交付','Delivery'),
    delivering ? bi('交付中','Saving') : snap.fileCount ? (snap.deliverablesFinal ? bi(snap.fileCount + ' 份文件', snap.fileCount + ' files') : bi('阶段文件 ' + snap.fileCount + ' 份', snap.fileCount + ' draft files')) : snap.hasOutput ? bi('已交付','Delivered') : snap.hasConclusion ? bi('结论已出','Summarized') : bi('等待中','Pending'),
    delivering ? 'deliver' : '', (snap.deliverablesFinal || snap.hasConclusion) ? 'ok' : 'normal', bi('交付','Save'))
  if (tools) add('harness','mode',bi('外部工具','Harness'),
    bi(tools + ' 项运行中',tools + ' active'), 'harness', 'active', bi('调用','Run'),
    l.tools.map(t => t.label || t.provider).join(' · '))
  if (mail) add('peers','mode',bi('其他主会话','Linked chats'),
    inbound ? bi('刚收到消息','Received') : bi('刚发出消息','Sent'),
    inbound ? 'receive' : 'send', 'active', bi('联络','Link'),
    l.windows.find(w => w.id === (inbound ? mail.fromRootId : mail.toRootId))?.name)
  return rows
}

export function C4LiveTopology({ view, board, team, output, deliveredFiles, consoleState = null, v3Theme = 'class', onSelectNode = null, activeInspect = '' }) {
  const snap = consoleState || deriveSimpleConsoleState({ view, board, team, output, deliveredFiles })
  const dialog = React.useRef(null)
  const [expanded, setExpanded] = React.useState(false)
  const [focus, setFocus] = React.useState('')
  const [compactTopo, setCompactTopo] = React.useState(() => {
    try {
      return typeof localStorage !== 'undefined' && localStorage.getItem('dsh_chief_topo_compact') === '1'
    } catch { return false }
  })
  const toggleCompactTopo = () => {
    setCompactTopo(prev => {
      const next = !prev
      try { if (typeof localStorage !== 'undefined') localStorage.setItem('dsh_chief_topo_compact', next ? '1' : '0') } catch {}
      return next
    })
  }
  const routes = useCollaborationRoutes(snap)
  const hasWorkers = routes.some(r => r.id === 'workers')
  const nodeRx = (v3Theme === 'slate' || v3Theme === 'prism') ? 4 : (v3Theme === 'linen' ? 14 : 9)
  const [pulse, setPulse] = React.useState(null)
  const triggerNode = nodeId => {
    setPulse({ id: nodeId, key: Date.now() })
    if (dialog.current?.open) dialog.current.close()
    if (typeof onSelectNode === 'function') onSelectNode(nodeId)
  }
  const roundedRectPath = (x, y, w, h, r) => {
    const rr = Math.max(0, Math.min(Number(r) || 0, w / 2, h / 2))
    return `M${x + rr},${y} H${x + w - rr} A${rr},${rr} 0 0 1 ${x + w},${y + rr} V${y + h - rr} A${rr},${rr} 0 0 1 ${x + w - rr},${y + h} H${x + rr} A${rr},${rr} 0 0 1 ${x},${y + h - rr} V${y + rr} A${rr},${rr} 0 0 1 ${x + rr},${y} Z`
  }
  const bindNodeClick = nodeId => (typeof onSelectNode === 'function'
    ? {
        role: 'button',
        tabIndex: 0,
        'aria-label': nodeId === 'deliver' ? bi('跳转到已交付成品区', 'Jump to deliverables') : bi('打开对应协同设置', 'Open collaboration setting'),
        onMouseDown: e => { if (e.detail > 1) e.preventDefault() },
        onClick: () => triggerNode(nodeId),
        onKeyDown: e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            triggerNode(nodeId)
          }
        },
      }
    : {})
  const cx = 180
  const cy = 114
  const extra = routes.filter(r => r.id === 'harness' || r.id === 'peers')
  const single = extra.length === 1
  React.useEffect(() => {
    if (focus && focus !== 'mode' && !routes.some(r => r.id === focus)) setFocus('')
  }, [focus, routes])
  const coords = { lead: [hasWorkers ? 60 : 180, 22], workers: [300, 22], advisor: [60, 114], deliver: [300, 114], harness: [single ? 180 : 60, 204], peers: [single ? 180 : 300, 204] }
  const directReview = routes.find(r => r.id === 'directReview')
  const asking = directReview?.signal === 'inquiry'
  const nodes = routes.filter(r => r.id !== 'directReview').map(row => ({ ...row, x: coords[row.id][0], y: coords[row.id][1] }))
  const directFocus = focus === 'lead' || focus === 'advisor'
  const related = id => !focus || (directFocus && (id === 'lead' || id === 'advisor')) || focus === id || routes.some(r => (r.id === focus && r.source === id) || (r.source === focus && r.id === id))
  const hubBusy = Boolean(snap.links.chief || (snap.busy && !snap.waitingUser))
  const hubState = hubBusy || (snap.isAwayManaged && snap.live?.running)
    ? (snap.isAwayManaged ? bi('托管中', 'Away') : bi('调度中', 'Active'))
    : (snap.waitingUser ? bi('待确认', 'Wait') : (snap.isAwayManaged ? bi('托管待命', 'Away') : bi('在线', 'Ready')))
  const selected = focus === 'mode' ? { label: bi('参谋','Chief'), sub: hubState, detail: snap.caption, y: cy, x: cx }
    : nodes.find(n => n.id === focus)
  const actions = {
    lead: bi('查看主对话和最近操作','Click for main-chat live view'),
    workers: bi('点击查看子代理与分工详情','Click for agent details'),
    mode: bi('点击查看参谋摘要与调度','Click for chief summary'),
    advisor: bi('点击查看顾问核查对话与设置','Click for advisor dialogue'),
    deliver: bi('点击定位到已交付成品区','Click to view deliverables'),
    harness: bi('点击查看外部工具运行详情','Click for external tool details'),
    peers: bi('点击查看跨窗联络消息','Click for peer messages'),
  }
  const detail = selected?.detail || (focus === 'lead' && snap.live?.running ? snap.caption
    : focus === 'deliver' ? (deliveredFiles?.at(-1)?.name || (snap.hasConclusion ? snap.conclusion.headline : '')) : '')
  const preview = selected && h('div', { className: 'c4-lens', role: 'tooltip',
    'data-side': selected.x < cx ? 'right' : selected.x > cx ? 'left' : 'center',
    'data-below': selected.y < cy },
    h('strong', null, selected.label, ' · ', selected.sub),
    detail && h('span', null, detail),
    h('span', null, actions[focus]))
  const ripple = pulse && (pulse.id === 'mode' ? { x: cx, y: cy } : nodes.find(n => n.id === pulse.id))
  const star = (x,y) => v3Theme === 'prism' && h('path', {
    className: 'c4-star', transform: 'translate(' + x + ' ' + y + ')',
    d: 'M0 -5 Q0 0 5 0 Q0 0 0 5 Q0 0 -5 0 Q0 0 0 -5',
  })
  const cubicMid = (p0, p1, p2, p3) => [
    (p0[0] + 3 * p1[0] + 3 * p2[0] + p3[0]) / 8,
    (p0[1] + 3 * p1[1] + 3 * p2[1] + p3[1]) / 8,
  ]
  const renderPorts = (pStart, pEnd, active) => [
    h('circle', { key: 'ps', cx: pStart[0], cy: pStart[1], r: active ? 2.5 : 1.9, className: 'c4-topo-port' + (active ? ' is-active' : '') }),
    h('circle', { key: 'pe', cx: pEnd[0], cy: pEnd[1], r: active ? 2.5 : 1.9, className: 'c4-topo-port' + (active ? ' is-active' : '') }),
  ]
  const calcRouteTagWidth = text => {
    const label = String(text || '')
    let units = 0
    for (const ch of label) units += ch.charCodeAt(0) > 127 ? 11 : 6.8
    return Math.max(30, Math.round(units + 12))
  }
  const renderRouteTag = (x, y, text, tagProps = null) => {
    const label = String(text || '')
    if (!label) return null
    const w = calcRouteTagWidth(label)
    return h('g', tagProps || { className: 'c4-route-tag' },
      h('rect', { className: 'c4-route-pill', x: x - w / 2, y: y - 7, width: w, height: 14, rx: 7 }),
      h('text', { className: 'c4-route-label', x, y, textAnchor: 'middle', dominantBaseline: 'central' }, label))
  }
  const routeTags = []
  const map = h('svg', { viewBox: extra.length ? '0 0 360 228' : '0 0 360 158', className: 'c4-topo-svg' },
    (() => {
      const x = hasWorkers ? 39 : 141
      const a = asking ? [39, 95] : [x, 41]
      const dest = asking ? [x, 41] : [39, 95]
      const b = [a[0], asking ? 62 : 74]
      const c = [dest[0], asking ? 74 : 62]
      const path = 'M' + a + ' C' + b + ' ' + c + ' ' + dest
      const active = Boolean(directReview)
      const flow = directReview?.signal || ''
      if (active || directFocus) {
        routeTags.push(renderRouteTag(
          hasWorkers ? 39 : 90,
          68,
          asking ? bi('问询','Ask') : bi('核查','Check'),
          onSelectNode ? {
            key: 'tag-direct-review',
            className: 'c4-route-tag is-clickable',
            'data-flow': flow,
            role: 'button',
            onClick: () => triggerNode('advisor'),
          } : { key: 'tag-direct-review', className: 'c4-route-tag', 'data-flow': flow },
        ))
      }
      return h('g', { className: 'c4-link', 'data-lit': directFocus, 'data-from': asking ? 'advisor' : 'lead',
        'data-to': asking ? 'lead' : 'advisor', 'data-flow': flow },
        h('path', { d: path, fill: 'none', className: 'c4-topo-edge ' + (active ? 'is-active' : snap.advisorOn ? 'is-ready' : 'is-muted') }),
        active && h('path', { d: path, pathLength: 100, className: 'c4-transit', fill: 'none' }),
        active && h('path', { d: path, pathLength: 100, className: 'c4-transit-core', fill: 'none' }),
        renderPorts(a, dest, active))
    })(),
    nodes.map(node => {
      const { id, signal, source, x, y } = node
      const side = Math.sign(x - cx)
      const dy = Math.sign(y - cy)
      const direct = source === 'lead'
      const reverse = signal === 'receive'
      const start = direct ? [110, 22] : [cx + side * (dy ? 24 : 33), cy + dy * (side ? 23 : 33)]
      const upper = dy < 0 && !direct
      const end = upper ? [x + (side ? 24 : 0), 41] : direct ? [250, 22] : [x - side * 50, y - (side ? 0 : dy * 19)]
      const bend = (start[0] + end[0]) / 2
      const points = [start,[bend,start[1]],upper ? [end[0],start[1]] : [bend,end[1]],end]
      if (reverse) points.reverse()
      const [a,b,c,dest] = points
      const d = 'M' + a + ' C' + b + ' ' + c + ' ' + dest
      const isLit = focus === id || focus === source
      const edgeActive = Boolean(signal)
      const [mx, my] = cubicMid(a, b, c, dest)
      const tagX = mx
      const tagY = (side === 0 && dy < 0 && !direct) ? 60 : (side === 0 && dy > 0 && !direct) ? 167 : (dy === 0 && !direct) ? my - 15 : my
      if (edgeActive || isLit) {
        routeTags.push(renderRouteTag(tagX, tagY, node.verb, {
          key: 'tag-' + source + '-' + id,
          className: 'c4-route-tag',
          'data-flow': signal || '',
        }))
      }
      const cls = 'c4-topo-edge' + (edgeActive ? ' is-active' : node.tone === 'active' ? ' is-ready' : ' is-' + node.tone)
      return h('g', { key: source + '-' + id, className: 'c4-link', 'data-from': reverse ? id : source,
        'data-to': reverse ? source : id, 'data-flow': signal, 'data-lit': isLit },
        h('path', { d, className: cls, fill: 'none' }),
        edgeActive && h('path', { d, pathLength: 100, className: 'c4-transit', fill: 'none' }),
        edgeActive && h('path', { d, pathLength: 100, className: 'c4-transit-core', fill: 'none' }),
        renderPorts(a, dest, edgeActive))
    }),
    h('g', {
      onMouseEnter: () => setFocus('mode'), onMouseLeave: () => setFocus(''),
      onFocus: () => setFocus('mode'), onBlur: () => setFocus(''),
      'data-lit': Boolean(focus && related('mode')),
      'data-selected': activeInspect === 'mode' ? '1' : '0',
      className: 'c4-topo-hub' + (hubBusy ? ' is-busy' : '') + (snap.isAwayManaged ? ' is-away' : '') + (onSelectNode ? ' is-clickable' : ''),
      ...bindNodeClick('mode'),
    },
      hubBusy && h('circle', { cx, cy, r: 35, className: 'c4-topo-pulse' }),
      hubBusy && h('circle', { cx, cy, r: 35, className: 'c4-topo-pulse is-echo' }),
      h('circle', { cx, cy, r: 37.5, className: 'c4-topo-hub-focus', 'aria-hidden': 'true' }),
      h('circle', { cx, cy, r: 33, className: 'c4-topo-hub-opaque' }),
      h('circle', { cx, cy, r: 33, className: 'c4-topo-hub-bg' }),
      v3Theme === 'prism'
        ? h('g', null, [0,1,2,3].map(i => h('circle', {
            key: i, cx, cy, r: 35, className: 'c4-orbit', pathLength: 100, strokeDasharray: '24 76', strokeDashoffset: -25*i,
          })))
        : (hubBusy && h('circle', { cx, cy, r: 35, className: 'c4-topo-hub-arc', pathLength: 100, strokeDasharray: '26 74' })),
      hubBusy && v3Theme === 'prism' && star(206, 88),
      h('text', { x: cx, y: cy - 3, textAnchor: 'middle', className: 'c4-topo-hub-title' }, bi('参谋', 'Chief')),
      h('text', { x: cx, y: cy + 12, textAnchor: 'middle', className: 'c4-topo-hub-sub' },
        hubState)),
    nodes.map(node => {
      const nodeLive = node.tone === 'active' || (node.id === 'advisor' && snap.advActive)
      return h('g', {
        key: node.id,
        onMouseEnter: () => setFocus(node.id), onMouseLeave: () => setFocus(''),
        onFocus: () => setFocus(node.id), onBlur: () => setFocus(''),
        'data-lit': Boolean(focus && related(node.id)), 'data-role': node.id, 'data-flow': node.id === 'advisor' && snap.advActive ? 'review' : node.signal,
        'data-selected': activeInspect === node.id ? '1' : '0',
        className: 'c4-topo-node' + (onSelectNode ? ' is-clickable' : ''),
        'data-tone': node.tone,
        ...bindNodeClick(node.id),
        'aria-label': node.label + ' · ' + node.sub + ' · ' + (
          node.id === 'lead' ? actions.lead
            : node.id === 'workers' ? bi('展开或收起分工', 'Toggle task details')
            : node.id === 'deliver' ? bi('查看成品', 'View results') : bi('打开协同设置', 'Open settings')),
      },
      h('path', {
        d: roundedRectPath(node.x - 52.5, node.y - 21.5, 105, 43, nodeRx + 2.5),
        className: 'c4-topo-node-focus',
        'aria-hidden': 'true',
      }),
      h('rect', { x: node.x - 50, y: node.y - 19, width: 100, height: 38, rx: nodeRx }),
      nodeLive && h('circle', { cx: node.x + 41, cy: node.y - 11, r: 4.5, className: 'c4-node-live-halo' }),
      nodeLive && h('circle', { cx: node.x + 41, cy: node.y - 11, r: 2.1, className: 'c4-node-live-dot' }),
      h('text', { x: node.x, y: node.y - 2, textAnchor: 'middle', className: 'c4-topo-title' }, node.label),
      h('text', { x: node.x, y: node.y + 11, textAnchor: 'middle', className: 'c4-topo-sub' }, node.sub))
    }),
    routeTags.length > 0 && h('g', { className: 'c4-route-tags-layer' }, routeTags),
    ripple && h('circle', { key: pulse.key, className: 'c4-ripple', cx: ripple.x, cy: ripple.y, r: 20, onAnimationEnd: () => setPulse(null) }))
  const title = bi('当前协作实时关系图', 'Live collaboration topology')
  const strip = h('div', { className: 'c4-topo-strip', 'data-c4-topo-strip': '1' },
    routes.map(r => h('button', {
      key: r.id,
      type: 'button',
      className: 'c4-topo-chip',
      'data-tone': r.tone,
      onClick: () => triggerNode(r.id),
    },
      h('span', { className: 'c4-topo-chip-k' }, r.label),
      h('span', { className: 'c4-topo-chip-v' }, r.sub))))
  return h('div', { className: 'c4-topo' + (compactTopo ? ' is-compact' : ''), 'data-c4-topo': '1', 'data-compact': compactTopo ? '1' : '0', role: 'group', 'aria-label': title },
    h('div', { className: 'c4-map-caption' }, bi('协作关系', 'Collaboration')),
    h('div', { className: 'c4-map-tools' },
      h('button', {
        type: 'button', className: 'c4-topo-toggle',
        'aria-pressed': compactTopo,
        title: compactTopo ? bi('展开协作图', 'Show diagram') : bi('收起为精简条', 'Compact view'),
        onClick: toggleCompactTopo,
      }, compactTopo ? bi('展开图', 'Graph') : bi('精简', 'Compact')),
      h('button', {
        type: 'button', className: 'c4-map-size', 'aria-haspopup': 'dialog',
        title: bi('放大协作图', 'Expand diagram'), 'aria-label': bi('放大协作图', 'Expand diagram'),
        onClick: () => { setExpanded(true); dialog.current?.showModal() },
      }, h(Icon, { name: 'maximize', size: 14 }))),
    compactTopo ? strip : map, !compactTopo && !expanded && preview,
    h('dialog', {
      className: 'c4-map-dialog', ref: dialog, 'aria-label': title,
      onClose: () => { setExpanded(false); setFocus('') },
      onKeyDown: e => {
        if (e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          dialog.current?.close()
        }
      },
      onClick: e => { if (e.target === e.currentTarget) dialog.current?.close() },
    },
      h('div', { className: 'c4-map-title' }, title,
        h('button', { type: 'button', 'aria-label': bi('关闭', 'Close'), onClick: () => dialog.current?.close() },
          h(Icon, { name: 'x', size: 16 }))),
      expanded && map, expanded && preview))
}

export function C4ProgressMetrics({ view, board, team, output, progress, deliveredFiles, consoleState = null, onInspect = null, activeInspectId = '' }) {
  const [nowTick, setNowTick] = React.useState(() => Date.now())
  const [durOpen, setDurOpen] = React.useState(true)
  const lastElapsedRef = React.useRef({ sid: '', ms: 0 })
  const rowsAnchorRef = React.useRef({ sig: '', at: Date.now() })
  const snap = consoleState || deriveSimpleConsoleState({ view, board, team, output, deliveredFiles, progress, now: Math.max(nowTick, Date.now()) })
  const { elapsedAnchor, elapsedEnd, durationRows } = snap.timing

  React.useEffect(() => {
    if (!snap.busy) return undefined
    const timer = setInterval(() => setNowTick(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [elapsedAnchor, snap.busy])

  const hasExactCount = !snap.freshTurnPending && ((snap.tasks.length > 0) || (snap.totalWorkers > 0))
  const doneCount = snap.tasks.length > 0 ? snap.doneTasks : snap.doneWorkers
  const totalCount = snap.tasks.length > 0 ? snap.tasks.length : snap.totalWorkers
  const ratio = hasExactCount && totalCount > 0 ? Math.min(1, Math.max(0, doneCount / totalCount)) : 0
  const circ = 2 * Math.PI * 22
  const dashOffset = circ * (1 - ratio)
  const rawRowsSig = durationRows.map(r => `${r.key}:${Math.round(Number(r.ms) || 0)}:${r.active ? 1 : 0}`).join('|')
  if (rowsAnchorRef.current.sig !== rawRowsSig) {
    rowsAnchorRef.current = { sig: rawRowsSig, at: Date.now() }
  }
  const liveDeltaMs = snap.busy ? Math.max(0, nowTick - rowsAnchorRef.current.at) : 0
  const liveDurationRows = durationRows.map(row => {
    const running = Boolean(row.active ?? snap.events.some(event => event?.kind === row.key && event.status === 'running' && !event.end))
    const ms = Math.max(0, Number(row.ms) || 0) + (running ? liveDeltaMs : 0)
    return { ...row, ms, running }
  })
  const maxMs = liveDurationRows.reduce((m, r) => Math.max(m, r.ms), 0) || 1
  const effEnd = snap.busy ? Math.max(nowTick, elapsedEnd) : elapsedEnd
  const sidKey = String(view?.sessionId || '')
  let elapsedMs = (elapsedAnchor > 0 && effEnd >= elapsedAnchor) ? (effEnd - elapsedAnchor) : 0
  if (elapsedMs <= 0 && liveDurationRows.length > 0) {
    elapsedMs = liveDurationRows.reduce((s, r) => s + (Number(r.ms) || 0), 0)
  }
  if (lastElapsedRef.current.sid !== sidKey) {
    lastElapsedRef.current = { sid: sidKey, ms: elapsedMs }
  } else if (elapsedMs > 0) {
    lastElapsedRef.current.ms = elapsedMs
  } else if (lastElapsedRef.current.ms > 0) {
    elapsedMs = lastElapsedRef.current.ms
  }
  const runElapsed = elapsedMs > 0
    ? c4StageFormatElapsed(elapsedMs)
    : '—'

  const ringDisplay = hasExactCount
    ? `${doneCount}/${totalCount}`
    : (snap.busy ? bi('推进', 'Run') : (snap.hasDelivered ? bi('完成', 'Done') : bi('待命', 'Idle')))

  return h('div', { className: 'c4-metrics', 'data-c4-metrics': '1', 'data-busy': snap.busy },
    h('div', { className: 'c4-metrics-ring-wrap' },
      h('svg', { viewBox: '0 0 56 56', className: 'c4-metrics-ring', 'aria-hidden': 'true' },
        h('circle', { className: 'cui-dial-ticks', fill: 'none', cx: 28, cy: 28, r: 26, pathLength: 40, strokeDasharray: '.24 .76' }),
        h('circle', { cx: 28, cy: 28, r: 22, className: 'c4-ring-bg', strokeDasharray: (!hasExactCount && !snap.busy && !snap.hasDelivered) ? '3 3' : undefined }),
        hasExactCount
          ? h('circle', {
              cx: 28,
              cy: 28,
              r: 22,
              className: 'c4-ring-fg',
              strokeDasharray: circ.toFixed(1),
              strokeDashoffset: dashOffset.toFixed(1),
            })
          : h('circle', {
              cx: 28,
              cy: 28,
              r: 22,
              className: 'c4-ring-fg' + (snap.busy ? ' is-indeterminate' : (snap.hasDelivered ? ' is-done' : '')),
              strokeDasharray: snap.busy ? '34 104' : (snap.hasDelivered ? '138.2 0' : '0 138.2'),
            })),
      h('span', { className: 'c4-metrics-ring-val' }, ringDisplay)),
    h('div', { className: 'c4-metrics-stats' },
      h('div', { className: 'c4-stat-chip' },
        h('span', { className: 'c4-stat-k' }, bi('总用时', 'Total')),
        h('strong', { className: 'c4-stat-v' }, runElapsed)),
      h('div', { className: 'c4-stat-chip' },
        h('span', { className: 'c4-stat-k' }, (!snap.deliverablesFinal && snap.fileCount > 0 && !snap.hasOutput) ? bi('阶段文件', 'Drafts') : bi('成品', 'Files')),
        (() => {
          const totalFileCount = snap.fileCount + (snap.hasOutput ? 1 : 0)
          const isWipZero = totalFileCount === 0 && Boolean(snap.busy || snap.doingTasks > 0)
          return h('strong', { className: 'c4-stat-v', 'data-wip': isWipZero ? '1' : '0' }, isWipZero ? bi('制作中', 'WIP') : String(totalFileCount))
        })()),
      ((snap.autoHarnessOn ? snap.enrolledHarnesses.length : snap.activeExternalRuns.length) + snap.linkedPeersCount > 0) && h('div', { className: 'c4-stat-chip' },
        h('span', { className: 'c4-stat-k' }, bi('协同', 'Peers')),
        h('strong', { className: 'c4-stat-v' }, String((snap.autoHarnessOn ? snap.enrolledHarnesses.length : snap.activeExternalRuns.length) + snap.linkedPeersCount)))),
    liveDurationRows.length > 0 && h('details', { className: 'c4-dur-fold', 'data-c4-dur-fold': '1', open: durOpen },
      h('summary', {
        className: 'c4-dur-fold-sum',
        onClick: e => {
          e.preventDefault()
          setDurOpen(v => !v)
        },
      }, bi(`耗时明细（${liveDurationRows.length} 项）`, `Timing breakdown (${liveDurationRows.length})`)),
      h('div', { className: 'c4-dur-bars' },
      liveDurationRows.map(row => {
        const task = snap.tasks.find(t => t.id === row.key)
        const running = row.running
        const pct = maxMs > 0 ? (row.ms / maxMs) * 100 : 0
        const barWidth = running ? Math.max(6, Math.min(100, pct)) : Math.max(0, Math.min(100, pct))
        const status = running ? bi('进行中','Running') : task?.status === 'blocked' ? bi('受阻','Blocked')
          : task?.status === 'done' ? bi('已完成','Done') : bi('累计','Recorded')
        const info = [task?.title || row.label, status, c4StageFormatElapsed(row.ms)].join(' · ')
        const rowPayload = { kind: 'phase', id: row.key, phaseKey: row.key, title: task?.title || row.label }
        return h('div', {
          key: row.key,
          className: 'c4-dur-row',
          tabIndex: 0,
          role: onInspect ? 'button' : undefined,
          'data-clickable': onInspect ? '1' : '0',
          'data-selected': activeInspectId === row.key ? '1' : '0',
          title: info,
          'aria-label': info,
          'data-running': Boolean(running),
          onClick: onInspect ? () => onInspect(rowPayload) : undefined,
          onKeyDown: onInspect ? e => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              onInspect(rowPayload)
            }
          } : undefined,
        },
        h('span', { className: 'c4-dur-label' }, task?.title || row.label),
        h('div', { className: 'c4-dur-track' },
          h('span', { className: 'c4-dur-fill', style: { width: barWidth + '%' } })),
        h('span', { className: 'c4-dur-time' }, c4StageFormatElapsed(row.ms)))
      }))))
}

function c4VisibleTarget(value) {
  const file = String(value || '').trim()
  if (!/^[\p{L}\p{N}._:/\\ ()-]+\.[a-z0-9]{1,12}$/iu.test(file) || /^(?:npm|node|python|git|bash|cmd|cd|cat|ls|sh|pwd) /i.test(file)) return ''
  return c4StagePlain(file.split(/[\\/]/).pop(), '', 32)
}


export function C4LiveActivityFeed({ view, board, team, progress, consoleState = null, embedded = false, compact = false, overview = false, onOpenCollab, onStop, onQuickPrompt, onInspect = null }) {
  const snap = consoleState || deriveSimpleConsoleState({ view, board, team, progress })
  const meta = { liveToolActivity: snap.live }
  const [showNudges, setShowNudges] = React.useState(false)
  const [tickNow, setTickNow] = React.useState(() => Date.now())
  React.useEffect(() => {
    if (!snap.busy) return undefined
    setTickNow(Date.now())
    const timer = setInterval(() => setTickNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [snap.busy, snap.timing.elapsedAnchor])
  const items = []
  if (meta.liveToolActivity?.running) {
    items.push({ id: 'live-tool', status: 'running', text: c4StageHumanLiveAction(meta.liveToolActivity, onInspect ? bi('查看执行详情', 'View activity') : ''), inspect: { kind: 'lead' } })
  }
  const livePhases = Array.isArray(meta.liveToolActivity?.phases) ? meta.liveToolActivity.phases : []
  const livePhaseNames = {
    plan: stagePhaseLabel('plan'),
    read: stagePhaseLabel('read'),
    write: stagePhaseLabel('write'),
    verify: stagePhaseLabel('verify'),
    work: stagePhaseLabel('work'),
  }
  if (livePhases.length > 0 && !snap.events.length) {
    for (const p of livePhases.slice(-4)) {
      const label = livePhaseNames[p?.key]
      if (!label) continue
      const isRunningPhase = Boolean(meta.liveToolActivity?.running && Number(p.segStart) > 0 && !p.endedAt)
      const countTxt = Number(p.count) > 1 ? bi(` · ${p.count} 次`, ` · ${p.count}x`) : ''
      const target = c4VisibleTarget(p.lastTarget)
      const targetTxt = target ? ' · ' + target : ''
      items.push({
        id: 'phase-' + p.key,
        status: isRunningPhase ? 'running' : 'done',
        text: `${label}${countTxt}${targetTxt}`,
        inspect: { kind: 'phase', id: p.key, phaseKey: p.key, title: label },
      })
    }
  }
  if (snap.advActive) {
    items.push({ id: 'live-adv', status: 'running', text: bi('顾问正在独立复核风险与完整度', 'Advisor is reviewing quality & risks'), inspect: { kind: 'advisor' } })
  }
  for (const ext of snap.activeExternalRuns.slice(0, 2)) {
    items.push({ id: 'ext-' + (ext.provider || ext.id || items.length), status: 'running', text: bi('外部工具协同处理中', 'External tool collaborating'), inspect: { kind: 'harness' } })
  }
  for (const ev of snap.events.slice(-4)) {
    const label = c4StagePlain(ev?.title || ev?.detail, bi('推进步骤', 'Step'), 44)
    if (!label) continue
    items.push({
      id: 'ev-' + (ev.start || items.length),
      status: ev.status === 'failed' ? 'failed' : (ev.status === 'running' ? 'running' : 'done'),
      text: label,
      inspect: { kind: ev.kind === 'review' ? 'advisor' : (ev.kind === 'worker' ? 'workers' : 'lead') },
    })
  }
  if (!items.length && !snap.freshTurnPending && snap.tasks.length > 0) {
    for (const t of snap.tasks.slice(-3)) {
      if (overview && t.status === 'done' && snap.timing.durationRows.some(row => row.key === t.id)) continue
      items.push({
        id: 't-' + (t.id || items.length),
        status: t.status === 'done' ? 'done' : (t.status === 'blocked' ? 'waiting' : (t.status === 'doing' ? 'running' : 'idle')),
        text: c4StagePlain(t.title, bi('待办事项', 'Task'), 44),
        inspect: { kind: 'phase', id: t.id, title: t.title },
      })
    }
  }
  const canPause = Boolean(progress?.canStop || snap.isAwayManaged)
  const visible = snap.busy || snap.waitingUser || snap.isAwayManaged || items.length > 0
  if (!visible) return null

  const activeRunningItem = items.find(it => it.status === 'running') || null
  const pulseText = snap.busy
    ? (activeRunningItem?.text || bi('正在处理请求', 'Working on your request'))
    : ''
  const feedListItems = snap.busy
    ? items.filter(it => it.id !== activeRunningItem?.id && it.text !== pulseText).slice(0, 4)
    : items.slice(0, 4)
  const liveAnchor = snap.timing.elapsedAnchor
  const nudgePresets = [
    { key: 'plan', label: bi('先出方案再动手', 'Plan first'), prompt: bi('请先给我简明方案再动手：', 'Please share a brief plan first: ') },
    { key: 'style', label: bi('调整配色风格', 'Adjust colors'), prompt: bi('请调整配色风格：', 'Please adjust the color style: ') },
    { key: 'concise', label: bi('内容精简一些', 'Make it concise'), prompt: bi('请把结果再精简一些：', 'Please make the result more concise: ') },
  ]
  const showTicker = Boolean(snap.busy && !(embedded && !overview && progress?.statusText === pulseText))
  const tickerContent = [
    h('span', { className: 'c4-live-pulse-dot', 'aria-hidden': 'true' }),
    h('span', { className: 'c4-live-pulse-text', role: 'status' }, pulseText),
    liveAnchor > 0 && h('span', { className: 'c4-live-pulse-time' }, bi('本轮 ', 'Turn ') + c4StageFormatElapsed(Math.max(0, Math.max(tickNow, Date.now()) - liveAnchor))),
    onInspect && h(Icon, { name: 'chevron', size: 11 }),
  ]
  const showActionRow = Boolean(
    (onQuickPrompt || onOpenCollab || (canPause && onStop))
    && (!overview || snap.busy || snap.waitingUser || snap.isAwayManaged),
  )

  return h('div', { className: 'c4-live-feed', 'data-c4-live-feed': '1' },
    showTicker && (onInspect
      ? h('button', {
          type: 'button',
          className: 'c4-live-pulse-bar is-clickable',
          onClick: () => onInspect(activeRunningItem?.inspect || { kind: 'lead' }),
        }, ...tickerContent)
      : h('div', { className: 'c4-live-pulse-bar' }, ...tickerContent)),
    feedListItems.length > 0 && h(compact ? 'details' : 'div', { className: 'c4-live-feed-list', 'aria-live': 'polite' },
      compact && h('summary', null, bi('最近活动 · ', 'Activity · ') + feedListItems.length),
      feedListItems.map(it => onInspect && it.inspect
        ? h('button', {
            key: it.id,
            type: 'button',
            className: 'c4-live-feed-row is-clickable',
            'data-status': it.status,
            onClick: () => onInspect(it.inspect),
          },
            h('span', { className: 'c4-live-feed-dot', 'aria-hidden': 'true' }),
            h('span', { className: 'c4-live-feed-text' }, it.text),
            h(Icon, { name: 'chevron', size: 11 }))
        : h('div', { key: it.id, className: 'c4-live-feed-row', 'data-status': it.status },
            h('span', { className: 'c4-live-feed-dot', 'aria-hidden': 'true' }),
            h('span', { className: 'c4-live-feed-text' }, it.text)))),
    (showNudges || snap.busy) && onQuickPrompt && h('div', { className: 'c4-live-nudges', 'data-c4-live-nudges': '1' },
      nudgePresets.map(n => h('button', {
        key: n.key,
        type: 'button',
        className: 'c4-live-nudge-chip',
        'data-live-nudge': n.key,
        onClick: () => { setShowNudges(false); onQuickPrompt(n.prompt) },
      }, n.label))),
    showActionRow && h('div', { className: 'c4-live-feed-actions' },
      embedded && !snap.busy && onQuickPrompt && h('button', {
        type: 'button', className: 'c4-live-action-btn', 'aria-expanded': showNudges,
        onClick: () => setShowNudges(v => !v),
      }, bi('快捷指令', 'Shortcuts'), h(Icon, { name: 'chevron', size: 12 })),
      onQuickPrompt && h('button', {
        type: 'button',
        className: 'c4-live-action-btn',
        'data-live-action': 'supplement',
        onClick: () => {
          setShowNudges(false)
          onQuickPrompt(bi('补充一点要求：', 'Additional note: '))
        },
      }, h(Icon, { name: 'edit', size: 12 }), bi('补充要求', 'Add note')),
      onOpenCollab && h('button', {
        type: 'button',
        className: 'c4-live-action-btn',
        'data-live-action': 'collab',
        onClick: () => onOpenCollab('mode'),
      }, h(Icon, { name: 'network', size: 12 }), bi('协作设置', 'Collaboration')),
      canPause && onStop && h('button', {
        type: 'button',
        className: 'c4-live-action-btn is-warn',
        'data-live-action': 'pause',
        onClick: () => onStop(progress?.stopKind || 'managed'),
      }, h(Icon, { name: 'stop', size: 12 }), snap.isAwayManaged ? bi('结束托管', 'End managed mode') : bi('暂停执行', 'Pause execution'))))
}
