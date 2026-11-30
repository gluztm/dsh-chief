/**
 * src/client/v3/theme-pickers.js — 4 套完全独立的外观样式选卡组件 (`CuiThemePickerGallery`)
 *
 * 每个激活主题渲染完全不同的 React 组件与交互结构：
 *   1. `slate`    (`原生简约`): 单列精密缩略图卡片 + LED 状态点 + 机械凹槽 DIY 栏
 *   2. `linen` (`温润纸感`): 2 列无重框 5-Seed 圆片调色书卡 + 陶土红书签下划线
 *   3. `glass`      (`晨雾琉璃`): Section Card 包裹 2 列 12x12 发光立方体 + 实时 Shiki 代码预览
 *   4. `prism`     (`星夜幻想`): Zero-Gap 2x2 零缝蚀刻光学矩阵 (01-04 + 四色折光细边)
 */

import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { patch, saveUiSkin } from '../store.js'
import { Icon } from '../components/common.js'
import { CUI_THEMES, CUI_THEME_ORDER, CUI_DEFAULT_THEME } from './themes.js'

function cuiBuildDiyMeta(view) {
  const activeSkin = (view && view.uiSkin) || ''
  const cSkin = (view && view.customSkin) || {}
  const hasSavedCustom = Number(cSkin.updatedAt) > 0
  const isTideActive = activeSkin === 'tide'
  const isCustomActive = activeSkin === 'custom'
  const hasToneOverlay = isTideActive || isCustomActive
  return {
    isTideActive,
    isCustomActive,
    hasToneOverlay,
    hasSavedCustom,
    customDisplayName: isTideActive
      ? bi('潮汐蓝配色 · 保留当前架构', 'Tide Blue · Current Layout Kept')
      : (hasSavedCustom ? cSkin.name : bi('自定义 DIY 主题工坊', 'Custom DIY Workshop')),
    customSwatches: isTideActive
      ? ['#7aaaf0', '#35c98b', '#f2bc68']
      : (Array.isArray(cSkin.swatches) && cSkin.swatches.length === 3
          ? cSkin.swatches
          : ['#8b7cf6', '#5cc9a7', '#f0b868']),
  }
}

function cuiActivateDiy(customDisplayName) {
  saveUiSkin('custom')
  patch({ notice: bi('已启用自定义 DIY 主题：', 'Enabled Custom DIY: ') + customDisplayName })
}

/* ----------------------------------------------------------------------------
 * Variant 1: Classic Clean (CleanUI 单列精密窗口缩略图列表)
 * -------------------------------------------------------------------------- */
