/**
 * archive-dossiers.js
 *
 * Working dossier CRUD, session/global diffing, search, AI curations, and cross-session copy.
 */


import fs from 'node:fs'
import {
  POINTS_CAP,
  ACTIVE_DOSSIER_SOFT_LIMIT,
  SECRET_PATTERN,
  cleanMultiline,
  normalizeDossierKind,
  normalizeCompiledFrom,
  normalizeDesktopCapacity,
  archiveDerivedIndexPath,
  nextId,
  str,
  clamp,
  normalizeVaultScope,
  cleanRootSessionId,
  resolveTargetOpts,
  withRootScope,
  globalChiefVaultFilePath,
  computeEntryContentHash,
  normalizeFolder,
  normalizePoint,
  normalizeTags,
  normalizeArchiveHistory,
  estimateArchiveTokens,
  deriveHookFromStructuredItem,
  normalizeArchiveItem,
  registerArchiveMutatorHook,
} from './archive-core.js'
import { canOriginOverwrite, normalizeConsolidatedFrom } from './memory-lifecycle.js'
import { markDerivedIndexDirty } from './memory-retrieval.js'
import {
  ensureProjectCabinet,
  listProjectCabinets,
  loadGlobalVaultRaw,
  loadArchiveStore,
  saveArchiveStore,
  withArchiveLock,
} from './archive-cabinets.js'
import { listPrecipitatedHeaders } from './archive-precipitated.js'
import {
  computeSessionGlobalDiff,
  getThreeTierArchiveCounts,
  computeArchiveViewerStatus,
  buildDesktopSummary,
  buildPrecipitatedFolderMeta,
  collectArchiveLinksForItem,
  computeArchiveRelations,
  scoreAndRankArchiveItems,
} from './dossier-ranking.js'
import {
  pushArchiveHistorySnapshot,
  removeWatchEntry,
  mutateArchive,
} from './dossier-mutations.js'

/**
 * 0-Token Guard for System Global Vault:
 * Returns ONLY entries the User explicitly mounted for Chief in THIS conversation (`chiefMountedSessions`).
 * By default returns `[]` without reading or leaking anything into conversation context.
 */
export function getChiefMountedGlobalForSession(rootSessionId = '', targetOpt) {
  const sid = cleanRootSessionId(rootSessionId)
  if (!sid) return []
  const file = globalChiefVaultFilePath(targetOpt)
  if (!fs.existsSync(file)) return []
  const store = loadGlobalVaultRaw(targetOpt)
  return store.items.filter(it => Array.isArray(it.chiefMountedSessions) && it.chiefMountedSessions.includes(sid))
}

/**
 * Returns ONLY System Global Vault entries explicitly placed onto THIS session's desk (`takenOutSessions`),
 * so both Lead & Chief emphasize them in prompt context while sealed global entries stay hidden from Lead.
 */
export function getTakenOutGlobalForSession(rootSessionId = '', targetOpt) {
  const sid = cleanRootSessionId(rootSessionId)
  if (!sid) return []
  const file = globalChiefVaultFilePath(targetOpt)
  if (!fs.existsSync(file)) return []
  const store = loadGlobalVaultRaw(targetOpt)
  return store.items.filter(it => Array.isArray(it.takenOutSessions) && it.takenOutSessions.includes(sid))
}

/**
 * Computes bidirectional diff between the active conversation's Local Session Cabinet and the System Global Vault.
 */

