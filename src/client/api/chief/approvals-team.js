/**
 * src/client/api/chief/approvals-team.js — Approvals, elevations, peer/bubble harness & suggestion APIs.
 * Extracted from src/client/api/chief.js.
 */
import { store, patch } from '../../store.js'
import { bi } from '../../i18n.js'
import { shortSession } from '../../utils.js'
import { CHIEF_PERMISSION_LABELS } from '../../constants.js'
import { stopChiefSpeech } from '../../tts.js'
import { apiBridge, call, applySecView, resolveChiefSuggestionWorkFx, withChiefWorkFx } from '../transport.js'
import { refresh } from '../board.js'

export async function decideApproval(approvalId, decision) {
  if (!approvalId) return null
  stopChiefSpeech()
  const pendingList = Array.isArray(store.chiefMeta && store.chiefMeta.pendingApprovals)
    ? store.chiefMeta.pendingApprovals
    : []
  const targetApr = pendingList.find(a => a && a.id === approvalId) || null
  const isCompactApprove = decision === 'approve' && targetApr && targetApr.kind === 'compact'
  const setTaskBusy = decision === 'approve' && !isCompactApprove
  const reqEpoch = Number(store.sessionEpoch || 0)
  const expectedEpoch = Number((store.chiefMeta && store.chiefMeta.controlEpoch) || 0)
  const isSimpleUi = store.uiExperienceMode !== 'expert' && !store.classicSimple
  const startedAt = setTaskBusy ? Date.now() : 0
  const prevDismissed = store.dismissedApprovalIds || {}
  patch({
    dismissedApprovalIds: { ...prevDismissed, [approvalId]: true },
    openApprovalModalId: '',
    approvalBusyId: approvalId,
    ...(setTaskBusy ? { secBusy: true, secBusyStartedAt: startedAt } : {}),
    error: '',
    notice: decision === 'approve'
      ? (isCompactApprove ? '✓ 已授权压缩：正在后台整理上下文…' : '✓ 已确认，正在后台执行…')
      : '已拒绝本次操作',
  })
  const runRequest = () => call('chief/approval', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      session: store.sessionId,
      id: approvalId,
      decision,
      expectedEpoch,
    }),
  })
  try {
    const value = isCompactApprove
      ? await withChiefWorkFx(
          {
            tone: 'archive',
            tab: store.tab || 'chief',
            label: '🗜️ 正在抢救细节并压缩主对话（大上下文约需数十秒）…',
          },
          runRequest,
        )
      : await runRequest()
    if (reqEpoch !== Number(store.sessionEpoch || 0)) return value
    const prevResolvedApr = store.resolvedApprovalIds || {}
    patch({
      resolvedApprovalIds: { ...prevResolvedApr, [approvalId]: true },
      approvalBusyId: '',
      openApprovalModalId: '',
      ...(setTaskBusy ? { secBusy: false, secBusyStartedAt: 0, c4DeliveryWatchUntil: Date.now() + 60_000 } : {}),
      notice: decision === 'approve'
        ? (value && value.resumed
            ? '✓ 已批准并继续完成了原任务'
            : ((value && value.executed) ? '✓ 已批准并执行这次操作' : '✓ 已批准操作'))
        : '已拒绝这次操作',
    })
    void refresh()
    return value
  } catch (error) {
    if (store.sessionEpoch !== reqEpoch) return null
    const nextDismissed = { ...(store.dismissedApprovalIds || {}) }
    delete nextDismissed[approvalId]
    patch({
      dismissedApprovalIds: nextDismissed,
      approvalBusyId: '',
      ...(setTaskBusy ? { secBusy: false, secBusyStartedAt: 0 } : {}),
      error: String((error && error.message) || error),
    })
    return null
  }
}

