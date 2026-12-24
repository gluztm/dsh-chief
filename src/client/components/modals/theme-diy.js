/**
 * src/client/components/modals/theme-diy.js — 「自定义主题 DIY 工坊」与兼容弹窗 CustomThemeModal
 *
 * 【核心职责】
 *   `ThemeDiyWorkshop`（复用于主题工坊弹窗与设置内嵌工坊）：
 *      - 导入图片自动提色 + 原图壁纸半透明/模糊叠层；
 *      - 让助手 AI DIY（灵感芯片 + 风格描述 + 参考图）；
 *      - 4 槽精细调色、圆角/光晕/书卷体、配色 JSON 导入导出与实时双模预览 + 安全取消回滚。
 */

import { React, h } from '../../react-runtime.js'
import { UI_SKIN_OPTIONS } from '../../constants.js'
import { bi } from '../../i18n.js'
import { patch, saveUiSkin, saveCustomSkin } from '../../store.js'
import {
  DEFAULT_CUSTOM_SKIN,
  DEFAULT_CUSTOM_STAGE,
  CUSTOM_STAGE_ATMOSPHERES,
  CUSTOM_STAGE_MOTION_STYLES,
  CUSTOM_STAGE_TOPO_EDGES,
  CUSTOM_STAGE_TOPO_ACCENTS,
  normalizeCustomSkinConfig,
  normalizeCustomStageConfig,
  applyCustomSkinStyle,
  extractPaletteFromImageFile,
  extractVideoWallpaperFromFile,
} from '../../custom-theme.js'
import { useDiyCommunityHub, cuiDiyBuildSkinBundle, cuiOpenExternalUrl } from '../../v3/diy/hub-store.js'
import { encodeImageForChief } from '../../utils.js'
import { designCustomThemeApi, copyText } from '../../api.js'
import { Icon } from '../common.js'

const AI_STYLE_INSPIRATIONS = [
  { labelZh: '赛博雨夜樱花', labelEn: 'Cyber Sakura', prompt: '赛博雨夜樱花霓虹，粉紫与青蓝撞色但不刺眼' },
  { labelZh: '京都雨抹茶', labelEn: 'Kyoto Matcha', prompt: '京都抹茶与原木古纸，书卷护眼松弛感' },
  { labelZh: '敦煌石青金', labelEn: 'Dunhuang', prompt: '敦煌飞天壁画石青配泥金朱砂，东方国风' },
  { labelZh: '北欧冰川极光', labelEn: 'Arctic Aurora', prompt: '北欧极简冰川晴蓝配极光薄荷绿，通透玻璃感' },
]

function isVideoWallpaperFile(file) {
  if (!file) return false
  const t = String(file.type || '').toLowerCase()
  const n = String(file.name || '').toLowerCase()
  return t.startsWith('video/') || /\.(?:mp4|webm|mov|m4v|ogv|mkv)$/.test(n)
}

function isSupportedWallpaperFile(file) {
  if (!file) return false
  const t = String(file.type || '').toLowerCase()
  const n = String(file.name || '').toLowerCase()
  return isVideoWallpaperFile(file) || t.startsWith('image/') || /\.(?:png|jpe?g|webp|gif|avif)$/.test(n)
}

function extractDroppedMediaFile(dataTransfer) {
  if (!dataTransfer) return null
  const files = dataTransfer.files ? Array.from(dataTransfer.files) : []
  if (files.length > 0) {
    return files.find(f => isSupportedWallpaperFile(f)) || files[0]
  }
  const items = dataTransfer.items ? Array.from(dataTransfer.items) : []
  for (const it of items) {
    if (it && it.kind === 'file' && typeof it.getAsFile === 'function') {
      const f = it.getAsFile()
      if (f && isSupportedWallpaperFile(f)) return f
    }
  }
  for (const it of items) {
    if (it && it.kind === 'file' && typeof it.getAsFile === 'function') {
      const f = it.getAsFile()
      if (f) return f
    }
  }
  return null
}

function applyDomSkinAttr(skinKey) {
  try {
    if (typeof document === 'undefined') return
    if (document.documentElement) document.documentElement.setAttribute('data-dnb-skin', skinKey)
    if (document.body) document.body.setAttribute('data-dnb-skin', skinKey)
    const panels = document.querySelectorAll('.dnb-panel')
    for (const p of panels) p.setAttribute('data-dnb-skin', skinKey)
  } catch {}
}

const CUI_HUB_STAGE_FALLBACK_PRESETS = [
  {
    id: 'eye-care-green',
    official: true,
    zh: '护眼柔绿',
    en: 'Eye-Care Green',
    tagZh: '官方',
    tagEn: 'Official',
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
      stage: { ...DEFAULT_CUSTOM_STAGE, atmosphere: 'mist', motionStyle: 'calm' },
    },
  },
]

const STAGE_ATMOS_LABELS = {
  auto: ['自动', 'Auto'],
  none: ['纯净', 'None'],
  blueprint: ['蓝图格', 'Blueprint'],
  aurora: ['极光', 'Aurora'],
  starfield: ['星点', 'Starfield'],
  'paper-grain': ['纸纹', 'Paper'],
  'cyber-grid': ['赛博格', 'Cyber'],
  mist: ['柔雾', 'Mist'],
}

const STAGE_MOTION_LABELS = {
  standard: ['标准', 'Std'],
  still: ['静止', 'Still'],
  calm: ['舒缓', 'Calm'],
  lively: ['灵动', 'Lively'],
  pulse: ['呼吸脉冲', 'Pulse'],
}

const STAGE_EDGE_LABELS = {
  solid: ['实线', 'Solid'],
  dashed: ['虚线', 'Dashed'],
  dotted: ['点线', 'Dotted'],
  glow: ['高亮', 'Glow'],
}

const STAGE_ACCENT_LABELS = {
  accent: ['主色', 'Accent'],
  secondary: ['辅色', 'Secondary'],
  warm: ['暖色', 'Warm'],
  spectrum: ['光谱', 'Spectrum'],
}

