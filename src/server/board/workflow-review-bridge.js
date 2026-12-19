/**
 * workflow-review-bridge.js — DSH 原生 Workflow / 评审团队有机融合与收敛门禁（W-1）
 *
 * 【核心职责】
 *   1. 将宿主原生 Workflow / 评审团队的结论与打分规范化为结构化只读外部证据（含密钥脱敏）；
 *   2. 依据评审收敛策略 (`requirementsMinRounds / codeMaxRounds / requiredReviewers`)
 *      计算门禁结论（`passed | changes_requested | blocked | pending`），
 *      严禁把外部评审评论伪装成命令测试通过；
 *   3. 为 `advisor-consult.js` 的 `before_done` 终检生成结构化外部评审证据块。
 *
 * 【边界约定】
 *   - 仅单向依赖 `../extensions/portability-redactor.js`，零 `child_process`，零 `export let`。
 */

import { redactSecretString } from '../extensions/portability-redactor.js'

export const DEFAULT_REVIEW_CONVERGENCE_POLICY = Object.freeze({
  requirementsMinRounds: 1,
  requirementsMaxRounds: 3,
  codeMaxRounds: 3,
  maxRepairAttempts: 3,
  requiredReviewers: [],
})

const VALID_VERDICTS = new Set(['approved', 'changes_requested', 'blocked', 'comment'])

function clampClean(text, maxLen = 400) {
  const s = redactSecretString(String(text || '').replace(/\s+/g, ' ').trim())
  if (!s) return ''
  return s.length > maxLen ? s.slice(0, maxLen) : s
}

function normalizeVerdict(raw) {
  const v = String(raw || '').trim().toLowerCase()
  if (VALID_VERDICTS.has(v)) return v
  if (v === 'pass' || v === 'passed' || v === 'lgtm' || v === 'accept' || v === 'accepted') return 'approved'
  if (v === 'reject' || v === 'rejected' || v === 'fail' || v === 'failed' || v === 'deny') return 'blocked'
  if (v === 'revise' || v === 'rework' || v === 'request_changes' || v === 'needs_changes') return 'changes_requested'
  return ''
}

export function normalizeWorkflowReviewEvidence(raw) {
  if (!raw || typeof raw !== 'object') return null
  const src = (raw.review && typeof raw.review === 'object') ? raw.review : raw
  const reviewer = clampClean(src.reviewer || src.author || src.agent || src.role || '', 64)
  const verdict = normalizeVerdict(src.verdict || src.decision || src.status || '')
  if (!reviewer || !verdict) return null

  const rawRound = Number(src.round)
  const round = Number.isFinite(rawRound) && rawRound >= 1 ? Math.round(rawRound) : 1
  const rawScore = src.score !== undefined && src.score !== null && src.score !== '' ? Number(src.score) : null
  const score = (rawScore !== null && Number.isFinite(rawScore))
    ? Math.max(0, Math.min(100, Math.round(rawScore * 10) / 10))
    : null
  const blockingRaw = Array.isArray(src.blockingIssues)
    ? src.blockingIssues
    : (Array.isArray(src.issues) ? src.issues : [])
  const blockingIssues = blockingRaw
    .map(item => clampClean(typeof item === 'string' ? item : (item && (item.summary || item.message || item.title)) || '', 200))
    .filter(Boolean)
    .slice(0, 12)

  return {
    reviewId: clampClean(src.reviewId || src.id || '', 80) || `wrev-${Date.now().toString(36)}`,
    workflowId: clampClean(src.workflowId || raw.workflowId || '', 80),
    runId: clampClean(src.runId || raw.runId || src.executionId || raw.executionId || '', 80),
    reviewer,
    stage: clampClean(src.stage || 'code', 32) || 'code',
    verdict,
    score,
    round,
    summary: clampClean(src.summary || src.comment || src.reason || '', 400),
    blockingIssues,
    at: Number(src.at) > 0 ? Math.round(Number(src.at)) : Date.now(),
  }
}

function verdictSeverity(verdict) {
  if (verdict === 'blocked') return 3
  if (verdict === 'changes_requested') return 2
  if (verdict === 'approved') return 1
  return 0
}

