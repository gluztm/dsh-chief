/**
 * src/client/v3/themes.js — V3 四套独立视觉架构主题令牌引擎 + 长文本智能拆行器
 *
 * 【四大独立前端组件架构（原生四字名，非单套壳子换色）】
 *   1. 'slate'    — 原生简约：机械停靠左轨 + 硬件仪表顶栏 + 三阶压痕卡片
 *   2. 'linen' — 温润纸感：顶部书页双层导航 + 零外框细丝编辑流 + 陶土引文抽屉
 *   3. 'glass'      — 晨雾琉璃：悬浮云母三岛 + 立方体色块与代码预览 + 终端舱详栏
 *   4. 'prism'     — 星夜幻想：52px 禅意晶石轨 + 零缝蚀刻便当盒 + 四色折光底栏
 */

export const CUI_DEFAULT_THEME = 'slate'
export const CUI_THEME_STORAGE_KEY = 'dsh-chief:v3-theme'

export const CUI_ROUNDED_SANS = '"MiSans", "PingFang SC", "HarmonyOS Sans SC", "Noto Sans SC", "Segoe UI Variable Text", "Hiragino Sans GB", "Microsoft YaHei UI", sans-serif'
export const CUI_EDITORIAL_SERIF = '"Anthropic Serif Web Text", "Anthropic Serif", "Copernicus", Georgia, "Times New Roman", "Noto Serif SC", "Noto Serif CJK SC", "Source Han Serif SC", "Songti SC", "STSong", serif'
export const CUI_EDITORIAL_SANS = '"Anthropic Sans Web Text", "Anthropic Sans", "Noto Sans SC", "Noto Sans CJK SC", "PingFang SC", system-ui, "Segoe UI Variable Text", sans-serif'
export const CUI_GEOMETRIC_SANS = '"Inter", "Segoe UI Variable Text", "SF Pro Text", "PingFang SC", "Noto Sans SC", "Microsoft YaHei UI", sans-serif'
export const CUI_OPTICAL_SANS = '"Google Sans", "Google Sans Text", "Inter", "Segoe UI Variable Text", "HarmonyOS Sans SC", "PingFang SC", "Noto Sans SC", sans-serif'
export const CUI_MONO_STACK = '"Anthropic Mono Variable", "Anthropic Mono", "Cascadia Code", "JetBrains Mono", "Noto Sans Mono CJK SC", "SFMono-Regular", Consolas, "Liberation Mono", monospace'

export const CUI_THEME_ORDER = ['slate', 'linen', 'glass', 'prism']

