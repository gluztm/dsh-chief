/**
 * extmem-http-connector.js — Chief open HTTP memory protocol connector (/prefetch, /sync, /health, /retract).
 * Extracted from external-memory-connectors.js; zero child_process imports.
 */
import { clamp, scrubExternalMemoryText } from '../core/state-schema.js'
import { buildAuthHeaders, normalizeExternalItems } from './extmem-mcp-connector.js'

/* ------------------------------------------------------------------ chief-http */

export async function httpPostJson(url, payload, { headers = {}, signal } = {}) {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      ...headers,
    },
    body: JSON.stringify(payload),
    signal,
  })
  if (!res.ok) {
    const errTxt = await res.text().catch(() => '')
    const err = new Error(`HTTP ${res.status}: ${clamp(errTxt || res.statusText || 'failed', 160)}`)
    err.httpStatus = res.status
    throw err
  }
  const raw = await res.text()
  if (!raw.trim()) return {}
  return JSON.parse(raw)
}

export async function chiefHttpPrefetch(slotCfg, slotName, { query, sessionId, workspaceCwd, projectKey, reasonKind, isWorkMode, charBudget, topK, signal }) {
  const base = typeof slotCfg.endpoint === 'string' ? slotCfg.endpoint.replace(/\/+$/, '') : ''
  if (!base) throw new Error('HTTP endpoint is empty')
  const headers = buildAuthHeaders(slotCfg)
  const data = await httpPostJson(`${base}/prefetch`, {
    apiVersion: 'dsh-chief.provider/v1',
    slot: slotName,
    query: scrubExternalMemoryText(query),
    sessionId,
    workspaceCwd,
    projectKey,
    reasonKind,
    mode: isWorkMode ? 'work' : 'chat',
    charBudget,
    topK,
  }, { headers, signal })

  const promptText = typeof data.promptText === 'string'
    ? data.promptText.trim()
    : (typeof data.text === 'string' ? data.text.trim() : (typeof data.content === 'string' ? data.content.trim() : ''))
  const items = normalizeExternalItems(data.items || data.memories || data.results || [], slotCfg.label || slotName)
  const uiBadge = data.uiBadge && typeof data.uiBadge === 'object' && typeof data.uiBadge.text === 'string' && data.uiBadge.text.trim()
    ? {
        glyph: typeof data.uiBadge.glyph === 'string' ? data.uiBadge.glyph.slice(0, 6) : '',
        text: clamp(data.uiBadge.text, 48),
        detail: clamp(data.uiBadge.detail || '', 180),
      }
    : null
  return {
    promptText,
    items,
    uiBadge,
    providerLabel: slotCfg.label || (slotName === 'mood' ? 'HTTP 心境槽' : 'HTTP 记忆槽'),
  }
}

export async function chiefHttpPostEvent(slotCfg, subPath, bodyPayload, signal) {
  const base = typeof slotCfg.endpoint === 'string' ? slotCfg.endpoint.replace(/\/+$/, '') : ''
  if (!base) return { skipped: 'no-endpoint' }
  const headers = buildAuthHeaders(slotCfg)
  try {
    return await httpPostJson(`${base}${subPath}`, {
      apiVersion: 'dsh-chief.provider/v1',
      ...bodyPayload,
    }, { headers, signal })
  } catch (err) {
    if (subPath !== '/sync' && err && (err.httpStatus === 404 || err.httpStatus === 405)) {
      return { skipped: 'unsupported' }
    }
    throw err
  }
}

export async function chiefHttpProbe(slotCfg, slotName, { testQuery = '当前项目记忆', projectKey = '', sessionId = '', signal }) {
  const base = typeof slotCfg.endpoint === 'string' ? slotCfg.endpoint.replace(/\/+$/, '') : ''
  if (!base) throw new Error('HTTP endpoint is empty')
  const headers = buildAuthHeaders(slotCfg)
  const t0 = Date.now()
  let healthOk = false
  let healthDetail = ''
  try {
    const hRes = await fetch(`${base}/health`, { method: 'GET', headers, signal })
    if (hRes.ok) {
      healthOk = true
      const txt = await hRes.text().catch(() => '')
      healthDetail = clamp(txt, 120)
    }
  } catch {}
  const pre = await chiefHttpPrefetch(slotCfg, slotName, {
    query: testQuery,
    sessionId,
    workspaceCwd: '',
    projectKey,
    reasonKind: 'ask_chat',
    isWorkMode: false,
    charBudget: slotName === 'mood' ? 400 : 1200,
    topK: 4,
    signal,
  })
  return {
    ok: true,
    kind: 'chief-http',
    latencyMs: Date.now() - t0,
    healthOk,
    healthDetail,
    items: pre.items || [],
    promptText: pre.promptText || '',
    uiBadge: pre.uiBadge || null,
  }
}
