// @ts-check
import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { clampTitle, shortModelName } from '../utils.js'
import { loadChiefModels, updateSecConfig } from '../api/chief.js'
import { Icon } from '../components/common.js'

const SHEET_WIDTH = 416
const EFFORT_LEVELS = [
  { key: 'auto', zh: '自动', en: 'Auto' },
  { key: 'low', zh: '低', en: 'Low' },
  { key: 'medium', zh: '中', en: 'Med' },
  { key: 'high', zh: '高', en: 'High' },
  { key: 'xhigh', zh: '极高', en: 'Max' },
]

/**
 * Extract normalized provider-grouped model list with active lead provider floated to the top.
 * @param {any} catalog
 * @param {string} followRef
 */
function buildModelGroups(catalog, followRef) {
  const followProvider = followRef.includes('/') ? followRef.split('/')[0] : ''
  /** @type {any[]} */
  const providers = []
  if (catalog && Array.isArray(catalog.providers) && catalog.providers.length) {
    providers.push(...catalog.providers)
  } else if (catalog && Array.isArray(catalog.models)) {
    const byProv = new Map()
    for (const item of catalog.models) {
      if (!item || !item.ref) continue
      const pid = item.provider || item.ref.split('/')[0] || 'default'
      if (!byProv.has(pid)) {
        byProv.set(pid, { id: pid, label: item.providerName || pid, needsKey: Boolean(item.needsKey), models: [] })
      }
      const group = byProv.get(pid)
      if (!item.needsKey) group.needsKey = false
      group.models.push({
        ref: item.ref,
        id: item.id || item.ref,
        label: item.name || item.label || item.id || item.ref,
        isCurrentLead: Boolean(item.isCurrentLead) || item.ref === followRef,
        needsKey: Boolean(item.needsKey),
      })
    }
    providers.push(...byProv.values())
    providers.sort((a, b) => {
      const aLead = a.id === followProvider ? 1 : 0
      const bLead = b.id === followProvider ? 1 : 0
      if (aLead !== bLead) return bLead - aLead
      const aUnkeyed = a.needsKey ? 1 : 0
      const bUnkeyed = b.needsKey ? 1 : 0
      return aUnkeyed - bUnkeyed
    })
  }
  return { providers, followProvider }
}

/**
 * Single theme-aware composer trigger button + unified 3-role model selector sheet
 * (`lead` 主对话 / `chief` 路由 / `advisor` 顾问) to eliminate horizontal pill stacking.
 * @param {{ view: any }} props
 */
