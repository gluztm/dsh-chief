/**
 * dream-consolidation.js
 *
 * M-3 (v3.2.0): Controlled domain-bucketed consolidation (`整合 N`), atomic two-phase
 * commit with compensating rollback, and transcript-backed MEMORY.md correction.
 */

import {
  POINTS_CAP,
  SECRET_PATTERN,
  clamp,
  cleanMultiline,
  normalizeArchiveTitleKey,
  normalizeTags,
  tokenizeArchiveBilingual,
} from './archive-core.js'
import { loadArchiveStore } from './archive-cabinets.js'
import { mutateArchive } from './dossier-mutations.js'
import { HIGH_IMPORTANCE_PROTECT_THRESHOLD, canOriginOverwrite, normalizeConsolidatedFrom } from './memory-lifecycle.js'
import {
  addBuiltinMemoryItem,
  archiveBuiltinMemoryItem,
  extractMemoryKeywords,
  listBuiltinMemoryItems,
  removeBuiltinMemoryItem,
  restoreBuiltinMemoryItem,
  updateBuiltinMemoryItem,
} from './external-memory-connectors.js'

export const CONSOLIDATION_MAX_GROUP_SIZE = 12
export const CONSOLIDATION_MIN_GROUP_SIZE = 3
export const CONSOLIDATION_SIM_THRESHOLD = 0.25

const DREAM_MEMORY_AUDIT_SYSTEM = [
  '你正在后台执行内置星图记忆（MEMORY.md）离线校对（Dream Memory Audit）。',
  '请将近期真实对话与工具流水与现有的非用户（AI / 共享）长期记忆逐条核对：',
  '- 仅当近期真实证据明确修正或推翻某条记忆的旧值、旧路径、旧端口或旧结论时，才输出 "correct" 或 "supersede"。',
  '- 若条目为 origin=user 的用户铁律，或证据不足，必须输出 "keep"。',
  '仅输出合法 JSON：{ "audits": [{ "id": "记忆id", "action": "keep|correct|supersede", "correctedText": "仅当correct时填修正后简洁陈述(<=200字)", "replacementText": "仅当supersede且需新建替代结论时填写(<=200字)", "supersededBy": "替代目标id或标题", "reason": "简短实证依据(<=60字)" }] }',
].join('\n')

function parseJsonObjectSafe(rawText = '') {
  const txt = String(rawText || '').trim()
  if (!txt) return null
  const fence = txt.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const cand = fence ? fence[1].trim() : txt
  const first = cand.indexOf('{')
  const last = cand.lastIndexOf('}')
  if (first < 0 || last <= first) return null
  try {
    return JSON.parse(cand.slice(first, last + 1))
  } catch {
    return null
  }
}

function jaccardSimilarity(tokensA = [], tokensB = []) {
  const sa = new Set(tokensA)
  const sb = new Set(tokensB)
  if (!sa.size || !sb.size) return 0
  let inter = 0
  for (const t of sa) if (sb.has(t)) inter += 1
  const union = sa.size + sb.size - inter
  return union > 0 ? inter / union : 0
}

function hasSharedTag(tagsA = [], tagsB = []) {
  const a = new Set((Array.isArray(tagsA) ? tagsA : []).map(t => String(t || '').trim().toLowerCase()).filter(Boolean))
  if (!a.size) return false
  for (const raw of (Array.isArray(tagsB) ? tagsB : [])) {
    const clean = String(raw || '').trim().toLowerCase()
    if (clean && a.has(clean)) return true
  }
  return false
}

/**
 * Star-topology bucket clustering: never mixes across buckets, never chain-links A~B~C,
 * and caps each cluster strictly at `maxGroupSize` (default 12).
 */
