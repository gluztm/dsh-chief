/**
 * src/client/v3/memory-view.js — CleanUI V3 助手专属「记忆」工作台 (`CuiMemoryView`)
 *
 * 【核心职责】
 *   1. 严格保持与 `@lead` 主对话及「资料」页签 0 字节物理隔离：只读写 `ext_mem` 私有接口；
 *   2. 修复现实长文本规矩变成 txt 流水账的痛点：使用 `cuiSplitMemoryText` 自动拆分为
 *      「圆润短标题 + 右侧赭金分类 + 1 行顺滑摘要」，无斑马线、无刺眼亮黄常驻胶囊；
 *   3. 点击卡片翻开 CleanUI 深色内嵌凹槽（`#141519`），呈现完整正文、条理元信息、行内编辑与
 *      利落小方按钮（常驻 / 编辑 / 忘掉）；
 *   4. 无缝衔接 2D/3D「星图」(`ExtMemStarCanvas`)、可折叠「助手对你的了解」画像卡片(`ExtMemProfileView`)
 *      及完整的外置记忆库/遗忘曲线/心境设置(`ExternalMemoryTab`)。
 */

import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { patch } from '../store.js'
import {
  updateSecConfig,
  discoverExternalMemoryApi,
  listExternalMemoryApi,
  addExternalMemoryApi,
  updateExternalMemoryApi,
  removeExternalMemoryApi,
  getMemoryProfileApi,
  saveMemoryProfileApi,
  distillMemoryNowApi,
  mutateArchiveApi,
} from '../api.js'
import { Icon } from '../components/common.js'
import { ExtMemStarCanvas } from '../tabs/extmem-starfield.js'
import { ExtMemProfileView } from '../tabs/extmem-studio.js'
import { ExternalMemoryTab } from '../tabs/extmem.js'
import { cuiSplitMemoryText, CUI_DEFAULT_THEME } from './themes.js'
import { CuiPageLeadBand } from './page-chrome.js'
import { CuiMemoryListRenderer, cuiMemBucket, cuiMemBucketMeta } from './item-renderers.js'

const CUI_MEM_CAT_ORDER = ['preference', 'bond', 'clue']

const CUI_MEM_CAT_TIPS = {
  preference: {
    zh: '记录你的沟通语气、输出习惯、常用工具喜好与软性忌讳（机器硬拦红线请放「边界」）。',
    en: 'Personal tone, output style, favorite tools & soft taboos (hard redlines go to Boundaries).',
  },
  bond: {
    zh: '记录彼此约定的称呼、相处默契与轻量个人背景共识。',
    en: 'Shared salutation cues, rapport & personal context.',
  },
  clue: {
    zh: '记录临时拍板与随手避坑线索；一旦形成可复现步骤，推荐点「⤒ 沉淀为资料」。',
    en: 'Quick directions & pitfall clues; promote verified workflows to Docs.',
  },
  all: {
    zh: '一屏查看全部有效的助手私密记忆（对主对话 @lead 保持 0 字节隔离）。',
    en: 'View all active Chief-private memories (0-byte isolated from @lead).',
  },
}

function cuiSortMemories(list) {
  return [...list].sort((a, b) => {
    const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)
    if (pinDiff !== 0) return pinDiff
    return Number(b.updatedAt || b.createdAt || 0) - Number(a.updatedAt || a.createdAt || 0)
  })
}

