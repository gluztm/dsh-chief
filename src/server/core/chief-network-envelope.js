/**
 * chief-network-envelope.js — Message envelope formatting, JSON sanitization, drop-state & cluster progress helpers.
 * Extracted from chief-network.js.
 */
import {
  MAIL_CAP,
  CHIEF_RELAY_SOURCE,
  nextId,
  clamp,
  cleanMultiline,
  normalizeMail,
  loadChiefState,
  mutateChiefState,
  expireDueInquiries,
  recordWorkspaceAlertEvent,
  getLinkedCluster,
  ensureWorkspace,
  resolveWorkspaceConfig,
  stripCheckpointNoise,
  isInternalCheckpointNoise,
} from './chief-state.js'
import { loadDshLlm } from './chief-models.js'

let chiefDirectRequestHook = null

export function registerChiefDirectRequestHook(fn) {
  chiefDirectRequestHook = typeof fn === 'function' ? fn : null
}

function sanitizeJsonValue(val, depth = 0) {
  if (depth > 8) return undefined
  if (val === null) return null
  const t = typeof val
  if (t === 'string' || t === 'boolean') return val
  if (t === 'number') {
    if (!Number.isFinite(val)) return undefined
    return Object.is(val, -0) ? 0 : val
  }
  if (t !== 'object') return undefined
  if (Array.isArray(val)) {
    const arr = []
    for (const item of val) {
      const cleanItem = sanitizeJsonValue(item, depth + 1)
      if (cleanItem !== undefined) arr.push(cleanItem)
    }
    return arr
  }
  return sanitizeJsonRecord(val, depth + 1)
}

function sanitizeJsonRecord(obj, depth = 0) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || depth > 8) return {}
  const out = {}
  for (const [k, v] of Object.entries(obj)) {
    if (!k || typeof k !== 'string') continue
    if (v === undefined || typeof v === 'function' || typeof v === 'symbol') continue
    const clean = sanitizeJsonValue(v, depth + 1)
    if (clean !== undefined) out[k] = clean
  }
  return out
}

export function formatDeliveryFailureHint(code, rawMessage) {
  const cleanCode = String(code || '').trim()
  const cleanMsg = String(rawMessage || '').trim()
  if (cleanCode === 'agent-preset/not-found' || cleanCode === 'agent-preset/invalid') {
    return `当前会话绑定的 Agent 预设不可用（${cleanMsg || cleanCode}），可能是对应预设插件未兼容当前 DSH 版本或被禁用；请检查插件状态，或新建对话后继续`
  }
  if (cleanCode === 'session/writer-held') {
    return `目标会话正被其他进程或窗口占用写入锁（${cleanMsg || cleanCode}）`
  }
  if (cleanCode === 'session/subagent-owned') {
    return `目标会话归属子代理通道，不支持直接按主会话唤醒（${cleanMsg || cleanCode}）`
  }
  if (cleanCode && cleanCode !== 'session/not-found') {
    return cleanMsg ? `${cleanCode}: ${cleanMsg}` : cleanCode
  }
  return cleanMsg
}

export async function buildMessageEnvelope(text, sourceKind = CHIEF_RELAY_SOURCE, extraSource = {}, imageBlocks = []) {
  const dshLlm = await loadDshLlm()
  const safeImages = Array.isArray(imageBlocks) ? imageBlocks : []
  const content = [...safeImages, ...(text ? [{ type: 'text', text }] : [])]
  if (!content.length) content.push({ type: 'text', text: '' })
  const source = sanitizeJsonRecord({
    kind: String(sourceKind || CHIEF_RELAY_SOURCE),
    ...(extraSource && typeof extraSource === 'object' ? extraSource : {}),
  })
  if (!source.kind) source.kind = String(sourceKind || CHIEF_RELAY_SOURCE)
  if (dshLlm && typeof dshLlm.createUserMessage === 'function') {
    try {
      return dshLlm.createUserMessage({ content, source })
    } catch {}
  }
  return {
    id: nextId('secmsg'),
    role: 'user',
    content,
    source,
  }
}

export function summarizeBoardProgress(board) {
  const tasks = Array.isArray(board && board.tasks) ? board.tasks : []
  const doneCount = tasks.filter(t => t && t.status === 'done').length
  const doingCount = tasks.filter(t => t && t.status === 'doing').length
  const blockedCount = tasks.filter(t => t && t.status === 'blocked').length
  const todoCount = tasks.filter(t => t && t.status === 'todo').length
  const plan = Array.isArray(board && board.plan) ? board.plan : []
  const planDone = plan.filter(s => s && s.done).length
  const cursorStep = clamp(board && board.cursor && board.cursor.step ? board.cursor.step : '', 48)
  const parts = []
  if (tasks.length > 0) parts.push(`任务 ${doneCount}完/${doingCount}做${blockedCount ? `/${blockedCount}阻` : ''}/${tasks.length}`)
  else if (plan.length > 0) parts.push(`步骤 ${planDone}/${plan.length}`)
  if (cursorStep) parts.push(`断点:${cursorStep}`)
  return parts.join(' · ')
}

