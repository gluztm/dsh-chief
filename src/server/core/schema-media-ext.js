/**
 * External memory, TTS, pager, scenario preset, and UI skin schema normalizers.
 */
import fs from 'node:fs'
import path from 'node:path'

export const DEFAULT_MANAGED_BUDGET_MAX_CALLS = 0

export const DEFAULT_MANAGED_BUDGET_MAX_TOKENS = 0


export const DEFAULT_EXTERNAL_MEMORY_CONFIG = {
  enabled: true,
  memorySlot: {
    enabled: true,
    kind: 'builtin-md',
    label: '自带记事本',
    endpoint: '',
    vaultPath: '',
    cordisProviderId: '',
    authEnvVar: '',
    authToken: '',
    searchTool: '',
    writeTool: '',
    retractTool: '',
    autoSyncChat: true,
    syncPreCompress: true,
    syncLeadSummary: false,
    decayHalfLifeDays: 21,
    timeoutMs: 1800,
    charBudget: 1600,
    topK: 5,
  },
  moodSlot: {
    enabled: false,
    kind: 'none',
    label: '',
    endpoint: '',
    cordisProviderId: '',
    authEnvVar: '',
    authToken: '',
    workModeAutoMute: true,
    emotionSplitView: false,
    timeoutMs: 1500,
    charBudget: 400,
  },
  embedding: {
    enabled: false,
    provider: 'openai',
    baseUrl: '',
    model: '',
    apiKeyEnv: '',
    apiKey: '',
    timeoutMs: 2500,
    weight: 0.45,
  },
  autoDistill: {
    enabled: true,
    minTurns: 2,
    cooldownSec: 60,
  },
  workspacePolicies: {},
}

const EXT_MEM_KINDS = ['none', 'builtin-md', 'mcp-http', 'chief-http', 'markdown-vault', 'cordis']
const EXT_MOOD_KINDS = ['none', 'chief-http', 'cordis']
const EXT_WS_POLICIES = ['read-write', 'read-only', 'disabled']

export function isCloudMetadataHost(hostname = '') {
  const h = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '')
  if (!h) return false
  return h === '169.254.169.254'
    || h === '169.254.170.2'
    || h === '100.100.100.200'
    || h === 'metadata.google.internal'
    || h === 'metadata.goog'
    || h === 'fd00:ec2::254'
    || h === '0.0.0.0'
}

export function normalizeHttpEndpointUrl(raw) {
  const s = String(raw == null ? '' : raw).trim().slice(0, 320)
  if (!s) return ''
  try {
    const u = new URL(s)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return ''
    if (isCloudMetadataHost(u.hostname)) return ''
    return u.toString().replace(/\/+$/, '')
  } catch {
    return ''
  }
}

export function isAllowedCredentialEnvName(raw) {
  const s = String(raw == null ? '' : raw).trim().slice(0, 80)
  if (!s) return false
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(s)) return false
  return s === 'DEEPSEEK_API_KEY' || /(?:_KEY|_TOKEN|_SECRET|_AUTH|_APIKEY|_CREDENTIAL)$/i.test(s)
}

export function normalizeEnvVarName(raw) {
  const s = String(raw == null ? '' : raw).trim().slice(0, 80)
  return isAllowedCredentialEnvName(s) ? s : ''
}

function resolveRealPathWithAncestorFallback(targetPath) {
  const abs = path.resolve(targetPath)
  try {
    return fs.realpathSync(abs)
  } catch {
    let cur = abs
    const tail = []
    while (true) {
      const parent = path.dirname(cur)
      if (parent === cur) return abs
      tail.unshift(path.basename(cur))
      cur = parent
      try {
        return path.join(fs.realpathSync(cur), ...tail)
      } catch {
        // Keep walking up until an existing ancestor is found
      }
    }
  }
}

function matchesRestrictedVaultPath(resolved) {
  if (!resolved || resolved === '/' || /^[a-z]:\/?$/.test(resolved)) return true
  if (/^(?:[a-z]:)?\/(?:windows|program files(?: \(x86\))?|programdata)(?:\/|$)/i.test(resolved)) return true
  if (/^\/(?:etc|proc|sys|dev|boot|bin|sbin|usr|lib|var\/run)(?:\/|$)/i.test(resolved)) return true
  if (/\/(?:\.ssh|\.aws|\.gnupg|\.kube|credential[s]?|AppData\/Local\/Google\/Chrome\/User Data|AppData\/Roaming\/Microsoft\/Credentials)(?:\/|$)/i.test(resolved)) return true
  return false
}

export function isUnsafeLocalVaultPath(rawDir) {
  const s = String(rawDir == null ? '' : rawDir).trim()
  if (!s) return false
  try {
    const lexical = path.resolve(s).replace(/\\/g, '/').toLowerCase()
    if (matchesRestrictedVaultPath(lexical)) return true
    const real = resolveRealPathWithAncestorFallback(s).replace(/\\/g, '/').toLowerCase()
    if (matchesRestrictedVaultPath(real)) return true
  } catch {
    return true
  }
  return false
}

function normalizeBoundedInt(raw, defVal, minVal, maxVal) {
  const n = Number(raw)
  if (!Number.isFinite(n)) return defVal
  return Math.min(maxVal, Math.max(minVal, Math.round(n)))
}

