/**
 * src/client/v3/blocker-bar.js — 双端统一极简阻塞队列条 (`HostBlockerDock` & `ChiefBlockerBar`)
 *
 * 职责：
 *   1. 纯函数 `buildUnifiedBlockerQueue(view, board)` 按高危/审批/升权/目标验收/卡住任务/一般建议聚合排队；
 *   2. `HostBlockerDock` 挂载于宿主 `conversation.input.dock`（普通/禁用/子代理会话严格返回 null）；
 *   3. `ChiefBlockerBar` 挂载于参谋长工作台内部（替换分散横幅并在折叠底栏上方保持轻提醒）。
 */

import { React, h } from '../react-runtime.js'
import { CHIEF_PERMISSION_LABELS, COMPACT_MODES_META, UI_SKIN_OPTIONS } from '../constants.js'
import { bi } from '../i18n.js'
import {
  store,
  patch,
  useStoreSelector,
  isSubagentSessionId,
  focusObjectiveInPyramid,
  quoteTaskForSteer,
  ensureChiefVisibleForAction,
  runtimeRefs,
} from '../store.js'
import { clampTitle, shortAgentName } from '../utils.js'
import { runColdCompactApi, cuiFormatColdCompactFeedback, updateSecConfig } from '../api.js'
import { expandLightThemeSelectors, ensureHeadStyleTag, isHostLightTheme } from '../styles/theme.js'
import { deriveCustomSkinTokens, normalizeCustomSkinConfig } from '../custom-theme.js'
import { cuiThemeFromSkin, cuiGetThemeSpec } from './themes.js'
import { Icon } from '../components/common.js'

const CUI_BLOCKER_DOCK_STYLE_ID = 'dsh-chief-blocker-dock-style'
const CUI_COLD_TTL_PRESETS = [15, 30, 60, 120, 240]

export function cuiFormatIdleDuration(idleMin) {
  const m = Math.max(0, Math.round(Number(idleMin) || 0))
  if (m < 60) return bi(`${m} 分钟`, `${m}m`)
  if (m < 1440) {
    const hours = Math.floor(m / 60)
    const remMin = m % 60
    return remMin > 0 ? bi(`${hours} 小时 ${remMin} 分`, `${hours}h ${remMin}m`) : bi(`${hours} 小时`, `${hours}h`)
  }
  const days = Math.floor(m / 1440)
  const remHours = Math.floor((m % 1440) / 60)
  return remHours > 0 ? bi(`${days} 天 ${remHours} 小时`, `${days}d ${remHours}h`) : bi(`${days} 天`, `${days}d`)
}

export function cuiResolveHostDockThemeVars(view) {
  const v = view && typeof view === 'object' ? view : {}
  const uiSkin = String(v.uiSkin || 'glass').trim().toLowerCase()
  const hostGlass = Boolean(v.hostGlass)
  const light = isHostLightTheme()
  const v3Theme = cuiThemeFromSkin(uiSkin)
  const spec = cuiGetThemeSpec(v3Theme)

  let bg = ''
  let well = ''
  let border = ''
  let borderStrong = ''
  let text = ''
  let muted = ''
  let accent = ''
  let accentSoft = ''
  let accentBorder = ''
  let amber = ''
  let amberSoft = ''
  let red = ''
  let redSoft = ''
  let green = ''
  let bevel = 'none'
  let shadow = ''
  let cardRadius = spec.cardRadius || '12px'
  let btnRadius = spec.btnRadius || '8px'
  const fontSans = spec.fontSans || 'inherit'

  if (uiSkin === 'custom' || uiSkin === 'tide') {
    const tideSeed = uiSkin === 'tide'
      ? (UI_SKIN_OPTIONS.find(x => x && x.key === 'tide')?.diySeed || null)
      : null
    const derived = deriveCustomSkinTokens(normalizeCustomSkinConfig(tideSeed || v.customSkin || {}))
    const palette = light ? derived.light : derived.dark
    bg = palette['--dnb-card'] || palette['--cui-custom-panel-bg'] || (light ? '#f6f8fc' : '#1b1f2c')
    well = palette['--dnb-surface-sub'] || (light ? '#edf1f7' : '#141722')
    border = palette['--dnb-border'] || (light ? 'rgba(15,23,42,0.16)' : 'rgba(255,255,255,0.16)')
    borderStrong = palette['--dnb-border-strong'] || (light ? 'rgba(15,23,42,0.28)' : 'rgba(255,255,255,0.28)')
    text = palette['--dnb-text'] || (light ? '#182030' : '#f1f5f9')
    muted = palette['--dnb-text-2'] || (light ? '#526074' : '#cbd5e1')
    accent = palette['--dnb-accent'] || (light ? '#2563eb' : '#8b7cf6')
    accentSoft = palette['--dnb-accent-soft'] || 'rgba(139, 124, 246, 0.16)'
    accentBorder = palette['--dnb-accent-border'] || 'rgba(139, 124, 246, 0.42)'
    amber = palette['--dnb-amber'] || (light ? '#b45309' : '#f0b868')
    amberSoft = palette['--dnb-amber-soft'] || 'rgba(245, 158, 11, 0.14)'
    red = palette['--dnb-coral'] || (light ? '#dc2626' : '#f28b88')
    redSoft = palette['--dnb-coral-soft'] || 'rgba(239, 68, 68, 0.14)'
    green = palette['--dnb-sage'] || (light ? '#16a34a' : '#5cc9a7')
    shadow = light ? '0 10px 26px rgba(15, 23, 42, 0.10)' : '0 14px 32px rgba(0, 0, 0, 0.42)'
    if (derived.radii) {
      cardRadius = derived.radii.card || cardRadius
      btnRadius = derived.radii.pill === '999px' ? '9px' : (derived.radii.pill || btnRadius)
    }
  } else {
    const pal = light ? spec.light : spec.dark
    bg = pal.card || pal.panel
    well = pal.well || pal.cardHover || bg
    border = pal.border
    borderStrong = pal.borderStrong || pal.border
    text = pal.text
    muted = pal.muted
    accent = pal.accent
    accentSoft = pal.accentSoft
    accentBorder = pal.accentBorder
    amber = pal.amber
    amberSoft = pal.amberSoft
    red = pal.red
    redSoft = pal.redSoft
    green = pal.green
    bevel = pal.bevel || 'none'
    shadow = light ? '0 10px 26px rgba(15, 23, 42, 0.08)' : '0 12px 30px rgba(0, 0, 0, 0.42)'
  }

  const glassSurface = hostGlass
    ? `color-mix(in srgb, ${bg} ${light ? '84%' : '76%'}, transparent)`
    : bg

  return {
    v3Theme,
    hostGlass,
    light,
    styleVars: {
      '--cui-dk-bg': glassSurface,
      '--cui-dk-popover-bg': bg,
      '--cui-dk-well': well,
      '--cui-dk-border': borderStrong || border,
      '--cui-dk-border-soft': border,
      '--cui-dk-text': text,
      '--cui-dk-muted': muted,
      '--cui-dk-accent': accent,
      '--cui-dk-accent-soft': accentSoft,
      '--cui-dk-accent-border': accentBorder,
      '--cui-dk-amber': amber,
      '--cui-dk-amber-soft': amberSoft,
      '--cui-dk-red': red,
      '--cui-dk-red-soft': redSoft,
      '--cui-dk-green': green,
      '--cui-dk-bevel': bevel,
      '--cui-dk-shadow': shadow,
      '--cui-dk-radius': cardRadius,
      '--cui-dk-btn-radius': btnRadius,
      '--cui-dk-font': fontSans,
    },
  }
}

