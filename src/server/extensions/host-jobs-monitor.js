/**
 * host-jobs-monitor.js — DSH 原生 Monitor (`ctx.jobs`) 轻量协同接入（W-0）
 *
 * 【核心职责】
 *   1. 可选订阅宿主 Cordis `ctx.jobs` 服务与 5 类结构化生命周期事件：
 *      `job/registered`、`job/progress`、`job/stopping`、`job/settled`、`job/removed`；
 *   2. 严格遵循 R2 铁律（0 新增 `child_process`），且**严禁存储或注入 `stdout/stderr` 等原始流式日志**；
 *   3. 为 `idle-guard` 提供 `hasActiveJobs(rootId)` 外部等待锚点，并只记录终态，唤醒由宿主负责；
 *   4. 对未启用 Chief 的普通会话保持严格 0 字节隔离，宿主无 `ctx.jobs` 时静默优雅降级。
 */

import { redactSecretString } from './portability-redactor.js'

const JOB_EVENT_TYPES = [
  'job/registered',
  'job/progress',
  'job/stopping',
  'job/settled',
  'job/removed',
]

const JOBS_PER_ROOT_CAP = 24
const ROOTS_CAP = 64
const REMOVED_TOMBSTONE_CAP = 128
const REMOVED_TOMBSTONE_TTL_MS = 5 * 60_000
const TERMINAL_JOB_STATUSES = new Set(['completed', 'failed', 'killed', 'cancelled'])

function clampStr(v, max = 160) {
  const s = typeof v === 'string' ? redactSecretString(v.trim()) : ''
  if (!s) return ''
  return s.length > max ? s.slice(0, max) : s
}

function normalizeJobEventType(rawType) {
  const t = String(rawType || '').trim().toLowerCase().replace('.', '/')
  if (JOB_EVENT_TYPES.includes(t)) return t
  return ''
}

function pickJobPayload(raw) {
  const src = raw && typeof raw === 'object' ? raw : {}
  const job = (src.job && typeof src.job === 'object') ? src.job : src
  const jobId = String(job.jobId || job.id || src.jobId || '').trim()
  const sessionId = String(job.owner || src.sessionId || job.sessionId || src.agentId || job.agentId || '').trim()
  const label = clampStr(String(job.label || job.name || job.title || src.label || ''), 80)
  const kind = clampStr(String(job.kind || job.type || src.kind || 'monitor'), 32)
  const spillFirst = Array.isArray(job.output?.spillPaths) && job.output.spillPaths.length > 0
    ? job.output.spillPaths[0]
    : ''
  const artifactPath = clampStr(String(job.artifactPath || job.artifact || spillFirst || src.artifactPath || ''), 180)
  const detail = clampStr(String(job.detail || src.detail || ''), 160)
  const progressText = clampStr(String(job.progressText || job.progress || src.progressText || src.message || ''), 160)
  const rawExit = job.exitCode !== undefined ? job.exitCode : src.exitCode
  let exitCode = (rawExit !== undefined && rawExit !== null && Number.isFinite(Number(rawExit)))
    ? Math.round(Number(rawExit))
    : null
  if (exitCode === null && detail) {
    const m = /exit\s*code\s*[:=]\s*(-?\d+)/i.exec(detail)
    if (m && Number.isFinite(Number(m[1]))) exitCode = Math.round(Number(m[1]))
  }
  const rawStatus = clampStr(String(job.status || src.status || ''), 24).toLowerCase()
  return {
    jobId,
    sessionId,
    delegationId: clampStr(String(job.delegationId || src.delegationId || job.taskId || src.taskId || ''), 128),
    attempt: Number(job.attempt ?? src.attempt),
    artifactVersion: Number(job.artifactVersion ?? src.artifactVersion),
    label,
    kind,
    artifactPath,
    detail,
    progressText,
    exitCode,
    rawStatus,
  }
}

