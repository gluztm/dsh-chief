/**
 * extmem-builtin-format.js — Builtin Markdown memory schema, parser, formatter, vitality & history helpers.
 * Extracted from external-memory-connectors.js; zero child_process imports.
 */
import fs from 'node:fs'
import os from 'node:os'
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
import { tokenizeBilingualQuery } from './extmem-markdown-vault.js'

export const MAX_MEMORY_INDEX_LINES = 200
/* ----------------------------------------------------- builtin-md & discovery */

export const EXT_MEM_CATEGORIES = ['preference', 'rule', 'decision', 'lesson', 'bond']
export const BUILTIN_ACCEPTED_CATEGORIES = [...EXT_MEM_CATEGORIES, 'vibe']

const KEYWORD_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'have', 'will', 'your', 'about', 'just',
  '我们', '你们', '他们', '这个', '那个', '一些', '已经', '需要', '进行', '通过', '如果', '但是', '因为', '所以',
  '可以', '没有', '不是', '时候', '什么', '怎么', '如何', '当前', '现在', '以后', '之前', '不要', '记住', '助手',
])

export function inferMemoryCategory(text) {
  const s = String(text || '')
  if (/(?:绝不|禁止|严禁|底线|红线|千万别|不要再|规矩|必须|约定好|先商量|先确认|never|forbid|must not|\brule\b)/i.test(s)) {
    return 'rule'
  }
  if (/(?:踩坑|教训|报错|崩溃|\bbug\b|修复|根因|故障|排查|注意避免|pitfall|\bfix\b|\berror\b)/i.test(s)) {
    return 'lesson'
  }
  if (/(?:决定|架构|方案|采用|技术栈|端口|路径|仓库|版本|接口|protocol|schema|design|deploy)/i.test(s)) {
    return 'decision'
  }
  if (/(?:叫我|称呼|昵称|人设|纪念|心情|陪伴|朋友|喜欢聊|\btone\b|\bpersona\b|\bname\b)/i.test(s)) {
    return 'bond'
  }
  return 'preference'
}

export function extractMemoryKeywords(text) {
  const tokens = tokenizeBilingualQuery(text)
  const out = []
  for (const tok of tokens) {
    if (!tok || tok.length < 2 || KEYWORD_STOPWORDS.has(tok)) continue
    if (/^\d+$/.test(tok)) continue
    out.push(tok)
    if (out.length >= 5) break
  }
  return out
}

export function computeMemoryVitality(item, halfLifeDays = 21, nowMs = Date.now()) {
  const it = item && typeof item === 'object' ? item : {}
  if (it.ttlCategory || it.status === 'archived' || Number.isFinite(Number(it.importance))) {
    return computeTypedMemoryLifecycle(it, { halfLifeDays, nowMs })
  }
  const hl = Math.max(3, Math.min(365, Math.round(Number(halfLifeDays) || 21)))
  const rawDate = String((it && (it.lastActive || it.date)) || '').trim()
  let ts = 0
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
    const [y, m, d] = rawDate.split('-').map(Number)
    ts = Date.UTC(y, m - 1, d)
  } else {
    ts = nowMs - 3 * 86400000
  }
  const daysSince = Math.max(0, Number(((nowMs - ts) / 86400000).toFixed(1)))
  if (it && it.pinned) {
    return { vitality: 100, daysSince, stage: 'pinned', halfLifeDays: hl, expired: false, protected: true }
  }
  const hits = Math.max(0, Number((it && it.hits) || 0))
  const effectiveHalfLife = hl * (1 + Math.min(8, hits) * 0.45)
  const retention = Math.exp((-daysSince * Math.LN2) / effectiveHalfLife)
  const vitality = Math.round(Math.max(0.12, Math.min(1, retention)) * 100)
  const stage = vitality >= 72 ? 'fresh' : (vitality >= 40 ? 'warm' : 'fading')
  return { vitality, daysSince, stage, halfLifeDays: hl, expired: false, protected: false }
}

export function defaultChiefMemoryDir() {
  const dshHome = (process.env && process.env.DSH_HOME && process.env.DSH_HOME.trim())
    ? process.env.DSH_HOME.trim()
    : path.join(os.homedir(), '.dsh')
  return path.join(dshHome, 'chief', 'memory')
}

