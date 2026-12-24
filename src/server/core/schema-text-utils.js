/**
 * Pure text/secret redaction, compact threshold parsing, JSON repair, active work, and harness helpers.
 */
import path from 'node:path'
import crypto from 'node:crypto'


const SECRET_PATTERN = /(?:sk-[a-zA-Z0-9_-]{16,}|ghp_[a-zA-Z0-9]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,}|Bearer\s+[A-Za-z0-9._~+/=-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/

const CHIEF_NAME_SECRET_RES = [
  /\bsk-(?:proj-)?[a-zA-Z0-9_-]{12,}/i,
  /\bghp_[a-zA-Z0-9]{16,}/,
  /\bgho_[a-zA-Z0-9]{16,}/,
  /\bgithub_pat_[a-zA-Z0-9_]{20,}/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bAIza[0-9A-Za-z_-]{24,}/,
  /\bxox[baprs]-[a-zA-Z0-9-]{16,}/,
  /\bBearer\s+[A-Za-z0-9._~+/=-]{16,}/i,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/i,
  /(?:api[_-]?key|secret|token|password|passwd)\s*[:=]\s*['"]?[A-Za-z0-9._~+/=-]{12,}['"]?/i,
]

export function containsChiefNameSecret(raw) {
  const s = String(raw == null ? '' : raw).trim()
  if (!s) return false
  return SECRET_PATTERN.test(s) || CHIEF_NAME_SECRET_RES.some(re => re.test(s))
}

const EXT_MEM_GLOBAL_SECRET_RES = [
  /(?:sk-[a-zA-Z0-9_-]{16,}|ghp_[a-zA-Z0-9]{20,}|gho_[a-zA-Z0-9]{16,}|github_pat_[a-zA-Z0-9_]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,}|xox[baprs]-[a-zA-Z0-9-]{16,})/g,
  /\bBearer\s+[A-Za-z0-9._~+/=-]{16,}/gi,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----|-----BEGIN [A-Z ]*PRIVATE KEY-----/g,
  /\b(api[_-]?key|secret|token|password|passwd)\s*([:=])\s*['"]?[A-Za-z0-9._~+/=-]{10,}['"]?/gi,
  /(https?:\/\/)([^:@/\s]+):([^@/\s]+)@/gi,
]

export function scrubExternalMemoryText(text) {
  let s = String(text == null ? '' : text)
  if (!s) return ''
  s = s.replace(EXT_MEM_GLOBAL_SECRET_RES[0], '[REDACTED]')
  s = s.replace(EXT_MEM_GLOBAL_SECRET_RES[1], 'Bearer [REDACTED]')
  s = s.replace(EXT_MEM_GLOBAL_SECRET_RES[2], '[REDACTED_PRIVATE_KEY]')
  s = s.replace(EXT_MEM_GLOBAL_SECRET_RES[3], '$1$2[REDACTED]')
  s = s.replace(EXT_MEM_GLOBAL_SECRET_RES[4], '$1[REDACTED]@')
  return s
}

export function normalizeChiefName(raw) {
  const s = String(raw == null ? '' : raw).replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (!s || containsChiefNameSecret(s)) return ''
  return s.slice(0, 24)
}

export const CHIEF_CHATTER_MODES = ['silent', 'keypoint', 'chatty']
export const DEFAULT_CHIEF_CHATTER_MODE = 'keypoint'

export function normalizeChatterMode(raw) {
  const v = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  return CHIEF_CHATTER_MODES.includes(v) ? v : DEFAULT_CHIEF_CHATTER_MODE
}

let idSeq = 0

export function nextId(prefix) {
  idSeq = (idSeq + 1) % 1000000
  return prefix + '-' + Date.now().toString(36) + '-' + idSeq.toString(36)
}

export function clamp(value, max) {
  const text = String(value == null ? '' : value).replace(/\s+/g, ' ').trim()
  if (text.length <= max) return text
  return text.slice(0, Math.max(0, max - 1)) + '…'
}

export function cleanMultiline(value, max) {
  const text = String(value == null ? '' : value).replace(/\r/g, '').trim()
  if (text.length <= max) return text
  return text.slice(0, Math.max(0, max - 1)) + '…'
}

export function secretLike(text) {
  return SECRET_PATTERN.test(String(text || ''))
}


export function canonicalSortJsonValue(val) {
  if (val === null || val === undefined) return null
  if (Array.isArray(val)) return val.map(v => canonicalSortJsonValue(v))
  if (typeof val === 'object') {
    const out = {}
    for (const k of Object.keys(val).sort()) {
      const v = val[k]
      if (v !== undefined) out[k] = canonicalSortJsonValue(v)
    }
    return out
  }
  return val
}

export function computeApprovalPayloadHash(kind = 'tool', payload = {}) {
  const canonical = JSON.stringify(canonicalSortJsonValue({
    kind: String(kind || 'tool'),
    payload: payload && typeof payload === 'object' ? payload : {},
  }))
  return crypto.createHash('sha256').update(canonical).digest('hex')
}


export const COMPACT_THRESHOLD_MIN_PCT = 10

export const COMPACT_THRESHOLD_MAX_PCT = 95

export const COMPACT_PCT_WARN_FLOOR = 25

export const COMPACT_TOKEN_HARD_MIN = 8_000

export const COMPACT_TOKEN_WARN_FLOOR = 32_000

/** Format a token threshold cleanly into compact K/M display notation (e.g. `64K`, `1M`). */
export function formatCompactTokenShort(tokens) {
  const n = Math.max(0, Math.round(Number(tokens) || 0))
  if (n >= 1_000_000 && n % 100_000 === 0) {
    const m = n / 1_000_000
    return (Number.isInteger(m) ? String(m) : m.toFixed(1).replace(/\.0$/, '')) + 'M'
  }
  if (n >= 1_000) {
    const k = n / 1_000
    return (k >= 100 ? String(Math.round(k)) : k.toFixed(1).replace(/\.0$/, '')) + 'K'
  }
  return String(n)
}

/**
 * Parse custom context size threshold input (`'1M'` -> 1,000,000; `'64K'` -> 64,000; bare `'64'` -> `64K`).
 * Bare numbers without a unit default to K, and values below `32K` attach a low-threshold warning.
 */
export function parseCompactTokensInput(rawInput) {
  const s = String(rawInput ?? '').trim()
  if (!s) return { ok: false, error: '请输入上下文阈值，例如 64K、1M 或纯数字（无单位默认为 K）' }
  const m = s.match(/^(\d+(?:\.\d+)?)\s*(k|m|t|tokens?)?$/i)
  if (!m) return { ok: false, error: '格式无效：支持如 64K、1M 或纯数字（无单位默认为 K）' }
  const num = Number(m[1])
  if (!Number.isFinite(num) || num <= 0) return { ok: false, error: '上下文阈值必须大于 0' }
  const unit = (m[2] || 'k').toLowerCase()
  let rawTokens = 0
  if (unit === 'm') rawTokens = Math.round(num * 1_000_000)
  else if (unit === 'k') rawTokens = Math.round(num * 1_000)
  else rawTokens = Math.round(num)
  const tokens = Math.max(COMPACT_TOKEN_HARD_MIN, rawTokens)
  const displayInput = formatCompactTokenShort(tokens)
  const lowWarning = tokens < COMPACT_TOKEN_WARN_FLOOR
    ? `当前阈值（${displayInput}）低于安全建议线 32K，可能导致上下文频繁压缩丢失现场细节`
    : ''
  return {
    ok: true,
    tokens,
    rawTokens,
    clampedToMin: rawTokens < COMPACT_TOKEN_HARD_MIN,
    displayInput,
    lowWarning,
  }
}

/**
 * Determine whether DSH Chief is active for a specific root session.
 * Priority: explicit per-session flag > legacy configured/populated workspace > global defaultAutoEnableSessions (default false).
 */

export function shortAgentBriefName(name) {
  const raw = String(name || '').trim()
  if (!raw) return ''
  return raw
    .split('/')
    .map(seg => seg.replace(/[-_]([0-9a-f]{8,40})$/i, (_, hex) => '·' + hex.slice(0, 4)))
    .join('/')
}

export function stripCheckpointNoise(text) {
  return String(text || '')
    .replace(/\[dsh-mnemon:[^\]]*\][\s\S]*/gi, '')
    .replace(/Bounded completed checkpoint[\s\S]*/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function isInternalCheckpointNoise(text) {
  const s = stripCheckpointNoise(text)
  if (!s) return true
  if (/^Mnemon idle checkpoint review\b/i.test(s)) return true
  return false
}

export function repairJsonInvalidEscapes(jsonStr) {
  let out = ''
  let inString = false
  for (let i = 0; i < jsonStr.length; i += 1) {
    const ch = jsonStr[i]
    if (!inString) {
      if (ch === '"') inString = true
      out += ch
      continue
    }
    if (ch === '"') {
      inString = false
      out += ch
      continue
    }
    if (ch === '\\') {
      const next = jsonStr[i + 1]
      if (next === undefined) {
        out += '\\\\'
        continue
      }
      if (next === 'u' && /^[0-9a-fA-F]{4}$/.test(jsonStr.slice(i + 2, i + 6))) {
        out += jsonStr.slice(i, i + 6)
        i += 5
        continue
      }
      if ('"\\/bfnrt'.includes(next)) {
        out += '\\' + next
        i += 1
        continue
      }
      // Escape invalid bare backslash (e.g. regex \s, \., Windows D:\path) inside JSON strings
      out += '\\\\'
      continue
    }
    out += ch
  }
  return out
}

export function tryParseJsonRobust(candidate) {
  if (!candidate) return null
  try {
    const parsed = JSON.parse(candidate)
    if (parsed && typeof parsed === 'object') return parsed
  } catch {}
  try {
    const repaired = repairJsonInvalidEscapes(candidate)
    const parsed = JSON.parse(repaired)
    if (parsed && typeof parsed === 'object') return parsed
  } catch {}
  return null
}

export function extractJsonObject(raw) {
  const text = String(raw || '').trim()
  if (!text) return null
  const stripped = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
  const direct = tryParseJsonRobust(stripped)
  if (direct) return direct
  const first = text.indexOf('{')
  const last = text.lastIndexOf('}')
  if (first !== -1 && last > first) {
    const sliced = tryParseJsonRobust(text.slice(first, last + 1))
    if (sliced) return sliced
  }
  return null
}

const activeChiefWorkMap = new Map()
const ACTIVE_CHIEF_WORK_TTL_MS = 180_000

export function beginChiefActiveWork(rootSessionId, spec = {}) {
  const key = String(rootSessionId || 'global').trim() || 'global'
  const id = 'cwork-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6)
  activeChiefWorkMap.set(key, {
    id,
    kind: String(spec.kind || ''),
    tone: String(spec.tone || 'neon'),
    tab: String(spec.tab || ''),
    boundSubTab: String(spec.boundSubTab || ''),
    label: String(spec.label || '助手正在自动维护中...'),
    startedAt: Date.now(),
  })
  return id
}

export function updateChiefActiveWork(rootSessionId, workId, patchSpec = {}) {
  const key = String(rootSessionId || 'global').trim() || 'global'
  const cur = activeChiefWorkMap.get(key)
  if (!cur || (workId && cur.id !== workId)) return false
  activeChiefWorkMap.set(key, {
    ...cur,
    ...(patchSpec.kind !== undefined ? { kind: String(patchSpec.kind || '') } : {}),
    ...(patchSpec.tone ? { tone: String(patchSpec.tone) } : {}),
    ...(patchSpec.tab !== undefined ? { tab: String(patchSpec.tab || '') } : {}),
    ...(patchSpec.boundSubTab !== undefined ? { boundSubTab: String(patchSpec.boundSubTab || '') } : {}),
    ...(patchSpec.label ? { label: String(patchSpec.label) } : {}),
    startedAt: Date.now(),
  })
  return true
}

export function endChiefActiveWork(rootSessionId, workId = '') {
  const key = String(rootSessionId || 'global').trim() || 'global'
  const cur = activeChiefWorkMap.get(key)
  if (!cur) return false
  if (workId && cur.id !== workId) return false
  activeChiefWorkMap.delete(key)
  return true
}

export function getChiefActiveWork(rootSessionId) {
  const key = String(rootSessionId || 'global').trim() || 'global'
  const cur = activeChiefWorkMap.get(key)
  if (!cur) return null
  if (Date.now() - Number(cur.startedAt || 0) > ACTIVE_CHIEF_WORK_TTL_MS) {
    activeChiefWorkMap.delete(key)
    return null
  }
  return { ...cur }
}

/** Persist a critical alert event onto a workspace so UI can fire desktop notifications / gentle chimes without replay storms. */

export const OFFICIAL_HARNESS_CATALOG = [
  {
    provider: 'codex',
    label: 'Codex',
    packageName: '@deepseek-ai/dsh-subagent-codex',
    accent: '#10b981',
    roleHint: '独立代码实现 / 重构 / 单测',
  },
  {
    provider: 'claude-code',
    label: 'Claude Code',
    packageName: '@deepseek-ai/dsh-subagent-claude-code',
    accent: '#f59e0b',
    roleHint: '架构审查 / 深度排障 / 代码评审',
  },
  {
    provider: 'gemini',
    label: 'Gemini CLI',
    packageName: '@deepseek-ai/dsh-subagent-gemini',
    accent: '#38bdf8',
    roleHint: '长上下文分析 / 多文件检索 / 架构推演',
  },
  {
    provider: 'acp',
    label: 'ACP Agent',
    packageName: '@deepseek-ai/dsh-subagent-acp',
    accent: '#a855f7',
    roleHint: '通用 ACP 外部 Harness 进程',
  },
  {
    provider: 'dsh-sdk',
    label: 'DSH Sub-Instance',
    packageName: '@deepseek-ai/dsh-subagent-dsh-sdk',
    accent: '#38bdf8',
    roleHint: '独立 Profile / 模型 DSH 子实例',
  },
]

export function normalizeBubbleHarness(raw) {
  if (!raw || typeof raw !== 'object') return null
  const provider = clamp(String(raw.provider || '').trim(), 64)
  if (!provider || provider === 'spawn' || provider === 'fork') return null
  const meta = OFFICIAL_HARNESS_CATALOG.find(item => item.provider === provider)
  return {
    provider,
    label: clamp(raw.label || (meta ? meta.label : provider), 48),
    role: clamp(raw.role || (meta ? meta.roleHint : '外部 Harness 协同成员'), 90),
    accent: (meta && meta.accent) || '#38bdf8',
    joinedAt: Math.max(0, Number(raw.joinedAt) || Date.now()),
  }
}

/**
 * Strip Harmony / model-native `<|open|>tools<|sep|>...<|close|>` and `<|...|>`
 * control markup so raw protocol tokens never leak into Chief replies or logs.
 */
export function stripModelControlMarkup(rawText) {
  let s = String(rawText || '')
  if (!s) return ''
  // 1) Closed tool/call/internal-thinking envelopes (supports ASCII | and fullwidth ｜)
  s = s.replace(/<[|｜]open[|｜]>\s*tools\b[\s\S]*?<[|｜]close[|｜]>\s*tools(?:\s*<[|｜]sep[|｜]>)?/gi, '\n')
  s = s.replace(/<[|｜]open[|｜]>\s*call\b[\s\S]*?<[|｜]close[|｜]>\s*call(?:\s*<[|｜]sep[|｜]>)?/gi, '\n')
  s = s.replace(/<[|｜]open[|｜]>\s*(?:thought|thinking|analysis|reasoning)\b[\s\S]*?<[|｜]close[|｜]>\s*(?:thought|thinking|analysis|reasoning)(?:\s*<[|｜]sep[|｜]>)?/gi, '\n')
  // 2) Truncated/unclosed tool or thinking tails
  s = s.replace(/<[|｜]open[|｜]>\s*(?:tools|call|thought|thinking|analysis|reasoning)\b[\s\S]*$/gi, '')
  // 3) Outer control wrapper tags while keeping visible message body intact
  s = s.replace(/<[|｜](?:open|close)[|｜]>\s*(?:message|final|assistant|commentary|tools|call|thought|thinking|analysis|reasoning)(?:\s+[^<|｜\n]{0,160})?(?:\s*<[|｜]sep[|｜]>)?/gi, '')
  s = s.replace(/<[|｜](?:open|close|sep|start|end|channel|message|constrain|eot_id|im_start|im_end|return|end_of_turn)[^|｜>\n]{0,60}[|｜]>/gi, '')
  return s.replace(/\n{3,}/g, '\n\n').trim()
}

export function formatCompactionReceiptText(headerLine, {
  compactionSummary = '',
  harvestSummary = '',
  harvestId = '',
  shadowedItemCount = 0,
  shadowedTokenCount = 0,
} = {}) {
  const head = String(headerLine || '').trim()
  const rawSummary = String(compactionSummary || harvestSummary || '').trim()
  const items = Math.max(0, Math.round(Number(shadowedItemCount) || 0))
  const tokens = Math.max(0, Math.round(Number(shadowedTokenCount) || 0))
  const statsParts = []
  if (items > 0) statsParts.push(`已压缩 ${items} 条历史`)
  if (tokens > 0) statsParts.push(`约 ${formatCompactTokenShort(tokens)}`)
  if (!rawSummary && !statsParts.length) return head

  const lines = [head]
  if (statsParts.length) {
    lines.push(`> ${statsParts.join('（')}${tokens > 0 && items > 0 ? '）' : ''} · 若左侧主对话尚未显示分隔线，切换会话或刷新后即可看到宿主压缩节点`)
  }
  if (rawSummary) {
    const cleanBody = rawSummary.trim()
    const maxBody = 1480
    const excerpt = cleanBody.length > maxBody
      ? `${cleanBody.slice(0, maxBody).trimEnd()}\n…（摘要已截断，完整细节见档案柜${harvestId ? ` #${harvestId}` : ''}）`
      : cleanBody
    lines.push('### 本次压缩摘要', excerpt)
  }
  return clamp(lines.join('\n'), 1980)
}


