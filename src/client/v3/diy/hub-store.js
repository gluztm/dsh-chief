/**
 * src/client/v3/diy/hub-store.js — 渠道 1：社区索引缓存、偏好排序、预设/壁纸快照回滚与 JSON 包导出。
 * Extracted from src/client/v3/diy-workshop.js.
 */
import { React } from '../../react-runtime.js'
import { bi } from '../../i18n.js'
import { patch, saveCustomSkin, runtimeRefs } from '../../store.js'
import { copyText } from '../../api.js'
import { CUI_DEFAULT_THEME, cuiSkinFromTheme } from '../themes.js'

export const CUI_DIY_COMMUNITY_INDEX_URL = 'https://raw.githubusercontent.com/gluztm/dsh-chief-hub/main/registry/index.json'
const CUI_HUB_CACHE_KEY = 'dsh-chief-hub-index-v5'
const CUI_HUB_CACHE_TTL_MS = 5 * 60 * 1000
const CUI_HUB_PREFS_KEY = 'dsh-chief-hub-prefs-v1'

export const CUI_DIY_SORT_OPTIONS = [
  { id: 'recommended', zh: '综合推荐', en: 'Recommended' },
  { id: 'likes', zh: '最多点赞', en: 'Most Liked' },
  { id: 'favorites', zh: '收藏优先', en: 'Favorites First' },
  { id: 'newest', zh: '最近更新', en: 'Newest' },
  { id: 'name', zh: '名称排序', en: 'Name A–Z' },
]

export const CUI_DIY_WALLPAPER_SEEDS = []

export function buildSeedHubIndex(colorPresets = []) {
  return {
    version: 2,
    repo: 'gluztm/dsh-chief-hub',
    themes: colorPresets.map(p => ({
      id: p.id,
      slug: p.id,
      name: p.zh,
      nameEn: p.en,
      official: true,
      author: '@gluztm',
      tags: ['护眼', '官方'],
      accentHex: p.swatches[0],
      secondaryHex: p.swatches[1],
      warmHex: p.swatches[2],
      bgTintHex: p.swatches[3],
      ambientGlow: Boolean(p.diySeed && p.diySeed.ambientGlow),
      radius: (p.diySeed && p.diySeed.radius) || 'round',
      serifTitle: Boolean(p.diySeed && p.diySeed.serifTitle),
      moodNote: (p.diySeed && p.diySeed.moodNote) || '',
      ...(p.diySeed && p.diySeed.stage ? { stage: p.diySeed.stage } : {}),
      ...(p.diySeed && p.diySeed.bgGradient ? { bgGradient: p.diySeed.bgGradient } : {}),
      ...(p.diySeed && p.diySeed.bgImageUrl ? { bgImageUrl: p.diySeed.bgImageUrl, bgMediaType: p.diySeed.bgMediaType || 'image' } : {}),
      path: `themes/${p.id}.json`,
      rawUrl: `https://raw.githubusercontent.com/gluztm/dsh-chief-hub/main/themes/${p.id}.json`,
      discussionUrl: p.discussionUrl || 'https://github.com/gluztm/dsh-chief-hub/discussions/4',
    })),
    wallpapers: CUI_DIY_WALLPAPER_SEEDS.map(w => ({ ...w })),
    prompts: [
      {
        id: 'concise-engineer',
        slug: 'concise-engineer',
        name: '精简工程搭档模板',
        nameEn: 'Concise Engineering Partner',
        official: true,
        author: '@gluztm',
        schema: 'PROMPTS.json',
        description: '强调先结论后依据、低噪声记忆召回引导词示范包',
        slots: ['recall_inject'],
        prompts: {
          recall_inject: '以下是截至 {{current_date}} 检索到的 {{memory_count}} 条高相关工程线索（优先对照当前现场代码实证，仅采信仍然成立的条目）：',
        },
        path: 'prompts/concise-engineer.json',
        rawUrl: 'https://raw.githubusercontent.com/gluztm/dsh-chief-hub/main/prompts/concise-engineer.json',
        discussionUrl: 'https://github.com/gluztm/dsh-chief-hub/discussions/1',
      },
    ],
    walls: [
      {
        id: 'git-publish-shield',
        slug: 'git-publish-shield',
        name: '防误推仓与发版红线墙',
        nameEn: 'Git Push & Publish Shield',
        official: true,
        author: '@gluztm',
        schema: 'guard-wall/v1',
        title: '防误推仓与发版红线墙',
        ruleType: 'forbid_cmd',
        patterns: ['git push', 'git push --force', 'npm publish', 'git reset --hard'],
        scope: 'global',
        reason: '未经用户明确授权禁止推送代码、强推重置或发布 npm 包',
        path: 'walls/git-publish-shield.json',
        rawUrl: 'https://raw.githubusercontent.com/gluztm/dsh-chief-hub/main/walls/git-publish-shield.json',
        discussionUrl: 'https://github.com/gluztm/dsh-chief-hub/discussions/6',
      },
      {
        id: 'destructive-rm-shield',
        slug: 'destructive-rm-shield',
        name: '防高危递归删除保护墙',
        nameEn: 'Destructive Delete Shield',
        official: true,
        author: '@gluztm',
        schema: 'guard-wall/v1',
        title: '防高危递归删除保护墙',
        ruleType: 'forbid_cmd',
        patterns: ['rm -rf /', 'Remove-Item -Recurse -Force', 'del /s /q'],
        scope: 'global',
        reason: '拦截可能导致不可逆数据丢失的高危递归删除指令',
        path: 'walls/destructive-rm-shield.json',
        rawUrl: 'https://raw.githubusercontent.com/gluztm/dsh-chief-hub/main/walls/destructive-rm-shield.json',
        discussionUrl: 'https://github.com/gluztm/dsh-chief-hub/discussions/5',
      },
    ],
    plugins: [],
  }
}

