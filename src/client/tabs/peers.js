/**
 * src/client/tabs/peers.js — 协同系统架构、本机外协/待命池与协同消息记录流页签（外壳）
 *
 * Sub-modules extracted under ./peers/:
 *   - topology.js
 *   - squad-canvas.js
 *   - discovery-panel.js
 *   - mailbox-panel.js
 */
import { React, h } from '../react-runtime.js'
import { SESSION_PALETTE } from '../constants.js'
import { bi, effortMeta } from '../i18n.js'
import { patch, focusSecInput } from '../store.js'
import {
  clampTitle,
  shortSession,
  shortModelName,
  isInternalProbeName,
  colorForRootSession,
} from '../utils.js'
import {
  loadChiefView,
  loadChiefModels,
  requestTogglePeerLink,
  toggleBubbleHarness,
  toggleBubbleLock,
  emergencyStopBubble,
  refreshBubbleDiscovery,
  retireSubagentsApi,
  restoreArchivedSubagentApi,
  cuiFormatRetireSubagentsFeedback,
  loadArchiveDetail,
  updateSecConfig,
} from '../api.js'
import { openHostOfficialTeamsTab, hasHostTeamsTab } from '../api/v300.js'
import { Icon, AccCard } from '../components/common.js'
import { cuiThemeFromSkin } from '../v3/themes.js'
import { CuiWaitingCenter } from '../v3/waiting-center.js'
import {
  buildSquadHierarchy,
  computeLiquidLinks,
} from './peers/topology.js'
import { deriveSimpleConsoleState } from '../simple/console-state.js'
import { useCollaborationRoutes } from '../simple/stage-visuals.js'
import { renderPeersSquadCanvas } from './peers/squad-canvas.js'
import { renderPeersDiscoveryPanel } from './peers/discovery-panel.js'
import { renderPeersMailboxPanel } from './peers/mailbox-panel.js'

