/**
 * src/client/components/modals/pickers.js — 模型选择弹出气泡与主动建议胶囊条
 *
 * 【核心职责】
 *   承载 `ModelPickerPopover` 与 `SuggestionBanner`（含 `describeSuggestionMeta`），
 *   提供轻量内联选择气泡与助手建议逐条/一键采纳控制。
 *
 * 【边界约定】
 *   - 只包含非全屏遮罩类选择器与建议横幅；模态确认弹窗分布在 `modals/{intervention,workflow,safety}.js`。
 */

import { React, h } from '../../react-runtime.js'
import { bi } from '../../i18n.js'
import { patch } from '../../store.js'
import { clampTitle, fullModelWithChannel, shortAgentName } from '../../utils.js'
import {
  updateSecConfig,
  decideSuggestion,
  executePendingSuggestions,
  dismissPendingSuggestions,
} from '../../api.js'
import { Icon, EffortFanGauge, renderStructuredText } from '../common.js'

export function ModelPickerPopover({ view, simple = false }) {
  const normSlot = s => (s === 'lead' || s === 'advisor' ? s : 'chief')
  const [modelSlot, setModelSlot] = React.useState(normSlot(view && view.secModelMenuSlot))
  React.useEffect(() => {
    if (view && view.secModelMenuOpen) {
      setModelSlot(normSlot(view.secModelMenuSlot))
    }
  }, [Boolean(view && view.secModelMenuOpen), view && view.secModelMenuSlot])
  const closeMenu = () => patch({ secModelMenuOpen: false, secModelMenuPos: null })
  React.useEffect(() => {
    if (!view || !view.secModelMenuOpen || typeof document === 'undefined') return undefined
    const onKeyDown = e => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        closeMenu()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [Boolean(view && view.secModelMenuOpen)])
  if (!view.secModelMenuOpen) return null
  const catalog = view.secModelsCatalog || (view.secView && view.secView.models) || null
  const advisorMeta = view.chiefMeta || {}
  const isLeadSlot = modelSlot === 'lead'
  const isExamSlot = modelSlot === 'advisor'
  const followRef = (catalog && (catalog.followRef || catalog.defaultRef))
    || advisorMeta.followModelRef
    || ''
  const currentRef = isLeadSlot ? followRef : (isExamSlot ? (advisorMeta.advisorModelRef || '') : (advisorMeta.modelRef || ''))
  const advisorGlobalEnabled = advisorMeta.advisorEnabled !== false
  const advisorDisabled = Boolean(advisorMeta.advisorDisabled) || (advisorMeta.modelRef || '') === '__none__'
  const advisorReviewOn = !(advisorMeta.tacticalModes && advisorMeta.tacticalModes.advisorReviewEnabled === false)
  const advisorContextTier = ['compact', 'standard', 'wide'].includes(advisorMeta.advisorContextTier)
    ? advisorMeta.advisorContextTier
    : 'standard'
  const advisorVisionOn = advisorMeta.advisorVision !== false
  const followProvider = followRef.includes('/') ? followRef.split('/')[0] : ''
  const followSubtitle = (catalog && catalog.followLabel) || fullModelWithChannel(followRef, catalog)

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
    // Float the main conversation's active provider to the very top, sink unkeyed providers to the bottom
    providers.sort((a, b) => {
      const aLead = a.id === followProvider ? 1 : 0
      const bLead = b.id === followProvider ? 1 : 0
      if (aLead !== bLead) return bLead - aLead
      const aUnkeyed = a.needsKey ? 1 : 0
      const bUnkeyed = b.needsKey ? 1 : 0
      return aUnkeyed - bUnkeyed
    })
  }

  const menuPos = simple && view && view.secModelMenuPos && typeof view.secModelMenuPos === 'object'
    ? view.secModelMenuPos
    : null
  const isComposerAnchor = Boolean(simple && menuPos && menuPos.anchor === 'composer')

  return h(
    React.Fragment,
    null,
    h('div', {
      style: { position: 'fixed', inset: 0, zIndex: 9998 },
      onClick: closeMenu,
    }),
    h(
      'div',
      {
        className: 'dnb-menu',
        ...(simple ? { 'data-c4-model-menu': '1', 'data-c4-anchor': isComposerAnchor ? 'composer' : 'header' } : {}),
        style: isComposerAnchor
          ? {
              position: 'absolute',
              left: menuPos.left,
              right: 'auto',
              ...(menuPos.bottom !== undefined ? { bottom: menuPos.bottom, top: 'auto' } : { top: menuPos.top, bottom: 'auto' }),
              minWidth: 262,
              maxWidth: 316,
              maxHeight: menuPos.maxHeight || 420,
              overflowY: 'auto',
              zIndex: 9999,
            }
          : simple
            ? {
                position: 'fixed',
                top: 56,
                right: 16,
                bottom: 'auto',
                minWidth: 262,
                maxWidth: 316,
                maxHeight: 'min(76vh, 480px)',
                overflowY: 'auto',
                zIndex: 9999,
              }
            : {
                position: 'absolute',
                top: 'calc(100% + 4px)',
                right: 12,
                minWidth: 262,
                maxWidth: 316,
                maxHeight: 'min(76vh, 480px)',
                overflowY: 'auto',
                zIndex: 9999,
              },
      },
      h('div', { style: { padding: '6px 10px 6px', borderBottom: '1px solid var(--dnb-border)', marginBottom: 4 } },
        h('div', {
          'data-cui-model-tier-tabs': '1',
          style: { display: 'flex', gap: 4, marginBottom: 6 },
        },
          [
            { id: 'lead', zh: '主对话', en: 'Main' },
            simple ? { id: 'chief', zh: '路由', en: 'Router' } : { id: 'chief', zh: '参谋 · 日常', en: 'Chief · Daily' },
            simple ? { id: 'advisor', zh: '顾问', en: 'Advisor' } : { id: 'advisor', zh: '复核 · 只读', en: 'Reviewer · Read-Only' },
          ].map(tab => {
            const activeTab = modelSlot === tab.id
            return h('button', {
              key: tab.id,
              type: 'button',
              className: 'dnb-mini-btn',
              'data-cui-model-tier-tab': tab.id,
              style: {
                flex: 1,
                fontSize: simple ? 12 : 10,
                padding: simple ? '4px 8px' : '3px 6px',
                fontWeight: activeTab ? (simple ? 600 : 700) : 500,
                borderColor: activeTab ? 'var(--dnb-accent)' : undefined,
                color: activeTab ? (simple ? 'var(--c4-text, var(--dnb-text))' : 'var(--dnb-accent)') : undefined,
                background: activeTab ? (simple ? 'var(--c4-soft, var(--dnb-fill))' : 'rgba(10, 132, 255, 0.10)') : undefined,
              },
              onClick: () => {
                setModelSlot(tab.id)
                patch({ secModelMenuSlot: tab.id })
              },
            }, bi(tab.zh, tab.en))
          }),
        ),
        h('div', { style: { fontSize: simple ? 11 : 10.5, fontWeight: simple ? 500 : 700, color: 'var(--dnb-text-3)', marginBottom: 4 } },
          isLeadSlot
            ? bi('主对话思考深度（调整当前主模型）', 'Main chat effort')
            : (simple
                ? (isExamSlot
                    ? bi('顾问思考深度（点中间跟随路由）', 'Advisor effort (tap center to follow router)')
                    : bi('思考深度（拖弧线调整 · 点中间自动）', 'Thinking depth (drag arc · tap center for Auto)'))
                : (isExamSlot
                    ? bi('复核思考深度（点中间恢复跟随日常模型）', 'Review Effort (tap center to follow daily model)')
                    : bi('思考深度（拖弧线调整 · 点中间自动）', 'Thinking Depth (drag arc · tap center for Auto)')))),
        h(EffortFanGauge, {
          compact: true,
          skin: view.uiSkin,
          value: isLeadSlot
            ? (advisorMeta.leadThinkingEffort || 'auto')
            : (isExamSlot
                ? (advisorMeta.advisorThinkingEffort || advisorMeta.thinkingEffort || 'auto')
                : (advisorMeta.thinkingEffort || 'auto')),
          onChange: nextKey => void updateSecConfig(
            isLeadSlot
              ? { directSetAgentEffort: { target: 'lead', effort: nextKey } }
              : (isExamSlot
                  ? { advisorThinkingEffort: nextKey === 'auto' ? '' : nextKey }
                  : { thinkingEffort: nextKey }),
          ),
        }),
      ),
      h('div', { style: { padding: '5px 10px 4px', fontSize: simple ? 11 : 10.5, fontWeight: 600, color: 'var(--dnb-text-3)' } },
        isLeadSlot
          ? bi('选择主对话模型（负责实际思考与执行）', 'Choose main chat model')
          : (simple
              ? (isExamSlot
                  ? bi('选择顾问模型（复核风险与质量把关）', 'Choose advisor model (risk & quality review)')
                  : bi('选择路由模型（日常对话、任务派发与交付）', 'Choose router model (chat, dispatch & delivery)'))
              : (isExamSlot
                  ? bi('选择复核模型（只读查风险、完工终检与红牌仲裁）', 'Choose Review Model (read-only gate, stuck & red-card)')
                  : bi('选择参谋模型（平时问答、看进度和总结用）', 'Choose Chief Model (daily Q&A, progress & summary)')))),
      isExamSlot
        ? h(
            'div',
            {
              'data-cui-advisor-review-toggle': '1',
              style: {
                margin: '2px 8px 6px',
                padding: '6px 8px',
                borderRadius: 8,
                background: 'var(--c4-wash, var(--dnb-fill))',
                border: '1px solid var(--c4-edge, var(--dnb-border))',
                fontSize: simple ? 11.5 : 10.5,
                color: 'var(--dnb-text-2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              },
            },
            h('span', null,
              advisorReviewOn
                ? bi('独立顾问复核：开启', 'Advisor review: On')
                : bi('独立顾问复核：已关（保留模型）', 'Advisor review: Off (model kept)')),
            h('button', {
              type: 'button',
              className: 'dnb-mini-btn',
              'data-cui-advisor-review-btn': '1',
              onClick: () => void updateSecConfig({
                tacticalModes: { advisorReviewEnabled: !advisorReviewOn },
                ...(advisorReviewOn ? {} : { advisorDisabled: false }),
              }),
            }, advisorReviewOn ? bi('关闭', 'Turn off') : bi('开启', 'Turn on')),
          )
        : null,
      !advisorGlobalEnabled
        ? h(
            'div',
            {
              'data-cui-advisor-global-paused': '1',
              style: {
                margin: '2px 8px 6px',
                padding: '6px 8px',
                borderRadius: 8,
                background: 'rgba(245, 158, 11, 0.12)',
                border: '1px solid rgba(245, 158, 11, 0.3)',
                fontSize: 10.5,
                color: 'var(--dnb-text-2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              },
            },
            h('span', null, bi('全局顾问总开关已关闭（各对话已选模型已保留）', 'Global advisor is paused (saved per-chat models kept)')),
            h('button', {
              type: 'button',
              className: 'dnb-mini-btn',
              onClick: () => void updateSecConfig({ advisorEnabled: true }),
            }, bi('开启', 'Resume')),
          )
        : null,
      !isLeadSlot ? h(
        'div',
        {
          className: 'dnb-menu-item',
          style: {
            justifyContent: 'space-between',
            gap: 8,
            fontWeight: (!currentRef && (isExamSlot || !advisorDisabled)) ? 600 : 400,
            color: (!currentRef && (isExamSlot || !advisorDisabled)) ? 'var(--dnb-accent)' : undefined,
          },
          onClick: () => {
            closeMenu()
            void updateSecConfig(
              isExamSlot
                ? { advisorModelRef: '' }
                : { modelRef: '', advisorDisabled: false },
            )
          },
        },
        h('div', { style: { minWidth: 0, flex: 1 } },
          h('div', { style: simple ? { fontSize: 12.5 } : undefined },
            simple
              ? (isExamSlot ? bi('同路由模型', 'Same as router') : bi('跟随主对话模型', 'Follow main chat model'))
              : (isExamSlot ? bi('✦ 同日常模型', '✦ Same as daily model') : bi('✦ 跟随主对话模型', '✦ Follow main chat model'))),
          (isExamSlot ? (advisorMeta.modelRef ? fullModelWithChannel(advisorMeta.modelRef, catalog) : followSubtitle) : followSubtitle)
            ? h('div', {
                style: { fontSize: simple ? 11 : 10.5, color: 'var(--dnb-text-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
                title: isExamSlot ? (advisorMeta.modelRef || followRef) : followRef,
              }, isExamSlot ? (advisorMeta.modelRef ? fullModelWithChannel(advisorMeta.modelRef, catalog) : followSubtitle) : followSubtitle)
            : null,
        ),
        (!currentRef && (isExamSlot || !advisorDisabled)) ? h(Icon, { name: 'check', size: 13 }) : null,
      ) : null,
      (!isExamSlot && !isLeadSlot) ? h(
        'div',
        {
          className: 'dnb-menu-item',
          'data-cui-model-none': '1',
          style: { justifyContent: 'space-between', gap: 8, fontWeight: advisorDisabled ? 600 : 400, color: advisorDisabled ? 'var(--dnb-accent)' : undefined },
          onClick: () => {
            closeMenu()
            void updateSecConfig({ modelRef: '__none__' })
          },
        },
        h('div', { style: { minWidth: 0, flex: 1 } },
          h('div', { style: simple ? { fontSize: 12.5 } : undefined },
            simple ? bi('关闭（仅本对话停用）', 'Off (this chat only)') : bi('🚫 无（仅本对话停用顾问）', '🚫 None (Disable advisor in this chat only)')),
          h('div', { style: { fontSize: simple ? 11 : 10, color: 'var(--dnb-text-3)' } },
            bi('保留之前所选模型，不影响其他对话', 'Keeps saved model config; does not affect other chats')),
        ),
        advisorDisabled ? h(Icon, { name: 'check', size: 13 }) : null,
      ) : null,
      providers.map(prov =>
        h(
          'div',
          { key: prov.id, style: { marginTop: 4, paddingTop: 4, borderTop: '1px solid var(--dnb-border)', opacity: prov.needsKey ? 0.6 : 1 } },
          h(
            'div',
            { style: { padding: '3px 10px', fontSize: simple ? 11 : 10.5, color: 'var(--dnb-text-3)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 } },
            h('span', null, prov.label || prov.id),
            prov.id === followProvider
              ? h('span', { style: { fontSize: simple ? 11 : 9.5, color: 'var(--dnb-accent)', fontWeight: 600 } }, '主对话渠道')
              : (prov.needsKey ? h('span', { style: { fontSize: simple ? 11 : 9.5 } }, '未配密钥') : null),
          ),
          (prov.models || []).map(mod => {
            const active = (isLeadSlot || isExamSlot || !advisorDisabled) && currentRef === mod.ref
            return h(
              'div',
              {
                key: mod.ref,
                className: 'dnb-menu-item',
                title: mod.ref,
                style: { justifyContent: 'space-between', gap: 6, fontSize: simple ? 12.5 : undefined, fontWeight: active ? 600 : 400, color: active ? 'var(--dnb-accent)' : undefined },
                onClick: () => {
                  closeMenu()
                  if (isLeadSlot) {
                    void updateSecConfig({ directSwitchMainModel: { modelRef: mod.ref } })
                    return
                  }
                  void updateSecConfig(
                    isExamSlot
                      ? { advisorModelRef: mod.ref, advisorDisabled: false }
                      : { modelRef: mod.ref, advisorDisabled: false },
                  )
                },
              },
              h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 } }, mod.label || mod.id),
              mod.isCurrentLead
                ? h('span', {
                    style: {
                      fontSize: simple ? 11 : 9.5,
                      padding: '1px 6px',
                      borderRadius: 99,
                      background: simple ? 'var(--c4-soft, var(--dnb-fill))' : 'rgba(10,132,255,0.14)',
                      color: 'var(--dnb-accent)',
                      flexShrink: 0,
                    },
                  }, '主对话')
                : null,
              active ? h(Icon, { name: 'check', size: 13 }) : null,
            )
          }),
        ),
      ),
      !providers.length
        ? h('div', { style: { padding: '8px 10px', fontSize: 11, color: 'var(--dnb-text-3)' } },
            catalog ? bi('没有其他可用模型，默认跟随主对话。', 'No extra providers found; following main chat.') : bi('正在加载模型…', 'Loading models…'))
        : null,
      h(
        'div',
        {
          'data-cui-model-advisor-hint': '1',
          'data-hint-kind': (Boolean(currentRef) && !advisorDisabled && (!followRef || currentRef !== followRef)) ? 'privacy' : 'same-model',
          style: {
            marginTop: 4,
            padding: '6px 10px',
            borderTop: '1px solid var(--dnb-border)',
            fontSize: simple ? 11 : 10.5,
            lineHeight: 1.45,
            color: 'var(--dnb-text-3)',
          },
        },
        (Boolean(currentRef) && !advisorDisabled && (!followRef || currentRef !== followRef))
          ? bi('复盘与顾问把关会将当前摘要与工具结果发至所选服务商，涉密请确认。', 'Reviews & advisor consults send session summaries and key tool outputs to the selected provider.')
          : bi('当前与主对话同模型；配不同家族或更强模型把关互补性更好。', 'Same model as main chat; pairing a stronger or different-family model improves review coverage.'),
      ),
      h(
        'div',
        {
          style: {
            marginTop: 4,
            padding: '6px 10px 4px',
            borderTop: '1px solid var(--dnb-border)',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          },
        },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 } },
          h('span', { style: { fontSize: simple ? 11 : 10.5, color: 'var(--dnb-text-3)' } }, bi('上下文档位', 'Context Window')),
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 4 } },
            [
              { id: 'compact', zh: '精简', en: 'Compact' },
              { id: 'standard', zh: '标准', en: 'Standard' },
              { id: 'wide', zh: '宽窗', en: 'Wide' },
            ].map(t =>
              h('button', {
                key: t.id,
                type: 'button',
                className: 'dnb-mini-btn',
                'data-cui-advisor-tier': t.id,
                style: advisorContextTier === t.id
                  ? { borderColor: 'var(--dnb-accent)', color: 'var(--dnb-accent)', fontWeight: 600 }
                  : undefined,
                onClick: () => void updateSecConfig({ advisorContextTier: t.id }),
              }, bi(t.zh, t.en)),
            ),
          ),
        ),
        h(
          'label',
          { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, cursor: 'pointer', fontSize: simple ? 11 : 10.5, color: 'var(--dnb-text-2)' } },
          h('span', null, bi('会诊透传对话截图（多模态）', 'Pass chat screenshots (Vision)')),
          h('input', {
            type: 'checkbox',
            'data-cui-advisor-vision': '1',
            checked: advisorVisionOn,
            onChange: e => void updateSecConfig({ advisorVision: Boolean(e.target.checked) }),
          }),
        ),
      ),
    ),
  )
}