export function ThemeDiyWorkshop({ view, embedded = false, active = true, onRequestClose, onCommitted, onDraftChange = null, externalSeed = null }) {
  const [mode, setMode] = React.useState('wallpaper')
  const hub = useDiyCommunityHub({ colorPresets: CUI_HUB_STAGE_FALLBACK_PRESETS })
  const [syncPaletteOnImage, setSyncPaletteOnImage] = React.useState(false)
  const [draft, setDraft] = React.useState(() => normalizeCustomSkinConfig(view && view.customSkin))
  const [activeSlot, setActiveSlot] = React.useState('accentHex')
  const [extracted, setExtracted] = React.useState({ swatches: [], previewUrl: '', fileName: '', palette: null })
  const [paletteCursor, setPaletteCursor] = React.useState(0)
  const [dropOver, setDropOver] = React.useState(false)
  const [mediaLoading, setMediaLoading] = React.useState(false)
  const [aiPrompt, setAiPrompt] = React.useState('')
  const [aiRefImage, setAiRefImage] = React.useState(null)
  const [aiRefSwatches, setAiRefSwatches] = React.useState([])
  const [aiBusy, setAiBusy] = React.useState(false)
  const [aiStatusNote, setAiStatusNote] = React.useState('')
  const [localError, setLocalError] = React.useState('')
  const [jsonBoxOpen, setJsonBoxOpen] = React.useState(false)
  const [jsonImportText, setJsonImportText] = React.useState('')

  const entrySnapshotRef = React.useRef(null)
  const snapshotRef = React.useRef(null)
  const savedInSessionRef = React.useRef(false)
  const previewingCustomRef = React.useRef(!embedded)
  const imageInputRef = React.useRef(null)
  const aiImageInputRef = React.useRef(null)
  const pendingBlobRef = React.useRef(null)
  const draftPreviewUrlRef = React.useRef('')

  const revokeDraftPreviewUrl = () => {
    const u = draftPreviewUrlRef.current
    if (u && u.startsWith('blob:') && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      try { URL.revokeObjectURL(u) } catch {}
    }
    draftPreviewUrlRef.current = ''
  }

  const restoreSnapshot = (force = false) => {
    pendingBlobRef.current = null
    revokeDraftPreviewUrl()
    const snap = force ? (entrySnapshotRef.current || snapshotRef.current) : snapshotRef.current
    if (snap && (force || previewingCustomRef.current || !embedded)) {
      if (force && snap.prevSkin !== 'custom' && !snap.hadCustom && (savedInSessionRef.current || (view && view.uiSkin === 'custom'))) {
        saveCustomSkin(null, { nextUiSkin: snap.prevSkin })
        applyDomSkinAttr(snap.prevSkin)
        patch({ diyPreviewCustom: false })
      } else if (force && savedInSessionRef.current && snap.prevSkin === 'custom') {
        saveCustomSkin(snap.prevCustom, { activate: true })
        applyDomSkinAttr('custom')
        patch({ diyPreviewCustom: false })
      } else {
        applyCustomSkinStyle(snap.prevCustom)
        applyDomSkinAttr(snap.prevSkin)
        patch({ customSkin: snap.prevCustom, diyPreviewCustom: false })
        saveUiSkin(snap.prevSkin)
      }
    } else {
      patch({ diyPreviewCustom: false })
    }
    previewingCustomRef.current = false
  }

  React.useEffect(() => {
    if (!active) return undefined
    const prevSkin = (view && view.uiSkin) || 'glass'
    const prevCustom = normalizeCustomSkinConfig(view && view.customSkin)
    const hadCustom = prevSkin === 'custom' && Number(prevCustom && prevCustom.updatedAt) > 0
    entrySnapshotRef.current = { prevSkin, prevCustom, hadCustom }
    snapshotRef.current = { prevSkin, prevCustom, hadCustom }
    savedInSessionRef.current = false
    const startPreview = !embedded || prevSkin === 'custom'
    previewingCustomRef.current = startPreview
    pendingBlobRef.current = null
    revokeDraftPreviewUrl()
    setDraft(prevCustom)
    setExtracted(prev => ({
      ...prev,
      previewUrl: prevCustom.bgImageUrl || '',
      isVideo: prevCustom.bgMediaType === 'video',
    }))
    setLocalError('')
    setAiStatusNote(prevCustom.moodNote || '')
    if (startPreview) {
      applyDomSkinAttr('custom')
      applyCustomSkinStyle(prevCustom)
      patch({ diyPreviewCustom: true })
    }
    return () => {
      if (!savedInSessionRef.current) restoreSnapshot(false)
      else patch({ diyPreviewCustom: false })
    }
  }, [active])

  React.useEffect(() => {
    if (!active) return undefined
    if (previewingCustomRef.current) {
      applyDomSkinAttr('custom')
      applyCustomSkinStyle(draft)
      patch({ customSkin: draft, diyPreviewCustom: true })
    }
    if (typeof onDraftChange === 'function') {
      try { onDraftChange(draft) } catch {}
    }
    return undefined
  }, [active, draft])

  React.useEffect(() => {
    if (!active || !externalSeed || !externalSeed.seq || !externalSeed.data) return
    previewingCustomRef.current = true
    if (externalSeed.mode === 'wallpaper' || externalSeed.mode === 'palette' || externalSeed.mode === 'chief') {
      setMode(externalSeed.mode === 'chief' ? 'palette' : externalSeed.mode)
    }
    setDraft(prev => normalizeCustomSkinConfig({
      ...prev,
      ...externalSeed.data,
      source: 'manual',
    }))
    if (externalSeed.label) {
      setAiStatusNote(bi(`已载入「${externalSeed.label}」，可继续微调并保存`, `Loaded "${externalSeed.label}" into the editor below`))
    }
  }, [active, externalSeed && externalSeed.seq])

  React.useEffect(() => () => revokeDraftPreviewUrl(), [])

  if (!active) return null

  const cancelAndClose = () => {
    restoreSnapshot(true)
    savedInSessionRef.current = false
    if (typeof onRequestClose === 'function') onRequestClose()
  }

  const handleSaveAndApply = () => {
    const pendingBlob = pendingBlobRef.current
    pendingBlobRef.current = null
    const saved = saveCustomSkin(draft, {
      activate: true,
      wallpaperBlob: pendingBlob || undefined,
    })
    draftPreviewUrlRef.current = ''
    savedInSessionRef.current = true
    setDraft(saved)
    entrySnapshotRef.current = { prevSkin: 'custom', prevCustom: saved, hadCustom: true }
    snapshotRef.current = { prevSkin: 'custom', prevCustom: saved, hadCustom: true }
    patch({
      diyPreviewCustom: false,
      notice: bi(`已应用并同步自定义主题「${saved.name}」`, `Custom theme applied & synced: ${saved.name}`),
    })
    if (typeof onCommitted === 'function') onCommitted(saved)
  }

  const handleExportColorJson = async () => {
    const payload = cuiDiyBuildSkinBundle(view, draft, CUI_HUB_STAGE_FALLBACK_PRESETS)
    const serialized = JSON.stringify(payload, null, 2)
    let copied = false
    try {
      if (typeof copyText === 'function') copied = Boolean(await copyText(serialized))
      else if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(serialized)
        copied = true
      }
    } catch {}
    setJsonImportText(serialized)
    setJsonBoxOpen(true)
    setAiStatusNote(
      copied
        ? bi('已复制纯净配色 JSON 到剪贴板（可直接跨设备粘贴导入）', 'Palette JSON copied to clipboard')
        : bi('已生成下方配色 JSON，可全选复制分享', 'Palette JSON generated below'),
    )
  }

  const handleImportColorJson = () => {
    const raw = String(jsonImportText || '').trim()
    if (!raw) {
      setLocalError(bi('请先粘贴主题配色 JSON', 'Paste theme palette JSON first'))
      return
    }
    try {
      const parsed = JSON.parse(raw)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setLocalError(bi('主题 JSON 必须是对象结构', 'Theme JSON must be an object'))
        return
      }
      setLocalError('')
      previewingCustomRef.current = true
      setDraft(prev => normalizeCustomSkinConfig({
        ...parsed,
        bgImageUrl: prev.bgImageUrl,
        bgImageStorage: prev.bgImageStorage,
        bgImageMeta: prev.bgImageMeta,
        bgMediaType: prev.bgMediaType,
        bgImageEnabled: prev.bgImageEnabled,
        bgImageOpacity: prev.bgImageOpacity,
        bgImageBlur: prev.bgImageBlur,
        bgImageDim: prev.bgImageDim,
        bgImageFit: prev.bgImageFit,
        bgVideoMuted: prev.bgVideoMuted,
        bgVideoVolume: prev.bgVideoVolume,
        bgGradient: prev.bgGradient,
        source: 'manual',
      }))
      setJsonBoxOpen(false)
      setAiStatusNote(bi('已导入配色 JSON 并实时预览，记得点「保存并应用」', 'Palette JSON loaded into live preview'))
    } catch {
      setLocalError(bi('JSON 格式无效，请检查括号或引号', 'Invalid JSON format'))
    }
  }

  const updateDraft = nextPartial => {
    previewingCustomRef.current = true
    setDraft(prev => normalizeCustomSkinConfig({ ...prev, ...(nextPartial || {}) }))
  }

  const applyCommunitySkin = opt => {
    if (!opt || !opt.key) return
    pendingBlobRef.current = null
    revokeDraftPreviewUrl()
    previewingCustomRef.current = false
    savedInSessionRef.current = true
    saveUiSkin(opt.key)
    applyDomSkinAttr(opt.key)
    snapshotRef.current = { prevSkin: opt.key, prevCustom: normalizeCustomSkinConfig(view && view.customSkin) }
    patch({ diyPreviewCustom: false, notice: bi('已切换色调：', 'Palette applied: ') + bi(opt.zh, opt.en) + bi('（保留当前主题架构）', ' (current layout kept)') })
  }

  const applyExtractedWallpaper = res => {
    const previewUrl = res.previewObjectUrl || res.wallpaperUrl || ''
    if (previewUrl && previewUrl.startsWith('blob:') && previewUrl !== draftPreviewUrlRef.current) {
      revokeDraftPreviewUrl()
      draftPreviewUrlRef.current = previewUrl
    }
    pendingBlobRef.current = res.rawBlob || null
    const meta = (res.naturalWidth && res.naturalHeight)
      ? {
          width: res.naturalWidth,
          height: res.naturalHeight,
          sizeBytes: res.sizeBytes || 0,
          name: res.fileName || '',
        }
      : null
    return {
      previewUrl,
      patchFields: previewUrl
        ? {
            bgImageUrl: previewUrl,
            bgImageStorage: res.rawBlob ? 'idb' : 'inline',
            bgImageMeta: meta,
            bgMediaType: res.bgMediaType === 'video' ? 'video' : 'image',
            bgImageEnabled: true,
          }
        : {},
    }
  }

  const handleExtractImage = async (file, { applyColors = syncPaletteOnImage, customLabel = '' } = {}) => {
    if (!file) return
    setLocalError('')
    setMediaLoading(true)
    try {
      const isVid = isVideoWallpaperFile(file)
      const res = isVid
        ? await extractVideoWallpaperFromFile(file)
        : await extractPaletteFromImageFile(file)
      const wp = applyExtractedWallpaper(res)
      const hasPalette = Array.isArray(res.swatches) && res.swatches.length > 0
      const palette = hasPalette
        ? {
            accentHex: res.accentHex,
            secondaryHex: res.secondaryHex,
            warmHex: res.warmHex,
            bgTintHex: res.bgTintHex,
          }
        : null
      setExtracted({
        swatches: res.swatches || [],
        previewUrl: wp.previewUrl,
        fileName: customLabel || res.fileName || '',
        palette,
        isVideo: isVid,
      })
      setPaletteCursor(0)
      const isFirstVideo = isVid && (!draft.bgImageUrl || draft.bgMediaType !== 'video')
      const nextPatch = {
        ...wp.patchFields,
        ...(isFirstVideo ? { bgImageOpacity: 0.52, bgImageBlur: 0, bgImageDim: 0.14 } : {}),
        bgGradient: '',
        source: 'image',
        moodNote: isVid
          ? '已加载动态视频壁纸（本机 IndexedDB 缓存）'
          : (applyColors ? '已提取主色并加载高清壁纸层' : '已加载本地壁纸（保留当前配色方案）'),
      }
      if (applyColors && palette) {
        const nm = customLabel || res.fileName
        nextPatch.name = (nm && nm !== 'image') ? `${nm.slice(0, 10)}·取色` : '画境拾色'
        Object.assign(nextPatch, palette)
      }
      updateDraft(nextPatch)
    } catch (err) {
      setLocalError(String((err && err.message) || err || '壁纸加载失败'))
    } finally {
      setMediaLoading(false)
    }
  }

  const rotateExtractedCombo = () => {
    const sw = extracted.swatches || []
    if (sw.length < 2) return
    const nextIdx = (paletteCursor + 1) % sw.length
    setPaletteCursor(nextIdx)
    const pick = offset => sw[(nextIdx + offset) % sw.length]
    updateDraft({
      accentHex: pick(0),
      secondaryHex: pick(1),
      warmHex: pick(Math.min(2, sw.length - 1)),
      bgTintHex: pick(Math.min(3, sw.length - 1)),
      source: 'image',
    })
  }

  const handleAttachAiRefImage = async file => {
    if (!file) return
    setLocalError('')
    try {
      const encoded = await encodeImageForChief(file)
      let sw = []
      let wp = null
      try {
        const pal = await extractPaletteFromImageFile(file)
        sw = pal.swatches || []
        wp = applyExtractedWallpaper(pal)
      } catch {}
      setAiRefImage(encoded)
      setAiRefSwatches(sw)
      if (wp && wp.previewUrl) {
        updateDraft(wp.patchFields)
        setExtracted(prev => ({ ...prev, previewUrl: wp.previewUrl }))
      }
    } catch (err) {
      setLocalError(String((err && err.message) || err || '加载参考图失败'))
    }
  }

  const handleAskChiefDiy = async (overridePrompt = '') => {
    if (aiBusy) return
    const usePrompt = String(overridePrompt || aiPrompt || '').trim()
    if (!usePrompt && !aiRefImage && extracted.swatches.length === 0) {
      setLocalError(bi('请先输入你想要的风格描述，或先附一张参考图', 'Describe your desired vibe or attach a reference image'))
      return
    }
    setLocalError('')
    setAiBusy(true)
    try {
      const res = await designCustomThemeApi({
        prompt: usePrompt,
        currentTheme: draft,
        images: aiRefImage ? [{ data: aiRefImage.data, mediaType: aiRefImage.mediaType, name: aiRefImage.name }] : [],
        extractedSwatches: aiRefSwatches.length > 0 ? aiRefSwatches : (extracted.swatches || []),
      })
      if (!res || res.ok === false || !res.theme) {
        setLocalError((res && res.error) || bi('助手定制主题失败', 'Failed to generate custom theme'))
      } else {
        updateDraft({
          ...res.theme,
          bgImageUrl: draft.bgImageUrl,
          bgImageStorage: draft.bgImageStorage,
          bgImageMeta: draft.bgImageMeta,
          bgMediaType: draft.bgMediaType,
          bgImageEnabled: draft.bgImageEnabled,
          bgImageOpacity: draft.bgImageOpacity,
          bgImageBlur: draft.bgImageBlur,
          bgImageDim: draft.bgImageDim,
          bgImageFit: draft.bgImageFit,
          bgVideoMuted: draft.bgVideoMuted,
          bgVideoVolume: draft.bgVideoVolume,
          bgGradient: draft.bgGradient,
          source: 'chief',
        })
        const tag = res.fallback
          ? bi('（已启用美学灵感引擎调色）', ' (Curated inspiration engine)')
          : (res.modelRef ? ` (${res.modelRef.split('/').pop()})` : '')
        setAiStatusNote(`${res.note || res.theme.moodNote || ''}${tag}`)
      }
    } catch (err) {
      setLocalError(String((err && err.message) || err || '请求失败'))
    } finally {
      setAiBusy(false)
    }
  }

  const handlePaste = e => {
    try {
      const items = e && e.clipboardData && e.clipboardData.items ? Array.from(e.clipboardData.items) : []
      const mediaItem = items.find(it => {
        if (!it || it.kind !== 'file') return false
        const t = String(it.type || '')
        if (/^(?:image|video)\//i.test(t)) return true
        const f = typeof it.getAsFile === 'function' ? it.getAsFile() : null
        return Boolean(f && isVideoWallpaperFile(f))
      })
      if (!mediaItem) return
      const file = mediaItem.getAsFile()
      if (!file) return
      e.preventDefault()
      if (mode === 'palette' && !isVideoWallpaperFile(file)) void handleAttachAiRefImage(file)
      else {
        if (mode !== 'wallpaper') setMode('wallpaper')
        void handleExtractImage(file)
      }
    } catch {}
  }

  const hasDraggedFiles = e => {
    try {
      const types = e && e.dataTransfer && e.dataTransfer.types ? Array.from(e.dataTransfer.types) : []
      return types.includes('Files') || (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0)
    } catch {
      return false
    }
  }

  const handleWallpaperDrop = e => {
    e.preventDefault()
    e.stopPropagation()
    setDropOver(false)
    const file = extractDroppedMediaFile(e.dataTransfer)
    if (!file) {
      setLocalError(bi('未识别到拖入的媒体文件，请直接点击上传区域选择本地 MP4 / WebM / 图片', 'Could not read dropped file — click the upload box to pick a local MP4 / WebM / image.'))
      return
    }
    if (mode !== 'wallpaper') setMode('wallpaper')
    void handleExtractImage(file)
  }

  const colorSlots = [
    { key: 'accentHex', zh: '主色', en: 'Accent' },
    { key: 'secondaryHex', zh: '辅色', en: 'Secondary' },
    { key: 'warmHex', zh: '点缀色', en: 'Warm' },
    { key: 'bgTintHex', zh: '背景色', en: 'Bg Tint' },
  ]

  const communityOptions = UI_SKIN_OPTIONS.filter(o => o && o.community)
  const curActiveSkin = (view && view.uiSkin) || 'glass'

  const hasActiveWallpaper = Boolean(draft.bgImageUrl || draft.bgGradient)

  const updateStage = stagePatch => {
    updateDraft({ stage: normalizeCustomStageConfig({ ...(draft.stage || DEFAULT_CUSTOM_STAGE), ...(stagePatch || {}) }) })
  }

  const workshopBody = h(
    React.Fragment,
    null,
    h(
      'div',
      { className: 'dnb-diy-tabs', 'data-cui-diy-skin-modes': '1' },
      h('button', {
        type: 'button',
        className: 'dnb-diy-tab',
        'data-cui-diy-skin-mode': 'wallpaper',
        'aria-pressed': mode === 'wallpaper',
        'data-active': mode === 'wallpaper' ? '1' : '0',
        onClick: () => setMode('wallpaper'),
      },
      h(Icon, { name: 'image', size: 12 }),
      h('span', null, bi('壁纸背景', 'Wallpaper'))),
      h('button', {
        type: 'button',
        className: 'dnb-diy-tab',
        'data-cui-diy-skin-mode': 'palette',
        'aria-pressed': mode === 'palette',
        'data-active': mode === 'palette' ? '1' : '0',
        onClick: () => setMode('palette'),
      },
      h(Icon, { name: 'palette', size: 12 }),
      h('span', null, bi('自由调色', 'Free palette'))),
      !embedded && h('button', {
        type: 'button',
        className: 'dnb-diy-tab',
        'data-cui-diy-skin-mode': 'hub',
        'data-diy-mode': 'hub',
        'aria-pressed': mode === 'hub',
        'data-active': mode === 'hub' ? '1' : '0',
        onClick: () => setMode('hub'),
      },
      h(Icon, { name: 'network', size: 12 }),
      h('span', null, bi('社区商店 (Chief Hub)', 'Chief Hub'))),
    ),

    // Mode 1: Independent Wallpaper Studio (Static Image / GIF / Dynamic Video MP4 & WebM / Local Wallpaper Engine)
    mode === 'wallpaper'
      ? h(
          'div',
          { style: { display: 'flex', flexDirection: 'column', gap: 9 }, 'data-cui-diy-wallpaper-studio': '1' },
          h('input', {
            ref: imageInputRef,
            type: 'file',
            accept: 'image/*,video/*,video/mp4,video/webm,.mp4,.webm,.mov,.m4v,.ogv,.mkv,.gif,.webp,.png,.jpg,.jpeg',
            style: { display: 'none' },
            onChange: e => {
              const file = e.target.files && e.target.files[0]
              e.target.value = ''
              void handleExtractImage(file)
            },
          }),
          h(
            'div',
            {
              className: 'dnb-diy-dropzone',
              'data-over': dropOver ? '1' : '0',
              onClick: () => imageInputRef.current && imageInputRef.current.click(),
              onDragEnter: e => {
                e.preventDefault()
                e.stopPropagation()
                if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
                setDropOver(true)
              },
              onDragOver: e => {
                e.preventDefault()
                e.stopPropagation()
                if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
                if (!dropOver) setDropOver(true)
              },
              onDragLeave: e => {
                if (!e.currentTarget.contains(e.relatedTarget)) setDropOver(false)
              },
              onDrop: handleWallpaperDrop,
            },
            extracted.previewUrl
              ? ((extracted.isVideo || draft.bgMediaType === 'video')
                ? h('video', {
                    src: extracted.previewUrl,
                    className: 'dnb-diy-thumb',
                    autoPlay: true,
                    loop: true,
                    muted: true,
                    playsInline: true,
                    onLoadedData: e => {
                      try {
                        e.currentTarget.muted = true
                        void e.currentTarget.play().catch(() => {})
                      } catch {}
                    },
                  })
                : h('img', { src: extracted.previewUrl, alt: 'preview', className: 'dnb-diy-thumb' }))
              : h(
                  'div',
                  {
                    style: {
                      width: 44,
                      height: 44,
                      borderRadius: 9,
                      background: 'var(--dnb-accent-soft)',
                      color: 'var(--dnb-accent)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    },
                  },
                  h(Icon, { name: 'image', size: 18 }),
                ),
            h(
              'div',
              { style: { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, flex: 1 } },
              h('span', { style: { fontSize: 12, fontWeight: 550, color: 'var(--dnb-text)' } },
                mediaLoading
                  ? bi('正在载入动态视频壁纸…', 'Loading video wallpaper…')
                  : (extracted.previewUrl
                    ? bi(`已载入：${extracted.fileName || (draft.bgMediaType === 'video' ? '动态视频壁纸' : '本地壁纸')}（点此更换）`, `Loaded: ${extracted.fileName || 'wallpaper'} (click to replace)`)
                    : bi('上传 / 拖拽 / 粘贴静态图或动态壁纸（MP4 / WebM / GIF）', 'Upload, drop, or paste image / GIF / MP4 / WebM wallpaper'))),
              h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', lineHeight: 1.4 } },
                bi('支持最高 150MB 高清动态视频与 GIF，默认保留当前配色，仅存于本机 IndexedDB。', 'Supports up to 150MB MP4/WebM/GIF locally in IndexedDB; keeps current palette by default.')),
            ),
          ),

          // Optional sync-palette toggle + 1-click extract button
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' } },
            h(
              'label',
              { style: { display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, color: 'var(--dnb-text-2)', cursor: 'pointer' } },
              h('input', {
                type: 'checkbox',
                checked: syncPaletteOnImage,
                onChange: e => setSyncPaletteOnImage(Boolean(e.target.checked)),
              }),
              h('span', null, bi('换图/换视频时自动提色', 'Also extract palette colors on upload')),
            ),
            extracted.palette
              ? h('button', {
                  type: 'button',
                  className: 'dnb-diy-chip',
                  onClick: () => {
                    updateDraft({ ...extracted.palette, source: 'image' })
                    setAiStatusNote(bi('已从当前壁纸提取并应用 4 槽配色', 'Extracted palette from current wallpaper'))
                  },
                },
                h(Icon, { name: 'palette', size: 11 }),
                h('span', null, bi('从当前壁纸提色', 'Extract Colors')))
              : null,
          ),

          // Active wallpaper tuning controls
          hasActiveWallpaper
            ? h(
                'div',
                { className: 'dnb-diy-bg-box', 'data-cui-diy-wp-controls': '1' },
                h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' } },
                  h(
                    'div',
                    { style: { display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' } },
                    h('button', {
                      type: 'button',
                      className: 'dnb-diy-chip',
                      style: draft.bgImageEnabled
                        ? { borderColor: 'var(--dnb-accent)', background: 'var(--dnb-accent-soft)', color: 'var(--dnb-accent)', fontWeight: 600 }
                        : null,
                      onClick: () => updateDraft({ bgImageEnabled: !draft.bgImageEnabled }),
                    }, draft.bgImageEnabled ? bi('壁纸：开启', 'Wallpaper: ON') : bi('壁纸：关闭', 'Wallpaper: OFF')),
                    [
                      { zh: '清晰半透', en: 'Sheer', op: 0.24, blur: 0, dim: 0.10 },
                      { zh: '柔光毛玻璃', en: 'Frosted', op: 0.30, blur: 10, dim: 0.08 },
                      { zh: '梦幻柔焦', en: 'Dreamy', op: 0.42, blur: 22, dim: 0.05 },
                    ].map(p =>
                      h('button', {
                        key: p.en,
                        type: 'button',
                        className: 'dnb-diy-chip',
                        style: draft.bgImageEnabled && Math.abs(draft.bgImageOpacity - p.op) < 0.03 && draft.bgImageBlur === p.blur
                          ? { borderColor: 'var(--dnb-accent)', color: 'var(--dnb-accent)' }
                          : null,
                        onClick: () => updateDraft({ bgImageEnabled: true, bgImageOpacity: p.op, bgImageBlur: p.blur, bgImageDim: p.dim }),
                      }, bi(p.zh, p.en))),
                  ),
                  h(
                    'div',
                    { style: { display: 'flex', alignItems: 'center', gap: 6 } },
                    draft.bgImageMeta && draft.bgImageMeta.width > 0
                      ? h('span', { style: { fontSize: 10, color: 'var(--dnb-text-3)' } },
                          `${draft.bgImageMeta.width}×${draft.bgImageMeta.height}`)
                      : null,
                    h('button', {
                      type: 'button',
                      className: 'dnb-ghost-btn',
                      onClick: () => {
                        pendingBlobRef.current = null
                        revokeDraftPreviewUrl()
                        updateDraft({ bgImageUrl: '', bgImageStorage: '', bgImageMeta: null, bgMediaType: 'image', bgGradient: '', bgImageEnabled: false })
                        setExtracted(prev => ({ ...prev, previewUrl: '', isVideo: false }))
                      },
                    }, bi('清除壁纸', 'Remove')),
                  ),
                ),
                draft.bgImageEnabled && draft.bgImageUrl
                  ? h(
                      'div',
                      { style: { display: 'flex', alignItems: 'center', gap: 5 } },
                      h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)' } }, bi('填充方式', 'Fit')),
                      [
                        { k: 'cover', zh: '铺满', en: 'Cover' },
                        { k: 'top', zh: '顶对齐', en: 'Top' },
                        { k: 'contain', zh: '完整适应', en: 'Contain' },
                      ].map(f =>
                        h('button', {
                          key: f.k,
                          type: 'button',
                          className: 'dnb-diy-chip',
                          style: draft.bgImageFit === f.k ? { borderColor: 'var(--dnb-accent)', color: 'var(--dnb-accent)', fontWeight: 600 } : null,
                          onClick: () => updateDraft({ bgImageFit: f.k }),
                        }, bi(f.zh, f.en))),
                    )
                  : null,
                draft.bgImageEnabled
                  ? h(
                      'div',
                      { className: 'dnb-diy-slider-grid' },
                      h(
                        'label',
                        { className: 'dnb-diy-slider-row' },
                        h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', minWidth: 46 } }, bi('透明度', 'Opacity')),
                        h('input', {
                          type: 'range',
                          className: 'dnb-diy-range',
                          min: 6,
                          max: 80,
                          step: 1,
                          value: Math.round((draft.bgImageOpacity || 0.28) * 100),
                          onChange: e => updateDraft({ bgImageOpacity: Number(e.target.value) / 100 }),
                        }),
                        h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-2)', minWidth: 32, textAlign: 'right' } }, `${Math.round((draft.bgImageOpacity || 0.28) * 100)}%`),
                      ),
                      h(
                        'label',
                        { className: 'dnb-diy-slider-row' },
                        h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', minWidth: 46 } }, bi('模糊度', 'Blur')),
                        h('input', {
                          type: 'range',
                          className: 'dnb-diy-range',
                          min: 0,
                          max: 32,
                          step: 1,
                          value: Math.round(draft.bgImageBlur ?? 10),
                          onChange: e => updateDraft({ bgImageBlur: Number(e.target.value) }),
                        }),
                        h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-2)', minWidth: 32, textAlign: 'right' } }, `${Math.round(draft.bgImageBlur ?? 10)}px`),
                      ),
                      h(
                        'label',
                        { className: 'dnb-diy-slider-row' },
                        h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', minWidth: 46 } }, bi('压暗护眼', 'Dim')),
                        h('input', {
                          type: 'range',
                          className: 'dnb-diy-range',
                          min: 0,
                          max: 65,
                          step: 1,
                          value: Math.round((draft.bgImageDim || 0) * 100),
                          onChange: e => updateDraft({ bgImageDim: Number(e.target.value) / 100 }),
                        }),
                        h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-2)', minWidth: 32, textAlign: 'right' } }, `${Math.round((draft.bgImageDim || 0) * 100)}%`),
                      ),
                      draft.bgMediaType === 'video'
                        ? h(
                            'div',
                            { style: { display: 'flex', alignItems: 'center', gap: 8, paddingTop: 2 } },
                            h('button', {
                              type: 'button',
                              className: 'dnb-diy-chip',
                              'data-cui-diy-video-sound': '1',
                              style: draft.bgVideoMuted === false
                                ? { borderColor: 'var(--dnb-accent)', background: 'var(--dnb-accent-soft)', color: 'var(--dnb-accent)', fontWeight: 600 }
                                : null,
                              onClick: () => {
                                const nextMuted = draft.bgVideoMuted === false
                                const vol = Math.max(0.05, Math.min(1, Number(draft.bgVideoVolume ?? 0.35)))
                                updateDraft({ bgVideoMuted: nextMuted })
                                try {
                                  if (typeof document !== 'undefined') {
                                    document.querySelectorAll('.dnb-panel > .dnb-bg-video').forEach(el => {
                                      el.muted = nextMuted
                                      el.volume = vol
                                      if (!nextMuted) { try { void el.play() } catch {} }
                                    })
                                  }
                                } catch {}
                              },
                            }, draft.bgVideoMuted === false ? bi('声音：开启', 'Sound: ON') : bi('声音：静音', 'Sound: Muted')),
                            draft.bgVideoMuted === false
                              ? h(
                                  'label',
                                  { className: 'dnb-diy-slider-row', style: { flex: 1 } },
                                  h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', minWidth: 28 } }, bi('音量', 'Vol')),
                                  h('input', {
                                    type: 'range',
                                    className: 'dnb-diy-range',
                                    min: 5,
                                    max: 100,
                                    step: 1,
                                    value: Math.round((draft.bgVideoVolume ?? 0.35) * 100),
                                    onChange: e => {
                                      const nextVol = Number(e.target.value) / 100
                                      updateDraft({ bgVideoVolume: nextVol })
                                      try {
                                        if (typeof document !== 'undefined') {
                                          document.querySelectorAll('.dnb-panel > .dnb-bg-video').forEach(el => {
                                            el.muted = false
                                            el.volume = nextVol
                                          })
                                        }
                                      } catch {}
                                    },
                                  }),
                                  h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-2)', minWidth: 32, textAlign: 'right' } }, `${Math.round((draft.bgVideoVolume ?? 0.35) * 100)}%`),
                                )
                              : null,
                          )
                        : null,
                    )
                  : null,
              )
            : null,
        )
      : null,

    mode === 'palette'
      ? h(
          'div',
          { className: 'cui-free-palette' },
          h('input', {
            ref: aiImageInputRef,
            type: 'file',
            accept: 'image/*',
            style: { display: 'none' },
            onChange: e => {
              const file = e.target.files && e.target.files[0]
              e.target.value = ''
              void handleAttachAiRefImage(file)
            },
          }),
          h(
            'div',
            { className: 'dnb-diy-prompt-chips' },
            AI_STYLE_INSPIRATIONS.map(item =>
              h('button', {
                key: item.labelEn,
                disabled: aiBusy,
                type: 'button',
                className: 'dnb-diy-chip',
                onClick: () => {
                  setAiPrompt(item.prompt)
                  void handleAskChiefDiy(item.prompt)
                },
              }, bi(item.labelZh, item.labelEn))),
          ),
          h('textarea', {
            className: 'dnb-input',
            'aria-label': bi('配色描述', 'Palette description'),
            rows: 2,
            value: aiPrompt,
            placeholder: bi('描述喜欢的颜色或氛围，生成后可直接微调…', 'Describe the vibe or aesthetic, e.g. Kyoto matcha, cyber sakura, Nordic glacier...'),
            style: { width: '100%', resize: 'vertical', fontSize: 12, padding: '8px 10px' },
            onChange: e => setAiPrompt(e.target.value),
            onKeyDown: e => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault()
                void handleAskChiefDiy()
              }
            },
          }),
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' } },
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 6 } },
              h('button', {
                type: 'button',
                className: 'dnb-pill',
                style: { height: 28, padding: '0 10px', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4 },
                onClick: () => aiImageInputRef.current && aiImageInputRef.current.click(),
              },
              h(Icon, { name: 'image', size: 11.5 }),
              h('span', null, aiRefImage ? bi('已附参考图', 'Ref attached') : bi('附参考图', 'Ref image'))),
              aiRefImage
                ? h('button', {
                    type: 'button',
                    className: 'dnb-ghost-btn',
                    onClick: () => { setAiRefImage(null); setAiRefSwatches([]) },
                  }, bi('移除', 'Clear'))
                : null,
            ),
            h('button', {
              type: 'button',
              className: 'dnb-primary-btn',
              disabled: aiBusy,
              style: { height: 30, padding: '0 14px', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 5 },
              onClick: () => handleAskChiefDiy(),
            },
            h(Icon, { name: 'sparkles', size: 12 }),
            h('span', null, aiBusy ? bi('助手调色中…', 'Designing…') : bi('AI 生成配色', 'Generate palette'))),
          ),
          aiStatusNote
            ? h('div', {
                style: {
                  padding: '6px 9px',
                  borderRadius: 9,
                  background: 'var(--dnb-accent-soft)',
                  color: 'var(--dnb-accent)',
                  fontSize: 11,
                  lineHeight: 1.45,
                },
              }, aiStatusNote)
            : null,
          h(
            'div',
            { className: 'dnb-diy-color-grid' },
            colorSlots.map(slot => {
              const isSel = activeSlot === slot.key
              return h(
                'div',
                {
                  key: slot.key,
                  className: 'dnb-diy-slot-btn',
                  'data-active': isSel ? '1' : '0',
                  onClick: () => setActiveSlot(slot.key),
                },
                h('span', { style: { fontSize: 11 } }, bi(slot.zh, slot.en)),
                h('input', {
                  disabled: aiBusy,
                  type: 'color',
                  className: 'dnb-diy-color-input',
                  value: draft[slot.key],
                  'aria-label': bi(slot.zh, slot.en),
                  onChange: e => {
                    setActiveSlot(slot.key)
                    updateDraft({ [slot.key]: e.target.value, source: 'manual' })
                  },
                }),
              )
            }),
          ),
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 8 } },
            h('span', { style: { fontSize: 11, color: 'var(--dnb-text-3)', flexShrink: 0 } }, bi('主题命名', 'Name')),
            h('input', {
              type: 'text',
              className: 'dnb-input',
              value: draft.name,
              maxLength: 24,
              placeholder: bi('例如：护眼柔绿', 'e.g. Eye-Care Green'),
              style: { flex: 1, height: 27, fontSize: 11.5, padding: '0 8px' },
              onChange: e => updateDraft({ name: e.target.value }),
            }),
          ),
          extracted.swatches.length > 0
            ? h(
                'div',
                { style: { display: 'flex', flexDirection: 'column', gap: 5 } },
                h(
                  'div',
                  { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 } },
                  h('span', { style: { fontSize: 11, color: 'var(--dnb-text-3)' } },
                    bi(`壁纸主色 (${extracted.swatches.length}) · 点色卡填入当前槽位`, `Image swatches (${extracted.swatches.length}) · click to assign`)),
                  h('button', {
                    type: 'button',
                    className: 'dnb-diy-chip',
                    onClick: rotateExtractedCombo,
                  },
                  h(Icon, { name: 'refresh', size: 11 }),
                  h('span', null, bi('换一组', 'Shuffle'))),
                ),
                h(
                  'div',
                  { className: 'dnb-diy-swatch-row' },
                  extracted.swatches.map(hex =>
                    h(
                      'button',
                      {
                        key: hex,
                        type: 'button',
                        className: 'dnb-diy-swatch-chip',
                        title: bi(`点击将 ${hex} 设为当前槽位颜色`, `Use ${hex} for active slot`),
                        onClick: () => updateDraft({ [activeSlot]: hex, source: 'image' }),
                      },
                      h('span', { className: 'dnb-diy-swatch-dot', style: { background: hex } }),
                      h('span', null, hex),
                    )),
                ),
              )
            : null,
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' } },
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 4 } },
              [
                { k: 'round', zh: '柔润圆角', en: 'Round' },
                { k: 'medium', zh: '均衡', en: 'Balanced' },
                { k: 'sharp', zh: '利落', en: 'Crisp' },
              ].map(r =>
                h('button', {
                  key: r.k,
                  type: 'button',
                  className: 'dnb-diy-chip',
                  style: draft.radius === r.k ? { borderColor: 'var(--dnb-accent)', background: 'var(--dnb-accent-soft)', color: 'var(--dnb-accent)', fontWeight: 600 } : null,
                  onClick: () => updateDraft({ radius: r.k }),
                }, bi(r.zh, r.en))),
            ),
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 5 } },
              h('button', {
                type: 'button',
                className: 'dnb-diy-chip',
                style: draft.ambientGlow ? { borderColor: 'var(--dnb-accent)', background: 'var(--dnb-accent-soft)', color: 'var(--dnb-accent)' } : null,
                onClick: () => updateDraft({ ambientGlow: !draft.ambientGlow }),
              }, bi('光晕', 'Glow')),
              h('button', {
                type: 'button',
                className: 'dnb-diy-chip',
                style: draft.serifTitle ? { borderColor: 'var(--dnb-accent)', background: 'var(--dnb-accent-soft)', color: 'var(--dnb-accent)' } : null,
                onClick: () => updateDraft({ serifTitle: !draft.serifTitle }),
              }, bi('书卷体', 'Serif')),
            ),
          ),
          h(
            'div',
            { className: 'dnb-diy-bg-box', 'data-cui-diy-stage-controls': '1', style: { display: 'flex', flexDirection: 'column', gap: 7 } },
            h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 } },
              h('span', { style: { fontSize: 11.5, fontWeight: 550, color: 'var(--dnb-text)' } },
                bi('精简大屏动态与质感 (stage)', 'Simple Stage Atmosphere & Motion')),
              h('button', {
                type: 'button',
                className: 'dnb-ghost-btn',
                onClick: () => updateDraft({ stage: { ...DEFAULT_CUSTOM_STAGE } }),
              }, bi('重置大屏参数', 'Reset'))),
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' } },
              h('span', { style: { fontSize: 11, color: 'var(--dnb-text-3)', marginRight: 2 } }, bi('氛围', 'Sky')),
              CUSTOM_STAGE_ATMOSPHERES.map(k =>
                h('button', {
                  key: k,
                  type: 'button',
                  className: 'dnb-diy-chip',
                  'data-stage-atmos': k,
                  style: (draft.stage?.atmosphere || 'auto') === k
                    ? { borderColor: 'var(--dnb-accent)', background: 'var(--dnb-accent-soft)', color: 'var(--dnb-accent)', fontWeight: 600 }
                    : null,
                  onClick: () => updateStage({ atmosphere: k }),
                }, bi((STAGE_ATMOS_LABELS[k] || [k, k])[0], (STAGE_ATMOS_LABELS[k] || [k, k])[1])))),
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' } },
              h('span', { style: { fontSize: 11, color: 'var(--dnb-text-3)', marginRight: 2 } }, bi('动效', 'Motion')),
              CUSTOM_STAGE_MOTION_STYLES.map(k =>
                h('button', {
                  key: k,
                  type: 'button',
                  className: 'dnb-diy-chip',
                  'data-stage-motion': k,
                  style: (draft.stage?.motionStyle || 'standard') === k
                    ? { borderColor: 'var(--dnb-accent)', background: 'var(--dnb-accent-soft)', color: 'var(--dnb-accent)', fontWeight: 600 }
                    : null,
                  onClick: () => updateStage({ motionStyle: k }),
                }, bi((STAGE_MOTION_LABELS[k] || [k, k])[0], (STAGE_MOTION_LABELS[k] || [k, k])[1])))),
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' } },
              h('span', { style: { fontSize: 11, color: 'var(--dnb-text-3)', marginRight: 2 } }, bi('连线', 'Edges')),
              CUSTOM_STAGE_TOPO_EDGES.map(k =>
                h('button', {
                  key: k,
                  type: 'button',
                  className: 'dnb-diy-chip',
                  style: (draft.stage?.topoEdgeStyle || 'solid') === k
                    ? { borderColor: 'var(--dnb-accent)', background: 'var(--dnb-accent-soft)', color: 'var(--dnb-accent)' }
                    : null,
                  onClick: () => updateStage({ topoEdgeStyle: k }),
                }, bi((STAGE_EDGE_LABELS[k] || [k, k])[0], (STAGE_EDGE_LABELS[k] || [k, k])[1]))),
              h('span', { style: { fontSize: 11, color: 'var(--dnb-text-3)', margin: '0 2px 0 6px' } }, bi('流光', 'Flow')),
              CUSTOM_STAGE_TOPO_ACCENTS.map(k =>
                h('button', {
                  key: k,
                  type: 'button',
                  className: 'dnb-diy-chip',
                  style: (draft.stage?.topologyAccent || 'accent') === k
                    ? { borderColor: 'var(--dnb-accent)', background: 'var(--dnb-accent-soft)', color: 'var(--dnb-accent)' }
                    : null,
                  onClick: () => updateStage({ topologyAccent: k }),
                }, bi((STAGE_ACCENT_LABELS[k] || [k, k])[0], (STAGE_ACCENT_LABELS[k] || [k, k])[1])))),
            h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 } },
              h('label', { style: { display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11, color: 'var(--dnb-text-2)' } },
                h('span', null, bi(`卡片不透明度 ${Math.round((draft.stage?.surfaceOpacity ?? 0.86) * 100)}%`, `Card opacity ${Math.round((draft.stage?.surfaceOpacity ?? 0.86) * 100)}%`)),
                h('input', {
                  type: 'range',
                  min: 42,
                  max: 98,
                  value: Math.round((draft.stage?.surfaceOpacity ?? 0.86) * 100),
                  onChange: e => updateStage({ surfaceOpacity: Number(e.target.value) / 100 }),
                })),
              h('label', { style: { display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11, color: 'var(--dnb-text-2)' } },
                h('span', null, bi(`卡片毛玻璃 ${draft.stage?.cardBlur ?? 12}px`, `Card blur ${draft.stage?.cardBlur ?? 12}px`)),
                h('input', {
                  type: 'range',
                  min: 0,
                  max: 24,
                  value: Number(draft.stage?.cardBlur ?? 12),
                  onChange: e => updateStage({ cardBlur: Number(e.target.value) }),
                })))),
        )
      : null,

    !embedded && mode === 'hub'
      ? h(
          'div',
          { style: { display: 'flex', flexDirection: 'column', gap: 9 }, 'data-cui-diy-hub-pane': '1' },
          h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' } },
            h('span', { style: { fontSize: 11.5, color: 'var(--dnb-text-2)' } },
              bi(`来源：dsh-chief-hub（${hub.hubState.source === 'live' ? '已同步最新' : (hub.hubState.source === 'cache' ? '本地缓存' : '内置种子')}）`,
                `Source: dsh-chief-hub (${hub.hubState.source})`)),
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 5 } },
              h('button', {
                type: 'button',
                className: 'dnb-diy-chip',
                disabled: hub.hubState.loading,
                onClick: () => void hub.refreshHub(true),
              }, h(Icon, { name: 'refresh', size: 11 }), h('span', null, hub.hubState.loading ? bi('刷新中…', 'Refreshing…') : bi('刷新商店', 'Refresh'))),
              h('button', {
                type: 'button',
                className: 'dnb-diy-chip',
                onClick: () => cuiOpenExternalUrl('https://github.com/gluztm/dsh-chief-hub/issues/new/choose'),
              }, bi('去社区投稿 ↗', 'Submit ↗')))),
          h('div', { style: { display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 260, overflowY: 'auto' } },
            hub.hubEntries
              .filter(entry => entry && (entry.kind === 'theme' || entry.kind === 'wallpaper'))
              .map(entry => {
                const isTheme = entry.kind === 'theme'
                const seed = isTheme ? (entry.preset && entry.preset.diySeed) : null
                const wp = !isTheme ? entry.wallpaper : null
                const swatches = isTheme && entry.preset && Array.isArray(entry.preset.swatches) ? entry.preset.swatches : []
                const applyEntry = () => {
                  previewingCustomRef.current = true
                  if (isTheme && seed) {
                    updateDraft({ ...seed, source: 'manual' })
                    setAiStatusNote(bi(`已预览社区主题「${entry.title}」（含大屏参数），点保存即可应用`, `Previewing "${entry.title}"`))
                  } else if (wp) {
                    updateDraft({
                      bgImageUrl: wp.bgImageUrl || '',
                      bgImageStorage: wp.bgImageUrl ? 'https' : '',
                      bgMediaType: wp.mediaType || 'image',
                      bgImageEnabled: true,
                      bgImageOpacity: wp.bgImageOpacity ?? 0.30,
                      bgImageBlur: wp.bgImageBlur ?? 8,
                      bgImageDim: wp.bgImageDim ?? 0.08,
                      bgImageFit: wp.bgImageFit || 'cover',
                    })
                    setExtracted(prev => ({ ...prev, previewUrl: wp.bgImageUrl || '', isVideo: wp.mediaType === 'video' }))
                    setAiStatusNote(bi(`已预览社区壁纸「${entry.title}」，点保存即可应用`, `Previewing wallpaper "${entry.title}"`))
                  }
                }
                return h('div', {
                  key: entry.key,
                  className: 'dnb-diy-bg-box',
                  style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '8px 10px' },
                },
                  h('div', { style: { display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, flex: 1 } },
                    h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
                      swatches.length > 0 && h('span', { style: { display: 'inline-flex', gap: 2 } },
                        swatches.slice(0, 4).map((hex, i) => h('span', {
                          key: i,
                          style: { width: 9, height: 9, borderRadius: 999, background: hex, display: 'inline-block' },
                        }))),
                      h('strong', { style: { fontSize: 12, color: 'var(--dnb-text)' } }, entry.title),
                      h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)' } },
                        isTheme ? (seed && seed.stage ? bi('大屏动态', 'Stage FX') : bi('色板', 'Palette')) : (wp && wp.mediaType === 'video' ? bi('视频壁纸', 'Video') : bi('图片壁纸', 'Image')))),
                    h('span', { style: { fontSize: 11, color: 'var(--dnb-text-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
                      `${entry.author || '@community'}${entry.desc ? ' · ' + entry.desc : ''}`)),
                  h('button', {
                    type: 'button',
                    className: 'dnb-diy-chip',
                    style: { flexShrink: 0, borderColor: 'var(--dnb-accent)', color: 'var(--dnb-accent)' },
                    onClick: applyEntry,
                  }, bi('一键套用', 'Apply')))
              }),
            hub.hubEntries.filter(entry => entry && (entry.kind === 'theme' || entry.kind === 'wallpaper')).length === 0
              && h('div', { style: { fontSize: 11.5, color: 'var(--dnb-text-3)', padding: '12px 0', textAlign: 'center' } },
                bi('暂无社区主题或壁纸，欢迎去 Chief Hub 投稿！', 'No community themes yet — submit one on Chief Hub!'))))
      : null,

    localError
      ? h('div', { style: { fontSize: 11, color: 'var(--dnb-coral)', padding: '4px 8px', borderRadius: 8, background: 'var(--dnb-coral-soft)' } }, localError)
      : null,

    // Palette JSON Export / Import (only in standalone modal; embedded hub has unified Import/Export bar)
    !embedded
      ? h(
          'div',
          { className: 'dnb-theme-json-box' },
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' } },
            h('span', { style: { fontSize: 11, color: 'var(--dnb-text-3)' } },
              bi('配色 JSON 备份与跨端分享', 'Palette JSON Backup & Share')),
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: 5 } },
              h('button', {
                type: 'button',
                className: 'dnb-diy-chip',
                onClick: () => void handleExportColorJson(),
              }, bi('复制 JSON', 'Copy JSON')),
              h('button', {
                type: 'button',
                className: 'dnb-diy-chip',
                onClick: () => setJsonBoxOpen(v => !v),
              }, jsonBoxOpen ? bi('收起', 'Hide') : bi('导入 JSON', 'Import JSON')),
            ),
          ),
          jsonBoxOpen
            ? h(
                'div',
                { style: { display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 } },
                h('textarea', {
                  className: 'dnb-input',
                  rows: 3,
                  value: jsonImportText,
                  placeholder: bi('在此粘贴配色 JSON…', 'Paste palette JSON here...'),
                  style: { width: '100%', fontFamily: 'var(--dnb-font-mono, monospace)', fontSize: 11, padding: '6px 8px', resize: 'vertical' },
                  onChange: e => setJsonImportText(e.target.value),
                }),
                h(
                  'div',
                  { style: { display: 'flex', justifyContent: 'flex-end', gap: 6 } },
                  h('button', {
                    type: 'button',
                    className: 'dnb-pill',
                    style: { height: 26, fontSize: 11 },
                    onClick: handleImportColorJson,
                  }, bi('解析并实时预览', 'Apply JSON Preview')),
                ),
              )
            : null,
        )
      : null,

    // Compact live mini preview
    h(
      'div',
      { className: 'dnb-diy-preview' },
      (draft.bgImageEnabled && draft.bgImageUrl && draft.bgMediaType === 'video')
        ? h('video', {
            key: draft.bgImageUrl,
            className: 'dnb-bg-video',
            src: draft.bgImageUrl,
            autoPlay: true,
            loop: true,
            muted: true,
            playsInline: true,
            'aria-hidden': 'true',
            onLoadedData: e => {
              try {
                e.currentTarget.muted = true
                void e.currentTarget.play().catch(() => {})
              } catch {}
            },
          })
        : null,
      h(
        'div',
        { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11 } },
        h('span', { style: { fontFamily: 'var(--dnb-font-display)', fontWeight: 600, color: 'var(--dnb-text)' } },
          `${draft.name || bi('自定义主题', 'Custom')} · ${bi('实时预览', 'Live Preview')}`),
        h('span', { style: { color: 'var(--dnb-amber)', fontSize: 10.5 } },
          hasActiveWallpaper && draft.bgImageEnabled
            ? (draft.bgMediaType === 'video' ? bi('● 动态壁纸', '● Live Video') : bi('● 含壁纸', '● Wallpaper'))
            : bi('● 纯色', '● Solid')),
      ),
      h(
        'div',
        { className: 'dnb-diy-preview-card' },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: 6 } },
          h('span', {
            style: {
              padding: '2px 7px',
              borderRadius: 'var(--dnb-radius-pill)',
              background: 'var(--dnb-sage-soft)',
              color: 'var(--dnb-sage)',
              fontSize: 10.5,
              fontWeight: 500,
            },
          }, bi('推进正常', 'Active')),
          h('span', { style: { fontSize: 11, color: 'var(--dnb-text-2)' } }, bi('正文对照清晰', 'Readable text')),
        ),
        h('span', {
          style: {
            padding: '3px 9px',
            borderRadius: 'var(--dnb-radius-pill)',
            background: 'var(--dnb-primary-bg)',
            color: 'var(--dnb-primary-fg)',
            fontSize: 10.5,
            fontWeight: 600,
          },
        }, bi('主按钮', 'Primary')),
      ),
    ),

    // Footer
    h(
      'div',
      { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 2, flexWrap: 'wrap' } },
      h('button', {
        type: 'button',
        className: 'dnb-ghost-btn',
        onClick: () => {
          pendingBlobRef.current = null
          revokeDraftPreviewUrl()
          setDraft(normalizeCustomSkinConfig(DEFAULT_CUSTOM_SKIN))
          setExtracted({ swatches: [], previewUrl: '', fileName: '', palette: null })
          setAiStatusNote('')
          setLocalError('')
        },
      }, bi('恢复默认', 'Reset')),
      h(
        'div',
        { style: { display: 'flex', alignItems: 'center', gap: 6 } },
        h('button', {
          type: 'button',
          className: 'dnb-pill',
          onClick: cancelAndClose,
        }, embedded ? bi('取消回滚', 'Revert') : bi('取消', 'Cancel')),
        h('button', {
          type: 'button',
          className: 'dnb-primary-btn',
          onClick: handleSaveAndApply,
        }, bi('保存并应用', 'Save & Apply')),
      ),
    ),
  )

  if (embedded) {
    return h(
      'div',
      {
        className: 'dnb-theme-diy-embedded',
        onPaste: handlePaste,
      },
      workshopBody,
    )
  }

  return h(
    'div',
    {
      className: 'dnb-modal-backdrop',
      onClick: cancelAndClose,
      onPaste: handlePaste,
      onDragEnter: e => {
        if (mode === 'wallpaper' || hasDraggedFiles(e)) {
          e.preventDefault()
          e.stopPropagation()
          if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
          setDropOver(true)
        }
      },
      onDragOver: e => {
        if (mode === 'wallpaper' || hasDraggedFiles(e)) {
          e.preventDefault()
          e.stopPropagation()
          if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
          if (!dropOver) setDropOver(true)
        }
      },
      onDragLeave: e => {
        if (!e.currentTarget.contains(e.relatedTarget)) setDropOver(false)
      },
      onDrop: e => {
        if (mode === 'wallpaper' || hasDraggedFiles(e)) handleWallpaperDrop(e)
      },
    },
    h(
      'div',
      {
        className: 'dnb-modal-card dnb-diy-modal',
        role: 'dialog',
        'aria-label': bi('自定义主题 DIY 工坊', 'Custom Theme DIY Studio'),
        onClick: e => e.stopPropagation(),
        onDragEnter: e => {
          if (mode === 'wallpaper' || hasDraggedFiles(e)) {
            e.preventDefault()
            e.stopPropagation()
            if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
            setDropOver(true)
          }
        },
        onDragOver: e => {
          if (mode === 'wallpaper' || hasDraggedFiles(e)) {
            e.preventDefault()
            e.stopPropagation()
            if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
            if (!dropOver) setDropOver(true)
          }
        },
        onDrop: e => {
          if (mode === 'wallpaper' || hasDraggedFiles(e)) handleWallpaperDrop(e)
        },
      },
      h(
        'div',
        { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: 7 } },
          h(Icon, { name: 'palette', size: 15, style: { color: 'var(--dnb-accent)' } }),
          h('span', { style: { fontSize: 13.5, fontWeight: 600, color: 'var(--dnb-text)' } },
            bi('自定义主题 DIY 工坊', 'Custom Theme DIY Studio')),
        ),
        h('button', {
          type: 'button',
          className: 'dnb-ghost-btn',
          'aria-label': bi('关闭', 'Close'),
          onClick: cancelAndClose,
        }, '×'),
      ),
      workshopBody,
    ),
  )
}

export function CustomThemeModal({ view }) {
  const open = Boolean(view && view.customThemeModalOpen)
  if (!open) return null
  return h(ThemeDiyWorkshop, {
    view,
    embedded: false,
    active: open,
    onRequestClose: () => patch({ customThemeModalOpen: false }),
    onCommitted: () => patch({ customThemeModalOpen: false }),
  })
}
