/**
 * src/client/tabs/chief/overview-sections.js — 渠道 2：主面板进展摘要卡（编辑风与标准结构双模式）。
 * Extracted from src/client/tabs/chief.js.
 */
import { h } from '../../react-runtime.js'
import { bi } from '../../i18n.js'
import { patch } from '../../store.js'
import { loadChiefView, submitChiefBar, triggerAdvisorConsultApi, refresh } from '../../api.js'
import { speakChiefText, stopChiefSpeech } from '../../tts.js'
import { Icon, AccCard, renderStructuredHeading, renderStructuredItem } from '../../components/common.js'
import { renderChiefEditorialMeta } from './desk-and-header.js'

const DIGEST_COMPACT_LIMIT = 3

function classifyDigestEntryTone(label = '', body = '') {
  const txt = `${label} ${body}`
  if (/卡点|阻塞|报错|失败|异常|拦截|红牌|停滞|blocked|error|fail/i.test(txt)) return { tone: 'danger', rank: 0 }
  if (/疑点|风险|待确认|警告|缺口|注意|warn|risk|pending/i.test(txt)) return { tone: 'warn', rank: 1 }
  if (/下一步|待办|计划|建议|已派发|推进|next|todo|dispatch/i.test(txt)) return { tone: 'next', rank: 2 }
  if (/交付|成品|自测|完成|实测|通过|验收|done|pass|verified/i.test(txt)) return { tone: 'ok', rank: 3 }
  return { tone: 'neutral', rank: 4 }
}

