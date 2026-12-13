/**
 * src/client/v3/item-renderers.js — 4 套完全独立的记忆与资料条目 React 组件 (`CuiMemoryListRenderer` / `CuiDocsListRenderer`)
 *
 * 定位差异与视觉形态分离：
 *   - **记忆 (`CuiMemoryListRenderer`)**：随身轻便签 / 脉络碎记（仅助手私密，记大概细节与偏好）
 *     左侧细脉络色条 + 紧凑轻盈行 + 右侧微缩活力条 + 展开带「⤒ 沉淀为档案」按钮。
 *   - **资料 (`CuiDocsListRenderer`)**：工程经验卷宗 / 避坑手册（可递主对话复用）
 *     明显双层结构：顶部卷宗眉条（Wiki/桌面/全局/本局徽标 + 标签 + 快捷「↗ 递主对话」）+ 加粗标题 + 2 行摘要 + 元数据行。
 *
 * 四套独立组件架构：
 *   1. `slate`    (`原生简约`): 轻便签 vs 实感档案文件夹卡
 *   2. `linen` (`温润纸感`): 零外框发丝碎记 vs 典籍书目双层清单
 *   3. `glass`      (`晨雾琉璃`): 云母轻卡 + 终端舱 vs 双层文件舱
 *   4. `prism`     (`星夜幻想`): 零缝脉冲行 vs 零缝光学档案矩阵
 */

import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'
import { clampTitle, timeLabel } from '../utils.js'
import { cuiSplitMemoryText, CUI_DEFAULT_THEME } from './themes.js'
import { CuiMarkdownBody, cuiStripMarkdownPreview } from './markdown.js'
import { Icon } from '../components/common.js'

const CUI_MEM_BUCKET_META = {
  preference: {
    key: 'preference',
    labelZh: '偏好与禁忌',
    labelEn: 'Preferences',
    color: '#8f9df8',
    code: 'PREF',
  },
  bond: {
    key: 'bond',
    labelZh: '相处默契',
    labelEn: 'Rapport',
    color: '#e6b865',
    code: 'BOND',
  },
  clue: {
    key: 'clue',
    labelZh: '随手线索',
    labelEn: 'Quick Clues',
    color: '#58c9a8',
    code: 'CLUE',
  },
}

export function cuiMemBucket(rawCat) {
  if (rawCat === 'bond' || rawCat === 'vibe') return 'bond'
  if (rawCat === 'decision' || rawCat === 'lesson' || rawCat === 'clue') return 'clue'
  return 'preference'
}

export function cuiMemBucketMeta(bucket) {
  return CUI_MEM_BUCKET_META[cuiMemBucket(bucket)]
}

function cuiSafeCat(category) {
  return cuiMemBucket(category)
}

function cuiPrismCatCode(cat) {
  return cuiMemBucketMeta(cat).code
}

function cuiVitalityPct(it) {
  const raw = Number(it && it.vitality)
  if (!Number.isFinite(raw) || raw <= 0) return it && it.pinned ? 100 : 72
  return Math.max(12, Math.min(100, Math.round(raw)))
}

function cuiVitalityLevel(pct) {
  if (pct < 35) return 'low'
  if (pct < 60) return 'orange'
  if (pct < 80) return 'yellow'
  return 'high'
}

function cuiVitalityLevelLabel(level) {
  if (level === 'low') return bi('低活跃', 'Low')
  if (level === 'orange') return bi('偏低', 'Fading')
  if (level === 'yellow') return bi('中等活跃', 'Warm')
  return bi('高活跃', 'Fresh')
}

function cuiDocKindLabel(it) {
  if (it && it.dossierKind === 'wiki') return bi('Wiki 手册', 'Wiki')
  if (it && it.takenOut) return bi('桌面在用', 'On Desk')
  if (it && it._scope === 'global') return bi('全局经验', 'Global')
  return bi('本局档案', 'Session')
}

function cuiDocKindTip(it) {
  if (it && it.dossierKind === 'wiki') {
    return {
      title: bi('Wiki 专题手册', 'Compiled Topic Wiki'),
      meta: bi('专题合集', 'Synthesized'),
      text: bi('同类经验自动汇总的专题手册。', 'Synthesized from multiple dossiers into one topic handbook.'),
    }
  }
  if (it && it.takenOut) {
    return {
      title: bi('桌面在用资料', 'Pinned to Active Desk'),
      meta: bi('主对话自动可读', 'In @lead Prompt'),
      text: bi('已置顶桌面，主对话每轮可见，用完可撤回。', 'Pinned on Desk so @lead sees it every turn. Unpin when done.'),
    }
  }
  if (it && it._scope === 'global') {
    return {
      title: bi('全局工程经验', 'Global Engineering Archive'),
      meta: bi('跨项目通用', 'Cross-Repo'),
      text: bi('跨项目复用的排障经验与避坑清单，平时占 0 字节。', 'Reusable across all repos; 0-byte until pinned or relayed.'),
    }
  }
  return {
    title: bi('本局项目档案', 'Session Project Archive'),
    meta: bi('当前会话', 'This Chat'),
    text: bi('仅跟随当前会话或仓库的坐标、断点与临时契约，不污染其他项目。', 'Scoped to this conversation/workspace only.'),
  }
}

function cuiDocPrismCode(it) {
  if (it && it.dossierKind === 'wiki') return 'WIKI'
  if (it && it.takenOut) return 'DESK'
  return it && it._scope === 'global' ? 'GLOB' : 'SESS'
}

function cuiDocTagsList(it) {
  const arr = Array.isArray(it && it.tags) ? it.tags.filter(Boolean) : []
  return arr.slice(0, 2)
}

function cuiExtractDocContent(it, detail) {
  const rawPreview = String(it.summary || it.hookCue || (Array.isArray(it.pointPreviews) && it.pointPreviews[0]) || '').trim()
  const preview = cuiStripMarkdownPreview(rawPreview)
  const pts = Array.isArray(detail && detail.points) ? detail.points : []
  const fullText = (detail && detail.body)
    || (pts.length > 0 ? pts.map((p, idx) => `${idx + 1}. ${p.title || ''}${p.detail ? `\n   ${p.detail}` : (p.cue ? `\n   ${p.cue}` : '')}`).join('\n') : '')
    || rawPreview
    || bi('暂无正文内容，点击下方编辑补全。', 'No body text yet.')
  const ptsCount = pts.length || Number(it.pointCount || 0) || (Array.isArray(it.pointPreviews) ? it.pointPreviews.length : 0)
  return { preview, fullText, ptsCount }
}

function cuiBuildMemoryMetaStamp(it) {
  const datePart = it.date || it.lastActive || ''
  const vitPart = it.vitality ? `${Math.round(it.vitality)}%` : ''
  return [datePart, vitPart].filter(Boolean).join(' · ')
}

