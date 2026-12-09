/**
 * hygiene-subagent-retire.js
 *
 * Completed Subagent Auto-Precipitation & Retirement (DSH Chief v2.6.0):
 *   - STRICT ZERO-MUTATION CONTRACT ON HOST LOGS: NEVER moves, rewrites, or deletes
 *     any native DSH JSONL transcript under `%DSH_HOME%/sessions/` (prevents `mode: 'unknown'`).
 *   - Distills completed subagent outcomes & pitfalls into the Session Cabinet, archives
 *     their roster rows under `ws.archivedSubagents`, and prunes Chief-side temp caches
 *     (`digestSeenByAgent` + stale `board.sessions` entries).
 */

import {
  clamp,
  cleanMultiline,
  resolveWorkspaceConfig,
  normalizeTacticalModes,
  isChiefSessionEnabled,
  loadChiefState,
  mutateChiefState,
  ensureWorkspace,
} from '../core/chief-state.js'
import { archiveTargetForRoot } from '../core/state-media.js'
import { mutateArchive } from '../memory/archives.js'
import { pushLog, nowMs } from '../board/board-schema.js'

const SUBAGENT_RETIRE_POLL_GUARD_MS = 60_000

function subagentIdentityMatch(entry, targetIdOrName) {
  const key = String(targetIdOrName || '').trim()
  if (!entry || !key) return false
  return entry.id === key || entry.name === key || (entry.name && entry.name.split('/').pop() === key)
}

export function recordSubagentFinished(rootSessionId, childIdOrName, at = Date.now()) {
  const rootId = String(rootSessionId || '').trim()
  const key = String(childIdOrName || '').trim()
  if (!rootId || rootId === 'global' || !key) return false
  try {
    return mutateChiefState((state) => {
      const ws = ensureWorkspace(state, rootId)
      if (!ws.subagentFinishedAt || typeof ws.subagentFinishedAt !== 'object') {
        ws.subagentFinishedAt = {}
      }
      ws.subagentFinishedAt[key.slice(0, 128)] = Math.max(0, Math.round(Number(at) || Date.now()))
      const entries = Object.entries(ws.subagentFinishedAt)
      if (entries.length > 80) {
        entries.sort((a, b) => (Number(b[1]) || 0) - (Number(a[1]) || 0))
        const trimmed = {}
        for (const [k, v] of entries.slice(0, 80)) trimmed[k] = v
        ws.subagentFinishedAt = trimmed
      }
      return true
    })
  } catch {
    return false
  }
}

export function reactivateArchivedSubagentIfRunning(rootSessionId, childId, childName = '') {
  const rootId = String(rootSessionId || '').trim()
  if (!rootId || rootId === 'global') return false
  const id = String(childId || '').trim()
  const name = String(childName || '').trim()
  if (!id && !name) return false
  try {
    const st = loadChiefState()
    const wsSnap = st && st.workspaces && st.workspaces[rootId]
    const list = Array.isArray(wsSnap && wsSnap.archivedSubagents) ? wsSnap.archivedSubagents : []
    if (!list.some(it => (id && it.id === id) || (name && it.name === name))) return false
    return mutateChiefState((state) => {
      const ws = ensureWorkspace(state, rootId)
      const prev = Array.isArray(ws.archivedSubagents) ? ws.archivedSubagents : []
      ws.archivedSubagents = prev.filter(it => !((id && it.id === id) || (name && it.name === name)))
      return prev.length !== ws.archivedSubagents.length
    })
  } catch {
    return false
  }
}

function collectSubagentTasks(board, agentRow) {
  const tasks = Array.isArray(board && board.tasks) ? board.tasks : []
  const nm = String((agentRow && agentRow.name) || '').toLowerCase()
  const short = nm.split('/').pop()
  const sid = String((agentRow && agentRow.id) || '')
  return tasks.filter(t => {
    if (!t) return false
    if (sid && t.session && String(t.session) === sid) return true
    const tSub = String(t.subagent || '').toLowerCase()
    const tOwn = String(t.owner || '').toLowerCase()
    return Boolean(nm && (tSub === nm || tOwn === nm || (short && (tSub.split('/').pop() === short || tOwn.split('/').pop() === short))))
  })
}