export async function decideElevation(elevationId, decision, targetMode, confirmedChiefRisk = false) {
  if (!elevationId) return null
  stopChiefSpeech()
  const reqEpoch = store.sessionEpoch
  const isSimpleUi = store.uiExperienceMode !== 'expert' && !store.classicSimple
  const startedAt = decision === 'approve' ? Date.now() : 0
  const prevDismissedElev = store.dismissedElevationIds || {}
  patch({
    dismissedElevationIds: { ...prevDismissedElev, [elevationId]: true },
    elevationBusy: true,
    ...(decision === 'approve' ? { secBusy: true, secBusyStartedAt: startedAt } : {}),
    error: '',
    ...(decision === 'approve'
      ? { notice: isSimpleUi ? bi('已确认，正在继续推进…', 'Confirmed — continuing…') : '已批准提权，正在继续执行…' }
      : {}),
  })
  try {
    const value = await call('chief/elevation', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId,
        id: elevationId,
        decision,
        ...(targetMode ? { targetMode } : {}),
        confirmedChiefRisk: Boolean(confirmedChiefRisk),
      }),
    })
    if (store.sessionEpoch !== reqEpoch) return value
    const prevResolvedElev = store.resolvedElevationIds || {}
    patch({
      resolvedElevationIds: { ...prevResolvedElev, [elevationId]: true },
      elevationBusy: false,
      elevationAgreed: false,
      elevationChosenMode: '',
      ...(decision === 'approve' ? { secBusy: false, secBusyStartedAt: 0, secLatestReply: null, c4DeliveryWatchUntil: Date.now() + 60_000 } : {}),
      notice: decision === 'approve'
        ? (isSimpleUi
            ? (value && value.resumed ? bi('已确认并继续推进任务', 'Confirmed — continuing task') : bi('已确认执行权限', 'Permission confirmed'))
            : (value && value.resumed
                ? ('已批准升到 ' + (CHIEF_PERMISSION_LABELS[value.permissionMode || targetMode] || targetMode) + ' 并继续运行')
                : ('已批准升到 ' + (CHIEF_PERMISSION_LABELS[value.permissionMode || targetMode] || targetMode))))
        : '已拒绝提升权限',
    })
    void refresh()
    return value
  } catch (error) {
    if (store.sessionEpoch !== reqEpoch) return null
    const nextDismissedElev = { ...(store.dismissedElevationIds || {}) }
    delete nextDismissedElev[elevationId]
    const payload = error && error.payload
    if (payload && payload.requireChiefRiskConfirm) {
      patch({
        dismissedElevationIds: nextDismissedElev,
        elevationBusy: false,
        ...(decision === 'approve' ? { secBusy: false, secBusyStartedAt: 0 } : {}),
        error: isSimpleUi ? '开启离桌托管前，请先勾选下方的风险确认框' : '开启 L3 自主前，请先勾选下方的风险确认框',
      })
      return null
    }
    patch({
      dismissedElevationIds: nextDismissedElev,
      elevationBusy: false,
      ...(decision === 'approve' ? { secBusy: false, secBusyStartedAt: 0 } : {}),
      error: String((error && error.message) || error),
    })
    return null
  }
}

function syncDeferredBubble(value) {
  if (!value || value.view || !value.bubble || typeof value.bubble !== 'object') return
  const prevSec = (store.secView && typeof store.secView === 'object') ? store.secView : {}
  patch({ secView: { ...prevSec, bubble: value.bubble } })
  if (apiBridge.loadChiefView) void apiBridge.loadChiefView(false)
}

export async function togglePeerSessionLink(peerId, linked) {
  try {
    const value = await call('chief/link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      timeoutMs: 15000,
      body: JSON.stringify({ session: store.sessionId, peerSession: peerId, linked }),
    })
    syncDeferredBubble(value)
    patch({
      notice: linked
        ? '已连上该对话，两边会同步进度和消息'
        : '已断开连接，两边的摘要和记录已分开',
    })
    return value
  } catch (error) {
    patch({ error: String((error && error.message) || error) })
    void apiBridge.loadChiefView(false)
    return null
  }
}