export function listArchiveHeaders(rootSessionId = '', opts = {}, targetOpt) {
  const sid = cleanRootSessionId(rootSessionId || (opts && (opts.rootSessionId || opts.sessionId)))
  const requestedScope = normalizeVaultScope((opts && (opts.vaultScope || opts.scope)) || (targetOpt && typeof targetOpt === 'object' && (targetOpt.vaultScope || targetOpt.scope)))
  const baseTarget = targetOpt !== undefined
    ? (typeof targetOpt === 'string'
      ? { customSharedBoardFile: targetOpt, cwd: opts && opts.cwd, projectKey: opts && opts.projectKey, cabinetId: opts && opts.cabinetId, vaultScope: requestedScope }
      : { ...opts, ...targetOpt, vaultScope: requestedScope })
    : { ...(opts || {}), vaultScope: requestedScope }
  const target = withRootScope(baseTarget, sid)
  const isGlobalReq = requestedScope === 'global'
  const cabInfo = listProjectCabinets(target)
  const store = isGlobalReq ? loadGlobalVaultRaw(baseTarget) : loadArchiveStore(target)
  const globalVault = isGlobalReq ? store : loadGlobalVaultRaw(baseTarget)
  const sessionStore = isGlobalReq
    ? (sid ? loadArchiveStore({ customSharedBoardFile: baseTarget.customSharedBoardFile, cwd: baseTarget.cwd, projectKey: baseTarget.projectKey, rootSessionId: sid, vaultScope: 'session' }) : { items: [], unboundSession: true })
    : store
  const diff = computeSessionGlobalDiff(
    sessionStore && !sessionStore.unboundSession ? sessionStore.items : [],
    globalVault.items,
    sid,
  )

  const needle = String((opts && opts.query) || '').trim().toLowerCase()
  const folderFilter = String((opts && opts.folder) || '').trim()
  const clipFilter = String((opts && opts.paperclip) || '').trim()
  const statusFilter = String((opts && opts.status) || 'all').trim().toLowerCase()

  const clipRank = { gold: 0, silver: 1, copper: 2 }
  const sorted = store.items.slice().sort((a, b) => {
    const aArch = a.status === 'archived' ? 1 : 0
    const bArch = b.status === 'archived' ? 1 : 0
    if (aArch !== bArch) return aArch - bArch
    const aPinned = isGlobalReq
      ? (sid && Array.isArray(a.chiefMountedSessions) && a.chiefMountedSessions.includes(sid) ? 0 : 1)
      : (sid && Array.isArray(a.takenOutSessions) && a.takenOutSessions.includes(sid) ? 0 : 1)
    const bPinned = isGlobalReq
      ? (sid && Array.isArray(b.chiefMountedSessions) && b.chiefMountedSessions.includes(sid) ? 0 : 1)
      : (sid && Array.isArray(b.takenOutSessions) && b.takenOutSessions.includes(sid) ? 0 : 1)
    if (aPinned !== bPinned) return aPinned - bPinned
    const cDiff = (clipRank[a.paperclip] ?? 1) - (clipRank[b.paperclip] ?? 1)
    if (cDiff !== 0) return cDiff
    return (b.updatedAt || 0) - (a.updatedAt || 0)
  })

  let filtered
  if (!needle) {
    filtered = sorted.filter((it) => {
      if (folderFilter && it.folder !== folderFilter) return false
      if (clipFilter && it.paperclip !== clipFilter) return false
      if (statusFilter === 'active' && it.status === 'archived') return false
      if (statusFilter === 'archived' && it.status !== 'archived') return false
      return true
    })
  } else {
    const preFiltered = sorted.filter((it) => {
      if (folderFilter && it.folder !== folderFilter) return false
      if (clipFilter && it.paperclip !== clipFilter) return false
      if (statusFilter === 'active' && it.status === 'archived') return false
      if (statusFilter === 'archived' && it.status !== 'archived') return false
      return true
    })
    const ranked = scoreAndRankArchiveItems(
      { ...store, items: preFiltered },
      String((opts && opts.query) || ''),
      { folder: '', limit: preFiltered.length || 500, includeArchived: statusFilter !== 'active', includeExpired: true },
    )
    const byId = new Map(preFiltered.map(it => [it.id, it]))
    filtered = (Array.isArray(ranked.hits) ? ranked.hits : [])
      .map(h => byId.get(h.id))
      .filter(Boolean)
  }

  const countsByFolder = {}
  const goldByFolder = {}
  for (const it of store.items) {
    countsByFolder[it.folder] = (countsByFolder[it.folder] || 0) + 1
    if (it.paperclip === 'gold') {
      goldByFolder[it.folder] = (goldByFolder[it.folder] || 0) + 1
    }
  }

  const folders = store.folders.map(f => ({
    ...f,
    count: countsByFolder[f.id] || 0,
    goldCount: goldByFolder[f.id] || 0,
  }))

  const activeScopeName = isGlobalReq ? 'global' : 'session'
  const headers = filtered.map((it) => {
    const diffEntry = (isGlobalReq ? diff.globalDiffMap.get(it.id) : diff.sessionDiffMap.get(it.id)) || {}
    return {
      id: it.id,
      originId: it.originId || '',
      originGlobalId: it.originGlobalId || '',
      title: it.title,
      summary: it.summary,
      folder: it.folder,
      paperclip: it.paperclip,
      tags: it.tags,
      cold: true,
      hasHook: Boolean(it.hasHook),
      hookKeywords: Array.isArray(it.hookKeywords) ? it.hookKeywords : [],
      hookCue: it.hookCue || '',
      estimatedTokens: estimateArchiveTokens(it),
      takenOut: Boolean(sid && Array.isArray(it.takenOutSessions) && it.takenOutSessions.includes(sid)),
      chiefMounted: Boolean(isGlobalReq && sid && Array.isArray(it.chiefMountedSessions) && it.chiefMountedSessions.includes(sid)),
      leadPulled: Boolean(!isGlobalReq && sid && Array.isArray(it.leadPulledSessions) && it.leadPulledSessions.includes(sid)),
      chiefPulled: Boolean(sid && Array.isArray(it.chiefPulledSessions) && it.chiefPulledSessions.includes(sid)),
      chiefDelivered: Boolean(sid && Array.isArray(it.chiefDeliveredSessions) && it.chiefDeliveredSessions.includes(sid)),
      viewerStatus: computeArchiveViewerStatus(it, sid, activeScopeName),
      diffStatus: diffEntry.diffStatus || (isGlobalReq ? (sid ? 'global_only' : 'unbound') : 'local_only'),
      matchedGlobalId: !isGlobalReq ? (diffEntry.matchedGlobalId || '') : '',
      matchedSessionItemId: isGlobalReq ? (diffEntry.matchedSessionItemId || '') : '',
      contentHash: it.contentHash || computeEntryContentHash(it),
      dossierKind: it.dossierKind || 'note',
      supersededBy: it.supersededBy || '',
      supersededReason: it.supersededReason || '',
      compiledFrom: Array.isArray(it.compiledFrom) ? it.compiledFrom : [],
      lastAuditedAt: Number(it.lastAuditedAt) || 0,
      status: it.status || 'active',
      archivedAt: Number(it.archivedAt) || 0,
      archivedReason: it.archivedReason || '',
      origin: it.origin || 'shared',
      evidence: it.evidence || 'recorded',
      slot: it.slot || '',
      importance: Number.isFinite(Number(it.importance)) ? Number(it.importance) : 0.5,
      ttlCategory: it.ttlCategory || 'factual',
      hitCount: Number(it.hitCount) || 0,
      consolidatedFrom: Array.isArray(it.consolidatedFrom) ? it.consolidatedFrom : [],
      sourceRef: it.sourceRef || '',
      organizedBy: it.organizedBy,
      pointCount: Array.isArray(it.points) ? it.points.length : 0,
      pointPreviews: (Array.isArray(it.points) ? it.points : []).slice(0, 4).map(p => p.title),
      bodyLength: (it.body || '').length,
      updatedAt: it.updatedAt,
      createdAt: it.createdAt,
    }
  })

  const includePrecipitated = Boolean(opts && opts.includePrecipitated)
  const precipitated = includePrecipitated
    ? listPrecipitatedHeaders(cabInfo.projectKey, sid, target)
    : undefined
  const precipitatedFolders = includePrecipitated ? buildPrecipitatedFolderMeta(precipitated) : undefined
  const desktop = buildDesktopSummary(sid, sessionStore, globalVault)
  const counts = (opts && opts.includeCounts !== false)
    ? getThreeTierArchiveCounts(sid, (opts && opts.flippedIds) || [], baseTarget)
    : undefined

  const hookedCount = store.items.filter(it => it.status !== 'archived' && it.hasHook).length
  const wikiCount = store.items.filter(it => it.status !== 'archived' && it.dossierKind === 'wiki' && !it.supersededBy).length
  const supersededCount = store.items.filter(it => Boolean(it.supersededBy)).length
  const archivedCount = store.items.filter(it => it.status === 'archived').length
  const activeNoteCount = store.items.filter(it => it.status !== 'archived' && it.dossierKind !== 'wiki' && !it.supersededBy).length
  const viewerSummary = isGlobalReq
    ? {
        scope: 'global',
        hookedCount,
        totalCount: store.items.length,
        label: `🌐 全局档案柜：主会话默认隔离 · ${hookedCount}/${store.items.length} 份已织就钩子（助手见钩可拉）`,
      }
    : {
        scope: 'session',
        hookedCount,
        totalCount: store.items.length,
        label: `🗂️ 本局档案柜：助手随时可读 · ${hookedCount}/${store.items.length} 份已织就钩子（主代理见钩可拉）`,
      }

  return {
    ok: true,
    scope: isGlobalReq ? 'global' : (cabInfo.vaultScope || cabInfo.scope || 'session'),
    vaultScope: isGlobalReq ? 'global' : (cabInfo.vaultScope || cabInfo.scope || 'session'),
    isSystemGlobalVault: isGlobalReq,
    unboundSession: isGlobalReq ? false : Boolean(cabInfo.unboundSession),
    rootSessionId: sid,
    projectKey: isGlobalReq ? 'global' : cabInfo.projectKey,
    activeCabinetId: isGlobalReq ? '' : cabInfo.activeCabinetId,
    cabinets: isGlobalReq ? [] : cabInfo.cabinets,
    totalCount: store.items.length,
    wikiCount,
    supersededCount,
    archivedCount,
    activeNoteCount,
    activeSoftLimit: ACTIVE_DOSSIER_SOFT_LIMIT,
    bloatWarning: activeNoteCount > ACTIVE_DOSSIER_SOFT_LIMIT,
    takenOutCount: desktop.pinnedDocuments.length,
    desktop,
    viewerSummary,
    recentlyUnpinnedWatch: desktop.recentlyUnpinnedWatch,
    diffSummary: diff.summary,
    folders,
    items: headers,
    ...(precipitated !== undefined ? { precipitated, precipitatedFolders, precipitatedViewerSummary: { scope: 'precipitated', label: '🧊 冷藏档案柜：仅人类可见（钩子专供人类速览 · 主会话与助手均 0 Token 隔离）' } } : {}),
    ...(counts !== undefined ? { counts } : {}),
  }
}


