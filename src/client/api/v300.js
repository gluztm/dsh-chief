/**
 * src/client/api/v300.js — v3.0.0 战线解耦 (Mission) 与开放语音识别 (STT) 客户端 API
 *
 * 【约定】所有 POST 负载均使用 `op` 字段（禁止使用 `action:` 字面量），
 * 与 `/api/dsh-chief/missions` 和 `/api/dsh-chief/stt/probe` 对接。
 */

import { SIDE_ID } from '../constants.js'
import { store, patch, service, runtimeRefs, openChiefInRightbar } from '../store.js'
import { apiBridge, call } from './transport.js'

function buildClientFallbackBrief(hint = {}) {
  const title = String((hint && hint.title) || '当前任务').trim() || '当前任务'
  const gen = Math.max(1, Number(hint && hint.generation) || 1)
  const obj = String((hint && hint.objective) || title).trim() || title
  const handoffId = String((hint && hint.handoffArchiveId) || '').trim()
  const customNote = String((hint && hint.customNote) || '').trim()
  if (gen > 1 || handoffId) {
    const lines = [
      `[任务线接力 · 第 ${gen} 段对话] 「${title}」`,
      `- 核心目标：${obj}`,
      customNote ? `- 交接嘱托：${customNote.slice(0, 300)}` : '',
      handoffId
        ? `- 交接摘要：已置顶桌面（ID: \`${handoffId}\`，如需完整细节请调 \`chief_board({ action: "archive.pull", id: "${handoffId}" })\`）`
        : '',
      '',
      '请先简短确认已接手该任务线与当前工作区，再按上述目标/待办继续推进；若暂无具体待办，向用户回报已就绪并请示下一步。',
    ].filter(Boolean)
    return lines.join('\n')
  }
  const lines = [
    `[新任务线启动 · 第 ${gen} 段] 「${title}」`,
    `- 核心目标：${obj}`,
    customNote ? `- 交接嘱托：${customNote.slice(0, 300)}` : '',
    '',
    '请先简短确认当前工作区与目标理解；如需拆解步骤请同步写入参谋看板（`chief_board`），然后开始推进或请示关键决策。',
  ].filter(Boolean)
  return lines.join('\n')
}

async function tryHostClientPrompt(targetSid, text) {
  const cleanSid = String(targetSid || '').trim()
  const cleanText = String(text || '').trim()
  if (!cleanSid || !cleanText) return { ok: false, error: '缺少会话 ID 或开场文本' }
  const sessionsSvc = service('sessions') || (runtimeRefs.navigation && runtimeRefs.navigation.sessions) || null
  if (!sessionsSvc) return { ok: false, error: '宿主 sessions 服务不可用' }
  const content = [{ type: 'text', text: cleanText }]

  try {
    const existing = typeof sessionsSvc.binding === 'function' ? sessionsSvc.binding(cleanSid) : null
    if (existing && existing.session && typeof existing.session.prompt === 'function') {
      const snap = typeof existing.session.getSnapshot === 'function' ? existing.session.getSnapshot() : null
      if (!snap || snap.openState === 'open') {
        const res = await existing.session.prompt(content, 'queue')
        if (res && res.ok) return { ok: true, via: 'host-client-prompt' }
        if (res && res.error) {
          return { ok: false, via: 'host-client-prompt', error: String(res.error.message || res.error.code || res.error) }
        }
      }
    }
  } catch (err) {
    return { ok: false, via: 'host-client-prompt', error: String((err && err.message) || err) }
  }

  if (typeof sessionsSvc.using === 'function') {
    try {
      const res = await sessionsSvc.using(cleanSid, { source: 'controllerOperation' }, async (ref) => {
        const binding = ref && ref.ready ? await ref.ready : (ref && ref.binding)
        if (!binding || !binding.session || typeof binding.session.prompt !== 'function') {
          return { ok: false, error: { message: 'session.prompt 不可用' } }
        }
        return await binding.session.prompt(content, 'queue')
      })
      if (res && res.ok) return { ok: true, via: 'host-client-prompt' }
      return {
        ok: false,
        via: 'host-client-prompt',
        error: res && res.error ? String(res.error.message || res.error.code || res.error) : '客户端唤醒失败',
      }
    } catch (err) {
      return { ok: false, via: 'host-client-prompt', error: String((err && err.message) || err) }
    }
  }

  return { ok: false, error: '当前宿主版本未暴露 session.prompt 或 sessions.using' }
}