export function normalizeExternalMemoryConfig(raw, prevConfig = null) {
  const src = raw && typeof raw === 'object' ? raw : {}
  const prev = prevConfig && typeof prevConfig === 'object' ? prevConfig : null
  const prevMem = prev && prev.memorySlot && typeof prev.memorySlot === 'object' ? prev.memorySlot : {}
  const prevMood = prev && prev.moodSlot && typeof prev.moodSlot === 'object' ? prev.moodSlot : {}
  const prevEmb = prev && prev.embedding && typeof prev.embedding === 'object' ? prev.embedding : {}
  const prevDistill = prev && prev.autoDistill && typeof prev.autoDistill === 'object' ? prev.autoDistill : {}
  const rawMem = src.memorySlot && typeof src.memorySlot === 'object' ? src.memorySlot : {}
  const rawMood = src.moodSlot && typeof src.moodSlot === 'object' ? src.moodSlot : {}
  const rawEmb = src.embedding && typeof src.embedding === 'object' ? src.embedding : {}
  const rawDistill = src.autoDistill && typeof src.autoDistill === 'object' ? src.autoDistill : {}

  const memKind = EXT_MEM_KINDS.includes(rawMem.kind)
    ? rawMem.kind
    : (EXT_MEM_KINDS.includes(prevMem.kind) && !('kind' in rawMem) ? prevMem.kind : DEFAULT_EXTERNAL_MEMORY_CONFIG.memorySlot.kind)
  const moodKind = EXT_MOOD_KINDS.includes(rawMood.kind) ? rawMood.kind : (EXT_MOOD_KINDS.includes(prevMood.kind) && !('kind' in rawMood) ? prevMood.kind : 'none')

  const resolveToken = (incoming, prevObj) => {
    if (incoming && incoming.clearAuthToken === true) return ''
    if (typeof incoming.authToken === 'string' && incoming.authToken.trim()) {
      return incoming.authToken.trim().slice(0, 512)
    }
    return typeof prevObj.authToken === 'string' ? prevObj.authToken.trim().slice(0, 512) : ''
  }

  const rawPolicies = src.workspacePolicies && typeof src.workspacePolicies === 'object'
    ? src.workspacePolicies
    : (prev && prev.workspacePolicies && typeof prev.workspacePolicies === 'object' ? prev.workspacePolicies : {})
  const workspacePolicies = {}
  for (const [k, v] of Object.entries(rawPolicies)) {
    const cleanKey = String(k || '').trim().slice(0, 140)
    if (!cleanKey) continue
    if (EXT_WS_POLICIES.includes(v)) workspacePolicies[cleanKey] = v
    if (Object.keys(workspacePolicies).length >= 100) break
  }

  const pickBool = (obj, prevObj, key, defVal) => {
    if (obj && typeof obj[key] === 'boolean') return obj[key]
    if (prevObj && typeof prevObj[key] === 'boolean') return prevObj[key]
    return defVal
  }
  const pickStr = (obj, prevObj, key, maxLen = 120) => {
    if (obj && typeof obj[key] === 'string') return obj[key].trim().slice(0, maxLen)
    if (prevObj && typeof prevObj[key] === 'string') return prevObj[key].trim().slice(0, maxLen)
    return ''
  }

  const memLabel = pickStr(rawMem, prevMem, 'label', 60)

  return {
    enabled: typeof src.enabled === 'boolean'
      ? src.enabled
      : (prev && typeof prev.enabled === 'boolean' ? prev.enabled : DEFAULT_EXTERNAL_MEMORY_CONFIG.enabled),
    memorySlot: {
      enabled: pickBool(rawMem, prevMem, 'enabled', DEFAULT_EXTERNAL_MEMORY_CONFIG.memorySlot.enabled),
      kind: memKind,
      label: memLabel || (memKind === 'builtin-md' ? DEFAULT_EXTERNAL_MEMORY_CONFIG.memorySlot.label : ''),
      endpoint: 'endpoint' in rawMem
        ? normalizeHttpEndpointUrl(rawMem.endpoint)
        : normalizeHttpEndpointUrl(prevMem.endpoint),
      vaultPath: (() => {
        const vp = pickStr(rawMem, prevMem, 'vaultPath', 360)
        return isUnsafeLocalVaultPath(vp) ? '' : vp
      })(),
      cordisProviderId: pickStr(rawMem, prevMem, 'cordisProviderId', 80),
      authEnvVar: 'authEnvVar' in rawMem
        ? normalizeEnvVarName(rawMem.authEnvVar)
        : normalizeEnvVarName(prevMem.authEnvVar),
      authToken: resolveToken(rawMem, prevMem),
      searchTool: pickStr(rawMem, prevMem, 'searchTool', 80),
      writeTool: pickStr(rawMem, prevMem, 'writeTool', 80),
      retractTool: pickStr(rawMem, prevMem, 'retractTool', 80),
      autoSyncChat: pickBool(rawMem, prevMem, 'autoSyncChat', DEFAULT_EXTERNAL_MEMORY_CONFIG.memorySlot.autoSyncChat),
      syncPreCompress: pickBool(rawMem, prevMem, 'syncPreCompress', DEFAULT_EXTERNAL_MEMORY_CONFIG.memorySlot.syncPreCompress),
      syncLeadSummary: pickBool(rawMem, prevMem, 'syncLeadSummary', DEFAULT_EXTERNAL_MEMORY_CONFIG.memorySlot.syncLeadSummary),
      decayHalfLifeDays: normalizeBoundedInt(
        'decayHalfLifeDays' in rawMem ? rawMem.decayHalfLifeDays : prevMem.decayHalfLifeDays,
        DEFAULT_EXTERNAL_MEMORY_CONFIG.memorySlot.decayHalfLifeDays,
        3,
        365,
      ),
      timeoutMs: normalizeBoundedInt(
        'timeoutMs' in rawMem ? rawMem.timeoutMs : prevMem.timeoutMs,
        DEFAULT_EXTERNAL_MEMORY_CONFIG.memorySlot.timeoutMs,
        500,
        5000,
      ),
      charBudget: normalizeBoundedInt(
        'charBudget' in rawMem ? rawMem.charBudget : prevMem.charBudget,
        DEFAULT_EXTERNAL_MEMORY_CONFIG.memorySlot.charBudget,
        400,
        3000,
      ),
      topK: normalizeBoundedInt(
        'topK' in rawMem ? rawMem.topK : prevMem.topK,
        DEFAULT_EXTERNAL_MEMORY_CONFIG.memorySlot.topK,
        1,
        10,
      ),
    },
    moodSlot: {
      enabled: pickBool(rawMood, prevMood, 'enabled', DEFAULT_EXTERNAL_MEMORY_CONFIG.moodSlot.enabled),
      kind: moodKind,
      label: pickStr(rawMood, prevMood, 'label', 60),
      endpoint: 'endpoint' in rawMood
        ? normalizeHttpEndpointUrl(rawMood.endpoint)
        : normalizeHttpEndpointUrl(prevMood.endpoint),
      cordisProviderId: pickStr(rawMood, prevMood, 'cordisProviderId', 80),
      authEnvVar: 'authEnvVar' in rawMood
        ? normalizeEnvVarName(rawMood.authEnvVar)
        : normalizeEnvVarName(prevMood.authEnvVar),
      authToken: resolveToken(rawMood, prevMood),
      workModeAutoMute: pickBool(rawMood, prevMood, 'workModeAutoMute', DEFAULT_EXTERNAL_MEMORY_CONFIG.moodSlot.workModeAutoMute),
      emotionSplitView: pickBool(rawMood, prevMood, 'emotionSplitView', DEFAULT_EXTERNAL_MEMORY_CONFIG.moodSlot.emotionSplitView),
      timeoutMs: normalizeBoundedInt(
        'timeoutMs' in rawMood ? rawMood.timeoutMs : prevMood.timeoutMs,
        DEFAULT_EXTERNAL_MEMORY_CONFIG.moodSlot.timeoutMs,
        500,
        5000,
      ),
      charBudget: normalizeBoundedInt(
        'charBudget' in rawMood ? rawMood.charBudget : prevMood.charBudget,
        DEFAULT_EXTERNAL_MEMORY_CONFIG.moodSlot.charBudget,
        100,
        800,
      ),
    },
    embedding: (() => {
      const nextBaseUrl = 'baseUrl' in rawEmb
        ? normalizeHttpEndpointUrl(rawEmb.baseUrl)
        : normalizeHttpEndpointUrl(prevEmb.baseUrl)
      const detectUrlProvider = (u) => {
        const low = String(u || '').toLowerCase()
        if (!low) return ''
        if ((low.includes(':11434') && !/\/v1(?:\/embeddings)?$/i.test(low)) || low.includes('/api/embed')) return 'ollama'
        if (low.includes('generativelanguage.googleapis.com') || low.includes(':embedcontent')) return 'gemini'
        return ''
      }
      const allowed = ['openai', 'ollama', 'gemini']
      const rawP = typeof rawEmb.provider === 'string' ? rawEmb.provider.trim().toLowerCase() : ''
      const prevP = typeof prevEmb.provider === 'string' ? prevEmb.provider.trim().toLowerCase() : ''
      const urlP = detectUrlProvider(nextBaseUrl)
      const provider = (() => {
        if (rawP === 'ollama' || rawP === 'gemini') return rawP
        if (rawP === 'openai') {
          if (urlP === 'gemini' || (urlP === 'ollama' && !rawEmb.providerExplicit)) return urlP
          return 'openai'
        }
        if (urlP) return urlP
        if (allowed.includes(prevP)) return prevP
        return DEFAULT_EXTERNAL_MEMORY_CONFIG.embedding.provider
      })()
      return {
        enabled: pickBool(rawEmb, prevEmb, 'enabled', DEFAULT_EXTERNAL_MEMORY_CONFIG.embedding.enabled),
        provider,
        baseUrl: nextBaseUrl,
        model: pickStr(rawEmb, prevEmb, 'model', 120),
        apiKeyEnv: 'apiKeyEnv' in rawEmb
          ? normalizeEnvVarName(rawEmb.apiKeyEnv)
          : normalizeEnvVarName(prevEmb.apiKeyEnv),
      apiKey: (() => {
        if (rawEmb && rawEmb.clearApiKey === true) return ''
        if (typeof rawEmb.apiKey === 'string' && rawEmb.apiKey.trim()) {
          return rawEmb.apiKey.trim().slice(0, 512)
        }
        return typeof prevEmb.apiKey === 'string' ? prevEmb.apiKey.trim().slice(0, 512) : ''
      })(),
      timeoutMs: normalizeBoundedInt(
        'timeoutMs' in rawEmb ? rawEmb.timeoutMs : prevEmb.timeoutMs,
        DEFAULT_EXTERNAL_MEMORY_CONFIG.embedding.timeoutMs,
        500,
        8000,
      ),
        weight: (() => {
          const rawW = 'weight' in rawEmb ? Number(rawEmb.weight) : Number(prevEmb.weight)
          if (!Number.isFinite(rawW)) return DEFAULT_EXTERNAL_MEMORY_CONFIG.embedding.weight
          return Number(Math.min(0.9, Math.max(0.1, rawW)).toFixed(2))
        })(),
      }
    })(),
    autoDistill: {
      enabled: pickBool(rawDistill, prevDistill, 'enabled', DEFAULT_EXTERNAL_MEMORY_CONFIG.autoDistill.enabled),
      minTurns: normalizeBoundedInt(
        'minTurns' in rawDistill ? rawDistill.minTurns : prevDistill.minTurns,
        DEFAULT_EXTERNAL_MEMORY_CONFIG.autoDistill.minTurns,
        1,
        10,
      ),
      cooldownSec: normalizeBoundedInt(
        'cooldownSec' in rawDistill ? rawDistill.cooldownSec : prevDistill.cooldownSec,
        DEFAULT_EXTERNAL_MEMORY_CONFIG.autoDistill.cooldownSec,
        15,
        3600,
      ),
    },
    workspacePolicies,
  }
}

