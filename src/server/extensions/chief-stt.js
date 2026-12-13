/**
 * chief-stt.js — 开放 STT 语音识别引擎与本地/云端/扩展插件契约（ADR-09）
 *
 * 【支持 5 类开放接口 + 自动回落链 + 独立唤醒轻引擎双路分流】
 *   1. `dsh-local`         DSH 宿主内置离线 SenseVoice (`runtime.get('speechToText')`)
 *   2. `openai-compatible` 标准 OpenAI `/v1/audio/transcriptions` multipart 协议
 *                          （直通 OpenAI / Groq / 硅基流动 / faster-whisper-server / Speaches / whisper.cpp / vLLM）
 *   3. `local-http`        本机自定义 HTTP DIY 适配器（multipart 或 json-base64，可配文件字段与 JSON 提取路径）
 *   4. `deepseek`          DeepSeek 官方 `/v1/tools/asr`（零配置复用 DSH 登录态）
 *   5. `extension`         第三方卫星插件通过 `dsh-chief.extension/v1` `registerSttProvider()` 注册原生识别能力
 *
 * 【安全边界】
 *   - 零外部依赖，零 `child_process`；API Key 与自定义认证头永不下发前端；
 *   - 错误信息与扩展返回值严格脱敏，防止凭据泄漏。
 */

import {
  normalizeSttConfig,
  normalizeTtsConfig,
  normalizeHttpEndpointUrl,
  isAllowedCredentialEnvName,
} from '../core/state-schema.js'
import { containsLeakedSecret } from './portability-redactor.js'

const MAX_STT_AUDIO_BYTES = 7 * 1024 * 1024
const DSH_ACCOUNT_RECORD_KEY = 'deepseek-account-platform/default'

const sttProviders = new Map()
let deepseekBridge = null

export const sttRuntimeStats = {
  sttCount: 0,
  lastSttProvider: '',
  lastSttError: '',
  lastSttErrorAt: 0,
  lastSttLatencyMs: 0,
  lastRouteMode: 'main',
}

export function registerSttDeepSeekBridge(bridge) {
  deepseekBridge = bridge && typeof bridge === 'object' ? bridge : null
}

function cleanId(raw, fb = '') {
  return String(raw || '').trim().replace(/[^a-zA-Z0-9._:/-]/g, '-').slice(0, 64) || fb
}

function isLoopbackHost(rawUrl) {
  try {
    const h = String(new URL(String(rawUrl || '')).hostname || '').toLowerCase()
    return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]'
  } catch {
    return false
  }
}

function safeEndpointLabel(rawUrl) {
  try {
    const u = new URL(String(rawUrl || ''))
    return `${u.origin}${u.pathname}`
  } catch {
    return ''
  }
}

function redactSecretFromText(rawMsg, secrets = []) {
  let msg = String(rawMsg || '')
  msg = msg.replace(/\b(?:sk-[a-zA-Z0-9_-]{10,}|Bearer\s+[A-Za-z0-9._-]{10,})\b/g, '***')
  const list = Array.isArray(secrets) ? secrets : [secrets]
  for (const sec of list) {
    if (typeof sec === 'string' && sec.trim().length >= 6) {
      msg = msg.split(sec.trim()).join('***')
    }
  }
  return msg.replace(/\s+/g, ' ').trim().slice(0, 220)
}

function formatSttNetError(err, secrets = []) {
  const cause = err && typeof err === 'object' ? err.cause : null
  const firstAgg = cause && Array.isArray(cause.errors) ? cause.errors[0] : null
  const code = String((err && err.code) || (cause && cause.code) || (firstAgg && firstAgg.code) || '').trim().toUpperCase()
  const innerMsg = String((firstAgg && firstAgg.message) || (cause && cause.message) || (err && err.message) || err || '').trim()
  const hints = {
    ECONNREFUSED: '目标地址拒绝连接（本地语音服务未启动或端口未监听）',
    ECONNRESET: '连接被远端或代理重置',
    UND_ERR_SOCKET: '连接被远端或代理重置',
    EPIPE: '连接被远端或代理重置',
    ENOTFOUND: '域名解析失败',
    ETIMEDOUT: '网络连接超时',
    UND_ERR_CONNECT_TIMEOUT: '网络连接超时',
  }
  if (hints[code]) return redactSecretFromText(`${hints[code]}（${code}）`, secrets)
  const clean = redactSecretFromText(innerMsg, secrets)
  return (code && clean && !clean.includes(code)) ? redactSecretFromText(`${code}: ${clean}`, secrets) : (clean || code || '网络请求异常')
}

export function buildOpenAiTranscriptionsEndpoint(rawBase) {
  const clean = normalizeHttpEndpointUrl(rawBase).replace(/\/+$/, '')
  if (!clean) return ''
  if (/\/audio\/transcriptions$/i.test(clean)) return clean
  if (/\/v\d+(?:\.\d+)?$/i.test(clean)) return `${clean}/audio/transcriptions`
  return `${clean}/v1/audio/transcriptions`
}

function parseExtraHeaders(rawJson) {
  if (!rawJson || typeof rawJson !== 'string') return { headers: {}, secrets: [] }
  try {
    const obj = JSON.parse(rawJson)
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { headers: {}, secrets: [] }
    const headers = {}
    const secrets = []
    const blocked = new Set(['host', 'content-length', 'content-type', 'connection', 'transfer-encoding'])
    for (const [k, v] of Object.entries(obj)) {
      const key = String(k || '').replace(/[\r\n:]+/g, '').trim()
      if (!key || blocked.has(key.toLowerCase())) continue
      const val = String(v == null ? '' : v).replace(/[\r\n]+/g, ' ').trim()
      if (!val) continue
      headers[key] = val
      secrets.push(val)
    }
    return { headers, secrets }
  } catch {
    return { headers: {}, secrets: [] }
  }
}

