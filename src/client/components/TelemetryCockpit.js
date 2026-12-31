// @ts-check
/**
 * src/client/components/TelemetryCockpit.js — Session usage and settings (WP4).
 *
 * Strictly zero animation-frame loops, zero frosted-glass blur, zero external deps.
 * Pure static SVG sparklines + one-stop in-place controls (rescue compact, strategy switch,
 * cold compact, lead model/effort switch, pause/resume, read-only lead live drawer).
 */
import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { patch, store } from '../store.js'
import { callChiefAction } from '../api/transport.js'
import { loadChiefView, loadChiefModels, updateSecConfig, runColdCompactApi } from '../api/chief.js'
import { Icon } from './common.js'
import { currentLeadConversation } from '../simple/console-state.js'

const EFFORT_PILLS = [
  { key: 'low', zh: '低', en: 'Low' },
  { key: 'medium', zh: '中', en: 'Med' },
  { key: 'high', zh: '高', en: 'High' },
  { key: 'xhigh', zh: '极高', en: 'Max' },
]

/**
 * Format CNY cost compactly (returns empty string when missing/zero; never fabricates).
 * @param {any} v
 * @returns {string}
 */
export function fmtTelemetryCost(v) {
  if (typeof v !== "number" && typeof v !== "string") return ""
  const n = Number(v)
  if (!Number.isFinite(n) || n <= 0) return ''
  if (n < 0.0001) return String(n)
  if (n < 0.01) return n.toFixed(4).replace(/0+$/, '').replace(/\.$/, '')
  if (n < 1) return n.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')
  if (n >= 100) return n.toFixed(1).replace(/\.0$/, '')
  return n.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')
}

/**
 * Format token counts compactly (e.g. 12.4K / 1.0M).
 * @param {any} n
 * @returns {string}
 */
export function fmtTelemetryTokens(n) {
  const v = Number(n)
  if (!Number.isFinite(v) || v <= 0) return '0'
  if (v >= 100_000_000) return `${Math.round(v / 1_000_000)}M`
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (v >= 100_000) return `${Math.round(v / 1_000)}K`
  if (v >= 1_000) return `${(v / 1_000).toFixed(1).replace(/\.0$/, '')}K`
  return String(Math.round(v))
}

/**
 * Format latency milliseconds concisely (e.g. 420ms / 1.8s).
 * @param {any} ms
 * @returns {string}
 */
