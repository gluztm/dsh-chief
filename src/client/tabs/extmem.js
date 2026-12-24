/**
 * tabs/extmem.js — 记忆工作台总控门面（1 总控 + 2 渠道）
 *
 *   - 渠道 1：./extmem/book-and-diary.js   （记忆清单/星图 · 情感双栏 · 用户画像）
 *   - 渠道 2：./extmem/bridge-and-studio.js （外部连接器 · 高级调试 · 提示词工坊）
 */
import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { patch } from '../store.js'
import { updateSecConfig, probeExternalMemoryApi, discoverExternalMemoryApi, listExternalMemoryApi, addExternalMemoryApi, updateExternalMemoryApi, archiveExternalMemoryApi, restoreExternalMemoryApi, rollbackExternalMemoryApi, adoptSopMemoryApi, removeExternalMemoryApi, probeEmbeddingApi, getMemoryProfileApi, getMemoryPromptsApi, distillMemoryNowApi, fetchVoiceInboxApi } from '../api.js'
import { Icon, Switch } from '../components/common.js'
import { EXTMEM_CAT_ORDER, extMemCatMeta } from './extmem-starfield.js'
import {
  mergeExtMemTabDraft,
  EXTMEM_INPUT_STYLE,
  EXTMEM_SAMPLE_NOTES_ZH,
  EXTMEM_SAMPLE_NOTES_EN,
  computeClientStats,
  renderExtMemBookAndDiary,
} from './extmem/book-and-diary.js'
import { renderExtMemBridgeAndStudio } from './extmem/bridge-and-studio.js'