export const PEER_DROP_TTL_MS = 15 * 60_000

/**
 * Find cross-session (`pair`) incoming messages in `targetRootId`'s mailbox within `maxAgeMs`
 * that have not yet received a reply from `targetRootId` back to the sender.
 */
export function findUnansweredIncomingPeerMails(state, targetRootId, maxAgeMs = PEER_DROP_TTL_MS) {
  const target = String(targetRootId || '').trim()
  if (!state || typeof state !== 'object' || !target || target === 'global') return []
  const workspaces = state.workspaces && typeof state.workspaces === 'object' ? state.workspaces : {}
  const targetWs = workspaces[target]
  if (!targetWs || !Array.isArray(targetWs.mailbox) || !targetWs.mailbox.length) return []

  const now = Date.now()
  const cutoff = now - Math.max(1000, Number(maxAgeMs) || PEER_DROP_TTL_MS)
  const latestBySender = new Map()

  for (const m of targetWs.mailbox) {
    if (!m || m.detachedFromCluster) continue
    if (m.routedStatus === 'unrouted' || m.routedStatus === 'stale_target') continue
    if (m.channelType !== 'pair') continue
    if (m.toRootId !== target) continue
    const fromRoot = String(m.fromRootId || '').trim()
    if (!fromRoot || fromRoot === target || fromRoot.startsWith('harness:')) continue
    const at = Number(m.at) || 0
    if (at < cutoff) continue
    const prev = latestBySender.get(fromRoot)
    if (!prev || at >= (Number(prev.at) || 0)) {
      latestBySender.set(fromRoot, m)
    }
  }

  if (!latestBySender.size) return []
  const out = []
  for (const [fromRoot, incoming] of latestBySender.entries()) {
    const incomingAt = Number(incoming.at) || 0
    const senderWs = workspaces[fromRoot]
    const searchPools = [targetWs.mailbox, ...(senderWs && Array.isArray(senderWs.mailbox) ? [senderWs.mailbox] : [])]
    let hasReply = false
    for (const pool of searchPools) {
      for (const r of pool) {
        if (!r || r.detachedFromCluster) continue
        if (r.routedStatus === 'unrouted' || r.routedStatus === 'stale_target') continue
        if (r.channelType !== 'pair' && r.channelType !== 'broadcast') continue
        if (r.fromRootId !== target) continue
        if (r.toRootId !== fromRoot && r.toRootId !== 'all') continue
        if ((Number(r.at) || 0) >= incomingAt) {
          hasReply = true
          break
        }
      }
      if (hasReply) break
    }
    if (!hasReply) out.push({ fromRootId: fromRoot, incoming })
  }
  return out
}

export function hasUnansweredIncomingPeerMail(state, targetRootId, maxAgeMs = PEER_DROP_TTL_MS) {
  return findUnansweredIncomingPeerMails(state, targetRootId, maxAgeMs).length > 0
}

export function clearPeerDropState(rootId) {
  const rid = String(rootId || '').trim()
  if (!rid || rid === 'global') return false
  const snap = loadChiefState()
  const existing = snap?.workspaces?.[rid]?.runtimeGuard?.peerDropState
  if (!existing) return false
  let cleared = false
  mutateChiefState((state) => {
    const ws = state && state.workspaces ? state.workspaces[rid] : null
    if (ws && ws.runtimeGuard && ws.runtimeGuard.peerDropState) {
      ws.runtimeGuard.peerDropState = null
      cleared = true
    }
  })
  return cleared
}