function tryInvokeHostOpenSession(targetSid) {
  if (runtimeRefs.navigation && typeof runtimeRefs.navigation.openSession === 'function') {
    try {
      runtimeRefs.navigation.openSession(targetSid)
      return true
    } catch {}
  }
  const sessionsSvc = service('sessions') || (runtimeRefs.navigation && runtimeRefs.navigation.sessions) || null
  if (sessionsSvc && typeof sessionsSvc.open === 'function') {
    try {
      sessionsSvc.open(targetSid)
      return true
    } catch {}
  }
  return false
}

function tryRefreshHostSessions() {
  try {
    const sessionsSvc = service('sessions') || (runtimeRefs.navigation && runtimeRefs.navigation.sessions) || null
    if (sessionsSvc && typeof sessionsSvc.refresh === 'function') void sessionsSvc.refresh()
  } catch {}
}

function collectMissionSidsLocal(msn) {
  const out = []
  const seen = new Set()
  const add = (raw) => {
    const s = String(raw || '').trim()
    if (!s || s === 'global' || seen.has(s)) return
    seen.add(s)
    out.push(s)
  }
  if (!msn || typeof msn !== 'object') return out
  add(msn.activeSessionId)
  for (const h of Array.isArray(msn.sessionHistory) ? msn.sessionHistory : []) {
    if (h && h.status !== 'detached') add(h.sessionId)
  }
  for (const seg of Array.isArray(msn.segments) ? msn.segments : []) {
    if (seg && seg.status !== 'detached') add(seg.sessionId)
  }
  return out
}

async function tryHostArchiveSession(sessionId, { stopActivity = false } = {}) {
  const sid = String(sessionId || '').trim()
  if (!sid || sid === 'global') return { ok: true, skipped: true }
  const snap = getHostOpenableSessions()
  if (snap.archivedSet.has(sid)) return { ok: true, alreadyArchived: true }
  const uiWs = runtimeRefs.navigation && typeof runtimeRefs.navigation.archiveSession === 'function'
    ? runtimeRefs.navigation
    : null
  const wsSvc = service('workspaces')
  const archiver = uiWs || (wsSvc && typeof wsSvc.archiveSession === 'function' ? wsSvc : null)
  if (!archiver) return { ok: false, unavailable: true, error: '当前宿主未暴露归档接口' }
  try {
    await archiver.archiveSession(sid, stopActivity ? { stopActivity: true } : {})
    tryRefreshHostSessions()
    return { ok: true }
  } catch (err) {
    const code = String((err && err.code) || '')
    const msg = String((err && err.message) || err || '归档失败')
    if (/session-active|running/i.test(`${code} ${msg}`)) {
      return { ok: false, activeBlocked: true, error: msg }
    }
    return { ok: false, error: msg }
  }
}

async function tryHostUnarchiveSession(sessionId) {
  const sid = String(sessionId || '').trim()
  if (!sid || sid === 'global') return { ok: true, skipped: true }
  const snap = getHostOpenableSessions()
  if (snap.hasHostSnap && !snap.archivedSet.has(sid) && snap.idSet.has(sid)) {
    return { ok: true, alreadyOpen: true }
  }
  const uiWs = runtimeRefs.navigation && typeof runtimeRefs.navigation.unarchiveSession === 'function'
    ? runtimeRefs.navigation
    : null
  const wsSvc = service('workspaces')
  const restorer = uiWs || (wsSvc && typeof wsSvc.unarchiveSession === 'function' ? wsSvc : null)
  if (!restorer) return { ok: false, unavailable: true, error: '当前宿主未暴露还原接口' }
  try {
    await restorer.unarchiveSession(sid)
    tryRefreshHostSessions()
    return { ok: true }
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err || '还原失败') }
  }
}