export function MinimalModelSelector({ view }) {
  const [open, setOpen] = React.useState(false)
  const [mode, setMode] = React.useState(/** @type {'list'|'lead'|'chief'|'advisor'} */ ('list'))
  const [pos, setPos] = React.useState(/** @type {{ left: number, top?: number, bottom?: number, maxHeight: number } | null} */ (null))
  const wrapRef = React.useRef(/** @type {HTMLDivElement | null} */ (null))
  const sheetRef = React.useRef(/** @type {HTMLDivElement | null} */ (null))

  const closeSheet = React.useCallback(() => {
    setOpen(false)
    setMode('list')
  }, [])

  React.useEffect(() => {
    if (!open || typeof document === 'undefined') return undefined
    const onMouseDown = (/** @type {MouseEvent} */ e) => {
      const target = /** @type {Node | null} */ (e.target)
      if (!target) return
      if (wrapRef.current && wrapRef.current.contains(target)) return
      if (sheetRef.current && sheetRef.current.contains(target)) return
      closeSheet()
    }
    const onKeyDown = (/** @type {KeyboardEvent} */ e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeSheet()
      }
    }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, closeSheet])

  React.useLayoutEffect(() => {
    const el = /** @type {any} */ (sheetRef.current)
    if (!open || !el || typeof el.showPopover !== 'function') return undefined
    try {
      if (!el.matches || !el.matches(':popover-open')) el.showPopover()
    } catch {}
    return () => {
      try {
        if (typeof el.hidePopover === 'function' && (!el.matches || el.matches(':popover-open'))) el.hidePopover()
      } catch {}
    }
  }, [open])

  const meta = view?.chiefMeta || {}
  const catalog = view?.secModelsCatalog || (view?.secView && view.secView.models) || null
  const followRef = String((catalog && (catalog.followRef || catalog.defaultRef)) || meta.followModelRef || '').trim()
  const leadFull = followRef
    ? String(shortModelName(followRef, catalog, false) || followRef)
    : (view?.sessionId ? bi('跟随默认', 'Default') : bi('未绑定对话', 'New chat'))
  const leadLabel = followRef
    ? clampTitle(leadFull, 34)
    : leadFull

  const chiefOff = meta.advisorEnabled === false || meta.advisorDisabled === true || meta.modelRef === '__none__'
  const chiefRef = String(meta.modelRef || '').trim()
  const chiefDisplayRef = chiefRef || meta.resolvedModelRef || followRef
  const chiefResolvedFull = chiefDisplayRef
    ? String(shortModelName(chiefDisplayRef, catalog, false) || chiefDisplayRef)
    : ''
  const chiefFull = chiefOff
    ? bi('已关', 'Off')
    : (chiefRef && chiefRef !== '__none__'
        ? String(shortModelName(chiefRef, catalog, false) || chiefRef)
        : (chiefResolvedFull
            ? bi(`跟随主对话（${chiefResolvedFull}）`, `Follow Lead (${chiefResolvedFull})`)
            : bi('自动', 'Auto')))
  const chiefLabel = chiefOff
    ? bi('已关', 'Off')
    : (chiefRef && chiefRef !== '__none__'
        ? clampTitle(chiefFull, 34)
        : (chiefDisplayRef ? bi('跟随主对话', 'Follow Lead') : bi('自动', 'Auto')))

  const advisorReviewOn = !(meta.tacticalModes && meta.tacticalModes.advisorReviewEnabled === false)
  const advisorOff = chiefOff || !advisorReviewOn
  const advisorRef = (typeof meta.advisorModelRef === 'string' && meta.advisorModelRef.trim()) ? meta.advisorModelRef.trim() : ''
  const advisorFull = advisorOff
    ? bi('已关', 'Off')
    : (advisorRef
        ? String(shortModelName(advisorRef, catalog, false) || advisorRef)
        : (chiefResolvedFull
            ? bi(`同路由（${chiefResolvedFull}）`, `Same as router (${chiefResolvedFull})`)
            : bi('同路由', 'Same')))
  const advisorLabel = advisorOff
    ? bi('已关', 'Off')
    : (advisorRef ? clampTitle(advisorFull, 34) : bi('同路由', 'Same'))

  const triggerText = chiefRef && chiefRef !== '__none__' && !chiefOff
    ? chiefLabel
    : (followRef ? leadLabel : chiefLabel)

  const computePos = (/** @type {HTMLElement | null} */ btn) => {
    try {
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
      const vh = typeof window !== 'undefined' ? window.innerHeight : 720
      if (!btn || typeof btn.getBoundingClientRect !== 'function') {
        return { left: 16, bottom: 72, maxHeight: 420 }
      }
      const rect = btn.getBoundingClientRect()
      const left = Math.max(8, Math.min(Math.round(rect.left), Math.max(8, vw - SHEET_WIDTH - 8)))
      const spaceAbove = rect.top - 12
      const spaceBelow = vh - rect.bottom - 12
      if (spaceAbove >= 280 || spaceAbove >= spaceBelow) {
        return {
          left,
          bottom: Math.max(8, Math.round(vh - rect.top + 8)),
          maxHeight: Math.max(240, Math.min(460, Math.round(spaceAbove - 8))),
        }
      }
      return {
        left,
        top: Math.max(8, Math.round(rect.bottom + 8)),
        maxHeight: Math.max(240, Math.min(460, Math.round(spaceBelow - 8))),
      }
    } catch {
      return { left: 16, bottom: 72, maxHeight: 420 }
    }
  }

  const toggleOpen = (/** @type {any} */ e) => {
    if (e && e.stopPropagation) e.stopPropagation()
    if (open) {
      closeSheet()
      return
    }
    setPos(computePos(e?.currentTarget || null))
    setMode('list')
    setOpen(true)
    void loadChiefModels(true)
  }

  const { providers, followProvider } = buildModelGroups(catalog, followRef)
  const activeRoleEffort = mode === 'lead'
    ? String(meta.leadThinkingEffort || 'auto')
    : (mode === 'advisor'
        ? String(meta.advisorThinkingEffort || 'auto')
        : String(meta.thinkingEffort || 'auto'))
  const currentRefForMode = mode === 'lead'
    ? followRef
    : (mode === 'advisor' ? advisorRef : chiefRef)

  const roleDefs = [
    {
      id: /** @type {'lead'} */ ('lead'),
      icon: 'chat',
      label: bi('主对话', 'Main Chat'),
      desc: bi('负责实际思考、写文件与执行任务', 'Runs main reasoning, edits & tasks'),
      value: leadLabel,
      fullValue: leadFull,
      fullRef: followRef,
      muted: !followRef,
    },
    {
      id: /** @type {'chief'} */ ('chief'),
      icon: 'sliders',
      label: bi('路由模型', 'Router'),
      desc: bi('负责日常对话、分派任务与总结汇报', 'Handles chat, dispatch & summaries'),
      value: chiefLabel,
      fullValue: chiefFull,
      fullRef: chiefOff ? '' : (chiefRef && chiefRef !== '__none__' ? chiefRef : chiefDisplayRef),
      muted: chiefOff,
    },
    {
      id: /** @type {'advisor'} */ ('advisor'),
      icon: 'shield',
      label: bi('顾问模型', 'Advisor'),
      desc: bi('负责风险复核与关键节点把关', 'Reviews risks & key checkpoints'),
      value: advisorLabel,
      fullValue: advisorFull,
      fullRef: advisorOff ? '' : (advisorRef || chiefDisplayRef),
      muted: advisorOff,
    },
  ]

  const applyEffort = (/** @type {string} */ effortKey) => {
    if (mode === 'lead') {
      if (!view?.sessionId) return
      void updateSecConfig({ directSetAgentEffort: { target: 'lead', effort: effortKey } })
      return
    }
    if (mode === 'advisor') {
      void updateSecConfig({ advisorThinkingEffort: effortKey === 'auto' ? '' : effortKey })
      return
    }
    void updateSecConfig({ thinkingEffort: effortKey })
  }

  const pickModel = (/** @type {string} */ ref) => {
    if (mode === 'lead') {
      if (!view?.sessionId) return
      closeSheet()
      void updateSecConfig({ directSwitchMainModel: { modelRef: ref } })
      return
    }
    closeSheet()
    void updateSecConfig(
      mode === 'advisor'
        ? { advisorModelRef: ref, advisorDisabled: false }
        : { modelRef: ref, advisorDisabled: false },
    )
  }

  const sheetStyle = pos
    ? {
        left: pos.left + 'px',
        ...(pos.bottom !== undefined ? { bottom: pos.bottom + 'px', top: 'auto' } : { top: pos.top + 'px', bottom: 'auto' }),
        maxHeight: pos.maxHeight + 'px',
      }
    : undefined

  return h('div', { ref: wrapRef, className: 'c4-composer-models', 'data-c4-model-strip': '1' },
    h('button', {
      type: 'button',
      className: 'c4-model-trigger',
      'data-c4-model-trigger': '1',
      'data-active': open ? '1' : '0',
      'aria-haspopup': 'dialog',
      'aria-expanded': open,
      'data-cui-tip-title': bi('模型配置', 'Model Settings'),
      'data-cui-tip': bi(
        `主对话：${leadFull}\n路由：${chiefFull}\n顾问：${advisorFull}`,
        `Main: ${leadFull}\nRouter: ${chiefFull}\nAdvisor: ${advisorFull}`,
      ),
      onClick: toggleOpen,
    },
      h(Icon, { name: 'sliders', size: 13 }),
      h('span', { className: 'c4-model-trigger-k' }, bi('模型', 'Models')),
      h('span', { className: 'c4-model-trigger-v' }, triggerText),
      h('span', { className: 'c4-model-trigger-caret', 'data-open': open ? '1' : '0', 'aria-hidden': 'true' },
        h(Icon, { name: 'chevron', size: 12 }))),
    open && h('div', {
      ref: sheetRef,
      role: 'dialog',
      popover: 'manual',
      className: 'c4-model-sheet',
      'data-c4-model-sheet': '1',
      'data-mode': mode,
      'aria-label': bi('模型设置列表', 'Model settings'),
      style: sheetStyle,
      onClick: e => e.stopPropagation(),
    },
      mode === 'list'
        ? h(React.Fragment, null,
            h('div', { className: 'c4-model-sheet-head' },
              h('strong', null, bi('模型配置', 'Models')),
              h('span', { className: 'c4-model-sheet-sub' }, bi('主对话 · 路由 · 顾问', 'Main · Router · Advisor'))),
            h('div', { className: 'c4-model-role-list' },
              roleDefs.map(r => h('div', {
                key: r.id,
                className: 'c4-model-role-row',
                'data-role': r.id,
                'data-muted': r.muted ? '1' : '0',
              },
                h('button', {
                  type: 'button',
                  className: 'c4-model-role-btn',
                  'data-c4-model-slot': r.id,
                  'data-cui-tip-title': r.label,
                  'data-cui-tip-meta': r.fullValue,
                  'data-cui-tip': (r.fullRef && r.fullRef !== r.fullValue)
                    ? `${r.desc} · ${r.fullRef} · ${bi('点击切换模型或思考深度', 'Click to switch model or effort')}`
                    : `${r.desc} · ${bi('点击切换模型或思考深度', 'Click to switch model or effort')}`,
                  onClick: () => {
                    setMode(r.id)
                    void loadChiefModels(true)
                  },
                },
                  h('span', { className: 'c4-model-role-ico', 'aria-hidden': 'true' }, h(Icon, { name: r.icon, size: 14 })),
                  h('span', { className: 'c4-model-role-copy' },
                    h('span', { className: 'c4-model-role-name' }, r.label),
                    h('small', null, r.desc)),
                  h('span', { className: 'c4-model-role-val' }, r.value),
                  h(Icon, { name: 'chevron', size: 12 })),
                r.id === 'advisor' && h('button', {
                  type: 'button',
                  className: 'c4-model-role-toggle',
                  'data-on': advisorReviewOn ? '1' : '0',
                  'aria-pressed': advisorReviewOn,
                  'data-cui-tip-title': bi('独立顾问复核', 'Advisor Review'),
                  'data-cui-tip': advisorReviewOn
                    ? bi('当前已开启，关键节点将由顾问模型复核；点击关闭。', 'Enabled: advisor reviews key checkpoints. Click to disable.')
                    : bi('当前已关闭，跳过独立顾问复核以省时省额度；点击开启。', 'Disabled: skips extra advisor review. Click to enable.'),
                  onClick: e => {
                    e.stopPropagation()
                    void updateSecConfig({
                      tacticalModes: { advisorReviewEnabled: !advisorReviewOn },
                      ...(advisorReviewOn ? {} : { advisorDisabled: false }),
                    })
                  },
                }, advisorReviewOn ? bi('已开', 'On') : bi('已关', 'Off'))))))
        : h(React.Fragment, null,
            h('div', { className: 'c4-model-picker-head' },
              h('button', {
                type: 'button',
                className: 'c4-model-back',
                'aria-label': bi('返回模型列表', 'Back to model list'),
                onClick: () => setMode('list'),
              }, h(Icon, { name: 'arrowLeft', size: 13 })),
              h('div', { className: 'c4-model-tabs', role: 'tablist' },
                roleDefs.map(r => h('button', {
                  key: r.id,
                  type: 'button',
                  role: 'tab',
                  'aria-selected': mode === r.id,
                  className: 'c4-model-tab',
                  'data-c4-model-tab': r.id,
                  'data-active': mode === r.id ? '1' : '0',
                  onClick: () => setMode(r.id),
                }, r.id === 'lead' ? bi('主对话', 'Main') : (r.id === 'chief' ? bi('路由', 'Router') : bi('顾问', 'Advisor')))))),
            h('div', { className: 'c4-model-effort' },
              h('span', { className: 'c4-model-effort-k' }, bi('思考深度', 'Effort')),
              h('div', { className: 'c4-model-effort-seg' },
                EFFORT_LEVELS.map(lv => h('button', {
                  key: lv.key,
                  type: 'button',
                  className: 'c4-model-effort-btn',
                  disabled: mode === 'lead' && !view?.sessionId,
                  'data-active': activeRoleEffort === lv.key ? '1' : '0',
                  onClick: () => applyEffort(lv.key),
                }, bi(lv.zh, lv.en))))),
            h('div', { className: 'c4-model-scroll' },
              mode === 'lead' && !view?.sessionId && h('div', { className: 'c4-model-hint' },
                bi('当前尚未绑定对话；发消息自动新建对话后即可切换主对话模型。', 'Send a message to create a chat first, then switch its main model.')),
              mode === 'advisor' && h('div', { className: 'c4-model-toggle-bar' },
                h('span', null, advisorReviewOn ? bi('独立顾问复核：开启', 'Advisor review: On') : bi('独立顾问复核：已关', 'Advisor review: Off')),
                h('button', {
                  type: 'button',
                  className: 'c4-model-role-toggle',
                  'data-on': advisorReviewOn ? '1' : '0',
                  onClick: () => void updateSecConfig({
                    tacticalModes: { advisorReviewEnabled: !advisorReviewOn },
                    ...(advisorReviewOn ? {} : { advisorDisabled: false }),
                  }),
                }, advisorReviewOn ? bi('关闭', 'Turn off') : bi('开启', 'Turn on'))),
              mode !== 'lead' && h('button', {
                type: 'button',
                className: 'c4-model-opt',
                'data-active': (!currentRefForMode && (mode === 'advisor' || !chiefOff)) ? '1' : '0',
                onClick: () => {
                  closeSheet()
                  void updateSecConfig(mode === 'advisor' ? { advisorModelRef: '', advisorDisabled: false } : { modelRef: '', advisorDisabled: false })
                },
              },
                h('span', { className: 'c4-model-opt-main' },
                  h('span', null, mode === 'advisor' ? bi('同路由模型', 'Same as router') : bi('跟随主对话模型', 'Follow main chat')),
                  followRef && h('small', null, clampTitle(shortModelName(followRef, catalog, false), 28))),
                (!currentRefForMode && (mode === 'advisor' || !chiefOff)) && h(Icon, { name: 'check', size: 13 })),
              mode === 'chief' && h('button', {
                type: 'button',
                className: 'c4-model-opt',
                'data-active': chiefOff ? '1' : '0',
                onClick: () => {
                  closeSheet()
                  void updateSecConfig({ modelRef: '__none__' })
                },
              },
                h('span', { className: 'c4-model-opt-main' },
                  h('span', null, bi('关闭（仅本对话停用）', 'Off (this chat only)'))),
                chiefOff && h(Icon, { name: 'check', size: 13 })),
              providers.map(prov => h('div', {
                key: prov.id,
                className: 'c4-model-group',
                'data-needs-key': prov.needsKey ? '1' : '0',
              },
                h('div', { className: 'c4-model-group-head' },
                  h('span', null, prov.label || prov.id),
                  prov.id === followProvider
                    ? h('em', null, bi('主对话渠道', 'Lead'))
                    : (prov.needsKey ? h('em', { 'data-muted': '1' }, bi('未配密钥', 'No key')) : null)),
                (prov.models || []).map(mod => {
                  const isActive = (mode === 'advisor' || mode === 'lead' || !chiefOff) && currentRefForMode === mod.ref
                  const disabledLead = mode === 'lead' && !view?.sessionId
                  return h('button', {
                    key: mod.ref,
                    type: 'button',
                    className: 'c4-model-opt',
                    disabled: disabledLead,
                    'data-cui-tip-title': mod.label || mod.id,
                    'data-cui-tip-meta': prov.label || prov.id,
                    'data-cui-tip': mod.ref,
                    'data-active': isActive ? '1' : '0',
                    onClick: () => pickModel(mod.ref),
                  },
                    h('span', { className: 'c4-model-opt-name' }, mod.label || mod.id),
                    mod.isCurrentLead && h('span', { className: 'c4-model-lead-badge' }, bi('主对话', 'Main')),
                    isActive && h(Icon, { name: 'check', size: 13 }))
                }))),
              !providers.length && h('div', { className: 'c4-model-hint' },
                catalog ? bi('没有其他可用模型。', 'No extra models available.') : bi('正在加载模型列表…', 'Loading models…'))))))
}

/**
 * Backward-compatible helper invoked inside `ChiefComposerBar`.
 * @param {any} view
 */
export function renderMinimalModelStrip(view) {
  return h(MinimalModelSelector, { view })
}
