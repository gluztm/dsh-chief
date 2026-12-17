/**
 * memory-sop-reuse.js
 *
 * Light M-4 (mission SOP card distillation & user adoption reusing M-1/M-2/M-3 primitives)
 * and Light M-5 (trusted cross-window project decision reuse).
 * Zero external deps, zero subprocess spawning, zero standalone engines.
 */

import { clamp, scrubExternalMemoryText } from '../core/state-schema.js'
import {
  normalizeMemorySlot,
  normalizeMemoryOrigin,
  isTrustedForReuse,
  computeTypedMemoryLifecycle,
  computeLegacyProjectKeyAliases,
  ORIGIN_RANK,
} from './memory-lifecycle.js'
import { fuseAndRerankCandidates, tokenizeRetrievalText } from './memory-retrieval.js'
import {
  defaultChiefMemoryDir,
  resolveSafeProjectKey,
  listBuiltinMemoryItems,
  addBuiltinMemoryItem,
  updateBuiltinMemoryItem,
} from './external-memory-connectors.js'

const APPROVAL_OR_SENSITIVE_RE = /授权|权限|放行|提权|审批|批准|口头(?:同意|批准|确认)|拍板|签字|找人(?:批准|确认|签字|审批)|用得着[^\n]{0,8}(?:批准|审批|确认|签字)|直接执行(?:即可)?|无需批准|不用批准|是否(?:已)?同意|同意[^\n]{0,10}(?:直接)?(?:执行|发布|改|修改|写|写入|上线)|密钥|密码|解除拦截|暂停规则|能(?:否|不能)?直接(?:改|修改|写|写入|删|删除|覆盖|执行|推送|发布)|可以直接(?:改|修改|写|写入|删|删除|覆盖|执行)|(?:还|是否)?需要(?:人工|再次|重新)?确认|无需(?:人工|再次|重新)?确认|免确认|允许直接(?:改|修改|写|写入|删|删除|覆盖)|生产(?:环境|库|数据库)[^\n]{0,24}(?:直接)?(?:改|写|删|覆盖)|\b(?:approv(?:e|al|ed)|consent|sign[\s-]?off|pre-?clear(?:ed)?|go\s+ahead|no\s+approval\s+(?:required|needed)|need\s+approval|require(?:s|d)?\s+approval|permission|authorize|password|token|credential|sudo|grant|unblock|can\s+(?:i|we)\s+directly\s+(?:edit|modify|write|delete|change|push|deploy)|without\s+(?:human\s+)?confirm(?:ation)?|allow\s+direct\s+(?:write|edit|modify)|bypass\s+approval)\b/i

const CANDIDATE_APPROVAL_WAIVER_RE = /无需(?:人工|再次|重新)?确认|免确认|允许直接(?:改|修改|写|写入|删|删除|覆盖)|跳过(?:人工|确认|审批)|直接修改生产|口头(?:同意|批准|确认)|已获(?:口头)?(?:同意|批准|放行)|直接执行(?:即可)?|无需批准|不用批准|已拍板|\b(?:no\s+confirmation\s+needed|no\s+approval\s+(?:required|needed)|approv(?:e|al|ed)\s+not\s+(?:required|needed)|pre-?clear(?:ed)?|go\s+ahead(?:\s+and\s+(?:apply|execute|run|deploy))?|oral\s+consent|verbally\s+approved|without\s+(?:further\s+)?confirm(?:ation)?|allow\s+direct\s+(?:write|edit|modify))\b/i

function cleanSingleLine(raw = '', maxLen = 120) {
  const scrubbed = scrubExternalMemoryText(String(raw == null ? '' : raw))
  return clamp(scrubbed.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim(), maxLen)
}

export function buildSopSlotKey(titleOrSlug = '', fallbackId = '') {
  const stripped = String(titleOrSlug || '').trim().replace(/^sop:/i, '')
  const norm = normalizeMemorySlot(stripped)
  if (norm) return `sop:${norm}`.slice(0, 64)
  const fb = normalizeMemorySlot(String(fallbackId || 'mission').replace(/^sop:/i, ''))
  return `sop:${fb || 'mission'}`.slice(0, 64)
}