export function defaultChiefMemoryFile(customDir = '') {
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  return path.join(dir, 'MEMORY.md')
}

export function sanitizeMemoryProjectKey(projectKey = '') {
  const raw = String(projectKey == null ? '' : projectKey).trim()
  if (!raw) return ''
  const cleaned = raw
    .replace(/\.\.+/g, '-')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 80)
    .replace(/^[.-]+|[.-]+$/g, '')
  if (!cleaned || cleaned === '.' || cleaned === '..' || cleaned.includes('..') || /[/\\]/.test(cleaned)) {
    return ''
  }
  return cleaned
}

export function workspaceChiefMemoryFile(customDir = '', projectKey = '') {
  const safeKey = resolveSafeProjectKey(projectKey)
  if (!safeKey) return ''
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  return path.join(dir, 'projects', safeKey, 'MEMORY.md')
}

export function resolveSafeProjectKey(rawKey = '') {
  const s = String(rawKey == null ? '' : rawKey).trim()
  if (!s) return ''
  if ((/[\\/:]/.test(s) || path.isAbsolute(s)) && !s.includes('..')) {
    return sanitizeMemoryProjectKey(normalizeProjectKeyInput(s))
  }
  return sanitizeMemoryProjectKey(s)
}

export function resolveExistingWorkspaceMemoryFile(customDir = '', projectKey = '') {
  const safeKey = resolveSafeProjectKey(projectKey)
  if (!safeKey) return ''
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  const primary = workspaceChiefMemoryFile(dir, safeKey)
  if (primary && fs.existsSync(primary)) return primary
  const aliases = computeLegacyProjectKeyAliases(projectKey)
  for (const alias of aliases) {
    const cleanAlias = sanitizeMemoryProjectKey(alias)
    if (!cleanAlias) continue
    const cand = path.join(dir, 'projects', cleanAlias, 'MEMORY.md')
    if (fs.existsSync(cand)) return cand
  }
  return primary
}

export function builtinScopeDir(customDir = '', scope = 'global', safeKey = '') {
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  if (scope === 'workspace' && safeKey) {
    return path.join(dir, 'projects', safeKey)
  }
  return dir
}

function builtinHistoryFile(customDir = '', scope = 'global', safeKey = '') {
  return path.join(builtinScopeDir(customDir, scope, safeKey), 'MEMORY_HISTORY.json')
}

export function builtinIndexFile(customDir = '', scope = 'global', safeKey = '') {
  return path.join(builtinScopeDir(customDir, scope, safeKey), 'MEMORY_INDEX.json')
}

export function readBuiltinHistoryMap(customDir = '', scope = 'global', safeKey = '') {
  const file = builtinHistoryFile(customDir, scope, safeKey)
  if (!file || !fs.existsSync(file)) return {}
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
    return raw && typeof raw === 'object' && raw.byId && typeof raw.byId === 'object' ? raw.byId : {}
  } catch {
    return {}
  }
}

function writeBuiltinHistoryMap(byId, customDir = '', scope = 'global', safeKey = '') {
  const file = builtinHistoryFile(customDir, scope, safeKey)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.${Date.now().toString(36)}.tmp`
  fs.writeFileSync(tmp, JSON.stringify({ version: 1, byId }, null, 2), 'utf8')
  fs.renameSync(tmp, file)
}

export function pushBuiltinHistorySnapshot(item, { customDir = '', scope = 'global', safeKey = '', reason = '' } = {}) {
  if (!item || !item.id) return
  const byId = readBuiltinHistoryMap(customDir, scope, safeKey)
  const prev = Array.isArray(byId[item.id]) ? byId[item.id] : []
  const snap = {
    text: item.text || '',
    category: item.category || 'preference',
    pinned: Boolean(item.pinned),
    origin: normalizeMemoryOrigin(item.origin, 'shared'),
    status: normalizeMemoryStatus(item.status),
    slot: item.slot || '',
    importance: Number.isFinite(Number(item.importance)) ? Number(item.importance) : 0.5,
    ttlCategory: item.ttlCategory || 'factual',
    supersededBy: item.supersededBy || '',
    reason: clamp(reason || '', 120),
    savedAt: Date.now(),
  }
  byId[item.id] = [snap, ...prev].slice(0, 10)
  try {
    writeBuiltinHistoryMap(byId, customDir, scope, safeKey)
  } catch {}
}

export function markBuiltinIndexesDirty(customDir = '', safeKey = '') {
  markDerivedIndexDirty(builtinIndexFile(customDir, 'global', ''))
  if (safeKey) markDerivedIndexDirty(builtinIndexFile(customDir, 'workspace', safeKey))
}

export const GLOBAL_MEMORY_HEADER = '# DSH 助手记忆本 (MEMORY.md)\n\n> 本文件为纯文本 Markdown，你可以随时用记事本或 Obsidian 打开修改；仅对助手生效，对主对话 @lead 保持 0 字节隔离。\n\n'

export function workspaceMemoryHeader(safeKey) {
  return `# DSH 项目工作区记忆本 (MEMORY.md · ${safeKey})\n\n> 本文件仅对当前项目工作区生效，切换项目自动隔离，对主对话 @lead 保持 0 字节隔离。\n\n`
}