export async function archiveHostSessionApi(sessionId, { stopActivity = false } = {}) {
  const res = await tryHostArchiveSession(sessionId, { stopActivity })
  if (res.ok) {
    if (!res.alreadyArchived) {
      patch({ notice: '✓ 已同步归档该对话窗口' })
    }
    if (apiBridge.refresh) void apiBridge.refresh()
    void listMissionsApi(store.sessionId || '')
  } else if (res.activeBlocked) {
    patch({ notice: '⚠️ 该对话正在运行中，请确认停止后再归档' })
  } else if (res.error) {
    patch({ notice: '⚠️ 归档对话失败：' + res.error })
  }
  return res
}

export async function unarchiveHostSessionApi(sessionId) {
  const res = await tryHostUnarchiveSession(sessionId)
  if (res.ok) {
    if (!res.alreadyOpen) {
      patch({ notice: '✓ 已还原该对话至工作区列表' })
    }
    if (apiBridge.refresh) void apiBridge.refresh()
    void listMissionsApi(store.sessionId || '')
  } else if (res.error) {
    patch({ notice: '⚠️ 还原对话失败：' + res.error })
  }
  return res
}

export function getHostOpenableSessions() {
  let sessionsSnap = null
  let workspacesSnap = null
  try {
    const sessionsSvc = service('sessions') || (runtimeRefs.navigation && runtimeRefs.navigation.sessions) || null
    if (sessionsSvc && sessionsSvc.list && typeof sessionsSvc.list.getSnapshot === 'function') {
      sessionsSnap = sessionsSvc.list.getSnapshot()
    }
  } catch {}
  try {
    const wsSvc = service('workspaces') || (runtimeRefs.navigation && runtimeRefs.navigation.workspaces) || null
    if (wsSvc && wsSvc.list && typeof wsSvc.list.getSnapshot === 'function') {
      workspacesSnap = wsSvc.list.getSnapshot()
    }
  } catch {}
  const archivedSet = new Set(
    Array.isArray(workspacesSnap && workspacesSnap.archivedSessionIds)
      ? workspacesSnap.archivedSessionIds.map(x => String(x || '').trim()).filter(Boolean)
      : [],
  )
  const byId = (sessionsSnap && sessionsSnap.byId && typeof sessionsSnap.byId === 'object')
    ? sessionsSnap.byId
    : {}
  const rawIds = Array.isArray(sessionsSnap && sessionsSnap.ids)
    ? sessionsSnap.ids
    : Object.keys(byId)
  const ids = rawIds.map(x => String(x || '').trim()).filter(Boolean)
  const idSet = new Set(ids)
  const hasHostSnap = Boolean(sessionsSnap && ids.length > 0)
  const isAvailable = (sid) => {
    const clean = String(sid || '').trim()
    if (!clean) return false
    if (archivedSet.has(clean)) return false
    if (hasHostSnap && !idSet.has(clean)) return false
    return true
  }
  return {
    hasHostSnap,
    archivedSet,
    ids,
    idSet,
    byId,
    isAvailable,
  }
}

export function v300OpenSession(sessionId, { retryMs = 0, toast = '', force = false } = {}) {
  const targetSid = String(sessionId || '').trim()
  if (!targetSid) return false
  if (force) {
    tryRefreshHostSessions()
  } else {
    const hostSnap = getHostOpenableSessions()
    if (hostSnap.hasHostSnap && !hostSnap.isAvailable(targetSid)) {
      patch({ notice: '该对话已归档或不存在，无法直接切换' })
      return false
    }
  }
  if (store.panel === SIDE_ID || store.mainPageMode !== 'workbench' || store.convView) {
    patch({ mainPageMode: 'workbench' })
    try { openChiefInRightbar() } catch {}
  }
  const opened = tryInvokeHostOpenSession(targetSid)
  if (opened && toast) {
    patch({ notice: toast })
  }
  if (retryMs > 0 && typeof setTimeout === 'function') {
    setTimeout(() => {
      if (store.sessionId !== targetSid) {
        const retried = tryInvokeHostOpenSession(targetSid)
        if (retried && toast) patch({ notice: toast })
      }
    }, retryMs)
  }
  return opened
}

