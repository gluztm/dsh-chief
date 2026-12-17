/**
 * host-jobs-monitor.js — DSH 原生 Monitor (`ctx.jobs`) 轻量协同接入（W-0）
 *
 * 【核心职责】
 *   1. 可选订阅宿主 Cordis `ctx.jobs` 服务与 5 类结构化生命周期事件：
 *      `job/registered`、`job/progress`、`job/stopping`、`job/settled`、`job/removed`；
 *   2. 严格遵循 R2 铁律（0 新增 `child_process`），且**严禁存储或注入 `stdout/stderr` 等原始流式日志**；
 *   3. 为 `idle-guard` 提供 `hasActiveJobs(rootId)` 外部等待锚点，并在 `job/settled` 时按需触发轻量唤醒；
 *   4. 对未启用 Chief 的普通会话保持严格 0 字节隔离，宿主无 `ctx.jobs` 时静默优雅降级。
 */

const JOB_EVENT_TYPES = [
  'job/registered',
  'job/progress',
  'job/stopping',
  'job/settled',
  'job/removed',
]

const JOBS_PER_ROOT_CAP = 24
const ROOTS_CAP = 64

function clampStr(v, max = 160) {
  const s = typeof v === 'string' ? v.trim() : ''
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
  const jobId = clampStr(String(job.jobId || job.id || src.jobId || ''), 80)
  const sessionId = clampStr(String(src.sessionId || job.sessionId || src.agentId || job.agentId || ''), 128)
  const label = clampStr(String(job.label || job.name || job.title || job.command || src.label || '后台任务'), 80)
  const kind = clampStr(String(job.kind || job.type || src.kind || 'monitor'), 32)
  const artifactPath = clampStr(String(job.artifactPath || job.artifact || src.artifactPath || ''), 180)
  const progressText = clampStr(String(job.progressText || job.progress || src.progressText || src.message || ''), 160)
  const rawExit = job.exitCode !== undefined ? job.exitCode : src.exitCode
  const exitCode = (rawExit !== undefined && rawExit !== null && Number.isFinite(Number(rawExit)))
    ? Math.round(Number(rawExit))
    : null
  const rawStatus = clampStr(String(job.status || src.status || ''), 24).toLowerCase()
  return {
    jobId,
    sessionId,
    label,
    kind,
    artifactPath,
    progressText,
    exitCode,
    rawStatus,
  }
}

