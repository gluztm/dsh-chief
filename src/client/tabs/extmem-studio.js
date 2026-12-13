/**
 * tabs/extmem-studio.js — 记忆工作台三大核心子视图：日记本、用户画像、提示词工坊
 *
 * 【边界约定】
 *   - 严格保持对 `@lead` 的 0 字节隔离（全部读取与修改只通过 `ext_mem.*` 私有接口）；
 *   - 所有顶层声明采用唯一 `ExtMem*` / `EXTMEM_*` 命名，不与其他客户端模块冲突。
 */

import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { patch } from '../store.js'
import { Icon } from '../components/common.js'
import { CuiMarkdownBody } from '../v3/markdown.js'

const EXTMEM_PROFILE_MAX_CHARS = 650

const EXTMEM_PROFILE_SECTIONS = [
  { key: 'salutation', zh: '称呼与身份', en: 'Identity & Addressing', hintZh: '例如：希望助手如何称呼你、常用系统环境与日常协作方式', hintEn: 'How Chief addresses you and your setup' },
  { key: 'communication', zh: '沟通节奏与习惯', en: 'Communication Style', hintZh: '例如：结论先行、平视交流、嫌啰嗦铺垫；明确叫停时立刻停手', hintEn: 'Tone, verbosity, plain-speak' },
  { key: 'engineering', zh: '工程偏好与红线', en: 'Tech & Rules', hintZh: '例如：凭证绝不明文回显；未经确认不执行 git 推送与发版；改动后补齐自动化验证', hintEn: 'Engineering conventions & hard rules' },
  { key: 'projects', zh: '长期项目与重心', en: 'Ongoing Projects', hintZh: '例如：当前主力仓库、长期推进的项目模块与技术栈重心', hintEn: 'Active long-running work' },
  { key: 'traits', zh: '性格印象与偏好', en: 'Traits & Tastes', hintZh: '例如：偏好的视觉与文档风格、审美倾向或日常兴趣方向', hintEn: 'Personal preferences & style' },
]

function extMemNormalizeProfileText(raw) {
  const cleaned = String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .split('\n')
    .map(line => line.replace(/^\s*[-•*]\s+/, '').trimEnd())
    .join('\n')
    .trim()
  return cleaned.length > EXTMEM_PROFILE_MAX_CHARS ? cleaned.slice(0, EXTMEM_PROFILE_MAX_CHARS) : cleaned
}

function extMemStripFragmentEnd(part) {
  return String(part || '').trim().replace(/[。！？；;.!?]+$/u, '').toLowerCase()
}

function extMemJoinProfileParts(parts) {
  let out = ''
  for (const rawPart of parts) {
    const part = String(rawPart || '').trim()
    if (!part) continue
    if (!out) {
      out = part
      continue
    }
    const lastChar = out.slice(-1)
    out += /[。！？；;\n]/.test(lastChar) ? part : `；${part}`
  }
  const trimmed = out.trim()
  return trimmed.length > EXTMEM_PROFILE_MAX_CHARS ? trimmed.slice(0, EXTMEM_PROFILE_MAX_CHARS) : trimmed
}

function extMemMergeProfileTexts(texts = []) {
  const accepted = []
  const acceptedNorm = []
  const pushUnique = chunk => {
    const clean = extMemNormalizeProfileText(chunk)
    if (!clean) return
    const key = extMemStripFragmentEnd(clean)
    if (!key) return
    for (let i = 0; i < acceptedNorm.length; i += 1) {
      if (acceptedNorm[i] === key || acceptedNorm[i].includes(key)) return
      if (key.includes(acceptedNorm[i])) {
        accepted[i] = clean
        acceptedNorm[i] = key
        return
      }
    }
    accepted.push(clean)
    acceptedNorm.push(key)
  }

  for (const rawTxt of texts) {
    const cleanTxt = extMemNormalizeProfileText(rawTxt)
    if (!cleanTxt) continue
    const frags = cleanTxt.split(/\n+|[；;]+/).map(s => s.trim()).filter(Boolean)
    if (frags.length <= 1) {
      pushUnique(cleanTxt)
    } else {
      const anyDup = frags.some(f => {
        const k = extMemStripFragmentEnd(f)
        return k && acceptedNorm.some(a => a === k || a.includes(k) || k.includes(a))
      })
      if (anyDup || accepted.length > 0) {
        for (const f of frags) pushUnique(f)
      } else {
        pushUnique(cleanTxt)
      }
    }
  }
  return extMemJoinProfileParts(accepted)
}

