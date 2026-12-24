/**
 * extmem-builtin-crud.js — Builtin Markdown memory CRUD, decay, evidence, prefetch & turn sync.
 * Extracted from external-memory-connectors.js; zero child_process imports.
 */
import fs from 'node:fs'
import path from 'node:path'
import { clamp, scrubExternalMemoryText } from '../core/state-schema.js'
import {
  normalizeProjectKeyInput,
  computeLegacyProjectKeyAliases,
  normalizeMemoryOrigin,
  normalizeEvidenceLevel,
  canOriginOverwrite,
  sanitizeOriginPin,
  isTrustedForReuse,
  normalizeMemoryStatus,
  normalizeMemorySlot,
  normalizeConsolidatedFrom,
  inferTtlCategory,
  normalizeImportance,
  computeTypedMemoryLifecycle,
  computeDecayedHitCount,
} from './memory-lifecycle.js'
import {
  writeSourceEvidence,
  readSourceEvidence,
  loadOrRebuildDerivedIndex,
  markDerivedIndexDirty,
  fuseAndRerankCandidates,
} from './memory-retrieval.js'
import {
  MAX_MEMORY_INDEX_LINES,
  BUILTIN_ACCEPTED_CATEGORIES,
  inferMemoryCategory,
  extractMemoryKeywords,
  defaultChiefMemoryDir,
  defaultChiefMemoryFile,
  sanitizeMemoryProjectKey,
  workspaceChiefMemoryFile,
  resolveSafeProjectKey,
  resolveExistingWorkspaceMemoryFile,
  builtinScopeDir,
  builtinIndexFile,
  readBuiltinHistoryMap,
  pushBuiltinHistorySnapshot,
  markBuiltinIndexesDirty,
  GLOBAL_MEMORY_HEADER,
  workspaceMemoryHeader,
  parseBuiltinLine,
  formatBuiltinLine,
  writeBuiltinLinesAtomic,
  readBuiltinMemoryFile,
} from './extmem-builtin-format.js'

export function listBuiltinMemoryItems(customDir = '', { halfLifeDays = 21, projectKey = '', scope = 'all' } = {}) {
  const safeKey = resolveSafeProjectKey(projectKey)
  const normScope = scope === 'global' || scope === 'workspace' ? scope : 'all'
  const globalItems = normScope === 'workspace'
    ? []
    : readBuiltinMemoryFile(defaultChiefMemoryFile(customDir), { halfLifeDays, scope: 'global', projectKey: '' })
  const wsFile = safeKey && normScope !== 'global' ? resolveExistingWorkspaceMemoryFile(customDir, projectKey) : ''
  const wsItems = wsFile
    ? readBuiltinMemoryFile(wsFile, { halfLifeDays, scope: 'workspace', projectKey: safeKey })
    : []
  const historyMapGlobal = normScope === 'workspace' ? {} : readBuiltinHistoryMap(customDir, 'global', '')
  const historyMapWs = (safeKey && normScope !== 'global') ? readBuiltinHistoryMap(customDir, 'workspace', safeKey) : {}
  const attachHistory = (it) => {
    const hist = it.scope === 'workspace' ? historyMapWs[it.id] : historyMapGlobal[it.id]
    return Array.isArray(hist) && hist.length ? { ...it, historyCount: hist.length } : it
  }
  return [...wsItems, ...globalItems].map(attachHistory)
}