export function createHostJobsMonitor({
  resolveRootSessionId = (sid) => sid,
  isSessionActive = () => true,
  onJobSettled = null,
} = {}) {
  const jobsByRoot = new Map()
  let hostJobsService = null
  const unsubs = []

  const getRootBucket = (rootId, create = false) => {
    const rid = String(rootId || '').trim()
    if (!rid || rid === 'global') return null
    let bucket = jobsByRoot.get(rid)
    if (!bucket && create) {
      bucket = new Map()
      jobsByRoot.set(rid, bucket)
      while (jobsByRoot.size > ROOTS_CAP) {
        const oldestRoot = jobsByRoot.keys().next().value
        if (oldestRoot === undefined || oldestRoot === rid) break
        jobsByRoot.delete(oldestRoot)
      }
    }
    return bucket || null
  }

  const trimBucket = (bucket) => {
    while (bucket.size > JOBS_PER_ROOT_CAP) {
      const oldestId = bucket.keys().next().value
      if (oldestId === undefined) break
      bucket.delete(oldestId)
    }
  }

  const handleJobEvent = (eventType, rawPayload) => {
    const normType = normalizeJobEventType(eventType)
    if (!normType) return { ok: false, ignored: true, reason: 'unknown_event' }

    const parsed = pickJobPayload(rawPayload)
    if (!parsed.jobId) return { ok: false, ignored: true, reason: 'missing_job_id' }

    const rawSid = parsed.sessionId
    const rootId = rawSid ? (String(resolveRootSessionId(rawSid) || rawSid).trim()) : ''
    if (!rootId || rootId === 'global') {
      return { ok: false, ignored: true, reason: 'no_session' }
    }
    if (!isSessionActive(rootId)) {
      return { ok: false, ignored: true, reason: 'session_inactive_isolated' }
    }

    const bucket = getRootBucket(rootId, normType !== 'job/removed')
    if (!bucket) return { ok: true, rootId, jobId: parsed.jobId, status: 'removed' }

    const now = Date.now()
    const prev = bucket.get(parsed.jobId) || null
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
      nextStatus = (failedByStatus || failedByExit) ? 'failed' : 'settled'
    } else if (normType === 'job/removed') {
      nextStatus = 'removed'
    }

    const record = {
      jobId: parsed.jobId,
      sessionId: parsed.sessionId || (prev && prev.sessionId) || rootId,
      rootId,
      label: parsed.label || (prev && prev.label) || '后台任务',
      kind: parsed.kind || (prev && prev.kind) || 'monitor',
      status: nextStatus,
      exitCode: parsed.exitCode !== null ? parsed.exitCode : (prev ? prev.exitCode : null),
      artifactPath: parsed.artifactPath || (prev && prev.artifactPath) || '',
      progressText: parsed.progressText || (prev && prev.progressText) || '',
      startedAt: (prev && prev.startedAt) || now,
      updatedAt: now,
      settledAt: (normType === 'job/settled' || normType === 'job/removed')
        ? now
        : (prev ? prev.settledAt : 0),
    }

    if (normType === 'job/removed') {
      bucket.delete(parsed.jobId)
    } else {
      bucket.delete(parsed.jobId)
      bucket.set(parsed.jobId, record)
      trimBucket(bucket)
    }

    if (normType === 'job/settled' && typeof onJobSettled === 'function' && (!prev || prev.status !== nextStatus)) {
      try {
        onJobSettled({ ...record })
      } catch {}
    }

    return { ok: true, rootId, job: { ...record } }
  }

  const hasActiveJobs = (rootId) => {
    const bucket = getRootBucket(rootId, false)
    if (!bucket) return false
    for (const item of bucket.values()) {
      if (item && (item.status === 'running' || item.status === 'stopping')) {
        return true
      }
    }
    return false
  }

  const listJobs = (rootId) => {
    const bucket = getRootBucket(rootId, false)
    if (!bucket) return []
    return [...bucket.values()]
      .map(item => ({ ...item }))
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
  }

  const controlJob = async (rootId, { op = '', jobId = '' } = {}) => {
    const cleanOp = String(op || '').trim().toLowerCase()
    const cleanId = String(jobId || '').trim()
    if (cleanOp !== 'follow' && cleanOp !== 'kill') {
      return { ok: false, error: '仅支持 follow 或 kill 操作' }
    }
    if (!cleanId) return { ok: false, error: '缺少 jobId' }
    const bucket = getRootBucket(rootId, false)
    if (!bucket || !bucket.has(cleanId)) {
      return { ok: false, error: '当前会话未找到对应的后台任务' }
    }
    if (!hostJobsService || typeof hostJobsService[cleanOp] !== 'function') {
      return { ok: false, unavailable: true, error: '当前宿主未暴露 jobs 控制接口' }
    }
    try {
      const res = await hostJobsService[cleanOp](cleanId)
      return { ok: true, op: cleanOp, jobId: cleanId, result: res }
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err || 'jobs_control_failed') }
    }
  }

  const attachToContext = (ctx) => {
    if (!ctx) return
    try {
      if (typeof ctx.inject === 'function') {
        ctx.inject(['jobs'], (jobCtx) => {
          let svc = null
          try {
            svc = (jobCtx && typeof jobCtx.get === 'function' ? jobCtx.get('jobs') : null)
              || (jobCtx && jobCtx.jobs)
              || null
          } catch {}
          if (svc) hostJobsService = svc
          if (jobCtx && typeof jobCtx.effect === 'function') {
            jobCtx.effect(() => () => {
              if (hostJobsService === svc) hostJobsService = null
            }, 'dsh-chief: optional host jobs service')
          }
        })
      }
    } catch {}
    try {
      if (typeof ctx.on === 'function') {
        const registerAll = () => {
          const offs = []
          for (const evName of JOB_EVENT_TYPES) {
            const off = ctx.on(evName, (payload) => {
              handleJobEvent(evName, payload)
            })
            if (typeof off === 'function') {
              offs.push(off)
              unsubs.push(off)
            }
          }
          return () => {
            for (const off of offs) {
              try { off() } catch {}
            }
          }
        }
        if (typeof ctx.effect === 'function') {
          ctx.effect(registerAll, 'dsh-chief: host jobs lifecycle listeners')
        } else {
          registerAll()
        }
      }
    } catch {}
  }

  const dispose = () => {
    while (unsubs.length > 0) {
      const off = unsubs.pop()
      try { off() } catch {}
    }
    hostJobsService = null
    jobsByRoot.clear()
  }

  return {
    handleJobEvent,
    hasActiveJobs,
    listJobs,
    controlJob,
    attachToContext,
    dispose,
  }
}