export function getArchiveDetail(idOrTitle = '', rootSessionId = '', targetOpt) {
  const target = String(idOrTitle || '').trim()
  if (!target) return { ok: false, error: 'archive id or title required' }
  const base = resolveTargetOpts(targetOpt)
  const sid = cleanRootSessionId(base.rootSessionId || rootSessionId)
  const isGlobal = base.vaultScope === 'global'
  const resolved = ensureProjectCabinet(withRootScope(targetOpt, sid))
  if (!isGlobal && resolved.unboundSession) {
    return { ok: false, error: '当前为空白新对话，尚未建立本会话档案柜' }
  }
  const store = isGlobal ? loadGlobalVaultRaw(targetOpt) : loadArchiveStore(withRootScope(targetOpt, sid))
  const hit = store.items.find(it => it.id === target)
    || store.items.find(it => it.title === target)
    || store.items.find(it => it.title.toLowerCase().includes(target.toLowerCase()))
  if (!hit) return { ok: false, error: '未找到工程档案：' + target }

  const relations = computeArchiveRelations(store.items, hit)
  return {
    ok: true,
    vaultScope: isGlobal ? 'global' : (resolved.vaultScope || 'session'),
    isSystemGlobalVault: isGlobal,
    item: {
      id: hit.id,
      originId: hit.originId || '',
      originGlobalId: hit.originGlobalId || '',
      title: hit.title,
      summary: hit.summary,
      folder: hit.folder,
      paperclip: hit.paperclip,
      tags: hit.tags,
      links: collectArchiveLinksForItem(hit.links, hit.body, hit.points),
      history: normalizeArchiveHistory(hit.history),
      relations,
      cold: hit.cold,
      takenOut: Boolean(sid && Array.isArray(hit.takenOutSessions) && hit.takenOutSessions.includes(sid)),
      chiefMounted: Boolean(isGlobal && sid && Array.isArray(hit.chiefMountedSessions) && hit.chiefMountedSessions.includes(sid)),
      hasHook: Boolean(hit.hasHook),
      hookKeywords: Array.isArray(hit.hookKeywords) ? hit.hookKeywords : [],
      hookCue: hit.hookCue || '',
      estimatedTokens: estimateArchiveTokens(hit),
      viewerStatus: computeArchiveViewerStatus(hit, sid, isGlobal ? 'global' : 'session'),
      organizedBy: hit.organizedBy,
      points: hit.points,
      body: hit.body,
      contentHash: hit.contentHash || computeEntryContentHash(hit),
      dossierKind: hit.dossierKind || 'note',
      supersededBy: hit.supersededBy || '',
      supersededReason: hit.supersededReason || '',
      compiledFrom: Array.isArray(hit.compiledFrom) ? hit.compiledFrom : [],
      lastAuditedAt: Number(hit.lastAuditedAt) || 0,
      status: hit.status || 'active',
      archivedAt: Number(hit.archivedAt) || 0,
      archivedReason: hit.archivedReason || '',
      origin: hit.origin || 'shared',
      evidence: hit.evidence || 'recorded',
      slot: hit.slot || '',
      importance: Number.isFinite(Number(hit.importance)) ? Number(hit.importance) : 0.5,
      ttlCategory: hit.ttlCategory || 'factual',
      hitCount: Number(hit.hitCount) || 0,
      consolidatedFrom: Array.isArray(hit.consolidatedFrom) ? hit.consolidatedFrom : [],
      sourceRef: hit.sourceRef || '',
      by: hit.by,
      createdAt: hit.createdAt,
      updatedAt: hit.updatedAt,
    },
  }
}