export function redactExternalMemoryConfigForUi(raw) {
  const norm = normalizeExternalMemoryConfig(raw)
  return {
    ...norm,
    memorySlot: {
      ...norm.memorySlot,
      authToken: '',
      hasAuthToken: Boolean(norm.memorySlot.authToken),
    },
    moodSlot: {
      ...norm.moodSlot,
      authToken: '',
      hasAuthToken: Boolean(norm.moodSlot.authToken),
    },
    embedding: {
      ...norm.embedding,
      apiKey: '',
      hasApiKey: Boolean(norm.embedding.apiKey),
    },
  }
}

export const DEFAULT_TTS_CONFIG = {
  enabled: false,
  provider: 'deepseek',
  voiceId: 'stella',
  format: 'wav',
  filterMarkdown: true,
  baseUrl: '',
  model: 'tts-1',
  apiKeyEnv: '',
  apiKey: '',
  browserVoice: '',
  speed: 1.0,
  volume: 0.9,
  autoSpeakAlerts: false,
  autoSpeakReplies: false,
  speechStyle: 'brief',
  fallbackToBrowser: true,
  timeoutMs: 18000,
  handsFreeVad: false,
  vadSilenceMs: 1300,
}

const TTS_PROVIDERS = ['deepseek', 'openai-compat', 'browser']
const TTS_FORMATS = ['wav', 'mp3', 'opus', 'pcm']
const TTS_SPEECH_STYLES = ['brief', 'full']

