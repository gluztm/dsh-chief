/**
 * chief-network.js — 跨会话消息路由、子代理通信、休眠/活跃会话目录与 pre-step delta 投递
 *
 * 已拆分为扁平兄弟模块（零循环依赖，对外导出契约完全不变）：
 *   - chief-network-envelope.js（信封构建、脱敏、drop 状态与集群进度）
 *   - chief-network-delivery.js（投递、信箱读取、pre-step delta 与唤醒）
 *   - 本文件保留 listPeerDirectory（含 contextPct 遥测）与统一导出门面。
 */
import {
  nextId,
  clamp,
  cleanMultiline,
  loadChiefState,
  getLinkedCluster,
  resolveWorkspaceConfig,
  clusterView,
} from './chief-state.js'
import { isChiefSessionEnabled } from './state-schema.js'
import {
  registerChiefDirectRequestHook,
  buildMessageEnvelope,
  summarizeBoardProgress,
  PEER_DROP_TTL_MS,
  findUnansweredIncomingPeerMails,
  hasUnansweredIncomingPeerMail,
  clearPeerDropState,
  syncPeerDropToWaitingSenders,
  collectClusterPeerProgress,
} from './chief-network-envelope.js'
import { createChiefNetworkDelivery } from './chief-network-delivery.js'
import {
  registerPeerDirectoryReader,
  registerHarnessLeadWakeHandler,
  detectLocalHarnessBinaries,
  discoverHarnessProviders,
  refreshBubbleDiscovery,
  computeBubbleState,
  resolveExternalHarnessTarget,
  dispatchBubbleHarness,
} from './network-harness.js'

const BACKGROUND_SESSION_TITLE_RE = /^(?:mnemon\s*[·•:\-]|memory\s+maintenance\b|mnemon-(?:review|run|maint)|chief-probe\b|dsh-chief-probe\b)/i
const BACKGROUND_SESSION_ID_RE = /^(?:mnemon|subagent|chief-probe|dsh-chief-probe)-/i
const USER_SESSION_ORIGINS = new Set(['user', 'human', 'interactive'])

function isSubagentHeader(hdr, agentObj = null) {
  if (hdr && (hdr.origin === 'subagent' || hdr.parentSession || hdr.parentSessionId || Number(hdr.delegationDepth || 0) > 0)) {
    return true
  }
  if (agentObj && (agentObj.origin === 'subagent' || agentObj.parentId || agentObj.parentSession || agentObj.parentSessionId || Number(agentObj.delegationDepth || 0) > 0)) {
    return true
  }
  return false
}

function isHiddenOrNonUserSession({ sid = '', header = null, title = '', agent = null, liveSession = null } = {}) {
  if (isSubagentHeader(header, agent)) return true
  const trimmedSid = String(sid || '').trim()
  if (trimmedSid && BACKGROUND_SESSION_ID_RE.test(trimmedSid)) return true
  const hdrOrigin = String((header && header.origin) || '').trim().toLowerCase()
  if (hdrOrigin && !USER_SESSION_ORIGINS.has(hdrOrigin)) return true
  const agOrigin = String((agent && agent.origin) || '').trim().toLowerCase()
  if (agOrigin && !USER_SESSION_ORIGINS.has(agOrigin)) return true
  if (
    (agent && agent.blank === true)
    || (header && header.blank === true)
    || (liveSession && (liveSession.blank === true || liveSession.seq === 0))
  ) {
    return true
  }
  const t = String(title || (agent && (agent.title || agent.name)) || '').trim()
  if (t && BACKGROUND_SESSION_TITLE_RE.test(t)) return true
  return false
}

