/**
 * memory-lifecycle.js
 *
 * Unified projectKey normalization + legacy key fallback, origin authority guards
 * (anti-hallucination self-reinforcement), typed TTL lifecycle & decay protection.
 *
 * Pure foundational ESM module (zero dependency on archive-* or chief-*).
 */

import crypto from 'node:crypto'
import path from 'node:path'

export const MEMORY_ORIGINS = ['user', 'shared', 'ai']

export const ORIGIN_RANK = { user: 3, shared: 2, ai: 1 }

export const MEMORY_STATUSES = ['active', 'archived']

export const TTL_DAYS_BY_CATEGORY = {
  planned: 2,
  episodic: 7,
  preference: 60,
  relational: 90,
  factual: 180,
}

export const HIGH_IMPORTANCE_PROTECT_THRESHOLD = 0.6

function normCwdForKey(cwd = '') {
  const raw = typeof cwd === 'string' ? cwd.trim() : ''
  if (!raw) return ''
  try {
    let resolved = path.resolve(raw)
    if (resolved.length > 3) {
      resolved = resolved.replace(/[\\/]+$/, '')
    }
    return process.platform === 'win32' ? resolved.toLowerCase() : resolved
  } catch {
    return raw.replace(/[\\/]+$/, '').toLowerCase()
  }
}

/**
 * Normalize a workspace path or projectKey string into the canonical `proj-<base>-<sha1_8>` key.
 * Output stays 100% compatible with existing `resolveProjectKey` callers.
 */
export function normalizeProjectKeyInput(raw = '') {
  const s = typeof raw === 'string' ? raw.trim() : ''
  if (!s) return 'proj-default'
  if (/^proj-[a-z0-9\u4e00-\u9fa5._-]+$/i.test(s) && !s.includes('..') && !s.includes('\\') && !s.includes('/')) {
    return s.slice(0, 64)
  }
  const norm = normCwdForKey(s)
  if (!norm) return 'proj-default'
  const baseRaw = path.basename(norm) || 'workspace'
  const safeBase = baseRaw
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 22) || 'ws'
  const hash8 = crypto.createHash('sha1').update(norm).digest('hex').slice(0, 8)
  return `proj-${safeBase}-${hash8}`
}

/**
 * Compute possible legacy projectKey aliases (e.g. sha256 variants or un-lowercased paths)
 * for read-only fallback when canonical directory/key does not yet exist.
 */
export function computeLegacyProjectKeyAliases(cwdOrKey = '') {
  const raw = typeof cwdOrKey === 'string' ? cwdOrKey.trim() : ''
  if (!raw) return []
  const canonical = normalizeProjectKeyInput(raw)
  const out = new Set([canonical])
  if (/^proj-[a-z0-9\u4e00-\u9fa5._-]+$/i.test(raw) && !raw.includes('\\') && !raw.includes('/')) {
    out.add(raw.slice(0, 80))
    return [...out]
  }
  const norm = normCwdForKey(raw)
  const rawTrimmed = raw.replace(/[\\/]+$/, '')
  const variants = new Set([norm, rawTrimmed, rawTrimmed.toLowerCase()])
  for (const v of variants) {
    if (!v) continue
    const baseRaw = path.basename(v) || 'workspace'
    const safeBase = baseRaw
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5._-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 22) || 'ws'
    const sha1_8 = crypto.createHash('sha1').update(v).digest('hex').slice(0, 8)
    const sha256_8 = crypto.createHash('sha256').update(v).digest('hex').slice(0, 8)
    const sha256_12 = crypto.createHash('sha256').update(v).digest('hex').slice(0, 12)
    out.add(`proj-${safeBase}-${sha1_8}`)
    out.add(`proj-${safeBase}-${sha256_8}`)
    out.add(`proj-${safeBase}-${sha256_12}`)
    out.add(`proj-${sha256_8}`)
    out.add(`proj-${sha256_12}`)
    out.add(`proj-${sha1_8}`)
  }
  return [...out]
}