export function normalizeTtsConfig(raw, prevConfig = null) {
  const src = raw && typeof raw === 'object' ? raw : {}
  const prev = prevConfig && typeof prevConfig === 'object' ? prevConfig : {}
  const pickBool = (key, defVal) => {
    if (typeof src[key] === 'boolean') return src[key]
    if (typeof prev[key] === 'boolean') return prev[key]
    return defVal
  }
  const pickStr = (key, defVal, maxLen = 120) => {
    if (typeof src[key] === 'string') {
      return src[key].replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen)
    }
    if (typeof prev[key] === 'string') {
      return prev[key].replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen)
    }
    return defVal
  }

  const rawProvider = typeof src.provider === 'string' ? src.provider.trim().toLowerCase() : ''
  const prevProvider = typeof prev.provider === 'string' ? prev.provider.trim().toLowerCase() : ''
  const provider = TTS_PROVIDERS.includes(rawProvider)
    ? rawProvider
    : (TTS_PROVIDERS.includes(prevProvider) ? prevProvider : DEFAULT_TTS_CONFIG.provider)

  const rawFormat = typeof src.format === 'string' ? src.format.trim().toLowerCase() : ''
  const prevFormat = typeof prev.format === 'string' ? prev.format.trim().toLowerCase() : ''
  const format = TTS_FORMATS.includes(rawFormat)
    ? rawFormat
    : (TTS_FORMATS.includes(prevFormat) ? prevFormat : DEFAULT_TTS_CONFIG.format)

  const rawStyle = typeof src.speechStyle === 'string' ? src.speechStyle.trim().toLowerCase() : ''
  const prevStyle = typeof prev.speechStyle === 'string' ? prev.speechStyle.trim().toLowerCase() : ''
  const speechStyle = TTS_SPEECH_STYLES.includes(rawStyle)
    ? rawStyle
    : (TTS_SPEECH_STYLES.includes(prevStyle) ? prevStyle : DEFAULT_TTS_CONFIG.speechStyle)

  const rawSpeed = 'speed' in src ? Number(src.speed) : Number(prev.speed)
  const speed = Number.isFinite(rawSpeed)
    ? Number(Math.min(1.5, Math.max(0.75, rawSpeed)).toFixed(2))
    : DEFAULT_TTS_CONFIG.speed

  const rawVolume = 'volume' in src ? Number(src.volume) : Number(prev.volume)
  const volume = Number.isFinite(rawVolume)
    ? Number(Math.min(1.0, Math.max(0.1, rawVolume)).toFixed(2))
    : DEFAULT_TTS_CONFIG.volume

  const apiKey = (() => {
    if (src.clearApiKey === true) return ''
    if (typeof src.apiKey === 'string' && src.apiKey.trim()) {
      return src.apiKey.trim().slice(0, 512)
    }
    return typeof prev.apiKey === 'string' ? prev.apiKey.trim().slice(0, 512) : ''
  })()

  const prevBase = normalizeHttpEndpointUrl(prev.baseUrl)
  const switchedFromCompatToDeepSeek = prevProvider === 'openai-compat' && provider === 'deepseek'
  const switchedProvider = Boolean(prevProvider && rawProvider && prevProvider !== rawProvider)
  const resolvedBaseUrl = 'baseUrl' in src
    ? (() => {
        const incomingBase = normalizeHttpEndpointUrl(src.baseUrl)
        return (switchedFromCompatToDeepSeek && incomingBase && incomingBase === prevBase)
          ? ''
          : incomingBase
      })()
    : (switchedProvider ? '' : prevBase)

  return {
    enabled: pickBool('enabled', DEFAULT_TTS_CONFIG.enabled),
    provider,
    voiceId: pickStr('voiceId', DEFAULT_TTS_CONFIG.voiceId, 120) || DEFAULT_TTS_CONFIG.voiceId,
    format,
    filterMarkdown: pickBool('filterMarkdown', DEFAULT_TTS_CONFIG.filterMarkdown),
    baseUrl: resolvedBaseUrl,
    model: pickStr('model', DEFAULT_TTS_CONFIG.model, 120) || DEFAULT_TTS_CONFIG.model,
    apiKeyEnv: 'apiKeyEnv' in src
      ? normalizeEnvVarName(src.apiKeyEnv)
      : normalizeEnvVarName(prev.apiKeyEnv),
    apiKey,
    browserVoice: pickStr('browserVoice', DEFAULT_TTS_CONFIG.browserVoice, 120),
    speed,
    volume,
    autoSpeakAlerts: pickBool('autoSpeakAlerts', DEFAULT_TTS_CONFIG.autoSpeakAlerts),
    autoSpeakReplies: pickBool('autoSpeakReplies', DEFAULT_TTS_CONFIG.autoSpeakReplies),
    speechStyle,
    fallbackToBrowser: pickBool('fallbackToBrowser', DEFAULT_TTS_CONFIG.fallbackToBrowser),
    timeoutMs: normalizeBoundedInt(
      'timeoutMs' in src ? src.timeoutMs : prev.timeoutMs,
      DEFAULT_TTS_CONFIG.timeoutMs,
      5000,
      120000,
    ),
    handsFreeVad: pickBool('handsFreeVad', DEFAULT_TTS_CONFIG.handsFreeVad),
    vadSilenceMs: normalizeBoundedInt(
      'vadSilenceMs' in src ? src.vadSilenceMs : prev.vadSilenceMs,
      DEFAULT_TTS_CONFIG.vadSilenceMs,
      600,
      3000,
    ),
  }
}