/** Build complete addressable peer directory across lead, subagents, and federated root sessions. */
export async function listPeerDirectory(deps, sessionId) {
  const rootId = deps.resolveRootSessionId(sessionId) || String(sessionId || '')
  const state = loadChiefState()
  const cluster = getLinkedCluster(state, rootId)
  const runtime = deps.runtime
  const agentsSvc = runtime ? runtime.get('agents') : null
  const liveAgents = agentsSvc && typeof agentsSvc.list === 'function' ? agentsSvc.list() : []
  const archived = (() => {
    try {
      const list = runtime && runtime.get('workspaceRegistry')?.archivedSessionIds
      return Array.isArray(list) ? new Set(list) : new Set()
    } catch {
      return new Set()
    }
  })()

  const targets = []
  const seenKeys = new Set()
  const seenComposite = new Set()
  const clusterSnapshots = []
  const peerSessionTitles = new Set()

  for (const memberRootId of cluster) {
    const isCurrentRoot = memberRootId === rootId
    const board = deps.boardForSession(deps.boardFileFor(memberRootId))
    const roster = await deps.refreshSubagentTree(runtime, memberRootId, board)
    const rootAgent = agentsSvc && typeof agentsSvc.get === 'function' ? agentsSvc.get(memberRootId) : null
    const dormantCached = deps && deps.hostState && deps.hostState.dormantTitleCache instanceof Map
      ? deps.hostState.dormantTitleCache.get(memberRootId)
      : null
    const rootTitle = deps.sessionName(runtime, rootAgent || memberRootId)
      || (dormantCached && dormantCached.title)
      || ('会话 ' + memberRootId.replace(/^session-/, '').slice(0, 8))
    const memberProgressSummary = summarizeBoardProgress(board)
    if (!isCurrentRoot && rootTitle) peerSessionTitles.add(String(rootTitle).trim().toLowerCase())
    clusterSnapshots.push({ memberRootId, isCurrentRoot, board, roster, rootTitle, memberProgressSummary })
  }

  for (const snap of clusterSnapshots) {
    const { memberRootId, isCurrentRoot, board, roster, rootTitle, memberProgressSummary } = snap
    for (const entry of roster) {
      if (!entry) continue
      const isLead = entry.name === 'lead'
      const hasVerifiedChild = !isLead && Boolean(
        entry.verifiedInstance !== false
        && !entry.stale
        && entry.id
        && entry.id !== memberRootId
        && entry.status !== 'stale'
        && entry.status !== 'unavailable',
      )
      const entryNameLower = String(entry.name || '').trim().toLowerCase()
      if (!isLead && !hasVerifiedChild && entryNameLower && peerSessionTitles.has(entryNameLower)) {
        continue
      }
      const kind = isLead
        ? (isCurrentRoot ? 'lead' : 'peer-session')
        : (hasVerifiedChild ? 'subagent' : 'stale')
      const resolvedId = isLead
        ? memberRootId
        : (hasVerifiedChild ? String(entry.id) : '')
      const key = isCurrentRoot
        ? (isLead ? 'lead' : entry.name)
        : (isLead ? memberRootId : `${memberRootId}:${entry.name}`)
      const compositeId = `${kind}:${resolvedId || key}`
      if (seenKeys.has(key) || seenComposite.has(compositeId)) continue
      seenKeys.add(key)
      seenComposite.add(compositeId)
      const peerWs = isLead && !isCurrentRoot && state && state.workspaces ? state.workspaces[memberRootId] : null
      const peerDrop = peerWs && peerWs.runtimeGuard ? peerWs.runtimeGuard.peerDropState : null
      const isPeerInterrupted = Boolean(
        peerDrop && Number(peerDrop.at) > 0 && (Date.now() - Number(peerDrop.at) < PEER_DROP_TTL_MS) && entry.status !== 'running',
      )
      targets.push({
        key,
        id: resolvedId,
        agentId: resolvedId,
        rootId: memberRootId,
        parentRootId: memberRootId,
        name: isLead ? (isCurrentRoot ? '主对话' : rootTitle) : entry.name,
        handle: isCurrentRoot ? (isLead ? 'lead' : entry.name) : (isLead ? rootTitle : `${rootTitle}/${entry.name}`),
        kind,
        isCurrentRoot,
        ...(kind === 'stale' && entry.source === 'board-task' ? { placeholder: true } : {}),
        verifiedInstance: isLead || hasVerifiedChild,
        routable: isLead || hasVerifiedChild,
        status: kind === 'stale' ? 'stale' : (entry.status === 'running' ? 'running' : 'idle'),
        ...(isPeerInterrupted ? { interrupted: true, dropReason: peerDrop.reason || peerDrop.skipped || '' } : {}),
        taskTitle: entry.taskTitle || entry.description || (board && board.objective ? clamp(board.objective, 48) : ''),
        ...(isLead ? { progressSummary: memberProgressSummary, objective: clamp(board && board.objective ? board.objective : '', 80) } : {}),
        ...(entry.modelRef ? { modelRef: entry.modelRef } : {}),
        ...(entry.reasoningEffort ? { reasoningEffort: entry.reasoningEffort } : {}),
        ...(Number(entry.totalTokens) > 0 ? { totalTokens: Number(entry.totalTokens) } : {}),
        ...(Number(entry.cumulativeTokens) > 0 ? { cumulativeTokens: Number(entry.cumulativeTokens) } : {}),
        ...(Number(entry.contextWindow) > 0 ? { contextWindow: Number(entry.contextWindow) } : {}),
        ...(Number(entry.contextPct) > 0 ? { contextPct: Number(entry.contextPct) } : {}),
        ...(Number(entry.costCny) > 0 ? { costCny: Number(entry.costCny) } : {}),
        ...(Number(entry.steps) > 0 ? { steps: Number(entry.steps) } : {}),
        ...(Number(entry.elapsedMs) > 0 ? { elapsedMs: Number(entry.elapsedMs) } : {}),
        parentId: isLead ? memberRootId : (hasVerifiedChild ? (entry.parentId || memberRootId) : ''),
        mode: entry.mode || 'continuable',
      })
    }
  }
  const routableFirst = targets.filter(t => t.kind !== 'stale')
  const staleLast = targets.filter(t => t.kind === 'stale')
  targets.length = 0
  targets.push(...routableFirst, ...staleLast)

  // Other top-level standalone sessions on this machine (live + dormant/unvisited) that can be linked into the federation
  const liveSessBySid = new Map()
  try {
    const sessSvc = runtime && typeof runtime.get === 'function' ? runtime.get('sessions') : null
    const sList = sessSvc && typeof sessSvc.list === 'function' ? sessSvc.list() : []
    for (const s of Array.isArray(sList) ? sList : []) {
      if (!s || !s.id) continue
      liveSessBySid.set(String(s.id), s)
    }
  } catch {}

  const liveActMap = deps && deps.hostState && deps.hostState.liveToolActivity instanceof Map ? deps.hostState.liveToolActivity : null
  const getBindingFn = deps && typeof deps.getSessionBinding === 'function' ? deps.getSessionBinding : null
  const otherSessions = []
  const seenOtherIds = new Set()
  for (const ag of liveAgents) {
    const sid = String(ag && ag.id ? ag.id : '')
    if (!sid || archived.has(sid)) continue
    const agRoot = deps.resolveRootSessionId(sid, ag) || sid
    if (agRoot !== sid) continue // skip child subagent sessions here
    if (agRoot === rootId || seenOtherIds.has(agRoot)) continue
    const liveS = liveSessBySid.get(agRoot) || null
    const hdr = (liveS && liveS.header) || (ag && ag.header) || null
    const resolvedLiveName = deps.sessionName(runtime, ag) || ''
    if (isHiddenOrNonUserSession({ sid: agRoot, header: hdr, title: resolvedLiveName, agent: ag, liveSession: liveS })) continue
    seenOtherIds.add(agRoot)
    const isLinked = cluster.includes(agRoot)
    const b = deps.loadBoard(deps.boardFileFor(agRoot))
    const liveAct = liveActMap ? liveActMap.get(agRoot) : null
    const toolRunning = Boolean(liveAct && liveAct.running === true && (!liveAct.updatedAt || (Date.now() - Number(liveAct.updatedAt)) < 10 * 60_000))
    const isRunning = ag.status === 'running' || toolRunning
    const bind = getBindingFn ? getBindingFn(agRoot) : null
    otherSessions.push({
      id: agRoot,
      name: resolvedLiveName || ('会话 ' + agRoot.replace(/^session-/, '').slice(0, 8)),
      status: isRunning ? 'running' : 'idle',
      liveTool: toolRunning ? clamp(liveAct.lastTool || '', 36) : '',
      liveTarget: toolRunning ? clamp(liveAct.lastTarget || '', 48) : '',
      missionId: bind && bind.isMapped && bind.mission ? bind.missionId : '',
      missionTitle: bind && bind.isMapped && bind.mission ? clamp(bind.mission.title || '', 48) : '',
      generation: bind && bind.isMapped ? bind.generation : 1,
      dormant: false,
      linked: isLinked,
      objective: clamp(b && b.objective ? b.objective : '', 80),
      openTasks: Array.isArray(b && b.tasks) ? b.tasks.filter(t => t.status !== 'done').length : 0,
      progressSummary: summarizeBoardProgress(b),
    })
  }

  // Also discover dormant / unvisited root sessions scoped strictly to active user workspaces (no orphan/background disk scan)
  const hostState = deps && deps.hostState && typeof deps.hostState === 'object' ? deps.hostState : null
  if (hostState && !(hostState.dormantTitleCache instanceof Map)) {
    hostState.dormantTitleCache = new Map()
  }
  const titleCache = hostState ? hostState.dormantTitleCache : null

  const dormantCandidates = []
  const seenCandidates = new Set()
  const pushCandidate = (rawSid, headerHint = null, liveSessionHint = null) => {
    const sid = String(rawSid || '').trim()
    if (!sid || sid === rootId || archived.has(sid) || seenOtherIds.has(sid) || seenCandidates.has(sid)) return
    const liveS = liveSessionHint || liveSessBySid.get(sid) || null
    const effHeader = headerHint || (liveS && liveS.header) || null
    if (isHiddenOrNonUserSession({ sid, header: effHeader, liveSession: liveS })) return
    const agRoot = deps.resolveRootSessionId(sid) || sid
    if (agRoot !== sid) return
    seenCandidates.add(sid)
    dormantCandidates.push(sid)
  }

  let hasWorkspaceRegistry = false
  try {
    const wr = runtime && typeof runtime.get === 'function' ? runtime.get('workspaceRegistry') : null
    if (wr && typeof wr.list === 'function') {
      hasWorkspaceRegistry = true
      const wsList = wr.list()
      for (const ws of Array.isArray(wsList) ? wsList : []) {
        if (!ws) continue
        for (const sid of Array.isArray(ws.sessionIds) ? ws.sessionIds : []) {
          pushCandidate(sid)
        }
      }
    }
  } catch {}

  if (!hasWorkspaceRegistry) {
    for (const s of liveSessBySid.values()) {
      pushCandidate(s.id, s.header || null, s)
    }
  }

  const sessionQuery = runtime && typeof runtime.get === 'function' ? runtime.get('sessionQuery') : null
  const boundedDormant = dormantCandidates.slice(0, 40)
  const uncachedIds = boundedDormant.filter(sid => !titleCache || !titleCache.has(sid))
  if (uncachedIds.length > 0 && sessionQuery && typeof sessionQuery.readTitleSnapshots === 'function') {
    try {
      const tSig = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
        ? AbortSignal.timeout(2500)
        : undefined
      const obsList = await sessionQuery.readTitleSnapshots(uncachedIds, tSig)
      if (Array.isArray(obsList)) {
        for (const obs of obsList) {
          if (!obs || !obs.sessionId) continue
          const obsSid = String(obs.sessionId)
          if (obs.status !== 'fulfilled' || !obs.value) {
            if (titleCache) {
              titleCache.set(obsSid, { title: '', isSubagent: false, isHidden: true, missing: true, blank: true })
            }
            continue
          }
          const hdr = obs.value.session || null
          const folded = String((obs.value.title && obs.value.title.title) || '').trim()
          const liveS = liveSessBySid.get(obsSid) || null
          const isSub = isSubagentHeader(hdr)
          const isHidden = isHiddenOrNonUserSession({ sid: obsSid, header: hdr, title: folded, liveSession: liveS })
          if (titleCache) {
            titleCache.set(obsSid, { title: folded, isSubagent: isSub, isHidden, missing: false, blank: !folded })
          }
        }
      }
    } catch {}
  }

  for (const sid of boundedDormant) {
    let cachedMeta = titleCache ? titleCache.get(sid) : null
    if (!cachedMeta) {
      const liveS = liveSessBySid.get(sid) || null
      const hdr = liveS && liveS.header ? liveS.header : null
      const isSub = isSubagentHeader(hdr)
      const isHidden = isHiddenOrNonUserSession({ sid, header: hdr, liveSession: liveS })
      cachedMeta = { title: '', isSubagent: isSub, isHidden, missing: false, blank: false }
      if (titleCache) titleCache.set(sid, cachedMeta)
    }
    if (cachedMeta.missing || cachedMeta.isSubagent || cachedMeta.isHidden) continue
    const b = deps.loadBoard(deps.boardFileFor(sid))
    const hasBoardContent = Boolean(b && (b.objective || (Array.isArray(b.tasks) && b.tasks.length > 0)))
    const foldedTitle = cachedMeta.title || ''
    const namedTitle = foldedTitle || deps.sessionName(runtime, sid) || ''
    if (!namedTitle && !hasBoardContent && !cluster.includes(sid)) continue
    if (cachedMeta.blank && !hasBoardContent && !cluster.includes(sid)) continue
    const resolvedName = namedTitle || ('会话 ' + sid.replace(/^session-/, '').slice(0, 8))
    if (isHiddenOrNonUserSession({ sid, title: resolvedName })) continue
    seenOtherIds.add(sid)
    const bind = getBindingFn ? getBindingFn(sid) : null
    otherSessions.push({
      id: sid,
      name: resolvedName,
      status: 'idle',
      liveTool: '',
      liveTarget: '',
      missionId: bind && bind.isMapped && bind.mission ? bind.missionId : '',
      missionTitle: bind && bind.isMapped && bind.mission ? clamp(bind.mission.title || '', 48) : '',
      generation: bind && bind.isMapped ? bind.generation : 1,
      dormant: true,
      linked: cluster.includes(sid),
      objective: clamp(b && b.objective ? b.objective : '', 80),
      openTasks: Array.isArray(b && b.tasks) ? b.tasks.filter(t => t.status !== 'done').length : 0,
      progressSummary: summarizeBoardProgress(b),
    })
  }

  otherSessions.sort((a, b) =>
    (Number(b.status === 'running') - Number(a.status === 'running'))
    || (Number(Boolean(b.linked)) - Number(Boolean(a.linked)))
    || (Number(!b.dormant) - Number(!a.dormant)),
  )

  return {
    rootId,
    cluster,
    targets,
    otherSessions,
  }
}

