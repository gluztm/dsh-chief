/**
 * src/client/v3/diy-workshop.js — 「DIY 工坊」可视化总入口 (`CuiDiyWorkshopHub`)
 *
 * 独立于 v2.6.0 E7 扩展总线核心字节预算之外，收口管理 `dsh-chief` 本体全部可 DIY 能力：
 *   1. 在线社区与能力货架 (`hub`)：直连 `gluztm/dsh-chief-hub/registry/index.json`（5 分钟本地缓存 + 官方种子兜底），
 *      汇聚官方护眼绿色板、提示词覆盖包、安全拦截墙规则包、开放语音 STT 引擎模板及伴侣插件，并直达 4 大本地 DIY 工作台；
 *   2. 主题色板库 (`palettes`)：官方护眼柔绿 + 社区高颜值配色筛选与 5 套基础布局联动；
 *   3. 自定义皮肤 DIY (`skin-diy`)：内嵌 `ThemeDiyWorkshop`（导图提色、壁纸叠层、AI 调色、4 槽精细调色）；
 *   4. 插件接入与社区投稿 (`plugins`)：`dsh-chief.extension/v1` 伴侣总闸、开放 STT/记忆入口、自主导出/一键上传社区仓。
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

export const CUI_DIY_COMMUNITY_REPO_URL = 'https://github.com/gluztm/dsh-chief-hub'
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

export const CUI_DIY_WALLPAPER_SEEDS = []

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

function buildSeedHubIndex() {
  return {
    version: 2,
    repo: 'gluztm/dsh-chief-hub',
    themes: CUI_DIY_COLOR_PRESETS.map(p => ({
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

function readCachedHubIndex() {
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

function writeCachedHubIndex(data) {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(CUI_HUB_CACHE_KEY, JSON.stringify({ fetchedAt: Date.now(), data }))
  } catch {}
}

function normalizeHubPrefs(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {}
  return {
    liked: obj.liked && typeof obj.liked === 'object' && !Array.isArray(obj.liked) ? { ...obj.liked } : {},
    favorites: obj.favorites && typeof obj.favorites === 'object' && !Array.isArray(obj.favorites) ? { ...obj.favorites } : {},
    hubSort: CUI_DIY_SORT_OPTIONS.some(o => o.id === obj.hubSort) ? obj.hubSort : 'recommended',
  }
}

function readHubPrefs() {
  try {
    if (typeof localStorage === 'undefined') return normalizeHubPrefs(null)
    const raw = localStorage.getItem(CUI_HUB_PREFS_KEY)
    if (!raw) return normalizeHubPrefs(null)
    return normalizeHubPrefs(JSON.parse(raw))
  } catch {
    return normalizeHubPrefs(null)
  }
}

function writeHubPrefs(prefs) {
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

function normalizeHubIndexData(raw) {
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

async function fetchCommunityHubIndex({ force = false } = {}) {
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

function cuiOpenExternalUrl(url) {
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

async function copyTextSafe(text) {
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

function hubThemeToPreset(item) {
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
    },
    rawUrl: String((item && item.rawUrl) || ''),
    path: String((item && item.path) || ''),
    likes: Number((item && item.likes) || 0),
    comments: Number((item && item.comments) || 0),
    discussionUrl: String((item && item.discussionUrl) || ''),
    updatedAt: Number((item && item.updatedAt) || 0),
  }
}

function cuiDiyIsPresetActive(preset, view) {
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

function cuiDiyBuildSkinBundle(view, draftSkin = null) {
  if (draftSkin && typeof draftSkin === 'object' && draftSkin.accentHex) {
    return {
      schema: 'custom-skin-v1',
      name: draftSkin.name || '我的自定义主题',
      accentHex: draftSkin.accentHex || '#4ea874',
      secondaryHex: draftSkin.secondaryHex || '#6ec492',
      warmHex: draftSkin.warmHex || '#d9b85f',
      bgTintHex: draftSkin.bgTintHex || '#0f1b14',
      ambientGlow: Boolean(draftSkin.ambientGlow),
      radius: draftSkin.radius || 'round',
      serifTitle: Boolean(draftSkin.serifTitle),
      moodNote: draftSkin.moodNote || '',
    }
  }
  const cur = (view && view.customSkin) || {}
  const fallback = CUI_DIY_COLOR_PRESETS[0].diySeed
  return {
    schema: 'custom-skin-v1',
    name: cur.name || fallback.name,
    accentHex: cur.accentHex || fallback.accentHex,
    secondaryHex: cur.secondaryHex || fallback.secondaryHex,
    warmHex: cur.warmHex || fallback.warmHex,
    bgTintHex: cur.bgTintHex || fallback.bgTintHex,
    ambientGlow: typeof cur.ambientGlow === 'boolean' ? cur.ambientGlow : fallback.ambientGlow,
    radius: cur.radius || fallback.radius,
    serifTitle: Boolean(cur.serifTitle),
    moodNote: cur.moodNote || fallback.moodNote,
  }
}

function cuiDiyIsWallpaperActive(wp, view) {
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

function cuiDiyBuildWallpaperBundle(view, draftSkin = null) {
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

function cuiDiyBuildCategoryTemplate(catId, view, draftSkin = null) {
  if (catId === 'theme') return cuiDiyBuildSkinBundle(view, draftSkin)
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

function cuiDiyTriggerJsonDownload(filename, dataObj) {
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

function cuiDiyRenderWallpaperPreview(wp) {
  const isVideo = wp.mediaType === 'video' || /\.(?:mp4|webm|mov)(?:$|\?)/i.test(String(wp.bgImageUrl || ''))
  if (isVideo && wp.bgImageUrl) {
    return h(
      'div',
      { className: 'cui-diy-wp-preview', 'aria-hidden': 'true' },
      h('video', {
        src: wp.bgImageUrl,
        autoPlay: true,
        loop: true,
        muted: true,
        playsInline: true,
        style: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none' },
      }),
      h('div', { className: 'cui-diy-wp-preview-scrim', style: { position: 'relative', zIndex: 1 } },
        h('span', { className: 'cui-diy-wp-preview-bar' }),
        h('span', { className: 'cui-diy-wp-preview-bar is-short' })),
    )
  }
  const bgStyle = wp.bgImageUrl
    ? { backgroundImage: `url("${wp.bgImageUrl}")`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : { background: 'var(--cui-panel-2, #141925)' }
  return h(
    'div',
    {
      className: 'cui-diy-wp-preview',
      style: bgStyle,
      'aria-hidden': 'true',
    },
    h('div', { className: 'cui-diy-wp-preview-scrim' },
      h('span', { className: 'cui-diy-wp-preview-bar' }),
      h('span', { className: 'cui-diy-wp-preview-bar is-short' })),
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
  const [hubState, setHubState] = React.useState(() => ({
    loading: false,
    source: 'seed',
    data: buildSeedHubIndex(),
  }))
  const [hubCat, setHubCat] = React.useState('all')
  const [hubQuery, setHubQuery] = React.useState('')
  const [copyingHubKey, setCopyingHubKey] = React.useState('')
  const [copiedHubKey, setCopiedHubKey] = React.useState('')
  const [applyingHubKey, setApplyingHubKey] = React.useState('')
  const [hubPrefs, setHubPrefs] = React.useState(() => readHubPrefs())
  const jsonFileInputRef = React.useRef(null)
  const liveSkinDraftRef = React.useRef(null)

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
      if (liked[key]) {
        delete liked[key]
      } else {
        liked[key] = 1
        justLiked = true
      }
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

  const refreshHub = React.useCallback(async (force = false) => {
    setHubState(prev => ({ ...prev, loading: true }))
    const res = await fetchCommunityHubIndex({ force })
    setHubState({ loading: false, source: res.source, data: res.data })
  }, [])

  React.useEffect(() => {
    void refreshHub(false)
  }, [refreshHub])

  // Merge official eye-care preset + online community themes (deduped by id)
  const mergedPalettes = React.useMemo(() => {
    const byId = new Map()
    for (const p of CUI_DIY_COLOR_PRESETS) {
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
    const d = hubState.data || buildSeedHubIndex()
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
        rawUrl: p.rawUrl || `${CUI_DIY_COMMUNITY_REPO_URL}/blob/main/themes/${p.id}.json`,
        likes: Number(p.likes || 0),
        comments: Number(p.comments || 0),
        discussionUrl: p.discussionUrl || `${CUI_DIY_COMMUNITY_REPO_URL}/discussions`,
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
        rawUrl: w.rawUrl || `${CUI_DIY_COMMUNITY_REPO_URL}/blob/main/wallpapers/${w.id}.json`,
        rawObj: w,
        likes: Number(w.likes || 0),
        comments: Number(w.comments || 0),
        discussionUrl: w.discussionUrl || `${CUI_DIY_COMMUNITY_REPO_URL}/discussions`,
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
        discussionUrl: item.discussionUrl || `${CUI_DIY_COMMUNITY_REPO_URL}/discussions`,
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
        discussionUrl: item.discussionUrl || `${CUI_DIY_COMMUNITY_REPO_URL}/discussions`,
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
        discussionUrl: item.discussionUrl || `${CUI_DIY_COMMUNITY_REPO_URL}/discussions`,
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
                                          themeOpen: false,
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

    // Sub-tab 2: Unified Local DIY Studio (3 focused creative sub-pages: Skin & BG | Prompts | Guard Walls)
    subTab === 'skin-diy'
      ? h(
          'div',
          { className: 'cui-diy-section-stack', 'data-cui-diy-pane': 'skin-diy' },
          h(
            'div',
            { className: 'cui-diy-studio-rail', role: 'tablist', 'data-cui-diy-studio-rail': '1' },
            [
              { id: 'skin', icon: 'palette', zh: '皮肤壁纸', en: 'Skin & BG' },
              { id: 'prompts', icon: 'fileText', zh: '提示词', en: 'Prompts' },
              { id: 'walls', icon: 'shield', zh: '拦截墙', en: 'Walls' },
            ].map(item =>
              h('button', {
                key: item.id,
                type: 'button',
                role: 'tab',
                className: 'cui-diy-studio-chip',
                'data-cui-diy-local-tab': item.id,
                'data-active': localDiyTab === item.id ? '1' : '0',
                'aria-selected': localDiyTab === item.id ? 'true' : 'false',
                onClick: () => setLocalDiyTab(item.id),
              },
              h(Icon, { name: item.icon, size: 11.5 }),
              h('span', null, bi(item.zh, item.en)))),
          ),

          // Local DIY Sub-page 1: Skin & Wallpaper
          localDiyTab === 'skin'
            ? h(
                React.Fragment,
                null,
                h(
                  'div',
                  { className: 'cui-diy-arch-bar', 'data-cui-diy-arch-bar': '1' },
                  h('div', { className: 'cui-diy-arch-head' },
                    h('span', { style: { fontSize: 11.5, fontWeight: 600, color: 'var(--cui-text, var(--dnb-text))' } },
                      bi('基础布局', 'Base Layout')),
                    hasToneOverlay
                      ? h('button', {
                          type: 'button',
                          className: 'dnb-mini-btn',
                          'data-cui-diy-restore-base': '1',
                          'data-cui-tip': bi('清除叠加色板与壁纸，恢复当前基础主题原色', 'Clear palette & wallpaper overlay'),
                          onClick: () => {
                            cuiDiyClearPreApplySnapshots()
                            cuiSaveTheme(v3Theme)
                            saveCustomSkin(null, { nextUiSkin: cuiSkinFromTheme(v3Theme) })
                            patch({ notice: bi('已还原基础主题原色', 'Restored base colors') })
                          },
                        }, bi('还原原色', 'Reset'))
                      : null),
                  h(
                    'div',
                    { className: 'cui-diy-arch-pills' },
                    CUI_THEME_ORDER.map(tid => {
                      const spec = CUI_THEMES[tid]
                      if (!spec) return null
                      return h('button', {
                        key: tid,
                        type: 'button',
                        className: 'cui-diy-arch-pill',
                        'data-active': v3Theme === tid ? '1' : '0',
                        onClick: () => { if (onSelectV3Theme) onSelectV3Theme(tid) },
                      }, bi(spec.shortZh, spec.shortEn))
                    }),
                  ),
                ),
                h(ThemeDiyWorkshop, {
                  view,
                  embedded: true,
                  active: subTab === 'skin-diy' && localDiyTab === 'skin',
                  externalSeed: seedState,
                  onDraftChange: nextDraft => { liveSkinDraftRef.current = nextDraft },
                  onRequestClose: () => setSubTab('hub'),
                  onCommitted: () => {},
                }),
              )
            : null,

          // Local DIY Sub-page 2: Memory Prompts DIY (PROMPTS.json)
          localDiyTab === 'prompts'
            ? (() => {
                const activePromptObj = diyPrompts.find(p => p.key === diyPromptKey) || diyPrompts[0] || null
                return h(
                  'div',
                  { className: 'cui-diy-community-card', 'data-cui-diy-local-pane': 'prompts' },
                  h('div', { className: 'cui-diy-comm-head' },
                    h('span', { className: 'cui-diy-comm-title' }, bi('参谋提示词 DIY（PROMPTS.json）', 'Memory Prompts DIY')),
                    h('div', { style: { display: 'flex', gap: 5 } },
                      h('button', {
                        type: 'button',
                        className: 'dnb-mini-btn',
                        onClick: () => void loadDiyPrompts(),
                      }, bi('刷新', 'Refresh')),
                      h('button', {
                        type: 'button',
                        className: 'dnb-mini-btn',
                        onClick: () => { setSubTab('hub'); setSubmitCat('prompt'); setSubmitOpen(true) },
                      }, bi('去投稿', 'Submit')))),
                  diyPromptLoading
                    ? h('div', { style: { fontSize: 11.5, color: 'var(--cui-muted)', padding: '8px 0' } }, bi('正在读取提示词槽位…', 'Loading prompt slots…'))
                    : diyPrompts.length === 0
                      ? h('div', { style: { fontSize: 11.5, color: 'var(--cui-muted)', padding: '8px 0' } }, bi('暂无可编辑提示词槽位', 'No prompt slots available'))
                      : h(
                          React.Fragment,
                          null,
                          h('div', { style: { display: 'flex', gap: 5, flexWrap: 'wrap' } },
                            diyPrompts.map(p =>
                              h('button', {
                                key: p.key,
                                type: 'button',
                                className: 'cui-diy-arch-pill',
                                'data-active': activePromptObj && activePromptObj.key === p.key ? '1' : '0',
                                onClick: () => {
                                  setDiyPromptKey(p.key)
                                  setDiyPromptDraft(String(p.content || p.defaultContent || ''))
                                },
                              }, `${p.title || p.key}${p.isCustom ? ' · 自定义' : ''}`))),
                          activePromptObj && activePromptObj.description
                            ? h('div', { style: { fontSize: 11, color: 'var(--cui-muted)', lineHeight: 1.45 } }, activePromptObj.description)
                            : null,
                          h('textarea', {
                            className: 'dnb-input',
                            rows: 8,
                            value: diyPromptDraft,
                            style: { width: '100%', fontSize: 11.5, lineHeight: 1.5, padding: '8px 10px', resize: 'vertical', fontFamily: 'var(--cui-font-mono, monospace)' },
                            onChange: e => setDiyPromptDraft(e.target.value),
                          }),
                          h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' } },
                            h('button', {
                              type: 'button',
                              className: 'dnb-mini-btn',
                              disabled: diyPromptBusy || !activePromptObj,
                              onClick: async () => {
                                if (!activePromptObj) return
                                setDiyPromptBusy(true)
                                try {
                                  await resetMemoryPromptApi(activePromptObj.key)
                                  await loadDiyPrompts()
                                  patch({ notice: bi(`已恢复「${activePromptObj.title || activePromptObj.key}」默认提示词`, 'Restored default prompt') })
                                } finally { setDiyPromptBusy(false) }
                              },
                            }, bi('恢复默认', 'Reset Default')),
                            h('button', {
                              type: 'button',
                              className: 'cui-btn',
                              'data-tone': 'primary',
                              disabled: diyPromptBusy || !activePromptObj || !diyPromptDraft.trim(),
                              onClick: async () => {
                                if (!activePromptObj) return
                                setDiyPromptBusy(true)
                                try {
                                  const r = await saveMemoryPromptApi(activePromptObj.key, diyPromptDraft)
                                  if (r && r.ok !== false) {
                                    await loadDiyPrompts()
                                    patch({ notice: bi(`已保存提示词「${activePromptObj.title || activePromptObj.key}」`, 'Saved prompt') })
                                  }
                                } finally { setDiyPromptBusy(false) }
                              },
                            }, diyPromptBusy ? bi('保存中…', 'Saving…') : bi('保存提示词', 'Save Prompt'))),
                        ),
                )
              })()
            : null,

          // Local DIY Sub-page 3: Guard Walls DIY (unified preset-card style with 3-state Global / Workspace / Paused)
          localDiyTab === 'walls'
            ? (() => {
                const wallsList = installedWalls.filter(w => !isWallPack(w))
                const activeWallsCount = wallsList.filter(w => w && (w.activeNow ?? (w.scope !== 'paused'))).length
                return h(
                  'div',
                  { className: 'cui-diy-section-stack', 'data-cui-diy-local-pane': 'walls' },
                  h(InstalledWallPacks, { packs: installedPacks, busy: view?.busy }),
                  h(
                    'div',
                    { className: 'cui-diy-community-card' },
                    h('div', { className: 'cui-diy-comm-head' },
                      h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
                        h('span', { className: 'cui-diy-comm-title' }, bi('自定义拦截规则', 'Custom Guard Walls')),
                        h('span', { className: 'cui-ext-pill', 'data-tone': activeWallsCount > 0 ? 'ok' : undefined },
                          bi(`${activeWallsCount}/${wallsList.length} 生效`, `${activeWallsCount}/${wallsList.length} Active`))),
                      h('div', { style: { display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' } },
                        wallsList.length > 0
                          ? h('button', {
                              type: 'button',
                              className: 'dnb-mini-btn',
                              onClick: () => void setAllGuardWallsScopeApi(activeWallsCount > 0 ? 'paused' : 'global', wallsList.map(w => w.id)),
                            }, activeWallsCount > 0 ? bi('全部暂停', 'Pause All') : bi('全部启用', 'Enable All'))
                          : null,
                        h('button', {
                          type: 'button',
                          className: diyWallFormOpen ? 'dnb-mini-btn' : 'cui-btn',
                          'data-tone': diyWallFormOpen ? undefined : 'primary',
                          style: { height: 24, padding: '0 8px', fontSize: 11 },
                          onClick: () => setDiyWallFormOpen(v => !v),
                        }, diyWallFormOpen ? bi('收起', 'Close') : bi('+ 加规则', '+ Add Rule')),
                        h('button', {
                          type: 'button',
                          className: 'dnb-mini-btn',
                          onClick: () => { setSubTab('hub'); setSubmitCat('wall'); setSubmitOpen(true) },
                        }, bi('去投稿', 'Submit')))),
                    diyWallFormOpen
                      ? h('div', {
                          style: {
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 6,
                            padding: '8px 9px',
                            borderRadius: 9,
                            border: '1px dashed var(--cui-border-strong, rgba(148, 163, 184, 0.35))',
                            background: 'var(--cui-panel-2, rgba(127, 127, 127, 0.04))',
                          },
                        },
                        h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
                          h('input', {
                            type: 'text',
                            className: 'dnb-input',
                            style: { flex: '1 1 150px', height: 28, fontSize: 11.5 },
                            placeholder: bi('规则名称（如：防强推主干）', 'Rule title'),
                            value: diyWallTitle,
                            onChange: e => setDiyWallTitle(e.target.value),
                          }),
                          h('select', {
                            className: 'cui-diy-sort-select',
                            value: diyWallType,
                            onChange: e => setDiyWallType(e.target.value),
                          },
                          h('option', { value: 'forbid_cmd' }, bi('禁跑命令', 'Forbid Cmd')),
                          h('option', { value: 'forbid_path' }, bi('禁读路径', 'Forbid Path')),
                          h('option', { value: 'forbid_tool' }, bi('禁调工具', 'Forbid Tool'))),
                          h('select', {
                            className: 'cui-diy-sort-select',
                            value: diyWallScope,
                            onChange: e => setDiyWallScope(e.target.value),
                          },
                          h('option', { value: 'global' }, bi('全局', 'Global')),
                          h('option', { value: 'workspace' }, bi('仅本工程', 'Project')),
                          h('option', { value: 'paused' }, bi('先暂停', 'Paused')))),
                        h('textarea', {
                          className: 'dnb-input',
                          rows: 2,
                          style: { width: '100%', fontSize: 11.5, padding: '6px 8px', resize: 'vertical' },
                          placeholder: bi('匹配关键词（每行一个或用逗号分隔，例如：git push --force, npm publish）', 'Patterns (one per line or comma-separated)'),
                          value: diyWallPatterns,
                          onChange: e => setDiyWallPatterns(e.target.value),
                        }),
                        h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: 6 } },
                          h('button', {
                            type: 'button',
                            className: 'cui-btn',
                            'data-tone': 'primary',
                            disabled: diyWallBusy || !diyWallTitle.trim() || !diyWallPatterns.trim(),
                            onClick: async () => {
                              const pats = diyWallPatterns.split(/[\n,，]+/).map(s => s.trim()).filter(Boolean).slice(0, 20)
                              if (pats.length === 0) return
                              setDiyWallBusy(true)
                              try {
                                const r = await saveGuardWallApi({
                                  title: diyWallTitle.trim(),
                                  ruleType: diyWallType === 'forbid_tool' ? 'deny_tool' : diyWallType,
                                  patterns: pats,
                                  scope: diyWallScope,
                                  reason: 'DIY 工坊自定义规则',
                                })
                                if (r && r.ok !== false) {
                                  setDiyWallTitle('')
                                  setDiyWallPatterns('')
                                  setDiyWallFormOpen(false)
                                }
                              } finally { setDiyWallBusy(false) }
                            },
                          }, diyWallBusy ? bi('保存中…', 'Saving…') : bi('保存规则', 'Save Rule'))))
                      : null,
                    wallsList.length === 0
                      ? null
                      : h('div', { className: 'cui-wall-grid' },
                          wallsList.map(w => h(WallTile, {
                            key: w.id, wall: w, busy: view?.busy, confirm: deleteWallId === w.id,
                            onRemove: () => {
                              if (deleteWallId !== w.id) return setDeleteWallId(w.id)
                              setDeleteWallId('')
                              void removeGuardWallApi(w.id)
                            },
                          }))),
                  ),
                )
              })()
            : null,
        )
      : null,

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
