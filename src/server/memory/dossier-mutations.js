/**
 * Working dossier CRUD mutations, history snapshots, and desktop pin orchestration.
 */
import {
  POINTS_CAP,
  ARCHIVE_HISTORY_CAP,
  SECRET_PATTERN,
  WIKI_PER_CABINET_CAP,
  normalizeDossierKind,
  normalizeCompiledFrom,
  normalizeDesktopCapacity,
  nextId,
  str,
  clamp,
  cleanMultiline,
  normalizeVaultScope,
  cleanRootSessionId,
  resolveTargetOpts,
  normalizeArchiveTitleKey,
  computeEntryContentHash,
  normalizeFolder,
  normalizePoint,
  normalizeTags,
  normalizeSessionIdList,
  normalizeDesktopMeta,
  estimateArchiveTokens,
  deriveHookFromStructuredItem,
  normalizeArchiveItem,
  normalizeGlobalVaultEntry,
  firstMeaningfulSentence,
  extractStructuredPoints,
  smartParseNoteToDossier,
  archiveEvidenceBaseDir,
  archiveDerivedIndexPath,
} from './archive-core.js'
import {
  normalizeMemoryOrigin,
  normalizeEvidenceLevel,
  normalizeMemoryStatus,
  normalizeMemorySlot,
  normalizeConsolidatedFrom,
  inferTtlCategory,
  normalizeImportance,
  canOriginOverwrite,
  computeDecayedHitCount,
} from './memory-lifecycle.js'
import {
  writeSourceEvidence,
  readSourceEvidence,
  markDerivedIndexDirty,
} from './memory-retrieval.js'
import {
  loadGlobalVaultRaw,
  saveGlobalVaultRaw,
  loadArchiveStore,
  saveArchiveStore,
  withArchiveLock,
  withArchiveLocks,
  mutateCabinetRegistry,
} from './archive-cabinets.js'
import {
  computeSessionGlobalDiff,
  getArchiveMeta,
  getThreeTierArchiveCounts,
  computeArchiveViewerStatus,
  buildDesktopSummary,
  collectArchiveLinksForItem,
  computeArchiveRelations,
} from './dossier-ranking.js'

const AUTO_DEDUP_WINDOW_MS = 15 * 60 * 1000
const AUTO_ARCHIVE_PREFIX_RE = /^(?:【(?:压缩前抢救|压缩抢救|细节抢救|完成后归档|工作归档|现场抢救|归档)】\s*)+/
const AUTO_ARCHIVE_MARKER_RE = /^(?:压缩前抢救|压缩抢救|细节抢救|现场抢救|完成后归档|工作归档|harvest)$/i