export function PeersTab({ view, themeId = '' }) {
  const resolvedTheme = themeId || cuiThemeFromSkin((view && view.uiSkin) || 'glass')
  React.useEffect(() => {
    setSubFilter('all')
    setSubLimit(SUB_BATCH)
    setShowArchivedInGraph(false)
    void loadChiefView(false)
  }, [view.sessionId])

  const sec = view.secView || {}
  const meta = view.chiefMeta || {}
  const selfRootId = view.sessionId || ''
  const rawPeers = Array.isArray(sec.peers) ? sec.peers : []
  const archivedSubagents = Array.isArray(meta.archivedSubagents) ? meta.archivedSubagents : []
  const archivedIdSet = new Set(archivedSubagents.map(x => String((x && x.id) || '')).filter(Boolean))
  const archivedNameSet = new Set(archivedSubagents.map(x => String((x && x.name) || '')).filter(Boolean))
  const hiddenProbePeers = view.showInternalProbes
    ? []
    : rawPeers.filter(p => p && p.kind === 'subagent' && p.status !== 'running' && isInternalProbeName(p.name || p.key))
  const hiddenArchivedPeers = rawPeers.filter(
    p => p && p.kind === 'subagent' && p.status !== 'running' && (archivedIdSet.has(String(p.id || '')) || archivedNameSet.has(String(p.name || ''))),
  )
  const hiddenProbeSet = new Set(hiddenProbePeers)
  const hiddenArchivedSet = new Set(hiddenArchivedPeers)
  const peers = rawPeers.filter(p => p && p.kind !== 'stale' && !hiddenProbeSet.has(p) && !hiddenArchivedSet.has(p))
  const otherSessions = Array.isArray(sec.otherSessions) ? sec.otherSessions : []
  const mailbox = Array.isArray(sec.mailbox) ? sec.mailbox : []

  const bubble = (sec.bubble && typeof sec.bubble === 'object') ? sec.bubble : {}
  const bubbleLocked = Boolean(bubble.locked)
  const bubbleAutoLocked = Boolean(bubble.autoLocked)
  const bubbleLockReason = String(bubble.lockReason || '')
  const enrolledHarnesses = Array.isArray(bubble.enrolledHarnesses) ? bubble.enrolledHarnesses : []
  const availableHarnesses = Array.isArray(bubble.availableHarnesses) ? bubble.availableHarnesses : []
  const standbySessions = otherSessions.filter(s => s && !s.linked)

  // External Harness directory & colors (for both new harness: roots and legacy stored mailbox records)
  const knownHarnessMap = new Map([
    ['codex', 'Codex'],
    ['claude-code', 'Claude Code'],
    ['claude', 'Claude Code'],
  ])
  for (const hObj of [...enrolledHarnesses, ...availableHarnesses]) {
    if (!hObj || !hObj.provider) continue
    const pk = String(hObj.provider).trim().toLowerCase()
    if (pk) knownHarnessMap.set(pk, String(hObj.label || hObj.provider))
  }
  const normalizeHarnessProvider = (raw) => {
    const clean = String(raw || '').trim().replace(/^@+/, '').toLowerCase()
    if (!clean) return ''
    if (clean === 'claude') return 'claude-code'
    return clean
  }
  const colorForHarness = (provider) => {
    const pk = normalizeHarnessProvider(provider)
    if (pk === 'claude-code') {
      return { dot: '#D97757', bg: 'rgba(217,119,87,0.14)', border: 'rgba(217,119,87,0.40)', text: '#ea8c6e' }
    }
    if (pk === 'codex') {
      return { dot: '#38bdf8', bg: 'rgba(56,189,248,0.14)', border: 'rgba(56,189,248,0.40)', text: '#7dd3fc' }
    }
    return { dot: '#f59e0b', bg: 'rgba(245,158,11,0.14)', border: 'rgba(245,158,11,0.40)', text: '#fbbf24' }
  }
  const formatHarnessLabel = (provider) => {
    const pk = normalizeHarnessProvider(provider)
    if (!pk) return 'Harness'
    return knownHarnessMap.get(pk) || (pk.charAt(0).toUpperCase() + pk.slice(1))
  }
  const detectExternalHarnessProvider = (mail) => {
    if (!mail || typeof mail !== 'object') return ''
    const fRoot = String(mail.fromRootId || '').trim()
    if (fRoot.startsWith('harness:')) return normalizeHarnessProvider(fRoot.slice(8))
    const tRoot = String(mail.toRootId || '').trim()
    if (tRoot.startsWith('harness:')) return normalizeHarnessProvider(tRoot.slice(8))
    const subj = String(mail.subject || '')
    const sm = subj.match(/外部\s*Harness\s*(?:派单|回执)\s*[·•:\-]\s*([a-z0-9._-]+)/i)
    if (sm && sm[1]) return normalizeHarnessProvider(sm[1])
    for (const cand of [mail.from, mail.to, mail.fromSession, mail.toSession]) {
      const token = String(cand || '').trim().replace(/^@+/, '').toLowerCase()
      if (token && knownHarnessMap.has(token)) return normalizeHarnessProvider(token)
    }
    return ''
  }

  // Build human-readable session title lookup & color resolver across cluster
  const rootNameMap = new Map()
  if (selfRootId) rootNameMap.set(selfRootId, '主对话')
  for (const p of peers) {
    if (p && p.kind === 'lead') rootNameMap.set(p.rootSessionId || p.id || selfRootId, p.name || '主对话')
    else if (p && p.kind === 'peer-session') rootNameMap.set(p.id || p.rootSessionId, p.name || shortSession(p.id))
  }
  for (const s of otherSessions) {
    if (s && s.id && !rootNameMap.has(s.id)) rootNameMap.set(s.id, s.name || shortSession(s.id))
  }
  const labelForRoot = (rid) => {
    if (typeof rid === 'string' && rid.startsWith('harness:')) {
      return formatHarnessLabel(rid.slice(8))
    }
    if (!rid || (selfRootId && rid === selfRootId)) return '主对话'
    return clampTitle(rootNameMap.get(rid) || shortSession(rid), 14)
  }

  // Classify and group mailbox messages into clean color-coded drawers
  const mailFilter = view.mailChannelFilter || 'all'
  const openDrawers = (view.mailOpenDrawers && typeof view.mailOpenDrawers === 'object') ? view.mailOpenDrawers : {}
  const drawersMap = new Map()
  const ensureDrawer = (key, metaObj) => {
    if (!drawersMap.has(key)) drawersMap.set(key, { key, ...metaObj, items: [] })
    return drawersMap.get(key)
  }

  for (const mail of mailbox) {
    if (!mail) continue
    if (mail.detachedFromCluster) {
      ensureDrawer('detached', {
        kind: 'detached',
        channelTag: bi('已断开', 'Isolated'),
        title: bi('已断开的历史消息（不发给主对话）', 'Disconnected History'),
        colors: [{ dot: '#8e8e93', bg: 'rgba(142,142,147,0.1)', border: 'rgba(142,142,147,0.3)' }],
        order: 99,
        defaultOpen: false,
      }).items.push(mail)
      continue
    }
    const fromR = String(mail.fromRootId || mail.fromSession || selfRootId || '').trim()
    const toR = String(mail.toRootId || '').trim()
    const participants = Array.isArray(mail.participantRoots)
      ? [...new Set(mail.participantRoots.filter(Boolean).map(String))]
      : []
    const isBroadcast = mail.channelType === 'broadcast' || toR === 'all' || String(mail.toSession || mail.to || '').toLowerCase() === 'all'
    if (isBroadcast) {
      const cols = (participants.length > 0 ? participants : [selfRootId].filter(Boolean))
        .slice(0, 4)
        .map(id => colorForRootSession(id, selfRootId))
      ensureDrawer('broadcast', {
        kind: 'broadcast',
        channelTag: bi('广播', 'Broadcast'),
        title: bi('全体成员 (@全体)', 'All Members (@All)'),
        colors: cols.length ? cols : [SESSION_PALETTE[0], SESSION_PALETTE[1]],
        order: 0,
        defaultOpen: true,
      }).items.push(mail)
      continue
    }
    const extProvider = detectExternalHarnessProvider(mail)
    const uniqueRoots = [...new Set([...participants, fromR, (toR && toR !== 'all' ? toR : '')].filter(Boolean))]
    if (mail.channelType === 'multi' || (!extProvider && uniqueRoots.length > 2)) {
      const sorted = uniqueRoots.slice().sort()
      ensureDrawer('multi:' + sorted.join('|'), {
        kind: 'cross',
        channelTag: bi('多窗', 'Group'),
        title: `${sorted.slice(0, 3).map(labelForRoot).join(' · ')}${sorted.length > 3 ? bi(` 等${sorted.length}窗`, ` +${sorted.length}`) : ''}`,
        colors: sorted.slice(0, 4).map(id => (id.startsWith('harness:') ? colorForHarness(id.slice(8)) : colorForRootSession(id, selfRootId))),
        order: 1,
        defaultOpen: true,
      }).items.push(mail)
      continue
    }
    if (extProvider) {
      const localRoot = (fromR && !fromR.startsWith('harness:')
        ? fromR
        : (toR && !toR.startsWith('harness:') && toR !== 'all' ? toR : selfRootId)) || selfRootId || 'self'
      ensureDrawer('harness:' + localRoot + '|' + extProvider, {
        kind: 'cross',
        channelTag: bi('跨窗 · 外协', 'External'),
        title: `${labelForRoot(localRoot)} ↔ ${formatHarnessLabel(extProvider)}`,
        colors: [colorForRootSession(localRoot, selfRootId), colorForHarness(extProvider)],
        order: 2,
        defaultOpen: true,
      }).items.push(mail)
      continue
    }
    if (mail.channelType === 'pair' || (fromR && toR && fromR !== toR && toR !== 'all')) {
      const pair = [fromR || selfRootId, toR || fromR].filter(Boolean).sort()
      if (pair.length >= 2 && pair[0] !== pair[1]) {
        ensureDrawer('pair:' + pair.join('|'), {
          kind: 'cross',
          channelTag: bi('跨窗', 'Cross'),
          title: `${labelForRoot(pair[0])} ↔ ${labelForRoot(pair[1])}`,
          colors: pair.map(id => (id.startsWith('harness:') ? colorForHarness(id.slice(8)) : colorForRootSession(id, selfRootId))),
          order: 2,
          defaultOpen: true,
        }).items.push(mail)
        continue
      }
    }
    const internalRoot = fromR || (toR && toR !== 'all' ? toR : '') || selfRootId || 'self'
    const col = colorForRootSession(internalRoot, selfRootId)
    ensureDrawer('internal:' + internalRoot, {
      kind: 'internal',
      channelTag: bi('内部', 'Internal'),
      title: labelForRoot(internalRoot),
      colors: [col],
      order: internalRoot === selfRootId ? 3 : 4,
      defaultOpen: internalRoot === selfRootId,
    }).items.push(mail)
  }

  const drawerList = [...drawersMap.values()]
    .filter(d => mailFilter === 'all' || (mailFilter === 'detached' ? d.kind === 'detached' : d.kind === mailFilter))
    .sort((a, b) => a.order - b.order)

  const hasLinkedNetwork = peers.some(p => p && p.kind === 'peer-session')
  const hasDetachedMail = [...drawersMap.values()].some(d => d.kind === 'detached')
  const hasArchivableSubagents = peers.some(p => p && p.kind === 'subagent' && p.status !== 'running')

  const [metricsOpen, setMetricsOpen] = React.useState(false)
  const compactTeam = (view.uiExperienceMode || 'simple') !== 'expert'
  const showMetrics = !compactTeam || metricsOpen
  const [confirmStop, setConfirmStop] = React.useState(false)
  const [dispatchTarget, setDispatchTarget] = React.useState('')
  const [dispatchText, setDispatchText] = React.useState('')
  const [allowEdits, setAllowEdits] = React.useState(false)
  const [sending, setSending] = React.useState(false)
  const [dispatchError, setDispatchError] = React.useState('')
  const pending = React.useRef(false)
  const inspectOnly = dispatchTarget === 'codex' && !allowEdits
  const selectHarness = provider => {
    if (pending.current) return
    setDispatchTarget(d => d === provider ? '' : provider)
    setAllowEdits(false)
    setDispatchError('')
    setChainNextProvider('')
    setChainInstruction('')
    setChainExpanded(false)
  }
  const [chainExpanded, setChainExpanded] = React.useState(false)
  const [chainNextProvider, setChainNextProvider] = React.useState('')
  const [chainInstruction, setChainInstruction] = React.useState('')
  const [selectedStreamKey, setSelectedStreamKey] = React.useState('')
  const [lockShake, setLockShake] = React.useState(false)
  const [dragOverZone, setDragOverZone] = React.useState('')
  const [linkLayout, setLinkLayout] = React.useState({ w: 0, h: 0, links: [] })
  const [refreshingDock, setRefreshingDock] = React.useState(false)
  const [actionBusy, setActionBusy] = React.useState('')
  const [expandedMailIds, setExpandedMailIds] = React.useState({})
  const [expandedMailDrawers, setExpandedMailDrawers] = React.useState({})
  const [archivedDrawerOpen, setArchivedDrawerOpen] = React.useState(false)
  const [retireBusyKey, setRetireBusyKey] = React.useState('')
  const [subFilter, setSubFilter] = React.useState('all')
  const [subViewMode, setSubViewMode] = React.useState('cards')
  const SUB_BATCH = 8
  const [subLimit, setSubLimit] = React.useState(SUB_BATCH)
  const [showArchivedInGraph, setShowArchivedInGraph] = React.useState(false)
  const [hasTeamsTab, setHasTeamsTab] = React.useState(() => hasHostTeamsTab())
  React.useEffect(() => {
    const check = () => setHasTeamsTab(hasHostTeamsTab())
    check()
    if (typeof setTimeout !== 'function') return undefined
    const t = setTimeout(check, 1200)
    return () => clearTimeout(t)
  }, [view.sessionId])

  const handleRefreshDock = async (e) => {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation()
    if (refreshingDock) return
    setRefreshingDock(true)
    try {
      await refreshBubbleDiscovery()
    } finally {
      setRefreshingDock(false)
    }
  }

  const stageRef = React.useRef(null)
  const hubRef = React.useRef(null)
  const advisorRef = React.useRef(null)
  const leadRef = React.useRef(null)
  const allyClusterRef = React.useRef(null)
  const dragPayloadRef = React.useRef(null)

  React.useEffect(() => {
    if (!confirmStop) return undefined
    const timer = setTimeout(() => setConfirmStop(false), 4500)
    return () => clearTimeout(timer)
  }, [confirmStop])

  React.useEffect(() => {
    if (!lockShake) return undefined
    const timer = setTimeout(() => setLockShake(false), 520)
    return () => clearTimeout(timer)
  }, [lockShake])

  const squad = buildSquadHierarchy({
    peers,
    enrolledHarnesses,
    standbySessions,
    availableHarnesses,
    selfRootId,
    otherSessions,
  })
  const { branches, harnessWing, readyStandbyHarnesses, counts } = squad
  const primaryBranch = branches.find(b => b.roleTier === 'primary') || branches[0] || null
  const peerBranches = branches.filter(b => b && b !== primaryBranch)
  const hasRightAllies = peerBranches.length > 0 || harnessWing.length > 0
  const hasStandby = squad.standbySessions.length > 0 || readyStandbyHarnesses.length > 0

  const rightAlliesList = []
  if (hasRightAllies) {
    const hasH = harnessWing.length > 0
    const hasP = peerBranches.length > 0
    const accentColor = bubbleLocked
      ? '#f59e0b'
      : (hasH && harnessWing[0].provider === 'claude-code'
          ? '#D97757'
          : (hasH ? '#38bdf8' : peerBranches[0].accent.dot))
    const linkKind = hasH ? 'harness' : 'peer'
    const linkLbl = hasH && hasP ? bi('派单/联动', 'Ext/Link') : (hasH ? bi('派单', 'Dispatch') : bi('联动', 'Linked'))
    rightAlliesList.push({
      uid: 'ally-cluster',
      kind: linkKind,
      color: accentColor,
      label: linkLbl,
    })
  }

  const snap = deriveSimpleConsoleState({ view, board: view.board, team: view.c4Team })
  const routes = useCollaborationRoutes(snap)
  const isWorking = snap.links.chief
  const hostTeamSummary = (view.secView && view.secView.hostTeamSummary) || null
  const hostTeamCounts = (hostTeamSummary && hostTeamSummary.counts) || { total: 0, inProgress: 0, pending: 0, completed: 0, blocked: 0 }
  const hostTeamAlerts = Array.isArray(hostTeamSummary && hostTeamSummary.alerts) ? hostTeamSummary.alerts : []
  const hostTeamWarnAlerts = hostTeamAlerts.filter(a => a && (a.severity === 'warn' || a.severity === 'error'))
  const activeJobs = (sec.hostJobs || []).filter(j => j && ['running', 'stopping'].includes(j.status))
  const waits = (hostTeamSummary?.teamTasks || []).filter(t => t.status === 'blocked')
  const activitySummary = [
    hostTeamWarnAlerts.length ? bi(`需检查 ${hostTeamWarnAlerts.length} 项`, `Review ${hostTeamWarnAlerts.length}`) : '',
    hostTeamCounts.blocked ? bi(`等待 ${hostTeamCounts.blocked} 项`, `Waiting ${hostTeamCounts.blocked}`) : '',
    activeJobs.length ? bi(`后台作业 ${activeJobs.length} 项`, `Background jobs ${activeJobs.length}`) : '',
    hostTeamCounts.total ? bi(`官方任务已完成 ${hostTeamCounts.completed}/${hostTeamCounts.total}`, `Team tasks ${hostTeamCounts.completed}/${hostTeamCounts.total} done`) : '',
  ].filter(Boolean)
  const activityRows = [
    ...hostTeamWarnAlerts.map(a => [bi('需检查', 'Review'), a.title, a.detail]),
    ...waits.map(t => [bi('等待依赖', 'Waiting'), t.subject, [t.owner, t.blockedBy?.join(', ')].filter(Boolean).join(' · ')]),
    ...activeJobs.map(j => [j.status === 'stopping' ? bi('停止中', 'Stopping') : bi('运行中', 'Running'), j.label || j.kind || j.jobId, j.progressText]),
    ...(hostTeamSummary?.teamTasks || []).filter(t => t.status !== 'blocked').map(t => [
      t.status === 'completed' ? bi('已完成', 'Done') : t.status === 'in_progress' ? bi('进行中', 'In progress') : bi('待处理', 'Pending'),
      t.subject, t.owner,
    ]),
  ]
  const hotSubagentMap = new Map(
    (Array.isArray(hostTeamSummary && hostTeamSummary.hotSubagents) ? hostTeamSummary.hotSubagents : [])
      .filter(hItem => hItem && hItem.name)
      .map(hItem => [String(hItem.name), hItem]),
  )

  const catalog = view.secModelsCatalog || sec.models || null
  const followRef = (catalog && (catalog.followRef || catalog.defaultRef)) || meta.followModelRef || ''
  const chiefRawRef = meta.modelRef || followRef || ''
  const chiefOff = chiefRawRef === '__none__'
  const chiefModelName = chiefOff
    ? bi('已关闭', 'Off')
    : (chiefRawRef ? shortModelName(chiefRawRef, catalog, true) : bi('跟随主对话', 'Follow Lead'))
  const chiefEffortMeta = effortMeta(meta.thinkingEffort || 'auto')
  const hasExplicitAdvisor = Boolean(meta.advisorModelRef && String(meta.advisorModelRef).trim())
  const advisorOff = chiefOff || meta.advisorEnabled === false || meta.advisorDisabled === true
  const advisorModelName = advisorOff
    ? bi('已暂停', 'Paused')
    : (hasExplicitAdvisor ? shortModelName(meta.advisorModelRef, catalog, true) : bi('跟随参谋', 'Follows Chief'))
  const advisorEffortMeta = effortMeta(meta.advisorThinkingEffort || meta.thinkingEffort || 'auto')
  const advConsults = meta.advisorConsults || sec.advisorConsults || null
  const advBusyNow = snap.advActive
  const advisorHolds = Array.isArray(sec.advisorHolds)
    ? sec.advisorHolds
    : (Array.isArray(advConsults && advConsults.holds) ? advConsults.holds : [])
  const nowInqMs = Date.now()
  const openPeersInq = (Array.isArray(sec.inquiries) ? sec.inquiries : []).filter(
    q => q && (q.status === 'pending' || q.status === 'delivered') && !(q.expiresAt && nowInqMs > q.expiresAt),
  )
  const openRouterPeersInq = openPeersInq.filter(q => (q.channel || 'chief_router') === 'chief_router')
  const openAdvisorPeersInq = openPeersInq.filter(q => q.channel === 'advisor')
  const openModelSlot = (slotKey, e) => {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation()
    patch({
      secModelMenuOpen: true,
      secModelMenuSlot: slotKey,
      secPermMenuOpen: false,
      tacticalMenuOpen: false,
      secPaceMenuOpen: false,
    })
    void loadChiefModels()
  }

  const directReview = routes.find(r => r.id === 'directReview')
  const linkActivity = {
    hubLead: !chiefOff && (isWorking || openRouterPeersInq.length > 0),
    hubAlly: !chiefOff && snap.links.tools.length > 0,
    advisorActive: snap.links.reviewSource === 'chief',
    leadReview: directReview?.signal === 'review',
    advisorHoldCount: advisorHolds.length,
    advisorInquiryCount: directReview?.signal === 'inquiry' ? 1 : 0,
    advisorOff,
  }

  const layoutSig = [
    snap.links.reviewSource, directReview?.signal,
    view.peersNetCollapsed ? '1' : '0',
    branches.map(b => `${b.uid}:${b.children.length}:${b.raw && b.raw.status === 'running' ? 1 : 0}`).join(','),
    harnessWing.map(hItem => `${hItem.provider}:${hItem.running ? 1 : 0}`).join(','),
    bubbleLocked ? 'L' : 'U',
    isWorking ? 'W1' : 'W0',
    advisorOff ? 'AO' : (advBusyNow ? 'AB' : (advisorHolds.length > 0 ? `AH${advisorHolds.length}` : (openAdvisorPeersInq.length > 0 ? `AI${openAdvisorPeersInq.length}` : (hasExplicitAdvisor ? 'AE' : 'AF')))),
    openRouterPeersInq.length > 0 ? `RI${openRouterPeersInq.length}` : 'R0',
    subFilter,
    subViewMode,
    subLimit,
    showArchivedInGraph ? 'AG1' : 'AG0',
    `${linkActivity.hubLead ? 1 : 0}${linkActivity.hubAlly ? 1 : 0}`,
  ].join('|')

  React.useLayoutEffect(() => {
    if (view.peersNetCollapsed) return undefined
    const measure = () => {
      const allyMap = new Map()
      if (allyClusterRef.current) allyMap.set('ally-cluster', allyClusterRef.current)
      const next = computeLiquidLinks(
        stageRef.current,
        hubRef.current,
        advisorRef.current,
        leadRef.current,
        allyMap,
        rightAlliesList,
        linkActivity,
      )
      setLinkLayout(prev => {
        if (
          prev.w === next.w
          && prev.h === next.h
          && prev.links.length === next.links.length
          && prev.links.every((l, idx) =>
            l.d === next.links[idx].d
            && l.color === next.links[idx].color
            && l.label === next.links[idx].label
            && l.active === next.links[idx].active,
          )
        ) {
          return prev
        }
        return next
      })
    }
    measure()
    let ro = null
    if (typeof ResizeObserver !== 'undefined' && stageRef.current) {
      ro = new ResizeObserver(measure)
      ro.observe(stageRef.current)
    }
    return () => {
      if (ro) ro.disconnect()
    }
  }, [layoutSig])

  const triggerLockedReject = (reasonHint) => {
    setLockShake(true)
    patch({
      notice: reasonHint || bi(
        '🔒 协同工作中已锁定编队；请等待收工或点「⏹ 急停解体」',
        '🔒 Squad locked while active; finish or Emergency Stop first',
      ),
    })
  }

  const performJoin = ({ kind, id, item }) => {
    if (bubbleLocked) {
      triggerLockedReject()
      return
    }
    const busyId = 'join:' + id
    if (actionBusy === busyId) return
    if (kind === 'standby-session') {
      const sess = item || squad.standbySessions.find(s => s.id === id)
      if (sess) requestTogglePeerLink(sess, true)
    } else if (kind === 'standby-harness') {
      const hObj = item || readyStandbyHarnesses.find(x => x.provider === id)
      if (hObj) {
        setActionBusy(busyId)
        void toggleBubbleHarness(hObj.provider, true, {
          label: hObj.label,
          role: hObj.roleHint || hObj.role,
        }).finally(() => setActionBusy(cur => (cur === busyId ? '' : cur)))
      }
    }
  }

  const performLeave = ({ kind, id, branch }) => {
    if (bubbleLocked) {
      triggerLockedReject()
      return
    }
    if (kind === 'peer-session') {
      const bObj = branch || peerBranches.find(b => b.rootId === id)
      const sessObj = (bObj && bObj.linkedSessObj) || {
        id,
        name: (bObj && bObj.raw && bObj.raw.name) || shortSession(id),
        linked: true,
      }
      requestTogglePeerLink(sessObj, false)
    } else if (kind === 'harness') {
      if (dispatchTarget === id) setDispatchTarget('')
      const hObj = harnessWing.find(x => x.provider === id)
      void toggleBubbleHarness(id, false, { label: (hObj && hObj.label) || id })
    }
  }

  const beginDragItem = (e, payload) => {
    dragPayloadRef.current = payload
    try {
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', JSON.stringify(payload))
    } catch {}
  }

  const endDragItem = () => {
    dragPayloadRef.current = null
    setDragOverZone('')
  }

  const readDragPayload = (e) => {
    if (dragPayloadRef.current) return dragPayloadRef.current
    try {
      const raw = e.dataTransfer && e.dataTransfer.getData('text/plain')
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  }

  const handleZoneDragOver = (e, acceptFromZone, zoneName) => {
    const p = dragPayloadRef.current
    if (p && p.fromZone !== acceptFromZone) return
    e.preventDefault()
    if (dragOverZone !== zoneName) setDragOverZone(zoneName)
  }

  const handleMembraneDrop = (e) => {
    e.preventDefault()
    setDragOverZone('')
    const payload = readDragPayload(e)
    dragPayloadRef.current = null
    if (!payload || payload.fromZone !== 'outside') return
    performJoin(payload)
  }

  const handleStandbyDrop = (e) => {
    e.preventDefault()
    setDragOverZone('')
    const payload = readDragPayload(e)
    dragPayloadRef.current = null
    if (!payload || payload.fromZone !== 'inside') return
    performLeave(payload)
  }

  const summaryParts = [
    `${counts.primary} ${bi('主对话', 'Main')}`,
    counts.secondary > 0 ? `${counts.secondary} ${bi('个子代理', 'Sub')}` : '',
    counts.peer > 0 ? `${counts.peer} ${bi('个联动窗', 'Linked')}` : '',
    counts.harness > 0 ? `${counts.harness} ${bi('个外部工具', 'Tools')}` : '',
  ].filter(Boolean)

  const dispatchHarnessMeta = dispatchTarget
    ? (harnessWing.find(x => x.provider === dispatchTarget) || readyStandbyHarnesses.find(x => x.provider === dispatchTarget) || null)
    : null


  return h(
    'div',
    {
      className: 'dnb-view cui-page-wrap',
      'data-cui-page': 'peers',
      'data-team-compact': showMetrics ? '0' : '1',
      'data-cui-theme': resolvedTheme,
    },
    // Section 1: Collaboration System Topology & Standby Dock
    h(
      'div',
      { className: 'cui-home-zone', 'data-cui-home-zone': 'net', 'data-dnb-section': 'peers-net' },
      h(
        AccCard,
        {
          open: !view.peersNetCollapsed,
          onToggle: () => patch({ peersNetCollapsed: !view.peersNetCollapsed }),
        tone: 'cyan',
        icon: h(Icon, { name: 'network', size: 12.5, style: { color: 'var(--dnb-text-2)' } }),
        title: bi('协同成员', 'Team'),
        headTitle: bubbleLocked
          ? bi('协作中暂禁增减，可等完工或点击急停解锁', 'Locked during work: finish or Stop & Unlock first')
          : bi('展示成员层级与协作连线，支持拖拽编队', 'Shows squad hierarchy & live links; drag or click to enroll'),
        count: counts.total ? (counts.running > 0 ? `${counts.running}/${counts.total}` : String(counts.total)) : '',
        preview: bubbleLocked
          ? `🔒 ${bubbleLockReason || bi('协作中暂禁增减', 'Locked while active')}`
          : summaryParts.join(' · '),
        bodyStyle: { padding: '10px' },
        actions: h(
          React.Fragment,
          null,
          hasTeamsTab
            ? h('button', {
                type: 'button',
                className: 'dnb-pill',
                'data-cui-open-host-teams': '1',
                style: { height: 24, fontSize: 11, padding: '0 8px' },
                'data-cui-tip-title': bi('打开「编队」视图', 'Open "Teams" View'),
                'data-cui-tip-meta': bi('拓扑 · 泳道 · 协作事件', 'Topology · Swimlane · Events'),
                'data-cui-tip': bi(
                  '跳转到主窗口已安装的「编队」页签（如 dsh-context 提供的子代理拓扑与泳道）；本页负责跨窗口联动、外部工具调度、写冲突预警与一键急停。',
                  'Switch to the installed "Teams" tab in the main pane (e.g. dsh-context topology & swimlanes); this page handles cross-window links, external tools, conflict alerts & emergency stop.',
                ),
                onClick: () => {
                  const res = openHostOfficialTeamsTab()
                  if (res && res.ok === false) {
                    patch({ notice: bi('当前主窗口未检测到「编队」页签', 'Host Teams tab not found in this window') })
                  }
                },
              }, bi('编队视图 ↗', 'Teams View ↗'))
            : null,
          (hiddenProbePeers.length > 0 || (view.showInternalProbes && rawPeers.some(p => p && isInternalProbeName(p.name || p.key))))
            ? h('button', {
                type: 'button',
                className: 'dnb-pill',
                style: { height: 22, fontSize: 10.5, padding: '0 7px', borderStyle: 'dashed' },
                'data-cui-tip': bi('显示或隐藏后台自动检查类的子代理', 'Show or hide background probe subagents'),
                onClick: () => patch({ showInternalProbes: !view.showInternalProbes }),
              }, view.showInternalProbes ? bi('隐藏后台检查', 'Hide Checks') : bi(`后台检查 (${hiddenProbePeers.length})`, `Checks (${hiddenProbePeers.length})`))
            : null,
          peers.length > 1
            ? h('button', {
                type: 'button',
                className: 'dnb-pill dnb-pill-accent',
                style: { height: 24, fontSize: 11, padding: '0 8px' },
                'data-cui-tip': bi('在下方输入框快捷切换到 @全体 广播模式', 'Switch composer below to broadcast to @All'),
                onClick: () => {
                  patch({ secTarget: 'all', secMode: 'steer', notice: bi('已选好发给所有人，请在下方输入', 'Sending to everyone; type below') })
                  focusSecInput()
                },
              }, bi('@发给全体', '@Message All'))
            : null,
        ),
      },
      h(
        'div',
        { className: 'dnb-bubble-stage' },
        activitySummary.length
          ? h('details', {
              key: view.sessionId,
              className: 'cui-host-teams-bridge',
              'data-cui-host-teams-bridge': '1',
              'data-warn': hostTeamWarnAlerts.length ? '1' : '0',
            },
            h('summary', null, activitySummary.map((part, i) =>
              h('span', { key: i }, part),
            )),
            h('div', { className: 'cui-host-activity' }, activityRows.map(([status, title, note], index) =>
              h('div', { key: index, className: 'cui-host-activity-row' },
                h('span', null, status),
                h('div', null, title, note ? h('div', null, note) : null),
              ),
            )),
          ) : null,
        h(CuiWaitingCenter, {
          sessionId: view.sessionId,
          waitingCenter: (view.secView && view.secView.waitingCenter) || (view.chiefMeta && view.chiefMeta.waitingCenter) || null,
          stopped: Boolean(view.secView && view.secView.config && (view.secView.config.stopped || view.secView.config.paceMode === 'stopped')),
        }),
        // Unified Collaboration System Canvas
        h(
          'div',
          {
            className: 'dnb-liquid-canvas',
            'data-locked': bubbleLocked ? '1' : '0',
            'data-working': isWorking ? '1' : '0',
            'data-shake': lockShake ? '1' : '0',
            'data-dual': hasRightAllies ? '1' : '0',
            'data-dragover': dragOverZone === 'inside' ? '1' : '0',
            onDragOver: e => handleZoneDragOver(e, 'outside', 'inside'),
            onDragLeave: () => { if (dragOverZone === 'inside') setDragOverZone('') },
            onDrop: handleMembraneDrop,
          },
          // Top Bar: Full-width across outer frosted canvas
          h(
            'div',
            { className: 'dnb-liquid-topbar' },
            h(
              'div',
              { className: 'dnb-bubble-status', 'data-locked': bubbleLocked ? '1' : '0', 'data-working': isWorking ? '1' : '0' },
              h('span', { className: 'dnb-bubble-status-dot' }),
              h(
                'span',
                { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
                bubbleLocked
                  ? bi(`🔒 工作中已锁死${bubbleLockReason ? ' · ' + bubbleLockReason : ''}`, `🔒 Locked${bubbleLockReason ? ' · ' + bubbleLockReason : ''}`)
                  : (isWorking
                      ? bi('协同工作中', 'Collaborating')
                      : bi('协同待命', 'Standby')),
              ),
            ),
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 } },
              (() => {
                const autoExtOn = Boolean(meta?.tacticalModes?.autoExternalHarness)
                return h('button', {
                  type: 'button',
                  className: 'dnb-pill',
                  'data-cui-auto-ext-harness': '1',
                  'data-active': autoExtOn ? '1' : '0',
                  'aria-pressed': autoExtOn,
                  disabled: actionBusy === 'autoExt',
                  style: { height: 22, padding: '0 8px', fontSize: 10.5 },
                  title: bi(
                    '开启后允许主对话（mail.send）与参谋长自主向水泡外部工具（Codex / Claude Code）派单；关闭时仅支持你在面板手动派单或在对话中显式点名 @codex / @claude。',
                    'When on, Lead (mail.send) and Chief may autonomously dispatch to external harnesses; when off, only manual panel dispatch or explicit @codex/@claude mentions are allowed.',
                  ),
                  onClick: (e) => {
                    if (e && typeof e.stopPropagation === 'function') e.stopPropagation()
                    if (actionBusy === 'autoExt') return
                    setActionBusy('autoExt')
                    void updateSecConfig({ tacticalModes: { autoExternalHarness: !autoExtOn } })
                      .finally(() => setActionBusy(cur => (cur === 'autoExt' ? '' : cur)))
                  },
                }, autoExtOn ? bi('外部自主协同：开', 'Auto External: On') : bi('外部自主协同：关', 'Auto External: Off'))
              })(),
              h('button', {
                type: 'button',
                className: 'dnb-pill',
                disabled: (bubbleAutoLocked && bubbleLocked) || actionBusy === 'lock',
                'data-active': bubble.manualLocked ? '1' : '0',
                style: { height: 22, padding: '0 8px', fontSize: 10.5 },
                title: (bubbleAutoLocked && bubbleLocked)
                  ? bi('有成员运行中，自动锁生效中；请先急停或等完工后再解锁', 'Auto-locked by active workers; finish or Emergency Stop first')
                  : (bubbleLocked ? bi('点击解除手动编队锁', 'Unlock manual squad lock') : bi('开干前手动锁死当前编队结构，防误拆', 'Manually lock squad structure before starting work')),
                onClick: (e) => {
                  if (e && typeof e.stopPropagation === 'function') e.stopPropagation()
                  if (bubbleAutoLocked && bubbleLocked) {
                    triggerLockedReject()
                    return
                  }
                  if (actionBusy === 'lock') return
                  setActionBusy('lock')
                  void toggleBubbleLock(!bubble.manualLocked)
                    .finally(() => setActionBusy(cur => (cur === 'lock' ? '' : cur)))
                },
              }, (bubbleAutoLocked && bubbleLocked)
                ? bi('自动锁定', 'Auto-locked')
                : (bubble.manualLocked ? bi('解锁', 'Unlock') : bi('锁定成员', 'Lock'))),
              bubbleLocked
                ? h('button', {
                    type: 'button',
                    className: 'dnb-pill dnb-bubble-estop-btn',
                    'data-confirm': confirmStop ? '1' : '0',
                    disabled: actionBusy === 'estop',
                    style: { height: 22, padding: '0 8px', fontSize: 10.5 },
                    'data-cui-tip': bi('安全中断所有运行中的子代理、联动窗口和外部工具，并解锁编队', 'Interrupt all running workers & tools and unlock squad'),
                    onClick: (e) => {
                      if (e && typeof e.stopPropagation === 'function') e.stopPropagation()
                      if (!confirmStop) {
                        setConfirmStop(true)
                        return
                      }
                      if (actionBusy === 'estop') return
                      setConfirmStop(false)
                      setDispatchTarget('')
                      setActionBusy('estop')
                      void emergencyStopBubble()
                        .finally(() => setActionBusy(cur => (cur === 'estop' ? '' : cur)))
                    },
                  }, confirmStop ? bi('确认停止全员?', 'Confirm Stop?') : bi('⏹ 全部停止并解锁', '⏹ Stop & Unlock'))
                : null,
            ),
          ),

          (() => {
            const activeRoutes = routes.filter(r => r.id !== 'deliver' && Boolean(r.signal) && !(directReview && r.id === 'advisor' && !r.signal))
            if (!activeRoutes.length) return null
            return h('div', { className: 'cui-routes', 'data-live-only': '1', 'aria-label': bi('实时协作链路','Live connections') },
              activeRoutes.map(r => {
                const advisor = r.id === 'advisor' || r.id === 'directReview'
                const from = advisor && snap.links.reviewSource === 'operator' && !r.signal ? bi('手动','Manual') : r.source === 'lead' ? bi('主对话','Main') : bi('参谋','Chief')
                const to = r.id === 'harness' ? 'Harness' : r.id === 'peers' ? bi('联动窗','Chats') : r.label
                const back = r.signal === 'receive' || r.signal === 'inquiry'
                const target = { lead: '.dnb-liquid-lead-orb', workers: '.dnb-squad-sub-toolbar', peers: '.dnb-liquid-peer-block', harness: '[data-tier="harness"]', advisor: '.dnb-liquid-advisor-hub' }[r.id]
                return h('button', {
                  key: r.id, type: 'button', 'data-route': r.id, 'data-flow': r.signal, 'data-tone': r.tone,
                  title: [r.detail, advisor ? bi('选择顾问模型','Advisor model') : bi('定位成员','Show members')].filter(Boolean).join(' · '),
                  onClick: e => {
                    if (advisor) return openModelSlot('advisor', e)
                    const page = e.currentTarget.closest('[data-cui-page="peers"]')
                    const el = page?.querySelector(target) || page?.querySelector(r.id === 'workers' ? '.dnb-liquid-lead-orb' : '.dnb-liquid-dock')
                    el?.scrollIntoView({ block: 'nearest' })
                    if (el && !el.hasAttribute('tabindex')) el.tabIndex = -1
                    el?.focus({ preventScroll: true })
                  },
                },
                h('span', null, from),
                h('svg', { viewBox: '0 0 40 12', 'aria-hidden': true },
                  h('path', { d: 'M1 6H39', opacity: .45 }),
                  r.signal && h('path', { className: 'c4-transit', pathLength: 100, d: back ? 'M39 6H1' : 'M1 6H39' }),
                  h('path', { d: back ? 'M7 2L2 6L7 10' : 'M33 2L38 6L33 10' })),
                h('span', null, to),
                h('span', null, r.id === 'lead' && snap.links.dispatchAt ? (snap.links.lead ? bi('执行中','Working') : bi('刚发起派遣','Dispatched')) : r.sub),
                r.detail && h('small', null, r.detail))
              }))
          })(),
          renderPeersSquadCanvas({
            view, meta,
            data: { selfRootId, rawPeers, archivedSubagents, bubbleLocked, compactTeam, showMetrics, SUB_BATCH, squad, primaryBranch, peerBranches, hasRightAllies, isWorking, hotSubagentMap, linkLayout, harnessWing },
            refs: { stageRef, hubRef, advisorRef, leadRef, allyClusterRef },
            models: { catalog, chiefRawRef, chiefOff, chiefModelName, chiefEffortMeta, hasExplicitAdvisor, advisorOff, advisorModelName, advisorEffortMeta, advBusyNow, advisorHolds },
            filters: { metricsOpen, setMetricsOpen, dispatchTarget, subFilter, setSubFilter, subViewMode, setSubViewMode, subLimit, setSubLimit, showArchivedInGraph, setShowArchivedInGraph },
            actions: { selectHarness, openRouterPeersInq, openAdvisorPeersInq, openModelSlot, performLeave, beginDragItem, endDragItem, setRetireBusyKey },
          }),
        ),
        renderPeersDiscoveryPanel({
          data: { selfRootId, bubble, bubbleLocked, pending, inspectOnly, squad, hasRightAllies, hasStandby, refreshingDock, actionBusy, readyStandbyHarnesses, harnessWing },
          drag: { dragOverZone, setDragOverZone, beginDragItem, endDragItem, handleZoneDragOver, handleStandbyDrop },
          dispatch: { dispatchHarnessMeta, dispatchTarget, setDispatchTarget, dispatchText, setDispatchText, allowEdits, setAllowEdits, sending, setSending, dispatchError, setDispatchError, selectedStreamKey, setSelectedStreamKey },
          chain: { chainExpanded, setChainExpanded, chainNextProvider, setChainNextProvider, chainInstruction, setChainInstruction },
          actions: { selectHarness, handleRefreshDock, performJoin },
        }),
        // Archived Subagents Drawer moved below Standby Dock (auto-hidden when empty & nothing retirable)
        (archivedSubagents.length > 0 || hasArchivableSubagents)
          ? h(
              'div',
              { className: 'cui-arch-sub-drawer', 'data-cui-archived-subagents': '1' },
              h(
                'div',
                { className: 'cui-arch-sub-head' },
                h('button', {
                  type: 'button',
                  className: 'cui-arch-sub-toggle',
                  'data-cui-archived-toggle': '1',
                  'data-open': archivedDrawerOpen ? '1' : '0',
                  'data-cui-tip': bi('查看已归档隐藏的子代理及其结果摘要', 'View archived subagents and their saved summaries'),
                  onClick: () => setArchivedDrawerOpen(v => !v),
                },
                h(Icon, { name: 'chevron', size: 12 }),
                h('span', null, bi(`已归档子代理 (${archivedSubagents.length})`, `Archived Subagents (${archivedSubagents.length})`))),
                h('button', {
                  type: 'button',
                  className: 'dnb-mini-btn',
                  'data-cui-peers-retire-btn': '1',
                  disabled: retireBusyKey === 'retire',
                  'data-cui-tip': bi('把已完工并闲置的子代理结论自动存入资料柜，并从编队画布收纳隐藏', 'Archive idle completed subagents into Docs and tidy the canvas'),
                  onClick: async () => {
                    setRetireBusyKey('retire')
                    try {
                      const res = await retireSubagentsApi({ sessionId: selfRootId })
                      const fb = cuiFormatRetireSubagentsFeedback(res)
                      patch({ notice: fb.text })
                      if (res && res.ok && (res.retiredCount || 0) > 0) setArchivedDrawerOpen(true)
                    } finally { setRetireBusyKey('') }
                  },
                }, retireBusyKey === 'retire' ? bi('归档中…', 'Archiving…') : bi('📦 归档已完成', '📦 Archive Completed')),
              ),
              archivedDrawerOpen
                ? (archivedSubagents.length === 0
                    ? h('div', { className: 'cui-arch-sub-empty' }, bi('暂未归档子代理；完工并闲置后可自动收纳至此。', 'No archived subagents yet.'))
                    : h('div', { className: 'cui-arch-sub-list' },
                        archivedSubagents.map(item => h('div', { key: item.id || item.name, className: 'cui-arch-sub-row', 'data-cui-archived-row': item.id || item.name },
                          h('div', { style: { minWidth: 0, flex: 1 } },
                            h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
                              h('strong', { style: { fontSize: 12, color: 'var(--cui-text, var(--dnb-text))' } }, `@${item.name || item.id}`),
                              item.archiveEntryId ? h('button', {
                                type: 'button',
                                className: 'dnb-mini-btn',
                                'data-cui-archived-archive': item.archiveEntryId,
                                'data-cui-tip': bi('在「资料」页打开这份子代理结论备份', 'Open this subagent summary in Docs'),
                                onClick: () => {
                                  patch({ tab: 'archive', settingsOpen: false, archiveFocusKey: `session:${item.archiveEntryId}` })
                                  void loadArchiveDetail(item.archiveEntryId, false, { scope: 'session' })
                                },
                              }, `#${item.archiveEntryId}`) : null,
                            ),
                            item.summary ? h('div', { className: 'cui-arch-sub-sum' }, String(item.summary).slice(0, 180)) : null,
                          ),
                          h('button', {
                            type: 'button',
                            className: 'dnb-mini-btn',
                            'data-cui-archived-restore': item.id || item.name,
                            disabled: retireBusyKey === (item.id || item.name),
                            'data-cui-tip': bi('把该子代理重新放回上方活跃队列显示', 'Restore this subagent back to the active queue'),
                            onClick: async () => {
                              const k = item.id || item.name
                              setRetireBusyKey(k)
                              try {
                                const res = await restoreArchivedSubagentApi({ sessionId: selfRootId, target: k })
                                if (res && res.ok) {
                                  patch({ notice: bi(`↩ 已还原 @${item.name || k} 显示到活跃队列`, `↩ Restored @${item.name || k}`) })
                                } else {
                                  patch({ notice: `⚠️ ${(res && res.error) || bi('还原归档子代理失败', 'Failed to restore subagent')}` })
                                }
                              } finally { setRetireBusyKey('') }
                            },
                          }, bi('还原显示', 'Restore')),
                        ))))
                : null,
            )
          : h('span', { 'data-cui-archived-subagents': '0', style: { display: 'none' } }),
      ),
    ),
    ),

    renderPeersMailboxPanel({
      view, meta, peers, mailbox,
      state: { mailFilter, openDrawers, drawerList, hasDetachedMail, expandedMailIds, setExpandedMailIds, expandedMailDrawers, setExpandedMailDrawers },
    }),
  )
}

/* ------------------------------------ Header Model Popover & Suggestions */