export const CUI_THEMES = {
  'slate': {
    id: 'slate',
    skinKey: 'classic',
    brandKey: 'deepseek',
    nameZh: '原生简约',
    nameEn: 'Classic Clean',
    shortZh: '原生简约',
    shortEn: 'Classic',
    badgeZh: '',
    badgeEn: '',
    cubeAccent: '#2F7CF6',
    seeds: ['#2F7CF6', '#12161F', '#ECF1F8', '#3BC868', '#F25C54'],
    nickHintZh: '鲸鱼娘、小鲸鱼、D老师',
    nickHintEn: 'DeepSeek, Whale',
    taglineZh: '机械压痕景深，多语义状态灯与圆润字体',
    taglineEn: 'Recessed slate craft with semantic LEDs & rounded sans',
    fontSans: CUI_ROUNDED_SANS,
    fontTitle: CUI_ROUNDED_SANS,
    fontMono: CUI_MONO_STACK,
    radius: '8px',
    cardRadius: '7px',
    btnRadius: '6px',
    preview: {
      rail: '#0D1017',
      bg: '#12161F',
      card: '#171C26',
      border: '#252E3F',
      accent: '#2F7CF6',
      dot2: '#3BC868',
      dot3: '#F25C54',
      sample: 'Mi',
      fontKind: 'sans',
    },
    dark: {
      rail: '#0D1017',
      panel: '#12161F',
      card: '#171C26',
      cardHover: '#1D2432',
      well: '#0B0E14',
      wellShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.55)',
      bevel: 'inset 0 1px 0 rgba(190, 218, 255, 0.06)',
      border: '#252E3F',
      borderStrong: '#34415A',
      text: '#ECF1F8',
      muted: '#94A3B8',
      faint: '#64748B',
      accent: '#2F7CF6',
      accentHi: '#458EFF',
      accentSoft: 'rgba(47, 124, 246, 0.16)',
      accentBorder: 'rgba(69, 142, 255, 0.45)',
      cyan: '#4BB8F0',
      cyanSoft: 'rgba(75, 184, 240, 0.14)',
      green: '#3BC868',
      greenSoft: 'rgba(59, 200, 104, 0.15)',
      red: '#F25C54',
      redSoft: 'rgba(242, 92, 84, 0.15)',
      amber: '#E8B349',
      amberSoft: 'rgba(232, 179, 73, 0.15)',
      magenta: '#D977C4',
      magentaSoft: 'rgba(217, 119, 196, 0.15)',
      shadow: '0 20px 48px rgba(0, 0, 0, 0.60)',
    },
    light: {
      rail: '#D9E6FA',
      panel: '#E6EFFC',
      card: '#F0F6FE',
      cardHover: '#E4EFFD',
      well: '#DCE8FA',
      wellShadow: 'inset 0 1px 2px rgba(18, 30, 51, 0.08)',
      bevel: 'inset 0 1px 0 rgba(240, 246, 254, 0.90)',
      border: '#C2D5F0',
      borderStrong: '#9EBAE4',
      text: '#121E33',
      muted: '#445978',
      faint: '#6B80A0',
      accent: '#1E63E6',
      accentHi: '#357AF5',
      accentSoft: 'rgba(30, 99, 230, 0.12)',
      accentBorder: 'rgba(30, 99, 230, 0.38)',
      cyan: '#0377B5',
      cyanSoft: 'rgba(3, 119, 181, 0.11)',
      green: '#158D44',
      greenSoft: 'rgba(21, 141, 68, 0.12)',
      red: '#CE2A2A',
      redSoft: 'rgba(206, 42, 42, 0.11)',
      amber: '#A86B0D',
      amberSoft: 'rgba(168, 107, 13, 0.12)',
      magenta: '#9E378A',
      magentaSoft: 'rgba(158, 55, 138, 0.11)',
      shadow: '0 14px 36px rgba(18, 30, 51, 0.12)',
    },
  },

  'linen': {
    id: 'linen',
    skinKey: 'editorial',
    brandKey: 'claude',
    nameZh: '温润纸感',
    nameEn: 'Warm Paper',
    shortZh: '温润纸感',
    shortEn: 'Paper',
    badgeZh: '',
    badgeEn: '',
    cubeAccent: '#D97757',
    seeds: ['#D97757', '#262624', '#FAF9F5', '#E6987D', '#D4B06D'],
    nickHintZh: '小克、克老师、大小姐、Clawd',
    nickHintEn: 'Claude, Clawd',
    taglineZh: '顶部书页导航，零外框编辑流与陶土引文抽屉',
    taglineEn: 'Top editorial nav, borderless hairline stream & serif drawer',
    fontSans: CUI_EDITORIAL_SANS,
    fontTitle: CUI_EDITORIAL_SERIF,
    fontMono: CUI_MONO_STACK,
    radius: '16px',
    cardRadius: '12px',
    btnRadius: '999px',
    preview: {
      rail: '#1F1E1D',
      bg: '#262624',
      card: '#2C2C2A',
      border: 'rgba(222, 220, 209, 0.16)',
      accent: '#D97757',
      dot2: '#8CA87E',
      dot3: '#D4B06D',
      sample: '宋',
      fontKind: 'serif',
    },
    dark: {
      rail: '#1F1E1D',
      panel: '#262624',
      card: '#2C2C2A',
      cardHover: '#30302E',
      well: '#1F1E1D',
      wellShadow: 'none',
      bevel: 'none',
      border: 'rgba(222, 220, 209, 0.15)',
      borderStrong: 'rgba(222, 220, 209, 0.28)',
      text: '#FAF9F5',
      muted: '#C2C0B6',
      faint: '#9A9C92',
      accent: '#D97757',
      accentHi: '#E6987D',
      accentSoft: 'rgba(217, 119, 87, 0.16)',
      accentBorder: 'rgba(217, 119, 87, 0.45)',
      cyan: '#D4B06D',
      cyanSoft: 'rgba(212, 176, 109, 0.15)',
      green: '#8CA87E',
      greenSoft: 'rgba(140, 168, 126, 0.15)',
      red: '#F4A9A9',
      redSoft: 'rgba(244, 169, 169, 0.14)',
      amber: '#D4B06D',
      amberSoft: 'rgba(212, 176, 109, 0.15)',
      magenta: '#E6987D',
      magentaSoft: 'rgba(230, 152, 125, 0.15)',
      shadow: '0 18px 42px rgba(15, 14, 12, 0.56)',
    },
    light: {
      rail: '#EADCD0',
      panel: '#F3E7DC',
      card: '#FAF1E8',
      cardHover: '#EFE0D3',
      well: '#EBD9CA',
      wellShadow: 'none',
      bevel: 'none',
      border: 'rgba(128, 70, 44, 0.17)',
      borderStrong: 'rgba(128, 70, 44, 0.30)',
      text: '#211814',
      muted: '#523E34',
      faint: '#82695C',
      accent: '#C96340',
      accentHi: '#AA4B2B',
      accentSoft: 'rgba(201, 99, 64, 0.13)',
      accentBorder: 'rgba(201, 99, 64, 0.42)',
      cyan: '#AA4B2B',
      cyanSoft: 'rgba(170, 75, 43, 0.11)',
      green: '#49754B',
      greenSoft: 'rgba(73, 117, 75, 0.12)',
      red: '#9A2B2B',
      redSoft: 'rgba(154, 43, 43, 0.11)',
      amber: '#A8661D',
      amberSoft: 'rgba(168, 102, 29, 0.12)',
      magenta: '#98505E',
      magentaSoft: 'rgba(152, 80, 94, 0.11)',
      shadow: '0 12px 32px rgba(72, 42, 26, 0.11)',
    },
  },

  'glass': {
    id: 'glass',
    skinKey: 'botanical',
    brandKey: 'gpt',
    nameZh: '晨雾琉璃',
    nameEn: 'Frosted Mist',
    shortZh: '晨雾琉璃',
    shortEn: 'Mist',
    badgeZh: '',
    badgeEn: '',
    cubeAccent: '#339CFF',
    seeds: ['#339CFF', '#09090B', '#FAFAFA', '#40C977', '#27272A'],
    nickHintZh: '小G、白龙娘、恰特、Codex',
    nickHintEn: 'GPT, Codex',
    taglineZh: '悬浮云母三岛，立方体色块与高反差纯色动作',
    taglineEn: 'Floating Mica islands, theme cubes & monochrome actions',
    fontSans: CUI_GEOMETRIC_SANS,
    fontTitle: CUI_GEOMETRIC_SANS,
    fontMono: CUI_MONO_STACK,
    radius: '16px',
    cardRadius: '12px',
    btnRadius: '8px',
    preview: {
      rail: '#121215',
      bg: '#09090B',
      card: '#18181B',
      border: 'rgba(255, 255, 255, 0.12)',
      accent: '#339CFF',
      dot2: '#FAFAFA',
      dot3: '#40C977',
      sample: 'Cx',
      fontKind: 'mono',
    },
    dark: {
      rail: '#121215',
      panel: '#09090B',
      card: '#18181B',
      cardHover: '#27272A',
      well: '#121215',
      wellShadow: 'none',
      bevel: 'inset 0 1px 0 rgba(255, 255, 255, 0.08)',
      border: 'rgba(255, 255, 255, 0.06)',
      borderStrong: 'rgba(255, 255, 255, 0.14)',
      text: '#FAFAFA',
      muted: '#A1A1AA',
      faint: '#71717A',
      accent: '#339CFF',
      accentHi: '#5BB0FF',
      accentSoft: 'rgba(51, 156, 255, 0.14)',
      accentBorder: 'rgba(51, 156, 255, 0.48)',
      cyan: '#339CFF',
      cyanSoft: 'rgba(51, 156, 255, 0.14)',
      green: '#40C977',
      greenSoft: 'rgba(64, 201, 119, 0.12)',
      red: '#EF4444',
      redSoft: 'rgba(239, 68, 68, 0.12)',
      amber: '#F59E0B',
      amberSoft: 'rgba(245, 158, 11, 0.14)',
      magenta: '#C084FC',
      magentaSoft: 'rgba(192, 132, 252, 0.14)',
      shadow: '0 10px 32px rgba(2, 6, 14, 0.52)',
    },
    light: {
      rail: '#D7EAE0',
      panel: '#E4F2EA',
      card: '#EEF8F2',
      cardHover: '#E1F1E8',
      well: '#D9ECE2',
      wellShadow: 'none',
      bevel: 'inset 0 1px 0 rgba(244, 252, 247, 0.72)',
      border: 'rgba(18, 76, 52, 0.13)',
      borderStrong: 'rgba(18, 76, 52, 0.22)',
      text: '#10241C',
      muted: '#3B5C4E',
      faint: '#608273',
      accent: '#0E8A5E',
      accentHi: '#12A370',
      accentSoft: 'rgba(14, 138, 94, 0.11)',
      accentBorder: 'rgba(14, 138, 94, 0.42)',
      cyan: '#0E8A5E',
      cyanSoft: 'rgba(14, 138, 94, 0.11)',
      green: '#158450',
      greenSoft: 'rgba(21, 132, 80, 0.11)',
      red: '#D13B3B',
      redSoft: 'rgba(209, 59, 59, 0.10)',
      amber: '#C47A10',
      amberSoft: 'rgba(196, 122, 16, 0.12)',
      magenta: '#7D41BA',
      magentaSoft: 'rgba(125, 65, 186, 0.11)',
      shadow: '0 10px 32px rgba(16, 48, 34, 0.10)',
    },
  },

  'prism': {
    id: 'prism',
    skinKey: 'starlight',
    brandKey: 'gemini',
    nameZh: '星夜幻想',
    nameEn: 'Starlight',
    shortZh: '星夜幻想',
    shortEn: 'Starlight',
    badgeZh: '',
    badgeEn: '',
    cubeAccent: '#9B72CB',
    seeds: ['#4C8DF6', '#9B72CB', '#D96570', '#F2B84B', '#0E0E11'],
    nickHintZh: '哈基米、芥末泥、双子星、谷歌娘',
    nickHintEn: 'Gemini, Hakimi',
    taglineZh: '零缝蚀刻便当盒，禅意晶石轨与四色光谱折光',
    taglineEn: 'Zero-gap etched bento, zen glide rail & 4-stop prism rim',
    fontSans: CUI_OPTICAL_SANS,
    fontTitle: CUI_OPTICAL_SANS,
    fontMono: CUI_MONO_STACK,
    radius: '8px',
    cardRadius: '6px',
    btnRadius: '4px',
    preview: {
      rail: '#09090B',
      bg: '#0E0E11',
      card: '#151519',
      border: 'rgba(255, 255, 255, 0.14)',
      accent: '#5B89D6',
      dot2: '#9B72CB',
      dot3: '#D96570',
      dot4: '#F2B84B',
      sample: '✦',
      fontKind: 'prism',
    },
    dark: {
      rail: '#09090B',
      panel: '#0E0E11',
      card: '#151519',
      cardHover: '#1C1C21',
      well: '#09090B',
      wellShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.04)',
      bevel: 'inset 0 1px 0 rgba(255, 255, 255, 0.095), 0 1px 2px rgba(0, 0, 0, 0.44), 0 8px 18px -6px rgba(0, 0, 0, 0.46)',
      border: 'rgba(255, 255, 255, 0.115)',
      borderStrong: 'rgba(255, 255, 255, 0.20)',
      text: '#F2F2F5',
      muted: '#BDBDC8',
      faint: '#8F8F9C',
      accent: '#5B89D6',
      accentHi: '#7AA7F8',
      accentSoft: 'rgba(91, 137, 214, 0.14)',
      accentBorder: 'rgba(155, 114, 203, 0.48)',
      cyan: '#4C8DF6',
      cyanSoft: 'rgba(76, 141, 246, 0.14)',
      green: '#50A37B',
      greenSoft: 'rgba(80, 163, 123, 0.14)',
      red: '#D96570',
      redSoft: 'rgba(217, 101, 112, 0.15)',
      amber: '#F2B84B',
      amberSoft: 'rgba(242, 184, 75, 0.15)',
      magenta: '#9B72CB',
      magentaSoft: 'rgba(155, 114, 203, 0.15)',
      shadow: '0 22px 54px rgba(0, 0, 0, 0.68)',
    },
    light: {
      rail: '#E3DCF2',
      panel: '#EDE7F8',
      card: '#F4F0FC',
      cardHover: '#EAE2F8',
      well: '#E4DCF3',
      wellShadow: 'inset 0 1px 2px rgba(48, 32, 86, 0.06)',
      bevel: 'inset 0 1px 0 rgba(248, 245, 255, 0.88), 0 0 0 0.5px rgba(74, 48, 122, 0.09), 0 1px 2px rgba(48, 32, 86, 0.08)',
      border: 'rgba(74, 48, 122, 0.14)',
      borderStrong: 'rgba(74, 48, 122, 0.25)',
      text: '#1D162C',
      muted: '#4E4268',
      faint: '#766992',
      accent: '#6B4CC7',
      accentHi: '#815FE0',
      accentSoft: 'rgba(107, 76, 199, 0.11)',
      accentBorder: 'rgba(139, 92, 246, 0.40)',
      cyan: '#4B79D6',
      cyanSoft: 'rgba(75, 121, 214, 0.11)',
      green: '#2E8466',
      greenSoft: 'rgba(46, 132, 102, 0.11)',
      red: '#C2465B',
      redSoft: 'rgba(194, 70, 91, 0.11)',
      amber: '#B5771A',
      amberSoft: 'rgba(181, 119, 26, 0.11)',
      magenta: '#9654B8',
      magentaSoft: 'rgba(150, 84, 184, 0.12)',
      shadow: '0 14px 36px rgba(42, 28, 74, 0.11)',
    },
  },
}