export function normalizeMemoryOrigin(raw, fallback = 'shared') {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  if (!s) return MEMORY_ORIGINS.includes(fallback) ? fallback : 'shared'
  if (s === 'user' || s === 'human' || s === 'manual') return 'user'
  if (s === 'shared' || s === 'confirmed' || s === 'verified' || s === 'team' || s === 'import' || s === 'verify') {
    return 'shared'
  }
  if (s === 'ai' || s === 'chief' || s === 'agent' || s === 'auto' || s === 'distill' || s === 'dream' || s === 'inferred') {
    return 'ai'
  }
  return MEMORY_ORIGINS.includes(fallback) ? fallback : 'shared'
}

export function normalizeEvidenceLevel(raw, origin = 'shared') {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  if (s === 'verified' || s === 'observed' || s === 'tested') return 'verified'
  if (s === 'inferred' || s === 'guess' || s === 'ai') return 'inferred'
  if (s === 'recorded' || s === 'explicit') return 'recorded'
  return normalizeMemoryOrigin(origin) === 'ai' ? 'inferred' : 'recorded'
}

export function canOriginOverwrite(existingOrigin, incomingOrigin, _opts = {}) {
  const cur = normalizeMemoryOrigin(existingOrigin, 'shared')
  const nxt = normalizeMemoryOrigin(incomingOrigin, 'shared')
  if ((ORIGIN_RANK[nxt] || 0) < (ORIGIN_RANK[cur] || 0)) {
    return {
      allowed: false,
      code: 'ORIGIN_AUTHORITY_DENIED',
      reason: cur === 'user'
        ? '不可越权覆盖用户已确认定论 (origin=user)'
        : 'AI 推断不可覆盖用户或已确认定论',
      existingOrigin: cur,
      incomingOrigin: nxt,
    }
  }
  return {
    allowed: true,
    code: 'OK',
    reason: '',
    existingOrigin: cur,
    incomingOrigin: nxt,
  }
}

export function sanitizeOriginPin(origin, requestedPinned = false) {
  if (normalizeMemoryOrigin(origin) === 'ai') return false
  return Boolean(requestedPinned)
}

export function isTrustedForReuse(item) {
  if (!item || typeof item !== 'object') return false
  const origin = normalizeMemoryOrigin(item.origin, item.by === 'user' ? 'user' : 'shared')
  if (origin === 'user' || origin === 'shared') return true
  const ev = normalizeEvidenceLevel(item.evidence, origin)
  return ev === 'verified'
}

export function normalizeMemoryStatus(raw) {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  return s === 'archived' ? 'archived' : 'active'
}

export function normalizeMemorySlot(raw) {
  const s = typeof raw === 'string' ? raw.trim() : ''
  if (!s) return ''
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5._:-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
}

export function normalizeConsolidatedFrom(raw, cap = 32) {
  if (!Array.isArray(raw)) return []
  return [...new Set(raw.map(x => String(x || '').trim()).filter(Boolean))].slice(0, cap)
}

export function inferTtlCategory(rawTtl, category = '', text = '') {
  const explicit = typeof rawTtl === 'string' ? rawTtl.trim().toLowerCase() : ''
  if (explicit && Object.prototype.hasOwnProperty.call(TTL_DAYS_BY_CATEGORY, explicit)) {
    return explicit
  }
  const cat = typeof category === 'string' ? category.trim().toLowerCase() : ''
  if (cat === 'plans' || cat === 'plan' || cat === 'planned' || cat === 'todo') return 'planned'
  if (cat === 'incidents' || cat === 'progress' || cat === 'episodic' || cat === 'event') return 'episodic'
  if (cat === 'preference' || cat === 'pref') return 'preference'
  if (cat === 'bond' || cat === 'vibe' || cat === 'team' || cat === 'relational') return 'relational'
  if (cat === 'rule' || cat === 'decision' || cat === 'lesson' || cat === 'architecture' || cat === 'discipline' || cat === 'coords' || cat === 'contracts' || cat === 'ops' || cat === 'factual') {
    return 'factual'
  }
  const txt = typeof text === 'string' ? text : ''
  if (/(?:今天|明天|本周|待办|暂定|临时计划|下一步计划|todo\b)/i.test(txt)) return 'planned'
  return 'factual'
}

export function normalizeImportance(raw, { pinned = false, paperclip = '', category = '' } = {}) {
  const num = Number(raw)
  if (raw !== undefined && raw !== null && raw !== '' && Number.isFinite(num)) {
    return Number(Math.max(0, Math.min(1, num)).toFixed(2))
  }
  if (pinned || paperclip === 'gold') return 0.85
  if (paperclip === 'copper') return 0.25
  return 0.5
}

