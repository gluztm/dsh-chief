/**
 * chief-archives-dream.js — 梦境漫游与 Wiki 综合通道（转录稽核、专题编译、臃肿修剪、托管漫游）。
 * Extracted from chief-archives.js.
 */
import path from 'node:path'
import { emitChiefLifecycleEvent } from './state-schema.js'
import {
  resolveProjectKey,
  loadArchiveStore,
  listArchiveHeaders,
  getArchiveDetail,
  smartParseNoteToDossier,
  mutateArchive,
  applyChiefArchiveCurations,
  getPrecipitatedDetail,
  savePrecipitatedEntry,
} from '../memory/archives.js'
import {
  ACTIVE_DOSSIER_SOFT_LIMIT,
  WIKI_PER_CABINET_CAP,
  tokenizeArchiveBilingual,
  normalizeArchiveTitleKey,
} from '../memory/archive-core.js'
import {
  CHAT_CAP,
  SUMMARY_MAX_TOKENS,
  archiveTargetForRoot,
  nextId,
  clamp,
  cleanMultiline,
  secretLike,
  loadChiefState,
  resolveWorkspaceConfig,
  mutateChiefState,
  ensureWorkspace,
  ensureMissionWorkspace,
  getMissionWorkspace,
  resolveMissionKey,
  stripCheckpointNoise,
  isInternalCheckpointNoise,
  extractJsonObject,
  beginChiefActiveWork,
  endChiefActiveWork,
  getChiefActiveWork,
} from './chief-state.js'
import { callChiefLlm } from './chief-models.js'
import { notifyDreamOrIdleAsync } from '../memory/external-memory.js'
import { defaultChiefMemoryDir, listBuiltinMemoryItems } from '../memory/external-memory-connectors.js'
import { canOriginOverwrite } from '../memory/memory-lifecycle.js'
import {
  CONSOLIDATION_MAX_GROUP_SIZE,
  CONSOLIDATION_MIN_GROUP_SIZE,
  auditBuiltinMemoriesAgainstTranscript,
  consolidateBuiltinMemoriesPass,
  consolidateCabinetDossiersPass,
  findConsolidatableDossierGroups,
  findConsolidatableMemoryGroups,
} from '../memory/dream-consolidation.js'
import { listVoiceTranscripts, digestVoiceInboxForDreamRoam } from '../extensions/voice-inbox.js'
import { deliverCrossMessage } from './chief-network.js'
import { getChiefView } from './chief-view.js'
import { organizeArchivesWithChief, collectRawSessionEvidence, buildChiefArchiveUpsertFn } from './chief-archives-ops.js'

const DREAM_AUDIT_SYSTEM = [
  '你正在后台执行离线记忆审阅（Dream Audit）。你的目标是保护未来接手本项目的自己，不被已经被后续开发推翻或过时的旧档案误导。',
  '请将近期真实对话与工具流水（Transcript 证据）与现有活跃工程卷宗交叉核验：',
  '- 只有在近期原始证据明确推翻、替代或修正了某份旧卷宗的结论时，才输出 "supersede" 或 "correct"。',
  '- 若卷宗标记 origin=user（用户亲手定论），严禁擅自覆盖或替代，必须输出 "keep"。',
  '- 证据不足或无法确认时，一律输出 "keep" 或略过，绝不凭空臆测或篡改未受影响的内容。',
  '仅输出合法 JSON：{ "audits": [{ "id": "卷宗id", "action": "keep|supersede|correct", "supersededBy": "新结论/新卷宗标题或id", "replacementTitle": "仅当supersede且需新建替代卷宗时填写", "replacementSummary": "可选新摘要", "replacementBody": "可选新正文", "reason": "简短实证依据(<=60字)", "correctedSummary": "仅当correct时填写修正后一句话摘要(<=80字)", "correctedBody": "仅当correct且正文需同步修正时填写完整Markdown正文", "correctedPoints": [{ "title": "要点标题", "cue": "速览", "detail": "细节" }] }] }',
].join('\n')

const DREAM_WIKI_SYSTEM = [
  '你正在后台执行离线知识综合（Dream Wiki Synthesis）。你的目标是把同一抽屉下多份零散的工程卷宗，编织成一份高信噪比的「专题总览 Wiki」，让未来协作者一眼掌握全局脉络、跨模块边界与核心踩坑。',
  '原则：只综合输入卷宗中真实存在的路径、命令、契约与结论，用简洁结构讲清整体图景；严禁编造外部事实。',
  '仅输出合法 JSON：{ "title": "专题Wiki标题(<=36字)", "summary": "一句话总览(<=80字)", "tags": ["标签1", "标签2"], "hookKeywords": ["关键词1", "关键词2", "关键词3"], "hookCue": "一句话线索钩子(<=32字)", "points": [{ "title": "专题小节", "cue": "速览要点", "detail": "跨卷宗综合结论(保留关键路径与命令)" }], "body": "完整Markdown专题总览正文" }',
].join('\n')