function resolveSubagentFinishedTimestamp({ agentRow, tasks, board, ws, transcriptMap }) {
  const map = (ws && ws.subagentFinishedAt) || {}
  const fromMap = Math.max(
    Number(agentRow.id && map[agentRow.id]) || 0,
    Number(agentRow.name && map[agentRow.name]) || 0,
  )
  let latestTaskAt = 0
  for (const t of tasks) {
    const ts = Number(t && (t.updatedAt || t.createdAt)) || 0
    if (ts > latestTaskAt) latestTaskAt = ts
  }
  const tTime = (agentRow.id && transcriptMap instanceof Map) ? (Number(transcriptMap.get(agentRow.id)) || 0) : 0
  const sessTime = Number(agentRow.id && board && board.sessions && board.sessions[agentRow.id] && board.sessions[agentRow.id].lastSeen) || 0
  return Math.max(fromMap, latestTaskAt, tTime, sessTime)
}

export function computeSubagentRetirementStatus(deps, { sessionId = '', now = Date.now(), state = null, board = null } = {}) {
  const rawSid = String(sessionId || '').trim()
  const rootId = rawSid && deps && typeof deps.resolveRootSessionId === 'function'
    ? (deps.resolveRootSessionId(rawSid) || rawSid)
    : rawSid
  if (!rootId || rootId === 'global') {
    return {
      enabled: false,
      retireAfterMin: 30,
      totalSubagents: 0,
      runningSubagents: 0,
      completedAllCount: 0,
      completedRetirableCount: 0,
      archivedCount: 0,
      completedAll: [],
      retirableNow: [],
      archivedSubagents: [],
    }
  }

  const st = state || loadChiefState()
  if (!isChiefSessionEnabled(st, rootId)) {
    return {
      enabled: false,
      retireAfterMin: 30,
      totalSubagents: 0,
      runningSubagents: 0,
      completedAllCount: 0,
      completedRetirableCount: 0,
      archivedCount: 0,
      completedAll: [],
      retirableNow: [],
      archivedSubagents: [],
    }
  }

  const effCfg = resolveWorkspaceConfig(st, rootId)
  const tactical = normalizeTacticalModes(effCfg.tacticalModes)
  const ws = st.workspaces && st.workspaces[rootId] ? st.workspaces[rootId] : null
  const archivedSubagents = Array.isArray(ws && ws.archivedSubagents) ? ws.archivedSubagents : []

  let b = board
  if (!b && deps && typeof deps.boardForSession === 'function' && typeof deps.boardFileFor === 'function') {
    try { b = deps.boardForSession(deps.boardFileFor(rootId)) } catch {}
  }
  const roster = deps && typeof deps.getSubagentRoster === 'function'
    ? deps.getSubagentRoster(rootId, b)
    : []
  const tMap = deps && typeof deps.transcriptTimes === 'function' ? deps.transcriptTimes() : null

  const children = (Array.isArray(roster) ? roster : []).filter(a => a && a.name && a.name !== 'lead')
  const runningSubagents = children.filter(a => a.status === 'running').length

  const retireAfterMin = tactical.subagentRetireAfterMin
  const retireAfterMs = retireAfterMin * 60_000
  const completedAll = []
  const retirableNow = []

  for (const child of children) {
    if (child.status === 'running') continue
    const alreadyArchived = archivedSubagents.some(ar => (
      (child.id && ar.id === child.id) || (child.name && ar.name === child.name)
    ))
    if (alreadyArchived) continue
    const tasks = collectSubagentTasks(b, child)
    if (tasks.some(t => t && t.status === 'doing')) continue

    const finishedAt = resolveSubagentFinishedTimestamp({
      agentRow: child,
      tasks,
      board: b,
      ws,
      transcriptMap: tMap,
    })
    const idleMs = finishedAt > 0 ? Math.max(0, now - finishedAt) : 0
    const row = {
      id: String(child.id || ''),
      name: String(child.name || ''),
      parentId: String(child.parentId || rootId),
      mode: String(child.mode || 'continuable'),
      status: String(child.status || 'inactive'),
      taskCount: tasks.length,
      finishedAt,
      idleMs,
      idleMin: Math.floor(idleMs / 60_000),
      tasks,
      agentRow: child,
    }
    completedAll.push(row)
    if (finishedAt > 0 && idleMs >= retireAfterMs) {
      retirableNow.push(row)
    }
  }

  return {
    enabled: Boolean(tactical.subagentAutoRetireEnabled && !effCfg.stopped),
    retireAfterMin,
    totalSubagents: children.length,
    runningSubagents,
    completedAllCount: completedAll.length,
    completedRetirableCount: retirableNow.length,
    archivedCount: archivedSubagents.length,
    completedAll,
    retirableNow,
    archivedSubagents,
  }
}

