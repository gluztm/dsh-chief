/**
 * chief-tts.js — 助手原生 TTS 语音合成与口语净化引擎
 *
 * 【核心职责】
 *   1. 支持三类发音引擎：
 *      - `deepseek`：对接 DeepSeek 官方原生 `POST /v1/tools/tts`（零配置自动复用 DSH 宿主 `DEEPSEEK_API_KEY`）；
 *      - `openai-compat`：对接标准 `POST /v1/audio/speech`（兼容本地 Kokoro/CosyVoice/Edge-TTS 代理及云端服务）；
 *      - `browser`：返回净化后的口语文本交由前端 Web Speech API 离线朗读。
 *   2. 提供 `scrubSecretsForSpeech` / `prepareSpeechText` 对敏感密钥、Markdown、长路径、代码块与哈希脱敏净化。
 *   3. 提供 `wrapPcm24kMonoToWav` 将 24kHz 16-bit mono PCM 自动封装为通用可播 WAV。
 *
 * 【安全与隔离边界】
 *   - 零外部 npm 依赖，零 `child_process`，绝不改动 `chief.js` 导出或向 `@lead` 注入任何字节；
 *   - 上游 API Key 仅在后端按需解析，绝不下发前端，报错消息彻底剥离密钥字样。
 */

import crypto from 'node:crypto'
import { normalizeTtsConfig, redactTtsConfigForUi, normalizeHttpEndpointUrl, isAllowedCredentialEnvName, emitChiefLifecycleEvent } from '../core/state-schema.js'

const MAX_AUDIO_BYTES = 8 * 1024 * 1024
const MAX_STT_AUDIO_BYTES = 7 * 1024 * 1024
const TTS_AUDIO_CACHE_TTL_MS = 90 * 1000
const TTS_AUDIO_CACHE_MAX_ITEMS = 8
const TTS_AUDIO_CACHE_MAX_BYTES = 8 * 1024 * 1024
const DSH_ACCOUNT_RECORD_KEY = 'deepseek-account-platform/default'

function isLoopbackHost(rawUrl) {
  try {
    const h = String(new URL(String(rawUrl || '')).hostname || '').toLowerCase()
    return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]'
  } catch {
    return false
  }
}

function isOfficialDeepSeekEndpoint(rawUrl) {
  try {
    return new URL(String(rawUrl || '')).origin === 'https://api.deepseek.com'
  } catch {
    return false
  }
}

export const TTS_VOICE_CATALOG = {
  deepseek: [
    { id: 'stella', label: 'Stella · 女声（清晰自然）', en: 'Stella · Female (Clear)' },
    { id: 'tide', label: 'Tide · 男声（沉稳干练）', en: 'Tide · Male (Steady)' },
  ],
  'openai-compat': [
    { id: 'alloy', label: 'Alloy（均衡中性）', en: 'Alloy (Balanced)' },
    { id: 'nova', label: 'Nova（明快亲和）', en: 'Nova (Bright)' },
    { id: 'shimmer', label: 'Shimmer（柔和清透）', en: 'Shimmer (Soft)' },
    { id: 'echo', label: 'Echo（低沉男声）', en: 'Echo (Deep)' },
    { id: 'onyx', label: 'Onyx（厚重沉稳）', en: 'Onyx (Steady)' },
    { id: 'fable', label: 'Fable（叙事娓娓）', en: 'Fable (Narrative)' },
  ],
}

const ttsRuntimeStats = {
  synthesisCount: 0,
  sttCount: 0,
  lastProvider: '',
  lastLatencyMs: 0,
  lastError: '',
  lastErrorAt: 0,
  lastSttProvider: '',
  lastSttError: '',
}

const ttsInFlightMap = new Map()
const ttsAudioCache = new Map()
const ttsFetchIds = new WeakMap()
let ttsFetchSeq = 0

function resolveFetchImplId(fetchImpl) {
  if (typeof fetchImpl !== 'function') return 0
  if (ttsFetchIds.has(fetchImpl)) return ttsFetchIds.get(fetchImpl)
  ttsFetchSeq += 1
  ttsFetchIds.set(fetchImpl, ttsFetchSeq)
  return ttsFetchSeq
}

function buildSpeechSynthKey({
  fetchImpl,
  provider,
  endpoint,
  model,
  voiceId,
  format,
  speed,
  filterMarkdown,
  style,
  text,
  authAttempts,
}) {
  const authFp = Array.isArray(authAttempts)
    ? authAttempts.map(a => {
        const name = (a && a.headerName) || ''
        const sec = (a && a.secret) ? crypto.createHash('sha256').update(String(a.secret)).digest('hex').slice(0, 12) : ''
        return `${name}:${sec}`
      }).join(',')
    : ''
  const rawKey = JSON.stringify([
    resolveFetchImplId(fetchImpl),
    provider || '',
    endpoint || '',
    model || '',
    voiceId || '',
    format || '',
    speed ?? 1,
    Boolean(filterMarkdown),
    style || 'full',
    text || '',
    authFp,
  ])
  return crypto.createHash('sha256').update(rawKey).digest('hex')
}

function pruneTtsAudioCache(nowMs = Date.now()) {
  let totalBytes = 0
  for (const [k, entry] of ttsAudioCache.entries()) {
    if (!entry || nowMs - entry.at > TTS_AUDIO_CACHE_TTL_MS || !entry.result || !entry.result.buffer) {
      ttsAudioCache.delete(k)
      continue
    }
    totalBytes += entry.result.buffer.length
  }
  while (ttsAudioCache.size > TTS_AUDIO_CACHE_MAX_ITEMS || totalBytes > TTS_AUDIO_CACHE_MAX_BYTES) {
    const oldestKey = ttsAudioCache.keys().next().value
    if (oldestKey === undefined) break
    const oldest = ttsAudioCache.get(oldestKey)
    if (oldest && oldest.result && oldest.result.buffer) {
      totalBytes -= oldest.result.buffer.length
    }
    ttsAudioCache.delete(oldestKey)
  }
}

function getCachedTtsAudio(key, nowMs = Date.now()) {
  if (!key || !ttsAudioCache.has(key)) return null
  const entry = ttsAudioCache.get(key)
  if (!entry || nowMs - entry.at > TTS_AUDIO_CACHE_TTL_MS || !entry.result) {
    ttsAudioCache.delete(key)
    return null
  }
  ttsAudioCache.delete(key)
  ttsAudioCache.set(key, entry)
  return { ...entry.result, cached: true }
}