async function resolveCredentialEnvValue(runtime, envName) {
  const cleanRef = String(envName || '').trim()
  if (!cleanRef) return ''
  try {
    const credentials = runtime && typeof runtime.get === 'function' ? runtime.get('credentials') : null
    if (credentials && typeof credentials.resolve === 'function') {
      const hit = await Promise.resolve(credentials.resolve(cleanRef)).catch(() => null)
      const val = typeof hit === 'string' ? hit : (hit && typeof hit.value === 'string' ? hit.value : '')
      if (val && val.trim()) return val.trim()
    }
  } catch {}
  if (typeof process.env[cleanRef] === 'string' && process.env[cleanRef].trim()) {
    return process.env[cleanRef].trim()
  }
  return ''
}

async function resolveEngineApiKey(runtime, { apiKey = '', apiKeyEnv = '' } = {}) {
  if (typeof apiKey === 'string' && apiKey.trim()) return apiKey.trim()
  if (apiKeyEnv && isAllowedCredentialEnvName(apiKeyEnv)) {
    const byRef = await resolveCredentialEnvValue(runtime, apiKeyEnv)
    if (byRef) return byRef
  }
  return ''
}

function extractTextByPath(payload, dotPath = 'text') {
  if (typeof payload === 'string') return { text: payload.trim(), matched: true, keys: [] }
  if (!payload || typeof payload !== 'object') return { text: '', matched: false, keys: [] }
  const keys = Array.isArray(payload) ? [] : Object.keys(payload).slice(0, 12)
  const walk = (root, pathExpr) => {
    const parts = String(pathExpr || '').split('.').map(s => s.trim()).filter(Boolean)
    if (!parts.length) return undefined
    let cur = root
    for (const seg of parts) {
      if (cur == null || typeof cur !== 'object') return undefined
      cur = cur[seg]
    }
    return typeof cur === 'string' ? cur.trim() : undefined
  }
  const primary = walk(payload, dotPath || 'text')
  if (typeof primary === 'string') return { text: primary, matched: true, keys }
  for (const fbPath of ['text', 'transcript', 'transcription', 'data.text', 'result.text', 'result.transcript']) {
    const v = walk(payload, fbPath)
    if (typeof v === 'string') return { text: v, matched: true, keys }
  }
  return { text: '', matched: false, keys }
}

/** Synthesize a valid 16kHz 16-bit mono PCM WAV buffer (~0.5s) for live STT endpoint probing. */
export function synthesizeProbeSilentWav(durationMs = 450, sampleRate = 16000) {
  const safeMs = Math.min(2000, Math.max(150, Math.round(Number(durationMs) || 450)))
  const samples = Math.round((sampleRate * safeMs) / 1000)
  const dataBytes = samples * 2
  const buf = Buffer.alloc(44 + dataBytes)
  buf.write('RIFF', 0, 4, 'ascii')
  buf.writeUInt32LE(36 + dataBytes, 4)
  buf.write('WAVE', 8, 4, 'ascii')
  buf.write('fmt ', 12, 4, 'ascii')
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(sampleRate, 24)
  buf.writeUInt32LE(sampleRate * 2, 28)
  buf.writeUInt16LE(2, 32)
  buf.writeUInt16LE(16, 34)
  buf.write('data', 36, 4, 'ascii')
  buf.writeUInt32LE(dataBytes, 40)
  // Low-amplitude 220Hz tone (-42dBFS) so strict VAD-gated servers still accept the frame as valid audio
  for (let i = 0; i < samples; i += 1) {
    const amp = Math.round(Math.sin((2 * Math.PI * 220 * i) / sampleRate) * 240)
    buf.writeInt16LE(amp, 44 + i * 2)
  }
  return buf
}

export function probeHostSpeechToText(runtime) {
  try {
    const speech = runtime && typeof runtime.get === 'function' ? runtime.get('speechToText') : null
    if (!speech || typeof speech.transcribe !== 'function' || typeof speech.resolve !== 'function') {
      return { available: false, ready: false, phase: 'unavailable', providerId: '', languages: [] }
    }
    const snap = typeof speech.snapshot === 'function' ? speech.snapshot() : null
    const snapProviders = Array.isArray(snap && snap.providers) ? snap.providers : []
    const listed = typeof speech.listProviders === 'function' ? (speech.listProviders() || []) : []
    const providers = snapProviders.length > 0 ? snapProviders : listed
    if (!Array.isArray(providers) || providers.length === 0) {
      return { available: true, ready: true, phase: 'ready', providerId: 'dsh-local', languages: [] }
    }
    const readyHit = providers.find(p => {
      const ph = String(p && p.preparation && p.preparation.phase || '').toLowerCase()
      return ph === 'ready' || ph === 'standby'
    })
    if (readyHit) {
      return {
        available: true,
        ready: true,
        phase: String(readyHit.preparation.phase || 'ready').toLowerCase(),
        providerId: String(readyHit.id || 'sensevoice'),
        languages: Array.isArray(readyHit.languages) ? readyHit.languages.slice() : [],
      }
    }
    const first = providers[0]
    return {
      available: true,
      ready: false,
      phase: String(first && first.preparation && first.preparation.phase || 'unprepared').toLowerCase(),
      providerId: String(first && first.id || 'sensevoice'),
      languages: Array.isArray(first && first.languages) ? first.languages.slice() : [],
    }
  } catch {
    return { available: false, ready: false, phase: 'unavailable', providerId: '', languages: [] }
  }
}

/* ------------------------------------------------------------------ Extension STT Registry */