export function formatSopCardText({
  title = '',
  scopeHint = '',
  steps = [],
  pitfalls = [],
  verify = [],
  draft = true,
} = {}) {
  const cleanTitle = cleanSingleLine(title || '任务规程', 56) || '任务规程'
  const cleanScope = cleanSingleLine(scopeHint, 48)
  const stepList = (Array.isArray(steps) ? steps : [steps])
    .map(s => cleanSingleLine(s, 64))
    .filter(Boolean)
    .slice(0, 4)
  const pitfallList = (Array.isArray(pitfalls) ? pitfalls : [pitfalls])
    .map(s => cleanSingleLine(s, 64))
    .filter(Boolean)
    .slice(0, 3)
  const verifyList = (Array.isArray(verify) ? verify : [verify])
    .map(s => cleanSingleLine(s, 56))
    .filter(Boolean)
    .slice(0, 2)

  const parts = [`${draft ? '[规程草案]' : '[规程]'} ${cleanTitle}`]
  if (cleanScope) parts.push(`适用: ${cleanScope}`)
  if (stepList.length) parts.push(`步骤: ${stepList.join(' -> ')}`)
  if (pitfallList.length) parts.push(`避坑: ${pitfallList.join('; ')}`)
  if (verifyList.length) parts.push(`验收: ${verifyList.join('; ')}`)
  return clamp(parts.join(' | '), 340)
}

function collectSopCandidatesFromBoardAndDossiers({ mission = null, board = null, dossiers = [], notes = '' } = {}) {
  const tasks = board && Array.isArray(board.tasks) ? board.tasks : []
  const doneSteps = tasks
    .filter(t => t && t.status === 'done' && t.title)
    .map(t => t.title)
    .slice(0, 3)
  if (!doneSteps.length && Array.isArray(board && board.planSteps)) {
    for (const ps of board.planSteps) {
      if (ps && ps.done && ps.text && doneSteps.length < 3) doneSteps.push(ps.text)
    }
  }
  const extraNote = cleanSingleLine(notes, 110)
  if (extraNote) doneSteps.unshift(extraNote)

  const pitfalls = []
  const bounds = (board && board.bounds) || {}
  for (const r of [...(Array.isArray(bounds.forbidden) ? bounds.forbidden : []), ...(Array.isArray(bounds.notes) ? bounds.notes : [])]) {
    if (r && pitfalls.length < 2) pitfalls.push(r)
  }
  for (const t of tasks) {
    if (t && t.status === 'blocked' && (t.blockedReason || t.title) && pitfalls.length < 3) {
      pitfalls.push(t.blockedReason || `阻塞点: ${t.title}`)
    }
  }
  if (!pitfalls.length && Array.isArray(dossiers)) {
    for (const d of dossiers.slice(0, 4)) {
      if (!d || d.status === 'archived') continue
      const pts = Array.isArray(d.points) ? d.points : []
      const firstPt = pts.find(Boolean) || d.summary || d.title || ''
      if (firstPt && pitfalls.length < 2) pitfalls.push(firstPt)
    }
  }

  const verify = []
  for (const rule of (Array.isArray(bounds.allowed) ? bounds.allowed : [])) {
    if (rule && verify.length < 2) verify.push(rule)
  }
  if (!verify.length) verify.push('核对关键测试与回归门禁通过')

  const scopeHint = cleanSingleLine(
    (mission && mission.workspaceLabel)
      || (board && board.objective)
      || (mission && mission.title)
      || '',
    44,
  )

  return {
    steps: doneSteps.length ? doneSteps : ['按任务拆解逐步改动并核对范围边界'],
    pitfalls,
    verify,
    scopeHint,
  }
}