function matchTargetPeer(targets, rawTarget) {
  let q = String(rawTarget || '').trim().replace(/^@/, '')
  if (!q) return null
  let kindFilter = ''
  const kindMatch = q.match(/^(lead|peer-session|subagent|stale):(.*)$/i)
  if (kindMatch) {
    kindFilter = kindMatch[1].toLowerCase()
    q = String(kindMatch[2] || '').trim()
    if (!q) return null
  }
  const pool = kindFilter
    ? targets.filter(t => t && String(t.kind || '').toLowerCase() === kindFilter)
    : targets
  const routable = pool.filter(t => t && t.kind !== 'stale' && t.routable !== false)
  const stale = pool.filter(t => t && (t.kind === 'stale' || t.routable === false))
  const lower = q.toLowerCase()
  if (!kindFilter && (lower === 'lead' || lower === 'main' || lower === '主对话' || lower === '主代理')) {
    return routable.find(t => t.kind === 'lead' && t.isCurrentRoot) || routable[0] || null
  }
  const kindPriority = t => (t.kind === 'lead' || t.kind === 'peer-session' ? 0 : 1)
  const sortCandidates = list => list.slice().sort((a, b) =>
    (kindPriority(a) - kindPriority(b)) || (Number(Boolean(b.isCurrentRoot)) - Number(Boolean(a.isCurrentRoot))),
  )
  // 1. Exact id / agentId / key match on live/routable targets first
  for (const t of routable) {
    if (
      (t.id && t.id.toLowerCase() === lower)
      || (t.agentId && t.agentId.toLowerCase() === lower)
      || t.key.toLowerCase() === lower
    ) {
      return t
    }
  }
  // 2a. Exact handle match on live/routable targets
  const handleHits = routable.filter(t => String(t.handle || '').toLowerCase() === lower)
  if (handleHits.length === 1) return handleHits[0]
  if (handleHits.length > 1) return sortCandidates(handleHits)[0]

  // 2b. Exact name match with cross-session disambiguation
  const exactNameHits = routable.filter(t => String(t.name || '').toLowerCase() === lower)
  if (exactNameHits.length === 1) return exactNameHits[0]
  if (exactNameHits.length > 1) {
    const sessionHits = exactNameHits.filter(t => t.kind === 'lead' || t.kind === 'peer-session')
    if (sessionHits.length === 1) return sessionHits[0]
    const localHits = exactNameHits.filter(t => t.isCurrentRoot)
    if (localHits.length === 1) return localHits[0]
    return { _ambiguous: true, candidates: sortCandidates(exactNameHits) }
  }

  // 2c. Short-name match with local-first resolution or ambiguity error
  const shortHits = routable.filter(t => String(t.name || '').split('/').pop().toLowerCase() === lower)
  if (shortHits.length === 1) return shortHits[0]
  if (shortHits.length > 1) {
    const localHits = shortHits.filter(t => t.isCurrentRoot)
    if (localHits.length === 1) return localHits[0]
    return { _ambiguous: true, candidates: sortCandidates(shortHits) }
  }

  // 3. Partial substring match prioritizing lead / peer-session, then local subagents, then remote
  const leadOrPeerFuzzy = routable.find(t =>
    (t.kind === 'lead' || t.kind === 'peer-session')
    && (t.name.toLowerCase().includes(lower) || t.handle.toLowerCase().includes(lower)),
  )
  if (leadOrPeerFuzzy) return leadOrPeerFuzzy
  const localFuzzy = routable.find(t =>
    t.isCurrentRoot && (t.name.toLowerCase().includes(lower) || t.handle.toLowerCase().includes(lower)),
  )
  if (localFuzzy) return localFuzzy
  const remoteFuzzy = routable.find(t =>
    t.name.toLowerCase().includes(lower) || t.handle.toLowerCase().includes(lower),
  )
  if (remoteFuzzy) return remoteFuzzy
  // 4. Fallback exact match against stale entries so deliverSinglePeer emits a precise stale_target rejection
  return stale.find(t =>
    t.key.toLowerCase() === lower
    || t.handle.toLowerCase() === lower
    || t.name.toLowerCase() === lower
    || t.name.split('/').pop().toLowerCase() === lower,
  ) || null
}

const {
  deliverCrossMessage,
  consumePreStepDelta,
  readMailboxForAgent,
  wakeLeadAfterHarnessSettlement,
} = createChiefNetworkDelivery({ listPeerDirectory, matchTargetPeer })

registerPeerDirectoryReader(listPeerDirectory)
registerHarnessLeadWakeHandler(wakeLeadAfterHarnessSettlement)

export {
  registerChiefDirectRequestHook,
  buildMessageEnvelope,
  PEER_DROP_TTL_MS,
  findUnansweredIncomingPeerMails,
  hasUnansweredIncomingPeerMail,
  clearPeerDropState,
  syncPeerDropToWaitingSenders,
  collectClusterPeerProgress,
  deliverCrossMessage,
  consumePreStepDelta,
  readMailboxForAgent,
  detectLocalHarnessBinaries,
  discoverHarnessProviders,
  refreshBubbleDiscovery,
  computeBubbleState,
  resolveExternalHarnessTarget,
  dispatchBubbleHarness,
}