export function registerSttProvider(spec = {}) {
  const s = spec && typeof spec === 'object' ? spec : {}
  const id = cleanId(s.id)
  const transcribeFn = typeof s.transcribe === 'function' ? s.transcribe : null
  if (!id || !transcribeFn) {
    return { ok: false, code: 'INVALID_STT_PROVIDER', error: '缺少 provider id 或 transcribe 回调' }
  }
  const entry = {
    id,
    satelliteId: cleanId(s.satelliteId || id),
    name: String(s.name || id).trim().slice(0, 48) || id,
    kind: s.kind === 'local' ? 'local' : 'cloud',
    priority: Number.isFinite(Number(s.priority)) ? Number(s.priority) : 50,
    languages: Array.isArray(s.languages) ? s.languages.map(l => String(l || '').trim()).filter(Boolean).slice(0, 24) : [],
    transcribe: transcribeFn,
    probe: typeof s.probe === 'function' ? s.probe : null,
    registeredAt: Date.now(),
    lastLatencyMs: 0,
    lastError: '',
  }
  sttProviders.set(id, entry)
  const unregister = () => sttProviders.delete(id)
  return Object.assign(unregister, { ok: true, id, unregister })
}

export function unregisterSttProvider(idOrSatelliteId = '') {
  const c = cleanId(idOrSatelliteId)
  if (!c) return false
  let removed = sttProviders.delete(c)
  for (const [k, p] of sttProviders) {
    if (p.satelliteId === c) {
      sttProviders.delete(k)
      removed = true
    }
  }
  return removed
}

export function listSttProviders(extensionBus = null) {
  const allowedCheck = (satId) => (
    extensionBus && typeof extensionBus.isSatelliteAllowed === 'function'
      ? extensionBus.isSatelliteAllowed(satId)
      : true
  )
  return Array.from(sttProviders.values())
    .sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id))
    .map(p => ({
      id: p.id,
      satelliteId: p.satelliteId,
      name: p.name,
      kind: p.kind,
      priority: p.priority,
      languages: p.languages,
      hasProbe: Boolean(p.probe),
      allowed: allowedCheck(p.satelliteId),
      lastLatencyMs: p.lastLatencyMs,
      lastError: p.lastError,
    }))
}

/* ------------------------------------------------------------------ 5 Engine Executors */

async function runDshLocalStt(runtime, { audioBuf, language, timeoutMs }) {
  const localInfo = probeHostSpeechToText(runtime)
  if (!localInfo.ready) {
    return {
      ok: false,
      code: 'LOCAL_STT_UNAVAILABLE',
      provider: 'dsh-local',
      error: localInfo.available ? 'DSH 本地 SenseVoice 模型尚未就绪' : 'DSH 本地语音识别服务不可用',
    }
  }
  const speech = runtime && typeof runtime.get === 'function' ? runtime.get('speechToText') : null
  if (!speech || typeof speech.resolve !== 'function' || typeof speech.transcribe !== 'function') {
    return { ok: false, code: 'LOCAL_STT_UNAVAILABLE', provider: 'dsh-local', error: 'DSH 本地语音服务缺失' }
  }
  const ac = new AbortController()
  const timer = setTimeout(() => { try { ac.abort(new Error('timeout')) } catch {} }, Math.max(3000, timeoutMs || 25000))
  if (timer && typeof timer.unref === 'function') timer.unref()
  try {
    const audioBytes = new Uint8Array(audioBuf)
    const langSupported = Boolean(
      language && (!Array.isArray(localInfo.languages) || localInfo.languages.length === 0 || localInfo.languages.includes(language)),
    )
    let spec
    if (langSupported) {
      try { spec = speech.resolve({ audio: audioBytes, language }) } catch { spec = speech.resolve({ audio: audioBytes }) }
    } else {
      spec = speech.resolve({ audio: audioBytes })
    }
    const res = await speech.transcribe(spec, ac.signal)
    const text = String((res && res.text) || '').trim()
    if (!text) return { ok: false, code: 'EMPTY_TRANSCRIPT', provider: 'dsh-local', providerId: localInfo.providerId || 'sensevoice', error: '未识别到有效语音内容' }
    return { ok: true, text, provider: 'dsh-local', providerId: localInfo.providerId || 'sensevoice' }
  } catch (err) {
    return { ok: false, code: 'LOCAL_STT_ERROR', provider: 'dsh-local', error: `本地语音识别失败：${redactSecretFromText(err && err.message ? err.message : err)}` }
  } finally {
    clearTimeout(timer)
  }
}