function buildBuiltinEntryFromOpts(cleaned, opts = {}, scope = 'global', safeKey = '') {
  const halfLifeDays = opts && opts.halfLifeDays ? opts.halfLifeDays : 21
  const dateStr = (opts && typeof opts.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(opts.date))
    ? opts.date
    : new Date().toISOString().slice(0, 10)
  const lastActive = (opts && typeof opts.lastActive === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(opts.lastActive))
    ? opts.lastActive
    : dateStr
  const id = `cm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
  const category = (opts && typeof opts.category === 'string' && BUILTIN_ACCEPTED_CATEGORIES.includes(opts.category))
    ? opts.category
    : inferMemoryCategory(cleaned)
  const origin = normalizeMemoryOrigin(opts && opts.origin, 'user')
  const pinned = sanitizeOriginPin(origin, Boolean(opts && opts.pinned))
  const customSource = opts && typeof opts.source === 'string' ? opts.source.trim().slice(0, 80) : ''
  const customWeight = opts && typeof opts.weight === 'string' ? opts.weight.trim().slice(0, 16) : ''
  const slot = normalizeMemorySlot(opts && opts.slot)
  const ttlCategory = inferTtlCategory(opts && opts.ttlCategory, category, cleaned)
  const importance = normalizeImportance(opts && opts.importance, { pinned, category })
  const evidence = normalizeEvidenceLevel(opts && opts.evidence, origin)
  const status = normalizeMemoryStatus(opts && opts.status)
  const archivedAt = status === 'archived' ? (Number(opts && opts.archivedAt) || Date.now()) : 0
  const archivedReason = status === 'archived' ? clamp((opts && opts.archivedReason) || '', 120) : ''
  const consolidatedFrom = normalizeConsolidatedFrom(opts && opts.consolidatedFrom)
  const sourceRef = opts && typeof opts.sourceRef === 'string' ? opts.sourceRef.trim().slice(0, 80) : ''
  return {
    id,
    date: dateStr,
    lastActive,
    category,
    pinned,
    hits: Math.max(0, Math.round(Number(opts && opts.hits) || 0)),
    source: customSource,
    weight: customWeight,
    origin,
    status,
    archivedAt,
    archivedReason,
    slot,
    importance,
    ttlCategory,
    evidence,
    consolidatedFrom,
    sourceRef,
    text: cleaned,
    halfLifeDays,
    scope,
    projectKey: scope === 'workspace' ? safeKey : '',
  }
}

export function addBuiltinMemoryItem(rawText, customDir = '', opts = {}) {
  const cleaned = clamp(scrubExternalMemoryText(String(rawText || '').replace(/[\r\n]+/g, ' ')), 360)
  if (!cleaned) return { ok: false, error: '记忆内容不能为空' }
  const halfLifeDays = opts && opts.halfLifeDays ? opts.halfLifeDays : 21
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  const safeKey = resolveSafeProjectKey(opts && opts.projectKey)
  const targetScope = (opts && opts.scope === 'workspace' && safeKey) ? 'workspace' : 'global'
  const file = targetScope === 'workspace' ? workspaceChiefMemoryFile(dir, safeKey) : defaultChiefMemoryFile(dir)
  const incomingOrigin = normalizeMemoryOrigin(opts && opts.origin, 'user')
  const incomingSlot = normalizeMemorySlot(opts && opts.slot)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const existingInTarget = readBuiltinMemoryFile(file, { halfLifeDays, scope: targetScope, projectKey: safeKey })

  // Pre-validate replaces authority before writing anything (two-phase commit safety)
  const replaceIds = Array.isArray(opts && opts.replaces)
    ? opts.replaces.map(x => String(x || '').trim()).filter(Boolean)
    : (opts && typeof opts.replaces === 'string' && opts.replaces.trim() ? [opts.replaces.trim()] : [])
  const replaceMatches = []
  for (const rid of replaceIds) {
    const loc = locateBuiltinEntryInFile(file, rid, halfLifeDays, targetScope, safeKey)
    if (loc) {
      const auth = canOriginOverwrite(loc.parsed.origin, incomingOrigin)
      if (!auth.allowed) {
        return { ok: false, blocked: true, code: auth.code, error: auth.reason }
      }
      replaceMatches.push(loc)
    }
  }

  // Slot overwrite guard (anti-hallucination self-reinforcement)
  if (incomingSlot) {
    const slotMatch = existingInTarget.find(it => it.slot === incomingSlot && it.status !== 'archived' && !it.supersededBy)
    if (slotMatch) {
      const auth = canOriginOverwrite(slotMatch.origin, incomingOrigin)
      if (!auth.allowed) {
        return { ok: false, blocked: true, code: auth.code, error: auth.reason }
      }
      if (slotMatch.text === cleaned && opts.forceUpdate !== true) {
        return {
          ok: true,
          deduplicated: true,
          item: slotMatch,
          items: listBuiltinMemoryItems(dir, { halfLifeDays, projectKey: safeKey, scope: 'all' }),
          memoryPath: file,
          scope: targetScope,
          projectKey: targetScope === 'workspace' ? safeKey : '',
        }
      }
      return updateBuiltinMemoryItem(slotMatch.id, {
        text: cleaned,
        ...(opts.category ? { category: opts.category } : {}),
        ...(typeof opts.pinned === 'boolean' ? { pinned: sanitizeOriginPin(incomingOrigin, opts.pinned) } : {}),
        origin: incomingOrigin,
        slot: incomingSlot,
        ...(opts.importance !== undefined ? { importance: opts.importance } : {}),
        ...(opts.ttlCategory ? { ttlCategory: opts.ttlCategory } : {}),
        ...(opts.evidence ? { evidence: opts.evidence } : {}),
        ...(opts.sourceEvidence ? { sourceEvidence: opts.sourceEvidence } : {}),
      }, dir, { halfLifeDays, projectKey: safeKey, currentScope: targetScope, callerOrigin: incomingOrigin })
    }
  }

  const dup = existingInTarget.find(it => it.text === cleaned && it.status !== 'archived' && !it.supersededBy)
  if (dup) {
    return {
      ok: true,
      deduplicated: true,
      item: dup,
      items: listBuiltinMemoryItems(dir, { halfLifeDays, projectKey: safeKey, scope: 'all' }),
      memoryPath: file,
      scope: targetScope,
      projectKey: targetScope === 'workspace' ? safeKey : '',
    }
  }

  let sourceRef = opts && typeof opts.sourceRef === 'string' ? opts.sourceRef.trim().slice(0, 80) : ''
  if (opts && typeof opts.sourceEvidence === 'string' && opts.sourceEvidence.trim()) {
    const ev = writeSourceEvidence(builtinScopeDir(dir, targetScope, safeKey), opts.sourceEvidence, {
      label: clamp(cleaned, 60),
      scrubFn: scrubExternalMemoryText,
    })
    if (ev.ok) sourceRef = ev.sourceRef
  }

  const entry = buildBuiltinEntryFromOpts(cleaned, { ...opts, origin: incomingOrigin, sourceRef }, targetScope, safeKey)
  const line = `${formatBuiltinLine(entry)}\n`
  const header = targetScope === 'workspace' ? workspaceMemoryHeader(safeKey) : GLOBAL_MEMORY_HEADER
  const prev = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : header
  const nextContent = prev.endsWith('\n') || !prev ? (prev + line) : (prev + '\n' + line)
  const tmp = `${file}.${process.pid}.${Date.now().toString(36)}.tmp`
  fs.writeFileSync(tmp, nextContent, 'utf8')
  fs.renameSync(tmp, file)

  // Phase 2: after new item is committed, mark superseded entries with history snapshot
  if (replaceMatches.length > 0) {
    try {
      const lines = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').split('\n')
      let changed = false
      for (const loc of replaceMatches) {
        const freshLoc = locateBuiltinEntryInFile(file, loc.parsed.id, halfLifeDays, targetScope, safeKey)
        if (!freshLoc) continue
        pushBuiltinHistorySnapshot(freshLoc.parsed, {
          customDir: dir,
          scope: targetScope,
          safeKey,
          reason: opts.supersededReason || `replaced_by:${entry.id}`,
        })
        const rawSource = freshLoc.parsed.source === 'workspace/MEMORY.md' || freshLoc.parsed.source === 'MEMORY.md' ? '' : (freshLoc.parsed.source || '')
        lines[freshLoc.idx] = formatBuiltinLine({
          ...freshLoc.parsed,
          source: rawSource,
          supersededBy: entry.id,
        })
        changed = true
      }
      if (changed) writeBuiltinLinesAtomic(file, lines)
    } catch {}
  }

  markBuiltinIndexesDirty(dir, safeKey)
  const itemsAfter = listBuiltinMemoryItems(dir, { halfLifeDays, projectKey: safeKey, scope: 'all' })
  const createdItem = itemsAfter.find(it => it.id === entry.id && it.scope === targetScope) || {
    id: entry.id,
    date: entry.date,
    lastActive: entry.lastActive,
    text: cleaned,
    title: clamp(cleaned, 48),
    preview: cleaned,
    category: entry.category,
    pinned: entry.pinned,
    hits: entry.hits,
    origin: entry.origin,
    status: entry.status,
    slot: entry.slot,
    importance: entry.importance,
    ttlCategory: entry.ttlCategory,
    sourceRef: entry.sourceRef,
    consolidatedFrom: entry.consolidatedFrom,
    ...computeTypedMemoryLifecycle(entry, { halfLifeDays }),
    keywords: extractMemoryKeywords(cleaned),
    source: entry.source || (targetScope === 'workspace' ? 'workspace/MEMORY.md' : 'MEMORY.md'),
    ...(entry.weight ? { weight: entry.weight } : {}),
    evidence: entry.evidence,
    scope: targetScope,
    projectKey: targetScope === 'workspace' ? safeKey : '',
  }
  return {
    ok: true,
    item: createdItem,
    items: itemsAfter,
    memoryPath: file,
    scope: targetScope,
    projectKey: targetScope === 'workspace' ? safeKey : '',
  }
}

function locateBuiltinEntryInFile(file, target, halfLifeDays, scope, safeKey) {
  if (!file || !fs.existsSync(file)) return null
  const raw = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
  const lines = raw.split('\n')
  for (let idx = 0; idx < lines.length; idx += 1) {
    const trimmed = lines[idx].trim()
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('>')) continue
    const parsed = parseBuiltinLine(trimmed, idx, halfLifeDays)
    if (!parsed) continue
    if (parsed.id === target || `line-${idx}` === target || parsed.text === target) {
      return { file, lines, idx, parsed, scope, projectKey: scope === 'workspace' ? safeKey : '' }
    }
  }
  return null
}

function resolveBuiltinCandidateLocations(dir, safeKey, preferredScope = '') {
  const globalFile = defaultChiefMemoryFile(dir)
  const wsFile = safeKey ? resolveExistingWorkspaceMemoryFile(dir, safeKey) : ''
  if (preferredScope === 'workspace') {
    return wsFile ? [{ file: wsFile, scope: 'workspace' }] : []
  }
  if (preferredScope === 'global') {
    return [{ file: globalFile, scope: 'global' }]
  }
  const cands = []
  if (wsFile) cands.push({ file: wsFile, scope: 'workspace' })
  cands.push({ file: globalFile, scope: 'global' })
  return cands
}

export function updateBuiltinMemoryItem(idOrText, patchFields = {}, customDir = '', opts = {}) {
  const target = String(idOrText || '').trim()
  if (!target) return { ok: false, error: '缺少待更新的记忆 ID' }
  const halfLifeDays = opts && opts.halfLifeDays ? opts.halfLifeDays : 21
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  const safeKey = resolveSafeProjectKey((opts && opts.projectKey) || (patchFields && patchFields.projectKey) || '')
  const preferredScope = (opts && (opts.currentScope || opts.scope)) || ''
  const cands = resolveBuiltinCandidateLocations(dir, safeKey, preferredScope)
  let found = null
  for (const c of cands) {
    found = locateBuiltinEntryInFile(c.file, target, halfLifeDays, c.scope, safeKey)
    if (found) break
  }
  if (!found && preferredScope) {
    for (const c of resolveBuiltinCandidateLocations(dir, safeKey, '')) {
      found = locateBuiltinEntryInFile(c.file, target, halfLifeDays, c.scope, safeKey)
      if (found) break
    }
  }
  if (!found) {
    const anyExists = cands.some(c => fs.existsSync(c.file))
    return { ok: false, error: anyExists ? '未找到对应记忆条目' : '记忆本尚无内容' }
  }

  const parsed = found.parsed
  const hasExplicitOrigin = (opts && opts.callerOrigin !== undefined && opts.callerOrigin !== '')
    || (patchFields && patchFields.origin !== undefined && patchFields.origin !== '')
  const incomingOrigin = hasExplicitOrigin
    ? normalizeMemoryOrigin((opts && opts.callerOrigin) || patchFields.origin, parsed.origin || 'shared')
    : (parsed.origin || 'shared')
  if (hasExplicitOrigin) {
    const auth = canOriginOverwrite(parsed.origin, incomingOrigin)
    if (!auth.allowed) {
      return { ok: false, blocked: true, code: auth.code, error: auth.reason }
    }
  }

  const cleanText = typeof patchFields.text === 'string' && patchFields.text.trim()
    ? clamp(scrubExternalMemoryText(patchFields.text.replace(/[\r\n]+/g, ' ')), 360)
    : parsed.text
  if (!cleanText) return { ok: false, error: '记忆内容不能为空' }
  const nextCat = (typeof patchFields.category === 'string' && BUILTIN_ACCEPTED_CATEGORIES.includes(patchFields.category))
    ? patchFields.category
    : parsed.category
  const nextPin = typeof patchFields.pinned === 'boolean'
    ? (incomingOrigin === 'ai' ? parsed.pinned : patchFields.pinned)
    : parsed.pinned
  const nextSup = patchFields.supersededBy !== undefined
    ? String(patchFields.supersededBy || '').trim().slice(0, 80)
    : (parsed.supersededBy || '')
  const nextStatus = patchFields.status !== undefined
    ? normalizeMemoryStatus(patchFields.status)
    : (parsed.status || 'active')
  const nextArchivedAt = nextStatus === 'archived'
    ? (Number(patchFields.archivedAt) || parsed.archivedAt || Date.now())
    : 0
  const nextArchivedReason = nextStatus === 'archived'
    ? clamp(patchFields.archivedReason !== undefined ? patchFields.archivedReason : (parsed.archivedReason || ''), 120)
    : ''
  const nextSlot = patchFields.slot !== undefined ? normalizeMemorySlot(patchFields.slot) : (parsed.slot || '')
  const nextImp = patchFields.importance !== undefined
    ? normalizeImportance(patchFields.importance, { pinned: nextPin, category: nextCat })
    : normalizeImportance(parsed.importance, { pinned: nextPin, category: nextCat })
  const nextTtl = patchFields.ttlCategory !== undefined
    ? inferTtlCategory(patchFields.ttlCategory, nextCat, cleanText)
    : (parsed.ttlCategory || inferTtlCategory('', nextCat, cleanText))
  const nextOrigin = (patchFields.origin !== undefined && patchFields.origin !== '')
    ? incomingOrigin
    : (parsed.origin || 'shared')
  const nextEvidence = patchFields.evidence !== undefined
    ? normalizeEvidenceLevel(patchFields.evidence, nextOrigin)
    : (parsed.evidence || 'recorded')
  const nextCons = Array.isArray(patchFields.consolidatedFrom)
    ? normalizeConsolidatedFrom(patchFields.consolidatedFrom)
    : (Array.isArray(parsed.consolidatedFrom) ? parsed.consolidatedFrom : [])
  let nextSrcRef = parsed.sourceRef || ''
  if (typeof patchFields.sourceEvidence === 'string' && patchFields.sourceEvidence.trim()) {
    const ev = writeSourceEvidence(builtinScopeDir(dir, found.scope, safeKey), patchFields.sourceEvidence, {
      label: clamp(cleanText, 60),
      scrubFn: scrubExternalMemoryText,
    })
    if (ev.ok) nextSrcRef = ev.sourceRef
  }

  const reinforce = Boolean(patchFields.reinforce)
  const isContentOrMetaMutation = cleanText !== parsed.text
    || nextCat !== parsed.category
    || nextPin !== parsed.pinned
    || nextStatus !== (parsed.status || 'active')
    || nextSup !== (parsed.supersededBy || '')
    || nextSlot !== (parsed.slot || '')
  if (isContentOrMetaMutation && !parsed.id.startsWith('line-')) {
    pushBuiltinHistorySnapshot(parsed, {
      customDir: dir,
      scope: found.scope,
      safeKey,
      reason: patchFields.historyReason || (nextStatus === 'archived' ? 'archived' : 'updated'),
    })
  }

  const nextHits = reinforce ? (parsed.hits + 1) : parsed.hits
  const todayStr = new Date().toISOString().slice(0, 10)
  const nextLast = reinforce ? todayStr : (parsed.lastActive || parsed.date || todayStr)
  const resolvedId = parsed.id.startsWith('line-')
    ? `cm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    : parsed.id
  const rawSource = parsed.source === 'workspace/MEMORY.md' || parsed.source === 'MEMORY.md' ? '' : (parsed.source || '')
  const updatedLine = formatBuiltinLine({
    id: resolvedId,
    date: parsed.date || todayStr,
    lastActive: nextLast,
    category: nextCat,
    pinned: nextPin,
    hits: nextHits,
    supersededBy: nextSup,
    source: rawSource,
    weight: parsed.weight || '',
    origin: nextOrigin,
    status: nextStatus,
    archivedAt: nextArchivedAt,
    archivedReason: nextArchivedReason,
    slot: nextSlot,
    importance: nextImp,
    ttlCategory: nextTtl,
    evidence: nextEvidence,
    consolidatedFrom: nextCons,
    sourceRef: nextSrcRef,
    text: cleanText,
  })

  const requestedScope = (patchFields.scope === 'global' || patchFields.scope === 'workspace')
    ? patchFields.scope
    : found.scope
  if (requestedScope !== found.scope) {
    if (requestedScope === 'workspace' && !safeKey) {
      return { ok: false, error: '当前对话未绑定项目工作区，无法移入项目记忆' }
    }
    const dstFile = requestedScope === 'workspace' ? workspaceChiefMemoryFile(dir, safeKey) : defaultChiefMemoryFile(dir)
    const dstHeader = requestedScope === 'workspace' ? workspaceMemoryHeader(safeKey) : GLOBAL_MEMORY_HEADER
    const dstPrevRaw = fs.existsSync(dstFile) ? fs.readFileSync(dstFile, 'utf8').replace(/\r\n/g, '\n') : dstHeader
    const dstLines = dstPrevRaw.split('\n')
    let replacedInDst = false
    const nextDstLines = dstLines.map((line, idx) => {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('>')) return line
      const p = parseBuiltinLine(trimmed, idx, halfLifeDays)
      if (p && p.id === resolvedId) {
        replacedInDst = true
        return updatedLine
      }
      return line
    })
    if (!replacedInDst) {
      while (nextDstLines.length > 0 && nextDstLines[nextDstLines.length - 1] === '') nextDstLines.pop()
      nextDstLines.push(updatedLine)
    }
    writeBuiltinLinesAtomic(dstFile, nextDstLines)
    const remainingSrcLines = found.lines.filter((_, idx) => idx !== found.idx)
    writeBuiltinLinesAtomic(found.file, remainingSrcLines)
    markBuiltinIndexesDirty(dir, safeKey)
    const itemsAfter = listBuiltinMemoryItems(dir, { halfLifeDays, projectKey: safeKey, scope: 'all' })
    return {
      ok: true,
      item: itemsAfter.find(it => it.id === resolvedId && it.scope === requestedScope) || null,
      items: itemsAfter,
      memoryPath: dstFile,
      scope: requestedScope,
      projectKey: requestedScope === 'workspace' ? safeKey : '',
    }
  }

  const nextLines = found.lines.slice()
  nextLines[found.idx] = updatedLine
  writeBuiltinLinesAtomic(found.file, nextLines)
  markBuiltinIndexesDirty(dir, safeKey)
  const itemsAfter = listBuiltinMemoryItems(dir, { halfLifeDays, projectKey: safeKey, scope: 'all' })
  return {
    ok: true,
    item: itemsAfter.find(it => it.id === resolvedId && it.scope === found.scope) || null,
    items: itemsAfter,
    memoryPath: found.file,
    scope: found.scope,
    projectKey: found.projectKey,
  }
}