export function redactTtsConfigForUi(raw) {
  const norm = normalizeTtsConfig(raw)
  return {
    ...norm,
    apiKey: '',
    hasApiKey: Boolean(norm.apiKey),
  }
}

export const DEFAULT_STT_CONFIG = {
  provider: 'auto',
  fallbackChain: ['dsh-local', 'deepseek'],
  baseUrl: '',
  model: 'whisper-1',
  apiKeyEnv: '',
  apiKey: '',
  language: '',
  prompt: '',
  timeoutMs: 25000,
  localHttpFormat: 'multipart',
  localHttpFileField: 'file',
  localHttpTextPath: 'text',
  extraHeadersJson: '',
  extensionProviderId: '',
  wakeSeparateEngine: false,
  wakeProvider: 'dsh-local',
  wakeBaseUrl: '',
  wakeModel: '',
  wakeApiKeyEnv: '',
  wakeApiKey: '',
  wakeTimeoutMs: 8000,
}

const STT_PROVIDERS = ['auto', 'dsh-local', 'openai-compatible', 'local-http', 'deepseek', 'extension', 'browser']
const STT_ENGINE_PROVIDERS = ['dsh-local', 'openai-compatible', 'local-http', 'deepseek', 'extension']
const STT_LOCAL_HTTP_FORMATS = ['multipart', 'json-base64']
const FORBIDDEN_EXTRA_HEADERS = new Set(['host', 'content-length', 'connection', 'transfer-encoding', 'upgrade', 'keep-alive'])

function normalizeExtraHeadersJson(rawVal, prevVal = '') {
  const raw = typeof rawVal === 'string' ? rawVal.trim() : ''
  if (!raw) return ''
  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return prevVal || ''
    const clean = {}
    let count = 0
    for (const [k, v] of Object.entries(parsed)) {
      if (count >= 12) break
      const headerKey = String(k || '').replace(/[\r\n:]+/g, '').trim().slice(0, 64)
      if (!headerKey || FORBIDDEN_EXTRA_HEADERS.has(headerKey.toLowerCase())) continue
      const headerVal = String(v == null ? '' : v).replace(/[\r\n]+/g, ' ').trim().slice(0, 512)
      if (!headerVal) continue
      clean[headerKey] = headerVal
      count += 1
    }
    return count > 0 ? JSON.stringify(clean) : ''
  } catch {
    return typeof prevVal === 'string' ? prevVal : ''
  }
}

