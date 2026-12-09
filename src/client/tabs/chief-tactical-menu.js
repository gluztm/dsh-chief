/**
 * Tactical Cockpit Popover component extracted from chief-composer / chief.js.
 */
import { React, h } from '../react-runtime.js'
import { CHIEF_PERMISSION_LABELS, INTERVENTION_TIER_DESC, THINKING_EFFORT_OPTIONS, COMPACT_MODES_META } from '../constants.js'
import { bi } from '../i18n.js'
import { patch } from '../store.js'
import { updateSecConfig, runColdCompactApi, cuiFormatColdCompactFeedback } from '../api.js'
import { Icon, Switch, EffortFanGauge } from '../components/common.js'

const CUI_TACTICAL_COLD_PRESETS = [
  { mins: 30, labelZh: '30m', labelEn: '30m' },
  { mins: 60, labelZh: '1h 推荐', labelEn: '1h' },
  { mins: 120, labelZh: '2h 稳妥', labelEn: '2h' },
]

/**
 * Tactical Cockpit Popover (Anchored above `+` button inside ChiefComposerBar).
 */
export function ChiefTacticalMenu({
  view,
  meta,
  tm,
  permMode,
  maxTurns,
  isUnlimitedTurns,
  pct,
  thresholdMode,
  thresholdInputVal,
  isLowTokenThreshold,
  isLowPctThreshold,
  pctPresetList,
  isCustomPct,
  isSmartCompact,
  globalSafetyOn,
  sessionSafetyOn,
  effectiveSafetyOn,
  activeWallCount,
  totalWallCount,
  commitTokenThresholdInput,
  toggleTacticalField,
}) {
  const [coldBusy, setColdBusy] = React.useState(false)
  const [coldFeedback, setColdFeedback] = React.useState(null)
  const [coldCustomOpen, setColdCustomOpen] = React.useState(false)
  const [coldTtlDraft, setColdTtlDraft] = React.useState(null)

  const lastPolicyRef = React.useRef('cold')
  const coldEnabledFlag = tm.coldResumeEnabled !== false
  const activePolicy = tm.autoCompact
    ? (isSmartCompact ? 'smart' : 'threshold')
    : (coldEnabledFlag ? 'cold' : 'off')
  if (activePolicy !== 'off') lastPolicyRef.current = activePolicy
  const compactMasterOn = activePolicy !== 'off'
  const coldAutoOn = Boolean(tm.coldResumeAutoSilent)
  const isChiefTier = permMode === 'chief'
  const permLabel = CHIEF_PERMISSION_LABELS[permMode] || CHIEF_PERMISSION_LABELS.advisor
  const coldTtlMin = Math.min(720, Math.max(5, Math.round(Number(tm.coldCacheTtlMin) || 60)))
  const coldMinTokK = Math.round((Number(tm.coldResumeMinTokens) || 60000) / 1000)
  const isCustomColdTtl = !CUI_TACTICAL_COLD_PRESETS.some(p => p.mins === coldTtlMin)
  const smartMeta = COMPACT_MODES_META.smart
  const thresholdMeta = COMPACT_MODES_META.threshold
  const coldMeta = COMPACT_MODES_META.cold

  const effortShort = (THINKING_EFFORT_OPTIONS.find(o => o.key === (meta.thinkingEffort || 'auto')) || {}).shortLabel || '自动'

  const triggerTacticalColdCompact = async (forceFlag = false) => {
    if (coldBusy) return
    setColdBusy(true)
    try {
      const res = await runColdCompactApi({
        sessionId: view.sessionId || '',
        force: Boolean(forceFlag),
        trigger: forceFlag ? 'tactical_menu_force' : 'tactical_menu',
      })
      const fb = cuiFormatColdCompactFeedback(res)
      setColdFeedback(fb)
      if (fb && fb.text) patch({ notice: fb.text })
    } finally {
      setColdBusy(false)
    }
  }

  const commitColdTtl = (rawMin) => {
    const v = Math.min(720, Math.max(5, Math.round(Number(rawMin) || 60)))
    setColdTtlDraft(null)
    setColdCustomOpen(false)
    if (v !== coldTtlMin) {
      void updateSecConfig({ tacticalModes: { coldCacheTtlMin: v } })
    }
  }

  const extCfg = meta.externalMemory || {}
  const extStatus = meta.externalMemoryStatus || {}
  const sKey = view.sessionId ? `session:${view.sessionId}` : ''
  const curWsPol = (sKey && extCfg.workspacePolicies && extCfg.workspacePolicies[sKey]) || extStatus.policy || 'read-write'
  const extOn = Boolean(extCfg.enabled && extCfg.memorySlot && extCfg.memorySlot.kind !== 'none' && curWsPol !== 'disabled')

  const toggleExternalMem = (on) => {
    if (!extCfg.memorySlot || extCfg.memorySlot.kind === 'none') {
      const nextPols = { ...(extCfg.workspacePolicies || {}) }
      if (sKey) nextPols[sKey] = 'read-write'
      void updateSecConfig({
        externalMemory: {
          ...extCfg,
          enabled: on,
          memorySlot: { ...(extCfg.memorySlot || {}), enabled: true, kind: 'builtin-md', label: '自带记事本' },
          workspacePolicies: nextPols,
        },
      })
      return
    }
    const nextPols = { ...(extCfg.workspacePolicies || {}) }
    if (sKey) nextPols[sKey] = on ? 'read-write' : 'disabled'
    void updateSecConfig({
      externalMemory: {
        ...extCfg,
        enabled: on ? true : extCfg.enabled,
        workspacePolicies: nextPols,
      },
    })
  }

  const toggleSafety = (on) => {
    if (on) {
      void updateSecConfig(
        !globalSafetyOn
          ? { globalSafetyGuardEnabled: true, ...(tm.safetyGuardEnabled === false || !sessionSafetyOn ? { tacticalModes: { safetyGuardEnabled: true } } : {}) }
          : { tacticalModes: { safetyGuardEnabled: true } },
      )
      return
    }
    patch({
      tacticalMenuOpen: false,
      safetyGuardModalOpen: true,
      safetyGuardModalScope: 'session',
      safetyGuardAgreed: false,
      safetyGuardPauseWalls: activeWallCount > 0,
    })
  }

  return h(
    'div',
    { className: 'dnb-tactical-pop' },
    h(
      'div',
      { className: 'dnb-tactical-head' },
      h('span', { style: { fontSize: 12, fontWeight: 600, color: 'var(--dnb-text)', display: 'inline-flex', alignItems: 'center', gap: 6 } },
        h(Icon, { name: 'sliders', size: 13, style: { color: 'var(--dnb-accent)' } }),
        bi('控制面板', 'Control Panel')),
      h('button', {
        type: 'button',
        className: 'dnb-icon-btn',
        style: { width: 20, height: 20 },
        onClick: () => patch({ tacticalMenuOpen: false }),
      }, h(Icon, { name: 'x', size: 12 })),
    ),
    h(
      'div',
      { className: 'dnb-tactical-body' },

      // Section 1: Unified Context Compaction Card (3-way mutually exclusive: 🧊 Cold / ✦ Smart / 📏 Quota)
      h(
        'div',
        {
          className: 'dnb-tactical-row',
          'data-cui-tactical-compact-card': '1',
          'data-cui-tactical-cold-row': '1',
          style: { flexDirection: 'column', alignItems: 'stretch', gap: 7 },
        },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
          h(
            'div',
            { style: { flex: 1, minWidth: 0 } },
            h('div', { style: { fontSize: 12, fontWeight: 500, color: compactMasterOn ? 'var(--dnb-accent)' : 'var(--dnb-text)', display: 'flex', alignItems: 'center', gap: 6 } },
              h(Icon, { name: 'layers', size: 12.5, style: { color: compactMasterOn ? 'var(--dnb-accent)' : 'var(--dnb-text-3)' } }),
              bi('上下文压缩', 'Context Compaction')),
            h('div', { style: { fontSize: 11, color: 'var(--dnb-text-3)', marginTop: 1, lineHeight: 1.4 } },
              activePolicy === 'off'
                ? bi('已关闭，点下方策略开启', 'Off — select a mode below')
                : activePolicy === 'cold'
                  ? bi(`🧊 冷缓存 · 闲置 ≥${coldTtlMin}m · ≥${coldMinTokK}K（${coldAutoOn ? (isChiefTier ? 'L3 自动' : `${permLabel} 仅建议`) : '仅提醒'}）`, `🧊 Cold · Idle >=${coldTtlMin}m · >=${coldMinTokK}K (${coldAutoOn ? (isChiefTier ? 'L3 Auto' : 'Suggest') : 'Suggest'})`)
                  : activePolicy === 'smart'
                    ? bi(`✦ 智选 · 收口即存档压缩${(permMode === 'advisor' || permMode === 'assistant') ? '（切 L2/L3 生效）' : ''}`, `✦ Smart · Compacts on wrap-up${(permMode === 'advisor' || permMode === 'assistant') ? ' (L2/L3)' : ''}`)
                    : (thresholdMode === 'tokens'
                        ? bi(`📏 定额 · 达 ${thresholdInputVal} 存档压缩`, `📏 Quota · Triggers at ${thresholdInputVal}`)
                        : bi(`📏 定额 · 达 ${pct}% 存档压缩`, `📏 Quota · Triggers at ${pct}%`))),
          ),
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 } },
            activePolicy === 'cold'
              ? h('button', {
                  type: 'button',
                  className: 'dnb-mini-btn',
                  'data-cui-tactical-cold-run': '1',
                  disabled: coldBusy,
                  'data-cui-tip-title': bi(coldMeta.tipTitleZh, coldMeta.tipTitleEn),
                  'data-cui-tip-meta': bi(coldMeta.tipMetaZh, coldMeta.tipMetaEn),
                  'data-cui-tip': bi(coldMeta.tipZh, coldMeta.tipEn),
                  onClick: () => void triggerTacticalColdCompact(false),
                }, coldBusy ? bi('裁剪中…', 'Trimming…') : bi('立即裁剪', 'Trim'))
              : null,
            h('div', {
              'data-cui-tip-title': bi('上下文压缩总开关', 'Context Compaction Switch'),
              'data-cui-tip': bi('总开关：支持冷缓存（推荐省钱）、智选或定额，三选一互斥防热切。', 'Master switch across Cold Cache (saves KV cache), Smart, or Quota.'),
            },
            h(Switch, {
              checked: compactMasterOn,
              onChange: v => {
                if (!v) {
                  toggleTacticalField('compactOff', true)
                } else {
                  const target = lastPolicyRef.current || 'cold'
                  if (target === 'smart') toggleTacticalField('smartCompact', true)
                  else if (target === 'threshold') toggleTacticalField('thresholdCompact', true)
                  else toggleTacticalField('coldCompact', true)
                }
              },
            })),
          ),
        ),
        h(
          'div',
          { style: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 5 } },
          h('button', {
            type: 'button',
            className: 'dnb-mini-btn',
            'data-cui-tactical-cold-mode': '1',
            'data-tone': activePolicy === 'cold' ? 'accent' : undefined,
            'data-cui-tip-title': bi(coldMeta.tipTitleZh, coldMeta.tipTitleEn),
            'data-cui-tip-meta': bi(coldMeta.tipMetaZh, coldMeta.tipMetaEn),
            'data-cui-tip': bi(coldMeta.tipZh, coldMeta.tipEn),
            style: { justifyContent: 'center', padding: '5px 7px', flexDirection: 'column', alignItems: 'flex-start', gap: 1, height: 'auto' },
            onClick: () => toggleTacticalField('coldCompact', true),
          },
            h('span', { style: { fontWeight: 600, fontSize: 11.5 } }, bi('🧊 冷缓存', '🧊 Cold')),
            h('span', { style: { fontSize: 10, opacity: 0.78, fontWeight: 400 } }, bi(coldMeta.shortDescZh, coldMeta.shortDescEn)),
          ),
          h('button', {
            type: 'button',
            className: 'dnb-mini-btn',
            'data-cui-tactical-smart-compact': '1',
            'data-tone': activePolicy === 'smart' ? 'accent' : undefined,
            'data-cui-tip-title': bi(smartMeta.tipTitleZh, smartMeta.tipTitleEn),
            'data-cui-tip-meta': bi(smartMeta.tipMetaZh, smartMeta.tipMetaEn),
            'data-cui-tip': bi(smartMeta.tipZh, smartMeta.tipEn),
            style: { justifyContent: 'center', padding: '5px 7px', flexDirection: 'column', alignItems: 'flex-start', gap: 1, height: 'auto' },
            onClick: () => toggleTacticalField('smartCompact', true),
          },
            h('span', { style: { fontWeight: 600, fontSize: 11.5 } }, bi('✦ 智选', '✦ Smart')),
            h('span', { style: { fontSize: 10, opacity: 0.78, fontWeight: 400 } }, bi(smartMeta.shortDescZh, smartMeta.shortDescEn)),
          ),
          h('button', {
            type: 'button',
            className: 'dnb-mini-btn',
            'data-cui-tactical-threshold-compact': '1',
            'data-tone': activePolicy === 'threshold' ? 'accent' : undefined,
            'data-cui-tip-title': bi(thresholdMeta.tipTitleZh, thresholdMeta.tipTitleEn),
            'data-cui-tip-meta': bi(thresholdMeta.tipMetaZh, thresholdMeta.tipMetaEn),
            'data-cui-tip': bi(thresholdMeta.tipZh, thresholdMeta.tipEn),
            style: { justifyContent: 'center', padding: '5px 7px', flexDirection: 'column', alignItems: 'flex-start', gap: 1, height: 'auto' },
            onClick: () => toggleTacticalField('thresholdCompact', true),
          },
            h('span', { style: { fontWeight: 600, fontSize: 11.5 } }, bi('📏 定额', '📏 Quota')),
            h('span', { style: { fontSize: 10, opacity: 0.78, fontWeight: 400 } }, bi(thresholdMeta.shortDescZh, thresholdMeta.shortDescEn)),
          ),
        ),
        activePolicy === 'cold'
          ? h(
              React.Fragment,
              null,
              h(
                'div',
                { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 } },
                h('button', {
                  type: 'button',
                  className: 'dnb-mini-btn',
                  'data-cui-tactical-cold-suggest': '1',
                  'data-tone': !coldAutoOn ? 'accent' : undefined,
                  'data-cui-tip-title': bi('💬 仅提醒建议', '💬 Suggest Only'),
                  'data-cui-tip-meta': bi('默认推荐', 'Default'),
                  'data-cui-tip': bi('缓存凉了只在输入框上方提示，你点再剪。', 'Shows a pill near composer when cold; trims only when clicked.'),
                  style: { justifyContent: 'center', padding: '5px 8px', flexDirection: 'column', alignItems: 'flex-start', gap: 1, height: 'auto' },
                  onClick: () => void updateSecConfig({ tacticalModes: { autoCompact: false, smartCompact: false, coldResumeEnabled: true, coldResumeAutoSilent: false } }),
                },
                  h('span', { style: { fontWeight: 600, fontSize: 11.5 } }, bi('💬 仅提醒建议', '💬 Suggest Only')),
                  h('span', { style: { fontSize: 10, opacity: 0.78, fontWeight: 400 } }, bi('你点再剪', 'Click to trim')),
                ),
                h('button', {
                  type: 'button',
                  className: 'dnb-mini-btn',
                  'data-cui-tactical-cold-auto': '1',
                  'data-tone': coldAutoOn ? 'accent' : undefined,
                  'data-cui-tip-title': bi('⚡ 到点自动裁剪', '⚡ Auto-Trim on Idle'),
                  'data-cui-tip-meta': isChiefTier ? bi('L3 生效中', 'Active in L3') : bi(`${permLabel} · 仅 L3 生效`, `${permLabel} · L3 Only`),
                  'data-cui-tip': bi('仅 L3 参谋长 + 本项开启时到点自动剪；L0–L2 只给建议。', 'Auto-trims only in L3 Chief mode; L0–L2 suggest only.'),
                  style: { justifyContent: 'center', padding: '5px 8px', flexDirection: 'column', alignItems: 'flex-start', gap: 1, height: 'auto' },
                  onClick: () => void updateSecConfig({ tacticalModes: { autoCompact: false, smartCompact: false, coldResumeEnabled: true, coldResumeAutoSilent: true } }),
                },
                  h('span', { style: { fontWeight: 600, fontSize: 11.5 } }, bi('⚡ 到点自动裁剪', '⚡ Auto on Idle')),
                  h('span', { style: { fontSize: 10, opacity: 0.78, fontWeight: 400 } },
                    isChiefTier ? bi('L3 生效中', 'Active (L3)') : bi('仅 L3 生效', 'L3 Chief Only')),
                ),
              ),
              h(
                'div',
                {
                  'data-cui-tactical-cold-autotrim': '1',
                  style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap', paddingTop: 2 },
                },
                h('span', { style: { fontSize: 11, color: 'var(--dnb-text-3)' } }, bi('闲置等待:', 'Idle TTL:')),
                h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' } },
                  CUI_TACTICAL_COLD_PRESETS.map(opt =>
                    h('button', {
                      key: opt.mins,
                      type: 'button',
                      className: 'dnb-mini-btn',
                      'data-tone': coldTtlMin === opt.mins && !coldCustomOpen ? 'accent' : undefined,
                      onClick: () => {
                        setColdCustomOpen(false)
                        setColdTtlDraft(null)
                        void updateSecConfig({ tacticalModes: { coldCacheTtlMin: opt.mins } })
                      },
                    }, bi(opt.labelZh, opt.labelEn))),
                  h('button', {
                    type: 'button',
                    className: 'dnb-mini-btn',
                    'data-tone': (coldCustomOpen || isCustomColdTtl) ? 'accent' : undefined,
                    onClick: () => setColdCustomOpen(v => !v),
                  }, isCustomColdTtl ? bi(`自定义 (${coldTtlMin}m)`, `Custom (${coldTtlMin}m)`) : bi('自定义', 'Custom')),
                  (coldCustomOpen || isCustomColdTtl)
                    ? h('input', {
                        type: 'number',
                        min: 5,
                        max: 720,
                        value: coldTtlDraft !== null ? String(coldTtlDraft) : String(coldTtlMin),
                        title: bi('输入 5–720 分钟后回车保存', 'Enter 5-720 minutes'),
                        style: {
                          width: 56,
                          height: 24,
                          borderRadius: 7,
                          border: '1px solid var(--dnb-border-strong)',
                          background: 'var(--dnb-card)',
                          color: 'var(--dnb-text)',
                          fontSize: 11.5,
                          padding: '0 6px',
                        },
                        onChange: e => setColdTtlDraft(e.target.value),
                        onKeyDown: e => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            commitColdTtl(e.currentTarget.value)
                          }
                        },
                        onBlur: e => {
                          if (coldTtlDraft !== null) commitColdTtl(e.currentTarget.value)
                          else setColdCustomOpen(false)
                        },
                      })
                    : null,
                ),
              ),
            )
          : null,
        activePolicy === 'threshold'
          ? h(
              React.Fragment,
              null,
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap', paddingTop: 2 } },
                h(
                  'div',
                  { style: { display: 'inline-flex', borderRadius: 8, overflow: 'hidden', border: '1px solid var(--dnb-border-strong)' } },
                  h('button', {
                    type: 'button',
                    style: {
                      padding: '3px 9px',
                      fontSize: 11,
                      fontWeight: 500,
                      border: 'none',
                      cursor: 'pointer',
                      background: thresholdMode === 'pct' ? 'var(--dnb-primary-bg, #2563eb)' : 'transparent',
                      color: thresholdMode === 'pct' ? 'var(--dnb-primary-fg, #fff)' : 'var(--dnb-text-2)',
                    },
                    onClick: () => toggleTacticalField('compactThresholdMode', 'pct'),
                  }, '按比例'),
                  h('button', {
                    type: 'button',
                    style: {
                      padding: '3px 9px',
                      fontSize: 11,
                      fontWeight: 500,
                      border: 'none',
                      cursor: 'pointer',
                      background: thresholdMode === 'tokens' ? 'var(--dnb-primary-bg, #2563eb)' : 'transparent',
                      color: thresholdMode === 'tokens' ? 'var(--dnb-primary-fg, #fff)' : 'var(--dnb-text-2)',
                    },
                    onClick: () => toggleTacticalField('compactThresholdMode', 'tokens'),
                  }, '按 Token 数'),
                ),
                thresholdMode === 'pct'
                  ? h(
                      'div',
                      { style: { display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' } },
                      pctPresetList.map(opt =>
                        h('button', {
                          key: opt.val,
                          type: 'button',
                          className: 'dnb-mini-btn',
                          'data-tone': pct === opt.val && !view.compactCustomOpen ? 'accent' : undefined,
                          onClick: () => {
                            patch({ compactCustomOpen: false })
                            toggleTacticalField('compactThresholdPct', opt.val)
                          },
                        }, opt.label)),
                      h('button', {
                        type: 'button',
                        className: 'dnb-mini-btn',
                        'data-tone': (view.compactCustomOpen || isCustomPct) ? 'accent' : undefined,
                        onClick: () => patch({ compactCustomOpen: !view.compactCustomOpen }),
                      }, isCustomPct ? `自定义 (${pct}%)` : '自定义'),
                      (view.compactCustomOpen || isCustomPct)
                        ? h('input', {
                            type: 'number',
                            min: 10,
                            max: 95,
                            value: view.compactPctDraft !== undefined && view.compactPctDraft !== null ? String(view.compactPctDraft) : String(pct),
                            title: '输入 10–95 之间的百分比后回车保存',
                            style: {
                              width: 56,
                              height: 24,
                              borderRadius: 7,
                              border: isLowPctThreshold ? '1px solid var(--dnb-amber)' : '1px solid var(--dnb-border-strong)',
                              background: 'var(--dnb-card)',
                              color: 'var(--dnb-text)',
                              fontSize: 11.5,
                              padding: '0 6px',
                            },
                            onChange: e => patch({ compactPctDraft: e.target.value }),
                            onKeyDown: e => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                const v = Number(e.currentTarget.value)
                                patch({ compactPctDraft: null, compactCustomOpen: false })
                                if (Number.isFinite(v)) toggleTacticalField('compactThresholdPct', v)
                              }
                            },
                            onBlur: e => {
                              const v = Number(e.currentTarget.value)
                              patch({ compactPctDraft: null })
                              if (Number.isFinite(v) && v !== pct) toggleTacticalField('compactThresholdPct', v)
                            },
                          })
                        : null,
                    )
                  : h(
                      'div',
                      { style: { display: 'flex', alignItems: 'center', gap: 6 } },
                      h('input', {
                        type: 'text',
                        value: thresholdInputVal,
                        placeholder: '比如 1M 或 64（默认单位 K）',
                        title: '填 1M 就是 1M tokens；不写单位默认是 K（比如 64 就是 64K）；低于 32K 会提醒',
                        style: {
                          width: 112,
                          height: 26,
                          borderRadius: 8,
                          border: isLowTokenThreshold ? '1px solid var(--dnb-amber)' : '1px solid var(--dnb-border-strong)',
                          background: 'var(--dnb-card)',
                          color: 'var(--dnb-text)',
                          fontSize: 11.5,
                          padding: '0 8px',
                        },
                        onChange: e => patch({ compactInputDraft: e.target.value }),
                        onKeyDown: e => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            commitTokenThresholdInput(e.currentTarget.value)
                          }
                        },
                        onBlur: e => {
                          if (view.compactInputDraft !== null && view.compactInputDraft !== undefined) {
                            commitTokenThresholdInput(e.currentTarget.value)
                          }
                        },
                      }),
                      h('button', {
                        type: 'button',
                        className: 'dnb-mini-btn',
                        'data-tone': 'accent',
                        onClick: () => commitTokenThresholdInput(thresholdInputVal),
                      }, '应用'),
                    ),
              ),
              (isLowTokenThreshold || isLowPctThreshold || view.compactLowWarning)
                ? h('div', {
                    style: {
                      fontSize: 10.5,
                      color: 'var(--dnb-amber, #f3be6d)',
                      background: 'var(--dnb-amber-soft, rgba(245, 158, 11, 0.1))',
                      border: '1px solid var(--dnb-border)',
                      borderRadius: 8,
                      padding: '4px 8px',
                    },
                  }, isLowTokenThreshold
                    ? `阈值 ${tm.compactThresholdInput || '低于 32K'} 偏小（建议至少 32K）`
                    : (view.compactLowWarning
                        ? view.compactLowWarning
                        : `阈值 ${pct}% 偏低，建议设在 30%–80%`))
                : null,
            )
          : null,
        coldFeedback && coldFeedback.text
          ? h(
              'div',
              {
                'data-cui-tactical-cold-feedback': '1',
                style: {
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 6,
                  fontSize: 10.5,
                  lineHeight: 1.45,
                  padding: '5px 8px',
                  borderRadius: 8,
                  border: '1px solid var(--dnb-border-strong)',
                  background: coldFeedback.tone === 'err'
                    ? 'rgba(239, 68, 68, 0.10)'
                    : (coldFeedback.tone === 'warn' ? 'rgba(245, 158, 11, 0.10)' : 'rgba(56, 189, 248, 0.08)'),
                  color: 'var(--dnb-text-2)',
                },
              },
              h('span', { style: { minWidth: 0, flex: 1 } }, coldFeedback.text),
              coldFeedback.canForce
                ? h('button', {
                    type: 'button',
                    className: 'dnb-mini-btn',
                    'data-tone': 'accent',
                    disabled: coldBusy,
                    onClick: () => void triggerTacticalColdCompact(true),
                  }, bi('仍要强压', 'Force'))
                : null,
              h('button', {
                type: 'button',
                className: 'dnb-mini-btn',
                style: { padding: '1px 5px' },
                onClick: () => setColdFeedback(null),
              }, '×'),
            )
          : null,
      ),

      // Section 2: 2x2 Quick Everyday Switches (no fine-grained tuning needed)
      h(
        'div',
        {
          'data-cui-tactical-quick-grid': '1',
          style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 },
        },
        // Card 1: Safety Block
        h(
          'div',
          {
            className: 'dnb-tactical-row',
            style: {
              padding: '7px 9px',
              ...(effectiveSafetyOn ? {} : { borderColor: 'rgba(242, 139, 136, 0.45)', background: 'rgba(242, 139, 136, 0.08)' }),
            },
            'data-cui-tip-title': bi('🛡️ 安全拦截总闸', '🛡️ Safety Guardrails'),
            'data-cui-tip': bi(
              `自动拦截删文件、越权改项目外文件、读密钥等危险操作${totalWallCount ? `（自定义规则 ${activeWallCount}/${totalWallCount} 条）` : ''}。关闭前需二次确认。`,
              'Blocks dangerous deletes, outside-repo writes & secret leaks automatically.',
            ),
          },
          h(
            'div',
            { style: { flex: 1, minWidth: 0 } },
            h('div', { style: { fontSize: 11.5, fontWeight: 550, color: effectiveSafetyOn ? 'var(--dnb-sage, #63d1b0)' : 'var(--dnb-coral, #f28b88)', display: 'flex', alignItems: 'center', gap: 5 } },
              h(Icon, { name: effectiveSafetyOn ? 'shieldCheck' : 'shieldOff', size: 12 }),
              bi('安全拦截', 'Safety')),
            h('div', { style: { fontSize: 10, color: effectiveSafetyOn ? 'var(--dnb-text-3)' : 'var(--dnb-coral)', marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } },
              effectiveSafetyOn
                ? (totalWallCount ? bi(`守护中 · ${activeWallCount}/${totalWallCount}规`, `On · ${activeWallCount}/${totalWallCount}`) : bi('危险自动拦', 'Auto block'))
                : (!globalSafetyOn ? bi('全局已关', 'Global off') : bi('本局已关', 'Session off'))),
          ),
          h(Switch, {
            checked: effectiveSafetyOn,
            tone: effectiveSafetyOn ? undefined : 'red',
            onChange: toggleSafety,
          }),
        ),
        // Card 2: Long-term Memory
        h(
          'div',
          {
            className: 'dnb-tactical-row',
            style: { padding: '7px 9px' },
            'data-cui-tip-title': bi('🧠 长期记忆（0字节隔离）', '🧠 Long-term Memory'),
            'data-cui-tip': bi('跨对话记住偏好、红线与经验，保存在助手独立记忆库，不占用主对话上下文。', 'Cross-session memory vault isolated from @lead context.'),
          },
          h(
            'div',
            { style: { flex: 1, minWidth: 0 } },
            h('div', { style: { fontSize: 11.5, fontWeight: 550, color: 'var(--dnb-text)', display: 'flex', alignItems: 'center', gap: 5 } },
              h(Icon, { name: 'brain', size: 12, style: { color: extOn ? 'var(--dnb-accent)' : 'var(--dnb-text-3)' } }),
              bi('长期记忆', 'Memory'),
              h('button', {
                type: 'button',
                className: 'dnb-mini-btn',
                style: { padding: '0 4px', height: 16, fontSize: 9.5, lineHeight: 1 },
                onClick: () => patch({ tacticalMenuOpen: false, settingsOpen: false, tab: 'extmem' }),
              }, '↗')),
            h('div', { style: { fontSize: 10, color: 'var(--dnb-text-3)', marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } },
              extOn ? (curWsPol === 'read-only' ? bi('本局只读', 'Read-only') : bi('已启用', 'Active')) : bi('未开启', 'Off')),
          ),
          h(Switch, { checked: extOn, onChange: toggleExternalMem }),
        ),
        // Card 3: Verify Evidence Before Done
        h(
          'div',
          {
            className: 'dnb-tactical-row',
            style: { padding: '7px 9px' },
            'data-cui-tip-title': bi('✅ 完工前核实证据', '✅ Verify Before Done'),
            'data-cui-tip': bi('主对话宣称完成前，必须附上实跑命令输出或文件检查结果。', 'Requires command or file evidence before marking tasks complete.'),
          },
          h(
            'div',
            { style: { flex: 1, minWidth: 0 } },
            h('div', { style: { fontSize: 11.5, fontWeight: 550, color: 'var(--dnb-text)', display: 'flex', alignItems: 'center', gap: 5 } },
              h(Icon, { name: 'checkCircle', size: 12, style: { color: tm.strictVerify ? 'var(--dnb-sage)' : 'var(--dnb-text-3)' } }),
              bi('完工核实', 'Verify')),
            h('div', { style: { fontSize: 10, color: 'var(--dnb-text-3)', marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } },
              tm.strictVerify ? bi('必贴实证', 'Evidence req') : bi('默认宽松', 'Relaxed')),
          ),
          h(Switch, { checked: Boolean(tm.strictVerify), onChange: v => toggleTacticalField('strictVerify', v) }),
        ),
        // Card 4: Concise Brief Mode
        h(
          'div',
          {
            className: 'dnb-tactical-row',
            style: { padding: '7px 9px' },
            'data-cui-tip-title': bi('📝 极简汇报模式', '📝 Concise Brief'),
            'data-cui-tip': bi('进度总结只讲结论要点与下一步，过滤套话和冗余参数。', 'Summarizes progress cleanly in points without boilerplate.'),
          },
          h(
            'div',
            { style: { flex: 1, minWidth: 0 } },
            h('div', { style: { fontSize: 11.5, fontWeight: 550, color: 'var(--dnb-text)', display: 'flex', alignItems: 'center', gap: 5 } },
              h(Icon, { name: 'alignLeft', size: 12, style: { color: tm.conciseBrief ? 'var(--dnb-accent)' : 'var(--dnb-text-3)' } }),
              bi('极简汇报', 'Concise')),
            h('div', { style: { fontSize: 10, color: 'var(--dnb-text-3)', marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } },
              tm.conciseBrief ? bi('大白话要点', 'Clean prose') : bi('完整模板', 'Detailed')),
          ),
          h(Switch, { checked: Boolean(tm.conciseBrief), onChange: v => toggleTacticalField('conciseBrief', v) }),
        ),
      ),

      // Section 3: Collapsible Advanced Controls Group (fine-grained tuning: Intervention, Thinking Effort, Disclaimers)
      h(
        'div',
        { style: { marginTop: 2 } },
        h('button', {
          type: 'button',
          className: 'dnb-text-filter-btn',
          'data-cui-tactical-advanced-toggle': '1',
          style: { width: '100%', justifyContent: 'space-between', padding: '5px 8px', fontSize: 11, borderRadius: 8, background: 'var(--dnb-surface-sub, rgba(128,128,128,0.06))' },
          onClick: () => patch({ tacticalAdvancedOpen: !view.tacticalAdvancedOpen }),
        },
          h('span', { style: { fontWeight: 550, color: 'var(--dnb-text-2)' } },
            view.tacticalAdvancedOpen
              ? bi('▾ 高级控制选项（强介入 / 思考强度 / 注意事项）', '▾ Advanced Controls (Intervention / Effort / Notes)')
              : bi('▸ 高级控制选项（强介入 / 思考强度 / 注意事项）', '▸ Advanced Controls (Intervention / Effort / Notes)')),
          h('span', {
            style: {
              fontSize: 10,
              color: tm.intervention ? 'var(--dnb-amber)' : 'var(--dnb-text-3)',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            },
          },
            `⚡${tm.intervention ? (isUnlimitedTurns ? '∞' : `${maxTurns}轮`) : '关'} · 思考:${effortShort}`),
        ),
        view.tacticalAdvancedOpen
          ? h(
              'div',
              { style: { display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 } },
              // Advanced 1: Intervention + Max Turns Stepper
              h(
                'div',
                { className: 'dnb-tactical-row', 'data-cui-tactical-intervention-row': '1' },
                h(
                  'div',
                  { style: { flex: 1, minWidth: 0 } },
                  h('div', { style: { fontSize: 12, fontWeight: 500, color: tm.intervention ? 'var(--dnb-amber, #f3be6d)' : 'var(--dnb-text)', display: 'flex', alignItems: 'center', gap: 6 } },
                    h(Icon, { name: 'zap', size: 12.5, style: { color: tm.intervention ? 'var(--dnb-amber)' : 'var(--dnb-text-3)' } }),
                    '强介入（权限越高，管得越直接）'),
                  h('div', { style: { fontSize: 11, color: 'var(--dnb-text-3)', marginTop: 1 } },
                    INTERVENTION_TIER_DESC[permMode] || INTERVENTION_TIER_DESC.advisor),
                ),
                h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 } },
                  h(
                    'div',
                    { className: 'dnb-stepper', title: '最多连续推动多少轮（降到 1 轮后再点「-」可改为不限轮数）' },
                    h('button', {
                      type: 'button',
                      disabled: isUnlimitedTurns,
                      style: isUnlimitedTurns ? { opacity: 0.35, cursor: 'not-allowed' } : undefined,
                      title: isUnlimitedTurns ? '现在是不限轮数' : (maxTurns <= 1 ? '再点一次会弹窗确认开启不限轮数' : '减少轮数上限'),
                      onClick: () => {
                        if (isUnlimitedTurns) return
                        toggleTacticalField('maxInterventionTurns', maxTurns <= 1 ? 0 : maxTurns - 1)
                      },
                    }, '-'),
                    h('span', { style: isUnlimitedTurns ? { color: 'var(--dnb-accent)', fontWeight: 600 } : undefined }, isUnlimitedTurns ? '∞' : `${maxTurns}轮`),
                    h('button', {
                      type: 'button',
                      disabled: !isUnlimitedTurns && maxTurns >= 30,
                      style: (!isUnlimitedTurns && maxTurns >= 30) ? { opacity: 0.35, cursor: 'not-allowed' } : undefined,
                      onClick: () => {
                        if (isUnlimitedTurns) toggleTacticalField('maxInterventionTurns', 1)
                        else toggleTacticalField('maxInterventionTurns', Math.min(30, maxTurns + 1))
                      },
                    }, '+'),
                  ),
                  h(Switch, { checked: Boolean(tm.intervention), onChange: v => toggleTacticalField('intervention', v) }),
                ),
              ),
              // Advanced 2: Thinking Effort Fan Gauge + Team Effort Mode
              h(
                'div',
                { className: 'dnb-tactical-row', 'data-cui-tactical-effort-row': '1', style: { flexDirection: 'column', alignItems: 'stretch', gap: 6 } },
                h('div', { style: { fontSize: 12, fontWeight: 500, color: 'var(--dnb-text)', display: 'flex', alignItems: 'center', gap: 6 } },
                  h(Icon, { name: 'sparkles', size: 12.5, style: { color: 'var(--dnb-accent)' } }),
                  '思考强度'),
                h(EffortFanGauge, {
                  value: meta.thinkingEffort || 'auto',
                  skin: view.uiSkin,
                  onChange: nextKey => void updateSecConfig({ thinkingEffort: nextKey }),
                }),
                (() => {
                  const teamMode = meta.teamEffortMode === 'manual' ? 'manual' : 'auto'
                  return h(
                    'div',
                    { className: 'dnb-team-effort-row' },
                    h(
                      'div',
                      { className: 'dnb-team-effort-info' },
                      h('div', { className: 'dnb-team-effort-title' }, '主对话和子代理的思考深度'),
                      h('div', { className: 'dnb-team-effort-sub' },
                        teamMode === 'manual'
                          ? '手动：助手不插手，由你自己调'
                          : '自动（默认）：助手按任务难度帮你调'),
                    ),
                    h(
                      'div',
                      { className: 'dnb-team-effort-seg', role: 'group', 'aria-label': '团队思考深度调整方式' },
                      h('button', {
                        type: 'button',
                        className: 'dnb-team-effort-btn',
                        'data-active': teamMode === 'auto' ? '1' : '0',
                        title: '自动：按任务难度帮你调主对话和子代理的思考深度',
                        onClick: () => {
                          if (teamMode !== 'auto') void updateSecConfig({ teamEffortMode: 'auto' })
                        },
                      }, '自动'),
                      h('button', {
                        type: 'button',
                        className: 'dnb-team-effort-btn',
                        'data-active': teamMode === 'manual' ? '1' : '0',
                        title: '手动：助手不再改动主对话和子代理的思考深度',
                        onClick: () => {
                          if (teamMode !== 'manual') void updateSecConfig({ teamEffortMode: 'manual' })
                        },
                      }, '手动'),
                    ),
                  )
                })(),
              ),
              // Advanced 3: Disclaimers
              h(
                'div',
                { style: { marginTop: 2 } },
                h('button', {
                  type: 'button',
                  className: 'dnb-text-filter-btn',
                  style: { width: '100%', justifyContent: 'space-between', padding: '4px 6px', fontSize: 10.5 },
                  onClick: () => patch({ chiefDisclaimerOpen: !view.chiefDisclaimerOpen }),
                },
                  h('span', null, 'ⓘ 注意事项：模型效果和规则冲突'),
                  h('span', { style: { fontSize: 10, opacity: 0.7 } }, view.chiefDisclaimerOpen ? '▴ 收起' : '▾ 展开'),
                ),
                view.chiefDisclaimerOpen
                  ? h(
                      'div',
                      { className: 'dnb-disclaimer-box', style: { marginTop: 4 } },
                      h('div', { style: { marginBottom: 4 } },
                        h('strong', null, '模型能力：'),
                        '自动检查、压缩与拦截效果取决于所选模型，不同模型差异明显。',
                      ),
                      h('div', null,
                        h('strong', null, '规则冲突：'),
                        '仓库若额外加了大量 Rules，可能与插件规则冲突导致跑偏。',
                      ),
                    )
                  : null,
              ),
            )
          : null,
      ),
    ),
  )
}