export function createHostJobsMonitor({
  resolveRootSessionId = (sid) => sid,
  isSessionActive = () => true,
  getKnownOwners = null,
  onJobSettled = null,
  onJobEvent = null,
} = {}) {
  const jobsByRoot = new Map()
  const removedTombstones = new Map()
  let hostJobsService = null
  let detach = null
  let disposed = false

  const running = j => j.status === 'running' || j.status === 'stopping'

  const pruneTombstones = (now = Date.now()) => {
    for (const [k, ts] of removedTombstones) {
      if ((now - ts) > REMOVED_TOMBSTONE_TTL_MS) removedTombstones.delete(k)
    }
    while (removedTombstones.size > REMOVED_TOMBSTONE_CAP) {
      const oldest = removedTombstones.keys().next().value
      if (oldest === undefined) break
      removedTombstones.delete(oldest)
    }
  }

  const getRootBucket = (rootId, create = false) => {
    const rid = String(rootId || '').trim()
    if (!rid || rid === 'global') return null
    let bucket = jobsByRoot.get(rid)
    if (bucket) {
      jobsByRoot.delete(rid)
      jobsByRoot.set(rid, bucket)
      return bucket
    }
    if (create) {
      bucket = new Map()
      jobsByRoot.set(rid, bucket)
      while (jobsByRoot.size > ROOTS_CAP) {
        let evictKey
        for (const [k, b] of jobsByRoot) {
          if (k === rid) continue
          if (![...b.values()].some(running)) {
            evictKey = k
            break
          }
        }
        if (evictKey === undefined) {
          for (const k of jobsByRoot.keys()) {
            if (k !== rid) {
              evictKey = k
              break
            }
          }
        }
        if (evictKey === undefined) break
        jobsByRoot.delete(evictKey)
      }
    }
    return bucket || null
  }

  const trimBucket = (bucket) => {
    while (bucket.size > JOBS_PER_ROOT_CAP) {
      const oldestId = [...bucket.values()].find(row => row.settledAt)?.jobId ?? bucket.keys().next().value
      if (oldestId === undefined) break
      bucket.delete(oldestId)
    }
  }

  const handleJobEvent = (eventType, rawPayload, snapshot = false) => {
    const normType = normalizeJobEventType(eventType)
    if (!normType) return { ok: false, ignored: true, reason: 'unknown_event' }

    const parsed = pickJobPayload(rawPayload)
    if (!parsed.jobId || parsed.jobId.length > 128 || parsed.sessionId.length > 128) return { ok: false, ignored: true, reason: 'missing_job_id' }

    const rawSid = parsed.sessionId
    const rootId = rawSid ? (String(resolveRootSessionId(rawSid) || rawSid).trim()) : ''
    if (!rootId || rootId === 'global') {
      return { ok: false, ignored: true, reason: 'no_session' }
    }
    if (!snapshot && !isSessionActive(rootId)) {
      return { ok: false, ignored: true, reason: 'session_inactive_isolated' }
    }

    const now = Date.now()
    const tombKey = `${rootId}:${parsed.jobId}`
    pruneTombstones(now)
    if (normType !== 'job/removed' && !snapshot && removedTombstones.has(tombKey)) {
      return { ok: true, ignored: true, reason: 'removed_tombstone' }
    }

    const bucket = getRootBucket(rootId, normType !== 'job/removed')
    if (!bucket) {
      if (normType === 'job/removed') removedTombstones.set(tombKey, now)
      return { ok: true, rootId, jobId: parsed.jobId, status: 'removed' }
    }

    const prev = bucket.get(parsed.jobId) || null
    if (prev && prev.sessionId !== parsed.sessionId) return { ok: false, ignored: true }
    if (prev && prev.settledAt && normType !== 'job/removed') {
      if (!snapshot && normType === 'job/settled' && !prev.settledNotified && typeof onJobSettled === 'function') {
        prev.settledNotified = true
        try { onJobSettled({ ...prev }) } catch {}
      }
      return { ok: true, ignored: true }
    }
    if (prev?.status === 'stopping' && (normType === 'job/progress' || normType === 'job/registered')) {
      return { ok: true, ignored: true }
    }
    let nextStatus = prev ? prev.status : 'running'
    if (normType === 'job/registered') {
      nextStatus = 'running'
    } else if (normType === 'job/progress') {
      nextStatus = 'running'
    } else if (normType === 'job/stopping') {
      nextStatus = 'stopping'
    } else if (normType === 'job/settled') {
      const failedByStatus = parsed.rawStatus === 'failed' || parsed.rawStatus === 'error'
      const failedByExit = parsed.exitCode !== null && parsed.exitCode !== 0
      nextStatus = (parsed.rawStatus === 'killed' || parsed.rawStatus === 'cancelled')
        ? parsed.rawStatus
        : (failedByStatus || failedByExit) ? 'failed' : 'settled'
    } else if (normType === 'job/removed') {
      nextStatus = 'removed'
    }

    const isTerminal = normType === 'job/settled' || normType === 'job/removed'
    const shouldNotify = Boolean(!snapshot && normType === 'job/settled' && typeof onJobSettled === 'function' && !prev?.settledNotified)
    const record = {
      jobId: parsed.jobId,
      delegationId: prev?.delegationId || parsed.delegationId,
      attempt: prev?.attempt || (Number.isSafeInteger(parsed.attempt) && parsed.attempt > 0 ? parsed.attempt : undefined),
      artifactVersion: prev?.artifactVersion || (Number.isSafeInteger(parsed.artifactVersion) && parsed.artifactVersion > 0 ? parsed.artifactVersion : undefined),
      sessionId: parsed.sessionId || (prev && prev.sessionId) || rootId,
      rootId,
      label: parsed.label || (prev && prev.label) || '后台任务',
      kind: parsed.kind || (prev && prev.kind) || 'monitor',
      status: nextStatus,
      exitCode: parsed.exitCode !== null ? parsed.exitCode : (prev ? prev.exitCode : null),
      artifactPath: parsed.artifactPath || (prev && prev.artifactPath) || '',
      detail: parsed.detail || (prev && prev.detail) || '',
      progressText: isTerminal ? '' : (parsed.progressText || (prev && prev.progressText) || ''),
      startedAt: (prev && prev.startedAt) || now,
      updatedAt: now,
      settledAt: isTerminal ? now : (prev ? prev.settledAt : 0),
      settledNotified: Boolean(prev?.settledNotified || shouldNotify),
    }

    if (normType === 'job/removed') {
      bucket.delete(parsed.jobId)
      removedTombstones.delete(tombKey)
      removedTombstones.set(tombKey, now)
      pruneTombstones(now)
    } else {
      bucket.delete(parsed.jobId)
      bucket.set(parsed.jobId, record)
      trimBucket(bucket)
    }

    if (shouldNotify) {
      try {
        onJobSettled({ ...record })
      } catch {}
    }

    if (!snapshot && typeof onJobEvent === 'function') {
      try {
        onJobEvent(normType, { ...record })
      } catch {}
    }

    return { ok: true, rootId, job: { ...record } }
  }

  const listJobs = rootId => {
    if (disposed || !rootId || rootId === 'global' || !isSessionActive(rootId)) {
      jobsByRoot.delete(rootId)
      return []
    }
    const existing = getRootBucket(rootId)
    if (hostJobsService && typeof hostJobsService.list === 'function') {
      const owners = new Set([rootId])
      for (const row of existing?.values() || []) owners.add(row.sessionId)
      if (typeof getKnownOwners === 'function') {
        try {
          for (const extraOwner of getKnownOwners(rootId) || []) {
            if (extraOwner) owners.add(String(extraOwner))
          }
        } catch {}
      }
      for (const owner of owners) {
        const seen = new Set()
        let synced = false
        try {
          if (resolveRootSessionId(owner) === rootId) {
            const rows = hostJobsService.list(owner)
            if (Array.isArray(rows)) {
              synced = true
              for (const job of rows) {
                if (!job || job.owner !== owner || !job.id) continue
                const type = job.status === 'running' ? 'registered' : job.status === 'stopping' ? 'stopping'
                  : TERMINAL_JOB_STATUSES.has(job.status) ? 'settled' : ''
                if (!type) continue
                if (type === 'settled' && !existing?.has(job.id)) continue
                seen.add(job.id)
                handleJobEvent('job/' + type, { job }, true)
              }
            } else if (rows && typeof rows.then === 'function') {
              rows.catch(() => {})
            }
          }
        } catch {}
        if (synced && existing) {
          for (const row of [...existing.values()]) {
            if (row.sessionId === owner && !seen.has(row.jobId)) existing.delete(row.jobId)
          }
        }
      }
    }
    return Array.from(getRootBucket(rootId)?.values() || [], item => ({ ...item }))
      .sort((a, b) => b.updatedAt - a.updatedAt)
  }

  const hasActiveJobs = rootId => listJobs(rootId).some(running)

  const controlJob = async (rootId, { op, jobId } = {}) => {
    const svc = hostJobsService
    const row = listJobs(rootId).find(j => j.jobId === jobId)
    if (!svc || !row || !['follow', 'kill'].includes(op)) return { ok: false, unavailable: true }
    try {
      const live = await Promise.resolve(svc.get(jobId, row.sessionId))
      if (!live || live.id !== jobId || live.owner !== row.sessionId || !isSessionActive(rootId)
          || resolveRootSessionId(row.sessionId) !== rootId) return { ok: false }
      if (op === 'follow') {
        if (typeof svc.follow === 'function') {
          await Promise.resolve(svc.follow(jobId, row.sessionId))
          return { ok: true, jobId, op, status: row.status, supported: true }
        }
        return { ok: true, jobId, op, status: row.status, supported: false, note: 'view_only' }
      }
      if (!running(live)) return { ok: false }
      const result = await svc.kill(jobId, row.sessionId, 'cancelled by the user')
      return { ok: ['requested', 'already-finished'].includes(result), jobId, op }
    } catch { return { ok: false, unavailable: true } }
  }

  const attachToContext = ctx => {
    try {
      ctx?.inject?.(['jobs'], jobCtx => {
        if (disposed) return
        try {
          const svc = jobCtx.get?.('jobs') || jobCtx.jobs
          if (!svc) return
          detach?.()
          hostJobsService = svc
          let off = null
          const unsubscribe = () => {
            try {
              if (typeof off === 'function') off()
              else if (off && typeof off.dispose === 'function') off.dispose()
            } catch {}
            off = null
          }
          const cleanup = () => {
            if (detach !== cleanup) return
            detach = null
            hostJobsService = null
            jobsByRoot.clear()
            removedTombstones.clear()
            unsubscribe()
          }
          detach = cleanup
          jobCtx.effect?.(() => cleanup, 'dsh-chief: jobs subscription')
          if (disposed || detach !== cleanup) {
            cleanup()
            return
          }
          off = svc.events?.subscribe({ owners: 'scope' }, event => {
            if (disposed || detach !== cleanup || !event?.job?.owner || event.type === 'output') return
            if (event.type === 'settled' && event.cause === 'teardown') {
              try {
                const rid = String(resolveRootSessionId(event.job.owner) || event.job.owner).trim()
                if (rid) getRootBucket(rid, false)?.delete(event.job.id)
              } catch {}
              return
            }
            try { handleJobEvent('job/' + event.type, event) } catch {}
          })
          if (disposed || detach !== cleanup) {
            unsubscribe()
          }
        } catch { detach?.() }
      })
    } catch {}
  }

  const dispose = () => {
    disposed = true
    detach?.()
    jobsByRoot.clear()
    removedTombstones.clear()
  }

  return {
    handleJobEvent: (type, payload) => handleJobEvent(type, payload),
    hasActiveJobs,
    isAvailable: () => Boolean(hostJobsService && !disposed),
    listJobs,
    controlJob,
    attachToContext,
    dispose,
  }
}