function resolveDreamLlmFn(deps, rootId) {
  if (deps && typeof deps.callLlmOverride === 'function') {
    return (opts => deps.callLlmOverride({ sessionId: rootId, reasonKind: 'dream_roam', ...opts }))
  }
  if (deps && deps.offlineHeuristicOnly) return null
  return (opts => callChiefLlm(deps, { sessionId: rootId, reasonKind: 'dream_roam', effortOverride: 'off', ...opts }))
}

function tokenJaccardSim(aTokens = [], bTokens = []) {
  const sa = new Set(aTokens)
  const sb = new Set(bTokens)
  if (!sa.size || !sb.size) return 0
  let inter = 0
  for (const t of sa) {
    if (sb.has(t)) inter += 1
  }
  const union = sa.size + sb.size - inter
  return union > 0 ? inter / union : 0
}

export function findPendingWikiClusterInfo(store, minClusterSize = 4) {
  const items = Array.isArray(store && store.items) ? store.items : []
  const active = items.filter(it => it && it.status !== 'archived' && !it.supersededBy)
  const activeWikis = active.filter(it => it.dossierKind === 'wiki')
  const byFolder = new Map()
  for (const it of active) {
    if (it.dossierKind === 'wiki') continue
    const f = String(it.folder || 'inbox').trim()
    if (!f || f === 'inbox') continue
    if (!byFolder.has(f)) byFolder.set(f, [])
    byFolder.get(f).push(it)
  }
  const clusters = []
  for (const [folder, notes] of byFolder.entries()) {
    if (notes.length < minClusterSize) continue
    const clipRank = { gold: 0, silver: 1, copper: 2 }
    const sortedNotes = notes.slice().sort((a, b) =>
      (clipRank[a.paperclip] ?? 1) - (clipRank[b.paperclip] ?? 1) || (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0),
    )
    const clusterNotes = sortedNotes.slice(0, 8)
    const sourceIds = clusterNotes.map(n => n.id)
    const existingWiki = activeWikis.find(w =>
      w.folder === folder || (Array.isArray(w.compiledFrom) && sourceIds.some(id => w.compiledFrom.includes(id))),
    )
    if (existingWiki) {
      const covered = new Set(existingWiki.compiledFrom || [])
      const allCovered = sourceIds.every(id => covered.has(id))
      const latestNoteAt = Math.max(...clusterNotes.map(n => Number(n.updatedAt) || 0))
      if (allCovered && latestNoteAt <= (Number(existingWiki.updatedAt) || 0)) continue
    } else if (activeWikis.length >= WIKI_PER_CABINET_CAP) {
      continue
    }
    clusters.push({ folder, notes: clusterNotes, sourceIds, existingWiki: existingWiki || null })
  }
  clusters.sort((a, b) => b.notes.length - a.notes.length)
  return { clusters, activeWikiCount: activeWikis.length }
}