export async function listMissionsApi(sessionId = '') {
  const sid = String(sessionId || store.sessionId || '').trim()
  try {
    const out = await call('missions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ op: 'list', session: sid }),
    })
    if (out && out.ok && Array.isArray(out.missions)) {
      patch({
        missionsCatalog: out.missions,
        ...(Array.isArray(out.liveSessions) ? { liveSessionsPulse: out.liveSessions } : {}),
      })
    }
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '读取任务线列表失败') }
  }
}

export async function createMissionApi({
  title = '',
  cwd = '',
  workspaceId = '',
  objective = '',
  launchSession = true,
  autoStart = true,
  sessionId = '',
} = {}) {
  const sid = String(sessionId || store.sessionId || '').trim()
  try {
    const out = await call('missions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        op: 'create',
        session: sid,
        title: String(title || '').trim(),
        cwd: String(cwd || '').trim(),
        workspaceId: String(workspaceId || '').trim(),
        objective: String(objective || '').trim(),
        launchSession: launchSession !== false,
        autoStart: autoStart !== false,
      }),
    })
    if (out && out.ok) {
      if (out.sessionId) {
        v300OpenSession(out.sessionId, { retryMs: 220, force: true })
        if (launchSession !== false && autoStart !== false && !out.kickedOff) {
          const text = String(out.briefText || '').trim() || buildClientFallbackBrief({
            title,
            objective,
            generation: 1,
          })
          const fb = await tryHostClientPrompt(out.sessionId, text)
          if (fb && fb.ok) {
            out.kickedOff = true
            out.via = fb.via
          }
        }
        if (out.kickedOff) {
          patch({ notice: '✓ 已创建新对话并发送开场目标唤醒 AI' })
          tryRefreshHostSessions()
        } else if (launchSession !== false) {
          patch({ notice: '✓ 已创建新任务线并打开空白对话' })
        } else {
          patch({ notice: '✓ 已创建待命任务线卡片' })
        }
      } else {
        patch({ notice: '✓ 已创建待命任务线卡片' })
      }
      patch({ askHits: null })
      if (apiBridge.refresh) void apiBridge.refresh()
      if (apiBridge.loadChiefView) void apiBridge.loadChiefView(false)
      void listMissionsApi(out.sessionId || sid)
    } else {
      patch({ notice: '⚠️ ' + String((out && out.error) || '创建新任务线失败') })
    }
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '创建新任务线失败') }
  }
}

export async function renameMissionApi(missionId, title) {
  try {
    const out = await call('missions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        op: 'rename',
        session: store.sessionId || '',
        missionId: String(missionId || '').trim(),
        title: String(title || '').trim(),
      }),
    })
    if (out && out.ok) {
      patch({ askHits: null, notice: '✓ 已更新任务线名称' })
      if (apiBridge.refresh) void apiBridge.refresh()
      if (apiBridge.loadChiefView) void apiBridge.loadChiefView(false)
      void listMissionsApi(store.sessionId || '')
    } else {
      patch({ notice: '⚠️ ' + String((out && out.error) || '重命名任务线失败') })
    }
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '重命名任务线失败') }
  }
}