/**
 * Strictly returns ONLY dossiers explicitly taken out onto the current session desk
 * FROM THIS CONVERSATION'S SESSION CABINET. NEVER reads Global Cabinet or `precipitated`!
 */
export function getTakenOutArchivesForSession(rootSessionId = '', targetOpt) {
  const sid = cleanRootSessionId(rootSessionId)
  if (!sid) return []
  const base = resolveTargetOpts(targetOpt)
  const store = loadArchiveStore({
    customSharedBoardFile: base.customSharedBoardFile,
    cwd: base.cwd,
    projectKey: base.projectKey,
    cabinetId: base.cabinetId,
    rootSessionId: sid,
    vaultScope: 'session',
  })
  if (store.unboundSession) return []
  const cap = normalizeDesktopCapacity({ maxItems: store.desktopMaxItems })
  return store.items
    .filter(it => Array.isArray(it.takenOutSessions) && it.takenOutSessions.includes(sid))
    .sort((a, b) => {
      const aPin = Number(a?.desktopMeta?.[sid]?.pinnedAt || a.updatedAt || 0)
      const bPin = Number(b?.desktopMeta?.[sid]?.pinnedAt || b.updatedAt || 0)
      return bPin - aPin
    })
    .slice(0, cap.maxItems)
}


export function searchArchives(query = '', opts = {}, targetOpt) {
  const rawTarget = targetOpt !== undefined
    ? (typeof targetOpt === 'string'
      ? { customSharedBoardFile: targetOpt, vaultScope: 'session' }
      : { ...targetOpt, vaultScope: 'session' })
    : (opts && (opts.cwd || opts.projectKey || opts.cabinetId || opts.customSharedBoardFile || opts.rootSessionId || opts.sessionId)
      ? { ...opts, vaultScope: 'session' }
      : { vaultScope: 'session' })
  const store = loadArchiveStore(rawTarget)
  if (store.unboundSession) {
    return { ok: true, totalArchives: 0, matchCount: 0, hits: [], unboundSession: true }
  }
  const ranked = scoreAndRankArchiveItems(store, query, { ...opts, indexTarget: rawTarget })
  if (opts && opts.explicitToolHit === true && Array.isArray(ranked.hits) && ranked.hits.length > 0) {
    const hitIds = [...new Set(ranked.hits.map(h => h.id).filter(Boolean))]
    if (hitIds.length > 0) {
      try { mutateArchive({ op: 'reinforce', ids: hitIds }, rawTarget) } catch {}
    }
  }
  return {
    ok: true,
    ...ranked,
  }
}