export async function toggleBubbleHarness(provider, joined, meta = {}) {
  try {
    const value = await call('chief/link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      timeoutMs: 15000,
      body: JSON.stringify({
        session: store.sessionId,
        op: 'harness_toggle',
        provider,
        label: meta.label || '',
        role: meta.role || '',
        joined: Boolean(joined),
      }),
    })
    syncDeferredBubble(value)
    patch({
      notice: joined
        ? bi(`🫧 已将 ${meta.label || provider} 拖入协同水泡`, `🫧 Added ${meta.label || provider} to Bubble`)
        : bi(`🫧 已将 ${meta.label || provider} 移出协同水泡`, `🫧 Removed ${meta.label || provider} from Bubble`),
    })
    return value
  } catch (error) {
    patch({ error: String((error && error.message) || error) })
    void apiBridge.loadChiefView(false)
    return null
  }
}

export async function toggleBubbleLock(locked, reason = '') {
  try {
    const value = await call('chief/link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      timeoutMs: 15000,
      body: JSON.stringify({
        session: store.sessionId,
        op: 'bubble_lock',
        locked: Boolean(locked),
        reason,
      }),
    })
    syncDeferredBubble(value)
    patch({
      notice: locked
        ? bi('🔒 协同水泡结构已锁死，禁止工作期间拆解成员', '🔒 Bubble structure locked while active')
        : bi('🔓 已解除协同水泡结构锁定', '🔓 Bubble structure unlocked'),
    })
    return value
  } catch (error) {
    patch({ error: String((error && error.message) || error) })
    void apiBridge.loadChiefView(false)
    return null
  }
}

export async function emergencyStopBubble() {
  try {
    const value = await call('chief/link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId,
        op: 'bubble_emergency_stop',
      }),
    })
    patch({
      notice: bi(
        `⏹ 已急停解体并停止 ${(value && value.stoppedCount) || 0} 个在途执行，水泡结构已解锁`,
        `⏹ Stopped ${(value && value.stoppedCount) || 0} active run(s) & unlocked Bubble`,
      ),
    })
    return value
  } catch (error) {
    patch({ error: String((error && error.message) || error) })
    void apiBridge.loadChiefView(false)
    return null
  }
}

export async function dispatchBubbleHarness(provider, text, label = '', chainNext = null, readOnly = false) {
  const session = store.sessionId
  try {
    const bodyObj = {
      session,
      op: 'harness_dispatch',
      readOnly: readOnly === true,
      provider,
      text,
      label,
    }
    if (chainNext && typeof chainNext === 'object' && chainNext.provider) {
      bodyObj.chainNext = {
        provider: chainNext.provider,
        instruction: chainNext.instruction || '',
      }
    }
    const value = await call('chief/link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(bodyObj),
    })
    if (store.sessionId !== bodyObj.session) return value
    if (!value?.ok) throw new Error(bi('未收到派单确认', 'Dispatch not confirmed'))
    const scope = value.sandbox === 'read-only' ? bi('（只读）', ' (read-only)')
      : value.sandbox === 'workspace-write' ? bi('（可写入项目）', ' (workspace write)') : ''
    patch({
      notice: chainNext && chainNext.provider
        ? bi(
            `⚡ 已派发给 @${provider}（完成后将自动转交 @${chainNext.provider}）`,
            `⚡ Dispatched to @${provider} (will chain to @${chainNext.provider})`,
          )
        : bi(
            `@${provider} 已启动${scope}，完成后会发回结果`,
            `@${provider} started${scope}. Results will follow.`,
          ),
    })
    return value
  } catch (error) {
    const reason = String(error?.message || error)
    const message = error?.status >= 400 && error.status < 500 && error.status !== 408
      ? reason : bi('派单结果未确认，请先检查运行记录再重试。', 'Check recent runs before retrying. ') + ' ' + reason
    if (store.sessionId === session) {
      patch({ error: message })
      void apiBridge.loadChiefView(false)
    }
    return { ok: false, error: message }
  }
}

