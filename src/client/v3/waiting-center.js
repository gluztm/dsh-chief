import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { call } from '../api/transport.js'
import { store, patch } from '../store.js'

const CUI_WAITING_OWNER_LABELS = {
  monitor: () => bi('后台作业', 'Monitor'),
  subagent: () => bi('子代理', 'Subagent'),
  advisor: () => bi('复核 · 只读', 'Advisor · RO'),
  user: () => bi('由你确认', 'User'),
  host_team: () => bi('共享编队', 'Shared Team'),
}

const CUI_WAITING_STATUS_LABELS = {
  waiting: () => bi('等待中', 'Waiting'),
  blocked: () => bi('已阻断', 'Blocked'),
  unknown: () => bi('未知', 'Unknown'),
  accepted: () => bi('已采纳', 'Accepted'),
  cancelled: () => bi('已清理', 'Dismissed'),
  stopped: () => bi('已停止', 'Stopped'),
}

const CUI_WAITING_VERDICT_LABELS = {
  approve: () => bi('通过', 'Approve'),
  advise: () => bi('建议', 'Advise'),
  block: () => bi('阻断', 'Block'),
  unknown: () => bi('未知', 'Unknown'),
  pending: () => bi('待复核', 'Pending'),
  'n/a': () => bi('不适用', 'n/a'),
}

