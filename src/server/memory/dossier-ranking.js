/**
 * Archive dossier diffing, desktop summary, relations, and search ranking helpers.
 */
import {
  DEFAULT_ARCHIVE_FOLDERS,
  DESKTOP_TOKEN_BUDGET,
  DESKTOP_MAX_ITEMS,
  ACTIVE_DOSSIER_SOFT_LIMIT,
  normalizeDesktopCapacity,
  str,
  clamp,
  cleanRootSessionId,
  resolveTargetOpts,
  withRootScope,
  normalizeArchiveTitleKey,
  computeEntryContentHash,
  tokenizeArchiveBilingual,
  extractArchiveWikiLinks,
  estimateArchiveTokens,
} from './archive-core.js'
import { listProjectCabinets, loadGlobalVaultRaw, loadArchiveStore } from './archive-cabinets.js'
import { hasAnyPrecipitatedFilesOnDisk, loadPrecipitatedStoreRaw } from './archive-precipitated.js'

export function computeSessionGlobalDiff(sessionItems = [], globalItems = [], rootSessionId = '') {
  const sid = cleanRootSessionId(rootSessionId)
  const sArr = Array.isArray(sessionItems) ? sessionItems : []
  const gArr = Array.isArray(globalItems) ? globalItems : []

  const gById = new Map()
  const gByOriginId = new Map()
  const gByTitle = new Map()
  for (const g of gArr) {
    if (!g) continue
    gById.set(g.id, g)
    if (g.originId) gByOriginId.set(g.originId, g)
    const tk = normalizeArchiveTitleKey(g.title)
    if (tk && !gByTitle.has(tk)) gByTitle.set(tk, g)
  }

  const sById = new Map()
  const sByOriginGlobal = new Map()
  const sByTitle = new Map()
  for (const s of sArr) {
    if (!s) continue
    sById.set(s.id, s)
    if (s.originGlobalId) sByOriginGlobal.set(s.originGlobalId, s)
    const tk = normalizeArchiveTitleKey(s.title)
    if (tk && !sByTitle.has(tk)) sByTitle.set(tk, s)
  }

  const sessionDiffMap = new Map()
  const globalDiffMap = new Map()
  let localOnlyCount = 0
  let globalOnlyCount = 0
  let syncedCount = 0
  let modifiedCount = 0
  const localOnlyBriefs = []

  if (sid) {
    for (const s of sArr) {
      if (!s) continue
      const gMatch = (s.originGlobalId && gById.get(s.originGlobalId))
        || gByOriginId.get(s.id)
        || gByTitle.get(normalizeArchiveTitleKey(s.title))
        || null
      if (!gMatch) {
        localOnlyCount += 1
        sessionDiffMap.set(s.id, { diffStatus: 'local_only', matchedGlobalId: '' })
        if (localOnlyBriefs.length < 25) {
          localOnlyBriefs.push({
            id: s.id,
            title: s.title,
            summary: s.summary,
            folder: s.folder,
            paperclip: s.paperclip,
            diffStatus: 'local_only',
            updatedAt: s.updatedAt,
          })
        }
      } else {
        const sHash = computeEntryContentHash(s)
        const gHash = computeEntryContentHash(gMatch)
        if (sHash === gHash) {
          syncedCount += 1
          sessionDiffMap.set(s.id, { diffStatus: 'synced', matchedGlobalId: gMatch.id })
        } else {
          modifiedCount += 1
          sessionDiffMap.set(s.id, { diffStatus: 'local_modified', matchedGlobalId: gMatch.id })
          if (localOnlyBriefs.length < 25) {
            localOnlyBriefs.push({
              id: s.id,
              title: s.title,
              summary: s.summary,
              folder: s.folder,
              paperclip: s.paperclip,
              diffStatus: 'local_modified',
              matchedGlobalId: gMatch.id,
              updatedAt: s.updatedAt,
            })
          }
        }
      }
    }
  }

  for (const g of gArr) {
    if (!g) continue
    if (!sid) {
      globalDiffMap.set(g.id, { diffStatus: 'unbound', matchedSessionItemId: '' })
      continue
    }
    const sMatch = sByOriginGlobal.get(g.id)
      || (g.originId ? sById.get(g.originId) : null)
      || sByTitle.get(normalizeArchiveTitleKey(g.title))
      || null
    if (!sMatch) {
      globalOnlyCount += 1
      globalDiffMap.set(g.id, { diffStatus: 'global_only', matchedSessionItemId: '' })
    } else {
      const sHash = computeEntryContentHash(sMatch)
      const gHash = computeEntryContentHash(g)
      globalDiffMap.set(g.id, {
        diffStatus: sHash === gHash ? 'synced' : 'differs',
        matchedSessionItemId: sMatch.id,
      })
    }
  }

  return {
    sessionDiffMap,
    globalDiffMap,
    summary: {
      unboundSession: !sid,
      sessionTotal: sid ? sArr.length : 0,
      globalTotal: gArr.length,
      localOnlyCount,
      globalOnlyCount: sid ? globalOnlyCount : gArr.length,
      syncedCount,
      modifiedCount,
      localOnlyBriefs,
    },
  }
}

