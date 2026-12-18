/**
 * src/server/extensions/host-teams-bridge.js — DSH 官方「多 Agent 编队」有机融合桥接器（W-8）
 *
 * 【定位与分工边界】
 *   - 官方「编队」Tab 负责单会话实时 Agent 拓扑、跨 Agent 泳道与原始消息检查；
 *   - 参谋长负责：任务双向接轨、异常高耗/长跑子代理预警、并行写路径冲突告警、
 *     独立顾问会诊证据注入、以及跨窗口/外部工具协调与一键急停护栏。
 *
 * 【架构边界】
 *   - 纯叶节点模块：零内部模块 import，零 `child_process`，零 `export let` / `export var`。
 *   - 对宿主 `agentTeams` 服务全程采用特性探测与静默降级，不假设宿主必定暴露写接口。
 */

export const HOST_TEAMS_DEFAULT_THRESHOLDS = Object.freeze({
  hotTokens: 1_000_000,
  hotCostCny: 1.0,
  hotSteps: 25,
  hotElapsedMs: 10 * 60 * 1000,
})

function clampText(raw, max = 180) {
  const s = String(raw || '').replace(/\s+/g, ' ').trim()
  if (!s) return ''
  return s.length > max ? `${s.slice(0, Math.max(1, max - 1))}…` : s
}

function normStatusBucket(rawStatus) {
  const s = String(rawStatus || '').trim().toLowerCase()
  if (['in_progress', 'in-progress', 'doing', 'running', 'active'].includes(s)) return 'in_progress'
  if (['done', 'completed', 'complete', 'finished'].includes(s)) return 'completed'
  if (['blocked', 'stalled', 'waiting_dep', 'failed', 'error'].includes(s)) return 'blocked'
  return 'pending'
}

function mapBoardStatusToHostStatus(boardStatus) {
  const s = String(boardStatus || '').trim().toLowerCase()
  if (s === 'doing') return 'in_progress'
  if (s === 'done') return 'completed'
  if (s === 'blocked') return 'blocked'
  return 'pending'
}

function normalizeScopePath(raw) {
  return String(raw || '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\.\/+/, '')
    .replace(/\/+/g, '/')
    .replace(/\/+$/, '')
    .toLowerCase()
}

function scopesOverlap(a, b) {
  const na = normalizeScopePath(a)
  const nb = normalizeScopePath(b)
  if (!na || !nb) return false
  return na === nb || na.startsWith(nb + '/') || nb.startsWith(na + '/')
}

function readNum(val) {
  const n = Number(val)
  return Number.isFinite(n) && n > 0 ? n : 0
}

/**
 * Normalize official `agentTeams.listTasks(agent)` payload into uniform task items + counts.
 */
export function normalizeHostTeamTasks(rawTasks) {
  const list = Array.isArray(rawTasks)
    ? rawTasks
    : (rawTasks && Array.isArray(rawTasks.tasks) ? rawTasks.tasks : [])

  const counts = {
    total: 0,
    inProgress: 0,
    pending: 0,
    completed: 0,
    blocked: 0,
  }
  const tasks = []

  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    const bucket = normStatusBucket(item.status)
    const id = clampText(item.id || item.taskId || `ht-${tasks.length + 1}`, 64)
    const subject = clampText(item.subject || item.title || item.description || id, 160)
    const owner = clampText(item.owner || item.assignee || item.agent || item.subagent || '', 80)
    const blockedBy = Array.isArray(item.blockedBy)
      ? item.blockedBy.map(x => String(x || '').trim()).filter(Boolean).slice(0, 12)
      : []
    const ready = item.ready !== undefined ? Boolean(item.ready) : (bucket !== 'blocked' && blockedBy.length === 0)
    const revision = Number.isFinite(Number(item.revision)) ? Number(item.revision) : 0

    counts.total += 1
    if (bucket === 'in_progress') counts.inProgress += 1
    else if (bucket === 'completed') counts.completed += 1
    else if (bucket === 'blocked') counts.blocked += 1
    else counts.pending += 1

    tasks.push({
      id,
      subject,
      status: bucket,
      owner,
      blockedBy,
      ready,
      revision,
    })
  }

  return { tasks, counts }
}