export function archiveBuiltinMemoryItem(idOrText, { reason = '退索引软归档', callerOrigin = '' } = {}, customDir = '', opts = {}) {
  return updateBuiltinMemoryItem(idOrText, {
    status: 'archived',
    archivedAt: Date.now(),
    archivedReason: reason || '退索引软归档',
    historyReason: 'soft_archive',
  }, customDir, { ...opts, ...(callerOrigin ? { callerOrigin } : {}) })
}

export function restoreBuiltinMemoryItem(idOrText, customDir = '', opts = {}) {
  return updateBuiltinMemoryItem(idOrText, {
    status: 'active',
    archivedAt: 0,
    archivedReason: '',
    supersededBy: '',
    historyReason: 'restore_active',
  }, customDir, opts)
}

export function rollbackBuiltinMemoryItem(idOrText, versionIndex = 0, customDir = '', opts = {}) {
  const target = String(idOrText || '').trim()
  if (!target) return { ok: false, error: '缺少待回滚的记忆 ID' }
  const halfLifeDays = opts && opts.halfLifeDays ? opts.halfLifeDays : 21
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  const safeKey = resolveSafeProjectKey(opts && opts.projectKey)
  const preferredScope = (opts && (opts.currentScope || opts.scope)) || ''
  const cands = resolveBuiltinCandidateLocations(dir, safeKey, preferredScope)
  let found = null
  for (const c of cands) {
    found = locateBuiltinEntryInFile(c.file, target, halfLifeDays, c.scope, safeKey)
    if (found) break
  }
  if (!found) return { ok: false, error: '未找到待回滚的记忆条目' }
  const histMap = readBuiltinHistoryMap(dir, found.scope, safeKey)
  const historyList = Array.isArray(histMap[found.parsed.id]) ? histMap[found.parsed.id] : []
  const vIdx = Math.max(0, Math.floor(Number(versionIndex) || 0))
  const snap = historyList[vIdx]
  if (!snap) return { ok: false, error: `历史快照版本 [${vIdx}] 不存在` }
  return updateBuiltinMemoryItem(found.parsed.id, {
    text: snap.text || found.parsed.text,
    category: snap.category || found.parsed.category,
    pinned: Boolean(snap.pinned),
    status: snap.status || 'active',
    supersededBy: snap.supersededBy || '',
    slot: snap.slot || '',
    importance: snap.importance,
    ttlCategory: snap.ttlCategory,
    historyReason: `rollback:${vIdx}`,
  }, dir, { halfLifeDays, projectKey: safeKey, currentScope: found.scope })
}

