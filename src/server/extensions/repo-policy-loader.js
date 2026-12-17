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
import { containsLeakedSecret } from './portability-redactor.js'

export const REPO_POLICY_FILENAME = '.dsh-chief.json'
const REPO_POLICY_MAX_BYTES = 16 * 1024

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

const COMPOUND_OR_REDIRECT_RE = /(?:&&|\|\||[;|<>`]|\$\(|\r|\n)/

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
  try {
    const st = fs.statSync(fileReal)
    if (!st.isFile() || st.size > REPO_POLICY_MAX_BYTES) {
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
    rawText = fs.readFileSync(fileReal, 'utf8')
  } catch (err) {
    return {
      present: true,
      blocked: true,
      code: 'READ_FAILED',
      policy: null,
      rejectedKeys: [],
      rejectedCommands: [],
      error: String((err && err.message) || '读取 .dsh-chief.json 失败'),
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
    for (const item of parsed.verifyCommands.slice(0, 12)) {
      const cmd = typeof item === 'string' ? item.trim() : ''
      if (!cmd) continue
      if (cmd.length > 160 || COMPOUND_OR_REDIRECT_RE.test(cmd) || containsLeakedSecret(cmd)) {
        rejectedCommands.push(cmd.slice(0, 80))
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

  return {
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
}
