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
import { fullModelWithChannel } from '../utils.js'
import { Switch } from '../components/common.js'

export function renderCuiSessionSetup({ view, simple, save, saving, refresh, confirmAutonomy, native = false }) {
  const meta = view.chiefMeta || {}
  const catalog = view.secModelsCatalog || view.secView?.models
  const models = (Array.isArray(catalog?.models) ? catalog.models : []).filter(m => m?.ref && m.ref !== '__none__')
  const enabled = meta.sessionEnabled !== false
  const paused = meta.advisorDisabled || meta.modelRef === '__none__'
  const globalOff = meta.advisorEnabled === false
  const perm = meta.permissionMode || 'advisor'
  const choice = (key, title, hint, follow, inherited) => {
    const value = meta[key] === '__none__' ? '' : meta[key] || ''
    const display = fullModelWithChannel(value || inherited, catalog)
    return h('div', { className: 'cui-setup-field' },
      h('label', null,
        h('span', { className: 'cui-setup-title' }, title),
        h('span', { className: 'cui-setup-hint' }, hint),
        h('select', {
          'aria-label': title, 'data-setup-model': key, value,
          title: display || follow, disabled: saving,
          onChange: e => save({ [key]: e.target.value }),
        },
          h('option', { value: '' }, follow),
          value && !models.some(m => m.ref === value) && h('option', { value }, value),
          models.map(m => h('option', { key: m.ref, value: m.ref }, fullModelWithChannel(m.ref, catalog) || m.ref)),
        )),
      !value && display && h('span', { className: 'cui-setup-hint', title: inherited }, display))
  }
  const lead = catalog?.followRef || catalog?.defaultRef || meta.followModelRef || ''
  const roles = [
    ['advisor', bi('只给建议', 'Advice only'), bi('看进度、查问题，不做修改。', 'Review progress without changing anything.')],
    ['assistant', bi('帮我整理', 'Organize'), bi('整理看板和笔记，不改项目文件。', 'Update notes and boards, never project files.')],
    ['strategist', bi('执行前问我', 'Ask before acting'), bi('改文件、运行命令、派工前逐项确认。', 'Confirm file edits, commands and task dispatch individually.')],
    ...(!simple || perm === 'chief' ? [['chief', bi('自主执行', 'Act independently'), bi('可直接改文件和执行命令，仍受安全规则约束。', 'Can edit files and run commands within safety rules.')]] : []),
  ]
  const button = (text, onClick) => h('button', { type: 'button', className: 'cui-btn', disabled: saving, onClick }, text)
  if (!view.sessionId) return h('div', { className: 'cui-setup-box' }, bi('先打开一个对话，再设置模型和权限。', 'Open a chat to choose models and permissions.'))
  return h('div', { className: 'cui-setup', 'aria-busy': saving },
    h('div', { className: 'cui-setup-row' },
      h('span', { className: 'cui-setup-title' }, bi('本对话启用参谋长', 'Use Chief in this chat')),
      h(Switch, { checked: enabled, disabled: saving, ariaLabel: bi('本对话启用参谋长', 'Use Chief in this chat'), onChange: on => save({ sessionEnabled: on }) })),
    !enabled ? h('span', { className: 'cui-setup-hint' }, bi('已停用。重新开启后可选择模型和权限。', 'Off. Enable Chief to set models and permissions.')) :
    h(React.Fragment, null,
      h('section', { className: 'cui-setup-box' },
        paused && h('div', { className: 'cui-setup-row' }, bi('本对话模型已暂停', 'Paused in this chat'),
          button(bi('恢复使用', 'Resume'), () => save({ advisorDisabled: false, ...(meta.modelRef === '__none__' ? { modelRef: '' } : {}) }))),
        !paused && choice('modelRef', bi('参谋模型（日常）', 'Chief model (Daily)'), bi('平时问答、看进度和总结。', 'Answers questions and plans the next steps.'), bi('跟随主对话', 'Follow main chat'), lead),
        globalOff && h('div', { className: 'cui-setup-field' },
          h('span', { className: 'cui-setup-title' }, bi('独立复核已全局关闭', 'Reviews are off globally')),
          !native && button(bi('为所有对话开启复核', 'Enable reviews for all chats'), () => save({ advisorEnabled: true }))),
        !paused && !globalOff && choice('advisorModelRef', bi('复核模型（只读）', 'Review model (Read-only)'), bi('独立查风险和遗漏，不改文件。', 'Independently checks risks and omissions. Read-only.'), bi('同日常模型', 'Same as daily model'), meta.modelRef || lead),
        !paused && h('div', { className: 'cui-setup-hint' },
          bi('调用模型会消耗额度。换服务商前请确认可分享项目内容。', 'Calls use credits. Check data sharing before switching providers.'),
          !models.length && button(bi('刷新模型列表', 'Refresh models'), refresh))),
      h('fieldset', { className: 'cui-setup-box' },
        h('legend', { className: 'cui-setup-title' }, bi('允许参谋长做什么？', 'What can Chief do?')),
        roles.map(([key, name, detail]) => h('label', { key, className: 'cui-setup-option', 'data-chosen': perm === key ? '1' : '0' },
          h('input', { type: 'radio', name: native ? 'native-chief-permission' : 'panel-chief-permission', value: key, checked: perm === key, disabled: saving,
            onChange: () => (key === 'chief' && typeof confirmAutonomy === 'function') ? confirmAutonomy() : save({ permissionMode: key }) }),
          h('span', null, h('span', { className: 'cui-setup-title' }, name),
            h('span', { className: 'cui-setup-hint' }, detail)))),
        h('span', { className: 'cui-setup-hint' }, bi('主对话权限由 DSH 单独管理。', 'DSH manages main chat permissions separately.')))))
}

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
    hintZh: '默认：精简模式自动大屏，专家模式自动右侧栏，随时可手动切换',
    hintEn: 'Default: Full page in Simple mode, sidebar in Expert mode; toggle anytime',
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
        bi('参谋长称呼（所有对话）', 'Chief Name (private to you, global across chats)'),
      ),
      h(
        'div',
        { style: { display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' } },
        h('input', {
          className: 'dnb-input',
          style: { flex: '1 1 100%', minWidth: 0, height: 30, fontSize: 12 },
          maxLength: 24,
          placeholder: bi('输入昵称', 'Name your Chief (e.g. Jarvis, Nova)…'),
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
        { className: 'dnb-seg cui-setup-language' },
        CUI_SETTINGS_LANG_OPTIONS.map(opt =>
          h('button', {
            key: opt.key,
            type: 'button',
            className: 'dnb-seg-btn',
            style: { padding: '4px 2px', fontSize: 11 },
            'data-active': uiLangVal === opt.key ? '1' : '0',
            onClick: () => onSelect(opt.key),
          }, bi(opt.nativeZh, opt.en)),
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
          bi('新对话默认参谋长模型', 'Default Chief model for new chats'),
        ),
        h(
          isPanel ? 'div' : 'span',
          { className: isPanel ? undefined : 'cui-ns-hint', style: isPanel ? { fontSize: 10.5, color: 'var(--dnb-text-3)' } : undefined },
          bi('未单独选过参谋长模型的对话使用此设置。顾问可在对话中另选。', 'Applies to chats without a Chief model override. Choose an Advisor separately per chat.'),
        ),
      ),
      h(
        'select',
        {
          className: isPanel ? 'dnb-select' : 'cui-ns-select',
          style: isPanel ? { maxWidth: 195, height: 26, fontSize: 11 } : undefined,
          'data-cui-advisor-default-model': '1',
          'aria-label': bi('新对话默认参谋长模型', 'Default Chief model for new chats'),
          value: String(meta.advisorDefaultModelRef || ''),
          onChange: e => void onSave(
            { advisorScope: 'global', advisorDefaultModelRef: e.target.value },
            '已保存默认参谋长模型',
            'Default Chief model saved',
          ),
        },
        h('option', { value: '' }, bi('✦ 跟随主对话模型', '✦ Follow main chat model')),
        meta.advisorDefaultModelRef && !modelsList.some(m => m.ref === meta.advisorDefaultModelRef)
          ? h('option', { key: String(meta.advisorDefaultModelRef), value: String(meta.advisorDefaultModelRef) }, String(meta.advisorDefaultModelRef))
          : null,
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
