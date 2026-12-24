/**
 * src/client/v3/advisor-turn-tail.js — 主对话流回合尾部轻量顾问状态条 (`conversation.chat.turnTail`)
 *
 * 对齐 MiniMax Advisor 模式感知规范：
 *   - 平常无感，仅当该会话存在进行中或已产生的顾问会诊记录时才轻量化呈现；
 *   - 0–14s：仅显示温和“正在思考/复核”指示与随时可点的“停止本次咨询”按钮；
 *   - ≥15s：温和显现已耗时（`已思考 Xs`）；
 *   - ≥35s：显现长时间等待友好提示（单次最长 5 分钟 · 发新消息或点停止可随时打断）；
 *   - 完工 / 被打断 / 截断 / 暂不可用：默认折叠为单行胶囊，点击即可展开完整顾问意见。
 */

import { React, h } from '../react-runtime.js'
import { API } from '../constants.js'
import { bi } from '../i18n.js'
import { useStoreSelector, store, patch } from '../store.js'
import { cancelAdvisorConsultApi } from '../api/chief.js'
import { compactModelDisplay } from '../utils.js'

const ADVISOR_TAIL_STYLE_ID = 'dsh-chief-advisor-tail-style'

export function ensureAdvisorTailStyle() {
  if (typeof document === 'undefined' || !document.head) return
  if (document.getElementById(ADVISOR_TAIL_STYLE_ID)) return
  const style = document.createElement('style')
  style.id = ADVISOR_TAIL_STYLE_ID
  style.textContent = `
.cui-adv-tail {
  margin: 6px 0 2px;
  padding: 6px 10px;
  border-radius: 10px;
  border: 1px solid var(--dnb-border, rgba(128, 138, 156, 0.24));
  background: var(--dnb-card, rgba(128, 140, 160, 0.08));
  color: var(--dnb-text, inherit);
  font-size: 12px;
  line-height: 1.5;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.cui-adv-tail[data-status="running"] {
  border-color: var(--dnb-accent, #56b4d3);
}
.cui-adv-tail[data-verdict="block"] {
  border-left: 3px solid var(--cui-red, var(--dnb-coral, #ef4444));
}
.cui-adv-tail[data-verdict="approve"] {
  border-left: 3px solid var(--cui-green, var(--dnb-sage, #10b981));
}
.cui-adv-tail[data-verdict="advise"] {
  border-left: 3px solid var(--cui-amber, var(--dnb-amber, #f59e0b));
}
.cui-adv-tail[data-verdict="unverified"] {
  border-left: 3px solid var(--dnb-border-strong, rgba(148, 163, 184, 0.5));
}
.cui-adv-tail[data-status="aborted"],
.cui-adv-tail[data-status="unavailable"] {
  opacity: 0.86;
}
.cui-adv-tail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.cui-adv-tail-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-wrap: wrap;
}
.cui-adv-tail-badge {
  font-weight: 600;
  color: var(--dnb-accent, #56b4d3);
}
.cui-adv-tail-sub {
  font-size: 11px;
  color: var(--dnb-text-3, rgba(128, 138, 156, 0.9));
}
.cui-adv-tail-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.cui-adv-tail-btn {
  border: 1px solid var(--dnb-border, rgba(128, 138, 156, 0.28));
  background: transparent;
  color: var(--dnb-text-2, inherit);
  border-radius: 6px;
  padding: 2px 8px;
  font-size: 11px;
  cursor: pointer;
}
.cui-adv-tail-btn:hover {
  border-color: var(--dnb-accent, #56b4d3);
  color: var(--dnb-accent, #56b4d3);
}
.cui-adv-tail-btn[data-stop="1"] {
  color: #e05d5d;
  border-color: rgba(224, 93, 93, 0.35);
}
.cui-adv-tail-tip {
  font-size: 11px;
  color: var(--dnb-text-3, rgba(128, 138, 156, 0.92));
}
.cui-adv-tail-body {
  padding: 6px 8px;
  border-radius: 8px;
  border: 1px solid var(--dnb-border, rgba(128, 138, 156, 0.2));
  background: var(--dnb-bg, rgba(128, 140, 160, 0.05));
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 11.5px;
  color: var(--dnb-text-2, inherit);
}
.cui-adv-tail[data-variant="panel"] {
  margin: 0;
  padding: 5px 9px;
  border-radius: 8px;
  border-color: var(--cui-border, var(--dnb-border, rgba(128, 138, 156, 0.22)));
  background: transparent;
}
.cui-adv-tail[data-variant="panel"][data-status="running"] {
  border-color: var(--cui-accent, var(--dnb-accent, #56b4d3));
}
.cui-adv-tail-btn[data-dismiss="1"] {
  padding: 2px 6px;
  opacity: 0.72;
}
.cui-adv-tail-btn[data-dismiss="1"]:hover {
  opacity: 1;
}
`
  document.head.appendChild(style)
}