const CUI_RAW_CMD_START_RE = /^\s*(?:\$|["']|\(|powershell|pwsh|cmd(?:\.exe)?\b|node\b|python3?\b|bash\b|sh\b|git\b)/i
const CUI_RAW_CMD_BODY_RE = /(?:\$[a-z_][a-z0-9_]*\s*=|2>\$null|;\s*["'$]|[A-Za-z]:\\)/i
const CUI_FILE_HINT_RE = /([A-Za-z0-9_.-]+\.(?:html?|js|mjs|cjs|ts|tsx|py|json|md|png|jpg|jpeg|webp|css|ya?ml|ps1|sh))/i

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

function cuiWaitingHumanTitle(item) {
  const raw = String(item?.title || item?.delegationId || '').replace(/\s+/g, ' ').trim()
  if (!raw) return { display: bi('后台任务', 'Background task'), rawCmd: '' }
  const isRawCmd = (CUI_RAW_CMD_START_RE.test(raw) && raw.length > 18) || CUI_RAW_CMD_BODY_RE.test(raw) || raw.startsWith('job:')
  if (isRawCmd) {
    const fileMatch = raw.match(CUI_FILE_HINT_RE)
    const label = fileMatch
      ? bi(`后台命令 · ${fileMatch[1]}`, `Command · ${fileMatch[1]}`)
      : bi('后台命令作业', 'Background command')
    return { display: label, rawCmd: raw }
  }
  const clipped = raw.length > 52 ? raw.slice(0, 52) + '…' : raw
  return { display: clipped, rawCmd: '' }
}

function cuiWaitingShortMeta(item) {
  if (item.overallStatus === 'unknown') {
    return bi('未确认终态，点开查看或清理', 'Unconfirmed — inspect or dismiss')
  }
  if (item.overallStatus === 'blocked') {
    return String(item.waitingReason || bi('等待解除阻断', 'Blocked')).slice(0, 56)
  }
  if (item.nodes?.worker_delivered?.status === 'delivered') {
    const rv = item.nodes?.review_settled
    if (rv?.applicable && rv.status === 'pending') return bi('已交付，等待复核', 'Delivered · awaiting review')
    return bi('已交付，等你采纳或退回', 'Delivered · awaiting decision')
  }
  const job = item.nodes?.job_settled
  if (job?.applicable && (job.status === 'running' || job.status === 'pending' || job.status === 'stopping')) {
    return job.totalCount > 1
      ? bi(`后台作业运行中（${job.activeCount}/${job.totalCount}）`, `Jobs running (${job.activeCount}/${job.totalCount})`)
      : bi('后台作业运行中', 'Job running')
  }
  return String(item.waitingReason || bi('等待推进', 'Waiting')).slice(0, 56)
}

export function CuiWaitingCenter({ sessionId, waitingCenter, stopped }) {
  const [busyId, setBusyId] = React.useState('')
  const [reconciling, setReconciling] = React.useState(false)
  const [dismissing, setDismissing] = React.useState(false)
  const [rejectDrafts, setRejectDrafts] = React.useState({})
  const [rejectOpenId, setRejectOpenId] = React.useState('')
  const [showAllPrimary, setShowAllPrimary] = React.useState(false)
  const [showUnknownList, setShowUnknownList] = React.useState(false)
  const [notice, setNotice] = React.useState('')

  const data = waitingCenter || null
  const allItems = Array.isArray(data?.items) ? data.items : []
  const activeItems = allItems.filter(it => it && !['accepted', 'cancelled', 'stopped'].includes(it.overallStatus))
  const primaryItems = activeItems.filter(it => it.overallStatus !== 'unknown')
  const unknownItems = activeItems.filter(it => it.overallStatus === 'unknown')
  const counts = data?.counts || { total: 0, waiting: 0, blocked: 0, unknown: 0, timedOut: 0 }
  const openCount = Number(counts.waiting || 0) + Number(counts.blocked || 0)
  const unknownCount = Number(counts.unknown || 0)
  const timedOutCount = Number(counts.timedOut || 0)
  const sid = sessionId || ''

  if (!data || (!activeItems.length && !notice)) return null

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
      const archived = Array.isArray(out?.reconcile?.autoArchived) ? out.reconcile.autoArchived.length : 0
      const marked = Array.isArray(out?.reconcile?.markedUnknown) ? out.reconcile.markedUnknown.length : 0
      if (archived > 0) {
        setNotice(bi(`对账完成：已自动归档 ${archived} 项已结束命令`, `Reconciled: archived ${archived} stale commands`))
      } else if (marked > 0) {
        setNotice(bi(`对账完成：${marked} 项状态未知，可展开或清理`, `Reconciled: ${marked} marked unknown`))
      } else {
        setNotice(bi('对账完成，当前状态已刷新', 'Reconciled and refreshed'))
      }
    } catch {
      setNotice(bi('对账请求失败，请稍后重试', 'Reconcile failed, please retry'))
    } finally {
      setReconciling(false)
    }
  }

  const runDismiss = async (scope = 'unknown', delegationId = '') => {
    if (dismissing || busyId || !sid) return
    setDismissing(true)
    setNotice('')
    try {
      const out = await call('missions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          session: sid,
          op: 'waiting.dismiss',
          scope,
          ...(delegationId ? { delegationId } : {}),
          reason: delegationId ? bi('用户忽略此项', 'Dismissed by user') : bi('一键清理未知残留', 'Bulk dismissed unknown items'),
        }),
      })
      if (out?.waitingCenter) applyUpdatedWaiting(out.waitingCenter)
      const n = Number(out?.dismissed?.dismissed || 0)
      if (scope === 'unknown') setShowUnknownList(false)
      setNotice(n > 0
        ? bi(`已清理 ${n} 项`, `Dismissed ${n} item${n > 1 ? 's' : ''}`)
        : bi('没有可清理的项目', 'Nothing to dismiss'))
    } catch {
      setNotice(bi('清理失败，请稍后重试', 'Dismiss failed, please retry'))
    } finally {
      setDismissing(false)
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

  const renderItem = (item) => {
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
    const titleMeta = cuiWaitingHumanTitle(item)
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
          h('span', { className: 'cui-waiting-item-title', title: titleMeta.rawCmd || item.title || item.delegationId }, titleMeta.display),
          h('span', { className: 'cui-waiting-chip', 'data-status': item.overallStatus }, statusLabel),
          item.singleWakeupOwner
            ? h('span', { className: 'cui-waiting-elapsed' + (item.isTimedOut ? ' is-timeout' : '') },
                cuiWaitingFormatElapsed(item.elapsedMs))
            : null,
        ),
        h('div', { className: 'cui-waiting-summary-meta' }, cuiWaitingShortMeta(item)),
      ),
      h('div', { className: 'cui-waiting-detail' },
        h('div', { className: 'cui-waiting-node' },
          h('div', { className: 'cui-waiting-node-name' }, bi('当前状态', 'Status')),
          h('div', { className: 'cui-waiting-node-body' },
            `${item.waitingReason || '—'}${item.nextStep ? ` · ${bi('建议', 'Next')}：${item.nextStep}` : ''}`),
        ),
        h('div', { className: 'cui-waiting-node' },
          h('div', { className: 'cui-waiting-node-name' }, bi('负责人 / 唤醒', 'Owner / Wake')),
          h('div', { className: 'cui-waiting-node-body' },
            `${item.owner || '—'} · ${wakeLabel}${item.singleWakeupOwner ? ` · ${cuiWaitingFormatElapsed(item.elapsedMs)} / ${cuiWaitingFormatElapsed(item.timeoutMs)}` : ''}`),
        ),
        titleMeta.rawCmd
          ? h('div', { className: 'cui-waiting-raw-cmd' }, titleMeta.rawCmd)
          : null,
        item.hostTaskId
          ? h('div', { className: 'cui-waiting-node' },
              h('div', { className: 'cui-waiting-node-name' }, bi('官方任务', 'Host task')),
              h('div', { className: 'cui-waiting-node-body' }, `#${item.hostTaskId}${item.hostTaskRevision ? ` (r${item.hostTaskRevision})` : ''}`))
          : null,
        h('div', { className: 'cui-waiting-node' },
          h('div', { className: 'cui-waiting-node-name' }, bi('1. 作业结束', '1. Job')),
          h('div', { className: 'cui-waiting-node-body' },
            job.applicable
              ? (Array.isArray(job.jobs) && job.jobs.length > 1
                  ? `${job.jobs.length} ${bi('项作业', 'jobs')}：${job.jobs.map(j => `${j.jobId}(${j.status}${j.exitCode !== null && j.exitCode !== undefined ? `, exit=${j.exitCode}` : ''})`).join(' · ')}`
                  : `${job.jobId || bi('未绑定作业', 'Pending')} · ${job.status}${job.exitCode !== null && job.exitCode !== undefined ? ` · exit=${job.exitCode}` : ''}${job.artifactRef ? ` · ${job.artifactRef}` : ''}`)
              : bi('不适用', 'n/a')),
        ),
        h('div', { className: 'cui-waiting-node' },
          h('div', { className: 'cui-waiting-node-name' }, bi('2. 执行交付', '2. Delivery')),
          h('div', { className: 'cui-waiting-node-body' },
            delivery.status === 'delivered'
              ? `a${delivery.attempt} · v${delivery.artifactVersion} · #${delivery.digest || '—'} · ${delivery.summary || ''}`
              : bi('尚未交付', 'Pending')),
        ),
        h('div', { className: 'cui-waiting-node' },
          h('div', { className: 'cui-waiting-node-name' }, bi('3. 复核结论', '3. Review')),
          h('div', { className: 'cui-waiting-node-body' },
            !review.applicable
              ? bi('不适用', 'n/a')
              : `${(CUI_WAITING_VERDICT_LABELS[review.verdict] || (() => review.verdict))()}${review.artifactVersion ? ` · v${review.artifactVersion}` : ''}${review.evidence ? ` · ${review.evidence}` : ''}${review.proofRequest && review.verdict === 'block' ? ` · ${bi('补证', 'Proof')}: ${review.proofRequest}` : ''}`),
        ),
        h('div', { className: 'cui-waiting-node' },
          h('div', { className: 'cui-waiting-node-name' }, bi('4. 采纳决定', '4. Decision')),
          h('div', { className: 'cui-waiting-node-body' },
            decision.status === 'recorded'
              ? `${decision.decision} · ${decision.decidedBy} · v${decision.artifactVersion || 1} · ${cuiWaitingFormatTime(decision.decidedAt)}${decision.reason ? ` · ${decision.reason}` : ''}`
              : bi('待决定', 'Pending')),
        ),
        h('div', { className: 'cui-waiting-actions' },
          canAccept ? h('button', {
            type: 'button',
            className: 'cui-btn',
            'data-tone': 'primary',
            disabled: Boolean(busyId || dismissing),
            onClick: () => void submitDecision(item, 'accept'),
          }, busyId === item.delegationId ? bi('处理中…', 'Saving…') : bi('采纳结案', 'Accept')) : null,
          canDecide ? h('button', {
            type: 'button',
            className: 'cui-btn',
            disabled: Boolean(busyId || dismissing),
            onClick: () => setRejectOpenId(rejectOpen ? '' : item.delegationId),
          }, bi('退回修改', 'Return')) : null,
          item.singleWakeupOwner ? h('button', {
            type: 'button',
            className: 'cui-mini-chip-btn',
            disabled: Boolean(busyId || dismissing),
            onClick: () => void toggleMute(item),
          }, item.muted ? bi('恢复提醒', 'Unmute') : bi('静默', 'Mute')) : null,
          !item.terminalState ? h('button', {
            type: 'button',
            className: 'cui-mini-chip-btn',
            disabled: Boolean(busyId || dismissing),
            onClick: () => void runDismiss('single', item.delegationId),
          }, bi('忽略清理', 'Dismiss')) : null,
        ),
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
                `审计（迟到 ${(item.lateAuditEvents || []).length} · 旧版 ${(item.staleArchive || []).length}）`,
                `Audit (late ${(item.lateAuditEvents || []).length} · stale ${(item.staleArchive || []).length})`,
              )),
              ...(item.lateAuditEvents || []).slice(-6).reverse().map((ev, i) =>
                h('div', { key: `late-${i}`, className: 'cui-waiting-audit-row' },
                  `[${bi('迟到', 'Late')}] ${ev.type} · ${cuiWaitingFormatTime(ev.at)} · ${ev.summary || ''}`),
              ),
              ...(item.staleArchive || []).slice(-6).reverse().map((ev, i) =>
                h('div', { key: `stale-${i}`, className: 'cui-waiting-audit-row' },
                  `[${bi('旧版', 'Stale')}] a${ev.attempt} v${ev.artifactVersion} · ${ev.reason || ev.type} · ${ev.summary || ''}`),
              ),
            )
          : null,
      ),
    )
  }

  const headTone = counts.blocked > 0 ? 'blocked' : (unknownCount > 0 ? 'unknown' : (timedOutCount > 0 ? 'warn' : 'ok'))
  const visiblePrimary = showAllPrimary ? primaryItems : primaryItems.slice(0, 3)
  const hiddenPrimaryCount = Math.max(0, primaryItems.length - visiblePrimary.length)

  return h('section', {
    className: 'cui-waiting-center',
    'data-cui-waiting-center': '1',
    'data-tone': headTone,
  },
    h('div', { className: 'cui-waiting-head' },
      h('div', { className: 'cui-waiting-title-wrap' },
        h('span', { className: 'cui-waiting-title' }, bi('等待中心', 'Waiting Center')),
        openCount > 0
          ? h('span', { className: 'cui-waiting-badge', 'data-tone': 'neutral' }, `${openCount} ${bi('待办', 'open')}`)
          : null,
        unknownCount > 0
          ? h('span', { className: 'cui-waiting-badge', 'data-tone': 'unknown' }, `${unknownCount} ${bi('未知', 'unk')}`)
          : null,
        timedOutCount > 0
          ? h('span', { className: 'cui-waiting-badge', 'data-tone': 'warn' }, `${timedOutCount} ${bi('超时', 'late')}`)
          : null,
        data.silenced
          ? h('span', { className: 'cui-waiting-badge', 'data-tone': 'muted' },
              data.silencedReason === 'stopped' ? bi('已急停', 'Stopped') : bi('勿扰', 'DND'))
          : null,
      ),
      h('div', { className: 'cui-waiting-head-actions' },
        unknownCount > 0
          ? h('button', {
              type: 'button',
              className: 'dnb-pill cui-waiting-reconcile-btn',
              'data-cui-waiting-dismiss-unknown': '1',
              disabled: dismissing || reconciling,
              onClick: () => void runDismiss('unknown'),
            }, dismissing ? bi('清理中…', 'Clearing…') : bi('清理未知', 'Clear unk'))
          : null,
        h('button', {
          type: 'button',
          className: 'dnb-pill cui-waiting-reconcile-btn',
          'data-cui-waiting-reconcile': '1',
          disabled: reconciling || dismissing,
          onClick: () => void runReconcile(),
        }, reconciling ? bi('对账中…', 'Checking…') : bi('对账', 'Reconcile')),
      ),
    ),
    notice ? h('div', { className: 'cui-waiting-notice', role: 'status' }, notice) : null,
    visiblePrimary.length > 0
      ? h('div', { className: 'cui-waiting-list' }, visiblePrimary.map(renderItem))
      : null,
    hiddenPrimaryCount > 0
      ? h('button', {
          type: 'button',
          className: 'cui-mini-chip-btn cui-waiting-more-btn',
          onClick: () => setShowAllPrimary(true),
        }, bi(`展开其余 ${hiddenPrimaryCount} 项待办`, `Show ${hiddenPrimaryCount} more`))
      : null,
    unknownItems.length > 0
      ? h('div', { className: 'cui-waiting-unknown-bar', 'data-cui-waiting-unknown-bar': '1' },
          h('span', null, bi(`${unknownCount || unknownItems.length} 项状态未知（断线/重启前未确认）`, `${unknownCount || unknownItems.length} unconfirmed items`)),
          h('div', { className: 'cui-waiting-unknown-actions' },
            h('button', {
              type: 'button',
              className: 'cui-mini-chip-btn',
              'data-cui-waiting-toggle-unknown': '1',
              onClick: () => setShowUnknownList(v => !v),
            }, showUnknownList ? bi('收起', 'Hide') : bi('查看', 'View')),
            h('button', {
              type: 'button',
              className: 'cui-mini-chip-btn',
              disabled: dismissing,
              onClick: () => void runDismiss('unknown'),
            }, bi('一键清理', 'Clear all')),
          ),
        )
      : null,
    showUnknownList && unknownItems.length > 0
      ? h('div', { className: 'cui-waiting-list' }, unknownItems.slice(0, 12).map(renderItem))
      : null,
  )
}