export function readCachedHubIndex() {
  try {
    if (typeof localStorage === 'undefined') return null
    const raw = localStorage.getItem(CUI_HUB_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || !parsed.data) return null
    return {
      data: parsed.data,
      fetchedAt: Number(parsed.fetchedAt) || 0,
      fresh: (Date.now() - (Number(parsed.fetchedAt) || 0)) < CUI_HUB_CACHE_TTL_MS,
    }
  } catch {
    return null
  }
}

export function writeCachedHubIndex(data) {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(CUI_HUB_CACHE_KEY, JSON.stringify({ fetchedAt: Date.now(), data }))
  } catch {}
}

export function normalizeHubPrefs(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {}
  return {
    liked: obj.liked && typeof obj.liked === 'object' && !Array.isArray(obj.liked) ? { ...obj.liked } : {},
    favorites: obj.favorites && typeof obj.favorites === 'object' && !Array.isArray(obj.favorites) ? { ...obj.favorites } : {},
    hubSort: CUI_DIY_SORT_OPTIONS.some(o => o.id === obj.hubSort) ? obj.hubSort : 'recommended',
  }
}

export function readHubPrefs() {
  try {
    if (typeof localStorage === 'undefined') return normalizeHubPrefs(null)
    const raw = localStorage.getItem(CUI_HUB_PREFS_KEY)
    if (!raw) return normalizeHubPrefs(null)
    return normalizeHubPrefs(JSON.parse(raw))
  } catch {
    return normalizeHubPrefs(null)
  }
}

export function writeHubPrefs(prefs) {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(CUI_HUB_PREFS_KEY, JSON.stringify(normalizeHubPrefs(prefs)))
  } catch {}
}

export function cuiDiySortEntries(entries, sortBy = 'recommended', prefs = null) {
  const list = Array.isArray(entries) ? entries : []
  const norm = normalizeHubPrefs(prefs)
  const entryKey = item => String((item && (item.key || (item.id ? `theme:${item.id}` : ''))) || '')
  const likesCount = item => Math.max(0, Number((item && item.likes) || 0)) + (norm.liked[entryKey(item)] ? 1 : 0)
  const commentsCount = item => Math.max(0, Number((item && item.comments) || 0))
  const isFav = item => Boolean(norm.favorites[entryKey(item)])
  const updatedMs = item => Number((item && item.updatedAt) || 0)
  const titleStr = item => String((item && (item.title || item.zh || item.en || item.id)) || '')
  const indexed = list.map((item, idx) => ({ item, idx }))

  indexed.sort((a, b) => {
    const ia = a.item
    const ib = b.item
    const offDiff = (ib && ib.official ? 1 : 0) - (ia && ia.official ? 1 : 0)
    const favDiff = (isFav(ib) ? 1 : 0) - (isFav(ia) ? 1 : 0)
    const likeDiff = likesCount(ib) - likesCount(ia)
    const commentDiff = commentsCount(ib) - commentsCount(ia)
    const timeDiff = updatedMs(ib) - updatedMs(ia)
    const nameCmp = titleStr(ia).localeCompare(titleStr(ib), 'zh-Hans-CN')

    if (sortBy === 'likes') {
      return likeDiff || commentDiff || offDiff || timeDiff || nameCmp || (a.idx - b.idx)
    }
    if (sortBy === 'favorites') {
      return favDiff || likeDiff || commentDiff || offDiff || timeDiff || nameCmp || (a.idx - b.idx)
    }
    if (sortBy === 'newest') {
      return timeDiff || likeDiff || commentDiff || offDiff || nameCmp || (a.idx - b.idx)
    }
    if (sortBy === 'name') {
      return nameCmp || offDiff || (a.idx - b.idx)
    }
    return offDiff || favDiff || likeDiff || commentDiff || timeDiff || (a.idx - b.idx)
  })

  return indexed.map(x => x.item)
}

