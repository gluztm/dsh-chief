/**
 * src/client/v3/diy-workshop.js — 「DIY 工坊」总控门面（1 总控 + 2 渠道）
 *
 *   - 渠道 1：./diy/hub-store.js         （社区索引缓存、偏好排序、快照回滚与 JSON 包导出）
 *   - 渠道 2：./diy/community-panels.js  （壁纸预览与皮肤/提示词/拦截墙 DIY 子面板）
 */
import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { patch, saveUiSkin, saveCustomSkin, runtimeRefs } from '../store.js'
import {
  copyText,
  saveGuardWallApi,
  setAllGuardWallsScopeApi,
  removeGuardWallApi,
  getMemoryPromptsApi,
  saveMemoryPromptApi,
  resetMemoryPromptApi,
} from '../api.js'
import { Icon, InstalledWallPacks, isWallPack, WallTile } from '../components/common.js'
import { ThemeDiyWorkshop } from '../components/modals.js'
import { CUI_THEMES, CUI_THEME_ORDER, CUI_DEFAULT_THEME, cuiSkinFromTheme, cuiSaveTheme } from './themes.js'
import { cuiSegClassForTheme } from './page-chrome.js'
import {
  CUI_DIY_COMMUNITY_INDEX_URL,
  CUI_DIY_SORT_OPTIONS,
  CUI_DIY_WALLPAPER_SEEDS,
  cuiDiySortEntries,
  cuiDiyCapturePreApplySnapshot,
  cuiDiyConsumePreApplySnapshot,
  cuiDiyClearPreApplySnapshots,
  cuiDiyUnapplyPreset,
  cuiDiyUnapplyWallpaper,
  buildSeedHubIndex,
  useDiyCommunityHub,
  cuiOpenExternalUrl,
  copyTextSafe,
  cuiDiyIsPresetActive,
  cuiDiyBuildSkinBundle,
  cuiDiyIsWallpaperActive,
  cuiDiyBuildWallpaperBundle,
  cuiDiyBuildCategoryTemplate,
  cuiDiyTriggerJsonDownload,
} from './diy/hub-store.js'
import { cuiDiyRenderWallpaperPreview, renderDiySkinPane } from './diy/community-panels.js'

export const CUI_DIY_COMMUNITY_REPO_URL = 'https://github.com/gluztm/dsh-chief-hub'

export const CUI_DIY_COLOR_PRESETS = [
  {
    id: 'eye-care-green',
    official: true,
    zh: '护眼柔绿',
    en: 'Eye-Care Green',
    tagZh: '官方',
    tagEn: 'Official',
    likes: 0,
    comments: 0,
    discussionUrl: 'https://github.com/gluztm/dsh-chief-hub/discussions/4',
    updatedAt: 0,
    swatches: ['#4ea874', '#6ec492', '#d9b85f', '#0f1b14'],
    diySeed: {
      name: '护眼柔绿',
      accentHex: '#4ea874',
      secondaryHex: '#6ec492',
      warmHex: '#d9b85f',
      bgTintHex: '#0f1b14',
      ambientGlow: false,
      radius: 'round',
      serifTitle: false,
      moodNote: '官方低疲劳护眼绿色调，长时间专注阅读与协作更舒适',
    },
  },
]

export const CUI_DIY_COMMUNITY_CATEGORIES = [
  {
    id: 'theme',
    icon: 'palette',
    zh: '主题色板',
    en: 'Theme',
    pathHint: 'themes/*.json',
    schema: 'custom-skin-v1',
    label: 'community-theme',
  },
  {
    id: 'wallpaper',
    icon: 'image',
    zh: '壁纸背景',
    en: 'Wallpaper',
    pathHint: 'wallpapers/*.json',
    schema: 'wallpaper/v1',
    label: 'community-wallpaper',
  },
  {
    id: 'prompt',
    icon: 'fileText',
    zh: '提示词包',
    en: 'Prompts',
    pathHint: 'prompts/*.json',
    schema: 'PROMPTS.json',
    label: 'community-prompt',
  },
  {
    id: 'wall',
    icon: 'shield',
    zh: '拦截墙',
    en: 'Guard Wall',
    pathHint: 'walls/*.json',
    schema: 'guard-wall/v1',
    label: 'community-wall',
  },
  {
    id: 'plugin',
    icon: 'puzzle',
    zh: '卫星插件',
    en: 'Satellites',
    pathHint: 'registry/*.json',
    schema: 'dsh-chief.extension/v1',
    label: 'community-plugin',
  },
]

export const CUI_DIY_CONTRACTS = [
  { id: 'dsh-chief.extension/v1', kindZh: '卫星总线', kindEn: 'Bus' },
  { id: 'dsh-chief.provider/v1', kindZh: '外接记忆', kindEn: 'Memory' },
  { id: 'custom-skin-v1', kindZh: '皮肤色板', kindEn: 'Skin' },
  { id: 'wallpaper/v1', kindZh: '壁纸背景', kindEn: 'Wallpaper' },
  { id: 'PROMPTS.json', kindZh: '提示词', kindEn: 'Prompts' },
  { id: 'guard-wall/v1', kindZh: '安全拦截墙', kindEn: 'Guard Wall' },
]

function cuiResolveHostPluginSurfaces() {
  try {
    const ctx = runtimeRefs && runtimeRefs.hostCtx
    const pm = (runtimeRefs && runtimeRefs.pluginManager)
      || (ctx && typeof ctx.get === 'function'
        ? (ctx.get('remote.pluginManager') || (ctx.get('remote') && ctx.get('remote').pluginManager))
        : (ctx && ctx.remote && ctx.remote.pluginManager))
      || null
    const nav = (runtimeRefs && runtimeRefs.pluginNavigation)
      || (ctx && typeof ctx.get === 'function' ? ctx.get('pluginNavigation') : (ctx && ctx.pluginNavigation))
      || null
    return {
      pluginManager: pm && typeof pm.installBundle === 'function' ? pm : null,
      pluginNavigation: nav && typeof nav.openBundle === 'function' ? nav : null,
    }
  } catch {
    return { pluginManager: null, pluginNavigation: null }
  }
}

function cuiDiyRenderMiniPreview(preset) {
  const sw = preset.swatches || ['#4ea874', '#6ec492', '#d9b85f', '#0f1b14']
  const accent = sw[0] || '#4ea874'
  const secondary = sw[1] || '#6ec492'
  const warm = sw[2] || '#d9b85f'
  const bg = sw[3] || '#0f1b14'
  return h(
    'div',
    {
      className: 'cui-diy-mini-preview',
      style: { '--mp-bg': bg, '--mp-accent': accent, '--mp-sec': secondary, '--mp-warm': warm },
      'aria-hidden': 'true',
    },
    h('div', { className: 'cui-diy-mp-rail' },
      h('span', { className: 'cui-diy-mp-dot is-on' }),
      h('span', { className: 'cui-diy-mp-dot' }),
      h('span', { className: 'cui-diy-mp-dot' })),
    h('div', { className: 'cui-diy-mp-main' },
      h('div', { className: 'cui-diy-mp-top' },
        h('span', { className: 'cui-diy-mp-pill' }),
        h('div', { className: 'cui-diy-mp-dots' },
          h('span', { style: { background: accent } }),
          h('span', { style: { background: secondary } }),
          h('span', { style: { background: warm } }))),
      h('div', { className: 'cui-diy-mp-card' },
        h('span', { className: 'cui-diy-mp-line is-accent' }),
        h('span', { className: 'cui-diy-mp-line is-short' }))),
  )
}