async function runOpenAiCompatibleStt(runtime, engCfg, { audioBuf, mimeType, language, prompt, fetchImpl }) {
  const endpoint = buildOpenAiTranscriptionsEndpoint(engCfg.baseUrl)
  if (!endpoint) {
    return { ok: false, code: 'MISSING_BASE_URL', provider: 'openai-compatible', error: '未配置 OpenAI 兼容 STT 服务地址 (baseUrl)' }
  }
  if (typeof fetchImpl !== 'function' || typeof FormData !== 'function' || typeof Blob !== 'function') {
    return { ok: false, code: 'FETCH_UNAVAILABLE', provider: 'openai-compatible', error: '当前运行环境不支持 HTTP 语音识别请求' }
  }
  const apiKey = await resolveEngineApiKey(runtime, engCfg)
  if (!apiKey && !isLoopbackHost(endpoint)) {
    return { ok: false, code: 'MISSING_STT_CREDENTIAL', provider: 'openai-compatible', error: '未配置远程 OpenAI 兼容语音识别 API Key（本机回环地址可免密钥）' }
  }
  const { headers: extraHdrs, secrets: hdrSecrets } = parseExtraHeaders(engCfg.extraHeadersJson)
  const secrets = [apiKey, ...hdrSecrets].filter(Boolean)
  const reqHeaders = { ...extraHdrs }
  if (apiKey) reqHeaders.authorization = `Bearer ${apiKey}`

  const ac = new AbortController()
  const timer = setTimeout(() => { try { ac.abort(new Error('timeout')) } catch {} }, Math.max(3000, engCfg.timeoutMs || 25000))
  if (timer && typeof timer.unref === 'function') timer.unref()
  try {
    const cleanMime = String(mimeType || 'audio/wav').split(';')[0].trim() || 'audio/wav'
    const ext = cleanMime.includes('webm') ? 'webm' : (cleanMime.includes('mp3') || cleanMime.includes('mpeg') ? 'mp3' : 'wav')
    const form = new FormData()
    form.append('file', new Blob([audioBuf], { type: cleanMime }), `speech.${ext}`)
    form.append('model', engCfg.model || 'whisper-1')
    form.append('response_format', 'json')
    if (language) form.append('language', language)
    if (prompt) form.append('prompt', prompt)

    const resp = await fetchImpl(endpoint, { method: 'POST', headers: reqHeaders, body: form, signal: ac.signal })
    if (!resp || !resp.ok) {
      const status = resp ? resp.status : 0
      let rawErr = ''
      try { rawErr = resp ? await resp.text() : '' } catch {}
      const cleanErr = redactSecretFromText(rawErr, secrets)
      const msg = (status === 401 || status === 403)
        ? `STT 接口鉴权失败（HTTP ${status}），请检查 API Key`
        : (status === 404
            ? `STT 端点不存在（HTTP 404）：${safeEndpointLabel(endpoint)}`
            : `STT 接口异常（HTTP ${status || 'network'}）${cleanErr ? `：${cleanErr}` : ''}`)
      return { ok: false, code: 'UPSTREAM_ERROR', status, provider: 'openai-compatible', error: msg }
    }
    const rawTextBody = await resp.text().catch(() => '')
    let parsed = null
    try { parsed = rawTextBody ? JSON.parse(rawTextBody) : null } catch { parsed = rawTextBody }
    const ex = extractTextByPath(parsed, 'text')
    if (!ex.matched && typeof parsed === 'object' && parsed !== null) {
      return { ok: false, code: 'RESPONSE_SHAPE_MISMATCH', provider: 'openai-compatible', error: `响应 JSON 缺少 text 字段（收到键：${ex.keys.join(', ') || '无'}）` }
    }
    if (!ex.text) {
      return { ok: false, code: 'EMPTY_TRANSCRIPT', provider: 'openai-compatible', model: engCfg.model || 'whisper-1', error: '未识别到有效语音内容' }
    }
    return { ok: true, text: ex.text, provider: 'openai-compatible', model: engCfg.model || 'whisper-1', endpoint: safeEndpointLabel(endpoint) }
  } catch (err) {
    const isTimeout = Boolean(ac.signal.aborted) || /abort|timeout/i.test(String(err && err.message || err))
    const ep = safeEndpointLabel(endpoint)
    return {
      ok: false,
      code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
      provider: 'openai-compatible',
      error: isTimeout ? 'OpenAI 兼容语音识别超时' : `语音识别请求失败${ep ? `（${ep}）` : ''}：${formatSttNetError(err, secrets)}`,
    }
  } finally {
    clearTimeout(timer)
  }
}