const DIRTY_SUGGESTION_TARGET_RE = /^(?:助手建议|参谋建议|参谋长建议|行动建议)$/

function resolveSuggestionTargetLabel(sug) {
  if (!sug) return ''
  const rawLabel = String(sug.targetLabel || '').trim()
  if (!rawLabel || DIRTY_SUGGESTION_TARGET_RE.test(rawLabel)) {
    return shortAgentName(sug.target || 'lead', true) || '主对话'
  }
  if (rawLabel === '主代理' || rawLabel === 'lead' || rawLabel === 'agent') return '主对话'
  return shortAgentName(rawLabel, true)
}

function describeSuggestionMeta(sug) {
  if (!sug) return { typeLabel: '建议', impact: '调整协作方式', expect: '按建议继续', tone: 'var(--dnb-accent)', bg: 'rgba(10, 132, 255, 0.12)' }
  if (sug.kind === 'archive_op') {
    return {
      typeLabel: '📌 认知桌面调整',
      impact: `会调整：${sug.targetLabel || '📌 认知桌面'}（每轮发给主对话的少量资料）`,
      expect: '确认后会把资料固定到桌面、撤下，或发给主对话',
      tone: '#f59e0b',
      bg: 'rgba(245, 158, 11, 0.13)',
    }
  }
  if (sug.kind === 'model_effort') {
    return {
      typeLabel: '🧠 调整思考深度',
      impact: `会调整 ${sug.targetLabel || '@主对话'} 的思考深度`,
      expect: '确认后下一轮会按新深度思考',
      tone: 'var(--cui-accent-hi, var(--dnb-accent, #a5b4fc))',
      bg: 'var(--cui-accent-soft, rgba(99, 102, 241, 0.16))',
    }
  }
  if (sug.kind === 'goal_approval') {
    return {
      typeLabel: '🎯 申请确认完成目标',
      impact: '会把当前总目标标为已完成',
      expect: '确认后不再继续催着往下跑',
      tone: '#30d158',
      bg: 'rgba(48, 209, 88, 0.12)',
    }
  }
  if (sug.kind === 'guard_wall') {
    return {
      typeLabel: '🚧 新增自定义拦截规则',
      impact: `范围：${sug.targetLabel || '🌐 所有项目通用'}（触发规则会直接拦下）`,
      expect: '确认后生效，助手踩到规则时会被直接拦住',
      tone: '#f87171',
      bg: 'rgba(239, 68, 68, 0.13)',
    }
  }
  if (sug.kind === 'wall_removal') {
    const spec = (sug.wallRemovalSpec && typeof sug.wallRemovalSpec === 'object') ? sug.wallRemovalSpec : {}
    const actText = spec.action === 'remove' ? '永久删掉这条拦截规则' : '暂时停用这条拦截规则'
    return {
      typeLabel: '⚠️ 申请关闭自定义拦截规则（需你确认）',
      impact: `涉及：${spec.wallTitle || sug.targetLabel || '这条自定义拦截规则'}（所有模式都要你同意）`,
      expect: `同意后会${actText}，助手不能自己关闭`,
      tone: '#ef4444',
      bg: 'rgba(239, 68, 68, 0.18)',
    }
  }
  if (sug.kind === 'bound') {
    const colLabel = sug.boundField === 'allowed' ? '必须做' : (sug.boundField === 'notes' ? '注意' : '不要做')
    const repCount = Array.isArray(sug.replaces) ? sug.replaces.filter(Boolean).length : 0
    return {
      typeLabel: repCount > 0 ? `📝 合并规矩 (${repCount} 合 1)` : `📝 新增「${colLabel}」`,
      impact: sug.pinGlobal ? '📌 会固定为所有对话通用的规矩' : '只对当前这次对话生效',
      expect: repCount > 0 ? `会合并掉 ${repCount} 条零散规矩` : `会加入「${colLabel}」，提醒助手遵守`,
      tone: '#fbbf24',
      bg: 'rgba(245, 158, 11, 0.12)',
    }
  }
  if (sug.kind === 'support_request') {
    const spec = sug.supportSpec && typeof sug.supportSpec === 'object' ? sug.supportSpec : {}
    const cat = String(spec.category || 'resource')
    const actHint = cat === 'unblock_rule'
      ? `暂停误拦规则「${spec.wallTitle || spec.wallId || '拦截规则'}」并通知 @lead 继续`
      : (cat === 'auth' ? '确认授权/拍板并回传主对话' : '确认已补齐资源/条件并通知主对话')
    return {
      typeLabel: '🧰 请求支持',
      impact: actHint,
      expect: '正反馈通道：点击执行后会立刻通知主对话继续推进',
      tone: 'var(--cui-accent, var(--dnb-accent))',
      bg: 'rgba(10, 132, 255, 0.14)',
    }
  }
  if (sug.kind === 'advice') {
    const tgt = resolveSuggestionTargetLabel(sug) || '主对话'
    return {
      typeLabel: '💡 行动建议',
      impact: tgt === '主对话' ? '发给主对话参考' : `发给 @${tgt} 参考`,
      expect: '按建议调整方向或补上漏掉的检查',
      tone: 'var(--dnb-accent)',
      bg: 'rgba(10, 132, 255, 0.12)',
    }
  }
  const tgt = resolveSuggestionTargetLabel(sug) || '主对话'
  return {
    typeLabel: '✦ 协作建议',
    impact: `${tgt === '主对话' ? '发给主对话的' : `发给 @${tgt} 的`}${sug.mode === 'steer' ? '插话提示' : '后续消息'}`,
    expect: '确认后会发给对方，并更新进度',
    tone: 'var(--dnb-accent)',
    bg: 'rgba(10, 132, 255, 0.10)',
  }
}

