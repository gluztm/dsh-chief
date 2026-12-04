/**
 * src/client/v3/theme-pickers.js — 5 套差异化外观选卡组件 (`CuiThemePickerGallery`)
 *
 * 每个激活主题渲染完全匹配自身气质的选卡与 DIY 入口：
 *   1. `class` (`经典纯粹`): 单列清晰边界微缩列表 + 极简工具卡片
 *   2. `slate` (`精密蓝图`): 工程标尺顶条 + 1+2×2 规格矩阵 + 机械凹槽 DIY 面板
 *   3. `linen` (`温润纸感`): 2 列无重框 5-Seed 圆片调色书卡 + 陶土红书签下划线
 *   4. `glass` (`晨雾琉璃`): Section Card 包裹 2 列发光立方体 + 云母三岛通透质感预览
 *   5. `prism` (`星夜幻想`): Zero-Gap 零缝蚀刻光学矩阵 (01-05 + 四色折光细边)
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

function cuiRenderThemeThumb(tid, spec) {
  const motif = (spec && spec.preview && spec.preview.motif) || tid
  const hasDot4 = Boolean(spec && spec.preview && spec.preview.dot4)
  if (motif === 'plain') {
    return h(
      'div',
      { className: 'cui-theme-thumb cui-thumb-plain', 'data-thumb-theme': tid, 'data-thumb-motif': 'plain', 'aria-hidden': 'true' },
      h('div', { className: 'cui-tp-seg' },
        h('span', { className: 'cui-tp-seg-pill is-on' }),
        h('span', { className: 'cui-tp-seg-pill' }),
        h('span', { className: 'cui-tp-seg-pill' })),
      h('div', { className: 'cui-tp-card' },
        h('span', { className: 'cui-tp-line is-accent' }),
        h('span', { className: 'cui-tp-line is-short' })),
    )
  }
  if (motif === 'paper') {
    return h(
      'div',
      { className: 'cui-theme-thumb cui-thumb-paper', 'data-thumb-theme': tid, 'data-thumb-motif': 'paper', 'aria-hidden': 'true' },
      h('div', { className: 'cui-tp-paper-head' },
        h('span', { className: 'cui-tp-bar is-accent' }),
        h('span', { className: 'cui-tp-bar' })),
      h('div', { className: 'cui-tp-paper-quote' },
        h('span', { className: 'cui-tp-line' }),
        h('span', { className: 'cui-tp-line is-short' })),
    )
  }
  if (motif === 'mica') {
    return h(
      'div',
      { className: 'cui-theme-thumb cui-thumb-mica', 'data-thumb-theme': tid, 'data-thumb-motif': 'mica', 'aria-hidden': 'true' },
      h('div', { className: 'cui-tp-mica-rail' },
        h('span', { className: 'cui-tp-mica-dot is-accent' }),
        h('span', { className: 'cui-tp-mica-dot' })),
      h('div', { className: 'cui-tp-mica-col' },
        h('div', { className: 'cui-tp-mica-top' },
          h('span', { className: 'cui-tp-bar' }),
          h('span', { className: 'cui-tp-dots' },
            h('span', { style: { background: 'var(--tp-accent)' } }),
            h('span', { style: { background: 'var(--tp-d3)' } }))),
        h('div', { className: 'cui-tp-mica-stage' },
          h('span', { className: 'cui-tp-line is-short' }))),
    )
  }
  return h(
    'div',
    { className: `cui-theme-thumb cui-thumb-${motif}`, 'data-thumb-theme': tid, 'data-thumb-motif': motif, 'aria-hidden': 'true' },
    h(
      'div',
      { className: 'cui-tp-rail' },
      h('span', { className: 'cui-tp-rail-pill' }),
      h('span', { className: 'cui-tp-rail-mini' }),
    ),
    h(
      'div',
      { className: 'cui-tp-body' },
      motif === 'prism' ? h('span', { className: 'cui-tp-prism-bar' }) : null,
      h('div', { className: 'cui-tp-top' },
        h('span', { className: 'cui-tp-bar' }),
        h('span', { className: 'cui-tp-dots' },
          h('span', { style: { background: 'var(--tp-accent)' } }),
          h('span', { style: { background: 'var(--tp-d2)' } }),
          h('span', { style: { background: 'var(--tp-d3)' } }),
          hasDot4 ? h('span', { style: { background: 'var(--tp-d4)' } }) : null)),
      motif === 'prism'
        ? h('div', { className: 'cui-tp-bento' },
            h('span'), h('span'), h('span'), h('span'))
        : h('div', { className: 'cui-tp-card' },
            h('span', { className: 'cui-tp-line is-accent' })),
    ),
  )
}

/* ----------------------------------------------------------------------------
 * Variant 1: Classic Pure (经典纯粹 — 单列清晰边界缩略图列表)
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
          cuiRenderThemeThumb(tid, spec),
          h(
            'div',
            { style: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 } },
            h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 } },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flexWrap: 'wrap' } },
                h('span', { style: { fontSize: 13, fontWeight: 600, fontFamily: 'inherit', color: 'var(--cui-text)' } }, bi(spec.nameZh, spec.nameEn)),
                spec.badgeZh ? h('span', { className: 'cui-style-pill' }, bi(spec.badgeZh, spec.badgeEn)) : null),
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
 * Variant 1B: Blueprint Craft (精密蓝图 — 工程标尺 + 1+2×2 规格矩阵 + 机械凹槽 DIY)
 * -------------------------------------------------------------------------- */