async function runLocalHttpStt(runtime, engCfg, { audioBuf, mimeType, language, prompt, mode, fetchImpl }) {
  const endpoint = normalizeHttpEndpointUrl(engCfg.baseUrl)
  if (!endpoint) {
    return { ok: false, code: 'MISSING_BASE_URL', provider: 'local-http', error: '未配置本地 HTTP STT 端点地址 (baseUrl)' }
  }
  if (typeof fetchImpl !== 'function') {
    return { ok: false, code: 'FETCH_UNAVAILABLE', provider: 'local-http', error: '当前运行环境不支持 HTTP 语音识别请求' }
  }
  const apiKey = await resolveEngineApiKey(runtime, engCfg)
  const { headers: extraHdrs, secrets: hdrSecrets } = parseExtraHeaders(engCfg.extraHeadersJson)
  const secrets = [apiKey, ...hdrSecrets].filter(Boolean)
  const reqHeaders = { ...extraHdrs }
  if (apiKey && !reqHeaders.authorization && !reqHeaders.Authorization) {
    reqHeaders.authorization = `Bearer ${apiKey}`
  }

  const ac = new AbortController()
  const timer = setTimeout(() => { try { ac.abort(new Error('timeout')) } catch {} }, Math.max(3000, engCfg.timeoutMs || 25000))
  if (timer && typeof timer.unref === 'function') timer.unref()
  try {
    const cleanMime = String(mimeType || 'audio/wav').split(';')[0].trim() || 'audio/wav'
    let bodyPayload
    if (engCfg.localHttpFormat === 'json-base64') {
      reqHeaders['content-type'] = 'application/json'
      bodyPayload = JSON.stringify({
        audioBase64: audioBuf.toString('base64'),
        mimeType: cleanMime,
        language: language || '',
        prompt: prompt || '',
        model: engCfg.model || '',
        mode: mode || 'dictation',
      })
    } else {
      if (typeof FormData !== 'function' || typeof Blob !== 'function') {
        return { ok: false, code: 'FETCH_UNAVAILABLE', provider: 'local-http', error: '当前环境不支持 multipart 表单上传' }
      }
      const form = new FormData()
      form.append(engCfg.localHttpFileField || 'file', new Blob([audioBuf], { type: cleanMime }), 'speech.wav')
      if (engCfg.model) form.append('model', engCfg.model)
      if (language) form.append('language', language)
      if (prompt) form.append('prompt', prompt)
      bodyPayload = form
    }

    const resp = await fetchImpl(endpoint, { method: 'POST', headers: reqHeaders, body: bodyPayload, signal: ac.signal })
    if (!resp || !resp.ok) {
      const status = resp ? resp.status : 0
      let rawErr = ''
      try { rawErr = resp ? await resp.text() : '' } catch {}
      const cleanErr = redactSecretFromText(rawErr, secrets)
      return {
        ok: false,
        code: 'UPSTREAM_ERROR',
        status,
        provider: 'local-http',
        error: status === 404
          ? `本地 HTTP STT 接口路径不存在（404）：${safeEndpointLabel(endpoint)}`
          : `本地 HTTP STT 返回异常（HTTP ${status || 'network'}）${cleanErr ? `：${cleanErr}` : ''}`,
      }
    }
    const rawBody = await resp.text().catch(() => '')
    let parsed = null
    try { parsed = rawBody ? JSON.parse(rawBody) : null } catch { parsed = rawBody }
    const textPath = engCfg.localHttpTextPath || 'text'
    const ex = extractTextByPath(parsed, textPath)
    if (!ex.matched && typeof parsed === 'object' && parsed !== null) {
      return {
        ok: false,
        code: 'RESPONSE_SHAPE_MISMATCH',
        provider: 'local-http',
        error: `响应 JSON 未匹配路径 "${textPath}"（实际顶层键：${ex.keys.join(', ') || '无'}）`,
      }
    }
    if (!ex.text) return { ok: false, code: 'EMPTY_TRANSCRIPT', provider: 'local-http', error: '未识别到有效语音内容' }
    return { ok: true, text: ex.text, provider: 'local-http', endpoint: safeEndpointLabel(endpoint) }
  } catch (err) {
    const isTimeout = Boolean(ac.signal.aborted) || /abort|timeout/i.test(String(err && err.message || err))
    const ep = safeEndpointLabel(endpoint)
    return {
      ok: false,
      code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
      provider: 'local-http',
      error: isTimeout ? '本地 HTTP 语音识别超时' : `本地 HTTP 语音请求失败${ep ? `（${ep}）` : ''}：${formatSttNetError(err, secrets)}`,
    }
  } finally {
    clearTimeout(timer)
  }
}