const BUILTIN_LINE_META_RE = /^-\s+\[([^\]]+)\]\s*(.+)$/
const BUILTIN_PLAIN_BULLET_RE = /^[-*]\s+(.+)$/

export function parseBuiltinLine(trimmed, lineIndex, halfLifeDays = 21) {
  const mm = trimmed.match(BUILTIN_LINE_META_RE)
  if (mm) {
    const metaStr = mm[1]
    const text = mm[2].trim()
    if (!text) return null
    const parts = metaStr.split('|').map(s => s.trim()).filter(Boolean)
    let date = ''
    let id = ''
    let category = ''
    let pinned = false
    let hits = 0
    let lastActive = ''
    let supersededBy = ''
    let customSource = ''
    let customWeight = ''
    let origin = ''
    let status = 'active'
    let archivedAt = 0
    let archivedReason = ''
    let slot = ''
    let importance
    let ttlCategory = ''
    let evidence = ''
    let consolidatedFrom = []
    let sourceRef = ''
    for (const part of parts) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(part)) {
        if (!date) date = part
      } else if (part.startsWith('id=')) {
        id = part.slice(3).trim()
      } else if (part.startsWith('cat=')) {
        const c = part.slice(4).trim()
        if (BUILTIN_ACCEPTED_CATEGORIES.includes(c)) category = c
      } else if (part.startsWith('pin=')) {
        const p = part.slice(4).trim()
        pinned = p === '1' || p === 'true'
      } else if (part.startsWith('hits=')) {
        hits = Math.max(0, Math.round(Number(part.slice(5).trim()) || 0))
      } else if (part.startsWith('last=')) {
        const l = part.slice(5).trim()
        if (/^\d{4}-\d{2}-\d{2}$/.test(l)) lastActive = l
      } else if (part.startsWith('sup=') || part.startsWith('superseded=')) {
        supersededBy = part.slice(part.indexOf('=') + 1).trim().slice(0, 80)
      } else if (part.startsWith('src=')) {
        customSource = part.slice(4).trim().slice(0, 80)
      } else if (part.startsWith('w=')) {
        customWeight = part.slice(2).trim().slice(0, 16)
      } else if (part.startsWith('origin=')) {
        origin = normalizeMemoryOrigin(part.slice(7).trim(), 'shared')
      } else if (part.startsWith('status=')) {
        status = normalizeMemoryStatus(part.slice(7).trim())
      } else if (part.startsWith('archAt=')) {
        archivedAt = Math.max(0, Number(part.slice(7).trim()) || 0)
      } else if (part.startsWith('archReason=')) {
        archivedReason = part.slice(11).trim().slice(0, 140)
      } else if (part.startsWith('slot=')) {
        slot = normalizeMemorySlot(part.slice(5).trim())
      } else if (part.startsWith('imp=')) {
        const val = Number(part.slice(4).trim())
        if (Number.isFinite(val)) importance = val
      } else if (part.startsWith('ttl=')) {
        ttlCategory = inferTtlCategory(part.slice(4).trim())
      } else if (part.startsWith('ev=')) {
        evidence = normalizeEvidenceLevel(part.slice(3).trim())
      } else if (part.startsWith('cons=')) {
        consolidatedFrom = normalizeConsolidatedFrom(part.slice(5).trim().split(','))
      } else if (part.startsWith('srcRef=')) {
        sourceRef = part.slice(7).trim().slice(0, 80)
      }
    }
    if (!id) id = `line-${lineIndex}`
    const resolvedCat = category || inferMemoryCategory(text)
    const resolvedOrigin = origin || 'shared'
    const resolvedEvidence = evidence || normalizeEvidenceLevel('', resolvedOrigin)
    const resolvedTtl = ttlCategory || inferTtlCategory('', resolvedCat, text)
    const resolvedImp = normalizeImportance(importance, { pinned, category: resolvedCat })
    const resolvedLast = lastActive || date
    const vit = computeTypedMemoryLifecycle({
      date,
      lastActive: resolvedLast,
      pinned,
      hits,
      status,
      importance: resolvedImp,
      ttlCategory: resolvedTtl,
      category: resolvedCat,
      text,
    }, { halfLifeDays })
    return {
      id,
      date,
      lastActive: resolvedLast,
      text,
      title: clamp(text, 48),
      preview: clamp(text, 280),
      category: resolvedCat,
      pinned,
      hits,
      supersededBy,
      origin: resolvedOrigin,
      status,
      archivedAt,
      archivedReason,
      slot,
      importance: resolvedImp,
      ttlCategory: resolvedTtl,
      ttlDays: vit.ttlDays,
      effectiveTtlDays: vit.effectiveTtlDays,
      expired: Boolean(vit.expired),
      protected: Boolean(vit.protected),
      consolidatedFrom,
      sourceRef,
      vitality: vit.vitality,
      daysSince: vit.daysSince,
      stage: vit.stage,
      keywords: extractMemoryKeywords(text),
      source: customSource || 'MEMORY.md',
      ...(customWeight ? { weight: customWeight } : {}),
      evidence: resolvedEvidence,
      lineIndex,
    }
  }
  const pm = trimmed.match(BUILTIN_PLAIN_BULLET_RE)
  if (pm && pm[1].trim()) {
    const text = pm[1].trim()
    const resolvedCat = inferMemoryCategory(text)
    const resolvedTtl = inferTtlCategory('', resolvedCat, text)
    const resolvedImp = normalizeImportance(undefined, { pinned: false, category: resolvedCat })
    const vit = computeTypedMemoryLifecycle({
      date: '',
      lastActive: '',
      pinned: false,
      hits: 0,
      status: 'active',
      importance: resolvedImp,
      ttlCategory: resolvedTtl,
      category: resolvedCat,
      text,
    }, { halfLifeDays })
    return {
      id: `line-${lineIndex}`,
      date: '',
      lastActive: '',
      text,
      title: clamp(text, 48),
      preview: clamp(text, 280),
      category: resolvedCat,
      pinned: false,
      hits: 0,
      supersededBy: '',
      origin: 'shared',
      status: 'active',
      archivedAt: 0,
      archivedReason: '',
      slot: '',
      importance: resolvedImp,
      ttlCategory: resolvedTtl,
      ttlDays: vit.ttlDays,
      effectiveTtlDays: vit.effectiveTtlDays,
      expired: Boolean(vit.expired),
      protected: Boolean(vit.protected),
      consolidatedFrom: [],
      sourceRef: '',
      vitality: vit.vitality,
      daysSince: vit.daysSince,
      stage: vit.stage,
      keywords: extractMemoryKeywords(text),
      source: 'MEMORY.md',
      evidence: 'recorded',
      lineIndex,
    }
  }
  return null
}