async function auditDossiersAgainstTranscript(deps, { rootId, vaultScope = 'session', targetOpt, evidence = null, maxAudit = 8 }) {
  let store
  try {
    store = loadArchiveStore(targetOpt)
  } catch {
    return { auditedCount: 0, supersededCount: 0, correctedCount: 0, protectedSkippedCount: 0 }
  }
  const activeNotes = (store.items || []).filter(
    it => it && it.status !== 'archived' && !it.supersededBy && it.dossierKind !== 'wiki',
  )
  if (!activeNotes.length) {
    return { auditedCount: 0, supersededCount: 0, correctedCount: 0, protectedSkippedCount: 0 }
  }

  let auditedCount = 0
  let supersededCount = 0
  let correctedCount = 0
  let protectedSkippedCount = 0
  const now = Date.now()

  // 1. Transcript-backed LLM audit (covers both Session & Global vaults when transcript exists)
  const candidates = activeNotes.filter(it => !it.lastAuditedAt || (Number(it.updatedAt) || 0) > Number(it.lastAuditedAt)).slice(0, maxAudit)
  const callLlm = resolveDreamLlmFn(deps, rootId)
  if (rootId && rootId !== 'global' && callLlm && candidates.length > 0) {
    const resolvedEvidence = evidence || collectRawSessionEvidence(deps, { sessionId: rootId, rootId })
    if (resolvedEvidence && resolvedEvidence.hasTranscript && resolvedEvidence.text) {
      const candLines = candidates.map((it, idx) =>
        `[${idx + 1}] id=${it.id} | scope=${vaultScope} | origin=${it.origin || 'shared'} | 抽屉=${it.folder} | 标题=${it.title}\n摘要=${it.summary || ''}\n关键点=${(it.points || []).slice(0, 3).map(p => `${p.title}:${p.cue || ''}:${clamp(p.detail || '', 120)}`).join('; ')}\n正文片段=${clamp(it.body || '', 320)}`,
      ).join('\n\n')
      const prompt = [
        '【近期真实对话与工具流水】',
        cleanMultiline(resolvedEvidence.text, 3500),
        '',
        `【待核验活跃工程卷宗（${vaultScope === 'global' ? '全局柜' : '本局柜'}）】`,
        candLines,
      ].join('\n')
      try {
        const llmRes = await callLlm({ system: DREAM_AUDIT_SYSTEM, prompt, maxTokens: SUMMARY_MAX_TOKENS })
        const parsed = llmRes && llmRes.ok ? extractJsonObject(llmRes.text) : null
        if (parsed && Array.isArray(parsed.audits)) {
          auditedCount += candidates.length
          const candById = new Map(candidates.map(c => [c.id, c]))
          const curations = []
          for (const a of parsed.audits) {
            if (!a || !a.id || !candById.has(String(a.id).trim())) continue
            const cid = String(a.id).trim()
            const cand = candById.get(cid)
            const act = String(a.action || 'keep').trim().toLowerCase()
            if (act === 'keep') continue
            const auth = canOriginOverwrite(cand.origin || 'shared', 'shared')
            if (!auth.allowed) {
              protectedSkippedCount += 1
              continue
            }
            if (act === 'supersede') {
              let supBy = clamp(a.supersededBy || '近期会话新结论', 80)
              const reason = clamp(a.reason || '梦境漫游对照原始会话日志核验为已过时', 160)
              // Two-phase replacement when structured replacement dossier content is provided
              if (typeof a.replacementTitle === 'string' && a.replacementTitle.trim() && typeof a.replacementBody === 'string' && a.replacementBody.trim()) {
                const saveNew = mutateArchive({
                  op: 'save',
                  vaultScope,
                  rootSessionId: rootId,
                  folder: cand.folder || 'incidents',
                  paperclip: 'silver',
                  origin: cand.origin === 'shared' ? 'shared' : 'ai',
                  title: clamp(a.replacementTitle, 160),
                  summary: clamp(a.replacementSummary || reason, 140),
                  body: cleanMultiline(a.replacementBody, 30000),
                  by: 'chief',
                  takeOutNow: false,
                  mountChief: false,
                }, targetOpt)
                if (saveNew && saveNew.ok && saveNew.item && saveNew.item.id) {
                  supBy = saveNew.item.id
                }
              }
              curations.push({
                id: cid,
                supersededBy: supBy,
                supersededReason: reason,
                paperclip: 'copper',
                lastAuditedAt: now,
                callerOrigin: 'shared',
                respectUserOrigin: true,
              })
              supersededCount += 1
            } else if (act === 'correct') {
              const hasSummary = typeof a.correctedSummary === 'string' && a.correctedSummary.trim()
              const hasBody = typeof a.correctedBody === 'string' && a.correctedBody.trim()
              const hasPoints = Array.isArray(a.correctedPoints) && a.correctedPoints.length > 0
              if (hasSummary || hasBody || hasPoints) {
                curations.push({
                  id: cid,
                  ...(hasSummary ? { summary: clamp(a.correctedSummary, 140) } : {}),
                  ...(hasBody ? { body: cleanMultiline(a.correctedBody, 30000) } : {}),
                  ...(hasPoints ? { points: a.correctedPoints } : {}),
                  lastAuditedAt: now,
                  callerOrigin: 'shared',
                  respectUserOrigin: true,
                })
                correctedCount += 1
              }
            }
          }
          if (curations.length > 0) {
            const curRes = applyChiefArchiveCurations(curations, [], targetOpt)
            if (curRes && Array.isArray(curRes.skippedProtectedIds) && curRes.skippedProtectedIds.length > 0) {
              protectedSkippedCount += curRes.skippedProtectedIds.length
            }
          }
        }
      } catch {}
    }
  }

  // 2. Deterministic duplicate-title supersession check (safe both online & offline)
  try {
    const refreshed = loadArchiveStore(targetOpt)
    const stillActive = (refreshed.items || []).filter(
      it => it && it.status !== 'archived' && !it.supersededBy && it.dossierKind !== 'wiki',
    )
    const byTitleKey = new Map()
    for (const it of stillActive) {
      const tk = normalizeArchiveTitleKey(it.title)
      if (!tk) continue
      if (!byTitleKey.has(tk)) byTitleKey.set(tk, [])
      byTitleKey.get(tk).push(it)
    }
    for (const group of byTitleKey.values()) {
      if (group.length < 2) continue
      group.sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0))
      const newest = group[0]
      for (let i = 1; i < group.length; i += 1) {
        const older = group[i]
        const auth = canOriginOverwrite(older.origin || 'shared', newest.origin || 'shared')
        if (!auth.allowed) {
          protectedSkippedCount += 1
          continue
        }
        const sRes = mutateArchive({
          op: 'supersede',
          archiveId: older.id,
          supersededBy: newest.id,
          supersededReason: `已有更新同名卷宗《${clamp(newest.title, 40)}》`,
          by: 'chief',
          vaultScope,
          rootSessionId: rootId,
        }, targetOpt)
        if (sRes && sRes.ok) supersededCount += 1
      }
    }
  } catch {}

  return { auditedCount, supersededCount, correctedCount, protectedSkippedCount }
}

