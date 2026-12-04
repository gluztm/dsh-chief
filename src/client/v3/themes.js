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

export const CUI_SANS_STACK = '-apple-system, BlinkMacSystemFont, "Segoe UI Variable Text", "Segoe UI", "Inter", "PingFang SC", "Noto Sans SC", "Microsoft YaHei UI", system-ui, sans-serif'
export const CUI_ROUNDED_SANS = '"MiSans", "PingFang SC", "HarmonyOS Sans SC", "Noto Sans SC", "Segoe UI Variable Text", "Hiragino Sans GB", "Microsoft YaHei UI", sans-serif'
export const CUI_EDITORIAL_SERIF = '"Anthropic Serif Web Text", "Anthropic Serif", Georgia, Cambria, "Source Han Serif SC", "Noto Serif SC", "Noto Serif CJK SC", "Songti SC", "Times New Roman", serif'
export const CUI_EDITORIAL_SANS = '"Anthropic Sans Web Text", "Anthropic Sans", "Styrene B", -apple-system, BlinkMacSystemFont, "Segoe UI Variable Text", "Segoe UI", "PingFang SC", "Noto Sans SC", "Noto Sans CJK SC", "Microsoft YaHei UI", system-ui, sans-serif'
export const CUI_GEOMETRIC_SANS = '"Inter", "Segoe UI Variable Text", "SF Pro Text", "PingFang SC", "Noto Sans SC", "Microsoft YaHei UI", sans-serif'
export const CUI_OPTICAL_SANS = '"Google Sans", "Google Sans Text", "Inter", "Segoe UI Variable Text", "HarmonyOS Sans SC", "PingFang SC", "Noto Sans SC", "Microsoft YaHei UI", sans-serif'
export const CUI_MONO_STACK = '"Anthropic Mono Variable", "Anthropic Mono", "JetBrains Mono", "Cascadia Code", "Noto Sans Mono CJK SC", "SFMono-Regular", Consolas, "Liberation Mono", monospace'

export const CUI_THEME_ORDER = ['class', 'slate', 'linen', 'glass', 'prism']

export const CUI_CLASS_DARK = {
  rail: '#1A1B20',
  panel: '#1E1F24',
  card: '#262830',
  cardHover: '#2E3039',
  well: '#17181D',
  wellShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.35)',
  bevel: 'none',
  border: 'rgba(255, 255, 255, 0.10)',
  borderStrong: 'rgba(255, 255, 255, 0.18)',
  text: '#ECEEF2',
  muted: '#9CA3AF',
  faint: '#6B7280',
  accent: '#3B82F6',
  accentHi: '#60A5FA',
  accentSoft: 'rgba(59, 130, 246, 0.15)',
  accentBorder: 'rgba(59, 130, 246, 0.42)',
  cyan: '#38BDF8',
  cyanSoft: 'rgba(56, 189, 248, 0.14)',
  green: '#22C55E',
  greenSoft: 'rgba(34, 197, 94, 0.14)',
  red: '#EF4444',
  redSoft: 'rgba(239, 68, 68, 0.14)',
  amber: '#F59E0B',
  amberSoft: 'rgba(245, 158, 11, 0.14)',
  magenta: '#A855F7',
  magentaSoft: 'rgba(168, 85, 247, 0.14)',
  shadow: '0 14px 36px rgba(0, 0, 0, 0.45)',
}

export const CUI_CLASS_LIGHT = {
  rail: '#EBEEF5',
  panel: '#F4F6FA',
  card: '#FFFFFF',
  cardHover: '#F8FAFC',
  well: '#E8ECF3',
  wellShadow: 'inset 0 1px 2px rgba(15, 23, 42, 0.06)',
  bevel: 'none',
  border: 'rgba(15, 23, 42, 0.11)',
  borderStrong: 'rgba(15, 23, 42, 0.20)',
  text: '#1E2430',
  muted: '#525C6E',
  faint: '#7E8798',
  accent: '#2563EB',
  accentHi: '#1D4ED8',
  accentSoft: 'rgba(37, 99, 235, 0.11)',
  accentBorder: 'rgba(37, 99, 235, 0.34)',
  cyan: '#0284C7',
  cyanSoft: 'rgba(2, 132, 199, 0.10)',
  green: '#16A34A',
  greenSoft: 'rgba(22, 163, 74, 0.11)',
  red: '#DC2626',
  redSoft: 'rgba(220, 38, 38, 0.10)',
  amber: '#D97706',
  amberSoft: 'rgba(217, 119, 6, 0.11)',
  magenta: '#9333EA',
  magentaSoft: 'rgba(147, 51, 234, 0.10)',
  shadow: '0 10px 28px rgba(15, 23, 42, 0.10)',
}