export function normalizeSttConfig(raw, prevConfig = null) {
  const src = raw && typeof raw === 'object' ? raw : {}
  const prev = prevConfig && typeof prevConfig === 'object' ? prevConfig : {}
  const pickBool = (key, defVal) => (
    typeof src[key] === 'boolean' ? src[key] : (typeof prev[key] === 'boolean' ? prev[key] : defVal)
  )
  const pickStr = (key, defVal, maxLen = 120) => {
    if (typeof src[key] === 'string') return src[key].replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen)
    if (typeof prev[key] === 'string') return prev[key].replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen)
    return defVal
  }

  const rawProv = typeof src.provider === 'string' ? src.provider.trim().toLowerCase() : ''
  const prevProv = typeof prev.provider === 'string' ? prev.provider.trim().toLowerCase() : ''
  const provider = STT_PROVIDERS.includes(rawProv)
    ? rawProv
    : (STT_PROVIDERS.includes(prevProv) ? prevProv : DEFAULT_STT_CONFIG.provider)

  const isWakeAllowed = p => STT_ENGINE_PROVIDERS.includes(p) || p === 'browser'
  const rawWakeProv = typeof src.wakeProvider === 'string' ? src.wakeProvider.trim().toLowerCase() : ''
  const prevWakeProv = typeof prev.wakeProvider === 'string' ? prev.wakeProvider.trim().toLowerCase() : ''
  const wakeProvider = isWakeAllowed(rawWakeProv)
    ? rawWakeProv
    : (isWakeAllowed(prevWakeProv) ? prevWakeProv : DEFAULT_STT_CONFIG.wakeProvider)

  const rawChain = Array.isArray(src.fallbackChain)
    ? src.fallbackChain
    : (Array.isArray(prev.fallbackChain) ? prev.fallbackChain : DEFAULT_STT_CONFIG.fallbackChain)
  const seenChain = new Set()
  const fallbackChain = []
  for (const item of rawChain) {
    const id = String(item || '').trim().toLowerCase()
    if (!STT_ENGINE_PROVIDERS.includes(id) || seenChain.has(id)) continue
    seenChain.add(id)
    fallbackChain.push(id)
  }
  if (!fallbackChain.length) fallbackChain.push(...DEFAULT_STT_CONFIG.fallbackChain)

  const rawFmt = typeof src.localHttpFormat === 'string' ? src.localHttpFormat.trim().toLowerCase() : ''
  const prevFmt = typeof prev.localHttpFormat === 'string' ? prev.localHttpFormat.trim().toLowerCase() : ''
  const localHttpFormat = STT_LOCAL_HTTP_FORMATS.includes(rawFmt)
    ? rawFmt
    : (STT_LOCAL_HTTP_FORMATS.includes(prevFmt) ? prevFmt : DEFAULT_STT_CONFIG.localHttpFormat)

  const apiKey = (() => {
    if (src.clearApiKey === true) return ''
    if (typeof src.apiKey === 'string' && src.apiKey.trim()) return src.apiKey.trim().slice(0, 512)
    return typeof prev.apiKey === 'string' ? prev.apiKey.trim().slice(0, 512) : ''
  })()

  const wakeApiKey = (() => {
    if (src.clearWakeApiKey === true) return ''
    if (typeof src.wakeApiKey === 'string' && src.wakeApiKey.trim()) return src.wakeApiKey.trim().slice(0, 512)
    return typeof prev.wakeApiKey === 'string' ? prev.wakeApiKey.trim().slice(0, 512) : ''
  })()

  const baseUrl = 'baseUrl' in src
    ? normalizeHttpEndpointUrl(src.baseUrl)
    : normalizeHttpEndpointUrl(prev.baseUrl)
  const wakeBaseUrl = 'wakeBaseUrl' in src
    ? normalizeHttpEndpointUrl(src.wakeBaseUrl)
    : normalizeHttpEndpointUrl(prev.wakeBaseUrl)

  const extraHeadersJson = src.clearExtraHeaders === true
    ? ''
    : ('extraHeadersJson' in src
        ? normalizeExtraHeadersJson(src.extraHeadersJson, prev.extraHeadersJson)
        : normalizeExtraHeadersJson(prev.extraHeadersJson, ''))

  const rawFileField = pickStr('localHttpFileField', DEFAULT_STT_CONFIG.localHttpFileField, 48).replace(/[^a-zA-Z0-9_.-]/g, '')
  const rawTextPath = pickStr('localHttpTextPath', DEFAULT_STT_CONFIG.localHttpTextPath, 80).replace(/[^a-zA-Z0-9_.-]/g, '')

  return {
    provider,
    fallbackChain,
    baseUrl,
    model: pickStr('model', DEFAULT_STT_CONFIG.model, 160),
    apiKeyEnv: 'apiKeyEnv' in src ? normalizeEnvVarName(src.apiKeyEnv) : normalizeEnvVarName(prev.apiKeyEnv),
    apiKey,
    language: pickStr('language', DEFAULT_STT_CONFIG.language, 24),
    prompt: pickStr('prompt', DEFAULT_STT_CONFIG.prompt, 400),
    timeoutMs: normalizeBoundedInt('timeoutMs' in src ? src.timeoutMs : prev.timeoutMs, DEFAULT_STT_CONFIG.timeoutMs, 5000, 120000),
    localHttpFormat,
    localHttpFileField: rawFileField || DEFAULT_STT_CONFIG.localHttpFileField,
    localHttpTextPath: rawTextPath || DEFAULT_STT_CONFIG.localHttpTextPath,
    extraHeadersJson,
    extensionProviderId: pickStr('extensionProviderId', DEFAULT_STT_CONFIG.extensionProviderId, 64),
    wakeSeparateEngine: pickBool('wakeSeparateEngine', DEFAULT_STT_CONFIG.wakeSeparateEngine),
    wakeProvider,
    wakeBaseUrl,
    wakeModel: pickStr('wakeModel', DEFAULT_STT_CONFIG.wakeModel, 160),
    wakeApiKeyEnv: 'wakeApiKeyEnv' in src ? normalizeEnvVarName(src.wakeApiKeyEnv) : normalizeEnvVarName(prev.wakeApiKeyEnv),
    wakeApiKey,
    wakeTimeoutMs: normalizeBoundedInt('wakeTimeoutMs' in src ? src.wakeTimeoutMs : prev.wakeTimeoutMs, DEFAULT_STT_CONFIG.wakeTimeoutMs, 3000, 30000),
  }
}

export function redactSttConfigForUi(raw) {
  const norm = normalizeSttConfig(raw)
  let extraHeaderKeys = []
  if (norm.extraHeadersJson) {
    try { extraHeaderKeys = Object.keys(JSON.parse(norm.extraHeadersJson)) } catch {}
  }
  return {
    ...norm,
    apiKey: '',
    hasApiKey: Boolean(norm.apiKey),
    wakeApiKey: '',
    hasWakeApiKey: Boolean(norm.wakeApiKey),
    extraHeadersJson: '',
    hasExtraHeaders: Boolean(norm.extraHeadersJson),
    extraHeaderKeys,
  }
}

export const DEFAULT_PAGER_CONFIG = {
  enabled: false,
  channel: 'feishu',
  webhookUrl: '',
  secret: '',
  telegramBotToken: '',
  telegramChatId: '',
  quietPrefix: '[DSH 助手]',
  cooldownSec: 15,
  timeoutMs: 10000,
  events: {
    approvalRequired: true,
    wallBlocked: true,
    hazardHalt: true,
    taskDone: true,
    budgetBreak: true,
  },
}