const CUI_BLOCKER_DOCK_CSS = `
.cui-host-blocker-dock {
  position: relative;
  z-index: 2;
  box-sizing: border-box;
  width: calc(100% - var(--dsh-composer-side-clearance, 16px) * 2 - var(--dsh-composer-dock-inset, 12px) * 2);
  max-width: calc(var(--dsh-composer-card-max-width, 760px) - var(--dsh-composer-dock-inset, 12px) * 2);
  margin: 0 auto calc(0px - var(--dsh-composer-stack-gap, 4px));
  padding: 6px 11px 8px;
  border-radius: var(--dsw-radius-lg, 14px) var(--dsw-radius-lg, 14px) 0 0;
  border: 0.5px solid var(--dsw-alias-border-l2, var(--cui-dk-border-soft, rgba(148, 163, 184, 0.24)));
  border-bottom: none;
  background: var(--dsw-specific-menu, var(--cui-dk-bg, rgba(28, 32, 42, 0.92)));
  color: var(--dsw-alias-label-primary, var(--cui-dk-text, #e2e8f0));
  font-family: var(--cui-dk-font, inherit);
  font-size: 12px;
  line-height: 1.4;
  display: flex;
  flex-direction: column;
  gap: 6px;
  transition: border-color 0.18s ease, background 0.18s ease;
}
.cui-host-blocker-dock[data-compact-dock="1"] {
  width: fit-content;
  max-width: min(calc(100% - var(--dsh-composer-side-clearance, 16px) * 2 - var(--dsh-composer-dock-inset, 12px) * 2), calc(var(--dsh-composer-card-max-width, 760px) - var(--dsh-composer-dock-inset, 12px) * 2));
  padding: 5px 10px 7px;
}
.cui-host-blocker-dock[data-cui-dock-theme="prism"]::before {
  content: '';
  position: absolute;
  left: 14px;
  right: 14px;
  top: 0;
  height: 1.5px;
  border-radius: 999px;
  background: linear-gradient(90deg, #4285F4, #EA4335, #FBBC05, #34A853);
  opacity: 0.68;
  pointer-events: none;
}
.cui-host-blocker-dock[data-severity="critical"] {
  border-color: var(--cui-dk-red, rgba(239, 68, 68, 0.48));
  background: color-mix(in srgb, var(--cui-dk-red, #ef4444) 8%, var(--dsw-specific-menu, var(--cui-dk-bg, #1c202a)));
}
.cui-host-blocker-dock[data-severity="warn"] {
  border-color: var(--cui-dk-amber, rgba(245, 158, 11, 0.44));
  background: color-mix(in srgb, var(--cui-dk-amber, #f59e0b) 7%, var(--dsw-specific-menu, var(--cui-dk-bg, #1c202a)));
}
.cui-host-blocker-dock[data-severity="accent"] {
  border-color: var(--cui-dk-accent-border, rgba(56, 189, 248, 0.38));
}
.cui-host-blocker-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 22px;
}
.cui-host-blocker-main {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  flex: 1;
}
.cui-host-blocker-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
  background: var(--cui-dk-accent, #56B4D3);
}
.cui-host-blocker-dot[data-severity="critical"] {
  background: var(--cui-dk-red, #ef4444);
  box-shadow: 0 0 0 2px rgba(239, 68, 68, 0.22);
}
.cui-host-blocker-dot[data-severity="warn"] {
  background: var(--cui-dk-amber, #f59e0b);
  box-shadow: 0 0 0 2px rgba(245, 158, 11, 0.20);
}
.cui-host-blocker-dot[data-severity="accent"] {
  background: var(--cui-dk-accent, #56B4D3);
}
.cui-host-blocker-badge {
  font-size: 11px;
  font-weight: 600;
  padding: 1px 7px;
  border-radius: 999px;
  flex-shrink: 0;
  color: var(--cui-dk-accent, #60a5fa);
  border: 0.5px solid var(--cui-dk-accent-border, rgba(148, 163, 184, 0.30));
  background: var(--cui-dk-accent-soft, rgba(148, 163, 184, 0.12));
}
.cui-host-blocker-badge[data-severity="critical"] {
  color: var(--cui-dk-red, #f87171);
  border-color: var(--cui-dk-red, rgba(239, 68, 68, 0.36));
  background: var(--cui-dk-red-soft, rgba(239, 68, 68, 0.12));
}
.cui-host-blocker-badge[data-severity="warn"] {
  color: var(--cui-dk-amber, #fbbf24);
  border-color: var(--cui-dk-amber, rgba(245, 158, 11, 0.36));
  background: var(--cui-dk-amber-soft, rgba(245, 158, 11, 0.12));
}
.cui-dock-cold-trigger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  font-weight: 550;
  color: var(--dsw-alias-label-primary, var(--cui-dk-text, inherit));
  min-width: 0;
  white-space: nowrap;
}
.cui-dock-cold-sub {
  font-size: 11.5px;
  font-weight: 450;
  color: var(--dsw-alias-label-secondary, var(--cui-dk-muted, #94a3b8));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cui-host-blocker-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
  color: var(--dsw-alias-label-primary, var(--cui-dk-text, inherit));
}
.cui-host-blocker-actions {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.cui-host-blocker-btn {
  appearance: none;
  border: 0.5px solid var(--dsw-alias-border-l2, var(--cui-dk-border-soft, rgba(148, 163, 184, 0.28)));
  background: var(--dsw-alias-fill-primary, var(--cui-dk-well, rgba(148, 163, 184, 0.10)));
  color: var(--dsw-alias-label-primary, var(--cui-dk-text, inherit));
  border-radius: var(--cui-dk-btn-radius, 7px);
  height: 22px;
  padding: 0 8px;
  font-size: 11px;
  font-weight: 550;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
  transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
}
.cui-host-blocker-btn:hover:not(:disabled) {
  border-color: var(--cui-dk-accent-border, rgba(96, 165, 250, 0.52));
  background: var(--cui-dk-accent-soft, rgba(96, 165, 250, 0.14));
}
.cui-host-blocker-btn[data-active="1"] {
  border-color: var(--cui-dk-accent, #60a5fa);
  background: var(--cui-dk-accent-soft, rgba(96, 165, 250, 0.16));
  color: var(--cui-dk-accent, #60a5fa);
}
.cui-host-blocker-btn[data-tone="primary"] {
  background: var(--cui-dk-accent-soft, rgba(56, 189, 248, 0.18));
  border-color: var(--cui-dk-accent-border, rgba(56, 189, 248, 0.45));
  color: var(--cui-dk-accent, #7dd3fc);
}
.cui-host-blocker-dock[data-severity="critical"] .cui-host-blocker-btn[data-tone="primary"] {
  background: var(--cui-dk-red-soft, rgba(239, 68, 68, 0.18));
  border-color: var(--cui-dk-red, rgba(239, 68, 68, 0.48));
  color: var(--cui-dk-red, #fca5a5);
}
.cui-host-blocker-dock[data-severity="warn"] .cui-host-blocker-btn[data-tone="primary"] {
  background: var(--cui-dk-amber-soft, rgba(245, 158, 11, 0.18));
  border-color: var(--cui-dk-amber, rgba(245, 158, 11, 0.46));
  color: var(--cui-dk-amber, #fcd34d);
}
.cui-host-blocker-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-top: 5px;
  border-top: 0.5px dashed var(--dsw-alias-border-l2, var(--cui-dk-border-soft, rgba(148, 163, 184, 0.22)));
}
.cui-host-blocker-feedback {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 8px;
  border-radius: 8px;
  font-size: 11px;
  background: var(--dsw-alias-fill-primary, var(--cui-dk-well, rgba(148, 163, 184, 0.08)));
  border: 0.5px solid var(--dsw-alias-border-l1, var(--cui-dk-border-soft, rgba(148, 163, 184, 0.18)));
  color: var(--dsw-alias-label-primary, var(--cui-dk-text, inherit));
}
.cui-host-blocker-feedback[data-tone="warn"] {
  color: var(--cui-dk-amber, #fbbf24);
  background: var(--cui-dk-amber-soft, rgba(245, 158, 11, 0.10));
}
.cui-host-blocker-feedback[data-tone="err"] {
  color: var(--cui-dk-red, #f87171);
  background: var(--cui-dk-red-soft, rgba(239, 68, 68, 0.10));
}
.cui-dock-tip-pop {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  width: min(360px, calc(100vw - 44px));
  bottom: calc(100% + 8px);
  z-index: 60;
  padding: 10px 12px;
  border-radius: var(--dsw-radius-lg, var(--cui-dk-radius, 12px));
  border: 0.5px solid var(--dsw-alias-border-l2, var(--cui-dk-accent-border, rgba(148, 163, 184, 0.34)));
  background: var(--dsw-specific-menu, var(--cui-dk-popover-bg, #1c202a));
  color: var(--dsw-alias-label-primary, var(--cui-dk-text, #f1f5f9));
  box-shadow: var(--cui-dk-shadow, 0 12px 28px rgba(0, 0, 0, 0.42));
  pointer-events: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 11.5px;
  line-height: 1.5;
}
.cui-dock-tip-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.cui-dock-tip-title {
  font-weight: 650;
  font-size: 12px;
  color: var(--cui-dk-accent, #60a5fa);
}
.cui-dock-tip-meta {
  font-size: 10.5px;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--cui-dk-accent-soft, rgba(96, 165, 250, 0.14));
  color: var(--dsw-alias-label-secondary, var(--cui-dk-muted, #94a3b8));
}
.cui-dock-tip-sec {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.cui-dock-tip-kicker {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary, var(--cui-dk-text, #e2e8f0));
  opacity: 0.88;
}
.cui-dock-tip-desc {
  color: var(--dsw-alias-label-secondary, var(--cui-dk-muted, #cbd5e1));
}
.cui-dock-cold-cfg {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 8px 10px;
  border-radius: calc(var(--dsw-radius-lg, 12px) - 3px);
  background: var(--dsw-alias-fill-primary, var(--cui-dk-well, rgba(148, 163, 184, 0.08)));
  border: 0.5px solid var(--dsw-alias-border-l1, var(--cui-dk-border-soft, rgba(148, 163, 184, 0.20)));
  font-size: 11.5px;
}
.cui-dock-cold-cfg-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.cui-dock-cold-pills {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}
.cui-dock-cold-input {
  width: 56px;
  height: 22px;
  padding: 0 6px;
  border-radius: var(--cui-dk-btn-radius, 7px);
  border: 0.5px solid var(--dsw-alias-border-l2, var(--cui-dk-border, rgba(148, 163, 184, 0.30)));
  background: var(--dsw-specific-menu, var(--cui-dk-bg, transparent));
  color: var(--dsw-alias-label-primary, var(--cui-dk-text, inherit));
  font-size: 11.5px;
  box-sizing: border-box;
}
.cui-dock-cold-perm-note {
  font-size: 11px;
  line-height: 1.45;
  padding: 5px 8px;
  border-radius: 7px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  background: var(--cui-dk-amber-soft, rgba(245, 158, 11, 0.12));
  color: var(--cui-dk-amber, #f59e0b);
}
.cui-dock-cold-perm-note[data-ready="1"] {
  background: var(--cui-dk-accent-soft, rgba(56, 189, 248, 0.12));
  color: var(--cui-dk-green, #34d399);
}
`