/**
 * Best-effort optional mirror from chief board task mutations to DSH official `agentTeams`.
 * Never throws and degrades cleanly when the host only exposes read-only `listTasks`.
 */
export async function tryMirrorTaskToHostTeams(runtime, agentOrSid, task, op = 'upsert') {
  try {
    if (!task || typeof task !== 'object') {
      return { mirrored: false, reason: 'invalid_task' }
    }
    const teams = runtime && typeof runtime.get === 'function' ? runtime.get('agentTeams') : null
    if (!teams || typeof teams !== 'object') {
      return { mirrored: false, reason: 'no_agent_teams_service' }
    }

    const candidates = op === 'update'
      ? ['updateTask', 'upsertTask', 'setTask']
      : (op === 'add' ? ['upsertTask', 'createTask', 'addTask'] : ['upsertTask', 'updateTask', 'createTask', 'addTask'])

    let methodName = ''
    for (const name of candidates) {
      if (typeof teams[name] === 'function') {
        methodName = name
        break
      }
    }
    if (!methodName) {
      return { mirrored: false, reason: 'read_only_host' }
    }

    const agentHandle = typeof agentOrSid === 'string'
      ? (agentOrSid.trim() ? { id: agentOrSid.trim() } : null)
      : (agentOrSid && typeof agentOrSid === 'object' ? agentOrSid : null)

    const payload = {
      id: String(task.id || '').trim(),
      subject: clampText(task.title || task.subject || task.id || '未命名任务', 160),
      title: clampText(task.title || task.subject || task.id || '未命名任务', 160),
      description: clampText(task.note || task.intent || '', 300),
      status: mapBoardStatusToHostStatus(task.status),
      owner: clampText(task.subagent || task.owner || '', 80),
      blockedBy: Array.isArray(task.blockedBy) ? task.blockedBy.slice(0, 12) : [],
      writeScopes: Array.isArray(task.writeScopes) ? task.writeScopes.slice(0, 16) : [],
      source: 'dsh-chief',
    }

    const fn = teams[methodName]
    const result = agentHandle && fn.length >= 2
      ? await fn.call(teams, agentHandle, payload)
      : (agentHandle ? await fn.call(teams, agentHandle, payload) : await fn.call(teams, payload))

    return {
      mirrored: true,
      method: methodName,
      result: result && typeof result === 'object' ? result : undefined,
    }
  } catch (err) {
    return {
      mirrored: false,
      reason: String((err && err.message) || err || 'mirror_failed'),
    }
  }
}

/**
 * Pure leaf-node check for write-scope overlaps across currently active (`doing`) board tasks.
 */
export function detectBoardWriteScopeOverlaps(boardTasks = []) {
  const active = (Array.isArray(boardTasks) ? boardTasks : []).filter(
    t => t && t.status === 'doing' && Array.isArray(t.writeScopes) && t.writeScopes.length > 0,
  )
  const conflicts = []
  for (let i = 0; i < active.length; i += 1) {
    const a = active[i]
    for (let j = i + 1; j < active.length; j += 1) {
      const b = active[j]
      const overlaps = []
      for (const sa of a.writeScopes) {
        for (const sb of b.writeScopes) {
          if (scopesOverlap(sa, sb)) {
            overlaps.push(sa)
          }
        }
      }
      if (overlaps.length > 0) {
        conflicts.push({
          taskA: String(a.id || ''),
          taskB: String(b.id || ''),
          titleA: clampText(a.title || a.id, 60),
          titleB: clampText(b.title || b.id, 60),
          overlappingScopes: [...new Set(overlaps)].slice(0, 8),
        })
      }
    }
  }
  return conflicts
}