export function syncPeerDropToWaitingSenders(deps, { droppedRootId, reason = '', trigger = '', skipped = '' } = {}) {
  const dropped = String(droppedRootId || '').trim()
  if (!dropped || dropped === 'global') return { notified: [] }
  const runtime = deps && deps.runtime
  const droppedTitle = (deps && typeof deps.sessionName === 'function' ? deps.sessionName(runtime, dropped) : '')
    || ('会话 ' + dropped.replace(/^session-/, '').slice(0, 8))
  const cleanReason = clamp(reason || skipped || trigger || '中途断流', 180)
  const cleanTrigger = clamp(trigger || '', 60)
  const cleanSkipped = clamp(skipped || '', 60)
  const pendingAlerts = []
  const notified = []

  mutateChiefState((state) => {
    const droppedWs = ensureWorkspace(state, dropped)
    droppedWs.runtimeGuard.peerDropState = {
      at: Date.now(),
      reason: cleanReason,
      trigger: cleanTrigger,
      skipped: cleanSkipped,
    }
    const cluster = getLinkedCluster(state, dropped)
    const waiting = findUnansweredIncomingPeerMails(state, dropped)
      .filter(item => item && item.fromRootId && cluster.includes(item.fromRootId))
    for (const { fromRootId, incoming } of waiting) {
      const senderWs = ensureWorkspace(state, fromRootId)
      const dedupeKey = `peerdrop:${dropped}:${incoming.id}`
      if (senderWs.mailbox.some(m => m && m.broadcastId === dedupeKey)) continue
      const noticeText = `⚠️ 协同对端「${droppedTitle}」(${dropped.slice(0, 16)}) 中途断流未恢复（原因：${cleanReason}），其对你的跨窗消息尚未回传结果。请勿继续干等：可重发 mail.send 续催，或提示用户检查对端窗口。`
      const syncMail = normalizeMail({
        id: nextId('mail'),
        from: 'DSH 助手 (跨窗状态同步)',
        fromSession: dropped,
        fromRootId: dropped,
        to: 'lead',
        toSession: fromRootId,
        toRootId: fromRootId,
        participantRoots: [dropped, fromRootId].sort(),
        channelType: 'internal',
        broadcastId: dedupeKey,
        subject: `对端断流提醒 · ${droppedTitle}`,
        text: noticeText,
        mode: 'silent',
        deliveredPhysical: false,
        routedStatus: 'queued',
        resolvedVia: 'peer-drop-sync',
        readBy: [],
        at: Date.now(),
      })
      if (syncMail) {
        senderWs.mailbox.push(syncMail)
        if (senderWs.mailbox.length > MAIL_CAP) senderWs.mailbox = senderWs.mailbox.slice(-MAIL_CAP)
      }
      notified.push(fromRootId)
      pendingAlerts.push({ fromRootId, dedupeKey, noticeText })
    }
  })

  for (const item of pendingAlerts) {
    try {
      recordWorkspaceAlertEvent(item.fromRootId, {
        kind: 'peer_session_dropped',
        level: 'warn',
        title: '⚠️ 协同对端中途断流',
        body: clamp(item.noticeText, 180),
        dedupeKey: item.dedupeKey,
      })
    } catch {}
    try {
      if (deps && typeof deps.appendBoardLog === 'function') {
        deps.appendBoardLog(item.fromRootId, item.noticeText, 'chief')
      }
    } catch {}
  }
  return { notified }
}

export function collectClusterPeerProgress(deps, cluster = [], selfRootId = '') {
  const self = String(selfRootId || '').trim()
  const members = Array.isArray(cluster) ? cluster.filter(sid => sid && sid !== self) : []
  if (!members.length) return []
  const runtime = deps && deps.runtime
  const agentsSvc = runtime ? runtime.get('agents') : null
  const state = loadChiefState()
  const now = Date.now()
  const out = []
  for (const sid of members) {
    let board = null
    try {
      board = deps.boardForSession ? deps.boardForSession(deps.boardFileFor(sid)) : null
    } catch {}
    if (!board) continue
    let rootAgent = null
    try {
      rootAgent = agentsSvc && typeof agentsSvc.get === 'function' ? agentsSvc.get(sid) : null
    } catch {}
    const name = (deps.sessionName && deps.sessionName(runtime, rootAgent || sid)) || ('会话 ' + sid.replace(/^session-/, '').slice(0, 8))
    const isRunning = Boolean(rootAgent && rootAgent.status === 'running')
    const peerWs = state && state.workspaces ? state.workspaces[sid] : null
    const drop = peerWs && peerWs.runtimeGuard ? peerWs.runtimeGuard.peerDropState : null
    const isDropped = Boolean(drop && Number(drop.at) > 0 && (now - Number(drop.at) < PEER_DROP_TTL_MS) && !isRunning)
    const tasks = Array.isArray(board.tasks) ? board.tasks : []
    const doneCount = tasks.filter(t => t && t.status === 'done').length
    const doingCount = tasks.filter(t => t && t.status === 'doing').length
    const blockedCount = tasks.filter(t => t && t.status === 'blocked').length
    const todoCount = tasks.filter(t => t && t.status === 'todo').length
    const topTasks = tasks
      .filter(t => t && t.status !== 'done')
      .slice(0, 3)
      .map(t => `[${t.status}] #${t.id} ${clamp(t.title, 44)}`)
    const recentConclusions = (Array.isArray(board.memory) ? board.memory : [])
      .filter(m => m && !isInternalCheckpointNoise(m.title || m.text))
      .slice(-2)
      .map(m => clamp(stripCheckpointNoise(m.title || m.text), 72))
      .filter(Boolean)
    const baseProg = summarizeBoardProgress(board)
    const dropBanner = isDropped ? `⚠️ 断流未恢复(${clamp(drop.reason || drop.skipped || '中断', 36)})` : ''
    out.push({
      rootId: sid,
      name,
      status: isRunning ? 'running' : 'idle',
      ...(isDropped ? { interrupted: true, dropReason: drop.reason || '' } : {}),
      objective: clamp(board.objective || '', 120),
      cursorStep: clamp(board.cursor && board.cursor.step ? board.cursor.step : '', 90),
      cursorNext: clamp(board.cursor && board.cursor.next ? board.cursor.next : '', 90),
      cursorBlocked: clamp(board.cursor && board.cursor.blocked ? board.cursor.blocked : '', 90),
      doingCount,
      doneCount,
      blockedCount,
      todoCount,
      topTasks,
      recentConclusions,
      progressSummary: [dropBanner, baseProg].filter(Boolean).join(' · '),
    })
  }
  return out
}

export function getChiefDirectRequestHook() {
  return chiefDirectRequestHook
}
