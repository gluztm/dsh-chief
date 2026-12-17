/**
 * mission-store.js — 常驻战线（Mission）注册表与双寻址尺（ADR-08）
 *
 * 【核心职责】
 *   1. 维护 `%DSH_HOME%/chief/mission-bindings.json`（O_EXCL 跨进程锁 + 原子重命名），
 *      在一次性主对话 `@lead` (`rootSid`) 与项目常驻资产（看板 / 本局档案柜 / 参谋私聊长河）之间建立可切换指针。
 *   2. 提供两把寻址尺：
 *      - `resolveRootSessionId(sid)`：物理执行尺（发令、子代理控制、事前拦截、runtimeGuard）；
 *      - `resolveMissionId(sid)`：逻辑资产尺（未映射历史会话自动原样回落 `rootSid`，100% 零迁移兼容）。
 *   3. 实现「单活电池锁」与「2 秒进站换胎 (`pitStopSwapMission`)」，绝不修改 `%DSH_HOME%/sessions/` 下宿主原生 JSONL。
 */

import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { threadId } from 'node:worker_threads'
import {
  nowMs,
  emptyBoard,
  str,
} from './board-schema.js'
import {
  CHAT_CAP,
  emitChiefLifecycleEvent,
  emptyWorkspace,
  nextId,
  resolveWorkspaceConfig,
} from '../core/state-schema.js'
import {
  activateChiefSession,
  ensureWorkspace,
  loadChiefState,
  mutateChiefState,
} from '../core/chief-state.js'
import {
  listArchiveHeaders,
  mutateArchive,
  normalizeCwd,
} from '../memory/archives.js'

const MISSION_STORE_VERSION = 1
const MISSION_LOCK_WAIT_MS = 10000
const MISSION_LOCK_STALE_MS = 15000
const CONTENDED_CODES = new Set(['EEXIST', 'EPERM', 'EACCES', 'EBUSY'])

const missionStoreCaches = new Map()
const missionHeldLocks = new Set()
const missionLockSleeper = new Int32Array(new SharedArrayBuffer(4))

function sleepMissionSync(ms) {
  try {
    Atomics.wait(missionLockSleeper, 0, 0, ms)
  } catch {}
}

function normalizeCwdKey(cwd = '') {
  const norm = normalizeCwd(String(cwd || '').trim())
  if (!norm) return ''
  return process.platform === 'win32'
    ? norm.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
    : norm.replace(/\/+$/, '')
}

function cleanSid(raw) {
  return String(raw || '').trim()
}

function emptyMissionStore() {
  return {
    version: MISSION_STORE_VERSION,
    missions: {},
    sessionToMission: {},
  }
}

function normalizeHistoryEntry(raw) {
  if (!raw || typeof raw !== 'object') return null
  const sid = cleanSid(raw.sessionId)
  if (!sid) return null
  return {
    sessionId: sid,
    generation: Math.max(1, Math.round(Number(raw.generation) || 1)),
    boundAt: Number(raw.boundAt) || 0,
    retiredAt: Number(raw.retiredAt) || 0,
    status: ['active', 'retired', 'detached'].includes(raw.status) ? raw.status : 'retired',
    reason: str(raw.reason, '').slice(0, 64),
    ...(raw.handoffArchiveId ? { handoffArchiveId: str(raw.handoffArchiveId, '').slice(0, 80) } : {}),
  }
}

function normalizeMissionRecord(raw, idFallback = '') {
  if (!raw || typeof raw !== 'object') return null
  const id = cleanSid(raw.id || idFallback)
  if (!id) return null
  const history = Array.isArray(raw.sessionHistory)
    ? raw.sessionHistory.map(normalizeHistoryEntry).filter(Boolean).slice(-60)
    : []
  return {
    id,
    title: str(raw.title, '未命名任务线').slice(0, 120) || '未命名任务线',
    cwd: str(raw.cwd, '').slice(0, 500),
    workspaceId: str(raw.workspaceId, '').slice(0, 128),
    status: ['active', 'paused', 'completed', 'archived'].includes(raw.status) ? raw.status : 'active',
    archivedReason: str(raw.archivedReason, '').slice(0, 64),
    activeSessionId: cleanSid(raw.activeSessionId),
    generation: Math.max(0, Math.round(Number(raw.generation) || history.length || 0)),
    sessionHistory: history,
    createdAt: Number(raw.createdAt) || nowMs(),
    updatedAt: Number(raw.updatedAt) || nowMs(),
  }
}

function normalizeMissionStore(raw) {
  if (!raw || typeof raw !== 'object') return emptyMissionStore()
  const out = emptyMissionStore()
  if (raw.missions && typeof raw.missions === 'object') {
    for (const [k, v] of Object.entries(raw.missions)) {
      const rec = normalizeMissionRecord(v, k)
      if (rec) out.missions[rec.id] = rec
    }
  }
  if (raw.sessionToMission && typeof raw.sessionToMission === 'object') {
    for (const [sid, v] of Object.entries(raw.sessionToMission)) {
      const cleanS = cleanSid(sid)
      if (!cleanS || !v || typeof v !== 'object') continue
      const missionId = cleanSid(v.missionId)
      if (!missionId || !out.missions[missionId]) continue
      out.sessionToMission[cleanS] = {
        missionId,
        role: v.role === 'retired' ? 'retired' : 'active',
        generation: Math.max(1, Math.round(Number(v.generation) || 1)),
        updatedAt: Number(v.updatedAt) || 0,
      }
    }
  }
  return out
}

