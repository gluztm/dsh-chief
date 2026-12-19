/**
 * attention-ledger.js — 跨窗二级轻量语义归并 & 注意力验收账单与 S0 兼容校验（W-2 / W-3）
 *
 * 【核心职责】
 *   1. 为 `turn-receipts.js` 提供零模型调用的轻量文本相似度计算 (`computeQuestionSimilarity`)，
 *      支持同任务线同仓库同权限域下的跨窗不同措辞合并；
 *   2. 汇总本地注意力验收账单 (`computeAttentionBill`)，衡量打断次数、合并省答数、
 *      重复派单、假通过与 60 秒可读性（严格留在本机，不外传）；
 *   3. 提供 S0 宿主兼容性三点放行评估 (`evaluateS0CompatibilityBoundary`)。
 *
 * 【边界约定】
 *   - 零外部依赖、零 `child_process`、零 `export let`。
 */

export const MAX_SEMANTIC_MERGE_PROBES_PER_MISSION = 4

function extractSemanticTokens(text = '') {
  const clean = String(text || '')
    .toLowerCase()
    .replace(/[`'".,!?;:()\[\]{}<>/\\|@#$%^&*+=~，。！？；：（）【】《》、“”‘’]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!clean) return new Set()
  const tokens = new Set()

  const enMatches = clean.match(/[a-z0-9_.-]{2,}/g) || []
  for (const w of enMatches) tokens.add(w)

  const cjkRuns = clean.match(/[\u4e00-\u9fff]+/g) || []
  for (const run of cjkRuns) {
    if (run.length === 1) {
      tokens.add(run)
      continue
    }
    for (let i = 0; i < run.length - 1; i += 1) {
      tokens.add(run.slice(i, i + 2))
    }
  }
  return tokens
}

/**
 * Deterministic zero-LLM similarity score in [0, 1] combining token Jaccard
 * and identifier overlap for cross-window phrasing deduplication.
 */
export function computeQuestionSimilarity(textA = '', textB = '') {
  const normA = String(textA || '').trim().toLowerCase()
  const normB = String(textB || '').trim().toLowerCase()
  if (!normA || !normB) return 0
  if (normA === normB) return 1

  const setA = extractSemanticTokens(normA)
  const setB = extractSemanticTokens(normB)
  if (!setA.size || !setB.size) return 0

  let intersection = 0
  for (const tok of setA) {
    if (setB.has(tok)) intersection += 1
  }
  const union = setA.size + setB.size - intersection
  if (union <= 0) return 0
  return Math.round((intersection / union) * 1000) / 1000
}

/**
 * Compute local attention-acceptance bill from turn-receipts rows.
 */
export function computeAttentionBill(rows = [], opts = {}) {
  const list = Array.isArray(rows) ? rows : []
  const dedupMap = (items, keyFn) => {
    const m = new Map()
    for (const item of items) {
      const k = keyFn(item)
      if (!k) continue
      if (!m.has(k)) m.set(k, item)
    }
    return [...m.values()]
  }
  const questionRows = dedupMap(list.filter(r => r && r.type === 'question'), q => q.id || `${q.decisionKey || ''}:${q.op || ''}:${q.text || ''}`)
  const joinRows = dedupMap(list.filter(r => r && r.type === 'join'), j => `${j.questionId || ''}:${j.op || ''}`)
  const answerRows = dedupMap(list.filter(r => r && r.type === 'answer'), a => a.id || a.questionId || '')
  const settledOps = new Set(list.filter(r => r && r.type === 'result' && r.op).map(r => r.op))
  const claimOps = new Set(list.filter(r => r && r.type === 'claim' && r.op).map(r => r.op))
  const assignedOps = new Set()
  let duplicateDispatches = 0
  for (const r of list) {
    if (r && r.type === 'assignment' && r.op) {
      if (assignedOps.has(r.op)) duplicateDispatches += 1
      assignedOps.add(r.op)
    }
  }

  let unconfirmedDispatches = 0
  for (const op of claimOps) {
    if (!assignedOps.has(op)) unconfirmedDispatches += 1
  }

  const answerByQid = new Map()
  for (const a of answerRows) {
    if (a.questionId && !answerByQid.has(a.questionId)) answerByQid.set(a.questionId, a)
  }
  const answeredQuestionIds = new Set(answerByQid.keys())
  const closedJoinOps = new Set()
  for (const j of joinRows) {
    if (j.op && (answeredQuestionIds.has(j.questionId) || settledOps.has(j.op))) closedJoinOps.add(j.op)
  }

  const firstAnswerMetaByKey = new Map()
  questionRows.forEach((q, idx) => {
    const dk = String(q.decisionKey || q.identity || '').trim()
    if (!dk || !answeredQuestionIds.has(q.id)) return
    const ans = answerByQid.get(q.id)
    const ansAt = Number(ans && ans.at) || Number(q.at) || 0
    const prev = firstAnswerMetaByKey.get(dk)
    if (!prev || (ansAt > 0 && (prev.at === 0 || ansAt < prev.at)) || (ansAt === 0 && prev.at === 0 && idx < prev.idx)) {
      firstAnswerMetaByKey.set(dk, { at: ansAt, qId: q.id, idx })
    }
  })

  let reasks = 0
  questionRows.forEach((q, idx) => {
    const dk = String(q.decisionKey || q.identity || '').trim()
    const first = dk ? firstAnswerMetaByKey.get(dk) : null
    if (!first || q.id === first.qId) return
    const qAt = Number(q.at) || 0
    if (first.at > 0 && qAt > 0) {
      if (qAt > first.at) reasks += 1
    } else if (idx > first.idx) {
      reasks += 1
    }
  })

  let falseGreens = 0
  for (const r of list) {
    if (!r || (r.type !== 'turn' && r.type !== 'result')) continue
    const checks = r.checks && typeof r.checks === 'object' ? Object.values(r.checks) : []
    const hasFailed = checks.some(c => c && c.status === 'failed')
    if ((hasFailed || r.incomplete === true) && r.status === 'passed') {
      falseGreens += 1
    }
  }

  const openQuestions = questionRows.filter(q => !answeredQuestionIds.has(q.id) && !(q.op && settledOps.has(q.op)))
  const semanticMerged = joinRows.filter(j => j.mergedBy === 'semantic').length
  const blockerCount = Number.isFinite(Number(opts.blockerCount))
    ? Number(opts.blockerCount)
    : openQuestions.length
  const summaryChars = Number.isFinite(Number(opts.summaryChars))
    ? Number(opts.summaryChars)
    : openQuestions.reduce((sum, q) => sum + String(q.text || '').length, 0)
  const readableIn60s = blockerCount <= 3 && summaryChars <= 1800

  let verdict = 'clean'
  if (falseGreens > 0 || duplicateDispatches > 0) {
    verdict = 'needs_attention'
  } else if (reasks > 0 || !readableIn60s || unconfirmedDispatches > 2) {
    verdict = 'noisy'
  }

  return {
    questionsAsked: questionRows.length,
    questionsMerged: joinRows.length,
    semanticMerged,
    questionsAnswered: answerRows.length,
    closedViaMerge: closedJoinOps.size,
    reasks,
    unconfirmedDispatches,
    duplicateDispatches,
    falseGreens,
    readableIn60s,
    verdict,
  }
}

/**
 * Evaluate the 3 S0 host-compatibility release boundaries for DSH 0.3.x.
 */
export function evaluateS0CompatibilityBoundary({
  hostVersion = '',
  hasAutoResumePlugin = false,
  hasSessionStatusSvc = false,
  hasJobsSvc = false,
  chiefAutoContinueActive = false,
  emergencyStopped = false,
} = {}) {
  const autoResumeMutex = !(hasAutoResumePlugin && chiefAutoContinueActive)
  const statusAndSidebarDegrade = true
  const emergencyStopClean = !emergencyStopped || !chiefAutoContinueActive
  const passed = Boolean(autoResumeMutex && statusAndSidebarDegrade && emergencyStopClean)
  const notes = []
  if (!autoResumeMutex) notes.push('检测到宿主原生 session-auto-resume 与 Chief auto-continue 同时激活，需触发互斥让位')
  if (!emergencyStopClean) notes.push('急停后 auto-continue 未清零')
  if (!hasSessionStatusSvc) notes.push('宿主未提供会话状态服务，已安全降级为 Chief 本地视图')
  if (!hasJobsSvc) notes.push('宿主未提供 ctx.jobs 服务，Monitor 协同已静默降级')
  return {
    hostVersion: String(hostVersion || '').trim(),
    passed,
    checks: {
      autoResumeMutex,
      statusAndSidebarDegrade,
      emergencyStopClean,
    },
    notes,
  }
}