function CuiThemePickerClassic({ v3Theme, view, onSelectV3Theme }) {
  const diy = cuiBuildDiyMeta(view)
  return h(
    React.Fragment,
    null,
    h(
      'div',
      { className: 'cui-theme-grid' },
      CUI_THEME_ORDER.map(tid => {
        const spec = CUI_THEMES[tid]
        if (!spec) return null
        const isSel = v3Theme === tid
        const pv = spec.preview || {}
        return h(
          'button',
          {
            key: tid,
            type: 'button',
            className: 'cui-theme-opt',
            'data-theme-choice': tid,
            'data-active': isSel ? '1' : '0',
            onClick: () => { if (onSelectV3Theme) onSelectV3Theme(tid) },
          },
          h(
            'div',
            { className: 'cui-theme-thumb', style: { background: pv.bg, borderColor: pv.border } },
            h(
              'div',
              { style: { width: 13, background: pv.rail, borderRight: `1px solid ${pv.border}`, display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 6, gap: 4 } },
              h('span', { style: { width: 7, height: 7, borderRadius: tid === 'linen' ? 3 : 2, background: pv.accent } }),
              h('span', { style: { width: 5, height: 5, borderRadius: 2, background: pv.border } }),
            ),
            h(
              'div',
              { style: { flex: 1, padding: '5px 6px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' } },
              h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' } },
                h('span', { style: { fontSize: 11, fontWeight: 600, fontFamily: spec.fontTitle, color: spec.dark.text } }, pv.sample || 'Aa'),
                h('span', { style: { display: 'inline-flex', gap: 2 } },
                  h('span', { style: { width: 4, height: 4, borderRadius: '50%', background: pv.accent } }),
                  h('span', { style: { width: 4, height: 4, borderRadius: '50%', background: pv.dot2 } }),
                  h('span', { style: { width: 4, height: 4, borderRadius: '50%', background: pv.dot3 } }),
                  pv.dot4 ? h('span', { style: { width: 4, height: 4, borderRadius: '50%', background: pv.dot4 } }) : null,
                )),
              h('div', {
                style: {
                  height: 14,
                  borderRadius: tid === 'linen' ? 4 : (tid === 'prism' ? 2 : 3),
                  background: pv.card,
                  border: `1px solid ${pv.border}`,
                  ...(tid === 'prism' ? { borderTop: '1.5px solid #9B72CB' } : {}),
                },
              }),
            ),
          ),
          h(
            'div',
            { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 } },
            h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 } },
              h('span', { style: { fontSize: 13, fontWeight: 500, fontFamily: spec.fontTitle, color: 'var(--cui-text)' } }, bi(spec.nameZh, spec.nameEn)),
              isSel ? h('span', { className: 'cui-cat-tag', 'data-cat': 'desktop' }, bi('当前使用', 'Active')) : null),
            h('div', { style: { fontSize: 11.5, color: 'var(--cui-muted)', lineHeight: 1.5 } }, bi(spec.taglineZh, spec.taglineEn)),
          ),
        )
      }),
    ),
    h(
      'div',
      { className: 'cui-card', 'data-expanded': diy.hasToneOverlay ? '1' : '0', style: { padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 7 } },
      h('div', { className: 'cui-card-top', style: { alignItems: 'center' } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 } },
          h(Icon, { name: 'sparkles', size: 13, style: { color: 'var(--cui-accent-hi)' } }),
          h('span', { className: 'cui-card-title' }, diy.customDisplayName),
          diy.hasToneOverlay ? h('span', { className: 'cui-cat-tag', 'data-cat': 'desktop' }, bi('使用中', 'Active')) : null),
        h('span', { style: { display: 'inline-flex', gap: 4, flexShrink: 0 } },
          diy.customSwatches.map((hex, i) => h('span', { key: `${hex}-${i}`, style: { width: 8, height: 8, borderRadius: '50%', background: hex } })))),
      h('div', { style: { fontSize: 11, color: 'var(--cui-muted)', lineHeight: 1.48 } },
        bi('支持潮汐蓝等社区配色、壁纸提色、AI 调色与 JSON 备份，仅替换色调并保留当前主题架构。', 'Community palettes (e.g. Tide Blue), wallpaper & AI DIY recolor without changing layout.')),
      h('div', { className: 'cui-btn-group', style: { justifyContent: 'flex-end' } },
        diy.hasToneOverlay
          ? h('button', { type: 'button', className: 'cui-btn', onClick: () => { if (onSelectV3Theme) onSelectV3Theme(v3Theme) } }, bi('还原主题原色', 'Restore Base Colors'))
          : (diy.hasSavedCustom
              ? h('button', { type: 'button', className: 'cui-btn', onClick: () => cuiActivateDiy(diy.customDisplayName) }, bi('启用当前 DIY', 'Use Saved DIY'))
              : null),
        h('button', { type: 'button', className: 'cui-btn', 'data-tone': 'primary', onClick: () => patch({ themeStudioTab: 'diy' }) }, bi('进入 DIY 工坊 →', 'Open DIY Workshop →'))),
    ),
  )
}

/* ----------------------------------------------------------------------------
 * Variant 2: Warm Paper (2 列无重框 5-Seed 圆片调色书卡 + 细丝纸页 DIY 行)
 * -------------------------------------------------------------------------- */