export function SuggestionBanner({ view }) {
  const rawSuggestions = (view.secView && Array.isArray(view.secView.suggestions))
    ? view.secView.suggestions.filter(s => s && s.status === 'pending')
    : []
  const rankSug = s => ((s.kind === 'goal_approval' || s.kind === 'wall_removal' || s.kind === 'support_request') ? 0 : (s.kind === 'bound' || s.kind === 'guard_wall') ? 1 : 2)
  const suggestions = [...rawSuggestions].sort((a, b) => rankSug(a) - rankSug(b))
  const [expandedId, setExpandedId] = React.useState('')
  const [unselectedIds, setUnselectedIds] = React.useState({})
  const [showAllSugs, setShowAllSugs] = React.useState(false)

  if (!suggestions.length) return null
  const maxDefaultSugs = 2
  const cappedSuggestions = suggestions.slice(0, 6)
  const visibleSuggestions = showAllSugs ? cappedSuggestions : cappedSuggestions.slice(0, maxDefaultSugs)
  const hiddenSugCount = Math.max(0, cappedSuggestions.length - maxDefaultSugs)

  const selectedList = suggestions.filter(s => !unselectedIds[s.id])
  const selectedGoalCount = selectedList.filter(s => s.kind === 'goal_approval').length
  const selectedNonGoalCount = selectedList.length - selectedGoalCount
  const canExecuteCount = selectedList.length

  const toggleSelect = (id) => {
    setUnselectedIds(prev => {
      const next = { ...prev }
      if (next[id]) delete next[id]
      else next[id] = true
      return next
    })
  }

  return h(
    'div',
    { className: 'dnb-sug-group' },
    // Unified single top action bar
    h(
      'div',
      { className: 'dnb-sug-top' },
      h(
        'div',
        { style: { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flexWrap: 'wrap' } },
        h('span', { style: { fontSize: 12, fontWeight: 700, color: 'var(--dnb-text)' } },
          `💡 行动建议 (${suggestions.length})`),
        h('span', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)' } },
          `已选 ${canExecuteCount}/${suggestions.length} 项，点右侧一起执行`),
      ),
      h(
        'div',
        { style: { display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 } },
        h('button', {
          type: 'button',
          className: 'dnb-pill',
          style: { height: 26, padding: '0 9px', fontSize: 11, color: 'var(--dnb-text-3)' },
          disabled: Boolean(view.secBusy),
          title: '忽略上面所有建议',
          onClick: () => void dismissPendingSuggestions(suggestions),
        }, '全部忽略'),
        h('button', {
          type: 'button',
          className: 'dnb-primary-btn',
          style: { height: 26, padding: '0 12px', fontSize: 11.5, fontWeight: 700 },
          disabled: Boolean(view.secBusy) || canExecuteCount === 0,
          title: selectedGoalCount > 0 && selectedNonGoalCount > 0
            ? '按当前权限与红线执行选中建议（含完成确认）'
            : '按当前权限与红线执行选中建议',
          onClick: () => void executePendingSuggestions({
            ids: selectedList.map(s => s.id),
            includeGoalApproval: selectedGoalCount > 0,
          }),
        }, view.secBusy ? '执行中…' : `▶ 执行建议 (${canExecuteCount})`),
      ),
    ),

    // Read-only informative suggestion items (NO per-item execute buttons)
    visibleSuggestions.map(sug => {
      const meta = describeSuggestionMeta(sug)
      const isChecked = !unselectedIds[sug.id]
      const openDraft = expandedId === sug.id
      const replacesList = Array.isArray(sug.replaces) ? sug.replaces.filter(Boolean) : []
      const statusLabel = sug.status === 'applied' ? '已执行' : (sug.status === 'dismissed' ? '已忽略' : '待执行')

      return h(
        'div',
        {
          key: sug.id,
          className: 'dnb-sug-card',
          style: {
            borderColor: isChecked ? undefined : 'var(--dnb-border)',
            opacity: isChecked ? 1 : 0.72,
          },
        },
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 4 } },
          h(
            'label',
            { style: { display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, cursor: 'pointer', flex: 1 } },
            h('input', {
              type: 'checkbox',
              checked: isChecked,
              onChange: () => toggleSelect(sug.id),
            }),
            h('span', {
              className: 'dnb-tag',
              style: { color: meta.tone, background: meta.bg, fontSize: 10.5, fontWeight: 700 },
            }, meta.typeLabel),
            (() => {
              const tgt = (sug.kind === 'advice' || DIRTY_SUGGESTION_TARGET_RE.test(String(sug.targetLabel || '').trim()))
                ? resolveSuggestionTargetLabel(sug)
                : (sug.targetLabel ? shortAgentName(sug.targetLabel, true) : '')
              if (!tgt) return null
              const badgeText = tgt === '主对话' ? '→ 主对话' : '@' + tgt
              return h('span', { className: 'dnb-tag', style: { fontSize: 10.5 } }, badgeText)
            })(),
            h('span', { className: 'dnb-tag', style: { fontSize: 10, color: 'var(--dnb-text-2)' } }, statusLabel),
          ),
          h(
            'div',
            { style: { display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 } },
            sug.draftText
              ? h('button', {
                  type: 'button',
                  className: 'dnb-mini-btn',
                  onClick: () => setExpandedId(openDraft ? '' : sug.id),
                }, openDraft ? '收起' : '详情')
              : null,
            h('button', {
              type: 'button',
              className: 'dnb-icon-btn',
              style: { width: 20, height: 20 },
              title: '忽略这条建议',
              onClick: () => void decideSuggestion(sug, 'dismiss'),
            }, h(Icon, { name: 'x', size: 12 })),
          ),
        ),
        h('div', {
          className: openDraft ? 'dnb-sug-title dnb-sug-title-full' : 'dnb-sug-title',
          title: sug.title,
        }, sug.title),
        sug.reason
          ? h('div', {
              className: openDraft ? 'dnb-sug-reason dnb-sug-reason-full' : 'dnb-sug-reason',
              title: sug.reason,
            }, '原因：' + sug.reason)
          : null,
        h(
          'div',
          { className: 'dnb-sug-meta-row' },
          h('span', { className: 'dnb-tag', style: { fontSize: 10.5 } }, meta.impact),
          h('span', { className: 'dnb-tag', style: { fontSize: 10.5 } }, meta.expect),
        ),
        replacesList.length > 0
          ? h('div', { style: { fontSize: 10.5, color: 'var(--dnb-text-3)', marginTop: 4 } },
              `会合并这 ${replacesList.length} 条旧规则：` + replacesList.slice(0, 3).map(r => '「' + clampTitle(r, 14) + '」').join('、'))
          : null,
        openDraft && sug.draftText
          ? h('div', {
              style: {
                padding: '6px 9px',
                marginTop: 6,
                borderRadius: 8,
                background: 'var(--dnb-card)',
                border: '1px solid var(--dnb-border)',
                fontSize: 11.5,
                color: 'var(--dnb-text-2)',
                whiteSpace: 'pre-wrap',
              },
            }, renderStructuredText(sug.draftText))
          : null,
      )
    }),
    hiddenSugCount > 0
      ? h('button', {
          type: 'button',
          className: 'dnb-mini-btn',
          style: { alignSelf: 'center', fontSize: 11 },
          onClick: () => setShowAllSugs(v => !v),
        }, showAllSugs ? '收起多余建议 ▴' : `展开其余 ${hiddenSugCount} 条建议 ▾`)
      : null,
  )
}