function extMemConsolidateProfileSection(rawRows) {
  const rows = typeof rawRows === 'string'
    ? [rawRows]
    : (Array.isArray(rawRows) ? rawRows : (rawRows && typeof rawRows === 'object' ? [rawRows] : []))
  const items = []
  for (const row of rows) {
    if (!row) continue
    const text = extMemNormalizeProfileText(typeof row === 'string' ? row : (row.text || row.summary || ''))
    if (!text) continue
    items.push({
      id: (typeof row === 'object' && typeof row.id === 'string' && row.id.trim()) ? row.id.trim().slice(0, 60) : '',
      text,
      locked: Boolean(typeof row === 'object' && row.locked),
      source: (typeof row === 'object' && row.source === 'auto') ? 'auto' : 'manual',
      updatedAt: (typeof row === 'object' && Number(row.updatedAt)) || Date.now(),
    })
  }
  if (!items.length) return []
  const mergedText = extMemMergeProfileTexts(items.map(it => it.text))
  if (!mergedText) return []
  const lockedItem = items.find(it => it.locked)
  const id = (lockedItem && lockedItem.id) || (items.find(it => it.id) || {}).id || `pf-${Date.now().toString(36)}`
  const locked = Boolean(lockedItem)
  const manual = locked || items.some(it => it.source !== 'auto')
  const updatedAt = items.reduce((mx, it) => Math.max(mx, Number(it.updatedAt) || 0), 0) || Date.now()
  return [{
    id,
    text: mergedText,
    locked,
    source: manual ? 'manual' : 'auto',
    updatedAt,
  }]
}

function extMemBuildConsolidatedSections(rawSections = {}) {
  const out = {}
  const src = rawSections && typeof rawSections === 'object' ? rawSections : {}
  for (const sec of EXTMEM_PROFILE_SECTIONS) {
    out[sec.key] = extMemConsolidateProfileSection(src[sec.key])
  }
  return out
}

