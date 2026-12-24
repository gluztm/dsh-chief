/**
 * src/client/v3/page-chrome.js — V3 四套独立视觉架构的内页导览带与共享原语
 *
 * 为剩余 5 大内页（助手 / 任务 / 协同 / 安全边界 / 偏好设置）提供 4 套真正不同的
 * React 组件级页头/导览结构（非单一 DOM 换色）：
 *   1. `slate` & `custom-diy`: 硬件状态导览条 + LED 圆点 + 右侧压痕等宽遥测读数舱
 *   2. `linen`:             零外框书卷章节题头 + 衬线主标 + 0.5px 细丝底线
 *   3. `glass`:                  云母终端区块条 + 8x8 发光立方体标识 + 高反差胶囊读数
 *   4. `prism`:                 光学蚀刻导览条 + 1.5px 顶部四色折射微光线 + 等宽索引徽标
 */

import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { CUI_DEFAULT_THEME, CUI_THEMES } from './themes.js'

/**
 * Global non-clipping custom hover tooltip overlay scoped inside `.dnb-panel.cui-v3-host`.
 * Reads `data-cui-tip` / `data-cui-tip-title` / `data-cui-tip-meta` via delegated listeners,
 * automatically flips above/below and clamps inside both viewport and host panel bounds.
 */