/** Ultra-lightweight metadata (<160 bytes) for `/snapshot` polling — ZERO archive text or precipitated reads! */
export function getArchiveMeta(rootSessionId = '', targetOpt) {
  const effectiveTarget = withRootScope(targetOpt, rootSessionId)
  const cabInfo = listProjectCabinets(effectiveTarget)
  const store = loadArchiveStore(effectiveTarget)
  const sid = cleanRootSessionId(rootSessionId)
  const nonEmptyFolders = new Set(store.items.map(it => it.folder).filter(Boolean))
  const takenOutCount = (sid && cabInfo.vaultScope !== 'global' && !cabInfo.unboundSession)
    ? store.items.filter(it => Array.isArray(it.takenOutSessions) && it.takenOutSessions.includes(sid)).length
    : 0
  const wikiCount = store.items.filter(it => it.dossierKind === 'wiki' && !it.supersededBy).length
  const supersededCount = store.items.filter(it => Boolean(it.supersededBy)).length
  const activeNoteCount = store.items.filter(it => it.dossierKind !== 'wiki' && !it.supersededBy).length
  const cap = normalizeDesktopCapacity({
    maxItems: !cabInfo.unboundSession ? store.desktopMaxItems : DESKTOP_MAX_ITEMS,
    tokenBudget: !cabInfo.unboundSession ? store.desktopTokenBudget : DESKTOP_TOKEN_BUDGET,
  })
  return {
    totalCount: store.items.length,
    folderCount: nonEmptyFolders.size || DEFAULT_ARCHIVE_FOLDERS.length,
    takenOutCount,
    unorganizedCount: store.items.filter(it => it.folder === 'inbox' || it.organizedBy === 'auto').length,
    wikiCount,
    supersededCount,
    activeNoteCount,
    activeSoftLimit: ACTIVE_DOSSIER_SOFT_LIMIT,
    bloatWarning: activeNoteCount > ACTIVE_DOSSIER_SOFT_LIMIT,
    desktopMaxItems: cap.maxItems,
    desktopTokenBudget: cap.tokenBudget,
    scope: cabInfo.vaultScope || cabInfo.scope || 'session',
    vaultScope: cabInfo.vaultScope || cabInfo.scope || 'session',
    isSystemGlobalVault: Boolean(cabInfo.isSystemGlobalVault),
    unboundSession: Boolean(cabInfo.unboundSession),
    projectKey: cabInfo.projectKey,
    activeCabinetId: cabInfo.activeCabinetId,
    cabinetCount: cabInfo.cabinets.length,
  }
}