export async function setMissionStatusApi(missionId, status, { archiveHostSessions = true, stopActivity = false } = {}) {
  const mId = String(missionId || '').trim()
  const beforeMsn = (Array.isArray(store.missionsCatalog) ? store.missionsCatalog : []).find(m => m && m.id === mId) || null
  try {
    const out = await call('missions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        op: 'status',
        session: store.sessionId || '',
        missionId: mId,
        status: String(status || '').trim(),
      }),
    })
    if (out && out.ok) {
      const targetSids = Array.from(new Set([
        ...(Array.isArray(out.sessionIds) ? out.sessionIds : []),
        ...collectMissionSidsLocal(out.mission),
        ...collectMissionSidsLocal(beforeMsn),
      ].map(s => String(s || '').trim()).filter(Boolean)))
      const activeSid = String(
        out.activeSessionId
        || (out.mission && out.mission.activeSessionId)
        || (beforeMsn && beforeMsn.activeSessionId)
        || '',
      ).trim()

      let archivedNowCount = 0
      const activeBlockedIds = []
      let unarchivedOk = true
      let unarchiveErr = ''
      if (status === 'archived' && archiveHostSessions !== false) {
        for (const sid of targetSids) {
          const hRes = await tryHostArchiveSession(sid, { stopActivity })
          if (hRes && hRes.ok && !hRes.alreadyArchived && !hRes.skipped) archivedNowCount += 1
          else if (hRes && hRes.activeBlocked) activeBlockedIds.push(sid)
        }
        tryRefreshHostSessions()
      } else if (status === 'active') {
        const snapNow = getHostOpenableSessions()
        const wasArchived = out.prevStatus === 'archived'
          || (beforeMsn && beforeMsn.status === 'archived')
          || (activeSid && snapNow.archivedSet.has(activeSid))
        if (wasArchived && activeSid) {
          const uRes = await tryHostUnarchiveSession(activeSid)
          tryRefreshHostSessions()
          if (uRes && uRes.ok && !uRes.alreadyOpen) {
            patch({ notice: '✓ 已重新开启任务线并还原对应对话' })
          } else if (uRes && !uRes.ok) {
            unarchivedOk = false
            unarchiveErr = String(uRes.error || '宿主对话还原失败')
          }
        }
      }

      patch({ askHits: null })
      if (apiBridge.refresh) void apiBridge.refresh()
      if (apiBridge.loadChiefView) void apiBridge.loadChiefView(false)
      void listMissionsApi(store.sessionId || '')

      if (activeBlockedIds.length > 0) {
        patch({ notice: '⚠️ 任务线已标为归档，但有对话正在运行；请点击「停止并归档」' })
        return { ...out, hostArchiveBlocked: true, activeBlockedIds }
      }
      if (!unarchivedOk) {
        patch({ notice: `⚠️ 任务线已重新开启，但宿主对话还原失败：${unarchiveErr}` })
        return { ...out, hostUnarchiveFailed: true, hostUnarchiveError: unarchiveErr }
      }
      if (status === 'archived') {
        patch({
          notice: archivedNowCount > 0
            ? `✓ 已归档任务线并同步收起 ${archivedNowCount} 段对话`
            : '✓ 任务线已归档收起',
        })
      } else if (status === 'completed') {
        patch({ notice: '✓ 任务线已标为已完成' })
      } else if (status === 'paused') {
        patch({ notice: '⏸ 任务线已暂停' })
      } else if (status === 'active') {
        patch({ notice: '✓ 任务线已恢复推进' })
      }
    } else {
      patch({ notice: '⚠️ ' + String((out && out.error) || '更新任务线状态失败') })
    }
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '更新任务线状态失败') }
  }
}

export async function removeMissionApi(missionId, { archiveHostSessions = false, stopActivity = false } = {}) {
  const mId = String(missionId || '').trim()
  const beforeMsn = (Array.isArray(store.missionsCatalog) ? store.missionsCatalog : []).find(m => m && m.id === mId) || null
  try {
    const out = await call('missions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        op: 'remove',
        session: store.sessionId || '',
        missionId: mId,
      }),
    })
    if (out && out.ok) {
      if (archiveHostSessions) {
        const sids = Array.from(new Set([
          ...(Array.isArray(out.sessionIds) ? out.sessionIds : []),
          ...collectMissionSidsLocal(beforeMsn),
        ]))
        for (const sid of sids) {
          await tryHostArchiveSession(sid, { stopActivity })
        }
        tryRefreshHostSessions()
      }
      patch({ askHits: null, notice: '✓ 已清除该任务线索引（保留原始对话记录）' })
      if (apiBridge.refresh) void apiBridge.refresh()
      if (apiBridge.loadChiefView) void apiBridge.loadChiefView(false)
      if (apiBridge.loadArchives) void apiBridge.loadArchives(true)
      void listMissionsApi(store.sessionId || '')
    } else {
      patch({ notice: '⚠️ ' + String((out && out.error) || '移除任务线记录失败') })
    }
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '移除任务线记录失败') }
  }
}

