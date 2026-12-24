/**
 * waiting-center.js — DSH Chief v3.4.0 等待中心与四节点委派回执状态机
 *
 * 【核心定位】
 *   以单个委派任务为线索，严格分离四个独立证据节点，严禁跨节点互相推定：
 *     1. job_settled       — 后台作业结束（Monitor 作业 ID、退出码、产物引用；不含原始日志）
 *     2. worker_delivered  — 执行者交付（根会话、delegationId、attempt、artifactVersion、指纹）
 *     3. review_settled    — 复核结束（同版本 verdict: approve/advise/block/unknown 与证据）
 *     4. decision_recorded — 采纳或退回（决定者、时间、对应版本与退回原因）
 *
 * 【六项工程硬不变量】
 *   1. 复合幂等去重：按 (rootSession, delegationId, attempt, eventId) 联合去重，0 重复计数/弹窗。
 *   2. 官方任务可空关联：hostTaskId / hostTaskRevision 允许为 null，严禁用同名标题推断关联。
 *   3. 停止/取消后迟到事件只留账不复活：仅记入 lateAuditEvents，绝不改回 running/waiting。
 *   4. 断线/重启先对账，未知显式标 unknown：无法确认终态时显式标 unknown 且 singleWakeupOwner='user'。
 *   5. 版本单调性防旧覆新：旧 attempt 或旧 artifactVersion 仅入 staleArchive，绝不覆盖新版本结果。
 *   6. 唯一唤醒方（singleWakeupOwner）：每项等待严格只有一个唤醒方。
 *
 * 【安全与红线】
 *   - 零 node:child_process（R2）
 *   - 零外部依赖（R4）
 *   - 0 增 E7 字节（R3）
 *   - 未启用参谋的普通会话严格 0 字节写入（R5）
 *   - 所有文本字段过 redactSecretString 脱敏，严禁保存 raw stdout/stderr（R6）
 */

