/**
 * src/client/tabs/extmem/book-and-diary.js — 渠道 1：记忆清单/星图 (book)、情感手记 (emotion) 与用户画像 (profile)。
 * Extracted from src/client/tabs/extmem.js.
 */
import { React, h } from '../../react-runtime.js'
import { bi } from '../../i18n.js'
import { patch } from '../../store.js'
import { saveMemoryProfileApi } from '../../api.js'
import { Icon, Switch } from '../../components/common.js'
import { extMemCatMeta, ExtMemStarCanvas } from '../extmem-starfield.js'
import { ExtMemProfileView } from '../extmem-studio.js'

export const EXTMEM_DEFAULT_DRAFT = {
  enabled: false,
  memorySlot: {
    enabled: true,
    kind: 'none',
    label: '',
    endpoint: '',
    vaultPath: '',
    cordisProviderId: '',
    authEnvVar: '',
    authToken: '',
    hasAuthToken: false,
    searchTool: '',
    writeTool: '',
    retractTool: '',
    autoSyncChat: true,
    syncPreCompress: true,
    syncLeadSummary: false,
    decayHalfLifeDays: 21,
    timeoutMs: 1800,
    charBudget: 1600,
    topK: 5,
  },
  moodSlot: {
    enabled: false,
    kind: 'none',
    label: '',
    endpoint: '',
    cordisProviderId: '',
    authEnvVar: '',
    authToken: '',
    hasAuthToken: false,
    workModeAutoMute: true,
    emotionSplitView: false,
    timeoutMs: 1500,
    charBudget: 400,
  },
  embedding: {
    enabled: false,
    provider: 'openai',
    baseUrl: '',
    model: '',
    apiKeyEnv: '',
    apiKey: '',
    hasApiKey: false,
    timeoutMs: 2500,
    weight: 0.45,
  },
  autoDistill: {
    enabled: true,
    minTurns: 2,
    cooldownSec: 90,
  },
  workspacePolicies: {},
}

export function mergeExtMemTabDraft(raw) {
  const src = raw && typeof raw === 'object' ? raw : {}
  return {
    enabled: Boolean(src.enabled),
    memorySlot: { ...EXTMEM_DEFAULT_DRAFT.memorySlot, ...(src.memorySlot || {}) },
    moodSlot: { ...EXTMEM_DEFAULT_DRAFT.moodSlot, ...(src.moodSlot || {}) },
    embedding: { ...EXTMEM_DEFAULT_DRAFT.embedding, ...(src.embedding || {}) },
    autoDistill: { ...EXTMEM_DEFAULT_DRAFT.autoDistill, ...(src.autoDistill || {}) },
    workspacePolicies: { ...(src.workspacePolicies || {}) },
  }
}

export const EXTMEM_INPUT_STYLE = {
  width: '100%',
  minHeight: 34,
  padding: '6px 10px',
  fontSize: 12,
  lineHeight: 1.45,
  boxSizing: 'border-box',
}

export const EXTMEM_SAMPLE_NOTES_ZH = [
  '始终用简体中文交流，解释技术问题尽量用大白话',
  '改动重要代码或删文件前，先给我看方案不要擅自下手',
  '主对话专注执行保持精简，个人偏好与长期记事存放于参谋长侧',
]

export const EXTMEM_SAMPLE_NOTES_EN = [
  'Keep explanations plain and concise without heavy jargon',
  'Always show the plan before modifying critical files',
  'Keep @lead clean and focused; keep personal preferences on Chief only',
]