/** On-demand search strictly for Chief (`askChief`) across the System Global Cold Vault (`global-vault/vault-chief-global.json`).
 * NEVER exposed to Lead/Subagent `chief_board` tools. */
export function searchGlobalVaultForChief(query = '', opts = {}, targetOpt) {
  const rawTarget = targetOpt !== undefined
    ? (typeof targetOpt === 'string' ? { customSharedBoardFile: targetOpt, vaultScope: 'global' } : { ...targetOpt, vaultScope: 'global' })
    : { ...(opts || {}), vaultScope: 'global' }
  const store = loadGlobalVaultRaw(rawTarget)
  const ranked = scoreAndRankArchiveItems(store, query, { ...opts, indexTarget: rawTarget })
  if (opts && opts.explicitToolHit === true && Array.isArray(ranked.hits) && ranked.hits.length > 0) {
    const hitIds = [...new Set(ranked.hits.map(h => h.id).filter(Boolean))]
    if (hitIds.length > 0) {
      try { mutateArchive({ op: 'reinforce', ids: hitIds }, rawTarget) } catch {}
    }
  }
  return {
    ok: true,
    vaultScope: 'global',
    isSystemGlobalVault: true,
    ...ranked,
  }
}


export function applyChiefArchiveCurations(curations = [], newFolders = [], targetOpt) {
  if (!Array.isArray(curations) || !curations.length) return { updatedCount: 0 }
  return withArchiveLock(targetOpt, (_file, resolved) => {
    const base = resolveTargetOpts(targetOpt)
    const lockTarget = {
      ...base,
      cabinetId: resolved.cabinetId,
      projectKey: resolved.projectKey,
      rootSessionId: resolved.rootSessionId || base.rootSessionId,
      vaultScope: resolved.vaultScope || base.vaultScope,
    }
    const store = loadArchiveStore(lockTarget)
    if (Array.isArray(newFolders)) {
      newFolders.forEach((nf, idx) => {
        if (!nf || !nf.id) return
        const cleanId = String(nf.id).trim().slice(0, 48)
        if (!cleanId) return
        const existing = store.folders.find(f => f.id === cleanId)
        if (existing) {
          if (nf.label) existing.label = clamp(nf.label, 40)
          if (nf.hint) existing.hint = clamp(nf.hint, 100)
        } else {
          const created = normalizeFolder({
            id: cleanId,
            label: nf.label || cleanId,
            hint: nf.hint || '由 DSH 助手整理归纳的工程档案抽屉',
            accent: nf.accent || '#06b6d4',
            order: 52 + idx,
          })
          if (created) store.folders.push(created)
        }
      })
    }

    let updatedCount = 0
    const skippedProtectedIds = []
    for (const c of curations) {
      if (!c || !c.id) continue
      const target = store.items.find(it => it.id === c.id)
      if (!target) continue
      const enforceOrigin = Boolean(c.respectUserOrigin || c.callerOrigin)
      if (enforceOrigin) {
        const auth = canOriginOverwrite(target.origin || 'shared', c.callerOrigin || 'ai')
        if (!auth.allowed) {
          skippedProtectedIds.push(target.id)
          continue
        }
      }
      pushArchiveHistorySnapshot(target, c.by || 'chief')
      if (typeof c.folder === 'string' && c.folder.trim()) {
        const fId = c.folder.trim().slice(0, 48)
        target.folder = fId
        if (c.folderLabel && !store.folders.some(f => f.id === fId)) {
          const created = normalizeFolder({
            id: fId,
            label: c.folderLabel,
            hint: '由 DSH 助手整理建立的工程抽屉',
            accent: '#06b6d4',
          })
          if (created) store.folders.push(created)
        }
      }
      if (['gold', 'silver', 'copper'].includes(c.paperclip)) {
        target.paperclip = c.paperclip
      }
      if (c.dossierKind !== undefined) {
        target.dossierKind = normalizeDossierKind(c.dossierKind)
      }
      if (c.supersededBy !== undefined) {
        target.supersededBy = str(c.supersededBy, '').trim().slice(0, 80)
      }
      if (c.supersededReason !== undefined) {
        target.supersededReason = clamp(c.supersededReason || '', 160)
      }
      if (Array.isArray(c.compiledFrom)) {
        target.compiledFrom = normalizeCompiledFrom(c.compiledFrom)
      }
      if (Array.isArray(c.consolidatedFrom)) {
        target.consolidatedFrom = normalizeConsolidatedFrom(c.consolidatedFrom)
      }
      if (c.lastAuditedAt !== undefined) {
        target.lastAuditedAt = Number(c.lastAuditedAt) || 0
      }
      if (typeof c.summary === 'string' && c.summary.trim()) {
        target.summary = clamp(c.summary, 140)
      }
      if (typeof c.body === 'string' && c.body.trim()) {
        const cleanBody = cleanMultiline(c.body, 30000)
        if (!SECRET_PATTERN.test(cleanBody)) {
          target.body = cleanBody
        }
      }
      if (c.status === 'archived') {
        target.status = 'archived'
        target.archivedAt = Number(c.archivedAt) || Date.now()
        target.archivedReason = clamp(c.archivedReason || '梦境漫游归档', 160)
      }
      if (Array.isArray(c.tags) && c.tags.length) {
        target.tags = normalizeTags(c.tags)
      }
      if (Array.isArray(c.points) && c.points.length) {
        const validPts = c.points.map((p, idx) => normalizePoint(p, idx)).filter(Boolean).slice(0, POINTS_CAP)
        if (validPts.length) {
          target.points = validPts
        }
      }
      target.links = collectArchiveLinksForItem(target.links || [], target.body, target.points)
      target.contentHash = computeEntryContentHash(target)
      const hook = deriveHookFromStructuredItem({
        ...target,
        ...(Array.isArray(c.hookKeywords) ? { hookKeywords: c.hookKeywords } : {}),
        ...(typeof c.hookCue === 'string' && c.hookCue.trim() ? { hookCue: c.hookCue.trim() } : {}),
      }, true)
      target.hasHook = hook.hasHook
      target.hookKeywords = hook.hookKeywords
      target.hookCue = hook.hookCue
      target.organizedBy = 'chief'
      target.updatedAt = Date.now()
      if (target.folder !== 'inbox' || c.clearUnpinnedWatch) {
        removeWatchEntry(store, target.id)
      }
      updatedCount += 1
    }

    if (updatedCount > 0) {
      saveArchiveStore(store, lockTarget)
      const cabKey = lockTarget.vaultScope === 'global' ? 'global' : (lockTarget.cabinetId || 'cabinet')
      markDerivedIndexDirty(archiveDerivedIndexPath(cabKey, lockTarget))
    }
    return { updatedCount, skippedProtectedIds }
  })
}

