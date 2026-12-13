/**
 * extension-bus.js — Phase 2 Core Extension Bus (`dsh-chief.extension/v1`)
 */

import crypto from 'node:crypto'
import {
  clamp,
  resolveWorkspaceConfig,
  isChiefSessionEnabled,
  normalizeExtensionsConfig,
  registerChiefLifecycleSink,
} from '../core/state-schema.js'
import {
  buildChiefIdentityPromptLine,
  loadChiefState,
  mutateChiefState,
} from '../core/chief-state.js'
import { registerPresenceConfigListener } from '../core/state-config-ops.js'
import { callChiefLlm } from '../core/chief-models.js'
import {
  createChiefMemoryHostService,
  listExternalMemoryItems,
  addExternalMemoryItem,
  removeExternalMemoryItem,
  retractExternalMemory,
} from '../memory/external-memory.js'
import { collectFootprintCheckup, buildDiagnosticsSnapshot } from './portability-bundle.js'
import { redactConfigObject, containsLeakedSecret } from './portability-redactor.js'
import { registerSttProvider, unregisterSttProvider, listSttProviders } from './chief-stt.js'

export const EXTENSION_API_VERSION = 'dsh-chief.extension/v1'
export const EXT_CONTEXT_SOURCE_KIND = 'dsh-chief-ext-context'

export const CHIEF_EVENT_TYPES = Object.freeze([
  'chief:turn-start',
  'chief:turn-end',
  'chief:digest-updated',
  'chief:approval-pending',
  'chief:approval-resolved',
  'chief:guard-blocked',
  'chief:session-compact',
  'chief:task-done',
  'chief:advisor-state',
  'chief:dream-state',
  'chief:voice-state',
  'chief:speak',
  'chief:presence-mode',
  'chief:mission-switched',
  'chief:mission-swapped',
])

export const ALLOWED_EXT_CONTEXT_CATEGORIES = Object.freeze([
  'engineering',
  'knowledge',
  'telemetry',
  'status',
  'workspace',
])

const ALLOWED_CATS = new Set(ALLOWED_EXT_CONTEXT_CATEGORIES)
const VALID_EVENTS = new Set(CHIEF_EVENT_TYPES)
const TELEMETRY_KEYS = new Set([
  'totalTokens', 'maxTokens', 'promptTokens', 'completionTokens',
  'inputTokens', 'outputTokens', 'minTokens', 'totalTokensBefore',
])

const PROVIDER_TIMEOUT_MS = 600
const CIRCUIT_FAIL_THRESHOLD = 3
const CIRCUIT_OPEN_MS = 60_000
const EVENT_CAP = 50
const DEFAULT_CTX_TOKENS = 1500
const MAX_CTX_TOKENS = 3000

const dayKey = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const sha1 = (t) => crypto.createHash('sha1').update(String(t || ''), 'utf8').digest('hex')
const estTokens = (t) => (t ? Math.max(1, Math.ceil(String(t).length / 3)) : 0)
const cleanId = (raw, fb = '') => String(raw || '').trim().replace(/[^a-zA-Z0-9._:/-]/g, '-').slice(0, 64) || fb

function scrubVal(val, depth = 0) {
  if (depth > 6 || val == null || typeof val === 'number' || typeof val === 'boolean') return depth > 6 ? '[depth-truncated]' : val
  if (typeof val === 'string') {
    if (containsLeakedSecret(val)) return '[REDACTED]'
    const r = redactConfigObject({ v: val }).v
    return (typeof r === 'string' && containsLeakedSecret(r)) ? '[REDACTED]' : clamp(String(r ?? val), 1200)
  }
  if (Array.isArray(val)) return val.slice(0, 24).map(x => scrubVal(x, depth + 1))
  if (typeof val === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(val)) {
      if (TELEMETRY_KEYS.has(k) && typeof v === 'number') { out[k] = v; continue }
      out[k] = scrubVal(redactConfigObject({ [k]: v })[k], depth + 1)
    }
    return out
  }
  return String(val)
}