function cuiRenderVitalMeter(it, cat) {
  const pct = cuiVitalityPct(it)
  const level = cuiVitalityLevel(pct)
  return h(
    'span',
    {
      className: 'cui-mem-vital',
      'data-level': level,
      'data-cui-tip-title': bi(`艾宾浩斯活力度 ${pct}% · ${cuiVitalityLevelLabel(level)}`, `Ebbinghaus Vitality ${pct}% · ${cuiVitalityLevelLabel(level)}`),
      'data-cui-tip-meta': it && it.pinned ? bi('已常驻锁定', 'Pinned 100%') : bi('随时间自然衰减', 'Natural Decay'),
      'data-cui-tip': bi('按近期使用频率衰减，点「设为常驻」可永久锁定。', 'Reinforces with reuse and gently fades over time; pin to keep at 100%.'),
    },
    h('span', {
      className: 'cui-mem-vital-fill',
      'data-level': level,
      'data-cat': cat,
      style: { width: `${pct}%` },
    }),
  )
}

function cuiRenderDocQuickRelay(it, onRelay, linkStyle = false) {
  return h('button', {
    type: 'button',
    className: linkStyle ? 'cui-ed-link-btn cui-doc-relay-mini' : 'cui-doc-relay-mini',
    'data-cui-tip-title': bi('立即递给主对话', 'Relay Playbook to @lead'),
    'data-cui-tip-meta': bi('按需单次注入', 'On-Demand'),
    'data-cui-tip': bi('单次发给主对话参考，不占桌面名额。', 'Send to @lead for the current task without taking Desk quota.'),
    onClick: e => {
      e.stopPropagation()
      onRelay(it)
    },
  }, bi('↗ 递主对话', '↗ Relay'))
}

function cuiRenderDocRibbonActions(it, { onRelay, onToggleDesktop, isBoundSession = false, linkStyle = false }) {
  const pinned = Boolean(it && it.takenOut)
  return h(
    'div',
    { className: 'cui-doc-ribbon-actions', onClick: e => e.stopPropagation() },
    onToggleDesktop
      ? h('button', {
          type: 'button',
          className: linkStyle ? 'cui-ed-link-btn cui-doc-desk-mini' : 'cui-doc-desk-mini',
          'data-cui-doc-desk-btn': '1',
          'data-pinned': pinned ? '1' : '0',
          disabled: !pinned && !isBoundSession,
          'data-cui-tip-title': pinned ? bi('从认知桌面撤回', 'Remove from Cognitive Desk') : bi('放上认知桌面', 'Pin to Cognitive Desk'),
          'data-cui-tip-meta': pinned ? bi('主对话自动可见中', 'Active on Desk') : bi('常驻热存 (≤6 份)', 'Hot Context (Cap 6)'),
          'data-cui-tip': pinned
            ? bi('点击将这份资料撤回档案柜，立即释放桌面名额。', 'Unpin from Cognitive Desk to free context quota.')
            : bi('放到桌面后主对话每轮自动看到它，适合当前任务反复对照。', 'Pin to Cognitive Desk so @lead sees it automatically every turn.'),
          onClick: e => {
            e.stopPropagation()
            onToggleDesktop(it)
          },
        },
          h(Icon, { name: 'pin', size: 10.5 }),
          pinned ? bi('已在桌', 'On Desk') : bi('上桌', 'Pin'))
      : null,
    cuiRenderDocQuickRelay(it, onRelay, linkStyle),
  )
}

/* ============================================================================
 * MEMORY LIST RENDERERS (轻便签 / 脉络碎记 — 4 distinct React structures)
 * ============================================================================ */

function cuiRenderMemoryEditor({ editDraft, savingEdit, onChangeDraft, onCancelEdit, onSaveEdit, it, linkStyle = false }) {
  return h(
    React.Fragment,
    null,
    h('textarea', {
      className: 'cui-well-textarea',
      value: editDraft,
      onChange: e => onChangeDraft(e.target.value),
    }),
    h(
      'div',
      { className: 'cui-btn-group', style: { justifyContent: 'flex-end' } },
      h('button', {
        type: 'button',
        className: linkStyle ? 'cui-ed-link-btn' : 'cui-btn',
        onClick: onCancelEdit,
      }, bi('取消', 'Cancel')),
      h('button', {
        type: 'button',
        className: 'cui-btn',
        'data-tone': 'primary',
        disabled: !editDraft.trim() || savingEdit,
        onClick: () => void onSaveEdit(it),
      }, savingEdit ? bi('保存中…', 'Saving…') : bi('保存', 'Save')),
    ),
  )
}