export function ExtMemDiaryView({
  entries = [],
  diaryPath = '',
  loading = false,
  distilling = false,
  onAddDiary,
  onUpdateDiary,
  onDeleteDiary,
  onDistillNow,
}) {
  const [composeOpen, setComposeOpen] = React.useState(false)
  const [titleDraft, setTitleDraft] = React.useState('')
  const [summaryDraft, setSummaryDraft] = React.useState('')
  const [moodDraft, setMoodDraft] = React.useState('日常')
  const [editingId, setEditingId] = React.useState('')
  const [editTitle, setEditTitle] = React.useState('')
  const [editSummary, setEditSummary] = React.useState('')
  const [confirmDeleteId, setConfirmDeleteId] = React.useState('')

  React.useEffect(() => {
    if (!confirmDeleteId) return undefined
    const t = setTimeout(() => setConfirmDeleteId(''), 3000)
    return () => clearTimeout(t)
  }, [confirmDeleteId])

  const submitAdd = async () => {
    if (!summaryDraft.trim() || !onAddDiary) return
    const ok = await onAddDiary({
      title: titleDraft.trim(),
      summary: summaryDraft.trim(),
      moodTag: moodDraft.trim() || '日常',
    })
    if (ok !== false) {
      setTitleDraft('')
      setSummaryDraft('')
      setComposeOpen(false)
    }
  }

  return h(
    'div',
    { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
    h(
      'div',
      { className: 'dnb-extmem-studio-head' },
      h('div', null,
        h('div', { style: { fontSize: 13, fontWeight: 600, color: 'var(--dnb-text)' } },
          bi('日记本（并肩协作编年史）', 'Chronicle Diary')),
        h('div', { style: { fontSize: 11, color: 'var(--dnb-text-3)', marginTop: 2 } },
          bi('对话后自动记录共同经历与收获，也可随时补记删改。',
            'Auto-generated from meaningful conversations, with full manual editing.')),
      ),
      h(
        'div',
        { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
        h('button', {
          type: 'button',
          className: 'dnb-mini-btn',
          'data-tone': composeOpen ? 'accent' : undefined,
          onClick: () => setComposeOpen(v => !v),
        }, h(Icon, { name: composeOpen ? 'x' : 'plus', size: 11 }), composeOpen ? bi('收起', 'Close') : bi('手写一篇', 'New Entry')),
        h('button', {
          type: 'button',
          className: 'dnb-primary-btn',
          style: { minHeight: 28, padding: '0 11px', fontSize: 11.5 },
          disabled: distilling,
          onClick: () => { if (onDistillNow) void onDistillNow() },
        }, distilling ? bi('复盘提炼中…', 'Distilling…') : bi('✦ 立即从对话写日记', '✦ Auto-Write from Chat')),
      ),
    ),

    composeOpen
      ? h(
          'div',
          { className: 'dnb-extmem-capture' },
          h(
            'div',
            { style: { display: 'flex', gap: 7, flexWrap: 'wrap' } },
            h('input', {
              className: 'dnb-input',
              style: { flex: '1 1 180px', minHeight: 32, fontSize: 12 },
              placeholder: bi('这篇日记的小标题（可选）…', 'Optional entry title…'),
              value: titleDraft,
              onChange: e => setTitleDraft(e.target.value),
            }),
            h('input', {
              className: 'dnb-input',
              style: { width: 110, minHeight: 32, fontSize: 12 },
              placeholder: bi('氛围标签', 'Mood tag'),
              value: moodDraft,
              onChange: e => setMoodDraft(e.target.value),
            }),
          ),
          h('textarea', {
            className: 'dnb-input',
            rows: 3,
            style: { width: '100%', padding: '7px 10px', fontSize: 12, lineHeight: 1.5, boxSizing: 'border-box' },
            placeholder: bi('写下今天一起做了什么、有哪些关键决定或心情感想…', 'Record what happened today…'),
            value: summaryDraft,
            onChange: e => setSummaryDraft(e.target.value),
          }),
          h(
            'div',
            { style: { display: 'flex', justifyContent: 'flex-end', gap: 6 } },
            h('button', {
              type: 'button',
              className: 'dnb-primary-btn',
              style: { minHeight: 30, padding: '0 14px', fontSize: 11.5 },
              disabled: !summaryDraft.trim(),
              onClick: () => void submitAdd(),
            }, bi('存入日记本', 'Save Entry')),
          ),
        )
      : null,

    loading && entries.length === 0
      ? h('div', { style: { padding: 20, textAlign: 'center', fontSize: 12, color: 'var(--dnb-text-3)' } },
          bi('正在打开日记本…', 'Loading diary…'))
      : entries.length > 0
        ? entries.map(entry => {
            const isEdit = editingId && editingId === entry.id
            return h(
              'div',
              { key: entry.id, className: 'dnb-extmem-diary-card' },
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' } },
                h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', gap: 7, minWidth: 0, flexWrap: 'wrap' } },
                  h('span', { style: { fontSize: 11, color: 'var(--dnb-accent)', fontVariantNumeric: 'tabular-nums', fontWeight: 600 } },
                    `${entry.date} ${entry.time || ''}`.trim()),
                  h('span', { style: { fontSize: 13, fontWeight: 600, color: 'var(--dnb-text)' } }, entry.title),
                  h('span', { className: 'dnb-tag', style: { fontSize: 10 } }, entry.moodTag || '日常'),
                  entry.source === 'auto'
                    ? h('span', { className: 'dnb-acc-badge', 'data-tone': 'accent', style: { fontSize: 10 } }, bi('自动总结', 'Auto'))
                    : null,
                ),
                h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', gap: 4 } },
                  h('button', {
                    type: 'button',
                    className: 'dnb-mini-btn',
                    onClick: () => {
                      setEditingId(isEdit ? '' : entry.id)
                      setEditTitle(entry.title || '')
                      setEditSummary(entry.summary || '')
                    },
                  }, h(Icon, { name: 'edit', size: 11 }), isEdit ? bi('取消', 'Cancel') : bi('编辑', 'Edit')),
                  h('button', {
                    type: 'button',
                    className: 'dnb-mini-btn',
                    style: { color: 'var(--dnb-coral, #f28b88)' },
                    'aria-label': confirmDeleteId === entry.id ? bi('确认删除日记', 'Confirm delete diary') : bi('删除这篇日记', 'Delete diary entry'),
                    'data-cui-tip': confirmDeleteId === entry.id ? bi('再次点击永久删除这篇日记', 'Click again to delete permanently') : bi('删除这篇日记（需二次确认）', 'Delete diary entry'),
                    onClick: () => {
                      if (confirmDeleteId !== entry.id) {
                        setConfirmDeleteId(entry.id)
                        return
                      }
                      setConfirmDeleteId('')
                      if (onDeleteDiary) void onDeleteDiary(entry.id)
                    },
                  }, confirmDeleteId === entry.id ? bi('确认删?', 'Confirm?') : h(Icon, { name: 'trash', size: 11 })),
                ),
              ),
              isEdit
                ? h(
                    'div',
                    { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
                    h('input', {
                      className: 'dnb-input',
                      style: { minHeight: 30, fontSize: 12 },
                      value: editTitle,
                      onChange: e => setEditTitle(e.target.value),
                    }),
                    h('textarea', {
                      className: 'dnb-input',
                      rows: 3,
                      style: { width: '100%', padding: '7px 10px', fontSize: 12, lineHeight: 1.5, boxSizing: 'border-box' },
                      value: editSummary,
                      onChange: e => setEditSummary(e.target.value),
                    }),
                    h(
                      'div',
                      { style: { display: 'flex', justifyContent: 'flex-end', gap: 6 } },
                      h('button', {
                        type: 'button',
                        className: 'dnb-primary-btn',
                        style: { minHeight: 28, padding: '0 12px', fontSize: 11.5 },
                        disabled: !editSummary.trim(),
                        onClick: async () => {
                          if (onUpdateDiary) {
                            await onUpdateDiary({ id: entry.id, title: editTitle.trim(), summary: editSummary.trim() })
                          }
                          setEditingId('')
                        },
                      }, bi('保存修改', 'Save')),
                    ),
                  )
                : h(CuiMarkdownBody, {
                    text: entry.summary || '',
                    dedupeTitle: entry.title || '',
                    style: { fontSize: 12.2, lineHeight: 1.6, color: 'var(--dnb-text-2)' },
                  }),
              Array.isArray(entry.highlights) && entry.highlights.length > 0 && !isEdit
                ? h(
                    'div',
                    { className: 'dnb-extmem-diary-highlights' },
                    entry.highlights.map((hl, i) => h('div', { key: i }, `• ${hl}`)),
                  )
                : null,
            )
          })
        : h(
            'div',
            { className: 'dnb-extmem-diary-card', style: { alignItems: 'center', textAlign: 'center', padding: 24 } },
            h('div', { style: { fontSize: 12.5, fontWeight: 550, color: 'var(--dnb-text)' } },
              bi('日记本还是空的', 'No diary entries yet')),
            h('div', { style: { fontSize: 11.5, color: 'var(--dnb-text-3)', maxWidth: 420 } },
              bi('聊天后自动生成日记，也可点「✦ 立即写日记」或手写。',
                'Diary entries grow automatically as you chat, or click Auto-Write / New Entry above.')),
          ),

    diaryPath
      ? h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', padding: '0 4px', wordBreak: 'break-all' } },
          `${bi('明文存储文件：', 'Plain file: ')}${diaryPath}`)
      : null,
  )
}