/** Counts across all 3 tiers (`session`, `global`, `precipitated`) for UI tabs & `/snapshot`. */
export function getThreeTierArchiveCounts(rootSessionId = '', flippedIds = [], targetOpt) {
  const sid = cleanRootSessionId(rootSessionId)
  const base = resolveTargetOpts(targetOpt)
  const sessionStore = sid
    ? loadArchiveStore({ customSharedBoardFile: base.customSharedBoardFile, cwd: base.cwd, projectKey: base.projectKey, rootSessionId: sid, vaultScope: 'session' })
    : { items: [], unboundSession: true }
  const globalStore = loadGlobalVaultRaw(base)
  let precipitatedCount = 0
  let flippedCount = Array.isArray(flippedIds) ? flippedIds.length : 0
  if (hasAnyPrecipitatedFilesOnDisk(base)) {
    const pStore = loadPrecipitatedStoreRaw(base.projectKey || 'proj-default', base)
    precipitatedCount = pStore.items.length
    if (sid) {
      flippedCount = pStore.items.filter(it => Array.isArray(it.flippedOutSessions) && it.flippedOutSessions.includes(sid)).length
    }
  }
  const globalMountedCount = sid
    ? globalStore.items.filter(it => Array.isArray(it.chiefMountedSessions) && it.chiefMountedSessions.includes(sid)).length
    : 0
  const globalTakenOutCount = sid
    ? globalStore.items.filter(it => Array.isArray(it.takenOutSessions) && it.takenOutSessions.includes(sid)).length
    : 0
  return {
    sessionCount: Array.isArray(sessionStore.items) ? sessionStore.items.length : 0,
    globalCount: Array.isArray(globalStore.items) ? globalStore.items.length : 0,
    globalMountedCount,
    globalTakenOutCount,
    precipitatedCount,
    flippedCount,
    unboundSession: !sid,
  }
}

export function computeArchiveViewerStatus(item, sid = '', vaultScope = 'session') {
  const takenOut = Boolean(sid && Array.isArray(item?.takenOutSessions) && item.takenOutSessions.includes(sid))
  if (takenOut) {
    return {
      code: 'on_desktop',
      tone: 'amber',
      label: vaultScope === 'global'
        ? '📌 桌面在读(全局调入) · 主代理与助手同看'
        : '📌 桌面在读 · 主代理与助手同看',
    }
  }
  if (vaultScope === 'global') {
    if (sid && Array.isArray(item?.chiefDeliveredSessions) && item.chiefDeliveredSessions.includes(sid)) {
      return { code: 'global_delivered', tone: 'cyan', label: '📨 助手已递交本局主代理' }
    }
    if (sid && (
      (Array.isArray(item?.chiefMountedSessions) && item.chiefMountedSessions.includes(sid))
      || (Array.isArray(item?.chiefPulledSessions) && item.chiefPulledSessions.includes(sid))
    )) {
      return { code: 'chief_reading', tone: 'accent', label: '👁️ 参阅中' }
    }
    if (item?.hasHook) {
      return { code: 'global_hooked', tone: 'purple', label: '🪝 助手见钩可拉（主会话隔离）' }
    }
    return { code: 'human_only', tone: 'muted', label: '🔒 仅人类可见（待整理织钩）' }
  }
  if (sid && Array.isArray(item?.leadPulledSessions) && item.leadPulledSessions.includes(sid)) {
    return { code: 'lead_pulled', tone: 'emerald', label: '📖 主代理已拉阅 · 助手可读' }
  }
  if (sid && Array.isArray(item?.chiefDeliveredSessions) && item.chiefDeliveredSessions.includes(sid)) {
    return { code: 'chief_delivered', tone: 'cyan', label: '📨 助手已递交主代理 · 助手可读' }
  }
  if (item?.hasHook) {
    return { code: 'session_hooked', tone: 'teal', label: '🪝 主代理见钩可拉 · 助手可读' }
  }
  return { code: 'chief_only', tone: 'blue', label: '👁️ 仅助手可读（待整理织钩）' }
}