export function ensureBlockerDockStyle() {
  ensureHeadStyleTag(
    CUI_BLOCKER_DOCK_STYLE_ID,
    'data-cui-dock',
    '1',
    expandLightThemeSelectors(CUI_BLOCKER_DOCK_CSS),
  )
}

export function isTrulyBlockedTask(task, allTasks = []) {
  if (!task || task.status !== 'blocked') return false
  if (String(task.blockedReason || '').trim()) return true
  const deps = Array.isArray(task.blockedBy) ? task.blockedBy.filter(Boolean) : []
  if (!deps.length) return true
  const list = Array.isArray(allTasks) ? allTasks : []
  const byId = new Map()
  for (const item of list) {
    if (item && item.id) byId.set(item.id, item)
  }
  const unresolved = deps.map(id => byId.get(id)).filter(d => d && d.status !== 'done')
  if (!unresolved.length) return true
  if (unresolved.some(d => d.status === 'todo' || d.status === 'doing')) return false
  const hasRootBlocker = list.some(t => {
    if (!t || t.status !== 'blocked') return false
    if (String(t.blockedReason || '').trim()) return true
    const tDeps = Array.isArray(t.blockedBy) ? t.blockedBy.filter(Boolean) : []
    if (!tDeps.length) return true
    return tDeps.every(id => {
      const dep = byId.get(id)
      return !dep || dep.status === 'done'
    })
  })
  if (hasRootBlocker) return false
  const hasActiveTask = list.some(t => t && (t.status === 'todo' || t.status === 'doing'))
  if (hasActiveTask) return false
  const firstBlocked = list.find(t => t && t.status === 'blocked')
  return Boolean(firstBlocked && firstBlocked === task)
}

/**
 * Pure selector building the unified prioritized blocker queue for both host dock and Chief panel.
 */