export function reinforceBuiltinMemoryItems(itemsOrIds = [], customDir = '', { projectKey = '' } = {}) {
  const list = Array.isArray(itemsOrIds) ? itemsOrIds : [itemsOrIds]
  if (!list.length) return { ok: true, reinforcedCount: 0 }
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  const safeKey = sanitizeMemoryProjectKey(projectKey)
  const seen = new Set()
  const deduped = []
  for (const entry of list) {
    const id = entry && typeof entry === 'object' ? String(entry.id || '').trim() : String(entry || '').trim()
    if (!id || id.startsWith('line-') || seen.has(id)) continue
    seen.add(id)
    deduped.push(entry)
  }
  if (!deduped.length) return { ok: true, reinforcedCount: 0 }
  touchBuiltinMemoryHits(deduped, dir, safeKey)
  return { ok: true, reinforcedCount: deduped.length, reinforcedIds: [...seen] }
}

export function applyBuiltinMemoryDecay(customDir = '', { projectKey = '', decayFactor = 0.5, halfLifeDays = 21 } = {}) {
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  const safeKey = sanitizeMemoryProjectKey(projectKey)
  const files = [
    { file: defaultChiefMemoryFile(dir), scope: 'global' },
    ...(safeKey ? [{ file: resolveExistingWorkspaceMemoryFile(dir, safeKey), scope: 'workspace' }] : []),
  ]
  let decayedCount = 0
  let protectedCount = 0
  for (const entry of files) {
    if (!entry.file || !fs.existsSync(entry.file)) continue
    const lines = fs.readFileSync(entry.file, 'utf8').replace(/\r\n/g, '\n').split('\n')
    let changed = false
    const nextLines = lines.map((line, idx) => {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('>')) return line
      const parsed = parseBuiltinLine(trimmed, idx, halfLifeDays)
      if (!parsed || parsed.status === 'archived') return line
      if (parsed.protected) {
        protectedCount += 1
        return line
      }
      const nextHits = computeDecayedHitCount(parsed, { decayFactor })
      if (nextHits === parsed.hits) return line
      changed = true
      decayedCount += 1
      const rawSrc = parsed.source === 'workspace/MEMORY.md' || parsed.source === 'MEMORY.md' ? '' : (parsed.source || '')
      return formatBuiltinLine({ ...parsed, source: rawSrc, hits: nextHits })
    })
    if (changed) writeBuiltinLinesAtomic(entry.file, nextLines)
  }
  if (decayedCount > 0) markBuiltinIndexesDirty(dir, safeKey)
  return { ok: true, decayedCount, protectedCount }
}