/* --------------------- Cross-Session Handoff Archive Copy (Never Precipitated) */

/**
 * Transfers ONLY active cabinet dossiers selected by `policy`:
 * - `'none'`: zero transfers
 * - `'mounted'`: only dossiers explicitly taken out on `fromRootSessionId` (`takenOutSessions`)
 * - `'drawer'`: dossiers inside `drawer` folder in source cabinet
 * - `'all'`: all dossiers in source active cabinet
 * Strictly NEVER reads or transfers `precipitated/<projectKey>.json`!
 */
export function copyArchivesBetweenSessionsOrCabinets({
  fromRootSessionId = '',
  toRootSessionId = '',
  fromCwd = '',
  toCwd = '',
  fromCabinetId = '',
  toCabinetId = '',
  policy = 'none',
  drawer = '',
  customSharedBoardFile = '',
}) {
  const mode = ['none', 'mounted', 'drawer', 'all'].includes(policy) ? policy : 'none'
  const fromSid = str(fromRootSessionId, '').trim()
  const toSid = str(toRootSessionId, '').trim()
  if (mode === 'none' || !fromSid || !toSid) {
    return { ok: true, policy: mode, transferredCount: 0, mountedCount: 0 }
  }

  const srcTarget = {
    customSharedBoardFile,
    cwd: fromCwd,
    cabinetId: fromCabinetId,
    rootSessionId: fromSid,
    vaultScope: 'session',
  }
  const dstTarget = {
    customSharedBoardFile,
    cwd: toCwd || fromCwd,
    cabinetId: toCabinetId,
    rootSessionId: toSid,
    vaultScope: 'session',
  }

  const srcResolved = ensureProjectCabinet(srcTarget)
  const dstResolved = ensureProjectCabinet(dstTarget)
  if (srcResolved.unboundSession || dstResolved.unboundSession) {
    return { ok: true, policy: mode, transferredCount: 0, mountedCount: 0 }
  }
  const srcStore = loadArchiveStore({ customSharedBoardFile, cabinetId: srcResolved.cabinetId, projectKey: srcResolved.projectKey, rootSessionId: fromSid, vaultScope: 'session' })

  let selected = []
  if (mode === 'mounted') {
    selected = srcStore.items.filter(it => fromSid && Array.isArray(it.takenOutSessions) && it.takenOutSessions.includes(fromSid))
  } else if (mode === 'drawer') {
    const fId = str(drawer, '').trim()
    selected = srcStore.items.filter(it => !fId || it.folder === fId)
  } else if (mode === 'all') {
    selected = srcStore.items.slice()
  }

  if (!selected.length) {
    return {
      ok: true,
      policy: mode,
      sameCabinet: srcResolved.cabinetId === dstResolved.cabinetId,
      targetCabinetId: dstResolved.cabinetId,
      transferredCount: 0,
      mountedCount: 0,
    }
  }

  // Same cabinet: update `takenOutSessions` on selected items directly (mount mounted items or selected drawer items for target)
  if (srcResolved.cabinetId === dstResolved.cabinetId) {
    return withArchiveLock({ customSharedBoardFile, cabinetId: dstResolved.cabinetId, projectKey: dstResolved.projectKey, rootSessionId: toSid, vaultScope: 'session' }, () => {
      const store = loadArchiveStore({ customSharedBoardFile, cabinetId: dstResolved.cabinetId, projectKey: dstResolved.projectKey, rootSessionId: toSid, vaultScope: 'session' })
      let mountedCount = 0
      const selectedIds = new Set(selected.map(s => s.id))
      for (const it of store.items) {
        if (!selectedIds.has(it.id)) continue
        const shouldMount = mode === 'mounted' || (fromSid && Array.isArray(it.takenOutSessions) && it.takenOutSessions.includes(fromSid)) || mode === 'drawer'
        if (shouldMount) {
          const set = new Set(it.takenOutSessions || [])
          if (!set.has(toSid)) {
            set.add(toSid)
            it.takenOutSessions = [...set]
            mountedCount += 1
          }
        }
      }
      if (mountedCount > 0) {
        saveArchiveStore(store, { customSharedBoardFile, cabinetId: dstResolved.cabinetId, projectKey: dstResolved.projectKey, rootSessionId: toSid, vaultScope: 'session' })
      }
      return {
        ok: true,
        policy: mode,
        sameCabinet: true,
        targetCabinetId: dstResolved.cabinetId,
        transferredCount: selected.length,
        mountedCount,
      }
    })
  }

  // Different cabinets: copy folders metadata & dossiers into destination cabinet
  return withArchiveLock({ customSharedBoardFile, cabinetId: dstResolved.cabinetId, projectKey: dstResolved.projectKey, rootSessionId: toSid, vaultScope: 'session' }, () => {
    const dstStore = loadArchiveStore({ customSharedBoardFile, cabinetId: dstResolved.cabinetId, projectKey: dstResolved.projectKey, rootSessionId: toSid, vaultScope: 'session' })
    const folderIds = new Set(dstStore.folders.map(f => f.id))
    for (const f of srcStore.folders) {
      if (!folderIds.has(f.id)) {
        dstStore.folders.push({ ...f })
        folderIds.add(f.id)
      }
    }
    const existingTitles = new Map(dstStore.items.map(it => [it.title, it]))
    let copiedCount = 0
    let mountedCount = 0
    for (const srcItem of selected) {
      const shouldMount = mode === 'mounted' || (fromSid && srcItem.takenOutSessions.includes(fromSid))
      const dup = existingTitles.get(srcItem.title)
      if (dup) {
        if (shouldMount && !dup.takenOutSessions.includes(toSid)) {
          dup.takenOutSessions.push(toSid)
          mountedCount += 1
        }
        dup.updatedAt = Date.now()
        copiedCount += 1
        continue
      }
      const cloned = normalizeArchiveItem({
        ...srcItem,
        id: nextId('arch'),
        takenOutSessions: shouldMount ? [toSid] : [],
        updatedAt: Date.now(),
      })
      if (cloned) {
        dstStore.items.unshift(cloned)
        copiedCount += 1
        if (shouldMount) mountedCount += 1
      }
    }
    if (copiedCount > 0 || mountedCount > 0) {
      saveArchiveStore(dstStore, { customSharedBoardFile, cabinetId: dstResolved.cabinetId, projectKey: dstResolved.projectKey, rootSessionId: toSid, vaultScope: 'session' })
    }
    return {
      ok: true,
      policy: mode,
      sameCabinet: false,
      targetCabinetId: dstResolved.cabinetId,
      transferredCount: copiedCount,
      mountedCount,
    }
  })
}

/* --------------------- Precipitated Cross-Session Vault (STRICTLY 0 AUTO-READ) */

registerArchiveMutatorHook(mutateArchive)


export {
  computeSessionGlobalDiff,
  getArchiveMeta,
  getThreeTierArchiveCounts,
  computeArchiveViewerStatus,
} from './dossier-ranking.js'
export { mutateArchive } from './dossier-mutations.js'