export function CuiMemoryListRenderer({
  themeId = CUI_DEFAULT_THEME,
  items = [],
  expandedId = '',
  editId = '',
  editDraft = '',
  savingEdit = false,
  writable = true,
  canWorkspaceScope = false,
  onToggleExpand,
  onStartEdit,
  onCancelEdit,
  onChangeDraft,
  onSaveEdit,
  onTogglePin,
  onToggleScope,
  onPromoteToArchive,
  onForget,
}) {
  if (themeId === 'linen') {
    return h(
      'div',
      { className: 'cui-ed-stream cui-mem-stream' },
      items.map((it, idx) => {
        const cardId = it.id || `mem-${idx}`
        const isExpanded = expandedId === cardId
        const isEditing = editId === cardId
        const cat = cuiSafeCat(it.category)
        const cm = cuiMemBucketMeta(cat)
        const parsed = cuiSplitMemoryText(it.text || it.preview || '', it.title || '')
        const stamp = cuiBuildMemoryMetaStamp(it)

        return h(
          'article',
          { key: cardId, className: 'cui-ed-entry cui-mem-ed-note', 'data-expanded': isExpanded ? '1' : '0' },
          h(
            'div',
            {
              className: 'cui-ed-entry-head',
              onClick: () => { if (!isEditing) onToggleExpand(cardId) },
            },
            h(
              'div',
              { className: 'cui-ed-entry-kicker', style: { justifyContent: 'space-between' } },
              h(
                'div',
                { style: { display: 'inline-flex', alignItems: 'center', gap: 6 } },
                h('span', { className: 'cui-ed-kicker-dot', 'data-cat': cat }),
                h('span', { className: 'cui-ed-kicker-label' }, bi(cm.labelZh, cm.labelEn)),
                it.scope === 'workspace'
                  ? h('span', {
                      className: 'cui-ed-pin-badge',
                      'data-cui-tip-title': bi('项目工作区记忆', 'Project Workspace Memory'),
                      'data-cui-tip': bi('仅对当前项目生效，切换工作区自动隔离。', 'Scoped to this project workspace only.'),
                    }, bi('本项目', 'Project'))
                  : null,
                it.pinned
                  ? h('span', {
                      className: 'cui-ed-pin-badge',
                      'data-cui-tip-title': bi('常驻优先记忆', 'Pinned Memory'),
                      'data-cui-tip': bi('已锁定活力度 100%，每次助手交流都会优先带上它。', 'Locked at 100% vitality for Chief prompts.'),
                    }, bi('常驻', 'Pinned'))
                  : null,
              ),
              cuiRenderVitalMeter(it, cat),
            ),
            h('div', { className: 'cui-ed-entry-title cui-mem-note-title' }, parsed.title),
            !isExpanded && parsed.preview
              ? h('div', { className: 'cui-ed-entry-preview' }, cuiStripMarkdownPreview(parsed.preview))
              : null,
          ),
          isExpanded
            ? h(
                'div',
                { className: 'cui-ed-quote-drawer', onClick: e => e.stopPropagation() },
                isEditing
                  ? cuiRenderMemoryEditor({ editDraft, savingEdit, onChangeDraft, onCancelEdit, onSaveEdit, it, linkStyle: true })
                  : h(
                      React.Fragment,
                      null,
                      h(CuiMarkdownBody, {
                        text: parsed.full,
                        className: 'cui-ed-quote-body',
                        dedupeTitle: parsed.title,
                      }),
                      h(
                        'div',
                        { className: 'cui-ed-quote-foot' },
                        h(
                          'div',
                          { className: 'cui-ed-link-group' },
                          h('button', {
                            type: 'button',
                            className: 'cui-ed-link-btn',
                            'data-active': it.pinned ? '1' : '0',
                            disabled: !writable,
                            'data-cui-tip-title': it.pinned ? bi('取消常驻锁定', 'Unpin Memory') : bi('设为常驻记忆', 'Pin Memory'),
                            'data-cui-tip': bi('常驻后活力度固定 100% 并优先置顶，不随艾宾浩斯曲线淡出。', 'Lock at 100% vitality and keep pinned at the top.'),
                            onClick: () => void onTogglePin(it),
                          }, it.pinned ? bi('✓ 常驻中', '✓ Pinned') : bi('设为常驻', 'Pin')),
                          writable && canWorkspaceScope && typeof onToggleScope === 'function'
                            ? h('button', {
                                type: 'button',
                                className: 'cui-ed-link-btn',
                                onClick: () => void onToggleScope(it),
                              }, it.scope === 'workspace' ? bi('→ 升为全局', '→ Global') : bi('→ 移入本项目', '→ Project'))
                            : null,
                          cat === 'clue' && typeof onPromoteToArchive === 'function'
                            ? h('button', {
                                type: 'button',
                                className: 'cui-ed-link-btn',
                                'data-cui-tip-title': bi('升级为共享资料', 'Promote to Global Doc'),
                                'data-cui-tip-meta': bi('记忆 → 资料', 'Memory → Docs'),
                                'data-cui-tip': bi('复制到「资料 → 全局经验」供主对话复用（原记忆保留）。', 'Copy this verified clue to Global Docs for @lead reuse (source memory kept).'),
                                onClick: () => void onPromoteToArchive(it),
                              }, bi('⤒ 沉淀为资料', '⤒ To Docs'))
                            : null,
                          writable
                            ? h('button', {
                                type: 'button',
                                className: 'cui-ed-link-btn',
                                onClick: () => onStartEdit(cardId, parsed.full),
                              }, bi('编辑', 'Edit'))
                            : null,
                          writable
                            ? h('button', {
                                type: 'button',
                                className: 'cui-ed-link-btn',
                                'data-tone': 'danger',
                                onClick: () => void onForget(it),
                              }, bi('忘掉', 'Forget'))
                            : null,
                        ),
                        stamp ? h('span', { className: 'cui-ed-stamp' }, stamp) : null,
                      ),
                    ),
              )
            : null,
        )
      }),
    )
  }

  if (themeId === 'glass') {
    return h(
      'div',
      { className: 'cui-cdx-list cui-mem-list' },
      items.map((it, idx) => {
        const cardId = it.id || `mem-${idx}`
        const isExpanded = expandedId === cardId
        const isEditing = editId === cardId
        const cat = cuiSafeCat(it.category)
        const cm = cuiMemBucketMeta(cat)
        const parsed = cuiSplitMemoryText(it.text || it.preview || '', it.title || '')
        const stamp = cuiBuildMemoryMetaStamp(it)

        return h(
          'div',
          { key: cardId, className: 'cui-cdx-card cui-mem-note', 'data-cat': cat, 'data-expanded': isExpanded ? '1' : '0' },
          h(
            'div',
            { className: 'cui-cdx-card-head cui-mem-note-head', onClick: () => { if (!isEditing) onToggleExpand(cardId) } },
            h('span', { className: 'cui-mem-stem', 'data-cat': cat, 'aria-hidden': 'true' }),
            h(
              'div',
              { className: 'cui-mem-note-main' },
              h(
                'div',
                { className: 'cui-cdx-card-top' },
                h('div', { className: 'cui-cdx-card-title cui-mem-note-title' }, parsed.title),
                h(
                  'div',
                  { className: 'cui-card-meta' },
                  cuiRenderVitalMeter(it, cat),
                  it.scope === 'workspace'
                    ? h('span', { className: 'cui-ed-pin-badge' }, bi('本项目', 'Project'))
                    : null,
                  h('span', { className: 'cui-mem-cat-txt', 'data-cat': cat }, bi(cm.labelZh, cm.labelEn)),
                  it.pinned
                    ? h('span', {
                        className: 'cui-pin-dot',
                        'data-cui-tip-title': bi('常驻优先记忆', 'Pinned Memory'),
                        'data-cui-tip': bi('已锁定活力度 100%，每次助手交流都会优先带上它。', 'Locked at 100% vitality for Chief prompts.'),
                      })
                    : null,
                ),
              ),
              !isExpanded && parsed.preview
                ? h('div', { className: 'cui-cdx-card-preview' }, cuiStripMarkdownPreview(parsed.preview))
                : null,
            ),
          ),
          isExpanded
            ? h(
                'div',
                { className: 'cui-cdx-pane', onClick: e => e.stopPropagation() },
                h(
                  'div',
                  { className: 'cui-cdx-pane-head' },
                  h('span', { className: 'cui-cdx-pane-label' }, it.pinned ? 'PINNED CLUE' : 'MEMORY CLUE'),
                  h('span', { className: 'cui-cdx-pane-meta' }, stamp || bi(cm.labelZh, cm.labelEn)),
                ),
                h(
                  'div',
                  { className: 'cui-cdx-pane-body' },
                  isEditing
                    ? cuiRenderMemoryEditor({ editDraft, savingEdit, onChangeDraft, onCancelEdit, onSaveEdit, it })
                    : h(CuiMarkdownBody, {
                        text: parsed.full,
                        className: 'cui-well-body',
                        style: { fontFamily: 'var(--cui-font-sans)' },
                        dedupeTitle: parsed.title,
                      }),
                ),
                !isEditing
                  ? h(
                      'div',
                      { className: 'cui-cdx-pane-foot' },
                      h('button', {
                        type: 'button',
                        className: 'cui-btn',
                        'data-tone': it.pinned ? 'amber' : undefined,
                        disabled: !writable,
                        'data-cui-tip-title': it.pinned ? bi('取消常驻锁定', 'Unpin Memory') : bi('设为常驻记忆', 'Pin Memory'),
                        'data-cui-tip': bi('常驻后活力度固定 100% 并优先置顶，不随艾宾浩斯曲线淡出。', 'Lock at 100% vitality and keep pinned at the top.'),
                        onClick: () => void onTogglePin(it),
                      }, it.pinned ? bi('✓ 常驻中', '✓ Pinned') : bi('设为常驻', 'Pin')),
                      writable && canWorkspaceScope && typeof onToggleScope === 'function'
                        ? h('button', {
                            type: 'button',
                            className: 'cui-btn',
                            onClick: () => void onToggleScope(it),
                          }, it.scope === 'workspace' ? bi('→ 升为全局', '→ Global') : bi('→ 移入本项目', '→ Project'))
                        : null,
                      cat === 'clue' && typeof onPromoteToArchive === 'function'
                        ? h('button', {
                            type: 'button',
                            className: 'cui-btn',
                            'data-tone': 'cyan',
                            'data-cui-tip-title': bi('升级为共享资料', 'Promote to Global Doc'),
                            'data-cui-tip-meta': bi('记忆 → 资料', 'Memory → Docs'),
                            'data-cui-tip': bi('复制到「资料 → 全局经验」供主对话复用（原记忆保留）。', 'Copy this verified clue to Global Docs for @lead reuse (source memory kept).'),
                            onClick: () => void onPromoteToArchive(it),
                          }, bi('⤒ 沉淀为资料', '⤒ To Docs'))
                        : null,
                      writable
                        ? h('button', {
                            type: 'button',
                            className: 'cui-btn',
                            onClick: () => onStartEdit(cardId, parsed.full),
                          }, bi('编辑', 'Edit'))
                        : null,
                      writable
                        ? h('button', {
                            type: 'button',
                            className: 'cui-btn',
                            'data-tone': 'danger',
                            onClick: () => void onForget(it),
                          }, bi('忘掉', 'Forget'))
                        : null,
                    )
                  : null,
              )
            : null,
        )
      }),
    )
  }

  if (themeId === 'prism') {
    return h(
      'div',
      { className: 'cui-prm-bento cui-mem-bento' },
      items.map((it, idx) => {
        const cardId = it.id || `mem-${idx}`
        const isExpanded = expandedId === cardId
        const isEditing = editId === cardId
        const cat = cuiSafeCat(it.category)
        const cm = cuiMemBucketMeta(cat)
        const parsed = cuiSplitMemoryText(it.text || it.preview || '', it.title || '')

        return h(
          'div',
          { key: cardId, className: 'cui-prm-row', 'data-expanded': isExpanded ? '1' : '0' },
          h(
            'div',
            { className: 'cui-prm-row-head', onClick: () => { if (!isEditing) onToggleExpand(cardId) } },
            h('span', { className: 'cui-prm-micro-badge', 'data-cat': cat }, cuiPrismCatCode(cat)),
            h(
              'div',
              { className: 'cui-prm-row-main' },
              h('div', { className: 'cui-prm-row-title' }, parsed.title),
              !isExpanded && parsed.preview
                ? h('div', { className: 'cui-prm-row-preview' }, cuiStripMarkdownPreview(parsed.preview))
                : null,
            ),
            h(
              'div',
              { className: 'cui-card-meta' },
              cuiRenderVitalMeter(it, cat),
              it.scope === 'workspace'
                ? h('span', { className: 'cui-ed-pin-badge' }, bi('本项目', 'Project'))
                : null,
              h('span', { style: { fontSize: 10, color: 'var(--cui-faint)' } }, bi(cm.labelZh, cm.labelEn)),
              it.pinned ? h('span', { className: 'cui-pin-dot', title: bi('常驻优先注入', 'Pinned') }) : null,
            ),
          ),
          isExpanded
            ? h(
                'div',
                { className: 'cui-prm-drawer', onClick: e => e.stopPropagation() },
                h('div', { className: 'cui-prm-spectrum-line', 'aria-hidden': 'true' }),
                isEditing
                  ? cuiRenderMemoryEditor({ editDraft, savingEdit, onChangeDraft, onCancelEdit, onSaveEdit, it })
                  : h(
                      React.Fragment,
                      null,
                      h(CuiMarkdownBody, {
                        text: parsed.full,
                        className: 'cui-well-body',
                        dedupeTitle: parsed.title,
                      }),
                      h(
                        'div',
                        { className: 'cui-prm-kv-row' },
                        h('span', { className: 'cui-prm-kv' }, h('b', null, 'SCOPE'), it.scope === 'workspace' ? 'PROJECT' : 'GLOBAL'),
                        h('span', { className: 'cui-prm-kv' }, h('b', null, 'MODE'), it.pinned ? 'PINNED' : 'CLUE'),
                        h('span', { className: 'cui-prm-kv' }, h('b', null, 'VITAL'), `${cuiVitalityPct(it)}%`),
                      ),
                      h(
                        'div',
                        { className: 'cui-btn-group', style: { marginTop: 6 } },
                        h('button', {
                          type: 'button',
                          className: 'cui-btn',
                          'data-tone': it.pinned ? 'amber' : undefined,
                          disabled: !writable,
                          'data-cui-tip-title': it.pinned ? bi('取消常驻锁定', 'Unpin Memory') : bi('设为常驻记忆', 'Pin Memory'),
                          'data-cui-tip': bi('常驻后活力度固定 100% 并优先置顶，不随艾宾浩斯曲线淡出。', 'Lock at 100% vitality and keep pinned at the top.'),
                          onClick: () => void onTogglePin(it),
                        }, it.pinned ? bi('✓ 常驻中', '✓ Pinned') : bi('设为常驻', 'Pin')),
                        writable && canWorkspaceScope && typeof onToggleScope === 'function'
                          ? h('button', {
                              type: 'button',
                              className: 'cui-btn',
                              onClick: () => void onToggleScope(it),
                            }, it.scope === 'workspace' ? bi('→ 升为全局', '→ Global') : bi('→ 移入本项目', '→ Project'))
                          : null,
                        cat === 'clue' && typeof onPromoteToArchive === 'function'
                          ? h('button', {
                              type: 'button',
                              className: 'cui-btn',
                              'data-tone': 'cyan',
                              'data-cui-tip-title': bi('升级为共享资料', 'Promote to Global Doc'),
                              'data-cui-tip-meta': bi('记忆 → 资料', 'Memory → Docs'),
                              'data-cui-tip': bi('复制到「资料 → 全局经验」供主对话复用（原记忆保留）。', 'Copy this verified clue to Global Docs for @lead reuse (source memory kept).'),
                              onClick: () => void onPromoteToArchive(it),
                            }, bi('⤒ 沉淀为资料', '⤒ To Docs'))
                          : null,
                        writable
                          ? h('button', {
                              type: 'button',
                              className: 'cui-btn',
                              onClick: () => onStartEdit(cardId, parsed.full),
                            }, bi('编辑', 'Edit'))
                          : null,
                        writable
                          ? h('button', {
                              type: 'button',
                              className: 'cui-btn',
                              'data-tone': 'danger',
                              onClick: () => void onForget(it),
                            }, bi('忘掉', 'Forget'))
                          : null,
                      ),
                    ),
              )
            : null,
        )
      }),
    )
  }

  // Classic Clean (原生简约：轻便签脉络流)
  return h(
    'div',
    { className: 'cui-list cui-mem-list' },
    items.map((it, idx) => {
      const cardId = it.id || `mem-${idx}`
      const isExpanded = expandedId === cardId
      const isEditing = editId === cardId
      const cat = cuiSafeCat(it.category)
      const cm = cuiMemBucketMeta(cat)
      const parsed = cuiSplitMemoryText(it.text || it.preview || '', it.title || '')

      return h(
        'div',
        { key: cardId, className: 'cui-card cui-mem-note', 'data-cat': cat, 'data-expanded': isExpanded ? '1' : '0' },
        h(
          'div',
          { className: 'cui-card-head cui-mem-note-head', onClick: () => { if (!isEditing) onToggleExpand(cardId) } },
          h('span', { className: 'cui-mem-stem', 'data-cat': cat, 'aria-hidden': 'true' }),
          h(
            'div',
            { className: 'cui-mem-note-main' },
            h(
              'div',
              { className: 'cui-card-top' },
              h('div', { className: 'cui-card-title cui-mem-note-title' }, parsed.title),
              h(
                'div',
                { className: 'cui-card-meta' },
                cuiRenderVitalMeter(it, cat),
                it.scope === 'workspace'
                  ? h('span', { className: 'cui-ed-pin-badge' }, bi('本项目', 'Project'))
                  : null,
                h('span', { className: 'cui-mem-cat-txt', 'data-cat': cat }, bi(cm.labelZh, cm.labelEn)),
                it.pinned
                  ? h('span', {
                      className: 'cui-pin-dot',
                      'data-cui-tip-title': bi('常驻优先记忆', 'Pinned Memory'),
                      'data-cui-tip': bi('已锁定活力度 100%，每次助手交流都会优先带上它。', 'Locked at 100% vitality for Chief prompts.'),
                    })
                  : null,
              ),
            ),
            !isExpanded && parsed.preview
              ? h('div', { className: 'cui-card-preview' }, cuiStripMarkdownPreview(parsed.preview))
              : null,
          ),
        ),
        isExpanded
          ? h(
              'div',
              { className: 'cui-well-box', onClick: e => e.stopPropagation() },
              isEditing
                ? cuiRenderMemoryEditor({ editDraft, savingEdit, onChangeDraft, onCancelEdit, onSaveEdit, it })
                : h(
                    React.Fragment,
                    null,
                    h(CuiMarkdownBody, {
                      text: parsed.full,
                      className: 'cui-well-body',
                      dedupeTitle: parsed.title,
                    }),
                    h(
                      'div',
                      { className: 'cui-well-actions' },
                      h(
                        'div',
                        { className: 'cui-btn-group' },
                        h('button', {
                          type: 'button',
                          className: 'cui-btn',
                          'data-tone': it.pinned ? 'amber' : undefined,
                          disabled: !writable,
                          'data-cui-tip-title': it.pinned ? bi('取消常驻锁定', 'Unpin Memory') : bi('设为常驻记忆', 'Pin Memory'),
                          'data-cui-tip': bi('常驻后活力度固定 100% 并优先置顶，不随艾宾浩斯曲线淡出。', 'Lock at 100% vitality and keep pinned at the top.'),
                          onClick: () => void onTogglePin(it),
                        }, it.pinned ? bi('✓ 常驻中', '✓ Pinned') : bi('设为常驻', 'Pin')),
                        writable && canWorkspaceScope && typeof onToggleScope === 'function'
                          ? h('button', {
                              type: 'button',
                              className: 'cui-btn',
                              onClick: () => void onToggleScope(it),
                            }, it.scope === 'workspace' ? bi('→ 升为全局', '→ Global') : bi('→ 移入本项目', '→ Project'))
                          : null,
                        cat === 'clue' && typeof onPromoteToArchive === 'function'
                          ? h('button', {
                              type: 'button',
                              className: 'cui-btn',
                              'data-tone': 'cyan',
                              'data-cui-tip-title': bi('升级为共享资料', 'Promote to Global Doc'),
                              'data-cui-tip-meta': bi('记忆 → 资料', 'Memory → Docs'),
                              'data-cui-tip': bi('复制到「资料 → 全局经验」供主对话复用（原记忆保留）。', 'Copy this verified clue to Global Docs for @lead reuse (source memory kept).'),
                              onClick: () => void onPromoteToArchive(it),
                            }, bi('⤒ 沉淀为资料', '⤒ To Docs'))
                          : null,
                        writable
                          ? h('button', {
                              type: 'button',
                              className: 'cui-btn',
                              onClick: () => onStartEdit(cardId, parsed.full),
                            }, bi('编辑', 'Edit'))
                          : null,
                        writable
                          ? h('button', {
                              type: 'button',
                              className: 'cui-btn',
                              'data-tone': 'danger',
                              onClick: () => void onForget(it),
                            }, bi('忘掉', 'Forget'))
                          : null,
                      ),
                      h('span', { style: { fontSize: 10.5, fontFamily: 'var(--cui-font-mono)', color: 'var(--cui-faint)' } }, cuiBuildMemoryMetaStamp(it)),
                    ),
                  ),
            )
          : null,
      )
    }),
  )
}