const CUI_LEGACY_THEME_ALIAS = {
  'cleanui-slate': 'slate',
  'claude-editorial': 'linen',
  'codex-glass': 'glass',
  'gemini-prism': 'prism',
}

export function cuiNormalizeThemeId(themeId = '') {
  const raw = String(themeId || '').trim()
  const mapped = CUI_LEGACY_THEME_ALIAS[raw] || raw
  return CUI_THEMES[mapped] ? mapped : CUI_DEFAULT_THEME
}

export function cuiThemeFromSkin(uiSkin = '') {
  const s = String(uiSkin || '').trim().toLowerCase()
  if (s === 'editorial') return 'linen'
  if (s === 'botanical') return 'glass'
  if (s === 'starlight') return 'prism'
  if (s === 'custom' || s === 'tide') return cuiReadSavedTheme()
  return CUI_DEFAULT_THEME
}

export function cuiSkinFromTheme(themeId = CUI_DEFAULT_THEME) {
  const id = cuiNormalizeThemeId(themeId)
  if (id === 'linen') return 'editorial'
  if (id === 'glass') return 'botanical'
  if (id === 'prism') return 'starlight'
  return 'classic'
}

export function cuiGetThemeSpec(themeId = CUI_DEFAULT_THEME) {
  return CUI_THEMES[cuiNormalizeThemeId(themeId)] || CUI_THEMES[CUI_DEFAULT_THEME]
}