export async function bindSessionToMissionApi(missionId, sessionId = '', retirePrevious = true) {
  const sid = String(sessionId || store.sessionId || '').trim()
  try {
    const out = await call('missions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        op: 'bind',
        session: sid,
        missionId: String(missionId || '').trim(),
        retirePrevious: retirePrevious !== false,
      }),
    })
    if (out && out.ok) {
      patch({ askHits: null, notice: '✓ 已接入任务线 · 第 ' + (out.generation || 1) + ' 段对话已接管' })
      if (apiBridge.refresh) void apiBridge.refresh()
      if (apiBridge.loadChiefView) void apiBridge.loadChiefView(false)
      if (apiBridge.loadArchives) void apiBridge.loadArchives(true)
      void listMissionsApi(sid)
    } else {
      patch({ notice: '⚠️ ' + String((out && out.error) || '接入任务线失败') })
    }
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '接入任务线失败') }
  }
}

export async function createIndependentMissionApi(sessionId = '', title = '') {
  const sid = String(sessionId || store.sessionId || '').trim()
  try {
    const out = await call('missions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        op: 'independent',
        session: sid,
        ...(title ? { title: String(title).trim() } : {}),
      }),
    })
    if (out && out.ok) {
      patch({ askHits: null, notice: '✓ 已新建独立任务线，本对话与原任务线完全隔离' })
      if (apiBridge.refresh) void apiBridge.refresh()
      if (apiBridge.loadChiefView) void apiBridge.loadChiefView(false)
      if (apiBridge.loadArchives) void apiBridge.loadArchives(true)
      void listMissionsApi(sid)
    } else {
      patch({ notice: '⚠️ ' + String((out && out.error) || '创建独立任务线失败') })
    }
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '创建独立任务线失败') }
  }
}

export async function pitStopSwapMissionApi({
  sessionId = '',
  missionId = '',
  customNote = '',
  title = '',
  autoStart = true,
} = {}) {
  const sid = String(sessionId || store.sessionId || '').trim()
  try {
    const out = await call('missions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        op: 'swap',
        session: sid,
        ...(missionId ? { missionId: String(missionId).trim() } : {}),
        ...(customNote ? { customNote: String(customNote).trim() } : {}),
        ...(title ? { title: String(title).trim() } : {}),
        autoStart: autoStart !== false,
      }),
    })
    if (out && out.ok) {
      if (out.newSessionId) {
        v300OpenSession(out.newSessionId, { retryMs: 220, force: true })
        if (autoStart !== false && !out.kickedOff) {
          const text = String(out.briefText || '').trim() || buildClientFallbackBrief({
            title: title || (out.mission && out.mission.title) || '',
            generation: out.generation,
            handoffArchiveId: out.handoffArchiveId,
            customNote,
          })
          const fb = await tryHostClientPrompt(out.newSessionId, text)
          if (fb && fb.ok) {
            out.kickedOff = true
            out.via = fb.via
          }
        }
      }
      patch({
        askHits: null,
        missionSwapModalOpen: false,
        notice: out.kickedOff
          ? '↪ 已开启第 ' + (out.generation || '?') + ' 段对话并唤醒 AI 接手'
          : '↪ 已新开第 ' + (out.generation || '?') + ' 段对话',
      })
      if (out.kickedOff) {
        tryRefreshHostSessions()
      }
      if (apiBridge.refresh) void apiBridge.refresh()
      if (apiBridge.loadChiefView) void apiBridge.loadChiefView(false)
      void listMissionsApi(out.newSessionId || sid)
    } else {
      patch({ notice: '⚠️ ' + String((out && out.error) || '无法在新对话中继续') })
    }
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '无法在新对话中继续') }
  }
}