export function clusterByBucketBounded(
  items = [],
  {
    getBucketKey = it => `${it.vaultScope || it.scope || 'default'}:${it.folder || it.category || 'general'}`,
    getTokens = it => tokenizeArchiveBilingual(`${it.title || ''} ${it.summary || ''} ${it.text || ''}`),
    getTags = it => it.tags || [],
    maxGroupSize = CONSOLIDATION_MAX_GROUP_SIZE,
    minGroupSize = CONSOLIDATION_MIN_GROUP_SIZE,
    simThreshold = CONSOLIDATION_SIM_THRESHOLD,
  } = {},
) {
  const maxCap = Math.max(2, Math.min(CONSOLIDATION_MAX_GROUP_SIZE, Math.floor(Number(maxGroupSize) || CONSOLIDATION_MAX_GROUP_SIZE)))
  const minCap = Math.max(2, Math.floor(Number(minGroupSize) || CONSOLIDATION_MIN_GROUP_SIZE))
  const buckets = new Map()
  for (const it of (Array.isArray(items) ? items : [])) {
    if (!it || !it.id) continue
    const bKey = String(getBucketKey(it) || 'default')
    if (!buckets.has(bKey)) buckets.set(bKey, [])
    buckets.get(bKey).push(it)
  }

  const groups = []
  for (const [bucketKey, rawList] of buckets.entries()) {
    if (rawList.length < minCap) continue
    const sorted = rawList.slice().sort((a, b) =>
      (Number(b.updatedAt || b.lastActive) || 0) - (Number(a.updatedAt || a.lastActive) || 0),
    )
    const tokenCache = new Map(sorted.map(it => [it.id, getTokens(it)]))
    const tagCache = new Map(sorted.map(it => [it.id, getTags(it)]))
    const assigned = new Set()

    for (let i = 0; i < sorted.length; i += 1) {
      const seed = sorted[i]
      if (assigned.has(seed.id)) continue
      const seedTokens = tokenCache.get(seed.id) || []
      const seedTags = tagCache.get(seed.id) || []
      const scoredCands = []
      for (let j = i + 1; j < sorted.length; j += 1) {
        const cand = sorted[j]
        if (assigned.has(cand.id)) continue
        const sim = jaccardSimilarity(seedTokens, tokenCache.get(cand.id) || [])
        const tagMatch = hasSharedTag(seedTags, tagCache.get(cand.id) || [])
        if (sim >= simThreshold || tagMatch) {
          scoredCands.push({ cand, score: sim + (tagMatch ? 0.15 : 0) })
        }
      }
      scoredCands.sort((x, y) => y.score - x.score)
      const picked = [seed, ...scoredCands.slice(0, maxCap - 1).map(x => x.cand)]
      if (picked.length < minCap) continue
      for (const m of picked) assigned.add(m.id)
      groups.push({ bucketKey, items: picked })
    }
  }
  return groups
}

function resolveMergedOrigin(group = []) {
  return group.length > 0 && group.every(it => it && it.origin === 'shared') ? 'shared' : 'ai'
}

/**
 * Atomically consolidate a bounded dossier cluster:
 *   1) Save consolidated dossier (`consolidatedFrom: sourceIds`)
 *   2) Archive + mark `supersededBy: newId` on each source dossier
 *   3) If step 2 fails on any source, restore already-archived sources and delete newId (zero twins).
 */
