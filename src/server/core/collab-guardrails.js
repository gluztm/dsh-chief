/**
 * collab-guardrails.js — 多智能体协同护栏（W-5）
 *
 * 【核心职责】
 *   1. 引文内 `@` 静默隔离 (`stripQuotedMentions`)：防止代码块或引用段落里的 `@handle` 触发误唤醒循环；
 *   2. 跨会话接力显式跳数熔断 (`checkRelayHopLimit`)：禁止无限制跳转；
 *   3. 发前先登记幂等表 (`createIdempotentDeliveryRegistry`)：未知投递状态绝不盲目重发；
 *   4. 作用域取消栅栏 (`createCancelFenceRegistry`)：在目标 `turn.end` 或确认完成前阻止同目标并发新派发。
 *
 * 【边界约定】
 *   - 仅依赖 `node:crypto`，零 `child_process`，零 `export let`。
 */

import crypto from 'node:crypto'

export const DEFAULT_RELAY_HOP_LIMIT = 6
export const MAX_RELAY_HOP_LIMIT = 12

function maskAtMentions(segment = '') {
  return String(segment).replace(/(^|[\s(\[{'"`])@([A-Za-z0-9_.:/\-\u4e00-\u9fff]+)/g, '$1[quoted:@$2]')
}

/**
 * Neutralize `@mention` tokens inside fenced code blocks, inline code spans,
 * and Markdown `> ` quote lines while keeping live top-level mentions intact.
 */
export function stripQuotedMentions(text = '') {
  const src = String(text || '')
  if (!src || !src.includes('@')) return src

  const fencedParts = src.split(/(```[\s\S]*?```)/g)
  for (let i = 0; i < fencedParts.length; i += 1) {
    if (i % 2 === 1) {
      fencedParts[i] = maskAtMentions(fencedParts[i])
      continue
    }
    const lines = fencedParts[i].split(/(\r?\n)/)
    for (let li = 0; li < lines.length; li += 2) {
      const line = lines[li]
      if (/^\s*>/.test(line)) {
        lines[li] = maskAtMentions(line)
      } else {
        const inlineParts = line.split(/(`[^`\n]*`)/g)
        for (let ii = 1; ii < inlineParts.length; ii += 2) {
          inlineParts[ii] = maskAtMentions(inlineParts[ii])
        }
        lines[li] = inlineParts.join('')
      }
    }
    fencedParts[i] = lines.join('')
  }
  return fencedParts.join('')
}

/**
 * Enforce an explicit bounded hop limit for cross-session / multi-agent relays.
 */
export function checkRelayHopLimit(relayDepth = 0, relayLimit = DEFAULT_RELAY_HOP_LIMIT) {
  const rawDepth = Number(relayDepth)
  const depth = Number.isFinite(rawDepth) && rawDepth >= 0 ? Math.round(rawDepth) : 0
  const rawLimit = Number(relayLimit)
  const limit = Number.isFinite(rawLimit) && rawLimit >= 1
    ? Math.min(MAX_RELAY_HOP_LIMIT, Math.round(rawLimit))
    : DEFAULT_RELAY_HOP_LIMIT
  if (depth >= limit) {
    return {
      allowed: false,
      code: 'RELAY_HOP_LIMIT_EXCEEDED',
      depth,
      limit,
      reason: `跨会话接力已达最大跳数熔断 (${depth}/${limit})`,
    }
  }
  return {
    allowed: true,
    code: 'OK',
    depth,
    limit,
  }
}

export function createIdempotentDeliveryRegistry({ ttlMs = 10 * 60_000, maxEntries = 256 } = {}) {
  const entries = new Map()
  const safeTtl = Math.max(1000, Number(ttlMs) || 10 * 60_000)
  const safeCap = Math.max(16, Number(maxEntries) || 256)

  const prune = (now = Date.now()) => {
    for (const [k, rec] of entries) {
      if (!rec || (now - rec.at) > safeTtl) entries.delete(k)
    }
    while (entries.size > safeCap) {
      const oldest = entries.keys().next().value
      if (oldest === undefined) break
      entries.delete(oldest)
    }
  }

  const registerBeforeSend = ({ clientMessageId = '', target = '', content = '' } = {}) => {
    const cid = String(clientMessageId || '').trim().slice(0, 128)
    if (!cid) {
      return { allowed: true, duplicate: false, record: null }
    }
    const now = Date.now()
    prune(now)
    const fingerprint = crypto
      .createHash('sha256')
      .update(`${String(target || '')}\u0000${String(content || '')}`)
      .digest('hex')
      .slice(0, 24)
    const existing = entries.get(cid)
    if (existing && (existing.status === 'pending' || existing.status === 'delivered' || existing.status === 'uncertain')) {
      return {
        allowed: false,
        duplicate: true,
        status: existing.status,
        record: { ...existing },
      }
    }
    const record = {
      clientMessageId: cid,
      target: String(target || '').slice(0, 80),
      fingerprint,
      status: 'pending',
      at: now,
      updatedAt: now,
    }
    entries.set(cid, record)
    return { allowed: true, duplicate: false, record: { ...record } }
  }

  const markOutcome = (clientMessageId = '', status = 'delivered', extra = {}) => {
    const cid = String(clientMessageId || '').trim().slice(0, 128)
    if (!cid) return null
    const existing = entries.get(cid)
    if (!existing) return null
    const validStatus = ['delivered', 'uncertain', 'failed'].includes(status) ? status : 'uncertain'
    existing.status = validStatus
    existing.updatedAt = Date.now()
    if (extra && typeof extra === 'object') {
      existing.detail = String(extra.detail || '').slice(0, 160)
    }
    return { ...existing }
  }

  return {
    registerBeforeSend,
    markOutcome,
    get: (cid) => {
      const rec = entries.get(String(cid || '').trim())
      return rec ? { ...rec } : null
    },
    clear: () => entries.clear(),
  }
}

export function createCancelFenceRegistry({ ttlMs = 30_000, maxEntries = 128 } = {}) {
  const fences = new Map()
  const safeTtl = Math.max(1000, Number(ttlMs) || 30_000)
  const safeCap = Math.max(16, Number(maxEntries) || 128)

  const prune = (now = Date.now()) => {
    for (const [k, rec] of fences) {
      if (!rec || (now - rec.armedAt) > safeTtl) fences.delete(k)
    }
    while (fences.size > safeCap) {
      const oldest = fences.keys().next().value
      if (oldest === undefined) break
      fences.delete(oldest)
    }
  }

  const arm = (instanceId = '', turnToken = '') => {
    const iid = String(instanceId || '').trim().slice(0, 128)
    if (!iid) return { armed: false }
    const now = Date.now()
    prune(now)
    const rec = {
      instanceId: iid,
      turnToken: String(turnToken || '').trim().slice(0, 96),
      armedAt: now,
    }
    fences.delete(iid)
    fences.set(iid, rec)
    return { armed: true, ...rec }
  }

  const check = (instanceId = '') => {
    const iid = String(instanceId || '').trim().slice(0, 128)
    if (!iid) return { fenced: false, turnToken: '', armedAt: 0 }
    prune()
    const rec = fences.get(iid)
    if (!rec) return { fenced: false, turnToken: '', armedAt: 0 }
    return { fenced: true, turnToken: rec.turnToken, armedAt: rec.armedAt }
  }

  const release = (instanceId = '', turnToken = '') => {
    const iid = String(instanceId || '').trim().slice(0, 128)
    if (!iid) return false
    const rec = fences.get(iid)
    if (!rec) return false
    const tok = String(turnToken || '').trim()
    if (tok && rec.turnToken && tok !== rec.turnToken) {
      return false
    }
    return fences.delete(iid)
  }

  return {
    arm,
    check,
    release,
    clear: () => fences.clear(),
  }
}