function summarizeDigestBlocks(blocks = []) {
  const rows = []
  const counts = { danger: 0, warn: 0, next: 0, ok: 0 }
  blocks.forEach((blk, biIdx) => {
    const heading = String((blk && blk.heading) || '').replace(/^#+\s*/, '').trim()
    ;(blk && Array.isArray(blk.items) ? blk.items : []).forEach((it, iiIdx) => {
      if (!it) return
      const body = String(it.body || '').trim()
      if (!body) return
      const rawBadge = String(it.badge || '').replace(/^\s*[\p{Extended_Pictographic}\uFE0F\u200D]+\s*/gu, '').trim()
      const label = rawBadge || heading || bi('摘要', 'Note')
      const { tone, rank } = classifyDigestEntryTone(label + ' ' + heading, body)
      if (tone in counts) counts[tone] += 1
      rows.push({ key: `${biIdx}-${iiIdx}`, label, body, tone, rank, order: rows.length })
    })
  })
  const signals = []
  if (counts.danger > 0) signals.push({ key: 'danger', tone: 'danger', label: bi(`卡点 ${counts.danger}`, `Blocker ${counts.danger}`) })
  if (counts.warn > 0) signals.push({ key: 'warn', tone: 'warn', label: bi(`待核 ${counts.warn}`, `Risk ${counts.warn}`) })
  if (counts.next > 0) signals.push({ key: 'next', tone: 'next', label: bi(`下一步 ${counts.next}`, `Next ${counts.next}`) })
  if (counts.ok > 0) signals.push({ key: 'ok', tone: 'ok', label: bi(`进展 ${counts.ok}`, `Done ${counts.ok}`) })
  const prioritized = rows.slice().sort((a, b) => (a.rank - b.rank) || (a.order - b.order))
  return {
    total: rows.length,
    signals: signals.slice(0, 3),
    compactRows: prioritized.slice(0, DIGEST_COMPACT_LIMIT),
    hiddenCount: Math.max(0, rows.length - DIGEST_COMPACT_LIMIT),
  }
}

export function renderChiefDigestSection({ view, sec, narrative, chat, brief, meta, ui, focusTask }) {
  const { emptyStatusExpanded, setEmptyStatusExpanded, digestExpanded, setDigestExpanded } = ui
  const {
    useSixBriefCards,
    blocks,
    isHandoffPinned,
    syncOnDigest,
    exportReport,
    digestPreview,
    goalRow,
    alertRows,
    quietEmptyRows,
    mainBriefRows,
  } = brief
  const editorialMetaProps = { narrative, ...meta }
  return     h('div', { className: 'cui-home-zone', 'data-cui-home-zone': 'digest', 'data-dnb-section': 'chief-digest' },
      h(
        AccCard,
      {
        open: !view.chiefDigestCollapsed,
        onToggle: () => patch({ chiefDigestCollapsed: !view.chiefDigestCollapsed }),
        tone: 'slate',
        title: useSixBriefCards ? bi('当前目标进展', 'Current Goal Brief') : bi('当前进展摘要', 'Current Summary'),
        headTitle: view.chiefDigestCollapsed ? bi('点击展开摘要', 'Click to expand summary') : bi('点击收起摘要', 'Click to collapse summary'),
        preview: digestPreview,
        headerExtra: null,
        badges: null,
        actions: h(
          'div',
          {
            style: { display: 'inline-flex', alignItems: 'center', gap: 2 },
            onClick: e => e.stopPropagation(),
          },
          (() => {
            const digestText = String((narrative && narrative.text) || '').trim()
            const digestTtsId = 'digest:' + (view.sessionId || 'global')
            const ttsP = view.ttsPlayer || {}
            const isDigestSpeaking = digestText && ttsP.itemId === digestTtsId && (ttsP.status === 'playing' || ttsP.status === 'loading')
            return isDigestSpeaking
              ? h('button', {
                  type: 'button',
                  className: 'dnb-tts-btn',
                  'data-active': '1',
                  title: bi('停止朗读摘要', 'Stop reading summary'),
                  onClick: () => stopChiefSpeech(),
                }, h(Icon, { name: 'stop', size: 11.5 }), bi('停止', 'Stop'))
              : null
          })(),
          (() => {
            const advMeta = view.chiefMeta || {}
            const advConsults = advMeta.advisorConsults || (sec && sec.advisorConsults) || {}
            const advBusy = Boolean(advConsults && advConsults.active)
            const advOff = advMeta.advisorEnabled === false || advMeta.advisorDisabled === true
            return h('button', {
              type: 'button',
              className: 'dnb-ghost-btn',
              'data-cui-advisor-manual': '1',
              disabled: advBusy,
              'data-cui-tip-title': bi('🩺 复核风险（复核 · 只读）', '🩺 Risk Review (Read-Only)'),
              'data-cui-tip': advOff
                ? bi('当前复核模型尚未开启，点此查看或恢复开启', 'Reviewer is currently off; click to review or re-enable')
                : bi('立即由「复核 · 只读」模型结合目标、计划、红线与近期进展给你第二意见（不改代码）。', 'Ask the read-only reviewer model for an immediate second opinion on progress, risks & checks.'),
              onClick: () => void triggerAdvisorConsultApi({ stage: 'general' }),
            }, advBusy ? bi('复核中…', 'Reviewing…') : bi('复核风险', 'Risk review'))
          })(),
          h('button', {
            type: 'button',
            className: 'dnb-ghost-btn',
            style: {
              color: (!view.secRegenerating && !narrative.summarizing && narrative.hasUnsummarizedChanges)
                ? 'var(--dnb-accent)'
                : undefined,
            },
            disabled: view.secRegenerating || narrative.summarizing,
            title: narrative.hasUnsummarizedChanges
              ? bi('对话有了新内容，点这里更新摘要（平时不后台自动跑，省 Token）', 'New chat updates found. Click to update the summary without extra background cost.')
              : bi('让参谋长更新当前进展摘要', 'Update the summary now'),
            onClick: () => void loadChiefView(true, { syncHandoff: !isHandoffPinned && syncOnDigest }),
          },
            (view.secRegenerating || narrative.summarizing)
              ? h(Icon, { name: 'refresh', size: 10.5, style: { animation: 'dnb-spin 0.9s linear infinite' } })
              : null,
            (view.secRegenerating || narrative.summarizing) ? bi('整理中…', 'Updating…') : bi('更新摘要', 'Update'),
            (!view.secRegenerating && !narrative.summarizing && narrative.hasUnsummarizedChanges)
              ? h('span', {
                  style: {
                    width: 5,
                    height: 5,
                    borderRadius: '50%',
                    background: 'var(--dnb-accent)',
                    flexShrink: 0,
                  },
                })
              : null,
          ),
          h(
            'div',
            { className: 'dnb-more-wrap', onClick: e => e.stopPropagation() },
            h('button', {
              type: 'button',
              className: 'dnb-ghost-btn',
              style: { padding: '0 6px' },
              'data-active': view.chiefMoreMenuOpen ? '1' : '0',
              title: bi('朗读、咨询或导出报告', 'Speak, consult, or export report'),
              onClick: e => {
                e.stopPropagation()
                patch({ chiefMoreMenuOpen: !view.chiefMoreMenuOpen })
              },
            }, '⋯'),
            view.chiefMoreMenuOpen
              ? h(
                  'div',
                  { className: 'dnb-more-menu', style: { minWidth: 212 } },
                  h('button', {
                    type: 'button',
                    className: 'dnb-more-item',
                    disabled: Boolean(view.secBusy),
                    onClick: () => {
                      patch({ chiefMoreMenuOpen: false })
                      void submitChiefBar(
                        '请结合当前任务进展、对话上下文、边界红线与团队状态，给我坦诚、接地气的助手建议：当前有什么需要关注的卡点或更好的推进方向？若一切顺利暂无建议，或涉及非助手与会话能处理的事项，直接实话告诉我即可，不要强行凑执行项。',
                        'consult_chief',
                      )
                    },
                  }, h('span', null, bi('💬 向参谋长要建议', '💬 Consult Chief for advice'))),
                  String((narrative && narrative.text) || '').trim()
                    ? h('button', {
                        type: 'button',
                        className: 'dnb-more-item',
                        onClick: () => {
                          patch({ chiefMoreMenuOpen: false })
                          const digestText = String((narrative && narrative.text) || '').trim()
                          void speakChiefText(digestText, { itemId: 'digest:' + (view.sessionId || 'global'), label: bi('当前进展摘要', 'Current Summary'), style: 'brief' })
                        },
                      }, h('span', null, bi('🔊 朗读当前进展摘要', '🔊 Speak Current Summary')))
                    : null,
                  h('div', { className: 'dnb-more-sep' }),
                  h('button', {
                    type: 'button',
                    className: 'dnb-more-item',
                    onClick: () => {
                      patch({ chiefMoreMenuOpen: false })
                      exportReport(false)
                    },
                  }, h('span', null, bi('📄 导出复盘报告 (.md)', '📄 Export Report (.md)'))),
                  h('button', {
                    type: 'button',
                    className: 'dnb-more-item',
                    onClick: () => {
                      patch({ chiefMoreMenuOpen: false })
                      exportReport(true)
                    },
                  }, h('span', null, bi('📋 复制复盘报告 (Markdown)', '📋 Copy Report (Markdown)'))),
                )
              : null,
          ),
        ),
        bodyStyle: { padding: '8px 14px 12px' },
      },
      useSixBriefCards
        ? h(
            'div',
            { className: 'dnb-editorial-body' },
            h(
              'div',
              {
                style: (chat.length > 0 && !digestExpanded)
                  ? { maxHeight: 210, overflowY: 'auto', paddingRight: 4 }
                  : undefined,
              },
              goalRow
                ? h(
                    'div',
                    { className: 'dnb-editorial-goal' },
                    h('div', { className: 'dnb-editorial-goal-kicker' }, bi('总目标', 'Main Goal')),
                    h('div', { className: 'dnb-editorial-goal-text' }, goalRow.body),
                  )
                : null,
              alertRows.length > 0
                ? h(
                    'div',
                    { className: 'dnb-editorial-alert' },
                    alertRows.map(ar =>
                      h(
                        'div',
                        { key: ar.key, className: 'dnb-editorial-alert-row', 'data-tone': ar.alertTone },
                        h('span', { className: 'dnb-editorial-alert-key' }, ar.alertLabel),
                        h('span', { className: 'dnb-editorial-alert-val' }, ar.body),
                      ),
                    ),
                  )
                : null,
              mainBriefRows.length > 0
                ? h(
                    'div',
                    { className: 'dnb-six-brief' },
                    mainBriefRows.map(row =>
                      h(
                        'div',
                        { key: row.key, className: 'dnb-six-row', 'data-role': row.role || 'plain' },
                        h('span', { className: 'dnb-six-tag' }, row.shortKey || row.key),
                        h('span', { className: 'dnb-six-body' }, row.body),
                      ),
                    ),
                  )
                : null,
            ),
            chat.length > 0
              ? h('button', {
                  type: 'button',
                  className: 'cui-simple-fold-btn',
                  'data-cui-digest-expand': '1',
                  style: { marginTop: 4 },
                  onClick: () => setDigestExpanded(v => !v),
                }, digestExpanded ? bi('收起摘要', 'Collapse brief') : bi('展开摘要全文', 'Expand full brief'))
              : null,
            h(
              'div',
              { className: 'dnb-editorial-foot' },
              quietEmptyRows.length > 0
                ? h(
                    'button',
                    {
                      type: 'button',
                      className: 'dnb-editorial-quiet-btn',
                      onClick: () => setEmptyStatusExpanded(v => !v),
                    },
                    h('span', { className: 'dnb-editorial-quiet-check' }, '✓'),
                    h('span', null, quietEmptyRows.map(q => q.shortPhrase).join(' · ')),
                    h('span', { className: 'dnb-editorial-quiet-more' },
                      emptyStatusExpanded ? bi('收起原文', 'Hide') : bi('查看原文', 'Details')),
                  )
                : (alertRows.length > 0
                    ? h('span', { className: 'dnb-editorial-alert-badge' },
                        bi(`● 存在 ${alertRows.length} 项待确认阻塞`, `● ${alertRows.length} item(s) need attention`))
                    : h('span', null)),
              renderChiefEditorialMeta(editorialMetaProps),
            ),
            emptyStatusExpanded && quietEmptyRows.length > 0
              ? h(
                  'div',
                  { className: 'dnb-editorial-quiet-orig' },
                  quietEmptyRows.map(q =>
                    h(
                      'div',
                      { key: q.key, className: 'dnb-editorial-quiet-orig-row' },
                      h('span', { className: 'dnb-editorial-quiet-orig-key' }, q.label + '：'),
                      h('span', null, q.body),
                    ),
                  ),
                )
              : null,
          )
        : blocks.length
          ? (() => {
              const digestInfo = summarizeDigestBlocks(blocks)
              const hasMore = digestInfo.hiddenCount > 0 || digestInfo.total > 0 && blocks.some(b => (b.items || []).some(it => String(it?.body || '').length > 90))
              return h(
                'div',
                { className: 'dnb-editorial-body', 'data-cui-digest-compact': digestExpanded ? '0' : '1' },
                digestInfo.signals.length > 0
                  ? h(
                      'div',
                      { className: 'cui-digest-signals', 'data-cui-digest-signals': '1' },
                      digestInfo.signals.map(sig =>
                        h('span', { key: sig.key, className: 'cui-digest-sig', 'data-tone': sig.tone },
                          h('span', { className: 'cui-digest-sig-dot', 'aria-hidden': 'true' }),
                          sig.label)),
                    )
                  : null,
                !digestExpanded
                  ? h(
                      'div',
                      { className: 'cui-digest-compact-list' },
                      digestInfo.compactRows.map(row =>
                        h(
                          'div',
                          { key: row.key, className: 'cui-digest-row', 'data-tone': row.tone },
                          h('span', { className: 'cui-digest-row-key' }, row.label),
                          h('span', { className: 'cui-digest-row-val' }, row.body),
                        )),
                    )
                  : blocks.map((blk, i) =>
                      h(
                        'div',
                        { key: i, style: { marginTop: i === 0 ? 0 : 10 } },
                        blk.heading ? renderStructuredHeading(blk.heading, false) : null,
                        (blk.items || []).map((it, j) => renderStructuredItem(it, `${i}-${j}`)),
                      ),
                    ),
                h(
                  'div',
                  { className: 'dnb-editorial-foot' },
                  hasMore
                    ? h('button', {
                        type: 'button',
                        className: 'cui-simple-fold-btn cui-digest-expand-btn',
                        'data-cui-digest-expand': '1',
                        'aria-expanded': digestExpanded ? 'true' : 'false',
                        onClick: () => setDigestExpanded(v => !v),
                      }, digestExpanded
                        ? bi('收起全文', 'Collapse')
                        : (digestInfo.hiddenCount > 0
                            ? bi(`展开全文 (+${digestInfo.hiddenCount} 条)`, `Expand (+${digestInfo.hiddenCount})`)
                            : bi('展开全文', 'Expand full brief')))
                    : h('span', null),
                  renderChiefEditorialMeta(editorialMetaProps),
                ),
              )
            })()
          : h(
              'div',
              { className: 'cui-chief-onboarding' },
              h('div', { className: 'cui-chief-onb-title' },
                focusTask?.title || bi('点「更新摘要」查看进展，或在下方直接提问。', 'Refresh the summary or ask a question below.')),
              (() => {
                const onbMeta = view.chiefMeta || {}
                const permKey = onbMeta.permissionMode || 'advisor'
                const permBadge = permKey === 'chief'
                  ? bi('L3 自主', 'L3 Autonomous')
                  : (permKey === 'strategist'
                      ? bi('L2 确认', 'L2 Ask First')
                      : (permKey === 'assistant' ? bi('L1 记事', 'L1 Board & Notes') : bi('L0 默认只读', 'L0 Read-Only')))
                const modeKey = onbMeta.stopped
                  ? 'off'
                  : (onbMeta.runMode || (onbMeta.paceMode === 'auto' ? 'managed' : (onbMeta.paceMode === 'smart' ? 'patrol' : 'off')))
                const modeBadge = modeKey === 'managed'
                  ? bi('自动托管', 'Managed')
                  : (modeKey === 'patrol' ? bi('自动巡检', 'Patrol') : bi('手动响应', 'Manual'))
                return h(
                  'div',
                  { className: 'cui-chief-onb-meta', 'data-cui-onb-meta': '1' },
                  h('button', {
                    type: 'button',
                    className: 'cui-chief-onb-badge',
                    style: { cursor: 'pointer', border: 'none' },
                    'data-cui-tip-title': bi('当前参谋长权限档位', 'Current Permission Tier'),
                    'data-cui-tip': bi('点击切换权限档位（L0 只读仅做分析汇报，与独立复核的顾问模型互不冲突）。', 'Click to switch permission tier (L0 is read-only analysis, distinct from advisor review).'),
                    onClick: () => patch({ secPermMenuOpen: !view.secPermMenuOpen, tacticalMenuOpen: false }),
                  }, permBadge),
                  h('button', {
                    type: 'button',
                    className: 'cui-chief-onb-badge',
                    style: { cursor: 'pointer', border: 'none' },
                    'data-cui-tip-title': bi('当前运行模式', 'Current Run Mode'),
                    'data-cui-tip': bi('点击切换参谋长的运行模式（手动响应 / 自动巡检 / 自动托管），也可在顶栏状态胶囊中切换。', 'Open Settings or use the topbar mode pill to switch Manual / Patrol / Managed.'),
                    onClick: () => patch({ settingsOpen: true, settingsSubTab: 'safety' }),
                  }, modeBadge),
                  h('span', { className: 'cui-chief-onb-kbd' }, bi('Alt+K 命令面板 · Alt+V 语音', 'Alt+K Palette · Alt+V Voice')),
                )
              })(),
            ),
      ),
    )
}