export async function consolidateDossierGroupAtomic({
  group = [],
  folder = 'inbox',
  vaultScope = 'session',
  rootId = '',
  targetOpt = {},
  _writeNewFn = null,
  _archiveSourceFn = null,
  _restoreSourceFn = null,
  _deleteNewFn = null,
} = {}) {
  const sources = (Array.isArray(group) ? group : []).filter(it => it && it.id)
  if (sources.length < 2) {
    return { ok: false, rolledBack: false, error: '整合分组不足 2 条' }
  }
  const sourceIds = normalizeConsolidatedFrom(sources.map(s => s.id))
  const origin = resolveMergedOrigin(sources)
  const sortedByRecency = sources.slice().sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0))
  const leadItem = sortedByRecency[0]
  const title = clamp(`${leadItem.title || folder} · 整合归档 (${sources.length})`, 160)
  const summary = clamp(
    `整合 ${sources.length} 份同主题卷宗：${sources.slice(0, 3).map(s => clamp(s.title, 26)).join(' / ')}`,
    140,
  )

  const seenPtTitles = new Set()
  const mergedPoints = []
  for (const src of sortedByRecency) {
    for (const pt of (Array.isArray(src.points) ? src.points : [])) {
      if (!pt || !pt.title) continue
      const key = normalizeArchiveTitleKey(pt.title)
      if (seenPtTitles.has(key)) continue
      seenPtTitles.add(key)
      mergedPoints.push({
        title: clamp(pt.title, 48),
        cue: clamp(pt.cue || '', 80),
        detail: cleanMultiline(pt.detail || pt.cue || '', 600),
      })
      if (mergedPoints.length >= POINTS_CAP) break
    }
    if (mergedPoints.length >= POINTS_CAP) break
  }

  const bodyBlocks = sortedByRecency.map((src, idx) => {
    const snippet = cleanMultiline(src.body || src.summary || '', 800)
    return `## ${idx + 1}. [[${src.title || src.id}]] (${src.id})\n${src.summary ? `> ${src.summary}\n\n` : ''}${snippet}`
  })
  const rawBody = cleanMultiline(
    `# ${title}\n\n> 本卷宗由梦境漫游整合 ${sources.length} 份同类卷宗生成。\n\n${bodyBlocks.join('\n\n')}`,
    30000,
  )
  if (SECRET_PATTERN.test(rawBody)) {
    return { ok: false, rolledBack: false, error: '整合卷宗内容触发凭据脱敏保护，已中止' }
  }

  const tags = normalizeTags(['梦境整合', ...sources.flatMap(s => Array.isArray(s.tags) ? s.tags : [])])
  const newPayload = {
    op: 'save',
    vaultScope,
    rootSessionId: rootId,
    folder,
    paperclip: sources.some(s => s.paperclip === 'gold') ? 'gold' : 'silver',
    origin,
    consolidatedFrom: sourceIds,
    title,
    summary,
    tags,
    points: mergedPoints,
    body: rawBody,
    hasHook: true,
    hookKeywords: tags.slice(0, 4),
    hookCue: clamp(summary, 36),
    organizedBy: 'chief',
    by: 'chief',
    takeOutNow: false,
    mountChief: false,
  }

  let writeRes = null
  try {
    writeRes = typeof _writeNewFn === 'function'
      ? await _writeNewFn(newPayload)
      : mutateArchive(newPayload, targetOpt)
  } catch (err) {
    return { ok: false, rolledBack: false, error: String((err && err.message) || err || '写入整合新卷宗失败') }
  }
  const newId = String((writeRes && (writeRes.item?.id || writeRes.id)) || '').trim()
  const newTitle = String((writeRes && writeRes.item?.title) || title)
  if (!writeRes || !writeRes.ok || !newId) {
    return { ok: false, rolledBack: false, error: (writeRes && writeRes.error) || '写入整合新卷宗失败' }
  }

  const archivedIds = []
  try {
    for (const src of sources) {
      if (src.id === newId) continue
      if (typeof _archiveSourceFn === 'function') {
        const res = await _archiveSourceFn(src, { newId, newTitle, vaultScope, rootId, targetOpt })
        if (!res || res.ok === false) {
          throw new Error((res && res.error) || `归档源卷宗 ${src.id} 失败`)
        }
      } else {
        const archRes = mutateArchive({
          op: 'archive',
          archiveId: src.id,
          reason: `梦境漫游整合至《${clamp(newTitle, 36)}》`,
          by: 'chief',
          vaultScope,
          rootSessionId: rootId,
        }, targetOpt)
        if (!archRes || archRes.ok === false) {
          throw new Error((archRes && archRes.error) || `归档源卷宗 ${src.id} 失败`)
        }
        const supRes = mutateArchive({
          op: 'supersede',
          archiveId: src.id,
          supersededBy: newId,
          supersededReason: `梦境漫游整合 ${sources.length} 条至：${clamp(newTitle, 36)}`,
          by: 'chief',
          vaultScope,
          rootSessionId: rootId,
        }, targetOpt)
        if (!supRes || supRes.ok === false) {
          throw new Error((supRes && supRes.error) || `标记替代源卷宗 ${src.id} 失败`)
        }
      }
      archivedIds.push(src.id)
    }
    return {
      ok: true,
      rolledBack: false,
      newId,
      newTitle,
      item: writeRes.item || null,
      consolidatedFrom: sourceIds,
      archivedIds,
    }
  } catch (err) {
    const errMsg = String((err && err.message) || err || '整合源卷宗归档失败')
    for (const rid of archivedIds.slice().reverse()) {
      try {
        if (typeof _restoreSourceFn === 'function') {
          await _restoreSourceFn(rid, { vaultScope, rootId, targetOpt })
        } else {
          mutateArchive({
            op: 'restore',
            archiveId: rid,
            clearSuperseded: true,
            by: 'chief',
            vaultScope,
            rootSessionId: rootId,
          }, targetOpt)
        }
      } catch {}
    }
    try {
      if (typeof _deleteNewFn === 'function') {
        await _deleteNewFn(newId, { vaultScope, rootId, targetOpt })
      } else {
        mutateArchive({
          op: 'delete',
          archiveId: newId,
          by: 'chief',
          vaultScope,
          rootSessionId: rootId,
        }, targetOpt)
      }
    } catch {}
    return {
      ok: false,
      rolledBack: true,
      deletedNewId: newId,
      restoredIds: archivedIds,
      error: errMsg,
    }
  }
}