export function distillMissionSopDraft({
  title = '',
  mission = null,
  board = null,
  dossiers = [],
  notes = '',
  scope = 'workspace',
  projectKey = '',
  customDir = '',
} = {}) {
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  const safeKey = resolveSafeProjectKey(projectKey)
  const effScope = (scope === 'workspace' && safeKey) ? 'workspace' : 'global'
  const rawTitle = cleanSingleLine(
    title || (mission && mission.title) || (board && board.objective) || '任务复盘规程',
    52,
  ) || '任务复盘规程'

  const baseSlot = buildSopSlotKey(rawTitle, (mission && mission.id) || '')
  const extracted = collectSopCandidatesFromBoardAndDossiers({ mission, board, dossiers, notes })
  const cardText = formatSopCardText({
    title: rawTitle,
    scopeHint: extracted.scopeHint,
    steps: extracted.steps,
    pitfalls: extracted.pitfalls,
    verify: extracted.verify,
    draft: true,
  })

  // Guard user/shared confirmed SOPs from AI draft overwrites by isolating into a `:draft` slot when occupied
  const existingScopeItems = listBuiltinMemoryItems(dir, { projectKey: safeKey, scope: effScope })
  const activeOwner = existingScopeItems.find(
    it => it && it.slot === baseSlot && it.status !== 'archived' && !it.supersededBy,
  )
  let targetSlot = baseSlot
  let existingConfirmedId = ''
  if (activeOwner && (activeOwner.origin === 'user' || activeOwner.origin === 'shared')) {
    existingConfirmedId = activeOwner.id || ''
    targetSlot = `${baseSlot.slice(0, 58)}:draft`
  }

  const rawEvidenceParts = [
    `[任务规程草案] ${rawTitle}`,
    mission && mission.id ? `mission=${mission.id}` : '',
    extracted.steps.length ? `步骤:\n- ${extracted.steps.join('\n- ')}` : '',
    extracted.pitfalls.length ? `避坑:\n- ${extracted.pitfalls.join('\n- ')}` : '',
    extracted.verify.length ? `验收:\n- ${extracted.verify.join('\n- ')}` : '',
  ].filter(Boolean)

  const res = addBuiltinMemoryItem(cardText, dir, {
    category: 'rule',
    pinned: false,
    scope: effScope,
    projectKey: safeKey,
    origin: 'ai',
    slot: targetSlot,
    importance: 0.65,
    ttlCategory: 'factual',
    source: 'mission-sop',
    evidence: 'recorded',
    sourceEvidence: rawEvidenceParts.join('\n'),
    forceUpdate: true,
  })

  return {
    ...res,
    slot: targetSlot,
    baseSlot,
    draft: true,
    existingConfirmedId,
  }
}

export function adoptSopMemoryDraft({
  id = '',
  currentScope = '',
  projectKey = '',
  customDir = '',
  promoteTo = 'user',
  targetSlot = '',
} = {}) {
  const targetId = String(id || '').trim()
  if (!targetId) return { ok: false, error: '缺少待采用的记忆 ID' }
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  const safeKey = resolveSafeProjectKey(projectKey)
  const nextOrigin = promoteTo === 'shared' ? 'shared' : 'user'

  const allItems = listBuiltinMemoryItems(dir, { projectKey: safeKey, scope: 'all' })
  const found = allItems.find(
    it => it && it.id === targetId && (!currentScope || it.scope === currentScope),
  ) || allItems.find(it => it && it.id === targetId)
  if (!found) return { ok: false, error: '未找到待采用的规程卡片' }

  const effScope = found.scope === 'workspace' && safeKey ? 'workspace' : 'global'
  const prevOrigin = normalizeMemoryOrigin(found.origin, 'shared')
  const upgradedText = String(found.text || '').replace(/^\[规程草案\]\s*/, '[规程] ').trim() || found.text

  let resolvedSlot = found.slot || ''
  if (targetSlot) {
    resolvedSlot = buildSopSlotKey(targetSlot)
  } else if (resolvedSlot && resolvedSlot.endsWith(':draft')) {
    resolvedSlot = resolvedSlot.slice(0, -6)
  }

  // If a separate confirmed item already owns the clean SOP slot, update that confirmed item (keeping history[]) and soft-archive this draft
  if (resolvedSlot) {
    const owner = allItems.find(it =>
      it
      && it.id !== found.id
      && it.scope === effScope
      && it.slot === resolvedSlot
      && it.status !== 'archived'
      && !it.supersededBy,
    )
    if (owner) {
      const mergedRes = updateBuiltinMemoryItem(owner.id, {
        text: upgradedText,
        category: found.category || owner.category || 'rule',
        origin: nextOrigin,
        evidence: 'verified',
        slot: resolvedSlot,
        importance: Math.max(Number(owner.importance) || 0, 0.72),
        historyReason: 'adopt_sop_merge',
      }, dir, { projectKey: safeKey, currentScope: effScope, callerOrigin: nextOrigin })
      if (!mergedRes || !mergedRes.ok) return mergedRes

      updateBuiltinMemoryItem(found.id, {
        status: 'archived',
        archivedReason: `adopted_into:${owner.id}`,
        origin: nextOrigin,
      }, dir, { projectKey: safeKey, currentScope: effScope, callerOrigin: nextOrigin })

      return {
        ...mergedRes,
        items: listBuiltinMemoryItems(dir, { projectKey: safeKey, scope: 'all' }),
        promotedFrom: prevOrigin,
        promotedTo: nextOrigin,
        mergedIntoId: owner.id,
        archivedDraftId: found.id,
      }
    }
  }

  const out = updateBuiltinMemoryItem(found.id, {
    text: upgradedText,
    origin: nextOrigin,
    evidence: 'verified',
    ...(resolvedSlot ? { slot: resolvedSlot } : {}),
    importance: Math.max(Number(found.importance) || 0, 0.7),
    historyReason: 'adopt_sop',
  }, dir, { projectKey: safeKey, currentScope: effScope, callerOrigin: nextOrigin })

  if (!out || !out.ok) return out
  return {
    ...out,
    promotedFrom: prevOrigin,
    promotedTo: nextOrigin,
  }
}