export async function kickoffMissionApi(missionId, sessionId = '', customNote = '', hint = null) {
  const sid = String(sessionId || store.sessionId || '').trim()
  if (sid) v300OpenSession(sid)
  try {
    const out = await call('missions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        op: 'kickoff',
        session: sid,
        missionId: String(missionId || '').trim(),
        ...(sessionId ? { targetSessionId: String(sessionId).trim() } : {}),
        ...(customNote ? { customNote: String(customNote).trim() } : {}),
      }),
    })
    const targetSid = String((out && out.sessionId) || sid).trim()
    if (out && out.ok) {
      if (targetSid) {
        v300OpenSession(targetSid, { toast: '✓ 已发送开场交接并唤醒 AI 接手' })
      }
      try {
        const sessionsSvc = service('sessions') || (runtimeRefs.navigation && runtimeRefs.navigation.sessions) || null
        if (sessionsSvc && typeof sessionsSvc.refresh === 'function') void sessionsSvc.refresh()
      } catch {}
      void listMissionsApi(targetSid)
      return out
    }
    if (targetSid) {
      const fbText = String((out && out.briefText) || '').trim()
        || buildClientFallbackBrief({ ...(hint && typeof hint === 'object' ? hint : {}), ...(customNote ? { customNote } : {}) })
      const fb = await tryHostClientPrompt(targetSid, fbText)
      if (fb && fb.ok) {
        v300OpenSession(targetSid, { toast: '✓ 已发送开场交接并唤醒 AI' })
        try {
          const sessionsSvc = service('sessions') || (runtimeRefs.navigation && runtimeRefs.navigation.sessions) || null
          if (sessionsSvc && typeof sessionsSvc.refresh === 'function') void sessionsSvc.refresh()
        } catch {}
        void listMissionsApi(targetSid)
        return { ok: true, sessionId: targetSid, via: fb.via }
      }
      return { ok: false, sessionId: targetSid, error: (fb && fb.error) || (out && out.error) || '唤醒对话失败' }
    }
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '唤醒对话失败') }
  }
}

export async function fetchSttProvidersApi(sessionId = '') {
  const sid = String(sessionId || store.sessionId || '').trim()
  try {
    return await call('stt/probe', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ op: 'providers', session: sid }),
    })
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '获取 STT 引擎列表失败') }
  }
}

export async function probeSttApi({ sessionId = '', target = 'main', stt = null } = {}) {
  const sid = String(sessionId || store.sessionId || '').trim()
  try {
    return await call('stt/probe', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        op: 'probe',
        session: sid,
        target: target === 'wake' ? 'wake' : 'main',
        ...(stt && typeof stt === 'object' ? { stt } : {}),
      }),
    })
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '语音识别连通探测失败') }
  }
}

function findHostTeamsTabMatch() {
  try {
    if (typeof document === 'undefined' || !document.querySelectorAll) {
      return null
    }
    const candidates = Array.from(document.querySelectorAll('button, [role="tab"]'))
    const tabMatches = []
    for (const el of candidates) {
      if (!el || typeof el.click !== 'function') continue
      if (typeof el.closest === 'function' && el.closest('[data-cui-page], .dnb-root, #dsh-chief-root')) continue
      const rawText = String(el.textContent || el.getAttribute?.('aria-label') || '').replace(/\s+/g, ' ').trim()
      if (!rawText || rawText.length > 24) continue
      const exact = /^(?:编队|多\s*Agent\s*编队|Agent\s*Teams|Teams)$/i.test(rawText)
      const prefixed = /^(?:编队|多\s*Agent\s*编队|Agent\s*Teams|Teams)(?:\s*[\d(（].*)?$/i.test(rawText)
      if (!exact && !prefixed) continue
      let visible = true
      if (typeof el.getBoundingClientRect === 'function') {
        const rect = el.getBoundingClientRect()
        if (rect && rect.width === 0 && rect.height === 0) visible = false
      }
      if (!visible) continue
      tabMatches.push({ el, score: exact ? 2 : 1, rawText })
    }
    tabMatches.sort((a, b) => b.score - a.score)
    return tabMatches[0] || null
  } catch {
    return null
  }
}

export function hasHostTeamsTab() {
  return Boolean(findHostTeamsTabMatch())
}

/**
 * Safely locate and activate an installed 「编队」 / Teams tab (e.g. dsh-context) in the main pane.
 */
export function openHostOfficialTeamsTab() {
  const match = findHostTeamsTabMatch()
  if (match) {
    try {
      match.el.click()
      return { ok: true, via: 'dom-tab', label: match.rawText }
    } catch {}
  }
  patch({
    notice: '当前窗口未检测到「编队」页签（该视图通常由 dsh-context 等插件提供）',
  })
  return { ok: false, reason: 'host_tab_not_found' }
}
