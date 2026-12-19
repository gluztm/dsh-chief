/**
 * model-tier-router.js — 三级模型协同架构（Chief+Router × Worker × Advisor）纯规则与熔断模块
 *
 * 【核心职责】
 *   1. 确立控制面 Chief+Router（日常快模型）× 评判面 Advisor（强推理大模型）的分工路由；
 *   2. 确定性硬规则直通（before_done / before_plan / stuck / 红牌 / 连续卡壳 >= 2 次）；
 *   3. 向后兼容配置解析（未配 advisorModelRef 时自动回退复用 modelRef）；
 *   4. 单次事件防重复升级 & 禁止 Advisor 递归反调守卫，以及互审最大轮数硬熔断。
 *
 * 【边界约定】
 *   - 零外部依赖、零磁盘锁、零 child_process、零 export let；
 *   - 不导入任何上层编排模块，保持 DAG 无环。
 */

export const DEFAULT_MUTUAL_REVIEW_LIMITS = Object.freeze({
  codeMaxRounds: 3,
  maxRepairAttempts: 3,
  relayLimit: 6,
})

export const ADVISOR_HARD_RULE_REASONS = new Set([
  'advisor_consult',
  'advisor_final_gate',
  'lead_final_gate',
  'hazard_diagnosis',
  'multi_wall_collision',
  'strong_intervention',
])

export const ADVISOR_HARD_RULE_STAGES = new Set([
  'before_done',
  'before_plan',
  'stuck',
])

/**
 * Resolve whether an auxiliary LLM invocation belongs to the lightweight
 * `chief` (Chief+Router) tier or the heavy read-only `advisor` examiner tier.
 */
export function resolveModelTierRole({
  reasonKind = '',
  stage = '',
  forceAdvisor = false,
  routerEscalation = false,
  stuckCount = 0,
  hasRedCard = false,
} = {}) {
  const rk = String(reasonKind || '').trim().toLowerCase()
  const st = String(stage || '').trim().toLowerCase()

  if (forceAdvisor === true) {
    return { role: 'advisor', hardRule: 'force_advisor', escalated: Boolean(routerEscalation) }
  }
  if (hasRedCard === true) {
    return { role: 'advisor', hardRule: 'red_card', escalated: Boolean(routerEscalation) }
  }
  if (Number(stuckCount) >= 2) {
    return { role: 'advisor', hardRule: 'stuck_threshold', escalated: Boolean(routerEscalation) }
  }
  if (ADVISOR_HARD_RULE_REASONS.has(rk)) {
    return { role: 'advisor', hardRule: `reason:${rk}`, escalated: Boolean(routerEscalation) }
  }
  if (ADVISOR_HARD_RULE_STAGES.has(st)) {
    return { role: 'advisor', hardRule: `stage:${st}`, escalated: Boolean(routerEscalation) }
  }
  if (routerEscalation === true) {
    return { role: 'advisor', hardRule: 'router_escalation', escalated: true }
  }
  return { role: 'chief', hardRule: '', escalated: false }
}

/**
 * Resolve effective modelRef & thinkingEffort for the selected tier while
 * staying 100% backward-compatible when `advisorModelRef` is unset.
 */
export function resolveEffectiveTierModel(effCfg = {}, tierRole = 'chief') {
  const cfg = effCfg && typeof effCfg === 'object' ? effCfg : {}
  const role = tierRole === 'advisor' ? 'advisor' : 'chief'
  const baseModelRef = typeof cfg.modelRef === 'string' && cfg.modelRef.trim() !== '__none__'
    ? cfg.modelRef.trim()
    : ''
  const baseEffort = typeof cfg.thinkingEffort === 'string' && cfg.thinkingEffort.trim()
    ? cfg.thinkingEffort.trim()
    : 'auto'

  if (role === 'advisor') {
    const rawAdv = typeof cfg.advisorModelRef === 'string' ? cfg.advisorModelRef.trim() : ''
    const hasExplicitAdvisor = Boolean(rawAdv && rawAdv !== '__none__' && rawAdv !== 'follow')
    const rawAdvEffort = typeof cfg.advisorThinkingEffort === 'string' ? cfg.advisorThinkingEffort.trim() : ''
    const hasExplicitEffort = Boolean(rawAdvEffort && rawAdvEffort !== 'follow')
    return {
      tierRole: 'advisor',
      modelRef: hasExplicitAdvisor ? rawAdv : baseModelRef,
      explicitSlot: hasExplicitAdvisor,
      thinkingEffort: hasExplicitEffort ? rawAdvEffort : baseEffort,
    }
  }

  return {
    tierRole: 'chief',
    modelRef: baseModelRef,
    explicitSlot: false,
    thinkingEffort: baseEffort,
  }
}