import crypto, { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { redactSecretString } from '../extensions/portability-redactor.js'

export const WAKEUP_OWNERS = Object.freeze(['monitor', 'subagent', 'advisor', 'user', 'host_team'])
export const DEFAULT_WAITING_TIMEOUT_MS = 10 * 60_000
export const MIN_WAITING_TIMEOUT_MS = 60_000
export const MAX_WAITING_TIMEOUT_MS = 60 * 60_000
const REMINDER_COOLDOWN_MS = 5 * 60_000
const MAX_STALE_ARCHIVE = 20
const MAX_LATE_AUDIT = 20
const MAX_ITEMS_RETURNED = 24
const MAX_EVENTS_PER_FILE = 1200
const MAX_CACHE_ENTRIES = 64
const MAX_DELIVERY_KEYS = 64
const MAX_JOBS_PER_DELEGATION = 16

const RAW_LOG_KEY_RE = /^(?:stdout|stderr|rawoutput|rawlog|logs?|console|transcript)$/i
const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g
const TERMINAL_STATES = new Set(['accepted', 'cancelled', 'stopped'])
const JOB_RUNNING_STATUSES = new Set(['pending', 'running', 'stopping'])
const EPHEMERAL_SHELL_DELEGATION_RE = /^job:(?:pwsh|powershell|bash|sh|cmd)-[a-f0-9]{8,}$/i

function isEphemeralShellDelegation(item) {
  if (!item || typeof item !== 'object') return false
  if (item.nodes?.worker_delivered?.status === 'delivered') return false
  return EPHEMERAL_SHELL_DELEGATION_RE.test(String(item.delegationId || ''))
}

function safeFileKey(raw) {
  const s = String(raw || 'global').trim()
  if (/^[a-zA-Z0-9_-]{1,128}$/.test(s) && !/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(s)) {
    return s
  }
  return 'wc-' + crypto.createHash('sha256').update(s).digest('hex').slice(0, 24)
}

function toPosInt(val, fallback = 1) {
  const n = Number(val)
  if (!Number.isFinite(n) || n < 1) return fallback
  return Math.floor(n)
}

function toNonNegInt(val, fallback = 0) {
  const n = Number(val)
  if (!Number.isFinite(n) || n < 0) return fallback
  return Math.floor(n)
}

function toTimeoutMs(raw) {
  if (raw === undefined || raw === null || raw === '') return DEFAULT_WAITING_TIMEOUT_MS
  const n = Number(raw)
  if (!Number.isFinite(n)) return DEFAULT_WAITING_TIMEOUT_MS
  return Math.max(MIN_WAITING_TIMEOUT_MS, Math.min(MAX_WAITING_TIMEOUT_MS, Math.round(n)))
}

function stripRawLogBlocks(text) {
  const s = String(text || '')
  if (!s) return ''
  // 剥离典型的原始 stdout/stderr 标记块，防止误把长日志塞进等待中心
  return s
    .replace(/\b(?:stdout|stderr)\s*[:=]\s*[\s\S]*$/i, '[raw output omitted]')
    .replace(/\r\n/g, ' ')
    .replace(/[\r\n]+/g, ' ')
}

export function sanitizeField(text, maxLen = 200) {
  if (text === null || text === undefined) return ''
  const raw = typeof text === 'string' ? text : String(text)
  const cleaned = stripRawLogBlocks(raw).replace(CONTROL_CHARS_RE, '').replace(/\s+/g, ' ').trim()
  if (!cleaned) return ''
  const redacted = redactSecretString(cleaned)
  return redacted.length > maxLen ? redacted.slice(0, maxLen) + '…' : redacted
}

function sanitizeEventPayload(obj) {
  if (!obj || typeof obj !== 'object') return {}
  const out = {}
  for (const [k, v] of Object.entries(obj)) {
    if (RAW_LOG_KEY_RE.test(k)) continue
    if (typeof v === 'string') out[k] = sanitizeField(v, 512)
    else if (v === null || typeof v === 'number' || typeof v === 'boolean') out[k] = v
  }
  return out
}

function makeArtifactDigest(summary, artifactVersion, explicitDigest) {
  const exp = sanitizeField(explicitDigest, 64)
  if (exp) return exp
  const base = `${summary || ''}|v${artifactVersion || 1}`
  return crypto.createHash('sha256').update(base).digest('hex').slice(0, 12)
}

export function makeDedupeKey({ rootSession = '', delegationId = '', attempt = 1, eventId = '' } = {}) {
  return `${String(rootSession || '').trim()}|${String(delegationId || '').trim()}|${toPosInt(attempt, 1)}|${String(eventId || '').trim()}`
}

function makeEmptyNodes(jobApplicable = false, reviewApplicable = true) {
  return {
    job_settled: {
      applicable: Boolean(jobApplicable),
      status: jobApplicable ? 'pending' : 'n/a',
      jobId: '',
      rootSession: '',
      exitCode: null,
      artifactRef: '',
      settledAt: 0,
      attempt: 0,
      artifactVersion: 0,
    },
    worker_delivered: {
      applicable: true,
      status: 'pending',
      rootSession: '',
      delegationId: '',
      attempt: 0,
      artifactVersion: 0,
      digest: '',
      summary: '',
      deliveredAt: 0,
    },
    review_settled: {
      applicable: Boolean(reviewApplicable),
      status: reviewApplicable ? 'pending' : 'n/a',
      verdict: reviewApplicable ? 'pending' : 'n/a',
      consultId: '',
      attempt: 0,
      artifactVersion: 0,
      evidence: '',
      proofRequest: '',
      settledAt: 0,
    },
    decision_recorded: {
      applicable: true,
      status: 'pending',
      decision: 'pending',
      decidedBy: '',
      decidedAt: 0,
      attempt: 0,
      artifactVersion: 0,
      reason: '',
    },
  }
}

function createDelegationRecord(rootSession, delegationId, ev, now) {
  const jobApplicable = Boolean(ev.jobApplicable || ev.jobId)
  const reviewApplicable = ev.reviewApplicable === false ? false : true
  const hasExplicitHostTask = typeof ev.hostTaskId === 'string' && ev.hostTaskId.trim().length > 0
  return {
    rootSession,
    delegationId,
    title: sanitizeField(ev.title || delegationId, 120),
    owner: sanitizeField(ev.owner || 'subagent', 80) || 'subagent',
    childSessionId: sanitizeField(ev.childSessionId || '', 120),
    // 官方任务可空关联：严禁按标题同名推断，仅接受显式 hostTaskId
    hostTaskId: hasExplicitHostTask ? sanitizeField(ev.hostTaskId, 120) : null,
    hostTaskRevision: hasExplicitHostTask && ev.hostTaskRevision !== undefined && ev.hostTaskRevision !== null && ev.hostTaskRevision !== ''
      ? sanitizeField(String(ev.hostTaskRevision), 64)
      : null,
    hostTaskStatus: hasExplicitHostTask ? sanitizeField(ev.hostTaskStatus || '', 32).toLowerCase() : '',
    processEpoch: sanitizeField(ev.processEpoch || '', 80),
    latestAttempt: toPosInt(ev.attempt, 1),
    latestArtifactVersion: 0,
    deliveryKeys: [],
    deliveryFingerprints: [],
    jobsById: {},
    nodes: makeEmptyNodes(jobApplicable, reviewApplicable),
    terminalState: null, // 'accepted' | 'cancelled' | 'stopped' | null
    unknownFlag: false,
    unknownReason: '',
    overallStatus: 'waiting', // 'waiting' | 'blocked' | 'unknown' | 'accepted' | 'cancelled' | 'stopped'
    waitingReason: '',
    nextStep: '',
    waitingSince: ev.at || now,
    updatedAt: ev.at || now,
    lastReconciledAt: 0,
    timeoutMs: toTimeoutMs(ev.timeoutMs),
    hasExplicitTimeout: ev.timeoutMs !== undefined,
    elapsedMs: 0,
    isTimedOut: false,
    singleWakeupOwner: null,
    muted: false,
    remindedKeys: [],
    staleArchive: [],
    lateAuditEvents: [],
  }
}

function pushCapped(arr, item, cap) {
  arr.push(item)
  if (arr.length > cap) arr.splice(0, arr.length - cap)
}

function normalizeVerdict(raw) {
  const v = String(raw || '').trim().toLowerCase()
  if (v === 'approve' || v === 'approved' || v === 'pass' || v === 'passed') return 'approve'
  if (v === 'advise' || v === 'advised' || v === 'warn' || v === 'warning') return 'advise'
  if (v === 'block' || v === 'blocked' || v === 'changes_requested' || v === 'reject' || v === 'rejected') return 'block'
  if (v === 'n/a' || v === 'na' || v === 'not_applicable') return 'n/a'
  return 'unknown'
}

function mapJobStatus(eventType, rawStatus, exitCode) {
  const et = String(eventType || '').trim().toLowerCase().replace('.', '/')
  const st = String(rawStatus || '').trim().toLowerCase()
  if (et === 'job/registered' || et === 'job/progress') return 'running'
  if (et === 'job/stopping') return 'stopping'
  if (et === 'job/removed') return 'removed'
  if (et === 'job/settled' || st === 'settled' || st === 'completed' || st === 'failed' || st === 'killed' || st === 'cancelled') {
    if (st === 'killed' || st === 'cancelled') return st
    if (st === 'failed' || st === 'error' || (exitCode !== null && exitCode !== 0)) return 'failed'
    return 'settled'
  }
  return 'running'
}

/**
 * 确定性解析唯一唤醒方（strictly single owner）。
 * 非等待/终态返回 null。
 */
export function resolveSingleWakeupOwner(item) {
  if (!item || typeof item !== 'object') return null
  if (item.terminalState && TERMINAL_STATES.has(item.terminalState)) return null
  const nodes = item.nodes || {}
  const job = nodes.job_settled || {}
  const delivery = nodes.worker_delivered || {}
  const review = nodes.review_settled || {}
  const decision = nodes.decision_recorded || {}

  if (item.unknownFlag || item.overallStatus === 'unknown' || review.verdict === 'unknown' || job.status === 'unknown') {
    return 'user'
  }
  if (item.hostTaskId && item.hostTaskStatus === 'blocked') {
    return 'host_team'
  }
  if (job.applicable && JOB_RUNNING_STATUSES.has(job.status)) {
    return 'monitor'
  }
  if (delivery.status === 'pending' || (review.applicable && review.verdict === 'block')) {
    return 'subagent'
  }
  if (review.applicable && review.status === 'pending') {
    return 'advisor'
  }
  if (decision.applicable && decision.status === 'pending') {
    return 'user'
  }
  return null
}

function finalizeItemProjection(item, now, defaultTimeoutMs) {
  item.timeoutMs = toTimeoutMs(item.hasExplicitTimeout ? item.timeoutMs : defaultTimeoutMs)
  const nodes = item.nodes
  const job = nodes.job_settled
  const delivery = nodes.worker_delivered
  const review = nodes.review_settled
  const decision = nodes.decision_recorded

  if (item.terminalState && TERMINAL_STATES.has(item.terminalState)) {
    item.overallStatus = item.terminalState
    item.singleWakeupOwner = null
    if (item.terminalState === 'accepted') {
      item.waitingReason = '已采纳结案'
      item.nextStep = '无待办动作'
    } else if (item.terminalState === 'cancelled') {
      item.waitingReason = '已取消（迟到事件仅留账）'
      item.nextStep = '无需唤醒'
    } else {
      item.waitingReason = '已停止（迟到事件仅留账）'
      item.nextStep = '如需继续请重新发起委派'
    }
    item.elapsedMs = 0
    item.isTimedOut = false
    return item
  }

  // 严格根据独立四节点计算状态与文案，绝不跨节点推定
  if (item.unknownFlag) {
    item.overallStatus = 'unknown'
    item.waitingReason = item.unknownReason || '断线/重启后无法确认真实终态（unknown）'
    item.nextStep = '请先人工核对现场或触发重新对账，勿盲目重派'
  } else if (item.hostTaskId && item.hostTaskStatus === 'blocked') {
    item.overallStatus = 'blocked'
    item.waitingReason = `关联官方任务 #${item.hostTaskId} 仍处于阻塞`
    item.nextStep = '等待官方编队解除阻塞后继续'
  } else if (job.applicable && JOB_RUNNING_STATUSES.has(job.status)) {
    item.overallStatus = 'waiting'
    const countNote = job.totalCount > 1
      ? `（${job.activeCount}/${job.totalCount} 运行中${job.failedCount ? `，${job.failedCount} 已失败` : ''}）`
      : ''
    item.waitingReason = job.status === 'stopping'
      ? `后台作业 ${job.jobId || ''} 正在停止${countNote}`
      : `等待后台作业 ${job.jobId || ''} 结束${countNote}`
    item.nextStep = '等待 Monitor 上报退出状态，勿重复催促'
  } else if (job.applicable && item.delegationId === 'job:' + job.jobId && delivery.status === 'pending') {
    item.overallStatus = 'unknown'
    item.waitingReason = '独立作业已退出，未绑定委派'
    item.nextStep = '请核对作业产物，不自动判定交付或唤醒执行者'
  } else if (review.applicable && review.verdict === 'block') {
    item.overallStatus = 'blocked'
    item.waitingReason = review.proofRequest
      ? `复核阻断：${review.proofRequest.slice(0, 80)}`
      : '复核未通过，需补证后重审'
    item.nextStep = '由执行者按阻断要求修复补证，再提交新版本复核'
  } else if (review.applicable && review.verdict === 'unknown') {
    item.overallStatus = 'unknown'
    item.waitingReason = '复核结果未知（未完成或不可用）'
    item.nextStep = '请核对复核模型状态或重新发起复核'
  } else if (delivery.status === 'pending') {
    item.overallStatus = 'waiting'
    item.waitingReason = (job.applicable && ['settled', 'failed', 'killed', 'cancelled', 'removed'].includes(job.status))
      ? `后台作业已退出（exit=${job.exitCode !== null ? job.exitCode : job.status}），等待执行者正式交付`
      : '等待执行者提交交付结果'
    item.nextStep = `由 ${item.owner || '执行者'} 提交产物版本与交付摘要`
  } else if (review.applicable && review.status === 'pending') {
    item.overallStatus = 'waiting'
    item.waitingReason = `执行者已交付 v${delivery.artifactVersion || 1}，等待复核结论`
    item.nextStep = '由「复核 · 只读」对当前版本独立复核'
  } else if (decision.applicable && decision.status === 'pending') {
    item.overallStatus = 'waiting'
    item.waitingReason = review.applicable
      ? `复核已结束（${review.verdict}），等待人工采纳或退回`
      : '执行者已交付（无需复核），等待人工采纳或退回'
    item.nextStep = '请审阅四节点证据后点击「采纳」或「退回」'
  } else {
    item.overallStatus = 'waiting'
    item.waitingReason = '等待状态确认'
    item.nextStep = '请触发对账核查'
  }

  item.singleWakeupOwner = resolveSingleWakeupOwner(item)
  item.elapsedMs = Math.max(0, now - (item.waitingSince || item.updatedAt || now))
  item.isTimedOut = Boolean(item.singleWakeupOwner && item.elapsedMs >= item.timeoutMs)
  return item
}

function syncJobNodeProjection(item, rootSession) {
  const map = item.jobsById && typeof item.jobsById === 'object' ? item.jobsById : {}
  const entries = Object.values(map).filter(j => j && typeof j === 'object')
  if (!entries.length) return
  const job = item.nodes.job_settled
  const runningEntries = entries.filter(j => JOB_RUNNING_STATUSES.has(j.status))
  const failedEntries = entries.filter(j => j.status === 'failed')
  const killedEntries = entries.filter(j => j.status === 'killed' || j.status === 'cancelled')
  const settledEntries = entries.filter(j => j.status === 'settled')
  let primary
  let aggStatus
  let settledAt = 0
  if (runningEntries.length > 0) {
    primary = runningEntries.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0]
    aggStatus = runningEntries.some(j => j.status === 'running') ? 'running' : primary.status
  } else {
    primary = failedEntries[0] || killedEntries[0] || settledEntries[0] || entries[entries.length - 1]
    aggStatus = failedEntries.length > 0 ? 'failed' : primary.status
    settledAt = Math.max(0, ...entries.map(j => Number(j.settledAt) || 0))
  }
  job.applicable = true
  job.status = aggStatus
  job.jobId = sanitizeField(primary.jobId || job.jobId, 120)
  job.rootSession = rootSession || job.rootSession
  job.exitCode = primary.exitCode !== undefined ? primary.exitCode : null
  job.artifactRef = sanitizeField(primary.artifactRef || '', 180)
  job.settledAt = settledAt
  job.attempt = Math.max(job.attempt || 0, ...entries.map(j => Number(j.attempt) || 0))
  const maxArtVer = Math.max(0, ...entries.map(j => Number(j.artifactVersion) || 0))
  if (maxArtVer > 0) job.artifactVersion = Math.max(job.artifactVersion || 0, maxArtVer)
  job.activeCount = runningEntries.length
  job.totalCount = entries.length
  job.failedCount = failedEntries.length
  job.jobs = entries.map(j => ({
    jobId: j.jobId,
    status: j.status,
    exitCode: j.exitCode !== undefined ? j.exitCode : null,
    artifactRef: j.artifactRef || '',
    settledAt: Number(j.settledAt) || 0,
  }))
}