export function buildUnifiedBlockerQueue(view, board) {
  const v = view && typeof view === 'object' ? view : {}
  const meta = v.chiefMeta && typeof v.chiefMeta === 'object' ? v.chiefMeta : {}
  if (!v.sessionId || meta.sessionEnabled === false) return []

  const b = board && typeof board === 'object'
    ? board
    : (v.board && typeof v.board === 'object' ? v.board : {})
  const guard = meta.runtimeGuard && typeof meta.runtimeGuard === 'object' ? meta.runtimeGuard : {}
  const items = []

  if (guard.circuitBroken === true) {
    items.push({
      id: 'circuit-broken',
      kind: 'circuit_broken',
      severity: 'critical',
      badge: bi('已停机', 'Halted'),
      title: clampTitle(guard.circuitReason || bi('连续异常触发保护，已暂停自动推进', 'Auto-run halted after repeated errors'), 46),
      detail: String(guard.circuitReason || ''),
      actionLabel: bi('打开控制', 'Controls'),
    })
  }

  const pendingApprovals = (Array.isArray(meta.pendingApprovals) ? meta.pendingApprovals : [])
    .filter(item => item && item.status === 'pending')
  if (pendingApprovals.length > 0) {
    const first = pendingApprovals[0]
    items.push({
      id: `approval:${first.id || pendingApprovals.length}`,
      kind: 'approval',
      severity: 'critical',
      badge: pendingApprovals.length > 1
        ? bi(`待确认 ×${pendingApprovals.length}`, `Approve ×${pendingApprovals.length}`)
        : bi('待你确认', 'Approval'),
      title: clampTitle(first.operationLabel || first.summary || bi('敏感操作等待你的确认', 'Sensitive operation needs approval'), 44),
      detail: pendingApprovals.length > 1
        ? bi(`还有 ${pendingApprovals.length} 项等你拍板`, `${pendingApprovals.length} pending approvals`)
        : '',
      actionLabel: bi('立即确认', 'Review'),
      approval: first,
      approvalCount: pendingApprovals.length,
    })
  }

  const pendingElevation = meta.pendingElevation && meta.pendingElevation.status === 'pending'
    ? meta.pendingElevation
    : null
  if (pendingElevation) {
    const fromLabel = CHIEF_PERMISSION_LABELS[pendingElevation.fromMode] || pendingElevation.fromMode || 'L0'
    const toLabel = CHIEF_PERMISSION_LABELS[pendingElevation.targetMode] || pendingElevation.targetMode || 'L2'
    items.push({
      id: `elevation:${pendingElevation.id || 'pending'}`,
      kind: 'elevation',
      severity: 'accent',
      badge: bi('申请升权', 'Elevate'),
      title: `${fromLabel} → ${toLabel}`,
      detail: pendingElevation.reason ? clampTitle(pendingElevation.reason, 48) : '',
      actionLabel: bi('去确认', 'Review'),
      elevation: pendingElevation,
    })
  }

  const rawSugs = (v.secView && Array.isArray(v.secView.suggestions))
    ? v.secView.suggestions.filter(s => s && s.status === 'pending')
    : []
  const urgentSugs = rawSugs.filter(s =>
    s.kind === 'goal_approval' || s.kind === 'wall_removal' || s.kind === 'support_request',
  )
  const pendingGoalApproval = b && b.goalApproval && b.goalApproval.status === 'pending'
    ? b.goalApproval
    : null
  if (pendingGoalApproval || urgentSugs.length > 0) {
    const firstUrgent = urgentSugs[0] || null
    const badge = (pendingGoalApproval || (firstUrgent && firstUrgent.kind === 'goal_approval'))
      ? bi('目标验收', 'Sign-off')
      : (firstUrgent && firstUrgent.kind === 'wall_removal' ? bi('规矩变更', 'Wall Req') : bi('请求协助', 'Support'))
    const title = pendingGoalApproval
      ? clampTitle(pendingGoalApproval.summary || b.objective || bi('当前总目标待你拍板验收', 'Goal completion awaiting sign-off'), 44)
      : clampTitle((firstUrgent && firstUrgent.title) || bi('关键建议待你拍板', 'High-priority suggestion awaiting decision'), 44)
    items.push({
      id: `goal:${(firstUrgent && firstUrgent.id) || (pendingGoalApproval && pendingGoalApproval.requestedAt) || 'pending'}`,
      kind: 'goal_approval',
      severity: 'warn',
      badge,
      title,
      detail: urgentSugs.length > 1 ? bi(`共 ${urgentSugs.length} 项重点决策`, `${urgentSugs.length} key items`) : '',
      actionLabel: bi('去拍板', 'Decide'),
      suggestion: firstUrgent,
      goalApproval: pendingGoalApproval,
      urgentCount: urgentSugs.length,
    })
  }

  const allTasks = Array.isArray(b.tasks) ? b.tasks : []
  const blockedTasks = allTasks.filter(t => isTrulyBlockedTask(t, allTasks))
  if (blockedTasks.length > 0) {
    const firstTask = blockedTasks[0]
    const agent = String(firstTask.subagent || firstTask.owner || '').trim().replace(/^@+/, '')
    items.push({
      id: `blocked:${firstTask.id || blockedTasks.length}`,
      kind: 'blocked_task',
      severity: 'warn',
      badge: blockedTasks.length > 1
        ? bi(`卡住 ×${blockedTasks.length}`, `Blocked ×${blockedTasks.length}`)
        : bi('任务卡住', 'Blocked'),
      title: clampTitle(firstTask.title || firstTask.id || bi('任务遇到阻塞', 'Task blocked'), 38)
        + (agent ? ` · @${shortAgentName(agent, true)}` : ''),
      detail: firstTask.note ? clampTitle(firstTask.note, 48) : '',
      actionLabel: bi('定位任务', 'Locate'),
      task: firstTask,
      blockedCount: blockedTasks.length,
    })
  }

  const otherSugs = rawSugs.filter(s =>
    s.kind !== 'goal_approval' && s.kind !== 'wall_removal' && s.kind !== 'support_request',
  )
  const remainingSugCount = rawSugs.length > 0
    ? otherSugs.length
    : (pendingGoalApproval ? 0 : Math.max(0, Number(meta.pendingSuggestions) || 0))
  if (remainingSugCount > 0) {
    const firstOther = otherSugs[0] || null
    items.push({
      id: `suggestion:${remainingSugCount}:${(firstOther && firstOther.id) || 'queue'}`,
      kind: 'suggestion',
      severity: 'info',
      badge: bi(`待采纳 ×${remainingSugCount}`, `Tips ×${remainingSugCount}`),
      title: firstOther
        ? clampTitle(firstOther.title || bi('有待确认建议', 'Pending suggestion'), 42)
        : bi(`有 ${remainingSugCount} 条助手建议待查看`, `${remainingSugCount} pending Chief suggestion(s)`),
      detail: '',
      actionLabel: bi('查看建议', 'View'),
      suggestionCount: remainingSugCount,
    })
  }

  const coldResume = meta.coldResume && typeof meta.coldResume === 'object' ? meta.coldResume : null
  const chiefMutedNow = Boolean(meta.stopped || meta.paceMode === 'stopped')
  if (coldResume && coldResume.eligible && !chiefMutedNow) {
    const idleLabel = cuiFormatIdleDuration(coldResume.idleMin || 0)
    const tokK = Math.max(1, Math.round((Number(coldResume.totalTokens) || 0) / 1000))
    const ttlM = Number(coldResume.ttlMin) || 60
    const coldAutoReady = Boolean(coldResume.autoSilent && (meta.permissionMode === 'chief'))
    items.push({
      id: `cold_resume:${coldResume.idleMin || 0}:${coldResume.totalTokens || 0}`,
      kind: 'cold_resume',
      severity: 'info',
      badge: bi('🧊 闲置冷对话', '🧊 Cold Chat'),
      title: bi(
        `闲置 ${idleLabel} · 约 ${tokK}K`,
        `Idle ${idleLabel} · ~${tokK}K`,
      ),
      detail: bi(
        `闲置 ≥${ttlM}m，对话变冷后再继续，会把全部上下文重读一遍；点此剪旧输出、归档冷子代理再压缩。${coldAutoReady ? '已开 L3 自动。' : '平时隐形，仅作提醒。'}`,
        `Idle >=${ttlM}m (cold cache). Resuming re-reads all context; click to prune, archive idle subagents & compact. ${coldAutoReady ? 'L3 auto ON.' : 'Reminder only.'}`,
      ),
      actionLabel: bi('立即压缩', 'Compact'),
      coldResume,
    })
  }

  return items
}

