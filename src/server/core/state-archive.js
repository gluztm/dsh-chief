/**
 * state-archive.js — chief-state.json 磁盘瘦身序列化、原子落盘与历史会话冷归档模块
 *
 * 严格单向依赖：仅依赖 Node 内置模块与 `./state-schema.js`，绝不反向 import `./chief-state.js`。
 */

import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { createHash } from 'node:crypto'
import { threadId } from 'node:worker_threads'
import {
  normalizeWorkspace,
  getChiefActiveWork,
  resolveMissionKey,
  isMissionRetiredSession,
} from './state-schema.js'

const SLEEP_SAB = new SharedArrayBuffer(4)
const SLEEP_I32 = new Int32Array(SLEEP_SAB)

function sleepSyncMs(ms) {
  const n = Math.max(1, Math.round(Number(ms) || 1))
  try {
    Atomics.wait(SLEEP_I32, 0, 0, n)
  } catch {
    const end = Date.now() + n
    while (Date.now() < end) { /* busy fallback */ }
  }
}

export const DEFAULT_HOT_WORKSPACES_CAP = 24
export const DEFAULT_COLD_ARCHIVE_AGE_MS = 7 * 24 * 60 * 60 * 1000

export function chiefDir() {
  const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
  return path.join(home, 'chief')
}

export function stateFilePath() {
  return path.join(chiefDir(), 'chief-state.json')
}

export function stateArchiveDir() {
  return path.join(chiefDir(), 'state-archive')
}

export function stateArchiveFilePath(sessionId) {
  const clean = String(sessionId || '').trim()
  if (/^[A-Za-z0-9._-]{1,100}$/.test(clean) && !clean.includes('..')) {
    return path.join(stateArchiveDir(), `${clean}.json`)
  }
  const digest = createHash('sha256').update(clean).digest('hex').slice(0, 24)
  return path.join(stateArchiveDir(), `h_${digest}.json`)
}

export function getHotWorkspacesCap() {
  const raw = Number(process.env.DSH_CHIEF_HOT_WORKSPACES_CAP)
  if (Number.isFinite(raw) && raw >= 1) return Math.floor(raw)
  return DEFAULT_HOT_WORKSPACES_CAP
}

export function getColdArchiveAgeMs() {
  const raw = Number(process.env.DSH_CHIEF_COLD_ARCHIVE_AGE_MS)
  if (Number.isFinite(raw) && raw >= 0) return Math.floor(raw)
  return DEFAULT_COLD_ARCHIVE_AGE_MS
}