/**
 * Atomically consolidate a bounded MEMORY.md cluster with two-phase commit + rollback.
 */
export async function consolidateBuiltinMemoryGroupAtomic({
  group = [],
  scope = 'global',
  projectKey = '',
  customDir = '',
  _writeNewFn = null,
  _archiveSourceFn = null,
  _restoreSourceFn = null,
  _deleteNewFn = null,
} = {}) {
  const sources = (Array.isArray(group) ? group : []).filter(it => it && it.id)
  if (sources.length < 2) {
    return { ok: false, rolledBack: false, error: '记忆整合分组不足 2 条' }
  }
  const sourceIds = normalizeConsolidatedFrom(sources.map(s => s.id))
  const origin = resolveMergedOrigin(sources)
  const category = sources[0].category || 'decision'
  const sorted = sources.slice().sort((a, b) => (Number(b.lastActive) || 0) - (Number(a.lastActive) || 0))
  const mergedParts = sorted.map(s => String(s.text || '').trim()).filter(Boolean)
  const mergedText = clamp(
    `[整合 ${sources.length} 条] ${mergedParts.slice(0, 4).join('；')}`,
    340,
  )
  if (SECRET_PATTERN.test(mergedText)) {
    return { ok: false, rolledBack: false, error: '整合记忆触发凭据脱敏保护，已中止' }
  }

  let writeRes = null
  try {
    const payload = {
      text: mergedText,
      scope,
      projectKey,
      category,
      origin,
      consolidatedFrom: sourceIds,
      evidence: 'dream_consolidated',
    }
    writeRes = typeof _writeNewFn === 'function'
      ? await _writeNewFn(payload)
      : addBuiltinMemoryItem(mergedText, customDir, payload)
  } catch (err) {
    return { ok: false, rolledBack: false, error: String((err && err.message) || err || '写入整合记忆失败') }
  }
  const newId = String((writeRes && writeRes.item && writeRes.item.id) || '').trim()
  if (!writeRes || !writeRes.ok || !newId || sourceIds.includes(newId)) {
    return { ok: false, rolledBack: false, error: (writeRes && writeRes.error) || '写入整合记忆失败' }
  }

  const archivedIds = []
  try {
    for (const src of sources) {
      if (src.id === newId) continue
      const srcScope = src.scope || scope
      if (typeof _archiveSourceFn === 'function') {
        const res = await _archiveSourceFn(src, { newId, customDir, scope: srcScope, projectKey })
        if (!res || res.ok === false) {
          throw new Error((res && res.error) || `归档源记忆 ${src.id} 失败`)
        }
      } else {
        const aRes = archiveBuiltinMemoryItem(src.id, {
          reason: `梦境漫游整合至 ${newId}`,
          callerOrigin: 'shared',
        }, customDir, { projectKey, currentScope: srcScope })
        if (!aRes || aRes.ok === false) {
          throw new Error((aRes && aRes.error) || `归档源记忆 ${src.id} 失败`)
        }
        const uRes = updateBuiltinMemoryItem(src.id, {
          supersededBy: newId,
          historyReason: 'dream_consolidated',
        }, customDir, { projectKey, currentScope: srcScope, callerOrigin: 'shared' })
        if (!uRes || uRes.ok === false) {
          throw new Error((uRes && uRes.error) || `标记替代源记忆 ${src.id} 失败`)
        }
      }
      archivedIds.push({ id: src.id, scope: srcScope })
    }
    return {
      ok: true,
      rolledBack: false,
      newId,
      item: writeRes.item,
      consolidatedFrom: sourceIds,
      archivedIds: archivedIds.map(x => x.id),
    }
  } catch (err) {
    const errMsg = String((err && err.message) || err || '整合源记忆归档失败')
    for (const entry of archivedIds.slice().reverse()) {
      try {
        if (typeof _restoreSourceFn === 'function') {
          await _restoreSourceFn(entry.id, { customDir, scope: entry.scope, projectKey })
        } else {
          restoreBuiltinMemoryItem(entry.id, customDir, { projectKey, currentScope: entry.scope })
        }
      } catch {}
    }
    try {
      if (typeof _deleteNewFn === 'function') {
        await _deleteNewFn(newId, { customDir, scope, projectKey })
      } else {
        removeBuiltinMemoryItem(newId, customDir, { projectKey, currentScope: scope })
      }
    } catch {}
    return {
      ok: false,
      rolledBack: true,
      deletedNewId: newId,
      restoredIds: archivedIds.map(x => x.id),
      error: errMsg,
    }
  }
}