export function buildDesktopSummary(sid, sessionStore, globalStore) {
  const pinnedDocuments = []
  if (sid) {
    const pushDesk = (items, scope) => {
      for (const it of (Array.isArray(items) ? items : [])) {
        if (!Array.isArray(it.takenOutSessions) || !it.takenOutSessions.includes(sid)) continue
        const meta = (it.desktopMeta && it.desktopMeta[sid]) || {}
        pinnedDocuments.push({
          id: it.id,
          title: it.title,
          summary: it.summary,
          folder: it.folder,
          paperclip: it.paperclip,
          vaultScope: scope,
          tags: it.tags || [],
          hasHook: Boolean(it.hasHook),
          hookKeywords: Array.isArray(it.hookKeywords) ? it.hookKeywords : [],
          hookCue: it.hookCue || '',
          estimatedTokens: estimateArchiveTokens(it),
          pinnedAt: Number(meta.pinnedAt) || Number(it.updatedAt) || 0,
          pinnedBy: meta.by || 'user',
          viewerStatus: computeArchiveViewerStatus(it, sid, scope),
          points: Array.isArray(it.points) ? it.points : [],
        })
      }
    }
    if (sessionStore && !sessionStore.unboundSession) pushDesk(sessionStore.items, 'session')
    if (globalStore) pushDesk(globalStore.items, 'global')
  }
  pinnedDocuments.sort((a, b) => (b.pinnedAt || 0) - (a.pinnedAt || 0))
  const usedTokens = pinnedDocuments.reduce((acc, it) => acc + (Number(it.estimatedTokens) || 0), 0)
  const cap = normalizeDesktopCapacity({
    maxItems: sessionStore && !sessionStore.unboundSession ? sessionStore.desktopMaxItems : DESKTOP_MAX_ITEMS,
    tokenBudget: sessionStore && !sessionStore.unboundSession ? sessionStore.desktopTokenBudget : DESKTOP_TOKEN_BUDGET,
  })
  return {
    pinnedDocuments,
    usedTokens,
    tokenBudget: cap.tokenBudget,
    maxItems: cap.maxItems,
    usagePct: Math.min(100, Math.round((usedTokens / cap.tokenBudget) * 100)),
    recentlyUnpinnedWatch: (sessionStore && Array.isArray(sessionStore.recentlyUnpinnedWatch))
      ? sessionStore.recentlyUnpinnedWatch
      : [],
  }
}

export function buildPrecipitatedFolderMeta(precipList = []) {
  const counts = {}
  const golds = {}
  const folderMap = new Map(DEFAULT_ARCHIVE_FOLDERS.map(f => [f.id, { ...f }]))
  for (const p of (Array.isArray(precipList) ? precipList : [])) {
    if (!p) continue
    const fid = str(p.folder, 'ops').trim() || 'ops'
    counts[fid] = (counts[fid] || 0) + 1
    if (p.paperclip === 'gold') golds[fid] = (golds[fid] || 0) + 1
    if (!folderMap.has(fid)) {
      folderMap.set(fid, {
        id: fid,
        label: clamp(fid, 40),
        hint: '冷藏沉淀分类抽屉',
        accent: '#f59e0b',
        order: 65,
      })
    }
  }
  return [...folderMap.values()]
    .sort((a, b) => (a.order || 99) - (b.order || 99))
    .map(f => ({ ...f, count: counts[f.id] || 0, goldCount: golds[f.id] || 0 }))
}

/**
 * Tier-1 Lazy Load (`GET /api/dsh-chief/archives`):
 * - `scope === 'global'`: reads standalone System Global Cold Vault (`global-vault/vault-chief-global.json`),
 *   computes live diff against current conversation's Session Cabinet (when bound), and returns `isSystemGlobalVault: true`.
 * - `scope === 'session'`: reads ONLY this root conversation's Local Session Cabinet (strictly isolated 1:1),
 *   computes diff against System Global Vault so each card knows whether it is local_only / synced / local_modified.
 */