export function evaluateWorkflowGate(reviews = [], policy = DEFAULT_REVIEW_CONVERGENCE_POLICY) {
  const rawList = (Array.isArray(reviews) ? reviews : []).filter(Boolean)
  const effPolicy = {
    ...DEFAULT_REVIEW_CONVERGENCE_POLICY,
    ...(policy && typeof policy === 'object' ? policy : {}),
  }
  const required = Array.isArray(effPolicy.requiredReviewers)
    ? [...new Set(effPolicy.requiredReviewers.map(r => String(r || '').trim().toLowerCase()).filter(Boolean))]
    : []
  const limitCandidates = [
    effPolicy.codeMaxRounds,
    effPolicy.reviewLimits && effPolicy.reviewLimits.codeMaxRounds,
  ].map(Number).filter(n => Number.isFinite(n) && n >= 1).map(n => Math.round(n))
  const codeMaxRounds = limitCandidates.length
    ? Math.min(...limitCandidates)
    : DEFAULT_REVIEW_CONVERGENCE_POLICY.codeMaxRounds

  // Isolate the latest runId per workflow+stage so stale failed runs cannot mix with fresh runs
  const latestRunByWfStage = new Map()
  rawList.forEach((item, idx) => {
    const rid = String(item.runId || '').trim()
    if (!rid) return
    const wfKey = JSON.stringify([item.workflowId || '', item.stage || 'code'])
    const itemAt = Number(item.at) || 0
    const prev = latestRunByWfStage.get(wfKey)
    if (!prev || itemAt > prev.maxAt || (itemAt === prev.maxAt && idx >= prev.lastIdx)) {
      latestRunByWfStage.set(wfKey, { runId: rid, maxAt: itemAt, lastIdx: idx })
    }
  })
  const list = rawList.filter((item) => {
    const wfKey = JSON.stringify([item.workflowId || '', item.stage || 'code'])
    const latestRun = latestRunByWfStage.get(wfKey)
    if (!latestRun) return true
    return String(item.runId || '').trim() === latestRun.runId
  })

  const contexts = new Set()
  const latestByReviewer = new Map()
  let maxRoundSeen = 0
  for (const item of list) {
    const name = String(item.reviewer || '').trim().toLowerCase()
    if (!name) continue
    const context = JSON.stringify([item.workflowId || '', item.stage || 'code', item.runId || ''])
    contexts.add(context)
    const revKey = JSON.stringify([context, name])
    const rNum = Number(item.round) || 1
    if (rNum > maxRoundSeen) maxRoundSeen = rNum
    const prev = latestByReviewer.get(revKey)
    const itemAt = Number(item.at) || 0
    const prevAt = prev ? (Number(prev.at) || 0) : 0
    if (
      !prev
      || rNum > (prev.round || 1)
      || (rNum === (prev.round || 1) && itemAt > prevAt)
      || (rNum === (prev.round || 1) && itemAt === prevAt && verdictSeverity(item.verdict) >= verdictSeverity(prev.verdict))
    ) {
      latestByReviewer.set(revKey, item)
    }
  }

  const latestReviews = [...latestByReviewer.values()]
  let approvedCount = 0
  let blockingCount = 0
  let changesRequestedCount = 0
  const numericScores = []

  for (const rev of latestReviews) {
    if (rev.verdict === 'approved') approvedCount += 1
    else if (rev.verdict === 'blocked') blockingCount += 1
    else if (rev.verdict === 'changes_requested') changesRequestedCount += 1
    if (typeof rev.score === 'number' && Number.isFinite(rev.score)) {
      numericScores.push(rev.score)
    }
  }

  const missingReviewers = required.filter(req => !latestReviews.some(r => r.reviewer.trim().toLowerCase() === req && r.verdict === 'approved'))
  const roundLimitTripped = maxRoundSeen > codeMaxRounds
  const avgScore = numericScores.length > 0
    ? Math.round((numericScores.reduce((s, n) => s + n, 0) / numericScores.length) * 10) / 10
    : null

  let status = 'pending'
  if (blockingCount > 0 || roundLimitTripped) {
    status = 'blocked'
  } else if (changesRequestedCount > 0) {
    status = 'changes_requested'
  } else if (contexts.size === 1 && latestReviews[0]?.workflowId && missingReviewers.length === 0 && approvedCount === latestReviews.length) {
    status = 'passed'
  }

  const summaryParts = [
    `评审员 ${latestReviews.length} 位`,
    `通过 ${approvedCount}`,
    ...(changesRequestedCount > 0 ? [`需修改 ${changesRequestedCount}`] : []),
    ...(blockingCount > 0 ? [`阻塞 ${blockingCount}`] : []),
    ...(avgScore !== null ? [`均分 ${avgScore}`] : []),
    ...(missingReviewers.length > 0 ? [`缺席: ${missingReviewers.join(', ')}`] : []),
    ...(roundLimitTripped ? [`已超最大评审轮数 (${maxRoundSeen}/${codeMaxRounds})`] : []),
  ]

  return {
    status,
    totalReviews: latestReviews.length,
    approvedCount,
    blockingCount: blockingCount + changesRequestedCount,
    avgScore,
    missingReviewers,
    maxRoundSeen,
    roundLimitTripped,
    summary: summaryParts.join(' · '),
  }
}

export function formatWorkflowEvidenceForAdvisor(reviews = [], gate = null) {
  const list = (Array.isArray(reviews) ? reviews : []).filter(Boolean)
  if (!list.length && (!gate || gate.totalReviews === 0)) return ''
  const evalGate = gate || evaluateWorkflowGate(list)
  const lines = [
    `📋 【外部 Workflow 评审团队结构化证据】（仅作复核参考，不可替代实跑测试；当前门禁结论: ${evalGate.status} · ${evalGate.summary}）`,
  ]
  for (const rev of list.slice(-6)) {
    const scorePart = typeof rev.score === 'number' ? ` · ${rev.score}分` : ''
    const issuePart = Array.isArray(rev.blockingIssues) && rev.blockingIssues.length
      ? ` | 阻塞项: ${rev.blockingIssues.slice(0, 3).join('; ')}`
      : ''
    lines.push(`  - [${rev.verdict}${scorePart}] ${rev.reviewer} (R${rev.round || 1}/${rev.stage || 'code'}): ${rev.summary || '无摘要'}${issuePart}`)
  }
  return lines.join('\n')
}