export function readBuiltinMemorySourceEvidence(idOrRef, customDir = '', { projectKey = '', reinforce = true } = {}) {
  const key = String(idOrRef || '').trim()
  if (!key) return { ok: false, error: '缺少记忆 ID 或证据切片引用' }
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  const safeKey = sanitizeMemoryProjectKey(projectKey)
  const items = listBuiltinMemoryItems(dir, { projectKey: safeKey, scope: 'all' })
  const matchedItem = items.find(it => it.id === key || it.sourceRef === key)
  const sourceRef = matchedItem ? matchedItem.sourceRef : key
  const targetScope = matchedItem && matchedItem.scope === 'workspace' ? 'workspace' : 'global'
  if (!sourceRef) return { ok: false, error: '该记忆条目未关联独立原文证据切片' }
  let ev = readSourceEvidence(builtinScopeDir(dir, targetScope, safeKey), sourceRef)
  if (!ev.ok && targetScope === 'workspace') {
    ev = readSourceEvidence(builtinScopeDir(dir, 'global', ''), sourceRef)
  }
  if (!ev.ok) return ev
  if (reinforce && matchedItem && matchedItem.status !== 'archived') {
    touchBuiltinMemoryHits([matchedItem], dir, safeKey)
  }
  return {
    ok: true,
    itemId: matchedItem ? matchedItem.id : '',
    sourceRef,
    evidence: ev,
  }
}

