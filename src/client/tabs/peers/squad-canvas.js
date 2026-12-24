/**
 * src/client/tabs/peers/squad-canvas.js — VisionOS Liquid Glass squad capsule stage, optical filaments, Chief/Advisor dual hubs & subagent cards.
 * Extracted from src/client/tabs/peers.js.
 */
import { h } from '../../react-runtime.js'
import { bi } from '../../i18n.js'
import { patch, focusSecInput, openSubagentChat } from '../../store.js'
import { shortSession, shortModelName } from '../../utils.js'
import { restoreArchivedSubagentApi, loadArchiveDetail } from '../../api.js'
import { Icon } from '../../components/common.js'
import { HarnessLogoIcon, formatCompactTokens, formatCompactDuration, SUBAGENT_ACCENT_PALETTE } from './topology.js'

export function renderPeersSquadCanvas({ view, meta, data, refs, models, filters, actions }) {
  const { selfRootId, rawPeers, archivedSubagents, bubbleLocked, compactTeam, showMetrics, SUB_BATCH, squad, primaryBranch, peerBranches, hasRightAllies, isWorking, hotSubagentMap, linkLayout, harnessWing } = data
  const { stageRef, hubRef, advisorRef, leadRef, allyClusterRef } = refs
  const { catalog, chiefRawRef, chiefOff, chiefModelName, chiefEffortMeta, hasExplicitAdvisor, advisorOff, advisorModelName, advisorEffortMeta, advBusyNow, advisorHolds } = models
  const { metricsOpen, setMetricsOpen, dispatchTarget, subFilter, setSubFilter, subViewMode, setSubViewMode, subLimit, setSubLimit, showArchivedInGraph, setShowArchivedInGraph } = filters
  const { selectHarness, openRouterPeersInq, openAdvisorPeersInq, openModelSlot, performLeave, beginDragItem, endDragItem, setRetireBusyKey } = actions
  return           h(
            'div',
            {
              ref: stageRef,
              className: 'dnb-liquid-core-frame',
              'data-dual': hasRightAllies ? '1' : '0',
              'data-working': isWorking ? '1' : '0',
            },
            // Layer 1: Adaptive Optical Filament Connectors (idle = static, working = directional flow + light pulse)
            (linkLayout.w > 0 && linkLayout.h > 0 && linkLayout.links.length > 0)
              ? h(
                  'svg',
                  {
                    className: 'dnb-liquid-links-svg',
                    width: linkLayout.w,
                    height: linkLayout.h,
                    viewBox: `0 0 ${linkLayout.w} ${linkLayout.h}`,
                    'aria-hidden': 'true',
                  },
                  h(
                    'g',
                    { className: 'dnb-squad-links-paths' },
                    linkLayout.links.map((lk) => {
                      const isLinkActive = Boolean(lk.active)
                      return h(
                        'g',
                        {
                          key: 'p-' + lk.id,
                          className: 'dnb-squad-link-group',
                          'data-kind': lk.kind,
                          'data-active': isLinkActive ? '1' : '0',
                        },
                        isLinkActive
                          ? h('path', {
                              className: 'dnb-squad-link-glow',
                              d: lk.d,
                              fill: 'none',
                              stroke: lk.color,
                              strokeWidth: lk.kind === 'collab-sync' ? 4 : 4.4,
                              strokeLinecap: 'round',
                              opacity: 0.18,
                            })
                          : null,
                        h('path', {
                          className: isLinkActive ? 'dnb-squad-link-path dnb-squad-link-path-active' : 'dnb-squad-link-path',
                          'data-kind': lk.kind,
                          'data-active': isLinkActive ? '1' : '0',
                          d: lk.d,
                          fill: 'none',
                          stroke: lk.color,
                          strokeWidth: isLinkActive
                            ? (lk.kind === 'collab-sync' ? 1.55 : 1.75)
                            : (lk.kind === 'collab-sync' ? 1.25 : 1.35),
                          strokeDasharray: isLinkActive
                            ? '6 6'
                            : (lk.dashed ? '4 4' : undefined),
                          strokeLinecap: 'round',
                          opacity: isLinkActive
                            ? 0.88
                            : (lk.kind === 'collab-sync' ? 0.54 : 0.48),
                        }),
                        h('circle', { cx: lk.x1, cy: lk.y1, r: isLinkActive ? 2 : 1.6, fill: lk.color, opacity: isLinkActive ? 0.85 : 0.6 }),
                        h('circle', { cx: lk.x2, cy: lk.y2, r: isLinkActive ? 2.2 : 1.8, fill: lk.color, opacity: isLinkActive ? 0.9 : 0.65 }),
                        isLinkActive
                          ? h(
                              'circle',
                              {
                                r: lk.kind === 'collab-sync' ? 2.1 : 2.4,
                                fill: lk.color,
                                className: 'dnb-squad-link-pulse',
                              },
                              h('animateMotion', {
                                dur: lk.kind === 'collab-sync' ? '2.5s' : '2.1s',
                                repeatCount: 'indefinite',
                                path: lk.d,
                              }),
                              h('animate', {
                                attributeName: 'opacity',
                                values: '0;0.95;0.95;0',
                                keyTimes: '0;0.14;0.86;1',
                                dur: lk.kind === 'collab-sync' ? '2.5s' : '2.1s',
                                repeatCount: 'indefinite',
                              }),
                            )
                          : null,
                      )
                    }),
                  ),
                  h(
                    'g',
                    { className: 'dnb-squad-links-labels' },
                    linkLayout.links.map((lk) => {
                      if (!lk.label) return null
                      const isLinkActive = Boolean(lk.active)
                      const pillW = Math.max(30, Math.round(lk.label.split('').reduce((s, ch) => s + (/[\u4e00-\u9fa5]/.test(ch) ? 9.4 : 5.8), 11)))
                      return h(
                        'g',
                        {
                          key: 'l-' + lk.id,
                          className: 'dnb-squad-link-label',
                          'data-active': isLinkActive ? '1' : '0',
                          transform: `translate(${lk.mx.toFixed(1)}, ${lk.my.toFixed(1)})`,
                        },
                        h('rect', {
                          x: -(pillW / 2),
                          y: -7.5,
                          width: pillW,
                          height: 15,
                          rx: 7.5,
                          className: 'dnb-squad-link-pill-bg',
                          stroke: lk.color,
                          strokeOpacity: isLinkActive ? 0.78 : 0.44,
                          strokeWidth: isLinkActive ? 0.9 : 0.75,
                        }),
                        h(
                          'text',
                          {
                            x: 0,
                            y: 3.0,
                            textAnchor: 'middle',
                            className: 'dnb-squad-link-pill-txt',
                            fill: lk.color,
                          },
                          lk.label,
                        ),
                      )
                    }),
                  ),
                )
              : null,

            // Layer 2: Dual-Brain Floating Coordinator Hubs (Chief Model x Advisor Model side-by-side)
            h(
              'div',
              { className: 'dnb-liquid-hub-wrap' },
              h(
                'button',
                {
                  type: 'button',
                  ref: hubRef,
                  className: 'dnb-liquid-hub',
                  'data-cui-squad-hub': 'chief',
                  'data-locked': bubbleLocked ? '1' : '0',
                  'data-working': isWorking ? '1' : '0',
                  'data-off': chiefOff ? '1' : '0',
                  ...(openRouterPeersInq.length > 0 ? { 'data-inquiry': '1' } : {}),
                  'data-cui-tip-title': bi('✦ 参谋模型（Chief+Router 控制面）', '✦ Chief+Router Model (Control Hub)'),
                  'data-cui-tip-meta': openRouterPeersInq.length > 0
                    ? bi(`待答无感问询 ×${openRouterPeersInq.length}`, `Pending silent inquiries ×${openRouterPeersInq.length}`)
                    : (chiefRawRef || bi('默认跟随主对话', 'Follows @lead')),
                  'data-cui-tip': bi(
                    '负责日常巡检、任务分派、路由协调与无感问询回传（chief_router）。点击切换参谋模型。',
                    'Orchestrates daily patrol, multi-window coordination, routing & silent inquiry replies (chief_router). Click to switch Chief model.',
                  ),
                  onClick: e => openModelSlot('chief', e),
                },
                h('span', { className: 'dnb-liquid-hub-name' }, bi('参谋', 'Chief')),
                h('span', { className: 'dnb-liquid-hub-model', title: chiefRawRef || chiefModelName }, chiefModelName.split(' · ').pop()),
                (openRouterPeersInq.length > 0 || chiefOff || (meta.thinkingEffort && meta.thinkingEffort !== 'auto'))
                  ? h('span', {
                      className: 'dnb-liquid-hub-badge',
                      ...(openRouterPeersInq.length > 0 && !chiefOff ? { 'data-alert': 'inquiry' } : {}),
                    }, chiefOff
                      ? bi('已关', 'Off')
                      : (openRouterPeersInq.length > 0 ? bi(`问询${openRouterPeersInq.length}`, `Inq ${openRouterPeersInq.length}`) : chiefEffortMeta.shortLabel))
                  : null,
              ),
              h(
                'button',
                {
                  type: 'button',
                  ref: advisorRef,
                  className: 'dnb-liquid-hub dnb-liquid-advisor-hub',
                  'data-cui-squad-hub': 'advisor',
                  'data-explicit': hasExplicitAdvisor && !advisorOff ? '1' : '0',
                  'data-busy': advBusyNow ? '1' : '0',
                  'data-off': advisorOff ? '1' : '0',
                  ...(advisorHolds.length > 0 ? { 'data-blocked': '1' } : {}),
                  ...(openAdvisorPeersInq.length > 0 ? { 'data-inquiry': '1' } : {}),
                  'data-cui-tip-title': bi('🩺 顾问模型（Advisor 只读把关）', '🩺 Advisor Model (Read-Only Hub)'),
                  'data-cui-tip-meta': advisorOff
                    ? bi('当前已暂停', 'Paused')
                    : (advisorHolds.length > 0
                        ? bi(`复核阻断 ×${advisorHolds.length} · 待补证`, `Advisor hold ×${advisorHolds.length}`)
                        : (openAdvisorPeersInq.length > 0
                            ? bi(`无感核查 ×${openAdvisorPeersInq.length}`, `Silent check ×${openAdvisorPeersInq.length}`)
                            : (hasExplicitAdvisor
                                ? `${bi('独立顾问 · ', 'Dedicated · ')}${meta.advisorModelRef}`
                                : bi('未单设 · 暂跟参谋模型', 'Fallback · Same as Chief')))),
                  'data-cui-tip': bi(
                    '独立复核计划、阻塞、写入冲突与交付结果（chief_advisor，只读不改代码），可阻断结案并发起只读无感核查。点击切换顾问模型。',
                    'Read-only second-opinion reviewer for plans, holds, write conflicts & deliverables (chief_advisor). Click to configure.',
                  ),
                  onClick: e => openModelSlot('advisor', e),
                },
                h('span', { className: 'dnb-liquid-hub-name' }, bi('顾问', 'Advisor')),
                h('span', { className: 'dnb-liquid-hub-model', title: advisorOff ? advisorModelName : meta.advisorModelRef || advisorModelName }, advisorModelName.split(' · ').pop()),
                (advBusyNow || advisorHolds.length > 0 || openAdvisorPeersInq.length > 0 || advisorOff || !hasExplicitAdvisor || (meta.advisorThinkingEffort && meta.advisorThinkingEffort !== 'auto'))
                  ? h(
                      'span',
                      {
                        className: 'dnb-liquid-hub-badge',
                        'data-role': 'advisor',
                        ...(!advBusyNow && advisorHolds.length > 0 ? { 'data-alert': 'block' } : (!advBusyNow && openAdvisorPeersInq.length > 0 ? { 'data-alert': 'inquiry' } : {})),
                      },
                      advBusyNow
                        ? bi('把关中', 'Reviewing')
                        : (advisorHolds.length > 0
                            ? bi(`阻断${advisorHolds.length}`, `Hold ${advisorHolds.length}`)
                            : (openAdvisorPeersInq.length > 0
                                ? bi(`核查${openAdvisorPeersInq.length}`, `Check ${openAdvisorPeersInq.length}`)
                                : (advisorOff
                                    ? bi('已关', 'Off')
                                    : (hasExplicitAdvisor ? advisorEffortMeta.shortLabel : bi('跟随', 'Follow'))))),
                    )
                  : null,
              ),
            ),

            // Layer 3: Translucent VisionOS Liquid Glass Membrane housing Primary Core + Right Glass Allies
            h(
              'div',
              {
                className: 'dnb-liquid-membrane',
                'data-dual': hasRightAllies ? '1' : '0',
                'data-locked': bubbleLocked ? '1' : '0',
              },
              h(
                'div',
                { className: 'dnb-liquid-body', 'data-dual': hasRightAllies ? '1' : '0' },
                // Left Core: Lead Control Hub + Branch Tree & Visual Subagent Cards
                primaryBranch
                  ? (() => {
                      const leadPeer = primaryBranch.raw || {}
                      const leadRunning = leadPeer.status === 'running'
                      const leadTip = leadPeer.taskTitle || leadPeer.progressSummary || leadPeer.objective || bi('当前主对话窗口', 'Current primary coordinator session')
                      const leadModelLabel = leadPeer.modelRef ? shortModelName(leadPeer.modelRef, catalog, true) : ''
                      const leadTokLabel = formatCompactTokens(leadPeer.cumulativeTokens || leadPeer.totalTokens)
                      const leadCostLabel = Number(leadPeer.costCny) > 0 ? `¥${Number(leadPeer.costCny).toFixed(2)}` : ''
                      const leadStepsLabel = Number(leadPeer.steps) > 0 ? `${Math.round(Number(leadPeer.steps))} ${bi('步', 'steps')}` : ''
                      const leadPct = Math.max(0, Math.min(100, Number(leadPeer.contextPct) || 0))
                      const allSubs = primaryBranch.children || []
                      const subRunningCount = allSubs.filter(c => c && c.raw && c.raw.status === 'running').length
                      const isSubHot = (sPeer) => {
                        const nm = String((sPeer && sPeer.name) || '')
                        if (hotSubagentMap.has(nm)) return true
                        return Number(sPeer && (sPeer.cumulativeTokens || sPeer.totalTokens)) >= 1_000_000
                          || Number(sPeer && sPeer.costCny) >= 1.0
                          || Number(sPeer && sPeer.steps) >= 25
                      }
                      const subHotCount = allSubs.filter(c => isSubHot(c && c.raw)).length
                      const totalSubTokens = allSubs.reduce((sum, c) => sum + (Number(c && c.raw && (c.raw.cumulativeTokens || c.raw.totalTokens)) || 0), 0)
                      const totalSubCost = allSubs.reduce((sum, c) => sum + (Number(c && c.raw && c.raw.costCny) || 0), 0)
                      const memberIndex = new Map(allSubs.map((sub, i) => [sub, i]))
                      const sortedSubs = allSubs.slice().sort((a, b) => {
                        const ar = (a && a.raw && a.raw.status === 'running') ? 1 : 0
                        const br = (b && b.raw && b.raw.status === 'running') ? 1 : 0
                        if (ar !== br) return br - ar
                        const ah = isSubHot(a && a.raw) ? 1 : 0
                        const bh = isSubHot(b && b.raw) ? 1 : 0
                        return bh - ah
                      })
                      const filteredSubs = sortedSubs.filter((c) => {
                        const raw = (c && c.raw) || {}
                        if (subFilter === 'running') return raw.status === 'running'
                        if (subFilter === 'hot') return isSubHot(raw)
                        return true
                      })
                      const visibleSubs = filteredSubs.slice(0, subLimit)
                      const hiddenSubCount = Math.max(0, filteredSubs.length - visibleSubs.length)
                      const hasLeadMetrics = Boolean(leadTokLabel || leadCostLabel || leadStepsLabel || leadPct > 0 || allSubs.length > 0)

                      return h(
                        'div',
                        { className: 'dnb-liquid-lead-cluster', 'data-dual': hasRightAllies ? '1' : '0' },
                        h(
                          'div',
                          {
                            ref: leadRef,
                            className: 'dnb-liquid-lead-orb',
                            'data-tier': 'primary',
                            'data-running': leadRunning ? '1' : '0',
                            'data-rich': hasLeadMetrics ? '1' : '0',
                            title: leadTip,
                          },
                          h(
                            'div',
                            { className: 'dnb-liquid-lead-top' },
                            leadRunning
                              ? h('span', { className: 'dnb-spin-ring', style: { '--dnb-spin-size': '9px', color: 'var(--cui-accent)' } })
                              : h('span', { className: 'dnb-squad-dot', style: { background: 'var(--cui-accent)', width: 8, height: 8 } }),
                            h('span', { className: 'dnb-tier-badge', 'data-tier': 'primary' }, primaryBranch.tierBadge),
                            h('span', { className: 'dnb-liquid-lead-name' }, leadPeer.name || bi('主对话', 'Main')),
                            (showMetrics || !allSubs.length) && leadModelLabel ? h('span', { className: 'dnb-squad-model-tag' }, leadModelLabel) : null,
                            leadPeer.key
                              ? h('button', {
                                  type: 'button',
                                  className: 'dnb-mini-btn',
                                  title: bi('快速向主对话递话调度', 'Send relay to Main'),
                                  onClick: () => {
                                    patch({
                                      secTarget: leadPeer.key,
                                      secMode: leadRunning ? 'steer' : 'followup',
                                      notice: bi('已在下方锁定 @', 'Locked target @') + (leadPeer.name || leadPeer.key),
                                    })
                                    focusSecInput()
                                  },
                                }, '@递话')
                              : null,
                          ),
                          (showMetrics || !allSubs.length) && hasLeadMetrics
                            ? h(
                                'div',
                                { className: 'dnb-liquid-lead-metrics' },
                                leadTokLabel ? h('span', { className: 'dnb-squad-metric-chip' }, `${leadTokLabel} Token`) : null,
                                leadCostLabel ? h('span', { className: 'dnb-squad-metric-chip' }, leadCostLabel) : null,
                                leadStepsLabel ? h('span', { className: 'dnb-squad-metric-chip' }, leadStepsLabel) : null,
                                leadPct > 0
                                  ? h(
                                      'span',
                                      { className: 'dnb-squad-lead-ctx' },
                                      h('span', null, `${leadPct}%`),
                                      h('span', { className: 'dnb-squad-sub-bar', style: { width: 38 } },
                                        h('span', {
                                          className: 'dnb-squad-sub-bar-fill',
                                          'data-level': leadPct >= 85 ? 'crit' : (leadPct >= 65 ? 'warn' : 'ok'),
                                          style: { width: `${Math.max(4, leadPct)}%` },
                                        })),
                                    )
                                  : null,
                              )
                            : null,
                        ),
                        allSubs.length > 0
                          ? h(
                              'div',
                              { className: 'dnb-squad-sub-section' },
                              h('div', { className: 'dnb-squad-tree-stem', 'aria-hidden': 'true' }),
                              h(
                                'div',
                                { className: 'dnb-squad-sub-toolbar', 'data-cui-squad-sub-toolbar': '1' },
                                h(
                                  'div',
                                  { className: 'dnb-squad-sub-summary' },
                                  h('span', { className: 'dnb-squad-sub-count' },
                                    filteredSubs.length === allSubs.length
                                      ? bi(`子代理 ${allSubs.length}`, `Subagents ${allSubs.length}`)
                                      : bi(`子代理 ${filteredSubs.length}/${allSubs.length}`, `Subagents ${filteredSubs.length}/${allSubs.length}`)),
                                  archivedSubagents.length > 0
                                    ? h('span', { className: 'dnb-squad-sub-stat' }, bi(`已归档 ${archivedSubagents.length}/${allSubs.length + archivedSubagents.length}`, `Archived ${archivedSubagents.length}/${allSubs.length + archivedSubagents.length}`))
                                    : null,
                                  subRunningCount > 0
                                    ? h('span', { className: 'dnb-squad-sub-stat', 'data-tone': 'run' }, `${subRunningCount} ${bi('运行中', 'running')}`)
                                    : null,
                                  compactTeam && h('button', {
                                    type: 'button', className: 'cui-team-usage',
                                    'aria-pressed': metricsOpen,
                                    onClick: () => setMetricsOpen(v => !v),
                                  }, metricsOpen ? bi('收起用量', 'Hide usage') : bi('查看用量', 'Show usage')),
                                  showMetrics && totalSubTokens > 0
                                    ? h('span', { className: 'dnb-squad-sub-stat' }, `${formatCompactTokens(totalSubTokens)}`)
                                    : null,
                                  showMetrics && totalSubCost > 0
                                    ? h('span', { className: 'dnb-squad-sub-stat' }, `¥${totalSubCost.toFixed(2)}`)
                                    : null,
                                  subHotCount > 0
                                    ? h('span', { className: 'dnb-squad-sub-stat', 'data-tone': 'warn' }, `⚠ ${subHotCount} ${bi('高耗', 'hot')}`)
                                    : null,
                                ),
                                h(
                                  'div',
                                  { className: 'dnb-squad-sub-controls' },
                                  [
                                    { key: 'all', zh: '全部', en: 'All' },
                                    ...(subRunningCount > 0 || subFilter === 'running' ? [{ key: 'running', zh: '运行中', en: 'Run' }] : []),
                                    ...(subHotCount > 0 || subFilter === 'hot' ? [{ key: 'hot', zh: '预警', en: 'Alert' }] : []),
                                  ].map(f =>
                                    h('button', {
                                      key: f.key,
                                      type: 'button',
                                      className: 'dnb-squad-filter-btn',
                                      'data-active': subFilter === f.key ? '1' : '0',
                                      'aria-pressed': subFilter === f.key,
                                      onClick: () => { setSubLimit(SUB_BATCH); setSubFilter(f.key) },
                                    }, bi(f.zh, f.en)),
                                  ),
                                  h('button', {
                                    type: 'button',
                                    className: 'dnb-squad-filter-btn',
                                    'data-cui-tip': bi('在可视化详情卡片与精简胶囊间切换', 'Toggle rich cards vs compact pills'),
                                    onClick: () => setSubViewMode(m => (m === 'cards' ? 'compact' : 'cards')),
                                  }, subViewMode === 'cards' ? bi('列表', 'List') : bi('卡片', 'Cards')),
                                ),
                              ),
                              filteredSubs.length === 0
                                ? h(
                                    'div',
                                    { className: 'dnb-squad-sub-empty' },
                                    h('span', null, bi('当前筛选下暂无子代理', 'No matching subagents')),
                                    subFilter !== 'all'
                                      ? h('button', {
                                          type: 'button',
                                          className: 'dnb-squad-filter-btn',
                                          'data-cui-sub-filter-reset': '1',
                                          onClick: () => { setSubLimit(SUB_BATCH); setSubFilter('all') },
                                        }, bi('重置筛选', 'Reset filter'))
                                      : null,
                                  )
                                : (subViewMode === 'cards'
                                    ? h(
                                        'div',
                                        { className: 'dnb-squad-sub-grid', 'data-cui-squad-sub-grid': '1' },
                                        visibleSubs.map(sub => {
                                          const idx = memberIndex.get(sub)
                                          const sPeer = sub.raw || {}
                                          const sRun = sPeer.status === 'running'
                                          const sHot = isSubHot(sPeer)
                                          const subName = sPeer.name || shortSession(sPeer.id)
                                          const subOpenSplit = Boolean(view && view.placementPref && view.placementPref.subagentOpenMode === 'split')
                                          const accent = SUBAGENT_ACCENT_PALETTE[idx % SUBAGENT_ACCENT_PALETTE.length]
                                          const mShort = sPeer.modelRef ? shortModelName(sPeer.modelRef, catalog, true) : ''
                                          const tLabel = formatCompactTokens(sPeer.cumulativeTokens || sPeer.totalTokens)
                                          const cLabel = Number(sPeer.costCny) > 0 ? `¥${Number(sPeer.costCny).toFixed(2)}` : ''
                                          const stLabel = Number(sPeer.steps) > 0 ? `${Math.round(Number(sPeer.steps))}${bi('步', 's')}` : ''
                                          const durLabel = formatCompactDuration(sPeer.elapsedMs)
                                          const ctxPct = Math.max(0, Math.min(100, Number(sPeer.contextPct) || 0))
                                          const roleDesc = String(sPeer.taskTitle || sPeer.description || '').trim() || bi('协作子代理', 'Subagent worker')
                                          const metricParts = [tLabel ? `${tLabel}` : '', cLabel, stLabel, durLabel].filter(Boolean)
                                          return h(
                                            'div',
                                            {
                                              key: sub.uid,
                                              className: 'dnb-squad-sub-card',
                                              'data-cui-squad-sub-card': '1',
                                              'data-running': sRun ? '1' : '0',
                                              'data-hot': sHot ? '1' : '0',
                                              style: { '--sub-accent': accent.dot, '--sub-bg': accent.bg, '--sub-border': accent.border },
                                              'data-cui-tip-title': `A${idx + 1} · @${subName}`,
                                              'data-cui-tip-meta': [mShort, sRun ? bi('运行中', 'Running') : bi('待命/已停', 'Inactive'), metricParts.join(' · ')].filter(Boolean).join(' | '),
                                              'data-cui-tip': roleDesc,
                                            },
                                            h(
                                              'div',
                                              { className: 'dnb-squad-sub-card-hd' },
                                              h('span', { className: 'dnb-squad-sub-id' }, `A${idx + 1}`),
                                              sRun
                                                ? h('span', { className: 'dnb-spin-ring', style: { '--dnb-spin-size': '7px', color: accent.dot } })
                                                : h('span', { className: 'dnb-squad-dot', style: { background: sHot ? 'var(--cui-amber)' : accent.dot, width: 5, height: 5 } }),
                                              h('span', { className: 'dnb-squad-sub-name' }, subName),
                                              h(
                                                'div',
                                                { className: 'dnb-sat-acts' },
                                                sPeer.id
                                                  ? h('button', {
                                                      type: 'button',
                                                      className: 'dnb-sat-btn',
                                                      title: subOpenSplit
                                                        ? bi('新开右侧分屏查看该子代理对话流', 'Open subagent in a new right split pane')
                                                        : bi('在右侧栏加页签查看该子代理对话流（可在设置改回新开分屏）', 'Open subagent tab in right sidebar (switchable in Settings)'),
                                                      onClick: () => {
                                                        if (!openSubagentChat(sPeer)) patch({ notice: bi('该子代理暂无独立面板视图', 'No dedicated pane view for this subagent') })
                                                      },
                                                    }, bi('查看', 'View'))
                                                  : null,
                                                sPeer.key
                                                  ? h('button', {
                                                      type: 'button',
                                                      className: 'dnb-sat-btn',
                                                      'data-cui-tip': bi('向该子代理直接递话', 'Relay message to subagent'),
                                                      onClick: () => {
                                                        patch({
                                                          secTarget: sPeer.key,
                                                          secMode: sRun ? 'steer' : 'followup',
                                                          notice: bi('已在下方锁定 @', 'Locked target @') + subName,
                                                        })
                                                        focusSecInput()
                                                      },
                                                    }, '@')
                                                  : null,
                                              ),
                                            ),
                                            h(
                                              'div',
                                              { className: 'dnb-squad-sub-desc' },
                                              showMetrics && mShort ? h('span', { className: 'dnb-squad-sub-model' }, mShort) : null,
                                              h('span', { className: 'dnb-squad-sub-role' }, roleDesc),
                                            ),
                                            !showMetrics && !sHot
                                              ? h('span', { className: 'cui-member-state' }, sRun ? bi('进行中', 'Running') : bi('待命', 'Idle'))
                                              : h(
                                              'div',
                                              { className: 'dnb-squad-sub-foot' },
                                              h(
                                                'span',
                                                { className: 'dnb-squad-sub-metrics' },
                                                sHot ? h('span', { className: 'dnb-squad-hot-tag' }, bi('⚠ 高耗', '⚠ Hot')) : null,
                                                metricParts.length > 0
                                                  ? metricParts.join(' · ')
                                                  : (sRun ? bi('执行中', 'Active') : bi('待命', 'Standby')),
                                              ),
                                              ctxPct > 0
                                                ? h(
                                                    'span',
                                                    { className: 'dnb-squad-sub-ctx' },
                                                    h('span', null, `${ctxPct}%`),
                                                    h('span', { className: 'dnb-squad-sub-bar' },
                                                      h('span', {
                                                        className: 'dnb-squad-sub-bar-fill',
                                                        'data-level': ctxPct >= 85 ? 'crit' : (ctxPct >= 65 ? 'warn' : 'ok'),
                                                        style: { width: `${Math.max(4, ctxPct)}%` },
                                                      })),
                                                  )
                                                : null,
                                            ),
                                          )
                                        }),
                                      )
                                    : h(
                                        'div',
                                        { className: 'dnb-liquid-satellites' },
                                        visibleSubs.map((sub) => {
                                          const sPeer = sub.raw || {}
                                          const sRun = sPeer.status === 'running'
                                          const subName = sPeer.name || shortSession(sPeer.id)
                                          const subOpenSplit = Boolean(view && view.placementPref && view.placementPref.subagentOpenMode === 'split')
                                          return h(
                                            'div',
                                            {
                                              key: sub.uid,
                                              className: 'dnb-liquid-sat-pill',
                                              'data-tier': 'secondary',
                                              'data-running': sRun ? '1' : '0',
                                              title: `${subName}${sPeer.taskTitle ? ' — ' + sPeer.taskTitle : ''}`,
                                            },
                                            sRun
                                              ? h('span', { className: 'dnb-spin-ring', style: { '--dnb-spin-size': '6px', color: 'var(--cui-accent)' } })
                                              : h('span', { className: 'dnb-squad-dot', style: { background: 'var(--cui-accent)', width: 4.5, height: 4.5 } }),
                                            h('span', { className: 'dnb-liquid-sat-name' }, subName),
                                            h(
                                              'span',
                                              { className: 'dnb-sat-acts' },
                                              sPeer.id
                                                ? h('button', {
                                                    type: 'button',
                                                    className: 'dnb-sat-btn',
                                                    title: subOpenSplit
                                                      ? bi('新开右侧分屏查看该子代理对话流', 'Open subagent in a new right split pane')
                                                      : bi('在右侧栏加页签查看该子代理对话流（可在设置改回新开分屏）', 'Open subagent tab in right sidebar (switchable in Settings)'),
                                                    onClick: () => {
                                                      if (!openSubagentChat(sPeer)) patch({ notice: bi('该子代理暂无独立面板视图', 'No dedicated pane view for this subagent') })
                                                    },
                                                  }, h(Icon, { name: 'chat', size: 9 }), subOpenSplit ? bi('分屏', 'Split') : bi('查看', 'View'))
                                                : null,
                                              sPeer.key
                                                ? h('button', {
                                                    type: 'button',
                                                    className: 'dnb-sat-btn',
                                                    'data-cui-tip': bi('向该子代理直接递话', 'Relay message to subagent'),
                                                    onClick: () => {
                                                      patch({
                                                        secTarget: sPeer.key,
                                                        secMode: sRun ? 'steer' : 'followup',
                                                        notice: bi('已在下方锁定 @', 'Locked target @') + subName,
                                                      })
                                                      focusSecInput()
                                                    },
                                                  }, '@')
                                                : null,
                                            ),
                                          )
                                        }),
                                      )),
                              (filteredSubs.length > SUB_BATCH)
                                ? h('button', {
                                    type: 'button',
                                    className: 'dnb-squad-sub-more-btn',
                                    onClick: () => setSubLimit(n => hiddenSubCount ? Math.min(filteredSubs.length, n + SUB_BATCH) : SUB_BATCH),
                                  }, hiddenSubCount
                                    ? bi('显示更多 · 还有 ' + hiddenSubCount + ' 个', 'Show more · ' + hiddenSubCount + ' left')
                                    : bi('收起子代理', 'Show fewer'))
                                : null,
                            )
                          : (archivedSubagents.length > 0
                              ? (() => {
                                  const rawPeerMap = new Map()
                                  for (const rp of rawPeers) {
                                    if (!rp) continue
                                    if (rp.id) rawPeerMap.set(String(rp.id), rp)
                                    if (rp.name) rawPeerMap.set(String(rp.name), rp)
                                  }
                                  return h(
                                    'div',
                                    { className: 'dnb-squad-sub-section' },
                                    h('div', { className: 'dnb-squad-tree-stem', 'aria-hidden': 'true' }),
                                    h(
                                      'div',
                                      { className: 'dnb-squad-sub-toolbar', 'data-cui-squad-sub-toolbar': '1' },
                                      h(
                                        'div',
                                        { className: 'dnb-squad-sub-summary' },
                                        h('span', { className: 'dnb-squad-sub-count' }, bi(`已归档编队 (${archivedSubagents.length})`, `Archived Squad (${archivedSubagents.length})`)),
                                        h('span', { className: 'dnb-squad-sub-stat' }, bi('已收纳保洁，可直接在图中查看', 'Tidied · click to inspect')),
                                      ),
                                      h(
                                        'div',
                                        { className: 'dnb-squad-sub-controls' },
                                        h('button', {
                                          type: 'button',
                                          className: 'dnb-squad-filter-btn',
                                          'data-active': showArchivedInGraph ? '1' : '0',
                                          'data-cui-squad-archived-preview-btn': '1',
                                          onClick: () => setShowArchivedInGraph(v => !v),
                                        }, showArchivedInGraph ? bi('收起网格 ▴', 'Hide ▴') : bi(`图内预览 (${archivedSubagents.length}) ▾`, `Preview (${archivedSubagents.length}) ▾`)),
                                      ),
                                    ),
                                    showArchivedInGraph
                                      ? h(
                                          'div',
                                          { className: 'dnb-squad-sub-grid', 'data-cui-squad-sub-grid': '1' },
                                          archivedSubagents.map((item, idx) => {
                                            const rawP = rawPeerMap.get(String(item.id || '')) || rawPeerMap.get(String(item.name || '')) || {}
                                            const subName = item.name || shortSession(item.id)
                                            const accent = SUBAGENT_ACCENT_PALETTE[idx % SUBAGENT_ACCENT_PALETTE.length]
                                            const mShort = rawP.modelRef ? shortModelName(rawP.modelRef, catalog, true) : ''
                                            const tLabel = formatCompactTokens(rawP.cumulativeTokens || rawP.totalTokens)
                                            const cLabel = Number(rawP.costCny) > 0 ? `¥${Number(rawP.costCny).toFixed(2)}` : ''
                                            const stLabel = Number(rawP.steps) > 0 ? `${Math.round(Number(rawP.steps))}${bi('步', 's')}` : ''
                                            const durLabel = formatCompactDuration(rawP.elapsedMs)
                                            const metricParts = [tLabel, cLabel, stLabel, durLabel].filter(Boolean)
                                            const roleDesc = String(item.summary || rawP.taskTitle || rawP.description || '').trim() || bi('已归档子代理', 'Archived subagent')
                                            const restoreKey = item.id || item.name
                                            return h(
                                              'div',
                                              {
                                                key: restoreKey,
                                                className: 'dnb-squad-sub-card',
                                                'data-cui-squad-sub-card': '1',
                                                'data-archived': '1',
                                                style: { '--sub-accent': accent.dot, '--sub-bg': accent.bg, '--sub-border': accent.border },
                                                'data-cui-tip-title': `A${idx + 1} · @${subName}（已归档）`,
                                                'data-cui-tip-meta': [mShort, metricParts.join(' · ')].filter(Boolean).join(' | '),
                                                'data-cui-tip': roleDesc,
                                              },
                                              h(
                                                'div',
                                                { className: 'dnb-squad-sub-card-hd' },
                                                h('span', { className: 'dnb-squad-sub-id' }, `A${idx + 1}`),
                                                h('span', { className: 'dnb-squad-dot', style: { background: accent.dot, width: 5, height: 5 } }),
                                                h('span', { className: 'dnb-squad-sub-name' }, subName),
                                                h(
                                                  'div',
                                                  { className: 'dnb-sat-acts' },
                                                  (item.id || rawP.id)
                                                    ? h('button', {
                                                        type: 'button',
                                                        className: 'dnb-sat-btn',
                                                        title: bi('查看该子代理历史对话流', 'View subagent history'),
                                                        onClick: () => {
                                                          if (!openSubagentChat({ id: item.id || rawP.id, name: subName })) {
                                                            patch({ notice: bi('该历史子代理暂无面板对话视图', 'No pane view for this archived subagent') })
                                                          }
                                                        },
                                                      }, h(Icon, { name: 'chat', size: 9 }), bi('看', 'V'))
                                                    : null,
                                                  h('button', {
                                                    type: 'button',
                                                    className: 'dnb-sat-btn',
                                                    title: bi('还原到上方活跃编队', 'Restore to squad'),
                                                    onClick: async () => {
                                                      setRetireBusyKey(restoreKey)
                                                      try {
                                                        const res = await restoreArchivedSubagentApi({ sessionId: selfRootId, target: restoreKey })
                                                        if (res && res.ok) {
                                                          patch({ notice: bi(`↩ 已还原 @${subName} 显示到活跃队列`, `↩ Restored @${subName}`) })
                                                        }
                                                      } finally { setRetireBusyKey('') }
                                                    },
                                                  }, bi('还原', '↺')),
                                                ),
                                              ),
                                              h(
                                                'div',
                                                { className: 'dnb-squad-sub-desc' },
                                                mShort ? h('span', { className: 'dnb-squad-sub-model' }, mShort) : null,
                                                h('span', { className: 'dnb-squad-sub-role' }, roleDesc),
                                              ),
                                              h(
                                                'div',
                                                { className: 'dnb-squad-sub-foot' },
                                                h('span', { className: 'dnb-squad-sub-metrics' }, metricParts.length > 0 ? metricParts.join(' · ') : bi('已归档总结', 'Archived')),
                                                item.archiveEntryId
                                                  ? h('button', {
                                                      type: 'button',
                                                      className: 'dnb-sat-btn',
                                                      onClick: () => {
                                                        patch({ tab: 'archive', settingsOpen: false, archiveFocusKey: `session:${item.archiveEntryId}` })
                                                        void loadArchiveDetail(item.archiveEntryId, false, { scope: 'session' })
                                                      },
                                                    }, `#${item.archiveEntryId}`)
                                                  : null,
                                              ),
                                            )
                                          }),
                                        )
                                      : null,
                                  )
                                })()
                              : null),
                      )
                    })()
                  : null,

            // Right Wing: Organic Glass Ally Pills (External Harnesses & Linked Peer Windows — zero extra wrapper box)
            hasRightAllies
              ? h(
                  'div',
                  {
                    ref: allyClusterRef,
                    className: 'dnb-liquid-ally-cluster',
                  },
                  harnessWing.map((hItem) => {
                    const roleText = hItem.role || hItem.roleHint || bi('外部独立执行进程', 'External Harness')
                    const isLocal = hItem.transport === 'local-cli'
                    const isSelTarget = dispatchTarget === hItem.provider
                    const shortCfg = hItem.configLabel
                      ? (hItem.configLabel.length > 10 ? bi('本机已配', 'Local Cfg') : hItem.configLabel)
                      : ''
                    const subInfo = hItem.running
                      ? bi('执行中', 'Running')
                      : `${isLocal ? bi('直连', 'Local') : bi('插件', 'Plugin')}${shortCfg ? ' · ' + shortCfg : ''}`
                    return h(
                      'div',
                      {
                        key: 'h-' + hItem.provider,
                        className: 'dnb-liquid-ally-pill',
                        'data-tier': 'harness',
                        'data-uid': 'harness:' + hItem.provider,
                        'data-provider': hItem.provider,
                        'data-running': hItem.running ? '1' : '0',
                        draggable: true,
                        title: `${hItem.label || hItem.provider} — ${roleText}\n${bi('独立进程 · 派单自动附带给 AI 的规矩与自定义拦截规则', 'Out-of-process · rules for AI & custom block rules auto-prepended')}${hItem.binaryPath ? '\n' + hItem.binaryPath : ''}`,
                        onDragStart: e => beginDragItem(e, { fromZone: 'inside', kind: 'harness', id: hItem.provider }),
                        onDragEnd: endDragItem,
                      },
                      h(HarnessLogoIcon, { provider: hItem.provider, size: 18 }),
                      h(
                        'div',
                        { className: 'dnb-ally-info' },
                        h(
                          'div',
                          { className: 'dnb-ally-name-row' },
                          h('span', { className: 'dnb-ally-name' }, hItem.label || hItem.provider),
                          hItem.running ? h('span', { className: 'dnb-spin-ring', style: { '--dnb-spin-size': '7px', color: 'var(--cui-green)' } }) : null,
                        ),
                        h('div', { className: 'dnb-ally-sub' }, subInfo),
                      ),
                      h(
                        'div',
                        { className: 'dnb-ally-acts' },
                        h('button', {
                          type: 'button',
                          className: 'dnb-pill dnb-pill-accent',
                          'data-active': isSelTarget ? '1' : '0',
                          style: { height: 22, padding: '0 8px', fontSize: 10.5 },
                          'data-cui-tip': bi(`向 @${hItem.label || hItem.provider} 发送任务并锁定编队执行`, `Dispatch a task to @${hItem.label || hItem.provider}`),
                          onClick: () => selectHarness(hItem.provider),
                        }, bi('⚡ 调用', '⚡ Run')),
                        h('button', {
                          type: 'button',
                          className: 'dnb-mini-btn',
                          'aria-label': bubbleLocked ? bi('编队已锁', 'Squad locked') : bi('移回待命池', 'Move to standby'),
                          'data-cui-tip': bubbleLocked ? bi('协作期间暂禁移出，先停止或解锁后再移出', 'Locked while active') : bi('移回下方待命池', 'Move to standby'),
                          onClick: () => performLeave({ kind: 'harness', id: hItem.provider }),
                        }, bubbleLocked ? '🔒' : '×'),
                      ),
                    )
                  }),
                  peerBranches.map((branch) => {
                    const pPeer = branch.raw || {}
                    const pRun = pPeer.status === 'running'
                    const pSummary = pPeer.taskTitle || pPeer.progressSummary || pPeer.objective || bi('已并入当前协同编队', 'Linked in Squad')
                    return h(
                      'div',
                      { key: 'pwrap-' + branch.rootId, className: 'dnb-liquid-peer-block' },
                      h(
                        'div',
                        {
                          className: 'dnb-liquid-ally-pill',
                          'data-tier': 'peer',
                          'data-uid': 'peer:' + branch.rootId,
                          'data-running': pRun ? '1' : '0',
                          draggable: true,
                          title: `${pPeer.name || shortSession(branch.rootId)}\n${pSummary}`,
                          style: {
                            '--pod-dot': branch.accent.dot,
                            '--pod-bg': branch.accent.bg,
                            '--pod-border': branch.accent.border,
                            '--pod-text': branch.accent.text,
                          },
                          onDragStart: e => beginDragItem(e, { fromZone: 'inside', kind: 'peer-session', id: branch.rootId, branch }),
                          onDragEnd: endDragItem,
                        },
                        pRun
                          ? h('span', { className: 'dnb-spin-ring', style: { '--dnb-spin-size': '8px', color: branch.accent.dot } })
                          : h('span', { className: 'dnb-squad-dot', style: { background: branch.accent.dot, width: 7.5, height: 7.5 } }),
                        h(
                          'div',
                          { className: 'dnb-ally-info' },
                          h(
                            'div',
                            { className: 'dnb-ally-name-row' },
                            h('span', { className: 'dnb-tier-badge', 'data-tier': 'peer' }, bi('联动', 'Link')),
                            h('span', { className: 'dnb-ally-name' }, pPeer.name || shortSession(branch.rootId)),
                          ),
                          h('div', { className: 'dnb-ally-sub' }, pSummary),
                        ),
                        h(
                          'div',
                          { className: 'dnb-ally-acts' },
                          pPeer.key
                            ? h('button', {
                                type: 'button',
                                className: 'dnb-mini-btn',
                                title: bi('向该联动窗口递话', 'Relay to linked window'),
                                onClick: () => {
                                  patch({
                                    secTarget: pPeer.key,
                                    secMode: pRun ? 'steer' : 'followup',
                                    notice: bi('已在下方锁定 @', 'Locked target @') + (pPeer.name || pPeer.key),
                                  })
                                  focusSecInput()
                                },
                              }, '@递话')
                            : null,
                          h('button', {
                            type: 'button',
                            className: 'dnb-mini-btn',
                            'aria-label': bubbleLocked ? bi('编队已锁', 'Squad locked') : bi('移出编队', 'Remove from squad'),
                            'data-cui-tip': bubbleLocked ? bi('协作中暂禁移出，先停止或解锁后再移出', 'Locked while active') : bi('移出协同编队', 'Remove from squad'),
                            onClick: () => performLeave({ kind: 'peer-session', id: branch.rootId, branch }),
                          }, bubbleLocked ? '🔒' : '×'),
                        ),
                      ),
                      branch.children.length > 0
                        ? h(
                            'div',
                            { className: 'dnb-liquid-satellites', 'data-compact': '1' },
                            branch.children.map((sub) => {
                              const sPeer = sub.raw || {}
                              const sRun = sPeer.status === 'running'
                              const subName = sPeer.name || shortSession(sPeer.id)
                              return h(
                                'div',
                                {
                                  key: sub.uid,
                                  className: 'dnb-liquid-sat-pill',
                                  'data-tier': 'secondary',
                                  'data-running': sRun ? '1' : '0',
                                  'data-cui-tip': `${subName} (${bi(`隶属于 ${pPeer.name || shortSession(branch.rootId)}`, `Under ${pPeer.name || shortSession(branch.rootId)}`)})`
                                    + (sPeer.taskTitle ? `\n${sPeer.taskTitle}` : ''),
                                },
                                sRun
                                  ? h('span', { className: 'dnb-spin-ring', style: { '--dnb-spin-size': '5.5px', color: branch.accent.dot } })
                                  : h('span', { className: 'dnb-squad-dot', style: { background: branch.accent.dot, width: 4.5, height: 4.5 } }),
                                h('span', { className: 'dnb-liquid-sat-name' }, subName),
                              )
                            }),
                          )
                        : null,
                    )
                  }),
                )
              : null,
              ),
            ),
          )
}