function fmtAdvClock(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0))
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${m}m${rem > 0 ? ` ${rem}s` : ''}`
}

function pickConsultForTurn(consults, turnNum) {
  if (!consults || typeof consults !== 'object') return null
  const active = consults.active && typeof consults.active === 'object' ? consults.active : null
  const list = Array.isArray(consults.history)
    ? consults.history
    : (Array.isArray(consults.recent) ? consults.recent : [])
  const hasExplicitTurn = typeof turnNum === 'number' && Number.isFinite(turnNum) && turnNum > 0
  if (hasExplicitTurn) {
    if (active && Number(active.turn) === turnNum) return active
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const rec = list[i]
      if (rec && Number(rec.turn) === turnNum) return rec
    }
    if (active && (!active.turn || Number(active.turn) <= 0)) return active
    return null
  }
  if (active) return active
  return list.length > 0 ? list[list.length - 1] : null
}

/**
 * Pure presentation view-model builder for `AdvisorTurnTail` (testable without DOM).
 */
export function buildAdvisorTurnTailModel(consults, turnNum = null, nowMs = Date.now()) {
  if (!consults || consults.sessionEnabled === false || consults.enabled === false) return null
  const rec = pickConsultForTurn(consults, turnNum)
  if (!rec) return null

  const status = String(rec.status || 'done')
  if (status === 'running') {
    const startedAt = Number(rec.startedAt) || nowMs
    const elapsedSec = rec.startedAt
      ? Math.max(0, Math.floor((nowMs - startedAt) / 1000))
      : Math.max(0, Math.floor((Number(rec.elapsedMs) || 0) / 1000))
    const showElapsed = elapsedSec >= 15
    const showLongWaitTip = elapsedSec >= 35
    return {
      visible: true,
      id: rec.id || 'running',
      turn: Number(rec.turn) || 0,
      status: 'running',
      stageLabel: rec.stageLabel || '复核检查',
      modelLabel: rec.modelRef
        ? compactModelDisplay(rec.modelRef, store.secModelsCatalog, 22).label
        : (rec.modelLabel || '复核模型'),
      elapsedSec,
      elapsedLabel: fmtAdvClock(elapsedSec),
      showElapsed,
      showLongWaitTip,
      canStop: true,
      truncated: false,
      advice: '',
      imageCount: Number(rec.imageCount) || 0,
      headline: showElapsed
        ? `顾问正在复核 · 已思考 ${fmtAdvClock(elapsedSec)}`
        : '顾问正在阅读当前上下文并复核…',
      longWaitTip: showLongWaitTip
        ? '单次咨询最长 5 分钟；随时发送新消息或点右侧停止即可立即打断。'
        : '',
    }
  }

  const elapsedSec = Math.max(0, Math.round((Number(rec.elapsedMs) || 0) / 1000))
  const truncated = Boolean(rec.truncated)
  const imageCount = Number(rec.imageCount) || 0
  const rawVerdict = String(rec.verdict || '').toLowerCase()
  const verdict = rec.blocked ? 'block' : (['approve', 'advise', 'block', 'unverified'].includes(rawVerdict) ? rawVerdict : '')
  const verdictTag = verdict === 'block'
    ? '复核阻断 · 待补证'
    : (verdict === 'approve'
        ? '复核通过'
        : (verdict === 'advise'
            ? '复核建议'
            : (verdict === 'unverified' ? '未明确判定（不推定通过）' : '完成复核')))
  const statusTag = status === 'aborted'
    ? '已打断'
    : (status === 'unavailable' ? '暂不可用' : (truncated ? '已达单次长度上限（已截断）' : verdictTag))
  const advModelDisp = rec.modelRef
    ? compactModelDisplay(rec.modelRef, store.secModelsCatalog, 22).label
    : (rec.modelLabel || '复核模型')
  return {
    visible: true,
    id: rec.id || `${rec.turn || 0}-${status}`,
    turn: Number(rec.turn) || 0,
    status,
    verdict,
    blocked: Boolean(rec.blocked || verdict === 'block'),
    stageLabel: rec.stageLabel || '复核检查',
    modelLabel: advModelDisp,
    elapsedSec,
    elapsedLabel: elapsedSec > 0 ? fmtAdvClock(elapsedSec) : '',
    showElapsed: false,
    showLongWaitTip: false,
    canStop: false,
    truncated,
    imageCount,
    advice: String(rec.advice || '').trim(),
    statusTag,
    headline: `🩺 ${rec.stageLabel || '复核检查'} · ${advModelDisp} · ${statusTag}${elapsedSec > 0 ? ` (${fmtAdvClock(elapsedSec)})` : ''}`,
    longWaitTip: truncated ? '仅截取了上限内的关键建议，主模型可按需针对未完部分继续追问。' : '',
  }
}

const _advTailShared = new Map()
let _advTailSubSeq = 0

function _advTailSnapshotSig(val) {
  if (!val || typeof val !== 'object') return ''
  const hist = Array.isArray(val.history) ? val.history : []
  const last = hist.length > 0 ? hist[hist.length - 1] : null
  const holds = Array.isArray(val.holds) ? val.holds : []
  const act = val.active && typeof val.active === 'object' ? val.active : null
  return `${val.enabled === false ? 0 : 1}|${act ? `${act.id}:${act.status}:${act.startedAt || ''}` : '-'}|${hist.length}|${last ? `${last.id}:${last.status}:${last.verdict || ''}:${last.blocked ? 1 : 0}:${last.truncated ? 1 : 0}` : '-'}|h${holds.length}`
}

function _advTailGetEntry(sid) {
  let entry = _advTailShared.get(sid)
  if (!entry) {
    entry = {
      sid,
      data: null,
      lastFetchAt: 0,
      inFlight: null,
      timer: null,
      listeners: new Set(),
      fastTokens: new Set(),
    }
    _advTailShared.set(sid, entry)
  }
  return entry
}

function _advTailNotify(entry) {
  for (const fn of entry.listeners) {
    try { fn(entry.sid, entry.data) } catch {}
  }
  if (entry.data && store && store.sessionId === entry.sid) {
    const prevMeta = store.chiefMeta || {}
    const nextEnabled = typeof entry.data.enabled === 'boolean' ? entry.data.enabled : prevMeta.sessionEnabled
    if (
      _advTailSnapshotSig(prevMeta.advisorConsults) !== _advTailSnapshotSig(entry.data)
      || (typeof entry.data.enabled === 'boolean' && prevMeta.sessionEnabled !== entry.data.enabled)
    ) {
      patch({
        chiefMeta: {
          ...prevMeta,
          ...(typeof entry.data.enabled === 'boolean' ? { sessionEnabled: nextEnabled } : {}),
          advisorConsults: entry.data,
        },
      })
    }
  }
}

function _advTailSchedule(entry) {
  if (entry.timer) {
    clearTimeout(entry.timer)
    entry.timer = null
  }
  if (entry.listeners.size === 0) return
  const wantFast = Boolean(entry.data && entry.data.active) || entry.fastTokens.size > 0
  if (!wantFast) return
  entry.timer = setTimeout(() => {
    entry.timer = null
    void _advTailPollOnce(entry.sid)
  }, 1200)
}

function _advTailPollOnce(sid) {
  const entry = _advTailShared.get(sid)
  if (!entry || entry.listeners.size === 0 || typeof fetch !== 'function') return Promise.resolve(null)
  if (entry.inFlight) return entry.inFlight
  entry.inFlight = (async () => {
    try {
      const response = await fetch(`${API}/chief/view?advisorOnly=1&session=${encodeURIComponent(sid)}`, {
        cache: 'no-store',
        credentials: 'same-origin',
        headers: { accept: 'application/json' },
      })
      if (_advTailShared.get(sid) !== entry || entry.listeners.size === 0) return null
      if (!response || !response.ok) return null
      const res = await response.json()
      if (_advTailShared.get(sid) !== entry || entry.listeners.size === 0) return null
      entry.lastFetchAt = Date.now()
      if (res && res.ok) {
        entry.data = res
        _advTailNotify(entry)
      }
      return res
    } catch {
      return null
    } finally {
      entry.inFlight = null
      if (_advTailShared.get(sid) === entry) _advTailSchedule(entry)
    }
  })()
  return entry.inFlight
}

function _advTailSubscribe(sid, listener, wantInitialFetch) {
  const entry = _advTailGetEntry(sid)
  entry.listeners.add(listener)
  if (entry.data) {
    try { listener(sid, entry.data) } catch {}
  }
  if (wantInitialFetch && (!entry.data || (Date.now() - entry.lastFetchAt > 1200))) {
    void _advTailPollOnce(sid)
  }
  return () => {
    entry.listeners.delete(listener)
    if (entry.listeners.size === 0) {
      if (entry.timer) {
        clearTimeout(entry.timer)
        entry.timer = null
      }
      entry.fastTokens.clear()
      _advTailShared.delete(sid)
    }
  }
}

function _advTailSetFastPoll(sid, token, active) {
  const entry = _advTailShared.get(sid)
  if (!entry) return
  if (active) entry.fastTokens.add(token)
  else entry.fastTokens.delete(token)
  _advTailSchedule(entry)
}

export function AdvisorTurnTail(props) {
  const storeView = useStoreSelector(s => ({
    sessionId: s.sessionId,
    chiefMeta: s.chiefMeta,
  }))
  const turnObj = props && props.turn && typeof props.turn === 'object' ? props.turn : null
  const variant = props && props.variant === 'panel' ? 'panel' : 'turn'
  const sid = String(
    (props && props.sessionId)
    || (turnObj && turnObj.sessionId)
    || (storeView && storeView.sessionId)
    || '',
  ).trim()
  const rawTurn = turnObj
    ? (turnObj.number ?? turnObj.turn ?? turnObj.index)
    : (props ? (props.turnNumber ?? props.index) : null)
  const turnNum = variant === 'panel'
    ? null
    : ((typeof rawTurn === 'number' && Number.isFinite(rawTurn) && rawTurn > 0) ? rawTurn : null)

  const [remoteState, setRemoteState] = React.useState(null)
  const [expanded, setExpanded] = React.useState(false)
  const [stopping, setStopping] = React.useState(false)
  const [dismissedId, setDismissedId] = React.useState('')
  const [nowTick, setNowTick] = React.useState(() => Date.now())
  const subTokenRef = React.useRef('')
  if (!subTokenRef.current) {
    _advTailSubSeq += 1
    subTokenRef.current = `adv-sub-${_advTailSubSeq}`
  }

  React.useEffect(() => {
    ensureAdvisorTailStyle()
  }, [])

  const propConsults = (props && props.consults && typeof props.consults === 'object') ? props.consults : null
  const storeConsults = (storeView && storeView.sessionId === sid && storeView.chiefMeta && storeView.chiefMeta.advisorConsults)
    ? storeView.chiefMeta.advisorConsults
    : null
  const baseConsults = propConsults || storeConsults

  React.useEffect(() => {
    setDismissedId('')
    if (!sid) {
      setRemoteState(null)
      return undefined
    }
    const cached = _advTailShared.get(sid)
    setRemoteState((!baseConsults && cached && cached.data) ? { sid, data: cached.data } : null)
    const wantInitialFetch = variant !== 'panel' || !baseConsults
    return _advTailSubscribe(
      sid,
      (nextSid, nextData) => setRemoteState({ sid: nextSid, data: nextData }),
      wantInitialFetch,
    )
  }, [sid, variant])

  React.useEffect(() => {
    if (remoteState && remoteState.sid === sid && baseConsults && baseConsults !== remoteState.data) {
      setRemoteState(null)
    }
  }, [sid, baseConsults])

  const liveRemote = (remoteState && remoteState.sid === sid) ? remoteState.data : null
  const mergedConsults = liveRemote || baseConsults
  const isRunning = Boolean(mergedConsults && mergedConsults.active)

  React.useEffect(() => {
    if (!sid) return undefined
    const token = subTokenRef.current
    _advTailSetFastPoll(sid, token, isRunning)
    return () => _advTailSetFastPoll(sid, token, false)
  }, [sid, isRunning])

  React.useEffect(() => {
    if (!isRunning) return undefined
    const iv = setInterval(() => setNowTick(Date.now()), 1000)
    return () => clearInterval(iv)
  }, [isRunning])

  const model = buildAdvisorTurnTailModel(mergedConsults, turnNum, nowTick)
  if (!model || !model.visible) return null
  if (variant === 'panel' && model.status !== 'running' && dismissedId && dismissedId === model.id) {
    return null
  }

  const histList = mergedConsults && Array.isArray(mergedConsults.history) ? mergedConsults.history : []

  const onStop = async (e) => {
    if (e && e.stopPropagation) e.stopPropagation()
    if (!sid || stopping) return
    setStopping(true)
    try {
      await cancelAdvisorConsultApi(sid)
      if (sid) void _advTailPollOnce(sid)
    } finally {
      setStopping(false)
    }
  }

  return h(
    'div',
    {
      className: 'cui-adv-tail',
      'data-cui-advisor-tail': '1',
      ...(variant === 'panel' ? { 'data-variant': 'panel', 'data-cui-advisor-panel-bar': '1' } : {}),
      'data-status': model.status,
      ...(model.verdict ? { 'data-verdict': model.verdict } : {}),
      'data-turn': String(model.turn || ''),
    },
    h(
      'div',
      { className: 'cui-adv-tail-head' },
      h(
        'div',
        { className: 'cui-adv-tail-meta' },
        h('span', { className: 'cui-adv-tail-badge' }, model.headline),
        model.status === 'running'
          ? h('span', { className: 'cui-adv-tail-sub' }, `${model.stageLabel} · ${model.modelLabel}`)
          : null,
        variant === 'panel' && model.status !== 'running' && histList.length > 1
          ? h('span', { className: 'cui-adv-tail-sub' }, bi(`共 ${histList.length} 次`, `${histList.length} total`))
          : null,
        model.imageCount > 0
          ? h('span', { className: 'cui-adv-tail-sub' }, bi(`含 ${model.imageCount} 张截图`, `${model.imageCount} img`))
          : null,
      ),
      h(
        'div',
        { className: 'cui-adv-tail-actions' },
        model.canStop
          ? h('button', {
              type: 'button',
              className: 'cui-adv-tail-btn',
              'data-stop': '1',
              'data-cui-advisor-stop': '1',
              disabled: stopping,
              onClick: onStop,
            }, stopping ? bi('正在停止…', 'Stopping…') : bi('停止本次咨询', 'Stop'))
          : null,
        model.advice
          ? h('button', {
              type: 'button',
              className: 'cui-adv-tail-btn',
              'data-cui-advisor-toggle': '1',
              onClick: () => setExpanded(v => !v),
            }, expanded ? bi('收起意见', 'Collapse') : bi('查看意见', 'Expand'))
          : null,
        variant === 'panel' && model.status !== 'running'
          ? h('button', {
              type: 'button',
              className: 'cui-adv-tail-btn',
              'data-dismiss': '1',
              'data-cui-advisor-dismiss': '1',
              'aria-label': bi('隐藏此条', 'Dismiss'),
              title: bi('暂时收起此条历史记录（下次新咨询会自动重新显示）', 'Hide this finished record until next consult'),
              onClick: () => setDismissedId(model.id),
            }, '×')
          : null,
      ),
    ),
    model.longWaitTip
      ? h('div', { className: 'cui-adv-tail-tip', 'data-cui-advisor-wait-tip': '1' }, model.longWaitTip)
      : null,
    expanded && model.advice
      ? h('div', { className: 'cui-adv-tail-body', 'data-cui-advisor-body': '1' }, model.advice)
      : null,
  )
}