function cuiBlockerScrollTop() {
  try {
    const root = runtimeRefs.panelEl
    if (!root || typeof root.querySelector !== 'function') return
    const scroller = root.querySelector('.cui-main') || root.querySelector('.dnb-body')
    if (scroller && typeof scroller.scrollTo === 'function') {
      scroller.scrollTo({ top: 0, behavior: 'smooth' })
    }
  } catch {}
}

async function cuiBlockerRunColdResume({ fromHostDock = false, onBusy, onFeedback } = {}) {
  if (fromHostDock) ensureChiefVisibleForAction()
  if (onBusy) onBusy(true)
  try {
    const res = await runColdCompactApi({ sessionId: store.sessionId || '', force: false, trigger: 'blocker_bar' })
    const fb = cuiFormatColdCompactFeedback(res)
    patch({ notice: fb.text })
    if (onFeedback) onFeedback(fb)
  } finally {
    if (onBusy) onBusy(false)
  }
}

function cuiBlockerRunPrimary(item, opts = {}) {
  if (!item) return
  if (item.kind === 'cold_resume') {
    void cuiBlockerRunColdResume(opts)
    return
  }
  if (opts.fromHostDock) {
    ensureChiefVisibleForAction()
  }
  if (item.kind === 'circuit_broken') {
    patch({ settingsOpen: false, tab: 'chief', tacticalMenuOpen: true })
    return
  }
  if (item.kind === 'approval') {
    const first = item.approval
    const nextDismissed = { ...(store.dismissedApprovalIds || {}) }
    if (first && first.id) delete nextDismissed[first.id]
    patch({
      settingsOpen: false,
      dismissedApprovalIds: nextDismissed,
      openApprovalModalId: (first && first.id) || '',
    })
    return
  }
  if (item.kind === 'elevation') {
    const elev = item.elevation
    const nextDismissed = { ...(store.dismissedElevationIds || {}) }
    if (elev && elev.id) delete nextDismissed[elev.id]
    patch({
      settingsOpen: false,
      dismissedElevationIds: nextDismissed,
      elevationAgreed: false,
      elevationChosenMode: (elev && elev.targetMode) || 'strategist',
    })
    return
  }
  if (item.kind === 'goal_approval') {
    if (item.goalApproval && !item.suggestion) {
      patch({ settingsOpen: false, tab: 'tasks' })
    } else {
      patch({ settingsOpen: false })
      cuiBlockerScrollTop()
    }
    return
  }
  if (item.kind === 'blocked_task') {
    if (item.task && item.task.id) {
      focusObjectiveInPyramid(item.task.id, { openInspector: true })
    } else {
      patch({ settingsOpen: false, tab: 'tasks' })
    }
    return
  }
  if (item.kind === 'suggestion') {
    patch({ settingsOpen: false })
    cuiBlockerScrollTop()
    return
  }
}

function cuiBlockerRunQuote(item, opts = {}) {
  if (!item || !item.task) return
  if (opts.fromHostDock) {
    ensureChiefVisibleForAction()
  }
  quoteTaskForSteer(item.task, {
    targetLead: !item.task.subagent && !item.task.owner,
  })
}

/**
 * Host composer dock (`conversation.input.dock`) — zero intrusion when muted/idle/subagent.
 */
