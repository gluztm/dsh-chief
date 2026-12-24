// @ts-check
import { bi, isEn } from '../i18n.js'
import { patch, runtimeRefs, store } from '../store.js'

/**
 * Resolve host-supplied localized text object (e.g. displayReason / intent.display.*)
 * into a single display string matching the active UI language.
 * @param {any} val
 * @param {string} [fallback]
 * @returns {string}
 */
export function c4HostResolveLocalizedText(val, fallback = '') {
  if (typeof val === 'string') return val.trim() || fallback
  if (!val || typeof val !== 'object') return fallback
  const keys = isEn()
    ? ['en', 'zh-CN', 'zh', 'zh-Hans']
    : ['zh-CN', 'zh', 'zh-Hans', 'en']
  for (const k of keys) {
    if (typeof val[k] === 'string' && val[k].trim()) return val[k].trim()
  }
  for (const v of Object.values(val)) {
    if (typeof v === 'string' && v.trim()) return v.trim()
  }
  return fallback
}

/**
 * Convert a live DSH host PendingApproval or PendingQuestion object into a
 * plain serializable summary safe for `store.hostPendingInteractions`.
 * Returns null for settled review cards or closed/unavailable channels.
 * @param {string} sessionId
 * @param {any} interaction
 * @returns {Record<string, any> | null}
 */
export function c4HostSummarizeInteraction(sessionId, interaction) {
  const sid = String(sessionId || '').trim()
  if (!sid || !interaction || typeof interaction !== 'object') return null
  const kind = String(interaction.kind || '').trim()
  const key = String(interaction.key || '').trim()
  if (!kind || !key) return null

  if (kind === 'approval') {
    if (interaction.answerable === false) return null
    const toolName = String(interaction.toolName || '').trim()
    const detail = c4HostResolveLocalizedText(interaction.displayReason, String(interaction.reason || '').trim())
    return {
      key,
      sessionId: sid,
      uiKind: 'approval',
      toolName,
      callId: String(interaction.callId || '').trim(),
      title: bi('主会话请求操作权限：', 'Host permission request: ') + (toolName || bi('工具操作', 'Tool action')),
      detail,
      allowLabel: bi('允许本次', 'Allow once'),
      rejectLabel: bi('拒绝', 'Reject'),
      answerable: true,
    }
  }

  if (kind === 'question' || kind === 'plan-review') {
    if (Array.isArray(interaction.review)) return null
    const questions = Array.isArray(interaction.questions) ? interaction.questions : []
    if (!questions.length) return null
    const snap = typeof interaction.snapshot === 'function' ? interaction.snapshot() : null
    if (snap && (snap.closed || snap.channel === 'none')) return null

    const q0 = questions[0]
    const intent0 = q0 && typeof q0 === 'object' ? q0.intent : null
    if (questions.length === 1 && intent0 && intent0.kind === 'approval') {
      const subjectName = String(intent0.subject?.name || '').trim()
      const approveVal = String(intent0.approve || '').trim()
      const rejectVal = String(intent0.reject || '').trim()
      const alwaysVal = intent0.always ? String(intent0.always).trim() : ''
      if (!approveVal || !rejectVal) return null
      return {
        key,
        sessionId: sid,
        uiKind: 'cua_approval',
        questionId: String(q0.id || ''),
        subjectName,
        title: c4HostResolveLocalizedText(
          intent0.display?.question,
          String(q0.question || bi('请求电脑操控或应用授权', 'Application control approval')),
        ),
        detail: c4HostResolveLocalizedText(intent0.display?.detail, String(q0.detail || '')),
        approveLabel: c4HostResolveLocalizedText(intent0.display?.approve, approveVal || bi('允许本次', 'Allow once')),
        approveValue: approveVal,
        rejectLabel: bi('拒绝', 'Reject'),
        rejectValue: rejectVal,
        alwaysLabel: alwaysVal ? bi('始终允许', 'Always allow') : '',
        alwaysValue: alwaysVal,
      }
    }

    if (kind === 'plan-review' || (intent0 && intent0.kind === 'plan-review')) {
      const opts = Array.isArray(q0?.options)
        ? q0.options
            .map((/** @type {any} */ o) => ({
              label: String(o?.label || '').trim(),
              description: String(o?.description || '').trim(),
            }))
            .filter((/** @type {{ label: string }} */ o) => Boolean(o.label))
        : []
      return {
        key,
        sessionId: sid,
        uiKind: 'plan_review',
        questionId: String(q0?.id || ''),
        title: String(q0?.question || bi('主会话方案待确认', 'Plan ready for review')),
        detail: String(q0?.detail || ''),
        approveValue: String(intent0?.approve || opts[0]?.label || ''),
        options: opts,
      }
    }

    const serialized = questions.map((/** @type {any} */ q, idx) => ({
      id: String(q?.id || 'q-' + idx),
      header: String(q?.header || '').trim(),
      question: String(q?.question || '').trim(),
      detail: String(q?.detail || '').trim(),
      multiSelect: Boolean(q?.multiSelect),
      options: Array.isArray(q?.options)
        ? q.options
            .map((/** @type {any} */ o) => ({
              label: String(o?.label || '').trim(),
              description: String(o?.description || '').trim(),
            }))
            .filter((/** @type {{ label: string }} */ o) => Boolean(o.label))
        : [],
    }))
    return {
      key,
      sessionId: sid,
      uiKind: 'question',
      title: serialized[0]?.question || bi('主会话有一个问题待答复', 'Host question waiting'),
      questions: serialized,
      dismissal: interaction.dismissal === 'hide' ? 'hide' : 'cancel',
      countdownRemainingMs: typeof snap?.countdown?.remainingMs === 'number' ? snap.countdown.remainingMs : undefined,
    }
  }

  return null
}