function normalizeAutoArchiveCoreTitle(title) {
  return String(title || '')
    .trim()
    .replace(AUTO_ARCHIVE_PREFIX_RE, '')
    .replace(/[（(]\s*\d{1,2}:\d{2}\s*[)）]\s*$/u, '')
    .replace(/[\s\-_:：·,，。!！?？"'`]+/g, '')
    .toLowerCase()
}

function buildTextBigrams(text) {
  const clean = String(text || '').replace(/\s+/g, '').toLowerCase().slice(0, 600)
  const set = new Set()
  if (clean.length < 2) {
    if (clean) set.add(clean)
    return set
  }
  for (let i = 0; i < clean.length - 1; i++) {
    set.add(clean.slice(i, i + 2))
  }
  return set
}

function computeBigramJaccard(a, b) {
  const setA = buildTextBigrams(a)
  const setB = buildTextBigrams(b)
  if (setA.size === 0 || setB.size === 0) return 0
  let inter = 0
  for (const g of setA) {
    if (setB.has(g)) inter++
  }
  const union = setA.size + setB.size - inter
  return union > 0 ? inter / union : 0
}

function isChiefArchive(item) {
  const chief = item.by === 'chief' || (!item.by && item.organizedBy === 'chief')
  if (!chief || item.origin === 'user' || item.slot || item.supersededBy || item.status === 'archived'
    || normalizeDossierKind(item.dossierKind) === 'wiki') return false
  const tags = Array.isArray(item.tags) ? item.tags : String(item.tags || '').split(/[,，]/)
  return AUTO_ARCHIVE_PREFIX_RE.test(String(item.title || '').trim())
    || tags.some(tag => AUTO_ARCHIVE_MARKER_RE.test(String(tag).trim()))
}

function mergeAutoArchiveBody(previous = '', incoming = '') {
  if (previous.includes(incoming)) return previous
  if (incoming.includes(previous)) return incoming
  const combined = incoming + '\n\n【上次归档】\n' + previous
  return combined.length <= 30000 ? combined : null
}

function findRecentAutoArchiveDuplicate(items, {
  title = '',
  summary = '',
  body = '',
  incomingOrigin = 'shared',
  now = Date.now(),
} = {}) {
  if (!Array.isArray(items) || items.length === 0) return null
  const inCore = normalizeAutoArchiveCoreTitle(title)
  const inCompactBody = String(body || '').replace(/\s+/g, '')
  const inPrefix = inCompactBody.slice(0, 180)
  const inTextForSim = `${String(summary || '')} ${String(body || '').slice(0, 600)}`.trim()

  let best = null
  let bestTs = -1
  for (const it of items) {
    if (!it || !isChiefArchive(it)) continue
    const ts = Number(it.updatedAt) || Number(it.createdAt) || 0
    if (ts <= 0 || ts > now || now - ts > AUTO_DEDUP_WINDOW_MS) continue
    if (!canOriginOverwrite(it.origin, incomingOrigin).allowed) continue

    const candCore = normalizeAutoArchiveCoreTitle(it.title)
    let matched = false
    if (inCore.length >= 6 && candCore.length >= 6 && inCore !== '本轮工作现场细节' && candCore !== '本轮工作现场细节') {
      if (inCore === candCore || inCore.includes(candCore) || candCore.includes(inCore)) {
        matched = true
      }
    }
    if (!matched) {
      const candCompactBody = String(it.body || '').replace(/\s+/g, '')
      if (inPrefix.length >= 40 && candCompactBody.slice(0, 180) === inPrefix) {
        matched = true
      } else {
        const candTextForSim = `${String(it.summary || '')} ${String(it.body || '').slice(0, 600)}`.trim()
        if (inTextForSim.length >= 24 && candTextForSim.length >= 24 && computeBigramJaccard(inTextForSim, candTextForSim) >= 0.55) {
          matched = true
        }
      }
    }
    if (matched && ts > bestTs && mergeAutoArchiveBody(it.body, body) !== null) {
      best = it
      bestTs = ts
    }
  }
  return best
}

export function pushArchiveHistorySnapshot(item, by = 'user') {
  if (!item || typeof item !== 'object') return
  const snap = {
    title: clamp(item.title || '', 180),
    summary: clamp(item.summary || '', 140),
    paperclip: ['gold', 'silver', 'copper'].includes(item.paperclip) ? item.paperclip : 'silver',
    pointsCount: Array.isArray(item.points) ? item.points.length : 0,
    body: cleanMultiline(item.body || '', 8000),
    dossierKind: item.dossierKind === 'wiki' ? 'wiki' : 'note',
    supersededBy: str(item.supersededBy, '').trim().slice(0, 80),
    supersededReason: clamp(item.supersededReason || '', 160),
    status: normalizeMemoryStatus(item.status),
    origin: normalizeMemoryOrigin(item.origin, 'shared'),
    slot: normalizeMemorySlot(item.slot),
    importance: Number.isFinite(Number(item.importance)) ? Number(item.importance) : 0.5,
    ttlCategory: inferTtlCategory(item.ttlCategory, item.folder || '', item.title || ''),
    updatedAt: Number(item.updatedAt) || Date.now(),
    by: clamp(by || item.by || 'user', 40),
  }
  const prev = Array.isArray(item.history) ? item.history : []
  item.history = [snap, ...prev].slice(0, ARCHIVE_HISTORY_CAP)
}


export function upsertWatchEntry(store, item, vaultScope, by = 'user') {
  if (!store || !item || !item.id) return
  const arr = Array.isArray(store.recentlyUnpinnedWatch) ? store.recentlyUnpinnedWatch.slice() : []
  const filtered = arr.filter(x => !(x && x.id === item.id && x.vaultScope === vaultScope))
  filtered.unshift({
    id: item.id,
    vaultScope: vaultScope === 'global' ? 'global' : 'session',
    title: clamp(item.title || '未命名卷宗', 120),
    folder: str(item.folder, 'inbox').trim() || 'inbox',
    unpinnedAt: Date.now(),
    by: clamp(by || 'user', 30),
  })
  store.recentlyUnpinnedWatch = filtered.slice(0, 12)
}

export function removeWatchEntry(store, id, vaultScope = '') {
  if (!store || !Array.isArray(store.recentlyUnpinnedWatch) || !id) return
  store.recentlyUnpinnedWatch = store.recentlyUnpinnedWatch.filter(x =>
    !(x && x.id === id && (!vaultScope || x.vaultScope === vaultScope))
  )
}

export function mutateDesktopPinState(op, payload, effectiveTarget, baseOpts) {
  const sid = cleanRootSessionId(effectiveTarget.rootSessionId || baseOpts.rootSessionId || payload.rootSessionId || payload.session)
  if (!sid) return { ok: false, error: '当前未绑定对话会话，无法操作认知桌面' }
  const id = str(payload.archiveId || payload.id, '').trim()
  const targetScope = normalizeVaultScope(payload.vaultScope || payload.scope || effectiveTarget.vaultScope) === 'global' ? 'global' : 'session'
  const by = clamp(payload.by || 'user', 30)
  const isPin = op === 'takeOut' || op === 'pinToDesktop'

  const sessionOpt = {
    ...baseOpts,
    cwd: effectiveTarget.cwd || baseOpts.cwd,
    projectKey: effectiveTarget.projectKey || baseOpts.projectKey,
    cabinetId: targetScope === 'session' ? (effectiveTarget.cabinetId || baseOpts.cabinetId) : '',
    rootSessionId: sid,
    vaultScope: 'session',
  }
  const globalOpt = {
    ...baseOpts,
    cwd: effectiveTarget.cwd || baseOpts.cwd,
    projectKey: effectiveTarget.projectKey || baseOpts.projectKey,
    cabinetId: '',
    rootSessionId: sid,
    vaultScope: 'global',
  }

  // Lock session & global stores in canonical normalized path order to prevent AB-BA deadlocks
  return withArchiveLocks([sessionOpt, globalOpt], ([sResolved]) => {
    const sessTarget = { ...sessionOpt, cabinetId: sResolved.cabinetId, projectKey: sResolved.projectKey, vaultScope: 'session' }
    const sessStore = loadArchiveStore(sessTarget)
    const globStore = loadGlobalVaultRaw(globalOpt)
    const activeStore = targetScope === 'global' ? globStore : sessStore
      const targetItem = activeStore.items.find(it => it.id === id)
        || activeStore.items.find(it => normalizeArchiveTitleKey(it.title) === normalizeArchiveTitleKey(id))
      if (!targetItem) return { ok: false, error: '未找到该工程档案：' + id }

      let sessDirty = false
      let globDirty = false
      const evictedTitles = []
      const evictedItems = []

      if (isPin) {
        const clipWeight = { copper: 1, silver: 2, gold: 3 }
        const otherPinned = []
        const pushOther = (items, sc) => {
          for (const it of items) {
            if (!Array.isArray(it.takenOutSessions) || !it.takenOutSessions.includes(sid)) continue
            if (sc === targetScope && it.id === targetItem.id) continue
            const meta = (it.desktopMeta && it.desktopMeta[sid]) || {}
            otherPinned.push({
              item: it,
              scope: sc,
              tokens: estimateArchiveTokens(it),
              priority: (clipWeight[it.paperclip] || 2) * 10 + (Number(meta.priority) || 0),
              pinnedAt: Number(meta.pinnedAt) || Number(it.updatedAt) || 0,
            })
          }
        }
        pushOther(sessStore.items, 'session')
        pushOther(globStore.items, 'global')

        const cap = normalizeDesktopCapacity({
          maxItems: sessStore.desktopMaxItems,
          tokenBudget: sessStore.desktopTokenBudget,
        })
        const itemTokens = estimateArchiveTokens(targetItem)
        let usedTokens = otherPinned.reduce((sum, x) => sum + x.tokens, 0)
        otherPinned.sort((a, b) => a.priority - b.priority || a.pinnedAt - b.pinnedAt)

        while ((otherPinned.length >= cap.maxItems || (otherPinned.length > 0 && usedTokens + itemTokens > cap.tokenBudget))) {
          if (payload.autoEvict === false || payload.strictBudget === true) {
            return {
              ok: false,
              overBudget: true,
              usedTokens,
              itemTokens,
              tokenBudget: cap.tokenBudget,
              maxItems: cap.maxItems,
              error: `认知桌面容量已达上限（当前 ${usedTokens}/${cap.tokenBudget} Tokens，${otherPinned.length}/${cap.maxItems} 份），需先撤下旧文档或右上角「⋯」扩容桌面`,
            }
          }
          const victim = otherPinned.shift()
          if (!victim) break
          victim.item.takenOutSessions = (victim.item.takenOutSessions || []).filter(s => s !== sid)
          if (victim.item.desktopMeta && victim.item.desktopMeta[sid]) {
            delete victim.item.desktopMeta[sid]
          }
          usedTokens = Math.max(0, usedTokens - victim.tokens)
          evictedTitles.push(victim.item.title)
          evictedItems.push({ id: victim.item.id, title: victim.item.title, vaultScope: victim.scope })
          upsertWatchEntry(sessStore, victim.item, victim.scope, by)
          if (victim.scope === 'global') globDirty = true
          else sessDirty = true
        }

        targetItem.takenOutSessions = normalizeSessionIdList([...(targetItem.takenOutSessions || []), sid])
        targetItem.desktopMeta = normalizeDesktopMeta({
          ...(targetItem.desktopMeta || {}),
          [sid]: {
            pinnedAt: Date.now(),
            by,
            priority: clipWeight[targetItem.paperclip] || 2,
          },
        })
        removeWatchEntry(sessStore, targetItem.id, targetScope)
        sessDirty = true
        if (targetScope === 'global') globDirty = true
      } else {
        targetItem.takenOutSessions = (targetItem.takenOutSessions || []).filter(s => s !== sid)
        if (targetItem.desktopMeta && targetItem.desktopMeta[sid]) {
          delete targetItem.desktopMeta[sid]
        }
        upsertWatchEntry(sessStore, targetItem, targetScope, by)
        sessDirty = true
        if (targetScope === 'global') globDirty = true
      }

      if (sessDirty) saveArchiveStore(sessStore, sessTarget)
      if (globDirty) saveGlobalVaultRaw(globStore, globalOpt)

      const desktop = buildDesktopSummary(sid, sessStore, globStore)
      return {
        ok: true,
        id: targetItem.id,
        title: targetItem.title,
        takenOut: isPin,
        evictedTitles,
        evictedItems,
        desktop,
        isSystemGlobalVault: targetScope === 'global',
        counts: getThreeTierArchiveCounts(sid, [], sessTarget),
        meta: getArchiveMeta(sid, targetScope === 'global' ? globalOpt : sessTarget),
      }
  })
}

/* ------------------------------------------- Cabinet & Archive Mutations */

export function synthesizeBodyFromStructured(summary, normPoints = []) {
  const parts = []
  const sum = cleanMultiline(summary || '', 2000)
  if (sum) parts.push(sum)
  for (const pt of normPoints) {
    if (!pt) continue
    const h = pt.title ? `### ${pt.title}` : ''
    const lines = [h, pt.cue || '', pt.detail || ''].filter(Boolean)
    if (lines.length) parts.push(lines.join('\n'))
  }
  return cleanMultiline(parts.join('\n\n'), 30000)
}

export function mutateArchive(payload = {}, targetOpt) {
  const op = str(payload.op, 'save').trim()
  const baseOpts = resolveTargetOpts(targetOpt)
  const vaultScope = normalizeVaultScope(payload.vaultScope || payload.scope || baseOpts.vaultScope)
  const rootSessionId = cleanRootSessionId(baseOpts.rootSessionId || payload.rootSessionId || payload.session)
  const effectiveTarget = {
    ...baseOpts,
    cwd: str(payload.cwd, baseOpts.cwd),
    projectKey: str(payload.projectKey, baseOpts.projectKey),
    cabinetId: str(payload.cabinetId, baseOpts.cabinetId),
    rootSessionId,
    vaultScope,
  }

  if (['listCabinets', 'createCabinet', 'switchCabinet', 'renameCabinet', 'deleteCabinet'].includes(op)) {
    return mutateCabinetRegistry({ ...payload, vaultScope }, effectiveTarget)
  }

  if (op === 'takeOut' || op === 'pinToDesktop' || op === 'putBack' || op === 'unpinFromDesktop') {
    return mutateDesktopPinState(op, payload, effectiveTarget, baseOpts)
  }

  if (op === 'desktopStatus') {
    const sessStore = rootSessionId
      ? loadArchiveStore({ ...effectiveTarget, vaultScope: 'session' })
      : { items: [], unboundSession: true, recentlyUnpinnedWatch: [] }
    const globStore = loadGlobalVaultRaw(effectiveTarget)
    return {
      ok: true,
      desktop: buildDesktopSummary(rootSessionId, sessStore, globStore),
      sessionHooks: (sessStore.items || []).filter(it => it.hasHook && !(it.takenOutSessions || []).includes(rootSessionId)).map(it => ({
        id: it.id, title: it.title, folder: it.folder, hookKeywords: it.hookKeywords || [], hookCue: it.hookCue || '',
      })),
      globalHooks: (globStore.items || []).filter(it => it.hasHook && !(it.takenOutSessions || []).includes(rootSessionId)).map(it => ({
        id: it.id, title: it.title, folder: it.folder, hookKeywords: it.hookKeywords || [], hookCue: it.hookCue || '',
      })),
    }
  }

  if (op === 'copyToGlobal' || op === 'copyToSession') {
    const targetScope = op === 'copyToGlobal' ? 'global' : 'session'
    if (targetScope === 'session' && !rootSessionId) {
      return { ok: false, error: '当前为空白新对话，请先发送一条消息建立会话后再引入本会话档案柜' }
    }
    const dstBase = {
      customSharedBoardFile: baseOpts.customSharedBoardFile,
      cwd: effectiveTarget.cwd,
      projectKey: effectiveTarget.projectKey,
      rootSessionId: targetScope === 'session' ? rootSessionId : '',
      vaultScope: targetScope,
      cabinetId: '',
    }
    return withArchiveLocks([effectiveTarget, dstBase], ([resolved, dstResolved]) => {
      const lockTarget = { ...effectiveTarget, cabinetId: resolved.cabinetId, projectKey: resolved.projectKey, rootSessionId: resolved.rootSessionId, vaultScope: resolved.vaultScope }
      const store = loadArchiveStore(lockTarget)
      const id = str(payload.archiveId || payload.id, '').trim()
      const srcItem = store.items.find(it => it.id === id)
      if (!srcItem) return { ok: false, error: '未找到要复制的工程档案：' + id }
      const titleKey = normalizeArchiveTitleKey(srcItem.title)
      const dstTarget = { ...dstBase, cabinetId: dstResolved.cabinetId, projectKey: dstResolved.projectKey, vaultScope: targetScope }
      const dstStore = targetScope === 'global' ? loadGlobalVaultRaw(dstTarget) : loadArchiveStore(dstTarget)
      const now = Date.now()
      let savedItem
      let copyRes

      if (targetScope === 'global') {
        const existing = dstStore.items.find(g =>
          (srcItem.originGlobalId && g.id === srcItem.originGlobalId)
          || (g.originId && g.originId === srcItem.id)
          || (titleKey && normalizeArchiveTitleKey(g.title) === titleKey)
        )
        const preservedChiefMounts = existing
          ? (Array.isArray(existing.chiefMountedSessions) ? existing.chiefMountedSessions : [])
          : (payload.mountChief && rootSessionId ? [rootSessionId] : [])
        const nextEntry = normalizeGlobalVaultEntry({
          ...srcItem,
          id: existing ? existing.id : nextId('glob'),
          originId: srcItem.id,
          originGlobalId: '',
          chiefMountedSessions: preservedChiefMounts,
          sourceSession: srcItem.sourceSession || rootSessionId,
          updatedAt: now,
        })
        if (existing) {
          Object.assign(existing, nextEntry)
          savedItem = existing
        } else {
          dstStore.items.unshift(nextEntry)
          savedItem = nextEntry
        }
        saveGlobalVaultRaw(dstStore, dstTarget)
        const sessSnapshot = resolved.vaultScope === 'session'
          ? store.items.map(it => (it.id === srcItem.id && payload.removeSource !== true ? { ...it, originGlobalId: savedItem.id } : it))
          : []
        const diff = computeSessionGlobalDiff(sessSnapshot, dstStore.items, rootSessionId)
        copyRes = {
          ok: true,
          targetScope: 'global',
          isSystemGlobalVault: true,
          targetCabinetId: '',
          item: savedItem,
          diffSummary: diff.summary,
          counts: getThreeTierArchiveCounts(rootSessionId, [], dstBase),
        }
      } else {
        // targetScope === 'session'
        const mountOnSession = payload.takeOut === true
        const existingSess = dstStore.items.find(s =>
          s.originGlobalId === srcItem.id
          || (srcItem.originId && s.id === srcItem.originId)
          || (titleKey && normalizeArchiveTitleKey(s.title) === titleKey)
        )
        const nextSessItem = normalizeArchiveItem({
          ...srcItem,
          id: existingSess ? existingSess.id : nextId('arch'),
          originGlobalId: srcItem.id,
          originId: '',
          takenOutSessions: mountOnSession
            ? [...new Set([...(existingSess ? (existingSess.takenOutSessions || []) : []), rootSessionId])]
            : (existingSess ? (existingSess.takenOutSessions || []) : []),
          sourceSession: rootSessionId,
          updatedAt: now,
        })
        if (existingSess) {
          Object.assign(existingSess, nextSessItem)
          savedItem = existingSess
        } else {
          dstStore.items.unshift(nextSessItem)
          savedItem = nextSessItem
        }
        saveArchiveStore(dstStore, dstTarget)
        const globalItems = resolved.vaultScope === 'global' ? store.items : loadGlobalVaultRaw(baseOpts).items
        const diff = computeSessionGlobalDiff(dstStore.items, globalItems, rootSessionId)
        copyRes = {
          ok: true,
          targetScope: 'session',
          isSystemGlobalVault: false,
          targetCabinetId: dstResolved.cabinetId,
          item: savedItem,
          diffSummary: diff.summary,
          counts: getThreeTierArchiveCounts(rootSessionId, [], dstBase),
        }
      }

      if (copyRes && copyRes.ok) {
        if (payload.removeSource === true && resolved.vaultScope !== targetScope) {
          const idx = store.items.findIndex(it => it.id === id)
          if (idx >= 0) {
            store.items.splice(idx, 1)
            saveArchiveStore(store, lockTarget)
            copyRes.counts = getThreeTierArchiveCounts(rootSessionId, [], dstBase)
          }
        } else if (targetScope === 'global' && resolved.vaultScope === 'session' && copyRes.item && srcItem.originGlobalId !== copyRes.item.id) {
          srcItem.originGlobalId = copyRes.item.id
          saveArchiveStore(store, lockTarget)
        }
      }
      return (copyRes && copyRes.ok && !copyRes.cabinetId && !copyRes.isSystemGlobalVault)
        ? { cabinetId: resolved.cabinetId, isSystemGlobalVault: resolved.vaultScope === 'global', ...copyRes }
        : copyRes
    })
  }

  return withArchiveLock(effectiveTarget, (_file, resolved) => {
    const store = loadArchiveStore({ ...effectiveTarget, cabinetId: resolved.cabinetId, rootSessionId: resolved.rootSessionId, vaultScope: resolved.vaultScope })
    const lockTarget = { ...effectiveTarget, cabinetId: resolved.cabinetId, projectKey: resolved.projectKey, rootSessionId: resolved.rootSessionId, vaultScope: resolved.vaultScope }
    const markIndexDirty = () => {
      const cabKey = resolved.vaultScope === 'global' ? 'global' : (resolved.cabinetId || 'cabinet')
      markDerivedIndexDirty(archiveDerivedIndexPath(cabKey, lockTarget))
    }
    const resolveIncomingOrigin = (p) => {
      if (p && p.origin !== undefined && p.origin !== '') return normalizeMemoryOrigin(p.origin, 'shared')
      if (p && p.by === 'user') return 'user'
      return 'shared'
    }
    const runOp = () => {

    if (op === 'createFolder' || op === 'saveFolder') {
      const rawLabel = clamp(payload.label || payload.folderLabel || payload.folder, 40)
      if (!rawLabel) return { ok: false, error: '请输入文件夹抽屉名称' }
      const id = str(payload.folderId, '').trim()
        || ('folder-' + rawLabel.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5_-]+/g, '-').slice(0, 24) + '-' + Date.now().toString(36).slice(-3))
      const existing = store.folders.find(f => f.id === id || f.label === rawLabel)
      if (existing) {
        if (payload.hint !== undefined) existing.hint = clamp(payload.hint, 100)
        if (payload.accent) existing.accent = str(payload.accent, existing.accent).slice(0, 24)
        saveArchiveStore(store, lockTarget)
        return { ok: true, folder: existing }
      }
      const created = normalizeFolder({
        id,
        label: rawLabel,
        hint: payload.hint || '自定义工程记忆抽屉',
        accent: payload.accent || '#06b6d4',
        order: 55 + store.folders.length,
      })
      store.folders.push(created)
      saveArchiveStore(store, lockTarget)
      return { ok: true, folder: created }
    }

    if (op === 'save' || op === 'create' || op === 'update') {
      const id = str(payload.archiveId || payload.id, '').trim()
      const incomingOrigin = resolveIncomingOrigin(payload)
      const incomingSlot = normalizeMemorySlot(payload.slot)
      const rawExplicitBody = typeof payload.body === 'string'
        ? cleanMultiline(payload.body, 30000)
        : ''
      const normPoints = Array.isArray(payload.points) && payload.points.length
        ? payload.points.map((p, i) => normalizePoint(p, i)).filter(Boolean).slice(0, POINTS_CAP)
        : []
      const synthesizedBody = (!rawExplicitBody && ((typeof payload.summary === 'string' && payload.summary.trim()) || normPoints.length > 0))
        ? synthesizeBodyFromStructured(payload.summary, normPoints)
        : ''
      const candidateBody = rawExplicitBody || synthesizedBody
      const chiefArchive = isChiefArchive(payload)
      const autoDupMatch = resolved.vaultScope === 'session' && chiefArchive && !id && !incomingSlot && payload.upsertByTitle !== false
        ? findRecentAutoArchiveDuplicate(store.items, {
            title: payload.title,
            summary: payload.summary,
            body: candidateBody,
            incomingOrigin,
            now: Date.now(),
          })
        : null
      const existing = (id ? store.items.find(it => it.id === id) : null)
        || (!id && incomingSlot ? store.items.find(it => it.slot === incomingSlot && it.status !== 'archived' && !it.supersededBy) : null)
        || autoDupMatch

      const nextBody = candidateBody
        || (existing ? existing.body : '')
      if (SECRET_PATTERN.test(nextBody)) {
        return { ok: false, error: '档案内容疑似包含密钥或私密凭据，已拒绝入库' }
      }
      if (typeof payload.sourceEvidence === 'string' && SECRET_PATTERN.test(payload.sourceEvidence)) {
        return { ok: false, error: '原始证据切片疑似包含密钥或私密凭据，已拒绝入库' }
      }

      const replaceIds = Array.isArray(payload.replaces)
        ? payload.replaces.map(x => String(x || '').trim()).filter(Boolean)
        : (typeof payload.replaces === 'string' && payload.replaces.trim() ? [payload.replaces.trim()] : [])
      const replaceTargets = replaceIds.map(rid => store.items.find(it => it.id === rid)).filter(Boolean)
      for (const oldItem of replaceTargets) {
        const auth = canOriginOverwrite(oldItem.origin, incomingOrigin)
        if (!auth.allowed) {
          return { ok: false, blocked: true, code: auth.code, error: auth.reason }
        }
      }

      let nextSourceRef = ''
      if (typeof payload.sourceEvidence === 'string' && payload.sourceEvidence.trim()) {
        const evRes = writeSourceEvidence(archiveEvidenceBaseDir(lockTarget), payload.sourceEvidence, {
          label: clamp(payload.title || (existing && existing.title) || 'archive-evidence', 80),
        })
        if (evRes.ok) nextSourceRef = evRes.sourceRef
      }

      if (existing) {
        const auth = canOriginOverwrite(existing.origin, incomingOrigin)
        if (!auth.allowed) {
          return { ok: false, blocked: true, code: auth.code, error: auth.reason }
        }
        const nextKind = payload.dossierKind !== undefined ? normalizeDossierKind(payload.dossierKind) : (existing.dossierKind || 'note')
        const nextSup = payload.supersededBy !== undefined ? str(payload.supersededBy, '').trim().slice(0, 80) : (existing.supersededBy || '')
        if (nextKind === 'wiki' && existing.dossierKind !== 'wiki' && !nextSup) {
          const activeWikis = store.items.filter(it => it.id !== existing.id && it.status !== 'archived' && it.dossierKind === 'wiki' && !it.supersededBy).length
          if (activeWikis >= WIKI_PER_CABINET_CAP) {
            return { ok: false, error: `当前档案柜专题 Wiki 已达上限（${WIKI_PER_CABINET_CAP} 份），请优先刷新已有专题页` }
          }
        }
        const titleChanged = typeof payload.title === 'string' && payload.title.trim() && clamp(payload.title, 180) !== existing.title
        const bodyChanged = typeof payload.body === 'string' && payload.body.trim() !== existing.body.trim()
        const summaryChanged = typeof payload.summary === 'string' && payload.summary.trim() && clamp(payload.summary, 140) !== existing.summary
        const pointsChanged = Array.isArray(payload.points) && payload.points.length > 0
        if (titleChanged || bodyChanged || summaryChanged || pointsChanged) {
          pushArchiveHistorySnapshot(existing, payload.by || 'user')
          if (id && isChiefArchive(existing) && (payload.by === 'user' || (!payload.by && !payload.organizedBy))) {
            existing.by = 'user'
          }
        }
        if (typeof payload.title === 'string' && payload.title.trim()) {
          existing.title = clamp(payload.title, 180)
        }
        if (autoDupMatch) {
          existing.body = mergeAutoArchiveBody(existing.body, candidateBody) ?? existing.body
        } else if (typeof payload.body === 'string' || (synthesizedBody && normPoints.length > 0 && !existing.body)) {
          existing.body = nextBody
        }
        if (typeof payload.folder === 'string' && payload.folder.trim()) {
          existing.folder = payload.folder.trim()
        }
        if (['gold', 'silver', 'copper'].includes(payload.paperclip)) {
          const keepExistingGold = Boolean(autoDupMatch && existing.paperclip === 'gold' && payload.paperclip !== 'gold')
          if (!keepExistingGold && !(incomingOrigin === 'ai' && payload.paperclip === 'gold')) {
            existing.paperclip = payload.paperclip
          }
        }
        if (payload.origin !== undefined && payload.origin !== '') {
          existing.origin = incomingOrigin
        }
        if (payload.evidence !== undefined) {
          existing.evidence = normalizeEvidenceLevel(payload.evidence, existing.origin)
        }
        if (incomingSlot) existing.slot = incomingSlot
        if (payload.importance !== undefined) {
          existing.importance = normalizeImportance(payload.importance, { paperclip: existing.paperclip, category: existing.folder })
        }
        if (payload.ttlCategory !== undefined) {
          existing.ttlCategory = inferTtlCategory(payload.ttlCategory, existing.folder, existing.title)
        }
        if (Array.isArray(payload.consolidatedFrom)) {
          existing.consolidatedFrom = normalizeConsolidatedFrom(payload.consolidatedFrom)
        }
        if (nextSourceRef) existing.sourceRef = nextSourceRef
        if (payload.status !== undefined) {
          const st = normalizeMemoryStatus(payload.status)
          existing.status = st
          existing.archivedAt = st === 'archived' ? (Number(payload.archivedAt) || Date.now()) : 0
          existing.archivedReason = st === 'archived' ? clamp(payload.archivedReason || '', 160) : ''
        }
        if (payload.dossierKind !== undefined) existing.dossierKind = nextKind
        if (payload.supersededBy !== undefined) existing.supersededBy = nextSup
        if (payload.supersededReason !== undefined) existing.supersededReason = clamp(payload.supersededReason || '', 160)
        if (Array.isArray(payload.compiledFrom)) existing.compiledFrom = normalizeCompiledFrom(payload.compiledFrom)
        if (payload.lastAuditedAt !== undefined) existing.lastAuditedAt = Number(payload.lastAuditedAt) || 0
        if (Array.isArray(payload.tags)) {
          existing.tags = autoDupMatch
            ? normalizeTags([...(Array.isArray(existing.tags) ? existing.tags : []), ...payload.tags])
            : normalizeTags(payload.tags)
        } else if (typeof payload.tags === 'string') {
          const parsedTags = payload.tags.split(/[,，]/)
          existing.tags = autoDupMatch
            ? normalizeTags([...(Array.isArray(existing.tags) ? existing.tags : []), ...parsedTags])
            : normalizeTags(parsedTags)
        }
        if (Array.isArray(payload.points) && payload.points.length) {
          existing.points = payload.points.map((p, i) => normalizePoint(p, i)).filter(Boolean).slice(0, POINTS_CAP)
          existing.organizedBy = ['auto', 'chief', 'user'].includes(payload.organizedBy) ? payload.organizedBy : 'user'
        } else if (bodyChanged) {
          existing.points = extractStructuredPoints(existing.title, existing.body)
        }
        if (['auto', 'chief', 'user'].includes(payload.organizedBy)) {
          existing.organizedBy = payload.organizedBy
        }
        if (typeof payload.summary === 'string' && payload.summary.trim()) {
          existing.summary = clamp(payload.summary, 140)
        } else if (bodyChanged) {
          existing.summary = clamp(
            (existing.points[0] && existing.points[0].cue) || firstMeaningfulSentence(existing.body) || existing.title,
            140,
          )
        }
        const linksBase = Array.isArray(payload.links)
          ? payload.links
          : ((bodyChanged || (Array.isArray(payload.points) && payload.points.length)) ? [] : existing.links)
        existing.links = collectArchiveLinksForItem(
          linksBase,
          existing.body,
          existing.points,
        )
        const hookNow = deriveHookFromStructuredItem({
          ...existing,
          ...(Array.isArray(payload.hookKeywords) ? { hookKeywords: payload.hookKeywords } : {}),
          ...(typeof payload.hookCue === 'string' ? { hookCue: payload.hookCue } : {}),
        }, existing.organizedBy === 'chief' || payload.hasHook === true || existing.hasHook === true)
        existing.hasHook = hookNow.hasHook
        existing.hookKeywords = hookNow.hookKeywords
        existing.hookCue = hookNow.hookCue
        existing.contentHash = computeEntryContentHash(existing)
        existing.updatedAt = Date.now()
        for (const oldItem of replaceTargets) {
          if (oldItem.id === existing.id) continue
          pushArchiveHistorySnapshot(oldItem, payload.by || 'user')
          oldItem.supersededBy = existing.id
          oldItem.supersededReason = clamp(payload.supersededReason || `已被 ${existing.title} 替代`, 160)
          oldItem.updatedAt = Date.now()
        }
        saveArchiveStore(store, lockTarget)
        markIndexDirty()
        return {
          ok: true,
          ...(autoDupMatch ? { deduplicated: true } : {}),
          isSystemGlobalVault: resolved.vaultScope === 'global',
          item: {
            ...existing,
            relations: computeArchiveRelations(store.items, existing),
          },
          meta: getArchiveMeta(rootSessionId, lockTarget),
        }
      }

      const rawTitle = clamp(
        payload.title
          || payload.summary
          || (normPoints[0] && (normPoints[0].title || normPoints[0].cue))
          || '',
        180,
      )
      if (!rawTitle && !nextBody) {
        return { ok: false, error: '新建工程档案需要填写标题或正文内容' }
      }
      const titleKey = normalizeArchiveTitleKey(rawTitle)
      const sameTitle = titleKey && !chiefArchive
        ? store.items.find(it => it.status !== 'archived' && !it.supersededBy && !isChiefArchive(it)
          && normalizeDossierKind(it.dossierKind) === normalizeDossierKind(payload.dossierKind)
          && normalizeArchiveTitleKey(it.title) === titleKey)
        : null
      if (sameTitle && payload.upsertByTitle !== false) {
        const auth = canOriginOverwrite(sameTitle.origin, incomingOrigin)
        if (!auth.allowed) {
          return { ok: false, blocked: true, code: auth.code, error: auth.reason }
        }
        const nextKind = payload.dossierKind !== undefined ? normalizeDossierKind(payload.dossierKind) : (sameTitle.dossierKind || 'note')
        const nextSup = payload.supersededBy !== undefined ? str(payload.supersededBy, '').trim().slice(0, 80) : (sameTitle.supersededBy || '')
        if (nextKind === 'wiki' && sameTitle.dossierKind !== 'wiki' && !nextSup) {
          const activeWikis = store.items.filter(it => it.id !== sameTitle.id && it.status !== 'archived' && it.dossierKind === 'wiki' && !it.supersededBy).length
          if (activeWikis >= WIKI_PER_CABINET_CAP) {
            return { ok: false, error: `当前档案柜专题 Wiki 已达上限（${WIKI_PER_CABINET_CAP} 份），请优先刷新已有专题页` }
          }
        }
        pushArchiveHistorySnapshot(sameTitle, payload.by || 'user')
        sameTitle.body = rawExplicitBody || synthesizedBody || sameTitle.body
        if (payload.folder) sameTitle.folder = str(payload.folder, sameTitle.folder).trim()
        if (['gold', 'silver', 'copper'].includes(payload.paperclip)) {
          if (!(incomingOrigin === 'ai' && payload.paperclip === 'gold')) {
            sameTitle.paperclip = payload.paperclip
          }
        }
        if (payload.origin !== undefined && payload.origin !== '') sameTitle.origin = incomingOrigin
        if (incomingSlot) sameTitle.slot = incomingSlot
        if (nextSourceRef) sameTitle.sourceRef = nextSourceRef
        if (Array.isArray(payload.consolidatedFrom)) sameTitle.consolidatedFrom = normalizeConsolidatedFrom(payload.consolidatedFrom)
        if (payload.dossierKind !== undefined) sameTitle.dossierKind = nextKind
        if (payload.supersededBy !== undefined) sameTitle.supersededBy = nextSup
        if (payload.supersededReason !== undefined) sameTitle.supersededReason = clamp(payload.supersededReason || '', 160)
        if (Array.isArray(payload.compiledFrom)) sameTitle.compiledFrom = normalizeCompiledFrom(payload.compiledFrom)
        if (payload.lastAuditedAt !== undefined) sameTitle.lastAuditedAt = Number(payload.lastAuditedAt) || 0
        if (payload.tags) {
          sameTitle.tags = normalizeTags(Array.isArray(payload.tags) ? payload.tags : String(payload.tags).split(/[,，]/))
        }
        sameTitle.points = Array.isArray(payload.points) && payload.points.length
          ? payload.points.map((p, i) => normalizePoint(p, i)).filter(Boolean).slice(0, POINTS_CAP)
          : extractStructuredPoints(sameTitle.title, sameTitle.body)
        sameTitle.summary = clamp(
          payload.summary || (sameTitle.points[0] && sameTitle.points[0].cue) || firstMeaningfulSentence(sameTitle.body) || sameTitle.title,
          140,
        )
        sameTitle.links = collectArchiveLinksForItem(
          Array.isArray(payload.links) ? payload.links : [],
          sameTitle.body,
          sameTitle.points,
        )
        sameTitle.contentHash = computeEntryContentHash(sameTitle)
        sameTitle.updatedAt = Date.now()
        saveArchiveStore(store, lockTarget)
        markIndexDirty()
        return {
          ok: true,
          isSystemGlobalVault: resolved.vaultScope === 'global',
          item: {
            ...sameTitle,
            relations: computeArchiveRelations(store.items, sameTitle),
          },
          updatedExisting: true,
          meta: getArchiveMeta(rootSessionId, lockTarget),
        }
      }

      const nextKind = normalizeDossierKind(payload.dossierKind)
      const nextSup = str(payload.supersededBy, '').trim().slice(0, 80)
      if (nextKind === 'wiki' && !nextSup) {
        const activeWikis = store.items.filter(it => it.status !== 'archived' && it.dossierKind === 'wiki' && !it.supersededBy).length
        if (activeWikis >= WIKI_PER_CABINET_CAP) {
          return { ok: false, error: `当前档案柜专题 Wiki 已达上限（${WIKI_PER_CABINET_CAP} 份），请优先刷新已有专题页` }
        }
      }

      const parsed = smartParseNoteToDossier({
        title: rawTitle,
        body: nextBody,
        folder: payload.folder,
        paperclip: incomingOrigin === 'ai' && payload.paperclip === 'gold' ? 'silver' : payload.paperclip,
        tags: Array.isArray(payload.tags) ? payload.tags : (typeof payload.tags === 'string' ? payload.tags.split(/[,，]/) : []),
      })
      const baseCreated = {
        id: nextId(resolved.vaultScope === 'global' ? 'glob' : 'arch'),
        sourceNoteId: str(payload.sourceNoteId, ''),
        originId: str(payload.originId, ''),
        originGlobalId: str(payload.originGlobalId, ''),
        title: parsed.title,
        summary: payload.summary || parsed.summary,
        folder: payload.folder || parsed.folder,
        paperclip: (incomingOrigin === 'ai' && (payload.paperclip || parsed.paperclip) === 'gold')
          ? 'silver'
          : (payload.paperclip || parsed.paperclip),
        tags: Array.isArray(payload.tags) ? payload.tags : (typeof payload.tags === 'string' ? payload.tags.split(/[,，]/) : []),
        cold: true,
        takenOutSessions: (payload.takeOutNow || payload.takeOut) && rootSessionId && resolved.vaultScope !== 'global' && incomingOrigin !== 'ai' ? [rootSessionId] : [],
        chiefMountedSessions: resolved.vaultScope === 'global' && payload.mountChief && rootSessionId && incomingOrigin !== 'ai' ? [rootSessionId] : [],
        hasHook: Boolean(payload.hasHook || payload.organizedBy === 'chief'),
        ...(Array.isArray(payload.hookKeywords) ? { hookKeywords: payload.hookKeywords } : {}),
        ...(typeof payload.hookCue === 'string' ? { hookCue: payload.hookCue } : {}),
        organizedBy: ['auto', 'chief', 'user'].includes(payload.organizedBy)
          ? payload.organizedBy
          : (Array.isArray(payload.points) && payload.points.length ? 'user' : 'auto'),
        points: Array.isArray(payload.points) && payload.points.length ? payload.points : parsed.points,
        body: nextBody,
        dossierKind: nextKind,
        supersededBy: nextSup,
        supersededReason: clamp(payload.supersededReason || '', 160),
        compiledFrom: normalizeCompiledFrom(payload.compiledFrom),
        lastAuditedAt: Number(payload.lastAuditedAt) || 0,
        status: normalizeMemoryStatus(payload.status),
        archivedReason: clamp(payload.archivedReason || '', 160),
        origin: incomingOrigin,
        evidence: normalizeEvidenceLevel(payload.evidence, incomingOrigin),
        slot: incomingSlot,
        importance: normalizeImportance(payload.importance, { paperclip: payload.paperclip || parsed.paperclip, category: payload.folder || parsed.folder }),
        ttlCategory: inferTtlCategory(payload.ttlCategory, payload.folder || parsed.folder, parsed.title),
        consolidatedFrom: normalizeConsolidatedFrom(payload.consolidatedFrom),
        sourceRef: nextSourceRef,
        by: chiefArchive ? 'chief' : (payload.by || 'user'),
        sourceSession: rootSessionId,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
      const created = resolved.vaultScope === 'global'
        ? normalizeGlobalVaultEntry(baseCreated)
        : normalizeArchiveItem(baseCreated)
      store.items.unshift(created)
      for (const oldItem of replaceTargets) {
        pushArchiveHistorySnapshot(oldItem, payload.by || 'user')
        oldItem.supersededBy = created.id
        oldItem.supersededReason = clamp(payload.supersededReason || `已被 ${created.title} 替代`, 160)
        oldItem.updatedAt = Date.now()
      }
      saveArchiveStore(store, lockTarget)
      markIndexDirty()
      return {
        ok: true,
        isSystemGlobalVault: resolved.vaultScope === 'global',
        item: created,
        meta: getArchiveMeta(rootSessionId, lockTarget),
      }
    }

    if (op === 'delete' || op === 'remove') {
      const id = str(payload.archiveId || payload.id, '').trim()
      const idx = store.items.findIndex(it => it.id === id)
      if (idx < 0) return { ok: false, error: '未找到要删除的档案：' + id }
      const [removed] = store.items.splice(idx, 1)
      saveArchiveStore(store, lockTarget)
      markIndexDirty()
      return { ok: true, removedId: removed.id, title: removed.title, meta: getArchiveMeta(rootSessionId, lockTarget) }
    }

    if (op === 'clearByIds' || op === 'clearFolder') {
      const ids = new Set(Array.isArray(payload.ids) ? payload.ids.map(x => String(x || '').trim()).filter(Boolean) : [])
      const folder = str(payload.folder, '').trim()
      const before = store.items.length
      store.items = store.items.filter((it) => {
        if (op === 'clearFolder') return it.folder !== folder
        return !ids.has(it.id)
      })
      const removedCount = before - store.items.length
      if (removedCount > 0) saveArchiveStore(store, lockTarget)
      return { ok: true, removedCount, meta: getArchiveMeta(rootSessionId, lockTarget) }
    }

    if (op === 'mountChief' || op === 'unmountChief') {
      if (resolved.vaultScope !== 'global') {
        return { ok: false, error: '仅系统全局档案柜支持助手参阅挂载操作' }
      }
      if (!rootSessionId) {
        return { ok: false, error: '当前为空白新对话（尚未绑定会话 ID），请先在主会话发送一条消息后再供助手参阅' }
      }
      const id = str(payload.archiveId || payload.id, '').trim()
      const item = store.items.find(it => it.id === id)
      if (!item) return { ok: false, error: '未找到该全局档案：' + id }
      const set = new Set(item.chiefMountedSessions || [])
      if (op === 'mountChief') set.add(rootSessionId)
      else set.delete(rootSessionId)
      item.chiefMountedSessions = [...set]
      saveArchiveStore(store, lockTarget)
      return {
        ok: true,
        id: item.id,
        title: item.title,
        chiefMounted: op === 'mountChief',
        isSystemGlobalVault: true,
        counts: getThreeTierArchiveCounts(rootSessionId, [], lockTarget),
      }
    }

    if (op === 'pullByLead') {
      if (resolved.vaultScope === 'global') {
        return { ok: false, denied: true, error: '主代理不可直接拉取全局档案柜未上桌卷宗，请由助手整理呈递或摆上桌面' }
      }
      if (!rootSessionId) {
        return { ok: false, error: '当前为空白新对话，尚未建立本局档案柜' }
      }
      const q = str(payload.archiveId || payload.id || payload.title, '').trim()
      if (!q) return { ok: false, error: 'pullByLead 需要指定档案 id 或标题' }
      const qLow = q.toLowerCase()
      const item = store.items.find(it => it.id === q)
        || store.items.find(it => it.title === q)
        || store.items.find(it => it.title.toLowerCase().includes(qLow))
      if (!item) return { ok: false, error: '未找到本局工程档案：' + q }
      const isOnDesk = Array.isArray(item.takenOutSessions) && item.takenOutSessions.includes(rootSessionId)
      if (!item.hasHook && !isOnDesk && payload.allowUnorganized !== true) {
        return { ok: false, unhooked: true, error: `本局档案《${item.title}》尚未经过助手整理织就钩子，暂未向主代理开放拉阅` }
      }
      item.leadPulledSessions = normalizeSessionIdList([...(item.leadPulledSessions || []), rootSessionId])
      saveArchiveStore(store, lockTarget)
      return {
        ok: true,
        vaultScope: 'session',
        item: {
          ...item,
          viewerStatus: computeArchiveViewerStatus(item, rootSessionId, 'session'),
        },
      }
    }

    if (op === 'pullByChief') {
      const q = str(payload.archiveId || payload.id || payload.title, '').trim()
      if (!q) return { ok: false, error: 'pullByChief 需要指定档案 id 或标题' }
      const qLow = q.toLowerCase()
      const item = store.items.find(it => it.id === q)
        || store.items.find(it => it.title === q)
        || store.items.find(it => it.title.toLowerCase().includes(qLow))
      if (!item) return { ok: false, error: '未找到工程档案：' + q }
      if (resolved.vaultScope === 'global') {
        const mounted = Boolean(rootSessionId && Array.isArray(item.chiefMountedSessions) && item.chiefMountedSessions.includes(rootSessionId))
        if (!item.hasHook && !mounted && payload.allowUnhooked !== true) {
          return { ok: false, unhooked: true, error: `全局档案《${item.title}》尚未经过助手整理织就钩子，请先由人类整理或开放参阅` }
        }
      }
      if (rootSessionId) {
        item.chiefPulledSessions = normalizeSessionIdList([...(item.chiefPulledSessions || []), rootSessionId])
        if (resolved.vaultScope === 'global') {
          item.chiefMountedSessions = normalizeSessionIdList([...(item.chiefMountedSessions || []), rootSessionId])
        }
        saveArchiveStore(store, lockTarget)
      }
      return {
        ok: true,
        vaultScope: resolved.vaultScope,
        isSystemGlobalVault: resolved.vaultScope === 'global',
        item: {
          ...item,
          viewerStatus: computeArchiveViewerStatus(item, rootSessionId, resolved.vaultScope),
        },
      }
    }

    if (op === 'markDeliveredToLead') {
      if (!rootSessionId) return { ok: false, error: '当前为空白新对话，无法向主代理递交档案' }
      const q = str(payload.archiveId || payload.id || payload.title, '').trim()
      if (!q) return { ok: false, error: 'markDeliveredToLead 需要指定档案 id 或标题' }
      const qLow = q.toLowerCase()
      const item = store.items.find(it => it.id === q)
        || store.items.find(it => it.title === q)
        || store.items.find(it => it.title.toLowerCase().includes(qLow))
      if (!item) return { ok: false, error: '未找到工程档案：' + q }
      item.chiefDeliveredSessions = normalizeSessionIdList([...(item.chiefDeliveredSessions || []), rootSessionId])
      saveArchiveStore(store, lockTarget)
      return {
        ok: true,
        vaultScope: resolved.vaultScope,
        isSystemGlobalVault: resolved.vaultScope === 'global',
        item: {
          ...item,
          viewerStatus: computeArchiveViewerStatus(item, rootSessionId, resolved.vaultScope),
        },
      }
    }

    if (op === 'clearUnpinnedWatch') {
      const targetIds = Array.isArray(payload.ids) ? new Set(payload.ids.map(String)) : null
      if (resolved.vaultScope === 'session') {
        store.recentlyUnpinnedWatch = targetIds
          ? (store.recentlyUnpinnedWatch || []).filter(w => w && !targetIds.has(w.id))
          : []
        saveArchiveStore(store, lockTarget)
      }
      return { ok: true, recentlyUnpinnedWatch: store.recentlyUnpinnedWatch || [] }
    }

    if (op === 'setDesktopCapacity') {
      if (resolved.vaultScope !== 'session') {
        return { ok: false, error: '认知桌面容量仅在当前会话档案柜设置，请先绑定对话窗口' }
      }
      const nextCap = normalizeDesktopCapacity(
        {
          maxItems: payload.maxItems,
          tokenBudget: payload.tokenBudget,
        },
        {
          maxItems: store.desktopMaxItems,
          tokenBudget: store.desktopTokenBudget,
        },
      )
      store.desktopMaxItems = nextCap.maxItems
      store.desktopTokenBudget = nextCap.tokenBudget
      store.updatedAt = Date.now()
      saveArchiveStore(store, lockTarget)
      return {
        ok: true,
        maxItems: nextCap.maxItems,
        tokenBudget: nextCap.tokenBudget,
      }
    }

    if (op === 'rollbackHistory') {
      const id = str(payload.archiveId || payload.id, '').trim()
      const item = store.items.find(it => it.id === id)
      if (!item) return { ok: false, error: '未找到该工程档案：' + id }
      const historyList = Array.isArray(item.history) ? item.history : []
      const vIdx = Math.max(0, Math.floor(Number(payload.versionIndex) || 0))
      const snap = historyList[vIdx]
      if (!snap) return { ok: false, error: `历史快照版本 [${vIdx}] 不存在` }
      pushArchiveHistorySnapshot(item, payload.by || 'user')
      item.title = snap.title || item.title
      item.body = snap.body
      item.paperclip = ['gold', 'silver', 'copper'].includes(snap.paperclip) ? snap.paperclip : item.paperclip
      item.supersededBy = str(snap.supersededBy, '').trim().slice(0, 80)
      item.supersededReason = item.supersededBy ? clamp(snap.supersededReason || '', 160) : ''
      item.points = extractStructuredPoints(item.title, item.body)
      item.summary = clamp(snap.summary || (item.points[0] && item.points[0].cue) || firstMeaningfulSentence(item.body) || item.title, 140)
      item.links = collectArchiveLinksForItem([], item.body, item.points)
      item.contentHash = computeEntryContentHash(item)
      item.updatedAt = Date.now()
      saveArchiveStore(store, lockTarget)
      return {
        ok: true,
        id: item.id,
        item: {
          ...item,
          relations: computeArchiveRelations(store.items, item),
        },
        rolledBackFrom: { versionIndex: vIdx, updatedAt: snap.updatedAt },
      }
    }

    if (op === 'cycleClip' || op === 'setClip') {
      const id = str(payload.archiveId || payload.id, '').trim()
      const item = store.items.find(it => it.id === id)
      if (!item) return { ok: false, error: '未找到该工程档案：' + id }
      const order = ['gold', 'silver', 'copper']
      if (order.includes(payload.paperclip)) {
        item.paperclip = payload.paperclip
      } else {
        const nextIdx = (order.indexOf(item.paperclip) + 1) % order.length
        item.paperclip = order[nextIdx]
      }
      item.updatedAt = Date.now()
      saveArchiveStore(store, lockTarget)
      const relations = computeArchiveRelations(store.items, item)
      const affectedDependents = item.paperclip === 'copper'
        ? relations.incoming.filter(dep => dep.paperclip !== 'copper')
        : []
      return { ok: true, id: item.id, paperclip: item.paperclip, affectedDependents }
    }

    if (op === 'moveFolder') {
      const id = str(payload.archiveId || payload.id, '').trim()
      const folder = str(payload.folder, '').trim()
      if (!folder) return { ok: false, error: '请选择目标文件夹抽屉' }
      const item = store.items.find(it => it.id === id)
      if (!item) return { ok: false, error: '未找到该工程档案：' + id }
      item.folder = folder
      if (payload.folderLabel && !store.folders.some(f => f.id === folder)) {
        store.folders.push(normalizeFolder({ id: folder, label: payload.folderLabel, order: 58 }))
      }
      if (resolved.vaultScope === 'session' && folder !== 'inbox') {
        removeWatchEntry(store, item.id, 'session')
      }
      item.updatedAt = Date.now()
      saveArchiveStore(store, lockTarget)
      return { ok: true, id: item.id, folder: item.folder }
    }

    if (op === 'supersede') {
      const id = str(payload.archiveId || payload.id, '').trim()
      const target = store.items.find(it => it.id === id)
      if (!target) return { ok: false, error: '未找到该工程档案：' + id }
      pushArchiveHistorySnapshot(target, payload.by || 'chief')
      const nextSup = str(payload.supersededBy, '').trim().slice(0, 80)
      target.supersededBy = nextSup
      target.supersededReason = nextSup ? clamp(payload.supersededReason || '', 160) : ''
      target.lastAuditedAt = Number(payload.lastAuditedAt) || Date.now()
      target.updatedAt = Date.now()
      saveArchiveStore(store, lockTarget)
      return {
        ok: true,
        id: target.id,
        item: {
          ...target,
          relations: computeArchiveRelations(store.items, target),
        },
        meta: getArchiveMeta(rootSessionId, lockTarget),
      }
    }

    if (op === 'mergeDossiers') {
      const keepId = str(payload.keepId, '').trim()
      const mergeId = str(payload.mergeId, '').trim()
      if (!keepId || !mergeId || keepId === mergeId) {
        return { ok: false, error: '合并卷宗参数无效（keepId 与 mergeId 不可相同）' }
      }
      const keep = store.items.find(it => it.id === keepId)
      const mergeIdx = store.items.findIndex(it => it.id === mergeId)
      if (!keep || mergeIdx < 0) {
        return { ok: false, error: '未找到待合并的源卷宗或目标卷宗' }
      }
      const merged = store.items[mergeIdx]
      pushArchiveHistorySnapshot(keep, payload.by || 'chief')
      pushArchiveHistorySnapshot(merged, payload.by || 'chief')

      keep.tags = normalizeTags([...(keep.tags || []), ...(merged.tags || [])])
      const existingPtTitles = new Set((keep.points || []).map(p => normalizeArchiveTitleKey(p.title)))
      const extraPoints = (merged.points || []).filter(p => p && !existingPtTitles.has(normalizeArchiveTitleKey(p.title)))
      keep.points = [...(keep.points || []), ...extraPoints].slice(0, POINTS_CAP)
      if (merged.body && !keep.body.includes(merged.body.slice(0, 80))) {
        keep.body = cleanMultiline(`${keep.body || ''}\n\n---\n[梦境合并自：${merged.title}]\n${cleanMultiline(merged.body, 3000)}`, 30000)
      }
      keep.links = collectArchiveLinksForItem([...(keep.links || []), merged.title], keep.body, keep.points)
      keep.consolidatedFrom = normalizeConsolidatedFrom([...(keep.consolidatedFrom || []), merged.id])
      keep.contentHash = computeEntryContentHash(keep)
      keep.lastAuditedAt = Date.now()
      keep.updatedAt = Date.now()

      const removeMerged = payload.removeMerged === true
      if (removeMerged) {
        store.items.splice(mergeIdx, 1)
      } else {
        merged.supersededBy = keep.id
        merged.supersededReason = clamp(payload.reason || `梦境漫游合并至：${keep.title}`, 160)
        merged.paperclip = 'copper'
        merged.lastAuditedAt = Date.now()
        merged.updatedAt = Date.now()
      }
      saveArchiveStore(store, lockTarget)
      markIndexDirty()
      return {
        ok: true,
        keepItem: {
          ...keep,
          relations: computeArchiveRelations(store.items, keep),
        },
        mergedItem: removeMerged ? null : merged,
        removed: removeMerged,
        meta: getArchiveMeta(rootSessionId, lockTarget),
      }
    }

    if (op === 'archive' || op === 'restore') {
      const id = str(payload.archiveId || payload.id, '').trim()
      const item = store.items.find(it => it.id === id)
      if (!item) return { ok: false, error: '未找到该工程档案：' + id }
      const isArchive = op === 'archive'
      pushArchiveHistorySnapshot(item, payload.by || 'user')
      if (isArchive) {
        item.status = 'archived'
        item.archivedAt = Date.now()
        item.archivedReason = clamp(payload.reason || payload.archivedReason || '退索引软归档', 160)
        if (rootSessionId && Array.isArray(item.takenOutSessions)) {
          item.takenOutSessions = item.takenOutSessions.filter(s => s !== rootSessionId)
        }
      } else {
        item.status = 'active'
        item.archivedAt = 0
        item.archivedReason = ''
        if (payload.clearSuperseded !== false) {
          item.supersededBy = ''
          item.supersededReason = ''
        }
      }
      item.updatedAt = Date.now()
      saveArchiveStore(store, lockTarget)
      markIndexDirty()
      return {
        ok: true,
        id: item.id,
        status: item.status,
        item: {
          ...item,
          relations: computeArchiveRelations(store.items, item),
        },
        meta: getArchiveMeta(rootSessionId, lockTarget),
      }
    }

    if (op === 'reinforce') {
      const ids = [...new Set(
        (Array.isArray(payload.ids) ? payload.ids : [payload.archiveId || payload.id])
          .map(x => String(x || '').trim())
          .filter(Boolean),
      )]
      if (!ids.length) return { ok: false, error: '缺少待强化的档案 ID' }
      const now = Date.now()
      let updatedCount = 0
      for (const targetId of ids) {
        const it = store.items.find(x => x.id === targetId)
        if (!it || it.status === 'archived') continue
        it.hitCount = Math.max(0, Math.round(Number(it.hitCount) || 0)) + 1
        it.lastReinforcedAt = now
        updatedCount += 1
      }
      if (updatedCount > 0) saveArchiveStore(store, lockTarget)
      return { ok: true, updatedCount, meta: getArchiveMeta(rootSessionId, lockTarget) }
    }

    if (op === 'decay') {
      const factor = Number.isFinite(Number(payload.decayFactor)) ? Number(payload.decayFactor) : 0.5
      let decayedCount = 0
      for (const it of store.items) {
        if (!it || it.status === 'archived') continue
        const before = Math.max(0, Math.round(Number(it.hitCount) || 0))
        const after = computeDecayedHitCount({ ...it, hits: before }, { decayFactor: factor })
        if (after !== before) {
          it.hitCount = after
          decayedCount += 1
        }
      }
      if (decayedCount > 0) saveArchiveStore(store, lockTarget)
      return { ok: true, decayedCount, meta: getArchiveMeta(rootSessionId, lockTarget) }
    }

    if (op === 'readSource') {
      const id = str(payload.archiveId || payload.id, '').trim()
      const item = store.items.find(it => it.id === id)
      if (!item) return { ok: false, error: '未找到该工程档案：' + id }
      if (!item.sourceRef) return { ok: false, error: '该档案未关联独立原文证据切片' }
      const ev = readSourceEvidence(archiveEvidenceBaseDir(lockTarget), item.sourceRef)
      if (!ev.ok) return ev
      if (payload.reinforce !== false && item.status !== 'archived') {
        item.hitCount = Math.max(0, Math.round(Number(item.hitCount) || 0)) + 1
        item.lastReinforcedAt = Date.now()
        saveArchiveStore(store, lockTarget)
      }
      return {
        ok: true,
        id: item.id,
        sourceRef: item.sourceRef,
        evidence: ev,
        hitCount: item.hitCount || 0,
      }
    }

      return { ok: false, error: '未知的档案操作：' + op }
    }
    const opRes = runOp()
    return (opRes && opRes.ok && !opRes.cabinetId && !opRes.isSystemGlobalVault)
      ? { cabinetId: resolved.cabinetId, isSystemGlobalVault: resolved.vaultScope === 'global', ...opRes }
      : opRes
  })
}