export function HostBlockerDock(props) {
  const view = useStoreSelector(s => ({
    sessionId: s.sessionId,
    board: s.board,
    chiefMeta: s.chiefMeta,
    blockerDockDismissKey: s.blockerDockDismissKey,
    dismissedApprovalIds: s.dismissedApprovalIds,
    dismissedElevationIds: s.dismissedElevationIds,
    openApprovalModalId: s.openApprovalModalId,
    uiSkin: s.uiSkin,
    hostGlass: s.hostGlass,
    customSkin: s.customSkin,
  }))
  const [expanded, setExpanded] = React.useState(false)
  const [coldBusy, setColdBusy] = React.useState(false)
  const [coldCfgOpen, setColdCfgOpen] = React.useState(false)
  const [dockTip, setDockTip] = React.useState(null)
  const [ttlDraft, setTtlDraft] = React.useState('')
  const [dockFeedback, setDockFeedback] = React.useState(null)
  const feedbackTimerRef = React.useRef(null)

  React.useEffect(() => {
    ensureBlockerDockStyle()
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current)
    }
  }, [])

  const showDockFeedback = fb => {
    if (!fb || !fb.text) return
    setDockFeedback(fb)
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current)
    feedbackTimerRef.current = setTimeout(() => setDockFeedback(null), 5000)
  }

  if (props && props.session && props.session.subagent) return null

  const propSid = String(
    (props && props.session && (props.session.sessionId || props.session.id))
    || (props && props.sessionId)
    || '',
  ).trim()
  const effectiveSid = propSid || String(view.sessionId || '').trim()
  if (!effectiveSid || isSubagentSessionId(effectiveSid)) return null
  if (propSid && view.sessionId && propSid !== view.sessionId) return null

  const meta = view.chiefMeta && typeof view.chiefMeta === 'object' ? view.chiefMeta : {}
  const tm = meta.tacticalModes && typeof meta.tacticalModes === 'object' ? meta.tacticalModes : {}
  const permMode = String(meta.permissionMode || 'advisor')
  const permLabel = CHIEF_PERMISSION_LABELS[permMode] || CHIEF_PERMISSION_LABELS.advisor
  const isChiefTier = permMode === 'chief'
  const ttlMin = Math.min(720, Math.max(5, Math.round(Number(tm.coldCacheTtlMin) || 60)))
  const minTokK = Math.max(5, Math.round((Number(tm.coldResumeMinTokens) || 60000) / 1000))
  const coldEnabled = tm.coldResumeEnabled !== false
  const coldAutoEnabled = Boolean(tm.coldResumeAutoSilent)
  const dockTheme = cuiResolveHostDockThemeVars(view)
  const coldMeta = COMPACT_MODES_META.cold

  const queue = buildUnifiedBlockerQueue(
    { ...view, sessionId: effectiveSid },
    view.board,
  ).filter(it => it.kind !== 'approval' && it.kind !== 'elevation')
  const onlyLowInfo = queue.length === 1 && queue[0].severity === 'info'
  const dismissKey = onlyLowInfo ? queue[0].id : ''
  const queueHidden = !queue.length || (onlyLowInfo && view.blockerDockDismissKey && view.blockerDockDismissKey === dismissKey)
  if (queueHidden && !dockFeedback) return null

  const saveColdTtl = rawMin => {
    const cleanMin = Math.min(720, Math.max(5, Math.round(Number(rawMin) || 60)))
    setTtlDraft(String(cleanMin))
    void updateSecConfig({ tacticalModes: { coldCacheTtlMin: cleanMin } })
    showDockFeedback({
      tone: 'ok',
      text: isChiefTier && coldAutoEnabled
        ? bi(`⏱ 已设 ${cleanMin}m 自动压缩（L3 生效）`, `⏱ Auto-compact set to ${cleanMin}m (L3 active)`)
        : bi(`⏱ 已设 ${cleanMin}m 冷对话阈值（${permLabel} 仅建议）`, `⏱ Cold TTL set to ${cleanMin}m (${permLabel}: suggest only)`),
    })
  }

  if (queueHidden && dockFeedback) {
    return h(
      'div',
      {
        className: 'cui-host-blocker-dock',
        'data-cui-host-blocker-dock': '1',
        'data-cui-dock-theme': dockTheme.v3Theme,
        'data-severity': dockFeedback.tone === 'err' ? 'critical' : (dockFeedback.tone === 'warn' ? 'warn' : 'accent'),
        style: dockTheme.styleVars,
      },
      h(
        'div',
        { className: 'cui-host-blocker-feedback', 'data-tone': dockFeedback.tone || 'ok' },
        h('span', { style: { minWidth: 0, wordBreak: 'break-word' } }, dockFeedback.text),
        h('button', {
          type: 'button',
          className: 'cui-host-blocker-btn',
          onClick: () => setDockFeedback(null),
        }, '×'),
      ),
    )
  }

  const head = queue[0]
  const rest = queue.slice(1)
  const isColdHead = head.kind === 'cold_resume'
  const isCompactDock = Boolean(onlyLowInfo && !coldCfgOpen && !dockFeedback)
  const buildColdHoverInfo = () => ({
    title: bi(coldMeta.tipTitleZh, coldMeta.tipTitleEn),
    meta: isChiefTier && coldAutoEnabled
      ? bi(`✅ L3 自动压缩 · ≥${ttlMin}分`, `✅ L3 Auto · >=${ttlMin}m`)
      : bi(`🔒 ${permLabel} · 仅建议`, `🔒 ${permLabel} · Suggest Only`),
    why: bi(coldMeta.tipWhyZh, coldMeta.tipWhyEn),
    how: bi(coldMeta.tipHowZh, coldMeta.tipHowEn),
  })

  return h(
    'div',
    {
      className: 'cui-host-blocker-dock',
      'data-cui-host-blocker-dock': '1',
      'data-cui-dock-theme': dockTheme.v3Theme,
      'data-compact-dock': isCompactDock ? '1' : '0',
      'data-severity': head.severity,
      role: 'region',
      'aria-label': bi('参谋阻塞队列', 'Chief Blocker Queue'),
      style: dockTheme.styleVars,
      onMouseLeave: () => setDockTip(null),
    },
    dockTip
      ? h(
          'div',
          { className: 'cui-dock-tip-pop', 'data-cui-dock-tip-pop': '1' },
          h(
            'div',
            { className: 'cui-dock-tip-head' },
            h('span', { className: 'cui-dock-tip-title' }, dockTip.title),
            dockTip.meta ? h('span', { className: 'cui-dock-tip-meta' }, dockTip.meta) : null,
          ),
          dockTip.why
            ? h(
                React.Fragment,
                null,
                h('div', { className: 'cui-dock-tip-desc', style: { color: 'var(--dsw-alias-label-primary, var(--cui-dk-text))' } }, dockTip.why),
                dockTip.how ? h('div', { className: 'cui-dock-tip-desc' }, dockTip.how) : null,
              )
            : h('div', { className: 'cui-dock-tip-desc' }, dockTip.desc),
        )
      : null,
    h(
      'div',
      { className: 'cui-host-blocker-row' },
      isColdHead
        ? h(
            'div',
            {
              className: 'cui-host-blocker-main',
              onMouseEnter: () => setDockTip(buildColdHoverInfo()),
            },
            h('span', { className: 'cui-dock-cold-trigger' }, head.badge),
            h('span', { className: 'cui-dock-cold-sub' }, `· ${head.title}`),
          )
        : h(
            'div',
            { className: 'cui-host-blocker-main' },
            h('span', { className: 'cui-host-blocker-dot', 'data-severity': head.severity, 'aria-hidden': true }),
            h('span', { className: 'cui-host-blocker-badge', 'data-severity': head.severity }, head.badge),
            h('span', { className: 'cui-host-blocker-title' }, head.title),
          ),
      h(
        'div',
        { className: 'cui-host-blocker-actions' },
        head.kind === 'blocked_task' && head.task
          ? h('button', {
              type: 'button',
              className: 'cui-host-blocker-btn',
              onClick: () => cuiBlockerRunQuote(head, { fromHostDock: true }),
            }, h(Icon, { name: 'reply', size: 10.5 }), bi('引用纠偏', 'Quote'))
          : null,
        isColdHead
          ? h('button', {
              type: 'button',
              className: 'cui-host-blocker-btn',
              'data-cui-dock-cold-cfg-btn': '1',
              'data-active': coldCfgOpen ? '1' : '0',
              onMouseEnter: () => setDockTip({
                title: bi('⏱ 冷对话时长', '⏱ Cold Cache TTL'),
                meta: isChiefTier && coldAutoEnabled
                  ? bi(`L3 自动 · ≥${ttlMin}m`, `L3 Auto · ${ttlMin}m`)
                  : bi(`${permLabel} · 仅建议`, `${permLabel} · Suggest`),
                desc: bi('设置闲置多久触发提醒。仅 L3+在设置中开自动压缩才会静默执行，平时仅作提醒。', 'Set idle TTL. Auto-compact runs in L3 Chief only if enabled in Settings; otherwise reminder only.'),
              }),
              onClick: () => {
                if (!coldCfgOpen) setTtlDraft(String(ttlMin))
                setColdCfgOpen(v => !v)
              },
            }, bi(`⏱ ${ttlMin}分`, `⏱ ${ttlMin}m`))
          : null,
        h('button', {
          type: 'button',
          className: 'cui-host-blocker-btn',
          'data-tone': 'primary',
          disabled: head.kind === 'cold_resume' && coldBusy,
          onMouseEnter: isColdHead ? () => setDockTip(buildColdHoverInfo()) : undefined,
          onClick: () => cuiBlockerRunPrimary(head, {
            fromHostDock: true,
            onBusy: setColdBusy,
            onFeedback: showDockFeedback,
          }),
        }, head.kind === 'cold_resume' && coldBusy ? bi('压缩中…', 'Compacting…') : head.actionLabel),
        rest.length > 0
          ? h('button', {
              type: 'button',
              className: 'cui-host-blocker-btn',
              onClick: () => setExpanded(v => !v),
            }, expanded ? bi('收起', 'Hide') : `+${rest.length}`)
          : null,
        onlyLowInfo
          ? h('button', {
              type: 'button',
              className: 'cui-host-blocker-btn',
              onMouseEnter: () => setDockTip({
                title: bi('暂隐提醒', 'Dismiss'),
                meta: '',
                desc: bi('仅收起当前提醒，可在设置页关闭隔夜冷对话提醒。', 'Hides this pill; toggle the reminder anytime in Settings.'),
              }),
              onClick: () => patch({ blockerDockDismissKey: dismissKey }),
            }, '×')
          : null,
      ),
    ),
    isColdHead && coldCfgOpen
      ? h(
          'div',
          { className: 'cui-dock-cold-cfg', 'data-cui-dock-cold-config': '1' },
          h(
            'div',
            { className: 'cui-dock-cold-cfg-row' },
            h('span', { style: { fontWeight: 600 } }, bi('冷缓存时长', 'Cold TTL')),
            h(
              'div',
              { className: 'cui-dock-cold-pills' },
              CUI_COLD_TTL_PRESETS.map(mins =>
                h('button', {
                  key: mins,
                  type: 'button',
                  className: 'cui-host-blocker-btn',
                  'data-active': ttlMin === mins ? '1' : '0',
                  onClick: () => saveColdTtl(mins),
                }, mins >= 60 ? `${mins / 60}h` : `${mins}m`),
              ),
              h('input', {
                type: 'number',
                min: 5,
                max: 720,
                className: 'cui-dock-cold-input',
                value: ttlDraft !== '' ? ttlDraft : String(ttlMin),
                onChange: e => setTtlDraft(e.target.value),
                onKeyDown: e => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    saveColdTtl(e.currentTarget.value)
                  }
                },
                onBlur: e => {
                  const v = Number(e.currentTarget.value)
                  if (Number.isFinite(v) && v !== ttlMin) saveColdTtl(v)
                },
              }),
              h('span', { style: { color: 'var(--cui-dk-muted)', fontSize: 10.5 } }, bi('分', 'm')),
            ),
          ),
          h(
            'div',
            { className: 'cui-dock-cold-cfg-row' },
            h('span', null, bi('到点自动压缩（仅 L3 生效）', 'Auto-compact on idle (L3 only)')),
            h('button', {
              type: 'button',
              className: 'cui-host-blocker-btn',
              'data-cui-dock-cold-auto-toggle': '1',
              'data-active': coldAutoEnabled ? '1' : '0',
              disabled: !coldEnabled,
              onClick: () => {
                const nextAuto = !coldAutoEnabled
                void updateSecConfig({ tacticalModes: { coldResumeAutoSilent: nextAuto } })
                showDockFeedback({
                  tone: isChiefTier ? 'ok' : 'warn',
                  text: nextAuto
                    ? (isChiefTier
                        ? bi(`✅ 已开 L3 自动压缩（≥${ttlMin}m · ≥${minTokK}K）`, `✅ L3 auto-compact ON (>=${ttlMin}m & >=${minTokK}K)`)
                        : bi(`🔒 已选自动压缩，当前 ${permLabel} 仅建议（切 L3 生效）`, `🔒 Preference saved; active only in L3 Chief`))
                    : bi('已切为仅提醒建议', 'Switched to suggest only'),
                })
              },
            }, coldAutoEnabled ? bi('⚡ 到点自动压缩', 'Auto ON') : bi('💬 仅提醒建议', 'Suggest Only')),
          ),
          h(
            'div',
            { className: 'cui-dock-cold-perm-note', 'data-ready': isChiefTier && coldAutoEnabled ? '1' : '0' },
            h('span', null,
              isChiefTier
                ? (coldAutoEnabled
                    ? bi(`✅ ${permLabel} + 自动压缩生效中（≥${ttlMin}m · ≥${minTokK}K）`, `✅ Ready (${permLabel} + Auto ON): >=${ttlMin}m`)
                    : bi(`${permLabel} 当前仅提醒，点上方可切自动压缩`, `${permLabel}: switch to Auto ON above to enable`))
                : bi(`🔒 当前 ${permLabel} 仅提醒建议；需 L3 自主 + 自动压缩才会自己动`, `🔒 ${permLabel} suggests only. Requires L3 Chief + Auto ON.`)),
            !isChiefTier
              ? h('button', {
                  type: 'button',
                  className: 'cui-host-blocker-btn',
                  onClick: () => {
                    ensureChiefVisibleForAction()
                    patch({ secPermMenuOpen: true })
                  },
                }, bi('切权限', 'Tier'))
              : null,
          ),
        )
      : null,
    dockFeedback && dockFeedback.text
      ? h(
          'div',
          { className: 'cui-host-blocker-feedback', 'data-tone': dockFeedback.tone || 'ok' },
          h('span', { style: { minWidth: 0, wordBreak: 'break-word' } }, dockFeedback.text),
          dockFeedback.canForce
            ? h('button', {
                type: 'button',
                className: 'cui-host-blocker-btn',
                'data-tone': 'primary',
                disabled: coldBusy,
                onClick: () => {
                  setColdBusy(true)
                  void runColdCompactApi({ sessionId: effectiveSid, force: true, trigger: 'blocker_dock_force' })
                    .then(res => showDockFeedback(cuiFormatColdCompactFeedback(res)))
                    .finally(() => setColdBusy(false))
                },
              }, bi('仍要强压', 'Force'))
            : null,
          h('button', {
            type: 'button',
            className: 'cui-host-blocker-btn',
            onClick: () => setDockFeedback(null),
          }, '×'),
        )
      : null,
    expanded && rest.length > 0
      ? h(
          'div',
          { className: 'cui-host-blocker-list' },
          rest.map(item =>
            h(
              'div',
              { key: item.id, className: 'cui-host-blocker-row' },
              h(
                'div',
                { className: 'cui-host-blocker-main' },
                h('span', { className: 'cui-host-blocker-dot', 'data-severity': item.severity, 'aria-hidden': true }),
                h('span', { className: 'cui-host-blocker-badge', 'data-severity': item.severity }, item.badge),
                h('span', { className: 'cui-host-blocker-title', title: item.detail || item.title }, item.title),
              ),
              h(
                'div',
                { className: 'cui-host-blocker-actions' },
                item.kind === 'blocked_task' && item.task
                  ? h('button', {
                      type: 'button',
                      className: 'cui-host-blocker-btn',
                      onClick: () => cuiBlockerRunQuote(item, { fromHostDock: true }),
                    }, h(Icon, { name: 'reply', size: 10.5 }), bi('纠偏', 'Steer'))
                  : null,
                h('button', {
                  type: 'button',
                  className: 'cui-host-blocker-btn',
                  disabled: item.kind === 'cold_resume' && coldBusy,
                  onClick: () => cuiBlockerRunPrimary(item, {
                    fromHostDock: true,
                    onBusy: setColdBusy,
                    onFeedback: showDockFeedback,
                  }),
                }, item.kind === 'cold_resume' && coldBusy ? bi('压缩中…', 'Compacting…') : item.actionLabel),
              ),
            ),
          ),
        )
      : null,
  )
}