function CuiThemePickerBlueprint({ v3Theme, view, onSelectV3Theme }) {
  const diy = cuiBuildDiyMeta(view)
  return h(
    'div',
    { className: 'cui-bp-wrap' },
    h(
      'div',
      { className: 'cui-bp-ruler' },
      h('span', { className: 'cui-bp-ruler-code' }, bi('GRID 20PX · 精密工程规格矩阵', 'GRID 20PX · BLUEPRINT SPEC')),
      h(
        'div',
        { className: 'cui-bp-ruler-leds' },
        h('span', { className: 'cui-bp-led', style: { background: 'var(--cui-accent)' } }),
        h('span', { className: 'cui-bp-led', style: { background: 'var(--cui-green)' } }),
        h('span', { className: 'cui-bp-led', style: { background: 'var(--cui-amber)' } }),
        h('span', { className: 'cui-bp-ruler-meta' }, `${CUI_THEME_ORDER.length} PRESETS`),
      ),
    ),
    h(
      'div',
      { className: 'cui-bp-grid', role: 'group', 'aria-label': bi('精密蓝图外观规格', 'Blueprint Architecture Presets') },
      CUI_THEME_ORDER.map((tid, idx) => {
        const spec = CUI_THEMES[tid]
        if (!spec) return null
        const isSel = v3Theme === tid
        const code = `SPEC-0${idx}`
        return h(
          'button',
          {
            key: tid,
            type: 'button',
            className: 'cui-bp-card',
            'data-theme-choice': tid,
            'data-active': isSel ? '1' : '0',
            onClick: () => { if (onSelectV3Theme) onSelectV3Theme(tid) },
          },
          h(
            'div',
            { className: 'cui-bp-card-top' },
            h('span', { className: 'cui-bp-spec-code' }, code),
            isSel
              ? h('span', { className: 'cui-cat-tag', 'data-cat': 'desktop' }, bi('当前使用', 'Active'))
              : (spec.badgeZh ? h('span', { className: 'cui-style-pill' }, bi(spec.badgeZh, spec.badgeEn)) : null),
          ),
          h(
            'div',
            { className: 'cui-bp-card-main' },
            cuiRenderThemeThumb(tid, spec),
            h(
              'div',
              { className: 'cui-bp-card-text' },
              h('span', { className: 'cui-bp-card-name' }, bi(spec.nameZh, spec.nameEn)),
              h('span', { className: 'cui-bp-card-desc' }, bi(spec.taglineZh, spec.taglineEn)),
            ),
          ),
        )
      }),
    ),
    h(
      'div',
      { className: 'cui-bp-diy', 'data-expanded': diy.hasToneOverlay ? '1' : '0' },
      h('div', { className: 'cui-bp-diy-head' },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 } },
          h('span', { className: 'cui-bp-led', style: { background: diy.hasToneOverlay ? 'var(--cui-green)' : 'var(--cui-accent)' } }),
          h('span', { className: 'cui-card-title' }, diy.customDisplayName),
          diy.hasToneOverlay ? h('span', { className: 'cui-cat-tag', 'data-cat': 'desktop' }, bi('使用中', 'Active')) : null),
        h('span', { style: { display: 'inline-flex', gap: 4, flexShrink: 0 } },
          diy.customSwatches.map((hex, i) => h('span', { key: `${hex}-${i}`, style: { width: 8, height: 8, borderRadius: 2, background: hex } })))),
      h('div', { style: { fontSize: 11, color: 'var(--cui-muted)', lineHeight: 1.48 } },
        bi('仅替换全局配色与壁纸通道，不改变蓝图压痕结构与左轨坐标系。', 'Recolor palette & wallpaper only while retaining blueprint grid geometry.')),
      h('div', { className: 'cui-btn-group', style: { justifyContent: 'flex-end' } },
        diy.hasToneOverlay
          ? h('button', { type: 'button', className: 'cui-btn', onClick: () => { if (onSelectV3Theme) onSelectV3Theme(v3Theme) } }, bi('还原主题原色', 'Restore Base'))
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
            h(
              'div',
              { style: { display: 'inline-flex', alignItems: 'center', gap: 5 } },
              spec.badgeZh ? h('span', { className: 'cui-style-pill' }, bi(spec.badgeZh, spec.badgeEn)) : null,
              isSel ? h('span', { className: 'cui-ed-active-mark' }, bi('书签', 'Active')) : null,
            ),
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
              spec.badgeZh ? h('span', { className: 'cui-style-pill' }, bi(spec.badgeZh, spec.badgeEn)) : null,
              isSel ? h('span', { className: 'cui-cdx-cube-active' }, bi('当前使用', 'Active')) : null,
            ),
            h('span', { className: 'cui-cdx-cube-sub' }, bi(spec.taglineZh, spec.taglineEn)),
          )
        }),
      ),
      h(
        'div',
        { className: 'cui-cdx-mica-preview' },
        h(
          'div',
          { className: 'cui-cdx-mica-head' },
          h('span', { className: 'cui-cdx-mica-label' }, bi('云母玻璃质感预览', 'Mica Glass Layer Preview')),
          h('span', { className: 'cui-cdx-mica-badge' }, 'SYNC BLUR · 3 ISLANDS'),
        ),
        h(
          'div',
          { className: 'cui-cdx-mica-stage' },
          h(
            'div',
            { className: 'cui-cdx-mica-rail', 'aria-hidden': 'true' },
            h('span', { className: 'cui-cdx-mica-rail-dot is-on' }),
            h('span', { className: 'cui-cdx-mica-rail-dot' }),
            h('span', { className: 'cui-cdx-mica-rail-dot' }),
          ),
          h(
            'div',
            { className: 'cui-cdx-mica-col' },
            h(
              'div',
              { className: 'cui-cdx-mica-pill' },
              h('span', { className: 'cui-cdx-mica-live-dot', 'aria-hidden': 'true' }),
              h('span', null, bi('值守中 · 同步宿主通透', 'Patrol · Synced Blur')),
            ),
            h(
              'div',
              { className: 'cui-cdx-mica-card' },
              h(
                'div',
                { className: 'cui-cdx-mica-lines', 'aria-hidden': 'true' },
                h('span', { className: 'cui-cdx-mica-line is-title' }),
                h('span', { className: 'cui-cdx-mica-line is-sub' }),
              ),
              h('span', { className: 'cui-cdx-mica-cta' }, bi('纯净交互', 'Mica Action')),
            ),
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
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' } },
            h('div', { className: 'cui-prm-cell-title' }, bi(spec.nameZh, spec.nameEn)),
            spec.badgeZh ? h('span', { className: 'cui-style-pill' }, bi(spec.badgeZh, spec.badgeEn)) : null,
          ),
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
  if (v3Theme === 'slate') {
    return h(CuiThemePickerBlueprint, { v3Theme, view, onSelectV3Theme })
  }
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