export function ExtMemProfileView({
  profile = null,
  profilePath = '',
  loading = false,
  distilling = false,
  onSaveProfile,
  onDistillNow,
}) {
  const [editingKey, setEditingKey] = React.useState('')
  const [editDraft, setEditDraft] = React.useState('')
  const [savingKey, setSavingKey] = React.useState('')
  const rawSections = (profile && profile.sections) || {}

  const consolidatedMap = React.useMemo(
    () => extMemBuildConsolidatedSections(rawSections),
    [rawSections],
  )
  const hasLegacyFragments = React.useMemo(
    () => EXTMEM_PROFILE_SECTIONS.some(s => Array.isArray(rawSections[s.key]) && rawSections[s.key].length > 1),
    [rawSections],
  )
  const filledCount = EXTMEM_PROFILE_SECTIONS.filter(s => (consolidatedMap[s.key] || []).length > 0).length

  const startEdit = secKey => {
    const entry = (consolidatedMap[secKey] || [])[0] || null
    setEditingKey(secKey)
    setEditDraft(entry ? entry.text : '')
  }

  const cancelEdit = () => {
    setEditingKey('')
    setEditDraft('')
  }

  const saveSectionText = async secKey => {
    if (!onSaveProfile || savingKey) return
    const text = extMemNormalizeProfileText(editDraft)
    const existing = (consolidatedMap[secKey] || [])[0] || null
    const nextSections = {
      ...consolidatedMap,
      [secKey]: text
        ? [{
            id: (existing && existing.id) || `pf-${secKey}-${Date.now().toString(36)}`,
            text,
            locked: true,
            source: 'manual',
            updatedAt: Date.now(),
          }]
        : [],
    }
    setSavingKey(secKey)
    try {
      await onSaveProfile({ ...(profile || {}), sections: nextSections })
      setEditingKey('')
      setEditDraft('')
    } finally {
      setSavingKey('')
    }
  }

  const toggleLock = async secKey => {
    if (!onSaveProfile || savingKey) return
    const existing = (consolidatedMap[secKey] || [])[0] || null
    if (!existing) return
    const nextSections = {
      ...consolidatedMap,
      [secKey]: [{ ...existing, locked: !existing.locked, updatedAt: Date.now() }],
    }
    setSavingKey(secKey)
    try {
      await onSaveProfile({ ...(profile || {}), sections: nextSections })
    } finally {
      setSavingKey('')
    }
  }

  const [confirmClearKey, setConfirmClearKey] = React.useState('')

  React.useEffect(() => {
    if (!confirmClearKey) return undefined
    const t = setTimeout(() => setConfirmClearKey(''), 3000)
    return () => clearTimeout(t)
  }, [confirmClearKey])

  const clearSection = async secKey => {
    if (!onSaveProfile || savingKey) return
    if (confirmClearKey !== secKey) {
      setConfirmClearKey(secKey)
      return
    }
    setConfirmClearKey('')
    const nextSections = {
      ...consolidatedMap,
      [secKey]: [],
    }
    if (editingKey === secKey) cancelEdit()
    setSavingKey(secKey)
    try {
      await onSaveProfile({ ...(profile || {}), sections: nextSections })
    } finally {
      setSavingKey('')
    }
  }

  const consolidateAllNow = async () => {
    if (!onSaveProfile || savingKey) return
    setSavingKey('__all__')
    try {
      await onSaveProfile({ ...(profile || {}), sections: consolidatedMap })
    } finally {
      setSavingKey('')
    }
  }

  return h(
    'div',
    { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
    h(
      'div',
      { className: 'dnb-extmem-studio-head' },
      h('div', null,
        h('div', { style: { fontSize: 13, fontWeight: 600, color: 'var(--dnb-text)' } },
          bi(`用户画像档案（已点亮 ${filledCount} / ${EXTMEM_PROFILE_SECTIONS.length} 维）`, `User Profile (${filledCount}/${EXTMEM_PROFILE_SECTIONS.length})`)),
        h('div', { style: { fontSize: 11, color: 'var(--dnb-text-3)', marginTop: 2 } },
          bi('5 个维度各汇总成一段画像，点卡片可编辑，锁定后后台不覆盖。',
            'Each dimension merges into one coherent paragraph instead of stacked bullets. Click any card to edit or lock.')),
      ),
      h(
        'div',
        { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
        hasLegacyFragments
          ? h('button', {
              type: 'button',
              className: 'dnb-mini-btn',
              disabled: Boolean(savingKey),
              title: bi('检测到旧版多条碎片，点此立即将合并结果落盘到 USER_PROFILE.md', 'Flush consolidated paragraphs to USER_PROFILE.md'),
              onClick: () => void consolidateAllNow(),
            }, savingKey === '__all__' ? bi('合并中…', 'Merging…') : bi('✦ 合并规整', '✦ Consolidate'))
          : null,
        h('button', {
          type: 'button',
          className: 'dnb-primary-btn',
          style: { minHeight: 28, padding: '0 11px', fontSize: 11.5 },
          disabled: distilling,
          onClick: () => { if (onDistillNow) void onDistillNow() },
        }, distilling ? bi('分析融合中…', 'Updating…') : bi('✦ 从对话更新画像', '✦ Auto-Update Profile')),
      ),
    ),

    loading && !profile
      ? h('div', { style: { padding: 20, textAlign: 'center', fontSize: 12, color: 'var(--dnb-text-3)' } },
          bi('正在读取用户画像…', 'Loading profile…'))
      : h(
          'div',
          { className: 'dnb-extmem-profile-grid' },
          EXTMEM_PROFILE_SECTIONS.map(sec => {
            const entry = (consolidatedMap[sec.key] || [])[0] || null
            const isEditing = editingKey === sec.key
            const isLocked = Boolean(entry && entry.locked)
            const statusText = entry
              ? (isLocked ? bi('已锁', 'Locked') : (entry.source === 'auto' ? bi('自动', 'Auto') : bi('手动', 'Edited')))
              : ''
            return h(
              'div',
              {
                key: sec.key,
                className: 'dnb-extmem-profile-sec',
                'data-profile-sec': sec.key,
                'data-locked': isLocked ? '1' : '0',
              },
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 } },
                h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 } },
                  h('span', { style: { fontSize: 12.5, fontWeight: 600, color: 'var(--dnb-text)' } }, bi(sec.zh, sec.en)),
                  statusText
                    ? h('span', {
                        className: 'dnb-extmem-profile-status',
                        'data-locked': isLocked ? '1' : '0',
                      }, statusText)
                    : null,
                ),
                h(
                  'div',
                  { style: { display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 } },
                  h('button', {
                    type: 'button',
                    className: 'dnb-mini-btn',
                    style: { padding: '1px 7px', fontSize: 10.5 },
                    'data-tone': isEditing ? 'accent' : undefined,
                    onClick: () => {
                      if (isEditing) cancelEdit()
                      else startEdit(sec.key)
                    },
                  }, isEditing ? bi('取消', 'Cancel') : bi('编辑', 'Edit')),
                  entry && !isEditing
                    ? h('button', {
                        type: 'button',
                        className: 'dnb-mini-btn',
                        style: { padding: '1px 7px', fontSize: 10.5 },
                        'data-tone': isLocked ? 'amber' : undefined,
                        disabled: Boolean(savingKey),
                        title: isLocked ? bi('已锁定：后台自动更新不会修改它（点击解锁）', 'Locked from auto-edits (click to unlock)') : bi('自动可更新（点击锁定保护）', 'Click to lock'),
                        onClick: () => void toggleLock(sec.key),
                      }, isLocked ? bi('🔒 已锁', '🔒 Lock') : bi('自动', 'Auto'))
                    : null,
                  entry && !isEditing
                    ? h('button', {
                        type: 'button',
                        className: 'dnb-icon-btn',
                        style: { width: confirmClearKey === sec.key ? 'auto' : 20, padding: confirmClearKey === sec.key ? '0 6px' : undefined, height: 20, fontSize: 10.5, color: confirmClearKey === sec.key ? 'var(--dnb-coral, #f28b88)' : 'var(--dnb-text-3)' },
                        disabled: Boolean(savingKey),
                        'aria-label': bi('清空该维度画像', 'Clear section'),
                        'data-cui-tip': confirmClearKey === sec.key ? bi('再次点击永久清空这段画像', 'Click again to permanently clear') : bi('清空该维度画像内容', 'Clear this profile dimension'),
                        onClick: () => void clearSection(sec.key),
                      }, confirmClearKey === sec.key ? bi('确认清空?', 'Confirm?') : h(Icon, { name: 'x', size: 11 }))
                    : null,
                ),
              ),
              isEditing
                ? h(
                    'div',
                    { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
                    h('textarea', {
                      className: 'dnb-input dnb-extmem-profile-textarea',
                      rows: 5,
                      maxLength: EXTMEM_PROFILE_MAX_CHARS,
                      autoFocus: true,
                      placeholder: bi(sec.hintZh, sec.hintEn),
                      value: editDraft,
                      onChange: e => setEditDraft(e.target.value),
                      onKeyDown: e => {
                        if (e.key === 'Escape') {
                          e.preventDefault()
                          cancelEdit()
                        } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                          e.preventDefault()
                          void saveSectionText(sec.key)
                        }
                      },
                    }),
                    h(
                      'div',
                      { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 } },
                      h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', fontVariantNumeric: 'tabular-nums' } },
                        `${extMemNormalizeProfileText(editDraft).length}/${EXTMEM_PROFILE_MAX_CHARS}`),
                      h(
                        'div',
                        { style: { display: 'inline-flex', alignItems: 'center', gap: 5 } },
                        h('button', {
                          type: 'button',
                          className: 'dnb-mini-btn',
                          onClick: cancelEdit,
                        }, bi('取消', 'Cancel')),
                        h('button', {
                          type: 'button',
                          className: 'dnb-primary-btn',
                          style: { minHeight: 26, padding: '0 11px', fontSize: 11 },
                          disabled: Boolean(savingKey),
                          onClick: () => void saveSectionText(sec.key),
                        }, savingKey === sec.key ? bi('保存中…', 'Saving…') : bi('保存', 'Save')),
                      ),
                    ),
                  )
                : entry
                  ? h('div', {
                      className: 'dnb-extmem-profile-body',
                      role: 'button',
                      tabIndex: 0,
                      title: bi('点击整段编辑', 'Click to edit paragraph'),
                      onClick: () => startEdit(sec.key),
                      onKeyDown: e => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          startEdit(sec.key)
                        }
                      },
                    }, entry.text)
                  : h('button', {
                      type: 'button',
                      className: 'dnb-extmem-profile-empty',
                      onClick: () => startEdit(sec.key),
                    }, bi('暂无记录，点击直接写一段画像，或等后台自动归纳。', 'Empty — click to write a summary or let auto-distill fill.')),
            )
          }),
        ),

    profilePath
      ? h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', padding: '0 4px', wordBreak: 'break-all' } },
          `${bi('明文存储文件：', 'Plain file: ')}${profilePath}`)
      : null,
  )
}