async function compileTopicWikiPass(deps, { rootId, vaultScope = 'session', targetOpt, minClusterSize = 4 }) {
  let store
  try {
    store = loadArchiveStore(targetOpt)
  } catch {
    return { wikiCompiledCount: 0 }
  }
  const { clusters, activeWikiCount } = findPendingWikiClusterInfo(store, minClusterSize)
  if (!clusters.length) return { wikiCompiledCount: 0 }

  const folderLabelMap = new Map((store.folders || []).map(f => [f.id, f.label]))
  const callLlm = resolveDreamLlmFn(deps, rootId)
  let wikiCompiledCount = 0
  let currentWikiCount = activeWikiCount

  for (const cluster of clusters) {
    if (!cluster.existingWiki && currentWikiCount >= WIKI_PER_CABINET_CAP) continue
    const folderLabel = folderLabelMap.get(cluster.folder) || cluster.folder
    let draft = null
    if (callLlm) {
      const noteText = cluster.notes.map((n, idx) => [
        `--- 卷宗 #${idx + 1} (${n.id}) ---`,
        `标题: ${n.title}`,
        `摘要: ${n.summary || ''}`,
        `标签: ${(n.tags || []).join(', ') || '无'}`,
        `记忆点:\n${(n.points || []).slice(0, 4).map(p => `- ${p.title}: ${p.cue || ''} (${clamp(p.detail || '', 260)})`).join('\n') || n.body.slice(0, 320)}`,
      ].join('\n')).join('\n\n')
      try {
        const llmRes = await callLlm({
          system: DREAM_WIKI_SYSTEM,
          prompt: `抽屉分类：${folderLabel} (${cluster.folder})\n待综合卷宗数：${cluster.notes.length}\n\n${noteText}`,
          maxTokens: SUMMARY_MAX_TOKENS,
        })
        const parsed = llmRes && llmRes.ok ? extractJsonObject(llmRes.text) : null
        if (parsed && typeof parsed.title === 'string' && parsed.title.trim()) {
          draft = parsed
        }
      } catch {}
    }

    const defaultTitle = `${folderLabel} · 专题总览 Wiki`
    const title = clamp((draft && draft.title) || (cluster.existingWiki && cluster.existingWiki.title) || defaultTitle, 180)
    const summary = clamp((draft && draft.summary) || `综合 ${cluster.notes.length} 份「${folderLabel}」工程卷宗的关键结论与脉络索引。`, 140)
    const points = (draft && Array.isArray(draft.points) && draft.points.length)
      ? draft.points.slice(0, 8)
      : cluster.notes.slice(0, 6).map(n => ({
          title: clamp(n.title, 48),
          cue: clamp(n.summary || n.title, 80),
          detail: cleanMultiline((n.points && n.points[0] && n.points[0].detail) || n.summary || n.body || n.title, 400),
        }))
    const sourceLinkLines = cluster.notes.map(n => `- [[${n.title}]]：${clamp(n.summary || '', 80)}`)
    const rawBody = (draft && typeof draft.body === 'string' && draft.body.trim())
      ? draft.body.trim()
      : `# ${title}\n\n> 专题综合页：由梦境漫游从 ${cluster.notes.length} 份卷宗自动提炼。\n\n${sourceLinkLines.join('\n')}`
    const missingLinks = cluster.notes
      .filter(n => !rawBody.includes(`[[${n.title}]]`))
      .map(n => `- [[${n.title}]]`)
    const body = missingLinks.length
      ? `${rawBody}\n\n### 来源卷宗索引\n${missingLinks.join('\n')}`
      : rawBody

    const tags = Array.isArray(draft && draft.tags) && draft.tags.length
      ? ['专题Wiki', ...draft.tags]
      : ['专题Wiki', folderLabel]
    const hookKeywords = Array.isArray(draft && draft.hookKeywords) && draft.hookKeywords.length
      ? draft.hookKeywords.slice(0, 4)
      : [folderLabel, '专题Wiki']
    const hookCue = clamp((draft && draft.hookCue) || summary, 36)

    const saveRes = mutateArchive({
      op: 'save',
      archiveId: cluster.existingWiki ? cluster.existingWiki.id : '',
      upsertByTitle: false,
      vaultScope,
      rootSessionId: rootId,
      folder: cluster.folder,
      paperclip: 'gold',
      dossierKind: 'wiki',
      compiledFrom: cluster.sourceIds,
      title,
      summary,
      tags,
      points,
      body,
      hasHook: true,
      hookKeywords,
      hookCue,
      organizedBy: 'chief',
      by: 'chief',
      takeOutNow: false,
      mountChief: false,
    }, targetOpt)
    if (saveRes && saveRes.ok) {
      wikiCompiledCount += 1
      if (!cluster.existingWiki) currentWikiCount += 1
    }
  }
  return { wikiCompiledCount }
}

