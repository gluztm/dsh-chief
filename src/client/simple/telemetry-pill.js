// @ts-check
/**
 * src/client/simple/telemetry-pill.js — Compact Simple-Mode Telemetry Pill & expandable cockpit card.
 * Uses only theme tokens via C4_STYLE_TELEMETRY; zero animation-frame loops, zero frosted blur.
 */
import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { Icon } from '../components/common.js'
import {
  TelemetryCockpit,
  deriveTelemetryViewModel,
  fmtTelemetryMs,
  fmtTelemetryTps,
} from '../components/TelemetryCockpit.js'

/**
 * Compact inline telemetry capsule for Simple Mode active views (never placed inside 358px header).
 * @param {{
 *   view: any,
 *   onOpenLeadDrawer?: (() => void) | null,
 *   onStopActive?: (() => void) | null,
 *   onResumeStopped?: (() => void) | null,
 * }} props
 */
export function C4TelemetryPill({ view, onOpenLeadDrawer = null, onStopActive = null, onResumeStopped = null }) {
  const [expanded, setExpanded] = React.useState(false)
  const vm = deriveTelemetryViewModel(view)
  if (!vm.sid) return null

  const pctText = vm.contextWindow > 0 ? `${Math.round(vm.pct)}%` : '—'
  const tpsText = vm.activeTps ? `${fmtTelemetryTps(vm.activeTps, vm.activeTpsEstimated)} t/s` : bi('待测速', 'TPS —')
  const ttftText = vm.activeTtftMs !== null ? fmtTelemetryMs(vm.activeTtftMs) : 'TTFT —'

  return h('div', { className: 'c4-tel-wrap', 'data-c4-telemetry': '1', 'data-open': expanded ? '1' : '0' },
    h('button', {
      type: 'button',
      className: 'c4-tel-pill',
      'data-tone': vm.tone,
      'aria-expanded': expanded,
      onClick: () => setExpanded(v => !v),
    },
      h('span', { className: 'c4-tel-mini-bar', 'aria-hidden': 'true' },
        vm.sysPct > 0 ? h('i', { className: 'is-sys', style: { width: `${vm.sysPct.toFixed(1)}%` } }) : null,
        vm.toolsPct > 0 ? h('i', { className: 'is-tools', style: { width: `${vm.toolsPct.toFixed(1)}%` } }) : null,
        vm.msgPct > 0 ? h('i', { className: 'is-msg', style: { width: `${vm.msgPct.toFixed(1)}%` } }) : null),
      h('span', { className: 'c4-tel-pill-num' }, pctText),
      h('span', { className: 'c4-tel-pill-sep', 'aria-hidden': 'true' }, '·'),
      h('span', { className: 'c4-tel-pill-num' }, tpsText),
      h('span', { className: 'c4-tel-pill-sep', 'aria-hidden': 'true' }, '·'),
      h('span', { className: 'c4-tel-pill-num' }, ttftText),
      h('span', { className: 'c4-tel-pill-caret', 'aria-hidden': 'true' },
        h(Icon, { name: 'chevron', size: 11 }))),
    expanded
      ? h(TelemetryCockpit, {
          view,
          variant: 'simple',
          open: true,
          onClose: () => setExpanded(false),
          onOpenLeadDrawer,
          onStopActive,
          onResumeStopped,
        })
      : null)
}