function readAgentTailMessageText(runtime, agentId) {
  if (!runtime || typeof runtime.get !== 'function' || !agentId) return ''
  try {
    const agents = runtime.get('agents')
    const ag = agents && typeof agents.get === 'function' ? agents.get(agentId) : null
    if (!ag || !ag.session || typeof ag.session.ownEvents !== 'function') return ''
    const events = ag.session.ownEvents() || []
    for (let i = events.length - 1; i >= 0; i -= 1) {
      const ev = events[i]
      if (!ev || ev.type !== 'assistant/message') continue
      const content = ev.data && ev.data.message && ev.data.message.content
      if (typeof content === 'string' && content.trim()) return clamp(content.trim(), 600)
      if (Array.isArray(content)) {
        const txt = content.filter(b => b && b.type === 'text' && b.text).map(b => b.text).join('\n').trim()
        if (txt) return clamp(txt, 600)
      }
    }
  } catch {}
  return ''
}

function distillSubagentDossier({ rootId, candidate, board, runtime }) {
  const tasks = Array.isArray(candidate.tasks) ? candidate.tasks : []
  const outcomes = []
  const pitfalls = []

  for (const t of tasks) {
    if (!t) continue
    if (t.status === 'done') {
      outcomes.push(`- **#${t.id} ${t.title}**${t.evidence ? `：${t.evidence}` : ''}`)
    } else if (t.status === 'blocked') {
      pitfalls.push(`- **#${t.id} ${t.title}**（受阻）${t.note ? `：${t.note}` : ''}`)
    } else {
      outcomes.push(`- **#${t.id} ${t.title}** [${t.status}]${t.evidence ? `：${t.evidence}` : ''}`)
    }
    if (t.note && t.status !== 'blocked') {
      if (/(?:坑|注意|报错|阻塞|失败|warn|error|pitfall|avoid)/i.test(t.note)) {
        pitfalls.push(`- ${t.note}`)
      }
    }
  }

  const nmLow = String(candidate.name || '').toLowerCase()
  const shortLow = nmLow.split('/').pop()
  const memRows = Array.isArray(board && board.memory) ? board.memory : []
  const matchedMem = memRows.filter(m => {
    if (!m) return false
    if (candidate.id && m.session === candidate.id) return true
    const by = String(m.by || '').toLowerCase()
    return Boolean(nmLow && (by === nmLow || (shortLow && by.split('/').pop() === shortLow)))
  }).slice(-6)

  for (const m of matchedMem) {
    const line = String(m.title || m.text || '').trim()
    if (!line) continue
    if (/(?:❌|⛔|🚨|失败|阻塞|报错|error|failed|warn|踩坑)/i.test(line)) {
      pitfalls.push(`- ${clamp(line, 200)}`)
    } else {
      outcomes.push(`- ${clamp(line, 200)}`)
    }
  }

  const tailReply = readAgentTailMessageText(runtime, candidate.id)
  if (tailReply && outcomes.length === 0) {
    outcomes.push(`- 最后交付摘要：${clamp(tailReply.replace(/\s+/g, ' '), 240)}`)
  }
  if (!outcomes.length) {
    outcomes.push(`- 子代理 \`@${candidate.name}\` 已完成委派回合（${candidate.agentRow?.description || '无附加任务说明'}）。`)
  }
  if (!pitfalls.length) {
    pitfalls.push('- 本次执行过程未记录阻塞或异常报错。')
  }

  const summary = clamp(
    `子代理 @${candidate.name} 已沉淀归档：产出 ${tasks.filter(t => t.status === 'done').length || outcomes.length} 项${pitfalls[0] && !pitfalls[0].includes('未记录阻塞') ? '，含避坑提醒' : ''}`,
    136,
  )

  const body = [
    `# 子代理沉淀 · @${candidate.name}`,
    '',
    `- **所属主会话**：\`${rootId}\``,
    `- **子代理名称**：\`@${candidate.name}\`${candidate.id ? `（\`${candidate.id}\`）` : ''}`,
    `- **归档方式**：零破坏沉淀（保留宿主原生 JSONL 日志与父子目录指针）`,
    '',
    '## 最终产出与结论',
    ...outcomes.slice(0, 12),
    '',
    '## 避坑与卡点记录',
    ...pitfalls.slice(0, 8),
  ].join('\n')

  const shortOutcomes = clamp(outcomes.slice(0, 2).map(x => x.replace(/^-\s*/, '')).join('；'), 360)
  const shortPitfalls = pitfalls[0].includes('未记录阻塞')
    ? ''
    : clamp(pitfalls.slice(0, 2).map(x => x.replace(/^-\s*/, '')).join('；'), 260)

  return { summary, body, shortOutcomes, shortPitfalls }
}

export function retireCompletedSubagents(deps, {
  sessionId = '',
  forceAllCompleted = false,
  targetIds = null,
  skipPollGuard = false,
  now = Date.now(),
} = {}) {
  const rawSid = String(sessionId || '').trim()
  if (!rawSid || rawSid === 'global') {
    return { ok: false, skipped: 'no-session', retiredCount: 0, retired: [], archivedSubagents: [] }
  }
  const rootId = deps && typeof deps.resolveRootSessionId === 'function'
    ? (deps.resolveRootSessionId(rawSid) || rawSid)
    : rawSid

  const st = loadChiefState({ forceDisk: true })
  if (!isChiefSessionEnabled(st, rootId)) {
    return { ok: false, skipped: 'session-disabled', retiredCount: 0, retired: [], archivedSubagents: [] }
  }

  const wsSnap = st.workspaces && st.workspaces[rootId] ? st.workspaces[rootId] : null
  if (!forceAllCompleted && !targetIds && !skipPollGuard) {
    const lastRun = Number(wsSnap && wsSnap.runtimeGuard && wsSnap.runtimeGuard.lastSubagentRetireAt) || 0
    if (lastRun > 0 && (now - lastRun) < SUBAGENT_RETIRE_POLL_GUARD_MS) {
      return {
        ok: true,
        skipped: 'cooldown',
        retiredCount: 0,
        retired: [],
        archivedSubagents: (wsSnap && wsSnap.archivedSubagents) || [],
      }
    }
  }

  const bFile = deps && typeof deps.boardFileFor === 'function' ? deps.boardFileFor(rootId) : ''
  const board = bFile && deps && typeof deps.boardForSession === 'function'
    ? deps.boardForSession(bFile)
    : { tasks: [], memory: [], sessions: {} }

  const status = computeSubagentRetirementStatus(deps, { sessionId: rootId, now, state: st, board })
  let targets = forceAllCompleted ? status.completedAll : status.retirableNow
  if (Array.isArray(targetIds) && targetIds.length > 0) {
    const wanted = new Set(targetIds.map(x => String(x || '').trim()).filter(Boolean))
    targets = status.completedAll.filter(c => wanted.has(c.id) || wanted.has(c.name))
  }

  if (!targets.length) {
    return {
      ok: true,
      retiredCount: 0,
      retired: [],
      archivedSubagents: status.archivedSubagents,
      status,
    }
  }

  const targetOpt = archiveTargetForRoot(deps, rootId, { vaultScope: 'session' })
  const retiredEntries = []

  for (const cand of targets) {
    const distilled = distillSubagentDossier({
      rootId,
      candidate: cand,
      board,
      runtime: deps && deps.runtime,
    })
    const cleanTag = String(cand.name || 'subagent').replace(/[^a-zA-Z0-9_\u4e00-\u9fa5-]+/g, '-').slice(0, 32) || 'subagent'
    let archiveEntryId = ''
    try {
      const saved = mutateArchive({
        op: 'save',
        vaultScope: 'session',
        rootSessionId: rootId,
        title: `子代理沉淀 · @${cand.name}`,
        summary: distilled.summary,
        body: distilled.body,
        folder: 'findings',
        tags: ['subagent-retire', cleanTag],
        organizedBy: 'chief',
        by: 'chief',
      }, targetOpt)
      if (saved && saved.ok && saved.item && saved.item.id) {
        archiveEntryId = String(saved.item.id)
      }
    } catch {}

    retiredEntries.push({
      id: cand.id,
      name: cand.name,
      parentId: cand.parentId || rootId,
      finishedAt: cand.finishedAt || now,
      archivedAt: now,
      archiveEntryId,
      summary: distilled.shortOutcomes,
      pitfalls: distilled.shortPitfalls,
      taskCount: cand.taskCount || 0,
      mode: cand.mode || 'continuable',
      manual: Boolean(forceAllCompleted),
    })

    if (cand.id && deps && deps.hostState && deps.hostState.digestSeenByAgent instanceof Map) {
      deps.hostState.digestSeenByAgent.delete(cand.id)
    }
  }

  // Prune Chief-side temp board caches (`board.sessions` heartbeat entries) WITHOUT touching host JSONL files
  if (bFile && deps && typeof deps.withBoardLock === 'function' && typeof deps.loadBoard === 'function' && typeof deps.saveBoard === 'function') {
    try {
      deps.withBoardLock(bFile, () => {
        const curBoard = deps.loadBoard(bFile)
        if (!curBoard.sessions || typeof curBoard.sessions !== 'object') curBoard.sessions = {}
        for (const entry of retiredEntries) {
          if (entry.id && entry.id !== rootId && curBoard.sessions[entry.id]) {
            delete curBoard.sessions[entry.id]
          }
          const archiveTag = entry.archiveEntryId ? ` → 本会话档案 #${entry.archiveEntryId}` : ''
          pushLog(curBoard, `📦 已沉淀收纳子代理 @${entry.name}${archiveTag}`, 'chief', rootId)
        }
        curBoard.updatedAt = nowMs()
        deps.saveBoard(curBoard, bFile)
      })
    } catch {}
  }

  let finalArchived = []
  mutateChiefState((state) => {
    const ws = ensureWorkspace(state, rootId)
    const prev = Array.isArray(ws.archivedSubagents) ? ws.archivedSubagents : []
    const merged = [...prev]
    for (const nextItem of retiredEntries) {
      const idx = merged.findIndex(x => (nextItem.id && x.id === nextItem.id) || (nextItem.name && x.name === nextItem.name))
      if (idx >= 0) merged[idx] = nextItem
      else merged.push(nextItem)
    }
    ws.archivedSubagents = merged.slice(-40)
    ws.runtimeGuard.lastSubagentRetireAt = now
    finalArchived = ws.archivedSubagents.slice()
  })

  return {
    ok: true,
    retiredCount: retiredEntries.length,
    retired: retiredEntries,
    archivedSubagents: finalArchived,
  }
}

export function restoreArchivedSubagent(deps, { sessionId = '', target = '' } = {}) {
  const rawSid = String(sessionId || '').trim()
  const key = String(target || '').trim()
  if (!rawSid || !key) return { ok: false, error: '缺少会话或子代理标识' }
  const rootId = deps && typeof deps.resolveRootSessionId === 'function'
    ? (deps.resolveRootSessionId(rawSid) || rawSid)
    : rawSid

  let removed = null
  let remaining = []
  mutateChiefState((state) => {
    const ws = ensureWorkspace(state, rootId)
    const prev = Array.isArray(ws.archivedSubagents) ? ws.archivedSubagents : []
    const next = []
    for (const item of prev) {
      if (!removed && subagentIdentityMatch(item, key)) {
        removed = item
        continue
      }
      next.push(item)
    }
    ws.archivedSubagents = next
    remaining = next.slice()
  })

  if (!removed) {
    return { ok: false, error: `未在已归档子代理中找到：${key}`, archivedSubagents: remaining }
  }
  return {
    ok: true,
    restored: removed,
    archivedSubagents: remaining,
  }
}