function hasExactLiveEvidence(item, activeJobIds, activeSubExactIds) {
  if (!item || typeof item !== 'object') return false
  if (item.jobsById && typeof item.jobsById === 'object') {
    for (const j of Object.values(item.jobsById)) {
      if (j && j.jobId && activeJobIds.has(String(j.jobId))) return true
    }
  }
  if (item.nodes?.job_settled?.jobId && activeJobIds.has(String(item.nodes.job_settled.jobId))) {
    return true
  }
  if (item.childSessionId && activeSubExactIds.has(String(item.childSessionId))) {
    return true
  }
  return false
}

function pushUniqueCapped(arr, val, cap) {
  if (!val) return
  const idx = arr.indexOf(val)
  if (idx >= 0) return
  arr.push(val)
  if (arr.length > cap) arr.splice(0, arr.length - cap)
}

function makeDeliveryFingerprint(attempt, artifactVersion, digestOrSummary) {
  return `${toPosInt(attempt, 1)}|${toNonNegInt(artifactVersion, 0)}|${String(digestOrSummary || '')}`
}

function matchesDelivery(item, ev) {
  const delivery = item?.nodes.worker_delivered
  return delivery?.status === 'delivered' && delivery.attempt === ev.attempt &&
    delivery.artifactVersion === ev.artifactVersion
}

function validDecision(item, ev) {
  if (!item || item.terminalState || item.latestAttempt !== ev.attempt ||
      item.latestArtifactVersion !== ev.artifactVersion) return false
  if (ev.decision === 'cancel') return true
  if (!matchesDelivery(item, ev)) return false
  if (ev.decision === 'reject') return true
  const review = item.nodes.review_settled
  return ev.decision === 'accept' && (!review.applicable ||
    (matchesDelivery(item, review) && ['approve', 'advise'].includes(review.verdict)))
}

function isOlderVersion(item, attempt, artifactVersion) {
  if (attempt < item.latestAttempt) return true
  if (attempt === item.latestAttempt && artifactVersion > 0 && item.latestArtifactVersion > 0 && artifactVersion < item.latestArtifactVersion) {
    return true
  }
  return false
}

/**
 * 纯函数：将事件流归约为等待中心状态（支持纯回放与单元测试）。
 */
