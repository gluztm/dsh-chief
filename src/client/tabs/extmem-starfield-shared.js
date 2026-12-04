/**
 * Shared constants, palettes, and geometry helpers for the external-memory Starfield engine.
 */
import { isHostLightTheme } from '../styles.js'

export const EXTMEM_CAT_ORDER = ['preference', 'rule', 'decision', 'lesson', 'bond']

export const EXTMEM_CAT_META = {
  preference: { key: 'preference', labelZh: '习惯偏好', labelEn: 'Preference', color: '#4aa3ff', lightColor: '#0a74e6', spaceColor: '#58b4ff', glyph: '●' },
  rule: { key: 'rule', labelZh: '规矩底线', labelEn: 'Rule', color: '#ffa04d', lightColor: '#d96f12', spaceColor: '#ffb057', glyph: '●' },
  decision: { key: 'decision', labelZh: '项目决策', labelEn: 'Decision', color: '#a78bfa', lightColor: '#6d5ce7', spaceColor: '#b794ff', glyph: '●' },
  lesson: { key: 'lesson', labelZh: '踩坑教训', labelEn: 'Lesson', color: '#5fd47d', lightColor: '#2a9d4b', spaceColor: '#5ce08a', glyph: '●' },
  bond: { key: 'bond', labelZh: '人物约定', labelEn: 'Bond', color: '#ff9fc0', lightColor: '#d6457f', spaceColor: '#ff8eb8', glyph: '●' },
}

export const EXTMEM_PALETTE_2D_DARK = {
  dark: true,
  themeId: 'slate',
  skinId: 'classic',
  pattern: 'blueprint',
  surfaceAlpha: 1,
  surface: '#081326',
  line: '#6EA4F5',
  label: '#ECF1F8',
  labelMeta: '#94A3B8',
  focus: '#458EFF',
  glowA: 'rgba(47, 124, 246, 0.10)',
  glowB: 'rgba(75, 184, 240, 0.08)',
  superseded: '#64748b',
  pinnedRing: '#f0b95a',
  nodes: {
    preference: '#4aa3ff',
    rule: '#ffa04d',
    decision: '#a78bfa',
    lesson: '#5fd47d',
    bond: '#ff9fc0',
  },
}

export const EXTMEM_PALETTE_2D_LIGHT = {
  dark: false,
  themeId: 'slate',
  skinId: 'classic',
  pattern: 'blueprint',
  surfaceAlpha: 1,
  surface: '#DCE9FA',
  line: '#3B6EC4',
  label: '#121E33',
  labelMeta: '#445978',
  focus: '#1E63E6',
  glowA: 'rgba(30, 99, 230, 0.08)',
  glowB: 'rgba(3, 119, 181, 0.06)',
  superseded: '#94a3b8',
  pinnedRing: '#c47b16',
  nodes: {
    preference: '#0a74e6',
    rule: '#d96f12',
    decision: '#6d5ce7',
    lesson: '#2a9d4b',
    bond: '#d6457f',
  },
}

export const EXTMEM_THEME_NODES_DARK = {
  slate: EXTMEM_PALETTE_2D_DARK.nodes,
  linen: {
    preference: '#7FA8D4',
    rule: '#D97757',
    decision: '#B992C9',
    lesson: '#8CA87E',
    bond: '#E6987D',
  },
  glass: {
    preference: '#2DD4A8',
    rule: '#F59E0B',
    decision: '#C084FC',
    lesson: '#38D399',
    bond: '#F472B6',
  },
  prism: {
    preference: '#4FA3FF',
    rule: '#FFC452',
    decision: '#B07CFF',
    lesson: '#3EDFA6',
    bond: '#FF6B9A',
  },
  tide: {
    preference: '#7AAAF0',
    rule: '#F2BC68',
    decision: '#92A8F8',
    lesson: '#35C98B',
    bond: '#F08080',
  },
}

