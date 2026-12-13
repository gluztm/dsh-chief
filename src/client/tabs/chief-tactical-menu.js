/**
 * Tactical Cockpit Popover component extracted from chief-composer / chief.js.
 */
import { React, h } from '../react-runtime.js'
import { INTERVENTION_TIER_DESC, THINKING_EFFORT_OPTIONS, COMPACT_MODES_META } from '../constants.js'
import { bi } from '../i18n.js'
import { patch } from '../store.js'
import { updateSecConfig } from '../api.js'
import { Icon, Switch, EffortFanGauge } from '../components/common.js'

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
  const lastPolicyRef = React.useRef('smart')
  const activePolicy = tm.autoCompact
    ? (isSmartCompact ? 'smart' : 'threshold')
    : 'off'
  if (activePolicy !== 'off') lastPolicyRef.current = activePolicy
  const compactMasterOn = activePolicy !== 'off'
  const smartMeta = COMPACT_MODES_META.smart
  const thresholdMeta = COMPACT_MODES_META.threshold

  const effortShort = (THINKING_EFFORT_OPTIONS.find(o => o.key === (meta.thinkingEffort || 'auto')) || {}).shortLabel || '自动'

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
        'aria-label': bi('关闭控制面板', 'Close Control Panel'),
        'data-cui-tip': bi('收起控制面板', 'Close Control Panel'),
        onClick: () => patch({ tacticalMenuOpen: false }),
      }, h(Icon, { name: 'x', size: 12 })),
    ),
    h(
      'div',
      { className: 'dnb-tactical-body' },

      // Section 1: Clean Context Compaction Card (2-way active policy: ✦ Smart / 📏 Quota)
      h(
        'div',
        {
          className: 'dnb-tactical-row',
          'data-cui-tactical-compact-card': '1',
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
                ? bi('已关闭', 'Off')
                : activePolicy === 'smart'
                  ? bi(`✦ 智选 · 阶段结束自动归档压缩${(permMode === 'advisor' || permMode === 'assistant') ? '（需 L2/L3）' : ''}`, `✦ Smart · Auto-compact after milestones${(permMode === 'advisor' || permMode === 'assistant') ? ' (L2/L3)' : ''}`)
                  : (thresholdMode === 'tokens'
                      ? bi(`📏 定额 · 满 ${thresholdInputVal} 自动压缩`, `📏 Quota · Auto-compact at ${thresholdInputVal}`)
                      : bi(`📏 定额 · 满 ${pct}% 自动压缩`, `📏 Quota · Auto-compact at ${pct}%`))),
          ),
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 } },
            h('div', {
              'data-cui-tip-title': bi('上下文压缩总开关', 'Context Compaction Switch'),
              'data-cui-tip': bi('总开关：在智选压缩与定额压缩之间切换；压缩时也会顺带归档冷掉的子代理。', 'Master switch between Smart and Quota compaction; also archives idle subagents.'),
            },
            h(Switch, {
              checked: compactMasterOn,
              onChange: v => {
                if (!v) {
                  toggleTacticalField('compactOff', true)
                } else {
                  const target = lastPolicyRef.current || 'smart'
                  if (target === 'threshold') toggleTacticalField('thresholdCompact', true)
                  else toggleTacticalField('smartCompact', true)
                }
              },
            })),
          ),
        ),
        h(
          'div',
          { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 } },
          h('button', {
            type: 'button',
            className: 'dnb-mini-btn',
            'data-cui-tactical-smart-compact': '1',
            'data-tone': activePolicy === 'smart' ? 'accent' : undefined,
            'data-cui-tip-title': bi(smartMeta.tipTitleZh, smartMeta.tipTitleEn),
            'data-cui-tip-meta': bi(smartMeta.tipMetaZh, smartMeta.tipMetaEn),
            'data-cui-tip': bi(smartMeta.tipZh, smartMeta.tipEn),
            style: { justifyContent: 'center', padding: '5px 8px', flexDirection: 'column', alignItems: 'flex-start', gap: 1, height: 'auto' },
            onClick: () => toggleTacticalField('smartCompact', true),
          },
            h('span', { style: { fontWeight: 600, fontSize: 11.5 } }, bi('✦ 智选压缩', '✦ Smart Compact')),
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
            style: { justifyContent: 'center', padding: '5px 8px', flexDirection: 'column', alignItems: 'flex-start', gap: 1, height: 'auto' },
            onClick: () => toggleTacticalField('thresholdCompact', true),
          },
            h('span', { style: { fontWeight: 600, fontSize: 11.5 } }, bi('📏 定额压缩', '📏 Quota Compact')),
            h('span', { style: { fontSize: 10, opacity: 0.78, fontWeight: 400 } }, bi(thresholdMeta.shortDescZh, thresholdMeta.shortDescEn)),
          ),
        ),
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
                'aria-label': bi('打开记忆页面', 'Open Memory tab'),
                'data-cui-tip': bi('前往「记忆」页查看与管理详情', 'Open the Memory tab'),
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
                      'aria-label': bi('增加轮数上限', 'Increase max turns'),
                      'data-cui-tip': isUnlimitedTurns
                        ? bi('从不限轮数切换回 1 轮上限', 'Switch from unlimited back to 1 turn')
                        : (maxTurns >= 30 ? bi('已达单次最大 30 轮上限', 'Reached 30-turn cap') : bi('增加连续推动轮数上限', 'Increase max consecutive turns')),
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