function pruneBloatedCabinetPass({ rootId, vaultScope = 'session', targetOpt, softLimit = ACTIVE_DOSSIER_SOFT_LIMIT, maxMerges = 3 }) {
  let store
  try {
    store = loadArchiveStore(targetOpt)
  } catch {
    return { prunedCount: 0 }
  }
  const activeNotes = (store.items || []).filter(it => it && it.status !== 'archived' && !it.supersededBy && it.dossierKind !== 'wiki')
  if (activeNotes.length <= softLimit) return { prunedCount: 0 }

  const tokMap = new Map()
  for (const it of activeNotes) {
    tokMap.set(it.id, tokenizeArchiveBilingual(`${it.title || ''} ${it.summary || ''} ${(it.tags || []).join(' ')}`))
  }
  const clipRank = { gold: 0, silver: 1, copper: 2 }
  const pairs = []
  for (let i = 0; i < activeNotes.length; i += 1) {
    for (let j = i + 1; j < activeNotes.length; j += 1) {
      const a = activeNotes[i]
      const b = activeNotes[j]
      if (a.folder !== b.folder) continue
      const sim = tokenJaccardSim(tokMap.get(a.id), tokMap.get(b.id))
      if (sim >= 0.52) {
        const aRank = clipRank[a.paperclip] ?? 1
        const bRank = clipRank[b.paperclip] ?? 1
        const keepA = aRank !== bRank
          ? aRank < bRank
          : ((Number(a.updatedAt) || 0) !== (Number(b.updatedAt) || 0)
              ? (Number(a.updatedAt) || 0) > (Number(b.updatedAt) || 0)
              : (a.body || '').length >= (b.body || '').length)
        pairs.push({
          sim,
          keepId: keepA ? a.id : b.id,
          mergeId: keepA ? b.id : a.id,
        })
      }
    }
  }
  pairs.sort((x, y) => y.sim - x.sim)
  const touched = new Set()
  let prunedCount = 0
  for (const p of pairs) {
    if (prunedCount >= maxMerges) break
    if (touched.has(p.keepId) || touched.has(p.mergeId)) continue
    const res = mutateArchive({
      op: 'mergeDossiers',
      keepId: p.keepId,
      mergeId: p.mergeId,
      reason: '梦境漫游防胀死自动合并高度相似卷宗',
      by: 'chief',
      removeMerged: false,
      vaultScope,
      rootSessionId: rootId,
    }, targetOpt)
    if (res && res.ok) {
      touched.add(p.keepId)
      touched.add(p.mergeId)
      prunedCount += 1
    }
  }
  return { prunedCount }
}

/**
 * Managed-mode background「🌙 梦境漫游」3.0:
 * 1) Sweeps unhooked drafts, watch queue, and voice inbox;
 * 2) Audits session + global dossiers and builtin MEMORY.md entries against transcript evidence;
 * 3) Compiles topic Wiki overviews when drawers accumulate >=4 notes;
 * 4) Prunes bloated cabinets above `activeSoftLimit` via snapshot-preserving soft merge;
 * 5) Consolidates bounded domain/type clusters (`整合 N`) with atomic rollback on partial failure.
 * Strictly forbidden from writing workspace code, pinning items back to Desktop, or pushing to Lead.
 */