export function computeClientStats(items = [], halfLifeDays = 21) {
  const list = Array.isArray(items) ? items : []
  let pinned = 0
  let fresh = 0
  let warm = 0
  let fading = 0
  let sumVit = 0
  const byCategory = { preference: 0, rule: 0, decision: 0, lesson: 0, bond: 0 }
  for (const it of list) {
    if (!it) continue
    const cat = byCategory[it.category] !== undefined ? it.category : 'preference'
    byCategory[cat] += 1
    if (it.pinned) pinned += 1
    if (it.stage === 'fresh' || it.stage === 'pinned' || (it.vitality || 0) >= 72) fresh += 1
    else if (it.stage === 'warm' || (it.vitality || 0) >= 40) warm += 1
    else fading += 1
    sumVit += Number(it.vitality) || 80
  }
  return {
    total: list.length,
    pinned,
    fresh,
    warm,
    fading,
    avgVitality: list.length ? Math.round(sumVit / list.length) : 100,
    halfLifeDays,
    byCategory,
  }
}

export function renderExtMemBookAndDiary({ view, draft, nav, data, filters, actions }) {
  const { emotionSplitActive, subTab, setSubTab, bookDisplayMode, skyMode, setSkyMode, skyResetTick } = nav
  const {
    items, itemsLoading, writable, profileData, setProfileData, profilePath, setProfilePath,
    profileLoading, distillingNow, savingNote, stats, engCatOrder, emotionItems, filteredBookItems, sampleNotes,
  } = data
  const {
    bookFilterOpen, showOldMemories, setShowOldMemories, catFilter, setCatFilter,
    stageFilter, setStageFilter, bookSearch, setBookSearch,
    newEmotionText, setNewEmotionText, editingId, setEditingId, editingText, setEditingText,
    openConsolidatedId, setOpenConsolidatedId,
  } = filters
  const {
    saveConfig, submitAddMemory, reinforceMemory, togglePinMemory, updateMemoryItem,
    forgetMemory, archiveMemory, restoreMemory, rollbackMemory, adoptMemory, handleDistillNow,
  } = actions
  return h(
    React.Fragment,
    null,
        // View 1: 记忆清单（默认极简列表 · 右上角可切换星图）
        subTab === 'book'
          ? (bookDisplayMode === 'sky'
              ? h(ExtMemStarCanvas, {
                  items,
                  writable,
                  mode: skyMode,
                  onModeChange: setSkyMode,
                  resetSignal: skyResetTick,
                  activeCategoryFilter: catFilter,
                  onCategoryFilterChange: setCatFilter,
                  sampleNotes,
                  onQuickAddSample: s => void submitAddMemory(s),
                  onReinforce: reinforceMemory,
                  onTogglePin: togglePinMemory,
                  onUpdateItem: updateMemoryItem,
                  onForget: forgetMemory,
                })
              : h(
                  'div',
                  { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
                  (() => {
                    const vData = view.voiceInboxData || null
                    const vPendingCount = vData ? (Number(vData.pendingCount) || 0) : 0
                    if (!vPendingCount) return null
                    return h(
                      'div',
                      {
                        className: 'dnb-strip-bar',
                        style: { '--dnb-strip-color': 'var(--dnb-accent)', padding: '6px 10px' },
                      },
                      h('span', { style: { fontSize: 11.5, color: 'var(--dnb-text-2)', display: 'inline-flex', alignItems: 'center', gap: 6 } },
                        h(Icon, { name: 'mic', size: 12.5, style: { color: 'var(--dnb-accent)' } }),
                        bi(`🎙️ 有 ${vPendingCount} 条待整理语音手记`, `${vPendingCount} pending voice note(s)`)),
                      h('button', {
                        type: 'button',
                        className: 'dnb-mini-btn',
                        'data-tone': 'accent',
                        onClick: () => patch({ tab: 'archive', archiveTabScope: 'notes' }),
                      }, bi('去资料·手记查看 →', 'Open Notes →')),
                    )
                  })(),
                  // 极简用户画像概览卡
                  (() => {
                    const secMap = (profileData && profileData.sections) || {}
                    const summaryLines = []
                    for (const k of ['communication', 'engineering', 'traits', 'salutation', 'projects']) {
                      const arr = Array.isArray(secMap[k]) ? secMap[k] : []
                      const joined = arr.map(r => String((r && r.text) || '').trim()).filter(Boolean).join('；').replace(/[\r\n]+/g, '；')
                      if (!joined) continue
                      summaryLines.push(joined.length > 72 ? `${joined.slice(0, 72)}…` : joined)
                      if (summaryLines.length >= 3) break
                    }
                    return h(
                      'div',
                      { className: 'dnb-extmem-profile-mini dnb-hover-reveal-parent' },
                      h(
                        'div',
                        { className: 'dnb-extmem-profile-mini-head' },
                        h('span', { style: { fontSize: 13, fontWeight: 500, color: 'var(--dnb-text)' } },
                          bi('助手对你的了解', 'What Chief Knows')),
                        h('button', {
                          type: 'button',
                          className: 'dnb-docs-old-link dnb-hover-reveal-action',
                          style: { padding: '1px 5px', fontSize: 12, color: 'var(--dnb-accent)' },
                          onClick: () => setSubTab('profile'),
                        }, bi('编辑', 'Edit')),
                      ),
                      summaryLines.length > 0
                        ? h(
                            'ul',
                            { className: 'dnb-extmem-profile-mini-list' },
                            summaryLines.map((line, i) => h('li', { key: i }, line)),
                          )
                        : h('div', { style: { fontSize: 12.5, color: 'var(--dnb-text-3)', lineHeight: 1.55 } },
                            bi('对话中会自动记住你的偏好，也可点右上角「编辑」补充。',
                              'Preferences distill here as you chat, or click Edit to customize.')),
                    )
                  })(),
                  (items.length > 0 && (bookFilterOpen || String(bookSearch || '').trim() || catFilter !== 'all' || stageFilter !== 'all'))
                    ? h(
                        'div',
                        { className: 'dnb-extmem-capture', style: { gap: 8 } },
                        h(
                          'div',
                          { style: { display: 'flex', gap: 7, alignItems: 'center', flexWrap: 'wrap' } },
                          h('input', {
                            className: 'dnb-input',
                            style: { ...EXTMEM_INPUT_STYLE, flex: '1 1 160px' },
                            placeholder: bi('检索关键词…', 'Filter notes…'),
                            value: bookSearch,
                            onChange: e => setBookSearch(e.target.value),
                          }),
                          [
                            { key: 'all', label: bi('全部', 'All') },
                            { key: 'pinned', label: bi('常驻', 'Pinned') },
                            { key: 'fading', label: bi('渐淡', 'Fading') },
                          ].map(sf =>
                            h('button', {
                              key: sf.key,
                              type: 'button',
                              className: 'dnb-mini-btn',
                              'data-tone': stageFilter === sf.key ? 'accent' : undefined,
                              onClick: () => setStageFilter(sf.key),
                            }, sf.label)),
                        ),
                        h(
                          'div',
                          { className: 'dnb-extmem-cat-pills' },
                          h('button', {
                            type: 'button',
                            className: 'dnb-extmem-cat-pill',
                            'data-active': catFilter === 'all' ? '1' : '0',
                            onClick: () => setCatFilter('all'),
                          }, `${bi('全部', 'All')} (${emotionSplitActive ? (stats.total - emotionItems.length) : stats.total})`),
                          engCatOrder.map(cat => {
                            const m = extMemCatMeta(cat)
                            const cnt = stats.byCategory[cat] || 0
                            return h('button', {
                              key: cat,
                              type: 'button',
                              className: 'dnb-extmem-cat-pill',
                              style: { '--cat-color': m.color },
                              'data-active': catFilter === cat ? '1' : '0',
                              onClick: () => setCatFilter(catFilter === cat ? 'all' : cat),
                            }, h('span', { className: 'dnb-extmem-cat-dot' }), `${bi(m.labelZh, m.labelEn)} ${cnt}`)
                          }),
                        ),
                      )
                    : null,

              !writable
                ? h('div', { style: { fontSize: 11.5, color: 'var(--dnb-text-3)', padding: '8px 11px', borderRadius: 9, border: '1px solid var(--dnb-border)', background: 'var(--dnb-surface-sub)' } },
                    bi('当前为只读共享目录，如需直接增改请切回「自带记事本」。',
                      'Read-only vault. Switch to Built-in Notebook under Setup to edit directly.'))
                : null,

              itemsLoading && items.length === 0
                ? h('div', { style: { fontSize: 12, color: 'var(--dnb-text-3)', padding: 18, textAlign: 'center' } }, bi('正在读取记忆列表…', 'Loading memories…'))
                : (() => {
                    const activeBookItems = filteredBookItems.filter(it => it && it.status !== 'archived' && !it.supersededBy)
                    const oldBookItems = filteredBookItems.filter(it => it && (it.status === 'archived' || it.supersededBy))
                    return h(
                      React.Fragment,
                      null,
                      activeBookItems.length > 0
                        ? h(
                            'div',
                            { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
                            h('div', { style: { fontSize: 11.5, fontWeight: 600, color: 'var(--dnb-text-3)', padding: '2px 2px 0' } },
                              bi(`记住的要点 (${activeBookItems.length})`, `Remembered Points (${activeBookItems.length})`)),
                            activeBookItems.map((it, idx) => {
                              const m = extMemCatMeta(it.category)
                              const isEdit = editingId && editingId === it.id
                              return h(
                                'div',
                                {
                                  key: it.id || idx,
                                  className: 'dnb-extmem-card',
                                  'data-pinned': it.pinned ? '1' : '0',
                                },
                                isEdit
                                  ? h(
                                      'div',
                                      { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
                                      h('textarea', {
                                        className: 'dnb-input',
                                        rows: 2,
                                        style: { ...EXTMEM_INPUT_STYLE, minHeight: 54 },
                                        value: editingText,
                                        onChange: e => setEditingText(e.target.value),
                                      }),
                                      h(
                                        'div',
                                        { style: { display: 'flex', gap: 6, justifyContent: 'flex-end' } },
                                        h('button', {
                                          type: 'button',
                                          className: 'dnb-mini-btn',
                                          onClick: () => setEditingId(''),
                                        }, bi('取消', 'Cancel')),
                                        h('button', {
                                          type: 'button',
                                          className: 'dnb-primary-btn',
                                          style: { height: 28, padding: '0 12px', fontSize: 11.5 },
                                          disabled: !editingText.trim(),
                                          onClick: async () => {
                                            await updateMemoryItem({ id: it.id, text: editingText.trim() })
                                            setEditingId('')
                                          },
                                        }, bi('保存', 'Save')),
                                      ),
                                    )
                                  : h('div', { style: { fontSize: 13.5, color: 'var(--dnb-text)', lineHeight: 1.6, wordBreak: 'break-word' } },
                                      it.text || it.preview),
                                h(
                                  'div',
                                  { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' } },
                                  h(
                                    'div',
                                    { style: { display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' } },
                                    h('span', { style: { fontSize: 11.5, color: 'var(--dnb-text-3)' } }, bi(m.labelZh, m.labelEn)),
                                    h('span', {
                                      className: 'dnb-acc-badge',
                                      style: { fontSize: 10, color: '#10b981', borderColor: 'rgba(16,185,129,0.35)' },
                                    }, bi('活跃', 'Active')),
                                    Array.isArray(it.consolidatedFrom) && it.consolidatedFrom.length > 0
                                      ? h('button', {
                                          type: 'button',
                                          className: 'dnb-mini-btn',
                                          style: { height: 20, padding: '0 6px', fontSize: 10, color: 'var(--dnb-accent)' },
                                          title: bi('点击展开整合溯源原条目', 'Expand consolidated source items'),
                                          onClick: () => setOpenConsolidatedId(openConsolidatedId === it.id ? '' : it.id),
                                        }, `整合 ${it.consolidatedFrom.length}`)
                                      : null,
                                    it.origin === 'ai'
                                      ? h('span', { className: 'dnb-acc-badge', style: { fontSize: 10, opacity: 0.85 } }, bi('AI推断', 'AI'))
                                      : null,
                                    it.pinned
                                      ? h('span', { className: 'dnb-acc-badge', 'data-tone': 'amber', style: { fontSize: 10.5 } }, bi('常驻', 'Pinned'))
                                      : null,
                                  ),
                                  writable && it.id
                                    ? h(
                                        'div',
                                        { className: 'dnb-extmem-card-actions', style: { display: 'flex', alignItems: 'center', gap: 4 } },
                                        h('button', {
                                          type: 'button',
                                          className: 'dnb-mini-btn',
                                          'data-tone': it.pinned ? 'amber' : undefined,
                                          onClick: () => void togglePinMemory(it.id, !it.pinned),
                                        }, it.pinned ? bi('取消常驻', 'Unpin') : bi('常驻', 'Pin')),
                                        h('button', {
                                          type: 'button',
                                          className: 'dnb-mini-btn',
                                          onClick: () => {
                                            setEditingId(it.id)
                                            setEditingText(it.text || it.preview || '')
                                          },
                                        }, bi('编辑', 'Edit')),
                                        h('button', {
                                          type: 'button',
                                          className: 'dnb-mini-btn',
                                          onClick: () => void rollbackMemory(it.id, it.scope || ''),
                                        }, bi('回滚', 'Rollback')),
                                        (it.origin === 'ai' && it.status !== 'archived')
                                          ? h('button', {
                                              type: 'button',
                                              className: 'dnb-mini-btn',
                                              'data-cui-adopt-sop': '1',
                                              'data-tone': 'amber',
                                              title: bi('采用这条 AI 草案/推断并升格为用户确认定论', 'Adopt this AI draft as user-confirmed rule'),
                                              onClick: () => void adoptMemory(it.id, it.scope || ''),
                                            }, bi('采用', 'Adopt'))
                                          : null,
                                        h('button', {
                                          type: 'button',
                                          className: 'dnb-mini-btn',
                                          onClick: () => void archiveMemory(it.id, it.scope || ''),
                                        }, bi('归档', 'Archive')),
                                        h('button', {
                                          type: 'button',
                                          className: 'dnb-mini-btn',
                                          style: { color: 'var(--dnb-coral, #f28b88)' },
                                          onClick: () => void forgetMemory(it.id),
                                        }, bi('忘掉', 'Delete')),
                                      )
                                    : null,
                                ),
                                (openConsolidatedId === it.id && Array.isArray(it.consolidatedFrom) && it.consolidatedFrom.length > 0)
                                  ? h(
                                      'div',
                                      { style: { marginTop: 6, padding: '6px 8px', borderRadius: 6, border: '1px solid var(--dnb-border)', background: 'var(--dnb-surface-sub, rgba(148,163,184,0.06))', display: 'flex', flexDirection: 'column', gap: 4 } },
                                      h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)' } },
                                        bi(`整合溯源 (${it.consolidatedFrom.length} 条原记忆)`, `Consolidated Sources (${it.consolidatedFrom.length})`)),
                                      it.consolidatedFrom.map(srcId => {
                                        const src = items.find(x => x && x.id === srcId) || null
                                        const srcArchived = src ? src.status === 'archived' : true
                                        return h(
                                          'div',
                                          { key: 'mem-src-' + srcId, style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, fontSize: 11 } },
                                          h('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--dnb-text-2)' } },
                                            src ? (src.text || src.preview || srcId) : srcId),
                                          h('span', { style: { fontSize: 10, color: srcArchived ? 'var(--dnb-text-3)' : '#10b981', flexShrink: 0 } },
                                            srcArchived ? bi('已归档', 'Archived') : bi('活跃', 'Active')),
                                          (writable && srcArchived)
                                            ? h('button', {
                                                type: 'button',
                                                className: 'dnb-mini-btn',
                                                style: { height: 20, fontSize: 10, flexShrink: 0 },
                                                onClick: () => void restoreMemory(srcId, (src && src.scope) || it.scope || ''),
                                              }, bi('恢复为活跃', 'Restore'))
                                            : null,
                                        )
                                      }),
                                    )
                                  : null,
                              )
                            }),
                          )
                        : h(
                            'div',
                            { className: 'dnb-extmem-card', style: { alignItems: 'center', padding: 18, textAlign: 'center' } },
                            h('div', { style: { fontSize: 12, color: 'var(--dnb-text-3)' } },
                              items.length === 0
                                ? bi('还没有记忆条目，点击下方示例或右上角「+」开始。', 'No memories yet. Tap a starter below or + above.')
                                : bi('当前筛选条件下没有匹配的记忆条目。', 'No matching memories for current filters.')),
                            items.length === 0
                              ? h(
                                  'div',
                                  { style: { display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 } },
                                  sampleNotes.map((sample, idx) =>
                                    h('button', {
                                      key: idx,
                                      type: 'button',
                                      className: 'dnb-mini-btn',
                                      onClick: () => void submitAddMemory(sample),
                                    }, `+ ${sample}`)),
                                )
                              : null,
                          ),
                      oldBookItems.length > 0
                        ? h(
                            'div',
                            { style: { display: 'flex', flexDirection: 'column', gap: 5, alignItems: 'center', paddingTop: 2 } },
                            h('button', {
                              type: 'button',
                              className: 'dnb-extmem-old-toggle',
                              onClick: () => setShowOldMemories(v => !v),
                            }, showOldMemories
                              ? bi('▾ 收起旧记录', '▾ Hide old records')
                              : bi(`查看 ${oldBookItems.length} 条旧记录`, `View ${oldBookItems.length} old record(s)`)),
                            showOldMemories
                              ? h(
                                  'div',
                                  { style: { width: '100%', display: 'flex', flexDirection: 'column', gap: 5 } },
                                  oldBookItems.map((it, oIdx) =>
                                    h(
                                      'div',
                                      { key: 'old-mem-' + (it.id || oIdx), className: 'dnb-extmem-old-row' },
                                      h('div', { style: { flex: 1, minWidth: 0 } },
                                        `${it.status === 'archived' ? '[已归档] ' : ''}${it.text || it.preview}${it.supersededBy ? ` → 已被 ${it.supersededBy} 替代` : ''}`),
                                      writable && it.id
                                        ? h(
                                            'div',
                                            { style: { display: 'flex', gap: 4, flexShrink: 0 } },
                                            h('button', {
                                              type: 'button',
                                              className: 'dnb-mini-btn',
                                              onClick: () => void restoreMemory(it.id, it.scope || ''),
                                            }, bi('恢复为活跃', 'Restore')),
                                            h('button', {
                                              type: 'button',
                                              className: 'dnb-mini-btn',
                                              style: { color: 'var(--dnb-coral, #f28b88)' },
                                              onClick: () => void forgetMemory(it.id),
                                            }, bi('清除', 'Clear')),
                                          )
                                        : null,
                                    )),
                                )
                              : null,
                          )
                        : null,
                    )
                  })(),
                ))
          : null,

        // View 2b: Optional Separated Emotion / Bond Memory Sub-View
        (subTab === 'emotion' && emotionSplitActive)
          ? h(
              'div',
              { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
              h(
                'div',
                { className: 'dnb-extmem-studio-head' },
                h('div', null,
                  h('div', { style: { fontSize: 13, fontWeight: 600, color: 'var(--dnb-text)', display: 'flex', alignItems: 'center', gap: 6 } },
                    h(Icon, { name: 'heart', size: 13, style: { color: '#e990ab' } }),
                    bi('情感与陪伴记忆（已分栏）', 'Emotion & Companion Memory')),
                  h('div', { style: { fontSize: 11, color: 'var(--dnb-text-3)', marginTop: 2 } },
                    bi('独立存放称呼与相处分寸，干正事时心境槽自动静默。',
                      'Dedicated space for relational tone and emotion plugins, cleanly separated from engineering notes.')),
                ),
                h('button', {
                  type: 'button',
                  className: 'dnb-mini-btn',
                  onClick: () => {
                    void saveConfig({
                      ...draft,
                      moodSlot: { ...draft.moodSlot, emotionSplitView: false },
                    }, bi('已合并回「记忆管理」统一展示', 'Merged Emotion view into Manage'))
                    setSubTab('book')
                  },
                }, bi('合并回记忆管理', 'Merge Back')),
              ),
              writable
                ? h(
                    'div',
                    { className: 'dnb-extmem-capture' },
                    h(
                      'div',
                      { style: { display: 'flex', gap: 8, alignItems: 'center' } },
                      h('input', {
                        className: 'dnb-input',
                        style: { ...EXTMEM_INPUT_STYLE, flex: 1 },
                        placeholder: bi('记录相处习惯、称呼彩蛋或陪伴约定（归入情感/人物约定）…', 'Add a relational note or companion preference…'),
                        value: newEmotionText,
                        onChange: e => setNewEmotionText(e.target.value),
                        onKeyDown: e => {
                          if (e.key === 'Enter' && newEmotionText.trim()) {
                            void submitAddMemory(newEmotionText.trim(), { category: 'bond' })
                            setNewEmotionText('')
                          }
                        },
                      }),
                      h('button', {
                        type: 'button',
                        className: 'dnb-primary-btn',
                        style: { minHeight: 34, padding: '0 14px', fontSize: 12, flexShrink: 0 },
                        disabled: savingNote || !newEmotionText.trim(),
                        onClick: () => {
                          void submitAddMemory(newEmotionText.trim(), { category: 'bond' })
                          setNewEmotionText('')
                        },
                      }, bi('存入情感栏', 'Save')),
                    ),
                  )
                : null,
              emotionItems.length > 0
                ? emotionItems.map((it, idx) =>
                    h(
                      'div',
                      {
                        key: it.id || idx,
                        className: 'dnb-extmem-card',
                        style: { borderLeft: '2.5px solid #e990ab' },
                      },
                      h(
                        'div',
                        { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 } },
                        h('span', { style: { fontSize: 11, fontWeight: 600, color: '#e990ab' } }, bi('情感与称呼', 'Emotion & Bond')),
                        h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)' } }, it.date || ''),
                      ),
                      h('div', { style: { fontSize: 12.2, color: 'var(--dnb-text)', lineHeight: 1.55 } }, it.text || it.preview),
                      writable && it.id
                        ? h(
                            'div',
                            { style: { display: 'flex', alignItems: 'center', gap: 5 } },
                            h('button', {
                              type: 'button',
                              className: 'dnb-mini-btn',
                              'data-tone': it.pinned ? 'amber' : undefined,
                              onClick: () => void togglePinMemory(it.id, !it.pinned),
                            }, h(Icon, { name: 'pin', size: 11 }), it.pinned ? bi('取消常驻', 'Unpin') : bi('常驻', 'Pin')),
                            h('button', {
                              type: 'button',
                              className: 'dnb-mini-btn',
                              style: { marginLeft: 'auto', color: 'var(--dnb-coral, #f28b88)' },
                              onClick: () => void forgetMemory(it.id),
                            }, h(Icon, { name: 'trash', size: 11 }), bi('忘掉', 'Delete')),
                          )
                        : null,
                    ))
                : h('div', { className: 'dnb-extmem-card', style: { padding: 18, textAlign: 'center', fontSize: 12, color: 'var(--dnb-text-3)' } },
                    bi('暂无情感记忆，可上方录入或去「接入设置」导入。',
                      'No emotion notes yet. Add one above or import from a local plugin under Setup.')),
            )
          : null,

        subTab === 'profile'
          ? h(ExtMemProfileView, {
              profile: profileData,
              profilePath,
              loading: profileLoading,
              distilling: distillingNow,
              onDistillNow: handleDistillNow,
              onSaveProfile: async nextProfile => {
                const res = await saveMemoryProfileApi(nextProfile)
                if (res && res.ok) {
                  setProfileData(res.profile || nextProfile)
                  if (res.profilePath) setProfilePath(res.profilePath)
                  patch({ notice: bi('✅ 用户画像已更新', '✅ Profile saved') })
                }
              },
            })
          : null
  )
}