export async function refreshBubbleDiscovery() {
  try {
    const value = await call('chief/link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      timeoutMs: 15000,
      body: JSON.stringify({
        session: store.sessionId,
        op: 'bubble_refresh',
      }),
    })
    syncDeferredBubble(value)
    const ref = (value && value.refreshed) || {}
    const hCount = Number(ref.harnesses) || 0
    const sCount = Number(ref.otherSessions) || 0
    patch({
      notice: bi(
        `↻ 已刷新待命池：发现 ${hCount} 个外部工具 · ${sCount} 个其他对话窗口`,
        `↻ Refreshed Standby: ${hCount} external tool(s) · ${sCount} conversation window(s)`,
      ),
    })
    return value
  } catch (error) {
    patch({ error: String((error && error.message) || error) })
    return null
  }
}

export function requestTogglePeerLink(sess, nextLinked) {
  if (!sess || !sess.id) return
  if (nextLinked) {
    patch({
      peerLinkConfirmModal: {
        peerId: sess.id,
        peerTitle: sess.name || shortSession(sess.id),
        peerObjective: sess.objective || '',
      },
    })
    return
  }
  void togglePeerSessionLink(sess.id, false)
}

export async function decideSuggestion(sug, decision, editedText = '', boundField = '', pinGlobal = undefined) {
  if (!sug || !sug.id) return null
  const reqEpoch = store.sessionEpoch
  patch({ secBusy: true, error: '' })
  try {
    const value = await call('chief/suggestion', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        session: store.sessionId,
        id: sug.id,
        decision,
        ...(editedText ? { text: editedText } : {}),
        ...(boundField ? { boundField } : {}),
        ...(typeof pinGlobal === 'boolean' ? { pinGlobal } : {}),
      }),
    })
    if (store.sessionEpoch !== reqEpoch) return value
    if (decision === 'approve') {
      if (sug.kind === 'bound') {
        const applied = (value && value.boundApplied) || {}
        const label = applied.label || sug.targetLabel || '边界'
        const isPinned = Boolean(applied.pinned)
        const replacedN = Number(applied.replacedCount || (Array.isArray(sug.replaces) ? sug.replaces.length : 0))
        if (replacedN > 0) {
          patch({ notice: `${isPinned ? '📌 ' : ''}已把 ${replacedN} 条规则合并进【${label}】${isPinned ? '（所有任务通用）' : '（只限这次）'}` })
        } else {
          patch({ notice: `${isPinned ? '📌 已添加到全局' : '已添加到本对话'}【${label}】` })
        }
      } else if (sug.kind === 'guard_wall') {
        const applied = value && value.wallApplied
        patch({ notice: '🚧 已启用自定义拦截规则：' + ((applied && applied.title) || sug.title || '') })
      } else if (sug.kind === 'wall_removal') {
        const removed = value && value.wallRemoved
        patch({
          notice: removed && removed.action === 'remove'
            ? `🚧 已删除自定义拦截规则：${removed.title || sug.title || ''}`
            : `⏸ 已暂停自定义拦截规则：${(removed && removed.title) || sug.title || ''}`,
        })
      } else if (sug.kind === 'advice') {
        patch({ notice: '💡 已采纳建议并发送 → @' + (sug.targetLabel || sug.target || '主对话') })
      } else {
        patch({ notice: '已发送 → @' + (sug.targetLabel || sug.target) })
      }
      void refresh()
    }
    return value
  } catch (error) {
    if (store.sessionEpoch === reqEpoch) patch({ error: String((error && error.message) || error) })
    return null
  } finally {
    if (store.sessionEpoch === reqEpoch) patch({ secBusy: false })
  }
}