export function rebuildBuiltinMemoryIndex(customDir = '', { projectKey = '', halfLifeDays = 21 } = {}) {
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  const safeKey = sanitizeMemoryProjectKey(projectKey)
  const all = listBuiltinMemoryItems(dir, { halfLifeDays, projectKey: safeKey, scope: 'all' })
  const indexPath = builtinIndexFile(dir, safeKey ? 'workspace' : 'global', safeKey)
  markDerivedIndexDirty(indexPath)
  const res = loadOrRebuildDerivedIndex(indexPath, all)
  return { ok: true, rebuilt: res.rebuilt, docCount: res.index.docCount, indexPath }
}

export function removeBuiltinMemoryItem(idOrText, customDir = '', opts = {}) {
  const target = String(idOrText || '').trim()
  if (!target) return { ok: false, error: '缺少待删除的记忆 ID' }
  const halfLifeDays = opts && opts.halfLifeDays ? opts.halfLifeDays : 21
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  const safeKey = resolveSafeProjectKey(opts && opts.projectKey)
  const preferredScope = (opts && (opts.scope || opts.currentScope)) || ''
  const cands = resolveBuiltinCandidateLocations(dir, safeKey, preferredScope)
  let found = null
  for (const c of cands) {
    found = locateBuiltinEntryInFile(c.file, target, halfLifeDays, c.scope, safeKey)
    if (found) break
  }
  if (!found && preferredScope) {
    for (const c of resolveBuiltinCandidateLocations(dir, safeKey, '')) {
      found = locateBuiltinEntryInFile(c.file, target, halfLifeDays, c.scope, safeKey)
      if (found) break
    }
  }
  if (!found) {
    const anyExists = cands.some(c => fs.existsSync(c.file))
    return { ok: false, error: anyExists ? '未找到对应记忆条目' : '记忆本尚无内容' }
  }
  const kept = found.lines.filter((_, idx) => idx !== found.idx)
  writeBuiltinLinesAtomic(found.file, kept)
  markBuiltinIndexesDirty(dir, safeKey)
  return {
    ok: true,
    removed: target,
    items: listBuiltinMemoryItems(dir, { halfLifeDays, projectKey: safeKey, scope: 'all' }),
    memoryPath: found.file,
    scope: found.scope,
    projectKey: found.projectKey,
  }
}

