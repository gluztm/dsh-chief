/**
 * repo-policy-loader.js — 只紧不松仓库级 `.dsh-chief.json` 加载器（W-4）
 *
 * 【核心职责】
 *   1. 在多仓共享推荐验证命令或协同收敛参数时读取工作区根目录 `.dsh-chief.json`；
 *   2. 严格执行 `realpathSync` 符号链接越界防线与 16 KB 上限；
 *   3. 严格执行「只紧不松」白名单：仅允许 `verifyCommands`（非复合单条命令推荐）、
 *      `requiredReviewers`、`reviewLimits`（只许向下收紧）、`extraForbiddenBounds`
 *      与 `strictVerify: true`；任何放宽权限/开关/提示词注入键一律丢弃并记录。
 *
 * 【边界约定】
 *   - 绝不执行命令，绝不导入 `child_process`，绝不使用 `export let`。
 */

import fs from 'node:fs'
import path from 'node:path'
import { containsLeakedSecret, redactSecretString } from './portability-redactor.js'

export const REPO_POLICY_FILENAME = '.dsh-chief.json'
const REPO_POLICY_MAX_BYTES = 16 * 1024
const REPO_POLICY_CACHE_CAP = 64
const repoPolicyCache = new Map()

export const REPO_POLICY_FORBIDDEN_KEYS = new Set([
  'permissionMode',
  'runMode',
  'paceMode',
  'autoPilot',
  'safetyGuardEnabled',
  'globalSafetyGuardEnabled',
  'defaultAutoEnableSessions',
  'systemPrompt',
  'prompts',
  'allowCommands',
  'bypassGuards',
  'disableWalls',
  'autoExecute',
  'advisorEnabled',
  'advisorDisabled',
])