function readSubagentMetricFields(row, runtime) {
  let liveAgent = null
  try {
    const agents = runtime && typeof runtime.get === 'function' ? runtime.get('agents') : null
    if (agents && typeof agents.get === 'function' && row.id) {
      liveAgent = agents.get(row.id) || null
    }
  } catch {}

  const stats = (row.stats && typeof row.stats === 'object' ? row.stats : null)
    || (liveAgent && liveAgent.stats && typeof liveAgent.stats === 'object' ? liveAgent.stats : null)
    || {}

  const tokens = Math.max(
    readNum(row.totalTokens),
    readNum(row.tokens),
    readNum(row.contextTokens),
    readNum(stats.totalTokens),
    readNum(stats.tokens),
    readNum(liveAgent && liveAgent.totalTokens),
    readNum(liveAgent && liveAgent.tokens),
  )
  const costCny = Math.max(
    readNum(row.costCny),
    readNum(row.cost),
    readNum(stats.costCny),
    readNum(stats.cost),
    readNum(liveAgent && liveAgent.costCny),
  )
  const steps = Math.max(
    readNum(row.steps),
    readNum(row.stepCount),
    readNum(stats.steps),
    readNum(stats.stepCount),
    readNum(liveAgent && liveAgent.steps),
  )
  const startedAt = readNum(row.startedAt || row.createdAt || (liveAgent && liveAgent.createdAt))
  const directElapsed = Math.max(readNum(row.elapsedMs), readNum(row.durationMs), readNum(stats.elapsedMs))
  const elapsedMs = directElapsed > 0
    ? directElapsed
    : (startedAt > 0 && row.status === 'running' ? Math.max(0, Date.now() - startedAt) : 0)

  return { tokens, costCny, steps, elapsedMs }
}

function formatMetricSummary(m) {
  const parts = []
  if (m.tokens > 0) {
    parts.push(m.tokens >= 1_000_000 ? `${(m.tokens / 1_000_000).toFixed(2)}M tokens` : `${Math.round(m.tokens / 1000)}k tokens`)
  }
  if (m.costCny > 0) {
    parts.push(`¥${m.costCny.toFixed(2)}`)
  }
  if (m.steps > 0) {
    parts.push(`${Math.round(m.steps)} 步`)
  }
  if (m.elapsedMs >= 60_000) {
    parts.push(`${Math.round(m.elapsedMs / 60_000)} 分钟`)
  }
  return parts.join(' · ')
}

/**
 * Evaluate combined health across official `agentTeams`, live/cached subagents, and active board write scopes.
 */