export function isDecayProtected(item) {
  if (!item || typeof item !== 'object') return false
  if (item.pinned === true || item.paperclip === 'gold') return true
  const imp = Number(item.importance)
  return Number.isFinite(imp) && imp >= HIGH_IMPORTANCE_PROTECT_THRESHOLD
}

function parseTimestampMs(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return raw
  const s = typeof raw === 'string' ? raw.trim() : ''
  if (!s) return 0
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  const parsed = Date.parse(s)
  return Number.isFinite(parsed) ? parsed : 0
}

export function computeTypedMemoryLifecycle(item, { halfLifeDays = 21, nowMs = Date.now() } = {}) {
  const it = item && typeof item === 'object' ? item : {}
  const status = normalizeMemoryStatus(it.status)
  const ttlCategory = inferTtlCategory(it.ttlCategory, it.category || it.folder || '', it.text || it.title || '')
  const importance = normalizeImportance(it.importance, {
    pinned: Boolean(it.pinned),
    paperclip: it.paperclip || '',
    category: it.category || it.folder || '',
  })
  const hits = Math.max(0, Number(it.hits ?? it.hitCount) || 0)
  const baseTtl = TTL_DAYS_BY_CATEGORY[ttlCategory] || 180
  const ts = parseTimestampMs(it.lastActive)
    || parseTimestampMs(it.lastReinforcedAt)
    || parseTimestampMs(it.updatedAt)
    || parseTimestampMs(it.date)
    || parseTimestampMs(it.createdAt)
    || (nowMs - 3 * 86400000)
  const daysSince = Math.max(0, Number(((nowMs - ts) / 86400000).toFixed(1)))

  if (status === 'archived') {
    return {
      status: 'archived',
      vitality: 0,
      daysSince,
      stage: 'archived',
      expired: false,
      protected: false,
      ttlCategory,
      ttlDays: baseTtl,
      effectiveTtlDays: baseTtl,
      importance,
      halfLifeDays: Math.max(1, Math.round(Number(halfLifeDays) || 21)),
    }
  }

  if (isDecayProtected(it)) {
    return {
      status: 'active',
      vitality: 100,
      daysSince,
      stage: it.pinned ? 'pinned' : 'protected',
      expired: false,
      protected: true,
      ttlCategory,
      ttlDays: baseTtl,
      effectiveTtlDays: baseTtl,
      importance,
      halfLifeDays: Math.max(1, Math.round(Number(halfLifeDays) || 21)),
    }
  }

  const customScale = (Number(halfLifeDays) > 0 && Number(halfLifeDays) !== 21)
    ? Math.max(0.25, Math.min(4, Number(halfLifeDays) / 21))
    : 1
  const effectiveTtlDays = Number((baseTtl * customScale * (1 + Math.max(0, importance - 0.3) * 0.6 + Math.min(8, hits) * 0.25)).toFixed(1))
  const effectiveHalfLife = Math.max(1, effectiveTtlDays * 0.5)
  const expired = daysSince > effectiveTtlDays
  const retention = expired ? 0 : Math.exp((-daysSince * Math.LN2) / effectiveHalfLife)
  const vitality = expired ? 0 : Math.round(Math.max(0.1, Math.min(1, retention)) * 100)
  const stage = expired
    ? 'expired'
    : (vitality >= 72 ? 'fresh' : (vitality >= 40 ? 'warm' : 'fading'))

  return {
    status: 'active',
    vitality,
    daysSince,
    stage,
    expired,
    protected: false,
    ttlCategory,
    ttlDays: baseTtl,
    effectiveTtlDays,
    importance,
    halfLifeDays: Math.round(effectiveHalfLife),
  }
}

export function computeDecayedHitCount(item, { decayFactor = 0.5 } = {}) {
  const hits = Math.max(0, Math.round(Number(item?.hits ?? item?.hitCount) || 0))
  if (isDecayProtected(item)) return hits
  const factor = Number.isFinite(Number(decayFactor)) ? Math.max(0, Math.min(1, Number(decayFactor))) : 0.5
  return Math.floor(hits * factor)
}
