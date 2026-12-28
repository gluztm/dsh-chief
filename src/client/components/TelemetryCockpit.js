// @ts-check
/**
 * src/client/components/TelemetryCockpit.js — Context & Token-Rate Telemetry Cockpit (WP4).
 *
 * Strictly zero animation-frame loops, zero frosted-glass blur, zero external deps.
 * Pure static SVG sparklines + one-stop in-place controls (rescue compact, strategy switch,
 * cold compact, lead model/effort switch, pause/resume, read-only lead live drawer).
 */
import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { patch } from '../store.js'
import { callChiefAction } from '../api/transport.js'
import { loadChiefView, loadChiefModels, updateSecConfig, runColdCompactApi } from '../api/chief.js'
import { Icon } from './common.js'

const EFFORT_PILLS = [
  { key: 'low', zh: '低', en: 'Low' },
  { key: 'medium', zh: '中', en: 'Med' },
  { key: 'high', zh: '高', en: 'High' },
  { key: 'xhigh', zh: '极高', en: 'Max' },
]

/**
 * Format token counts compactly (e.g. 12.4K / 1.0M).
 * @param {any} n
 * @returns {string}
 */
export function fmtTelemetryTokens(n) {
  const v = Number(n)
  if (!Number.isFinite(v) || v <= 0) return '0'
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(v % 1_000_000 === 0 ? 0 : 1)}M`
  if (v >= 1_000) return `${(v / 1_000).toFixed(v >= 100_000 ? 0 : 1).replace(/\.0$/, '')}K`
  return String(Math.round(v))
}

/**
 * Format latency milliseconds concisely (e.g. 420ms / 1.8s).
 * @param {any} ms
 * @returns {string}
 */
export function fmtTelemetryMs(ms) {
  const v = Number(ms)
  if (!Number.isFinite(v) || v < 0) return '—'
  if (v < 1000) return `${Math.round(v)}ms`
  return `${(v / 1000).toFixed(v >= 10_000 ? 0 : 1)}s`
}

/**
 * Format tokens-per-second rate.
 * @param {any} tps
 * @param {boolean} [estimated]
 * @returns {string}
 */
export function fmtTelemetryTps(tps, estimated = false) {
  const v = Number(tps)
  if (!Number.isFinite(v) || v <= 0) return '—'
  const core = v >= 100 ? String(Math.round(v)) : v.toFixed(1).replace(/\.0$/, '')
  return `${estimated ? '~' : ''}${core}`
}

/**
 * Compute pure SVG polyline & area geometry from numeric values (zero rAF, zero canvas).
 * @param {Array<number | null | undefined>} rawValues
 * @param {number} [width]
 * @param {number} [height]
 * @param {number} [pad]
 */
export function buildSparklineGeometry(rawValues, width = 240, height = 52, pad = 4) {
  const values = (Array.isArray(rawValues) ? rawValues : [])
    .filter(v => typeof v === 'number' && Number.isFinite(v) && v >= 0)
  if (values.length === 0) {
    return { count: 0, points: [], polyline: '', areaPath: '', last: null, min: 0, max: 0, avg: 0 }
  }
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = Math.max(1, max - min)
  const avg = values.reduce((a, b) => a + b, 0) / values.length
  const usableW = Math.max(1, width - pad * 2)
  const usableH = Math.max(1, height - pad * 2)
  const points = values.map((val, idx) => {
    const x = values.length === 1 ? width / 2 : pad + (idx / (values.length - 1)) * usableW
    const ratio = max === min ? 0.5 : (val - min) / span
    const y = pad + (1 - ratio) * usableH
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), value: val }
  })
  const polyline = points.map(p => `${p.x},${p.y}`).join(' ')
  const last = points[points.length - 1]
  const baseY = Number((height - pad).toFixed(1))
  const first = points[0]
  const areaPath = points.length >= 2
    ? `M ${first.x},${baseY} L ${points.map(p => `${p.x},${p.y}`).join(' L ')} L ${last.x},${baseY} Z`
    : ''
  return {
    count: values.length,
    points,
    polyline,
    areaPath,
    last,
    min: Number(min.toFixed(1)),
    max: Number(max.toFixed(1)),
    avg: Number(avg.toFixed(1)),
  }
}

/**
 * Derive a unified, pure telemetry ViewModel from `chiefMeta` / `secView`.
 * @param {any} view
 */
export function deriveTelemetryViewModel(view) {
  const v = view && typeof view === 'object' ? view : {}
  const meta = v.chiefMeta && typeof v.chiefMeta === 'object' ? v.chiefMeta : {}
  const sec = v.secView && typeof v.secView === 'object' ? v.secView : {}
  const raw = meta.liveTelemetry || sec.liveTelemetry || null
  const ctxRaw = (raw && raw.context) || meta.contextUsage || sec.contextUsage || {}
  const tm = meta.tacticalModes && typeof meta.tacticalModes === 'object' ? meta.tacticalModes : {}

  const contextWindow = Math.max(0, Number(ctxRaw.contextWindow) || 0)
  const systemTokens = Math.max(0, Number(ctxRaw.systemTokens) || 0)
  const toolsTokens = Math.max(0, Number(ctxRaw.toolsTokens) || 0)
  const messageTokens = Math.max(0, Number(ctxRaw.messageTokens) || 0)
  const usedTokens = Math.max(0, Number(ctxRaw.usedTokens ?? ctxRaw.totalTokens) || (systemTokens + toolsTokens + messageTokens))
  const pct = contextWindow > 0 ? Math.min(100, Number(((usedTokens / contextWindow) * 100).toFixed(1))) : 0

  const sysPct = contextWindow > 0 ? Math.min(100, (systemTokens / contextWindow) * 100) : 0
  const toolsPct = contextWindow > 0 ? Math.min(Math.max(0, 100 - sysPct), (toolsTokens / contextWindow) * 100) : 0
  const msgPct = contextWindow > 0 ? Math.min(Math.max(0, 100 - sysPct - toolsPct), (messageTokens / contextWindow) * 100) : 0

  const autoCompactOn = tm.autoCompact !== false
  const smartCompactOn = autoCompactOn && tm.smartCompact !== false
  const rawWm = ctxRaw.watermark && typeof ctxRaw.watermark === 'object' ? ctxRaw.watermark : null
  const watermark = rawWm || (() => {
    if (!autoCompactOn) {
      return { policy: 'off', mode: 'off', label: '', thresholdTokens: 0, thresholdPct: 0, remainingTokens: null, exceeded: false }
    }
    if (smartCompactOn) {
      const large = contextWindow >= 500_000
      const thrTok = large ? 260_000 : (contextWindow > 0 ? Math.round(contextWindow * 0.4) : 51_200)
      const thrPct = contextWindow > 0 ? Number(((thrTok / contextWindow) * 100).toFixed(1)) : 40
      return {
        policy: 'smart',
        mode: large ? 'tokens' : 'pct',
        label: large ? '260K' : `${Math.round(thrPct)}%`,
        thresholdTokens: thrTok,
        thresholdPct: thrPct,
        remainingTokens: contextWindow > 0 ? Math.max(0, thrTok - usedTokens) : null,
        exceeded: usedTokens > 0 && thrTok > 0 && usedTokens >= thrTok,
      }
    }
    const mode = tm.compactThresholdMode === 'tokens' ? 'tokens' : 'pct'
    const thrTok = mode === 'tokens'
      ? Math.max(16_000, Math.round(Number(tm.compactThresholdTokens) || 64_000))
      : (contextWindow > 0 ? Math.round((contextWindow * (Math.round(Number(tm.compactThresholdPct) || 80))) / 100) : 0)
    const thrPct = mode === 'tokens'
      ? (contextWindow > 0 ? Math.min(100, Number(((thrTok / contextWindow) * 100).toFixed(1))) : 0)
      : Math.min(95, Math.max(10, Math.round(Number(tm.compactThresholdPct) || 80)))
    return {
      policy: 'threshold',
      mode,
      label: mode === 'tokens' ? fmtTelemetryTokens(thrTok) : `${Math.round(thrPct)}%`,
      thresholdTokens: thrTok,
      thresholdPct: thrPct,
      remainingTokens: contextWindow > 0 ? Math.max(0, thrTok - usedTokens) : null,
      exceeded: usedTokens > 0 && thrTok > 0 && usedTokens >= thrTok,
    }
  })()

  const live = raw && raw.live && raw.live.active ? raw.live : null
  const latest = raw && raw.latest && typeof raw.latest === 'object' ? raw.latest : null
  const avg5 = raw && raw.avg5 && typeof raw.avg5 === 'object' ? raw.avg5 : { count: 0, ttftMs: null, tps: null, cacheHitRate: null }
  const cache = raw && raw.cache && typeof raw.cache === 'object' ? raw.cache : { hitRate: null, cumulativeHitRate: null, cacheReadTokens: 0, inputTokens: 0, totalCacheReadTokens: 0, state: 'unknown', remainingWarmMin: null }
  const totals = raw && raw.totals && typeof raw.totals === 'object' ? raw.totals : { turnsCount: 0, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, totalTokens: 0 }
  const history = raw && Array.isArray(raw.history) ? raw.history.slice(-20) : []
  const chiefUsage = (raw && raw.chiefUsage) || meta.llmLedgerSummary || null

  const activeTps = live && live.liveTps > 0 ? live.liveTps : (latest && latest.tps > 0 ? latest.tps : null)
  const activeTpsEstimated = live && live.liveTps > 0 ? Boolean(live.estimatedTps) : Boolean(latest && latest.estimatedTps)
  const activeTtftMs = live && typeof live.ttftMs === 'number' ? live.ttftMs : (latest && typeof latest.ttftMs === 'number' ? latest.ttftMs : null)
  const degraded = Boolean(raw && raw.degradedNoStreamChunks)

  const leadRunning = Boolean(
    (live && live.active)
    || (meta.liveToolActivity && meta.liveToolActivity.running)
    || (meta.liveToolActivity && meta.liveToolActivity.leadRunning),
  )
  const isStopped = Boolean(meta.stopped || meta.paceMode === 'stopped' || (meta.runtimeGuard && meta.runtimeGuard.circuitBroken))

  const modelRef = String(meta.followModelRef || ctxRaw.modelRef || meta.resolvedModelRef || '').trim()
  const reasoningEffort = String(ctxRaw.reasoningEffort || '').trim().toLowerCase()
  const compactPolicy = !autoCompactOn ? 'off' : (smartCompactOn ? 'smart' : 'threshold')
  const tone = watermark.exceeded || pct >= 85 ? 'warn' : (pct >= 65 ? 'mid' : 'ok')

  return {
    sid: String(v.sessionId || ''),
    contextWindow,
    usedTokens,
    systemTokens,
    toolsTokens,
    messageTokens,
    pct,
    sysPct,
    toolsPct,
    msgPct,
    watermark,
    compactPolicy,
    tone,
    live,
    latest,
    avg5,
    cache,
    totals,
    chiefUsage,
    history,
    activeTps,
    activeTpsEstimated,
    activeTtftMs,
    degraded,
    leadRunning,
    isStopped,
    modelRef,
    reasoningEffort,
    hasData: Boolean(contextWindow > 0 || usedTokens > 0 || history.length > 0 || live),
  }
}

function renderInlineLeadLive(view) {
  const sec = (view && view.secView) || {}
  const liveConvs = Array.isArray(sec.liveConversations) ? sec.liveConversations : []
  const lead = liveConvs.find(c => c && c.kind === 'lead') || null
  const liveAct = (view && view.chiefMeta && view.chiefMeta.liveToolActivity) || null
  const replies = lead && Array.isArray(lead.recentAssistants) && lead.recentAssistants.length > 0
    ? lead.recentAssistants.slice(-2).reverse()
    : (lead && lead.lastAssistant ? [lead.lastAssistant] : [])
  const tools = lead && Array.isArray(lead.recentTools) ? lead.recentTools.slice(-5) : []

  return h('div', { className: 'cui-tel-drawer', 'data-tel-lead-drawer': '1' },
    h('div', { className: 'cui-tel-drawer-head' },
      h('span', null, bi('主对话实况（只读）', 'Main chat live stream (read-only)')),
      liveAct && liveAct.running && liveAct.lastTool
        ? h('span', { className: 'cui-tel-badge', 'data-tone': 'info' }, liveAct.lastTool)
        : null),
    replies.length > 0
      ? h('div', { className: 'cui-tel-drawer-list' },
          replies.map((txt, idx) => h('div', { key: idx, className: 'cui-tel-drawer-item' }, String(txt).slice(0, 600))))
      : h('div', { className: 'cui-tel-empty' }, bi('当前暂无主对话文本输出。', 'No main-chat text output yet.')),
    tools.length > 0
      ? h('div', { className: 'cui-tel-drawer-tools' },
          tools.map((t, i) => h('span', { key: i, className: 'cui-tel-tool-chip' }, String(t))))
      : null)
}

/**
 * Full Context & Token-Rate Telemetry Cockpit panel (shared by Simple & Expert modes).
 * @param {{
 *   view: any,
 *   variant?: 'simple' | 'expert',
 *   open?: boolean,
 *   onClose?: (() => void) | null,
 *   onOpenLeadDrawer?: (() => void) | null,
 *   onStopActive?: (() => void) | null,
 *   onResumeStopped?: (() => void) | null,
 * }} props
 */
export function TelemetryCockpit({
  view,
  variant = 'expert',
  open = true,
  onClose = null,
  onOpenLeadDrawer = null,
  onStopActive = null,
  onResumeStopped = null,
}) {
  const [chartMetric, setChartMetric] = React.useState('tps')
  const [busyOp, setBusyOp] = React.useState('')
  const [leadDrawerOpen, setLeadDrawerOpen] = React.useState(false)

  const vm = deriveTelemetryViewModel(view)
  const isSimple = variant === 'simple'
  const prefix = isSimple ? 'c4-tel' : 'cui-tel'
  const catalogObj = (view && view.secModelsCatalog) || (view && view.secView && view.secView.models) || null
  const catalog = React.useMemo(() => {
    if (!catalogObj) return []
    if (Array.isArray(catalogObj.models) && catalogObj.models.length > 0) return catalogObj.models
    if (!Array.isArray(catalogObj.providers)) return []
    const out = []
    for (const grp of catalogObj.providers) {
      if (!grp || !Array.isArray(grp.models)) continue
      for (const m of grp.models) {
        if (!m || !m.ref) continue
        out.push({ ref: m.ref, label: m.label || m.name || m.id || m.ref, provider: grp.id || m.provider, model: m.id || m.model })
      }
    }
    return out
  }, [catalogObj])

  React.useEffect(() => {
    if (!open || catalog.length > 0) return
    try { void loadChiefModels(false) } catch {}
  }, [open, catalog.length])

  if (!open) return null

  const tpsValues = vm.history.map(r => (typeof r.tps === 'number' && Number.isFinite(r.tps) ? r.tps : null))
  const ttftValues = vm.history.map(r => (typeof r.ttftMs === 'number' && Number.isFinite(r.ttftMs) ? r.ttftMs : null))
  const activeSeries = chartMetric === 'ttft' ? ttftValues : tpsValues
  const spark = buildSparklineGeometry(activeSeries, 240, 52, 5)
  const hasSpark = spark.count >= 2

  const handleRescueCompact = async () => {
    if (!vm.sid || busyOp) return
    setBusyOp('rescue')
    try {
      const out = await callChiefAction(vm.sid, 'rescue_compact', { reason: '遥测驾驶舱一键抢救压缩' })
      if (out && out.noop) {
        patch({ notice: bi('当前对话尚无需要压缩的历史内容。', 'Nothing to compact yet.') })
      } else if (out && out.ok) {
        patch({ notice: bi('已完成现场抢救并压缩主对话上下文。', 'Context rescued and compacted.') })
      } else {
        patch({ error: (out && out.error) || bi('压缩未完成，请稍后重试。', 'Compaction failed — please retry.') })
      }
      await loadChiefView(false)
    } catch (err) {
      patch({ error: String((err && err.message) || err || bi('压缩失败', 'Compaction failed')) })
    } finally {
      setBusyOp('')
    }
  }

  const handleColdCompact = async () => {
    if (!vm.sid || busyOp) return
    setBusyOp('cold')
    try {
      await runColdCompactApi({ force: false, trigger: 'telemetry-cockpit' })
      await loadChiefView(false)
    } finally {
      setBusyOp('')
    }
  }

  const handlePolicy = async (policy) => {
    if (busyOp) return
    setBusyOp('policy')
    try {
      await updateSecConfig({
        tacticalModes: policy === 'smart'
          ? { autoCompact: true, smartCompact: true }
          : { autoCompact: true, smartCompact: false },
      })
    } finally {
      setBusyOp('')
    }
  }

  const handleModelChange = async (e) => {
    const nextRef = String((e && e.target && e.target.value) || '').trim()
    if (!nextRef || !vm.sid || nextRef === vm.modelRef) return
    setBusyOp('model')
    try {
      await updateSecConfig({ directSwitchMainModel: { modelRef: nextRef } })
    } finally {
      setBusyOp('')
    }
  }

  const handleEffort = async (effort) => {
    if (!vm.sid || busyOp) return
    setBusyOp('effort')
    try {
      await updateSecConfig({ directSetAgentEffort: { target: 'lead', effort } })
    } finally {
      setBusyOp('')
    }
  }

  const handlePauseOrResume = async () => {
    if (!vm.sid || busyOp) return
    setBusyOp('run')
    try {
      if (vm.leadRunning) {
        const res = await callChiefAction(vm.sid, 'interrupt_lead')
        if (res && res.ok !== false) {
          patch({ notice: bi('已发送暂停指令至主对话。', 'Pause signal sent to main chat.') })
        } else {
          patch({ error: (res && res.error) || bi('暂停主对话失败，请稍后重试。', 'Failed to pause main chat.') })
        }
        const meta = (view && view.chiefMeta) || {}
        const isManaged = Boolean(meta.runMode === 'managed' || (meta.tacticalModes && meta.tacticalModes.intervention))
        if (isManaged && typeof onStopActive === 'function') onStopActive()
        await loadChiefView(false)
      } else if (typeof onResumeStopped === 'function' && vm.isStopped) {
        await onResumeStopped()
      } else {
        await updateSecConfig({ stopped: !vm.isStopped })
      }
    } catch (err) {
      patch({ error: String((err && err.message) || err || bi('操作未完成', 'Action failed')) })
    } finally {
      setBusyOp('')
    }
  }

  const handleLeadDrawer = () => {
    if (typeof onOpenLeadDrawer === 'function') onOpenLeadDrawer()
    else setLeadDrawerOpen(v => !v)
  }

  const wmPctClamped = vm.watermark.thresholdPct > 0
    ? Math.max(2, Math.min(98, vm.watermark.thresholdPct))
    : 0
  const cacheStateLabel = vm.cache.state === 'warm'
    ? (vm.cache.remainingWarmMin !== null
        ? bi(`热 · 余 ${vm.cache.remainingWarmMin}m`, `Warm · ${vm.cache.remainingWarmMin}m`)
        : bi('热缓存', 'Warm'))
    : (vm.cache.state === 'cold' ? bi('已转冷', 'Cold') : bi('未采样', 'Pending'))

  const remainingText = vm.watermark.policy === 'off'
    ? bi('自动压缩已关闭', 'Auto-compact off')
    : (vm.watermark.exceeded
        ? bi('已触达压缩水位', 'At watermark')
        : (typeof vm.watermark.remainingTokens === 'number'
            ? bi(`距压缩余 ${fmtTelemetryTokens(vm.watermark.remainingTokens)}`, `${fmtTelemetryTokens(vm.watermark.remainingTokens)} left`)
            : bi(`水位 ${vm.watermark.label}`, `Mark ${vm.watermark.label}`)))

  const modelOptions = catalog.map(item => ({
    ref: String(item.ref || (item.provider && item.model ? `${item.provider}/${item.model}` : '')).trim(),
    label: String(item.label || item.name || item.ref || '').trim(),
  })).filter(it => it.ref)
  if (vm.modelRef && !modelOptions.some(o => o.ref === vm.modelRef)) {
    modelOptions.unshift({ ref: vm.modelRef, label: vm.modelRef })
  }

  return h('section', {
    className: `${prefix}-cockpit`,
    'data-telemetry-cockpit': variant,
    'data-tone': vm.tone,
    'aria-label': bi('上下文与速率遥测驾驶舱', 'Context and token-rate telemetry cockpit'),
  },
  h('div', { className: `${prefix}-head` },
    h('div', { className: `${prefix}-title` },
      h(Icon, { name: 'heartPulse', size: 13 }),
      h('span', null, bi('遥测驾驶舱', 'Telemetry Cockpit')),
      vm.live
        ? h('span', { className: `${prefix}-live-tag` },
            vm.live.waitingFirstToken ? bi('等待首字…', 'Waiting TTFT…') : bi('生成中', 'Streaming'))
        : null),
    onClose
      ? h('button', {
          type: 'button',
          className: `${prefix}-close`,
          'aria-label': bi('收起遥测驾驶舱', 'Collapse telemetry cockpit'),
          onClick: onClose,
        }, h(Icon, { name: 'x', size: 12 }))
      : null),

  // 1. Segmented context bar + compaction watermark
  h('div', { className: `${prefix}-ctx` },
    h('div', { className: `${prefix}-ctx-top` },
      h('span', { className: `${prefix}-ctx-val` },
        vm.contextWindow > 0
          ? `${fmtTelemetryTokens(vm.usedTokens)} / ${fmtTelemetryTokens(vm.contextWindow)} (${Math.round(vm.pct)}%)`
          : bi('上下文窗口待采集', 'Context window pending')),
      h('span', { className: `${prefix}-ctx-rem`, 'data-exceeded': vm.watermark.exceeded ? '1' : '0' }, remainingText)),
    h('div', { className: `${prefix}-ctx-track`, role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(vm.pct) },
      vm.sysPct > 0 ? h('span', { className: `${prefix}-seg-sys`, style: { width: `${vm.sysPct.toFixed(2)}%` }, title: bi(`系统提示 ${fmtTelemetryTokens(vm.systemTokens)}`, `System ${fmtTelemetryTokens(vm.systemTokens)}`) }) : null,
      vm.toolsPct > 0 ? h('span', { className: `${prefix}-seg-tools`, style: { width: `${vm.toolsPct.toFixed(2)}%` }, title: bi(`工具定义 ${fmtTelemetryTokens(vm.toolsTokens)}`, `Tools ${fmtTelemetryTokens(vm.toolsTokens)}`) }) : null,
      vm.msgPct > 0 ? h('span', { className: `${prefix}-seg-msg`, style: { width: `${vm.msgPct.toFixed(2)}%` }, title: bi(`对话历史 ${fmtTelemetryTokens(vm.messageTokens)}`, `Messages ${fmtTelemetryTokens(vm.messageTokens)}`) }) : null,
      wmPctClamped > 0
        ? h('span', {
            className: `${prefix}-watermark`,
            'data-telemetry-watermark': vm.watermark.policy,
            style: { left: `${wmPctClamped}%` },
            title: bi(`自动压缩水位 ${vm.watermark.label}`, `Compaction watermark ${vm.watermark.label}`),
          })
        : null),
    h('div', { className: `${prefix}-ctx-legend` },
      h('span', null, h('i', { className: `${prefix}-dot is-sys` }), bi(`系统 ${fmtTelemetryTokens(vm.systemTokens)}`, `Sys ${fmtTelemetryTokens(vm.systemTokens)}`)),
      h('span', null, h('i', { className: `${prefix}-dot is-tools` }), bi(`工具 ${fmtTelemetryTokens(vm.toolsTokens)}`, `Tools ${fmtTelemetryTokens(vm.toolsTokens)}`)),
      h('span', null, h('i', { className: `${prefix}-dot is-msg` }), bi(`对话 ${fmtTelemetryTokens(vm.messageTokens)}`, `Msgs ${fmtTelemetryTokens(vm.messageTokens)}`)))),

  // 2. 4-KPI readout grid
  h('div', { className: `${prefix}-kpis` },
    h('div', { className: `${prefix}-kpi` },
      h('span', { className: `${prefix}-kpi-k` }, bi('速率 TPS', 'Rate TPS')),
      h('strong', { className: `${prefix}-kpi-v` }, fmtTelemetryTps(vm.activeTps, vm.activeTpsEstimated)),
      h('small', null,
        vm.activeTpsEstimated && vm.activeTps
          ? bi('估算 · 5轮 ', 'Est · 5t ') + fmtTelemetryTps(vm.avg5.tps, true)
          : bi('近5轮 ', '5t avg ') + fmtTelemetryTps(vm.avg5.tps))),
    h('div', { className: `${prefix}-kpi` },
      h('span', { className: `${prefix}-kpi-k` }, bi('首字 TTFT', 'TTFT')),
      h('strong', { className: `${prefix}-kpi-v` }, fmtTelemetryMs(vm.activeTtftMs)),
      h('small', null,
        vm.degraded
          ? bi('无分片整轮估算', 'No chunk stream')
          : bi('近5轮 ', '5t avg ') + fmtTelemetryMs(vm.avg5.ttftMs))),
    h('div', { className: `${prefix}-kpi` },
      h('span', { className: `${prefix}-kpi-k` }, bi('KV 缓存', 'KV Cache')),
      h('strong', { className: `${prefix}-kpi-v` }, vm.cache.hitRate !== null ? `${vm.cache.hitRate}%` : '—'),
      h('small', null, `${cacheStateLabel}${vm.cache.cacheReadTokens > 0 ? ` · ${fmtTelemetryTokens(vm.cache.cacheReadTokens)}` : ''}`)),
    h('div', { className: `${prefix}-kpi` },
      h('span', { className: `${prefix}-kpi-k` }, bi('本局消耗', 'Session')),
      h('strong', { className: `${prefix}-kpi-v` }, fmtTelemetryTokens(vm.totals.totalTokens || vm.usedTokens)),
      h('small', null,
        vm.chiefUsage && Number(vm.chiefUsage.totalCalls) > 0
          ? bi(`参谋 ${vm.chiefUsage.totalCalls}次`, `Chief ${vm.chiefUsage.totalCalls}x`)
          : bi(`入${fmtTelemetryTokens(vm.totals.inputTokens)} 出${fmtTelemetryTokens(vm.totals.outputTokens)}`, `In ${fmtTelemetryTokens(vm.totals.inputTokens)} Out ${fmtTelemetryTokens(vm.totals.outputTokens)}`)))),

  // 3. Static pure-SVG 20-turn sparkline (zero rAF)
  h('div', { className: `${prefix}-spark-box` },
    h('div', { className: `${prefix}-spark-head` },
      h('span', null, bi(`近 ${vm.history.length}/20 轮趋势`, `Last ${vm.history.length}/20 turns`)),
      h('div', { className: `${prefix}-seg-tabs`, role: 'group', 'aria-label': bi('趋势指标', 'Chart metric') },
        h('button', {
          type: 'button',
          'aria-pressed': chartMetric === 'tps',
          'data-active': chartMetric === 'tps' ? '1' : '0',
          onClick: () => setChartMetric('tps'),
        }, 'TPS'),
        h('button', {
          type: 'button',
          'aria-pressed': chartMetric === 'ttft',
          'data-active': chartMetric === 'ttft' ? '1' : '0',
          onClick: () => setChartMetric('ttft'),
        }, 'TTFT'))),
    hasSpark
      ? h(React.Fragment, null,
          h('svg', { viewBox: '0 0 240 52', className: `${prefix}-spark-svg`, preserveAspectRatio: 'none', 'aria-hidden': 'true' },
            spark.areaPath ? h('path', { d: spark.areaPath, className: `${prefix}-spark-area` }) : null,
            h('polyline', { points: spark.polyline, className: `${prefix}-spark-line` }),
            spark.last ? h('circle', { cx: spark.last.x, cy: spark.last.y, r: 2.8, className: `${prefix}-spark-dot` }) : null),
          h('div', { className: `${prefix}-spark-foot` },
            h('span', null, chartMetric === 'ttft' ? bi(`低 ${fmtTelemetryMs(spark.min)}`, `Min ${fmtTelemetryMs(spark.min)}`) : bi(`低 ${fmtTelemetryTps(spark.min)}`, `Min ${fmtTelemetryTps(spark.min)}`)),
            h('span', null, chartMetric === 'ttft' ? bi(`均 ${fmtTelemetryMs(spark.avg)}`, `Avg ${fmtTelemetryMs(spark.avg)}`) : bi(`均 ${fmtTelemetryTps(spark.avg)}`, `Avg ${fmtTelemetryTps(spark.avg)}`)),
            h('span', null, chartMetric === 'ttft' ? bi(`新 ${fmtTelemetryMs(spark.last?.value)}`, `Last ${fmtTelemetryMs(spark.last?.value)}`) : bi(`新 ${fmtTelemetryTps(spark.last?.value)}`, `Last ${fmtTelemetryTps(spark.last?.value)}`))))
      : h('div', { className: `${prefix}-spark-empty` },
          bi('至少完成 2 轮对话后展示趋势曲线（纯内存保留近 20 轮）。', 'Trend chart appears after 2 turns (kept in memory for 20 turns).'))),

  // 4. One-stop in-place controls (zero trip back to native chat tab)
  h('div', { className: `${prefix}-controls`, 'data-telemetry-controls': '1' },
    h('div', { className: `${prefix}-ctrl-row` },
      h('button', {
        type: 'button',
        className: `${prefix}-btn is-primary`,
        'data-tel-action': 'rescue-compact',
        disabled: !vm.sid || Boolean(busyOp),
        onClick: handleRescueCompact,
      }, h(Icon, { name: 'layers', size: 12 }), busyOp === 'rescue' ? bi('压缩中…', 'Compacting…') : bi('立即抢救压缩', 'Rescue Compact')),
      h('button', {
        type: 'button',
        className: `${prefix}-btn`,
        'data-tel-action': 'cold-compact',
        disabled: !vm.sid || Boolean(busyOp),
        onClick: handleColdCompact,
      }, h(Icon, { name: 'clock', size: 12 }), bi('隔夜冷压', 'Cold Compact')),
      h('button', {
        type: 'button',
        className: `${prefix}-btn`,
        'data-tel-action': 'lead-drawer',
        onClick: handleLeadDrawer,
      }, h(Icon, { name: 'eye', size: 12 }), bi('主对话实况', 'Live Stream')),
      h('button', {
        type: 'button',
        className: `${prefix}-btn` + (vm.leadRunning ? ' is-warn' : ''),
        'data-tel-action': 'pause-resume',
        disabled: !vm.sid || Boolean(busyOp),
        onClick: handlePauseOrResume,
      },
        h(Icon, { name: vm.leadRunning ? 'pause' : (vm.isStopped ? 'play' : 'stop'), size: 12 }),
        vm.leadRunning ? bi('暂停主对话', 'Pause') : (vm.isStopped ? bi('立即续跑', 'Resume') : bi('暂停托管', 'Hold')))),
    h('div', { className: `${prefix}-ctrl-row` },
      h('div', { className: `${prefix}-policy-seg`, role: 'group', 'aria-label': bi('压缩策略', 'Compaction policy') },
        h('button', {
          type: 'button',
          'data-tel-policy': 'smart',
          'aria-pressed': vm.compactPolicy === 'smart',
          'data-active': vm.compactPolicy === 'smart' ? '1' : '0',
          disabled: Boolean(busyOp),
          onClick: () => handlePolicy('smart'),
        }, bi('✦ 智选', '✦ Smart')),
        h('button', {
          type: 'button',
          'data-tel-policy': 'threshold',
          'aria-pressed': vm.compactPolicy === 'threshold',
          'data-active': vm.compactPolicy === 'threshold' ? '1' : '0',
          disabled: Boolean(busyOp),
          onClick: () => handlePolicy('threshold'),
        }, bi('定额', 'Quota'))),
      h('div', { className: `${prefix}-effort-seg`, role: 'group', 'aria-label': bi('思考强度', 'Thinking effort') },
        EFFORT_PILLS.map(item => h('button', {
          key: item.key,
          type: 'button',
          'data-tel-effort': item.key,
          'aria-pressed': vm.reasoningEffort === item.key,
          'data-active': vm.reasoningEffort === item.key ? '1' : '0',
          disabled: !vm.sid || Boolean(busyOp),
          onClick: () => handleEffort(item.key),
        }, bi(item.zh, item.en))))),
    modelOptions.length > 0
      ? h('div', { className: `${prefix}-ctrl-row` },
          h('label', { className: `${prefix}-model-label` },
            h(Icon, { name: 'sliders', size: 11 }),
            bi('主对话模型', 'Lead model')),
          h('select', {
            className: `${prefix}-model-select`,
            'data-tel-model-select': '1',
            'aria-label': bi('切换主对话模型', 'Switch lead model'),
            value: vm.modelRef || modelOptions[0].ref,
            disabled: !vm.sid || Boolean(busyOp),
            onChange: handleModelChange,
          }, modelOptions.map(opt => h('option', { key: opt.ref, value: opt.ref }, opt.label))))
      : null),

  !onOpenLeadDrawer && leadDrawerOpen ? renderInlineLeadLive(view) : null)
}