function cleanMetaVal(val, max = 80) {
  return String(val || '').replace(/[\]|\r\n]/g, ' ').trim().slice(0, max)
}

export function formatBuiltinLine(item) {
  const dateStr = item.date && /^\d{4}-\d{2}-\d{2}$/.test(item.date)
    ? item.date
    : new Date().toISOString().slice(0, 10)
  const id = item.id && !String(item.id).startsWith('line-')
    ? item.id
    : `cm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
  const cat = BUILTIN_ACCEPTED_CATEGORIES.includes(item.category) ? item.category : inferMemoryCategory(item.text)
  const origin = normalizeMemoryOrigin(item.origin, 'shared')
  const pin = sanitizeOriginPin(origin, item.pinned) ? 1 : 0
  const hits = Math.max(0, Math.round(Number(item.hits) || 0))
  const last = item.lastActive && /^\d{4}-\d{2}-\d{2}$/.test(item.lastActive) ? item.lastActive : dateStr
  const sup = item.supersededBy ? ` | sup=${cleanMetaVal(item.supersededBy, 80)}` : ''
  const rawSrc = item.source && item.source !== 'MEMORY.md' && item.source !== 'workspace/MEMORY.md'
    ? cleanMetaVal(item.source, 80)
    : ''
  const srcMeta = rawSrc ? ` | src=${rawSrc}` : ''
  const wMeta = item.weight && item.weight !== 'normal'
    ? ` | w=${cleanMetaVal(item.weight, 16)}`
    : ''
  const originMeta = item.origin ? ` | origin=${origin}` : ''
  const status = normalizeMemoryStatus(item.status)
  const statusMeta = status === 'archived' ? ' | status=archived' : ''
  const archAtMeta = status === 'archived' && Number(item.archivedAt) > 0 ? ` | archAt=${Math.round(Number(item.archivedAt))}` : ''
  const archReasonMeta = status === 'archived' && item.archivedReason ? ` | archReason=${cleanMetaVal(item.archivedReason, 120)}` : ''
  const slotMeta = item.slot ? ` | slot=${cleanMetaVal(item.slot, 64)}` : ''
  const impMeta = Number.isFinite(Number(item.importance)) && Number(item.importance) !== 0.5 ? ` | imp=${Number(item.importance).toFixed(2)}` : ''
  const ttlMeta = item.ttlCategory ? ` | ttl=${cleanMetaVal(item.ttlCategory, 24)}` : ''
  const evMeta = item.evidence ? ` | ev=${cleanMetaVal(item.evidence, 24)}` : ''
  const consList = normalizeConsolidatedFrom(item.consolidatedFrom)
  const consMeta = consList.length ? ` | cons=${consList.map(x => cleanMetaVal(x, 36)).join(',')}` : ''
  const srcRefMeta = item.sourceRef ? ` | srcRef=${cleanMetaVal(item.sourceRef, 80)}` : ''
  return `- [${dateStr} | id=${id} | cat=${cat} | pin=${pin} | hits=${hits} | last=${last}${sup}${srcMeta}${wMeta}${originMeta}${statusMeta}${archAtMeta}${archReasonMeta}${slotMeta}${impMeta}${ttlMeta}${evMeta}${consMeta}${srcRefMeta}] ${item.text}`
}

export function writeBuiltinLinesAtomic(file, lines) {
  const dir = path.dirname(file)
  fs.mkdirSync(dir, { recursive: true })
  const content = lines.join('\n')
  const finalContent = content.endsWith('\n') || !content ? content : `${content}\n`
  const tmp = `${file}.${process.pid}.${Date.now().toString(36)}.tmp`
  fs.writeFileSync(tmp, finalContent, 'utf8')
  fs.renameSync(tmp, file)
}

export function readBuiltinMemoryFile(file, { halfLifeDays = 21, scope = 'global', projectKey = '' } = {}) {
  if (!file || !fs.existsSync(file)) return []
  let raw = ''
  try {
    raw = fs.readFileSync(file, 'utf8')
  } catch {
    return []
  }
  const safeKey = scope === 'workspace' ? sanitizeMemoryProjectKey(projectKey) : ''
  const lines = raw.replace(/\r\n/g, '\n').split('\n')
  const items = []
  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim()
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('>')) continue
    const parsed = parseBuiltinLine(trimmed, i, halfLifeDays)
    if (parsed) {
      items.push({
        ...parsed,
        scope,
        projectKey: safeKey,
        source: scope === 'workspace' && parsed.source === 'MEMORY.md' ? 'workspace/MEMORY.md' : parsed.source,
      })
    }
  }
  return items.reverse()
}