export function reduceWaitingTimeline(events = [], opts = {}) {
  const now = Number.isFinite(Number(opts.now)) ? Number(opts.now) : Date.now()
  const defaultTimeoutMs = toTimeoutMs(opts.defaultTimeoutMs)
  const itemsById = new Map()
  const seenKeys = new Set()
  const recentLateEvents = []
  let duplicateEventsIgnored = 0
  let staleEventsArchived = 0
  let lateEventsIsolated = 0
  let totalAcceptedEvents = 0
  let lastReconciledAt = 0

  for (const raw of Array.isArray(events) ? events : []) {
    if (raw?.type === 'waiting_checkpoint' && Array.isArray(raw.items) && Array.isArray(raw.keys) && Array.isArray(raw.late)) {
      for (const saved of raw.items) itemsById.set(saved.delegationId, structuredClone(saved))
      for (const key of raw.keys) seenKeys.add(key)
      lastReconciledAt = raw.lastReconciledAt
      recentLateEvents.push(...raw.late)
      continue
    }
    if (!raw || typeof raw !== 'object') continue
    const ev = raw
    const type = String(ev.type || '').trim()
    const rootSession = sanitizeField(ev.rootSession || opts.rootSession || '', 128)
    const delegationId = sanitizeField(ev.delegationId || ev.taskId || '', 128)
    if (!type || !delegationId) continue

    const attempt = toPosInt(ev.attempt, 1)
    const artifactVersion = toNonNegInt(ev.artifactVersion, 0)
    const eventId = sanitizeField(ev.eventId || '', 128)
    const evAt = Number.isFinite(Number(ev.at)) && Number(ev.at) > 0 ? Number(ev.at) : now

    // 1. 复合幂等去重：(rootSession, delegationId, attempt, eventId)
    if (eventId) {
      const dedupeKey = makeDedupeKey({ rootSession, delegationId, attempt, eventId })
      if (seenKeys.has(dedupeKey)) {
        duplicateEventsIgnored += 1
        continue
      }
      seenKeys.add(dedupeKey)
    }
    totalAcceptedEvents += 1

    let item = itemsById.get(delegationId)
    if (!item && ['decision_recorded', 'review_settled'].includes(type)) continue
    if (item && !['cancelled', 'stopped'].includes(item.terminalState)) {
      if (type === 'delegation_cancelled' && attempt < item.latestAttempt) continue
      if (item.terminalState === 'accepted' && attempt === item.latestAttempt &&
          ['review_settled', 'delegation_cancelled', 'delegation_stopped'].includes(type)) {
        pushCapped(item.staleArchive, {
          delegationId, type, attempt, artifactVersion, eventId, at: evAt,
          reason: 'already_accepted', summary: sanitizeField(ev.evidence || ev.reason || type, 140),
        }, MAX_STALE_ARCHIVE)
        staleEventsArchived += 1
        continue
      }
      const unmatched = type === 'review_settled' && !matchesDelivery(item, ev)
      const invalid = type === 'decision_recorded' && !validDecision(item, ev)
      const stale = ['delegation_started', 'job_event', 'worker_delivered', 'review_settled', 'decision_recorded'].includes(type)
        && isOlderVersion(item, attempt, artifactVersion)
      if (unmatched || invalid || stale) {
        pushCapped(item.staleArchive, {
          delegationId, type, attempt, artifactVersion, eventId, at: evAt,
          reason: stale ? 'stale_version_ignored' : 'unmatched_delivery',
          summary: sanitizeField(ev.summary || ev.evidence || ev.verdict || ev.decision || type, 140),
        }, MAX_STALE_ARCHIVE)
        staleEventsArchived += 1
        continue
      }
      if (attempt > item.latestAttempt && ['delegation_started', 'worker_delivered'].includes(type)) {
        const fresh = createDelegationRecord(rootSession, delegationId, {
          ...ev, at: evAt, timeoutMs: ev.timeoutMs ?? (item.hasExplicitTimeout ? item.timeoutMs : undefined),
          reviewApplicable: ev.reviewApplicable ?? item.nodes.review_settled.applicable,
        }, now)
        for (const node of [item.nodes.review_settled, item.nodes.decision_recorded]) {
          if (!['settled', 'recorded'].includes(node.status)) continue
          pushCapped(item.staleArchive, {
            delegationId, type: node.decision ? 'decision_superseded' : 'review_superseded',
            attempt: node.attempt, artifactVersion: node.artifactVersion, at: evAt,
            reason: 'superseded_by_new_attempt', summary: node.decision || node.verdict,
          }, MAX_STALE_ARCHIVE)
        }
        Object.assign(item, fresh, {
          staleArchive: item.staleArchive, muted: item.muted,
          lateAuditEvents: item.lateAuditEvents, title: ev.title ? fresh.title : item.title,
          deliveryKeys: Array.isArray(item.deliveryKeys) ? item.deliveryKeys : [],
          deliveryFingerprints: Array.isArray(item.deliveryFingerprints) ? item.deliveryFingerprints : [],
          remindedKeys: Array.isArray(item.remindedKeys) ? item.remindedKeys : [],
        })
      }
    }
    if (!item) {
      item = createDelegationRecord(rootSession, delegationId, { ...ev, at: evAt }, now)
      itemsById.set(delegationId, item)
    } else if (!['cancelled', 'stopped'].includes(item.terminalState)) {
      // 只接受显式 hostTaskId 绑定（严禁按 title 同名猜测）
      if (!item.hostTaskId && typeof ev.hostTaskId === 'string' && ev.hostTaskId.trim()) {
        item.hostTaskId = sanitizeField(ev.hostTaskId, 120)
        if (ev.hostTaskRevision !== undefined && ev.hostTaskRevision !== null && ev.hostTaskRevision !== '') {
          item.hostTaskRevision = sanitizeField(String(ev.hostTaskRevision), 64)
        }
      }
      if (item.hostTaskId && ev.hostTaskStatus) {
        item.hostTaskStatus = sanitizeField(ev.hostTaskStatus, 32).toLowerCase()
      }
      if (ev.title && item.title === delegationId) {
        item.title = sanitizeField(ev.title, 120)
      }
      if (ev.owner && (type === 'delegation_started' || item.owner === 'subagent')) {
        item.owner = sanitizeField(ev.owner, 80)
      }
      if (ev.childSessionId && !item.childSessionId) {
        item.childSessionId = sanitizeField(ev.childSessionId, 120)
      }
      if (ev.timeoutMs !== undefined) {
        item.hasExplicitTimeout = true
        item.timeoutMs = toTimeoutMs(ev.timeoutMs)
      }
    }

    // 2. 停止/取消后迟到事件只留账不复活
    if (item.terminalState === 'cancelled' || item.terminalState === 'stopped') {
      if (type !== 'delegation_cancelled' && type !== 'delegation_stopped') {
        const lateRec = {
          delegationId,
          type,
          attempt,
          artifactVersion,
          eventId,
          at: evAt,
          summary: sanitizeField(ev.summary || ev.evidence || ev.reason || ev.eventType || type, 140),
        }
        pushCapped(item.lateAuditEvents, lateRec, MAX_LATE_AUDIT)
        pushCapped(recentLateEvents, lateRec, MAX_LATE_AUDIT)
        lateEventsIsolated += 1
      }
      continue
    }

    // 3. 处理取消/停止终态
    if (type === 'delegation_cancelled' || type === 'delegation_stopped') {
      item.terminalState = type === 'delegation_stopped' ? 'stopped' : 'cancelled'
      item.unknownFlag = false
      item.unknownReason = ''
      item.updatedAt = evAt
      pushCapped(item.lateAuditEvents, {
        delegationId,
        type,
        attempt,
        artifactVersion,
        eventId,
        at: evAt,
        summary: sanitizeField(ev.reason || (item.terminalState === 'stopped' ? '已停止' : '已取消'), 140),
      }, MAX_LATE_AUDIT)
      continue
    }

    // 4. 对账事件（含 unknown 显式标记）
    if (type === 'reconcile_mark_unknown') {
      item.unknownFlag = true
      item.processEpoch = ev.processEpoch || item.processEpoch
      item.unknownReason = sanitizeField(ev.reason || '断线/重启后无法确认终态，已显式标记为未知', 180)
      item.lastReconciledAt = evAt
      item.updatedAt = evAt
      lastReconciledAt = Math.max(lastReconciledAt, evAt)
      continue
    }
    if (type === 'reconcile_confirmed') {
      item.lastReconciledAt = evAt
      lastReconciledAt = Math.max(lastReconciledAt, evAt)
      if (ev.clearUnknown) {
        item.processEpoch = ev.processEpoch || item.processEpoch
        item.unknownFlag = false
        item.unknownReason = ''
      }
      continue
    }
    if (type === 'delegation_mute') {
      item.muted = Boolean(ev.muted)
      item.updatedAt = evAt
      continue
    }
    if (type === 'reminder_emitted') {
      const rKey = sanitizeField(ev.reminderKey || '', 160)
      if (rKey && !item.remindedKeys.includes(rKey)) {
        item.remindedKeys.push(rKey)
        if (item.remindedKeys.length > 16) item.remindedKeys.shift()
      }
      continue
    }

    // 6. 四节点独立归约（严禁跨节点互相推定）
    if (type === 'delegation_started') {
      item.processEpoch = sanitizeField(ev.processEpoch || item.processEpoch, 80)
      if (ev.jobApplicable === true) {
        item.nodes.job_settled.applicable = true
        if (item.nodes.job_settled.status === 'n/a') item.nodes.job_settled.status = 'pending'
      }
      if (ev.reviewApplicable === false) {
        item.nodes.review_settled.applicable = false
        item.nodes.review_settled.status = 'n/a'
        item.nodes.review_settled.verdict = 'n/a'
      }
      item.waitingSince = Math.min(item.waitingSince || evAt, evAt)
      item.updatedAt = evAt
      continue
    }

    if (type === 'job_event') {
      if (!item.jobsById || typeof item.jobsById !== 'object') item.jobsById = {}
      const jid = sanitizeField(ev.jobId || item.nodes.job_settled.jobId || 'default', 120) || 'default'
      const prevJob = item.jobsById[jid] || null
      const rawExit = ev.exitCode !== undefined && ev.exitCode !== null && Number.isFinite(Number(ev.exitCode))
        ? Math.round(Number(ev.exitCode))
        : (prevJob ? prevJob.exitCode : null)
      const nextJobStatus = mapJobStatus(ev.eventType, ev.status, rawExit)
      // 仅针对同一 jobId 防终态倒退，绝不误拦截同委派下新注册的另一个并发作业
      if (prevJob && ['settled', 'failed', 'killed', 'cancelled', 'removed'].includes(prevJob.status) && JOB_RUNNING_STATUSES.has(nextJobStatus)) {
        pushCapped(item.staleArchive, {
          delegationId,
          type,
          attempt,
          artifactVersion,
          eventId,
          at: evAt,
          reason: 'late_job_progress_ignored',
          summary: sanitizeField(`${jid}:${ev.eventType || nextJobStatus}`, 100),
        }, MAX_STALE_ARCHIVE)
        staleEventsArchived += 1
        continue
      }
      if (!prevJob && Object.keys(item.jobsById).length >= MAX_JOBS_PER_DELEGATION) {
        // 优先淘汰最早结束的作业，避免挤掉仍在运行的并发作业
        const evictKey = Object.keys(item.jobsById).find(k => !JOB_RUNNING_STATUSES.has(item.jobsById[k]?.status))
          || Object.keys(item.jobsById)[0]
        if (evictKey) delete item.jobsById[evictKey]
      }
      item.jobsById[jid] = {
        jobId: jid,
        status: nextJobStatus,
        exitCode: rawExit,
        artifactRef: sanitizeField(ev.artifactRef || prevJob?.artifactRef || '', 180),
        attempt: Math.max(prevJob?.attempt || 0, attempt),
        artifactVersion: Math.max(prevJob?.artifactVersion || 0, artifactVersion),
        updatedAt: evAt,
        settledAt: JOB_RUNNING_STATUSES.has(nextJobStatus) ? 0 : evAt,
      }
      syncJobNodeProjection(item, rootSession)
      if (item.unknownFlag && item.nodes.job_settled.activeCount > 0) {
        item.unknownFlag = false
        item.unknownReason = ''
      }
      item.updatedAt = evAt
      // 注意：严禁在此处修改 worker_delivered / review_settled / decision_recorded！
      continue
    }

    if (type === 'worker_delivered') {
      if (!Array.isArray(item.deliveryKeys)) item.deliveryKeys = []
      if (!Array.isArray(item.deliveryFingerprints)) item.deliveryFingerprints = []
      const dk = eventId ? makeDedupeKey({ rootSession, delegationId, attempt, eventId }) : ''
      if (dk && item.deliveryKeys.includes(dk)) {
        duplicateEventsIgnored += 1
        continue
      }
      // 未显式指定版本号且当前尝试已采纳：绝不允许默认 +1 撤销已采纳状态
      if (!artifactVersion && item.terminalState === 'accepted' && attempt <= item.latestAttempt) {
        pushCapped(item.staleArchive, {
          delegationId,
          type,
          attempt,
          artifactVersion,
          eventId,
          at: evAt,
          reason: 'already_accepted_no_explicit_version',
          summary: sanitizeField(ev.summary || '执行者已提交交付', 140),
        }, MAX_STALE_ARCHIVE)
        staleEventsArchived += 1
        continue
      }
      const nextVersion = artifactVersion || item.latestArtifactVersion + 1
      if (item.nodes.worker_delivered.artifactVersion === nextVersion) {
        if (dk) pushUniqueCapped(item.deliveryKeys, dk, MAX_DELIVERY_KEYS)
        duplicateEventsIgnored += 1
        continue
      }
      const isNewVersion = nextVersion > item.nodes.worker_delivered.artifactVersion
      if (isNewVersion) {
        // 旧版本的复核或采纳结论绝不适用于新版，先归档再重置
        if (item.nodes.review_settled.applicable && item.nodes.review_settled.status === 'settled') {
          pushCapped(item.staleArchive, {
            delegationId,
            type: 'review_superseded',
            attempt: item.nodes.review_settled.attempt,
            artifactVersion: item.nodes.review_settled.artifactVersion,
            at: evAt,
            reason: 'superseded_by_new_delivery',
            summary: `旧复核 ${item.nodes.review_settled.verdict} 已随 v${nextVersion} 失效`,
          }, MAX_STALE_ARCHIVE)
        }
        if (item.nodes.decision_recorded.status === 'recorded') {
          pushCapped(item.staleArchive, {
            delegationId,
            type: 'decision_superseded',
            attempt: item.nodes.decision_recorded.attempt,
            artifactVersion: item.nodes.decision_recorded.artifactVersion,
            at: evAt,
            reason: 'superseded_by_new_delivery',
            summary: `旧决定 ${item.nodes.decision_recorded.decision} 已随 v${nextVersion} 失效`,
          }, MAX_STALE_ARCHIVE)
        }
        const clean = makeEmptyNodes(false, item.nodes.review_settled.applicable)
        item.nodes.review_settled = clean.review_settled
        item.nodes.decision_recorded = clean.decision_recorded
        item.terminalState = null
      }
      item.latestAttempt = Math.max(item.latestAttempt, attempt)
      item.latestArtifactVersion = Math.max(item.latestArtifactVersion, nextVersion)
      const summary = sanitizeField(ev.summary || '执行者已提交交付', 220)
      const digest = makeArtifactDigest(summary, item.latestArtifactVersion, ev.digest)
      item.nodes.worker_delivered = {
        applicable: true,
        status: 'delivered',
        rootSession,
        delegationId,
        attempt: item.latestAttempt,
        artifactVersion: item.latestArtifactVersion,
        digest,
        summary,
        deliveredAt: evAt,
      }
      if (dk) pushUniqueCapped(item.deliveryKeys, dk, MAX_DELIVERY_KEYS)
      pushUniqueCapped(item.deliveryFingerprints, makeDeliveryFingerprint(item.latestAttempt, artifactVersion, ev.digest || summary), MAX_DELIVERY_KEYS)
      item.unknownFlag = false
      item.unknownReason = ''
      item.waitingSince = evAt
      item.updatedAt = evAt
      // 注意：严禁在此处将 review_settled 设为 approve 或将 decision_recorded 设为 accepted！
      continue
    }

    if (type === 'review_settled') {
      const review = item.nodes.review_settled
      if (ev.reviewApplicable === false) {
        review.applicable = false
        review.status = 'n/a'
        review.verdict = 'n/a'
        item.updatedAt = evAt
        continue
      }
      const verdict = normalizeVerdict(ev.verdict)
      review.applicable = true
      review.status = verdict === 'n/a' ? 'n/a' : 'settled'
      review.verdict = verdict
      review.consultId = sanitizeField(ev.consultId || '', 96)
      review.attempt = attempt
      review.artifactVersion = artifactVersion
      review.evidence = sanitizeField(ev.evidence || '', 260)
      review.proofRequest = sanitizeField(ev.proofRequest || (verdict === 'block' ? ev.evidence || '' : ''), 240)
      review.settledAt = evAt
      if (verdict !== 'unknown') {
        item.unknownFlag = false
        item.unknownReason = ''
      }
      item.waitingSince = evAt
      item.updatedAt = evAt
      // 注意：严禁由 review_settled=approve 推定 decision_recorded=accepted！
      continue
    }

    if (type === 'decision_recorded') {
      const decision = String(ev.decision || '').trim().toLowerCase()
      const decidedBy = sanitizeField(ev.decidedBy || 'user', 64) || 'user'
      const reason = sanitizeField(ev.reason || '', 220)
      item.nodes.decision_recorded = {
        applicable: true,
        status: 'recorded',
        decision: ['accept', 'reject', 'cancel'].includes(decision) ? decision : 'reject',
        decidedBy,
        decidedAt: evAt,
        attempt,
        artifactVersion,
        reason,
      }
      if (decision === 'accept') {
        item.terminalState = 'accepted'
        item.unknownFlag = false
        item.unknownReason = ''
      } else if (decision === 'cancel') {
        item.terminalState = 'cancelled'
        item.unknownFlag = false
        item.unknownReason = ''
      } else {
        // 退回返工：重置交付与复核为等待下一版本
        item.terminalState = null
        item.nodes.worker_delivered.status = 'pending'
        if (item.nodes.review_settled.applicable) {
          item.nodes.review_settled.status = 'pending'
          item.nodes.review_settled.verdict = 'pending'
        }
        item.waitingSince = evAt
      }
      item.updatedAt = evAt
      continue
    }
  }

  const items = Array.from(itemsById.values(), item => finalizeItemProjection(item, now, defaultTimeoutMs))
  const priorityRank = (it) => {
    if (it.overallStatus === 'unknown') return 0
    if (it.overallStatus === 'blocked') return 1
    if (it.overallStatus === 'waiting') return 2
    if (it.overallStatus === 'accepted') return 3
    return 4
  }
  items.sort((a, b) => {
    const r = priorityRank(a) - priorityRank(b)
    if (r !== 0) return r
    return (b.updatedAt || 0) - (a.updatedAt || 0)
  })

  const counts = {
    total: items.length,
    waiting: 0,
    blocked: 0,
    unknown: 0,
    accepted: 0,
    cancelled: 0,
    stopped: 0,
    timedOut: 0,
  }
  for (const it of items) {
    if (it.overallStatus === 'waiting') counts.waiting += 1
    else if (it.overallStatus === 'blocked') counts.blocked += 1
    else if (it.overallStatus === 'unknown') counts.unknown += 1
    else if (it.overallStatus === 'accepted') counts.accepted += 1
    else if (it.overallStatus === 'cancelled') counts.cancelled += 1
    else if (it.overallStatus === 'stopped') counts.stopped += 1
    if (it.isTimedOut) counts.timedOut += 1
  }

  return {
    items,
    counts,
    recentLateEvents: recentLateEvents.slice(-MAX_LATE_AUDIT).reverse(),
    lastReconciledAt,
    stats: {
      totalAcceptedEvents,
      duplicateEventsIgnored,
      staleEventsArchived,
      lateEventsIsolated,
    },
  }
}