export function evaluateSubagentTeamHealth({
  subagents = [],
  teamTasks = [],
  boardTasks = [],
  runtime = null,
  thresholds = HOST_TEAMS_DEFAULT_THRESHOLDS,
} = {}) {
  const th = { ...HOST_TEAMS_DEFAULT_THRESHOLDS, ...(thresholds || {}) }
  const norm = normalizeHostTeamTasks(teamTasks)
  const roster = Array.isArray(subagents) ? subagents : []

  let runningSubagents = 0
  let totalSubagents = 0
  const hotSubagents = []
  const alerts = []

  for (const row of roster) {
    if (!row || typeof row !== 'object') continue
    if (row.isLead || row.name === 'lead') continue
    totalSubagents += 1
    if (row.status === 'running') runningSubagents += 1

    const metrics = readSubagentMetricFields(row, runtime)
    const reasons = []
    if (metrics.tokens >= th.hotTokens) reasons.push('tokens')
    if (metrics.costCny >= th.hotCostCny) reasons.push('cost')
    if (metrics.steps >= th.hotSteps) reasons.push('steps')
    if (row.status === 'running' && metrics.elapsedMs >= th.hotElapsedMs) reasons.push('elapsed')

    if (reasons.length > 0) {
      const name = String(row.name || row.id || 'subagent')
      const summary = formatMetricSummary(metrics)
      hotSubagents.push({
        name,
        status: row.status || 'inactive',
        reasons,
        ...metrics,
        summary,
      })
      alerts.push({
        kind: 'hot_subagent',
        severity: 'warn',
        code: 'HOT_SUBAGENT',
        target: name,
        title: `高耗/长跑子代理 @${name}${summary ? `（${summary}）` : ''}`,
        detail: '建议在官方「编队」查看该子代理上下文占比或原始消息，必要时先插话收敛或急停。',
      })
    }
  }

  const writeScopeConflicts = detectBoardWriteScopeOverlaps(boardTasks)
  for (const conflict of writeScopeConflicts) {
    alerts.push({
      kind: 'write_scope_conflict',
      severity: 'warn',
      code: 'WRITE_SCOPE_CONFLICT',
      target: `${conflict.taskA}<->${conflict.taskB}`,
      title: `写入范围重叠：#${conflict.taskA} 与 #${conflict.taskB}（${conflict.overlappingScopes.slice(0, 2).join(', ')}）`,
      detail: '两个正在进行的任务声明了重叠的写入路径，存在互相覆盖风险。',
    })
  }

  if (norm.counts.blocked > 0) {
    const blockedNames = norm.tasks
      .filter(t => t.status === 'blocked')
      .slice(0, 3)
      .map(t => t.subject)
      .join('；')
    alerts.push({
      kind: 'blocked_team_task',
      severity: 'info',
      code: 'BLOCKED_TEAM_TASK',
      target: 'agentTeams',
      title: `官方协作队列中有 ${norm.counts.blocked} 项受阻${blockedNames ? `：${blockedNames}` : ''}`,
      detail: '可点开官方「编队」检查依赖解锁状态或在协同页确认卡点。',
    })
  }

  const healthy = alerts.filter(a => a.severity === 'warn' || a.severity === 'error').length === 0

  return {
    teamTasks: norm.tasks.slice(0, 20),
    counts: norm.counts,
    runningSubagents,
    totalSubagents,
    hotSubagents,
    writeScopeConflicts,
    alerts,
    healthy,
  }
}

/**
 * Render concise structured evidence block for `advisor-consult.js`.
 * Returns '' when there is nothing meaningful to report (zero token overhead).
 */
export function formatHostTeamsEvidenceForAdvisor(health) {
  if (!health || typeof health !== 'object') return ''
  const counts = health.counts || { total: 0, inProgress: 0, pending: 0, completed: 0, blocked: 0 }
  const hot = Array.isArray(health.hotSubagents) ? health.hotSubagents : []
  const conflicts = Array.isArray(health.writeScopeConflicts) ? health.writeScopeConflicts : []
  const runningSubagents = Number(health.runningSubagents || 0)

  if (counts.total === 0 && hot.length === 0 && conflicts.length === 0 && runningSubagents === 0) {
    return ''
  }

  const lines = ['【官方编队与子代理态势实证】']
  if (counts.total > 0 || runningSubagents > 0) {
    lines.push(
      `- 编队概览：官方协作任务 ${counts.completed}/${counts.total} 已完成`
      + `（进行中 ${counts.inProgress}、待处理 ${counts.pending}、受阻 ${counts.blocked}）；`
      + `活跃子代理 ${runningSubagents}/${Number(health.totalSubagents || 0)} 个`,
    )
    const openTasks = (Array.isArray(health.teamTasks) ? health.teamTasks : [])
      .filter(t => t && t.status !== 'completed')
      .slice(0, 5)
    for (const t of openTasks) {
      lines.push(`  · [${t.status}] ${t.subject}${t.owner ? `（@${t.owner}）` : ''}`)
    }
  }
  if (hot.length > 0) {
    lines.push('- ⚠️ 高耗/长跑子代理预警：')
    for (const h of hot.slice(0, 5)) {
      lines.push(`  · @${h.name} [${h.status}] ${h.summary || h.reasons.join('/')}`)
    }
  }
  if (conflicts.length > 0) {
    lines.push('- ⚠️ 并行写入范围重叠预警：')
    for (const c of conflicts.slice(0, 4)) {
      lines.push(`  · #${c.taskA} (${c.titleA}) <-> #${c.taskB} (${c.titleB})：${c.overlappingScopes.join(', ')}`)
    }
  }

  const text = lines.join('\n')
  return text.length > 900 ? `${text.slice(0, 899)}…` : text
}