/**
 * In-panel unified blocker bar (used inside ChiefComposerBar and above collapsed footer).
 */
export function ChiefBlockerBar({ view, board, compact = false }) {
  const [expanded, setExpanded] = React.useState(false)
  const [coldBusy, setColdBusy] = React.useState(false)
  const rawQueue = buildUnifiedBlockerQueue(view, board)
  const dismissedAprMap = (view && view.dismissedApprovalIds) || {}
  const dismissedElevMap = (view && view.dismissedElevationIds) || {}
  const isModalCurrentlyOpen = it => {
    if (!it) return false
    if (it.kind === 'approval') {
      const id = it.approval && it.approval.id
      return Boolean(id && ((view && view.openApprovalModalId === id) || !dismissedAprMap[id]))
    }
    if (it.kind === 'elevation') {
      const id = it.elevation && it.elevation.id
      return Boolean(id && !dismissedElevMap[id])
    }
    return false
  }
  const items = (compact
    ? rawQueue.filter(it => it.severity !== 'info')
    : rawQueue.filter(it => it.kind !== 'suggestion' && (it.kind !== 'goal_approval' || Boolean(it.goalApproval && !it.suggestion)))
  ).filter(it => !isModalCurrentlyOpen(it))
  if (!items.length) return null

  const head = items[0]
  const rest = items.slice(1)
  const triggerItem = item => {
    if (!item || (item.kind === 'cold_resume' && coldBusy)) return
    cuiBlockerRunPrimary(item, { onBusy: setColdBusy })
  }

  return h(
    'div',
    {
      className: 'cui-blocker-bar',
      'data-cui-blocker-bar': compact ? 'compact' : 'full',
      'data-severity': head.severity,
    },
    h(
      'div',
      { className: 'cui-blocker-row' },
      h(
        'div',
        {
          className: 'cui-blocker-main',
          style: { cursor: head.kind === 'cold_resume' && coldBusy ? 'wait' : 'pointer' },
          onClick: () => triggerItem(head),
        },
        h('span', { className: 'cui-blocker-dot', 'data-severity': head.severity, 'aria-hidden': true }),
        h('span', { className: 'cui-blocker-badge', 'data-severity': head.severity }, head.badge),
        h('span', {
          className: 'cui-blocker-title',
          ...(head.kind === 'cold_resume'
            ? {
                'data-cui-tip-title': bi(COMPACT_MODES_META.cold.tipTitleZh, COMPACT_MODES_META.cold.tipTitleEn),
                'data-cui-tip-meta': bi(COMPACT_MODES_META.cold.tipMetaZh, COMPACT_MODES_META.cold.tipMetaEn),
                'data-cui-tip': head.detail || bi(COMPACT_MODES_META.cold.tipZh, COMPACT_MODES_META.cold.tipEn),
              }
            : { title: head.detail || head.title }),
        }, head.title),
      ),
      h(
        'div',
        { className: 'cui-blocker-actions' },
        head.kind === 'blocked_task' && head.task
          ? h('button', {
              type: 'button',
              className: 'dnb-mini-btn',
              title: bi('引用此卡住任务到输入框纠偏', 'Quote blocked task to steer'),
              onClick: () => cuiBlockerRunQuote(head),
            }, h(Icon, { name: 'reply', size: 10.5 }), bi('纠偏', 'Quote'))
          : null,
        h('button', {
          type: 'button',
          className: 'dnb-mini-btn',
          'data-tone': head.severity === 'critical' ? 'danger' : 'accent',
          disabled: head.kind === 'cold_resume' && coldBusy,
          onClick: () => triggerItem(head),
        }, head.kind === 'cold_resume' && coldBusy ? bi('压缩中…', 'Compacting…') : head.actionLabel),
        rest.length > 0
          ? h('button', {
              type: 'button',
              className: 'dnb-mini-btn',
              title: expanded ? bi('收起队列', 'Collapse queue') : bi(`展开其余 ${rest.length} 项`, `Show ${rest.length} more`),
              onClick: () => setExpanded(v => !v),
            }, expanded ? '▾' : `+${rest.length}`)
          : null,
      ),
    ),
    expanded && rest.length > 0
      ? h(
          'div',
          { className: 'cui-blocker-list' },
          rest.map(item =>
            h(
              'div',
              { key: item.id, className: 'cui-blocker-row' },
              h(
                'div',
                {
                  className: 'cui-blocker-main',
                  style: { cursor: item.kind === 'cold_resume' && coldBusy ? 'wait' : 'pointer' },
                  onClick: () => triggerItem(item),
                },
                h('span', { className: 'cui-blocker-dot', 'data-severity': item.severity, 'aria-hidden': true }),
                h('span', { className: 'cui-blocker-badge', 'data-severity': item.severity }, item.badge),
                h('span', { className: 'cui-blocker-title', title: item.detail || item.title }, item.title),
              ),
              h(
                'div',
                { className: 'cui-blocker-actions' },
                item.kind === 'blocked_task' && item.task
                  ? h('button', {
                      type: 'button',
                      className: 'dnb-mini-btn',
                      onClick: () => cuiBlockerRunQuote(item),
                    }, h(Icon, { name: 'reply', size: 10.5 }), bi('纠偏', 'Quote'))
                  : null,
                h('button', {
                  type: 'button',
                  className: 'dnb-mini-btn',
                  disabled: item.kind === 'cold_resume' && coldBusy,
                  onClick: () => triggerItem(item),
                }, item.kind === 'cold_resume' && coldBusy ? bi('压缩中…', 'Compacting…') : item.actionLabel),
              ),
            ),
          ),
        )
      : null,
  )
}