export function findConsolidatableDossierGroups(store, {
  vaultScope = 'session',
  cabinetId = '',
  minGroupSize = CONSOLIDATION_MIN_GROUP_SIZE,
  maxGroupSize = CONSOLIDATION_MAX_GROUP_SIZE,
  includeGold = false,
  allowUserOrigin = false,
} = {}) {
  const items = Array.isArray(store && store.items) ? store.items : []
  const candidates = items.filter((it) => {
    if (!it || !it.id) return false
    if (it.status === 'archived' || it.supersededBy || it.dossierKind === 'wiki') return false
    if (Array.isArray(it.takenOutSessions) && it.takenOutSessions.length > 0) return false
    if (!includeGold && it.paperclip === 'gold') return false
    if (Number(it.importance) >= HIGH_IMPORTANCE_PROTECT_THRESHOLD) return false
    if (!allowUserOrigin && it.origin === 'user') return false
    if (Array.isArray(it.consolidatedFrom) && it.consolidatedFrom.length > 0) return false
    return true
  })
  return clusterByBucketBounded(candidates, {
    getBucketKey: it => `${vaultScope}:${cabinetId || 'default'}:${it.folder || 'inbox'}`,
    getTokens: it => tokenizeArchiveBilingual(`${it.title || ''} ${it.summary || ''} ${(it.body || '').slice(0, 120)} ${(it.tags || []).join(' ')}`),
    getTags: it => it.tags || [],
    minGroupSize,
    maxGroupSize,
  })
}