async function runDeepSeekAsr(runtime, rawTtsCfg, { audioBuf, mimeType, fetchImpl, overrideKey = '', overrideBaseUrl = '', timeoutMs = 25000 }) {
  const cfg = normalizeTtsConfig(rawTtsCfg)
  let hostCtx = { baseUrl: 'https://api.deepseek.com', apiKeyEnv: 'DEEPSEEK_API_KEY', configured: false }
  let endpoint = ''
  let candidates = []
  if (deepseekBridge) {
    hostCtx = await deepseekBridge.resolveHostDeepSeekTtsContext(runtime)
    const isDsTts = cfg.provider === 'deepseek'
    const asrBase = overrideBaseUrl || (isDsTts && cfg.baseUrl ? cfg.baseUrl : (hostCtx.baseUrl || 'https://api.deepseek.com'))
    endpoint = deepseekBridge.buildDeepSeekAsrEndpoint(asrBase)
    candidates = overrideKey
      ? [{ headerName: 'authorization', headerValue: `Bearer ${overrideKey}`, secret: overrideKey, authMode: 'manual-key' }]
      : await deepseekBridge.resolveDeepSeekAuthCandidates(runtime, isDsTts ? cfg : null, hostCtx, endpoint)
  } else {
    const base = String(overrideBaseUrl || process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').trim().replace(/\/+$/, '')
    endpoint = /\/tools\/asr$/i.test(base) ? base : (/\/v1$/i.test(base) ? `${base}/tools/asr` : `${base}/v1/tools/asr`)
    const k = overrideKey || (cfg.provider === 'deepseek' && cfg.apiKey) || await resolveCredentialEnvValue(runtime, 'DEEPSEEK_API_KEY')
    if (k) candidates = [{ headerName: 'authorization', headerValue: `Bearer ${k}`, secret: k, authMode: 'api-key' }]
  }

  if (!candidates.length) {
    return {
      ok: false,
      code: 'MISSING_STT_CREDENTIAL',
      provider: 'deepseek',
      error: '本地离线语音模型未就绪，且未检测到 DeepSeek 官方登录态或 API Key。',
    }
  }
  if (typeof fetchImpl !== 'function' || typeof FormData !== 'function' || typeof Blob !== 'function') {
    return { ok: false, code: 'FETCH_UNAVAILABLE', provider: 'deepseek', error: '当前运行环境不支持云端 ASR 请求' }
  }

  const ac = new AbortController()
  const timer = setTimeout(() => { try { ac.abort(new Error('timeout')) } catch {} }, Math.max(cfg.timeoutMs || 15000, timeoutMs || 20000))
  if (timer && typeof timer.unref === 'function') timer.unref()

  let lastSecret = candidates[0].secret || ''
  let usedAuthMode = candidates[0].authMode || 'dsh-account'
  try {
    const cleanMime = String(mimeType || 'audio/wav').split(';')[0].trim() || 'audio/wav'
    let resp = null
    for (let i = 0; i < candidates.length; i += 1) {
      const cand = candidates[i]
      lastSecret = cand.secret || ''
      usedAuthMode = cand.authMode || ''
      const form = new FormData()
      form.append('file', new Blob([audioBuf], { type: cleanMime }), 'speech.wav')
      resp = await fetchImpl(endpoint, { method: 'POST', headers: { [cand.headerName]: cand.headerValue }, body: form, signal: ac.signal })
      const st = resp ? resp.status : 0
      if ((st === 401 || st === 403) && i + 1 < candidates.length) continue
      break
    }
    if (!resp || !resp.ok) {
      const status = resp ? resp.status : 0
      let rawErr = ''
      try { rawErr = resp ? await resp.text() : '' } catch {}
      const cleanErr = redactSecretFromText(rawErr, lastSecret)
      return {
        ok: false,
        code: 'UPSTREAM_ERROR',
        status,
        provider: 'deepseek-asr',
        error: (status === 401 || status === 403)
          ? `语音识别鉴权失败（HTTP ${status}），请检查 DSH 登录状态或 API Key。`
          : `语音识别接口异常（HTTP ${status || 'network'}）${cleanErr ? `：${cleanErr}` : ''}`,
      }
    }
    const payload = await resp.json().catch(() => null)
    const text = String((payload && payload.text) || '').trim()
    if (!text) return { ok: false, code: 'EMPTY_TRANSCRIPT', provider: 'deepseek-asr', error: '未识别出清晰的语音内容，请再说一次' }
    return { ok: true, text, provider: 'deepseek-asr', authMode: usedAuthMode }
  } catch (err) {
    const isTimeout = Boolean(ac.signal.aborted) || /abort|timeout/i.test(String(err && err.message || err))
    const ep = safeEndpointLabel(endpoint)
    return {
      ok: false,
      code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
      provider: 'deepseek-asr',
      error: isTimeout ? '语音识别请求超时' : `语音识别请求失败${ep ? `（${ep}）` : ''}：${formatSttNetError(err, lastSecret)}`,
    }
  } finally {
    clearTimeout(timer)
  }
}

async function runExtensionStt(extensionBus, engCfg, { audioBuf, audioBase64, mimeType, language, prompt, mode }) {
  const allowed = (satId) => (
    extensionBus && typeof extensionBus.isSatelliteAllowed === 'function'
      ? extensionBus.isSatelliteAllowed(satId)
      : true
  )
  const targetId = cleanId(engCfg.extensionProviderId || '')
  let candidate = null
  if (targetId) {
    const hit = sttProviders.get(targetId)
    if (!hit) return { ok: false, code: 'EXT_STT_NOT_FOUND', provider: 'extension', error: `未找到扩展语音引擎：${targetId}` }
    if (!allowed(hit.satelliteId)) return { ok: false, code: 'EXT_STT_DISABLED', provider: 'extension', error: `扩展语音引擎「${hit.name}」已被禁用或断开` }
    candidate = hit
  } else {
    const sorted = Array.from(sttProviders.values()).sort((a, b) => a.priority - b.priority)
    candidate = sorted.find(p => allowed(p.satelliteId)) || null
    if (!candidate) {
      return { ok: false, code: 'EXT_STT_UNAVAILABLE', provider: 'extension', error: '当前没有已启用且可用的扩展语音识别插件' }
    }
  }

  const ac = new AbortController()
  const timer = setTimeout(() => { try { ac.abort(new Error('timeout')) } catch {} }, Math.max(3000, engCfg.timeoutMs || 25000))
  if (timer && typeof timer.unref === 'function') timer.unref()
  const t0 = Date.now()
  try {
    const out = await candidate.transcribe({
      buffer: audioBuf,
      audioBase64: audioBase64 || audioBuf.toString('base64'),
      mimeType: mimeType || 'audio/wav',
      language: language || '',
      prompt: prompt || '',
      mode: mode || 'dictation',
    }, ac.signal)
    candidate.lastLatencyMs = Math.max(1, Date.now() - t0)
    if (out && out.ok === false) {
      const msg = redactSecretFromText(out.error || '扩展语音识别失败')
      candidate.lastError = msg
      return { ok: false, code: out.code || 'EXT_STT_ERROR', provider: `extension:${candidate.id}`, error: msg }
    }
    const text = String(typeof out === 'string' ? out : (out && out.text) || '').trim()
    if (!text) return { ok: false, code: 'EMPTY_TRANSCRIPT', provider: `extension:${candidate.id}`, error: '未识别到有效语音内容' }
    if (containsLeakedSecret(text)) {
      return { ok: false, code: 'SECRET_REJECTED', provider: `extension:${candidate.id}`, error: '扩展语音返回值包含敏感凭据，已安全拦截' }
    }
    candidate.lastError = ''
    return { ok: true, text, provider: `extension:${candidate.id}`, providerId: candidate.id, providerKind: candidate.kind }
  } catch (err) {
    const msg = redactSecretFromText(err && err.message ? err.message : err)
    candidate.lastError = msg
    return { ok: false, code: ac.signal.aborted ? 'TIMEOUT' : 'EXT_STT_ERROR', provider: `extension:${candidate.id}`, error: `扩展语音识别异常：${msg}` }
  } finally {
    clearTimeout(timer)
  }
}

/* ------------------------------------------------------------------ Unified V3 Entry & Probe */

function resolveExecutionPlan(sttCfg, { mode = 'dictation', prefer = 'auto' } = {}) {
  const cleanMode = mode === 'wake' ? 'wake' : (mode === 'voice_chat' ? 'voice_chat' : 'dictation')
  const cleanPrefer = prefer === 'local' || prefer === 'cloud' ? prefer : 'auto'

  if (cleanMode === 'wake' && sttCfg.wakeSeparateEngine === true) {
    return {
      routeMode: 'wake',
      engines: [sttCfg.wakeProvider || 'dsh-local'],
      engCfg: {
        provider: sttCfg.wakeProvider || 'dsh-local',
        baseUrl: sttCfg.wakeBaseUrl || '',
        model: sttCfg.wakeModel || sttCfg.model || 'whisper-1',
        apiKey: sttCfg.wakeApiKey || '',
        apiKeyEnv: sttCfg.wakeApiKeyEnv || '',
        timeoutMs: sttCfg.wakeTimeoutMs || 8000,
        localHttpFormat: sttCfg.localHttpFormat || 'multipart',
        localHttpFileField: sttCfg.localHttpFileField || 'file',
        localHttpTextPath: sttCfg.localHttpTextPath || 'text',
        extraHeadersJson: '',
        extensionProviderId: sttCfg.extensionProviderId || '',
      },
    }
  }

  let engines
  if (cleanPrefer === 'local') {
    engines = ['dsh-local']
  } else if (cleanPrefer === 'cloud') {
    const chain = (sttCfg.provider === 'auto' ? sttCfg.fallbackChain : [sttCfg.provider])
      .filter(p => p !== 'dsh-local' && p !== 'browser' && p !== 'auto')
    engines = chain.length ? chain : ['deepseek']
  } else if (sttCfg.provider === 'browser') {
    engines = ['browser']
  } else if (sttCfg.provider && sttCfg.provider !== 'auto') {
    engines = [sttCfg.provider]
  } else {
    engines = Array.isArray(sttCfg.fallbackChain) && sttCfg.fallbackChain.length
      ? sttCfg.fallbackChain.slice()
      : ['dsh-local', 'deepseek']
  }

  return {
    routeMode: 'main',
    engines,
    engCfg: sttCfg,
  }
}

export async function transcribeChiefAudioV3(
  runtime,
  { ttsCfg = null, sttCfg = null, extensionBus = null } = {},
  {
    audioBase64 = '',
    buffer = null,
    mimeType = 'audio/wav',
    mode = 'dictation',
    prefer = 'auto',
    language = '',
    prompt = '',
    fetchImpl = globalThis.fetch,
  } = {},
) {
  let audioBuf = Buffer.isBuffer(buffer)
    ? buffer
    : (buffer instanceof Uint8Array ? Buffer.from(buffer) : null)

  if (!audioBuf && typeof audioBase64 === 'string' && audioBase64.trim()) {
    const rawB64 = audioBase64.trim().replace(/^data:audio\/[^;]+;base64,/i, '')
    try {
      audioBuf = Buffer.from(rawB64, 'base64')
    } catch {
      return { ok: false, code: 'INVALID_AUDIO', error: '录音数据编码无效' }
    }
  }
  if (!audioBuf || audioBuf.length < 46) {
    return { ok: false, code: 'EMPTY_AUDIO', error: '录音时长过短或音频为空' }
  }
  if (audioBuf.length > MAX_STT_AUDIO_BYTES) {
    return { ok: false, code: 'AUDIO_TOO_LARGE', error: '录音音频超过 7 MiB 上限，请分段录制' }
  }

  const normStt = normalizeSttConfig(sttCfg)
  const effectiveLang = (typeof language === 'string' && language.trim()) ? language.trim() : (normStt.language || '')
  const effectivePrompt = (typeof prompt === 'string' && prompt.trim()) ? prompt.trim() : (normStt.prompt || '')
  const plan = resolveExecutionPlan(normStt, { mode, prefer })

  if (plan.engines.length === 1 && plan.engines[0] === 'browser') {
    return { ok: false, code: 'BROWSER_STT_ONLY', useBrowser: true, routeMode: plan.routeMode, error: '当前设置为仅浏览器内置识别' }
  }

  const startedAt = Date.now()
  const attempts = []
  let lastResult = null

  for (const engine of plan.engines) {
    const t0 = Date.now()
    let res
    if (engine === 'dsh-local') {
      res = await runDshLocalStt(runtime, { audioBuf, language: effectiveLang, timeoutMs: plan.engCfg.timeoutMs })
    } else if (engine === 'openai-compatible') {
      res = await runOpenAiCompatibleStt(runtime, plan.engCfg, { audioBuf, mimeType, language: effectiveLang, prompt: effectivePrompt, fetchImpl })
    } else if (engine === 'local-http') {
      res = await runLocalHttpStt(runtime, plan.engCfg, { audioBuf, mimeType, language: effectiveLang, prompt: effectivePrompt, mode, fetchImpl })
    } else if (engine === 'deepseek') {
      const dsKey = plan.engCfg.provider === 'deepseek' ? await resolveEngineApiKey(runtime, plan.engCfg) : ''
      res = await runDeepSeekAsr(runtime, ttsCfg, {
        audioBuf,
        mimeType,
        fetchImpl,
        overrideKey: dsKey,
        overrideBaseUrl: plan.engCfg.provider === 'deepseek' ? (plan.engCfg.baseUrl || '') : '',
        timeoutMs: plan.engCfg.timeoutMs,
      })
    } else if (engine === 'extension') {
      res = await runExtensionStt(extensionBus, plan.engCfg, {
        audioBuf,
        audioBase64,
        mimeType,
        language: effectiveLang,
        prompt: effectivePrompt,
        mode,
      })
    } else {
      continue
    }

    const stepMs = Math.max(1, Date.now() - t0)
    attempts.push({
      provider: res.provider || engine,
      ok: Boolean(res.ok),
      code: res.code || (res.ok ? 'OK' : 'FAILED'),
      latencyMs: stepMs,
      ...(res.error ? { error: res.error } : {}),
    })
    lastResult = res

    if (res.ok) {
      const latencyMs = Math.max(1, Date.now() - startedAt)
      sttRuntimeStats.sttCount += 1
      sttRuntimeStats.lastSttProvider = res.provider || engine
      sttRuntimeStats.lastSttError = ''
      sttRuntimeStats.lastSttLatencyMs = latencyMs
      sttRuntimeStats.lastRouteMode = plan.routeMode
      if (deepseekBridge && deepseekBridge.stats) {
        deepseekBridge.stats.sttCount += 1
        deepseekBridge.stats.lastSttProvider = sttRuntimeStats.lastSttProvider
        deepseekBridge.stats.lastSttError = ''
      }
      return {
        ...res,
        latencyMs,
        routeMode: plan.routeMode,
        attempts,
      }
    }

    // If single explicit engine or local engine returned EMPTY_TRANSCRIPT (silence), return immediately without burning cloud quota
    if (res.code === 'EMPTY_TRANSCRIPT' && (plan.engines.length === 1 || engine === 'dsh-local')) {
      return { ...res, routeMode: plan.routeMode, attempts }
    }
  }

  const finalErr = lastResult || { ok: false, code: 'STT_UNAVAILABLE', error: '没有可用的语音识别引擎' }
  sttRuntimeStats.lastSttProvider = finalErr.provider || ''
  sttRuntimeStats.lastSttError = finalErr.error || ''
  sttRuntimeStats.lastSttErrorAt = Date.now()
  sttRuntimeStats.lastRouteMode = plan.routeMode
  if (deepseekBridge && deepseekBridge.stats) {
    deepseekBridge.stats.lastSttProvider = sttRuntimeStats.lastSttProvider
    deepseekBridge.stats.lastSttError = sttRuntimeStats.lastSttError
  }
  return {
    ...finalErr,
    routeMode: plan.routeMode,
    attempts,
  }
}

export async function probeChiefStt(
  runtime,
  { ttsCfg = null, sttCfg = null, extensionBus = null } = {},
  { target = 'main', fetchImpl = globalThis.fetch } = {},
) {
  const normStt = normalizeSttConfig(sttCfg)
  const isWake = target === 'wake'
  const probeWav = synthesizeProbeSilentWav(450, 16000)

  if (isWake) {
    const prov = normStt.wakeProvider || 'dsh-local'
    if (prov === 'browser') {
      return { ok: true, target: 'wake', provider: 'browser', code: 'BROWSER_READY', latencyMs: 1, error: '' }
    }
    const res = await transcribeChiefAudioV3(
      runtime,
      {
        ttsCfg,
        sttCfg: {
          ...normStt,
          provider: prov,
          baseUrl: normStt.wakeBaseUrl,
          model: normStt.wakeModel || normStt.model,
          apiKey: normStt.wakeApiKey,
          apiKeyEnv: normStt.wakeApiKeyEnv,
          timeoutMs: normStt.wakeTimeoutMs,
          wakeSeparateEngine: false,
        },
        extensionBus,
      },
      { buffer: probeWav, mimeType: 'audio/wav', mode: 'dictation', fetchImpl },
    )
    const connected = Boolean(res.ok || res.code === 'EMPTY_TRANSCRIPT')
    return {
      ok: connected,
      target: 'wake',
      provider: res.provider || prov,
      code: res.code || (connected ? 'OK' : 'FAILED'),
      latencyMs: Number(res.latencyMs) || (res.attempts && res.attempts[0] ? res.attempts[0].latencyMs : 0),
      emptyTranscript: res.code === 'EMPTY_TRANSCRIPT',
      text: res.text || '',
      attempts: res.attempts || [],
      error: connected ? '' : (res.error || '探测失败'),
    }
  }

  if (normStt.provider === 'browser') {
    return { ok: true, target: 'main', provider: 'browser', code: 'BROWSER_READY', latencyMs: 1, error: '' }
  }

  const res = await transcribeChiefAudioV3(
    runtime,
    { ttsCfg, sttCfg: normStt, extensionBus },
    { buffer: probeWav, mimeType: 'audio/wav', mode: 'dictation', fetchImpl },
  )
  const connected = Boolean(res.ok || res.code === 'EMPTY_TRANSCRIPT')
  return {
    ok: connected,
    target: 'main',
    provider: res.provider || normStt.provider,
    code: res.code || (connected ? 'OK' : 'FAILED'),
    latencyMs: Number(res.latencyMs) || (res.attempts && res.attempts[0] ? res.attempts[0].latencyMs : 0),
    emptyTranscript: res.code === 'EMPTY_TRANSCRIPT',
    text: res.text || '',
    attempts: res.attempts || [],
    error: connected ? '' : (res.error || '探测失败'),
  }
}

export function getSttProvidersCatalog(runtime, extensionBus = null) {
  const localStt = probeHostSpeechToText(runtime)
  return {
    builtIn: [
      { id: 'auto', kind: 'meta', label: '自动回落链', ready: true },
      { id: 'dsh-local', kind: 'local', label: 'DSH 本地 SenseVoice', ready: Boolean(localStt.ready), localInfo: localStt },
      { id: 'openai-compatible', kind: 'hybrid', label: 'OpenAI 兼容接口 (/v1/audio/transcriptions)', ready: true },
      { id: 'local-http', kind: 'local', label: '本机自定义 HTTP 适配器', ready: true },
      { id: 'deepseek', kind: 'cloud', label: 'DeepSeek 官方 ASR', ready: true },
      { id: 'extension', kind: 'extension', label: '外部扩展插件 STT', ready: listSttProviders(extensionBus).some(p => p.allowed) },
      { id: 'browser', kind: 'browser', label: '浏览器 Web Speech API', ready: true },
    ],
    extensions: listSttProviders(extensionBus),
    runtime: { ...sttRuntimeStats },
  }
}