const PAGER_CHANNELS = ['feishu', 'dingtalk', 'wecom', 'telegram', 'discord', 'webhook']

export function normalizePagerConfig(raw, prevConfig = null) {
  const src = raw && typeof raw === 'object' ? raw : {}
  const prev = prevConfig && typeof prevConfig === 'object' ? prevConfig : {}
  const prevEv = prev.events && typeof prev.events === 'object' ? prev.events : {}
  const rawEv = src.events && typeof src.events === 'object' ? src.events : {}

  const pickBool = (key, defVal) => {
    if (typeof src[key] === 'boolean') return src[key]
    if (typeof prev[key] === 'boolean') return prev[key]
    return defVal
  }
  const pickEventBool = (key, defVal) => {
    if (typeof rawEv[key] === 'boolean') return rawEv[key]
    if (typeof prevEv[key] === 'boolean') return prevEv[key]
    return defVal
  }
  const pickStr = (key, defVal, maxLen = 120) => {
    if (typeof src[key] === 'string') {
      return src[key].replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen)
    }
    if (typeof prev[key] === 'string') {
      return prev[key].replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen)
    }
    return defVal
  }

  const rawCh = typeof src.channel === 'string' ? src.channel.trim().toLowerCase() : ''
  const prevCh = typeof prev.channel === 'string' ? prev.channel.trim().toLowerCase() : ''
  const channel = PAGER_CHANNELS.includes(rawCh)
    ? rawCh
    : (PAGER_CHANNELS.includes(prevCh) ? prevCh : DEFAULT_PAGER_CONFIG.channel)

  const webhookUrl = (() => {
    if (src.clearWebhookUrl === true) return ''
    if (typeof src.webhookUrl === 'string' && src.webhookUrl.trim()) {
      return normalizeHttpEndpointUrl(src.webhookUrl)
    }
    return typeof prev.webhookUrl === 'string' ? normalizeHttpEndpointUrl(prev.webhookUrl) : ''
  })()

  const secret = (() => {
    if (src.clearSecret === true) return ''
    if (typeof src.secret === 'string' && src.secret.trim()) {
      return src.secret.trim().slice(0, 512)
    }
    return typeof prev.secret === 'string' ? prev.secret.trim().slice(0, 512) : ''
  })()

  const telegramBotToken = (() => {
    if (src.clearTelegramBotToken === true) return ''
    if (typeof src.telegramBotToken === 'string' && src.telegramBotToken.trim()) {
      return src.telegramBotToken.trim().slice(0, 256)
    }
    return typeof prev.telegramBotToken === 'string' ? prev.telegramBotToken.trim().slice(0, 256) : ''
  })()

  return {
    enabled: pickBool('enabled', DEFAULT_PAGER_CONFIG.enabled),
    channel,
    webhookUrl,
    secret,
    telegramBotToken,
    telegramChatId: pickStr('telegramChatId', DEFAULT_PAGER_CONFIG.telegramChatId, 80),
    quietPrefix: pickStr('quietPrefix', DEFAULT_PAGER_CONFIG.quietPrefix, 40) || DEFAULT_PAGER_CONFIG.quietPrefix,
    cooldownSec: normalizeBoundedInt(
      'cooldownSec' in src ? src.cooldownSec : prev.cooldownSec,
      DEFAULT_PAGER_CONFIG.cooldownSec,
      3,
      300,
    ),
    timeoutMs: normalizeBoundedInt(
      'timeoutMs' in src ? src.timeoutMs : prev.timeoutMs,
      DEFAULT_PAGER_CONFIG.timeoutMs,
      3000,
      25000,
    ),
    events: {
      approvalRequired: pickEventBool('approvalRequired', DEFAULT_PAGER_CONFIG.events.approvalRequired),
      wallBlocked: pickEventBool('wallBlocked', DEFAULT_PAGER_CONFIG.events.wallBlocked),
      hazardHalt: pickEventBool('hazardHalt', DEFAULT_PAGER_CONFIG.events.hazardHalt),
      taskDone: pickEventBool('taskDone', DEFAULT_PAGER_CONFIG.events.taskDone),
      budgetBreak: pickEventBool('budgetBreak', DEFAULT_PAGER_CONFIG.events.budgetBreak),
    },
  }
}

export function redactPagerConfigForUi(raw) {
  const norm = normalizePagerConfig(raw)
  let webhookHostHint = ''
  if (norm.webhookUrl) {
    try {
      webhookHostHint = new URL(norm.webhookUrl).host
    } catch {}
  }
  return {
    ...norm,
    webhookUrl: '',
    secret: '',
    telegramBotToken: '',
    hasWebhookUrl: Boolean(norm.webhookUrl),
    webhookHostHint,
    hasSecret: Boolean(norm.secret),
    hasTelegramBotToken: Boolean(norm.telegramBotToken),
  }
}

export const CHIEF_SCENARIO_PRESETS = {
  observer: {
    id: 'observer',
    permissionMode: 'advisor',
    runMode: 'off',
    thinkingEffort: 'low',
    tacticalModes: {
      intervention: false,
      autoCompact: false,
      smartCompact: false,
      redlineSentinel: false,
    },
    notifyEnabled: true,
  },
  collab: {
    id: 'collab',
    permissionMode: 'strategist',
    runMode: 'patrol',
    thinkingEffort: 'auto',
    tacticalModes: {
      intervention: false,
      redlineSentinel: true,
    },
    notifyEnabled: true,
  },
  away: {
    id: 'away',
    permissionMode: 'chief',
    runMode: 'managed',
    thinkingEffort: 'auto',
    tacticalModes: {
      autoCompact: true,
      compactThresholdMode: 'pct',
      compactThresholdPct: 80,
      redlineSentinel: true,
      maxInterventionTurns: 0,
    },
    notifyEnabled: true,
    managedBudgetMaxCalls: DEFAULT_MANAGED_BUDGET_MAX_CALLS,
    managedBudgetMaxTokens: DEFAULT_MANAGED_BUDGET_MAX_TOKENS,
  },
}

