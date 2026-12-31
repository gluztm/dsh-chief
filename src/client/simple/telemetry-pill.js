// @ts-check
/**
 * src/client/simple/telemetry-pill.js — Fused single-row micro-gauge strip & collapsible cockpit.
 * Uses only theme tokens via C4_STYLE_TELEMETRY; zero animation-frame loops, zero frosted blur.
 */
import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import {
  TelemetryCockpit,
  deriveTelemetryViewModel,
  fmtTelemetryCost,
  fmtTelemetryMs,
  fmtTelemetryTps,
  fmtTelemetryTokens,
} from '../components/TelemetryCockpit.js'

const TEL_RING_R = 6.2
const TEL_RING_C = Number((2 * Math.PI * TEL_RING_R).toFixed(2))

function TelSpeedIcon() {
  return h('svg', {
    className: 'c4-tel-ico',
    width: 13,
    height: 13,
    viewBox: '0 0 16 16',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.4,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
  },
  h('path', { d: 'M3 11.5a5.5 5.5 0 1 1 10 0' }),
  h('path', { d: 'M8 9.2l2.6-2.9' }))
}

function TelCacheIcon() {
  return h('svg', {
    className: 'c4-tel-ico',
    width: 13,
    height: 13,
    viewBox: '0 0 16 16',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.4,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
  },
  h('ellipse', { cx: 8, cy: 4.2, rx: 4.8, ry: 1.9 }),
  h('path', { d: 'M3.2 4.2v3.6c0 1.05 2.15 1.9 4.8 1.9s4.8-.85 4.8-1.9V4.2' }),
  h('path', { d: 'M3.2 7.8v3.6c0 1.05 2.15 1.9 4.8 1.9s4.8-.85 4.8-1.9V7.8' }))
}

function TelChevronIcon() {
  return h('svg', {
    className: 'c4-tel-chevron',
    width: 12,
    height: 12,
    viewBox: '0 0 16 16',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
  },
  h('path', { d: 'M4 6.2L8 10.2L12 6.2' }))
}

function TelContextRing({ pct, tone }) {
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0))
  const filled = Number(((clamped / 100) * TEL_RING_C).toFixed(2))
  return h('svg', {
    className: 'c4-tel-ring-svg',
    width: 16,
    height: 16,
    viewBox: '0 0 16 16',
    'data-tone': tone,
    'aria-hidden': 'true',
  },
  h('circle', { className: 'c4-tel-ring-bg', cx: 8, cy: 8, r: TEL_RING_R }),
  clamped > 0
    ? h('circle', {
        className: 'c4-tel-ring-fg',
        cx: 8,
        cy: 8,
        r: TEL_RING_R,
        strokeDasharray: `${filled} ${TEL_RING_C}`,
      })
    : null)
}

function buildGlobalTokenSummary(vm) {
  const parts = []
  const totals = vm.totals || {}
  const inTok = Math.max(0, Number(totals.inputTokens) || 0)
  const cacheTok = Math.max(0, Number(totals.cacheReadTokens) || 0)
  const outTok = Math.max(0, Number(totals.outputTokens) || 0)

  if (inTok > 0 || cacheTok > 0 || outTok > 0) {
    parts.push(bi(`输入 ${fmtTelemetryTokens(inTok)}`, `In ${fmtTelemetryTokens(inTok)}`))
    if (cacheTok > 0) parts.push(bi(`缓存 ${fmtTelemetryTokens(cacheTok)}`, `Cache ${fmtTelemetryTokens(cacheTok)}`))
    parts.push(bi(`输出 ${fmtTelemetryTokens(outTok)}`, `Out ${fmtTelemetryTokens(outTok)}`))
  } else if (totals.totalTokens > 0) {
    parts.push(bi(`总计 ${fmtTelemetryTokens(totals.totalTokens)}`, `Total ${fmtTelemetryTokens(totals.totalTokens)}`))
  }
  return parts
}

/**
 * Fused single-row telemetry micro-gauge strip for Simple Mode.
 * Lives cleanly inside the Progress stage card separated only by a hairline divider.
 * Clicking anywhere on the row expands the full TelemetryCockpit in-place below.
 * @param {{
 *   view: any,
 *   isPage?: boolean,
 *   onOpenInspector?: ((kind: string) => void) | null,
 *   onOpenLeadDrawer?: (() => void) | null,
 *   onStopActive?: (() => void) | null,
 *   onResumeStopped?: (() => void) | null,
 * }} props
 */