function CuiThemePickerEditorial({ v3Theme, view, onSelectV3Theme }) {
  const diy = cuiBuildDiyMeta(view)
  return h(
    'div',
    { className: 'cui-ed-picker-wrap' },
    h(
      'div',
      { className: 'cui-ed-palette-grid', role: 'group', 'aria-label': bi('主题调色书卡', 'Editorial Palettes') },
      CUI_THEME_ORDER.map(tid => {
        const spec = CUI_THEMES[tid]
        if (!spec) return null
        const isSel = v3Theme === tid
        const seeds = Array.isArray(spec.seeds) ? spec.seeds : [spec.dark.accent, spec.dark.panel, spec.light.panel]
        return h(
          'button',
          {
            key: tid,
            type: 'button',
            className: 'cui-ed-palette-card',
            'data-theme-choice': tid,
            'data-active': isSel ? '1' : '0',
            onClick: () => { if (onSelectV3Theme) onSelectV3Theme(tid) },
          },
          h(
            'div',
            { className: 'cui-ed-card-head' },
            h(
              'div',
              { className: 'cui-ed-disc-row', 'aria-hidden': 'true' },
              seeds.slice(0, 5).map((hex, i) => h('span', { key: `${tid}-seed-${i}`, className: 'cui-ed-disc', style: { background: hex } })),
            ),
            isSel ? h('span', { className: 'cui-ed-active-mark' }, bi('书签', 'Active')) : null,
          ),
          h('div', { className: 'cui-ed-card-name' }, bi(spec.nameZh, spec.nameEn)),
          h('div', { className: 'cui-ed-card-desc' }, bi(spec.taglineZh, spec.taglineEn)),
        )
      }),
    ),
    h(
      'div',
      { className: 'cui-ed-diy-strip', 'data-active': diy.hasToneOverlay ? '1' : '0' },
      h(
        'div',
        { style: { minWidth: 0, flex: 1 } },
        h('div', { className: 'cui-ed-card-name', style: { fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6 } },
          h('span', { className: 'cui-ed-disc', style: { width: 8, height: 8, background: diy.customSwatches[0] || 'var(--cui-accent)' } }),
          diy.customDisplayName),
        h('div', { className: 'cui-ed-card-desc' },
          bi('导入壁纸取色、社区配色或 AI 调色；只换色调，不改动书页排版。', 'Extract wallpaper tones or apply community palettes while keeping editorial layout.')),
      ),
      h(
        'div',
        { className: 'cui-btn-group', style: { flexShrink: 0 } },
        diy.hasToneOverlay
          ? h('button', { type: 'button', className: 'cui-ed-pill-btn', onClick: () => { if (onSelectV3Theme) onSelectV3Theme(v3Theme) } }, bi('还原主题原色', 'Restore Base'))
          : (diy.hasSavedCustom
              ? h('button', { type: 'button', className: 'cui-ed-pill-btn', onClick: () => cuiActivateDiy(diy.customDisplayName) }, bi('启用 DIY', 'Enable'))
              : null),
        h('button', { type: 'button', className: 'cui-btn', 'data-tone': 'primary', onClick: () => patch({ themeStudioTab: 'diy' }) }, bi('DIY 工坊 →', 'Workshop →')),
      ),
    ),
  )
}

/* ----------------------------------------------------------------------------
 * Variant 3: Frosted Mist (1:1 dsh-codex-ui Section Card + Cube Grid + Code Preview)
 * -------------------------------------------------------------------------- */