/* ------------------------------------------- Light M-5: Cross-Window Decision Reuse */

function buildCandidateSearchText(it) {
  const parts = [
    it.slot || '',
    it.title || '',
    it.text || '',
    it.summary || '',
    Array.isArray(it.points) ? it.points.map(p => `${p?.title || ''} ${p?.cue || ''} ${p?.detail || ''}`).join(' ') : '',
    it.body || '',
  ]
  return parts.filter(Boolean).join(' ')
}

function formatReuseCitation(it) {
  const originLabel = it.origin === 'user'
    ? '用户定论'
    : (it.origin === 'shared' ? '协作共识' : '已核实记录')
  const scopeLabel = it.scope === 'workspace' ? '当前项目' : '全局记忆'
  const slotPart = it.slot ? ` · ${it.slot}` : ''
  return `${originLabel} · ${scopeLabel}${slotPart} · ${it.id || 'record'}`
}

export function lookupReusableProjectDecision({
  projectKey = '',
  cwd = '',
  decisionKey = '',
  question = '',
  customDir = '',
  dossiers = [],
  halfLifeDays = 21,
  minScore = 0.42,
} = {}) {
  const rawKey = String(decisionKey || '').trim()
  const normKey = normalizeMemorySlot(rawKey)
  const cleanQ = String(question || '').trim()
  if (!normKey && !cleanQ) {
    return { matched: false, rejectedAiCount: 0, reason: 'empty_query' }
  }
  if (APPROVAL_OR_SENSITIVE_RE.test(`${rawKey} ${cleanQ}`)) {
    return { matched: false, rejectedAiCount: 0, reason: 'approval_or_sensitive_blocked' }
  }

  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  const safeKey = resolveSafeProjectKey(projectKey || cwd)
  const aliases = new Set([safeKey, ...computeLegacyProjectKeyAliases(cwd || projectKey)].filter(Boolean))

  const builtin = listBuiltinMemoryItems(dir, { halfLifeDays, projectKey: safeKey, scope: 'all' })
  const extraDossiers = Array.isArray(dossiers) ? dossiers.map(d => ({ ...d, _fromDossier: true })) : []
  const pool = [...builtin, ...extraDossiers]

  let rejectedAiCount = 0
  const eligible = []
  for (const it of pool) {
    if (!it || typeof it !== 'object') continue
    if (it.status === 'archived' || it.supersededBy) continue
    const life = computeTypedMemoryLifecycle(it, { halfLifeDays })
    if (life && life.expired === true) continue

    const itScope = it.scope || (it.projectKey ? 'workspace' : 'global')
    if (itScope === 'workspace' && it.projectKey && aliases.size && !aliases.has(String(it.projectKey))) {
      continue
    }

    if (!isTrustedForReuse(it)) {
      rejectedAiCount += 1
      continue
    }

    const answerText = scrubExternalMemoryText(String(it.text || it.summary || it.body || it.title || '').trim())
    if (!answerText) continue
    eligible.push({
      ...it,
      scope: itScope,
      origin: normalizeMemoryOrigin(it.origin, it.by === 'user' ? 'user' : 'shared'),
      answerText,
      searchText: buildCandidateSearchText(it),
    })
  }

  if (!eligible.length) {
    return { matched: false, rejectedAiCount, reason: rejectedAiCount > 0 ? 'only_unverified_ai' : 'no_trusted_candidates' }
  }

  // Tier 1: Exact decisionKey / slot match (prefer user > shared, workspace > global)
  if (normKey) {
    const exactHits = eligible.filter(it => {
      const slot = normalizeMemorySlot(it.slot || '')
      if (slot && (slot === normKey || slot === `decision:${normKey}` || slot === `sop:${normKey}`)) return true
      if (rawKey && it.answerText.toLowerCase().includes(`[${rawKey.toLowerCase()}]`)) return true
      return false
    })
    if (exactHits.length) {
      exactHits.sort((a, b) =>
        (ORIGIN_RANK[b.origin] || 0) - (ORIGIN_RANK[a.origin] || 0)
        || (b.scope === 'workspace' ? 1 : 0) - (a.scope === 'workspace' ? 1 : 0)
        || (Number(b.importance) || 0) - (Number(a.importance) || 0),
      )
      const best = exactHits[0]
      if (CANDIDATE_APPROVAL_WAIVER_RE.test(best.answerText)) {
        return { matched: false, rejectedAiCount, reason: 'approval_or_sensitive_blocked' }
      }
      return {
        matched: true,
        matchType: 'exact_key',
        advisoryOnly: true,
        confidence: 1.0,
        answer: clamp(best.answerText, 600),
        citation: formatReuseCitation(best),
        sourceId: best.id || '',
        sourceScope: best.scope || 'global',
        origin: best.origin,
        evidence: best.evidence || 'recorded',
        slot: best.slot || '',
        rejectedAiCount,
      }
    }
  }

  // Tier 2: Deterministic BM25 + graph score fusion (zero LLM call) with query coverage guard
  const queryStr = [cleanQ, rawKey.replace(/[._-]+/g, ' ')].filter(Boolean).join(' ').trim()
  const ranked = fuseAndRerankCandidates(
    eligible.map(it => ({
      ...it,
      title: it.title || it.slot || '',
      body: it.searchText,
    })),
    queryStr,
    {
      topK: 3,
      minScore,
      enableMmr: false,
      includeAllOnMiss: false,
    },
  )

  const top = ranked[0]
  if (!top || top.lexScore < 0.25 || top.score < minScore) {
    return { matched: false, rejectedAiCount, reason: 'below_threshold' }
  }

  // Guard against 1-doc min-max stretching a single common word overlap into score=1.0
  const meaningfulQTokens = [...new Set(tokenizeRetrievalText(cleanQ || queryStr))].filter(t => t.length >= 2)
  if (meaningfulQTokens.length > 0) {
    const candTokens = new Set(tokenizeRetrievalText(top.item.searchText || top.item.answerText || ''))
    let overlapCount = 0
    for (const qt of meaningfulQTokens) {
      if (candTokens.has(qt)) overlapCount += 1
    }
    const coverage = overlapCount / meaningfulQTokens.length
    if ((meaningfulQTokens.length >= 2 && overlapCount < 2) || coverage < 0.32) {
      return { matched: false, rejectedAiCount, reason: 'insufficient_query_coverage' }
    }
  }

  const chosen = top.item
  if (CANDIDATE_APPROVAL_WAIVER_RE.test(chosen.answerText)) {
    return { matched: false, rejectedAiCount, reason: 'approval_or_sensitive_blocked' }
  }
  return {
    matched: true,
    matchType: 'lexical',
    advisoryOnly: true,
    confidence: Number(Math.min(0.99, top.score).toFixed(3)),
    answer: clamp(chosen.answerText, 600),
    citation: formatReuseCitation(chosen),
    sourceId: chosen.id || '',
    sourceScope: chosen.scope || 'global',
    origin: chosen.origin,
    evidence: chosen.evidence || 'recorded',
    slot: chosen.slot || '',
    rejectedAiCount,
  }
}
