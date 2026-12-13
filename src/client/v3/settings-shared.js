/**
 * src/client/v3/settings-shared.js — 原生设置页与侧栏设置页共用的纯粹渲染辅助
 *
 * 【核心职责】
 *   收敛 `v3/settings-section.js`（DSH 原生设置页）与 `tabs/settings.js`（工作台设置页签）
 *   中完全重合的 5 组配置表单，避免双处修改不同步。
 *
 * 【重要约定】
 *   - 导出为纯渲染函数（非 React Function Component），确保节点门禁 `findNode` 可直接遍历到全部 DOM 属性。
 *   - 全部顶层声明统一带 `CUI_SETTINGS_*` / `renderCui*` 前缀，严禁 `export let` / `export var`。
 */

import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { Switch } from '../components/common.js'

export const CUI_SETTINGS_LANG_OPTIONS = [
  { key: 'auto', panelZh: '自动 Auto', nativeZh: '自动', en: 'Auto' },
  { key: 'zh', panelZh: '简体中文', nativeZh: '简体中文', en: '简体中文' },
  { key: 'en', panelZh: 'English', nativeZh: 'English', en: 'English' },
]

export const CUI_SETTINGS_PLACEMENT_OPTIONS = [
  {
    key: 'both',
    panelZh: '右侧栏 + 主页面',
    panelEn: 'Sidebar + Main Tab',
    nativeZh: '右侧栏 + 主页面',
    nativeEn: 'Sidebar + Main',
    hintZh: '默认。边聊边看或大屏整理随时切',
    hintEn: 'Best of both worlds',
  },
  {
    key: 'topTab',
    panelZh: '仅主页面',
    panelEn: 'Main Tab Only',
    nativeZh: '仅主页面（不占侧栏）',
    nativeEn: 'Main Tab Only',
    hintZh: '对话顶栏「助手」标签页进入',
    hintEn: 'Keeps sidebars clean',
  },
  {
    key: 'sidebar',
    panelZh: '仅右侧栏',
    panelEn: 'Sidebar Only',
    nativeZh: '仅右侧栏',
    nativeEn: 'Sidebar Only',
    hintZh: '始终作为右侧伴随边栏存在',
    hintEn: 'Compact sidekick dock',
  },
]

export const CUI_SETTINGS_TOKEN_CAPS = [
  { val: 100_000, zh: '100K', en: '100K' },
  { val: 300_000, zh: '300K', en: '300K' },
  { val: 500_000, zh: '500K', en: '500K' },
  { val: 1_000_000, zh: '1M', en: '1M' },
  { val: 0, zh: '不限', en: '∞' },
]