export function collectArchiveLinksForItem(rawLinks, body = '', points = []) {
  const base = Array.isArray(rawLinks) ? rawLinks.map(x => String(x || '').trim()).filter(Boolean) : []
  const ptTxt = (Array.isArray(points) ? points : []).map(p => `${p?.title || ''} ${p?.detail || ''}`).join('\n')
  const extracted = extractArchiveWikiLinks(`${body || ''}\n${ptTxt}`)
  return [...new Set([...base, ...extracted])].slice(0, 20)
}

export function computeArchiveRelations(storeItems = [], targetItem) {
  const items = Array.isArray(storeItems) ? storeItems : []
  if (!targetItem) return { outgoing: [], incoming: [], staleDependencies: [] }
  const byId = new Map()
  const byTitleKey = new Map()
  for (const it of items) {
    if (!it || !it.id) continue
    byId.set(it.id, it)
    const tk = normalizeArchiveTitleKey(it.title)
    if (tk) byTitleKey.set(tk, it)
  }

  const resolveLinkTarget = (ref) => {
    const clean = String(ref || '').trim()
    if (!clean) return null
    return byId.get(clean) || byTitleKey.get(normalizeArchiveTitleKey(clean)) || null
  }

  const outgoing = []
  const outSeen = new Set()
  const targetLinks = collectArchiveLinksForItem(targetItem.links, targetItem.body, targetItem.points)
  for (const ref of targetLinks) {
    const matched = resolveLinkTarget(ref)
    if (matched && matched.id !== targetItem.id && !outSeen.has(matched.id)) {
      outSeen.add(matched.id)
      outgoing.push({ id: matched.id, title: matched.title, folder: matched.folder, paperclip: matched.paperclip })
    }
  }

  const incoming = []
  const inSeen = new Set()
  const selfTitleKey = normalizeArchiveTitleKey(targetItem.title)
  for (const other of items) {
    if (!other || other.id === targetItem.id || inSeen.has(other.id)) continue
    const otherLinks = collectArchiveLinksForItem(other.links, other.body, other.points)
    const hitsSelf = otherLinks.some(ref => ref === targetItem.id || normalizeArchiveTitleKey(ref) === selfTitleKey)
    if (hitsSelf) {
      inSeen.add(other.id)
      incoming.push({ id: other.id, title: other.title, folder: other.folder, paperclip: other.paperclip })
    }
  }

  const staleDependencies = outgoing.filter(x => x.paperclip === 'copper')
  return { outgoing, incoming, staleDependencies }
}