export function C4TelemetryPill({
  view,
  isPage = false,
  onOpenInspector = null,
  onOpenLeadDrawer = null,
  onStopActive = null,
  onResumeStopped = null,
}) {
  const [expanded, setExpanded] = React.useState(false)
  const toggleRef = React.useRef(null)
  const closePanel = () => {
    setExpanded(false)
    toggleRef.current?.focus()
  }
  const vm = deriveTelemetryViewModel(view)

  if (!vm.sid) return null

  const pendingContext = vm.afterCompaction && !vm.usedTokens
  const pctNum = !pendingContext && vm.contextWindow > 0 ? Math.round(vm.pct) : null
  const pctText = pctNum !== null ? (vm.afterCompaction ? '≈' : '') + `${pctNum}%` : '—'
  const ctxBrief = !pendingContext && vm.contextWindow > 0
    ? `${fmtTelemetryTokens(vm.usedTokens)} / ${fmtTelemetryTokens(vm.contextWindow)}`
    : ''

  const wm = vm.watermark || {}
  const wmPct = wm.policy && wm.policy !== 'off' && Number(wm.thresholdPct) > 0
    ? Math.max(2, Math.min(98, Number(wm.thresholdPct)))
    : 0

  const tpsText = vm.activeTps
    ? `${fmtTelemetryTps(vm.activeTps, vm.activeTpsEstimated)} tok/s`
    : vm.live?.waitingFirstToken ? bi('等待首字', 'Waiting') : ''

  const hitVal = vm.cache && vm.cache.hitRate !== null
    ? vm.cache.hitRate
    : (vm.cache && vm.cache.cumulativeHitRate !== null ? vm.cache.cumulativeHitRate : null)
  const cacheText = hitVal !== null
    ? bi(`缓存 ${Math.round(hitVal)}%`, `Cache ${Math.round(hitVal)}%`)
    : bi('缓存 —', 'Cache —')
  const isWarmCache = Boolean(vm.cache && vm.cache.state === 'warm')

  const totals = vm.totals || {}
  const costCny = totals.costCny + totals.estimatedCny
  const planCostCny = Number(totals.planCostCny) || 0
  const hasCost = costCny > 0 || planCostCny > 0
  const costMain = costCny > 0
    ? (totals.estimatedCny ? '≈' : '') + '¥' + fmtTelemetryCost(costCny)
    : (planCostCny > 0 ? `Plan ¥${fmtTelemetryCost(planCostCny)}` : '')
  const costSub = (costCny > 0 && planCostCny > 0) ? `Plan ¥${fmtTelemetryCost(planCostCny)}` : ''

  const summaryParts = buildGlobalTokenSummary(vm)
  const summaryText = summaryParts.join(' · ')

  const tipParts = [expanded ? bi('收起用量与设置', 'Collapse usage and settings') : bi('查看用量与设置', 'Usage and settings')]
  if (vm.modelRef) tipParts.push(vm.modelRef)
  if (ctxBrief) tipParts.push(bi(`上下文 ${ctxBrief}`, `Context ${ctxBrief}`))
  if (costCny > 0) tipParts.push((totals.estimatedCny ? bi('预估 ', 'Est. ') : 'API ') + costMain)
  if (planCostCny > 0) tipParts.push(bi(`Plan 等值 ¥${fmtTelemetryCost(planCostCny)}`, `Plan eq ¥${fmtTelemetryCost(planCostCny)}`))
  if (vm.activeTtftMs !== null) tipParts.push(bi(`首字延迟 ${fmtTelemetryMs(vm.activeTtftMs)}`, `Latency ${fmtTelemetryMs(vm.activeTtftMs)}`))
  if (vm.afterCompaction) tipParts.push(bi('压缩后按分项估算，待下次请求校准', 'Post-compaction estimate pending next request'))
  else if (wm.policy && wm.policy !== 'off' && typeof wm.remainingTokens === 'number' && !wm.exceeded) {
    tipParts.push(bi(`距阈值 ${fmtTelemetryTokens(wm.remainingTokens)}`, `${fmtTelemetryTokens(wm.remainingTokens)} to mark`))
  }
  const tooltip = tipParts.join(' · ')

  const handleOpenDetails = () => {
    setExpanded(false)
    if (typeof onOpenInspector === 'function') onOpenInspector('lead')
    else if (typeof onOpenLeadDrawer === 'function') onOpenLeadDrawer()
  }

  return h('div', {
    className: 'c4-tel-wrap',
    'data-c4-telemetry': '1',
    'data-variant': isPage ? 'inline' : 'compact',
    'data-open': expanded ? '1' : '0',
    onKeyDown: event => {
      if (!expanded || event.key !== 'Escape' || event.defaultPrevented || event.target?.tagName === 'SELECT') return
      event.stopPropagation()
      closePanel()
    },
  },
  h('button', {
    type: 'button',
    className: 'c4-tel-bar',
    ref: toggleRef,
    'data-c4-tel-toggle': '1',
    'data-tone': vm.tone,
    'aria-expanded': expanded,
    'data-billed': hasCost ? '1' : '0',
    'aria-label': tooltip,
    title: tooltip,
    onClick: () => setExpanded(v => !v),
  },
    h('span', { className: 'c4-tel-group is-ctx' },
      h(TelContextRing, { pct: pctNum || 0, tone: vm.tone }),
      h('span', { className: 'c4-tel-pct' }, pctText),
      h('span', { className: 'c4-tel-mini-track', 'aria-hidden': 'true' },
        vm.sysPct > 0 ? h('span', { className: 'c4-tel-seg-sys', style: { width: `${vm.sysPct.toFixed(1)}%` } }) : null,
        vm.toolsPct > 0 ? h('span', { className: 'c4-tel-seg-tools', style: { width: `${vm.toolsPct.toFixed(1)}%` } }) : null,
        vm.msgPct > 0 ? h('span', { className: 'c4-tel-seg-msg', style: { width: `${vm.msgPct.toFixed(1)}%` } }) : null,
        vm.otherPct > 0.2 ? h('span', { className: 'c4-tel-seg-other', style: { width: `${vm.otherPct.toFixed(1)}%` } }) : null,
        wmPct > 0 ? h('span', { className: 'c4-tel-mini-wm', style: { left: `${wmPct}%` } }) : null),
      ctxBrief ? h('span', { className: 'c4-tel-ctx-brief' }, ctxBrief) : null),
    (tpsText || hitVal !== null) && h('span', { className: 'c4-tel-sep', 'aria-hidden': 'true' }),
    tpsText && h('span', { className: 'c4-tel-metric' },
      h(TelSpeedIcon, null),
      h('span', { className: 'c4-tel-val' }, tpsText)),
    hitVal !== null && h('span', { className: 'c4-tel-metric is-cache', title: vm.live ? bi('上轮缓存命中率', 'Previous turn cache hit rate') : undefined },
      h(TelCacheIcon, null),
      h('span', { className: 'c4-tel-val' }, cacheText),
      isWarmCache ? h('span', { className: 'c4-tel-warm-dot', 'aria-hidden': 'true' }) : null),
    hasCost
      ? h('span', { className: 'c4-tel-cost-chip', 'data-c4-tel-cost': '1' },
          h('strong', null, costMain),
          costSub ? h('span', { className: 'c4-tel-cost-sub' }, costSub) : null)
      : null,
    summaryText ? h('span', { className: 'c4-tel-summary' }, summaryText) : null,
    h('span', { className: 'c4-tel-caret' },
      h('span', { className: 'c4-tel-caret-text' }, expanded ? bi('收起', 'Hide') : (hasCost ? bi('费用与设置', 'Cost & settings') : bi('用量与设置', 'Usage & settings'))),
      h(TelChevronIcon, null))),
  expanded
    ? h(TelemetryCockpit, {
        view,
        variant: 'simple',
        open: true,
        onClose: closePanel,
        onOpenLeadDrawer: (onOpenInspector || onOpenLeadDrawer) ? handleOpenDetails : null,
        onStopActive,
        onResumeStopped,
      })
    : null)
}