function touchFileMemoryHits(file, idSet) {
  if (!file || !idSet.size || !fs.existsSync(file)) return
  try {
    const lines = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').split('\n')
    const todayStr = new Date().toISOString().slice(0, 10)
    let changed = false
    const nextLines = lines.map((line, idx) => {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('>')) return line
      const parsed = parseBuiltinLine(trimmed, idx)
      if (!parsed || !idSet.has(parsed.id)) return line
      changed = true
      const rawSrc = parsed.source === 'workspace/MEMORY.md' || parsed.source === 'MEMORY.md' ? '' : (parsed.source || '')
      return formatBuiltinLine({
        ...parsed,
        source: rawSrc,
        hits: parsed.hits + 1,
        lastActive: todayStr,
      })
    })
    if (changed) writeBuiltinLinesAtomic(file, nextLines)
  } catch {}
}

function touchBuiltinMemoryHits(itemsOrIds = [], customDir = '', projectKey = '') {
  const list = Array.isArray(itemsOrIds) ? itemsOrIds : []
  const globalIds = new Set()
  const wsIds = new Set()
  for (const entry of list) {
    if (entry && typeof entry === 'object') {
      const id = String(entry.id || '').trim()
      if (!id || id.startsWith('line-')) continue
      if (entry.scope === 'workspace') wsIds.add(id)
      else globalIds.add(id)
    } else {
      const id = String(entry || '').trim()
      if (id && !id.startsWith('line-')) globalIds.add(id)
    }
  }
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  touchFileMemoryHits(defaultChiefMemoryFile(dir), globalIds)
  const wsFile = resolveExistingWorkspaceMemoryFile(dir, projectKey)
  if (wsFile && wsIds.size > 0) touchFileMemoryHits(wsFile, wsIds)
}