export function normalizeUiLang(raw) {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  if (s === 'zh' || s === 'zh-cn' || s === 'zh-hans') return 'zh'
  if (s === 'en' || s === 'en-us' || s === 'en-gb') return 'en'
  return 'auto'
}

export const CHIEF_UI_SKINS = ['glass', 'editorial', 'botanical', 'starlight', 'classic', 'class', 'tide', 'custom']

export function normalizeUiSkinPref(raw) {
  const clean = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  return CHIEF_UI_SKINS.includes(clean) ? clean : ''
}

const SERVER_HEX6_RE = /^#[0-9a-f]{6}$/i
const SERVER_DATA_IMG_RE = /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/

export function normalizeServerCustomSkin(raw) {
  if (raw === null || raw === false) return null
  if (!raw || typeof raw !== 'object') return null
  const pickHex = (v, fb) => {
    const s = String(v || '').trim()
    return SERVER_HEX6_RE.test(s) ? s.toLowerCase() : fb
  }
  const cleanName = String(raw.name || '').replace(/[\r\n<>"{}]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 24)
  const cleanMood = String(raw.moodNote || '').replace(/[\r\n<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)
  const rawImg = String(raw.bgImageUrl || '').trim()
  const isSafeDataImg = rawImg.length <= 480000 && SERVER_DATA_IMG_RE.test(rawImg)
  const isSafeHttpsUrl = rawImg.length <= 2048 && /^https:\/\/[^\s<>"'\x00-\x1f]+$/i.test(rawImg)
  const bgImageUrl = (isSafeDataImg || isSafeHttpsUrl) ? rawImg : ''
  const rawStorage = String(raw.bgImageStorage || '').trim().toLowerCase()
  const bgImageStorage = ['inline', 'url', 'idb'].includes(rawStorage)
    ? rawStorage
    : (isSafeDataImg ? 'inline' : (isSafeHttpsUrl ? 'url' : ''))
  const rawMediaType = String(raw.bgMediaType || '').trim().toLowerCase()
  const bgMediaType = (rawMediaType === 'video' || rawMediaType === 'image') ? rawMediaType : 'image'
  const rawVol = Number(raw.bgVideoVolume)
  const bgVideoVolume = Number.isFinite(rawVol) ? Math.round(Math.min(1, Math.max(0, rawVol)) * 100) / 100 : 0
  const rawDim = Number(raw.bgImageDim)
  const bgImageDim = Number.isFinite(rawDim) ? Math.round(Math.min(0.9, Math.max(0, rawDim)) * 100) / 100 : 0.35
  const rawFit = String(raw.bgImageFit || '').trim().toLowerCase()
  const bgImageFit = ['cover', 'contain', 'fill'].includes(rawFit) ? rawFit : 'cover'
  const rawGrad = String(raw.bgGradient || '').trim()
  const bgGradient = (rawGrad.length <= 240 && !/[;{}<>]|url\(/i.test(rawGrad)) ? rawGrad : ''
  let stage = null
  if (raw.stage && typeof raw.stage === 'object' && !Array.isArray(raw.stage)) {
    const cleanStage = {}
    let stageKeys = 0
    for (const [k, v] of Object.entries(raw.stage)) {
      if (stageKeys >= 24) break
      if (!/^[a-zA-Z0-9_]{1,32}$/.test(k)) continue
      if (typeof v === 'boolean') { cleanStage[k] = v; stageKeys++ }
      else if (typeof v === 'number' && Number.isFinite(v)) { cleanStage[k] = v; stageKeys++ }
      else if (typeof v === 'string' && v.length <= 64 && !/[;{}<>]|url\(/i.test(v)) { cleanStage[k] = v; stageKeys++ }
    }
    if (stageKeys > 0) stage = cleanStage
  }
  const rawOpacity = Number(raw.bgImageOpacity)
  const rawBlur = Number(raw.bgImageBlur)
  return {
    name: cleanName || '流光定制',
    accentHex: pickHex(raw.accentHex, '#8b7cf6'),
    secondaryHex: pickHex(raw.secondaryHex, '#5cc9a7'),
    warmHex: pickHex(raw.warmHex, '#f0b868'),
    bgTintHex: pickHex(raw.bgTintHex, '#171928'),
    bgImageUrl,
    bgImageStorage,
    bgMediaType,
    bgVideoMuted: raw.bgVideoMuted !== false,
    bgVideoVolume,
    bgImageDim,
    bgImageFit,
    bgGradient,
    ...(stage ? { stage } : {}),
    bgImageEnabled: raw.bgImageEnabled !== false,
    bgImageOpacity: Number.isFinite(rawOpacity) ? Math.round(Math.min(0.80, Math.max(0.06, rawOpacity)) * 100) / 100 : 0.28,
    bgImageBlur: Number.isFinite(rawBlur) ? Math.round(Math.min(32, Math.max(0, rawBlur))) : 10,
    ambientGlow: raw.ambientGlow !== false,
    radius: ['round', 'medium', 'sharp'].includes(raw.radius) ? raw.radius : 'round',
    serifTitle: Boolean(raw.serifTitle),
    moodNote: cleanMood,
    source: ['image', 'chief', 'manual'].includes(raw.source) ? raw.source : 'manual',
    updatedAt: Math.max(0, Number(raw.updatedAt) || 0),
  }
}

