/**
 * src/client/api/chief/advisor-portability.js — Advisor consult, GitHub star & portability bundle APIs.
 * Extracted from src/client/api/chief.js.
 */
import { store, patch } from '../../store.js'
import { bi } from '../../i18n.js'
import { apiBridge, call, applySecView } from '../transport.js'

export async function fetchGithubStarStatus({ checkPersonal = true, force = false, syncLocalStar = null, syncSeq = 0 } = {}) {
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'github.star_status',
        checkPersonal: Boolean(checkPersonal),
        force: Boolean(force),
        ...(typeof syncLocalStar === 'boolean' ? { syncLocalStar } : {}),
        ...(Number(syncSeq) > 0 ? { syncSeq: Math.round(Number(syncSeq)) } : {}),
      }),
    })
    if (value && value.ok) {
      const curStar = store.githubStarState || {}
      const prevRev = Number(curStar.persistedRevision) || 0
      const nextRev = Number(value.persistedRevision) || 0
      const isStaleRev = prevRev > 0 && nextRev < prevRev
      patch({
        githubStarState: {
          ...curStar,
          starCount: typeof value.starCount === 'number' ? value.starCount : curStar.starCount ?? null,
          starred: isStaleRev ? (curStar.starred ?? null) : (typeof value.starred === 'boolean' ? value.starred : null),
          persistedStarred: isStaleRev ? Boolean(curStar.persistedStarred) : Boolean(value.persistedStarred),
          persistedState: isStaleRev ? (curStar.persistedState || 'unset') : (value.persistedState || 'unset'),
          persistedRevision: isStaleRev ? prevRev : nextRev,
          persistStatus: isStaleRev ? (curStar.persistStatus || 'unchanged') : (value.persistStatus || 'unchanged'),
          ghAvailable: Boolean(value.ghAvailable),
          ghAuthenticated: Boolean(value.ghAuthenticated),
          syncedVia: value.syncedVia || 'public',
          busy: false,
        },
      })
      if (isStaleRev) {
        return { ...value, staleIgnoredByClient: true }
      }
    }
    return value
  } catch {
    return null
  }
}

export async function toggleGithubStarApi({ desired = null } = {}) {
  const prevState = store.githubStarState || {}
  patch({ githubStarState: { ...prevState, busy: true } })
  try {
    const value = await call('chief/fact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId || '',
        op: 'github.star_toggle',
        ...(typeof desired === 'boolean' ? { desired } : {}),
      }),
    })
    if (value && value.ok) {
      const curStar = store.githubStarState || prevState
      const prevRev = Number(curStar.persistedRevision) || 0
      const nextRev = Number(value.persistedRevision) || 0
      const isStaleRev = prevRev > 0 && nextRev < prevRev
      patch({
        githubStarState: {
          ...curStar,
          starCount: typeof value.starCount === 'number' ? value.starCount : curStar.starCount ?? null,
          starred: isStaleRev ? (curStar.starred ?? null) : (typeof value.starred === 'boolean' ? value.starred : curStar.starred ?? null),
          ...(!isStaleRev && typeof value.persistedStarred === 'boolean' ? { persistedStarred: value.persistedStarred } : {}),
          ...(!isStaleRev && value.persistedState ? { persistedState: value.persistedState } : {}),
          ...(!isStaleRev && nextRev > 0 ? { persistedRevision: nextRev } : {}),
          ghAvailable: Boolean(value.ghAvailable),
          ghAuthenticated: Boolean(value.ghAuthenticated),
          syncedVia: value.syncedVia || 'public',
          busy: false,
        },
      })
    }
    return value
  } catch {
    patch({ githubStarState: { ...prevState, busy: false } })
    return null
  }
}

export async function cancelAdvisorConsultApi(sessionId = '') {
  const sid = String(sessionId || store.sessionId || '').trim() || 'global'
  try {
    const out = await call('chief/config', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: sid,
        cancelAdvisorConsult: true,
        reason: 'user_cancelled',
      }),
    })
    if (out && out.advisorConsults) {
      patch({
        chiefMeta: {
          ...(store.chiefMeta || {}),
          advisorConsults: out.advisorConsults,
        },
      })
    }
    return out
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '停止顾问咨询失败') }
  }
}