function setCachedTtsAudio(key, result, nowMs = Date.now()) {
  if (!key || !result || !result.ok || result.mode !== 'audio' || !Buffer.isBuffer(result.buffer)) return
  if (result.buffer.length > TTS_AUDIO_CACHE_MAX_BYTES) return
  if (ttsAudioCache.has(key)) ttsAudioCache.delete(key)
  ttsAudioCache.set(key, { at: nowMs, result: { ...result } })
  pruneTtsAudioCache(nowMs)
}

export function scrubSecretsForSpeech(text) {
  let s = String(text == null ? '' : text)
  if (!s) return ''
  s = s.replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g, '「已隐藏敏感信息」')
  s = s.replace(/\bsk-[A-Za-z0-9_-]{12,}\b/g, '「已隐藏敏感信息」')
  s = s.replace(/\bgh[pousr]_[A-Za-z0-9_]{16,}\b/g, '「已隐藏敏感信息」')
  s = s.replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{12,}\b/gi, '「已隐藏敏感信息」')
  s = s.replace(/\b(api[_-]?key|access[_-]?token|auth[_-]?token|secret|password|passwd)\s*[:=]\s*['"]?[A-Za-z0-9._~+/=-]{8,}['"]?/gi, '$1 已隐藏')
  s = s.replace(/(?<![A-Za-z0-9])[0-9a-f]{32,}(?![A-Za-z0-9])/gi, '「长哈希」')
  return s
}

function shortenPathTokenForSpeech(rawPath) {
  const clean = String(rawPath || '').replace(/[`'"]/g, '').trim()
  const segs = clean.split(/[\\/]+/).filter(Boolean)
  const tail = segs.length > 0 ? segs[segs.length - 1] : clean
  return tail || '相关文件'
}

export function prepareSpeechText(rawText, { style = 'full', maxChars = 1800 } = {}) {
  const original = String(rawText == null ? '' : rawText)
  const originalChars = original.length
  const cleanStyle = style === 'brief' ? 'brief' : 'full'
  if (!original.trim()) {
    return { text: '', truncated: false, originalChars }
  }

  let s = scrubSecretsForSpeech(original)
  // Strip model internal control markup & tool call blocks
  s = s.replace(/<\|\s*[\s\S]*?\|>/g, ' ')
  s = s.replace(/<tool_call>[\s\S]*?<\/tool_call>/gi, ' ')
  // Handle fenced code blocks
  s = s.replace(/```[\s\S]*?```/g, cleanStyle === 'brief' ? ' ' : '（此处省略一段代码）')
  // Inline code: keep short readable labels, shorten long paths/commands
  s = s.replace(/`([^`\r\n]{1,180})`/g, (_, inner) => {
    const t = String(inner || '').trim()
    if (!t) return ''
    if (/^(?:[A-Za-z]:[\\/]|\/|\.{1,2}[\\/])/.test(t) || (t.includes('/') && t.length > 24) || (t.includes('\\') && t.length > 24)) {
      return shortenPathTokenForSpeech(t)
    }
    return t.length <= 32 ? t : '相关代码'
  })
  // Markdown links & URLs
  s = s.replace(/!\[([^\]]*)\]\([^)]+\)/g, (_, alt) => (alt ? `图片 ${alt}` : '图片'))
  s = s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
  s = s.replace(/https?:\/\/[^\s)>"']+/gi, '相关链接')
  // Strip bare absolute file paths in prose
  s = s.replace(/(?:[A-Za-z]:[\\/][^\s,，。；;：:"'()[\]<>]+|\/(?:Users|home|var|etc|opt|tmp|mnt|srv|usr|app|workspace)[^\s,，。；;：:"'()[\]<>]+)/g, m => shortenPathTokenForSpeech(m))
  // Strip UUIDs & long hex SHAs
  s = s.replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '该编号')
  // Strip markdown formatting tokens (also catches inline ## headings flattened with newlines)
  s = s.replace(/^\s*\|?[\s:-]+\|[\s|:-]*$/gm, ' ')
  s = s.replace(/(?:^|(?<=\s))#{1,6}\s+/gm, '')
  s = s.replace(/^\s*>\s?/gm, '')
  s = s.replace(/^\s*(?:[-*+•]|\d+\.)\s+/gm, '')
  s = s.replace(/(\*\*|__|\*|~~)/g, '')
  s = s.replace(/【([^】]{1,24})】/g, '$1，')
  s = s.replace(/\s+[·•]\s+/g, '，')
  s = s.replace(/\s+-\s+/g, '，')
  // Turn line breaks into natural pauses
  s = s.replace(/\r?\n+/g, '。')
  s = s.replace(/[。]{2,}/g, '。')
  s = s.replace(/\s+/g, ' ').trim()
  s = s.replace(/^[,，.。;；:：\s]+/, '').trim()

  if (!s) {
    return { text: '', truncated: false, originalChars }
  }

  if (cleanStyle === 'brief') {
    const rawSentences = s
      .split(/(?<=[。！？!?；;])/)
      .map(part => part.replace(/^[,，.。;；:：\s]+/, '').trim())
      .filter(part => part && !/^(?:好的|收到|明白|了解|嗯|ok)[。！!]?$/i.test(part))
    const picked = (rawSentences.length > 0 ? rawSentences : [s]).slice(0, 3).join(' ')
    const briefMax = 240
    if (picked.length > briefMax) {
      return {
        text: picked.slice(0, briefMax - 1).trimEnd() + '。',
        truncated: true,
        originalChars,
      }
    }
    return {
      text: picked,
      truncated: picked.length < s.length,
      originalChars,
    }
  }

  const limit = Math.min(4000, Math.max(120, Math.round(Number(maxChars) || 1800)))
  if (s.length <= limit) {
    return { text: s, truncated: false, originalChars }
  }

  const sliceLimit = Math.max(80, limit - 16)
  const head = s.slice(0, sliceLimit)
  const lastStop = Math.max(
    head.lastIndexOf('。'),
    head.lastIndexOf('！'),
    head.lastIndexOf('？'),
    head.lastIndexOf('；'),
    head.lastIndexOf('.'),
    head.lastIndexOf('，'),
  )
  const cut = lastStop >= Math.floor(sliceLimit * 0.5) ? head.slice(0, lastStop + 1) : head
  return {
    text: `${cut.trimEnd()}……其余细节请查看文字内容。`,
    truncated: true,
    originalChars,
  }
}

export function wrapPcm24kMonoToWav(pcmBuffer, sampleRate = 24000, channels = 1, bitsPerSample = 16) {
  const pcm = Buffer.isBuffer(pcmBuffer) ? pcmBuffer : Buffer.from(pcmBuffer || [])
  const byteRate = Math.round(sampleRate * channels * (bitsPerSample / 8))
  const blockAlign = Math.round(channels * (bitsPerSample / 8))
  const header = Buffer.alloc(44)
  header.write('RIFF', 0, 4, 'ascii')
  header.writeUInt32LE(36 + pcm.length, 4)
  header.write('WAVE', 8, 4, 'ascii')
  header.write('fmt ', 12, 4, 'ascii')
  header.writeUInt32LE(16, 16) // PCM fmt chunk size
  header.writeUInt16LE(1, 20) // PCM linear format
  header.writeUInt16LE(channels, 22)
  header.writeUInt32LE(sampleRate, 24)
  header.writeUInt32LE(byteRate, 28)
  header.writeUInt16LE(blockAlign, 32)
  header.writeUInt16LE(bitsPerSample, 34)
  header.write('data', 36, 4, 'ascii')
  header.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([header, pcm])
}

async function resolveDeepSeekAccountGrant(runtime, endpoint) {
  if (!isOfficialDeepSeekEndpoint(endpoint)) return ''
  try {
    const acct = runtime && typeof runtime.get === 'function' ? runtime.get('deepseekAccount') : null
    if (acct && typeof acct.resolveToken === 'function') {
      const tok = await Promise.resolve(acct.resolveToken(endpoint)).catch(() => '')
      if (typeof tok === 'string' && tok.trim() && !tok.trim().startsWith('dsh_mock_')) {
        return tok.trim()
      }
    }
  } catch {}

  try {
    const credentials = runtime && typeof runtime.get === 'function' ? runtime.get('credentials') : null
    if (credentials && typeof credentials.readRecord === 'function') {
      const rec = await Promise.resolve(credentials.readRecord(DSH_ACCOUNT_RECORD_KEY)).catch(() => null)
      const tok = rec && rec.kind === 'grant' && rec.payload && typeof rec.payload.token === 'string'
        ? rec.payload.token.trim()
        : ''
      const issuer = rec && rec.payload && typeof rec.payload.issuer === 'string'
        ? rec.payload.issuer.trim()
        : ''
      if (tok && !tok.startsWith('dsh_mock_') && (!issuer || !isLoopbackHost(issuer))) {
        return tok
      }
    }
  } catch {}

  return ''
}

async function hasHostDeepSeekAccountGrant(runtime) {
  try {
    const acct = runtime && typeof runtime.get === 'function' ? runtime.get('deepseekAccount') : null
    if (acct && typeof acct.resolveToken === 'function') {
      const tok = await Promise.resolve(acct.resolveToken('https://api.deepseek.com/v1/tools/tts')).catch(() => '')
      if (typeof tok === 'string' && tok.trim() && !tok.trim().startsWith('dsh_mock_')) return true
    }
  } catch {}
  try {
    const credentials = runtime && typeof runtime.get === 'function' ? runtime.get('credentials') : null
    if (credentials && typeof credentials.describeRecord === 'function') {
      const desc = await Promise.resolve(credentials.describeRecord(DSH_ACCOUNT_RECORD_KEY)).catch(() => null)
      if (desc && desc.exists) return true
    }
    if (credentials && typeof credentials.readRecord === 'function') {
      const rec = await Promise.resolve(credentials.readRecord(DSH_ACCOUNT_RECORD_KEY)).catch(() => null)
      if (rec && rec.kind === 'grant' && rec.payload && typeof rec.payload.token === 'string' && rec.payload.token.trim()) {
        return true
      }
    }
  } catch {}
  return false
}

export async function resolveHostDeepSeekTtsContext(runtime) {
  let apiKeyEnv = 'DEEPSEEK_API_KEY'
  let baseUrl = (typeof process.env.DEEPSEEK_BASE_URL === 'string' && process.env.DEEPSEEK_BASE_URL.trim())
    ? process.env.DEEPSEEK_BASE_URL.trim().replace(/\/+$/, '')
    : 'https://api.deepseek.com'
  let configured = false
  let source = ''
  let authMode = 'none'
  let accountSignedIn = false

  try {
    const settings = runtime && typeof runtime.get === 'function' ? runtime.get('settings') : null
    if (settings && typeof settings.describe === 'function') {
      const sections = settings.describe({ redactSecrets: true }) || []
      const dsSec = Array.isArray(sections) ? sections.find(sec => sec && sec.ns === 'llm-deepseek') : null
      const val = dsSec && dsSec.value && typeof dsSec.value === 'object' ? dsSec.value : null
      if (val) {
        if (typeof val.apiKeyEnv === 'string' && val.apiKeyEnv.trim()) {
          apiKeyEnv = val.apiKeyEnv.trim()
        }
        if (typeof val.baseURL === 'string' && val.baseURL.trim() && !process.env.DEEPSEEK_BASE_URL) {
          baseUrl = val.baseURL.trim().replace(/\/+$/, '')
        }
      }
    }
  } catch {}

  accountSignedIn = await hasHostDeepSeekAccountGrant(runtime)
  if (accountSignedIn && isOfficialDeepSeekEndpoint(baseUrl)) {
    configured = true
    source = 'dsh-account'
    authMode = 'dsh-account'
    return { apiKeyEnv, baseUrl, configured, source, authMode, accountSignedIn }
  }

  try {
    const credentials = runtime && typeof runtime.get === 'function' ? runtime.get('credentials') : null
    if (credentials && typeof credentials.describe === 'function') {
      const info = await Promise.resolve(credentials.describe(apiKeyEnv)).catch(() => null)
      if (info && typeof info.configured === 'boolean') {
        configured = info.configured
        if (configured) {
          source = info.source ? String(info.source) : 'credentials'
          authMode = 'api-key'
        }
      }
    }
  } catch {}

  if (!configured && typeof process.env[apiKeyEnv] === 'string' && process.env[apiKeyEnv].trim()) {
    configured = true
    source = 'env'
    authMode = 'api-key'
  }

  return { apiKeyEnv, baseUrl, configured, source, authMode, accountSignedIn }
}

async function resolveCredentialByRef(runtime, ref) {
  const cleanRef = String(ref || '').trim()
  if (!cleanRef) return ''
  try {
    const credentials = runtime && typeof runtime.get === 'function' ? runtime.get('credentials') : null
    if (credentials && typeof credentials.resolve === 'function') {
      const hit = await Promise.resolve(credentials.resolve(cleanRef)).catch(() => null)
      const val = typeof hit === 'string'
        ? hit
        : (hit && typeof hit.value === 'string' ? hit.value : '')
      if (val && val.trim()) return val.trim()
    }
  } catch {}
  if (typeof process.env[cleanRef] === 'string' && process.env[cleanRef].trim()) {
    return process.env[cleanRef].trim()
  }
  return ''
}

function isTrustedDeepSeekHostEndpoint(endpoint, hostBaseUrl = '') {
  if (!endpoint) return false
  if (isOfficialDeepSeekEndpoint(endpoint)) return true
  if (hostBaseUrl) {
    try {
      return new URL(String(endpoint)).origin === new URL(String(hostBaseUrl)).origin
    } catch {}
  }
  return false
}

async function resolveDeepSeekAuthCandidates(runtime, ttsCfg, hostCtx, endpoint) {
  const direct = ttsCfg && typeof ttsCfg.apiKey === 'string' ? ttsCfg.apiKey.trim() : ''
  if (direct) {
    return [{ headerName: 'authorization', headerValue: `Bearer ${direct}`, secret: direct, authMode: 'manual-key' }]
  }
  const list = []
  const seen = new Set()
  const pushUnique = (cand) => {
    if (!cand || !cand.headerName || !cand.headerValue) return
    const key = `${cand.headerName}:${cand.headerValue}`
    if (seen.has(key)) return
    seen.add(key)
    list.push(cand)
  }
  if (ttsCfg && ttsCfg.apiKeyEnv && isAllowedCredentialEnvName(ttsCfg.apiKeyEnv)) {
    const byCfg = await resolveCredentialByRef(runtime, ttsCfg.apiKeyEnv)
    if (byCfg) {
      pushUnique({ headerName: 'authorization', headerValue: `Bearer ${byCfg}`, secret: byCfg, authMode: 'api-key' })
    }
  }
  const grantTok = await resolveDeepSeekAccountGrant(runtime, endpoint)
  if (grantTok) {
    pushUnique({ headerName: 'x-dsh-auth-token', headerValue: grantTok, secret: grantTok, authMode: 'dsh-account' })
  }
  if (hostCtx && hostCtx.apiKeyEnv && isTrustedDeepSeekHostEndpoint(endpoint, hostCtx.baseUrl)) {
    const byHost = await resolveCredentialByRef(runtime, hostCtx.apiKeyEnv)
    if (byHost) {
      pushUnique({ headerName: 'authorization', headerValue: `Bearer ${byHost}`, secret: byHost, authMode: 'api-key' })
    }
  }
  return list
}

async function resolveDeepSeekAuthHeader(runtime, ttsCfg, hostCtx, endpoint) {
  const list = await resolveDeepSeekAuthCandidates(runtime, ttsCfg, hostCtx, endpoint)
  return list[0] || null
}

async function resolveTtsApiKey(runtime, ttsCfg, hostCtx, endpoint = '') {
  if (ttsCfg.apiKey && ttsCfg.apiKey.trim()) {
    return ttsCfg.apiKey.trim()
  }
  if (ttsCfg.apiKeyEnv && isAllowedCredentialEnvName(ttsCfg.apiKeyEnv)) {
    const byCfgEnv = await resolveCredentialByRef(runtime, ttsCfg.apiKeyEnv)
    if (byCfgEnv) return byCfgEnv
  }
  if (ttsCfg.provider === 'deepseek' && hostCtx && hostCtx.apiKeyEnv && isTrustedDeepSeekHostEndpoint(endpoint, hostCtx.baseUrl)) {
    const byHost = await resolveCredentialByRef(runtime, hostCtx.apiKeyEnv)
    if (byHost) return byHost
  }
  return ''
}

function redactKeyFromErrorText(rawMsg, secretKey = '') {
  let msg = scrubSecretsForSpeech(String(rawMsg || ''))
  if (secretKey && secretKey.length >= 6) {
    msg = msg.split(secretKey).join('***')
  }
  return msg.replace(/\s+/g, ' ').trim().slice(0, 220)
}

function safeEndpointLabel(rawUrl) {
  try {
    const u = new URL(String(rawUrl || ''))
    return `${u.origin}${u.pathname}`
  } catch {
    return ''
  }
}

function extractNetworkErrorMeta(err) {
  const cause = err && typeof err === 'object' ? err.cause : null
  const firstAgg = cause && Array.isArray(cause.errors) ? cause.errors[0] : null
  const code = String(
    (err && err.code)
      || (cause && cause.code)
      || (firstAgg && firstAgg.code)
      || '',
  ).trim().toUpperCase()
  const innerMsg = String(
    (firstAgg && firstAgg.message)
      || (cause && cause.message)
      || (err && err.message)
      || err
      || '',
  ).trim()
  return { code, innerMsg }
}

const NETWORK_ERR_HINTS = {
  ECONNREFUSED: '目标地址拒绝连接（本地服务未启动或端口未监听）',
  ECONNRESET: '连接被远端或代理重置',
  UND_ERR_SOCKET: '连接被远端或代理重置',
  EPIPE: '连接被远端或代理重置',
  ENOTFOUND: '域名解析失败',
  ETIMEDOUT: '网络连接超时',
  UND_ERR_CONNECT_TIMEOUT: '网络连接超时',
}

function formatNetworkErrorDetail(err, secretKey = '') {
  const { code, innerMsg } = extractNetworkErrorMeta(err)
  const hint = NETWORK_ERR_HINTS[code] || ''
  if (hint) {
    return redactKeyFromErrorText(`${hint}（${code}）`, secretKey)
  }
  const cleanMsg = redactKeyFromErrorText(innerMsg, secretKey)
  if (code && cleanMsg && !cleanMsg.includes(code)) {
    return redactKeyFromErrorText(`${code}: ${cleanMsg}`, secretKey)
  }
  return cleanMsg || code || '网络请求异常'
}

function isTransientResetError(err) {
  const { code, innerMsg } = extractNetworkErrorMeta(err)
  return /^(?:ECONNRESET|UND_ERR_SOCKET|EPIPE)$/i.test(code)
    || /\b(?:ECONNRESET|UND_ERR_SOCKET|EPIPE)\b|other side closed/i.test(innerMsg)
}

function buildDeepSeekTtsEndpoint(rawBase) {
  const clean = String(rawBase || 'https://api.deepseek.com').trim().replace(/\/+$/, '')
  if (/\/tools\/tts$/i.test(clean)) return clean
  if (/\/v1$/i.test(clean)) return `${clean}/tools/tts`
  return `${clean}/v1/tools/tts`
}

function buildDeepSeekAsrEndpoint(rawBase) {
  const clean = String(rawBase || 'https://api.deepseek.com').trim().replace(/\/+$/, '')
  if (/\/tools\/asr$/i.test(clean)) return clean
  if (/\/v1$/i.test(clean)) return `${clean}/tools/asr`
  return `${clean}/v1/tools/asr`
}

function buildOpenAiSpeechEndpoint(rawBase) {
  const clean = String(rawBase || '').trim().replace(/\/+$/, '')
  if (!clean) return ''
  if (/\/audio\/speech$/i.test(clean)) return clean
  if (/\/v1$/i.test(clean)) return `${clean}/audio/speech`
  return `${clean}/v1/audio/speech`
}

function mimeForOpenAiFormat(fmt, headerType = '') {
  const ct = String(headerType || '').split(';')[0].trim().toLowerCase()
  if (ct.startsWith('audio/')) return ct
  if (fmt === 'wav') return 'audio/wav'
  if (fmt === 'opus') return 'audio/ogg'
  return 'audio/mpeg'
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

export async function getChiefTtsStatus(runtime, rawTtsCfg = null) {
  const hostDeepSeek = await resolveHostDeepSeekTtsContext(runtime)
  const localStt = probeHostSpeechToText(runtime)
  const sttReady = Boolean(localStt.ready || hostDeepSeek.configured)
  return {
    ok: true,
    tts: redactTtsConfigForUi(rawTtsCfg),
    hostDeepSeek,
    stt: {
      local: localStt,
      deepseekAsr: Boolean(hostDeepSeek.configured),
      ready: sttReady,
    },
    runtime: { ...ttsRuntimeStats },
    voices: TTS_VOICE_CATALOG,
  }
}

export async function synthesizeChiefSpeech(
  runtime,
  rawTtsCfg = null,
  {
    text = '',
    style,
    voiceId,
    speed,
    format,
    maxChars,
    fetchImpl = globalThis.fetch,
    signal = null,
    useCache = true,
  } = {},
) {
  if (signal && signal.aborted) {
    return {
      ok: false,
      code: 'ABORTED',
      cancelled: true,
      error: '语音合成已取消',
      canFallbackBrowser: false,
    }
  }
  const cfg = normalizeTtsConfig(rawTtsCfg)
  const effectiveStyle = style === 'brief' || style === 'full' ? style : cfg.speechStyle
  const effectiveVoice = (typeof voiceId === 'string' && voiceId.trim()) ? voiceId.trim().slice(0, 120) : cfg.voiceId
  const effectiveSpeed = Number.isFinite(Number(speed))
    ? Number(Math.min(1.5, Math.max(0.75, Number(speed))).toFixed(2))
    : cfg.speed
  const prepared = prepareSpeechText(text, { style: effectiveStyle, maxChars })
  if (!prepared.text) {
    return {
      ok: false,
      code: 'EMPTY_TEXT',
      error: '没有可用于语音朗读的正文内容',
      canFallbackBrowser: false,
    }
  }

  if (cfg.provider === 'browser') {
    emitChiefLifecycleEvent('chief:voice-state', {
      state: 'speaking',
      provider: 'browser',
      voiceId: cfg.browserVoice || 'system',
    })
    emitChiefLifecycleEvent('chief:speak', {
      source: 'tts',
      mode: 'browser',
      provider: 'browser',
      text: prepared.text,
    })
    emitChiefLifecycleEvent('chief:voice-state', {
      state: 'idle',
      provider: 'browser',
      voiceId: cfg.browserVoice || 'system',
    })
    return {
      ok: true,
      mode: 'browser',
      provider: 'browser',
      voiceId: cfg.browserVoice || 'system',
      textUsed: prepared.text,
      truncated: prepared.truncated,
      chars: prepared.text.length,
    }
  }

  if (typeof fetchImpl !== 'function') {
    return {
      ok: false,
      code: 'FETCH_UNAVAILABLE',
      error: '当前运行环境不支持 HTTP 语音请求',
      canFallbackBrowser: true,
    }
  }

  const hostCtx = await resolveHostDeepSeekTtsContext(runtime)
  let apiKey = ''
  let endpoint = ''
  const reqHeaders = { 'content-type': 'application/json' }
  let reqBody = null
  let effectiveFormat = cfg.format
  let authAttempts = [{ headerName: '', headerValue: '', secret: '' }]

  if (cfg.provider === 'deepseek') {
    const rawFmt = typeof format === 'string' && format.trim() ? format.trim().toLowerCase() : cfg.format
    effectiveFormat = rawFmt === 'pcm' ? 'pcm' : 'wav'
    endpoint = normalizeHttpEndpointUrl(buildDeepSeekTtsEndpoint(cfg.baseUrl || hostCtx.baseUrl || 'https://api.deepseek.com'))
    if (!endpoint) {
      return {
        ok: false,
        code: 'UNSAFE_ENDPOINT',
        error: 'TTS Endpoint 地址不合法或命中受保护元地址，已拦截请求',
        canFallbackBrowser: true,
      }
    }
    const dsCandidates = await resolveDeepSeekAuthCandidates(runtime, cfg, hostCtx, endpoint)
    if (!dsCandidates.length) {
      return {
        ok: false,
        code: 'MISSING_API_KEY',
        error: `未检测到 DeepSeek 凭据：请先在 DSH 登录官方账号、配置 ${hostCtx.apiKeyEnv || 'DEEPSEEK_API_KEY'}、填写专属密钥，或切换为「本机系统语音」。`,
        canFallbackBrowser: true,
      }
    }
    authAttempts = dsCandidates
    reqBody = {
      text: prepared.text,
      voice_id: effectiveVoice || 'stella',
      format: effectiveFormat,
      filter_markdown: cfg.filterMarkdown !== false,
    }
  } else {
    endpoint = normalizeHttpEndpointUrl(buildOpenAiSpeechEndpoint(cfg.baseUrl))
    apiKey = await resolveTtsApiKey(runtime, cfg, hostCtx, endpoint)
    if (!endpoint) {
      return {
        ok: false,
        code: 'MISSING_BASE_URL',
        error: 'OpenAI 兼容 TTS 尚未填写 Base URL（如 http://127.0.0.1:8880/v1）',
        canFallbackBrowser: true,
      }
    }
    const rawFmt = typeof format === 'string' && format.trim() ? format.trim().toLowerCase() : cfg.format
    effectiveFormat = ['mp3', 'wav', 'opus'].includes(rawFmt) ? rawFmt : 'mp3'
    authAttempts = [
      apiKey
        ? { headerName: 'authorization', headerValue: `Bearer ${apiKey}`, secret: apiKey }
        : { headerName: '', headerValue: '', secret: '' },
    ]
    reqBody = {
      model: cfg.model || 'tts-1',
      input: prepared.text,
      voice: effectiveVoice || 'alloy',
      response_format: effectiveFormat,
      speed: effectiveSpeed,
    }
  }

  const synthKey = buildSpeechSynthKey({
    fetchImpl,
    provider: cfg.provider,
    endpoint,
    model: cfg.model,
    voiceId: (reqBody && (reqBody.voice_id || reqBody.voice)) || effectiveVoice,
    format: effectiveFormat,
    speed: effectiveSpeed,
    filterMarkdown: cfg.filterMarkdown !== false,
    style: effectiveStyle,
    text: prepared.text,
    authAttempts,
  })

  if (useCache !== false) {
    const cachedHit = getCachedTtsAudio(synthKey)
    if (cachedHit) {
      return cachedHit
    }
  }

  let inFlight = ttsInFlightMap.get(synthKey)
  const joinedExisting = Boolean(inFlight)
  if (!inFlight) {
    const startedAt = Date.now()
    const upstreamAc = new AbortController()
    const entry = {
      startedAt,
      maxTimeoutMs: cfg.timeoutMs,
      timedOut: false,
      waiters: 0,
      upstreamAc,
      timeoutTimer: null,
      promise: null,
    }
    const scheduleTimeout = (ms) => {
      if (entry.timeoutTimer) {
        clearTimeout(entry.timeoutTimer)
        entry.timeoutTimer = null
      }
      entry.timeoutTimer = setTimeout(() => {
        entry.timedOut = true
        try { upstreamAc.abort(new Error('timeout')) } catch {}
      }, Math.max(50, ms))
      if (entry.timeoutTimer && typeof entry.timeoutTimer.unref === 'function') {
        entry.timeoutTimer.unref()
      }
    }
    entry.scheduleTimeout = scheduleTimeout
    scheduleTimeout(cfg.timeoutMs)

    entry.promise = (async () => {
      try {
        let resp = null
        for (let i = 0; i < authAttempts.length; i += 1) {
          const cand = authAttempts[i]
          apiKey = cand.secret || ''
          const attemptHeaders = { ...reqHeaders }
          if (cand.headerName && cand.headerValue) {
            attemptHeaders[cand.headerName] = cand.headerValue
          }
          for (let attempt = 0; attempt < 2; attempt += 1) {
            try {
              resp = await fetchImpl(endpoint, {
                method: 'POST',
                headers: attemptHeaders,
                body: JSON.stringify(reqBody),
                signal: upstreamAc.signal,
              })
              break
            } catch (fetchErr) {
              const canRetry = attempt === 0
                && isTransientResetError(fetchErr)
                && !upstreamAc.signal.aborted
                && (Date.now() - startedAt) < Math.max(2000, entry.maxTimeoutMs - 3000)
              if (!canRetry) throw fetchErr
              await new Promise(r => setTimeout(r, 180))
            }
          }
          const st = resp ? resp.status : 0
          if ((st === 401 || st === 403) && i + 1 < authAttempts.length) {
            continue
          }
          break
        }
        if (!resp || !resp.ok) {
          const status = resp ? resp.status : 0
          let rawErr = ''
          try { rawErr = resp ? await resp.text() : '' } catch {}
          const cleanErr = redactKeyFromErrorText(rawErr, apiKey)
          const errMsg = status === 401 || status === 403
            ? `语音接口鉴权失败（HTTP ${status}），请检查 DSH 登录态或 API Key 是否有效。`
            : `语音接口返回异常（HTTP ${status || 'network'}）${cleanErr ? `：${cleanErr}` : ''}`
          ttsRuntimeStats.lastProvider = cfg.provider
          ttsRuntimeStats.lastError = errMsg
          ttsRuntimeStats.lastErrorAt = Date.now()
          return {
            ok: false,
            code: 'UPSTREAM_ERROR',
            status,
            error: errMsg,
            canFallbackBrowser: true,
          }
        }

        const ab = await resp.arrayBuffer()
        let audioBuf = Buffer.from(ab)
        if (!audioBuf.length) {
          return {
            ok: false,
            code: 'EMPTY_AUDIO',
            error: '语音接口返回了空音频',
            canFallbackBrowser: true,
          }
        }
        if (audioBuf.length > MAX_AUDIO_BYTES) {
          return {
            ok: false,
            code: 'AUDIO_TOO_LARGE',
            error: '语音音频体积超过 8 MiB 限制',
            canFallbackBrowser: true,
          }
        }

        const respType = resp.headers && typeof resp.headers.get === 'function'
          ? String(resp.headers.get('content-type') || '')
          : ''
        let mimeType = cfg.provider === 'deepseek'
          ? 'audio/wav'
          : mimeForOpenAiFormat(effectiveFormat, respType)

        if (cfg.provider === 'deepseek') {
          const isRiff = audioBuf.length >= 4 && audioBuf.slice(0, 4).toString('ascii') === 'RIFF'
          if (!isRiff && (effectiveFormat === 'pcm' || /pcm/i.test(respType))) {
            audioBuf = wrapPcm24kMonoToWav(audioBuf, 24000, 1, 16)
          }
          mimeType = 'audio/wav'
        }

        const latencyMs = Math.max(1, Date.now() - startedAt)
        ttsRuntimeStats.synthesisCount += 1
        ttsRuntimeStats.lastProvider = cfg.provider
        ttsRuntimeStats.lastLatencyMs = latencyMs
        ttsRuntimeStats.lastError = ''
        ttsRuntimeStats.lastErrorAt = 0

        const okResult = {
          ok: true,
          mode: 'audio',
          provider: cfg.provider,
          voiceId: reqBody.voice_id || reqBody.voice || effectiveVoice,
          format: effectiveFormat,
          mimeType,
          buffer: audioBuf,
          bytes: audioBuf.length,
          chars: prepared.text.length,
          truncated: prepared.truncated,
          textUsed: prepared.text,
          latencyMs,
        }
        if (useCache !== false) {
          setCachedTtsAudio(synthKey, okResult)
        }
        return okResult
      } catch (err) {
        const abortReasonMsg = String(
          (upstreamAc.signal && upstreamAc.signal.reason && upstreamAc.signal.reason.message)
            || upstreamAc.signal?.reason
            || '',
        )
        if (upstreamAc.signal.aborted && !entry.timedOut && abortReasonMsg === 'client-aborted') {
          return {
            ok: false,
            code: 'ABORTED',
            cancelled: true,
            error: '语音合成已取消',
            canFallbackBrowser: false,
          }
        }
        const isTimeout = Boolean(entry.timedOut || upstreamAc.signal.aborted) || /abort|timeout/i.test(String(err && err.message || err))
        const epLabel = safeEndpointLabel(endpoint)
        const detail = formatNetworkErrorDetail(err, apiKey)
        const errMsg = isTimeout
          ? `语音合成超时（超过 ${Math.round(entry.maxTimeoutMs / 1000)} 秒）`
          : (epLabel ? `语音合成请求失败（${epLabel}）：${detail}` : `语音合成请求失败：${detail}`)
        ttsRuntimeStats.lastProvider = cfg.provider
        ttsRuntimeStats.lastError = errMsg
        ttsRuntimeStats.lastErrorAt = Date.now()
        return {
          ok: false,
          code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
          error: errMsg,
          canFallbackBrowser: true,
        }
      } finally {
        if (entry.timeoutTimer) {
          clearTimeout(entry.timeoutTimer)
          entry.timeoutTimer = null
        }
        if (ttsInFlightMap.get(synthKey) === entry) {
          ttsInFlightMap.delete(synthKey)
        }
      }
    })()

    ttsInFlightMap.set(synthKey, entry)
    inFlight = entry
  } else if (cfg.timeoutMs > inFlight.maxTimeoutMs && typeof inFlight.scheduleTimeout === 'function') {
    inFlight.maxTimeoutMs = cfg.timeoutMs
    const remaining = (inFlight.startedAt + inFlight.maxTimeoutMs) - Date.now()
    inFlight.scheduleTimeout(remaining)
  }

  inFlight.waiters += 1
  if (!signal) {
    try {
      emitChiefLifecycleEvent('chief:voice-state', {
        state: 'speaking',
        provider: cfg.provider,
        voiceId: cfg.voiceId || '',
      })
      const out = await inFlight.promise
      if (out && out.ok) {
        emitChiefLifecycleEvent('chief:speak', {
          source: 'tts',
          mode: out.mode || 'audio',
          provider: out.provider || cfg.provider,
          text: out.textUsed || prepared.text,
        })
        emitChiefLifecycleEvent('chief:voice-state', {
          state: 'idle',
          provider: out.provider || cfg.provider,
          voiceId: out.voiceId || cfg.voiceId || '',
        })
      } else {
        emitChiefLifecycleEvent('chief:voice-state', {
          state: 'error',
          provider: cfg.provider,
        })
      }
      return joinedExisting && out && typeof out === 'object' ? { ...out } : out
    } finally {
      inFlight.waiters = Math.max(0, inFlight.waiters - 1)
    }
  }

  emitChiefLifecycleEvent('chief:voice-state', {
    state: 'speaking',
    provider: cfg.provider,
    voiceId: cfg.voiceId || '',
  })
  return await new Promise((resolve) => {
    let settled = false
    const onCallerAbort = () => {
      if (settled) return
      settled = true
      try { signal.removeEventListener('abort', onCallerAbort) } catch {}
      inFlight.waiters = Math.max(0, inFlight.waiters - 1)
      if (inFlight.waiters === 0) {
        try { inFlight.upstreamAc.abort(new Error('client-aborted')) } catch {}
      }
      emitChiefLifecycleEvent('chief:voice-state', {
        state: 'idle',
        provider: cfg.provider,
      })
      resolve({
        ok: false,
        code: 'ABORTED',
        cancelled: true,
        error: '语音合成已取消',
        canFallbackBrowser: false,
      })
    }
    if (signal.aborted) {
      onCallerAbort()
      return
    }
    signal.addEventListener('abort', onCallerAbort, { once: true })
    Promise.resolve(inFlight.promise).then(
      (out) => {
        if (settled) return
        settled = true
        try { signal.removeEventListener('abort', onCallerAbort) } catch {}
        inFlight.waiters = Math.max(0, inFlight.waiters - 1)
        if (out && out.ok) {
          emitChiefLifecycleEvent('chief:speak', {
            source: 'tts',
            mode: out.mode || 'audio',
            provider: out.provider || cfg.provider,
            text: out.textUsed || prepared.text,
          })
          emitChiefLifecycleEvent('chief:voice-state', {
            state: 'idle',
            provider: out.provider || cfg.provider,
          })
        } else {
          emitChiefLifecycleEvent('chief:voice-state', {
            state: 'error',
            provider: cfg.provider,
          })
        }
        resolve(joinedExisting && out && typeof out === 'object' ? { ...out } : out)
      },
      (err) => {
        if (settled) return
        settled = true
        try { signal.removeEventListener('abort', onCallerAbort) } catch {}
        inFlight.waiters = Math.max(0, inFlight.waiters - 1)
        emitChiefLifecycleEvent('chief:voice-state', {
          state: 'error',
          provider: cfg.provider,
        })
        resolve({
          ok: false,
          code: 'NETWORK_ERROR',
          error: redactKeyFromErrorText(err && err.message ? err.message : err, apiKey),
          canFallbackBrowser: true,
        })
      },
    )
  })
}

export async function probeChiefTts(
  runtime,
  rawTtsCfg = null,
  { sampleText = '', fetchImpl = globalThis.fetch } = {},
) {
  const sample = String(sampleText || '').trim() || '你好，助手语音播报已就绪。'
  const out = await synthesizeChiefSpeech(runtime, rawTtsCfg, {
    text: sample,
    style: 'full',
    fetchImpl,
  })
  if (!out || !out.ok) return out
  if (out.mode === 'browser') {
    return out
  }
  return {
    ok: true,
    mode: 'audio',
    provider: out.provider,
    voiceId: out.voiceId,
    format: out.format,
    mimeType: out.mimeType,
    bytes: out.bytes,
    chars: out.chars,
    truncated: out.truncated,
    textUsed: out.textUsed,
    latencyMs: out.latencyMs,
    audioBase64: out.buffer.toString('base64'),
  }
}

export async function transcribeChiefAudio(
  runtime,
  rawTtsCfg = null,
  {
    audioBase64 = '',
    buffer = null,
    mimeType = 'audio/wav',
    prefer = 'auto',
    language = '',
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

  const startedAt = Date.now()
  const cleanPrefer = prefer === 'local' || prefer === 'cloud' ? prefer : 'auto'
  const cleanLang = typeof language === 'string' ? language.trim() : ''
  const localInfo = probeHostSpeechToText(runtime)

  if (cleanPrefer !== 'cloud' && localInfo.ready) {
    const speech = runtime && typeof runtime.get === 'function' ? runtime.get('speechToText') : null
    if (speech && typeof speech.resolve === 'function' && typeof speech.transcribe === 'function') {
      const ac = new AbortController()
      const timer = setTimeout(() => {
        try { ac.abort(new Error('timeout')) } catch {}
      }, 25000)
      if (timer && typeof timer.unref === 'function') timer.unref()
      try {
        const audioBytes = new Uint8Array(audioBuf)
        const langSupported = Boolean(
          cleanLang
          && (!Array.isArray(localInfo.languages) || localInfo.languages.length === 0 || localInfo.languages.includes(cleanLang)),
        )
        let spec
        if (langSupported) {
          try {
            spec = speech.resolve({ audio: audioBytes, language: cleanLang })
          } catch {
            spec = speech.resolve({ audio: audioBytes })
          }
        } else {
          spec = speech.resolve({ audio: audioBytes })
        }
        const res = await speech.transcribe(spec, ac.signal)
        const text = String((res && res.text) || '').trim()
        if (text) {
          const latencyMs = Math.max(1, Date.now() - startedAt)
          ttsRuntimeStats.sttCount += 1
          ttsRuntimeStats.lastSttProvider = 'dsh-local'
          ttsRuntimeStats.lastSttError = ''
          return {
            ok: true,
            text,
            provider: 'dsh-local',
            providerId: localInfo.providerId || 'sensevoice',
            latencyMs,
          }
        }
        return { ok: false, code: 'EMPTY_TRANSCRIPT', error: '未识别到有效语音内容' }
      } catch (err) {
        const msg = redactKeyFromErrorText(err && err.message ? err.message : err)
        ttsRuntimeStats.lastSttError = msg
        if (cleanPrefer === 'local') {
          return { ok: false, code: 'LOCAL_STT_ERROR', error: `本地语音识别失败：${msg}` }
        }
      } finally {
        clearTimeout(timer)
      }
    }
  }

  if (cleanPrefer === 'local') {
    return {
      ok: false,
      code: 'LOCAL_STT_UNAVAILABLE',
      error: localInfo.available ? '本地 SenseVoice 语音识别模型尚未就绪' : 'DSH 本地语音识别服务不可用',
    }
  }

  const cfg = normalizeTtsConfig(rawTtsCfg)
  const hostCtx = await resolveHostDeepSeekTtsContext(runtime)
  const isDeepSeekTtsCfg = cfg.provider === 'deepseek'
  const asrBaseUrl = (isDeepSeekTtsCfg && cfg.baseUrl)
    ? cfg.baseUrl
    : (hostCtx.baseUrl || 'https://api.deepseek.com')
  const endpoint = buildDeepSeekAsrEndpoint(asrBaseUrl)
  const dsCandidates = await resolveDeepSeekAuthCandidates(runtime, isDeepSeekTtsCfg ? cfg : null, hostCtx, endpoint)
  if (!dsCandidates.length) {
    return {
      ok: false,
      code: 'MISSING_STT_CREDENTIAL',
      error: '本地离线语音模型未就绪，且未检测到 DeepSeek 官方登录态或 API Key。',
    }
  }
  if (typeof fetchImpl !== 'function' || typeof FormData !== 'function' || typeof Blob !== 'function') {
    return { ok: false, code: 'FETCH_UNAVAILABLE', error: '当前运行环境不支持云端 ASR 请求' }
  }

  const ac = new AbortController()
  const timer = setTimeout(() => {
    try { ac.abort(new Error('timeout')) } catch {}
  }, Math.max(cfg.timeoutMs || 15000, 20000))
  if (timer && typeof timer.unref === 'function') timer.unref()

  let lastSecret = dsCandidates[0].secret || ''
  let usedAuthMode = dsCandidates[0].authMode || 'dsh-account'
  try {
    const cleanMime = String(mimeType || 'audio/wav').split(';')[0].trim() || 'audio/wav'
    let resp = null
    for (let i = 0; i < dsCandidates.length; i += 1) {
      const cand = dsCandidates[i]
      lastSecret = cand.secret || ''
      usedAuthMode = cand.authMode || ''
      const form = new FormData()
      form.append('file', new Blob([audioBuf], { type: cleanMime }), 'speech.wav')
      resp = await fetchImpl(endpoint, {
        method: 'POST',
        headers: { [cand.headerName]: cand.headerValue },
        body: form,
        signal: ac.signal,
      })
      const st = resp ? resp.status : 0
      if ((st === 401 || st === 403) && i + 1 < dsCandidates.length) {
        continue
      }
      break
    }
    if (!resp || !resp.ok) {
      const status = resp ? resp.status : 0
      let rawErr = ''
      try { rawErr = resp ? await resp.text() : '' } catch {}
      const cleanErr = redactKeyFromErrorText(rawErr, lastSecret)
      const errMsg = status === 401 || status === 403
        ? `语音识别鉴权失败（HTTP ${status}），请检查 DSH 登录状态或 API Key。`
        : `语音识别接口异常（HTTP ${status || 'network'}）${cleanErr ? `：${cleanErr}` : ''}`
      ttsRuntimeStats.lastSttProvider = 'deepseek-asr'
      ttsRuntimeStats.lastSttError = errMsg
      return { ok: false, code: 'UPSTREAM_ERROR', status, error: errMsg }
    }
    const payload = await resp.json().catch(() => null)
    const text = String((payload && payload.text) || '').trim()
    if (!text) {
      return { ok: false, code: 'EMPTY_TRANSCRIPT', error: '未识别出清晰的语音内容，请再说一次' }
    }
    const latencyMs = Math.max(1, Date.now() - startedAt)
    ttsRuntimeStats.sttCount += 1
    ttsRuntimeStats.lastSttProvider = 'deepseek-asr'
    ttsRuntimeStats.lastSttError = ''
    return {
      ok: true,
      text,
      provider: 'deepseek-asr',
      authMode: usedAuthMode,
      latencyMs,
    }
  } catch (err) {
    const isTimeout = Boolean(ac.signal.aborted) || /abort|timeout/i.test(String(err && err.message || err))
    const epLabel = safeEndpointLabel(endpoint)
    const detail = formatNetworkErrorDetail(err, lastSecret)
    const errMsg = isTimeout
      ? '语音识别请求超时'
      : (epLabel ? `语音识别请求失败（${epLabel}）：${detail}` : `语音识别请求失败：${detail}`)
    ttsRuntimeStats.lastSttProvider = 'deepseek-asr'
    ttsRuntimeStats.lastSttError = errMsg
    return { ok: false, code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR', error: errMsg }
  } finally {
    clearTimeout(timer)
  }
}
