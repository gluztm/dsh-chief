/**
 * portability-redactor.js
 *
 * SecretRedactor for DSH Chief v2.5.0 portability & diagnostics exports:
 *   - Redacts API keys, pager webhooks, bot tokens, auth headers, and OS usernames in paths;
 *   - Never weakens or modifies MD5-locked `src/server/safety/*` modules;
 *   - Guarantees `[REDACTED:*]` placeholders NEVER overwrite real local credentials during import.
 */

import os from 'node:os'
import { SECRET_REDACT_PATTERN } from '../safety/index.js'

export const REDACTED_PREFIX = '[REDACTED:'

const SENSITIVE_KEY_RE = /(?:api[_-]?key|auth[_-]?token|secret|password|passwd|webhook(?:Url)?|private[_-]?key|cookie|authorization|push[_-]?key|bark[_-]?url|auth[_-]?header|bot[_-]?token|signing[_-]?key|bearer|extra[_-]?headers(?:Json)?)/i
const AUTH_ENV_NAME_RE = /^[A-Z][A-Z0-9_]{1,63}$/
const WEBHOOK_OR_TOKEN_PATTERNS = [
  /(https?:\/\/[^/\s?#]+\/open-apis\/bot\/v2\/hook\/)[^\s"'?&#]+/gi,
  /(https?:\/\/oapi\.dingtalk\.com\/robot\/send\?access_token=)[^\s"'&#]+/gi,
  /(https?:\/\/qyapi\.weixin\.qq\.com\/cgi-bin\/webhook\/send\?key=)[^\s"'&#]+/gi,
  /(https?:\/\/discord(?:app)?\.com\/api\/webhooks\/\d+\/)[^\s"'?&#]+/gi,
  /(https?:\/\/hooks\.slack\.com\/services\/)[^\s"'?&#]+/gi,
  /(bot\d{5,}:)[A-Za-z0-9_-]{18,}/g,
  /([?&](?:access_token|token|key|secret|sig|signature)=)[^&\s"'#]+/gi,
  /(https?:\/\/)([^:@/\s]+):([^@/\s]+)@/gi,
]

function escapeRegExp(text) {
  return String(text || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function isRedactedPlaceholder(val) {
  if (typeof val !== 'string') return false
  const s = val.trim()
  return s === '[REDACTED]' || (s.startsWith(REDACTED_PREFIX) && s.endsWith(']'))
}

export function formatRedactedTag(keyHint = 'secret') {
  const clean = String(keyHint || 'secret')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || 'secret'
  return `[REDACTED:${clean}]`
}

export function redactHomePaths(text) {
  let out = String(text == null ? '' : text)
  if (!out) return ''
  let currentUser = ''
  try {
    currentUser = String(os.userInfo().username || '').trim()
  } catch {}

  out = out
    .replace(/([A-Za-z]:\\Users\\)([^\\/:*?"<>|\r\n]+)/gi, '$1<USER>')
    .replace(/([A-Za-z]:\/Users\/)([^\\/:*?"<>|\r\n]+)/gi, '$1<USER>')
    .replace(/(\/Users\/)([^/\r\n\s]+)/g, '$1<USER>')
    .replace(/(\/home\/)([^/\r\n\s]+)/g, '$1<USER>')

  if (currentUser && currentUser.length >= 2 && currentUser !== '<USER>') {
    const userHomeWin = `\\Users\\${currentUser}`
    const userHomePosix = `/${currentUser}`
    out = out
      .replace(new RegExp(escapeRegExp(userHomeWin), 'gi'), '\\Users\\<USER>')
      .replace(new RegExp(escapeRegExp(`/home${userHomePosix}`), 'g'), '/home/<USER>')
      .replace(new RegExp(escapeRegExp(`/Users${userHomePosix}`), 'g'), '/Users/<USER>')
  }
  return out
}

export function redactSecretString(rawText, keyHint = '') {
  if (typeof rawText !== 'string') return rawText
  if (!rawText) return ''
  if (isRedactedPlaceholder(rawText)) return rawText

  const trimmed = rawText.trim()
  if (keyHint && SENSITIVE_KEY_RE.test(keyHint)) {
    if (trimmed) {
      return formatRedactedTag(keyHint)
    }
    return ''
  }

  let out = rawText.replace(SECRET_REDACT_PATTERN, () => formatRedactedTag(keyHint || 'credential'))
  for (let i = 0; i < WEBHOOK_OR_TOKEN_PATTERNS.length; i += 1) {
    const pat = WEBHOOK_OR_TOKEN_PATTERNS[i]
    out = out.replace(pat, (...args) => {
      if (i === WEBHOOK_OR_TOKEN_PATTERNS.length - 1) {
        return `${args[1]}${formatRedactedTag('auth')}@`
      }
      return `${args[1]}${formatRedactedTag(keyHint || 'webhook')}`
    })
  }
  return redactHomePaths(out)
}

export function redactConfigObject(value, keyHint = '', seen = new WeakSet()) {
  if (value === null || value === undefined) return value
  if (typeof value === 'string') {
    if (keyHint === 'authEnvVar' && AUTH_ENV_NAME_RE.test(value.trim())) {
      return value.trim()
    }
    return redactSecretString(value, keyHint)
  }
  if (typeof value === 'number' || typeof value === 'boolean') return value
  if (Array.isArray(value)) {
    return value.map(item => redactConfigObject(item, keyHint, seen))
  }
  if (typeof value === 'object') {
    if (seen.has(value)) return null
    seen.add(value)
    const out = {}
    for (const [k, v] of Object.entries(value)) {
      if (v === undefined) continue
      out[k] = redactConfigObject(v, k, seen)
    }
    return out
  }
  return value
}

export function containsLeakedSecret(text) {
  const s = String(text == null ? '' : text)
  if (!s) return false
  // Strip safe [REDACTED:*] markers before testing
  const cleaned = s.replace(/\[REDACTED(?::[^\]]+)?\]/g, '')
  SECRET_REDACT_PATTERN.lastIndex = 0
  if (SECRET_REDACT_PATTERN.test(cleaned)) {
    SECRET_REDACT_PATTERN.lastIndex = 0
    return true
  }
  SECRET_REDACT_PATTERN.lastIndex = 0
  if (/https?:\/\/[^/\s?#]+\/open-apis\/bot\/v2\/hook\/[^\s"'?&#]+/i.test(cleaned)) return true
  if (/https?:\/\/oapi\.dingtalk\.com\/robot\/send\?access_token=[^\s"'&#]+/i.test(cleaned)) return true
  if (/https?:\/\/qyapi\.weixin\.qq\.com\/cgi-bin\/webhook\/send\?key=[^\s"'&#]+/i.test(cleaned)) return true
  if (/https?:\/\/discord(?:app)?\.com\/api\/webhooks\/\d+\/[^\s"'?&#]+/i.test(cleaned)) return true
  if (/https?:\/\/hooks\.slack\.com\/services\/[^\s"'?&#]+/i.test(cleaned)) return true
  if (/bot\d{5,}:[A-Za-z0-9_-]{18,}/.test(cleaned)) return true
  return false
}

/**
 * Merge incoming (possibly redacted) config object over existing local config.
 * Guarantees `[REDACTED:*]` placeholders NEVER clobber real local secrets.
 */
export function mergeSecretSafeConfig(existingVal, incomingVal, { mode = 'overwrite', keyPath = '', preservedSecretKeys = [] } = {}) {
  const fillMissing = mode === 'fill_missing'

  if (incomingVal === undefined) {
    return existingVal
  }
  if (typeof incomingVal === 'string') {
    if (isRedactedPlaceholder(incomingVal)) {
      if (typeof existingVal === 'string' && existingVal.trim() && !isRedactedPlaceholder(existingVal)) {
        preservedSecretKeys.push(keyPath || 'secret')
        return existingVal
      }
      return ''
    }
    if (fillMissing && typeof existingVal === 'string' && existingVal.trim() !== '') {
      return existingVal
    }
    return incomingVal
  }
  if (typeof incomingVal !== 'object' || incomingVal === null || Array.isArray(incomingVal)) {
    if (fillMissing && existingVal !== undefined && existingVal !== null && existingVal !== '' && !(Array.isArray(existingVal) && existingVal.length === 0)) {
      return existingVal
    }
    return incomingVal
  }

  const base = existingVal && typeof existingVal === 'object' && !Array.isArray(existingVal) ? existingVal : {}
  const next = { ...base }
  for (const [k, v] of Object.entries(incomingVal)) {
    if (v === undefined) continue
    const childPath = keyPath ? `${keyPath}.${k}` : k
    next[k] = mergeSecretSafeConfig(base[k], v, { mode, keyPath: childPath, preservedSecretKeys })
  }
  return next
}