export const CUI_THEMES = {
  'slate': {
    id: 'slate',
    skinKey: 'classic',
    brandKey: 'deepseek',
    nameZh: '精密蓝图',
    nameEn: 'Blueprint Craft',
    shortZh: '精密蓝图',
    shortEn: 'Blueprint',
    badgeZh: '工程机能',
    badgeEn: 'Engineering',
    cubeAccent: '#2F7CF6',
    seeds: ['#2F7CF6', '#12161F', '#ECF1F8', '#3BC868', '#F25C54'],
    nickHintZh: '工程蓝图、深蓝仪表、精工机械',
    nickHintEn: 'Blueprint, Engineering',
    taglineZh: '工程蓝图点阵画布 · 机械压痕景深 · 多语义状态灯与精密左轨',
    taglineEn: 'Blueprint dot-grid · recessed mechanical depth · semantic LEDs & dock rail',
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
      sample: '',
      motif: 'blueprint',
      fontKind: 'sans',
    },
    previewLight: {
      rail: '#D5E2F7',
      bg: '#E1EBFA',
      card: '#EAF2FD',
      border: '#C2D5F0',
      accent: '#1E63E6',
      dot2: '#158D44',
      dot3: '#CE2A2A',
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
      rail: '#D5E2F7',
      panel: '#E1EBFA',
      card: '#EAF2FD',
      cardHover: '#E0EBFB',
      well: '#D8E5F8',
      wellShadow: 'inset 0 1px 2px rgba(18, 30, 51, 0.08)',
      bevel: 'inset 0 1px 0 rgba(236, 244, 254, 0.70)',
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
    badgeZh: '书卷编辑',
    badgeEn: 'Editorial',
    cubeAccent: '#D97757',
    seeds: ['#C96442', '#FAF9F5', '#262624', '#D97757', '#E8E6DC'],
    nickHintZh: '纸墨书卷、暖纸编辑、衬线混排',
    nickHintEn: 'Warm paper, editorial serif',
    taglineZh: '暖调羊皮纸与衬线混排 · 零外框书页阅读流与圆角悬浮输入卡',
    taglineEn: 'Warm parchment & serif/sans mix · borderless editorial flow & floating card',
    fontSans: CUI_EDITORIAL_SANS,
    fontTitle: CUI_EDITORIAL_SERIF,
    fontMono: CUI_MONO_STACK,
    radius: '16px',
    cardRadius: '12px',
    btnRadius: '999px',
    preview: {
      rail: '#1F1E1D',
      bg: '#262624',
      card: '#30302E',
      border: 'rgba(222, 220, 209, 0.14)',
      accent: '#D97757',
      dot2: '#8CA87E',
      dot3: '#D4B06D',
      sample: '',
      motif: 'paper',
      fontKind: 'serif',
    },
    previewLight: {
      rail: '#EDE3D6',
      bg: '#F3EADF',
      card: '#F8F1E8',
      border: 'rgba(92, 60, 40, 0.14)',
      accent: '#C96442',
      dot2: '#2D6636',
      dot3: '#A8661D',
    },
    dark: {
      rail: '#1F1E1D',
      panel: '#262624',
      card: '#30302E',
      cardHover: '#383734',
      well: '#1F1E1D',
      wellShadow: 'none',
      bevel: 'none',
      border: 'rgba(222, 220, 209, 0.12)',
      borderStrong: 'rgba(222, 220, 209, 0.22)',
      text: '#FAF9F5',
      muted: '#B0AEA5',
      faint: '#87867F',
      accent: '#D97757',
      accentHi: '#E38D70',
      accentSoft: 'rgba(217, 119, 87, 0.16)',
      accentBorder: 'rgba(217, 119, 87, 0.42)',
      cyan: '#D4B06D',
      cyanSoft: 'rgba(212, 176, 109, 0.15)',
      green: '#8CA87E',
      greenSoft: 'rgba(140, 168, 126, 0.15)',
      red: '#F4A9A9',
      redSoft: 'rgba(244, 169, 169, 0.14)',
      amber: '#D4B06D',
      amberSoft: 'rgba(212, 176, 109, 0.15)',
      magenta: '#E07A9F',
      magentaSoft: 'rgba(224, 122, 159, 0.15)',
      shadow: '0 18px 42px rgba(15, 14, 12, 0.56)',
    },
    light: {
      rail: '#EDE3D6',
      panel: '#F3EADF',
      card: '#F8F1E8',
      cardHover: '#F1E6D9',
      well: '#EADFD0',
      wellShadow: 'none',
      bevel: 'none',
      border: 'rgba(92, 60, 40, 0.14)',
      borderStrong: 'rgba(92, 60, 40, 0.24)',
      text: '#141413',
      muted: '#5E5D59',
      faint: '#87867F',
      accent: '#C96442',
      accentHi: '#B35535',
      accentSoft: 'rgba(201, 100, 66, 0.12)',
      accentBorder: 'rgba(201, 100, 66, 0.36)',
      cyan: '#C96442',
      cyanSoft: 'rgba(201, 100, 66, 0.11)',
      green: '#2D6636',
      greenSoft: 'rgba(73, 117, 75, 0.12)',
      red: '#9A2B2B',
      redSoft: 'rgba(154, 43, 43, 0.11)',
      amber: '#A8661D',
      amberSoft: 'rgba(168, 102, 29, 0.12)',
      magenta: '#B44B73',
      magentaSoft: 'rgba(180, 75, 115, 0.11)',
      shadow: '0 12px 32px rgba(74, 44, 24, 0.10)',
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
    badgeZh: '云母玻璃',
    badgeEn: 'Mica Glass',
    cubeAccent: '#3D89A8',
    seeds: ['#3D89A8', '#0D121B', '#E9EEF4', '#22C55E', '#D8C7DE'],
    nickHintZh: '云母琉璃、月白晨雾、霁青光透',
    nickHintEn: 'Opal Mica, Frosted Morning Mist',
    taglineZh: '悬浮云母毛玻璃三岛 · 月白晨雾光透层次与霁青琉璃棱边',
    taglineEn: 'Floating opal-mist Mica islands · pearlescent frosted glass & glazed cerulean rim',
    fontSans: CUI_GEOMETRIC_SANS,
    fontTitle: CUI_GEOMETRIC_SANS,
    fontMono: CUI_MONO_STACK,
    radius: '16px',
    cardRadius: '12px',
    btnRadius: '8px',
    preview: {
      rail: '#101622',
      bg: '#0D121B',
      card: '#161E2C',
      border: 'rgba(206, 226, 248, 0.18)',
      accent: '#56B4D3',
      dot2: '#F1F5FA',
      dot3: '#22C55E',
      sample: '',
      motif: 'mica',
      fontKind: 'sans',
    },
    previewLight: {
      rail: '#E0E7F0',
      bg: '#E9EEF4',
      card: '#F7FAFC',
      border: 'rgba(34, 52, 78, 0.15)',
      accent: '#2E6F8E',
      dot2: '#172334',
      dot3: '#16A34A',
    },
    dark: {
      rail: '#101622',
      panel: '#0D121B',
      card: '#161E2C',
      cardHover: '#1E283A',
      well: '#101622',
      wellShadow: 'none',
      bevel: 'inset 0 1px 0 rgba(255, 255, 255, 0.12)',
      border: 'rgba(206, 226, 248, 0.10)',
      borderStrong: 'rgba(206, 226, 248, 0.20)',
      text: '#F1F5FA',
      muted: '#9BA9BE',
      faint: '#6B7B94',
      accent: '#56B4D3',
      accentHi: '#7CCCE6',
      accentSoft: 'rgba(86, 180, 211, 0.16)',
      accentBorder: 'rgba(124, 204, 230, 0.40)',
      cyan: '#67D4E8',
      cyanSoft: 'rgba(103, 212, 232, 0.14)',
      green: '#22C55E',
      greenSoft: 'rgba(34, 197, 94, 0.14)',
      red: '#EF4444',
      redSoft: 'rgba(239, 68, 68, 0.12)',
      amber: '#F59E0B',
      amberSoft: 'rgba(245, 158, 11, 0.14)',
      magenta: '#E879A9',
      magentaSoft: 'rgba(232, 121, 169, 0.15)',
      shadow: '0 12px 34px rgba(3, 8, 18, 0.56)',
    },
    light: {
      rail: '#E0E7F0',
      panel: '#E9EEF4',
      card: '#F7FAFC',
      cardHover: '#EAF0F6',
      well: '#E2E9F1',
      wellShadow: 'none',
      bevel: 'inset 0 1px 0 rgba(255, 255, 255, 0.88)',
      border: 'rgba(34, 52, 78, 0.11)',
      borderStrong: 'rgba(34, 52, 78, 0.19)',
      text: '#172334',
      muted: '#4D5E74',
      faint: '#72849B',
      accent: '#2E6F8E',
      accentHi: '#235872',
      accentSoft: 'rgba(46, 111, 142, 0.12)',
      accentBorder: 'rgba(46, 111, 142, 0.34)',
      cyan: '#2B7D96',
      cyanSoft: 'rgba(43, 125, 150, 0.11)',
      green: '#16A34A',
      greenSoft: 'rgba(22, 163, 74, 0.12)',
      red: '#CF3A3A',
      redSoft: 'rgba(207, 58, 58, 0.10)',
      amber: '#BE7610',
      amberSoft: 'rgba(190, 118, 16, 0.12)',
      magenta: '#C44D85',
      magentaSoft: 'rgba(196, 77, 133, 0.12)',
      shadow: '0 10px 30px rgba(24, 38, 62, 0.10)',
    },
  },

  'prism': {
    id: 'prism',
    skinKey: 'starlight',
    brandKey: 'gemini',
    nameZh: '星夜幻想',
    nameEn: 'Starlight Prism',
    shortZh: '星夜幻想',
    shortEn: 'Starlight',
    badgeZh: '棱镜光谱',
    badgeEn: 'Optical Prism',
    cubeAccent: '#B07CFF',
    seeds: ['#3D9BFF', '#B07CFF', '#FF5FA2', '#FFC24B', '#0E0E11'],
    nickHintZh: '蚀刻棱镜、四色光谱、星夜便当',
    nickHintEn: 'Prism Bento, Starlight',
    taglineZh: '零缝蚀刻便当矩阵 · 禅意晶石侧轨与四色光谱折光棱边',
    taglineEn: 'Zero-gap etched bento · zen glide rail & 4-stop prism refraction',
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
      accent: '#3D9BFF',
      dot2: '#B07CFF',
      dot3: '#FF5FA2',
      dot4: '#FFC24B',
      sample: '',
      motif: 'prism',
      fontKind: 'prism',
    },
    previewLight: {
      rail: '#E0D8F0',
      bg: '#EAE3F7',
      card: '#EFE9FA',
      border: 'rgba(74, 48, 122, 0.18)',
      accent: '#4B79D6',
      dot2: '#6B4CC7',
      dot3: '#C2465B',
      dot4: '#B5771A',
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
      accent: '#5E9BFF',
      accentHi: '#86B6FF',
      accentSoft: 'rgba(94, 155, 255, 0.16)',
      accentBorder: 'rgba(176, 124, 255, 0.52)',
      cyan: '#38B6FF',
      cyanSoft: 'rgba(56, 182, 255, 0.15)',
      green: '#3EDFA6',
      greenSoft: 'rgba(62, 223, 166, 0.14)',
      red: '#FF6B8B',
      redSoft: 'rgba(255, 107, 139, 0.15)',
      amber: '#FFC452',
      amberSoft: 'rgba(255, 196, 82, 0.15)',
      magenta: '#B07CFF',
      magentaSoft: 'rgba(176, 124, 255, 0.16)',
      shadow: '0 22px 54px rgba(0, 0, 0, 0.68)',
    },
    light: {
      rail: '#E0D8F0',
      panel: '#EAE3F7',
      card: '#EFE9FA',
      cardHover: '#E7DFF6',
      well: '#E2D9F2',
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

  'class': {
    id: 'class',
    skinKey: 'class',
    brandKey: 'class',
    nameZh: '经典纯粹',
    nameEn: 'Classic Pure',
    shortZh: '经典纯粹',
    shortEn: 'Classic',
    badgeZh: '标准基线',
    badgeEn: 'Baseline',
    cubeAccent: '#3B82F6',
    seeds: ['#3B82F6', '#1E1F24', '#262830', '#F4F6FA', '#2563EB'],
    nickHintZh: '中性高效、纯色极简、清爽分段',
    nickHintEn: 'Plain canvas, crisp segmented bar',
    taglineZh: '零背景纹理 · 顶部分段切换 · 清晰边界卡片，回归清爽本色',
    taglineEn: 'Plain solid canvas · top segmented tabs · crisp bordered cards',
    fontSans: CUI_SANS_STACK,
    fontTitle: CUI_SANS_STACK,
    fontMono: CUI_MONO_STACK,
    radius: '10px',
    cardRadius: '8px',
    btnRadius: '7px',
    preview: {
      rail: '#1A1B20',
      bg: '#1E1F24',
      card: '#262830',
      border: '#323540',
      accent: '#3B82F6',
      dot2: '#10B981',
      dot3: '#F59E0B',
      sample: '',
      motif: 'plain',
      fontKind: 'sans',
    },
    previewLight: {
      rail: '#EBEEF5',
      bg: '#F4F6FA',
      card: '#FFFFFF',
      border: 'rgba(15, 23, 42, 0.14)',
      accent: '#2563EB',
      dot2: '#16A34A',
      dot3: '#D97706',
    },
    dark: CUI_CLASS_DARK,
    light: CUI_CLASS_LIGHT,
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
  if (s === 'class') return 'class'
  if (s === 'custom' || s === 'tide') return cuiReadSavedTheme()
  return CUI_DEFAULT_THEME
}

export function cuiSkinFromTheme(themeId = CUI_DEFAULT_THEME) {
  const id = cuiNormalizeThemeId(themeId)
  if (id === 'linen') return 'editorial'
  if (id === 'glass') return 'botanical'
  if (id === 'prism') return 'starlight'
  if (id === 'class') return 'class'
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