export function scoreAndRankArchiveItems(store, query = '', opts = {}) {
  const folder = String((opts && opts.folder) || '').trim()
  const limit = Math.max(1, Math.min(Number(opts && opts.limit) || 8, 25))
  const rawQ = String(query || '').trim()
  const allItems = store && Array.isArray(store.items) ? store.items : []
  const pool = allItems.filter(it => !folder || it.folder === folder)

  const scored = []
  if (!rawQ) {
    for (const it of pool) {
      let baseScore = it.paperclip === 'gold' ? 5 : it.paperclip === 'copper' ? 1 : 2
      if (it.supersededBy) baseScore *= 0.35
      scored.push({ score: baseScore, it })
    }
  } else {
    const qTokens = [...new Set(tokenizeArchiveBilingual(rawQ))]
    const isMultiTermSynthesis = qTokens.length >= 3
    const qLower = rawQ.toLowerCase()
    const rawTerms = qLower
      .replace(/[？?！!。，,、：:“”"'()（）[\]【】]/g, ' ')
      .split(/\s+/)
      .filter(Boolean)

    const addFreq = (map, tokens, weight) => {
      for (const t of tokens) {
        map.set(t, (map.get(t) || 0) + weight)
      }
    }

    const docs = pool.map((it) => {
      const titleT = tokenizeArchiveBilingual(it.title || '')
      const tagT = tokenizeArchiveBilingual((it.tags || []).join(' '))
      const sumT = tokenizeArchiveBilingual(it.summary || '')
      const ptsT = tokenizeArchiveBilingual((it.points || []).map(p => `${p.title || ''} ${p.cue || ''} ${p.detail || ''}`).join(' '))
      const bodyT = tokenizeArchiveBilingual(it.body || '')

      const weightedTerms = new Map()
      addFreq(weightedTerms, titleT, 3.4)
      addFreq(weightedTerms, tagT, 2.4)
      addFreq(weightedTerms, sumT, 1.9)
      addFreq(weightedTerms, ptsT, 1.4)
      addFreq(weightedTerms, bodyT, 1.0)

      const docLen = Math.max(
        1,
        titleT.length * 3.4 + tagT.length * 2.4 + sumT.length * 1.9 + ptsT.length * 1.4 + bodyT.length,
      )
      return { it, weightedTerms, docLen }
    })

    const docCount = docs.length || 1
    const avgDl = docs.reduce((s, d) => s + d.docLen, 0) / docCount || 1
    const df = new Map()
    for (const qt of qTokens) {
      let c = 0
      for (const d of docs) {
        if (d.weightedTerms.has(qt)) c += 1
      }
      df.set(qt, c)
    }

    const k1 = 1.35
    const b = 0.6
    for (const d of docs) {
      let score = 0
      for (const qt of qTokens) {
        const tf = d.weightedTerms.get(qt) || 0
        if (tf <= 0) continue
        const n = df.get(qt) || 0
        const idf = Math.log(1 + (docCount - n + 0.5) / (n + 0.5))
        const tfNorm = (tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * d.docLen) / avgDl))
        const lenBoost = qt.length >= 2 ? 1.25 : 0.65
        score += idf * tfNorm * lenBoost
      }
      const titleLow = (d.it.title || '').toLowerCase()
      const sumLow = (d.it.summary || '').toLowerCase()
      const bodyLow = (d.it.body || '').toLowerCase()
      if (titleLow.includes(qLower)) score += 3.0
      else if (sumLow.includes(qLower)) score += 1.6
      else if (bodyLow.includes(qLower)) score += 0.9
      for (const term of rawTerms) {
        if (term.length >= 2 && titleLow.includes(term)) score += 1.2
      }
      if (score > 0) {
        if (d.it.paperclip === 'gold') score *= 1.12
        else if (d.it.paperclip === 'copper') score *= 0.65
        if (d.it.supersededBy) score *= 0.35
        else if (isMultiTermSynthesis && d.it.dossierKind === 'wiki') score *= 1.18
        scored.push({ score, it: d.it })
      }
    }
  }

  scored.sort((a, b) => b.score - a.score || (b.it.updatedAt || 0) - (a.it.updatedAt || 0))
  const folderLabelMap = new Map((store && Array.isArray(store.folders) ? store.folders : []).map(f => [f.id, f.label]))

  return {
    totalArchives: allItems.length,
    matchCount: scored.length,
    hits: scored.slice(0, limit).map(({ it, score }) => ({
      id: it.id,
      title: it.title,
      folder: it.folder,
      folderLabel: folderLabelMap.get(it.folder) || it.folder,
      paperclip: it.paperclip,
      dossierKind: it.dossierKind || 'note',
      supersededBy: it.supersededBy || '',
      supersededReason: it.supersededReason || '',
      compiledFrom: Array.isArray(it.compiledFrom) ? it.compiledFrom : [],
      summary: it.summary,
      tags: it.tags,
      links: Array.isArray(it.links) ? it.links : [],
      score: Number(score.toFixed(2)),
      points: (it.points || []).map(p => ({ id: p.id, title: p.title, cue: p.cue })),
      updatedAt: it.updatedAt,
    })),
  }
}

/** On-demand search for `chief_board({ action: "archive.search" })` inside THIS conversation's Session Cabinet.
 * Strictly NEVER reads System Global Vault or `precipitated`! */