/**
 * Sync host `ctx.uiSession.sessionStatus` snapshot into `runtimeRefs.hostInteractions`
 * and `store.hostPendingInteractions`. Only triggers `patch()` when serialized state changes.
 * @param {any} statusMap
 */
export function c4HostSyncSessionStatusMap(statusMap) {
  /** @type {Map<string, any>} */
  const liveMap = new Map()
  /** @type {Record<string, any>} */
  const summaries = {}
  if (statusMap && typeof statusMap.entries === 'function') {
    for (const [sidRaw, status] of statusMap.entries()) {
      const sid = String(sidRaw || '').trim()
      const inter = status && status.pendingInteraction
      if (!sid || !inter) continue
      const summary = c4HostSummarizeInteraction(sid, inter)
      if (!summary) continue
      liveMap.set(sid + '::' + summary.key, inter)
      summaries[sid] = summary
    }
  }
  runtimeRefs.hostInteractions = liveMap
  const prev = store.hostPendingInteractions && typeof store.hostPendingInteractions === 'object'
    ? store.hostPendingInteractions
    : {}
  let changed = false
  try {
    changed = JSON.stringify(prev) !== JSON.stringify(summaries)
  } catch {
    changed = true
  }
  if (changed) {
    patch({ hostPendingInteractions: summaries })
  }
  return summaries
}

/**
 * Pause the host countdown timer while the user interacts with a question in Chief.
 * @param {string} sessionId
 * @param {string} key
 */
export function c4HostHoldQuestionTimer(sessionId, key) {
  const live = runtimeRefs.hostInteractions?.get(String(sessionId || '') + '::' + String(key || ''))
  if (live && typeof live.takeTime === 'function') {
    try { live.takeTime() } catch {}
  }
}

/**
 * Answer or dismiss a live host pending interaction directly through the host object,
 * settling the main-chat dialog synchronously with zero duplicate popup race.
 * @param {string} sessionId
 * @param {string} key
 * @param {{ action?: 'dismiss' | 'answer', decision?: string, answers?: Array<{ id: string, selected: string[], custom?: string }> }} payload
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export async function c4HostActInteraction(sessionId, key, payload = {}) {
  const mapKey = String(sessionId || '') + '::' + String(key || '')
  const live = runtimeRefs.hostInteractions?.get(mapKey)
  if (!live) {
    return {
      ok: false,
      error: bi('该弹窗已由主对话处理或已过期', 'This prompt was already handled or expired'),
    }
  }
  try {
    if (payload.action === 'dismiss') {
      if (typeof live.dismiss !== 'function') {
        return { ok: false, error: bi('当前弹窗不支持收起，请在主对话处理', 'Cannot dismiss here — please open main chat') }
      }
      await live.dismiss()
      return { ok: true }
    }
    if (live.kind === 'approval') {
      if (payload.decision !== 'allowed-once' && payload.decision !== 'rejected') {
        return { ok: false, error: bi('无效的授权决定', 'Invalid approval decision') }
      }
      if (live.answerable === false) {
        return { ok: false, error: bi('该授权请求已结算', 'This approval request is already settled') }
      }
      await live.answer(payload.decision)
      return { ok: true }
    }
    if (live.kind === 'question' || live.kind === 'plan-review') {
      const answers = Array.isArray(payload.answers) ? payload.answers : []
      if (!answers.length) {
        return { ok: false, error: bi('请先选择或填写答复', 'Please select or enter an answer first') }
      }
      await live.answer({ answers })
      return { ok: true }
    }
    return { ok: false, error: bi('暂不支持直接处理的宿主弹窗类型', 'Unsupported host prompt type') }
  } catch (err) {
    const msg = err && typeof err === 'object' && 'message' in err ? String(err.message) : String(err || '')
    return { ok: false, error: msg || bi('提交失败，请去主对话查看', 'Failed to submit — please check main chat') }
  }
}

/**
 * Safely bridge DSH host `uiSession.sessionStatus` when `ctx.inject` is available.
 * Older/minimal hosts without `ctx.inject` safely no-op without crashing plugin mount.
 * @param {any} ctx
 */
export function mountHostUiSessionBridge(ctx) {
  if (!ctx || typeof ctx.inject !== 'function') return
  try {
    ctx.inject(['uiSession'], (uiCtx) => {
      const statusSrc = uiCtx && uiCtx.uiSession && uiCtx.uiSession.sessionStatus
      if (!statusSrc || typeof statusSrc.subscribe !== 'function' || typeof statusSrc.getSnapshot !== 'function') return
      if (typeof uiCtx.effect !== 'function') return
      uiCtx.effect(() => {
        const push = () => {
          try { c4HostSyncSessionStatusMap(statusSrc.getSnapshot()) } catch {}
        }
        push()
        const unsub = statusSrc.subscribe(push)
        return () => {
          try { unsub() } catch {}
          try { c4HostSyncSessionStatusMap(null) } catch {}
        }
      }, 'dsh-chief: host pending interaction mirror')
    })
  } catch {}
}
