/**
 * src/server/board/mission-store-storage.js — 渠道 1：战线存储持久化、跨进程锁、会话绑定与归档对账。
 * Extracted from src/server/board/mission-store.js.
 */
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { threadId } from 'node:worker_threads'
import { nowMs, emptyBoard, str } from './board-schema.js'
import { CHAT_CAP, emitChiefLifecycleEvent, emptyWorkspace, nextId, resolveWorkspaceConfig } from '../core/state-schema.js'
import { activateChiefSession, ensureWorkspace, loadChiefState, mutateChiefState } from '../core/chief-state.js'
import { normalizeCwd } from '../memory/archives.js'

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

export function createMissionStoreStorage(deps) {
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
        ws.controlEpoch = Math.max(1, Number(ws.controlEpoch) || 1) + 1
        const archivedAt = nowMs()
        ws.pendingApprovals = (Array.isArray(ws.pendingApprovals) ? ws.pendingApprovals : []).map((a) => (
          a && a.status === 'pending' ? { ...a, status: 'expired', resolvedBy: 'archive_rotate', decisionNote: `对话已归档 (${reason})`, decidedAt: archivedAt } : a
        ))
        ws.suggestions = (Array.isArray(ws.suggestions) ? ws.suggestions : []).map((sug) => (
          sug && sug.status === 'pending' ? { ...sug, status: 'dismissed', resolvedBy: 'archive_rotate', resolvedAt: archivedAt } : sug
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
    try { wr = runtime.get('workspaceRegistry') } catch { return }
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
    // Loaded session objects may still be archived. Require active workspace membership.
    const canRestoreActive = sid => knownActiveSet.has(sid) && !archivedSet.has(sid)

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
          changed = true
        }
      }
      if (changed) commit(store)
    })

    for (const sid of retireSids) {
      retirePhysicalSession(sid, 'host_session_archived')
    }
    // Restoring a mission does not grant execution or clear an emergency stop.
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

  return {
    missionBindingsFile,
    loadMissionStore,
    saveMissionStore,
    withMissionLock,
    resolvePhysicalRoot,
    resolveMissionId,
    getSessionBinding,
    isRetiredSession,
    deriveMissionTitle,
    resolveSafeCwd,
    ensureImplicitMissionForSession,
    createStandbyMission,
    bindSessionToMission,
    createIndependentMissionForSession,
    collectHostArchivedSessionIds,
    collectMissionSessionIds,
    reconcileHostArchivedMissions,
    renameMission,
    setMissionStatus,
    removeMission,
    getMission,
  }
}

export { normalizeCwdKey, cleanSid, emptyMissionStore, normalizeHistoryEntry, normalizeMissionRecord, normalizeMissionStore }