export async function runManagedDreamRoam(
  deps,
  {
    sessionId = '',
    maxPerVault = 6,
    voiceInboxCustomDir = '',
    memoryCustomDir = '',
    activeSoftLimit = ACTIVE_DOSSIER_SOFT_LIMIT,
    wikiMinCluster = 4,
    enableAudit = true,
    enableMemoryAudit = true,
    enableWiki = true,
    enablePrune = true,
    enableConsolidate = true,
    consolidationMinGroup = CONSOLIDATION_MIN_GROUP_SIZE,
    consolidationMaxGroup = CONSOLIDATION_MAX_GROUP_SIZE,
  } = {},
) {
  const rootId = (deps && deps.resolveRootSessionId && deps.resolveRootSessionId(sessionId)) || String(sessionId || 'global')
  let sessionProcessed = 0
  let globalProcessed = 0
  let voiceProcessed = 0
  let auditedCount = 0
  let supersededCount = 0
  let correctedCount = 0
  let globalAuditedCount = 0
  let memoryAuditedCount = 0
  let memoryCorrectedCount = 0
  let memorySupersededCount = 0
  let wikiCompiledCount = 0
  let prunedCount = 0
  let consolidatedGroups = 0
  let consolidatedSourceCount = 0
  let memoryConsolidatedGroups = 0
  let voiceDigest = null
  const cap = Math.max(1, Math.min(12, Number(maxPerVault) || 6))

  const hasOwnSession = Boolean(rootId && rootId !== 'global')
  const sessOpt = hasOwnSession ? archiveTargetForRoot(deps, rootId, { vaultScope: 'session' }) : null
  const globOpt = archiveTargetForRoot(deps, rootId, { vaultScope: 'global' })
  const extCfgDream = resolveWorkspaceConfig(loadChiefState(), rootId).externalMemory
  const projectKey = resolveProjectKey((globOpt && globOpt.cwd) || '')
  const resolvedMemDir = (memoryCustomDir && String(memoryCustomDir).trim())
    || (extCfgDream && extCfgDream.memorySlot && extCfgDream.memorySlot.vaultPath ? String(extCfgDream.memorySlot.vaultPath).trim() : '')
    || (deps && deps.sharedBoardFile && !deps.allowDefaultMemoryDir
      ? path.join(path.dirname(String(deps.sharedBoardFile)), 'dream-memory')
      : defaultChiefMemoryDir())

  const todoSessIds = []
  const alreadyHookedWatchIds = []
  let sStore = null
  if (sessOpt) {
    try {
      sStore = loadArchiveStore(sessOpt)
      const watchSet = new Set((sStore.recentlyUnpinnedWatch || []).map(w => w.id))
      for (const it of (sStore.items || [])) {
        if (!it || it.status === 'archived' || it.supersededBy) continue
        const needsWork = !it.hasHook || it.folder === 'inbox' || it.organizedBy !== 'chief' || (it.points || []).length <= 1
        if (needsWork || watchSet.has(it.id)) {
          if (needsWork) todoSessIds.push(it.id)
          else if (watchSet.has(it.id)) alreadyHookedWatchIds.push(it.id)
        }
      }
    } catch {}
  }

  const todoGlobIds = []
  let gStore = null
  try {
    gStore = loadArchiveStore(globOpt)
    for (const it of (gStore.items || [])) {
      if (!it || it.status === 'archived' || it.supersededBy) continue
      if (!it.hasHook || it.folder === 'inbox' || it.organizedBy !== 'chief' || (it.points || []).length <= 1) {
        todoGlobIds.push(it.id)
      }
    }
  } catch {}

  let pendingVoiceCount = 0
  try {
    const vList = listVoiceTranscripts({ customDir: voiceInboxCustomDir, limit: 20, sessionId: rootId })
    pendingVoiceCount = Number(vList && vList.pendingCount) || 0
  } catch {}

  let memItems = []
  try {
    memItems = listBuiltinMemoryItems(resolvedMemDir, { projectKey, scope: 'all' })
  } catch {}

  const hasSessWiki = Boolean(enableWiki && sStore && findPendingWikiClusterInfo(sStore, wikiMinCluster).clusters.length > 0)
  const hasGlobWiki = Boolean(enableWiki && gStore && findPendingWikiClusterInfo(gStore, wikiMinCluster).clusters.length > 0)
  const sessActiveCount = sStore ? (sStore.items || []).filter(it => it && it.status !== 'archived' && !it.supersededBy && it.dossierKind !== 'wiki').length : 0
  const globActiveCount = gStore ? (gStore.items || []).filter(it => it && it.status !== 'archived' && !it.supersededBy && it.dossierKind !== 'wiki').length : 0
  const hasPruneWork = Boolean(enablePrune && (sessActiveCount > activeSoftLimit || globActiveCount > activeSoftLimit))
  const hasConsolidateWork = Boolean(
    enableConsolidate && (
      (sStore && findConsolidatableDossierGroups(sStore, { vaultScope: 'session', cabinetId: sessOpt && sessOpt.cabinetId, minGroupSize: consolidationMinGroup, maxGroupSize: consolidationMaxGroup }).length > 0)
      || (gStore && findConsolidatableDossierGroups(gStore, { vaultScope: 'global', cabinetId: 'global', minGroupSize: consolidationMinGroup, maxGroupSize: consolidationMaxGroup }).length > 0)
      || findConsolidatableMemoryGroups(memItems, { projectKey, minGroupSize: consolidationMinGroup, maxGroupSize: consolidationMaxGroup }).length > 0
    ),
  )

  let cachedEvidence = null
  const getEvidenceOnce = () => {
    if (!cachedEvidence && hasOwnSession) {
      cachedEvidence = collectRawSessionEvidence(deps, { sessionId: rootId, rootId })
    }
    return cachedEvidence
  }

  let hasAuditWork = false
  const hasDupTitleIn = (items = []) => {
    const counts = new Map()
    for (const it of items) {
      if (!it || it.status === 'archived' || it.supersededBy || it.dossierKind === 'wiki') continue
      const tk = normalizeArchiveTitleKey(it.title)
      if (tk) counts.set(tk, (counts.get(tk) || 0) + 1)
    }
    return [...counts.values()].some(c => c >= 2)
  }
  const hasEditableMem = memItems.some(it => it && it.status !== 'archived' && !it.supersededBy && canOriginOverwrite(it.origin || 'user', 'shared').allowed)
  if ((enableAudit || enableMemoryAudit) && hasOwnSession) {
    const sessNotes = sStore ? (sStore.items || []).filter(it => it && it.status !== 'archived' && !it.supersededBy && it.dossierKind !== 'wiki') : []
    const globNotes = gStore ? (gStore.items || []).filter(it => it && it.status !== 'archived' && !it.supersededBy && it.dossierKind !== 'wiki') : []
    const hasDup = enableAudit && (hasDupTitleIn(sessNotes) || hasDupTitleIn(globNotes))
    const hasUnaudited = (enableAudit && (
      sessNotes.some(it => !it.lastAuditedAt || (Number(it.updatedAt) || 0) > Number(it.lastAuditedAt))
      || globNotes.some(it => !it.lastAuditedAt || (Number(it.updatedAt) || 0) > Number(it.lastAuditedAt))
    )) || (enableMemoryAudit && hasEditableMem)
    const ev = hasUnaudited ? getEvidenceOnce() : null
    hasAuditWork = hasDup || Boolean(ev && ev.hasTranscript)
  }

  if (
    !todoSessIds.length &&
    !todoGlobIds.length &&
    !alreadyHookedWatchIds.length &&
    !pendingVoiceCount &&
    !hasSessWiki &&
    !hasGlobWiki &&
    !hasPruneWork &&
    !hasAuditWork &&
    !hasConsolidateWork
  ) {
    return {
      ok: true,
      roamed: 0,
      sessionProcessed: 0,
      globalProcessed: 0,
      voiceProcessed: 0,
      auditedCount: 0,
      supersededCount: 0,
      correctedCount: 0,
      globalAuditedCount: 0,
      memoryAuditedCount: 0,
      memoryCorrectedCount: 0,
      memorySupersededCount: 0,
      wikiCompiledCount: 0,
      prunedCount: 0,
      consolidatedGroups: 0,
      consolidatedSourceCount: 0,
      memoryConsolidatedGroups: 0,
    }
  }

  const dreamWorkId = getChiefActiveWork(rootId)
    ? ''
    : beginChiefActiveWork(rootId, { tone: 'dream', tab: 'archive', label: '🌙 助手正在梦境漫游 3.0 · 全域纠错、聚类整合与归整卷宗中...' })

  if (hasOwnSession) {
    try {
      mutateChiefState((s) => {
        const ws = ensureWorkspace(s, rootId)
        if (!ws.runtimeGuard || typeof ws.runtimeGuard !== 'object') ws.runtimeGuard = {}
        ws.runtimeGuard.lastDreamRoamAt = Date.now()
      })
    } catch {}
  }

  emitChiefLifecycleEvent('chief:dream-state', {
    sessionId: rootId,
    state: 'running',
  })

  try {
    if (alreadyHookedWatchIds.length && sessOpt) {
      try {
        mutateArchive({ op: 'clearUnpinnedWatch', ids: alreadyHookedWatchIds, vaultScope: 'session' }, sessOpt)
      } catch {}
    }
    if (pendingVoiceCount > 0) {
      const voiceCallLlm = resolveDreamLlmFn(deps, rootId)
      voiceDigest = await digestVoiceInboxForDreamRoam({
        rawCfg: extCfgDream,
        sessionId: rootId,
        customDir: voiceInboxCustomDir,
        memoryDir: resolvedMemDir,
        callLlm: voiceCallLlm,
        upsertArchiveFn: buildChiefArchiveUpsertFn(deps, rootId),
        maxItems: Math.max(6, cap),
      }).catch(() => null)
      if (voiceDigest && voiceDigest.ok) {
        voiceProcessed = Number(voiceDigest.processedCount) || 0
      }
    }
    if (todoSessIds.length && hasOwnSession) {
      const res = await organizeArchivesWithChief(deps, {
        sessionId: rootId,
        vaultScope: 'session',
        ids: todoSessIds.slice(0, cap),
        reasonKind: 'dream_roam',
        quiet: true,
        instruction: '🌙 梦境漫游归整：请仅对尚未分类/未织钩子或刚撤下桌面的本局卷宗进行分拣入屉并提炼 hookKeywords/hookCue，严禁擅自改代码或回推桌面。',
      }).catch(() => null)
      if (res && res.ok) sessionProcessed = Number(res.updatedCount) || 0
    }
    if (todoGlobIds.length) {
      const res = await organizeArchivesWithChief(deps, {
        sessionId: rootId,
        vaultScope: 'global',
        ids: todoGlobIds.slice(0, cap),
        reasonKind: 'dream_roam',
        quiet: true,
        instruction: '🌙 梦境漫游归整：请为新入全局柜的零散草稿轻拢分类并织就轻量钩子，供后续全局索引备查。',
      }).catch(() => null)
      if (res && res.ok) globalProcessed = Number(res.updatedCount) || 0
    }

    const dreamEvidence = (enableAudit || enableMemoryAudit) && hasOwnSession ? getEvidenceOnce() : null
    if (enableAudit && hasOwnSession && sessOpt) {
      const aSess = await auditDossiersAgainstTranscript(deps, { rootId, vaultScope: 'session', targetOpt: sessOpt, evidence: dreamEvidence }).catch(() => null)
      if (aSess) {
        auditedCount += aSess.auditedCount || 0
        supersededCount += aSess.supersededCount || 0
        correctedCount += aSess.correctedCount || 0
      }
      const aGlob = await auditDossiersAgainstTranscript(deps, { rootId, vaultScope: 'global', targetOpt: globOpt, evidence: dreamEvidence }).catch(() => null)
      if (aGlob) {
        globalAuditedCount += aGlob.auditedCount || 0
        auditedCount += aGlob.auditedCount || 0
        supersededCount += aGlob.supersededCount || 0
        correctedCount += aGlob.correctedCount || 0
      }
    }

    if (enableMemoryAudit && hasOwnSession && dreamEvidence && dreamEvidence.hasTranscript) {
      const callLlm = resolveDreamLlmFn(deps, rootId)
      const memAuditRes = await auditBuiltinMemoriesAgainstTranscript({
        evidence: dreamEvidence,
        customDir: resolvedMemDir,
        projectKey,
        callLlm,
      }).catch(() => null)
      if (memAuditRes) {
        memoryAuditedCount += memAuditRes.auditedCount || 0
        memoryCorrectedCount += memAuditRes.correctedCount || 0
        memorySupersededCount += memAuditRes.supersededCount || 0
      }
    }

    if (enableWiki) {
      if (hasOwnSession && sessOpt) {
        const wSess = await compileTopicWikiPass(deps, { rootId, vaultScope: 'session', targetOpt: sessOpt, minClusterSize: wikiMinCluster }).catch(() => null)
        if (wSess) wikiCompiledCount += wSess.wikiCompiledCount || 0
      }
      const wGlob = await compileTopicWikiPass(deps, { rootId, vaultScope: 'global', targetOpt: globOpt, minClusterSize: wikiMinCluster }).catch(() => null)
      if (wGlob) wikiCompiledCount += wGlob.wikiCompiledCount || 0
    }
    if (enablePrune) {
      if (hasOwnSession && sessOpt) {
        const pSess = pruneBloatedCabinetPass({ rootId, vaultScope: 'session', targetOpt: sessOpt, softLimit: activeSoftLimit })
        prunedCount += pSess.prunedCount || 0
      }
      const pGlob = pruneBloatedCabinetPass({ rootId, vaultScope: 'global', targetOpt: globOpt, softLimit: activeSoftLimit })
      prunedCount += pGlob.prunedCount || 0
    }
    if (enableConsolidate) {
      if (hasOwnSession && sessOpt) {
        const cSess = await consolidateCabinetDossiersPass(deps, {
          rootId,
          vaultScope: 'session',
          targetOpt: sessOpt,
          minGroupSize: consolidationMinGroup,
          maxGroupSize: consolidationMaxGroup,
        }).catch(() => null)
        if (cSess) {
          consolidatedGroups += cSess.consolidatedGroups || 0
          consolidatedSourceCount += cSess.consolidatedSourceCount || 0
        }
      }
      const cGlob = await consolidateCabinetDossiersPass(deps, {
        rootId,
        vaultScope: 'global',
        targetOpt: globOpt,
        minGroupSize: consolidationMinGroup,
        maxGroupSize: consolidationMaxGroup,
      }).catch(() => null)
      if (cGlob) {
        consolidatedGroups += cGlob.consolidatedGroups || 0
        consolidatedSourceCount += cGlob.consolidatedSourceCount || 0
      }
      const cMem = await consolidateBuiltinMemoriesPass({
        customDir: resolvedMemDir,
        projectKey,
        minGroupSize: consolidationMinGroup,
        maxGroupSize: consolidationMaxGroup,
      }).catch(() => null)
      if (cMem) {
        memoryConsolidatedGroups += cMem.consolidatedGroups || 0
      }
    }

    try {
      void notifyDreamOrIdleAsync(extCfgDream, {
        sessionId: rootId,
        workspaceCwd: (globOpt && globOpt.cwd) || '',
        projectKey,
        reason: 'dream_roam',
      })
    } catch {}
    const totalAuditMutated = supersededCount + correctedCount + memoryCorrectedCount + memorySupersededCount
    return {
      ok: true,
      roamed: sessionProcessed + globalProcessed + voiceProcessed + totalAuditMutated + wikiCompiledCount + prunedCount + consolidatedGroups + memoryConsolidatedGroups,
      sessionProcessed,
      globalProcessed,
      voiceProcessed,
      auditedCount,
      supersededCount: supersededCount + correctedCount,
      correctedCount,
      globalAuditedCount,
      memoryAuditedCount,
      memoryCorrectedCount,
      memorySupersededCount,
      wikiCompiledCount,
      prunedCount,
      consolidatedGroups,
      consolidatedSourceCount,
      memoryConsolidatedGroups,
      ...(voiceDigest ? { voiceDigest } : {}),
    }
  } finally {
    if (dreamWorkId) endChiefActiveWork(rootId, dreamWorkId)
    emitChiefLifecycleEvent('chief:dream-state', {
      sessionId: rootId,
      state: 'idle',
    })
  }
}