export async function consolidateCabinetDossiersPass(deps, {
  rootId = '',
  vaultScope = 'session',
  targetOpt = {},
  minGroupSize = CONSOLIDATION_MIN_GROUP_SIZE,
  maxGroupSize = CONSOLIDATION_MAX_GROUP_SIZE,
  maxGroups = 2,
  includeGold = false,
  allowUserOrigin = false,
} = {}) {
  let store
  try {
    store = loadArchiveStore(targetOpt)
  } catch {
    return { consolidatedGroups: 0, consolidatedSourceCount: 0, results: [] }
  }
  const groups = findConsolidatableDossierGroups(store, {
    vaultScope,
    cabinetId: targetOpt && targetOpt.cabinetId ? targetOpt.cabinetId : '',
    minGroupSize,
    maxGroupSize,
    includeGold,
    allowUserOrigin,
  }).slice(0, Math.max(1, Number(maxGroups) || 2))

  let consolidatedGroups = 0
  let consolidatedSourceCount = 0
  const results = []
  for (const g of groups) {
    const folder = g.items[0]?.folder || 'inbox'
    const res = await consolidateDossierGroupAtomic({
      group: g.items,
      folder,
      vaultScope,
      rootId,
      targetOpt,
    })
    results.push(res)
    if (res && res.ok) {
      consolidatedGroups += 1
      consolidatedSourceCount += g.items.length
    }
  }
  return { consolidatedGroups, consolidatedSourceCount, results }
}

export function findConsolidatableMemoryGroups(items = [], {
  projectKey = '',
  minGroupSize = CONSOLIDATION_MIN_GROUP_SIZE,
  maxGroupSize = CONSOLIDATION_MAX_GROUP_SIZE,
  allowUserOrigin = false,
} = {}) {
  const candidates = (Array.isArray(items) ? items : []).filter((it) => {
    if (!it || !it.id) return false
    if (it.status === 'archived' || it.supersededBy || it.pinned) return false
    if (Number(it.importance) >= HIGH_IMPORTANCE_PROTECT_THRESHOLD) return false
    if (!allowUserOrigin && it.origin === 'user') return false
    if (Array.isArray(it.consolidatedFrom) && it.consolidatedFrom.length > 0) return false
    return true
  })
  return clusterByBucketBounded(candidates, {
    getBucketKey: it => `${it.scope || 'global'}:${it.scope === 'workspace' ? (it.projectKey || projectKey || 'ws') : 'global'}:${it.category || 'decision'}`,
    getTokens: it => extractMemoryKeywords(it.text || ''),
    getTags: it => it.category ? [it.category] : [],
    minGroupSize,
    maxGroupSize,
  })
}

export async function consolidateBuiltinMemoriesPass({
  customDir = '',
  projectKey = '',
  minGroupSize = CONSOLIDATION_MIN_GROUP_SIZE,
  maxGroupSize = CONSOLIDATION_MAX_GROUP_SIZE,
  maxGroups = 2,
  allowUserOrigin = false,
} = {}) {
  let allItems = []
  try {
    allItems = listBuiltinMemoryItems(customDir, { projectKey, scope: 'all' })
  } catch {
    return { consolidatedGroups: 0, consolidatedSourceCount: 0, results: [] }
  }
  const groups = findConsolidatableMemoryGroups(allItems, {
    projectKey,
    minGroupSize,
    maxGroupSize,
    allowUserOrigin,
  }).slice(0, Math.max(1, Number(maxGroups) || 2))

  let consolidatedGroups = 0
  let consolidatedSourceCount = 0
  const results = []
  for (const g of groups) {
    const scope = g.items[0]?.scope || 'global'
    const res = await consolidateBuiltinMemoryGroupAtomic({
      group: g.items,
      scope,
      projectKey: g.items[0]?.projectKey || projectKey,
      customDir,
    })
    results.push(res)
    if (res && res.ok) {
      consolidatedGroups += 1
      consolidatedSourceCount += g.items.length
    }
  }
  return { consolidatedGroups, consolidatedSourceCount, results }
}

/**
 * Audit active builtin MEMORY.md entries against transcript evidence.
 * Respects `origin === 'user'` authority guard strictly.
 */