export function CuiMemoryView({ view, themeId = CUI_DEFAULT_THEME, onTelemetry, addSignal = 0 }) {
  const meta = view.chiefMeta || {}
  const extCfg = meta.externalMemory || {}
  const emotionSplitOn = Boolean(extCfg.moodSlot && extCfg.moodSlot.enabled && extCfg.moodSlot.emotionSplitView)

  const rawSub = (view && view.extMemSubTab) || 'book'
  const mode = (rawSub === 'sky' || rawSub === 'profile' || rawSub === 'bridge' || rawSub === 'probe' || rawSub === 'prompts' || rawSub === 'curve' || (rawSub === 'emotion' && emotionSplitOn))
    ? (['probe', 'prompts', 'curve'].includes(rawSub) ? 'bridge' : rawSub)
    : 'book'

  const [items, setItems] = React.useState([])
  const [writable, setWritable] = React.useState(true)
  const [loading, setLoading] = React.useState(false)
  const [profileData, setProfileData] = React.useState(null)
  const [profilePath, setProfilePath] = React.useState('')
  const [profileLoading, setProfileLoading] = React.useState(false)
  const [distilling, setDistilling] = React.useState(false)

  const [query, setQuery] = React.useState('')
  const [catFilter, setCatFilter] = React.useState('all')
  const [pinOnly, setPinOnly] = React.useState(false)
  const [expandedId, setExpandedId] = React.useState('')
  const [showOld, setShowOld] = React.useState(false)

  const [addOpen, setAddOpen] = React.useState(false)
  const [addText, setAddText] = React.useState('')
  const [addCat, setAddCat] = React.useState('preference')
  const [addPinned, setAddPinned] = React.useState(false)
  const [savingAdd, setSavingAdd] = React.useState(false)

  const [editId, setEditId] = React.useState('')
  const [editDraft, setEditDraft] = React.useState('')
  const [savingEdit, setSavingEdit] = React.useState(false)

  const [skyDimMode, setSkyDimMode] = React.useState('2d')
  const [skyCatFilter, setSkyCatFilter] = React.useState('all')
  const [skyResetTick, setSkyResetTick] = React.useState(0)
  const [profileExpanded, setProfileExpanded] = React.useState(false)

  const applyList = res => {
    if (!res) return
    if (Array.isArray(res.items)) setItems(res.items)
    if (typeof res.writable === 'boolean') setWritable(res.writable)
  }

  const refreshMemoryList = async () => {
    setLoading(true)
    try {
      await discoverExternalMemoryApi().catch(() => null)
      const res = await listExternalMemoryApi()
      applyList(res)
    } finally {
      setLoading(false)
    }
  }

  const refreshProfile = async () => {
    setProfileLoading(true)
    try {
      const res = await getMemoryProfileApi()
      if (res && res.ok) {
        setProfileData(res.profile || null)
        if (res.profilePath) setProfilePath(res.profilePath)
      }
    } finally {
      setProfileLoading(false)
    }
  }

  React.useEffect(() => {
    void refreshMemoryList()
    void refreshProfile()
  }, [
    view.sessionId,
    extCfg.memorySlot && extCfg.memorySlot.kind,
    extCfg.memorySlot && extCfg.memorySlot.endpoint,
    extCfg.memorySlot && extCfg.memorySlot.vaultPath,
  ])

  const latestReplyAt = (view.secLatestReply && view.secLatestReply.at) || 0
  React.useEffect(() => {
    if (latestReplyAt > 0 && view.tab === 'extmem' && mode === 'book') {
      void refreshMemoryList()
    }
  }, [latestReplyAt])

  React.useEffect(() => {
    if (addSignal > 0) {
      if (mode !== 'book') patch({ extMemSubTab: 'book' })
      setAddOpen(true)
    }
  }, [addSignal])

  const regularItems = React.useMemo(
    () => (emotionSplitOn ? items.filter(it => it && it.category !== 'bond') : items.filter(Boolean)),
    [items, emotionSplitOn],
  )

  const activeItems = React.useMemo(() => regularItems.filter(it => !it.supersededBy), [regularItems])
  const oldItems = React.useMemo(() => regularItems.filter(it => Boolean(it.supersededBy)), [regularItems])
  const pinnedCount = React.useMemo(() => activeItems.filter(it => Boolean(it.pinned)).length, [activeItems])

  React.useEffect(() => {
    if (typeof onTelemetry === 'function') {
      onTelemetry(bi(`${activeItems.length} 条 / ${pinnedCount} 常驻`, `${activeItems.length} / ${pinnedCount} pin`))
    }
  }, [activeItems.length, pinnedCount])

  const catCounts = React.useMemo(() => {
    const map = {}
    for (const c of CUI_MEM_CAT_ORDER) map[c] = 0
    for (const it of activeItems) {
      const k = EXTMEM_CAT_META_SAFE(it.category)
      map[k] = (map[k] || 0) + 1
    }
    return map
  }, [activeItems])

  const filteredActive = React.useMemo(() => {
    const q = String(query || '').trim().toLowerCase()
    const list = activeItems.filter(it => {
      if (pinOnly && !it.pinned) return false
      const cat = EXTMEM_CAT_META_SAFE(it.category)
      if (catFilter !== 'all' && cat !== catFilter) return false
      if (!q) return true
      const cm = cuiMemBucketMeta(cat)
      const hay = `${it.title || ''} ${it.text || ''} ${it.preview || ''} ${cm.labelZh} ${cm.labelEn}`.toLowerCase()
      return hay.includes(q)
    })
    return cuiSortMemories(list)
  }, [activeItems, query, pinOnly, catFilter])

  const profileSummary = React.useMemo(() => {
    const secMap = (profileData && profileData.sections) || {}
    const out = []
    for (const key of ['communication', 'engineering', 'traits', 'salutation', 'projects']) {
      const arr = Array.isArray(secMap[key]) ? secMap[key] : []
      const joined = arr.map(r => String((r && r.text) || '').trim()).filter(Boolean).join('；').replace(/[\r\n]+/g, '；')
      if (!joined) continue
      out.push(joined.length > 72 ? `${joined.slice(0, 72)}…` : joined)
      if (out.length >= 2) return out
    }
    return out
  }, [profileData])

  const handleSaveNew = async () => {
    const text = String(addText || '').trim()
    if (!text || savingAdd) return
    setSavingAdd(true)
    try {
      if (!extCfg.enabled || !extCfg.memorySlot || extCfg.memorySlot.kind === 'none') {
        await updateSecConfig({
          externalMemory: {
            ...extCfg,
            enabled: true,
            memorySlot: { ...(extCfg.memorySlot || {}), enabled: true, kind: 'builtin-md', label: '自带记事本' },
          },
        })
      }
      const backendCat = addCat === 'clue' ? 'lesson' : (addCat === 'bond' ? 'bond' : 'preference')
      const res = await addExternalMemoryApi(text, { category: backendCat, pinned: addPinned })
      if (res && res.ok) {
        applyList(res)
        setAddText('')
        setAddPinned(false)
        setAddOpen(false)
        patch({ notice: bi('已记入助手记忆（主对话 0 字节隔离）', 'Saved to Chief Memory (isolated)') })
      }
    } finally {
      setSavingAdd(false)
    }
  }

  const handleTogglePin = async it => {
    const res = await updateExternalMemoryApi({ id: it.id, pinned: !it.pinned })
    if (res && res.ok) applyList(res)
  }

  const handleSaveEdit = async it => {
    const text = String(editDraft || '').trim()
    if (!text || savingEdit) return
    setSavingEdit(true)
    try {
      const res = await updateExternalMemoryApi({ id: it.id, text })
      if (res && res.ok) {
        applyList(res)
        setEditId('')
        setEditDraft('')
        patch({ notice: bi('已更新记忆内容', 'Memory updated') })
      }
    } finally {
      setSavingEdit(false)
    }
  }

  const handleForget = async it => {
    const res = await removeExternalMemoryApi(it.id)
    if (res && res.ok) {
      applyList(res)
      if (expandedId === it.id) setExpandedId('')
      patch({ notice: bi('已移除该条记忆', 'Memory removed') })
    }
  }

  const handlePromoteToArchive = async it => {
    const cat = EXTMEM_CAT_META_SAFE(it.category)
    const cm = cuiMemBucketMeta(cat)
    const parsed = cuiSplitMemoryText(it.text || it.preview || '', it.title || '')
    await mutateArchiveApi(
      {
        op: 'save',
        vaultScope: 'global',
        folder: 'lessons',
        paperclip: 'gold',
        title: parsed.title || bi('经验与避坑记录', 'Playbook Note'),
        summary: parsed.preview || parsed.title || parsed.full,
        body: parsed.full || parsed.title,
        tags: ['记忆沉淀', cm.labelZh],
      },
      bi('已沉淀至全局档案（可复现经验 / 避坑库），原记忆已保留', 'Promoted to Global Archive (source memory kept)'),
    )
  }

  // Specialized subviews preserving 100% of existing Starfield / Profile / External Bridge capabilities
  if (mode === 'sky') {
    return h(
      'div',
      { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
      h(
        'div',
        { className: 'cui-subbar' },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: 6 } },
          h('button', {
            type: 'button',
            className: 'cui-btn',
            onClick: () => patch({ extMemSubTab: 'book' }),
          }, bi('← 清单', '← List')),
          h('span', { style: { fontSize: 11, color: 'var(--cui-faint)' } }, bi('仅助手私密记忆，0 资料混入', 'Chief-private only, 0 archive mixing')),
        ),
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: 6 } },
          h(
            'div',
            { className: 'dnb-extmem-dim-seg' },
            h('button', {
              type: 'button',
              className: 'dnb-extmem-dim-btn',
              'data-active': skyDimMode === '2d' ? '1' : '0',
              onClick: () => setSkyDimMode('2d'),
            }, bi('2D 平面', '2D')),
            h('button', {
              type: 'button',
              className: 'dnb-extmem-dim-btn',
              'data-active': skyDimMode === '3d' ? '1' : '0',
              onClick: () => setSkyDimMode('3d'),
            }, bi('3D 星空', '3D')),
          ),
          h('button', {
            type: 'button',
            className: 'cui-sq-btn',
            style: { width: 24, height: 24 },
            title: bi('重置视角', 'Reset View'),
            onClick: () => {
              setSkyCatFilter('all')
              setSkyResetTick(t => t + 1)
            },
          }, h(Icon, { name: 'refresh', size: 11 })),
        ),
      ),
      h(ExtMemStarCanvas, {
        items: regularItems,
        writable,
        mode: skyDimMode,
        onModeChange: setSkyDimMode,
        resetSignal: skyResetTick,
        activeCategoryFilter: skyCatFilter,
        onCategoryFilterChange: setSkyCatFilter,
        onReinforce: async id => {
          const res = await updateExternalMemoryApi({ id, reinforce: true })
          if (res && res.ok) applyList(res)
        },
        onTogglePin: async (id, nextPinned) => {
          const res = await updateExternalMemoryApi({ id, pinned: nextPinned })
          if (res && res.ok) applyList(res)
        },
        onUpdateItem: async payload => {
          const res = await updateExternalMemoryApi(payload)
          if (res && res.ok) applyList(res)
          return res
        },
        onForget: async id => {
          const res = await removeExternalMemoryApi(id)
          if (res && res.ok) applyList(res)
        },
      }),
    )
  }

  if (mode === 'profile') {
    return h(
      'div',
      { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
      h(
        'div',
        { className: 'cui-subbar' },
        h('button', {
          type: 'button',
          className: 'cui-btn',
          onClick: () => patch({ extMemSubTab: 'book' }),
        }, bi('← 返回记忆', '← Back')),
        h('span', { style: { fontSize: 11, color: 'var(--cui-faint)' } }, bi('个人偏好画像', 'User Profile')),
      ),
      h(ExtMemProfileView, {
        profile: profileData,
        profilePath,
        loading: profileLoading,
        distilling,
        onSaveProfile: async nextProfile => {
          const res = await saveMemoryProfileApi(nextProfile)
          if (res && res.ok) {
            setProfileData(res.profile || nextProfile)
            patch({ notice: bi('用户画像已保存', 'Profile saved') })
          }
          return res
        },
        onDistillNow: async () => {
          if (distilling) return
          setDistilling(true)
          try {
            const res = await distillMemoryNowApi()
            if (res && res.ok) {
              if (res.profile) setProfileData(res.profile)
              if (Array.isArray(res.items)) setItems(res.items)
              patch({ notice: bi('已从近期对话提炼并刷新画像', 'Profile distilled') })
            }
          } finally {
            setDistilling(false)
          }
        },
      }),
    )
  }

  if (mode === 'bridge' || mode === 'emotion') {
    return h(
      'div',
      { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
      h(
        'div',
        { className: 'cui-subbar' },
        h('button', {
          type: 'button',
          className: 'cui-btn',
          onClick: () => patch({ extMemSubTab: 'book' }),
        }, bi('← 返回记忆清单', '← Back to Memories')),
        h('span', { style: { fontSize: 11, color: 'var(--cui-faint)' } },
          mode === 'emotion' ? bi('情感记忆视图', 'Emotion Memory') : bi('记忆库连接、忘却曲线与调试', 'Vault Bridge & Settings')),
      ),
      h(ExternalMemoryTab, { view }),
    )
  }

  // Primary CleanUI V3 Memory List View (Ordered Near -> Far, Small -> Large)
  const catOrder = emotionSplitOn ? CUI_MEM_CAT_ORDER.filter(c => c !== 'bond') : CUI_MEM_CAT_ORDER

  return h(
    'div',
    { className: 'cui-page-wrap', 'data-cui-page': 'extmem', 'data-cui-theme': themeId },
    h(CuiPageLeadBand, {
      themeId,
      code: '06 MEMO',
      titleZh: '私密记忆',
      titleEn: 'Private Memory',
      subZh: '懂你这个人 · 偏好禁忌、相处默契与随手线索（0 字节隔离）',
      subEn: 'Preferences, rapport & quick clues (0-byte isolated)',
      metaText: bi(`${activeItems.length} 条 · ${pinnedCount} 常驻`, `${activeItems.length} · ${pinnedCount} pin`),
      metaTipTitle: bi('私密记忆容量（对主对话 0 字节）', 'Private Memory (0-Byte Isolated)'),
      metaTip: bi(`当前有效共 ${activeItems.length} 条（其中 ${pinnedCount} 条已常驻），仅助手自己查看，绝不注入主对话；索引限制 200 行以保持清爽。`, `${activeItems.length} active memories (${pinnedCount} pinned). Strictly invisible to @lead.`),
      tone: 'ok',
    }),

    // Recessed search + compact square tools
    h(
      'div',
      { className: 'cui-toolbar' },
      h('input', {
        className: 'cui-well-input',
        placeholder: bi('检索记忆关键字…', 'Filter memories…'),
        value: query,
        onChange: e => setQuery(e.target.value),
      }),
      h('button', {
        type: 'button',
        className: 'cui-sq-btn',
        'data-active': pinOnly ? '1' : '0',
        'aria-label': bi('只看常驻记忆', 'Pinned only'),
        'data-cui-tip-title': bi('筛选常驻记忆', 'Filter Pinned Only'),
        'data-cui-tip': bi('开启后仅显示「常驻」锁定的核心偏好与底线，跳过随时间衰减的日常线索。', 'Show only pinned core preferences & rules.'),
        onClick: () => setPinOnly(v => !v),
      }, h(Icon, { name: 'pin', size: 12.5 })),
      h('button', {
        type: 'button',
        className: 'cui-sq-btn',
        'aria-label': bi('记忆星图（2D/3D）', 'Constellation Map'),
        'data-cui-tip-title': bi('2D / 3D 记忆星图', '2D / 3D Constellation Map'),
        'data-cui-tip': bi('按类别星团与艾宾浩斯活力度可视化查看记忆关联，并支持拖动年轮时间轴回溯。', 'Explore memory clusters, vitality rings & timeline replay in 2D/3D.'),
        onClick: () => patch({ extMemSubTab: 'sky' }),
      }, h(Icon, { name: 'sparkles', size: 12.5 })),
      h('button', {
        type: 'button',
        className: 'cui-sq-btn',
        'aria-label': bi('接入库与记忆设置', 'Bridge & Setup'),
        'data-cui-tip-title': bi('外接记忆库与工坊设置', 'Memory Bridge & Settings'),
        'data-cui-tip': bi('管理 MEMORY.md、接入外部 MCP / Obsidian 只读库、配置向量重排 (Embedding) 与召回测试。', 'Configure MEMORY.md, MCP/Obsidian bridges, Embeddings & X-Ray recall.'),
        onClick: () => patch({ extMemSubTab: 'bridge' }),
      }, h(Icon, { name: 'sliders', size: 12.5 })),
      writable
        ? h('button', {
            type: 'button',
            className: 'cui-sq-btn',
            'data-active': addOpen ? '1' : '0',
            'aria-label': bi('记一条新偏好/规矩', 'Add Memory'),
            'data-cui-tip-title': bi('记一条轻量记忆', 'New Memory Note'),
            'data-cui-tip': bi('记录一句话偏好、称呼约定或轻量线索；长篇可复现经验建议直接放到「资料」页签。', 'Jot down a quick preference or clue. Long playbooks belong in Docs.'),
            onClick: () => setAddOpen(v => !v),
          }, h(Icon, { name: addOpen ? 'x' : 'plus', size: 13 }))
        : null,
    ),

    // Single-line category strip (auto-hidden when < 5 items & unfiltered)
    (activeItems.length >= 5 || catFilter !== 'all' || Boolean(String(query || '').trim()))
      ? h(
          'div',
          { className: 'cui-chips' },
          catOrder.map(cat => {
            const cm = cuiMemBucketMeta(cat)
            const cnt = catCounts[cat] || 0
            if (cnt === 0 && catFilter !== cat) return null
            const tipObj = CUI_MEM_CAT_TIPS[cat] || CUI_MEM_CAT_TIPS.all
            return h('button', {
              key: cat,
              type: 'button',
              className: 'cui-chip',
              'data-active': catFilter === cat ? '1' : '0',
              'data-cui-tip-title': bi(cm.labelZh, cm.labelEn),
              'data-cui-tip-meta': `${cnt} ${bi('条', 'items')}`,
              'data-cui-tip': bi(tipObj.zh, tipObj.en),
              onClick: () => setCatFilter(catFilter === cat ? 'all' : cat),
            },
            h('span', { className: 'cui-chip-dot', 'data-cat': cat }),
            `${bi(cm.labelZh, cm.labelEn)} ${cnt}`)
          }),
          h('button', {
            type: 'button',
            className: 'cui-chip',
            'data-active': catFilter === 'all' ? '1' : '0',
            'data-cui-tip-title': bi('全部有效记忆', 'All Active Memories'),
            'data-cui-tip-meta': `${activeItems.length} ${bi('条', 'items')}`,
            'data-cui-tip': bi(CUI_MEM_CAT_TIPS.all.zh, CUI_MEM_CAT_TIPS.all.en),
            onClick: () => setCatFilter('all'),
          }, `${bi('全部', 'All')} (${activeItems.length})`),
        )
      : null,

    // Recessed inline Add Memory composer
    addOpen && writable
      ? h(
          'div',
          { className: 'cui-card', style: { padding: '9px 10px', marginBottom: 8, display: 'flex', flexDirection: 'column', gap: 7 } },
          h('textarea', {
            className: 'cui-well-textarea',
            placeholder: bi('记一句大概细节、习惯偏好或轻量线索（可复现经验与避坑指南建议存「资料」档案柜）…', 'Jot light clues or personal preferences (reusable playbooks belong in Docs)...'),
            value: addText,
            onChange: e => setAddText(e.target.value),
          }),
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' } },
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' } },
              catOrder.map(cat => {
                const cm = cuiMemBucketMeta(cat)
                const tipObj = CUI_MEM_CAT_TIPS[cat] || CUI_MEM_CAT_TIPS.all
                return h('button', {
                  key: cat,
                  type: 'button',
                  className: 'cui-chip',
                  'data-active': addCat === cat ? '1' : '0',
                  'data-cui-tip-title': bi(cm.labelZh, cm.labelEn),
                  'data-cui-tip': bi(tipObj.zh, tipObj.en),
                  onClick: () => setAddCat(cat),
                }, bi(cm.labelZh, cm.labelEn))
              }),
            ),
            h(
              'div',
              { className: 'cui-btn-group' },
              h('label', {
                style: { display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--cui-muted)', cursor: 'pointer', marginRight: 4 },
                'data-cui-tip-title': bi('设为常驻记忆', 'Pin Memory'),
                'data-cui-tip': bi('常驻条目的活力度永远保持 100%，不会随时间淡出，每次助手沟通都会优先读取。', 'Pinned entries stay at 100% vitality and never decay.'),
              },
                h('input', {
                  type: 'checkbox',
                  checked: addPinned,
                  onChange: e => setAddPinned(Boolean(e.target.checked)),
                }),
                bi('常驻', 'Pin')),
              h('button', {
                type: 'button',
                className: 'cui-btn',
                onClick: () => setAddOpen(false),
              }, bi('取消', 'Cancel')),
              h('button', {
                type: 'button',
                className: 'cui-btn',
                'data-tone': 'primary',
                disabled: !addText.trim() || savingAdd,
                onClick: () => void handleSaveNew(),
              }, savingAdd ? bi('保存中…', 'Saving…') : bi('记住', 'Save')),
            ),
          ),
        )
      : null,

    // Collapsible Theme-specific Profile Strip (concise 1-line summary until expanded)
    themeId === 'linen'
      ? h(
          'div',
          { className: 'cui-ed-profile-quote' },
          h(
            'div',
            { className: 'cui-profile-head' },
            h('button', {
              type: 'button',
              className: 'cui-mem-profile-toggle',
              'aria-expanded': profileExpanded ? 'true' : 'false',
              'data-cui-tip-title': bi('五维用户画像 (USER_PROFILE.md)', '5-Dimension User Profile'),
              'data-cui-tip': bi('浓缩你的称呼、沟通节奏、偏好红线与背景；点此折叠或展开摘要，或点右侧编辑与锁定栏目。', 'Compact 5-dimension profile summary. Click to collapse/expand or edit sections.'),
              onClick: () => setProfileExpanded(v => !v),
            },
            h('span', { className: 'cui-ed-profile-title' }, `${profileExpanded ? '▾' : '▸'} ${bi('助手对你的了解', 'What Chief Knows')}`),
            !profileExpanded && profileSummary.length > 0
              ? h('span', { className: 'cui-mem-profile-inline' }, profileSummary[0])
              : null),
            h('button', {
              type: 'button',
              className: 'cui-ed-link-btn',
              'data-active': '1',
              'data-cui-tip-title': bi('编辑或锁定画像栏目', 'Edit & Lock Profile'),
              'data-cui-tip': bi('手动调整助手对你的认知，并可点🔒锁定重要栏目防止被自动提炼覆盖。', 'Customize sections or lock entries against background distillation.'),
              onClick: () => patch({ extMemSubTab: 'profile' }),
            }, bi('画像编辑 →', 'Edit Profile →')),
          ),
          profileExpanded
            ? h(
                'div',
                { className: 'cui-ed-profile-text' },
                profileSummary.length > 0
                  ? profileSummary.join('、')
                  : bi('日常对话中会自动记住你的节奏与偏好，点右侧随时微调。', 'Distills your habits over time. Click Edit Profile to customize.'),
              )
            : null,
        )
      : themeId === 'prism'
        ? h(
            'div',
            { className: 'cui-prm-bento', style: { marginBottom: 8 } },
            h(
              'div',
              { className: 'cui-prm-row', style: { padding: '7px 10px', cursor: 'default' } },
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
                h('button', {
                  type: 'button',
                  className: 'cui-mem-profile-toggle',
                  'aria-expanded': profileExpanded ? 'true' : 'false',
                  'data-cui-tip-title': bi('五维用户画像 (USER_PROFILE.md)', '5-Dimension User Profile'),
                  'data-cui-tip': bi('浓缩你的称呼、沟通节奏、偏好红线与背景；点此折叠或展开摘要，或点右侧编辑与锁定栏目。', 'Compact 5-dimension profile summary. Click to collapse/expand or edit sections.'),
                  onClick: () => setProfileExpanded(v => !v),
                },
                h('span', { className: 'cui-prm-micro-badge', 'data-cat': 'clue' }, 'PROFILE'),
                h('span', { style: { fontSize: 12, fontWeight: 500, color: 'var(--cui-text)' } }, `${profileExpanded ? '▾' : '▸'} ${bi('助手对你的了解', 'What Chief Knows')}`),
                !profileExpanded && profileSummary.length > 0
                  ? h('span', { className: 'cui-mem-profile-inline' }, profileSummary[0])
                  : null),
                h('button', {
                  type: 'button',
                  className: 'cui-btn',
                  'data-tone': 'cyan',
                  style: { height: 22, padding: '0 8px', fontSize: 10.5, flexShrink: 0 },
                  'data-cui-tip-title': bi('编辑或锁定画像栏目', 'Edit & Lock Profile'),
                  'data-cui-tip': bi('手动调整助手对你的认知，并可点🔒锁定重要栏目防止被自动提炼覆盖。', 'Customize sections or lock entries against background distillation.'),
                  onClick: () => patch({ extMemSubTab: 'profile' }),
                }, bi('画像编辑', 'Edit Profile')),
              ),
              profileExpanded
                ? h('div', { style: { fontSize: 11.5, color: 'var(--cui-muted)', lineHeight: 1.48, marginTop: 4 } },
                    profileSummary.length > 0
                      ? profileSummary.join('、')
                      : bi('日常对话中会自动记住你的节奏与偏好，点右侧随时微调。', 'Distills your habits over time. Click Edit Profile to customize.'))
                : null,
            ),
          )
        : h(
            'div',
            { className: themeId === 'glass' ? 'cui-cdx-section cui-cdx-profile' : 'cui-profile-card' },
            h(
              'div',
              { className: 'cui-profile-head' },
              h('button', {
                type: 'button',
                className: 'cui-mem-profile-toggle',
                'aria-expanded': profileExpanded ? 'true' : 'false',
                'data-cui-tip-title': bi('五维用户画像 (USER_PROFILE.md)', '5-Dimension User Profile'),
                'data-cui-tip': bi('浓缩你的称呼、沟通节奏、偏好红线与背景；点此折叠或展开摘要，或点右侧编辑与锁定栏目。', 'Compact 5-dimension profile summary. Click to collapse/expand or edit sections.'),
                onClick: () => setProfileExpanded(v => !v),
              },
              h('span', { style: { fontSize: 12, fontWeight: 600, color: 'var(--cui-text)' } }, `${profileExpanded ? '▾' : '▸'} ${bi('助手对你的了解', 'What Chief Knows')}`),
              !profileExpanded && profileSummary.length > 0
                ? h('span', { className: 'cui-mem-profile-inline' }, profileSummary[0])
                : null),
              h('button', {
                type: 'button',
                className: 'cui-btn',
                'data-tone': 'cyan',
                style: { height: 22, padding: '0 8px', fontSize: 10.5, flexShrink: 0 },
                'data-cui-tip-title': bi('编辑或锁定画像栏目', 'Edit & Lock Profile'),
                'data-cui-tip': bi('手动调整助手对你的认知，并可点🔒锁定重要栏目防止被自动提炼覆盖。', 'Customize sections or lock entries against background distillation.'),
                onClick: () => patch({ extMemSubTab: 'profile' }),
              }, bi('画像编辑', 'Edit Profile')),
            ),
            profileExpanded
              ? h(
                  'div',
                  { style: { fontSize: 11.5, color: 'var(--cui-muted)', lineHeight: 1.48 } },
                  profileSummary.length > 0
                    ? profileSummary.join('、')
                    : bi('日常对话中会自动记住你的节奏与偏好，点右侧随时微调。', 'Distills your habits over time. Click Edit Profile to customize.'),
                )
              : null,
          ),

    // Active Memories (4 distinct React renderers per theme)
    loading && items.length === 0
      ? h('div', { style: { padding: 20, textAlign: 'center', fontSize: 12, color: 'var(--cui-faint)' } }, bi('正在读取记忆…', 'Loading memories…'))
      : filteredActive.length === 0
        ? h(
            'div',
            { className: 'cui-empty' },
            h('div', { style: { fontSize: 12, color: 'var(--cui-muted)' } },
              query || pinOnly || catFilter !== 'all'
                ? bi('当前筛选下没有匹配的记忆', 'No memories match the current filter')
                : bi('助手记忆抽屉还是空的，只记大概细节与个人偏好（对主对话 0 字节隔离）。', 'No Chief memories yet. Stores light clues & preferences (0-byte isolated from @lead).')),
            writable && !query && !pinOnly && catFilter === 'all'
              ? h('button', {
                  type: 'button',
                  className: 'cui-btn',
                  'data-tone': 'accent',
                  onClick: () => setAddOpen(true),
                }, h(Icon, { name: 'plus', size: 11 }), bi('记下第一条偏好或规矩', 'Add First Memory'))
              : null,
          )
        : h(CuiMemoryListRenderer, {
            themeId,
            items: filteredActive,
            expandedId,
            editId,
            editDraft,
            savingEdit,
            writable,
            onToggleExpand: cardId => setExpandedId(prev => (prev === cardId ? '' : cardId)),
            onStartEdit: (cardId, fullText) => {
              setEditId(cardId)
              setEditDraft(fullText)
            },
            onCancelEdit: () => {
              setEditId('')
              setEditDraft('')
            },
            onChangeDraft: val => setEditDraft(val),
            onSaveEdit: it => handleSaveEdit(it),
            onTogglePin: it => handleTogglePin(it),
            onPromoteToArchive: it => handlePromoteToArchive(it),
            onForget: it => handleForget(it),
          }),

    // Collapsed Older / Superseded Section
    oldItems.length > 0
      ? h(
          'div',
          { style: { marginTop: 6 } },
          h('button', {
            type: 'button',
            className: 'cui-fold-link',
            'data-cui-tip-title': bi('已替代的早期记忆', 'Superseded Memories'),
            'data-cui-tip': bi('这些早期线索已被更新说法覆盖，不会再主动召回干扰助手判断，保留于此仅供回溯。', 'Earlier notes superseded by newer preferences; kept folded for reference.'),
            onClick: () => setShowOld(v => !v),
          }, showOld ? `▾ ${bi('收起已替代记录', 'Hide superseded')} (${oldItems.length})` : `▸ ${bi('已替代或早期记录', 'Superseded & earlier')} (${oldItems.length})`),
          showOld
            ? h(
                'div',
                { className: themeId === 'prism' ? 'cui-prm-bento' : (themeId === 'linen' ? 'cui-ed-stream' : 'cui-list'), style: { marginTop: 4 } },
                oldItems.map((it, idx) => {
                  const parsed = cuiSplitMemoryText(it.text || it.preview || '', it.title || '')
                  return h(
                    'div',
                    { key: it.id || `old-${idx}`, className: themeId === 'linen' ? 'cui-ed-entry' : (themeId === 'prism' ? 'cui-prm-row' : 'cui-card'), 'data-muted': '1', style: { padding: '8px 10px' } },
                    h('div', { className: 'cui-card-top' },
                      h('div', { className: 'cui-card-title', style: { fontSize: 12 } }, parsed.title),
                      h('span', { style: { fontSize: 10.5, color: 'var(--cui-faint)' } }, bi('已替代', 'Superseded'))),
                    parsed.preview ? h('div', { className: 'cui-card-preview' }, parsed.preview) : null,
                  )
                }),
              )
            : null,
        )
      : null,
  )
}

function EXTMEM_CAT_META_SAFE(cat) {
  return cuiMemBucket(cat)
}