export async function triggerAdvisorConsultApi({ stage = 'general', question = '', sessionId = '' } = {}) {
  const sid = String(sessionId || store.sessionId || '').trim()
  if (!sid || sid === 'global') {
    patch({ notice: bi('请先绑定一个具体对话，再请顾问把关', 'Bind a conversation first before requesting advisor review') })
    return { ok: false, error: 'no_session' }
  }
  const prevMeta = (store && store.chiefMeta) || {}
  if (prevMeta.advisorEnabled === false) {
    patch({
      settingsOpen: true,
      settingsSubTab: 'safety',
      notice: bi('全局顾问开关已关闭，请先开启后再试', 'Global advisor switch is off; enable it in Settings'),
    })
    return { ok: false, disabledBy: 'global' }
  }
  if (prevMeta.advisorDisabled === true) {
    patch({
      notice: bi('当前对话已单独停用顾问，请在顶栏重新选回模型', 'Advisor is disabled for this chat; re-enable in model picker'),
    })
    return { ok: false, disabledBy: 'session' }
  }
  const prevConsults = (prevMeta.advisorConsults && typeof prevMeta.advisorConsults === 'object')
    ? prevMeta.advisorConsults
    : { enabled: prevMeta.sessionEnabled !== false, history: [] }
  const optimisticId = 'advc-ui-' + Date.now()
  patch({
    chiefMeta: {
      ...prevMeta,
      advisorConsults: {
        ...prevConsults,
        enabled: true,
        active: {
          id: optimisticId,
          source: 'operator',
          turn: 0,
          stage,
          stageLabel: stage === 'before_done' ? '完工前终检' : (stage === 'before_edit' ? '动手前复核' : '手动复核把关'),
          modelRef: prevMeta.advisorModelRef || prevMeta.advisorDefaultModelRef || prevMeta.modelRef || '',
          modelLabel: prevMeta.advisorModelRef || prevMeta.advisorDefaultModelRef || prevMeta.modelRef || '顾问模型',
          question: String(question || '').trim(),
          contextTier: prevMeta.advisorContextTier || 'standard',
          imageCount: 0,
          startedAt: Date.now(),
          elapsedMs: 0,
          status: 'running',
        },
      },
    },
  })
  const reqEpochAdv = Number(store.sessionEpoch || 0)
  try {
    const out = await call('chief/ask', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: sid,
        quickAction: 'advisor_consult',
        stage,
        text: String(question || '').trim(),
      }),
    })
    if (reqEpochAdv !== Number(store.sessionEpoch || 0)) return out
    if (out && out.advisorConsults) {
      patch({
        chiefMeta: {
          ...(store.chiefMeta || {}),
          advisorConsults: out.advisorConsults,
        },
      })
    } else {
      const curMeta = (store && store.chiefMeta) || {}
      const curAdv = curMeta.advisorConsults || prevConsults
      if (curAdv && curAdv.active && curAdv.active.id === optimisticId) {
        patch({ chiefMeta: { ...curMeta, advisorConsults: { ...curAdv, active: null } } })
      }
    }
    const consult = out && out.consult ? out.consult : null
    if (consult && consult.available) {
      patch({ notice: bi('🩺 顾问把关已完成，意见已呈现在首页上方与状态条', '🩺 Advisor review complete') })
    } else if (consult && consult.aborted) {
      patch({ notice: bi('已停止本次顾问把关', 'Advisor review stopped') })
    } else {
      patch({ notice: '⚠️ ' + String((consult && (consult.advice || consult.error)) || (out && out.error) || bi('顾问暂时未响应', 'Advisor unavailable')) })
    }
    return out
  } catch (error) {
    if (reqEpochAdv !== Number(store.sessionEpoch || 0)) return { ok: false, aborted: true }
    const curMeta = (store && store.chiefMeta) || {}
    const curAdv = curMeta.advisorConsults || prevConsults
    if (curAdv && curAdv.active && curAdv.active.id === optimisticId) {
      patch({ chiefMeta: { ...curMeta, advisorConsults: { ...curAdv, active: null } } })
    }
    const msg = String((error && error.message) || error || '发起顾问把关失败')
    patch({ error: msg })
    return { ok: false, error: msg }
  }
}

export async function fetchDiagnosticsSnapshotApi({ sessionId = '', scopes, auditLimit = 200 } = {}) {
  try {
    return await call('diagnostics/snapshot', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: sessionId || store.sessionId || '',
        ...(Array.isArray(scopes) ? { scopes } : {}),
        auditLimit,
      }),
    })
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '获取运行态观测失败') }
  }
}

export async function exportChiefBundleApi({ mode = 'full', scopes, sessionId = '', auditLimit = 200 } = {}) {
  try {
    return await call('bundle/export', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        mode,
        ...(Array.isArray(scopes) ? { scopes } : {}),
        session: sessionId || store.sessionId || '',
        auditLimit,
      }),
    })
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '导出迁移包失败') }
  }
}

export async function previewChiefBundleImportApi({ base64 = '', configMode = 'overwrite', vaultMode = 'merge', selectedScopes } = {}) {
  try {
    return await call('bundle/preview-import', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        base64,
        configMode,
        vaultMode,
        ...(Array.isArray(selectedScopes) ? { selectedScopes } : {}),
      }),
    })
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '预览导入包失败') }
  }
}

export async function importChiefBundleApi({
  base64 = '',
  configMode = 'overwrite',
  vaultMode = 'merge',
  selectedScopes,
  confirmSecurityChanges = false,
  _byUserClick = true,
} = {}) {
  try {
    return await call('bundle/import', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        base64,
        configMode,
        vaultMode,
        ...(Array.isArray(selectedScopes) ? { selectedScopes } : {}),
        confirmSecurityChanges: Boolean(confirmSecurityChanges),
        _byUserClick: Boolean(_byUserClick),
      }),
    })
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '执行安全导入失败') }
  }
}

export async function rollbackChiefBundleApi({ rollbackId = '', action = 'restore' } = {}) {
  try {
    return await call('bundle/rollback', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action, rollbackId }),
    })
  } catch (error) {
    return { ok: false, error: String((error && error.message) || error || '执行回滚失败') }
  }
}