export function createMissionStore(deps) {
  const resolveRootSessionId = (...args) => deps.resolveRootSessionId(...args)
  const boardFile = (...args) => deps.boardFile(...args)
  const boardFileFor = (...args) => deps.boardFileFor(...args)
  const boardForSession = (...args) => deps.boardForSession(...args)
  const loadBoard = (...args) => deps.loadBoard(...args)
  const saveBoard = (...args) => deps.saveBoard(...args)
  const withBoardLock = (...args) => deps.withBoardLock(...args)
  const getSessionCwd = (...args) => (typeof deps.getSessionCwd === 'function' ? deps.getSessionCwd(...args) : '')
  const resolveWorkspaceIdForSession = (...args) => (
    typeof deps.resolveWorkspaceIdForSession === 'function' ? deps.resolveWorkspaceIdForSession(...args) : ''
  )
  const isInternalProfileCwd = (...args) => (
    typeof deps.isInternalProfileCwd === 'function' ? deps.isInternalProfileCwd(...args) : false
  )
  const sessionName = (...args) => (typeof deps.sessionName === 'function' ? deps.sessionName(...args) : '')

  function missionBindingsFile() {
    if (typeof boardFile === 'function') {
      return path.join(path.dirname(boardFile()), 'mission-bindings.json')
    }
    const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
    return path.join(home, 'chief', 'mission-bindings.json')
  }

  function atomicRenameSync(tmp, file) {
    let lastErr = null
    for (let attempt = 0; attempt < 8; attempt += 1) {
      try {
        fs.renameSync(tmp, file)
        return
      } catch (err) {
        lastErr = err
        const code = err && err.code
        if (code !== 'EPERM' && code !== 'EACCES' && code !== 'EBUSY' && code !== 'ENOENT') break
        if (code === 'ENOENT') {
          try { fs.mkdirSync(path.dirname(file), { recursive: true }) } catch {}
        }
        sleepMissionSync(2 + attempt * 2)
      }
    }
    try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp) } catch {}
    if (lastErr) throw lastErr
  }

  function loadMissionStore(file = missionBindingsFile()) {
    const entry = missionStoreCaches.get(file) || { mtime: -1, store: null }
    try {
      const stat = fs.statSync(file)
      if (entry.store && entry.mtime === stat.mtimeMs) return entry.store
      const parsed = normalizeMissionStore(JSON.parse(fs.readFileSync(file, 'utf8')))
      missionStoreCaches.set(file, { mtime: stat.mtimeMs, store: parsed })
      return parsed
    } catch {
      return entry.store && entry.mtime === -1 ? entry.store : emptyMissionStore()
    }
  }

  function saveMissionStore(storeObj, file = missionBindingsFile()) {
    const norm = normalizeMissionStore(storeObj)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    const tmp = `${file}.${process.pid}.${threadId}.${Date.now().toString(36)}.${Math.random().toString(36).slice(2, 8)}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(norm, null, 2), 'utf8')
    atomicRenameSync(tmp, file)
    let mtime = -1
    try { mtime = fs.statSync(file).mtimeMs } catch {}
    missionStoreCaches.set(file, { mtime, store: norm })
    return norm
  }

  function acquireMissionLock(file = missionBindingsFile()) {
    if (missionHeldLocks.has(file)) return () => {}
    const lock = file + '.lock'
    try { fs.mkdirSync(path.dirname(lock), { recursive: true }) } catch {}
    const deadline = Date.now() + MISSION_LOCK_WAIT_MS
    for (;;) {
      try {
        const fd = fs.openSync(lock, 'wx')
        try { fs.writeSync(fd, `${process.pid}:${threadId}`) } catch {}
        fs.closeSync(fd)
        missionHeldLocks.add(file)
        return () => {
          missionHeldLocks.delete(file)
          try { fs.unlinkSync(lock) } catch {}
        }
      } catch (err) {
        const code = err && err.code
        if (code === 'ENOENT' && Date.now() < deadline) {
          try { fs.mkdirSync(path.dirname(lock), { recursive: true }) } catch {}
          sleepMissionSync(2)
          continue
        }
        if (!err || !CONTENDED_CODES.has(code)) {
          missionHeldLocks.add(file)
          return () => missionHeldLocks.delete(file)
        }
        if (Date.now() >= deadline) {
          try { fs.unlinkSync(lock) } catch {}
          for (let i = 0; i < 2; i += 1) {
            try {
              const fd = fs.openSync(lock, 'wx')
              try { fs.writeSync(fd, `${process.pid}:${threadId}`) } catch {}
              fs.closeSync(fd)
              missionHeldLocks.add(file)
              return () => {
                missionHeldLocks.delete(file)
                try { fs.unlinkSync(lock) } catch {}
              }
            } catch { sleepMissionSync(2) }
          }
          missionHeldLocks.add(file)
          return () => missionHeldLocks.delete(file)
        }
        if (code === 'EEXIST') {
          try {
            const st = fs.statSync(lock)
            if (Date.now() - st.mtimeMs > MISSION_LOCK_STALE_MS) {
              fs.unlinkSync(lock)
              continue
            }
          } catch {}
        }
        sleepMissionSync(2 + Math.floor(Math.random() * 4))
      }
    }
  }

  function withMissionLock(run) {
    const file = missionBindingsFile()
    const release = acquireMissionLock(file)
    missionStoreCaches.delete(file)
    try {
      const store = loadMissionStore(file)
      return run(store, (nextStore) => saveMissionStore(nextStore || store, file))
    } finally {
      release()
    }
  }

  function resolvePhysicalRoot(sessionId = '') {
    const raw = cleanSid(sessionId)
    if (!raw || raw === 'global') return raw
    try {
      return cleanSid(resolveRootSessionId(raw)) || raw
    } catch {
      return raw
    }
  }

  /** Logical asset ruler: resolves mapped Mission ID, falling back verbatim to rootSid for legacy sessions (0 migration). */
  function resolveMissionId(sessionId = '') {
    const rootSid = resolvePhysicalRoot(sessionId)
    if (!rootSid || rootSid === 'global') return rootSid
    const store = loadMissionStore()
    if (store.missions[rootSid] && !store.sessionToMission[rootSid]) {
      return rootSid
    }
    const binding = store.sessionToMission[rootSid]
    return (binding && binding.missionId) ? binding.missionId : rootSid
  }

  function getSessionBinding(sessionId = '') {
    const rootSid = resolvePhysicalRoot(sessionId)
    if (!rootSid || rootSid === 'global') {
      return { rootSid, missionId: rootSid, isMapped: false, role: 'unmapped', retired: false, generation: 1, mission: null }
    }
    const store = loadMissionStore()
    const binding = store.sessionToMission[rootSid] || null
    if (!binding) {
      return { rootSid, missionId: rootSid, isMapped: false, role: 'unmapped', retired: false, generation: 1, mission: null }
    }
    const mission = store.missions[binding.missionId] || null
    return {
      rootSid,
      missionId: binding.missionId,
      isMapped: true,
      role: binding.role === 'retired' ? 'retired' : 'active',
      retired: binding.role === 'retired',
      generation: Number(binding.generation) || 1,
      mission,
    }
  }

  function isRetiredSession(sessionId = '') {
    const rootSid = resolvePhysicalRoot(sessionId)
    if (!rootSid || rootSid === 'global') return false
    const store = loadMissionStore()
    const binding = store.sessionToMission[rootSid]
    return Boolean(binding && binding.role === 'retired')
  }

  function deriveMissionTitle(runtime, rootSid, fallback = '') {
    try {
      const b = rootSid ? loadBoard(boardFileFor(rootSid)) : null
      const obj = str(b && b.objective, '').replace(/\s+/g, ' ').trim()
      if (obj) return obj.slice(0, 64)
    } catch {}
    const sName = str(sessionName(runtime, rootSid), '').trim()
    if (sName && !sName.startsWith('session-')) return sName.slice(0, 64)
    if (fallback) return str(fallback, '').slice(0, 64)
    return `任务线 ${rootSid.replace(/^session-/, '').slice(0, 8)}`
  }

  function resolveSafeCwd(runtime, sessionId) {
    const raw = str(getSessionCwd(runtime, sessionId), '').trim()
    if (!raw || isInternalProfileCwd(raw)) return ''
    return raw
  }

  /** Lazy zero-copy implicit mission registration: reuses rootSid as missionId so existing board/archives/river stay in place. */
  function ensureImplicitMissionForSession(runtime, sessionId, { title = '', reason = 'implicit_init' } = {}) {
    const rootSid = resolvePhysicalRoot(sessionId)
    if (!rootSid || rootSid === 'global') return null
    const existing = getSessionBinding(rootSid)
    if (existing.isMapped && existing.mission) return existing.mission
    const cwd = resolveSafeCwd(runtime, rootSid)
    const workspaceId = str(resolveWorkspaceIdForSession(runtime, rootSid), '').trim()
    const resolvedTitle = title || deriveMissionTitle(runtime, rootSid)
    const now = nowMs()
    return withMissionLock((store, commit) => {
      if (store.sessionToMission[rootSid] && store.missions[store.sessionToMission[rootSid].missionId]) {
        return store.missions[store.sessionToMission[rootSid].missionId]
      }
      const msn = normalizeMissionRecord({
        id: rootSid,
        title: resolvedTitle,
        cwd,
        workspaceId,
        status: 'active',
        activeSessionId: rootSid,
        generation: 1,
        sessionHistory: [{
          sessionId: rootSid,
          generation: 1,
          boundAt: now,
          retiredAt: 0,
          status: 'active',
          reason,
        }],
        createdAt: now,
        updatedAt: now,
      })
      store.missions[msn.id] = msn
      store.sessionToMission[rootSid] = {
        missionId: msn.id,
        role: 'active',
        generation: 1,
        updatedAt: now,
      }
      commit(store)
      return msn
    })
  }

  function createStandbyMission(runtime, { title = '', cwd = '', workspaceId = '', objective = '', fallbackSessionId = '' } = {}) {
    const now = nowMs()
    const missionId = `msn_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`
    const explicitCwd = str(cwd, '').trim()
    const explicitWsId = str(workspaceId, '').trim()
    const fbRoot = resolvePhysicalRoot(fallbackSessionId)
    const canFallback = Boolean(!explicitCwd && !explicitWsId && fbRoot && fbRoot !== 'global')
    const safeCwd = explicitCwd || (canFallback ? resolveSafeCwd(runtime, fbRoot) : '')
    const safeWsId = explicitWsId || (canFallback ? str(resolveWorkspaceIdForSession(runtime, fbRoot), '').trim() : '')
    const cleanTitle = str(title || objective, '').trim().slice(0, 64) || `任务线 ${missionId.slice(-6)}`
    const msn = withMissionLock((store, commit) => {
      const rec = normalizeMissionRecord({
        id: missionId,
        title: cleanTitle,
        cwd: safeCwd,
        workspaceId: safeWsId,
        status: 'active',
        activeSessionId: '',
        generation: 0,
        sessionHistory: [],
        createdAt: now,
        updatedAt: now,
      })
      store.missions[rec.id] = rec
      commit(store)
      return rec
    })
    const file = boardFileFor(msn.id)
    withBoardLock(file, () => {
      const b = loadBoard(file)
      if (objective && !b.objective) {
        b.objective = str(objective, '').slice(0, 2000)
        b.objectiveAt = now
        b.objectiveUpdatedAt = now
      }
      saveBoard(b, file)
    })
    return msn
  }

  /** Lock out retired physical battery from patrol/autoPilot/auto-continue/write-back without touching Mission river. */
  function retirePhysicalSession(oldSid, reason = 'retired') {
    const sid = cleanSid(oldSid)
    if (!sid || sid === 'global') return false
    try {
      mutateChiefState((state) => {
        const ws = ensureWorkspace(state, sid)
        if (!ws.config || typeof ws.config !== 'object') ws.config = emptyWorkspace().config || {}
        ws.config.sessionEnabled = false
        ws.config.runMode = 'off'
        ws.config.paceMode = 'stopped'
        ws.config.stopped = true
        ws.config.autoPilot = false
        ws.config.autoReview = false
        ws.config.tacticalModes = {
          ...(ws.config.tacticalModes && typeof ws.config.tacticalModes === 'object' ? ws.config.tacticalModes : {}),
          intervention: false,
        }
        ws.pendingApprovals = (Array.isArray(ws.pendingApprovals) ? ws.pendingApprovals : []).map((a) => (
          a && a.status === 'pending' ? { ...a, status: 'dismissed', decisionNote: `对话已归档 (${reason})`, decidedAt: nowMs() } : a
        ))
        ws.pendingElevation = null
      })
    } catch {}
    try {
      if (typeof deps.invalidateDigestCacheForSession === 'function') {
        deps.invalidateDigestCacheForSession(sid)
      }
    } catch {}
    try {
      if (deps.hostState && deps.hostState.liveToolActivity instanceof Map) {
        deps.hostState.liveToolActivity.delete(sid)
      }
    } catch {}
    return true
  }

  function resetNewBatteryPhysicalState(newSid) {
    const sid = cleanSid(newSid)
    if (!sid || sid === 'global') return
    activateChiefSession(sid, { force: true })
    try {
      mutateChiefState((state) => {
        const ws = ensureWorkspace(state, sid)
        const baseRg = emptyWorkspace().runtimeGuard
        ws.runtimeGuard = {
          ...baseRg,
          lastActivityAt: nowMs(),
        }
        ws.pendingApprovals = []
        ws.pendingElevation = null
        ws.chiefRiskAck = null
        ws.config = {
          ...(ws.config && typeof ws.config === 'object' ? ws.config : {}),
          sessionEnabled: true,
          paceMode: 'manual',
          runMode: 'off',
          stopped: false,
          autoPilot: false,
          autoReview: false,
          permissionMode: 'advisor',
          tacticalModes: {
            ...(ws.config && ws.config.tacticalModes ? ws.config.tacticalModes : {}),
            intervention: false,
          },
        }
      })
    } catch {}
  }

  function trySetHostSessionTitle(runtime, sid, title) {
    try {
      const titleSvc = runtime && typeof runtime.get === 'function' ? runtime.get('sessionTitle') : null
      if (!titleSvc) return
      if (typeof titleSvc.set === 'function') {
        void Promise.resolve(titleSvc.set(sid, title)).catch(() => {})
      } else if (typeof titleSvc.rename === 'function') {
        void Promise.resolve(titleSvc.rename(sid, title)).catch(() => {})
      }
    } catch {}
  }

  function bindSessionToMission(runtime, {
    missionId = '',
    sessionId = '',
    retirePrevious = true,
    reason = 'manual_bind',
    handoffArchiveId = '',
  } = {}) {
    const newRoot = resolvePhysicalRoot(sessionId)
    const mId = cleanSid(missionId)
    if (!mId || !newRoot || newRoot === 'global') {
      return { ok: false, error: '绑定任务线需要有效的任务线 ID 与对话会话 ID' }
    }
    const now = nowMs()
    const cwd = resolveSafeCwd(runtime, newRoot)
    const workspaceId = str(resolveWorkspaceIdForSession(runtime, newRoot), '').trim()

    let oldActive = ''
    let updatedMission = null
    let newGeneration = 1

    const lockOut = withMissionLock((store, commit) => {
      const msn = store.missions[mId]
      if (!msn) return { ok: false, error: `未找到任务线：${mId}` }

      const prevBind = store.sessionToMission[newRoot]
      if (prevBind && prevBind.missionId && prevBind.missionId !== mId && store.missions[prevBind.missionId]) {
        const prevMsn = store.missions[prevBind.missionId]
        if (prevMsn.activeSessionId === newRoot) prevMsn.activeSessionId = ''
        for (const h of prevMsn.sessionHistory) {
          if (h.sessionId === newRoot && h.status === 'active') {
            h.status = 'detached'
            h.retiredAt = now
          }
        }
        prevMsn.updatedAt = now
      }

      oldActive = cleanSid(msn.activeSessionId)
      if (oldActive && oldActive !== newRoot && retirePrevious !== false) {
        let oldGen = Math.max(1, msn.generation || 1)
        for (const h of msn.sessionHistory) {
          if (h.sessionId === oldActive && h.status === 'active') {
            h.status = 'retired'
            h.retiredAt = now
            h.reason = reason
            if (handoffArchiveId) h.handoffArchiveId = handoffArchiveId
            oldGen = h.generation
          }
        }
        store.sessionToMission[oldActive] = {
          missionId: msn.id,
          role: 'retired',
          generation: oldGen,
          updatedAt: now,
        }
      }

      newGeneration = Math.max(1, (Number(msn.generation) || 0) + (oldActive === newRoot ? 0 : 1))
      msn.activeSessionId = newRoot
      msn.generation = newGeneration
      if (cwd && !msn.cwd) msn.cwd = cwd
      if (workspaceId && !msn.workspaceId) msn.workspaceId = workspaceId
      if (msn.status === 'paused' || msn.status === 'completed') msn.status = 'active'
      msn.updatedAt = now

      const alreadyActive = msn.sessionHistory.find(h => h.sessionId === newRoot && h.status === 'active')
      if (!alreadyActive) {
        msn.sessionHistory.push({
          sessionId: newRoot,
          generation: newGeneration,
          boundAt: now,
          retiredAt: 0,
          status: 'active',
          reason,
          ...(handoffArchiveId ? { handoffArchiveId } : {}),
        })
      }
      store.sessionToMission[newRoot] = {
        missionId: msn.id,
        role: 'active',
        generation: newGeneration,
        updatedAt: now,
      }
      commit(store)
      updatedMission = { ...msn }
      return { ok: true }
    })

    if (!lockOut || !lockOut.ok) return lockOut

    if (oldActive && oldActive !== newRoot && retirePrevious !== false) {
      retirePhysicalSession(oldActive, reason)
    }
    resetNewBatteryPhysicalState(newRoot)
    trySetHostSessionTitle(runtime, newRoot, `${updatedMission.title} · #${newGeneration}`)
    emitChiefLifecycleEvent('chief:mission-switched', {
      missionId: updatedMission.id,
      oldSessionId: oldActive,
      newSessionId: newRoot,
      generation: newGeneration,
      reason,
    })
    return {
      ok: true,
      mission: updatedMission,
      oldSessionId: oldActive,
      newSessionId: newRoot,
      generation: newGeneration,
    }
  }

  function createIndependentMissionForSession(runtime, sessionId, title = '') {
    const rootSid = resolvePhysicalRoot(sessionId)
    if (!rootSid || rootSid === 'global') {
      return { ok: false, error: '需要有效会话 ID 才能另开独立任务线' }
    }
    const curBinding = getSessionBinding(rootSid)
    if (curBinding.isMapped && curBinding.missionId === rootSid && curBinding.mission) {
      if (title) renameMission(curBinding.missionId, title)
      return { ok: true, mission: getMission(curBinding.missionId), created: false }
    }
    if (!curBinding.isMapped) {
      const msn = ensureImplicitMissionForSession(runtime, rootSid, {
        title: title || deriveMissionTitle(runtime, rootSid),
        reason: 'independent_mission',
      })
      if (msn) activateChiefSession(rootSid, { force: true })
      return { ok: Boolean(msn), mission: msn, created: true }
    }
    const cwd = resolveSafeCwd(runtime, rootSid)
    const workspaceId = str(resolveWorkspaceIdForSession(runtime, rootSid), '').trim()
    const msn = createStandbyMission(runtime, {
      title: title || deriveMissionTitle(runtime, rootSid, `独立任务线 · ${rootSid.replace(/^session-/, '').slice(0, 6)}`),
      cwd,
      workspaceId,
    })
    const bound = bindSessionToMission(runtime, {
      missionId: msn.id,
      sessionId: rootSid,
      retirePrevious: false,
      reason: 'independent_mission',
    })
    return bound && bound.ok
      ? { ok: true, mission: bound.mission, created: true }
      : bound
  }

  function collectHostArchivedSessionIds(runtime) {
    const out = new Set()
    try {
      const wr = runtime && typeof runtime.get === 'function' ? runtime.get('workspaceRegistry') : null
      if (!wr) return out
      for (const archSid of Array.isArray(wr.archivedSessionIds) ? wr.archivedSessionIds : []) {
        const clean = cleanSid(archSid)
        if (clean) out.add(clean)
      }
      if (typeof wr.list === 'function') {
        const wsList = wr.list()
        for (const ws of Array.isArray(wsList) ? wsList : []) {
          if (!ws) continue
          for (const archSid of Array.isArray(ws.archivedSessionIds) ? ws.archivedSessionIds : []) {
            const clean = cleanSid(archSid)
            if (clean) out.add(clean)
          }
        }
      }
    } catch {}
    return out
  }

  function collectMissionSessionIds(msn) {
    const out = []
    const seen = new Set()
    const add = (raw) => {
      const sid = cleanSid(raw)
      if (!sid || sid === 'global' || seen.has(sid)) return
      seen.add(sid)
      out.push(sid)
    }
    if (!msn || typeof msn !== 'object') return out
    add(msn.activeSessionId)
    for (const h of Array.isArray(msn.sessionHistory) ? msn.sessionHistory : []) {
      if (h && h.status !== 'detached') add(h.sessionId)
    }
    return out
  }

  function reconcileHostArchivedMissions(runtime) {
    if (!runtime || typeof runtime.get !== 'function') return
    let wr = null
    let sessSvc = null
    try {
      wr = runtime.get('workspaceRegistry')
      sessSvc = runtime.get('sessions')
    } catch {}
    if (!wr) return

    const archivedSet = collectHostArchivedSessionIds(runtime)
    const knownActiveSet = new Set()
    try {
      if (typeof wr.list === 'function') {
        const wsList = wr.list()
        for (const ws of Array.isArray(wsList) ? wsList : []) {
          if (!ws) continue
          for (const sid of Array.isArray(ws.sessionIds) ? ws.sessionIds : []) {
            const clean = cleanSid(sid)
            if (clean && !archivedSet.has(clean)) knownActiveSet.add(clean)
          }
        }
      }
    } catch {}
    try {
      if (sessSvc && typeof sessSvc.list === 'function') {
        const list = sessSvc.list()
        for (const s of Array.isArray(list) ? list : []) {
          const sid = cleanSid(s && (s.id || s.sessionId))
          if (sid && !archivedSet.has(sid)) knownActiveSet.add(sid)
        }
      }
    } catch {}

    const canRestoreActive = (sid) => {
      if (!sid || archivedSet.has(sid)) return false
      if (knownActiveSet.has(sid)) return true
      if (sessSvc && typeof sessSvc.get === 'function') {
        try { if (sessSvc.get(sid)) return true } catch {}
      }
      return knownActiveSet.size === 0
    }

    const snapStore = loadMissionStore()
    let needsMutation = false
    for (const m of Object.values(snapStore.missions || {})) {
      if (!m) continue
      const activeSid = cleanSid(m.activeSessionId)
      if (!activeSid) continue
      if (m.status === 'active' && archivedSet.has(activeSid)) {
        needsMutation = true
        break
      }
      if (m.status === 'archived' && m.archivedReason === 'host_session_archived' && canRestoreActive(activeSid)) {
        needsMutation = true
        break
      }
    }
    if (!needsMutation) return

    const retireSids = []
    const restoreSids = []
    const now = nowMs()
    withMissionLock((store, commit) => {
      let changed = false
      for (const m of Object.values(store.missions || {})) {
        if (!m) continue
        const activeSid = cleanSid(m.activeSessionId)
        if (!activeSid) continue
        if (m.status === 'active' && archivedSet.has(activeSid)) {
          m.status = 'archived'
          m.archivedReason = 'host_session_archived'
          m.updatedAt = now
          if (Array.isArray(m.sessionHistory)) {
            for (const h of m.sessionHistory) {
              if (h && h.sessionId === activeSid && h.status === 'active') {
                h.status = 'retired'
                h.retiredAt = now
                h.reason = 'host_session_archived'
              }
            }
          }
          retireSids.push(activeSid)
          changed = true
        } else if (m.status === 'archived' && m.archivedReason === 'host_session_archived' && canRestoreActive(activeSid)) {
          m.status = 'active'
          m.archivedReason = ''
          m.updatedAt = now
          if (Array.isArray(m.sessionHistory)) {
            for (const h of m.sessionHistory) {
              if (h && h.sessionId === activeSid && h.status === 'retired' && h.reason === 'host_session_archived') {
                h.status = 'active'
                h.retiredAt = 0
                h.reason = 'host_session_unarchived'
              }
            }
          }
          restoreSids.push(activeSid)
          changed = true
        }
      }
      if (changed) commit(store)
    })

    for (const sid of retireSids) {
      retirePhysicalSession(sid, 'host_session_archived')
    }
    for (const sid of restoreSids) {
      try {
        activateChiefSession(sid, { force: true })
        mutateChiefState((state) => {
          const ws = ensureWorkspace(state, sid)
          if (ws && ws.config && typeof ws.config === 'object') {
            ws.config.sessionEnabled = true
            ws.config.stopped = false
            if (ws.config.paceMode === 'stopped') ws.config.paceMode = 'manual'
          }
        })
      } catch {}
    }
  }

  function renameMission(missionId, title, runtime = null) {
    const mId = cleanSid(missionId)
    const cleanTitle = str(title, '').replace(/\s+/g, ' ').trim().slice(0, 120)
    if (!mId || !cleanTitle) return { ok: false, error: '任务线 ID 或标题不能为空' }
    const out = withMissionLock((store, commit) => {
      const msn = store.missions[mId]
      if (!msn) return { ok: false, error: `未找到任务线：${mId}` }
      msn.title = cleanTitle
      msn.updatedAt = nowMs()
      commit(store)
      return { ok: true, mission: { ...msn } }
    })
    if (out && out.ok && runtime && out.mission && out.mission.activeSessionId) {
      const gen = Math.max(1, Number(out.mission.generation) || 1)
      trySetHostSessionTitle(runtime, out.mission.activeSessionId, `${cleanTitle} · #${gen}`)
    }
    return out
  }

  function setMissionStatus(missionId, status, runtime = null) {
    const mId = cleanSid(missionId)
    if (!['active', 'paused', 'completed', 'archived'].includes(status)) {
      return { ok: false, error: '无效的任务线状态' }
    }
    let prevStatus = ''
    let sessionIds = []
    const out = withMissionLock((store, commit) => {
      const msn = store.missions[mId]
      if (!msn) return { ok: false, error: `未找到任务线：${mId}` }
      prevStatus = msn.status
      sessionIds = collectMissionSessionIds(msn)
      msn.status = status
      msn.archivedReason = status === 'archived' ? 'manual' : ''
      const now = nowMs()
      if (Array.isArray(msn.sessionHistory)) {
        if (status === 'archived') {
          for (const h of msn.sessionHistory) {
            if (h && h.status === 'active') {
              h.status = 'retired'
              h.retiredAt = now
              h.reason = 'mission_archived'
            }
          }
        } else if (prevStatus === 'archived' && status === 'active' && msn.activeSessionId) {
          for (const h of msn.sessionHistory) {
            if (h && h.sessionId === msn.activeSessionId && h.status === 'retired') {
              h.status = 'active'
              h.retiredAt = 0
              h.reason = 'mission_unarchived'
            }
          }
        }
      }
      msn.updatedAt = now
      commit(store)
      return { ok: true, mission: { ...msn } }
    })
    if (!out || !out.ok) return out

    const activeSid = cleanSid(out.mission && out.mission.activeSessionId)
    if (status === 'archived') {
      for (const sid of sessionIds) {
        retirePhysicalSession(sid, 'mission_archived')
      }
      if (runtime && typeof runtime.get === 'function') {
        try {
          const wr = runtime.get('workspaceRegistry')
          const ctrl = runtime.get('sessionController')
          for (const sid of sessionIds) {
            if (wr && typeof wr.archiveSession === 'function') {
              void Promise.resolve(wr.archiveSession(sid)).catch(() => {})
            } else if (ctrl && typeof ctrl.archiveSession === 'function') {
              void Promise.resolve(ctrl.archiveSession(sid)).catch(() => {})
            }
          }
        } catch {}
      }
    } else if (prevStatus === 'archived' && status === 'active' && activeSid) {
      try {
        activateChiefSession(activeSid, { force: true })
        mutateChiefState((state) => {
          const ws = ensureWorkspace(state, activeSid)
          if (ws && ws.config && typeof ws.config === 'object') {
            ws.config.sessionEnabled = true
            ws.config.stopped = false
            if (ws.config.paceMode === 'stopped') ws.config.paceMode = 'manual'
          }
        })
      } catch {}
      if (runtime && typeof runtime.get === 'function') {
        try {
          const wr = runtime.get('workspaceRegistry')
          const ctrl = runtime.get('sessionController')
          if (wr && typeof wr.unarchiveSession === 'function') {
            void Promise.resolve(wr.unarchiveSession(activeSid)).catch(() => {})
          } else if (ctrl && typeof ctrl.unarchiveSession === 'function') {
            void Promise.resolve(ctrl.unarchiveSession(activeSid)).catch(() => {})
          }
        } catch {}
      }
    }

    return {
      ...out,
      prevStatus,
      sessionIds,
      activeSessionId: activeSid,
    }
  }

  function removeMission(missionId) {
    const mId = cleanSid(missionId)
    if (!mId) return { ok: false, error: '任务线 ID 不能为空' }
    let removedSids = []
    let retiredSids = []
    const out = withMissionLock((store, commit) => {
      const msn = store.missions[mId]
      if (!msn) return { ok: false, error: `未找到任务线：${mId}` }
      removedSids = collectMissionSessionIds(msn)
      if (msn.status === 'archived') {
        retiredSids = removedSids.slice()
      } else {
        retiredSids = (Array.isArray(msn.sessionHistory) ? msn.sessionHistory : [])
          .filter(h => h && h.status === 'retired' && cleanSid(h.sessionId) && cleanSid(h.sessionId) !== cleanSid(msn.activeSessionId))
          .map(h => cleanSid(h.sessionId))
      }
      delete store.missions[mId]
      for (const [sid, binding] of Object.entries(store.sessionToMission || {})) {
        if (binding && binding.missionId === mId) {
          delete store.sessionToMission[sid]
        }
      }
      commit(store)
      return { ok: true, removedId: mId }
    })
    if (out && out.ok) {
      for (const sid of retiredSids) {
        retirePhysicalSession(sid, 'mission_removed')
      }
    }
    return { ...out, sessionIds: removedSids }
  }

  function getMission(missionId) {
    const mId = cleanSid(missionId)
    if (!mId) return null
    const store = loadMissionStore()
    return store.missions[mId] ? { ...store.missions[mId] } : null
  }

  const LIVE_TOOL_STALE_MS = 10 * 60_000
  const LIVE_PULSE_RECENT_MS = 15 * 60_000

  function inspectHostSessionMeta(runtime, sid) {
    const clean = cleanSid(sid)
    if (!clean || clean === 'global') {
      return { exists: false, known: false, blank: false, seq: 0, hasMessages: false, updatedAt: 0 }
    }
    let s = null
    try {
      const sessSvc = runtime && typeof runtime.get === 'function' ? runtime.get('sessions') : null
      if (sessSvc && typeof sessSvc.get === 'function') {
        s = sessSvc.get(clean) || null
      }
      if (!s && sessSvc && sessSvc.list && typeof sessSvc.list.getSnapshot === 'function') {
        const snap = sessSvc.list.getSnapshot()
        s = snap && snap.byId ? (snap.byId[clean] || null) : null
      }
      if (!s && sessSvc && typeof sessSvc.list === 'function') {
        const list = sessSvc.list()
        if (Array.isArray(list)) s = list.find(item => item && cleanSid(item.id) === clean) || null
      }
    } catch {}
    const seq = Number(s && (s.seq ?? s.messageCount)) || 0
    const known = Boolean(s)
    const blank = Boolean(s && s.blank === true)
    const hasMessages = Boolean(s && !blank && seq > 0)
    return {
      exists: known,
      known,
      blank,
      seq,
      hasMessages,
      updatedAt: Number(s && s.updatedAt) || 0,
    }
  }

  function detectLiveSessionActivity(runtime, sid) {
    const clean = cleanSid(sid)
    if (!clean || clean === 'global') {
      return { running: false, status: 'standby', lastTool: '', lastTarget: '', toolCalls: 0, updatedAt: 0 }
    }
    let ag = null
    try {
      const agentsSvc = runtime && typeof runtime.get === 'function' ? runtime.get('agents') : null
      if (agentsSvc && typeof agentsSvc.get === 'function') {
        ag = agentsSvc.get(clean) || null
      }
      if (!ag && agentsSvc && typeof agentsSvc.list === 'function') {
        const list = agentsSvc.list()
        if (Array.isArray(list)) ag = list.find(a => a && String(a.id || '').trim() === clean) || null
      }
    } catch {}
    const agentRunning = Boolean(ag && (ag.status === 'running' || ag.running === true || ag.busy === true))
    const actMap = deps.hostState && deps.hostState.liveToolActivity instanceof Map ? deps.hostState.liveToolActivity : null
    const act = actMap ? actMap.get(clean) : null
    const updatedAt = Number(act && act.updatedAt) || 0
    const toolRunning = Boolean(act && act.running === true && (!updatedAt || (nowMs() - updatedAt) < LIVE_TOOL_STALE_MS))
    const running = agentRunning || toolRunning
    return {
      running,
      status: running ? 'running' : (ag ? 'idle' : 'standby'),
      lastTool: toolRunning ? str(act && act.lastTool, '').slice(0, 40) : '',
      lastTarget: toolRunning ? str(act && act.lastTarget, '').slice(0, 60) : '',
      toolCalls: Number(act && act.toolCalls) || 0,
      updatedAt,
    }
  }

  function extractMissionBoardSummary(board) {
    const emptyCounts = { done: 0, doing: 0, blocked: 0, todo: 0, total: 0 }
    if (!board || typeof board !== 'object') {
      return {
        objective: '',
        progress: { done: 0, total: 0, pct: 0 },
        counts: emptyCounts,
        openTasks: 0,
        totalTasks: 0,
        planDone: 0,
        planCount: 0,
        cursorStep: '',
        activeTasks: [],
      }
    }
    const tasks = Array.isArray(board.tasks) ? board.tasks : []
    let doneCount = 0
    let doingCount = 0
    let blockedCount = 0
    let todoCount = 0
    const doingItems = []
    const blockedItems = []
    const todoItems = []
    for (const t of tasks) {
      if (!t) continue
      const st = String(t.status || 'todo').toLowerCase()
      if (st === 'done' || st === 'completed') {
        doneCount += 1
      } else if (st === 'doing' || st === 'in_progress') {
        doingCount += 1
        doingItems.push({ id: str(t.id, ''), title: str(t.title, '').slice(0, 80), status: 'doing', owner: str(t.owner, '').slice(0, 24) })
      } else if (st === 'blocked') {
        blockedCount += 1
        blockedItems.push({ id: str(t.id, ''), title: str(t.title, '').slice(0, 80), status: 'blocked', owner: str(t.owner, '').slice(0, 24) })
      } else {
        todoCount += 1
        todoItems.push({ id: str(t.id, ''), title: str(t.title, '').slice(0, 80), status: 'todo', owner: str(t.owner, '').slice(0, 24) })
      }
    }
    const totalCount = tasks.length
    const plan = Array.isArray(board.plan) ? board.plan : []
    const planDone = plan.filter(s => s && s.done).length
    const openTasks = doingCount + blockedCount + todoCount
    const activeTasks = [...doingItems, ...blockedItems, ...todoItems].slice(0, 3)
    return {
      objective: str(board.objective, '').slice(0, 200),
      progress: {
        done: doneCount,
        total: totalCount,
        pct: totalCount ? Math.round((doneCount / totalCount) * 100) : 0,
      },
      counts: {
        done: doneCount,
        doing: doingCount,
        blocked: blockedCount,
        todo: todoCount,
        total: totalCount,
      },
      openTasks,
      totalTasks: totalCount,
      planDone,
      planCount: plan.length,
      cursorStep: str(board.cursor && board.cursor.step, '').slice(0, 100),
      activeTasks,
    }
  }

  function readLeadModelShort(runtime, sid) {
    if (!sid || !runtime || typeof runtime.get !== 'function') return ''
    try {
      const agentsSvc = runtime.get('agents')
      const ag = agentsSvc && typeof agentsSvc.get === 'function' ? agentsSvc.get(sid) : null
      if (!ag || typeof ag !== 'object') return ''
      let raw = ''
      if (ag.model && typeof ag.model.current === 'function') {
        const cur = ag.model.current()
        raw = str(cur && (cur.id || cur.modelId || cur.ref || cur.name), '').trim()
      }
      if (!raw && ag.session && ag.session.modelSelection && typeof ag.session.modelSelection.modelId === 'string') {
        raw = ag.session.modelSelection.modelId.trim()
      }
      if (!raw && ag.session && typeof ag.session.requestHeader === 'function') {
        const hdr = ag.session.requestHeader()
        raw = str(hdr && (hdr.model || (hdr.config && hdr.config.model)), '').trim()
      }
      if (!raw) return ''
      const short = raw.includes('/') ? raw.split('/').pop() : raw
      return String(short || '').slice(0, 32)
    } catch {
      return ''
    }
  }

  function buildMissionTeamSnapshot(runtime, msn, activeSid, boardObj) {
    const fallback = {
      config: {
        permissionMode: 'advisor',
        runMode: 'off',
        sessionEnabled: false,
        advisorEnabled: false,
        advisorModel: '',
        thinkingEffort: 'auto',
        teamEffortMode: 'auto',
        safetyGuard: true,
        leadModel: '',
        squadLocked: false,
      },
      subagents: [],
      archivedSubagentsCount: 0,
      peers: [],
      enrolledHarnesses: [],
    }
    try {
      const targetSid = activeSid || (msn && msn.id) || ''
      const chiefSt = loadChiefState()
      const effCfg = resolveWorkspaceConfig(chiefSt, targetSid)
      const advRef = str(effCfg && effCfg.modelRef, '').trim()
      const advShort = advRef ? String(advRef.includes('/') ? advRef.split('/').pop() : advRef).slice(0, 32) : ''
      const activeWsCfg = chiefSt && chiefSt.workspaces && activeSid && chiefSt.workspaces[activeSid]
        ? chiefSt.workspaces[activeSid].config
        : null
      const ws = chiefSt && chiefSt.workspaces
        ? (chiefSt.workspaces[activeSid] || chiefSt.workspaces[msn && msn.id] || null)
        : null
      const archivedSubagentsCount = Array.isArray(ws && ws.archivedSubagents) ? ws.archivedSubagents.length : 0

      let subagents = []
      if (activeSid && typeof deps.getSubagentRoster === 'function') {
        try {
          const rawRoster = deps.getSubagentRoster(runtime, activeSid, boardObj || emptyBoard())
          subagents = (Array.isArray(rawRoster) ? rawRoster : [])
            .filter(a => a && a.name && a.name !== 'lead')
            .slice(0, 12)
            .map(a => ({
              id: str(a.id, ''),
              name: str(a.name, '').slice(0, 48),
              parentId: str(a.parentId, ''),
              status: str(a.status, 'inactive'),
              reasoningEffort: str(a.reasoningEffort, ''),
              effortLocked: Boolean(a.effortLocked),
              mode: str(a.mode, ''),
              description: str(a.description, '').slice(0, 80),
              tasksCount: Array.isArray(a.tasks) ? a.tasks.length : 0,
              stale: Boolean(a.stale),
            }))
        } catch {}
      }

      let peers = []
      let enrolledHarnesses = []
      let squadLocked = false
      if (activeSid && typeof deps.linkedPeersForSession === 'function') {
        try {
          const linkedInfo = deps.linkedPeersForSession(runtime, activeSid)
          if (linkedInfo && typeof linkedInfo === 'object') {
            const rawPeers = Array.isArray(linkedInfo.linkedPeersProgress) ? linkedInfo.linkedPeersProgress : []
            peers = rawPeers.slice(0, 8).map(p => ({
              sessionId: str(p.rootId, ''),
              name: str(p.name, '').slice(0, 48),
              title: str(p.name, '').slice(0, 48),
              kind: 'peer',
              running: p.status === 'running',
              cursorStep: str(p.cursorStep, '').slice(0, 60),
              progressSummary: str(p.progressSummary, '').slice(0, 60),
            }))
            const squad = linkedInfo.bubbleSquad || {}
            squadLocked = Boolean(squad.locked)
            const rawHarnesses = Array.isArray(squad.enrolledHarnesses) ? squad.enrolledHarnesses : []
            enrolledHarnesses = rawHarnesses.slice(0, 6).map(hz => ({
              provider: str(hz.provider, ''),
              label: str(hz.label || hz.provider, ''),
              role: str(hz.role, ''),
              running: Boolean(hz.running),
              configured: Boolean(hz.configured),
            }))
          }
        } catch {}
      }

      return {
        config: {
          permissionMode: str(effCfg && effCfg.permissionMode, 'advisor'),
          runMode: str(effCfg && effCfg.runMode, 'off'),
          sessionEnabled: Boolean(activeWsCfg && activeWsCfg.sessionEnabled === true),
          advisorEnabled: Boolean(effCfg && effCfg.advisorEffectiveEnabled),
          advisorModel: advShort,
          thinkingEffort: str(effCfg && effCfg.thinkingEffort, 'auto'),
          teamEffortMode: str(effCfg && effCfg.teamEffortMode, 'auto'),
          safetyGuard: Boolean(effCfg && effCfg.tacticalModes && effCfg.tacticalModes.safetyGuardEnabled !== false),
          leadModel: readLeadModelShort(runtime, activeSid),
          squadLocked,
        },
        subagents,
        archivedSubagentsCount,
        peers,
        enrolledHarnesses,
      }
    } catch {
      return fallback
    }
  }

  function summarizeMission(runtime, msn) {
    if (!msn) return null
    let boardObj = null
    let boardSummary = extractMissionBoardSummary(null)
    try {
      boardObj = boardForSession(boardFileFor(msn.id))
      boardSummary = extractMissionBoardSummary(boardObj)
    } catch {}
    const activeSid = cleanSid(msn.activeSessionId)
    const liveState = activeSid
      ? detectLiveSessionActivity(runtime, activeSid)
      : { running: false, status: 'standby', lastTool: '', lastTarget: '', toolCalls: 0, updatedAt: 0 }
    const activeMeta = inspectHostSessionMeta(runtime, activeSid)
    const rawHistory = Array.isArray(msn.sessionHistory) ? msn.sessionHistory : []
    let latestHandoffArchiveId = ''
    for (let i = rawHistory.length - 1; i >= 0; i -= 1) {
      if (rawHistory[i] && rawHistory[i].handoffArchiveId) {
        latestHandoffArchiveId = str(rawHistory[i].handoffArchiveId, '')
        break
      }
    }
    const recentOffset = Math.max(0, rawHistory.length - 6)
    const enrichedHistory = rawHistory.map((h, idx) => {
      if (!h || idx < recentOffset) return h
      const hMeta = inspectHostSessionMeta(runtime, h.sessionId)
      return {
        ...h,
        hasMessages: hMeta.hasMessages,
        seq: hMeta.seq,
      }
    })
    const segments = enrichedHistory.map(h => {
      const segSid = cleanSid(h.sessionId)
      const isSegActive = Boolean(activeSid && segSid === activeSid && h.status === 'active')
      const segTitle = segSid ? str(sessionName(runtime, segSid), '').trim() : ''
      return {
        sessionId: segSid,
        generation: Math.max(1, Math.round(Number(h.generation) || 1)),
        status: isSegActive ? 'active' : (h.status || 'retired'),
        title: segTitle,
        hasMessages: Boolean(h.hasMessages),
        seq: Number(h.seq) || 0,
        boundAt: Number(h.boundAt) || 0,
        retiredAt: Number(h.retiredAt) || 0,
        updatedAt: isSegActive ? Math.max(Number(liveState.updatedAt) || 0, Number(activeMeta.updatedAt) || 0, Number(h.boundAt) || 0) : (Number(h.retiredAt) || Number(h.boundAt) || 0),
        handoffArchiveId: str(h.handoffArchiveId, ''),
        isActive: isSegActive,
        running: isSegActive ? Boolean(liveState.running) : false,
        lastTool: isSegActive ? str(liveState.lastTool, '') : '',
      }
    })
    if (activeSid && !segments.some(s => s.sessionId === activeSid)) {
      const segTitle = str(sessionName(runtime, activeSid), '').trim()
      segments.push({
        sessionId: activeSid,
        generation: Math.max(1, Number(msn.generation) || 1),
        status: 'active',
        title: segTitle,
        hasMessages: Boolean(activeMeta.hasMessages),
        seq: Number(activeMeta.seq) || 0,
        boundAt: Number(msn.createdAt) || 0,
        retiredAt: 0,
        updatedAt: Math.max(Number(liveState.updatedAt) || 0, Number(activeMeta.updatedAt) || 0, Number(msn.updatedAt) || 0),
        handoffArchiveId: '',
        isActive: true,
        running: Boolean(liveState.running),
        lastTool: str(liveState.lastTool, ''),
      })
    }
    const hostArchivedSet = collectHostArchivedSessionIds(runtime)
    for (const seg of segments) {
      seg.hostArchived = Boolean(seg.sessionId && hostArchivedSet.has(seg.sessionId))
      if (seg.hostArchived) seg.running = false
    }
    segments.sort((a, b) => (a.generation - b.generation) || (a.boundAt - b.boundAt))
    const allSessionsHostArchived = Boolean(segments.length > 0 && segments.every(s => s.hostArchived))
    const teamSnapshot = buildMissionTeamSnapshot(runtime, msn, activeSid, boardObj)
    return {
      ...msn,
      sessionHistory: enrichedHistory,
      segments,
      allSessionsHostArchived,
      teamSnapshot,
      objective: boardSummary.objective,
      activeSessionTitle: activeSid ? (str(sessionName(runtime, activeSid), '').trim() || activeSid) : '',
      activeSessionHasMessages: activeMeta.hasMessages,
      activeSessionBlank: activeMeta.known ? activeMeta.blank : false,
      activeSessionSeq: activeMeta.seq,
      latestHandoffArchiveId,
      boardSummary,
      liveState,
      retiredCount: rawHistory.filter(h => h && h.status === 'retired').length,
    }
  }

  function listLiveSessionPulse(runtime, excludeSessionId = '') {
    const excludeRoot = resolvePhysicalRoot(excludeSessionId)
    const candidateSids = []
    const seen = new Set()
    const pushSid = (rawSid) => {
      const s = cleanSid(rawSid)
      if (!s || s === 'global' || seen.has(s)) return
      const rootSid = resolvePhysicalRoot(s)
      if (!rootSid || rootSid !== s || seen.has(rootSid)) return
      if (excludeRoot && rootSid === excludeRoot) return
      seen.add(rootSid)
      candidateSids.push(rootSid)
    }

    const sessionMetaMap = new Map()
    const archivedSet = new Set()
    try {
      const sessSvc = runtime && typeof runtime.get === 'function' ? runtime.get('sessions') : null
      const sList = sessSvc && typeof sessSvc.list === 'function' ? sessSvc.list() : []
      for (const s of Array.isArray(sList) ? sList : []) {
        if (!s || !s.id) continue
        const sid = cleanSid(s.id)
        sessionMetaMap.set(sid, s)
        const hdr = s.header && typeof s.header === 'object' ? s.header : null
        const isSub = Boolean(s.parentId || s.subagent || s.isSubagent || (hdr && (hdr.parentId || hdr.subagent)))
        const isHidden = Boolean(s.hidden || s.blank === true || (hdr && hdr.hidden))
        if (!isSub && !isHidden) pushSid(sid)
      }
    } catch {}

    try {
      const agentsSvc = runtime && typeof runtime.get === 'function' ? runtime.get('agents') : null
      const aList = agentsSvc && typeof agentsSvc.list === 'function' ? agentsSvc.list() : []
      for (const ag of Array.isArray(aList) ? aList : []) {
        if (!ag || !ag.id) continue
        const sid = cleanSid(ag.id)
        const hdr = ag.header && typeof ag.header === 'object' ? ag.header : null
        const isSub = Boolean(ag.parentId || ag.subagent || ag.isSubagent || (hdr && (hdr.parentId || hdr.subagent)))
        if (!isSub) pushSid(sid)
      }
    } catch {}

    const now = nowMs()
    const actMap = deps.hostState && deps.hostState.liveToolActivity instanceof Map ? deps.hostState.liveToolActivity : null
    if (actMap) {
      for (const [sid, act] of actMap.entries()) {
        if (!act) continue
        const updated = Number(act.updatedAt) || 0
        if (act.running === true || (updated > 0 && (now - updated) < LIVE_PULSE_RECENT_MS)) {
          pushSid(sid)
        }
      }
    }

    try {
      const wr = runtime && typeof runtime.get === 'function' ? runtime.get('workspaceRegistry') : null
      const sessSvc = runtime && typeof runtime.get === 'function' ? runtime.get('sessions') : null
      if (wr) {
        for (const archSid of Array.isArray(wr.archivedSessionIds) ? wr.archivedSessionIds : []) {
          archivedSet.add(cleanSid(archSid))
        }
        if (typeof wr.list === 'function') {
          const wsList = wr.list()
          for (const ws of Array.isArray(wsList) ? wsList : []) {
            if (!ws) continue
            for (const archSid of Array.isArray(ws.archivedSessionIds) ? ws.archivedSessionIds : []) {
              archivedSet.add(cleanSid(archSid))
            }
            for (const sid of Array.isArray(ws.sessionIds) ? ws.sessionIds : []) {
              if (candidateSids.length >= 40) break
              const cs = cleanSid(sid)
              if (!cs || archivedSet.has(cs)) continue
              if (sessSvc && typeof sessSvc.get === 'function' && !sessSvc.get(cs) && !(actMap && actMap.has(cs))) {
                continue
              }
              pushSid(cs)
            }
          }
        }
      }
    } catch {}

    const results = []
    for (const rootSid of candidateSids) {
      if (archivedSet.has(rootSid)) continue
      const binding = getSessionBinding(rootSid)
      if (binding.retired) continue
      const sessInfo = sessionMetaMap.get(rootSid) || null
      const sessMeta = inspectHostSessionMeta(runtime, rootSid)
      const rawTitle = str(sessionName(runtime, rootSid), '').trim()
        || str(sessInfo && sessInfo.title, '').trim()
      if (/^(?:mnemon-review|checkpoint)/i.test(rawTitle)) continue
      const liveState = detectLiveSessionActivity(runtime, rootSid)
      let boardSummary = extractMissionBoardSummary(null)
      try {
        boardSummary = extractMissionBoardSummary(boardForSession(boardFileFor(rootSid)))
      } catch {}
      const hasBoard = Boolean(boardSummary.objective || boardSummary.totalTasks > 0 || boardSummary.planCount > 0 || boardSummary.cursorStep)
      if (!liveState.running && !binding.isMapped && !hasBoard && !sessMeta.hasMessages) {
        continue
      }
      results.push({
        sessionId: rootSid,
        title: rawTitle || `会话 ${rootSid.replace(/^session-/, '').slice(0, 8)}`,
        cwd: resolveSafeCwd(runtime, rootSid),
        running: liveState.running,
        status: liveState.status,
        lastTool: liveState.lastTool,
        lastTarget: liveState.lastTarget,
        toolCalls: liveState.toolCalls,
        hasMessages: sessMeta.hasMessages,
        seq: sessMeta.seq,
        updatedAt: Math.max(liveState.updatedAt || 0, sessMeta.updatedAt || 0, Number(sessInfo && sessInfo.updatedAt) || 0),
        isMapped: Boolean(binding.isMapped && binding.mission),
        missionId: binding.isMapped && binding.mission ? binding.missionId : '',
        missionTitle: binding.isMapped && binding.mission ? binding.mission.title : '',
        generation: binding.isMapped ? binding.generation : 1,
        boardSummary,
      })
    }

    results.sort((a, b) =>
      (Number(b.running) - Number(a.running))
      || (Number(b.hasMessages) - Number(a.hasMessages))
      || (Number(b.isMapped) - Number(a.isMapped))
      || ((Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0)),
    )
    return results.slice(0, 12)
  }

  function listMissions(runtime) {
    reconcileHostArchivedMissions(runtime)
    const store = loadMissionStore()
    return Object.values(store.missions)
      .sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0))
      .map(m => summarizeMission(runtime, m))
      .filter(Boolean)
  }

  function findCandidateMissionsForCwd(runtime, cwd, excludeSessionId = '') {
    reconcileHostArchivedMissions(runtime)
    const normTarget = normalizeCwdKey(cwd)
    if (!normTarget) return []
    const excludeRoot = resolvePhysicalRoot(excludeSessionId)
    const store = loadMissionStore()
    const matches = []
    for (const m of Object.values(store.missions)) {
      if (!m || m.status !== 'active') continue
      if (normalizeCwdKey(m.cwd) !== normTarget) continue
      if (excludeRoot && m.activeSessionId === excludeRoot) continue
      matches.push(summarizeMission(runtime, m))
    }
    return matches.sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0)).slice(0, 5)
  }

  function buildMissionMetaForSnapshot(runtime, sessionId = '') {
    reconcileHostArchivedMissions(runtime)
    const rootSid = resolvePhysicalRoot(sessionId)
    const binding = getSessionBinding(rootSid)
    if (binding.isMapped && binding.mission) {
      return {
        missionId: binding.missionId,
        title: binding.mission.title,
        status: binding.mission.status,
        generation: binding.generation,
        role: binding.role,
        retired: binding.retired,
        isMapped: true,
        activeSessionId: binding.mission.activeSessionId,
        activeSessionTitle: binding.mission.activeSessionId
          ? (str(sessionName(runtime, binding.mission.activeSessionId), '').trim() || binding.mission.activeSessionId)
          : '',
        sessionHistoryCount: (binding.mission.sessionHistory || []).length,
        candidateMissions: [],
      }
    }
    const cwd = resolveSafeCwd(runtime, rootSid)
    const candidates = cwd ? findCandidateMissionsForCwd(runtime, cwd, rootSid) : []
    return {
      missionId: rootSid,
      title: '',
      status: 'unmapped',
      generation: 1,
      role: 'unmapped',
      retired: false,
      isMapped: false,
      activeSessionId: rootSid,
      activeSessionTitle: '',
      sessionHistoryCount: 0,
      candidateMissions: candidates.map(c => ({
        id: c.id,
        title: c.title,
        objective: c.boardSummary ? c.boardSummary.objective : '',
        generation: c.generation,
        activeSessionId: c.activeSessionId,
        updatedAt: c.updatedAt,
      })),
    }
  }

  function composeHandoffCardBody(mission, board, riverWs, liveAct, customNote) {
    const lines = [
      `> 任务线 **${mission.title}** · 第 **#${mission.generation || 1}** 段对话接力摘要`,
      '',
    ]
    if (board && board.objective) {
      lines.push('## 总目标', `- ${board.objective}`, '')
    }
    const c = board && board.cursor
    if (c && (c.step || c.next || c.blocked)) {
      lines.push('## 当前断点')
      if (c.step) lines.push(`- 当前位置：${c.step}`)
      if (c.next) lines.push(`- 接手下一步：${c.next}`)
      if (c.blocked) lines.push(`- 阻塞与风险：${c.blocked}`)
      lines.push('')
    }
    const openSteps = (board && Array.isArray(board.plan) ? board.plan : []).filter(s => s && !s.done)
    if (openSteps.length) {
      lines.push('## 未完计划', ...openSteps.slice(0, 6).map((s, idx) => `${idx + 1}. ${s.text}`), '')
    }
    const openTasks = (board && Array.isArray(board.tasks) ? board.tasks : []).filter(t => t && t.status !== 'done')
    if (openTasks.length) {
      lines.push('## 待办任务', ...openTasks.slice(0, 8).map(t => `- [${t.status}] #${t.id} ${t.title}${t.note ? `（${str(t.note, '').slice(0, 100)}）` : ''}`), '')
    }
    if (liveAct && Array.isArray(liveAct.editedFiles) && liveAct.editedFiles.length) {
      lines.push('## 最近变动路径', ...liveAct.editedFiles.slice(-8).map(f => `- \`${f}\``), '')
    }
    if (riverWs && riverWs.narrative && riverWs.narrative.text) {
      lines.push('## 参谋态势摘要', str(riverWs.narrative.text, '').slice(0, 1200), '')
    }
    if (customNote) {
      lines.push('## 操作者交接叮嘱', str(customNote, '').slice(0, 600), '')
    }
    return lines.join('\n').trim()
  }

  function createPitStopHandoffCard(runtime, mission, oldSid, customNote = '') {
    try {
      const board = boardForSession(boardFileFor(mission.id))
      const st = loadChiefState()
      const riverWs = (st.workspaces && st.workspaces[mission.id]) || null
      const liveAct = (deps.hostState && deps.hostState.liveToolActivity instanceof Map && oldSid)
        ? deps.hostState.liveToolActivity.get(oldSid)
        : null
      const body = composeHandoffCardBody(mission, board, riverWs, liveAct, customNote)
      const targetOpt = {
        customSharedBoardFile: boardFile(),
        cwd: mission.cwd || resolveSafeCwd(runtime, oldSid || mission.activeSessionId),
        vaultScope: 'session',
        rootSessionId: mission.id,
        ...(board && board.activeCabinetId ? { cabinetId: board.activeCabinetId } : {}),
      }
      // Take down older pit-stop handoff cards from cognitive desktop so fresh card takes spotlight cleanly
      try {
        const hdrs = listArchiveHeaders(mission.id, { vaultScope: 'session', includeCounts: false }, targetOpt)
        for (const it of (hdrs && Array.isArray(hdrs.items) ? hdrs.items : [])) {
          if (it && it.takenOut && it.folder === 'handoff') {
            mutateArchive({ op: 'takeOut', vaultScope: 'session', rootSessionId: mission.id, id: it.id, takenOut: false }, targetOpt)
          }
        }
      } catch {}

      const nextGen = (Number(mission.generation) || 1) + 1
      const cardRes = mutateArchive({
        op: 'save',
        vaultScope: 'session',
        rootSessionId: mission.id,
        folder: 'handoff',
        title: `接力摘要 · 第 ${mission.generation || 1} → ${nextGen} 段`,
        summary: str((board && board.cursor && (board.cursor.next || board.cursor.step)) || (board && board.objective) || '在新对话中继续断点交接', '').slice(0, 180),
        body,
        takeOutNow: true,
        paperclip: 'gold',
        hasHook: true,
        hookKeywords: ['handoff', '接力摘要', '续跑摘要', '交班卡', '断点'],
        hookCue: '新对话接手必读断点与近期改动路径',
        source: 'pit-stop-swap',
      }, targetOpt)
      return cardRes && cardRes.ok && cardRes.item ? cardRes.item.id : ''
    } catch {
      return ''
    }
  }

  function buildMissionKickoffBrief(mission, { board, generation = 1, handoffArchiveId = '', customNote = '', isSwap = false } = {}) {
    const title = str(mission && mission.title, '未命名任务线').slice(0, 80)
    const obj = str(board && board.objective, '').trim()
    const c = board && board.cursor ? board.cursor : null
    const openTasks = (board && Array.isArray(board.tasks) ? board.tasks : [])
      .filter(t => t && t.status !== 'done' && t.status !== 'completed')
      .slice(0, 5)
    if (isSwap) {
      const lines = [
        `[任务线接力 · 第 ${generation} 段接棒] 「${title}」`,
        `- 核心目标：${obj || '见参谋看板 / 交接摘要'}`,
      ]
      if (c && (c.step || c.next || c.blocked)) {
        const curBits = [
          c.step ? `位置=${str(c.step, '').slice(0, 90)}` : '',
          c.next ? `下一步=${str(c.next, '').slice(0, 90)}` : '',
          c.blocked ? `阻塞=${str(c.blocked, '').slice(0, 90)}` : '',
        ].filter(Boolean).join(' | ')
        if (curBits) lines.push(`- 当前断点：${curBits}`)
      }
      if (openTasks.length) {
        lines.push(`- 待办任务（${openTasks.length} 项）：${openTasks.map(t => `#${t.id} ${str(t.title, '').slice(0, 48)}`).join('；')}`)
      }
      if (customNote) {
        lines.push(`- 交接嘱托：${str(customNote, '').slice(0, 300)}`)
      }
      if (handoffArchiveId) {
        lines.push(`- 交接摘要：已置顶桌面（ID: \`${handoffArchiveId}\`，如需完整细节请调 \`chief_board({ action: "archive.pull", id: "${handoffArchiveId}" })\`）`)
      }
      lines.push(
        '',
        '请先简短确认已接手该任务线与当前工作区，再按上述目标/待办继续推进；若暂无具体待办，向用户回报已就绪并请示下一步。',
      )
      return lines.join('\n')
    }
    const lines = [
      `[新任务线启动 · 第 ${generation} 段] 「${title}」`,
      `- 核心目标：${obj || title}`,
    ]
    if (openTasks.length) {
      lines.push(`- 已有待办：${openTasks.map(t => `#${t.id} ${str(t.title, '').slice(0, 48)}`).join('；')}`)
    }
    lines.push(
      '',
      '请先简短确认当前工作区与目标理解；如需拆解步骤请同步写入参谋看板（`chief_board`），然后开始推进或请示关键决策。',
    )
    return lines.join('\n')
  }

  async function kickoffMissionSession(runtime, {
    sessionId = '',
    missionId = '',
    customNote = '',
    isSwap = false,
    handoffArchiveId = '',
  } = {}) {
    const cleanInputSid = resolvePhysicalRoot(sessionId)
    let msn = missionId ? getMission(missionId) : null
    if (!msn && cleanInputSid) {
      const b = getSessionBinding(cleanInputSid)
      if (b && b.isMapped && b.mission) msn = b.mission
    }
    const targetSid = cleanSid(cleanInputSid || (msn && msn.activeSessionId))
    if (!targetSid || targetSid === 'global') {
      return { ok: false, skipped: true, error: '未指定有效的对话会话 ID' }
    }
    if (!msn) {
      msn = { id: targetSid, title: deriveMissionTitle(runtime, targetSid), generation: 1 }
    }

    let board = null
    try {
      board = boardForSession(boardFileFor(msn.id || targetSid))
    } catch {}
    const gen = Math.max(1, Number(msn.generation) || 1)
    let effHandoffId = str(handoffArchiveId, '').trim()
    if (!effHandoffId && Array.isArray(msn.sessionHistory)) {
      for (let i = msn.sessionHistory.length - 1; i >= 0; i -= 1) {
        if (msn.sessionHistory[i] && msn.sessionHistory[i].handoffArchiveId) {
          effHandoffId = str(msn.sessionHistory[i].handoffArchiveId, '').trim()
          break
        }
      }
    }
    const briefText = buildMissionKickoffBrief(msn, {
      board,
      generation: gen,
      handoffArchiveId: effHandoffId,
      customNote,
      isSwap: Boolean(isSwap),
    })

    const requestId = nextId('kickoff')
    let clientTimeZone = 'UTC'
    try {
      clientTimeZone = (Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')
    } catch {}

    const agentsSvc = runtime && typeof runtime.get === 'function' ? runtime.get('agents') : null
    const ctrl = runtime && typeof runtime.get === 'function' ? runtime.get('sessionController') : null

    let ctrlPromptErr = ''
    if (ctrl && typeof ctrl.prompt === 'function') {
      try {
        const pRes = await ctrl.prompt(
          {
            requestId,
            sessionId: targetSid,
            mode: 'queue',
            content: [{ type: 'text', text: briefText }],
            clientTimeZone,
          },
          { kind: 'user', rpcId: requestId },
        )
        if (!pRes || pRes.accepted !== false) {
          return { ok: true, via: 'controller-prompt', sessionId: targetSid, missionId: msn.id || '', briefText }
        }
      } catch (err) {
        ctrlPromptErr = String((err && err.message) || err)
      }
    }

    let ag = null
    const isAgentObj = x => Boolean(x && (typeof x.followup === 'function' || typeof x.inject === 'function' || typeof x.send === 'function'))
    try {
      if (agentsSvc && typeof agentsSvc.get === 'function') ag = agentsSvc.get(targetSid) || null
      if (!ag && ctrl && typeof ctrl.resolveAgent === 'function') {
        const res = await ctrl.resolveAgent(targetSid)
        ag = (isAgentObj(res) ? res : (res && isAgentObj(res.agent) ? res.agent : null))
          || (agentsSvc && typeof agentsSvc.get === 'function' ? agentsSvc.get(targetSid) : null)
          || null
      }
      if (!ag && agentsSvc && typeof agentsSvc.get === 'function') {
        await new Promise(resolve => setTimeout(resolve, 140))
        ag = agentsSvc.get(targetSid) || null
      }
    } catch {}

    if (!ag) {
      return {
        ok: false,
        skipped: true,
        sessionId: targetSid,
        briefText,
        error: ctrlPromptErr || '当前会话尚未就绪活体代理',
      }
    }

    const envelope = {
      id: requestId,
      role: 'user',
      content: [{ type: 'text', text: briefText }],
      source: { kind: 'user', rpcId: requestId },
    }

    try {
      if (typeof ag.followup === 'function') {
        const r = ag.followup(envelope)
        if (r && typeof r.then === 'function') await r
        return { ok: true, via: 'agent-followup', sessionId: targetSid, missionId: msn.id || '', briefText }
      }
      if (typeof deps.injectInto === 'function') {
        const inj = await deps.injectInto(ag, briefText)
        if (inj && inj.ok) return { ok: true, via: 'injectInto', sessionId: targetSid, missionId: msn.id || '', briefText }
      }
      if (typeof ag.inject === 'function') {
        const r = ag.inject(envelope)
        if (r && typeof r.then === 'function') await r
        return { ok: true, via: 'agent-inject', sessionId: targetSid, missionId: msn.id || '', briefText }
      }
    } catch (err) {
      return { ok: false, sessionId: targetSid, briefText, error: String((err && err.message) || err) }
    }
    return {
      ok: false,
      skipped: true,
      sessionId: targetSid,
      briefText,
      error: ctrlPromptErr || '代理未提供 followup 或 inject 接口',
    }
  }

  /** 2-second Pit-Stop Swap: snapshot handoff card to desk -> launch clean @lead -> zero-copy pointer switch -> lock old battery read-only. */
  async function pitStopSwapMission(runtime, {
    sessionId = '',
    missionId = '',
    customNote = '',
    title = '',
    autoStart = true,
  } = {}) {
    const controller = runtime && typeof runtime.get === 'function' ? runtime.get('sessionController') : null
    if (!controller || typeof controller.create !== 'function') {
      return { ok: false, code: 'NO_SESSION_CONTROLLER', error: '当前宿主未提供 sessionController，无法自动拉起新沙箱对话' }
    }

    let targetMission = missionId ? getMission(missionId) : null
    if (!targetMission && sessionId) {
      const b = getSessionBinding(sessionId)
      if (b.isMapped && b.mission) {
        targetMission = b.mission
      } else {
        targetMission = ensureImplicitMissionForSession(runtime, sessionId, { title, reason: 'pit_stop_swap' })
      }
    }
    if (!targetMission) {
      return { ok: false, error: '未定位到可接力的任务线，请先选择或创建任务线' }
    }
    const cleanNextTitle = str(title, '').replace(/\s+/g, ' ').trim().slice(0, 120)
    if (cleanNextTitle && cleanNextTitle !== targetMission.title) {
      const renamed = renameMission(targetMission.id, cleanNextTitle, runtime)
      if (renamed && renamed.ok && renamed.mission) {
        targetMission = renamed.mission
      }
    }

    const oldSid = cleanSid(targetMission.activeSessionId) || resolvePhysicalRoot(sessionId)
    if (oldSid && isRetiredSession(oldSid) && cleanSid(targetMission.activeSessionId) && cleanSid(targetMission.activeSessionId) !== oldSid) {
      return {
        ok: false,
        retired: true,
        activeSessionId: targetMission.activeSessionId,
        error: '当前处于已归档只读的旧对话，请先跳转到当前对话再继续',
      }
    }

    // 1. Clean any stale `doing` task back to `todo` in the mission board
    const bFile = boardFileFor(targetMission.id)
    withBoardLock(bFile, () => {
      const b = loadBoard(bFile)
      let changed = false
      if (Array.isArray(b.tasks)) {
        for (const t of b.tasks) {
          if (t && t.status === 'doing') {
            t.status = 'todo'
            t.session = ''
            t.subagent = ''
            t.updatedAt = nowMs()
            changed = true
          }
        }
      }
      if (changed) saveBoard(b, bFile)
    })

    // 2. Pin handoff card to Mission cognitive desktop
    const handoffArchiveId = createPitStopHandoffCard(runtime, targetMission, oldSid, customNote)

    // 3. Create brand-new 0-history @lead in the same workspace
    const matchedWorkspaceId = targetMission.workspaceId || (oldSid ? str(resolveWorkspaceIdForSession(runtime, oldSid), '').trim() : '')
    const fallbackCwd = targetMission.cwd || (oldSid ? resolveSafeCwd(runtime, oldSid) : '')
    const createReq = matchedWorkspaceId
      ? { workspaceId: matchedWorkspaceId }
      : (fallbackCwd ? { cwd: fallbackCwd } : {})

    let created = null
    try {
      created = await controller.create(createReq)
    } catch (err) {
      if (createReq.workspaceId && fallbackCwd) {
        try {
          created = await controller.create({ cwd: fallbackCwd })
        } catch (fbErr) {
          return { ok: false, error: '拉起新对话失败：' + String((fbErr && fbErr.message) || fbErr) }
        }
      } else {
        return { ok: false, error: '拉起新对话失败：' + String((err && err.message) || err) }
      }
    }

    const newSessionId = str(created && created.sessionId, '').trim()
    if (!newSessionId) {
      return { ok: false, error: '宿主新建对话未返回 sessionId' }
    }

    // 4. Zero-copy pointer switch + single-active battery lock
    const bindRes = bindSessionToMission(runtime, {
      missionId: targetMission.id,
      sessionId: newSessionId,
      retirePrevious: Boolean(oldSid && oldSid !== newSessionId),
      reason: 'pit_stop_swap',
      handoffArchiveId,
    })
    if (!bindRes || !bindRes.ok) return bindRes

    // 5. Migrate cross-window peer links (oldSid -> newSessionId) & append swap receipt to Mission chat river
    let migratedPeersCount = 0
    try {
      mutateChiefState((state) => {
        if (oldSid && newSessionId && oldSid !== newSessionId && state.links && typeof state.links === 'object') {
          const directPeers = new Set(Array.isArray(state.links[oldSid]) ? state.links[oldSid] : [])
          for (const [peerSid, list] of Object.entries(state.links)) {
            if (peerSid === oldSid || !Array.isArray(list)) continue
            if (list.includes(oldSid)) {
              directPeers.add(peerSid)
              const nextList = [...new Set(list.map(x => (x === oldSid ? newSessionId : x)).filter(x => x && x !== peerSid))]
              if (nextList.length) state.links[peerSid] = nextList
              else delete state.links[peerSid]
            }
          }
          directPeers.delete(oldSid)
          directPeers.delete(newSessionId)
          if (directPeers.size > 0) {
            const existingNew = Array.isArray(state.links[newSessionId]) ? state.links[newSessionId] : []
            const merged = [...new Set([...existingNew, ...directPeers])].filter(x => x && x !== newSessionId)
            if (merged.length) state.links[newSessionId] = merged
            for (const p of directPeers) {
              const pList = Array.isArray(state.links[p]) ? state.links[p] : []
              if (!pList.includes(newSessionId)) state.links[p] = [...pList, newSessionId]
            }
            migratedPeersCount = directPeers.size
          }
          delete state.links[oldSid]
        }

        if (oldSid && newSessionId && oldSid !== newSessionId) {
          const oldWs = state.workspaces && state.workspaces[oldSid] ? state.workspaces[oldSid] : null
          const newWs = ensureWorkspace(state, newSessionId)
          if (oldWs && Array.isArray(oldWs.bubbleHarnesses) && oldWs.bubbleHarnesses.length > 0 && (!Array.isArray(newWs.bubbleHarnesses) || newWs.bubbleHarnesses.length === 0)) {
            newWs.bubbleHarnesses = oldWs.bubbleHarnesses.map(hItem => (hItem && typeof hItem === 'object' ? { ...hItem, status: hItem.running ? 'idle' : hItem.status, running: false, activeRunId: '' } : hItem)).filter(Boolean)
          }
          if (oldWs && oldWs.config && typeof oldWs.config === 'object') {
            const oc = oldWs.config
            const nc = (newWs.config && typeof newWs.config === 'object') ? newWs.config : {}
            const safeKeys = [
              'modelRef', 'advisorDisabled', 'advisorContextTier', 'advisorVision',
              'thinkingEffort', 'teamEffortMode', 'chatterMode', 'uiLang',
              'notifyEnabled', 'notifySound', 'managedBudgetMaxCalls',
              'managedBudgetMaxTokens', 'managedIdleTimeoutMs', 'chiefName',
            ]
            for (const sk of safeKeys) {
              if (oc[sk] !== undefined && nc[sk] === undefined) nc[sk] = oc[sk]
            }
            if (oc.lockedModelEfforts && typeof oc.lockedModelEfforts === 'object') {
              nc.lockedModelEfforts = { ...oc.lockedModelEfforts, ...(nc.lockedModelEfforts || {}) }
            }
            if (oc.tacticalModes && typeof oc.tacticalModes === 'object') {
              nc.tacticalModes = { ...oc.tacticalModes, ...(nc.tacticalModes || {}), intervention: false }
            }
            newWs.config = nc
          }
          if (oldWs && Array.isArray(oldWs.mailbox) && oldWs.mailbox.length > 0) {
            const existingIds = new Set((Array.isArray(newWs.mailbox) ? newWs.mailbox : []).map(m => m && m.id).filter(Boolean))
            const migratedMails = oldWs.mailbox
              .slice(-40)
              .map(m => {
                if (!m || typeof m !== 'object') return null
                return {
                  ...m,
                  ...(m.fromRootId === oldSid ? { fromRootId: newSessionId } : {}),
                  ...(m.toRootId === oldSid ? { toRootId: newSessionId } : {}),
                }
              })
              .filter(m => m && m.id && !existingIds.has(m.id))
            if (migratedMails.length > 0) {
              newWs.mailbox = [...(Array.isArray(newWs.mailbox) ? newWs.mailbox : []), ...migratedMails].slice(-40)
            }
          }
          const extPol = state.config && state.config.externalMemory && state.config.externalMemory.workspacePolicies
          if (extPol && typeof extPol === 'object') {
            const oldKey = `session:${oldSid}`
            const newKey = `session:${newSessionId}`
            if (extPol[oldKey] && !extPol[newKey]) {
              extPol[newKey] = typeof extPol[oldKey] === 'object' ? { ...extPol[oldKey] } : extPol[oldKey]
            }
          }
        }

        const riverWs = ensureWorkspace(state, targetMission.id)
        if (!Array.isArray(riverWs.chat)) riverWs.chat = []
        const oldShort = oldSid ? oldSid.replace(/^session-/, '').slice(0, 8) : '空白窗口'
        const newShort = newSessionId.replace(/^session-/, '').slice(0, 8)
        riverWs.chat.push({
          id: nextId('chat'),
          role: 'chief',
          kind: 'receipt',
          text: [
            `↪ **已在新对话中继续（第 ${bindRes.generation} 段）**：旧对话 \`${oldShort}\` 已归档只读，全新空白对话 \`${newShort}\` 已就位接手。`,
            handoffArchiveId ? '断点接力摘要已置顶到桌面，任务板、档案柜与记录已自动衔接。' : '任务板、档案柜与记录已自动衔接。',
            migratedPeersCount > 0 ? `已自动迁移 ${migratedPeersCount} 个协同窗口连接到新对话。` : '',
            customNote ? `交接嘱托：${str(customNote, '').slice(0, 200)}` : '',
          ].filter(Boolean).join('\n'),
          actions: [`第 ${bindRes.generation} 段对话`, '全新空白对话接手'],
          at: nowMs(),
        })
        if (riverWs.chat.length > CHAT_CAP) riverWs.chat = riverWs.chat.slice(-CHAT_CAP)
      })
    } catch {}

    emitChiefLifecycleEvent('chief:mission-swapped', {
      missionId: targetMission.id,
      title: bindRes.mission ? bindRes.mission.title : targetMission.title,
      oldSessionId: oldSid,
      newSessionId,
      generation: bindRes.generation,
      handoffArchiveId,
      migratedPeersCount,
    })

    let kickoffRes = null
    if (autoStart !== false) {
      kickoffRes = await kickoffMissionSession(runtime, {
        sessionId: newSessionId,
        missionId: targetMission.id,
        customNote,
        isSwap: true,
        handoffArchiveId,
      })
    }

    return {
      ok: true,
      mission: bindRes.mission,
      oldSessionId: oldSid,
      newSessionId,
      generation: bindRes.generation,
      handoffArchiveId,
      migratedPeersCount,
      kickedOff: Boolean(kickoffRes && kickoffRes.ok),
      ...(kickoffRes && kickoffRes.briefText ? { briefText: kickoffRes.briefText } : {}),
    }
  }

  return {
    missionBindingsFile,
    resolveMissionId,
    getSessionBinding,
    isRetiredSession,
    ensureImplicitMissionForSession,
    createStandbyMission,
    bindSessionToMission,
    createIndependentMissionForSession,
    renameMission,
    setMissionStatus,
    removeMission,
    getMission,
    listMissions,
    listLiveSessionPulse,
    findCandidateMissionsForCwd,
    buildMissionMetaForSnapshot,
    kickoffMissionSession,
    pitStopSwapMission,
  }
}
