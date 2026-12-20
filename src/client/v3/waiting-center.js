import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { call } from '../api/transport.js'
import { store, patch } from '../store.js'

const CUI_WAITING_OWNER_LABELS = {
  monitor: () => bi('Monitor 后台', 'Monitor'),
  subagent: () => bi('子代理', 'Subagent'),
  advisor: () => bi('复核 · 只读', 'Advisor · RO'),
  user: () => bi('由你确认', 'User'),
  host_team: () => bi('官方编队', 'Official Teams'),
}

const CUI_WAITING_STATUS_LABELS = {
  waiting: () => bi('等待中', 'Waiting'),
  blocked: () => bi('已阻断', 'Blocked'),
  unknown: () => bi('未知 (unknown)', 'Unknown'),
  accepted: () => bi('已采纳', 'Accepted'),
  cancelled: () => bi('已取消', 'Cancelled'),
  stopped: () => bi('已停止', 'Stopped'),
}

const CUI_WAITING_VERDICT_LABELS = {
  approve: () => bi('通过 (approve)', 'Approve'),
  advise: () => bi('建议 (advise)', 'Advise'),
  block: () => bi('阻断 (block)', 'Block'),
  unknown: () => bi('未知 (unknown)', 'Unknown'),
  pending: () => bi('待复核', 'Pending'),
  'n/a': () => bi('不适用 (n/a)', 'n/a'),
}