const COMPOUND_OR_REDIRECT_RE = /(?:&&|\|\||[;&|<>`]|\$\(|\r|\n)/

function isWithinRoot(rootReal, fileReal) {
  const normRoot = process.platform === 'win32' ? rootReal.toLowerCase() : rootReal
  const normFile = process.platform === 'win32' ? fileReal.toLowerCase() : fileReal
  if (normFile === normRoot) return false
  const sep = path.sep
  const prefix = normRoot.endsWith(sep) ? normRoot : `${normRoot}${sep}`
  return normFile.startsWith(prefix)
}

export function loadRepoChiefPolicy(workspaceCwd = '', opts = {}) {
  const cwd = String(workspaceCwd || '').trim()
  if (!cwd) {
    return { present: false, policy: null, rejectedKeys: [], rejectedCommands: [], error: '' }
  }
  let rootReal = ''
  try {
    rootReal = fs.realpathSync(cwd)
    if (!fs.statSync(rootReal).isDirectory()) {
      return { present: false, policy: null, rejectedKeys: [], rejectedCommands: [], error: '' }
    }
  } catch {
    return { present: false, policy: null, rejectedKeys: [], rejectedCommands: [], error: '' }
  }

  const candidatePath = path.join(rootReal, REPO_POLICY_FILENAME)
  let exists = false
  try {
    exists = fs.existsSync(candidatePath)
  } catch {
    exists = false
  }
  if (!exists) {
    return { present: false, policy: null, rejectedKeys: [], rejectedCommands: [], error: '' }
  }

  let fileReal = ''
  try {
    fileReal = fs.realpathSync(candidatePath)
  } catch (err) {
    return {
      present: true,
      blocked: true,
      code: 'STAT_FAILED',
      policy: null,
      rejectedKeys: [],
      rejectedCommands: [],
      error: String((err && err.message) || '无法解析仓库策略文件路径'),
    }
  }
  if (!isWithinRoot(rootReal, fileReal)) {
    return {
      present: true,
      blocked: true,
      code: 'SYMLINK_ESCAPE',
      policy: null,
      rejectedKeys: [],
      rejectedCommands: [],
      error: '拒绝读取越出仓库根目录的符号链接 .dsh-chief.json',
    }
  }

  let rawText = ''
  let fileStat = null
  const cacheKey = `${rootReal}|${fileReal}|${opts.includePath ? 1 : 0}`
  try {
    fileStat = fs.statSync(fileReal)
    if (!fileStat.isFile() || fileStat.size > REPO_POLICY_MAX_BYTES) {
      repoPolicyCache.delete(cacheKey)
      return {
        present: true,
        blocked: true,
        code: 'SIZE_LIMIT_EXCEEDED',
        policy: null,
        rejectedKeys: [],
        rejectedCommands: [],
        error: `.dsh-chief.json 超过 ${REPO_POLICY_MAX_BYTES} 字节限制或不是普通文件`,
      }
    }
    if (!opts.noCache) {
      const cached = repoPolicyCache.get(cacheKey)
      if (cached && cached.size === fileStat.size && cached.mtimeMs === fileStat.mtimeMs) {
        repoPolicyCache.delete(cacheKey)
        repoPolicyCache.set(cacheKey, cached)
        return cached.result
      }
    }
    rawText = fs.readFileSync(fileReal, 'utf8')
  } catch (err) {
    repoPolicyCache.delete(cacheKey)
    return {
      present: true,
      blocked: true,
      code: 'READ_FAILED',
      policy: null,
      rejectedKeys: [],
      rejectedCommands: [],
      error: redactSecretString(String((err && err.message) || '读取 .dsh-chief.json 失败')),
    }
  }

  let parsed = null
  try {
    parsed = JSON.parse(rawText)
  } catch {
    return {
      present: true,
      blocked: true,
      code: 'INVALID_JSON',
      policy: null,
      rejectedKeys: [],
      rejectedCommands: [],
      error: '.dsh-chief.json JSON 解析失败',
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      present: true,
      blocked: true,
      code: 'INVALID_SCHEMA',
      policy: null,
      rejectedKeys: [],
      rejectedCommands: [],
      error: '.dsh-chief.json 根节点必须为 JSON 对象',
    }
  }

  const allowedKeys = new Set(['verifyCommands', 'requiredReviewers', 'reviewLimits', 'extraForbiddenBounds', 'strictVerify'])
  const rejectedKeys = []
  for (const k of Object.keys(parsed)) {
    if (REPO_POLICY_FORBIDDEN_KEYS.has(k) || !allowedKeys.has(k)) {
      rejectedKeys.push(k)
    }
  }

  const rejectedCommands = []
  const verifyCommands = []
  if (Array.isArray(parsed.verifyCommands)) {
    for (const [index, item] of parsed.verifyCommands.slice(0, 12).entries()) {
      const cmd = typeof item === 'string' ? item.trim() : ''
      if (!cmd) continue
      if (cmd.length > 160 || COMPOUND_OR_REDIRECT_RE.test(cmd) || containsLeakedSecret(cmd)) {
        rejectedCommands.push('invalid_or_sensitive:' + index)
        continue
      }
      verifyCommands.push(cmd)
      if (verifyCommands.length >= 8) break
    }
  }

  const requiredReviewers = Array.isArray(parsed.requiredReviewers)
    ? [...new Set(parsed.requiredReviewers.map(x => String(x || '').trim().slice(0, 48)).filter(x => x && !containsLeakedSecret(x)))].slice(0, 8)
    : []

  const extraForbiddenBounds = Array.isArray(parsed.extraForbiddenBounds)
    ? [...new Set(parsed.extraForbiddenBounds.map(x => String(x || '').trim().slice(0, 160)).filter(x => x && !containsLeakedSecret(x)))].slice(0, 12)
    : []

  let strictVerify = false
  if (parsed.strictVerify === true) {
    strictVerify = true
  } else if (parsed.strictVerify === false && !rejectedKeys.includes('strictVerify')) {
    rejectedKeys.push('strictVerify')
  }

  const rawLimits = parsed.reviewLimits && typeof parsed.reviewLimits === 'object' ? parsed.reviewLimits : {}
  const clampDown = (val, maxVal) => {
    const n = Number(val)
    if (!Number.isFinite(n) || n <= 0) return maxVal
    return Math.max(1, Math.min(maxVal, Math.round(n)))
  }
  const reviewLimits = {
    codeMaxRounds: clampDown(rawLimits.codeMaxRounds, 3),
    maxRepairAttempts: clampDown(rawLimits.maxRepairAttempts, 3),
    relayLimit: clampDown(rawLimits.relayLimit, 6),
  }

  const res = {
    present: true,
    blocked: false,
    path: opts.includePath ? fileReal : REPO_POLICY_FILENAME,
    policy: {
      verifyCommands,
      requiredReviewers,
      reviewLimits,
      extraForbiddenBounds,
      strictVerify,
    },
    rejectedKeys,
    rejectedCommands,
    error: '',
  }
  if (!opts.noCache && fileStat) {
    if (repoPolicyCache.size >= REPO_POLICY_CACHE_CAP) {
      const oldest = repoPolicyCache.keys().next().value
      if (oldest !== undefined) repoPolicyCache.delete(oldest)
    }
    repoPolicyCache.set(cacheKey, { size: fileStat.size, mtimeMs: fileStat.mtimeMs, result: res })
  }
  return res
}

/**
 * Strictly tighten limits using repository `.dsh-chief.json` (never loosen caller limits).
 */
export function mergeRepoPolicyLimits(baseLimits = {}, repoPolicy = null) {
  const base = baseLimits && typeof baseLimits === 'object' ? baseLimits : {}
  const rpLimits = repoPolicy && repoPolicy.reviewLimits && typeof repoPolicy.reviewLimits === 'object'
    ? repoPolicy.reviewLimits
    : {}
  const pickTighter = (a, b, fallback) => {
    const nums = [a, b].map(Number).filter(n => Number.isFinite(n) && n >= 1).map(n => Math.round(n))
    return nums.length ? Math.min(...nums) : fallback
  }
  return {
    codeMaxRounds: pickTighter(base.codeMaxRounds, rpLimits.codeMaxRounds, 3),
    maxRepairAttempts: pickTighter(base.maxRepairAttempts, rpLimits.maxRepairAttempts, 3),
    relayLimit: pickTighter(base.relayLimit, rpLimits.relayLimit, 6),
  }
}

/**
 * Append `.dsh-chief.json` `extraForbiddenBounds` onto a board's `bounds.forbidden` without mutating inputs.
 */
export function applyRepoForbiddenBounds(boardBounds = {}, repoPolicy = null) {
  const src = boardBounds && typeof boardBounds === 'object' ? boardBounds : {}
  const baseForbidden = Array.isArray(src.forbidden) ? src.forbidden.map(x => String(x || '').trim()).filter(Boolean) : []
  const extras = repoPolicy && Array.isArray(repoPolicy.extraForbiddenBounds)
    ? repoPolicy.extraForbiddenBounds.map(x => String(x || '').trim()).filter(Boolean)
    : []
  if (!extras.length) return src
  const merged = [...new Set([...baseForbidden, ...extras])]
  return {
    ...src,
    forbidden: merged,
  }
}