export function fmtTelemetryMs(ms) {
  if (ms == null || ms === '') return '—'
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
  return `${estimated ? '≈' : ''}${core}`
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

  const sysPct = contextWindow > 0 ? Math.min(pct, (systemTokens / contextWindow) * 100) : 0
  const toolsPct = contextWindow > 0 ? Math.min(Math.max(0, pct - sysPct), (toolsTokens / contextWindow) * 100) : 0
  const msgPct = contextWindow > 0 ? Math.min(Math.max(0, pct - sysPct - toolsPct), (messageTokens / contextWindow) * 100) : 0
  const otherPct = contextWindow > 0 ? Math.max(0, Number((pct - sysPct - toolsPct - msgPct).toFixed(2))) : 0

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
  const cache = {
    hitRate: null, cumulativeHitRate: null, cacheReadTokens: 0, inputTokens: 0,
    totalCacheReadTokens: 0, state: 'unknown', remainingWarmMin: null,
    ...(raw?.cache || {}),
  }
  const rawTotals = raw && raw.totals && typeof raw.totals === 'object' ? raw.totals : { turnsCount: 0, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, totalTokens: 0 }
  const totals = {
    ...rawTotals,
    costCny: fmtTelemetryCost(rawTotals.costCny) ? Number(rawTotals.costCny) : 0,
    estimatedCny: fmtTelemetryCost(rawTotals.estimatedCny) ? Number(rawTotals.estimatedCny) : 0,
    planCostCny: fmtTelemetryCost(rawTotals.planCostCny) ? Number(rawTotals.planCostCny) : 0,
  }
  const history = raw && Array.isArray(raw.history) ? raw.history.slice(-20) : []
  const chiefUsage = (raw && raw.chiefUsage) || meta.llmLedgerSummary || null

  const currentSpeed = live ? live.liveTps : latest?.tps
  const activeTps = currentSpeed > 0 ? currentSpeed : null
  const activeTpsEstimated = Boolean((live || latest)?.estimatedTps)
  const activeTtftMs = (live || latest)?.ttftMs ?? null
  const degraded = Boolean(raw && raw.degradedNoStreamChunks)

  const isStopped = Boolean(meta.stopped || meta.paceMode === 'stopped' || (meta.runtimeGuard && meta.runtimeGuard.circuitBroken))
  const leadRunning = Boolean(
    (live && live.active)
    || (!isStopped && currentLeadConversation(v)?.status === 'running')
    || (meta.liveToolActivity && meta.liveToolActivity.running)
    || (meta.liveToolActivity && meta.liveToolActivity.leadRunning),
  )

  const modelRef = String(meta.followModelRef || ctxRaw.modelRef || meta.resolvedModelRef || '').trim()
  const reasoningEffort = String(ctxRaw.reasoningEffort || '').trim().toLowerCase()
  const compactPolicy = !autoCompactOn ? 'off' : (smartCompactOn ? 'smart' : 'threshold')
  const tone = watermark.exceeded || pct >= 85 ? 'warn' : (pct >= 65 ? 'mid' : 'ok')

  return {
    sid: String(v.sessionId || ''),
    contextWindow,
    afterCompaction: Boolean(ctxRaw.afterCompaction),
    usedTokens,
    systemTokens,
    toolsTokens,
    messageTokens,
    pct,
    sysPct,
    toolsPct,
    msgPct,
    otherPct,
    watermark,
    compactPolicy,
    tone,
    live,
    latest,
    avg5,
    cache,
    totals,
    pricing: raw?.pricing || null,
    estimates: Array.isArray(raw?.estimates) ? raw.estimates : [],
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
  const lead = currentLeadConversation(view)
  const liveAct = (view && view.chiefMeta && view.chiefMeta.liveToolActivity) || null
  const replies = lead && Array.isArray(lead.recentAssistants) && lead.recentAssistants.length > 0
    ? lead.recentAssistants.slice(-2).reverse()
    : (lead && lead.lastAssistant ? [lead.lastAssistant] : [])
  const tools = lead && Array.isArray(lead.recentTools) ? lead.recentTools.slice(-5) : []

  return h('div', { className: 'cui-tel-drawer', 'data-tel-lead-drawer': '1' },
    h('div', { className: 'cui-tel-drawer-head' },
      h('span', null, bi('主对话（只读）', 'Main chat live stream (read-only)')),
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

function modelDisplayName(ref) {
  switch (ref) {
    case 'deepseek-official/deepseek-flash': return 'DeepSeek Flash'
    case 'deepseek-official/deepseek-v4-flash': return 'DeepSeek V4 Flash'
    case 'deepseek-official/deepseek-v4-pro': return 'DeepSeek V4 Pro'
    default: return ref
  }
}

function ModelPrices({ vm, prefix }) {
  const { sid, modelRef: ref, pricing, estimates } = vm
  const [draft, setDraft] = React.useState(null)
  const [busy, setBusy] = React.useState(false)
  const [feedback, setFeedback] = React.useState('')
  const [result, setResult] = React.useState(null)
  const snapshot = pricing?.ref === ref ? pricing : null
  const info = result && (!snapshot || result.auto !== snapshot.auto || snapshot.syncedAt < result.syncedAt || snapshot.revision < result.revision || (result.failed && !snapshot.failed && snapshot.syncedAt === result.syncedAt)) ? result : snapshot
  React.useEffect(() => { if (snapshot) setResult(null) }, [snapshot?.revision, snapshot?.auto, snapshot?.syncedAt, snapshot?.failed])
  const current = info?.current
  const custom = current?.source === 'custom'
  const labels = [bi('未命中', 'Uncached'), bi('缓存命中', 'Cached'), bi('输出', 'Output')]
  const stamp = at => new Date(at).toLocaleString([], { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
  const source = row => row?.source === 'custom' ? bi('自定义', 'Custom') :
    row?.band === 'peak' ? bi('官方 · 高峰', 'Official · peak') :
    row?.band === 'idle' ? bi('官方 · 空闲', 'Official · off-peak') :
    bi('官方参考价', 'Official')
  const send = async (op, rates = undefined) => {
    if (busy || sid !== store.sessionId) return
    const epoch = store.sessionEpoch
    const isCurrent = () => sid === store.sessionId && epoch === store.sessionEpoch
    setBusy(true)
    setFeedback('')
    try {
      const res = await callChiefAction(sid, 'model_prices', { op, modelRef: ref, rates, enabled: !info.auto })
      if (!isCurrent()) return
      if (!res?.ok || res.pricing?.ref !== ref) throw Error()
      setResult(res.pricing)
      setDraft(null)
      setFeedback(res.pricing.failed && op === 'refresh' ? bi('刷新失败，保留上次价格。', 'Refresh failed. Kept previous rates.') :
        op === 'auto' ? bi('已更新本机同步设置。', 'Sync preferences saved.') : op === 'custom' ? bi('已保存，从新请求起生效。', 'Saved for future requests.') : bi('已检查官方价格。', 'Official rates checked.'))
      void loadChiefView(false)
    } catch {
      if (isCurrent()) setFeedback(bi('操作未完成，请检查单价和服务状态。', 'Check rates and service availability.'))
    } finally {
      if (isCurrent()) setBusy(false)
    }
  }
  const button = (text, onClick, disabled = false) => h('button', { type: 'button', className: prefix + '-btn', onClick, disabled: busy || disabled }, text)
  const amount = n => '¥' + (fmtTelemetryCost(n) || '0')
  const valid = draft?.every(v => /^\d+(?:\.\d+)?$/.test(v.trim()) && Number(v) <= 1000000)
  const missed = vm.totals.unpricedTurns || 0
  const estimated = vm.totals.estimatedCny || 0
  const only = estimates.length === 1 ? estimates[0] : null
  const sameRates = !draft && current && only?.ref === ref && only.source === current.source &&
    only.band === current.band && current.rates.every((rate, i) => rate === only.rates[i])
  if (!info && !estimates.length && !missed) return null
  return h('details', { className: 'chief-prices' },
    h('summary', null, bi('模型单价与明细', 'Rates and details'),
      h('span', null, current ? source(current) : bi('未配置单价', 'Rates unavailable'),
        info?.stale && !custom ? bi(' · 缓存', ' · cached') : '',
        missed ? bi(' · 部分未估算', ' · partial') : '')),
    estimated > 0 && vm.totals.costCny > 0 && h('p', null,
      bi('宿主回传 ', 'Reported ') + amount(vm.totals.costCny) + bi(' + 预估 ', ' + estimated ') + amount(estimated)),
    missed > 0 && h('p', null, bi('有 ' + missed + ' 轮缺少可靠单价或用量，未计入估算。', missed + ' turns excluded due to missing rates or usage.')),
    estimates.map((row, i) => h('div', { key: i, className: 'chief-price-block' },
      h('div', { title: row.ref }, modelDisplayName(row.ref), ' · ', sameRates ? bi('元 / 百万 Token', 'CNY / 1M tokens') : source(row),
        estimates.length > 1 && h('strong', null, bi('预估 ', 'Est. '), amount(row.costs.reduce((total, n) => total + n, 0)))),
      h('div', { className: 'chief-price-columns' }, h('span', null, bi('类别', 'Type')), h('span', null, bi('用量', 'Tokens')),
        h('span', null, bi('单价', 'Rate')), h('span', null, bi('预估', 'Est.'))),
      labels.map((label, j) => h('div', { key: label, className: 'chief-price-line' },
        h('span', null, label), h('span', null, row.tokens[j].toLocaleString()), h('span', null, String(row.rates[j])), h('span', null, amount(row.costs[j])))))),
    info && h('div', { className: 'chief-price-block' },
      !sameRates && h('div', { title: ref }, modelDisplayName(ref), bi(' · 元 / 百万 Token', ' · CNY / 1M tokens')),
      current && !draft && !sameRates && h('div', { className: 'chief-price-grid' }, labels.map((label, i) =>
        h('span', { key: label }, label, h('strong', null, String(current.rates[i]))))),
      info.official && !custom && h('p', null,
        info.failed ? bi('同步失败 · ', 'Sync failed · ') : '',
        info.syncedAt ? bi('上次同步 ', 'Last sync ') + stamp(info.syncedAt) : bi('内置参考价', 'Bundled rates'),
        bi(' · 按北京时间分时估算', ' · Beijing time bands')),
      draft && h('div', { className: 'chief-price-grid' }, labels.map((label, i) =>
        h('label', { key: label }, label, h('input', {
          value: draft[i], disabled: busy, inputMode: 'decimal', maxLength: 16, placeholder: '0.00',
          onChange: e => setDraft(draft.map((v, j) => i === j ? e.target.value : v)),
        })))),
      h('div', { className: 'chief-price-actions' },
        !draft && info.official && !custom && button(bi('刷新价格', 'Refresh rates'), () => send('refresh'), info.readOnly),
        !draft && info.official && !custom && button(info.auto ? bi('关闭自动同步', 'Disable auto-sync') : bi('开启自动同步', 'Enable auto-sync'), () => send('auto'), info.readOnly),
        draft ? button(bi('保存单价', 'Save rates'), () => send('custom', draft.map(Number)), !valid)
          : button(bi('自定义单价', 'Set rates'), () => { setFeedback(''); setDraft(current ? current.rates.map(String) : ['', '', '']) }, info.readOnly),
        draft ? button(bi('取消', 'Cancel'), () => setDraft(null))
          : custom ? button(bi('清除自定义', 'Clear custom'), () => send('custom', null), info.readOnly)
          : null),
      h('p', null, bi('单价适用于本机同一提供商和模型。仅估算未回传费用的文本用量。', 'Rates apply across local chats for this provider and model. Only unbilled text usage is estimated.')),
      info.readOnly && h('p', null, bi('价格文件无法读取，请检查 model-prices.json。', 'Cannot read model-prices.json.')),
      (busy || feedback) && h('p', { role: 'status' }, busy ? bi('处理中…', 'Working…') : feedback)))
}

/**
 * Full Context & Token-Rate Usage and settings panel (shared by Simple & Expert modes).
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
    const epoch = store.sessionEpoch
    setBusyOp('rescue')
    try {
      const out = await callChiefAction(vm.sid, 'rescue_compact', { reason: '手动保存并压缩对话' })
      if (vm.sid !== store.sessionId || epoch !== store.sessionEpoch) return
      if (out && out.noop) {
        patch({ notice: bi('当前对话尚无需要压缩的历史内容。', 'Nothing to compact yet.') })
      } else if (out && out.ok) {
        patch({ notice: bi('已保存要点并压缩主对话。', 'Key points saved and chat compacted.') })
      } else {
        patch({ error: (out && out.error) || bi('压缩未完成，请稍后重试。', 'Compaction failed — please retry.') })
      }
      await loadChiefView(false)
    } catch (err) {
      if (vm.sid !== store.sessionId || epoch !== store.sessionEpoch) return
      patch({ error: String((err && err.message) || err || bi('压缩失败', 'Compaction failed')) })
    } finally {
      setBusyOp('')
    }
  }

  const handleColdCompact = async () => {
    if (!vm.sid || busyOp) return
    setBusyOp('cold')
    try {
      const epoch = store.sessionEpoch
      const result = await runColdCompactApi({ sessionId: vm.sid, force: false, trigger: 'telemetry-cockpit' })
      if (store.sessionId !== vm.sid || store.sessionEpoch !== epoch) return
      if (result?.ok) {
        patch({ notice: result.noop ? bi('已保存要点，暂时无需压缩。', 'Notes saved. No compression needed.') : bi('已压缩空闲对话。', 'Idle chat compacted.') })
      } else {
        const reason = result?.skipped
        const hint = reason === 'cache-still-warm' ? bi('缓存仍有效，暂不压缩。', 'Cache still active. No compression needed.')
          : reason === 'busy-running' ? bi('请在主对话空闲后重试。', 'Try again when the main chat is idle.')
          : reason === 'in-flight' ? bi('正在压缩，请稍候。', 'Compression in progress.')
          : result?.error || bi('当前不满足压缩条件。', 'Chat not eligible for compression.')
        patch({ notice: hint })
      }
    } finally {
      setBusyOp('')
    }
  }

  const handlePolicy = async (policy) => {
    if (busyOp || !vm.sid || policy === vm.compactPolicy) return
    setBusyOp('policy')
    try {
      await updateSecConfig({
        tacticalModes: { autoCompact: policy !== 'off', smartCompact: policy === 'smart' },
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

  const endsManaged = Boolean(onStopActive && (view?.chiefMeta?.runMode === 'managed' || view?.chiefMeta?.tacticalModes?.intervention))
  const handlePauseOrResume = async () => {
    if (!vm.sid || busyOp) return
    const epoch = store.sessionEpoch
    setBusyOp('run')
    try {
      if (vm.leadRunning) {
        const res = await callChiefAction(vm.sid, 'interrupt_lead')
        if (vm.sid !== store.sessionId || epoch !== store.sessionEpoch) return
        if (res && res.ok !== false) {
          patch({ notice: bi('已请求主对话停止生成。', 'Stop requested for the main chat.') })
        } else {
          patch({ error: (res && res.error) || bi('未能停止生成，请稍后重试。', 'Could not stop generation.') })
        }
        if (!res || res.ok === false) return
        if (endsManaged) await onStopActive()
        if (vm.sid !== store.sessionId || epoch !== store.sessionEpoch) return
        await loadChiefView(false)
      } else if (typeof onResumeStopped === 'function' && vm.isStopped) {
        await onResumeStopped()
      } else {
        await updateSecConfig({ stopped: !vm.isStopped })
      }
    } catch (err) {
      if (vm.sid !== store.sessionId || epoch !== store.sessionEpoch) return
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
    ? (Number.isFinite(vm.cache.remainingWarmMin)
        ? bi(`剩余 ${vm.cache.remainingWarmMin}m`, `Warm · ${vm.cache.remainingWarmMin}m`)
        : bi('热缓存', 'Warm'))
    : (vm.cache.state === 'cold' ? bi('缓存已过期', 'Cold') : bi('暂无数据', 'Pending'))

  const remainingText = vm.afterCompaction
    ? bi('待下次请求校准', 'Pending next request')
    : vm.watermark.policy === 'off'
    ? bi('自动压缩已关闭', 'Auto-compact off')
    : (vm.watermark.exceeded
        ? vm.watermark.policy === 'smart' ? bi('建议压缩', 'Consider compacting') : bi('已到压缩阈值', 'Threshold reached')
        : (typeof vm.watermark.remainingTokens === 'number'
            ? bi(`距压缩还剩 ${fmtTelemetryTokens(vm.watermark.remainingTokens)}`, `${fmtTelemetryTokens(vm.watermark.remainingTokens)} left`)
            : bi(`阈值 ${vm.watermark.label}`, `Mark ${vm.watermark.label}`)))

  const modelOptions = catalog.map(item => {
    const ref = String(item.ref || (item.provider && item.model ? item.provider + '/' + item.model : '')).trim()
    const label = String(item.label || item.name || '').trim()
    return { ref, label: !label || label === ref ? modelDisplayName(ref) : label }
  }).filter(it => it.ref)
  if (vm.modelRef && !modelOptions.some(o => o.ref === vm.modelRef)) {
    modelOptions.unshift({ ref: vm.modelRef, label: modelDisplayName(vm.modelRef) })
  }
  const duplicateLabels = new Set(modelOptions.filter((o, i) => modelOptions.findIndex(item => item.label === o.label) !== i).map(o => o.label))
  const sampleCount = Math.min(5, vm.avg5.count || vm.history.length)
  const average = sampleCount > 1 ? bi('近' + sampleCount + '轮 ', 'Avg ' + sampleCount + ' ') : ''
  const estimate = vm.totals.estimatedCny
  const costCny = vm.totals.costCny + estimate
  const planCostCny = Number(vm.totals.planCostCny) || 0
  const hasBilling = costCny > 0 || planCostCny > 0
  const inTok = Math.max(0, Number(vm.totals.inputTokens) || 0)
  const cacheTok = Math.max(0, Number(vm.totals.cacheReadTokens) || 0)
  const outTok = Math.max(0, Number(vm.totals.outputTokens) || 0)
  const totalTokDisplay = Number(vm.totals.totalTokens) || (inTok + cacheTok + outTok)
  const chiefCalls = vm.chiefUsage ? (Number(vm.chiefUsage.totalCalls) || 0) : 0
  const showBillingStrip = hasBilling || totalTokDisplay > 0
  const mixTotal = inTok + cacheTok + outTok
  const inPct = inTok / (mixTotal || 1) * 100
  const cachePct = cacheTok / (mixTotal || 1) * 100
  const outPct = outTok / (mixTotal || 1) * 100
  const otherTokens = Math.max(0, vm.usedTokens - vm.systemTokens - vm.toolsTokens - vm.messageTokens)
  const tokenLabel = fmtTelemetryTokens(totalTokDisplay) + ' tokens'
  const primary = costCny > 0
    ? (estimate ? bi('预估 ', 'Est. ') : 'API ') + '¥' + fmtTelemetryCost(costCny)
    : planCostCny > 0
      ? bi(`Plan 等值 ¥${fmtTelemetryCost(planCostCny)}`, `Plan eq ¥${fmtTelemetryCost(planCostCny)}`)
      : tokenLabel

  return h('section', {
    className: `${prefix}-cockpit`,
    'data-telemetry-cockpit': variant,
    'data-tone': vm.tone,
    'aria-label': bi('用量与设置', 'Usage and settings'),
  },
  h('div', { className: `${prefix}-head` },
    h('div', { className: `${prefix}-title` },
      h(Icon, { name: 'heartPulse', size: 13 }),
      h('span', null, bi('用量与设置', 'Usage and settings')),
      vm.live
        ? h('span', { className: `${prefix}-live-tag` },
            vm.live.waitingFirstToken ? bi('等待首字…', 'Waiting TTFT…') : bi('生成中', 'Streaming'))
        : null),
    onClose
      ? h('button', {
          type: 'button',
          className: `${prefix}-close`,
          'aria-label': bi('收起用量与设置', 'Collapse usage and settings'),
          onClick: onClose,
        }, h(Icon, { name: 'x', size: 12 }))
      : null),

  showBillingStrip
    ? h('div', { className: `${prefix}-billing` + (hasBilling ? ' is-billing' : ''), 'data-telemetry-billing': '1' },
        h('div', { className: `${prefix}-billing-head` },
          h('span', { className: `${prefix}-billing-title` }, hasBilling ? vm.totals.unpricedTurns ? bi('已计入费用', 'Partial cost') : bi('本次会话费用', 'Session cost') : bi('本次会话用量', 'Session usage'),
            h('strong', { className: `${prefix}-amount` }, primary)),
          h('div', { className: `${prefix}-billing-badges` },
            hasBilling && totalTokDisplay > 0 && h('span', { className: prefix + '-billing-total' }, tokenLabel),
            costCny > 0 && planCostCny > 0 ? h('span', { className: `${prefix}-billing-pill is-plan` }, bi(`Plan 等值 ¥${fmtTelemetryCost(planCostCny)}`, `Plan eq ¥${fmtTelemetryCost(planCostCny)}`)) : null,
            vm.cache.cumulativeHitRate !== null && vm.cache.cumulativeHitRate !== undefined
              ? h('span', { className: `${prefix}-billing-pill is-hit` }, bi(`累计命中 ${vm.cache.cumulativeHitRate}%`, `Cum hit ${vm.cache.cumulativeHitRate}%`))
              : null)),
        mixTotal > 0
          ? h('div', { className: `${prefix}-mix-track`, 'aria-hidden': 'true' },
            inTok > 0 ? h('span', { className: `${prefix}-mix-in`, style: { width: `${inPct.toFixed(2)}%` }, title: bi(`输入 ${fmtTelemetryTokens(inTok)}`, `Input ${fmtTelemetryTokens(inTok)}`) }) : null,
            cacheTok > 0 ? h('span', { className: `${prefix}-mix-cache`, style: { width: `${cachePct.toFixed(2)}%` }, title: bi(`缓存命中 ${fmtTelemetryTokens(cacheTok)}`, `Cache read ${fmtTelemetryTokens(cacheTok)}`) }) : null,
            outTok > 0 ? h('span', { className: `${prefix}-mix-out`, style: { width: `${outPct.toFixed(2)}%` }, title: bi(`输出 ${fmtTelemetryTokens(outTok)}`, `Output ${fmtTelemetryTokens(outTok)}`) }) : null)
          : null,
        h('div', { className: `${prefix}-billing-legend` },
          mixTotal > 0
            ? h('div', { className: `${prefix}-billing-items` },
              h('span', null, h('i', { className: `${prefix}-mix-dot is-in` }), bi(`输入 ${fmtTelemetryTokens(inTok)}`, `In ${fmtTelemetryTokens(inTok)}`)),
              cacheTok > 0 ? h('span', null, h('i', { className: `${prefix}-mix-dot is-cache` }), bi(`缓存 ${fmtTelemetryTokens(cacheTok)}`, `Cache ${fmtTelemetryTokens(cacheTok)}`)) : null,
              h('span', null, h('i', { className: `${prefix}-mix-dot is-out` }), bi(`输出 ${fmtTelemetryTokens(outTok)}`, `Out ${fmtTelemetryTokens(outTok)}`)))
            : null,
          chiefCalls > 0
            ? h('span', { className: `${prefix}-billing-total` },
              bi(`参谋 ${chiefCalls} 次`, `Chief ×${chiefCalls}`))
            : null))
    : h('span', { className: `${prefix}-billing-title` }, bi('本次会话用量 · 暂无用量', 'Session usage · No token data')),

  h(ModelPrices, { key: vm.sid + '/' + vm.modelRef, vm, prefix }),

  // 1. Segmented context bar + compaction watermark
  h('div', { className: `${prefix}-ctx` },
    h('div', { className: `${prefix}-ctx-top` },
      h('span', { className: `${prefix}-ctx-val` },
        vm.afterCompaction && !vm.usedTokens ? bi('压缩后待更新', 'Updating context') : vm.contextWindow > 0
          ? (vm.afterCompaction ? bi('压缩后约 ', 'Est. ') : '') + `${fmtTelemetryTokens(vm.usedTokens)} / ${fmtTelemetryTokens(vm.contextWindow)} (${Math.round(vm.pct)}%)`
          : bi('暂无上下文数据', 'Context window pending')),
      h('span', { className: `${prefix}-ctx-rem`, 'data-exceeded': vm.watermark.exceeded ? '1' : '0' }, remainingText)),
    h('div', { className: `${prefix}-ctx-track`, role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(vm.pct) },
      vm.sysPct > 0 ? h('span', { className: `${prefix}-seg-sys`, style: { width: `${vm.sysPct.toFixed(2)}%` }, title: bi(`系统提示 ${fmtTelemetryTokens(vm.systemTokens)}`, `System ${fmtTelemetryTokens(vm.systemTokens)}`) }) : null,
      vm.toolsPct > 0 ? h('span', { className: `${prefix}-seg-tools`, style: { width: `${vm.toolsPct.toFixed(2)}%` }, title: bi(`工具定义 ${fmtTelemetryTokens(vm.toolsTokens)}`, `Tools ${fmtTelemetryTokens(vm.toolsTokens)}`) }) : null,
      vm.msgPct > 0 ? h('span', { className: `${prefix}-seg-msg`, style: { width: `${vm.msgPct.toFixed(2)}%` }, title: bi(`对话历史 ${fmtTelemetryTokens(vm.messageTokens)}`, `Messages ${fmtTelemetryTokens(vm.messageTokens)}`) }) : null,
      vm.otherPct > 0.2 ? h('span', { className: `${prefix}-seg-other`, style: { width: `${vm.otherPct.toFixed(2)}%` }, title: bi('其他上下文开销', 'Other context overhead') }) : null,
      wmPctClamped > 0
        ? h('span', {
            className: `${prefix}-watermark`,
            'data-telemetry-watermark': vm.watermark.policy,
            style: { left: `${wmPctClamped}%` },
            title: bi(`自动压缩阈值 ${vm.watermark.label}`, `Compression threshold ${vm.watermark.label}`),
          })
        : null),
    h('div', { className: `${prefix}-ctx-legend` },
      h('span', null, h('i', { className: `${prefix}-dot is-sys` }), bi(`系统 ${fmtTelemetryTokens(vm.systemTokens)}`, `Sys ${fmtTelemetryTokens(vm.systemTokens)}`)),
      h('span', null, h('i', { className: `${prefix}-dot is-tools` }), bi(`工具 ${fmtTelemetryTokens(vm.toolsTokens)}`, `Tools ${fmtTelemetryTokens(vm.toolsTokens)}`)),
      h('span', null, h('i', { className: `${prefix}-dot is-msg` }), bi(`对话 ${fmtTelemetryTokens(vm.messageTokens)}`, `Msgs ${fmtTelemetryTokens(vm.messageTokens)}`)),
      vm.otherPct > 0.2 ? h('span', null, h('i', { className: `${prefix}-dot is-other` }), bi(`其他 ${fmtTelemetryTokens(otherTokens)}`, `Other ${fmtTelemetryTokens(otherTokens)}`)) : null)),

  h('div', { className: `${prefix}-controls`, 'data-telemetry-controls': '1' },
    h('div', { className: `${prefix}-ctrl-row` },
      h('button', {
        type: 'button',
        className: `${prefix}-btn is-primary`,
        'data-tel-action': 'rescue-compact',
        title: bi('先把要点存入档案柜，再压缩主对话历史。', 'Save key points before compacting the main chat.'),
        disabled: !vm.sid || Boolean(busyOp),
        onClick: handleRescueCompact,
      }, h(Icon, { name: 'layers', size: 12 }), busyOp === 'rescue' ? bi('压缩中…', 'Compacting…') : bi('保存并压缩', 'Save and compact')),
      h('button', {
        type: 'button',
        className: `${prefix}-btn`,
        'data-tel-action': 'cold-compact',
        title: bi('仅在对话空闲且缓存过期时压缩，不会预约执行。', 'Compact now only if idle and the cache has expired.'),
        disabled: !vm.sid || Boolean(busyOp),
        onClick: handleColdCompact,
      }, h(Icon, { name: 'clock', size: 12 }), busyOp === 'cold' ? bi('检查中…', 'Checking…') : bi('空闲时压缩', 'Compact if idle')),
      h('button', {
        type: 'button',
        className: `${prefix}-btn`,
        'data-tel-action': 'lead-drawer',
        onClick: handleLeadDrawer,
      }, h(Icon, { name: 'eye', size: 12 }), bi('查看主对话', 'Main chat')),
      h('button', {
        type: 'button',
        className: `${prefix}-btn` + (vm.leadRunning ? ' is-warn' : ''),
        'data-tel-action': 'pause-resume',
        disabled: !vm.sid || Boolean(busyOp),
        onClick: handlePauseOrResume,
      },
        h(Icon, { name: vm.leadRunning ? 'stop' : (vm.isStopped ? 'play' : 'stop'), size: 12 }),
        vm.leadRunning
          ? (endsManaged ? bi('停止生成并结束托管', 'Stop and exit managed mode') : bi('停止生成', 'Stop generating'))
          : (vm.isStopped ? bi('继续执行', 'Resume') : bi('暂停执行', 'Pause execution')))),
    h('div', { className: `${prefix}-ctrl-row` },
      h('div', { className: `${prefix}-setting` },
        h('span', null, bi('自动压缩', 'Compression')),
        h('div', { className: `${prefix}-policy-seg`, role: 'group', 'aria-label': bi('压缩策略', 'Compaction policy') },
          [['smart', bi('自动判断', 'Auto')], ['threshold', bi('按阈值', 'Threshold')], ['off', bi('关闭', 'Off')]].map(([policy, label]) =>
            h('button', {
              key: policy, type: 'button',
              'data-tel-policy': policy,
              'aria-pressed': vm.compactPolicy === policy,
              'data-active': vm.compactPolicy === policy ? '1' : '0',
              disabled: !vm.sid || Boolean(busyOp),
              onClick: () => handlePolicy(policy),
            }, label)))),
      h('div', { className: `${prefix}-setting` },
        h('span', null, bi('思考强度', 'Reasoning')),
        h('div', { className: `${prefix}-effort-seg`, role: 'group', 'aria-label': bi('思考强度', 'Thinking effort') },
          EFFORT_PILLS.map(item => h('button', {
            key: item.key,
            type: 'button',
            'data-tel-effort': item.key,
            'aria-pressed': vm.reasoningEffort === item.key,
            'data-active': vm.reasoningEffort === item.key ? '1' : '0',
            disabled: !vm.sid || Boolean(busyOp),
            onClick: () => handleEffort(item.key),
          }, bi(item.zh, item.en)))))),
    modelOptions.length > 0
      ? h('div', { className: `${prefix}-ctrl-row` },
          h('label', { className: `${prefix}-model-label` },
            h(Icon, { name: 'sliders', size: 11 }),
            bi('主对话模型', 'Lead model')),
          h('select', {
            className: `${prefix}-model-select`,
            'data-tel-model-select': '1',
            'aria-label': bi('切换主对话模型', 'Switch lead model'),
            value: vm.modelRef,
            title: vm.modelRef,
            disabled: !vm.sid || Boolean(busyOp),
            onChange: handleModelChange,
          }, !vm.modelRef && h('option', { value: '', disabled: true }, bi('选择模型', 'Select model')), modelOptions.map(opt => h('option', { key: opt.ref, value: opt.ref }, duplicateLabels.has(opt.label) ? opt.ref : opt.label))))
      : null),

  (vm.live || vm.activeTps != null || vm.activeTtftMs != null || vm.cache.hitRate != null) && h('div', { className: `${prefix}-kpis` },
    h('div', { className: `${prefix}-kpi` },
      h('span', { className: `${prefix}-kpi-k` }, bi('速度 (tok/s)', 'Speed (tok/s)')),
      h('strong', { className: `${prefix}-kpi-v` }, fmtTelemetryTps(vm.activeTps, vm.activeTpsEstimated)),
      average && vm.avg5.tps > 0 && h('small', null, average + fmtTelemetryTps(vm.avg5.tps, vm.activeTpsEstimated))),
    h('div', { className: `${prefix}-kpi` },
      h('span', { className: `${prefix}-kpi-k` }, bi('首字延迟', 'TTFT')),
      h('strong', { className: `${prefix}-kpi-v` }, fmtTelemetryMs(vm.activeTtftMs)),
      vm.live?.waitingFirstToken ? h('small', null, bi('等待首字', 'Waiting'))
        : average && vm.avg5.ttftMs != null && h('small', null, average + fmtTelemetryMs(vm.avg5.ttftMs))),
    h('div', { className: `${prefix}-kpi` },
      h('span', { className: `${prefix}-kpi-k` }, vm.live ? bi('上轮缓存命中', 'Prev. cache hit') : bi('缓存命中率', 'Cache hit rate')),
      h('strong', { className: `${prefix}-kpi-v` }, vm.cache.hitRate !== null ? `${vm.cache.hitRate}%` : '—'),
      h('small', null, `${cacheStateLabel}${vm.cache.cacheReadTokens > 0 ? ` · ${fmtTelemetryTokens(vm.cache.cacheReadTokens)}` : ''}`))),

  vm.history.length >= 2 && h('div', { className: `${prefix}-spark-box` },
    h('div', { className: `${prefix}-spark-head` },
      h('span', null, bi(`最近 ${vm.history.length} 轮`, `Last ${vm.history.length} turns`)),
      h('div', { className: `${prefix}-seg-tabs`, role: 'group', 'aria-label': bi('趋势指标', 'Chart metric') },
        h('button', {
          type: 'button',
          'aria-pressed': chartMetric === 'tps',
          'data-active': chartMetric === 'tps' ? '1' : '0',
          onClick: () => setChartMetric('tps'),
        }, bi('速度', 'Speed')),
        h('button', {
          type: 'button',
          'aria-pressed': chartMetric === 'ttft',
          'data-active': chartMetric === 'ttft' ? '1' : '0',
          onClick: () => setChartMetric('ttft'),
        }, bi('首字延迟', 'Latency')))),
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
          bi('暂无足够数据绘制趋势。', 'Not enough samples for this metric.'))),

  !onOpenLeadDrawer && leadDrawerOpen ? renderInlineLeadLive(view) : null)
}