export function cuiReadSavedTheme() {
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function') {
      const saved = String(localStorage.getItem(CUI_THEME_STORAGE_KEY) || '').trim()
      if (saved) {
        const normalized = cuiNormalizeThemeId(saved)
        if (CUI_THEMES[normalized]) return normalized
      }
    }
  } catch {}
  return CUI_DEFAULT_THEME
}

export function cuiSaveTheme(themeId) {
  const valid = cuiNormalizeThemeId(themeId)
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
      localStorage.setItem(CUI_THEME_STORAGE_KEY, valid)
    }
  } catch {}
  return valid
}

/**
 * Split a raw memory string into concise `{ title, preview, full }` for tactile CleanUI cards.
 * Handles real Chinese rules like `发布与叫停双铁律：创建 GitHub Release…` cleanly.
 */
export function cuiSplitMemoryText(rawText, explicitTitle = '') {
  const full = String(rawText || '').replace(/\r\n/g, '\n').trim()
  const cleanExplicit = String(explicitTitle || '').replace(/\s+/g, ' ').trim()
  if (!full) {
    return { title: cleanExplicit || '未命名记忆', preview: '', full: cleanExplicit || '' }
  }
  const singleLine = full.replace(/\s+/g, ' ')
  // Treat backend-provided `title` as authentic ONLY if it is NOT an auto-truncated slice of `full`
  const strippedExplicit = cleanExplicit.replace(/(?:\.\.\.|…)+$/, '').trim()
  const isAutoTruncatedPrefix = !cleanExplicit
    || /(?:…|\.\.\.)$/.test(cleanExplicit)
    || singleLine.startsWith(strippedExplicit)
  if (cleanExplicit && !isAutoTruncatedPrefix && cleanExplicit !== full) {
    return {
      title: cleanExplicit,
      preview: singleLine,
      full,
    }
  }

  // 1. Explicit multi-line entry
  const nlIdx = full.indexOf('\n')
  if (nlIdx > 2 && nlIdx <= 34) {
    const head = full.slice(0, nlIdx).replace(/[：:]+$/, '').trim()
    const tail = full.slice(nlIdx + 1).replace(/\s+/g, ' ').trim()
    if (head && tail) return { title: head, preview: tail, full }
  }

  // 2. Chinese full-width colon `：` OR ASCII colon followed by space `: ` (never break `build:client` / URLs)
  const colonMatch = full.match(/^([^\n：]{2,34}?)(?:：\s*|:\s+)([\s\S]+)$/)
  if (colonMatch) {
    let head = colonMatch[1].trim()
    let tail = colonMatch[2].trim()
    const paren = head.match(/^(.{2,18}?)\s*[（(]([^）)]{2,24})[）)]$/)
    if (paren) {
      head = paren[1].trim()
      tail = `(${paren[2].trim()}) ${tail}`
    }
    if (head && tail) {
      return {
        title: head,
        preview: tail.replace(/\s+/g, ' '),
        full,
      }
    }
  }

  // 3. Short first clause ending in Chinese/English sentence boundary
  const breakMatch = full.match(/^([^\n。；;]{4,26})[。；;]\s*([\s\S]+)$/)
  if (breakMatch) {
    return {
      title: breakMatch[1].trim(),
      preview: breakMatch[2].replace(/\s+/g, ' ').trim(),
      full,
    }
  }

  // 4. Concise single-sentence note fits cleanly without repeating preview
  if (singleLine.length <= 32) {
    return { title: singleLine, preview: '', full }
  }

  // 5. Fallback boundary cut
  const slice = singleLine.slice(0, 26)
  const commaIdx = Math.max(slice.lastIndexOf('，'), slice.lastIndexOf(','), slice.lastIndexOf(' '))
  const cut = commaIdx >= 8 ? commaIdx : 22
  return {
    title: singleLine.slice(0, cut).trim() + (cut < singleLine.length ? '…' : ''),
    preview: singleLine,
    full,
  }
}