export function renderCuiNicknameEditorBlock({
  variant = 'native',
  draft = '',
  savedName = '',
  onDraftChange,
  onSave,
  onRoll,
  onReset,
  key = 'nickname-editor',
}) {
  const rollTip = bi('跨全部品牌随机抽一个昵称并切对应主题', 'Roll a nickname across all brands & sync theme')
  if (variant === 'panel') {
    return h(
      'div',
      { key },
      h(
        'div',
        { style: { fontSize: 11.5, fontWeight: 500, color: 'var(--dnb-text-2)', marginBottom: 5 } },
        bi('助手称呼（仅自己可见，全局生效，不打扰主对话）', 'Chief Name (private to you, global across chats)'),
      ),
      h(
        'div',
        { style: { display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' } },
        h('input', {
          className: 'dnb-input',
          style: { flex: 1, minWidth: 150, height: 28, fontSize: 12 },
          maxLength: 24,
          placeholder: bi('起个专属名字（如：小鲸鱼、贾维斯）…', 'Name your Chief (e.g. Jarvis, Nova)…'),
          value: draft,
          onChange: e => onDraftChange(e.target.value),
          onKeyDown: e => {
            if (e.key === 'Enter') onSave()
          },
        }),
        h('button', {
          type: 'button',
          className: 'dnb-pill',
          style: { height: 28, padding: '0 9px', fontSize: 11 },
          'data-cui-tip': rollTip,
          onClick: onRoll,
        }, bi('随一个', 'Roll')),
        h('button', {
          type: 'button',
          className: 'dnb-primary-btn',
          style: { height: 28, padding: '0 10px', fontSize: 11 },
          'data-cui-tip': bi('保存当前填写的自定义称呼', 'Save custom nickname'),
          onClick: onSave,
        }, bi('保存', 'Save')),
        savedName
          ? h('button', {
              type: 'button',
              className: 'dnb-pill',
              style: { height: 28, padding: '0 9px', fontSize: 11 },
              'data-cui-tip': bi('清除自定义名称并恢复默认助手称呼', 'Clear custom name and restore default'),
              onClick: onReset,
            }, bi('恢复默认', 'Reset'))
          : null,
      ),
    )
  }

  return h(
    'div',
    { key, className: 'cui-ns-row', style: { flexWrap: 'wrap' } },
    h(
      'div',
      { className: 'cui-ns-row-text' },
      h('span', { className: 'cui-ns-label' }, bi('自定义称呼', 'Nickname')),
      h('span', { className: 'cui-ns-hint' }, bi('全局生效且仅自己可见；特定品牌昵称会联动对应主题。', 'Private across chats; brand nicknames auto-pair matching themes.')),
    ),
    h(
      'div',
      { className: 'cui-ns-input-row' },
      h('input', {
        className: 'cui-ns-input',
        maxLength: 24,
        placeholder: bi('如：小鲸鱼、贾维斯…', 'e.g. Chief, Jarvis…'),
        value: draft,
        onChange: e => onDraftChange(e.target.value),
        onKeyDown: e => {
          if (e.key === 'Enter') onSave()
        },
      }),
      h('button', {
        type: 'button',
        className: 'cui-ns-chip',
        'data-cui-tip': rollTip,
        onClick: onRoll,
      }, bi('随一个', 'Roll')),
      h('button', {
        type: 'button',
        className: 'cui-ns-chip',
        'data-active': '1',
        'data-cui-tip': bi('保存当前填写的自定义称呼', 'Save custom nickname'),
        onClick: onSave,
      }, bi('保存', 'Save')),
      savedName
        ? h('button', {
            type: 'button',
            className: 'cui-ns-chip',
            'data-cui-tip': bi('恢复默认助手称呼', 'Restore default nickname'),
            onClick: onReset,
          }, bi('重置', 'Reset'))
        : null,
    ),
  )
}

export function renderCuiLanguageSelectorBlock({
  variant = 'native',
  uiLangVal = 'auto',
  onSelect,
  key = 'lang-selector',
}) {
  if (variant === 'panel') {
    return h(
      'div',
      {
        key,
        style: {
          paddingTop: 8,
          borderTop: '1px solid var(--dnb-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexWrap: 'wrap',
        },
      },
      h('span', { style: { fontSize: 11.5, fontWeight: 500, color: 'var(--dnb-text-2)' } },
        bi('界面语言 / Language', 'Interface Language / 语言')),
      h(
        'div',
        { className: 'dnb-seg', style: { padding: 2 } },
        CUI_SETTINGS_LANG_OPTIONS.map(opt =>
          h('button', {
            key: opt.key,
            type: 'button',
            className: 'dnb-seg-btn',
            style: { padding: '4px 9px', fontSize: 11 },
            'data-active': uiLangVal === opt.key ? '1' : '0',
            onClick: () => onSelect(opt.key),
          }, bi(opt.panelZh, opt.en)),
        ),
      ),
    )
  }

  return h(
    'div',
    { key, className: 'cui-ns-row' },
    h('span', { className: 'cui-ns-label' }, bi('界面语言', 'Interface Language')),
    h(
      'div',
      { className: 'cui-ns-chips' },
      CUI_SETTINGS_LANG_OPTIONS.map(opt =>
        h('button', {
          key: opt.key,
          type: 'button',
          className: 'cui-ns-chip',
          'data-active': uiLangVal === opt.key ? '1' : '0',
          onClick: () => onSelect(opt.key),
        }, bi(opt.nativeZh, opt.en)),
      ),
    ),
  )
}

export function renderCuiPlacementSelectorBlock({
  variant = 'native',
  placementMode = 'both',
  onSelect,
  key = 'placement-selector',
}) {
  if (variant === 'panel') {
    return h(
      'div',
      { key, className: 'dnb-seg', style: { padding: 2, marginBottom: 8 } },
      CUI_SETTINGS_PLACEMENT_OPTIONS.map(opt => {
        const label = bi(opt.panelZh, opt.panelEn)
        return h('button', {
          key: opt.key,
          type: 'button',
          className: 'dnb-seg-btn',
          style: { padding: '4px 8px', fontSize: 11.5 },
          'data-active': placementMode === opt.key ? '1' : '0',
          'data-cui-tip': bi(opt.hintZh, opt.hintEn),
          onClick: () => onSelect(opt.key, label),
        }, label)
      }),
    )
  }

  return h(
    'div',
    { key, className: 'cui-ns-grid-3' },
    CUI_SETTINGS_PLACEMENT_OPTIONS.map(opt =>
      h(
        'button',
        {
          key: opt.key,
          type: 'button',
          className: 'cui-ns-option',
          'data-active': placementMode === opt.key ? '1' : '0',
          onClick: () => onSelect(opt.key, bi(opt.nativeZh, opt.nativeEn)),
        },
        h('span', { className: 'cui-ns-radio', 'aria-hidden': 'true' }),
        h('span', { className: 'cui-ns-opt-body' },
          h('b', null, bi(opt.nativeZh, opt.nativeEn)),
          h('span', null, bi(opt.hintZh, opt.hintEn))),
      ),
    ),
  )
}

export function renderCuiAdvisorSettingsBlock({
  variant = 'native',
  meta = {},
  modelsCatalog = null,
  onSave,
  key = 'advisor-settings',
}) {
  const modelsList = (modelsCatalog && Array.isArray(modelsCatalog.models)) ? modelsCatalog.models : []
  const curTier = ['compact', 'standard', 'wide'].includes(meta.advisorContextTier) ? meta.advisorContextTier : 'standard'
  const isPanel = variant === 'panel'
  const tiers = [
    { key: 'compact', zh: '精简', en: 'Compact', tipZh: '顾问窗口：精简（最省额度）', tipEn: 'Advisor context: Compact' },
    { key: 'standard', zh: '标准', en: 'Standard', tipZh: '顾问窗口：标准（推荐）', tipEn: 'Advisor context: Standard' },
    { key: 'wide', zh: '宽窗', en: 'Wide', tipZh: '顾问窗口：宽窗（含更多近期背景）', tipEn: 'Advisor context: Wide' },
  ]

  return h(
    'div',
    {
      key,
      'data-cui-advisor-settings': '1',
      style: isPanel
        ? {
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            padding: '8px 10px',
            borderRadius: 9,
            border: '1px solid var(--dnb-border)',
            background: 'var(--dnb-fill)',
          }
        : {
            display: 'grid',
            gap: 10,
            padding: '10px 12px',
            borderRadius: 10,
            border: '1px solid var(--dnb-border)',
          },
    },
    h(
      'div',
      { className: isPanel ? 'dnb-cell' : 'cui-ns-row', style: isPanel ? { justifyContent: 'space-between', gap: 8, padding: '2px 0', borderBottom: 'none' } : undefined },
      h(
        'div',
        { className: isPanel ? undefined : 'cui-ns-row-text', style: isPanel ? { minWidth: 0 } : undefined },
        h(
          isPanel ? 'div' : 'span',
          { className: isPanel ? undefined : 'cui-ns-label', style: isPanel ? { fontSize: 12, fontWeight: 500 } : undefined },
          bi('🩺 独立顾问把关全局总开关', '🩺 Global Advisor Master Switch'),
        ),
        h(
          isPanel ? 'div' : 'span',
          {
            className: isPanel ? undefined : 'cui-ns-hint',
            style: isPanel ? { fontSize: 10.5, color: 'var(--dnb-text-3)', marginTop: 1 } : undefined,
          },
          bi('关闭会全局暂停独立复核顾问把关，但完整保留各对话原先选好的顾问模型。', 'Pauses advisor reviews globally while preserving saved per-chat model selections.'),
        ),
      ),
      h(Switch, {
        checked: meta.advisorEnabled !== false,
        tip: bi('开启/关闭全局独立顾问复核（不影响 L0–L3 权限）', 'Toggle global independent advisor reviews'),
        onChange: nextVal => void onSave(
          { advisorEnabled: Boolean(nextVal) },
          nextVal ? '全局顾问总开关已开启' : '全局顾问总开关已关闭（各对话配置已保留）',
          nextVal ? 'Global advisor enabled' : 'Global advisor paused',
        ),
      }),
    ),
    h(
      'div',
      { className: isPanel ? undefined : 'cui-ns-row', style: isPanel ? { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' } : { flexWrap: 'wrap' } },
      h(
        'div',
        { className: isPanel ? undefined : 'cui-ns-row-text', style: isPanel ? { minWidth: 0, flex: '1 1 150px' } : undefined },
        h(
          isPanel ? 'div' : 'span',
          { className: isPanel ? undefined : 'cui-ns-label', style: isPanel ? { fontSize: 11.5, fontWeight: 500, color: 'var(--dnb-text-2)' } : undefined },
          bi('全局默认顾问模型', 'Global Default Advisor Model'),
        ),
        h(
          isPanel ? 'div' : 'span',
          { className: isPanel ? undefined : 'cui-ns-hint', style: isPanel ? { fontSize: 10.5, color: 'var(--dnb-text-3)' } : undefined },
          bi('新建或未单独指定顾问的对话默认使用此处选择的模型。', 'Used by chats without a per-chat advisor override.'),
        ),
      ),
      h(
        'select',
        {
          className: isPanel ? 'dnb-select' : 'cui-ns-select',
          style: isPanel ? { maxWidth: 195, height: 26, fontSize: 11 } : undefined,
          'data-cui-advisor-default-model': '1',
          'aria-label': bi('全局默认顾问模型', 'Global Default Advisor Model'),
          value: String(meta.advisorDefaultModelRef || ''),
          onChange: e => void onSave(
            { advisorScope: 'global', advisorDefaultModelRef: e.target.value },
            '全局默认顾问模型已保存',
            'Default advisor model saved',
          ),
        },
        h('option', { value: '' }, bi('✦ 跟随主对话模型', '✦ Follow main chat model')),
        ...modelsList.map(m =>
          h('option', { key: m.ref, value: m.ref }, m.name || m.label || m.ref),
        ),
      ),
    ),
    h(
      'div',
      { className: isPanel ? undefined : 'cui-ns-row', style: isPanel ? { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' } : { flexWrap: 'wrap' } },
      h(
        'div',
        { className: isPanel ? undefined : 'cui-ns-row-text', style: isPanel ? { minWidth: 0 } : undefined },
        h(
          isPanel ? 'div' : 'span',
          { className: isPanel ? undefined : 'cui-ns-label', style: isPanel ? { fontSize: 11.5, fontWeight: 500, color: 'var(--dnb-text-2)' } : undefined },
          bi('顾问上下文窗口档位', 'Advisor Context Window'),
        ),
        h(
          isPanel ? 'div' : 'span',
          { className: isPanel ? undefined : 'cui-ns-hint', style: isPanel ? { fontSize: 10.5, color: 'var(--dnb-text-3)' } : undefined },
          bi('控制发给顾问的上下文深度（精简 / 标准 / 宽窗）。', 'Controls conversation digest depth sent to the advisor.'),
        ),
      ),
      h(
        'div',
        { className: isPanel ? 'dnb-seg' : 'cui-ns-chip-row', style: isPanel ? { padding: 2 } : undefined },
        tiers.map(t =>
          h('button', {
            key: t.key,
            type: 'button',
            className: isPanel ? 'dnb-seg-btn' : 'cui-ns-chip',
            style: isPanel ? { padding: '2px 8px', fontSize: 11 } : undefined,
            'data-advisor-tier-opt': t.key,
            'data-active': curTier === t.key ? '1' : '0',
            'data-cui-tip': bi(t.tipZh, t.tipEn),
            onClick: () => void onSave({ advisorContextTier: t.key }, t.tipZh, t.tipEn),
          }, bi(t.zh, t.en)),
        ),
      ),
    ),
    h(
      'div',
      { className: isPanel ? 'dnb-cell' : 'cui-ns-row', style: isPanel ? { justifyContent: 'space-between', gap: 8, padding: '2px 0', borderBottom: 'none' } : undefined },
      h(
        'div',
        { className: isPanel ? undefined : 'cui-ns-row-text', style: isPanel ? { minWidth: 0 } : undefined },
        h(
          isPanel ? 'div' : 'span',
          { className: isPanel ? undefined : 'cui-ns-label', style: isPanel ? { fontSize: 11.5, fontWeight: 500 } : undefined },
          bi('顾问视觉看图开关', 'Advisor Vision Screenshots'),
        ),
        h(
          isPanel ? 'div' : 'span',
          { className: isPanel ? undefined : 'cui-ns-hint', style: isPanel ? { fontSize: 10.5, color: 'var(--dnb-text-3)', marginTop: 1 } : undefined },
          bi('把关时附带报错或界面截图；纯文本模型自动降级不报错。', 'Attaches recent images during advisor review; safely degrades to text-only if unsupported.'),
        ),
      ),
      h(Switch, {
        checked: meta.advisorVision !== false,
        tip: bi('开启后，顾问复核时可一起查看报错或 UI 截图', 'Attach screenshots when the advisor supports vision'),
        onChange: nextVal => void onSave(
          { advisorVision: Boolean(nextVal) },
          nextVal ? '已开启把关带图' : '已关闭把关带图',
          nextVal ? 'Advisor vision enabled' : 'Advisor vision disabled',
        ),
      }),
    ),
  )
}

export function renderCuiManagedBudgetCapBlock({
  variant = 'native',
  maxCalls = 0,
  maxTokens = 0,
  callsDraft = null,
  onCallsDraftChange,
  onCommitCalls,
  onSelectMaxTokens,
  onResetBudget,
  key = 'managed-budget-caps',
}) {
  const isPanel = variant === 'panel'
  return h(
    React.Fragment,
    { key },
    h(
      'div',
      {
        key: `${key}-calls`,
        className: isPanel ? undefined : 'cui-ns-row',
        style: isPanel
          ? { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 6, flexWrap: 'wrap' }
          : undefined,
      },
      h(
        'span',
        {
          className: isPanel ? undefined : 'cui-ns-label',
          style: isPanel ? { fontSize: 11.5, color: 'var(--dnb-text-2)' } : undefined,
        },
        isPanel
          ? bi('每次托管最多调用几次 (0=不限)', 'Max calls per run (0=∞)')
          : bi('单轮托管调用上限 (0=不限)', 'Max managed calls per run (0=∞)'),
      ),
      isPanel
        ? h('input', {
            type: 'number',
            className: 'dnb-input',
            style: { width: 70, height: 24, textAlign: 'right', padding: '0 7px', borderRadius: 7, fontSize: 11.5 },
            min: 0,
            max: 500,
            'aria-label': bi('单轮托管调用上限', 'Max calls per run'),
            'data-cui-tip': bi('单轮后台托管最多允许模型调用次数，填 0 为不限制', 'Max model calls per managed run (0 for unlimited)'),
            value: callsDraft !== null ? callsDraft : String(maxCalls),
            onChange: e => onCallsDraftChange(e.target.value),
            onBlur: onCommitCalls,
            onKeyDown: e => {
              if (e.key === 'Enter') onCommitCalls()
            },
          })
        : h(
            'div',
            { className: 'cui-ns-input-row' },
            h('input', {
              type: 'number',
              className: 'cui-ns-input cui-ns-num',
              min: 0,
              max: 500,
              'aria-label': bi('单轮托管调用上限', 'Max managed calls per run'),
              'data-cui-tip': bi('单轮后台托管最多允许模型调用次数，填 0 为不限制', 'Max model calls per managed run (0 for unlimited)'),
              value: callsDraft !== null ? callsDraft : String(maxCalls),
              onChange: e => onCallsDraftChange(e.target.value),
              onBlur: onCommitCalls,
              onKeyDown: e => {
                if (e.key === 'Enter') onCommitCalls()
              },
            }),
            typeof onResetBudget === 'function'
              ? h('button', {
                  type: 'button',
                  className: 'cui-ns-chip',
                  'data-cui-tip': bi('清零本轮托管已用次数与 Token 计数，恢复可用', 'Reset managed run call and token counters'),
                  onClick: onResetBudget,
                }, bi('清零计数', 'Reset'))
              : null,
          ),
    ),
    h(
      'div',
      {
        key: `${key}-tokens`,
        className: isPanel ? undefined : 'cui-ns-row',
        style: isPanel
          ? { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 6, flexWrap: 'wrap' }
          : { flexWrap: 'wrap' },
      },
      h(
        'span',
        {
          className: isPanel ? undefined : 'cui-ns-label',
          style: isPanel ? { fontSize: 11.5, color: 'var(--dnb-text-2)' } : undefined,
        },
        isPanel ? bi('Token 最多用多少', 'Max Tokens') : bi('Token 上限档位', 'Max Tokens Cap'),
      ),
      h(
        'div',
        {
          className: isPanel ? undefined : 'cui-ns-chips',
          style: isPanel ? { display: 'flex', gap: 4, flexWrap: 'wrap' } : undefined,
        },
        CUI_SETTINGS_TOKEN_CAPS.map(opt => {
          const label = bi(opt.zh, opt.en)
          return h('button', {
            key: opt.zh,
            type: 'button',
            className: isPanel ? 'dnb-mini-btn' : 'cui-ns-chip',
            ...(isPanel ? { 'data-tone': maxTokens === opt.val ? 'accent' : undefined } : { 'data-active': maxTokens === opt.val ? '1' : '0' }),
            'data-cui-tip': opt.val === 0
              ? bi('不限制单轮托管 Token 用量（仍受总调用次数约束）', 'Unlimited tokens per managed run')
              : bi(`单轮托管达到 ${label} 后自动暂停并切回手动模式`, `Auto-pause managed mode after ${label} tokens`),
            onClick: () => onSelectMaxTokens(opt.val, label),
          }, label)
        }),
      ),
    ),
  )
}