export function normalizeHubIndexData(raw) {
  const seed = buildSeedHubIndex()
  if (!raw || typeof raw !== 'object') return seed
  return {
    version: Number(raw.version) || 2,
    repo: String(raw.repo || seed.repo),
    themes: Array.isArray(raw.themes) ? raw.themes : seed.themes,
    wallpapers: Array.isArray(raw.wallpapers) ? raw.wallpapers : seed.wallpapers,
    prompts: Array.isArray(raw.prompts) ? raw.prompts : seed.prompts,
    walls: Array.isArray(raw.walls) ? raw.walls : seed.walls,
    plugins: Array.isArray(raw.plugins) ? raw.plugins : seed.plugins,
  }
}

export async function fetchCommunityHubIndex({ force = false } = {}) {
  const cached = !force ? readCachedHubIndex() : null
  if (cached && cached.fresh) {
    return { ok: true, source: 'cache', fetchedAt: cached.fetchedAt, data: normalizeHubIndexData(cached.data) }
  }
  if (typeof fetch !== 'function') {
    const fallback = cached ? normalizeHubIndexData(cached.data) : buildSeedHubIndex()
    return { ok: false, source: cached ? 'cache' : 'seed', fetchedAt: cached ? cached.fetchedAt : 0, data: fallback }
  }
  const ac = typeof AbortController !== 'undefined' ? new AbortController() : null
  const timer = ac ? setTimeout(() => { try { ac.abort() } catch {} }, 6000) : null
  if (timer && typeof timer.unref === 'function') timer.unref()
  try {
    const resp = await fetch(CUI_DIY_COMMUNITY_INDEX_URL, {
      headers: { accept: 'application/json' },
      cache: force ? 'no-store' : 'default',
      ...(ac ? { signal: ac.signal } : {}),
    })
    if (!resp || !resp.ok) throw new Error(`HTTP ${resp ? resp.status : 0}`)
    const json = await resp.json()
    const normalized = normalizeHubIndexData(json)
    writeCachedHubIndex(normalized)
    return { ok: true, source: 'live', fetchedAt: Date.now(), data: normalized }
  } catch {
    const stale = readCachedHubIndex()
    if (stale && stale.data) {
      return { ok: false, source: 'cache', fetchedAt: stale.fetchedAt, data: normalizeHubIndexData(stale.data) }
    }
    return { ok: false, source: 'seed', fetchedAt: 0, data: buildSeedHubIndex() }
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export function cuiOpenExternalUrl(url) {
  if (!url) return
  try {
    const ctx = runtimeRefs && runtimeRefs.hostCtx
    const opener = ctx && (typeof ctx.get === 'function' ? ctx.get('openExternal') : ctx.openExternal)
    if (typeof opener === 'function') {
      opener(url)
      return
    }
  } catch {}
  try {
    if (typeof window !== 'undefined' && typeof window.open === 'function') {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
  } catch {}
}

export async function copyTextSafe(text) {
  try {
    if (typeof copyText === 'function') {
      await copyText(text)
      return true
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {}
  return false
}

export function hubThemeToPreset(item) {
  const id = String((item && (item.id || item.slug)) || '').trim()
  const accent = String((item && item.accentHex) || '#4ea874')
  const sec = String((item && item.secondaryHex) || '#6ec492')
  const warm = String((item && item.warmHex) || '#d9b85f')
  const bg = String((item && item.bgTintHex) || '#0f1b14')
  const zh = String((item && item.name) || id)
  const en = String((item && item.nameEn) || zh)
  const isOfficial = Boolean(item && item.official)
  const firstTag = isOfficial ? '官方' : (Array.isArray(item && item.tags) && item.tags[0] ? String(item.tags[0]) : '社区')
  return {
    id,
    official: isOfficial,
    fromHub: !isOfficial,
    zh,
    en,
    author: String((item && item.author) || ''),
    tagZh: firstTag,
    tagEn: isOfficial ? 'Official' : firstTag,
    tags: Array.isArray(item && item.tags) ? item.tags : [],
    swatches: [accent, sec, warm, bg],
    diySeed: {
      name: zh,
      accentHex: accent,
      secondaryHex: sec,
      warmHex: warm,
      bgTintHex: bg,
      ambientGlow: Boolean(item && item.ambientGlow),
      radius: (item && item.radius) || 'round',
      serifTitle: Boolean(item && item.serifTitle),
      moodNote: String((item && item.moodNote) || ''),
      ...(item && item.stage && typeof item.stage === 'object' ? { stage: item.stage } : {}),
      ...(item && item.bgGradient ? { bgGradient: String(item.bgGradient) } : {}),
      ...(item && item.bgImageUrl ? {
        bgImageUrl: String(item.bgImageUrl),
        bgMediaType: String(item.bgMediaType || (/\.(?:mp4|webm|mov)(?:$|\?)/i.test(String(item.bgImageUrl)) ? 'video' : 'image')),
        bgImageOpacity: item.bgImageOpacity,
        bgImageBlur: item.bgImageBlur,
        bgImageDim: item.bgImageDim,
        bgImageFit: item.bgImageFit,
        bgImageEnabled: true,
      } : {}),
    },
    rawUrl: String((item && item.rawUrl) || ''),
    path: String((item && item.path) || ''),
    likes: Number((item && item.likes) || 0),
    comments: Number((item && item.comments) || 0),
    discussionUrl: String((item && item.discussionUrl) || ''),
    updatedAt: Number((item && item.updatedAt) || 0),
  }
}

export function cuiDiyIsPresetActive(preset, view) {
  const activeSkin = String((view && view.uiSkin) || '').trim()
  if (preset.skinKey && activeSkin === preset.skinKey) return true
  if (activeSkin !== 'custom') return false
  const cur = (view && view.customSkin) || {}
  const seed = preset.diySeed || {}
  return (
    String(cur.accentHex || '').toLowerCase() === String(seed.accentHex || '').toLowerCase()
    && String(cur.secondaryHex || '').toLowerCase() === String(seed.secondaryHex || '').toLowerCase()
    && String(cur.bgTintHex || '').toLowerCase() === String(seed.bgTintHex || '').toLowerCase()
  )
}

export function cuiDiyBuildSkinBundle(view, draftSkin = null, colorPresets = []) {
  const src = (draftSkin && typeof draftSkin === 'object' && draftSkin.accentHex)
    ? draftSkin
    : ((view && view.customSkin) || {})
  const fallback = (colorPresets && colorPresets[0] && colorPresets[0].diySeed) || {
    name: '我的自定义主题',
    accentHex: '#4ea874',
    secondaryHex: '#6ec492',
    warmHex: '#d9b85f',
    bgTintHex: '#0f1b14',
    ambientGlow: false,
    radius: 'round',
    serifTitle: false,
    moodNote: '',
  }
  const httpsBg = (typeof src.bgImageUrl === 'string' && src.bgImageUrl.startsWith('https://')) ? src.bgImageUrl : ''
  return {
    schema: 'custom-skin-v1',
    name: src.name || fallback.name,
    accentHex: src.accentHex || fallback.accentHex,
    secondaryHex: src.secondaryHex || fallback.secondaryHex,
    warmHex: src.warmHex || fallback.warmHex,
    bgTintHex: src.bgTintHex || fallback.bgTintHex,
    ambientGlow: typeof src.ambientGlow === 'boolean' ? src.ambientGlow : Boolean(fallback.ambientGlow),
    radius: src.radius || fallback.radius,
    serifTitle: Boolean(src.serifTitle),
    moodNote: src.moodNote || fallback.moodNote,
    ...(src.stage && typeof src.stage === 'object' ? { stage: src.stage } : {}),
    ...(src.bgGradient ? { bgGradient: String(src.bgGradient) } : {}),
    ...(httpsBg ? {
      bgImageUrl: httpsBg,
      bgMediaType: (src.bgMediaType === 'video' || /\.(?:mp4|webm|mov)(?:$|\?)/i.test(httpsBg)) ? 'video' : 'image',
      bgImageOpacity: Number(src.bgImageOpacity ?? 0.30),
      bgImageBlur: Number(src.bgImageBlur ?? 8),
      bgImageDim: Number(src.bgImageDim ?? 0.08),
      bgImageFit: src.bgImageFit || 'cover',
    } : {}),
  }
}

export function cuiDiyIsWallpaperActive(wp, view) {
  const activeSkin = String((view && view.uiSkin) || '').trim()
  if (activeSkin !== 'custom') return false
  const cur = (view && view.customSkin) || {}
  if (!cur.bgImageEnabled) return false
  if (wp.bgImageUrl && cur.bgImageUrl && cur.bgImageUrl === wp.bgImageUrl) return true
  if (wp.bgGradient && !cur.bgImageUrl && cur.bgGradient === wp.bgGradient) return true
  return false
}

const CUI_DIY_PREV_SKIN_STORAGE_KEY = 'dsh-chief:diy-prev-skin-v1'
const cuiDiyPreApplySnapshots = new Map()

function readSessionPreApplyMap() {
  try {
    if (typeof sessionStorage === 'undefined' || typeof sessionStorage.getItem !== 'function') return {}
    const raw = sessionStorage.getItem(CUI_DIY_PREV_SKIN_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function writeSessionPreApplyMap(mapObj) {
  try {
    if (typeof sessionStorage === 'undefined') return
    const keys = Object.keys(mapObj || {})
    if (!keys.length) {
      if (typeof sessionStorage.removeItem === 'function') sessionStorage.removeItem(CUI_DIY_PREV_SKIN_STORAGE_KEY)
      return
    }
    if (typeof sessionStorage.setItem === 'function') {
      sessionStorage.setItem(CUI_DIY_PREV_SKIN_STORAGE_KEY, JSON.stringify(mapObj))
    }
  } catch {}
}

function toSessionSafeSnapshot(snap) {
  if (!snap || typeof snap !== 'object') return null
  if (!snap.customSkin || typeof snap.customSkin !== 'object') return { ...snap, customSkin: null }
  const cs = { ...snap.customSkin }
  if (typeof cs.bgImageUrl === 'string' && (cs.bgImageUrl.startsWith('data:') || cs.bgImageUrl.startsWith('blob:'))) {
    cs.bgImageUrl = ''
  }
  return { ...snap, customSkin: cs }
}

export function cuiDiyCapturePreApplySnapshot(slot, view) {
  const key = slot === 'wallpaper' ? 'wallpaper' : 'preset'
  const activeSkin = String((view && view.uiSkin) || '').trim() || 'classic'
  const hadCustom = activeSkin === 'custom'
  const snap = {
    uiSkin: activeSkin,
    hadCustom,
    customSkin: hadCustom && view && view.customSkin ? { ...view.customSkin } : null,
  }
  cuiDiyPreApplySnapshots.set(key, snap)
  const stored = readSessionPreApplyMap()
  stored[key] = toSessionSafeSnapshot(snap)
  writeSessionPreApplyMap(stored)
  return snap
}

export function cuiDiyConsumePreApplySnapshot(slot) {
  const key = slot === 'wallpaper' ? 'wallpaper' : 'preset'
  const memSnap = cuiDiyPreApplySnapshots.get(key) || null
  cuiDiyPreApplySnapshots.delete(key)
  const stored = readSessionPreApplyMap()
  const diskSnap = stored[key] && typeof stored[key] === 'object' ? stored[key] : null
  if (Object.prototype.hasOwnProperty.call(stored, key)) {
    delete stored[key]
    writeSessionPreApplyMap(stored)
  }
  return memSnap || diskSnap || null
}

export function cuiDiyClearPreApplySnapshots() {
  cuiDiyPreApplySnapshots.clear()
  writeSessionPreApplyMap({})
}

export function cuiDiyUnapplyPreset(view, v3Theme = CUI_DEFAULT_THEME) {
  const snap = cuiDiyConsumePreApplySnapshot('preset')
  if (snap && snap.hadCustom && snap.customSkin) {
    saveCustomSkin({ ...snap.customSkin, updatedAt: Date.now() }, { activate: true })
    return { restored: 'custom', uiSkin: 'custom' }
  }
  const targetSkin = (snap && snap.uiSkin && snap.uiSkin !== 'custom')
    ? snap.uiSkin
    : cuiSkinFromTheme(v3Theme)
  saveCustomSkin(null, { nextUiSkin: targetSkin })
  return { restored: 'base', uiSkin: targetSkin }
}

export function cuiDiyUnapplyWallpaper(view, v3Theme = CUI_DEFAULT_THEME) {
  const snap = cuiDiyConsumePreApplySnapshot('wallpaper')
  if (snap && !snap.hadCustom) {
    const targetSkin = (snap.uiSkin && snap.uiSkin !== 'custom')
      ? snap.uiSkin
      : cuiSkinFromTheme(v3Theme)
    saveCustomSkin(null, { nextUiSkin: targetSkin })
    return { restored: 'base', uiSkin: targetSkin }
  }
  if (snap && snap.hadCustom && snap.customSkin) {
    saveCustomSkin({ ...snap.customSkin, updatedAt: Date.now() }, { activate: true })
    return { restored: 'custom', uiSkin: 'custom' }
  }
  saveCustomSkin({
    bgImageUrl: '',
    bgImageStorage: '',
    bgImageMeta: null,
    bgGradient: '',
    bgImageEnabled: false,
  }, { activate: true })
  return { restored: 'cleared-wallpaper', uiSkin: 'custom' }
}

export function cuiDiyBuildWallpaperBundle(view, draftSkin = null) {
  const src = (draftSkin && typeof draftSkin === 'object') ? draftSkin : ((view && view.customSkin) || {})
  const httpsUrl = (src.bgImageUrl && String(src.bgImageUrl).startsWith('https://')) ? String(src.bgImageUrl) : ''
  const isVideo = src.bgMediaType === 'video' || /\.(?:mp4|webm|mov)(?:$|\?)/i.test(httpsUrl)
  return {
    schema: 'wallpaper/v1',
    name: (src.bgImageMeta && src.bgImageMeta.name) || src.name || '我的壁纸',
    author: '@your-github',
    mediaType: isVideo ? 'video' : 'image',
    bgImageUrl: httpsUrl || 'https://github.com/user-attachments/assets/<请把本地壁纸图片或MP4直接拖进此Issue后替换此链接>',
    bgImageOpacity: Number(src.bgImageOpacity ?? 0.30),
    bgImageBlur: Number(src.bgImageBlur ?? 0),
    bgImageDim: Number(src.bgImageDim ?? 0.08),
    bgImageFit: src.bgImageFit || 'cover',
    moodNote: src.moodNote || '',
  }
}

export function cuiDiyBuildCategoryTemplate(catId, view, draftSkin = null, colorPresets = []) {
  if (catId === 'theme') return cuiDiyBuildSkinBundle(view, draftSkin, colorPresets)
  if (catId === 'wallpaper') return cuiDiyBuildWallpaperBundle(view, draftSkin)
  if (catId === 'prompt') {
    return {
      schema: 'PROMPTS.json',
      name: '我的提示词风格包',
      author: '@your-github',
      prompts: {
        recall_inject: '以下是截至 {{current_date}} 检索到的 {{memory_count}} 条高相关工程线索（优先对照现场代码实证）：',
      },
    }
  }
  if (catId === 'wall') {
    return {
      schema: 'guard-wall/v1',
      id: 'my-guard-wall',
      title: '我的安全拦截墙',
      author: '@your-github',
      ruleType: 'forbid_cmd',
      patterns: ['rm -rf'],
      scope: 'global',
      reason: '拦截说明',
    }
  }
  return {
    schema: 'dsh-chief.extension/v1',
    id: 'my-chief-plugin',
    name: '自定义卫星插件',
    version: '0.1.0',
    repo: 'https://github.com/your-name/my-chief-plugin',
    capabilities: ['events', 'slots'],
  }
}

export function cuiDiyTriggerJsonDownload(filename, dataObj) {
  try {
    if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return false
    }
    const blob = new Blob([JSON.stringify(dataObj, null, 2) + '\n'], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => { try { URL.revokeObjectURL(url) } catch {} }, 800)
    return true
  } catch {
    return false
  }
}

export function useDiyCommunityHub({ colorPresets = [], repoUrl = 'https://github.com/gluztm/dsh-chief-hub' }) {
  const [hubState, setHubState] = React.useState(() => ({
    loading: false,
    source: 'seed',
    data: buildSeedHubIndex(colorPresets),
  }))
  const [hubCat, setHubCat] = React.useState('all')
  const [hubQuery, setHubQuery] = React.useState('')
  const [copyingHubKey, setCopyingHubKey] = React.useState('')
  const [copiedHubKey, setCopiedHubKey] = React.useState('')
  const [applyingHubKey, setApplyingHubKey] = React.useState('')
  const [hubPrefs, setHubPrefs] = React.useState(() => readHubPrefs())

  const hubSort = hubPrefs.hubSort

  const updateHubPrefs = React.useCallback(updater => {
    setHubPrefs(prev => {
      const next = normalizeHubPrefs(typeof updater === 'function' ? updater(prev) : updater)
      writeHubPrefs(next)
      return next
    })
  }, [])

  const toggleHubLike = React.useCallback(key => {
    if (!key) return
    let justLiked = false
    updateHubPrefs(prev => {
      const liked = { ...prev.liked }
      if (liked[key]) delete liked[key]
      else { liked[key] = 1; justLiked = true }
      return { ...prev, liked }
    })
    if (justLiked) {
      patch({ notice: bi('已本机点赞（点「讨论」可在 GitHub 提交公开赞与评论）', 'Liked locally (open Discuss to post public upvote/comment on GitHub)') })
    }
  }, [updateHubPrefs])

  const toggleHubFavorite = React.useCallback(key => {
    if (!key) return
    updateHubPrefs(prev => {
      const favorites = { ...prev.favorites }
      if (favorites[key]) delete favorites[key]
      else favorites[key] = 1
      return { ...prev, favorites }
    })
  }, [updateHubPrefs])

  const setHubSort = React.useCallback(nextSort => {
    updateHubPrefs(prev => ({ ...prev, hubSort: nextSort }))
  }, [updateHubPrefs])

  const refreshHub = React.useCallback(async (force = false) => {
    setHubState(prev => ({ ...prev, loading: true }))
    const res = await fetchCommunityHubIndex({ force })
    setHubState({ loading: false, source: res.source, data: res.data })
  }, [])

  React.useEffect(() => {
    void refreshHub(false)
  }, [refreshHub])

  const mergedPalettes = React.useMemo(() => {
    const byId = new Map()
    for (const p of colorPresets) {
      byId.set(p.id, { ...p, fromHub: false })
    }
    const hubThemes = (hubState.data && Array.isArray(hubState.data.themes)) ? hubState.data.themes : []
    for (const raw of hubThemes) {
      const p = hubThemeToPreset(raw)
      if (!p.id) continue
      if (byId.has(p.id)) {
        const existing = byId.get(p.id)
        byId.set(p.id, {
          ...existing,
          official: Boolean(existing.official || p.official),
          rawUrl: p.rawUrl || existing.rawUrl,
          path: p.path || existing.path,
          likes: p.likes || existing.likes || 0,
          comments: p.comments || existing.comments || 0,
          discussionUrl: p.discussionUrl || existing.discussionUrl || '',
          updatedAt: p.updatedAt || existing.updatedAt || 0,
        })
      } else {
        byId.set(p.id, p)
      }
    }
    return [...byId.values()]
  }, [hubState.data])

  const hubEntries = React.useMemo(() => {
    const d = hubState.data || buildSeedHubIndex(colorPresets)
    const list = []
    for (const p of mergedPalettes) {
      list.push({
        key: `theme:${p.id}`,
        kind: 'theme',
        id: p.id,
        official: Boolean(p.official),
        title: bi(p.zh, p.en),
        author: p.author || '@gluztm',
        desc: (p.diySeed && p.diySeed.moodNote) || '',
        searchBlob: `${p.id} ${p.zh} ${p.en} ${p.tagZh || ''} ${p.author || ''} ${(p.diySeed && p.diySeed.moodNote) || ''}`.toLowerCase(),
        preset: p,
        rawUrl: p.rawUrl || `${repoUrl}/blob/main/themes/${p.id}.json`,
        likes: Number(p.likes || 0),
        comments: Number(p.comments || 0),
        discussionUrl: p.discussionUrl || `${repoUrl}/discussions`,
        updatedAt: Number(p.updatedAt || 0),
      })
    }
    for (const w of d.wallpapers || []) {
      list.push({
        key: `wallpaper:${w.id}`,
        kind: 'wallpaper',
        id: w.id,
        official: Boolean(w.official),
        title: bi(w.name || w.id, w.nameEn || w.name || w.id),
        author: w.author || '@gluztm',
        desc: w.moodNote || bi('可叠加任意色板的轻盈背景壁纸', 'Backdrop wallpaper compatible with any palette'),
        searchBlob: `${w.id} ${w.name || ''} ${w.nameEn || ''} ${w.author || ''} ${w.moodNote || ''} wallpaper 壁纸`.toLowerCase(),
        wallpaper: w,
        rawUrl: w.rawUrl || `${repoUrl}/blob/main/wallpapers/${w.id}.json`,
        rawObj: w,
        likes: Number(w.likes || 0),
        comments: Number(w.comments || 0),
        discussionUrl: w.discussionUrl || `${repoUrl}/discussions`,
        updatedAt: Number(w.updatedAt || 0),
      })
    }
    for (const item of d.prompts || []) {
      list.push({
        key: `prompt:${item.id}`,
        kind: 'prompt',
        id: item.id,
        official: Boolean(item.official),
        title: bi(item.name || item.id, item.nameEn || item.name || item.id),
        author: item.author || '@gluztm',
        desc: item.description || bi('参谋长记忆整理与召回提示词覆盖包', 'External memory prompt overrides'),
        badge: Array.isArray(item.slots) && item.slots.length ? `${item.slots.length} ${bi('槽位', 'slots')}` : 'PROMPTS.json',
        searchBlob: `${item.id} ${item.name || ''} ${item.nameEn || ''} ${item.author || ''} ${item.description || ''}`.toLowerCase(),
        rawUrl: item.rawUrl || '',
        rawObj: item,
        likes: Number(item.likes || 0),
        comments: Number(item.comments || 0),
        discussionUrl: item.discussionUrl || `${repoUrl}/discussions`,
        updatedAt: Number(item.updatedAt || 0),
      })
    }
    for (const item of d.walls || []) {
      const pats = Array.isArray(item.patterns) ? item.patterns : []
      list.push({
        key: `wall:${item.id}`,
        kind: 'wall',
        id: item.id,
        official: Boolean(item.official),
        title: bi(item.title || item.name || item.id, item.nameEn || item.title || item.name || item.id),
        author: item.author || '@gluztm',
        desc: item.reason || (pats.length ? bi(`拦截规则：${pats.join('、')}`, `Blocks: ${pats.join(', ')}`) : bi('执行前物理拦截规则包', 'Pre-execute guard wall')),
        badge: item.ruleType || 'guard-wall',
        searchBlob: `${item.id} ${item.title || ''} ${item.name || ''} ${item.nameEn || ''} ${item.reason || ''} ${pats.join(' ')}`.toLowerCase(),
        rawUrl: item.rawUrl || '',
        rawObj: item,
        likes: Number(item.likes || 0),
        comments: Number(item.comments || 0),
        discussionUrl: item.discussionUrl || `${repoUrl}/discussions`,
        updatedAt: Number(item.updatedAt || 0),
      })
    }
    for (const item of d.plugins || []) {
      if (item && item.schema === 'stt-provider/v1') continue
      list.push({
        key: `plugin:${item.id}`,
        kind: 'plugin',
        id: item.id,
        official: Boolean(item.official),
        title: bi(item.name || item.id, item.nameEn || item.name || item.id),
        author: item.author || '@gluztm',
        desc: item.description || bi('卫星扩展插件', 'Satellite extension'),
        badge: item.schema === 'dsh-chief.provider/v1' ? bi('外接记忆', 'Memory') : (item.version ? `v${item.version}` : 'Satellite'),
        searchBlob: `${item.id} ${item.name || ''} ${item.nameEn || ''} ${item.author || ''} ${item.description || ''} ${item.npm || ''} ${item.schema || ''}`.toLowerCase(),
        rawUrl: item.rawUrl || '',
        rawObj: item,
        likes: Number(item.likes || 0),
        comments: Number(item.comments || 0),
        discussionUrl: item.discussionUrl || `${repoUrl}/discussions`,
        updatedAt: Number(item.updatedAt || 0),
      })
    }
    return list
  }, [hubState.data, mergedPalettes])

  const hubCounts = React.useMemo(() => {
    const counts = { all: hubEntries.length, favorites: 0, appearance: 0, theme: 0, wallpaper: 0, prompt: 0, wall: 0, plugin: 0 }
    for (const e of hubEntries) {
      if (counts[e.kind] !== undefined) counts[e.kind] += 1
      if (e.kind === 'theme' || e.kind === 'wallpaper') counts.appearance += 1
      if (hubPrefs.favorites[e.key]) counts.favorites += 1
    }
    return counts
  }, [hubEntries, hubPrefs.favorites])

  const filteredHubEntries = React.useMemo(() => {
    const q = hubQuery.trim().toLowerCase()
    const matched = hubEntries.filter(e => {
      if (hubCat === 'favorites') {
        if (!hubPrefs.favorites[e.key]) return false
      } else if (hubCat === 'appearance') {
        if (e.kind !== 'theme' && e.kind !== 'wallpaper') return false
      } else if (hubCat !== 'all' && e.kind !== hubCat) {
        return false
      }
      if (q && !e.searchBlob.includes(q)) return false
      return true
    })
    return cuiDiySortEntries(matched, hubSort, hubPrefs)
  }, [hubEntries, hubCat, hubQuery, hubSort, hubPrefs])

  const hubFilterItems = [
    { id: 'all', zh: '全部', en: 'All', count: hubCounts.all },
    { id: 'appearance', zh: '外观', en: 'Appearance', count: hubCounts.appearance },
    { id: 'prompt', zh: '提示词', en: 'Prompts', count: hubCounts.prompt },
    { id: 'wall', zh: '拦截墙', en: 'Walls', count: hubCounts.wall },
    { id: 'plugin', zh: '卫星插件', en: 'Satellites', count: hubCounts.plugin },
    ...(hubCounts.favorites > 0 || hubCat === 'favorites'
      ? [{ id: 'favorites', zh: '收藏', en: 'Saved', count: hubCounts.favorites }]
      : []),
  ]

  return {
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
  }
}