export const EXTMEM_THEME_NODES_LIGHT = {
  slate: EXTMEM_PALETTE_2D_LIGHT.nodes,
  linen: {
    preference: '#3E6B94',
    rule: '#C96340',
    decision: '#8B5E8B',
    lesson: '#2D6636',
    bond: '#98505E',
  },
  glass: {
    preference: '#0E7C8C',
    rule: '#C47A10',
    decision: '#7D41BA',
    lesson: '#1F8A4C',
    bond: '#C23B72',
  },
  prism: {
    preference: '#3668D6',
    rule: '#B87B14',
    decision: '#6B4CC7',
    lesson: '#1E8A68',
    bond: '#BA3E54',
  },
  tide: {
    preference: '#2458B6',
    rule: '#B87615',
    decision: '#526BD4',
    lesson: '#1A9464',
    bond: '#C94A58',
  },
}

export const EXTMEM_PALETTE_3D_SPACE = {
  dark: true,
  surface: '#020409',
  line: '#d4e2f8',
  label: '#f4f7ff',
  labelMeta: '#a5b2c9',
  focus: '#e6f0ff',
  superseded: '#64748b',
  pinnedRing: '#f5c666',
  nodes: {
    preference: '#58b4ff',
    rule: '#ffb057',
    decision: '#b794ff',
    lesson: '#5ce08a',
    bond: '#ff8eb8',
  },
}

export const EXTMEM_GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
export const EXTMEM_VALID_PATTERNS = new Set(['blueprint', 'ledger', 'mica', 'prism', 'plain'])
export const EXTMEM_STOP_TOKENS = new Set([
  '用户', '我们', '自己', '这个', '那个', '时候', '进行', '使用', '需要', '可以', '不要', '不要再',
  '一个', '一些', '已经', '目前', '默认', '如果', '或者', '以及', '保持', '必须', '禁止', '注意',
  '问题', '处理', '文件', '内容', '配置', '系统', '结果', '确认', '工作', '相关', '通过', '所有',
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'when', 'must', 'not', 'use',
])

export function extMemCatMeta(cat) {
  return EXTMEM_CAT_META[cat] || EXTMEM_CAT_META.preference
}

export function extMemVitalityColor(vitality, pinned) {
  if (pinned) return '#f0b95a'
  if (vitality >= 72) return '#5fd47d'
  if (vitality >= 40) return '#4aa3ff'
  return '#94a3b8'
}