export function writeFileAtomicSync(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.${threadId}.${Date.now().toString(36)}.${Math.random().toString(36).slice(2, 6)}.tmp`
  fs.writeFileSync(tmp, content, 'utf8')
  let renameErr = null
  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      fs.renameSync(tmp, file)
      renameErr = null
      break
    } catch (err) {
      renameErr = err
      const code = err && err.code
      if (code !== 'EPERM' && code !== 'EACCES' && code !== 'EBUSY') break
      sleepSyncMs(2 + attempt * 2)
    }
  }
  if (renameErr) {
    try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp) } catch {}
    throw renameErr
  }
}

export function buildDiskWorkspacePayload(ws) {
  if (!ws || typeof ws !== 'object') return ws
  const hasResume = Object.prototype.hasOwnProperty.call(ws, 'resumeTasks')
  if (!hasResume) return ws
  const sameRef = ws.resumeTasks === ws.taskLedger
  const sameContent = !sameRef
    && Array.isArray(ws.resumeTasks)
    && Array.isArray(ws.taskLedger)
    && ws.resumeTasks.length === ws.taskLedger.length
    && JSON.stringify(ws.resumeTasks) === JSON.stringify(ws.taskLedger)
  if (!sameRef && !sameContent) return ws
  const copy = { ...ws }
  delete copy.resumeTasks
  return copy
}

export function buildDiskStatePayload(normalized) {
  if (!normalized || typeof normalized !== 'object') return normalized
  const srcWs = normalized.workspaces && typeof normalized.workspaces === 'object' ? normalized.workspaces : {}
  const diskWorkspaces = {}
  for (const [k, ws] of Object.entries(srcWs)) {
    diskWorkspaces[k] = buildDiskWorkspacePayload(ws)
  }
  return { ...normalized, workspaces: diskWorkspaces }
}

function isEmptyWorkspaceShell(ws) {
  if (!ws || typeof ws !== 'object') return true
  if (ws.config && typeof ws.config.sessionEnabled === 'boolean') return false
  if (ws.narrative && typeof ws.narrative.text === 'string' && ws.narrative.text.trim()) return false
  if (ws.pendingElevation) return false
  for (const list of [
    ws.chat,
    ws.suggestions,
    ws.pendingApprovals,
    ws.taskLedger,
    ws.inquiries,
    ws.mailbox,
    ws.advisorHolds,
    ws.advisorConsults,
    ws.facts,
    ws.auditLog,
  ]) {
    if (Array.isArray(list) && list.length > 0) return false
  }
  return true
}

export function getWorkspaceLatestActivityAt(ws) {
  if (!ws || typeof ws !== 'object') return 0
  let latest = 0
  const bump = v => {
    const n = Number(v) || 0
    if (n > latest) latest = n
  }
  if (ws.runtimeGuard && typeof ws.runtimeGuard === 'object') {
    bump(ws.runtimeGuard.lastActivityAt)
    bump(ws.runtimeGuard.managedStartedAt)
    bump(ws.runtimeGuard.autoPilotStartedAt)
    bump(ws.runtimeGuard.lastCompactedAt)
    bump(ws.runtimeGuard.lastColdCompactAt)
  }
  if (ws.narrative) bump(ws.narrative.at)
  if (ws.lastConclusion) bump(ws.lastConclusion.at)
  if (ws.pendingElevation) {
    bump(ws.pendingElevation.at)
    bump(ws.pendingElevation.createdAt)
    bump(ws.pendingElevation.updatedAt)
  }
  if (ws.seenMailAt && typeof ws.seenMailAt === 'object') {
    for (const v of Object.values(ws.seenMailAt)) bump(v)
  }
  if (ws.seenFactsAt && typeof ws.seenFactsAt === 'object') {
    for (const v of Object.values(ws.seenFactsAt)) bump(v)
  }
  for (const list of [
    ws.chat,
    ws.suggestions,
    ws.pendingApprovals,
    ws.taskLedger,
    ws.inquiries,
    ws.mailbox,
    ws.advisorHolds,
    ws.advisorConsults,
    ws.facts,
    ws.auditLog,
    ws.alertEvents,
  ]) {
    if (!Array.isArray(list)) continue
    for (const item of list) {
      if (!item || typeof item !== 'object') continue
      bump(item.at)
      bump(item.addedAt)
      bump(item.updatedAt)
      bump(item.createdAt)
      bump(item.answeredAt)
      bump(item.resolvedAt)
      bump(item.finishedAt)
    }
  }
  return latest
}

export function collectLinkedSessionSet(state) {
  const linkedSet = new Set()
  const links = (state && state.links && typeof state.links === 'object') ? state.links : {}
  for (const [k, list] of Object.entries(links)) {
    if (!k) continue
    if (Array.isArray(list) && list.length > 0) {
      linkedSet.add(k)
      for (const peer of list) {
        if (peer) linkedSet.add(String(peer).trim())
      }
    }
  }
  return linkedSet
}

export function isWorkspaceProtectedFromArchive(state, key, ws, linkedSet) {
  if (!key || key === 'global') return true
  if (getChiefActiveWork(key)) return true
  if (linkedSet.has(key)) return true
  if ((key.startsWith('msn_') || resolveMissionKey(key) !== key) && !isMissionRetiredSession(key)) return true
  if (!ws || typeof ws !== 'object') return false
  if (ws.config && ws.config.sessionEnabled === true && getWorkspaceLatestActivityAt(ws) === 0) return true
  if (Array.isArray(ws.pendingApprovals) && ws.pendingApprovals.some(a => a && a.status === 'pending')) return true
  if (ws.pendingElevation && ws.pendingElevation.status === 'pending') return true
  if (Array.isArray(ws.taskLedger) && ws.taskLedger.some(t => t && ['pending', 'awaiting_approval', 'awaiting_elevation', 'awaiting_inquiry', 'dispatched', 'running', 'resuming', 'verifying'].includes(t.status))) return true
  if (Array.isArray(ws.inquiries) && ws.inquiries.some(i => i && i.status === 'pending')) return true
  if (Array.isArray(ws.advisorHolds) && ws.advisorHolds.length > 0) return true
  return false
}

export function readArchivedWorkspace(sessionId) {
  const clean = String(sessionId || '').trim()
  if (!clean || clean === 'global') return null
  const archPath = stateArchiveFilePath(clean)
  try {
    if (!fs.existsSync(archPath)) return null
    const parsed = JSON.parse(fs.readFileSync(archPath, 'utf8'))
    if (!parsed || typeof parsed !== 'object' || !parsed.workspace || typeof parsed.workspace !== 'object') return null
    if (parsed.sessionId && String(parsed.sessionId) !== clean) return null
    return normalizeWorkspace(parsed.workspace)
  } catch {
    return null
  }
}

export function hydrateArchivedWorkspace(state, rootId) {
  if (!state || typeof state !== 'object') return null
  if (!state.workspaces || typeof state.workspaces !== 'object') state.workspaces = {}
  const key = String(rootId || '').trim()
  if (!key || key === 'global') return null
  if (state.workspaces[key]) return state.workspaces[key]
  const archived = readArchivedWorkspace(key)
  if (!archived) return null
  state.workspaces[key] = archived
  return archived
}

export function archiveStaleWorkspacesInState(state, { maxHot = getHotWorkspacesCap(), maxAgeMs = getColdArchiveAgeMs(), now = Date.now() } = {}) {
  if (!state || !state.workspaces || typeof state.workspaces !== 'object') return { archived: [], count: 0 }
  const keys = Object.keys(state.workspaces)
  const cap = Math.max(1, Math.floor(Number(maxHot) || DEFAULT_HOT_WORKSPACES_CAP))
  if (keys.length <= cap) return { archived: [], count: 0 }

  const linkedSet = collectLinkedSessionSet(state)
  const candidates = []
  for (const key of keys) {
    const ws = state.workspaces[key]
    if (isWorkspaceProtectedFromArchive(state, key, ws, linkedSet)) continue
    const latestAt = getWorkspaceLatestActivityAt(ws)
    candidates.push({ key, ws, latestAt })
  }
  candidates.sort((a, b) => b.latestAt - a.latestAt)
  const ageLimit = Math.max(0, Number(maxAgeMs) || 0)
  const archived = []
  for (let i = cap; i < candidates.length; i += 1) {
    const { key, ws, latestAt } = candidates[i]
    const isEmpty = latestAt === 0 && isEmptyWorkspaceShell(ws)
    const isStale = latestAt > 0 && (now - latestAt) > ageLimit
    if (!isStale && !isEmpty) continue
    try {
      const archPath = stateArchiveFilePath(key)
      const payload = {
        version: 1,
        sessionId: key,
        archivedAt: now,
        workspace: buildDiskWorkspacePayload(ws),
      }
      writeFileAtomicSync(archPath, JSON.stringify(payload))
      delete state.workspaces[key]
      archived.push(key)
    } catch (err) {
      try {
        console.warn('[dsh-chief] archiveStaleWorkspacesInState failed for', key, err && err.message ? err.message : err)
      } catch {}
    }
  }
  return { archived, count: archived.length }
}

export function cleanupStaleArchivedCopies(hotKeys) {
  const dir = stateArchiveDir()
  try {
    if (!fs.existsSync(dir)) return
    for (const key of hotKeys) {
      if (!key || key === 'global') continue
      const archPath = stateArchiveFilePath(key)
      if (fs.existsSync(archPath)) {
        try { fs.unlinkSync(archPath) } catch {}
      }
    }
  } catch {}
}

export function removeArchivedWorkspaceFile(sessionId) {
  const clean = String(sessionId || '').trim()
  if (!clean || clean === 'global') return false
  try {
    const archPath = stateArchiveFilePath(clean)
    if (fs.existsSync(archPath)) {
      fs.unlinkSync(archPath)
      return true
    }
  } catch {}
  return false
}