/* ============================================================================
 * DOCS LIST RENDERERS (工程经验卷宗 / 避坑手册 — 4 distinct React structures)
 * ============================================================================ */

export function CuiDocsListRenderer({
  themeId = CUI_DEFAULT_THEME,
  docs = [],
  detailsMap = {},
  expandedId = '',
  isBoundSession = false,
  onToggleExpand,
  onRelay,
  onToggleDesktop,
  onEdit,
  onArchive,
}) {
  if (themeId === 'linen') {
    return h(
      'div',
      { className: 'cui-ed-stream cui-doc-ed-stream' },
      docs.map(it => {
        const key = `${it._scope}:${it.id}`
        const isExpanded = expandedId === key
        const detail = detailsMap && detailsMap[it.id]
        const { preview, fullText, ptsCount } = cuiExtractDocContent(it, detail)
        const cat = it.dossierKind === 'wiki' ? 'wiki' : (it.takenOut ? 'desktop' : it._scope)
        const kindTip = cuiDocKindTip(it)
        const tags = cuiDocTagsList(it)

        return h(
          'article',
          { key, className: 'cui-ed-entry cui-doc-ed-entry', 'data-cat': cat, 'data-expanded': isExpanded ? '1' : '0' },
          h(
            'div',
            { className: 'cui-ed-entry-head', onClick: () => onToggleExpand(it) },
            h(
              'div',
              { className: 'cui-doc-ribbon', 'data-flat': '1' },
              h(
                'div',
                { className: 'cui-doc-ribbon-left' },
                h('span', {
                  className: 'cui-doc-kind',
                  'data-cat': cat,
                  'data-cui-tip-title': kindTip.title,
                  'data-cui-tip-meta': kindTip.meta,
                  'data-cui-tip': kindTip.text,
                }, h('span', { className: 'cui-doc-kind-dot', 'data-cat': cat, 'aria-hidden': 'true' }), cuiDocKindLabel(it)),
                tags.map(tg => h('span', { key: tg, className: 'cui-doc-tag' }, `#${tg}`)),
              ),
              cuiRenderDocRibbonActions(it, { onRelay, onToggleDesktop, isBoundSession, linkStyle: true }),
            ),
            h('div', { className: 'cui-ed-entry-title cui-doc-title' }, it.title || bi('未命名经验档案', 'Untitled Playbook')),
            !isExpanded && preview ? h('div', { className: 'cui-doc-summary' }, preview) : null,
            (ptsCount > 0 || it.updatedAt)
              ? h('div', { className: 'cui-doc-footmeta' },
                  ptsCount > 0 ? h('span', null, bi(`${ptsCount} 条要点`, `${ptsCount} points`)) : null,
                  it.updatedAt ? h('span', null, timeLabel(it.updatedAt)) : null)
              : null,
          ),
          isExpanded
            ? h(
                'div',
                { className: 'cui-ed-quote-drawer', onClick: e => e.stopPropagation() },
                !detail && !preview
                  ? h('div', { style: { fontSize: 11.5, color: 'var(--cui-faint)' } }, bi('正在读取完整经验卷宗…', 'Loading playbook…'))
                  : h(CuiMarkdownBody, {
                      text: fullText,
                      className: 'cui-ed-quote-body',
                      dedupeTitle: it.title || '',
                      allowRawToggle: true,
                    }),
                h(
                  'div',
                  { className: 'cui-ed-quote-foot' },
                  h(
                    'div',
                    { className: 'cui-ed-link-group' },
                    h('button', {
                      type: 'button',
                      className: 'cui-ed-link-btn',
                      'data-active': '1',
                      'data-cui-tip-title': bi('递给主对话参考', 'Relay to @lead'),
                      'data-cui-tip': bi('单次递给主对话，不占常驻桌面名额。', 'Send to @lead once without taking Desk quota.'),
                      onClick: () => onRelay(it),
                    }, bi('递给主对话', 'Relay')),
                    h('button', {
                      type: 'button',
                      className: 'cui-ed-link-btn',
                      disabled: !it.takenOut && !isBoundSession,
                      'data-cui-tip-title': it.takenOut ? bi('从桌面撤回档案柜', 'Remove from Desk') : bi('摆上认知桌面', 'Pin to Active Desk'),
                      'data-cui-tip': bi('置顶到桌面，主对话每轮自动可见（上限 6 份）。', 'Pinned docs are auto-injected into @lead context every turn (cap 6).'),
                      onClick: () => onToggleDesktop(it),
                    }, it.takenOut ? bi('撤出桌面', 'Unpin') : bi('放上桌面', 'Pin Desk')),
                    h('button', {
                      type: 'button',
                      className: 'cui-ed-link-btn',
                      'data-cui-tip': bi('修改标题、标签、重要度或正文要点。', 'Edit title, tags, priority & body.'),
                      onClick: () => onEdit(it),
                    }, bi('编辑', 'Edit')),
                    h('button', {
                      type: 'button',
                      className: 'cui-ed-link-btn',
                      'data-cui-tip-title': bi('移入历史冷藏库', 'Archive to Cold Vault'),
                      'data-cui-tip': bi('移入冷藏不占视图，随时可搜回。', 'Move to cold storage for zero clutter; still searchable anytime.'),
                      onClick: () => onArchive(it),
                    }, bi('冷藏', 'Vault')),
                  ),
                  it.updatedAt ? h('span', { className: 'cui-ed-stamp' }, timeLabel(it.updatedAt)) : null,
                ),
              )
            : null,
        )
      }),
    )
  }

  if (themeId === 'glass') {
    return h(
      'div',
      { className: 'cui-cdx-list cui-doc-list' },
      docs.map(it => {
        const key = `${it._scope}:${it.id}`
        const isExpanded = expandedId === key
        const detail = detailsMap && detailsMap[it.id]
        const { preview, fullText, ptsCount } = cuiExtractDocContent(it, detail)
        const cat = it.dossierKind === 'wiki' ? 'wiki' : (it.takenOut ? 'desktop' : it._scope)
        const kindTip = cuiDocKindTip(it)
        const tags = cuiDocTagsList(it)

        return h(
          'div',
          { key, className: 'cui-cdx-card cui-doc-dossier', 'data-cat': cat, 'data-expanded': isExpanded ? '1' : '0' },
          h(
            'div',
            { className: 'cui-doc-ribbon', onClick: () => onToggleExpand(it) },
            h(
              'div',
              { className: 'cui-doc-ribbon-left' },
              h('span', { className: 'cui-doc-kind', 'data-cat': cat },
                h('span', { className: 'cui-doc-kind-dot', 'data-cat': cat, 'aria-hidden': 'true' }),
                cuiDocKindLabel(it)),
              tags.map(tg => h('span', { key: tg, className: 'cui-doc-tag' }, `#${tg}`)),
            ),
            cuiRenderDocRibbonActions(it, { onRelay, onToggleDesktop, isBoundSession, linkStyle: false }),
          ),
          h(
            'div',
            { className: 'cui-cdx-card-head', style: { paddingTop: 7 }, onClick: () => onToggleExpand(it) },
            h('div', { className: 'cui-cdx-card-title cui-doc-title' }, it.title || bi('未命名经验档案', 'Untitled Playbook')),
            !isExpanded && preview ? h('div', { className: 'cui-doc-summary' }, preview) : null,
            (ptsCount > 0 || it.updatedAt)
              ? h('div', { className: 'cui-doc-footmeta' },
                  ptsCount > 0 ? h('span', null, bi(`${ptsCount} 条要点`, `${ptsCount} pts`)) : null,
                  it.updatedAt ? h('span', null, timeLabel(it.updatedAt)) : null)
              : null,
          ),
          isExpanded
            ? h(
                'div',
                { className: 'cui-cdx-pane', onClick: e => e.stopPropagation() },
                h(
                  'div',
                  { className: 'cui-cdx-pane-head' },
                  h('span', { className: 'cui-cdx-pane-label' }, cuiDocPrismCode(it) + ' PLAYBOOK'),
                  h('span', { className: 'cui-cdx-pane-meta' }, it.updatedAt ? timeLabel(it.updatedAt) : cuiDocKindLabel(it)),
                ),
                h(
                  'div',
                  { className: 'cui-cdx-pane-body' },
                  !detail && !preview
                    ? h('div', { style: { fontSize: 11.5, color: 'var(--cui-faint)' } }, bi('正在读取完整经验卷宗…', 'Loading playbook…'))
                    : h(CuiMarkdownBody, {
                        text: fullText,
                        className: 'cui-well-body',
                        style: { fontFamily: 'var(--cui-font-sans)' },
                        dedupeTitle: it.title || '',
                        allowRawToggle: true,
                      }),
                ),
                h(
                  'div',
                  { className: 'cui-cdx-pane-foot' },
                  h('button', {
                    type: 'button',
                    className: 'cui-btn',
                    'data-tone': 'primary',
                    'data-cui-tip-title': bi('递给主对话参考', 'Relay to @lead'),
                    'data-cui-tip': bi('单次递给主对话，不占常驻桌面名额。', 'Send to @lead once without taking Desk quota.'),
                    onClick: () => onRelay(it),
                  }, bi('递给主对话', 'Relay')),
                  h('button', {
                    type: 'button',
                    className: 'cui-btn',
                    'data-tone': it.takenOut ? 'success' : 'cyan',
                    disabled: !it.takenOut && !isBoundSession,
                    'data-cui-tip-title': it.takenOut ? bi('从桌面撤回档案柜', 'Remove from Desk') : bi('摆上认知桌面', 'Pin to Active Desk'),
                    'data-cui-tip': bi('置顶到桌面，主对话每轮自动可见（上限 6 份）。', 'Pinned docs are auto-injected into @lead context every turn (cap 6).'),
                    onClick: () => onToggleDesktop(it),
                  }, it.takenOut ? bi('撤出桌面', 'Unpin Desk') : bi('放上桌面', 'Pin Desk')),
                  h('button', {
                    type: 'button',
                    className: 'cui-btn',
                    'data-cui-tip': bi('修改标题、标签、重要度或正文要点。', 'Edit title, tags, priority & body.'),
                    onClick: () => onEdit(it),
                  }, bi('编辑', 'Edit')),
                  h('button', {
                    type: 'button',
                    className: 'cui-btn',
                    'data-cui-tip-title': bi('移入历史冷藏库', 'Archive to Cold Vault'),
                    'data-cui-tip': bi('移入冷藏不占视图，随时可搜回。', 'Move to cold storage for zero clutter; still searchable anytime.'),
                    onClick: () => onArchive(it),
                  }, bi('冷藏', 'Vault')),
                ),
              )
            : null,
        )
      }),
    )
  }

  if (themeId === 'prism') {
    return h(
      'div',
      { className: 'cui-prm-bento cui-doc-bento' },
      docs.map(it => {
        const key = `${it._scope}:${it.id}`
        const isExpanded = expandedId === key
        const detail = detailsMap && detailsMap[it.id]
        const { preview, fullText, ptsCount } = cuiExtractDocContent(it, detail)
        const cat = it.dossierKind === 'wiki' ? 'wiki' : (it.takenOut ? 'desktop' : it._scope)
        const kindTip = cuiDocKindTip(it)
        const tags = cuiDocTagsList(it)

        return h(
          'div',
          { key, className: 'cui-prm-row cui-doc-prm-row', 'data-expanded': isExpanded ? '1' : '0' },
          h(
            'div',
            { className: 'cui-doc-ribbon', 'data-flat': '1', onClick: () => onToggleExpand(it) },
            h(
              'div',
              { className: 'cui-doc-ribbon-left' },
              h('span', { className: 'cui-prm-micro-badge', 'data-cat': cat }, cuiDocPrismCode(it)),
              h('span', {
                className: 'cui-doc-kind-text',
                'data-cui-tip-title': kindTip.title,
                'data-cui-tip-meta': kindTip.meta,
                'data-cui-tip': kindTip.text,
              }, cuiDocKindLabel(it)),
              tags.map(tg => h('span', { key: tg, className: 'cui-doc-tag' }, `#${tg}`)),
            ),
            cuiRenderDocRibbonActions(it, { onRelay, onToggleDesktop, isBoundSession, linkStyle: false }),
          ),
          h(
            'div',
            { className: 'cui-prm-row-head', style: { paddingTop: 5 }, onClick: () => onToggleExpand(it) },
            h(
              'div',
              { className: 'cui-prm-row-main' },
              h('div', { className: 'cui-prm-row-title cui-doc-title' }, it.title || bi('未命名经验档案', 'Untitled Playbook')),
              !isExpanded && preview ? h('div', { className: 'cui-doc-summary' }, preview) : null,
              (ptsCount > 0 || it.updatedAt)
                ? h('div', { className: 'cui-doc-footmeta' },
                    ptsCount > 0 ? h('span', null, bi(`${ptsCount} 条要点`, `${ptsCount} pts`)) : null,
                    it.updatedAt ? h('span', null, timeLabel(it.updatedAt)) : null)
                : null,
            ),
          ),
          isExpanded
            ? h(
                'div',
                { className: 'cui-prm-drawer', onClick: e => e.stopPropagation() },
                h('div', { className: 'cui-prm-spectrum-line', 'aria-hidden': 'true' }),
                !detail && !preview
                  ? h('div', { style: { fontSize: 11.5, color: 'var(--cui-faint)' } }, bi('正在读取完整经验卷宗…', 'Loading playbook…'))
                  : h(CuiMarkdownBody, {
                      text: fullText,
                      className: 'cui-well-body',
                      dedupeTitle: it.title || '',
                      allowRawToggle: true,
                    }),
                h(
                  'div',
                  { className: 'cui-prm-kv-row' },
                  h('span', { className: 'cui-prm-kv' }, h('b', null, 'SCOPE'), it._scope === 'global' ? 'GLOBAL · SHARED' : 'SESSION · SHARED'),
                  it.updatedAt ? h('span', { className: 'cui-prm-kv' }, h('b', null, 'SYNC'), timeLabel(it.updatedAt)) : null,
                ),
                h(
                  'div',
                  { className: 'cui-btn-group', style: { marginTop: 6 } },
                  h('button', {
                    type: 'button',
                    className: 'cui-btn',
                    'data-tone': 'primary',
                    'data-cui-tip-title': bi('递给主对话参考', 'Relay to @lead'),
                    'data-cui-tip': bi('单次递给主对话，不占常驻桌面名额。', 'Send to @lead once without taking Desk quota.'),
                    onClick: () => onRelay(it),
                  }, bi('递给主对话', 'Relay')),
                  h('button', {
                    type: 'button',
                    className: 'cui-btn',
                    'data-tone': it.takenOut ? 'success' : 'cyan',
                    disabled: !it.takenOut && !isBoundSession,
                    'data-cui-tip-title': it.takenOut ? bi('从桌面撤回档案柜', 'Remove from Desk') : bi('摆上认知桌面', 'Pin to Active Desk'),
                    'data-cui-tip': bi('置顶到桌面，主对话每轮自动可见（上限 6 份）。', 'Pinned docs are auto-injected into @lead context every turn (cap 6).'),
                    onClick: () => onToggleDesktop(it),
                  }, it.takenOut ? bi('撤出桌面', 'Unpin Desk') : bi('放上桌面', 'Pin Desk')),
                  h('button', {
                    type: 'button',
                    className: 'cui-btn',
                    'data-cui-tip': bi('修改标题、标签、重要度或正文要点。', 'Edit title, tags, priority & body.'),
                    onClick: () => onEdit(it),
                  }, bi('编辑', 'Edit')),
                  h('button', {
                    type: 'button',
                    className: 'cui-btn',
                    'data-cui-tip-title': bi('移入历史冷藏库', 'Archive to Cold Vault'),
                    'data-cui-tip': bi('移入冷藏不占视图，随时可搜回。', 'Move to cold storage for zero clutter; still searchable anytime.'),
                    onClick: () => onArchive(it),
                  }, bi('冷藏', 'Vault')),
                ),
              )
            : null,
        )
      }),
    )
  }

  // Classic Clean (原生简约：实感双层工程卷宗卡)
  return h(
    'div',
    { className: 'cui-list cui-doc-list' },
    docs.map(it => {
      const key = `${it._scope}:${it.id}`
      const isExpanded = expandedId === key
      const detail = detailsMap && detailsMap[it.id]
      const { preview, fullText, ptsCount } = cuiExtractDocContent(it, detail)
      const cat = it.dossierKind === 'wiki' ? 'wiki' : (it.takenOut ? 'desktop' : it._scope)
      const tags = cuiDocTagsList(it)

      return h(
        'div',
        { key, className: 'cui-card cui-doc-dossier', 'data-cat': cat, 'data-expanded': isExpanded ? '1' : '0' },
        h(
          'div',
          { className: 'cui-doc-ribbon', onClick: () => onToggleExpand(it) },
          h(
            'div',
            { className: 'cui-doc-ribbon-left' },
            h('span', { className: 'cui-doc-kind', 'data-cat': cat },
              h('span', { className: 'cui-doc-kind-dot', 'data-cat': cat, 'aria-hidden': 'true' }),
              cuiDocKindLabel(it)),
            tags.map(tg => h('span', { key: tg, className: 'cui-doc-tag' }, `#${tg}`)),
          ),
          cuiRenderDocRibbonActions(it, { onRelay, onToggleDesktop, isBoundSession, linkStyle: false }),
        ),
        h(
          'div',
          { className: 'cui-card-head', style: { paddingTop: 7 }, onClick: () => onToggleExpand(it) },
          h('div', { className: 'cui-card-title cui-doc-title' }, it.title || bi('未命名经验档案', 'Untitled Playbook')),
          !isExpanded && preview ? h('div', { className: 'cui-doc-summary' }, preview) : null,
          (ptsCount > 0 || it.updatedAt)
            ? h('div', { className: 'cui-doc-footmeta' },
                ptsCount > 0 ? h('span', null, bi(`${ptsCount} 条可复现要点`, `${ptsCount} points`)) : null,
                it.updatedAt ? h('span', null, timeLabel(it.updatedAt)) : null)
            : null,
        ),
        isExpanded
          ? h(
              'div',
              { className: 'cui-well-box', onClick: e => e.stopPropagation() },
              !detail && !preview
                ? h('div', { style: { fontSize: 11.5, color: 'var(--cui-faint)' } }, bi('正在读取完整经验卷宗…', 'Loading playbook…'))
                : h(CuiMarkdownBody, {
                    text: fullText,
                    className: 'cui-well-body',
                    dedupeTitle: it.title || '',
                    allowRawToggle: true,
                  }),
              h(
                'div',
                { className: 'cui-well-actions' },
                h(
                  'div',
                  { className: 'cui-btn-group' },
                  h('button', {
                    type: 'button',
                    className: 'cui-btn',
                    'data-tone': 'primary',
                    'data-cui-tip-title': bi('递给主对话参考', 'Relay to @lead'),
                    'data-cui-tip': bi('单次递给主对话，不占常驻桌面名额。', 'Send to @lead once without taking Desk quota.'),
                    onClick: () => onRelay(it),
                  }, bi('递给主对话', 'Relay')),
                  h('button', {
                    type: 'button',
                    className: 'cui-btn',
                    'data-tone': it.takenOut ? 'success' : 'cyan',
                    disabled: !it.takenOut && !isBoundSession,
                    'data-cui-tip-title': it.takenOut ? bi('从桌面撤回档案柜', 'Remove from Desk') : bi('摆上认知桌面', 'Pin to Active Desk'),
                    'data-cui-tip': bi('置顶到桌面，主对话每轮自动可见（上限 6 份）。', 'Pinned docs are auto-injected into @lead context every turn (cap 6).'),
                    onClick: () => onToggleDesktop(it),
                  }, it.takenOut ? bi('撤出桌面', 'Unpin Desk') : bi('放上桌面', 'Pin Desk')),
                  h('button', {
                    type: 'button',
                    className: 'cui-btn',
                    'data-cui-tip': bi('修改标题、标签、重要度或正文要点。', 'Edit title, tags, priority & body.'),
                    onClick: () => onEdit(it),
                  }, bi('编辑', 'Edit')),
                  h('button', {
                    type: 'button',
                    className: 'cui-btn',
                    'data-cui-tip-title': bi('移入历史冷藏库', 'Archive to Cold Vault'),
                    'data-cui-tip': bi('移入冷藏不占视图，随时可搜回。', 'Move to cold storage for zero clutter; still searchable anytime.'),
                    onClick: () => onArchive(it),
                  }, bi('冷藏', 'Vault')),
                ),
                it.updatedAt
                  ? h('span', { style: { fontSize: 10.5, fontFamily: 'var(--cui-font-mono)', color: 'var(--cui-faint)' } }, timeLabel(it.updatedAt))
                  : null,
              ),
            )
          : null,
      )
    }),
  )
}