export async function auditBuiltinMemoriesAgainstTranscript({
  evidence = null,
  customDir = '',
  projectKey = '',
  callLlm = null,
  maxAudit = 10,
} = {}) {
  let items = []
  try {
    items = listBuiltinMemoryItems(customDir, { projectKey, scope: 'all' })
  } catch {
    return { auditedCount: 0, correctedCount: 0, supersededCount: 0, protectedSkippedCount: 0 }
  }
  const active = items.filter(it => it && it.status !== 'archived' && !it.supersededBy)
  if (!active.length) {
    return { auditedCount: 0, correctedCount: 0, supersededCount: 0, protectedSkippedCount: 0 }
  }

  let protectedSkippedCount = 0
  const editable = []
  for (const it of active) {
    const auth = canOriginOverwrite(it.origin || 'user', 'shared')
    if (!auth.allowed) {
      protectedSkippedCount += 1
    } else {
      editable.push(it)
    }
  }
  const candidates = editable.slice(0, Math.max(1, Number(maxAudit) || 10))
  if (!callLlm || !evidence || !evidence.hasTranscript || !evidence.text || !candidates.length) {
    return { auditedCount: 0, correctedCount: 0, supersededCount: 0, protectedSkippedCount }
  }

  let auditedCount = 0
  let correctedCount = 0
  let supersededCount = 0
  const candById = new Map(candidates.map(c => [c.id, c]))
  const candText = candidates
    .map((it, idx) => `[${idx + 1}] id=${it.id} | scope=${it.scope} | origin=${it.origin || 'ai'} | cat=${it.category} | text=${it.text}`)
    .join('\n')
  const prompt = [
    '【近期真实对话与工具流水】',
    cleanMultiline(evidence.text, 3500),
    '',
    '【待核验内置星图记忆条目】',
    candText,
  ].join('\n')

  try {
    const llmRes = await callLlm({ system: DREAM_MEMORY_AUDIT_SYSTEM, prompt, maxTokens: 1200 })
    const parsed = llmRes && llmRes.ok ? parseJsonObjectSafe(llmRes.text) : null
    if (!parsed || !Array.isArray(parsed.audits)) {
      return { auditedCount: 0, correctedCount: 0, supersededCount: 0, protectedSkippedCount }
    }
    auditedCount = candidates.length
    for (const a of parsed.audits) {
      if (!a || !a.id) continue
      const target = candById.get(String(a.id).trim())
      if (!target) continue
      const auth = canOriginOverwrite(target.origin, 'shared')
      if (!auth.allowed) {
        protectedSkippedCount += 1
        continue
      }
      const act = String(a.action || 'keep').trim().toLowerCase()
      if (act === 'correct' && typeof a.correctedText === 'string' && a.correctedText.trim()) {
        const cleanNext = clamp(a.correctedText, 300)
        if (SECRET_PATTERN.test(cleanNext)) continue
        const uRes = updateBuiltinMemoryItem(target.id, {
          text: cleanNext,
          historyReason: clamp(a.reason || 'dream_audit_correct', 80),
        }, customDir, {
          projectKey: target.projectKey || projectKey,
          currentScope: target.scope,
          callerOrigin: 'shared',
        })
        if (uRes && uRes.ok) correctedCount += 1
      } else if (act === 'supersede') {
        const repText = typeof a.replacementText === 'string' && a.replacementText.trim() ? clamp(a.replacementText, 300) : ''
        if (repText && !SECRET_PATTERN.test(repText)) {
          const addRes = addBuiltinMemoryItem(repText, customDir, {
            scope: target.scope,
            projectKey: target.projectKey || projectKey,
            category: target.category,
            origin: target.origin === 'shared' ? 'shared' : 'ai',
            replaces: [target.id],
            supersededReason: clamp(a.reason || 'dream_audit_supersede', 120),
          })
          if (addRes && addRes.ok) supersededCount += 1
        } else {
          const supBy = clamp(a.supersededBy || '近期会话新结论', 80)
          const uRes = updateBuiltinMemoryItem(target.id, {
            supersededBy: supBy,
            historyReason: clamp(a.reason || 'dream_audit_supersede', 80),
          }, customDir, {
            projectKey: target.projectKey || projectKey,
            currentScope: target.scope,
            callerOrigin: 'shared',
          })
          if (uRes && uRes.ok) supersededCount += 1
        }
      }
    }
  } catch {}

  return { auditedCount, correctedCount, supersededCount, protectedSkippedCount }
}