export function CuiTooltipLayer() {
  const anchorRef = React.useRef(null)
  const tipRef = React.useRef(null)
  const timerRef = React.useRef(null)
  const targetRef = React.useRef(null)
  const [tip, setTip] = React.useState(null)
  const [pos, setPos] = React.useState(null)

  React.useEffect(() => {
    if (typeof document === 'undefined') return undefined

    const clearTimer = () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }

    const hide = () => {
      clearTimer()
      targetRef.current = null
      setTip(null)
      setPos(null)
    }

    const isSuppressedTarget = el => {
      if (!el || !el.isConnected) return true
      if (el.getAttribute('data-patting') === '1' || el.getAttribute('data-cui-pat-toggle') === '1') {
        const host = anchorRef.current && anchorRef.current.closest('.dnb-panel.cui-v3-host')
        return Boolean(host && host.querySelector('.cui-pat-layer'))
      }
      return false
    }

    const scheduleShow = el => {
      if (isSuppressedTarget(el)) {
        hide()
        return
      }
      const text = String(el.getAttribute('data-cui-tip') || '').trim()
      const title = String(el.getAttribute('data-cui-tip-title') || '').trim()
      const meta = String(el.getAttribute('data-cui-tip-meta') || '').trim()
      if (!text && !title) {
        hide()
        return
      }
      if (targetRef.current === el) return
      clearTimer()
      targetRef.current = el
      const showNow = () => {
        if (isSuppressedTarget(el)) {
          hide()
          return
        }
        const rect = el.getBoundingClientRect()
        if (!rect || (rect.width === 0 && rect.height === 0)) {
          hide()
          return
        }
        setPos(null)
        setTip({ title, text, meta, rect })
      }
      timerRef.current = setTimeout(showNow, 210)
    }

    const findOwnTarget = rawTarget => {
      if (!rawTarget || typeof rawTarget.closest !== 'function') return null
      const el = rawTarget.closest('[data-cui-tip],[data-cui-tip-title]')
      if (!el) return null
      const host = anchorRef.current && anchorRef.current.closest('.dnb-panel.cui-v3-host')
      if (host && !host.contains(el)) return null
      return el
    }

    const onOver = e => {
      const el = findOwnTarget(e.target)
      if (!el) {
        if (targetRef.current) hide()
        return
      }
      scheduleShow(el)
    }

    const onOut = e => {
      const cur = targetRef.current
      if (!cur) return
      const next = e.relatedTarget
      if (next && typeof next.closest === 'function') {
        const nextTipEl = findOwnTarget(next)
        if (nextTipEl === cur || (cur.contains(next) && (!nextTipEl || nextTipEl === cur))) return
      }
      hide()
    }

    const onFocusIn = e => {
      const el = findOwnTarget(e.target)
      if (!el) return
      try {
        if (typeof el.matches === 'function' && !el.matches(':focus-visible')) return
      } catch {}
      scheduleShow(el)
    }

    const onKeyDown = e => {
      if (e.key === 'Escape') hide()
    }

    document.addEventListener('mouseover', onOver)
    document.addEventListener('mouseout', onOut)
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', hide)
    document.addEventListener('mousedown', hide)
    document.addEventListener('click', hide)
    document.addEventListener('scroll', hide, true)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      clearTimer()
      document.removeEventListener('mouseover', onOver)
      document.removeEventListener('mouseout', onOut)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', hide)
      document.removeEventListener('mousedown', hide)
      document.removeEventListener('click', hide)
      document.removeEventListener('scroll', hide, true)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  React.useLayoutEffect(() => {
    if (!tip || !tipRef.current || typeof window === 'undefined') return undefined
    const tipEl = /** @type {any} */ (tipRef.current)
    try {
      if (typeof tipEl.showPopover === 'function' && (!tipEl.matches || !tipEl.matches(':popover-open'))) {
        tipEl.showPopover()
      }
    } catch {}
    const tw = tipEl.offsetWidth || 220
    const th = tipEl.offsetHeight || 56
    const host = anchorRef.current && anchorRef.current.closest('.dnb-panel.cui-v3-host')
    const hr = host ? host.getBoundingClientRect() : null
    const minLeft = Math.max(8, hr ? hr.left + 8 : 8)
    const maxRight = Math.min(window.innerWidth - 8, hr ? hr.right - 8 : window.innerWidth - 8)
    const minTop = Math.max(8, hr ? hr.top + 8 : 8)
    const maxBottom = Math.min(window.innerHeight - 8, hr ? hr.bottom - 8 : window.innerHeight - 8)

    const r = tip.rect
    let left = r.left + r.width / 2 - tw / 2
    left = Math.max(minLeft, Math.min(maxRight - tw, left))

    let top = r.bottom + 8
    let placement = 'bottom'
    if (top + th > maxBottom && r.top - 8 - th >= minTop) {
      top = r.top - 8 - th
      placement = 'top'
    } else if (top + th > maxBottom) {
      top = Math.max(minTop, maxBottom - th)
    }
    setPos({ left: Math.round(left), top: Math.round(top), placement })
    return () => {
      try {
        if (typeof tipEl.hidePopover === 'function' && (!tipEl.matches || tipEl.matches(':popover-open'))) {
          tipEl.hidePopover()
        }
      } catch {}
    }
  }, [tip])

  return h(
    React.Fragment,
    null,
    h('span', { ref: anchorRef, style: { display: 'none' }, 'aria-hidden': 'true' }),
    tip
      ? h(
          'div',
          {
            ref: tipRef,
            popover: 'manual',
            className: 'cui-tooltip',
            role: 'tooltip',
            'data-placement': (pos && pos.placement) || 'bottom',
            'data-ready': pos ? '1' : '0',
            style: pos
              ? { left: `${pos.left}px`, top: `${pos.top}px`, opacity: 1 }
              : { left: '8px', top: '8px', opacity: 0 },
          },
          tip.title || tip.meta
            ? h(
                'div',
                { className: 'cui-tooltip-head' },
                tip.title ? h('span', { className: 'cui-tooltip-title' }, tip.title) : null,
                tip.meta ? h('span', { className: 'cui-tooltip-meta' }, tip.meta) : null,
              )
            : null,
          tip.text ? h('div', { className: 'cui-tooltip-body' }, tip.text) : null,
        )
      : null,
  )
}

export function cuiSegClassForTheme(themeId = CUI_DEFAULT_THEME) {
  if (themeId === 'linen') return 'cui-ed-seg'
  if (themeId === 'glass') return 'cui-cdx-seg'
  if (themeId === 'prism') return 'cui-prm-seg'
  if (themeId === 'class') return 'cui-cls-seg'
  return 'cui-seg'
}

export function CuiPageLeadBand({
  themeId = CUI_DEFAULT_THEME,
  code = '01 BRIEF',
  titleZh = '',
  titleEn = '',
  subZh = '',
  subEn = '',
  metaText = '',
  metaTipTitle = '',
  metaTip = '',
  metaTipMeta = '',
  tone = 'accent',
}) {
  const title = bi(titleZh, titleEn)
  const sub = bi(subZh, subEn)
  const spec = CUI_THEMES[themeId] || CUI_THEMES[CUI_DEFAULT_THEME]
  const metaTipProps = metaTip
    ? {
        'data-cui-tip': metaTip,
        ...(metaTipTitle ? { 'data-cui-tip-title': metaTipTitle } : {}),
        ...(metaTipMeta ? { 'data-cui-tip-meta': metaTipMeta } : {}),
      }
    : {}

  // Architecture B: Warm Paper (零外框书卷章节题头 · 单行极简)
  if (themeId === 'linen') {
    return h(
      'div',
      { className: 'cui-pg-ed-band', 'data-tone': tone },
      h(
        'div',
        { className: 'cui-pg-ed-main' },
        h('span', { className: 'cui-pg-ed-title', ...(sub ? { 'data-cui-tip': sub } : {}) }, title),
      ),
      metaText ? h('span', { className: 'cui-pg-ed-meta', ...metaTipProps }, metaText) : null,
    )
  }

  // Architecture C: Frosted Mist (云母终端区块条 · 单行极简)
  if (themeId === 'glass') {
    const cubeColor = spec && spec.cubeAccent ? spec.cubeAccent : 'var(--cui-accent)'
    return h(
      'div',
      { className: 'cui-pg-cdx-band', 'data-tone': tone, style: { '--cui-pg-cube': cubeColor } },
      h(
        'div',
        { className: 'cui-pg-cdx-left' },
        h('span', { className: 'cui-pg-cdx-cube', 'aria-hidden': 'true' }),
        h('span', { className: 'cui-pg-cdx-title', ...(sub ? { 'data-cui-tip': sub } : {}) }, title),
      ),
      metaText ? h('span', { className: 'cui-pg-cdx-meta', ...metaTipProps }, metaText) : null,
    )
  }

  // Architecture D: Starlight (零缝光学蚀刻导览带 · 去掉伪编号前缀)
  if (themeId === 'prism') {
    return h(
      'div',
      { className: 'cui-pg-prm-band', 'data-tone': tone },
      h('span', { className: 'cui-pg-prm-line', 'aria-hidden': 'true' }),
      h(
        'div',
        { className: 'cui-pg-prm-left' },
        h('span', { className: 'cui-pg-prm-title', ...(sub ? { 'data-cui-tip': sub } : {}) }, title),
      ),
      h(
        'div',
        { className: 'cui-pg-prm-right' },
        h(
          'span',
          { className: 'cui-prm-dots', 'aria-hidden': 'true' },
          h('span', { style: { background: '#4285F4' } }),
          h('span', { style: { background: '#EA4335' } }),
          h('span', { style: { background: '#FBBC05' } }),
          h('span', { style: { background: '#34A853' } }),
        ),
        metaText ? h('span', { className: 'cui-pg-prm-meta', ...metaTipProps }, metaText) : null,
      ),
    )
  }

  // Architecture E: Class Theme (中性卡片导览条 · 清晰边界无发光点)
  if (themeId === 'class') {
    return h(
      'div',
      { className: 'cui-pg-cls-band', 'data-tone': tone },
      h('span', { className: 'cui-pg-cls-title', ...(sub ? { 'data-cui-tip': sub } : {}) }, title),
      metaText ? h('span', { className: 'cui-pg-cls-meta', ...metaTipProps }, metaText) : null,
    )
  }

  // Architecture A: Classic Clean & Custom DIY (CleanUI 硬件精密状态条 · 单行极简)
  return h(
    'div',
    { className: 'cui-pg-classic-band', 'data-tone': tone },
    h(
      'div',
      { className: 'cui-pg-classic-left' },
      h('span', { className: 'cui-pg-classic-led', 'data-tone': tone, 'aria-hidden': 'true' }),
      h('span', { className: 'cui-pg-classic-title', ...(sub ? { 'data-cui-tip': sub } : {}) }, title),
    ),
    metaText ? h('span', { className: 'cui-pg-classic-meta', ...metaTipProps }, metaText) : null,
  )
}