export function CuiDiyWorkshopHub({
  view,
  v3Theme = CUI_DEFAULT_THEME,
  onSelectV3Theme,
  satellitesNode = null,
  extensionSlotNode = null,
}) {
  const [seedState, setSeedState] = React.useState(null)
  const [submitCat, setSubmitCat] = React.useState('theme')
  const [submitOpen, setSubmitOpen] = React.useState(false)
  const [expandedKey, setExpandedKey] = React.useState('')
  const [copiedId, setCopiedId] = React.useState('')
  const {
    hubState, setHubState,
    hubCat, setHubCat,
    hubQuery, setHubQuery,
    copyingHubKey, setCopyingHubKey,
    copiedHubKey, setCopiedHubKey,
    applyingHubKey, setApplyingHubKey,
    hubPrefs, hubSort, setHubSort,
    toggleHubLike, toggleHubFavorite,
    refreshHub, mergedPalettes,
    hubEntries, hubCounts, filteredHubEntries, hubFilterItems,
  } = useDiyCommunityHub({ colorPresets: CUI_DIY_COLOR_PRESETS, repoUrl: CUI_DIY_COMMUNITY_REPO_URL })
  const jsonFileInputRef = React.useRef(null)
  const liveSkinDraftRef = React.useRef(null)

  const rawSub = view && view.diyWorkshopTab
  const subTab = (rawSub === 'skin-diy' || rawSub === 'plugins') ? rawSub : 'hub'
  const setSubTab = next => patch({ diyWorkshopTab: next })
  const rawLocalPage = view && view.diyLocalPage
  const localDiyTab = ['skin', 'prompts', 'walls'].includes(rawLocalPage) ? rawLocalPage : 'skin'
  const setLocalDiyTab = next => patch({ diyLocalPage: next })

  // Local DIY sub-page states (Prompts / Guard Walls)
  const [diyPrompts, setDiyPrompts] = React.useState([])
  const [diyPromptKey, setDiyPromptKey] = React.useState('')
  const [diyPromptDraft, setDiyPromptDraft] = React.useState('')
  const [diyPromptLoading, setDiyPromptLoading] = React.useState(false)
  const [diyPromptBusy, setDiyPromptBusy] = React.useState(false)

  const [deleteWallId, setDeleteWallId] = React.useState('')
  React.useEffect(() => {
    if (!deleteWallId) return
    const timer = setTimeout(() => setDeleteWallId(''), 3000)
    return () => clearTimeout(timer)
  }, [deleteWallId])
  const [diyWallFormOpen, setDiyWallFormOpen] = React.useState(false)
  const [diyWallTitle, setDiyWallTitle] = React.useState('')
  const [diyWallType, setDiyWallType] = React.useState('forbid_cmd')
  const [diyWallPatterns, setDiyWallPatterns] = React.useState('')
  const [diyWallScope, setDiyWallScope] = React.useState('global')
  const [diyWallBusy, setDiyWallBusy] = React.useState(false)

  const loadDiyPrompts = React.useCallback(async () => {
    setDiyPromptLoading(true)
    try {
      const res = await getMemoryPromptsApi()
      const list = Array.isArray(res && res.prompts) ? res.prompts : []
      setDiyPrompts(list)
      if (list.length > 0) {
        setDiyPromptKey(prev => {
          const hit = list.find(p => p.key === prev) || list[0]
          setDiyPromptDraft(String(hit.content || hit.defaultContent || ''))
          return hit.key
        })
      }
    } catch {}
    setDiyPromptLoading(false)
  }, [])

  React.useEffect(() => {
    if (subTab === 'skin-diy' && localDiyTab === 'prompts' && diyPrompts.length === 0 && !diyPromptLoading) {
      void loadDiyPrompts()
    }
  }, [subTab, localDiyTab])

  const segClass = cuiSegClassForTheme(v3Theme)
  const meta = (view && view.chiefMeta) || {}
  const installedWalls = (Array.isArray(view?.guardWalls) ? view.guardWalls
    : (Array.isArray(meta.guardWalls) ? meta.guardWalls : [])).filter(Boolean)
  const installedPacks = installedWalls.filter(isWallPack)
  const hubWallId = entry => 'hub-wall-' + entry.id
  const hasHubWall = entry => installedPacks.some(w =>
    w.id === hubWallId(entry) || (w.id.startsWith('preset-') && entry.id === w.id.slice(7) + '-shield'))
  const extMeta = (meta && meta.extensionsMeta) || (view && view.extensionsMeta) || {}
  const satCount = Array.isArray(extMeta.satellites) ? extMeta.satellites.length : 0
  const activeSkin = String((view && view.uiSkin) || '')
  const hasToneOverlay = activeSkin === 'custom' || activeSkin === 'tide'

  const sttCfg = (meta && meta.stt) || {}
  const sttProviderLabel = String(sttCfg.provider || 'auto')

  const extMem = (meta && meta.externalMemory) || {}
  const extMemOn = Boolean(
    extMem.enabled
    && extMem.memorySlot
    && extMem.memorySlot.kind !== 'none'
    && (!meta.externalMemoryStatus || meta.externalMemoryStatus.policy !== 'disabled'),
  )

  const activeCatObj = CUI_DIY_COMMUNITY_CATEGORIES.find(c => c.id === submitCat) || CUI_DIY_COMMUNITY_CATEGORIES[0]



  const handleApplyPreset = preset => {
    if (!preset) return
    cuiDiyCapturePreApplySnapshot('preset', view)
    const cur = (view && view.customSkin) || {}
    const saved = saveCustomSkin({
      ...cur,
      ...(preset.diySeed || {}),
      source: 'manual',
    }, { activate: true })
    patch({ notice: bi(`已应用色板「${saved.name || preset.zh}」`, `Applied "${saved.name || preset.en}"`) })
  }

  const handleUnapplyPreset = preset => {
    cuiDiyUnapplyPreset(view, v3Theme)
    const labelZh = (preset && preset.zh) || '预设'
    const labelEn = (preset && preset.en) || labelZh
    patch({ notice: bi(`已取消应用色板「${labelZh}」，已恢复应用前配色`, `Unapplied "${labelEn}", restored previous colors`) })
  }

  const handleRemixPreset = preset => {
    if (!preset || !preset.diySeed) return
    setSeedState(prev => ({
      seq: (prev ? prev.seq : 0) + 1,
      mode: 'palette',
      data: { ...preset.diySeed },
      label: bi(preset.zh, preset.en),
    }))
    setSubTab('skin-diy')
  }

  const handleApplyWallpaper = wp => {
    if (!wp) return
    cuiDiyCapturePreApplySnapshot('wallpaper', view)
    const cur = (view && view.customSkin) || {}
    const hasCustomColors = Boolean(cur && cur.accentHex)
    const baseColors = hasCustomColors ? cur : CUI_DIY_COLOR_PRESETS[0].diySeed
    const isVideo = wp.mediaType === 'video' || /\.(?:mp4|webm|mov)(?:$|\?)/i.test(String(wp.bgImageUrl || ''))
    const saved = saveCustomSkin({
      ...baseColors,
      bgImageUrl: wp.bgImageUrl || '',
      bgImageStorage: wp.bgImageUrl ? 'https' : '',
      bgImageMeta: null,
      bgMediaType: isVideo ? 'video' : 'image',
      bgGradient: '',
      bgImageEnabled: true,
      bgImageOpacity: wp.bgImageOpacity ?? 0.30,
      bgImageBlur: wp.bgImageBlur ?? 0,
      bgImageDim: wp.bgImageDim ?? 0.08,
      bgImageFit: wp.bgImageFit || 'cover',
      source: 'manual',
    }, { activate: true })
    patch({ notice: bi(`已应用壁纸「${wp.name || saved.name}」（保留当前配色）`, `Applied wallpaper "${wp.nameEn || wp.name}" (palette kept)`) })
  }

  const handleUnapplyWallpaper = wp => {
    cuiDiyUnapplyWallpaper(view, v3Theme)
    const labelZh = (wp && (wp.name || wp.id)) || '壁纸'
    const labelEn = (wp && (wp.nameEn || wp.name || wp.id)) || labelZh
    patch({ notice: bi(`已取消应用壁纸「${labelZh}」`, `Unapplied wallpaper "${labelEn}"`) })
  }

  const handleRemixWallpaper = wp => {
    if (!wp) return
    const isVideo = wp.mediaType === 'video' || /\.(?:mp4|webm|mov)(?:$|\?)/i.test(String(wp.bgImageUrl || ''))
    setSeedState(prev => ({
      seq: (prev ? prev.seq : 0) + 1,
      mode: 'wallpaper',
      data: {
        bgImageUrl: wp.bgImageUrl || '',
        bgImageStorage: wp.bgImageUrl ? 'https' : '',
        bgImageMeta: null,
        bgMediaType: isVideo ? 'video' : 'image',
        bgGradient: '',
        bgImageEnabled: true,
        bgImageOpacity: wp.bgImageOpacity ?? 0.30,
        bgImageBlur: wp.bgImageBlur ?? 0,
        bgImageDim: wp.bgImageDim ?? 0.08,
        bgImageFit: wp.bgImageFit || 'cover',
      },
      label: bi(wp.name || wp.id, wp.nameEn || wp.name || wp.id),
    }))
    setSubTab('skin-diy')
  }

  const fetchHubEntryPayload = async entry => {
    if (!entry) return null
    if (entry.rawUrl && typeof fetch === 'function') {
      try {
        const resp = await fetch(entry.rawUrl, { headers: { accept: 'application/json' } })
        if (resp && resp.ok) return await resp.json()
      } catch {}
    }
    return entry.rawObj || null
  }

  const handleCopyHubJson = async entry => {
    if (!entry || copyingHubKey) return
    setCopyingHubKey(entry.key)
    const obj = await fetchHubEntryPayload(entry)
    const text = JSON.stringify(obj || entry.preset?.diySeed || entry, null, 2)
    const ok = await copyTextSafe(text)
    setCopyingHubKey('')
    if (ok) {
      setCopiedHubKey(entry.key)
      setTimeout(() => setCopiedHubKey(cur => (cur === entry.key ? '' : cur)), 1600)
      patch({ notice: bi(`已复制「${entry.title}」标准配置 JSON`, `Copied JSON for "${entry.title}"`) })
    }
  }

  const handleApplyHubPrompt = async entry => {
    if (!entry || applyingHubKey) return
    setApplyingHubKey(entry.key)
    try {
      const obj = await fetchHubEntryPayload(entry)
      const slots = (obj && obj.prompts && typeof obj.prompts === 'object')
        ? obj.prompts
        : (entry.rawObj && entry.rawObj.prompts)
      if (!slots || typeof slots !== 'object' || Object.keys(slots).length === 0) {
        patch({ error: bi('该提示词包未包含可直接写入的槽位', 'Prompt pack has no writable slots') })
        return
      }
      let applied = 0
      for (const [slotKey, content] of Object.entries(slots)) {
        if (typeof content !== 'string' || !content.trim()) continue
        const res = await saveMemoryPromptApi(slotKey, content)
        if (res && res.ok !== false) applied += 1
      }
      if (applied > 0) {
        patch({ notice: bi(`已应用提示词包「${entry.title}」（更新 ${applied} 个槽位）`, `Applied "${entry.title}" (${applied} slots)`) })
      }
    } finally {
      setApplyingHubKey('')
    }
  }

  const handleImportHubWall = async entry => {
    if (!entry || applyingHubKey || hasHubWall(entry)) return
    if (!entry.id || !/^[a-z0-9._-]{1,55}$/i.test(entry.id)) {
      patch({ error: bi('预设包标识无效，未安装。', 'Invalid pack ID. Installation skipped.') })
      return
    }
    setApplyingHubKey(entry.key)
    try {
      const obj = await fetchHubEntryPayload(entry)
      const spec = (obj && Array.isArray(obj.patterns)) ? obj : entry.rawObj
      if (!spec || !Array.isArray(spec.patterns) || spec.patterns.length === 0) {
        patch({ error: bi('拦截墙包缺少有效规则', 'Guard wall pack missing patterns') })
        return
      }
      const rawRuleType = String(spec.ruleType || 'forbid_cmd')
      const normalizedRuleType = rawRuleType === 'forbid_tool' ? 'deny_tool' : rawRuleType
      const res = await saveGuardWallApi({
        id: hubWallId(entry),
        title: spec.title || spec.name || entry.title,
        writeOnly: spec.writeOnly === true,
        ruleType: normalizedRuleType,
        patterns: spec.patterns,
        scope: spec.scope === 'workspace' ? 'workspace' : 'global',
        reason: spec.reason || '',
        source: 'manual',
      })
      if (res && res.ok !== false) {
        patch({ notice: bi(`🛡️ 已导入安全拦截墙「${spec.title || entry.title}」`, `🛡️ Imported guard wall "${spec.title || entry.title}"`) })
      }
    } finally {
      setApplyingHubKey('')
    }
  }

  const handleExportSubmission = async (catId = submitCat) => {
    const activeDraft = ((catId === 'theme' || catId === 'wallpaper') && subTab === 'skin-diy') ? liveSkinDraftRef.current : null
    const payload = cuiDiyBuildCategoryTemplate(catId, view, activeDraft)
    const slug = String(payload.name || payload.title || payload.id || catId).replace(/[^\w\u4e00-\u9fa5-]+/g, '-').slice(0, 28) || catId
    const downloaded = cuiDiyTriggerJsonDownload(`dsh-chief-${catId}-${slug}.json`, payload)
    await copyTextSafe(JSON.stringify(payload, null, 2))
    patch({
      notice: downloaded
        ? bi('已导出投稿 JSON 文件并复制到剪贴板', 'Exported & copied community submission JSON')
        : bi('已复制标准投稿 JSON 到剪贴板', 'Copied community submission JSON to clipboard'),
    })
  }

  const handleOpenCommunityUpload = async (catId = submitCat) => {
    const cat = CUI_DIY_COMMUNITY_CATEGORIES.find(c => c.id === catId) || CUI_DIY_COMMUNITY_CATEGORIES[0]
    const activeDraft = ((cat.id === 'theme' || cat.id === 'wallpaper') && subTab === 'skin-diy') ? liveSkinDraftRef.current : null
    const payload = cuiDiyBuildCategoryTemplate(cat.id, view, activeDraft)
    const serialized = JSON.stringify(payload, null, 2)
    await copyTextSafe(serialized)
    const title = encodeURIComponent(`[Community ${cat.en}] ${payload.name || payload.title || payload.id || 'Submission'}`)
    const extraGuide = cat.id === 'wallpaper'
      ? '### 壁纸上传步骤\n1. 直接把本地壁纸（PNG / JPG / WebP / GIF / MP4）**拖入下方输入框**，GitHub 会自动上传并生成 `https://github.com/user-attachments/assets/...` 链接；\n2. 把生成的链接复制到下方 JSON 的 `bgImageUrl` 字段中（动态视频请保持 `"mediaType": "video"`）即可提交！\n\n'
      : ''
    const body = encodeURIComponent(`### 类型\n\`${cat.schema}\` (\`${cat.pathHint}\`)\n\n${extraGuide}### 投稿内容\n\`\`\`json\n${serialized}\n\`\`\`\n`)
    const url = `${CUI_DIY_COMMUNITY_REPO_URL}/issues/new?title=${title}&body=${body}`
    cuiOpenExternalUrl(url)
    patch({
      notice: bi('已复制投稿模板并打开社区仓库投稿页', 'Copied template & opened community submission page'),
    })
  }

  const handleImportSkinFile = async file => {
    if (!file) return
    try {
      const text = await file.text()
      const parsed = JSON.parse(String(text || '').trim())
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        patch({ error: bi('JSON 格式无效：需要对象结构', 'Invalid JSON: expected an object') })
        return
      }
      if (parsed.schema === 'wallpaper/v1' || (!parsed.accentHex && (parsed.bgGradient || parsed.bgImageUrl))) {
        handleApplyWallpaper({
          name: parsed.name || file.name.replace(/\.json$/i, ''),
          nameEn: parsed.nameEn || parsed.name || '',
          bgImageUrl: parsed.bgImageUrl || '',
          bgGradient: parsed.bgGradient || '',
          bgImageOpacity: parsed.bgImageOpacity,
          bgImageBlur: parsed.bgImageBlur,
          bgImageDim: parsed.bgImageDim,
        })
        return
      }
      const cur = (view && view.customSkin) || {}
      const saved = saveCustomSkin({
        ...cur,
        name: parsed.name || file.name.replace(/\.json$/i, ''),
        accentHex: parsed.accentHex,
        secondaryHex: parsed.secondaryHex,
        warmHex: parsed.warmHex,
        bgTintHex: parsed.bgTintHex,
        ambientGlow: parsed.ambientGlow,
        radius: parsed.radius,
        serifTitle: parsed.serifTitle,
        moodNote: parsed.moodNote || '',
        source: 'manual',
      }, { activate: true })
      patch({ notice: bi(`已导入并应用皮肤「${saved.name}」`, `Imported & applied "${saved.name}"`) })
    } catch {
      patch({ error: bi('读取或解析 JSON 失败，请确认文件格式', 'Failed to parse JSON file') })
    }
  }

  const [installSpec, setInstallSpec] = React.useState('')
  const [installBusy, setInstallBusy] = React.useState(false)
  const [installResult, setInstallResult] = React.useState(null)
  const hostPluginSurfaces = cuiResolveHostPluginSurfaces()

  const handleInstallPlugin = async rawSpec => {
    const spec = String(rawSpec !== undefined ? rawSpec : installSpec).trim()
    if (!spec || installBusy) return
    const { pluginManager } = cuiResolveHostPluginSurfaces()
    if (!pluginManager) {
      const cliCmd = `dsh plugin add ${spec}`
      const ok = await copyTextSafe(cliCmd)
      if (ok) {
        setInstallResult({ ok: true, mode: 'cli', spec, message: bi(`已复制安装命令：${cliCmd}`, `Copied: ${cliCmd}`) })
        patch({ notice: bi(`当前宿主未暴露官方安装器，已复制：${cliCmd}`, `Copied CLI command: ${cliCmd}`) })
      } else {
        setInstallResult({ ok: false, mode: 'cli', spec, message: cliCmd })
      }
      return
    }
    setInstallBusy(true)
    setInstallResult(null)
    try {
      const requestId = `chief-diy-${Date.now()}`
      const res = await pluginManager.installBundle(spec, { enabled: true, requestId })
      if (res && res.ok === false) {
        const errMsg = (res.error && (res.error.message || String(res.error))) || bi('安装失败', 'Install failed')
        setInstallResult({ ok: false, mode: 'native', spec, message: errMsg })
        patch({ error: errMsg })
      } else {
        const pkgName = (res && res.value && (res.value.name || res.value.packageName)) || spec.replace(/@[^/]+$/, '')
        setInstallResult({ ok: true, mode: 'native', spec, pkgName, message: bi(`已通过官方安装器安装：${pkgName}`, `Installed via host manager: ${pkgName}`) })
        patch({ notice: bi(`已安装卫星插件：${pkgName}`, `Installed satellite: ${pkgName}`) })
      }
    } catch (err) {
      const errMsg = (err && err.message) || String(err || bi('安装失败', 'Install failed'))
      setInstallResult({ ok: false, mode: 'native', spec, message: errMsg })
      patch({ error: errMsg })
    } finally {
      setInstallBusy(false)
    }
  }

  const handleOpenInHostPlugins = pkgName => {
    const { pluginNavigation } = cuiResolveHostPluginSurfaces()
    if (pluginNavigation && pkgName) {
      try { pluginNavigation.openBundle(pkgName) } catch {}
    }
  }

  const handleCopyContract = async id => {
    if (await copyTextSafe(id)) {
      setCopiedId(id)
      setTimeout(() => setCopiedId(cur => (cur === id ? '' : cur)), 1500)
    }
  }



  // Compact icon-first engagement buttons (low visual noise, single-row friendly)
  const renderCompactEngage = (itemKey, baseLikes = 0, baseComments = 0, discussionUrl = '') => {
    const isLiked = Boolean(hubPrefs.liked[itemKey])
    const isFav = Boolean(hubPrefs.favorites[itemKey])
    const totalLikes = Math.max(0, Number(baseLikes) || 0) + (isLiked ? 1 : 0)
    const totalComments = Math.max(0, Number(baseComments) || 0)
    const targetDiscussionUrl = String(discussionUrl || `${CUI_DIY_COMMUNITY_REPO_URL}/discussions`)
    return h(
      'div',
      { className: 'cui-diy-engage-compact' },
      h('button', {
        type: 'button',
        className: 'cui-diy-ico-act',
        'data-kind': 'like',
        'data-active': isLiked ? '1' : '0',
        'data-cui-diy-like-btn': itemKey,
        'aria-label': isLiked ? bi('取消点赞', 'Unlike') : bi('点赞', 'Like'),
        'aria-pressed': isLiked ? 'true' : 'false',
        'data-cui-tip': isLiked ? bi('取消本机点赞', 'Unlike') : bi('点赞支持', 'Like'),
        onClick: () => toggleHubLike(itemKey),
      },
      h(Icon, { name: 'heart', size: 11.5 }),
      totalLikes > 0 ? h('span', null, totalLikes) : null),
      h('button', {
        type: 'button',
        className: 'cui-diy-ico-act',
        'data-kind': 'fav',
        'data-active': isFav ? '1' : '0',
        'data-cui-diy-fav-btn': itemKey,
        'aria-label': isFav ? bi('取消收藏', 'Remove favorite') : bi('收藏', 'Favorite'),
        'aria-pressed': isFav ? 'true' : 'false',
        'data-cui-tip': isFav ? bi('取消收藏', 'Remove favorite') : bi('收藏到常用', 'Save to favorites'),
        onClick: () => toggleHubFavorite(itemKey),
      },
      h(Icon, { name: 'star', size: 11.5, filled: isFav })),
      h('button', {
        type: 'button',
        className: 'cui-diy-ico-act',
        'data-kind': 'discuss',
        'data-cui-diy-discuss-btn': itemKey,
        'aria-label': bi('GitHub 讨论', 'GitHub Discussion'),
        'data-cui-tip': bi('前往 GitHub Discussions 公开点赞或评论', 'Open GitHub Discussion'),
        onClick: () => cuiOpenExternalUrl(targetDiscussionUrl),
      },
      h(Icon, { name: 'chat', size: 11.5 }),
      totalComments > 0 ? h('span', null, totalComments) : null),
    )
  }

  const renderSubmitCard = () => h(
    'div',
    { className: 'cui-diy-community-card', 'data-cui-diy-community-card': '1' },
    h('div', { className: 'cui-diy-comm-head' },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
        h(Icon, { name: 'upload', size: 13, style: { color: 'var(--cui-accent-hi, var(--cui-accent))' } }),
        h('span', { className: 'cui-diy-comm-title' }, bi('投稿到社区仓库', 'Submit to Community Hub'))),
      h('div', { style: { display: 'flex', alignItems: 'center', gap: 5 } },
        h('button', {
          type: 'button',
          className: 'dnb-mini-btn',
          style: { height: 22, padding: '0 7px', fontSize: 10.5 },
          onClick: () => cuiOpenExternalUrl(CUI_DIY_COMMUNITY_REPO_URL),
        }, 'dsh-chief-hub ↗'),
        h('button', {
          type: 'button',
          className: 'dnb-mini-btn',
          'aria-label': bi('收起投稿面板', 'Close submit drawer'),
          style: { height: 22, padding: '0 6px' },
          onClick: () => setSubmitOpen(false),
        }, h(Icon, { name: 'x', size: 11 })))),
    h(
      'div',
      { className: 'cui-diy-filter-pills', role: 'radiogroup', 'aria-label': bi('投稿类型', 'Submission Category') },
      CUI_DIY_COMMUNITY_CATEGORIES.map(cat => {
        const isSel = submitCat === cat.id
        return h('button', {
          key: cat.id,
          type: 'button',
          className: 'cui-diy-filter-pill',
          'data-cui-diy-submit-cat': cat.id,
          'data-active': isSel ? '1' : '0',
          onClick: () => setSubmitCat(cat.id),
        },
        h(Icon, { name: cat.icon, size: 11.5 }),
        h('span', null, bi(cat.zh, cat.en)))
      }),
    ),
    h(
      'div',
      { className: 'cui-diy-comm-actions' },
      h('button', {
        type: 'button',
        className: 'dnb-mini-btn',
        'data-cui-diy-import-json': '1',
        'data-cui-tip': bi('从本地导入色板或壁纸 JSON', 'Import palette or wallpaper JSON'),
        onClick: () => jsonFileInputRef.current && jsonFileInputRef.current.click(),
      },
      h(Icon, { name: 'download', size: 11.5 }),
      h('span', null, bi('导入 JSON', 'Import'))),
      h('button', {
        type: 'button',
        className: 'dnb-mini-btn',
        'data-cui-diy-export-bundle': '1',
        'data-cui-tip': bi(`导出标准 ${activeCatObj.schema} JSON`, `Export ${activeCatObj.schema} JSON`),
        onClick: () => void handleExportSubmission(submitCat),
      },
      h(Icon, { name: 'copy', size: 11.5 }),
      h('span', null, bi('导出 JSON', 'Export'))),
      h('button', {
        type: 'button',
        className: 'cui-btn',
        'data-tone': 'primary',
        'data-cui-diy-open-submit': '1',
        style: { height: 25, padding: '0 10px', fontSize: 11, marginLeft: 'auto' },
        onClick: () => void handleOpenCommunityUpload(submitCat),
      }, bi('去社区上传 ↗', 'Submit ↗')),
    ),
  )

  const kindMeta = {
    prompt: { icon: 'fileText', labelZh: '提示词', labelEn: 'Prompts' },
    wall: { icon: 'shield', labelZh: '拦截墙', labelEn: 'Guard Wall' },
    plugin: { icon: 'puzzle', labelZh: '插件', labelEn: 'Plugin' },
  }

  const renderOfficialBadge = isOfficial => (isOfficial
    ? h('span', { className: 'cui-ext-pill', 'data-tone': 'official' }, bi('官方', 'Official'))
    : null)

  return h(
    'div',
    {
      className: 'cui-page-wrap cui-diy-hub',
      'data-cui-page': 'extensions',
      'data-cui-diy-workshop': '1',
      'data-cui-theme': v3Theme,
    },
    h('input', {
      ref: jsonFileInputRef,
      type: 'file',
      accept: '.json,application/json',
      style: { display: 'none' },
      onChange: e => {
        const f = e.target.files && e.target.files[0]
        e.target.value = ''
        void handleImportSkinFile(f)
      },
    }),

    // Top 3-tab segmented switcher (Hub | Skin & Wallpaper | Add-ons)
    h(
      'div',
      {
        className: segClass,
        role: 'tablist',
        'aria-label': bi('DIY 工坊分区', 'DIY workshop'),
        style: { '--cui-seg-cols': 3 },
      },
      h('button', {
        type: 'button',
        role: 'tab',
        className: 'cui-seg-btn',
        'data-cui-diy-tab': 'hub',
        'data-active': subTab === 'hub' ? '1' : '0',
        'aria-selected': subTab === 'hub' ? 'true' : 'false',
        onClick: () => setSubTab('hub'),
      },
      h(Icon, { name: 'sparkles', size: 12 }),
      h('span', null, bi('社区', 'Hub')),
      h('span', { className: 'cui-seg-cnt' }, hubCounts.all)),
      h('button', {
        type: 'button',
        role: 'tab',
        className: 'cui-seg-btn',
        'data-cui-diy-tab': 'skin-diy',
        'data-active': subTab === 'skin-diy' ? '1' : '0',
        'aria-selected': subTab === 'skin-diy' ? 'true' : 'false',
        onClick: () => setSubTab('skin-diy'),
      },
      h(Icon, { name: 'sliders', size: 12 }),
      h('span', null, bi('本地 DIY', 'Local DIY'))),
      h('button', {
        type: 'button',
        role: 'tab',
        className: 'cui-seg-btn',
        'data-cui-diy-tab': 'plugins',
        'data-active': subTab === 'plugins' ? '1' : '0',
        'aria-selected': subTab === 'plugins' ? 'true' : 'false',
        onClick: () => setSubTab('plugins'),
      },
      h(Icon, { name: 'puzzle', size: 12 }),
      h('span', null, bi('插件', 'Add-ons')),
      satCount > 0 ? h('span', { className: 'cui-seg-cnt' }, satCount) : null),
    ),

    // Sub-tab 1: Streamlined Community Market Shelf
    subTab === 'hub'
      ? h(
          'div',
          { className: 'cui-diy-section-stack', 'data-cui-diy-pane': 'hub' },
          h(
            'div',
            { className: 'cui-diy-market-toolbar' },
            h(
              'div',
              { className: 'cui-diy-search-wrap' },
              h(Icon, { name: 'search', size: 13, className: 'cui-diy-search-ico' }),
              h('input', {
                type: 'text',
                className: 'cui-diy-search-input',
                'data-cui-diy-hub-search': '1',
                placeholder: bi('搜色板、壁纸、提示词、拦截墙…', 'Search palettes, wallpapers, prompts…'),
                value: hubQuery,
                onChange: e => setHubQuery(e.target.value),
              }),
              hubQuery
                ? h('button', {
                    type: 'button',
                    className: 'cui-diy-search-clear',
                    'aria-label': bi('清空搜索', 'Clear search'),
                    onClick: () => setHubQuery(''),
                  }, h(Icon, { name: 'x', size: 12 }))
                : null,
            ),
            h('select', {
              className: 'cui-diy-sort-select',
              'data-cui-diy-hub-sort': '1',
              'aria-label': bi('排序方式', 'Sort by'),
              value: hubSort,
              onChange: e => setHubSort(e.target.value),
            },
            CUI_DIY_SORT_OPTIONS.map(opt =>
              h('option', { key: opt.id, value: opt.id }, bi(opt.zh, opt.en)))),
            h('button', {
              type: 'button',
              className: 'dnb-mini-btn',
              disabled: hubState.loading,
              'data-cui-diy-hub-refresh': '1',
              'aria-label': bi('刷新社区目录', 'Refresh hub'),
              'data-cui-tip': hubState.source === 'live'
                ? bi('在线已同步 · 点击刷新', 'Live · Click to refresh')
                : bi('从 gluztm/dsh-chief-hub 拉取最新目录', 'Refresh from gluztm/dsh-chief-hub'),
              onClick: () => void refreshHub(true),
            }, h(Icon, { name: 'refresh', size: 11.5 })),
            h('button', {
              type: 'button',
              className: submitOpen ? 'dnb-mini-btn' : 'cui-btn',
              'data-tone': submitOpen ? undefined : 'primary',
              'data-cui-diy-toggle-submit': '1',
              style: { height: 27, padding: '0 9px', fontSize: 11 },
              onClick: () => setSubmitOpen(v => !v),
            }, submitOpen ? bi('收起', 'Close') : bi('投稿', 'Submit')),
          ),
          submitOpen ? renderSubmitCard() : null,
          h(
            'div',
            { className: 'cui-diy-filter-pills', role: 'group', 'aria-label': bi('社区分类筛选', 'Category filter') },
            hubFilterItems.map(f =>
              h('button', {
                key: f.id,
                type: 'button',
                className: 'cui-diy-filter-pill',
                'data-cui-diy-hub-cat': f.id,
                'data-active': hubCat === f.id ? '1' : '0',
                onClick: () => setHubCat(f.id),
              },
              h('span', null, bi(f.zh, f.en)),
              f.count > 0 ? h('span', { className: 'cui-diy-filter-cnt' }, f.count) : null)),
          ),
          filteredHubEntries.length === 0
            ? h(
                'div',
                { className: 'cui-diy-market-empty' },
                h('span', null,
                  !hubQuery && hubCat === 'wallpaper'
                    ? bi('社区壁纸虚位以待 — 可先在「本地 DIY」上传图片/GIF/MP4 动态壁纸，或投稿第一张壁纸', 'No community wallpapers yet — upload local image/GIF/MP4 in Local DIY or submit one')
                    : bi('没有找到匹配的社区作品', 'No matching community items found')),
                h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'center' } },
                  !hubQuery && hubCat === 'wallpaper'
                    ? h('button', {
                        type: 'button',
                        className: 'cui-btn',
                        'data-tone': 'primary',
                        style: { height: 25, padding: '0 10px', fontSize: 11 },
                        onClick: () => setSubTab('skin-diy'),
                      }, bi('传本地图/视频', 'Upload Local BG'))
                    : null,
                  !hubQuery && hubCat !== 'all'
                    ? h('button', {
                        type: 'button',
                        className: 'dnb-mini-btn',
                        onClick: () => {
                          setSubmitCat(hubCat)
                          setSubmitOpen(true)
                        },
                      }, bi('去投稿', 'Submit One'))
                    : null,
                  h('button', {
                    type: 'button',
                    className: 'dnb-mini-btn',
                    onClick: () => { setHubQuery(''); setHubCat('all') },
                  }, bi('查看全部', 'Reset filters'))),
              )
            : h(
                'div',
                { className: 'cui-diy-market-grid', 'data-cui-diy-market-grid': '1', 'data-cui-diy-palette-grid': '1' },
                filteredHubEntries.map(entry => {
                  if (entry.kind === 'theme' && entry.preset) {
                    const preset = entry.preset
                    const isActive = cuiDiyIsPresetActive(preset, view)
                    return h(
                      'div',
                      {
                        key: entry.key,
                        className: 'cui-diy-palette-card',
                        'data-cui-diy-hub-item': entry.id,
                        'data-cui-diy-preset': entry.id,
                        'data-active': isActive ? '1' : '0',
                      },
                      cuiDiyRenderMiniPreview(preset),
                      h('div', { className: 'cui-diy-palette-top' },
                        h('strong', { className: 'cui-diy-palette-name' }, entry.title),
                        h('div', { className: 'cui-diy-pill-row' },
                          renderOfficialBadge(entry.official),
                          isActive ? h('span', { className: 'cui-ext-pill', 'data-tone': 'ok' }, bi('使用中', 'Active')) : null)),
                      entry.desc ? h('p', { className: 'cui-diy-market-desc' }, entry.desc) : null,
                      h('div', { className: 'cui-diy-card-bar' },
                        renderCompactEngage(entry.key, entry.likes, entry.comments, entry.discussionUrl),
                        h('div', { className: 'cui-diy-action-primary' },
                          h('button', {
                            type: 'button',
                            className: 'dnb-mini-btn',
                            'data-cui-diy-remix-preset': entry.id,
                            onClick: () => handleRemixPreset(preset),
                          }, bi('微调', 'Remix')),
                          h('button', {
                            type: 'button',
                            className: isActive ? 'dnb-mini-btn' : 'cui-btn',
                            'data-tone': isActive ? undefined : 'primary',
                            ...(isActive ? { 'data-cui-diy-unapply-preset': entry.id } : { 'data-cui-diy-apply-preset': entry.id }),
                            style: { height: 24, padding: '0 9px', fontSize: 11 },
                            onClick: () => (isActive ? handleUnapplyPreset(preset) : handleApplyPreset(preset)),
                          }, isActive ? bi('取消应用', 'Unapply') : bi('应用', 'Apply')))),
                    )
                  }

                  if (entry.kind === 'wallpaper' && entry.wallpaper) {
                    const wp = entry.wallpaper
                    const isActive = cuiDiyIsWallpaperActive(wp, view)
                    return h(
                      'div',
                      {
                        key: entry.key,
                        className: 'cui-diy-palette-card',
                        'data-cui-diy-hub-item': entry.id,
                        'data-cui-diy-wallpaper': entry.id,
                        'data-active': isActive ? '1' : '0',
                      },
                      cuiDiyRenderWallpaperPreview(wp),
                      h('div', { className: 'cui-diy-palette-top' },
                        h('strong', { className: 'cui-diy-palette-name' }, entry.title),
                        h('div', { className: 'cui-diy-pill-row' },
                          renderOfficialBadge(entry.official),
                          isActive
                            ? h('span', { className: 'cui-ext-pill', 'data-tone': 'ok' }, bi('使用中', 'Active'))
                            : h('span', { className: 'cui-ext-pill' }, bi('壁纸', 'BG')))),
                      entry.desc ? h('p', { className: 'cui-diy-market-desc' }, entry.desc) : null,
                      h('div', { className: 'cui-diy-card-bar' },
                        renderCompactEngage(entry.key, entry.likes, entry.comments, entry.discussionUrl),
                        h('div', { className: 'cui-diy-action-primary' },
                          h('button', {
                            type: 'button',
                            className: 'dnb-mini-btn',
                            'data-cui-diy-remix-wallpaper': entry.id,
                            onClick: () => handleRemixWallpaper(wp),
                          }, bi('微调', 'Tune')),
                          h('button', {
                            type: 'button',
                            className: isActive ? 'dnb-mini-btn' : 'cui-btn',
                            'data-tone': isActive ? undefined : 'primary',
                            ...(isActive ? { 'data-cui-diy-unapply-wallpaper': entry.id } : { 'data-cui-diy-apply-wallpaper': entry.id }),
                            style: { height: 24, padding: '0 9px', fontSize: 11 },
                            onClick: () => (isActive ? handleUnapplyWallpaper(wp) : handleApplyWallpaper(wp)),
                          }, isActive ? bi('取消应用', 'Unapply') : bi('用壁纸', 'Apply')))),
                    )
                  }

                  const km = kindMeta[entry.kind] || kindMeta.plugin
                  const isStt = entry.rawObj && entry.rawObj.schema === 'stt-provider/v1'
                  const isProvider = entry.rawObj && entry.rawObj.schema === 'dsh-chief.provider/v1'
                  const npmSpec = entry.rawObj && entry.rawObj.npm ? String(entry.rawObj.npm) : ''
                  const isCopied = copiedHubKey === entry.key
                  const isCopying = copyingHubKey === entry.key
                  const isApplying = applyingHubKey === entry.key
                  const installedWall = entry.kind === 'wall' && hasHubWall(entry)
                  const isExpanded = expandedKey === entry.key
                  const hasInspectableDetail = (entry.kind === 'wall' && Array.isArray(entry.rawObj?.patterns) && entry.rawObj.patterns.length > 0)
                    || (entry.kind === 'prompt' && entry.rawObj?.prompts && Object.keys(entry.rawObj.prompts).length > 0)

                  return h(
                    'div',
                    {
                      key: entry.key,
                      className: 'cui-diy-market-card',
                      'data-cui-diy-hub-item': entry.id,
                    },
                    h('div', { className: 'cui-diy-market-head' },
                      h('span', { className: 'cui-diy-market-ico' }, h(Icon, { name: isStt ? 'mic' : (isProvider ? 'brain' : km.icon), size: 13.5 })),
                      h('div', { className: 'cui-diy-market-title-wrap' },
                        h('span', { className: 'cui-diy-market-title', title: entry.title }, entry.title),
                        h('span', { className: 'cui-diy-market-meta' },
                          h('span', null, isProvider ? bi('外接记忆', 'Memory') : (entry.badge || bi(km.labelZh, km.labelEn))),
                          h('span', null, '·'),
                          h('span', null, entry.author || '@gluztm'))),
                      renderOfficialBadge(entry.official)),
                    h('p', { className: 'cui-diy-market-desc' }, entry.desc),
                    hasInspectableDetail && isExpanded
                      ? h(
                          'div',
                          { className: 'cui-diy-inspect-box' },
                          entry.kind === 'wall'
                            ? h('div', { className: 'cui-diy-inspect-tags' },
                                (entry.rawObj.patterns || []).map((pat, i) =>
                                  h('code', { key: `${i}-${pat}` }, pat)))
                            : Object.entries(entry.rawObj.prompts || {}).map(([slot, txt]) =>
                                h('div', { key: slot, className: 'cui-diy-inspect-prompt' },
                                  h('code', null, slot),
                                  h('span', null, String(txt).slice(0, 140)))),
                        )
                      : null,
                    h('div', { className: 'cui-diy-card-bar' },
                      renderCompactEngage(entry.key, entry.likes, entry.comments, entry.discussionUrl),
                      h('div', { className: 'cui-diy-action-primary' },
                        hasInspectableDetail
                          ? h('button', {
                              type: 'button',
                              className: 'cui-diy-ico-act',
                              'data-cui-tip': isExpanded ? bi('收起详情', 'Hide detail') : bi('预览规则/提示词内容', 'Preview content'),
                              onClick: () => setExpandedKey(cur => (cur === entry.key ? '' : entry.key)),
                            }, h('span', null, isExpanded ? bi('收起', 'Hide') : bi('预览', 'View')))
                          : null,
                        h('button', {
                          type: 'button',
                          className: 'cui-diy-ico-act',
                          disabled: isCopying,
                          'aria-label': bi('复制配置 JSON', 'Copy JSON'),
                          'data-cui-tip': isCopied ? bi('已复制 JSON', 'Copied JSON') : bi('复制配置 JSON', 'Copy JSON'),
                          onClick: () => void handleCopyHubJson(entry),
                        }, h(Icon, { name: isCopied ? 'check' : 'copy', size: 11.5 })),
                        entry.kind === 'wall'
                          ? h('button', {
                              type: 'button',
                              className: 'cui-btn',
                              'data-tone': 'primary',
                              disabled: installedWall || Boolean(applyingHubKey),
                              style: { height: 24, padding: '0 9px', fontSize: 11 },
                              onClick: () => handleImportHubWall(entry),
                            }, installedWall ? bi('已安装', 'Installed') : (isApplying ? bi('安装中…', 'Installing…') : bi('安装', 'Install')))
                          : (entry.kind === 'prompt'
                            ? h('button', {
                                type: 'button',
                                className: 'cui-btn',
                                'data-tone': 'primary',
                                disabled: isApplying,
                                style: { height: 24, padding: '0 9px', fontSize: 11 },
                                onClick: () => void handleApplyHubPrompt(entry),
                              }, isApplying ? bi('应用中…', 'Applying…') : bi('应用', 'Apply'))
                            : (npmSpec
                              ? h('button', {
                                  type: 'button',
                                  className: 'cui-btn',
                                  'data-tone': 'primary',
                                  style: { height: 24, padding: '0 9px', fontSize: 11 },
                                  onClick: () => void handleInstallPlugin(npmSpec),
                                }, bi('安装', 'Install'))
                                : (isProvider
                                  ? h('button', {
                                      type: 'button',
                                      className: 'cui-btn',
                                      'data-tone': 'primary',
                                      style: { height: 24, padding: '0 9px', fontSize: 11 },
                                      onClick: async () => {
                                        const vp = entry.rawObj && entry.rawObj.vaultPath ? String(entry.rawObj.vaultPath) : ''
                                        if (vp) { try { await copyText(vp) } catch {} }
                                        patch({
                                          tab: 'extmem',
                                          extMemSubTab: 'bridge',
                                          settingsOpen: false,
                                          notice: vp
                                            ? bi(`已复制目录 ${vp}，在「记忆 → 外接记忆」选 markdown-vault 粘贴即可（主对话 0 字节隔离）`, `Copied ${vp} — paste in Memory → External Memory`)
                                            : bi('已跳转到「记忆 → 外接记忆」', 'Opened External Memory settings'),
                                        })
                                      },
                                    }, bi('去接入 ↗', 'Connect ↗'))
                                  : null))))),
                  )
                }),
              ),
        )
      : null,

    renderDiySkinPane({
      view,
      v3Theme,
      tabs: { subTab, setSubTab, localDiyTab, setLocalDiyTab },
      skin: { seedState, liveSkinDraftRef, hasToneOverlay },
      prompts: { diyPrompts, diyPromptKey, setDiyPromptKey, diyPromptDraft, setDiyPromptDraft, diyPromptLoading, diyPromptBusy, setDiyPromptBusy, loadDiyPrompts },
      walls: {
        deleteWallId, setDeleteWallId, diyWallFormOpen, setDiyWallFormOpen,
        diyWallTitle, setDiyWallTitle, diyWallType, setDiyWallType,
        diyWallPatterns, setDiyWallPatterns, diyWallScope, setDiyWallScope,
        diyWallBusy, setDiyWallBusy, installedWalls, installedPacks,
      },
      actions: { setSubmitCat, setSubmitOpen, onSelectV3Theme },
    }),

    // Sub-tab 3: Plugins, Host Installer Bridge & Capability Hooks
    subTab === 'plugins'
      ? h(
          'div',
          { className: 'cui-diy-section-stack', 'data-cui-diy-pane': 'plugins' },
          satellitesNode,
          extensionSlotNode,

          // Official Host Plugin Installer Bridge (optional ctx.remote.pluginManager + pluginNavigation)
          h(
            'div',
            { className: 'cui-diy-community-card', 'data-cui-diy-installer': '1' },
            h('div', { className: 'cui-diy-comm-head' },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
                h(Icon, { name: 'puzzle', size: 13.5, style: { color: 'var(--cui-accent-hi, var(--cui-accent))' } }),
                h('span', { className: 'cui-diy-comm-title' }, bi('一键安装卫星插件', 'One-Click Satellite Install'))),
              h('span', { className: 'cui-ext-pill' },
                hostPluginSurfaces.pluginManager
                  ? bi('官方安装器直连', 'Host Manager Bridged')
                  : bi('CLI 命令降级', 'CLI Fallback'))),
            h('div', { style: { display: 'flex', gap: 6, alignItems: 'center' } },
              h('input', {
                type: 'text',
                className: 'dnb-input',
                'data-cui-diy-install-input': '1',
                style: { flex: 1, minWidth: 0, height: 28, fontSize: 11.5 },
                placeholder: bi('输入 npm 包名或 Git 仓库地址（DSH 0.3.0+）…', 'Enter npm spec or Git repo URL (DSH 0.3.0+)…'),
                value: installSpec,
                onChange: e => setInstallSpec(e.target.value),
                onKeyDown: e => {
                  if (e.key === 'Enter' && installSpec.trim()) {
                    e.preventDefault()
                    void handleInstallPlugin()
                  }
                },
              }),
              h('button', {
                type: 'button',
                className: 'cui-btn',
                'data-tone': 'primary',
                'data-cui-diy-install-btn': '1',
                disabled: installBusy || !installSpec.trim(),
                onClick: () => void handleInstallPlugin(),
              }, installBusy
                ? bi('安装中…', 'Installing…')
                : (hostPluginSurfaces.pluginManager ? bi('一键安装', 'Install') : bi('复制命令', 'Copy CLI')))),
            installResult
              ? h('div', {
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    fontSize: 11,
                    color: installResult.ok ? 'var(--cui-green, #34d399)' : 'var(--cui-red, #f87171)',
                  },
                },
                h('span', { style: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, installResult.message),
                installResult.ok && installResult.pkgName && hostPluginSurfaces.pluginNavigation
                  ? h('button', {
                      type: 'button',
                      className: 'cui-btn',
                      onClick: () => handleOpenInHostPlugins(installResult.pkgName),
                    }, bi('在官方插件页管理 ↗', 'Manage in Plugins ↗'))
                  : null)
              : null,
          ),

          // Compact collapsible contract chips
          h(
            'details',
            { className: 'cui-diy-contracts-box', 'data-cui-diy-contracts': '1' },
            h('summary', { className: 'cui-diy-contracts-summary' },
              h('span', null, bi('公共契约速查 (v3.0.0)', 'DIY Contracts (v3.0.0)')),
              h('span', { className: 'cui-ext-pill' }, `${CUI_DIY_CONTRACTS.length}`)),
            h(
              'div',
              { className: 'cui-diy-contract-chips' },
              CUI_DIY_CONTRACTS.map(c =>
                h('button', {
                  key: c.id,
                  type: 'button',
                  className: 'cui-diy-contract-chip',
                  title: bi(`点击复制 ${c.id}`, `Copy ${c.id}`),
                  onClick: () => void handleCopyContract(c.id),
                },
                h('code', null, c.id),
                h('span', null, copiedId === c.id ? bi('已复制', 'Copied') : bi(c.kindZh, c.kindEn)))),
            ),
          ),
        )
      : null,
  )
}

export {
  CUI_DIY_COMMUNITY_INDEX_URL,
  CUI_DIY_SORT_OPTIONS,
  CUI_DIY_WALLPAPER_SEEDS,
  cuiDiySortEntries,
  cuiDiyCapturePreApplySnapshot,
  cuiDiyConsumePreApplySnapshot,
  cuiDiyClearPreApplySnapshots,
  cuiDiyUnapplyPreset,
  cuiDiyUnapplyWallpaper,
}