export function builtinMarkdownPrefetch(slotCfg, {
  query,
  topK,
  recordHit = false,
  explicitReinforce = false,
  invocationMode = '',
  includeAllOnMiss = false,
  includeSuperseded = false,
  includeArchived = false,
  includeExpired = false,
  trustedOnly = false,
  minScore,
  enableMmr = true,
  projectKey = '',
} = {}) {
  const effectiveTopK = Math.max(1, Number(topK !== undefined ? topK : (slotCfg && slotCfg.topK)) || 5)
  const dir = (slotCfg && slotCfg.vaultPath && slotCfg.vaultPath.trim()) || defaultChiefMemoryDir()
  const halfLifeDays = (slotCfg && slotCfg.decayHalfLifeDays) || 21
  const safeKey = sanitizeMemoryProjectKey(projectKey)
  const rawAll = listBuiltinMemoryItems(dir, { halfLifeDays, projectKey: safeKey, scope: 'all' })
  if (!rawAll.length) {
    return { items: [], promptText: '', providerLabel: '自带记事本' }
  }
  const pool = rawAll.filter((it) => {
    if (!it) return false
    if (!includeArchived && it.status === 'archived') return false
    if (!includeSuperseded && it.supersededBy) return false
    if (!includeExpired && it.expired) return false
    if (trustedOnly && !isTrustedForReuse(it)) return false
    return true
  })
  if (!pool.length) {
    return { items: [], promptText: '', providerLabel: '自带记事本' }
  }
  // Enforce Index-first 200-line ceiling on active retrieval index without truncating truth MEMORY.md
  const all = pool.length > MAX_MEMORY_INDEX_LINES
    ? pool.slice().sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || (b.vitality || 0) - (a.vitality || 0)).slice(0, MAX_MEMORY_INDEX_LINES)
    : pool

  const indexPath = builtinIndexFile(dir, safeKey ? 'workspace' : 'global', safeKey)
  const { index: derivedIndex } = loadOrRebuildDerivedIndex(indexPath, all)

  const qStr = String(query || '').trim()
  let picked = []
  if (qStr) {
    const fused = fuseAndRerankCandidates(all, qStr, {
      topK: effectiveTopK,
      minScore: Number.isFinite(Number(minScore)) ? Number(minScore) : (includeAllOnMiss ? 0 : 0.2),
      enableMmr,
      derivedIndex,
      includeAllOnMiss,
    })
    picked = fused.map(({ item: it, score, lexScore, graphScore, agreementHit, mmrApplied }) => {
      let preview = it.preview
      if (it.supersededBy) {
        preview = `[已过时 -> 见 ${it.supersededBy}] ${it.preview}`
      }
      return {
        ...it,
        preview,
        lexScore,
        graphScore,
        agreementHit,
        mmrApplied,
        score: Number(score.toFixed(3)),
      }
    })
  }

  if (picked.length < effectiveTopK && (!qStr || includeAllOnMiss)) {
    const pickedIds = new Set(picked.map(p => `${p.scope || 'global'}:${p.id}`))
    const pinnedExtras = all.filter(x => x.pinned && !pickedIds.has(`${x.scope || 'global'}:${x.id}`))
    for (const pe of pinnedExtras) {
      if (picked.length >= effectiveTopK) break
      picked.push({ ...pe, score: Number(pe.score) || 1 })
      pickedIds.add(`${pe.scope || 'global'}:${pe.id}`)
    }
    if (includeAllOnMiss) {
      for (const cand of all) {
        if (picked.length >= effectiveTopK) break
        const key = `${cand.scope || 'global'}:${cand.id}`
        if (!pickedIds.has(key)) {
          picked.push({ ...cand, score: Number(cand.score) || 0.1 })
          pickedIds.add(key)
        }
      }
    }
  } else if (!qStr && !picked.length && all.length <= 8) {
    picked = all.slice(0, Math.min(4, effectiveTopK)).map(it => ({ ...it, score: 0.5 }))
  }

  // Zero passive self-reinforcement: ONLY explicit tool invocation or explicitReinforce flag increments hits
  const allowReinforce = explicitReinforce === true || (invocationMode === 'explicit_tool' && recordHit === true)
  if (allowReinforce && picked.length > 0) {
    touchBuiltinMemoryHits(picked, dir, safeKey)
  }
  return {
    items: picked,
    promptText: '',
    providerLabel: '自带记事本',
  }
}

const PREFERENCE_SIGNAL_RE = /(?:记住|帮我记|别忘了|以后都|我习惯|我喜欢|我偏好|千万别|不要再|请总是|叫我|称呼|约定好)/
const WORKSPACE_SCOPE_SIGNAL_RE = /(?:本项目|这个项目|本仓库|这个仓库|当前项目|当前仓库|此项目|此仓库|this\s+repo|this\s+project|this\s+workspace)/i

export function builtinMarkdownSyncTurn(slotCfg, { userText, turnKind = 'chief_chat', projectKey = '' } = {}) {
  if (turnKind !== 'chief_chat') return { skipped: 'not-chief-chat' }
  const clean = scrubExternalMemoryText(userText).replace(/[\r\n]+/g, ' ').trim()
  if (!clean || clean.length < 4 || !PREFERENCE_SIGNAL_RE.test(clean)) {
    return { skipped: 'no-explicit-preference-signal' }
  }
  const dir = (slotCfg && slotCfg.vaultPath && slotCfg.vaultPath.trim()) || defaultChiefMemoryDir()
  const safeKey = sanitizeMemoryProjectKey(projectKey)
  const scope = safeKey && WORKSPACE_SCOPE_SIGNAL_RE.test(clean) ? 'workspace' : 'global'
  return addBuiltinMemoryItem(clean, dir, { scope, projectKey: safeKey })
}