export function extMemParseColorRgb(colorStr) {
  const s = String(colorStr || '').trim()
  if (!s) return null
  if (s.startsWith('#')) {
    let v = s.slice(1).trim()
    if (v.length === 3 || v.length === 4) {
      v = v.slice(0, 3).split('').map(c => c + c).join('')
    } else if (v.length >= 6) {
      v = v.slice(0, 6)
    }
    if (/^[0-9a-fA-F]{6}$/.test(v)) {
      return [
        parseInt(v.slice(0, 2), 16),
        parseInt(v.slice(2, 4), 16),
        parseInt(v.slice(4, 6), 16),
      ]
    }
  }
  const rgbMatch = /^rgba?\(\s*([0-9.]+)\s*[,\s]\s*([0-9.]+)\s*[,\s]\s*([0-9.]+)/i.exec(s)
  if (rgbMatch) {
    return [
      Math.round(extMemClamp(Number(rgbMatch[1]), 0, 255)),
      Math.round(extMemClamp(Number(rgbMatch[2]), 0, 255)),
      Math.round(extMemClamp(Number(rgbMatch[3]), 0, 255)),
    ]
  }
  const srgbMatch = /^color\(\s*srgb\s+([0-9.]+)\s+([0-9.]+)\s+([0-9.]+)/i.exec(s)
  if (srgbMatch) {
    return [
      Math.round(extMemClamp(Number(srgbMatch[1]) * 255, 0, 255)),
      Math.round(extMemClamp(Number(srgbMatch[2]) * 255, 0, 255)),
      Math.round(extMemClamp(Number(srgbMatch[3]) * 255, 0, 255)),
    ]
  }
  return null
}

export function extMemColorToRgba(colorStr, alpha = 1) {
  const rgb = extMemParseColorRgb(colorStr) || [143, 160, 188]
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${extMemClamp(alpha, 0, 1).toFixed(3)})`
}

export function extMemResolvePatternFallback(themeId) {
  if (themeId === 'linen') return 'ledger'
  if (themeId === 'glass') return 'mica'
  if (themeId === 'prism') return 'prism'
  if (themeId === 'class') return 'plain'
  return 'blueprint'
}

export function extMemResolve2DPalette(hostEl = null) {
  const light = isHostLightTheme()
  const base = light ? EXTMEM_PALETTE_2D_LIGHT : EXTMEM_PALETTE_2D_DARK
  if (typeof document === 'undefined' || !document.querySelector) {
    return base
  }
  const target = (hostEl && typeof hostEl.closest === 'function' && (hostEl.closest('.dnb-extmem-sky') || hostEl.closest('.dnb-panel')))
    || document.querySelector('.dnb-panel.cui-v3-host')
    || document.querySelector('.dnb-panel')
    || document.documentElement
  const panel = (target && typeof target.closest === 'function' ? target.closest('.dnb-panel') : null)
    || document.querySelector('.dnb-panel')
  const themeId = String((panel && panel.getAttribute('data-cui-theme')) || '').trim().toLowerCase() || 'slate'
  const skinId = String((panel && panel.getAttribute('data-dnb-skin')) || '').trim().toLowerCase() || ''
  const hostGlass = panel && panel.getAttribute('data-cui-host-glass') === '1'

  let cs = null
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function' && target) {
    try { cs = window.getComputedStyle(target) } catch {}
  }
  const readVar = (name, fb = '') => {
    if (!cs) return fb
    const val = String(cs.getPropertyValue(name) || '').trim()
    return val || fb
  }

  const cssPattern = readVar('--dnb-canvas-pattern', '').replace(/^["']|["']$/g, '').toLowerCase()
  const pattern = EXTMEM_VALID_PATTERNS.has(cssPattern)
    ? cssPattern
    : extMemResolvePatternFallback(themeId)

  const alphaRaw = parseFloat(readVar('--dnb-canvas-surface-alpha', ''))
  const surfaceAlpha = Number.isFinite(alphaRaw)
    ? extMemClamp(alphaRaw, 0.25, 1)
    : ((themeId === 'glass' || hostGlass) ? 0.84 : 1)

  const surface = readVar('--dnb-canvas-bg', '') || (themeId === 'linen' ? (light ? '#F6EFE4' : '#1E1C19') : base.surface)
  const line = readVar('--dnb-canvas-line', '') || readVar('--cui-faint', '') || base.line
  const label = readVar('--dnb-canvas-label', '') || readVar('--cui-text', '') || base.label
  const labelMeta = readVar('--dnb-canvas-label-meta', '') || readVar('--cui-muted', '') || base.labelMeta
  const focus = readVar('--dnb-canvas-focus', '') || readVar('--cui-accent', '') || base.focus
  const glowA = readVar('--dnb-canvas-glow-a', '') || base.glowA
  const glowB = readVar('--dnb-canvas-glow-b', '') || base.glowB

  const nodeMap = light ? EXTMEM_THEME_NODES_LIGHT : EXTMEM_THEME_NODES_DARK
  const isKnownPresetSkin = !skinId || ['classic', 'editorial', 'botanical', 'starlight', 'glass'].includes(skinId)
  let nodes
  if (skinId === 'tide') {
    nodes = nodeMap.tide
  } else if (!isKnownPresetSkin || skinId === 'custom') {
    // Custom DIY & future 3rd-party community themes derive constellation star colors directly from CSS tokens!
    nodes = {
      preference: readVar('--cui-accent-hi', '') || readVar('--cui-accent', '') || nodeMap.slate.preference,
      rule: readVar('--cui-amber', '') || nodeMap.slate.rule,
      decision: readVar('--cui-magenta', '') || readVar('--cui-cyan', '') || nodeMap.slate.decision,
      lesson: readVar('--cui-green', '') || nodeMap.slate.lesson,
      bond: readVar('--cui-red', '') || nodeMap.slate.bond,
    }
  } else {
    nodes = nodeMap[themeId] || nodeMap.slate
  }

  return {
    ...base,
    themeId,
    skinId,
    pattern,
    surfaceAlpha,
    surface,
    line,
    label,
    labelMeta,
    focus,
    glowA,
    glowB,
    pinnedRing: readVar('--cui-amber', '') || base.pinnedRing,
    nodes,
  }
}

export function extMemResolve3DPalette() {
  return EXTMEM_PALETTE_3D_SPACE
}

export function extMemClamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v)
}

export function extMemLerp(a, b, t) {
  return a + (b - a) * t
}

export function extMemHash32(str) {
  let hval = 2166136261
  const s = String(str || '')
  for (let i = 0; i < s.length; i += 1) {
    hval = Math.imul(hval ^ s.charCodeAt(i), 16777619) >>> 0
  }
  return hval
}

export function extMemHashUnit(str, salt = 0) {
  return (extMemHash32(`${str}:${salt}`) % 100000) / 100000
}

export function extMemHexToRgba(hex, alpha) {
  return extMemColorToRgba(hex, alpha)
}

export function extMemHexToRgbTuple(hex) {
  const rgb = extMemParseColorRgb(hex)
  if (rgb) return rgb
  return [142, 197, 255]
}

export function extMemDateMs(dateStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '').trim())
  if (!m) return 0
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
}

export function extMemCompactLabel(rawText, explicitTitle = '') {
  const full = String(rawText || '').replace(/\r\n/g, '\n').trim()
  let candidate = String(explicitTitle || '').replace(/\s+/g, ' ').trim()
  const singleLine = full.replace(/\s+/g, ' ')
  const strippedCand = candidate.replace(/(?:\.\.\.|…)+$/, '').trim()
  const looksTruncated = !candidate || /(?:…|\.\.\.)$/.test(candidate) || (singleLine && singleLine.startsWith(strippedCand))
  if (looksTruncated && singleLine) {
    let body = singleLine
      .replace(/^(?:\[[^\]]+\]\s*)/, '')
      .replace(/^(?:\d{4}[-年/.]\d{1,2}[-月/.日]\d{1,2}日?|\d{1,2}月\d{1,2}日)\s*/, '')
    const nlIdx = full.indexOf('\n')
    if (nlIdx > 2 && nlIdx <= 28) {
      candidate = full.slice(0, nlIdx).replace(/[：:]+$/, '').trim()
    } else {
      const colonMatch = body.match(/^([^：\n]{2,26}?)(?:：\s*|:\s+)/)
      if (colonMatch) {
        candidate = colonMatch[1].replace(/[（(][^）)]{1,16}[）)]$/, '').trim() || colonMatch[1].trim()
      } else {
        const clauseMatch = body.match(/^([^。；;\n,，]{3,20})[。；;,，]/)
        candidate = clauseMatch ? clauseMatch[1].trim() : body
      }
    }
  }
  candidate = String(candidate || full || '未命名记忆').replace(/\s+/g, ' ').trim()
  if (candidate.length > 12) {
    let sliced = candidate.slice(0, 12)
    sliced = sliced.replace(/\s+[a-zA-Z]{1,3}$/, '').replace(/[、，,：:（(\-/]+$/, '')
    return `${sliced || candidate.slice(0, 11)}…`
  }
  return candidate || '未命名记忆'
}

export function extMemExtractTokens(item) {
  const tokens = new Set()
  if (Array.isArray(item.keywords)) {
    for (const kw of item.keywords) {
      const clean = String(kw || '').trim().toLowerCase()
      if (clean && !EXTMEM_STOP_TOKENS.has(clean)) tokens.add(clean)
    }
  }
  const src = `${item.title || ''} ${item.text || item.preview || ''}`.toLowerCase()
  const ascii = src.match(/[a-z][a-z0-9_.-]{2,18}/g) || []
  for (const w of ascii) {
    if (!EXTMEM_STOP_TOKENS.has(w)) tokens.add(w)
  }
  const cjkSegments = src.match(/[\u4e00-\u9fa5]{2,}/g) || []
  for (const seg of cjkSegments) {
    if (seg.length <= 4) {
      if (!EXTMEM_STOP_TOKENS.has(seg)) tokens.add(seg)
    } else {
      for (let i = 0; i <= seg.length - 2 && tokens.size < 18; i += 2) {
        const bi = seg.slice(i, i + 2)
        if (!EXTMEM_STOP_TOKENS.has(bi)) tokens.add(bi)
      }
      if (seg.length >= 3 && tokens.size < 18) {
        const tri = seg.slice(0, 3)
        if (!EXTMEM_STOP_TOKENS.has(tri)) tokens.add(tri)
      }
    }
  }
  return [...tokens]
}