const ESCALATION_CLAIMS_CAP = 256
const escalationClaims = new Map()

/**
 * Prevent recursive Advisor -> Router/Advisor loops and enforce at most
 * 1 Router -> Advisor escalation per event key within TTL.
 */
export function claimAdvisorEscalation(eventKey, { fromRole = 'chief', ttlMs = 120_000, requireEventKey = false } = {}) {
  const role = String(fromRole || 'chief').trim().toLowerCase()
  if (role === 'advisor') {
    return {
      allowed: false,
      code: 'ADVISOR_RECURSION_FORBIDDEN',
      reason: '考官顾问（Advisor）严禁反向派单或递归升级自身',
    }
  }
  const key = String(eventKey || '').trim()
  if (!key) {
    if (requireEventKey) {
      return {
        allowed: false,
        code: 'MISSING_EVENT_KEY',
        reason: '升级至考官顾问必须提供 escalationEventKey',
      }
    }
    return { allowed: true, code: 'NO_EVENT_KEY' }
  }
  const now = Date.now()
  const safeTtl = Math.max(1000, Number(ttlMs) || 120_000)
  for (const [k, exp] of escalationClaims) {
    if (exp <= now) escalationClaims.delete(k)
  }
  const prevExp = escalationClaims.get(key) || 0
  if (prevExp > now) {
    return {
      allowed: false,
      code: 'ESCALATION_ONCE_PER_EVENT',
      reason: '单次事件最多仅允许 1 次 Router -> Advisor 升级',
    }
  }
  escalationClaims.set(key, now + safeTtl)
  while (escalationClaims.size > ESCALATION_CLAIMS_CAP) {
    const oldest = escalationClaims.keys().next().value
    if (oldest === undefined) break
    escalationClaims.delete(oldest)
  }
  return { allowed: true, code: 'CLAIMED' }
}

export function resetAdvisorEscalationGuard(eventKey = '') {
  const key = String(eventKey || '').trim()
  if (!key) {
    escalationClaims.clear()
    return
  }
  escalationClaims.delete(key)
}

const MUTUAL_REVIEW_TRACKER_CAP = 128
const mutualReviewRounds = new Map()

/**
 * Hard circuit-breaker for multi-agent mutual review / repair / relay loops.
 * When exceeded, the workflow must escalate to human decision instead of spinning.
 */
export function trackMutualReviewRound(reviewKey, { kind = 'code', limits = DEFAULT_MUTUAL_REVIEW_LIMITS } = {}) {
  const key = String(reviewKey || '').trim()
  if (!key) {
    return { allowed: true, tripped: false, round: 0, limit: 0 }
  }
  const safeLimits = { ...DEFAULT_MUTUAL_REVIEW_LIMITS, ...(limits && typeof limits === 'object' ? limits : {}) }
  const limitKey = kind === 'repair'
    ? 'maxRepairAttempts'
    : (kind === 'relay' ? 'relayLimit' : 'codeMaxRounds')
  const rawLimit = Number(safeLimits[limitKey])
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.round(rawLimit) : DEFAULT_MUTUAL_REVIEW_LIMITS[limitKey]
  const mapKey = `${kind}:${key}`
  const nextRound = (mutualReviewRounds.get(mapKey) || 0) + 1
  if (mutualReviewRounds.has(mapKey)) mutualReviewRounds.delete(mapKey)
  mutualReviewRounds.set(mapKey, nextRound)
  while (mutualReviewRounds.size > MUTUAL_REVIEW_TRACKER_CAP) {
    const oldest = mutualReviewRounds.keys().next().value
    if (oldest === undefined) break
    mutualReviewRounds.delete(oldest)
  }
  if (nextRound > limit) {
    return {
      allowed: false,
      tripped: true,
      kind,
      round: nextRound,
      limit,
      reason: 'mutual_review_round_limit',
    }
  }
  return {
    allowed: true,
    tripped: false,
    kind,
    round: nextRound,
    limit,
  }
}

export function resetMutualReviewRound(reviewKey = '') {
  const key = String(reviewKey || '').trim()
  if (!key) {
    mutualReviewRounds.clear()
    return
  }
  for (const mapKey of [...mutualReviewRounds.keys()]) {
    if (mapKey === key || mapKey.endsWith(`:${key}`)) {
      mutualReviewRounds.delete(mapKey)
    }
  }
}