export function createWaitingCenter(deps = {}) {
  const processEpoch = randomUUID()
  const memEvents = new Map()
  const fileCache = new Map()
  const reminderCooldown = new Map()
  const memoryOnly = Boolean(deps.memoryOnly || typeof deps.missionBindingsFile !== 'function')

  function resolveBinding(sid) {
    if (deps.bypassSessionCheck) {
      const clean = String(sid || 'replay').trim() || 'replay'
      return { sid: clean, mid: clean, active: true }
    }
    const clean = String(sid || '').trim()
    if (!clean || clean === 'global') return null
    if (typeof deps.isWaitingSessionEnabled === 'function') {
      if (!deps.isWaitingSessionEnabled(clean)) return null
    }
    if (typeof deps.getSessionBinding === 'function') {
      const b = deps.getSessionBinding(clean)
      if (!b || b.retired) return null
      return { sid: clean, mid: b.missionId || clean, active: true }
    }
    return { sid: clean, mid: clean, active: true }
  }

  function fileFor(mid) {
    return path.join(path.dirname(deps.missionBindingsFile()), 'waiting', safeFileKey(mid) + '.jsonl')
  }

  function readEvents(mid) {
    if (memoryOnly) {
      return (memEvents.get(mid) || []).slice()
    }
    const file = fileFor(mid)
    const stat = fs.statSync(file, { throwIfNoEntry: false })
    if (!stat) return []
    const cached = fileCache.get(file)
    if (cached && cached.size === stat.size && cached.mtime === stat.mtimeMs) {
      return cached.rows.slice()
    }
    const rows = []
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      if (!line) continue
      try {
        rows.push(JSON.parse(line))
      } catch {
        // 损坏的尾部追加行直接跳过，不破坏已有记录
      }
    }
    if (fileCache.size >= MAX_CACHE_ENTRIES) {
      fileCache.delete(fileCache.keys().next().value)
    }
    fileCache.set(file, { rows, size: stat.size, mtime: stat.mtimeMs })
    return rows.slice()
  }

  // Retain current state (including tombstones) and a recent replay window.
  function compact(rows) {
    const tail = rows.slice(-MAX_EVENTS_PER_FILE / 2)
    const prefix = rows.slice(0, -tail.length)
    const state = reduceWaitingTimeline(prefix)
    const keys = prefix.flatMap(row => row.type === 'waiting_checkpoint' ? row.keys : [makeDedupeKey(row)])
    return [{
      type: 'waiting_checkpoint', items: state.items, keys: keys.slice(-MAX_EVENTS_PER_FILE),
      lastReconciledAt: state.lastReconciledAt, late: state.recentLateEvents.reverse(),
    }, ...tail]
  }

  function replaceJournal(file, rows) {
    const tmp = file + '.' + randomUUID() + '.tmp'
    try {
      fs.writeFileSync(tmp, rows.map(row => JSON.stringify(row)).join('\n') + '\n', { flag: 'wx', flush: true })
      fs.renameSync(tmp, file)
    } finally {
      fs.rmSync(tmp, { force: true })
    }
  }

  function appendEvent(mid, rawEvent) {
    const clean = sanitizeEventPayload(rawEvent)
    const record = {
      ...clean,
      eventId: sanitizeField(clean.eventId || randomUUID(), 128),
      at: Number.isFinite(Number(clean.at)) && Number(clean.at) > 0 ? Number(clean.at) : Date.now(),
      processEpoch: sanitizeField(clean.processEpoch || processEpoch, 80),
    }

    const file = memoryOnly ? null : fileFor(mid)
    const execWrite = () => {
      let existing = readEvents(mid)
      const dk = makeDedupeKey(record)
      const hasKnownKey = existing.some(r => {
        if (r.type === 'waiting_checkpoint') {
          if (r.keys.includes(dk)) return true
          const cpItem = Array.isArray(r.items) ? r.items.find(it => it && it.delegationId === record.delegationId) : null
          return Boolean(cpItem && Array.isArray(cpItem.deliveryKeys) && cpItem.deliveryKeys.includes(dk))
        }
        return makeDedupeKey(r) === dk
      })
      if (hasKnownKey) {
        return { ok: true, duplicate: true, event: record }
      }
      if (record.type === 'worker_delivered') {
        const item = reduceWaitingTimeline(existing).items.find(it => it.delegationId === record.delegationId)
        if (item) {
          const recAttempt = toPosInt(record.attempt, 1)
          const recVer = toNonNegInt(record.artifactVersion, 0)
          const fp = makeDeliveryFingerprint(recAttempt, recVer, record.digest || sanitizeField(record.summary || '执行者已提交交付', 220))
          if (Array.isArray(item.deliveryKeys) && item.deliveryKeys.includes(dk)) {
            return { ok: true, duplicate: true, event: record }
          }
          if (recVer > 0 && item.nodes.worker_delivered.attempt === recAttempt && item.nodes.worker_delivered.artifactVersion === recVer) {
            return { ok: true, duplicate: true, event: record }
          }
          if (!recVer && item.terminalState === 'accepted' && recAttempt <= item.latestAttempt) {
            if (Array.isArray(item.deliveryFingerprints) && item.deliveryFingerprints.includes(fp)) {
              return { ok: true, duplicate: true, event: record }
            }
            return { ok: false, reason: 'explicit_version_required_after_accept' }
          }
        }
      }
      if (record.type === 'decision_recorded') {
        const item = reduceWaitingTimeline(existing).items.find(it => it.delegationId === record.delegationId)
        if (!validDecision(item, record)) return { ok: false, reason: 'invalid_or_stale_decision' }
      }
      if (existing.length >= MAX_EVENTS_PER_FILE) {
        existing = compact(existing)
        if (!memoryOnly) replaceJournal(file, existing)
      }
      if (memoryOnly) {
        memEvents.set(mid, [...existing, record])
        return { ok: true, duplicate: false, event: record }
      }
      fs.mkdirSync(path.dirname(file), { recursive: true })
      const fd = fs.openSync(file, 'a+')
      try {
        const size = fs.fstatSync(fd).size
        const last = Buffer.alloc(1)
        if (size) fs.readSync(fd, last, 0, 1, size - 1)
        fs.writeFileSync(fd, (size && last[0] !== 10 ? '\n' : '') + JSON.stringify(record) + '\n')
        fs.fsyncSync(fd)
      } finally {
        fs.closeSync(fd)
      }
      const stat = fs.statSync(file)
      existing.push(record)
      if (fileCache.size >= MAX_CACHE_ENTRIES) {
        fileCache.delete(fileCache.keys().next().value)
      }
      fileCache.set(file, { rows: existing, size: stat.size, mtime: stat.mtimeMs })
      return { ok: true, duplicate: false, event: record }
    }

    if (!memoryOnly && typeof deps.withBoardLock === 'function') {
      return deps.withBoardLock(file, execWrite)
    }
    return execWrite()
  }

  function recordEvent(rootSession, event) {
    const b = resolveBinding(rootSession)
    if (!b) return { ok: false, ignored: true, reason: 'session_inactive' }
    if (!event || typeof event !== 'object' || event.type === 'waiting_checkpoint') return { ok: false, ignored: true, reason: 'invalid_event' }
    const delegationId = sanitizeField(event.delegationId || event.taskId || '', 128)
    if (!delegationId) return { ok: false, ignored: true, reason: 'missing_delegation_id' }
    return appendEvent(b.mid, { ...event, rootSession: b.sid, delegationId })
  }

  function recordDelegationStarted(rootSession, params = {}) {
    return recordEvent(rootSession, {
      type: 'delegation_started',
      delegationId: params.delegationId || params.taskId,
      attempt: params.attempt || 1,
      artifactVersion: params.artifactVersion || 0,
      eventId: params.eventId || `start-${params.delegationId || params.taskId}-a${toPosInt(params.attempt, 1)}`,
      title: params.title,
      owner: params.owner,
      childSessionId: params.childSessionId,
      hostTaskId: params.hostTaskId || null,
      hostTaskRevision: params.hostTaskRevision ?? null,
      hostTaskStatus: params.hostTaskStatus || '',
      jobApplicable: Boolean(params.jobApplicable),
      reviewApplicable: params.reviewApplicable !== false,
      timeoutMs: params.timeoutMs,
      at: params.at,
    })
  }

  function recordJobEvent(rootSession, params = {}) {
    const job = params.job || params
    const binding = resolveBinding(rootSession)
    if (!binding) return { ok: false, ignored: true, reason: 'session_inactive' }
    // Pin the first binding per execution. Never infer a task from a title or owner name.
    const state = reduceWaitingTimeline(readEvents(binding.mid), { rootSession })
    const previous = job.jobId && state.items.find(it => (it.jobsById && it.jobsById[job.jobId]) || it.nodes.job_settled.jobId === job.jobId)
    const delegationId = previous?.delegationId || params.delegationId || job.delegationId || job.taskId || (job.jobId ? `job:${job.jobId}` : '')
    if (!delegationId) return { ok: false, ignored: true, reason: 'missing_delegation_id' }
    const eventType = params.eventType || job.eventType || 'job/progress'
    return recordEvent(rootSession, {
      type: 'job_event',
      delegationId,
      attempt: previous?.jobsById?.[job.jobId]?.attempt || previous?.nodes.job_settled.attempt || params.attempt || job.attempt ||
        state.items.find(it => it.delegationId === delegationId)?.latestAttempt || 1,
      artifactVersion: params.artifactVersion || job.artifactVersion || 0,
      eventId: params.eventId || `${eventType}:${job.jobId || ''}:${job.status || ''}:${job.exitCode ?? ''}:${job.updatedAt || ''}`,
      eventType,
      jobId: job.jobId || '',
      status: job.status || '',
      exitCode: job.exitCode !== undefined ? job.exitCode : null,
      artifactRef: job.artifactRef || job.artifactPath || '',
      title: params.title || job.label || delegationId,
      owner: params.owner || job.owner || 'monitor',
      at: params.at || job.updatedAt,
    })
  }

  function recordWorkerDelivered(rootSession, params = {}) {
    return recordEvent(rootSession, {
      type: 'worker_delivered',
      delegationId: params.delegationId || params.taskId,
      attempt: params.attempt || 1,
      artifactVersion: params.artifactVersion,
      eventId: params.eventId || 'delivery-' + crypto.createHash('sha256')
        .update(JSON.stringify([params.artifactVersion || 0, params.digest || params.summary || ''])).digest('hex'),
      digest: params.digest,
      summary: params.summary || '执行者已提交交付',
      owner: params.owner,
      title: params.title,
      childSessionId: params.childSessionId,
      hostTaskId: params.hostTaskId || null,
      hostTaskRevision: params.hostTaskRevision ?? null,
      at: params.at,
    })
  }

  function recordReviewSettled(rootSession, params = {}) {
    return recordEvent(rootSession, {
      type: 'review_settled',
      delegationId: params.delegationId || params.taskId,
      attempt: params.attempt,
      artifactVersion: params.artifactVersion,
      eventId: params.eventId || (params.consultId ? `rev-${params.consultId}` : undefined),
      consultId: params.consultId,
      verdict: params.verdict,
      evidence: params.evidence,
      proofRequest: params.proofRequest,
      reviewApplicable: params.reviewApplicable,
      at: params.at,
    })
  }

  function currentItem(rootSession, delegationId) {
    const binding = resolveBinding(rootSession)
    if (!binding) return null
    return reduceWaitingTimeline(readEvents(binding.mid), { rootSession }).items.find(it => it.delegationId === delegationId)
  }

  function deliveryTarget(rootSession, delegationId) {
    const item = currentItem(rootSession, delegationId)
    if (!item || item.terminalState || item.nodes.worker_delivered.status !== 'delivered') return null
    return { delegationId, attempt: item.latestAttempt, artifactVersion: item.latestArtifactVersion }
  }

  function recordDecision(rootSession, params = {}) {
    return recordEvent(rootSession, {
      type: 'decision_recorded',
      delegationId: params.delegationId || params.taskId,
      attempt: params.attempt,
      artifactVersion: params.artifactVersion,
      eventId: params.eventId,
      decision: params.decision,
      decidedBy: params.decidedBy || 'user',
      reason: params.reason || '',
      at: params.at,
    })
  }

  function recordDelegationCancelled(rootSession, params = {}) {
    return recordEvent(rootSession, {
      type: params.stopped ? 'delegation_stopped' : 'delegation_cancelled',
      delegationId: params.delegationId || params.taskId,
      attempt: params.attempt || 1,
      eventId: params.eventId,
      reason: params.reason || (params.stopped ? '已停止' : '已取消'),
      at: params.at,
    })
  }

  function recordSessionStopped(rootSession, reason = 'emergency_stop') {
    const b = resolveBinding(rootSession)
    if (!b) return { ok: false, ignored: true, reason: 'session_inactive' }
    const rows = readEvents(b.mid)
    const state = reduceWaitingTimeline(rows, { rootSession: b.sid })
    let stoppedCount = 0
    for (const item of state.items) {
      if (TERMINAL_STATES.has(item.overallStatus)) continue
      recordDelegationCancelled(b.sid, {
        delegationId: item.delegationId,
        attempt: item.latestAttempt,
        stopped: true,
        reason,
      })
      stoppedCount += 1
    }
    return { ok: true, stoppedCount }
  }

  function reconcile(rootSession, liveSnapshot = {}) {
    const b = resolveBinding(rootSession)
    if (!b) return { ok: false, ignored: true, reason: 'session_inactive' }
    const now = Number.isFinite(Number(liveSnapshot.now)) ? Number(liveSnapshot.now) : Date.now()
    const restarted = Boolean(liveSnapshot.restarted)
    const liveJobs = Array.isArray(liveSnapshot.hostJobs) ? liveSnapshot.hostJobs : []
    const liveSubs = Array.isArray(liveSnapshot.subagents) ? liveSnapshot.subagents : []
    const liveTeamTasks = Array.isArray(liveSnapshot.hostTeamTasks) ? liveSnapshot.hostTeamTasks : []

    const activeJobIds = new Set(liveJobs.filter(j => j && ['running', 'stopping'].includes(j.status)).map(j => String(j.jobId)))
    const activeSubExactIds = new Set()
    const activeSubNames = new Set()
    for (const s of liveSubs) {
      if (!s || !['running', 'active', 'working'].includes(String(s.status || '').toLowerCase())) continue
      if (s.id) activeSubExactIds.add(String(s.id))
      if (s.sessionId) activeSubExactIds.add(String(s.sessionId))
      if (s.name) activeSubNames.add(String(s.name))
    }
    const teamTaskById = new Map()
    for (const t of liveTeamTasks) {
      if (t && t.id) teamTaskById.set(String(t.id), t)
    }

    const rows = readEvents(b.mid)
    const state = reduceWaitingTimeline(rows, { rootSession: b.sid, now })
    const markedUnknown = []
    const confirmed = []
    const autoArchived = []

    for (const item of state.items) {
      if (TERMINAL_STATES.has(item.overallStatus)) continue
      const jobLive = Boolean(
        (item.jobsById && Object.values(item.jobsById).some(j => j && j.jobId && activeJobIds.has(String(j.jobId))))
        || (item.nodes.job_settled.jobId && activeJobIds.has(String(item.nodes.job_settled.jobId)))
      )
      if (isEphemeralShellDelegation(item) && !jobLive) {
        autoArchived.push(item.delegationId)
        recordDelegationCancelled(b.sid, {
          delegationId: item.delegationId,
          attempt: item.latestAttempt,
          reason: '瞬态命令作业已结束，自动归档',
          at: now,
        })
        continue
      }
      // 严禁同名不同 ID 误恢复 unknown；无 childSessionId 时亦不得凭名字猜测恢复 unknown
      const subLive = item.childSessionId
        ? activeSubExactIds.has(String(item.childSessionId))
        : (!item.unknownFlag && Boolean(item.owner && (activeSubExactIds.has(String(item.owner)) || activeSubNames.has(String(item.owner)))))
      const teamTask = item.hostTaskId ? teamTaskById.get(item.hostTaskId) : null
      const epochChanged = Boolean(item.processEpoch && item.processEpoch !== processEpoch)
      const needReconcile = restarted || epochChanged

      if (teamTask && teamTask.status && teamTask.status !== item.hostTaskStatus) {
        recordEvent(b.sid, {
          type: 'reconcile_confirmed',
          delegationId: item.delegationId,
          attempt: item.latestAttempt,
          hostTaskId: item.hostTaskId,
          hostTaskStatus: teamTask.status,
          clearUnknown: false,
          at: now,
        })
      }

      if (jobLive || subLive) {
        confirmed.push(item.delegationId)
        if (!epochChanged && !item.unknownFlag && item.lastReconciledAt) continue
        recordEvent(b.sid, {
          type: 'reconcile_confirmed',
          delegationId: item.delegationId,
          attempt: item.latestAttempt,
          clearUnknown: true,
          at: now,
        })
      } else if (needReconcile && item.nodes.worker_delivered.status === 'pending' && !item.unknownFlag) {
        markedUnknown.push(item.delegationId)
        recordEvent(b.sid, {
          type: 'reconcile_mark_unknown',
          delegationId: item.delegationId,
          attempt: item.latestAttempt,
          reason: '进程重启/断线后未在实时作业或子代理列表中确认终态，已显式标为 unknown',
          at: now,
        })
      } else if (item.nodes.job_settled.applicable && JOB_RUNNING_STATUSES.has(item.nodes.job_settled.status) && !jobLive && needReconcile && !item.unknownFlag) {
        markedUnknown.push(item.delegationId)
        recordEvent(b.sid, {
          type: 'reconcile_mark_unknown',
          delegationId: item.delegationId,
          attempt: item.latestAttempt,
          reason: '后台作业失联且无终态回执，已显式标为 unknown',
          at: now,
        })
      }
    }

    return { ok: true, markedUnknown, confirmed, autoArchived, reconciledAt: now }
  }

  function dismissItems(rootSession, { scope = 'unknown', delegationId = '', reason = '用户手动清理' } = {}) {
    const b = resolveBinding(rootSession)
    if (!b) return { ok: false, ignored: true, reason: 'session_inactive', dismissed: 0, ids: [] }
    const rows = readEvents(b.mid)
    const state = reduceWaitingTimeline(rows, { rootSession: b.sid })
    const now = Date.now()
    const cleanScope = String(scope || '').trim().toLowerCase()
    const cleanId = String(delegationId || '').trim()
    const ids = []
    for (const item of state.items) {
      if (TERMINAL_STATES.has(item.overallStatus)) continue
      const match = cleanId
        ? item.delegationId === cleanId
        : (cleanScope === 'all'
            ? true
            : (cleanScope === 'ephemeral'
                ? isEphemeralShellDelegation(item)
                : item.overallStatus === 'unknown'))
      if (!match) continue
      recordDelegationCancelled(b.sid, {
        delegationId: item.delegationId,
        attempt: item.latestAttempt,
        reason: sanitizeField(reason || '用户手动清理', 140),
        at: now,
      })
      ids.push(item.delegationId)
    }
    return { ok: true, dismissed: ids.length, ids }
  }

  function evaluateReminders(rootSession, opts = {}) {
    const b = resolveBinding(rootSession)
    if (!b) return []
    const cfg = opts.config || {}
    const stopped = Boolean(opts.stopped || cfg.stopped || cfg.paceMode === 'stopped')
    const presenceDnd = Boolean(opts.presenceDnd || (cfg.extensions && cfg.extensions.presenceDnd))
    const reminderEnabled = cfg.waitingReminderEnabled === true
    if (stopped || presenceDnd || !reminderEnabled) return []

    const now = Number.isFinite(Number(opts.now)) ? Number(opts.now) : Date.now()
    const mutedIds = new Set(Array.isArray(opts.mutedIds) ? opts.mutedIds.map(String) : [])
    const timeoutMs = Number.isFinite(Number(cfg.waitingTimeoutMin))
      ? toTimeoutMs(Number(cfg.waitingTimeoutMin) * 60_000)
      : toTimeoutMs(opts.defaultTimeoutMs)

    const rows = readEvents(b.mid)
    const state = reduceWaitingTimeline(rows, { rootSession: b.sid, now, defaultTimeoutMs: timeoutMs })
    const out = []

    for (const item of state.items) {
      if (!item.singleWakeupOwner || !item.isTimedOut) continue
      if (item.muted || mutedIds.has(item.delegationId)) continue
      const rKey = `${b.mid}|${item.delegationId}|${item.latestAttempt}|${item.singleWakeupOwner}`
      const lastSentAt = reminderCooldown.get(rKey) || 0
      if (lastSentAt && (now - lastSentAt) < REMINDER_COOLDOWN_MS) continue
      if (item.remindedKeys.includes(rKey) && !opts.allowAfterCooldown) continue
      reminderCooldown.set(rKey, now)
      if (reminderCooldown.size > 256) {
        reminderCooldown.delete(reminderCooldown.keys().next().value)
      }
      recordEvent(b.sid, {
        type: 'reminder_emitted',
        delegationId: item.delegationId,
        attempt: item.latestAttempt,
        reminderKey: rKey,
        at: now,
      })
      out.push({
        delegationId: item.delegationId,
        title: item.title,
        owner: item.owner,
        singleWakeupOwner: item.singleWakeupOwner,
        waitingReason: item.waitingReason,
        nextStep: item.nextStep,
        elapsedMs: item.elapsedMs,
        timeoutMs: item.timeoutMs,
      })
    }
    return out
  }

  function hasActiveExternalWait(rootSession) {
    const b = resolveBinding(rootSession)
    if (!b) return false
    try {
      const rows = readEvents(b.mid)
      if (!rows.length) return false
      const state = reduceWaitingTimeline(rows, { rootSession: b.sid })
      return state.items.some(it =>
        ['waiting', 'blocked'].includes(it.overallStatus)
        && ['monitor', 'subagent', 'advisor', 'host_team'].includes(it.singleWakeupOwner)
      )
    } catch {
      return false
    }
  }

  function getViewSummary(rootSession, opts = {}) {
    const b = resolveBinding(rootSession)
    if (!b) return null
    const now = Number.isFinite(Number(opts.now)) ? Number(opts.now) : Date.now()
    const cfg = opts.config || {}
    const defaultTimeoutMs = Number.isFinite(Number(cfg.waitingTimeoutMin))
      ? toTimeoutMs(Number(cfg.waitingTimeoutMin) * 60_000)
      : DEFAULT_WAITING_TIMEOUT_MS

    const rows = readEvents(b.mid)
    if (!rows.length && !opts.includeEmpty) return null

    // 进程重启后首次访问时先轻量对账；若此前标为 unknown 但同 ID 实时存活证据已上线，则自动对账恢复
    let reduced = reduceWaitingTimeline(rows, { rootSession: b.sid, now, defaultTimeoutMs })
    const liveJobs = Array.isArray(opts.hostJobs) ? opts.hostJobs : []
    const liveSubs = Array.isArray(opts.subagents) ? opts.subagents : []
    const activeJobIds = new Set(liveJobs.filter(j => j && ['running', 'stopping'].includes(j.status)).map(j => String(j.jobId)))
    const activeSubExactIds = new Set()
    for (const s of liveSubs) {
      if (!s || !['running', 'active', 'working'].includes(String(s.status || '').toLowerCase())) continue
      if (s.id) activeSubExactIds.add(String(s.id))
      if (s.sessionId) activeSubExactIds.add(String(s.sessionId))
    }
    const needRestartReconcile = reduced.items.some(it => !it.terminalState &&
      !it.unknownFlag && it.processEpoch !== processEpoch &&
      (it.nodes.worker_delivered.status === 'pending' || JOB_RUNNING_STATUSES.has(it.nodes.job_settled.status)))
    const hasStaleEphemeralShell = reduced.items.some(it => !it.terminalState &&
      isEphemeralShellDelegation(it) &&
      !hasExactLiveEvidence(it, activeJobIds, activeSubExactIds) &&
      (!JOB_RUNNING_STATUSES.has(it.nodes?.job_settled?.status) || it.unknownFlag || it.processEpoch !== processEpoch))
    const canRecoverUnknown = reduced.items.some(it => !it.terminalState &&
      it.unknownFlag && hasExactLiveEvidence(it, activeJobIds, activeSubExactIds))
    if (opts.autoReconcile !== false && (needRestartReconcile || hasStaleEphemeralShell || canRecoverUnknown)) {
      reconcile(b.sid, {
        now,
        hostJobs: liveJobs,
        subagents: liveSubs,
        hostTeamTasks: (opts.hostTeamSummary && opts.hostTeamSummary.teamTasks) || [],
      })
      reduced = reduceWaitingTimeline(readEvents(b.mid), { rootSession: b.sid, now, defaultTimeoutMs })
    }
    const reminders = evaluateReminders(b.sid, {
      now,
      config: cfg,
      stopped: opts.stopped,
      presenceDnd: opts.presenceDnd,
      defaultTimeoutMs,
    })
    const stopped = Boolean(opts.stopped || cfg.stopped || cfg.paceMode === 'stopped')
    const presenceDnd = Boolean(opts.presenceDnd || (cfg.extensions && cfg.extensions.presenceDnd))

    return {
      available: true,
      counts: reduced.counts,
      items: reduced.items.slice(0, MAX_ITEMS_RETURNED),
      reminders,
      reminderEnabled: cfg.waitingReminderEnabled === true,
      silenced: stopped || presenceDnd,
      silencedReason: stopped ? 'stopped' : (presenceDnd ? 'dnd' : ''),
      timeoutMin: Math.round(defaultTimeoutMs / 60_000),
      recentLateEvents: reduced.recentLateEvents,
      lastReconciledAt: reduced.lastReconciledAt,
      stats: reduced.stats,
    }
  }

  return {
    processEpoch,
    deliveryTarget,
    recordEvent,
    recordDelegationStarted,
    recordJobEvent,
    recordWorkerDelivered,
    recordReviewSettled,
    recordDecision,
    recordDelegationCancelled,
    recordSessionStopped,
    reconcile,
    dismissItems,
    evaluateReminders,
    hasActiveExternalWait,
    getViewSummary,
  }
}