export async function executePendingSuggestions(opts = {}) {
  const reqEpoch = store.sessionEpoch
  const allPending = (store.secView && Array.isArray(store.secView.suggestions))
    ? store.secView.suggestions.filter(s => s && s.status === 'pending')
    : []
  const targetList = (Array.isArray(opts.ids) && opts.ids.length)
    ? allPending.filter(s => opts.ids.includes(s.id))
    : allPending
  const fxSpec = resolveChiefSuggestionWorkFx(targetList)
  return await withChiefWorkFx({ ...fxSpec, minMs: 480 }, async () => {
    patch({ secBusy: true, error: '' })
    try {
      const value = await call('chief/suggestion', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          session: store.sessionId,
          decision: 'execute_batch',
          batch: true,
          ...(Array.isArray(opts.ids) && opts.ids.length ? { ids: opts.ids } : {}),
          ...(typeof opts.includeGoalApproval === 'boolean' ? { includeGoalApproval: opts.includeGoalApproval } : {}),
          ...(typeof opts.pinGlobalDefault === 'boolean' ? { pinGlobalDefault: opts.pinGlobalDefault } : {}),
        }),
      })
      if (store.sessionEpoch !== reqEpoch) return value
      const execCount = Number(value && value.executedCount) || 0
      const blockedCount = Number(value && value.blockedCount) || 0
      const skippedGoals = Number(value && value.skippedGoalCount) || 0
      const parts = [`✓ 已执行 ${execCount} 条建议`]
      if (blockedCount > 0) parts.push(`拦住 ${blockedCount} 条越界建议`)
      if (skippedGoals > 0) parts.push(`还有 ${skippedGoals} 条完成确认需要你单独点`)
      patch({ notice: parts.join(' · ') })
      void refresh()
      return value
    } catch (error) {
      if (store.sessionEpoch === reqEpoch) patch({ error: String((error && error.message) || error) })
      return null
    } finally {
      if (store.sessionEpoch === reqEpoch) patch({ secBusy: false })
    }
  })
}

export async function dismissPendingSuggestions(list = []) {
  const targets = (Array.isArray(list) ? list : []).filter(s => s && s.id && s.status === 'pending')
  if (!targets.length) return true
  const reqEpoch = store.sessionEpoch
  patch({ secBusy: true, error: '' })
  try {
    for (const sug of targets) {
      await call('chief/suggestion', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ session: store.sessionId, id: sug.id, decision: 'dismiss' }),
      })
    }
    if (store.sessionEpoch !== reqEpoch) return true
    patch({ notice: `已忽略 ${targets.length} 条建议` })
    void refresh()
    return true
  } catch (error) {
    if (store.sessionEpoch === reqEpoch) patch({ error: String((error && error.message) || error) })
    return false
  } finally {
    if (store.sessionEpoch === reqEpoch) patch({ secBusy: false })
  }
}

export async function requestConsolidateBounds(field = '', items = []) {
  if (store.secBusy || store.boundConsolidating) return null
  const reqEpoch = store.sessionEpoch
  const tag = field || 'all'
  return await withChiefWorkFx(
    { tone: 'bounds', tab: 'boundaries', boundSubTab: 'rules', label: '正在合并边界规则…' },
    async () => {
      patch({ boundConsolidating: tag, secBusy: true, error: '' })
      try {
        const cleanItems = Array.isArray(items) ? items.filter(Boolean) : []
        const value = await call('chief/consolidate-bounds', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            session: store.sessionId,
            field,
            items: cleanItems,
          }),
        })
        if (store.sessionEpoch !== reqEpoch) return value
        if (value && value.ok) {
          const nextSel = { ...(store.boundSelected || { allowed: [], forbidden: [], notes: [] }) }
          if (field && nextSel[field]) nextSel[field] = []
          else {
            nextSel.allowed = []
            nextSel.forbidden = []
            nextSel.notes = []
          }
          patch({
            boundSelected: nextSel,
            notice: '🏛 边界规则已合并成 1 条，请在上方建议卡片里确认',
          })
        }
        return value
      } catch (error) {
        if (store.sessionEpoch === reqEpoch) patch({ error: String((error && error.message) || error) })
        return null
      } finally {
        if (store.sessionEpoch === reqEpoch) patch({ boundConsolidating: '', secBusy: false })
      }
    },
  )
}

export function prefillSuggestion(sug) {
  if (!sug) return
  patch({
    secTarget: sug.target || 'lead',
    secMode: sug.mode || 'steer',
    secInput: sug.draftText || '',
    notice: '已填到下面输入框，改好就能发',
  })
  if (sug.id && !sug.isSynthetic) void decideSuggestion(sug, 'dismiss')
}