export function ExtMemPromptsView({
  prompts = [],
  promptsPath = '',
  loading = false,
  onSavePrompt,
  onResetPrompt,
}) {
  const [editingKey, setEditingKey] = React.useState('')
  const [draftContent, setDraftContent] = React.useState('')
  const [confirmResetAll, setConfirmResetAll] = React.useState(false)

  React.useEffect(() => {
    if (!confirmResetAll) return undefined
    const t = setTimeout(() => setConfirmResetAll(false), 3000)
    return () => clearTimeout(t)
  }, [confirmResetAll])

  const groups = [
    { key: 'processing', title: bi('后台提取与记录规则', 'Processing & Distillation'), desc: bi('控制如何从对话中提炼记忆与更新画像', 'Controls memory extraction & profile refinement') },
    { key: 'injection', title: bi('记忆召回注入语', 'Recall Injection'), desc: bi('向助手模型注入历史记录前的引导语句（不占用主对话上下文）', 'Guidance before injected recall lines (isolated from main chat)') },
  ]

  return h(
    'div',
    { style: { display: 'flex', flexDirection: 'column', gap: 12 } },
    h(
      'div',
      { className: 'dnb-extmem-studio-head' },
      h('div', null,
        h('div', { style: { fontSize: 13, fontWeight: 600, color: 'var(--dnb-text)' } },
          bi('记录提示词工坊（教模型怎么记）', 'Prompt Studio')),
        h('div', { style: { fontSize: 11, color: 'var(--dnb-text-3)', marginTop: 2 } },
          bi('可透明定制记忆提取、日记与回忆注入规则，随时一键恢复默认。',
            'Customize how Chief extracts memories, writes diary entries, and injects context.')),
      ),
      prompts.some(p => p.customized)
        ? h('button', {
            type: 'button',
            className: 'dnb-mini-btn',
            style: confirmResetAll ? { color: 'var(--dnb-coral, #f28b88)', borderColor: 'var(--dnb-coral, #f28b88)' } : undefined,
            'data-cui-tip': confirmResetAll ? bi('再次点击恢复全部默认提示词（自定义修改将丢失）', 'Click again to reset all customized prompts') : bi('将所有修改过的提示词恢复为系统默认', 'Restore all customized prompts to defaults'),
            onClick: () => {
              if (!confirmResetAll) {
                setConfirmResetAll(true)
                return
              }
              setConfirmResetAll(false)
              if (onResetPrompt) void onResetPrompt('all')
            },
          }, h(Icon, { name: 'refresh', size: 11 }), confirmResetAll ? bi('确认全部重置?', 'Confirm Reset?') : bi('全部恢复默认', 'Reset All'))
        : null,
    ),

    loading && prompts.length === 0
      ? h('div', { style: { padding: 20, textAlign: 'center', fontSize: 12, color: 'var(--dnb-text-3)' } },
          bi('正在加载提示词模板…', 'Loading prompt templates…'))
      : groups.map(grp => {
          const list = prompts.filter(p => p.group === grp.key)
          if (!list.length) return null
          return h(
            'div',
            { key: grp.key, style: { display: 'flex', flexDirection: 'column', gap: 7 } },
            h(
              'div',
              { style: { padding: '0 2px' } },
              h('div', { style: { fontSize: 12, fontWeight: 600, color: 'var(--dnb-text)' } }, grp.title),
              h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)' } }, grp.desc),
            ),
            h(
              'div',
              { className: 'dnb-extmem-prompt-grid' },
              list.map(pr => {
                const isEdit = editingKey === pr.key
                return h(
                  'div',
                  { key: pr.key, className: 'dnb-extmem-prompt-card' },
                  h(
                    'div',
                    { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' } },
                    h(
                      'div',
                      { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
                      h('span', { style: { fontSize: 12.5, fontWeight: 600, color: 'var(--dnb-text)' } }, bi(pr.title, pr.titleEn)),
                      pr.expectsJson
                        ? h('span', { className: 'dnb-acc-badge', 'data-tone': 'amber', style: { fontSize: 9.5 } }, 'JSON')
                        : null,
                      pr.customized
                        ? h('span', { className: 'dnb-acc-badge', 'data-tone': 'accent', style: { fontSize: 9.5 } }, bi('已自定义', 'Custom'))
                        : h('span', { className: 'dnb-tag', style: { fontSize: 9.5 } }, bi('默认', 'Default')),
                    ),
                    h(
                      'div',
                      { style: { display: 'flex', gap: 4 } },
                      pr.customized
                        ? h('button', {
                            type: 'button',
                            className: 'dnb-mini-btn',
                            onClick: () => {
                              if (onResetPrompt) void onResetPrompt(pr.key)
                              if (isEdit) setEditingKey('')
                            },
                          }, bi('还原', 'Reset'))
                        : null,
                      h('button', {
                        type: 'button',
                        className: 'dnb-mini-btn',
                        'data-tone': isEdit ? 'accent' : undefined,
                        onClick: () => {
                          if (isEdit) {
                            setEditingKey('')
                          } else {
                            setEditingKey(pr.key)
                            setDraftContent(pr.content || pr.defaultContent || '')
                          }
                        },
                      }, h(Icon, { name: 'edit', size: 11 }), isEdit ? bi('取消', 'Cancel') : bi('编辑', 'Edit')),
                    ),
                  ),
                  h('div', { style: { fontSize: 11, color: 'var(--dnb-text-3)', lineHeight: 1.4 } }, bi(pr.desc, pr.descEn)),
                  isEdit
                    ? h(
                        'div',
                        { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
                        h('textarea', {
                          className: 'dnb-input',
                          rows: 5,
                          style: { width: '100%', padding: '7px 9px', fontSize: 11.5, lineHeight: 1.5, boxSizing: 'border-box', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' },
                          value: draftContent,
                          onChange: e => setDraftContent(e.target.value),
                        }),
                        h(
                          'div',
                          { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 } },
                          h('button', {
                            type: 'button',
                            className: 'dnb-mini-btn',
                            onClick: () => setDraftContent(pr.defaultContent || ''),
                          }, bi('填入默认模板', 'Fill Default')),
                          h('button', {
                            type: 'button',
                            className: 'dnb-primary-btn',
                            style: { minHeight: 28, padding: '0 13px', fontSize: 11.5 },
                            disabled: !draftContent.trim(),
                            onClick: async () => {
                              if (onSavePrompt) await onSavePrompt(pr.key, draftContent)
                              setEditingKey('')
                            },
                          }, bi('保存模板', 'Save')),
                        ),
                      )
                    : h('pre', { className: 'dnb-extmem-prompt-pre' }, pr.content),
                  Array.isArray(pr.vars) && pr.vars.length > 0
                    ? h(
                        'div',
                        { style: { display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' } },
                        h('span', { style: { fontSize: 10, color: 'var(--dnb-text-3)' } }, bi('可用变量：', 'Vars:')),
                        pr.vars.map(v => h('span', {
                          key: v,
                          className: 'dnb-extmem-var-chip',
                          title: bi('点击插入或复制变量', 'Variable placeholder'),
                          onClick: () => {
                            if (isEdit) setDraftContent(prev => prev + v)
                            else patch({ notice: `${bi('变量占位符：', 'Variable: ')}${v}` })
                          },
                        }, v)),
                      )
                    : null,
                )
              }),
            ),
          )
        }),

    promptsPath
      ? h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', padding: '0 4px', wordBreak: 'break-all' } },
          `${bi('配置文件：', 'Config file: ')}${promptsPath}`)
      : null,
  )
}