function withTimeout(promise, ms = PROVIDER_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    let done = false
    const timer = setTimeout(() => { if (!done) { done = true; reject(new Error(`ext_provider_timeout_${ms}ms`)) } }, ms)
    Promise.resolve(promise).then(
      v => { if (!done) { done = true; clearTimeout(timer); resolve(v) } },
      e => { if (!done) { done = true; clearTimeout(timer); reject(e) } },
    )
  })
}

export function createChiefExtensionBus(deps = {}, _ctx = null) {
  const satellites = new Map()
  const contextProviders = new Map()
  const extContextDigestSeen = new Map()
  const subscribers = new Map()
  const recentEvents = []
  const lastPresence = new Map()
  let subSeq = 1
  let disposed = false

  const resolveRoot = (sid = '') => {
    const raw = String(sid || '').trim()
    if (!raw || raw === 'global') return 'global'
    try { return (deps.resolveRootSessionId && String(deps.resolveRootSessionId(raw) || raw).trim()) || raw } catch { return raw }
  }

  const readCfg = (sid = 'global') => {
    const rootId = resolveRoot(sid)
    const state = (deps.loadChiefState ? deps.loadChiefState() : null) || loadChiefState()
    const effCfg = resolveWorkspaceConfig(state, rootId || 'global')
    return { state, rootId, effCfg, extCfg: normalizeExtensionsConfig(effCfg.extensions) }
  }

  const derivePresenceMode = (sid = 'global') => {
    const { effCfg, extCfg } = readCfg(sid)
    if (extCfg.presenceDnd) return 'dnd'
    if (effCfg.runMode === 'managed') return 'away'
    return effCfg.runMode === 'patrol' ? 'working' : 'casual'
  }

  const isAllowed = (satId = '') => {
    const { extCfg } = readCfg('global')
    if (extCfg.allDisconnected) return false
    const c = cleanId(satId)
    return !c || !(extCfg.disabledSatellites || []).includes(c)
  }

  const registerSatellite = (meta = {}) => {
    if (disposed) return { ok: false, error: 'extension-bus-disposed' }
    const s = meta && typeof meta === 'object' ? meta : {}
    const id = cleanId(s.id || s.pluginId || s.name)
    if (!id) return { ok: false, error: '缺少扩展卫星 id' }
    const now = Date.now()
    const entry = {
      id,
      name: clamp(String(s.name || id), 48),
      version: clamp(String(s.version || '1.0.0'), 24),
      description: clamp(String(s.description || ''), 160),
      capabilities: Array.isArray(s.capabilities) ? s.capabilities.map(c => clamp(String(c || ''), 32)).filter(Boolean).slice(0, 12) : [],
      settingsSlot: clamp(String(s.settingsSlot || ''), 64),
      badgeSlot: clamp(String(s.badgeSlot || ''), 64),
      registeredAt: now,
      lastSeenAt: now,
    }
    satellites.set(id, entry)
    return { ok: true, id, satellite: { ...entry, enabled: isAllowed(id) }, unregister: () => satellites.delete(id) }
  }

  const unregisterSatellite = (id = '') => {
    const c = cleanId(id)
    if (!c) return false
    for (const [k, p] of contextProviders) if (p.satelliteId === c) contextProviders.delete(k)
    for (const [k, s] of subscribers) if (s.satelliteId === c) subscribers.delete(k)
    unregisterSttProvider(c)
    return satellites.delete(c)
  }

  const listSatellites = () => {
    const { extCfg } = readCfg('global')
    const off = new Set(extCfg.disabledSatellites || [])
    return Array.from(satellites.values()).sort((a, b) => a.id.localeCompare(b.id)).map(s => ({
      ...s,
      enabled: !off.has(s.id),
      disconnected: Boolean(extCfg.allDisconnected),
      effectiveActive: !extCfg.allDisconnected && !off.has(s.id),
    }))
  }

  const mutateExt = (fn) => mutateChiefState((st) => {
    if (!st.config || typeof st.config !== 'object') st.config = {}
    st.config.extensions = normalizeExtensionsConfig(fn(normalizeExtensionsConfig(st.config.extensions)))
    return st.config.extensions
  })

  const setSatelliteEnabled = (id = '', enabled = true) => {
    const c = cleanId(id)
    if (!c) return { ok: false, error: '缺少扩展卫星 id' }
    const ext = mutateExt((cur) => {
      const set = new Set(cur.disabledSatellites || [])
      enabled ? set.delete(c) : set.add(c)
      return { ...cur, disabledSatellites: Array.from(set) }
    })
    if (!enabled) extContextDigestSeen.clear()
    return { ok: true, id: c, enabled: Boolean(enabled), extensions: ext }
  }

  const setAllDisconnected = (flag = false) => {
    const disc = Boolean(flag)
    const ext = mutateExt(cur => ({ ...cur, allDisconnected: disc }))
    if (disc) extContextDigestSeen.clear()
    return { ok: true, allDisconnected: disc, extensions: ext }
  }

  const registerContextProvider = (spec = {}) => {
    if (disposed) return { ok: false, error: 'extension-bus-disposed' }
    const s = spec && typeof spec === 'object' ? spec : {}
    const id = cleanId(s.id)
    const cat = String(s.category || '').trim().toLowerCase()
    const collectFn = typeof s.collect === 'function' ? s.collect : (typeof s.provide === 'function' ? s.provide : null)
    if (!id || !collectFn) return { ok: false, rejected: true, code: 'PIPE_A_INVALID_PROVIDER', error: '缺少 provider id 或 collect 回调' }
    if (!ALLOWED_CATS.has(cat)) {
      return { ok: false, rejected: true, code: 'PIPE_A_CATEGORY_REJECTED', error: `Pipe A 仅允许 (${ALLOWED_EXT_CONTEXT_CATEGORIES.join('/')})，已拒绝: ${cat || '(empty)'}` }
    }
    contextProviders.set(id, {
      id, satelliteId: cleanId(s.satelliteId || id), category: cat, title: clamp(String(s.title || id), 48),
      priority: Number.isFinite(Number(s.priority)) ? Number(s.priority) : 50,
      collect: collectFn, failures: 0, openUntil: 0, lastLatencyMs: 0, lastOkAt: 0, lastError: '',
    })
    const unreg = () => contextProviders.delete(id)
    return Object.assign(unreg, { ok: true, id, category: cat, unregister: unreg })
  }

  const invalidateExtContextCache = (sid = '') => {
    const raw = String(sid || '').trim()
    if (!raw) { extContextDigestSeen.clear(); return true }
    const rootId = resolveRoot(raw)
    for (const k of Array.from(extContextDigestSeen.keys())) {
      if (k.startsWith(`${raw}::`) || k.startsWith(`${rootId}::`)) extContextDigestSeen.delete(k)
    }
    return true
  }

  async function collectPipeAContext({ sessionId = '', agentId = '', agentName = '', isMain = true, force = false } = {}) {
    const { state, rootId, effCfg, extCfg } = readCfg(sessionId)
    if (!rootId || rootId === 'global' || !isChiefSessionEnabled(state, rootId) || effCfg.stopped || extCfg.allDisconnected) return null
    const off = new Set(extCfg.disabledSatellites || [])
    const maxTokens = Math.min(MAX_CTX_TOKENS, Math.max(200, Number(extCfg.extContextMaxTokens) || DEFAULT_CTX_TOKENS))
    const maxChars = maxTokens * 3
    const agentKey = String(agentId || rootId).trim() || rootId
    const now = Date.now()
    const active = Array.from(contextProviders.values()).filter(p => !off.has(p.satelliteId)).sort((a, b) => b.priority - a.priority)

    let queried = 0, skippedCached = 0, circuitOpen = 0
    const pending = []
    for (const p of active) {
      if (p.openUntil && now < p.openUntil) { circuitOpen += 1; continue }
      queried += 1
      const t0 = Date.now()
      let rawOut = null
      try {
        rawOut = await withTimeout(p.collect({ sessionId: rootId, agentId: agentKey, agentName, isMain }), PROVIDER_TIMEOUT_MS)
        p.failures = 0; p.openUntil = 0; p.lastOkAt = Date.now(); p.lastLatencyMs = Math.max(0, p.lastOkAt - t0); p.lastError = ''
      } catch (err) {
        p.failures += 1; p.lastError = clamp((err && err.message) || String(err), 120); p.lastLatencyMs = Math.max(0, Date.now() - t0)
        if (p.failures >= CIRCUIT_FAIL_THRESHOLD) p.openUntil = Date.now() + CIRCUIT_OPEN_MS
        continue
      }
      const txt = String(typeof rawOut === 'string' ? rawOut : (rawOut && typeof rawOut.text === 'string' ? rawOut.text : '')).trim()
      if (!txt || containsLeakedSecret(txt)) continue
      const dedupeKey = `${agentKey}::${p.id}`
      const hash = sha1(txt)
      if (!force && extContextDigestSeen.get(dedupeKey) === hash) { skippedCached += 1; continue }
      pending.push({ p, dedupeKey, hash, txt })
    }

    const report = (inc, tok, trunc) => {
      const r = { sessionId: rootId, agentId: agentKey, at: Date.now(), providersQueried: queried, providersIncluded: inc.length, includedIds: inc, skippedCached, circuitOpenCount: circuitOpen, totalTokens: tok, maxTokens, truncated: trunc }
      if (deps.hostState) {
        if (!(deps.hostState.lastExtContextReport instanceof Map)) deps.hostState.lastExtContextReport = new Map()
        deps.hostState.lastExtContextReport.set(rootId, r)
      }
      return r
    }
    if (!pending.length) { report([], 0, false); return null }

    const header = '[外部工程扩展上下文 · Pipe A]'
    const parts = [header]
    let used = header.length, truncated = false
    const inc = []
    for (const it of pending) {
      const blk = `\n### [${it.p.category}] ${it.p.title || it.p.id}\n${it.txt}`
      const rem = maxChars - used
      if (rem <= 64) { truncated = true; break }
      if (blk.length > rem) {
        parts.push(`${blk.slice(0, Math.max(0, rem - 40))}\n[...已按 ${maxTokens} tokens 上限截断]`)
        truncated = true; extContextDigestSeen.set(it.dedupeKey, it.hash); inc.push(it.p.id); break
      }
      parts.push(blk); used += blk.length; extContextDigestSeen.set(it.dedupeKey, it.hash); inc.push(it.p.id)
    }
    const text = parts.join('\n').trim()
    const totalTokens = estTokens(text)
    report(inc, totalTokens, truncated)
    return { text, totalTokens, maxTokens, truncated, providersIncluded: inc.length, sourceKind: EXT_CONTEXT_SOURCE_KIND }
  }

  function quotaCheck({ satelliteId = '', addCalls = 0, addTokens = 0, commit = false } = {}) {
    const satKey = cleanId(satelliteId, 'default')
    const day = dayKey()
    if (!commit) {
      const { extCfg } = readCfg('global')
      const maxC = Number(extCfg.entertainmentDailyMaxCalls), maxT = Number(extCfg.entertainmentDailyMaxTokens)
      const led = extCfg.entertainmentLedger?.date === day ? extCfg.entertainmentLedger : { date: day, calls: 0, tokens: 0, bySatellite: {} }
      if (maxC === 0 || (maxC > 0 && led.calls + addCalls > maxC)) return { allowed: false, reason: 'daily-entertainment-calls-exceeded', ledger: led }
      if (maxT === 0 || (maxT > 0 && led.tokens + addTokens > maxT)) return { allowed: false, reason: 'daily-entertainment-tokens-exceeded', ledger: led }
      return { allowed: true, ledger: led }
    }
    const ext = mutateExt((cur) => {
      const prev = cur.entertainmentLedger?.date === day ? cur.entertainmentLedger : { date: day, calls: 0, tokens: 0, bySatellite: {} }
      const prevSat = prev.bySatellite && typeof prev.bySatellite[satKey] === 'object' ? prev.bySatellite[satKey] : { calls: 0, tokens: 0 }
      const bySat = {
        ...(prev.bySatellite || {}),
        [satKey]: {
          calls: Math.max(0, (Number(prevSat.calls) || 0) + addCalls),
          tokens: Math.max(0, (Number(prevSat.tokens) || 0) + addTokens),
        },
      }
      return { ...cur, entertainmentLedger: { date: day, calls: (Number(prev.calls) || 0) + addCalls, tokens: (Number(prev.tokens) || 0) + addTokens, bySatellite: bySat } }
    })
    return { allowed: true, ledger: ext.entertainmentLedger }
  }

  function emit(type, payload = {}) {
    if (disposed) return 0
    const t = String(type || '').trim()
    if (!t || (!VALID_EVENTS.has(t) && !t.startsWith('chief:'))) return 0
    const evt = { type: t, at: Date.now(), payload: scrubVal(payload && typeof payload === 'object' ? payload : {}) }
    recentEvents.push(evt)
    if (recentEvents.length > EVENT_CAP) recentEvents.splice(0, recentEvents.length - EVENT_CAP)
    const { extCfg } = readCfg(evt.payload?.sessionId || 'global')
    if (extCfg.allDisconnected) return 0
    const off = new Set(extCfg.disabledSatellites || [])
    let sent = 0
    for (const s of Array.from(subscribers.values())) {
      if ((s.satelliteId && off.has(s.satelliteId)) || (s.events !== '*' && !s.events.has(t))) continue
      try { s.handler(evt.payload, evt); sent += 1 } catch {}
    }
    return sent
  }

  function subscribe(ev = '*', fn = null, opts = {}) {
    if (disposed) return () => {}
    let filter = '*', cb = fn, o = opts && typeof opts === 'object' ? opts : {}
    if (typeof ev === 'function') { cb = ev; o = fn && typeof fn === 'object' ? fn : {} }
    else if (Array.isArray(ev)) filter = new Set(ev.map(x => String(x || '').trim()).filter(Boolean))
    else if (typeof ev === 'string' && ev.trim() !== '*') filter = new Set([ev.trim()])
    if (typeof cb !== 'function') return () => {}
    const id = `sub_${subSeq++}`
    subscribers.set(id, { id, satelliteId: cleanId(o.satelliteId || ''), events: filter, handler: cb })
    return () => subscribers.delete(id)
  }

  const unregSink = registerChiefLifecycleSink((t, p) => emit(t, p))
  const unregPres = registerPresenceConfigListener((info) => {
    const sid = resolveRoot((info && info.sessionId) || 'global')
    const mode = derivePresenceMode(sid), prev = lastPresence.get(sid)
    if (prev !== mode || (info && info.forcePresenceEmit)) {
      lastPresence.set(sid, mode)
      emit('chief:presence-mode', { sessionId: sid, prevMode: prev || mode, mode, presenceDnd: mode === 'dnd' })
    }
  })

  const guardSat = (satId, sid) => {
    const { rootId, effCfg, extCfg } = readCfg(sid)
    const blocked = extCfg.allDisconnected || !isAllowed(satId)
    return { satId: cleanId(satId, 'satellite'), rootId, effCfg, extCfg, blocked }
  }

  const chiefPersona = {
    async say({ satelliteId = '', sessionId = '', prompt = '', mood = '', contextSummary = '', maxTokens = 240, fallbackText = '' } = {}) {
      const g = guardSat(satelliteId, sessionId)
      if (g.blocked) return { ok: false, blocked: true, error: '扩展卫星未连接或已被禁用' }
      const mode = derivePresenceMode(g.rootId)
      const fb = clamp(String(fallbackText || '').trim(), 240)
      if (mode === 'dnd' || g.effCfg.runMode === 'managed' || g.effCfg.permissionMode === 'chief') {
        return { ok: true, degraded: true, usedLlm: false, mode, reason: mode === 'dnd' ? 'presence-dnd' : 'managed-degraded', text: fb }
      }
      const q = quotaCheck({ satelliteId: g.satId, addCalls: 1 })
      if (!q.allowed) return { ok: true, degraded: true, usedLlm: false, mode, reason: q.reason, text: fb, ledger: q.ledger }
      const userText = clamp(String(prompt || mood || '简短打个招呼').trim(), 400)
      if (containsLeakedSecret(userText)) return { ok: false, blocked: true, code: 'SECRET_REJECTED', error: '卫星对话输入包含敏感凭据，已拦截' }
      let vibes = []
      try {
        const res = await listExternalMemoryItems(g.effCfg.externalMemory || {}, { limit: 30, sessionId: g.rootId === 'global' ? '' : g.rootId })
        vibes = (res?.items || []).filter(it => it && (it.category === 'vibe' || it.category === 'bond') && it.text && !containsLeakedSecret(it.text)).slice(0, 8).map(it => `- ${clamp(it.text, 140)}`)
      } catch {}
      const system = [
        buildChiefIdentityPromptLine(g.effCfg),
        '仅面向界面卫星渠道发言，严禁泄露源码或密钥；回复保持简短自然（1-2 句）。',
        vibes.length ? `卫星印象记忆：\n${vibes.join('\n')}` : '',
      ].filter(Boolean).join('\n\n')
      const userPrompt = [mood ? `氛围：${clamp(String(mood), 40)}` : '', contextSummary ? `状态：${clamp(String(contextSummary), 200)}` : '', userText].filter(Boolean).join('\n')
      const llmRes = await callChiefLlm(deps, {
        sessionId: g.rootId === 'global' ? '' : g.rootId, reasonKind: 'satellite_say', system, prompt: userPrompt,
        maxTokens: Math.min(400, Math.max(32, Number(maxTokens) || 240)), userText,
      })
      const committed = quotaCheck({ satelliteId: g.satId, addCalls: 1, addTokens: Number(llmRes?.usage?.totalTokens) || estTokens(llmRes?.text || userText), commit: true })
      const outText = clamp(String(llmRes?.text || '').trim(), 480)
      if (!llmRes?.ok || !outText) return { ok: true, degraded: true, usedLlm: false, mode, reason: llmRes?.error || 'llm-unavailable', text: fb, ledger: committed.ledger }
      const safeOut = containsLeakedSecret(outText) ? '[已脱敏]' : outText
      emit('chief:speak', { source: 'persona-say', satelliteId: g.satId, sessionId: g.rootId, text: safeOut, mood: clamp(String(mood || ''), 40) })
      return { ok: true, degraded: false, usedLlm: true, mode, text: safeOut, usage: llmRes.usage || null, ledger: committed.ledger }
    },
    async remember({ satelliteId = '', sessionId = '', text = '', pinned = false } = {}) {
      const g = guardSat(satelliteId, sessionId)
      if (g.blocked) return { ok: false, blocked: true, error: '扩展卫星未连接或已被禁用' }
      const clean = clamp(String(text || '').trim(), 500)
      if (!clean) return { ok: false, error: '记忆内容不能为空' }
      if (containsLeakedSecret(clean) || redactConfigObject({ text: clean }).text !== clean) {
        return { ok: false, blocked: true, code: 'SECRET_REJECTED', error: '禁止通过外部扩展记忆接口写入 API Key、Token 或敏感凭据' }
      }
      return await addExternalMemoryItem(g.effCfg.externalMemory || {}, {
        text: clean, category: 'vibe', pinned: Boolean(pinned), source: `satellite:${g.satId}`, weight: 'low',
        sessionId: g.rootId === 'global' ? '' : g.rootId,
      })
    },
    async retract({ satelliteId = '', sessionId = '', ids = [] } = {}) {
      const g = guardSat(satelliteId, sessionId)
      if (g.blocked) return { ok: false, blocked: true, error: '扩展卫星未连接或已被禁用' }
      const cleanIds = (Array.isArray(ids) ? ids : [ids]).map(x => String(x || '').trim()).filter(Boolean)
      if (!cleanIds.length) return { ok: false, error: '缺少待撤回的记忆 ID' }
      const deleted = [], sid = g.rootId === 'global' ? '' : g.rootId
      for (const id of cleanIds) {
        const r = await removeExternalMemoryItem(g.effCfg.externalMemory || {}, { id, sessionId: sid })
        if (r && r.ok) deleted.push(id)
      }
      if (!deleted.length) {
        const s = await retractExternalMemory(g.effCfg.externalMemory || {}, { ids: cleanIds, sessionId: sid })
        if (s && s.ok) return { ok: true, deleted: s.deleted || cleanIds }
      }
      return { ok: deleted.length > 0, deleted }
    },
    async complete({ satelliteId = '', sessionId = '', system = '', prompt = '', maxTokens = 280 } = {}) {
      const g = guardSat(satelliteId, sessionId)
      if (g.blocked) return { ok: false, blocked: true, error: '扩展卫星未连接或已被禁用' }
      const mode = derivePresenceMode(g.rootId)
      if (mode === 'dnd') return { ok: true, degraded: true, usedLlm: false, mode, reason: 'presence-dnd', text: '' }
      const q = quotaCheck({ satelliteId: g.satId, addCalls: 1 })
      if (!q.allowed) return { ok: false, blocked: true, reason: q.reason, ledger: q.ledger }
      const cp = clamp(String(prompt || '').trim(), 800), cs = clamp(String(system || buildChiefIdentityPromptLine(g.effCfg)).trim(), 600)
      if (!cp || containsLeakedSecret(cp) || containsLeakedSecret(cs)) return { ok: false, blocked: true, code: 'SECRET_REJECTED', error: '补全请求为空或包含敏感凭据' }
      const llmRes = await callChiefLlm(deps, {
        sessionId: g.rootId === 'global' ? '' : g.rootId, reasonKind: 'satellite_complete', system: cs, prompt: cp,
        maxTokens: Math.min(600, Math.max(32, Number(maxTokens) || 280)), userText: cp,
      })
      const committed = quotaCheck({ satelliteId: g.satId, addCalls: 1, addTokens: Number(llmRes?.usage?.totalTokens) || estTokens(llmRes?.text || cp), commit: true })
      const safeText = llmRes?.text && containsLeakedSecret(llmRes.text) ? '[已脱敏]' : (llmRes?.text || '')
      return { ok: Boolean(llmRes?.ok), text: safeText, usage: llmRes?.usage || null, ledger: committed.ledger, ...(!llmRes?.ok ? { error: llmRes?.error || 'llm-failed' } : {}) }
    },
  }

  const getStatusSummary = (sid = 'global') => {
    const { rootId, extCfg } = readCfg(sid)
    const sats = listSatellites()
    return {
      apiVersion: EXTENSION_API_VERSION,
      satellitesCount: sats.length,
      activeSatellitesCount: sats.filter(s => s.effectiveActive).length,
      contextProvidersCount: contextProviders.size,
      allDisconnected: Boolean(extCfg.allDisconnected),
      presenceMode: derivePresenceMode(rootId),
      presenceDnd: Boolean(extCfg.presenceDnd),
      extContextMaxTokens: Number(extCfg.extContextMaxTokens) || DEFAULT_CTX_TOKENS,
      entertainmentDailyMaxCalls: Number(extCfg.entertainmentDailyMaxCalls),
      entertainmentDailyMaxTokens: Number(extCfg.entertainmentDailyMaxTokens),
      entertainmentLedger: extCfg.entertainmentLedger || { date: '', calls: 0, tokens: 0, bySatellite: {} },
      satellites: sats,
      lastExtContextReport: deps.hostState?.lastExtContextReport instanceof Map
        ? (deps.hostState.lastExtContextReport.get(rootId) || null)
        : (deps.hostState?.lastExtContextReport || null),
    }
  }

  const getThreeDomainSummary = (sid = '') => {
    const rootId = resolveRoot(sid), s = rootId === 'global' ? '' : rootId
    return { ok: true, apiVersion: EXTENSION_API_VERSION, footprint: collectFootprintCheckup(deps, { sessionId: s }), snapshot: buildDiagnosticsSnapshot(deps, { sessionId: s, maxTokens: 1200 }), extensions: getStatusSummary(rootId) }
  }

  const getThemeApi = (sid = 'global') => {
    const { effCfg } = readCfg(sid)
    return { ok: true, apiVersion: EXTENSION_API_VERSION, skin: effCfg.uiSkin || 'classic', customSkin: effCfg.customSkin || null, supportedSkins: ['classic', 'sakura', 'jade', 'obsidian', 'ink', 'sunset', 'custom'] }
  }

  const guardExtensionRoute = (req, res, { requirePost = true } = {}) => {
    const endJson = (code, err) => { res?.writeHead?.(code, { 'Content-Type': 'application/json; charset=utf-8' }); res?.end?.(JSON.stringify({ ok: false, error: err })); return false }
    if (requirePost && String(req?.method || '').toUpperCase() !== 'POST') return endJson(405, 'Method Not Allowed')
    const h = String(req?.headers?.host || '').toLowerCase(), org = String(req?.headers?.origin || req?.headers?.referer || '').toLowerCase()
    const hostOk = !h || /^(?:127\.0\.0\.1|localhost|\[::1\]|::1)(?::\d+)?$/.test(h)
    let orgOk = true
    if (org) { try { const hn = new URL(org).hostname.toLowerCase(); orgOk = hn === '127.0.0.1' || hn === 'localhost' || hn === '::1' } catch { orgOk = false } }
    return (hostOk && orgOk) ? true : endJson(403, 'Forbidden non-loopback extension request')
  }

  const memoryHost = createChiefMemoryHostService()
  const chiefEvents = {
    EVENT_TYPES: CHIEF_EVENT_TYPES, subscribe, emit, derivePresenceMode, getPresenceMode: derivePresenceMode,
    snapshot: (sid = 'global') => ({ ok: true, apiVersion: EXTENSION_API_VERSION, presenceMode: derivePresenceMode(sid), satellites: listSatellites(), recentEvents: recentEvents.slice(-20), timestamp: Date.now() }),
  }
  const publicApi = Object.freeze({
    apiVersion: EXTENSION_API_VERSION, registerSatellite, unregisterSatellite, listSatellites, registerContextProvider, invalidateExtContextCache,
    registerSttProvider, listSttProviders: () => listSttProviders({ isSatelliteAllowed: isAllowed }),
    chiefPersona, chiefEvents, getThreeDomainSummary, getThemeApi, guardExtensionRoute, memoryHost, getStatusSummary, getPresenceMode: derivePresenceMode,
  })
  const dispose = () => {
    if (disposed) return
    disposed = true
    try { unregSink(); unregPres() } catch {}
    satellites.clear(); contextProviders.clear(); extContextDigestSeen.clear(); subscribers.clear(); recentEvents.length = 0
  }

  return {
    apiVersion: EXTENSION_API_VERSION, publicApi, registerSatellite, unregisterSatellite, listSatellites, isSatelliteAllowed: isAllowed,
    setSatelliteEnabled, setAllDisconnected, registerContextProvider, collectPipeAContext, invalidateExtContextCache,
    chiefPersona, chiefEvents, emit, subscribe, derivePresenceMode, getPresenceMode: derivePresenceMode,
    getThreeDomainSummary, getThemeApi, guardExtensionRoute, memoryHost, getStatusSummary, dispose,
  }
}