function cuiWaitingFormatElapsed(ms) {
  const sec = Math.max(0, Math.floor((Number(ms) || 0) / 1000))
  if (sec < 60) return `${sec}s`
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min}m`
  const hr = Math.floor(min / 60)
  return `${hr}h${min % 60 ? `${min % 60}m` : ''}`
}

function cuiWaitingFormatTime(ts) {
  if (!ts) return '—'
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  } catch {
    return '—'
  }
}

export function CuiWaitingCenter({ sessionId, waitingCenter, stopped }) {
  const [busyId, setBusyId] = React.useState('')
  const [reconciling, setReconciling] = React.useState(false)
  const [rejectDrafts, setRejectDrafts] = React.useState({})
  const [rejectOpenId, setRejectOpenId] = React.useState('')
  const [notice, setNotice] = React.useState('')

  const data = waitingCenter || null
  const items = Array.isArray(data?.items) ? data.items : []
  const counts = data?.counts || { total: 0, waiting: 0, blocked: 0, unknown: 0, timedOut: 0 }
  const sid = sessionId || ''

  if (!data || !items.length) return null

  const applyUpdatedWaiting = (nextWc) => {
    if (!nextWc || sid !== store.sessionId) return
    const nextPatch = {}
    if (store.secView && typeof store.secView === 'object') {
      nextPatch.secView = { ...store.secView, waitingCenter: nextWc }
    }
    if (store.chiefMeta && typeof store.chiefMeta === 'object') {
      nextPatch.chiefMeta = { ...store.chiefMeta, waitingCenter: nextWc }
    }
    if (Object.keys(nextPatch).length) patch(nextPatch)
  }

  const runReconcile = async () => {
    if (reconciling || !sid) return
    setReconciling(true)
    setNotice('')
    try {
      const out = await call('missions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ session: sid, op: 'waiting.reconcile' }),
      })
      if (out?.waitingCenter) applyUpdatedWaiting(out.waitingCenter)
      const marked = Array.isArray(out?.reconcile?.markedUnknown) ? out.reconcile.markedUnknown.length : 0
      setNotice(marked
        ? bi(`对账完成：${marked} 项状态未知，请人工核对`, `Reconciled: ${marked} marked unknown`)
        : bi('对账完成，当前状态已刷新', 'Reconciled and refreshed'))
    } catch {
      setNotice(bi('对账请求失败，请稍后重试', 'Reconcile failed, please retry'))
    } finally {
      setReconciling(false)
    }
  }

  const submitDecision = async (item, decision) => {
    if (busyId || !sid || stopped) return
    const reason = decision === 'reject' ? String(rejectDrafts[item.delegationId] || '').trim() : ''
    setBusyId(item.delegationId)
    setNotice('')
    try {
      const out = await call('missions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          session: sid,
          op: 'waiting.decide',
          delegationId: item.delegationId,
          decision,
          reason,
          attempt: item.latestAttempt || 1,
          artifactVersion: item.latestArtifactVersion || 0,
        }),
      })
      if (!out?.ok) throw new Error(out?.error || 'failed')
      if (out.waitingCenter) applyUpdatedWaiting(out.waitingCenter)
      setRejectOpenId('')
      setRejectDrafts(prev => ({ ...prev, [item.delegationId]: '' }))
      setNotice(decision === 'accept'
        ? bi(`已采纳 #${item.delegationId}`, `Accepted #${item.delegationId}`)
        : bi(`已退回 #${item.delegationId}`, `Returned #${item.delegationId}`))
    } catch {
      setNotice(bi('操作未成功，请刷新核对当前版本', 'Decision failed, refresh to verify version'))
    } finally {
      setBusyId('')
    }
  }

  const toggleMute = async (item) => {
    if (busyId || !sid) return
    setBusyId(item.delegationId)
    try {
      const out = await call('missions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          session: sid,
          op: 'waiting.remind',
          action: item.muted ? 'unmute' : 'mute',
          delegationId: item.delegationId,
        }),
      })
      if (out?.waitingCenter) applyUpdatedWaiting(out.waitingCenter)
    } catch {}
    finally { setBusyId('') }
  }

  const headTone = counts.unknown > 0 ? 'unknown' : (counts.blocked > 0 ? 'blocked' : (counts.timedOut > 0 ? 'warn' : 'ok'))

  return h('section', {
    className: 'cui-waiting-center',
    'data-cui-waiting-center': '1',
    'data-tone': headTone,
  },
    h('div', { className: 'cui-waiting-head' },
      h('div', { className: 'cui-waiting-title-wrap' },
        h('span', { className: 'cui-waiting-title' }, bi('等待中心', 'Waiting Center')),
        h('span', { className: 'cui-waiting-badge', 'data-tone': 'neutral' }, `${counts.waiting + counts.blocked} ${bi('项待办', 'open')}`),
        counts.unknown > 0
          ? h('span', { className: 'cui-waiting-badge', 'data-tone': 'unknown' }, `${counts.unknown} ${bi('未知', 'unknown')}`)
          : null,
        counts.timedOut > 0
          ? h('span', { className: 'cui-waiting-badge', 'data-tone': 'warn' }, `${counts.timedOut} ${bi('超时', 'timed out')}`)
          : null,
        data.silenced
          ? h('span', { className: 'cui-waiting-badge', 'data-tone': 'muted' },
              data.silencedReason === 'stopped' ? bi('已急停静默', 'Muted (stopped)') : bi('勿扰静默', 'Muted (DND)'))
          : null,
      ),
      h('button', {
        type: 'button',
        className: 'dnb-pill cui-waiting-reconcile-btn',
        'data-cui-waiting-reconcile': '1',
        disabled: reconciling,
        onClick: () => void runReconcile(),
      }, reconciling ? bi('对账中…', 'Checking…') : bi('重新对账', 'Reconcile')),
    ),
    notice ? h('div', { className: 'cui-waiting-notice', role: 'status' }, notice) : null,
    h('div', { className: 'cui-waiting-list' }, items.map((item) => {
      const nodes = item.nodes || {}
      const job = nodes.job_settled || {}
      const delivery = nodes.worker_delivered || {}
      const review = nodes.review_settled || {}
      const decision = nodes.decision_recorded || {}
      const wakeLabel = item.singleWakeupOwner && CUI_WAITING_OWNER_LABELS[item.singleWakeupOwner]
        ? CUI_WAITING_OWNER_LABELS[item.singleWakeupOwner]()
        : bi('无需唤醒', 'None')
      const statusLabel = CUI_WAITING_STATUS_LABELS[item.overallStatus]
        ? CUI_WAITING_STATUS_LABELS[item.overallStatus]()
        : item.overallStatus
      const canDecide = !stopped && !item.terminalState && delivery.status === 'delivered'
      const canAccept = canDecide && (!review.applicable || ['approve', 'advise'].includes(review.verdict))
      const rejectOpen = rejectOpenId === item.delegationId

      return h('details', {
        key: item.delegationId,
        className: 'cui-waiting-item',
        'data-cui-waiting-item': item.delegationId,
        'data-status': item.overallStatus,
        'data-timeout': item.isTimedOut ? '1' : '0',
      },
        h('summary', { className: 'cui-waiting-summary' },
          h('div', { className: 'cui-waiting-summary-top' },
            h('span', { className: 'cui-waiting-status-dot', 'data-status': item.overallStatus }),
            h('span', { className: 'cui-waiting-item-title' }, item.title || item.delegationId),
            h('span', { className: 'cui-waiting-chip', 'data-status': item.overallStatus }, statusLabel),
            item.hostTaskId
              ? h('span', { className: 'cui-waiting-chip cui-waiting-host-chip' },
                  `${bi('官方任务', 'Host')} #${item.hostTaskId}${item.hostTaskRevision ? ` (r${item.hostTaskRevision})` : ''}`)
              : null,
          ),
          h('div', { className: 'cui-waiting-summary-meta' },
            h('span', null, `${bi('负责人', 'Owner')}：${item.owner || '—'}`),
            h('span', null, `${bi('等待原因', 'Reason')}：${item.waitingReason || '—'}`),
            h('span', null, `${bi('下一步', 'Next')}：${item.nextStep || '—'}`),
            item.singleWakeupOwner
              ? h('span', { className: item.isTimedOut ? 'cui-waiting-timeout-warn' : '' },
                  `${bi('超时', 'Timeout')}：${cuiWaitingFormatElapsed(item.elapsedMs)} / ${cuiWaitingFormatElapsed(item.timeoutMs)}`)
              : null,
            h('span', { className: 'cui-waiting-wakeup-tag', 'data-owner': item.singleWakeupOwner || 'none' },
              `${bi('唯一唤醒方', 'Wakeup')}：${wakeLabel}`),
          ),
        ),
        h('div', { className: 'cui-waiting-detail' },
          // 节点 1：作业结束
          h('div', { className: 'cui-waiting-node' },
            h('div', { className: 'cui-waiting-node-name' }, bi('1. 作业结束', '1. Job settled')),
            h('div', { className: 'cui-waiting-node-body' },
              job.applicable
                ? (Array.isArray(job.jobs) && job.jobs.length > 1
                    ? `${job.jobs.length} ${bi('项作业', 'jobs')}：${job.jobs.map(j => `${j.jobId}(${j.status}${j.exitCode !== null && j.exitCode !== undefined ? `, exit=${j.exitCode}` : ''})`).join(' · ')}`
                    : `${job.jobId || bi('未绑定作业', 'Pending job')} · ${job.status}${job.exitCode !== null && job.exitCode !== undefined ? ` · exit=${job.exitCode}` : ''}${job.artifactRef ? ` · ${bi('产物', 'Artifact')}: ${job.artifactRef}` : ''}`)
                : bi('不适用 (n/a)', 'Not applicable (n/a)')),
          ),
          // 节点 2：执行者交付
          h('div', { className: 'cui-waiting-node' },
            h('div', { className: 'cui-waiting-node-name' }, bi('2. 执行者交付', '2. Worker delivered')),
            h('div', { className: 'cui-waiting-node-body' },
              delivery.status === 'delivered'
                ? `${bi('第', 'Attempt ')} ${delivery.attempt} ${bi('次', '')} · v${delivery.artifactVersion} · #${delivery.digest || '—'} · ${delivery.summary || ''}`
                : bi('尚未交付', 'Not delivered yet')),
          ),
          // 节点 3：复核结束
          h('div', { className: 'cui-waiting-node' },
            h('div', { className: 'cui-waiting-node-name' }, bi('3. 复核结束', '3. Review settled')),
            h('div', { className: 'cui-waiting-node-body' },
              !review.applicable
                ? bi('不适用 (n/a)', 'Not applicable (n/a)')
                : `${(CUI_WAITING_VERDICT_LABELS[review.verdict] || (() => review.verdict))()}${review.artifactVersion ? ` · v${review.artifactVersion}` : ''}${review.evidence ? ` · ${review.evidence}` : ''}${review.proofRequest && review.verdict === 'block' ? ` · ${bi('补证', 'Proof')}: ${review.proofRequest}` : ''}`),
          ),
          // 节点 4：采纳或退回
          h('div', { className: 'cui-waiting-node' },
            h('div', { className: 'cui-waiting-node-name' }, bi('4. 采纳或退回', '4. Decision')),
            h('div', { className: 'cui-waiting-node-body' },
              decision.status === 'recorded'
                ? `${decision.decision} · ${decision.decidedBy} · v${decision.artifactVersion || 1} · ${cuiWaitingFormatTime(decision.decidedAt)}${decision.reason ? ` · ${decision.reason}` : ''}`
                : bi('待决定', 'Pending decision')),
          ),
          (canDecide || item.singleWakeupOwner) ? h('div', { className: 'cui-waiting-actions' },
            canAccept ? h('button', {
              type: 'button',
              className: 'cui-btn',
              'data-tone': 'primary',
              disabled: Boolean(busyId),
              onClick: () => void submitDecision(item, 'accept'),
            }, busyId === item.delegationId ? bi('处理中…', 'Saving…') : bi('采纳结案', 'Accept')) : null,
            canDecide ? h('button', {
              type: 'button',
              className: 'cui-btn',
              disabled: Boolean(busyId),
              onClick: () => setRejectOpenId(rejectOpen ? '' : item.delegationId),
            }, bi('退回修改', 'Return')) : null,
            item.singleWakeupOwner ? h('button', {
              type: 'button',
              className: 'cui-mini-chip-btn',
              disabled: Boolean(busyId),
              onClick: () => void toggleMute(item),
            }, item.muted ? bi('恢复提醒', 'Unmute') : bi('静默此项', 'Mute')) : null,
          ) : null,
          rejectOpen ? h('div', { className: 'cui-waiting-reject-row' },
            h('input', {
              type: 'text',
              className: 'cui-waiting-reject-input',
              maxLength: 200,
              value: rejectDrafts[item.delegationId] || '',
              placeholder: bi('填写退回原因（例如：缺少回归测试证据）', 'Reason for returning…'),
              onChange: (e) => setRejectDrafts(prev => ({ ...prev, [item.delegationId]: e.target.value })),
            }),
            h('button', {
              type: 'button',
              className: 'cui-btn',
              disabled: Boolean(busyId),
              onClick: () => void submitDecision(item, 'reject'),
            }, bi('确认退回', 'Confirm')),
          ) : null,
          ((Array.isArray(item.lateAuditEvents) && item.lateAuditEvents.length > 0)
            || (Array.isArray(item.staleArchive) && item.staleArchive.length > 0))
            ? h('details', { className: 'cui-waiting-audit' },
                h('summary', null, bi(
                  `审计记录（迟到 ${(item.lateAuditEvents || []).length} · 旧版 ${(item.staleArchive || []).length}）`,
                  `Audit (late ${(item.lateAuditEvents || []).length} · stale ${(item.staleArchive || []).length})`,
                )),
                ...(item.lateAuditEvents || []).slice(-6).reverse().map((ev, i) =>
                  h('div', { key: `late-${i}`, className: 'cui-waiting-audit-row' },
                    `[${bi('迟到留账', 'Late')}] ${ev.type} · ${cuiWaitingFormatTime(ev.at)} · ${ev.summary || ''}`),
                ),
                ...(item.staleArchive || []).slice(-6).reverse().map((ev, i) =>
                  h('div', { key: `stale-${i}`, className: 'cui-waiting-audit-row' },
                    `[${bi('旧版归档', 'Stale')}] a${ev.attempt} v${ev.artifactVersion} · ${ev.reason || ev.type} · ${ev.summary || ''}`),
                ),
              )
            : null,
        ),
      )
    })),
  )
}