function CuiThemePickerCodex({ v3Theme, view, onSelectV3Theme }) {
  const diy = cuiBuildDiyMeta(view)
  return h(
    'div',
    { style: { display: 'flex', flexDirection: 'column', gap: 12 } },
    h(
      'div',
      { className: 'cui-cdx-section' },
      h(
        'div',
        { className: 'cui-cdx-section-head' },
        h('h3', { className: 'cui-cdx-section-title' }, bi('界面外观', 'Theme Palette')),
        h('p', { className: 'cui-cdx-section-desc' }, bi('选择质感、排版与结构各异的外观主题', 'Select a visual architecture preset with distinct craft & layout')),
      ),
      h(
        'div',
        { className: 'cui-cdx-cube-grid', role: 'group', 'aria-label': bi('外观预设', 'Theme Presets') },
        CUI_THEME_ORDER.map(tid => {
          const spec = CUI_THEMES[tid]
          if (!spec) return null
          const isSel = v3Theme === tid
          const cubeAccent = spec.cubeAccent || spec.dark.accent
          return h(
            'button',
            {
              key: tid,
              type: 'button',
              className: 'cui-cdx-cube',
              'data-theme-choice': tid,
              'data-active': isSel ? '1' : '0',
              style: { '--cube-accent': cubeAccent },
              'aria-pressed': isSel,
              onClick: () => { if (onSelectV3Theme) onSelectV3Theme(tid) },
            },
            h(
              'div',
              { className: 'cui-cdx-cube-head' },
              h('span', { className: 'cui-cdx-swatch', 'aria-hidden': 'true' }),
              h('span', { className: 'cui-cdx-cube-title' }, bi(spec.nameZh, spec.nameEn)),
              isSel ? h('span', { className: 'cui-cdx-cube-active' }, bi('当前使用', 'Active')) : null,
            ),
            h('span', { className: 'cui-cdx-cube-sub' }, bi(spec.taglineZh, spec.taglineEn)),
          )
        }),
      ),
      h(
        'div',
        { className: 'cui-cdx-code-preview' },
        h(
          'div',
          { className: 'cui-cdx-code-header' },
          h('span', { className: 'cui-cdx-code-label' }, bi('代码高亮预览', 'Syntax Highlight Preview')),
          h('span', { className: 'cui-cdx-code-lang' }, 'JavaScript'),
        ),
        h(
          'pre',
          { className: 'cui-cdx-code-sample', tabIndex: 0 },
          h(
            'code',
            null,
            h('span', { className: 'cui-tok-comment' }, '// Frosted Mist Mica token sample'),
            '\n',
            h('span', { className: 'cui-tok-keyword' }, 'const '),
            h('span', { className: 'cui-tok-function' }, 'greet'),
            h('span', { className: 'cui-tok-punct' }, ' = ('),
            h('span', { className: 'cui-tok-parameter' }, 'name'),
            h('span', { className: 'cui-tok-punct' }, ') => '),
            h('span', { className: 'cui-tok-string' }, '`hi ${name}`'),
            h('span', { className: 'cui-tok-punct' }, ';'),
            '\n',
            h('span', { className: 'cui-tok-keyword' }, 'console'),
            h('span', { className: 'cui-tok-punct' }, '.'),
            h('span', { className: 'cui-tok-function' }, 'log'),
            h('span', { className: 'cui-tok-punct' }, '('),
            h('span', { className: 'cui-tok-function' }, 'greet'),
            h('span', { className: 'cui-tok-punct' }, '('),
            h('span', { className: 'cui-tok-string' }, "'world'"),
            h('span', { className: 'cui-tok-punct' }, '));'),
          ),
        ),
      ),
    ),
    h(
      'div',
      { className: 'cui-cdx-section' },
      h(
        'div',
        { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' } },
        h('div', { style: { minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: 3 } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
            h('span', { className: 'cui-cdx-swatch', style: { '--cube-accent': diy.customSwatches[0] } }),
            h('span', { className: 'cui-cdx-section-title' }, diy.customDisplayName),
            diy.hasToneOverlay ? h('span', { className: 'cui-cdx-cube-active' }, bi('使用中', 'Active')) : null),
          h('span', { className: 'cui-cdx-section-desc' },
            bi('支持潮汐蓝等社区配色、壁纸、AI 调色与 JSON 备份（保留云母三岛架构）', 'Community palettes, wallpaper & AI DIY (keeps Mica layout)'))),
        h('div', { className: 'cui-btn-group' },
          diy.hasToneOverlay
            ? h('button', { type: 'button', className: 'cui-btn', onClick: () => { if (onSelectV3Theme) onSelectV3Theme(v3Theme) } }, bi('还原主题原色', 'Restore Base'))
            : (diy.hasSavedCustom
                ? h('button', { type: 'button', className: 'cui-btn', onClick: () => cuiActivateDiy(diy.customDisplayName) }, bi('启用当前 DIY', 'Use Saved DIY'))
                : null),
          h('button', { type: 'button', className: 'cui-btn', 'data-tone': 'primary', onClick: () => patch({ themeStudioTab: 'diy' }) }, bi('进入 DIY 工坊 →', 'Open DIY Workshop →'))),
      ),
    ),
  )
}

/* ----------------------------------------------------------------------------
 * Variant 4: Starlight (Zero-Gap 2x2 零缝蚀刻光学格栅 + 01-04 等宽编号)
 * -------------------------------------------------------------------------- */
function CuiThemePickerPrism({ v3Theme, view, onSelectV3Theme }) {
  const diy = cuiBuildDiyMeta(view)
  return h(
    'div',
    { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
    h(
      'div',
      { className: 'cui-prm-matrix', role: 'group', 'aria-label': bi('蚀刻光学主题矩阵', 'Optical Bento Matrix') },
      CUI_THEME_ORDER.map((tid, idx) => {
        const spec = CUI_THEMES[tid]
        if (!spec) return null
        const isSel = v3Theme === tid
        const num = `0${idx + 1}`
        const pv = spec.preview || {}
        return h(
          'button',
          {
            key: tid,
            type: 'button',
            className: 'cui-prm-cell',
            'data-theme-choice': tid,
            'data-active': isSel ? '1' : '0',
            onClick: () => { if (onSelectV3Theme) onSelectV3Theme(tid) },
          },
          h(
            'div',
            { className: 'cui-prm-cell-top' },
            h('span', { className: 'cui-prm-micro' }, isSel ? `${num} ACTIVE` : `${num} PRESET`),
            h('span', { className: 'cui-prm-dots', 'aria-hidden': 'true' },
              h('span', { style: { background: pv.accent || '#4C8DF6' } }),
              h('span', { style: { background: pv.dot2 || '#9B72CB' } }),
              h('span', { style: { background: pv.dot3 || '#D96570' } }),
              pv.dot4 ? h('span', { style: { background: pv.dot4 } }) : null),
          ),
          h('div', { className: 'cui-prm-cell-title' }, bi(spec.nameZh, spec.nameEn)),
          h('div', { className: 'cui-prm-cell-desc' }, bi(spec.taglineZh, spec.taglineEn)),
        )
      }),
    ),
    h(
      'div',
      { className: 'cui-prm-bento' },
      h(
        'div',
        { className: 'cui-prm-row', style: { padding: '10px 12px', cursor: 'default', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' } },
        h('div', { style: { minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: 3 } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
            h('span', { className: 'cui-prm-micro' }, diy.isTideActive ? 'TIDE ACTIVE' : (diy.isCustomActive ? 'DIY ACTIVE' : 'DIY LAB')),
            h('span', { style: { fontSize: 13, fontWeight: 500, color: 'var(--cui-text)' } }, diy.customDisplayName)),
          h('div', { style: { fontSize: 11, color: 'var(--cui-muted)' } },
            bi('支持潮汐蓝等社区配色、壁纸提色与 AI 调色，仅换色调不切走当前架构', 'Community palettes, wallpaper & AI DIY recoloring (keeps layout)'))),
        h('div', { className: 'cui-btn-group' },
          diy.hasToneOverlay
            ? h('button', { type: 'button', className: 'cui-btn', onClick: () => { if (onSelectV3Theme) onSelectV3Theme(v3Theme) } }, bi('还原原色', 'Restore'))
            : (diy.hasSavedCustom
                ? h('button', { type: 'button', className: 'cui-btn', onClick: () => cuiActivateDiy(diy.customDisplayName) }, bi('启用 DIY', 'Enable'))
                : null),
          h('button', { type: 'button', className: 'cui-btn', 'data-tone': 'primary', onClick: () => patch({ themeStudioTab: 'diy' }) }, bi('DIY 工坊 →', 'Workshop →'))),
      ),
    ),
  )
}

export function CuiThemePickerGallery({ v3Theme = CUI_DEFAULT_THEME, view, onSelectV3Theme }) {
  if (v3Theme === 'linen') {
    return h(CuiThemePickerEditorial, { v3Theme, view, onSelectV3Theme })
  }
  if (v3Theme === 'glass') {
    return h(CuiThemePickerCodex, { v3Theme, view, onSelectV3Theme })
  }
  if (v3Theme === 'prism') {
    return h(CuiThemePickerPrism, { v3Theme, view, onSelectV3Theme })
  }
  return h(CuiThemePickerClassic, { v3Theme, view, onSelectV3Theme })
}