export function ExternalMemoryTab({ view, embedded = false }) {
  const meta = view.chiefMeta || {}
  const [draft, setDraft] = React.useState(() => mergeExtMemTabDraft(meta.externalMemory))
  const emotionSplitActive = Boolean(draft.moodSlot.enabled && draft.moodSlot.emotionSplitView)
  const rawSub = (view && view.extMemSubTab) || 'book'
  const subTab = (rawSub === 'profile')
    ? 'profile'
    : (rawSub === 'bridge' || rawSub === 'probe' || rawSub === 'prompts' || rawSub === 'curve')
      ? 'bridge'
      : (rawSub === 'emotion' && emotionSplitActive)
        ? 'emotion'
        : 'book'
  const setSubTab = next => patch({ extMemSubTab: next })
  const outerRailMode = (view && view.navLayout) === 'sidebar'
  const [bookDisplayMode, setBookDisplayMode] = React.useState(() => (rawSub === 'sky' ? 'sky' : 'list'))
  const [advTool, setAdvTool] = React.useState(() => (['probe', 'prompts', 'curve'].includes(rawSub) ? rawSub : 'probe'))
  const [newEmotionText, setNewEmotionText] = React.useState('')
  const [skyMode, setSkyMode] = React.useState('2d')
  const [skyResetTick, setSkyResetTick] = React.useState(0)
  const [importingMd, setImportingMd] = React.useState(false)
  const importMdInputRef = React.useRef(null)
  const [sources, setSources] = React.useState([])
  const [scanning, setScanning] = React.useState(false)
  const [items, setItems] = React.useState([])
  const [serverStats, setServerStats] = React.useState(null)
  const [itemsLoading, setItemsLoading] = React.useState(false)
  const [writable, setWritable] = React.useState(true)
  const [memoryPath, setMemoryPath] = React.useState('')

  // Studio states: User Profile, Prompt Studio & Optional Embedding Probe
  const [profileData, setProfileData] = React.useState(null)
  const [profilePath, setProfilePath] = React.useState('')
  const [profileLoading, setProfileLoading] = React.useState(false)
  const [promptsList, setPromptsList] = React.useState([])
  const [promptsPath, setPromptsPath] = React.useState('')
  const [promptsLoading, setPromptsLoading] = React.useState(false)
  const [distillingNow, setDistillingNow] = React.useState(false)
  const [clearEmbKey, setClearEmbKey] = React.useState(false)
  const [embProbeBusy, setEmbProbeBusy] = React.useState(false)
  const [embProbeResult, setEmbProbeResult] = React.useState(null)

  // Quick capture state
  const [captureOpen, setCaptureOpen] = React.useState(false)
  const [newMemoryText, setNewMemoryText] = React.useState('')
  const [newCategory, setNewCategory] = React.useState('')
  const [newPinned, setNewPinned] = React.useState(false)
  const [savingNote, setSavingNote] = React.useState(false)

  // Notebook filters & inline editing
  const [bookFilterOpen, setBookFilterOpen] = React.useState(false)
  const [showOldMemories, setShowOldMemories] = React.useState(false)
  const [catFilter, setCatFilter] = React.useState('all')
  const [stageFilter, setStageFilter] = React.useState('all')
  const [bookSearch, setBookSearch] = React.useState('')
  const [editingId, setEditingId] = React.useState('')
  const [editingText, setEditingText] = React.useState('')
  const [openConsolidatedId, setOpenConsolidatedId] = React.useState('')

  // X-ray probe & advanced settings (optional companion/debug blocks default collapsed)
  const [moodExtOpen, setMoodExtOpen] = React.useState(false)
  const [advancedOpen, setAdvancedOpen] = React.useState(false)
  const [clearMemTok, setClearMemTok] = React.useState(false)
  const [probeQuery, setProbeQuery] = React.useState('我平时的回复习惯和项目规矩有哪些')
  const [probeBusy, setProbeBusy] = React.useState(false)
  const [probeResult, setProbeResult] = React.useState(null)
  const [showMemoryFilePath, setShowMemoryFilePath] = React.useState(false)

  React.useEffect(() => {
    void fetchVoiceInboxApi()
  }, [subTab])

  const latestReplyAt = (view.secLatestReply && view.secLatestReply.at) || 0
  React.useEffect(() => {
    if (latestReplyAt > 0 && view.tab === 'extmem' && subTab === 'book') {
      void refreshDiscoveryAndList()
    }
  }, [latestReplyAt])

  React.useEffect(() => {
    setDraft(mergeExtMemTabDraft(meta.externalMemory))
    setClearMemTok(false)
    setClearEmbKey(false)
  }, [JSON.stringify(meta.externalMemory || null)])

  const loadUserProfileState = async () => {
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

  const loadPromptsState = async () => {
    setPromptsLoading(true)
    try {
      const res = await getMemoryPromptsApi()
      if (res && res.ok) {
        setPromptsList(Array.isArray(res.prompts) ? res.prompts : [])
        if (res.promptsPath) setPromptsPath(res.promptsPath)
      }
    } finally {
      setPromptsLoading(false)
    }
  }

  React.useEffect(() => {
    if (subTab === 'profile') void loadUserProfileState()
    else if (subTab === 'book' && !profileData && !profileLoading) void loadUserProfileState()
    else if (subTab === 'bridge' && advancedOpen && advTool === 'prompts') void loadPromptsState()
  }, [subTab, advancedOpen, advTool, view.sessionId])

  const applyListResponse = listRes => {
    if (!listRes) return
    if (Array.isArray(listRes.items)) setItems(listRes.items)
    if (listRes.stats && typeof listRes.stats === 'object') setServerStats(listRes.stats)
    if (typeof listRes.writable === 'boolean') setWritable(listRes.writable)
    if (typeof listRes.memoryPath === 'string') setMemoryPath(listRes.memoryPath)
  }

  const refreshDiscoveryAndList = async (cfgOverride = null) => {
    setScanning(true)
    setItemsLoading(true)
    try {
      const [discRes, listRes] = await Promise.all([
        discoverExternalMemoryApi(),
        listExternalMemoryApi(cfgOverride, { limit: 500 }),
      ])
      if (discRes && Array.isArray(discRes.sources)) setSources(discRes.sources)
      applyListResponse(listRes)
    } finally {
      setScanning(false)
      setItemsLoading(false)
    }
  }

  React.useEffect(() => {
    void refreshDiscoveryAndList()
  }, [
    view.sessionId,
    draft.memorySlot.kind,
    draft.memorySlot.endpoint,
    draft.memorySlot.vaultPath,
    draft.memorySlot.decayHalfLifeDays,
  ])

  const status = meta.externalMemoryStatus || {}
  const cordisProviders = Array.isArray(status.cordisProviders) ? status.cordisProviders : []
  const sessionKey = view.sessionId ? `session:${view.sessionId}` : ''
  const wsPolicy = (sessionKey && draft.workspacePolicies[sessionKey]) || status.policy || 'read-write'
  const memDegraded = Boolean(status.memory && status.memory.degraded)
  const activeKind = draft.memorySlot.kind || 'none'
  const isEffectiveOn = Boolean(draft.enabled && activeKind !== 'none' && wsPolicy !== 'disabled')
  const halfLifeDays = draft.memorySlot.decayHalfLifeDays || 21
  const stats = serverStats && Number.isFinite(Number(serverStats.total)) && Number(serverStats.total) >= items.length
    ? serverStats
    : computeClientStats(items, halfLifeDays)

  const buildSavePayload = (nextDraft = draft) => ({
    enabled: Boolean(nextDraft.enabled),
    memorySlot: {
      ...nextDraft.memorySlot,
      ...(clearMemTok ? { clearAuthToken: true, authToken: '' } : {}),
    },
    moodSlot: {
      ...nextDraft.moodSlot,
    },
    embedding: {
      ...nextDraft.embedding,
      ...(clearEmbKey ? { clearApiKey: true, apiKey: '' } : {}),
    },
    autoDistill: {
      ...nextDraft.autoDistill,
    },
    workspacePolicies: nextDraft.workspacePolicies,
  })

  const saveConfig = async (nextDraft, toastMsg = '') => {
    setDraft(nextDraft)
    const res = await updateSecConfig({ externalMemory: buildSavePayload(nextDraft) })
    if (res && res.ok !== false && toastMsg) {
      patch({ notice: toastMsg })
    }
    return res
  }

  const toggleMasterSwitch = async on => {
    const nextKind = on && activeKind === 'none' ? 'builtin-md' : activeKind
    const next = {
      ...draft,
      enabled: on,
      memorySlot: {
        ...draft.memorySlot,
        enabled: true,
        kind: nextKind,
        label: nextKind === 'builtin-md' && !draft.memorySlot.label ? '自带记事本' : draft.memorySlot.label,
      },
    }
    await saveConfig(
      next,
      on
        ? bi('已开启参谋长专属记忆（不占主对话空间）', 'Chief memory enabled (0-byte @lead isolation)')
        : bi('已暂停参谋长专属记忆', 'Chief memory paused'),
    )
    if (on) void refreshDiscoveryAndList(buildSavePayload(next))
  }

  const pickDiscoveredSource = async src => {
    if (!src || !src.applyPatch) return
    const p = src.applyPatch
    const next = {
      ...draft,
      enabled: true,
      memorySlot: p.memorySlot ? { ...draft.memorySlot, ...p.memorySlot } : draft.memorySlot,
      moodSlot: p.moodSlot ? { ...draft.moodSlot, ...p.moodSlot } : draft.moodSlot,
    }
    await saveConfig(next, bi(`已切换到「${src.title}」`, `Switched to "${src.title}"`))
    void refreshDiscoveryAndList(buildSavePayload(next))
  }

  const isSourceSelected = src => {
    if (!draft.enabled || !src) return false
    if (src.slot === 'mood') {
      return draft.moodSlot.enabled && draft.moodSlot.kind === 'cordis' && draft.moodSlot.cordisProviderId === src.cordisProviderId
    }
    if (src.kind === 'builtin-md') return activeKind === 'builtin-md'
    if (src.kind === 'mcp-http') return activeKind === 'mcp-http' && draft.memorySlot.endpoint === src.endpoint
    if (src.kind === 'markdown-vault') return activeKind === 'markdown-vault' && draft.memorySlot.vaultPath === src.vaultPath
    if (src.kind === 'cordis') return activeKind === 'cordis' && draft.memorySlot.cordisProviderId === src.cordisProviderId
    return false
  }

  const submitAddMemory = async (rawText, overrideOpts = {}) => {
    const text = String(rawText !== undefined ? rawText : newMemoryText).trim()
    if (!text || savingNote) return
    setSavingNote(true)
    try {
      if (!draft.enabled || activeKind === 'none') {
        const autoDraft = {
          ...draft,
          enabled: true,
          memorySlot: { ...draft.memorySlot, enabled: true, kind: 'builtin-md', label: '自带记事本' },
        }
        await saveConfig(autoDraft)
      }
      const res = await addExternalMemoryApi(text, {
        category: overrideOpts.category !== undefined ? overrideOpts.category : newCategory,
        pinned: overrideOpts.pinned !== undefined ? overrideOpts.pinned : newPinned,
      })
      if (res && res.ok) {
        if (rawText === undefined) {
          setNewMemoryText('')
          setNewCategory('')
          setNewPinned(false)
        }
        applyListResponse(res)
      }
    } finally {
      setSavingNote(false)
    }
  }

  const reinforceMemory = async id => {
    const res = await updateExternalMemoryApi({ id, reinforce: true })
    if (res && res.ok) applyListResponse(res)
  }

  const togglePinMemory = async (id, pinned) => {
    const res = await updateExternalMemoryApi({ id, pinned })
    if (res && res.ok) applyListResponse(res)
  }

  const updateMemoryItem = async payload => {
    const res = await updateExternalMemoryApi(payload)
    if (res && res.ok) applyListResponse(res)
    return res
  }

  const forgetMemory = async id => {
    const res = await removeExternalMemoryApi(id)
    if (res && res.ok) applyListResponse(res)
  }

  const archiveMemory = async (id, currentScope = '') => {
    const res = await archiveExternalMemoryApi({ id, currentScope })
    if (res && res.ok) applyListResponse(res)
  }

  const restoreMemory = async (id, currentScope = '') => {
    const res = await restoreExternalMemoryApi({ id, currentScope })
    if (res && res.ok) applyListResponse(res)
  }

  const rollbackMemory = async (id, currentScope = '') => {
    const res = await rollbackExternalMemoryApi({ id, versionIndex: 0, currentScope })
    if (res && res.ok) applyListResponse(res)
  }

  const adoptMemory = async (id, currentScope = '') => {
    const res = await adoptSopMemoryApi({ id, currentScope, promoteTo: 'user' })
    if (res && res.ok) applyListResponse(res)
  }

  const changeHalfLife = async days => {
    const next = {
      ...draft,
      memorySlot: { ...draft.memorySlot, decayHalfLifeDays: days },
    }
    await saveConfig(next, bi(`遗忘半衰期已设为 ${days} 天`, `Decay half-life set to ${days}d`))
    void refreshDiscoveryAndList(buildSavePayload(next))
  }

  const runProbe = async (customQ = '') => {
    const q = (customQ || probeQuery).trim() || '当前偏好与约定'
    if (customQ) setProbeQuery(customQ)
    setProbeBusy(true)
    setProbeResult(null)
    try {
      const res = await probeExternalMemoryApi({
        slot: 'memory',
        query: q,
        config: buildSavePayload(draft),
      })
      setProbeResult(res || { ok: false, error: '测试失败' })
    } finally {
      setProbeBusy(false)
    }
  }

  const updateMemSlot = patchFields => setDraft(prev => ({
    ...prev,
    memorySlot: { ...prev.memorySlot, ...patchFields },
  }))
  const updateMoodSlot = patchFields => setDraft(prev => ({
    ...prev,
    moodSlot: { ...prev.moodSlot, ...patchFields },
  }))
  const updateEmbeddingSlot = patchFields => setDraft(prev => ({
    ...prev,
    embedding: { ...prev.embedding, ...patchFields },
  }))
  const updateAutoDistillSlot = patchFields => setDraft(prev => ({
    ...prev,
    autoDistill: { ...prev.autoDistill, ...patchFields },
  }))

  const handleDistillNow = async () => {
    if (distillingNow) return
    setDistillingNow(true)
    try {
      const res = await distillMemoryNowApi()
      if (res && res.ok) {
        if (Array.isArray(res.items)) setItems(res.items)
        if (res.stats) setServerStats(res.stats)
        if (res.profile) setProfileData(res.profile)
        if (res.profilePath) setProfilePath(res.profilePath)
        const addedLen = Array.isArray(res.addedMemories) ? res.addedMemories.length : 0
        patch({
          notice: bi(
            `✦ 复盘完成：新增 ${addedLen} 条记忆${res.profileUpdated ? ' · 画像已更新' : ''}`,
            `✦ Distill complete: +${addedLen} memories${res.profileUpdated ? ' · profile updated' : ''}`,
          ),
        })
      } else {
        patch({ notice: (res && res.error) || bi('当前没有新的对话内容可复盘', 'No recent conversation turns to distill') })
      }
    } finally {
      setDistillingNow(false)
    }
  }

  const runEmbeddingProbe = async () => {
    setEmbProbeBusy(true)
    setEmbProbeResult(null)
    try {
      const res = await probeEmbeddingApi({
        ...draft.embedding,
        ...(clearEmbKey ? { clearApiKey: true, apiKey: '' } : {}),
      })
      setEmbProbeResult(res || { ok: false, error: '连接测试失败' })
    } finally {
      setEmbProbeBusy(false)
    }
  }

  const activeSourceTitle = (() => {
    const hit = sources.find(s => isSourceSelected(s) && s.slot !== 'mood')
    if (hit) return hit.title
    if (activeKind === 'builtin-md' || activeKind === 'none') return bi('自带记事本', 'Built-in Notebook')
    return draft.memorySlot.label || activeKind
  })()

  const engCatOrder = emotionSplitActive
    ? EXTMEM_CAT_ORDER.filter(c => c !== 'bond')
    : EXTMEM_CAT_ORDER.filter(c => c !== 'bond' || draft.moodSlot.enabled || (stats.byCategory.bond || 0) > 0)

  const emotionItems = items.filter(it => it && it.category === 'bond')

  const filteredBookItems = items.filter(it => {
    if (!it) return false
    if (emotionSplitActive && it.category === 'bond') return false
    if (catFilter !== 'all' && it.category !== catFilter) return false
    if (stageFilter === 'pinned' && !it.pinned) return false
    if (stageFilter === 'fading' && (it.vitality || 0) >= 60) return false
    if (bookSearch.trim()) {
      const q = bookSearch.trim().toLowerCase()
      if (!String(it.text || it.preview || '').toLowerCase().includes(q)) return false
    }
    return true
  })

  const exportMemoryMarkdown = () => {
    const today = new Date().toISOString().slice(0, 10)
    const lines = [
      '# DSH 助手记忆本 (MEMORY.md)',
      '',
      '> 纯文本可携带迁移备份，仅对助手生效。',
      '',
      ...items.map(it => {
        const d = it.date && /^\d{4}-\d{2}-\d{2}$/.test(it.date) ? it.date : today
        const last = it.lastActive && /^\d{4}-\d{2}-\d{2}$/.test(it.lastActive) ? it.lastActive : d
        const id = it.id || `cm-${Date.now().toString(36)}`
        const cat = EXTMEM_CAT_ORDER.includes(it.category) ? it.category : 'preference'
        const pin = it.pinned ? 1 : 0
        const hits = Math.max(0, Math.round(Number(it.hits) || 0))
        const txt = String(it.text || it.preview || '').replace(/[\r\n]+/g, ' ').trim()
        return txt ? `- [${d} | id=${id} | cat=${cat} | pin=${pin} | hits=${hits} | last=${last}] ${txt}` : ''
      }).filter(Boolean),
      '',
    ]
    try {
      const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `chief-memory-${today}.md`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => { try { URL.revokeObjectURL(url) } catch {} }, 1500)
      patch({ notice: bi(`已导出 ${items.length} 条记忆备份`, `Exported ${items.length} memory items`) })
    } catch {
      patch({ error: bi('导出失败', 'Export failed') })
    }
  }

  const importMemoryMarkdown = async file => {
    if (!file || importingMd) return
    setImportingMd(true)
    try {
      const raw = await file.text()
      const lines = raw.replace(/\r\n/g, '\n').split('\n')
      let count = 0
      for (const line of lines) {
        const t = line.trim()
        if (!t || t.startsWith('#') || t.startsWith('>')) continue
        let text = ''
        let category = ''
        let pinned = false
        const mm = t.match(/^-\s+\[([^\]]+)\]\s*(.+)$/)
        if (mm) {
          text = mm[2].trim()
          for (const part of mm[1].split('|').map(s => s.trim())) {
            if (part.startsWith('cat=') && EXTMEM_CAT_ORDER.includes(part.slice(4))) category = part.slice(4)
            else if (part.startsWith('pin=')) pinned = part.slice(4) === '1' || part.slice(4) === 'true'
          }
        } else {
          const pm = t.match(/^[-*]\s+(.+)$/)
          if (pm) text = pm[1].trim()
        }
        if (!text) continue
        const res = await addExternalMemoryApi(text, { category, pinned })
        if (res && res.ok) {
          count += 1
          applyListResponse(res)
        }
      }
      patch({ notice: bi(`已从备份导入 ${count} 条记忆`, `Imported ${count} memory items`) })
    } catch (err) {
      patch({ error: String((err && err.message) || err || '导入失败') })
    } finally {
      setImportingMd(false)
    }
  }

  const moodCordisList = cordisProviders.filter(p => p && (p.slot === 'mood' || p.slot === 'hybrid'))
  const detectedMoodSources = sources.filter(s => s && (s.slot === 'mood' || s.pluginSlot === 'mood' || s.pluginSlot === 'hybrid'))
  const sampleNotes = bi('zh', 'en') === 'en' ? EXTMEM_SAMPLE_NOTES_EN : EXTMEM_SAMPLE_NOTES_ZH
  const fadingItems = items.filter(it => it && !it.pinned && (it.vitality || 0) < 60)

  const navItems = [
    { key: 'book', icon: 'list', label: bi('记忆清单', 'Memories'), count: emotionSplitActive ? (stats.total - emotionItems.length) : stats.total },
    ...(emotionSplitActive
      ? [{ key: 'emotion', icon: 'heart', label: bi('情感记忆', 'Emotion'), count: emotionItems.length }]
      : []),
    { key: 'profile', icon: 'user', label: bi('用户画像', 'Profile') },
    { key: 'bridge', icon: 'sliders', label: bi('接入与设置', 'Setup') },
  ]
  const currentNavMeta = navItems.find(n => n.key === subTab) || navItems[0]

  const statusText = !draft.enabled
    ? bi('未开启', 'Off')
    : memDegraded
      ? bi('离线降级', 'Offline')
      : wsPolicy === 'disabled'
        ? bi('本窗口静音', 'Muted')
        : bi('运转中', 'Live')




  return h(
    'div',
    { className: 'dnb-view dnb-extmem-root', 'data-outer-rail': (outerRailMode || embedded) ? '1' : '0' },

    h(
      'div',
      { className: 'dnb-extmem-shell' },

      // =========================================================================
      // Left Sidebar Rail (Hidden when embedded inside CuiMemoryView)
      // =========================================================================
      !embedded
        ? h(
            'aside',
            { className: 'dnb-extmem-rail' },
            h(
              'div',
              { className: 'dnb-extmem-rail-brand' },
              h(
                'div',
                { className: 'dnb-extmem-rail-brand-left' },
                h('span', { className: 'dnb-extmem-rail-logo' }, h(Icon, { name: 'brain', size: 13.5 })),
                h('span', { className: 'dnb-extmem-rail-name' }, bi('记忆空间', 'Memory')),
              ),
            ),
            h(
              'div',
              { className: 'dnb-extmem-rail-nav' },
              navItems.map(n =>
                h(
                  'button',
                  {
                    key: n.key,
                    type: 'button',
                    className: 'dnb-extmem-rail-btn',
                    'data-active': subTab === n.key ? '1' : '0',
                    onClick: () => setSubTab(n.key),
                  },
                  h(
                    'span',
                    { className: 'dnb-extmem-rail-btn-label' },
                    h(Icon, { name: n.icon, size: 13 }),
                    h('span', null, n.label),
                  ),
                  n.count !== undefined
                    ? h('span', { className: 'dnb-extmem-rail-count' }, String(n.count))
                    : null,
                )),
            ),
            h(
              'div',
              { className: 'dnb-extmem-rail-foot' },
              h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
                activeSourceTitle),
              h('div', { style: { fontSize: 10, color: 'var(--dnb-text-3)' } },
                bi('不占用主对话上下文', 'Isolated from main chat')),
            ),
          )
        : null,

      // =========================================================================
      // Right Main Workspace Area
      // =========================================================================
      h(
        'div',
        { className: 'dnb-extmem-main' },

        // Header Bar (.dnb-extmem-hero, omitted when embedded inside CuiMemoryView)
        !embedded
          ? h(
              'div',
              { className: 'dnb-extmem-hero' },
              h(
                'div',
                { className: 'dnb-extmem-topbar' },
                h(
                  'div',
                  { className: 'dnb-extmem-topbar-left' },
                  subTab !== 'book'
                    ? h(
                        React.Fragment,
                        null,
                        h('button', {
                          type: 'button',
                          className: 'dnb-mini-btn',
                          onClick: () => setSubTab('book'),
                        }, bi('← 返回', '← Back')),
                        h('span', { className: 'dnb-extmem-title' }, currentNavMeta.label),
                        h(
                          'span',
                          { className: 'dnb-extmem-status-pill', 'data-live': isEffectiveOn ? '1' : '0' },
                          h('span', { className: 'dnb-extmem-status-dot' }),
                          statusText,
                        ),
                      )
                    : h(
                        'span',
                        {
                          className: 'dnb-docs-scope-tag',
                          title: bi('只给助手自己记的偏好与经验，不进入主对话上下文', 'Private preferences and lessons for Chief only (0-byte main-chat isolated)'),
                        },
                        bi('仅助手可见', 'Chief Only'),
                      ),
                ),
                h(
                  'div',
                  { className: 'dnb-extmem-topbar-actions' },
                  h(
                    'div',
                    {
                      'data-cui-memory-master-switch': '1',
                      style: {
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '2px 8px',
                        borderRadius: 999,
                        border: '1px solid var(--dnb-border)',
                        background: 'var(--dnb-well, rgba(148,163,184,0.08))',
                      },
                    },
                    h('span', { style: { fontSize: 11, fontWeight: 600, color: 'var(--dnb-text)' } }, bi('记忆总开关', 'Memory Switch')),
                    h(Switch, {
                      small: true,
                      checked: Boolean(draft.enabled),
                      onChange: on => void toggleMasterSwitch(on),
                    }),
                  ),
                  (subTab === 'book' && bookDisplayMode === 'list' && items.length > 0)
                    ? h('button', {
                        type: 'button',
                        className: 'dnb-extmem-tool-btn',
                        title: bi('筛选或搜索记忆', 'Filter or search memories'),
                        'data-active': (bookFilterOpen || catFilter !== 'all' || stageFilter !== 'all' || Boolean(bookSearch.trim())) ? '1' : '0',
                        onClick: () => setBookFilterOpen(v => !v),
                      }, h(Icon, { name: 'search', size: 12.5 }))
                    : null,
                  (subTab === 'book' && bookDisplayMode === 'sky')
                    ? h(
                        React.Fragment,
                        null,
                        h(
                          'div',
                          { className: 'dnb-extmem-dim-seg' },
                          h('button', {
                            type: 'button',
                            className: 'dnb-extmem-dim-btn',
                            'data-active': skyMode === '2d' ? '1' : '0',
                            onClick: () => setSkyMode('2d'),
                          }, bi('2D 平面', '2D')),
                          h('button', {
                            type: 'button',
                            className: 'dnb-extmem-dim-btn',
                            'data-active': skyMode === '3d' ? '1' : '0',
                            onClick: () => setSkyMode('3d'),
                          }, bi('3D 星空', '3D')),
                        ),
                        h('button', {
                          type: 'button',
                          className: 'dnb-extmem-tool-btn',
                          title: bi('重置视角', 'Reset view'),
                          onClick: () => setSkyResetTick(t => t + 1),
                        }, h(Icon, { name: 'refresh', size: 11.5 })),
                      )
                    : null,
                  subTab === 'book'
                    ? h('button', {
                        type: 'button',
                        className: 'dnb-extmem-tool-btn',
                        'data-active': bookDisplayMode === 'sky' ? '1' : '0',
                        title: bookDisplayMode === 'sky'
                          ? bi('返回记忆清单', 'Back to memory list')
                          : bi('按关联脉络翻看参谋长的记忆，不影响主对话', 'Browse Chief memories as a constellation; isolated from main chat'),
                        onClick: () => setBookDisplayMode(bookDisplayMode === 'sky' ? 'list' : 'sky'),
                      }, bookDisplayMode === 'sky' ? bi('← 清单', '← List') : bi('星图', 'Map'))
                    : null,
                  subTab === 'book' && bookDisplayMode === 'list'
                    ? h('button', {
                        type: 'button',
                        className: 'dnb-extmem-tool-btn',
                        title: bi('外置记忆库、心境开关等进阶设置，日常使用无需调整', 'Advanced setup for external vaults, mood slot, and embeddings'),
                        onClick: () => setSubTab('bridge'),
                      }, bi('设置', 'Setup'))
                    : null,
                  writable && subTab === 'book' && bookDisplayMode === 'list'
                    ? h('button', {
                        type: 'button',
                        className: 'dnb-extmem-tool-btn',
                        'data-active': captureOpen ? '1' : '0',
                        title: bi('记一条私享记忆', 'Add private memory'),
                        onClick: () => setCaptureOpen(v => !v),
                      }, h(Icon, { name: captureOpen ? 'x' : 'plus', size: 12.5 }))
                    : null,
                ),
              ),
            )
          : null,

        // Quick Capture Drawer
        (captureOpen && writable)
          ? h(
              'div',
              { className: 'dnb-extmem-capture' },
              h(
                'div',
                { style: { display: 'flex', gap: 8, alignItems: 'center' } },
                h('input', {
                  className: 'dnb-input',
                  style: { ...EXTMEM_INPUT_STYLE, flex: 1 },
                  placeholder: bi('一句话写下你的偏好、规矩或项目决策（自动归类点亮星图）…', 'Write a habit, rule, or decision…'),
                  value: newMemoryText,
                  onChange: e => setNewMemoryText(e.target.value),
                  onKeyDown: e => {
                    if (e.key === 'Enter' && newMemoryText.trim()) void submitAddMemory()
                  },
                }),
                h('button', {
                  type: 'button',
                  className: 'dnb-primary-btn',
                  style: { minHeight: 34, padding: '0 14px', fontSize: 12, flexShrink: 0 },
                  disabled: savingNote || !newMemoryText.trim(),
                  onClick: () => void submitAddMemory(),
                }, savingNote ? bi('保存中…', 'Saving…') : bi('记住这条', 'Save')),
              ),
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' } },
                h(
                  'div',
                  { className: 'dnb-extmem-cat-pills' },
                  h('button', {
                    type: 'button',
                    className: 'dnb-extmem-cat-pill',
                    'data-active': newCategory === '' ? '1' : '0',
                    onClick: () => setNewCategory(''),
                  }, bi('自动归类', 'Auto')),
                  EXTMEM_CAT_ORDER.map(cat => {
                    const m = extMemCatMeta(cat)
                    return h('button', {
                      key: cat,
                      type: 'button',
                      className: 'dnb-extmem-cat-pill',
                      style: { '--cat-color': m.color },
                      'data-active': newCategory === cat ? '1' : '0',
                      onClick: () => setNewCategory(cat),
                    }, h('span', { className: 'dnb-extmem-cat-dot' }), bi(m.labelZh, m.labelEn))
                  }),
                ),
                h('button', {
                  type: 'button',
                  className: 'dnb-mini-btn',
                  'data-tone': newPinned ? 'amber' : undefined,
                  onClick: () => setNewPinned(v => !v),
                }, h(Icon, { name: 'pin', size: 11 }), newPinned ? bi('常驻不遗忘', 'Pinned') : bi('设为常驻', 'Pin')),
              ),
            )
          : null,

        renderExtMemBookAndDiary({
          view,
          draft,
          nav: { emotionSplitActive, subTab, setSubTab, bookDisplayMode, skyMode, setSkyMode, skyResetTick },
          data: {
            items, itemsLoading, writable, profileData, setProfileData, profilePath, setProfilePath,
            profileLoading, distillingNow, savingNote, stats, engCatOrder, emotionItems, filteredBookItems, sampleNotes,
          },
          filters: {
            bookFilterOpen, showOldMemories, setShowOldMemories, catFilter, setCatFilter,
            stageFilter, setStageFilter, bookSearch, setBookSearch,
            newEmotionText, setNewEmotionText, editingId, setEditingId, editingText, setEditingText,
            openConsolidatedId, setOpenConsolidatedId,
          },
          actions: {
            saveConfig, submitAddMemory, reinforceMemory, togglePinMemory, updateMemoryItem,
            forgetMemory, archiveMemory, restoreMemory, rollbackMemory, adoptMemory, handleDistillNow,
          },
        }),
        renderExtMemBridgeAndStudio({
          draft,
          nav: { subTab, advTool, setAdvTool, moodExtOpen, setMoodExtOpen, advancedOpen, setAdvancedOpen },
          sources: {
            importingMd, importMdInputRef, sources, scanning, items, writable,
            promptsList, setPromptsList, promptsPath, promptsLoading,
            sessionKey, wsPolicy, activeKind, halfLifeDays, stats,
            moodCordisList, detectedMoodSources, fadingItems,
          },
          probe: {
            setClearEmbKey, embProbeBusy, embProbeResult, setEmbProbeResult,
            setClearMemTok, probeQuery, setProbeQuery, probeBusy, probeResult,
          },
          actions: {
            refreshDiscoveryAndList, saveConfig, pickDiscoveredSource, isSourceSelected,
            reinforceMemory, changeHalfLife, runProbe, updateMemSlot, updateMoodSlot,
            updateEmbeddingSlot, runEmbeddingProbe, exportMemoryMarkdown, importMemoryMarkdown,
          },
        }),
      ),
    ),
  )
}
