/**
 * Main Panel Tab components — Chief / Assistant Tab facade.
 */
import { React, h } from '../react-runtime.js'
import { THINKING_EFFORT_OPTIONS } from '../constants.js'
import { bi } from '../i18n.js'
import { effortMeta } from '../i18n.js'
import { store, patch, focusSecInput, saveUiExperienceMode } from '../store.js'
import {
  clampTitle,
  timeLabel,
  relativeTimeLabel,
  shortModelName,
  compactModelDisplay,
  isInternalProbeName,
} from '../utils.js'
import {
  loadChiefView,
  loadChiefModels,
  loadArchiveDetail,
  submitChiefBar,
  triggerAdvisorConsultApi,
  applyScenarioPreset,
  refresh,
  copyText,
  retractExternalMemoryApi,
  mutateArchiveApi,
  updateSecConfig,
} from '../api.js'
import { buildSessionReportMarkdown, downloadSessionReportMarkdown } from '../report.js'
import { speakChiefText, stopChiefSpeech } from '../tts.js'
import {
  Icon,
  AccCard,
  renderStructuredHeading,
  parseNarrativeBlocks,
  renderStructuredItem,
  renderStructuredText,
  parseSixGoalBrief,
  isBenignQuietStatusText,
  extractReplySummaryLine,
  groupChatHistoryTurnsNewestFirst,
  findChiefHistoryReply,
} from '../components/common.js'
import { cuiThemeFromSkin } from '../v3/themes.js'
import { CuiPageLeadBand } from '../v3/page-chrome.js'
import { AdvisorTurnTail } from '../v3/advisor-turn-tail.js'
import { ChiefVoiceController } from './chief-voice-controller.js'
import { ChiefComposerBar } from './chief-composer.js'

export function isReceiptChatItem(item) {
  if (!item || typeof item !== 'object') return false
  if (item.kind === 'chatter' || item.kind === 'consult') return false
  if (item.kind === 'receipt') return true
  if (item.kind === 'qa') return false
  if (item.role !== 'chief') return false
  const acts = Array.isArray(item.actions) ? item.actions : []
  if (acts.length > 0) return true
  return /^\s*-?\s*【(?:✅|⛔|⚠️|🛡️|🔐|📋|⚡|已允许|已拒绝|已批准|已执行|统一执行)/.test(String(item.text || ''))
}

export function ChiefTab({ board, view, themeId = '' }) {
  const resolvedTheme = themeId || cuiThemeFromSkin((view && view.uiSkin) || 'glass')
  const [showHistory, setShowHistory] = React.useState(true)
  const [chatFilter, setChatFilter] = React.useState('all')
  const [emptyStatusExpanded, setEmptyStatusExpanded] = React.useState(false)
  const [expandedReplyIds, setExpandedReplyIds] = React.useState({})
  const [expandedRecallIds, setExpandedRecallIds] = React.useState({})
  const [simpleProgressExpanded, setSimpleProgressExpanded] = React.useState(false)
  const [simpleShowAllQa, setSimpleShowAllQa] = React.useState(false)
  const [simpleDeskExpanded, setSimpleDeskExpanded] = React.useState(false)
  const [simpleDigestCollapsed, setSimpleDigestCollapsed] = React.useState(false)
  const [digestExpanded, setDigestExpanded] = React.useState(false)
  const [dualChannelExpanded, setDualChannelExpanded] = React.useState(false)

  React.useEffect(() => {
    void loadChiefView(false)
  }, [view.sessionId, view.chiefMeta && view.chiefMeta.missionMeta && view.chiefMeta.missionMeta.missionId])

  React.useEffect(() => {
    if (!view.chiefMoreMenuOpen) return undefined
    const close = () => patch({ chiefMoreMenuOpen: false })
    const timer = setTimeout(() => document.addEventListener('click', close), 0)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('click', close)
    }
  }, [view.chiefMoreMenuOpen])

  const sec = view.secView || {}
  const hostTeamSummary = sec.hostTeamSummary || null
  const hostTeamAlerts = Array.isArray(hostTeamSummary && hostTeamSummary.alerts) ? hostTeamSummary.alerts : []
  const hostTeamWarnAlerts = hostTeamAlerts.filter(a => a && (a.severity === 'warn' || a.severity === 'error'))
  const renderHostTeamAlertStrip = () => {
    if (hostTeamWarnAlerts.length === 0) return null
    const topAlert = hostTeamWarnAlerts[0]
    return h(
      'div',
      {
        className: 'cui-host-team-alert',
        'data-cui-host-team-alert': '1',
      },
      h(
        'div',
        { className: 'cui-host-team-alert-text' },
        h('span', null, bi(`需检查 ${hostTeamWarnAlerts.length} 项 · `, `Review ${hostTeamWarnAlerts.length} · `)),
        h('span', null, topAlert.title || topAlert.detail || ''),
      ),
      h(
        'div',
        { className: 'cui-host-team-alert-actions' },
        h('button', {
          type: 'button',
          className: 'cui-mini-chip-btn',
          onClick: () => patch({ tab: 'peers', settingsOpen: false, themeOpen: false }),
        }, bi('查看协同', 'View activity')),
      ),
    )
  }

  const narrative = sec.narrative || {}
  const chat = Array.isArray(sec.chat) ? sec.chat : []
  const notes = (board && Array.isArray(board.notes)) ? board.notes : []
  const isConciseMode = Boolean(view.chiefMeta && view.chiefMeta.tacticalModes && view.chiefMeta.tacticalModes.conciseBrief)
  const hasRealBoardProgress = Boolean(
    (board && String(board.objective || '').trim())
    || (board && Array.isArray(board.tasks) && board.tasks.length > 0)
    || (board && Array.isArray(board.plan) && board.plan.length > 0)
    || (Array.isArray(view.subagents) && view.subagents.some(a => (
      a
      && !a.isLead
      && a.name
      && a.name !== 'lead'
      && (view.showInternalProbes || a.status === 'running' || !isInternalProbeName(a.name))
    )))
    || (Array.isArray(sec.suggestions) && sec.suggestions.some(s => s && s.status === 'pending')),
  )
  const isZeroTokenEmptyPlaceholder = Boolean(
    narrative.isLiveZeroToken
    && !narrative.byModel
    && !narrative.summarizing
    && !hasRealBoardProgress
    && chat.length === 0,
  )
  const sixGoalRows = isZeroTokenEmptyPlaceholder ? null : parseSixGoalBrief(narrative.text || '')
  const useSixBriefCards = Boolean(!isZeroTokenEmptyPlaceholder && sixGoalRows && (isConciseMode || sixGoalRows.length >= 4))
  const blocks = isZeroTokenEmptyPlaceholder ? [] : parseNarrativeBlocks(narrative.text || '')

  const hState = (board && board.handoff) || {}
  const hMeta = view.handoffMeta || {}
  const isHandoffPinned = Boolean(hState.pinned || hMeta.pinned)
  const syncOnDigest = Boolean(hState.syncOnDigest ?? hMeta.syncOnDigest)
  const exportReport = (copyOnly = false) => {
    const md = buildSessionReportMarkdown({
      board,
      secView: sec,
      chiefMeta: view.chiefMeta,
      subagents: view.subagents,
      guardWalls: view.guardWalls,
      sessionId: view.sessionId,
    })
    if (copyOnly) {
      copyText(md, bi('📋 复盘报告已复制到剪贴板', '📋 Report copied to clipboard'))
      return
    }
    const dl = downloadSessionReportMarkdown(md, view.sessionId)
    if (dl && dl.ok) {
      patch({ notice: bi('📄 已导出复盘报告：', '📄 Exported report: ') + dl.filename })
    } else {
      copyText(md, bi('📄 复盘报告已复制到剪贴板', '📋 Report copied to clipboard'))
    }
  }
  const digestStatusText = (narrative.summarizing || view.secRegenerating)
    ? bi('正在整理最新进展…', 'Updating summary…')
    : narrative.isLiveZeroToken
      ? bi('实时状态（不额外耗 Token）', 'Live overview (no extra tokens)')
      : ((narrative.at ? bi('更新于 ', 'Updated ') + relativeTimeLabel(narrative.at) : (narrative.text?.trim() ? bi('已更新', 'Updated') : bi('暂无进展摘要', 'No progress summary yet.')))
          + (narrative.hasUnsummarizedChanges ? bi(' · 有新进展', ' · New updates') : ''))
  const digestPreview = sixGoalRows && sixGoalRows[0]
    ? clampTitle(sixGoalRows[0].body, 28)
    : digestStatusText
  const chiefLedger = sec.llmLedger || (view.chiefMeta && view.chiefMeta.llmLedgerSummary) || null
  const managedRun = chiefLedger && chiefLedger.managedRun ? chiefLedger.managedRun : null
  const finalGateReserve = Math.max(1, Number((managedRun && managedRun.finalGateReserve) || (chiefLedger && chiefLedger.budget && chiefLedger.budget.finalGateReserve) || 5))
  const finalGateRemain = managedRun ? Math.max(0, finalGateReserve - (Number(managedRun.finalGateCalls) || 0)) : finalGateReserve
  const ledgerTotalCalls = chiefLedger ? (Number(chiefLedger.totalCalls) || 0) : 0
  const ledgerTotalTok = chiefLedger ? (Number(chiefLedger.totalTokens) || 0) : 0
  const ledgerChipLabel = ledgerTotalTok >= 1000
    ? `${ledgerTotalCalls}${bi('次', 'x')} · ${(ledgerTotalTok / 1000).toFixed(1).replace(/\.0$/, '')}K`
    : `${ledgerTotalCalls}${bi('次', 'x')} · ${ledgerTotalTok}`
  const modelLabel = narrative.byModel
    ? shortModelName(narrative.byModel, view.secModelsCatalog || (sec && sec.models), true)
    : ''
  const isSimpleMode = (view.uiExperienceMode || store.uiExperienceMode || 'simple') !== 'expert'

  // Partition 6-row goal brief into Goal / Real Alert / Core Prose / Quiet Empty Status
  const goalRow = useSixBriefCards ? (sixGoalRows.find(r => r.role === 'goal') || null) : null
  const blockedRow = useSixBriefCards ? (sixGoalRows.find(r => r.role === 'blocked') || null) : null
  const userNeedRow = useSixBriefCards ? (sixGoalRows.find(r => r.role === 'userNeed') || null) : null
  const alertRows = []
  const quietEmptyRows = []
  if (blockedRow) {
    if (isBenignQuietStatusText(blockedRow.body)) {
      quietEmptyRows.push({
        key: blockedRow.key,
        label: bi('受阻目标', 'Blockers'),
        shortPhrase: bi('暂无明确受阻', 'No active blockers'),
        body: blockedRow.body,
      })
    } else {
      alertRows.push({
        ...blockedRow,
        alertTone: 'coral',
        alertLabel: bi('当前受阻', 'Blocked'),
      })
    }
  }
  if (userNeedRow) {
    if (isBenignQuietStatusText(userNeedRow.body)) {
      quietEmptyRows.push({
        key: userNeedRow.key,
        label: bi('需你提供', 'Your input'),
        shortPhrase: bi('暂无需你额外提供', 'No input needed'),
        body: userNeedRow.body,
      })
    } else {
      alertRows.push({
        ...userNeedRow,
        alertTone: 'amber',
        alertLabel: bi('需你确认', 'Needs you'),
      })
    }
  }
  const mainBriefRows = useSixBriefCards
    ? sixGoalRows.filter(r => r.role !== 'goal' && r.role !== 'blocked' && r.role !== 'userNeed')
    : []

  const renderEditorialMeta = () => (
    h(
      'div',
      { className: 'dnb-editorial-meta' },
      modelLabel
        ? h('span', { title: narrative.byModel }, modelLabel)
        : null,
      ledgerTotalCalls > 0
        ? h('button', {
            type: 'button',
            className: 'dnb-editorial-meta-btn',
            title: bi('查看用量统计与自动托管上限', 'View usage stats and Managed mode limits'),
            onClick: e => {
              e.stopPropagation()
              patch({ settingsOpen: true })
            },
          }, ledgerChipLabel)
        : null,
      h('span', null, digestStatusText),
    )
  )

  const deskItemsData = (() => {
    const desktopObj = (view.archiveDesktop && typeof view.archiveDesktop === 'object') ? view.archiveDesktop : null
    const rawItems = view.archiveDeskLoaded && Array.isArray(view.archiveDeskItems)
      ? view.archiveDeskItems
      : (Array.isArray(view.archiveDeskItems) && view.archiveDeskItems.length > 0
        ? view.archiveDeskItems
        : (desktopObj && Array.isArray(desktopObj.pinnedDocuments) ? desktopObj.pinnedDocuments : []))
    if (!rawItems.length) return null
    const maxSlots = Math.max(1, Number((desktopObj && desktopObj.maxItems) || 6))
    const pinnedDocs = desktopObj && Array.isArray(desktopObj.pinnedDocuments) ? desktopObj.pinnedDocuments : []
    const estItemTok = d => {
      if (Number(d.tokens) > 0) return Number(d.tokens)
      if (Number(d.estimatedTokens) > 0) return Number(d.estimatedTokens)
      const raw = String(d.title || '').length + String(d.summary || '').length
      return Math.max(24, Math.round(raw / 2.6))
    }
    const totalTokens = (pinnedDocs.length === rawItems.length && Number(desktopObj && desktopObj.usedTokens) > 0)
      ? Number(desktopObj.usedTokens)
      : rawItems.reduce((acc, d) => acc + estItemTok(d), 0)
    return { rawItems, maxSlots, totalTokens }
  })()

  const renderDeskChips = () => {
    if (!deskItemsData) return null
    const { rawItems, maxSlots } = deskItemsData
    return h(
      'div',
      { className: 'cui-chief-desk-chips' },
      rawItems.slice(0, maxSlots).map(d => {
        const scope = d.vaultScope || d.scope || 'session'
        const canUnpin = scope === 'session' || scope === 'global'
        return h(
          'span',
          { key: `${scope}:${d.id}`, className: 'cui-chief-desk-chip' },
          h('button', {
            type: 'button',
            className: 'cui-chief-desk-chip-btn',
            'data-cui-tip-title': d.title || d.id,
            'data-cui-tip-meta': scope === 'global' ? bi('全局桌面 · 主对话自动可读', 'Global Desk') : bi('本局桌面 · 主对话自动可读', 'Session Desk'),
            'data-cui-tip': d.summary || bi('点击跳往「资料」页展开查看全文，或点右侧 × 撤出桌面。', 'Click to jump and view in Playbooks, or × to unpin.'),
            onClick: () => patch({ tab: 'archive', archiveFocusKey: `${scope}:${d.id}` }),
          }, clampTitle(d.title || d.id, 18)),
          canUnpin
            ? h('button', {
                type: 'button',
                className: 'cui-chief-desk-chip-x',
                'aria-label': bi('撤出认知桌面', 'Remove from Desk'),
                'data-cui-tip': bi('直接从桌面撤回，立即省回上下文', 'Unpin directly from Desk'),
                onClick: e => {
                  e.stopPropagation()
                  void mutateArchiveApi(
                    { op: 'putBack', archiveId: d.id, vaultScope: scope },
                    bi('已撤出认知桌面', 'Removed from Desk'),
                  )
                },
              }, h(Icon, { name: 'x', size: 10 }))
            : null,
        )
      }),
    )
  }

  const renderDeskHeadSummary = () => {
    if (!deskItemsData) return null
    const { rawItems, maxSlots, totalTokens } = deskItemsData
    return h(
      'button',
      {
        type: 'button',
        className: 'cui-chief-desk-head',
        'data-cui-tip-title': bi('认知桌面（主对话热存）', 'Cognitive Desk (Hot Context)'),
        'data-cui-tip': bi(`${rawItems.length} 份资料已在桌面置顶生效，点此去「资料」页管理。`, `${rawItems.length} pinned dossier(s) currently active in @lead prompt. Click to manage in Playbooks.`),
        onClick: () => patch({ tab: 'archive' }),
      },
      h(Icon, { name: 'pinStamp', size: 12 }),
      h('span', null, bi('认知桌面', 'Desk')),
      h('span', { className: 'cui-chief-desk-count' }, `${rawItems.length}/${maxSlots}`),
      totalTokens > 0 ? h('span', { className: 'cui-chief-desk-sep', 'aria-hidden': 'true' }, '·') : null,
      totalTokens > 0 ? h('span', { className: 'cui-chief-desk-tok' }, `${totalTokens}T`) : null,
    )
  }

  const renderDeskTuneBtn = () => h('button', {
    type: 'button',
    className: 'cui-chief-desk-tune',
    'data-cui-chief-desk-tune': '1',
    'aria-label': bi('调整认知桌面设置', 'Tune Cognitive Desk'),
    'data-cui-tip-title': bi('认知桌面设置', 'Cognitive Desk Settings'),
    'data-cui-tip': bi('跳转并展开容量预设、槽位上限、Token 预算与批量清空操作。', 'Jump to Desk presets, slot/token caps & batch actions.'),
    onClick: () => patch({ tab: 'archive', archiveOpenDeskSettings: true }),
  }, h(Icon, { name: 'sliders', size: 11 }))

  const chiefDeskBarNode = !deskItemsData
    ? null
    : h(
        'div',
        { className: 'cui-chief-desk-bar', 'data-cui-chief-desk-bar': '1' },
        h(
          'div',
          { className: 'cui-chief-desk-head-row' },
          renderDeskHeadSummary(),
          renderDeskTuneBtn(),
        ),
        renderDeskChips(),
      )

  const simpleDeskBarNode = !deskItemsData
    ? null
    : h(
        'div',
        {
          className: 'cui-simple-desk-strip',
          'data-cui-chief-desk-bar': '1',
          'data-collapsed': simpleDeskExpanded ? '0' : '1',
        },
        h(
          'div',
          { className: 'cui-simple-desk-head-row' },
          renderDeskHeadSummary(),
          h(
            'div',
            { className: 'cui-simple-desk-ops' },
            h('button', {
              type: 'button',
              className: 'cui-simple-fold-btn cui-simple-desk-toggle',
              onClick: () => setSimpleDeskExpanded(v => !v),
            }, simpleDeskExpanded ? bi('收起', 'Hide') : bi('展开', 'Show')),
            renderDeskTuneBtn(),
          ),
        ),
        simpleDeskExpanded ? renderDeskChips() : null,
      )

  const homeModelBarNode = (() => {
    const mMeta = view.chiefMeta || {}
    if (mMeta.sessionEnabled === false) return null
    const catalog = view.secModelsCatalog || (sec && sec.models) || null
    const followRef = (catalog && (catalog.followRef || catalog.defaultRef)) || mMeta.followModelRef || ''
    const chiefRawRef = mMeta.modelRef || followRef || ''
    const chiefOff = chiefRawRef === '__none__'
    const chiefDisp = chiefOff ? null : compactModelDisplay(chiefRawRef, catalog, 22)
    const chiefName = chiefOff
      ? bi('已关闭', 'Off')
      : (chiefRawRef ? chiefDisp.label : bi('跟随主对话', 'Follow Lead'))
    const chiefSub = chiefOff
      ? bi('已停用', 'Disabled')
      : `${chiefDisp && chiefDisp.channel ? chiefDisp.channel + ' · ' : ''}${!mMeta.modelRef ? bi('跟随主对话', 'Follows lead') : bi('已单设', 'Custom')}`
    const chiefEffort = effortMeta(mMeta.thinkingEffort || 'auto')
    const hasExplicitAdvisor = Boolean(mMeta.advisorModelRef && String(mMeta.advisorModelRef).trim())
    const advisorOff = chiefOff || mMeta.advisorEnabled === false || mMeta.advisorDisabled === true
    const advisorRefEff = hasExplicitAdvisor ? mMeta.advisorModelRef : chiefRawRef
    const advDisp = advisorOff ? null : compactModelDisplay(advisorRefEff, catalog, 22)
    const advisorName = advisorOff
      ? bi('已暂停', 'Paused')
      : (advisorRefEff ? advDisp.label : chiefName)
    const advisorSub = advisorOff
      ? bi('已暂停', 'Paused')
      : `${advDisp && advDisp.channel ? advDisp.channel + ' · ' : ''}${hasExplicitAdvisor ? bi('独立复核', 'Dedicated') : bi('同日常模型', 'Same as daily')}`
    const advisorEffort = effortMeta(mMeta.advisorThinkingEffort || mMeta.thinkingEffort || 'auto')
    const advConsults = (view.chiefMeta && view.chiefMeta.advisorConsults) || (sec && sec.advisorConsults) || null
    const advisorHolds = Array.isArray(sec && sec.advisorHolds)
      ? sec.advisorHolds
      : (Array.isArray(advConsults && advConsults.holds) ? advConsults.holds : [])
    const nowDualMs = Date.now()
    const openInquiries = (Array.isArray(sec && sec.inquiries) ? sec.inquiries : []).filter(
      q => q && (q.status === 'pending' || q.status === 'delivered') && !(q.expiresAt && nowDualMs > q.expiresAt),
    )
    const openRouterInq = openInquiries.filter(q => (q.channel || 'chief_router') === 'chief_router')
    const openAdvisorInq = openInquiries.filter(q => q.channel === 'advisor')
    const advBusyNow = Boolean(advConsults && advConsults.active)
    const openModelSlot = (slotKey, e) => {
      if (e && e.stopPropagation) e.stopPropagation()
      patch({
        secModelMenuOpen: true,
        secModelMenuSlot: slotKey,
        secPermMenuOpen: false,
        tacticalMenuOpen: false,
        secPaceMenuOpen: false,
      })
      void loadChiefModels()
    }
    const advisorSlotBadge = advBusyNow
      ? { text: bi('把关中', 'Reviewing'), alert: '' }
      : (advisorHolds.length > 0
          ? { text: bi(`阻断 ${advisorHolds.length}`, `Hold ${advisorHolds.length}`), alert: 'block' }
          : (openAdvisorInq.length > 0
              ? { text: bi(`核查 ${openAdvisorInq.length}`, `Check ${openAdvisorInq.length}`), alert: 'inquiry' }
              : (advisorOff
                  ? { text: bi('已关', 'Off'), alert: '' }
                  : (!hasExplicitAdvisor
                      ? { text: bi('同日常', 'Same'), alert: '' }
                      : ((mMeta.advisorThinkingEffort && mMeta.advisorThinkingEffort !== 'auto')
                          ? { text: advisorEffort.shortLabel, alert: '' }
                          : null)))))
    const chiefSlotBadge = !chiefOff && openRouterInq.length > 0
      ? { text: bi(`问询 ${openRouterInq.length}`, `Inq ${openRouterInq.length}`), alert: 'inquiry' }
      : ((chiefOff || (mMeta.thinkingEffort && mMeta.thinkingEffort !== 'auto'))
          ? { text: chiefOff ? bi('停用', 'Off') : chiefEffort.shortLabel, alert: '' }
          : null)
    return h(
      'div',
      {
        className: 'cui-home-model-grid',
        'data-cui-home-model-bar': '1',
      },
      h(
        'button',
        {
          type: 'button',
          className: 'cui-home-model-tile',
          'data-cui-home-model-slot': 'chief',
          'data-role': 'chief',
          'data-off': chiefOff ? '1' : '0',
          'data-cui-tip-title': bi('⚡ 参谋 · 日常（日常问答与统筹）', '⚡ Chief · Daily (Q&A & Routing)'),
          'data-cui-tip-meta': chiefRawRef || bi('默认跟随主对话', 'Follows @lead'),
          'data-cui-tip': bi(
            '负责日常问答、统筹路由、子代理协同、进度摘要与无感优先问询（chief_router）。点击直接切换日常模型与思考深度。',
            'Handles daily Q&A, routing, coordination, summaries & silent inquiries (chief_router). Click to pick daily model & effort.',
          ),
          onClick: e => openModelSlot('chief', e),
        },
        h(
          'div',
          { className: 'cui-home-model-hd' },
          h('span', { className: 'cui-home-model-role' },
            h('span', { className: 'cui-home-model-dot', 'aria-hidden': 'true' }),
            bi('参谋 · 日常', 'Chief · Daily')),
          chiefSlotBadge
            ? h('span', {
                className: 'cui-home-model-badge',
                ...(chiefSlotBadge.alert ? { 'data-alert': chiefSlotBadge.alert } : {}),
              }, chiefSlotBadge.text)
            : null,
        ),
        h('div', { className: 'cui-home-model-name', title: (chiefDisp && chiefDisp.full) || chiefRawRef || chiefName }, chiefName),
        h('div', { className: 'cui-home-model-sub', title: (chiefDisp && chiefDisp.full) || chiefRawRef || '' }, chiefSub),
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'cui-home-model-tile',
          'data-cui-home-model-slot': 'advisor',
          'data-role': 'advisor',
          'data-explicit': hasExplicitAdvisor && !advisorOff ? '1' : '0',
          'data-off': advisorOff ? '1' : '0',
          ...(advisorHolds.length > 0 ? { 'data-blocked': '1' } : {}),
          'data-cui-tip-title': bi('🩺 复核 · 只读（查风险与终检）', '🩺 Reviewer · Read-Only'),
          'data-cui-tip-meta': advisorOff
            ? bi('当前已暂停', 'Paused')
            : (hasExplicitAdvisor
                ? `${bi('独立复核 · ', 'Dedicated · ')}${mMeta.advisorModelRef}`
                : bi('未单设 · 同日常模型', 'Fallback · Same as daily')),
          'data-cui-tip': bi(
            '专责完工前终检、计划前复核、连续卡死与改卷红牌等关键节点（chief_advisor，只读复核、绝不改代码），必要时发只读无感核查或阻断结案。点击即可配置。',
            'Read-only second-opinion reviewer for before_done, before_plan, stuck loops & red cards (chief_advisor, never edits code). Click to assign a stronger model.',
          ),
          onClick: e => openModelSlot('advisor', e),
        },
        h(
          'div',
          { className: 'cui-home-model-hd' },
          h('span', { className: 'cui-home-model-role' },
            h('span', { className: 'cui-home-model-dot', 'aria-hidden': 'true' }),
            bi('复核 · 只读', 'Review · RO')),
          advisorSlotBadge
            ? h('span', {
                className: 'cui-home-model-badge',
                ...(advisorSlotBadge.alert ? { 'data-alert': advisorSlotBadge.alert } : {}),
              }, advisorSlotBadge.text)
            : null,
        ),
        h('div', { className: 'cui-home-model-name', title: (advDisp && advDisp.full) || advisorRefEff || advisorName }, advisorName),
        h('div', { className: 'cui-home-model-sub', title: (advDisp && advDisp.full) || advisorRefEff || '' }, advisorSub),
      ),
    )
  })()

  const dualChannelStripNode = (() => {
    const mMeta = view.chiefMeta || {}
    if (mMeta.sessionEnabled === false) return null
    const advConsults = (mMeta && mMeta.advisorConsults) || (sec && sec.advisorConsults) || null
    const holds = Array.isArray(sec && sec.advisorHolds)
      ? sec.advisorHolds
      : (Array.isArray(advConsults && advConsults.holds) ? advConsults.holds : [])
    const nowMs = Date.now()
    const openInqs = (Array.isArray(sec && sec.inquiries) ? sec.inquiries : []).filter(
      q => q && (q.status === 'pending' || q.status === 'delivered') && !(q.expiresAt && nowMs > q.expiresAt),
    )
    if (holds.length === 0 && openInqs.length === 0) return null
    const topHold = holds[0] || null
    const topInq = openInqs[0] || null
    const formatInqStatus = (inq) => {
      if (!inq) return ''
      if (inq.status === 'delivered') {
        return Number(inq.remindCount) > 0
          ? bi('已送达主对话 · 已轻提1次', 'Delivered · reminded once')
          : bi('已无感送达主对话 · 待回传', 'Delivered silently · awaiting reply')
      }
      return bi('排队中 · 下一步无感带入', 'Queued · next step injection')
    }
    const formatInqChannel = (inq) => (inq && inq.channel === 'advisor')
      ? bi('🩺 顾问无感核查', '🩺 Advisor Check')
      : bi('⚡ 参谋无感问询', '⚡ Chief Inquiry')
    return h(
      'div',
      {
        className: 'cui-dual-channel-strip',
        'data-cui-dual-channel-strip': '1',
      },
      topHold
        ? h(
            'div',
            {
              className: 'cui-dual-channel-row',
              'data-kind': 'hold',
              'data-cui-advisor-hold-banner': '1',
            },
            h(
              'div',
              { className: 'cui-dual-channel-main' },
              h('span', { className: 'cui-dual-channel-tag', 'data-kind': 'hold' },
                holds.length > 1 ? bi(`⛔ 顾问阻断 ×${holds.length}`, `⛔ Hold ×${holds.length}`) : bi('⛔ 顾问阻断待补证', '⛔ Advisor Hold')),
              h('span', { className: 'cui-dual-channel-text', title: topHold.reason },
                `${topHold.taskId ? `[${topHold.taskId}] ` : ''}${clampTitle(topHold.reason || '', 72)}`),
            ),
            h(
              'div',
              { className: 'cui-dual-channel-actions' },
              (holds.length > 1 || openInqs.length > 1)
                ? h('button', {
                    type: 'button',
                    className: 'cui-btn',
                    onClick: () => setDualChannelExpanded(v => !v),
                  }, dualChannelExpanded ? bi('收起', 'Hide') : bi('明细', 'More'))
                : null,
              h('button', {
                type: 'button',
                className: 'cui-btn',
                'data-tone': 'accent',
                'data-cui-tip': bi('预填补证提示到输入框（不自动发送）', 'Prefill evidence prompt in composer (does not auto-send)'),
                onClick: () => {
                  const prefix = topHold.taskId
                    ? bi(`请根据任务 ${topHold.taskId} 的真实运行/测试结果补齐证据并再次提交终检：`, `Verify and attach real evidence for task ${topHold.taskId} before re-submitting review: `)
                    : bi('请补齐以下真实测试/验证证据并重新终检：', 'Provide verified test/check evidence and re-run review: ')
                  patch({ secInput: prefix })
                  focusSecInput()
                },
              }, bi('去补证', 'Attach proof')),
            ),
          )
        : null,
      topInq
        ? h(
            'div',
            {
              className: 'cui-dual-channel-row',
              'data-kind': 'inquiry',
              'data-channel': topInq.channel || 'chief_router',
              'data-cui-silent-inquiry-banner': '1',
            },
            h(
              'div',
              { className: 'cui-dual-channel-main' },
              h('span', {
                className: 'cui-dual-channel-tag',
                'data-kind': 'inquiry',
                'data-channel': topInq.channel || 'chief_router',
              }, `${formatInqChannel(topInq)}${openInqs.length > 1 ? ` ×${openInqs.length}` : ''}`),
              h('span', { className: 'cui-dual-channel-text', title: topInq.question },
                clampTitle(topInq.question || '', 64)),
              h('span', { className: 'cui-dual-channel-state' }, formatInqStatus(topInq)),
            ),
            (!topHold && openInqs.length > 1)
              ? h('div', { className: 'cui-dual-channel-actions' },
                  h('button', {
                    type: 'button',
                    className: 'cui-btn',
                    onClick: () => setDualChannelExpanded(v => !v),
                  }, dualChannelExpanded ? bi('收起', 'Hide') : bi('展开', 'More')))
              : null,
          )
        : null,
      dualChannelExpanded && (holds.length > 1 || openInqs.length > 1)
        ? h(
            'div',
            { className: 'cui-dual-channel-detail' },
            holds.slice(1).map((hd, idx) => h('div', { key: `h-${hd.consultId || idx}`, className: 'cui-dual-channel-subrow' },
              `⛔ ${hd.taskId ? `[${hd.taskId}] ` : ''}${clampTitle(hd.reason || '', 90)}`)),
            openInqs.slice(1).map((iq, idx) => h('div', { key: `i-${iq.inquiryId || idx}`, className: 'cui-dual-channel-subrow' },
              `${formatInqChannel(iq)}：${clampTitle(iq.question || '', 72)}（${formatInqStatus(iq)}）`)),
          )
        : null,
    )
  })()

  const advConsults = view.chiefMeta?.advisorConsults || sec?.advisorConsults || null
  const history = Array.isArray(advConsults?.history) ? advConsults.history : []
  const hasAdvisorTail = Boolean(advConsults?.active || history.length)
  const latestReview = !advConsults?.active && history[history.length - 1]
  const visibleChat = latestReview ? chat.filter(item => {
    if (item?.kind !== 'consult') return true
    if (item.consultId) return item.consultId !== latestReview.id
    const advice = String(latestReview.advice || '').trim()
    return !advice || !item.at || item.at !== latestReview.finishedAt ||
      !String(item.text || '').trim().endsWith(advice)
  }) : chat
  const boardTasks = (board && Array.isArray(board.tasks)) ? board.tasks : []
  const focusTask = ['blocked', 'doing', 'todo'].map(status => boardTasks.find(t => t?.title && t.status === status)).find(Boolean)
  if (isSimpleMode) {
    const simpleTasks = boardTasks
    const simpleDone = simpleTasks.filter(t => t && t.status === 'done').length
    const simpleBlocked = simpleTasks.filter(t => t && t.status === 'blocked').length
    const simplePct = simpleTasks.length > 0 ? Math.round((simpleDone / simpleTasks.length) * 100) : 0
    const sMeta = view.chiefMeta || {}
    const sPerm = sMeta.permissionMode || 'advisor'
    const advBusyNow = Boolean(advConsults && advConsults.active)
    const latestInFeed = findChiefHistoryReply(view)
    const simpleTurns = groupChatHistoryTurnsNewestFirst(visibleChat.slice(-24)).filter(t => t.kind === 'turn')
    const isEmptyFirstRun = Boolean(isZeroTokenEmptyPlaceholder && simpleTasks.length === 0 && simpleTurns.length === 0)
    const simpleVisibleBriefRows = simpleProgressExpanded ? mainBriefRows : mainBriefRows.slice(0, 4)
    const simpleExtraBriefCount = Math.max(0, mainBriefRows.length - 4)
    const simpleActionFootNode = sMeta.sessionEnabled !== false
      ? h(
          'div',
          { className: 'cui-simple-card-foot' },
          h(
            'div',
            { className: 'cui-simple-actions-bar' },
            h(
              'div',
              { className: 'cui-simple-big-grid', 'data-cui-simple-big-actions': '1' },
              h(
                'button',
                {
                  type: 'button',
                  className: 'cui-simple-big-btn',
                  ...(isEmptyFirstRun ? { 'data-tone': 'accent' } : {}),
                  'data-cui-simple-btn': 'advise',
                  'data-cui-tip-title': isEmptyFirstRun ? bi('💡 认识这个项目', '💡 Explore Project') : bi('💡 下一步建议（参谋 · 日常）', '💡 Next Steps (Daily)'),
                  'data-cui-tip': isEmptyFirstRun ? bi('由「参谋 · 日常」模型了解项目用途与建议起点（只读不改文件）', 'Understand project structure & starting point (read-only)') : bi('由「参谋 · 日常」模型找出卡点并给出 1~2 步推进思路', 'Daily model identifies blockers & 1-2 concrete next steps'),
                  disabled: Boolean(view.secBusy),
                  onClick: () => void submitChiefBar(
                    isEmptyFirstRun
                      ? bi('请根据已有信息简单介绍这个项目，给我一个具体的起步建议。信息不足就先问我的目标，不要修改文件。', 'Briefly explain this project and suggest one first step. Ask my goal if needed. Do not edit files.')
                      : '请结合当前进度和目标，给出清晰简洁的分析和下一步建议：1）当前卡点或更高效的推进方向；2）接下来最值得优先处理的 1~2 项任务。',
                    'consult_chief',
                  ),
                },
                h('span', { className: 'cui-simple-big-ico', 'aria-hidden': 'true' }, h(Icon, { name: 'sparkles', size: 13 })),
                h('span', { className: 'cui-simple-big-label' }, view.secBusy ? bi('思考中…', 'Thinking…') : (isEmptyFirstRun ? bi('认识这个项目', 'Explore project') : bi('下一步建议', 'Next steps'))),
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'cui-simple-big-btn',
                  'data-cui-simple-btn': 'advisor',
                  'data-cui-tip-title': bi('🩺 检查风险（复核 · 只读）', '🩺 Check Risks (Read-Only Review)'),
                  'data-cui-tip': bi('由「复核 · 只读」模型检查目标、红线、改动与遗漏测试，绝不改文件', 'Read-only reviewer checks risks & missing checks'),
                  disabled: advBusyNow,
                  onClick: () => void triggerAdvisorConsultApi({ stage: 'general' }),
                },
                h('span', { className: 'cui-simple-big-ico', 'aria-hidden': 'true' }, h(Icon, { name: 'shieldCheck', size: 13 })),
                h('span', { className: 'cui-simple-big-label' }, advBusyNow ? bi('把关中…', 'Reviewing…') : bi('检查风险', 'Check risks')),
              ),
            ),
            h('details', { className: 'cui-home-more', key: view.sessionId },
              h('summary', null, isEmptyFirstRun ? bi('选择模型', 'Choose models') : bi('切换模型或换新对话', 'Models and new chat')),
              homeModelBarNode,
              !isEmptyFirstRun
                ? h(
                    'button',
                    {
                      type: 'button',
                      className: 'cui-simple-big-btn',
                      'data-cui-simple-btn': 'threads',
                      'data-cui-tip-title': bi('↪ 打包交接换新窗', '↪ Carry Progress to New Chat'),
                      'data-cui-tip': bi('当前对话变长时，打包目标、进展与边界到清爽新会话无缝续接', 'Package goals, progress & bounds cleanly into a fresh chat'),
                      onClick: () => {
                        if (view.sessionId) patch({ missionSwapModalOpen: true })
                        else patch({ tab: 'missions', settingsOpen: false, themeOpen: false })
                      },
                    },
                    h('span', { className: 'cui-simple-big-ico', 'aria-hidden': 'true' }, h(Icon, { name: 'link', size: 13 })),
                    h('span', { className: 'cui-simple-big-label' }, bi('在新对话里继续', 'New Chat')),
                  )
                : null,
            ),
          ),
        )
      : null

    return h(
      'div',
      {
        className: 'dnb-view cui-page-wrap cui-simple-home',
        'data-cui-page': 'chief',
        'data-cui-simple-home': '1',
        'data-cui-theme': resolvedTheme,
      },
      // Zone 1 · Workbench & Progress Overview
      h(
        'section',
        { className: 'cui-home-zone', 'data-cui-home-zone': 'overview' },
        simpleDeskBarNode,
        dualChannelStripNode,
        (isEmptyFirstRun || (!hasRealBoardProgress && !simpleTasks.length && !chat.length && !narrative.text?.trim() && !narrative.summarizing && !view.secRegenerating && !hasAdvisorTail))
          ? h(
              'div',
              { className: 'cui-chief-onboarding cui-simple-hero' },
              h('div', { className: 'cui-simple-hero-title' },
                bi('想先做什么？', 'Track progress and spot risks')),
              h('div', { className: 'cui-chief-onb-title cui-simple-hero-sub' },
                bi('输入你的目标，或先看看项目。', 'Describe your goal or explore the project.')),
              h(
                'div',
                { className: 'cui-chief-onb-meta', 'data-cui-onb-meta': '1' },
                h('span', { className: 'dnb-badge dnb-badge-ok' },
                  sMeta.sessionEnabled === false
                    ? bi('启用后可提问', 'Enable to ask')
                    : sPerm === 'advisor'
                      ? bi('参谋长默认只读，不改文件', 'Chief is read-only by default')
                      : sPerm === 'assistant'
                        ? bi('只整理看板和笔记', 'Board and notes only')
                        : sPerm === 'strategist'
                          ? bi('修改前先问你', 'Ask before editing')
                          : bi('允许自主修改文件', 'Can edit files independently')),
              ),
              simpleActionFootNode,
            )
          : h(
              'div',
              { className: 'cui-simple-hero cui-simple-progress-card' },
              h(
                'div',
                { className: 'cui-simple-progress-hd' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'cui-simple-progress-toggle',
                    'data-collapsed': simpleDigestCollapsed ? '1' : '0',
                    title: simpleDigestCollapsed ? bi('点击展开进展', 'Click to expand progress') : bi('点击收起进展', 'Click to collapse progress'),
                    onClick: () => setSimpleDigestCollapsed(v => !v),
                  },
                  h('span', { className: 'cui-simple-progress-chevron', 'aria-hidden': 'true' }, simpleDigestCollapsed ? '▸' : '▾'),
                  h(
                    'div',
                    { className: 'cui-simple-progress-titles' },
                    h('div', { className: 'cui-simple-hero-title' }, bi('当前进展', 'Progress')),
                    (narrative.text?.trim() || narrative.summarizing || !simpleTasks.length)
                      ? h('div', { className: 'cui-simple-hero-sub' }, digestStatusText) : null,
                  ),
                ),
                sMeta.sessionEnabled !== false && h(
                  'button',
                  {
                    type: 'button',
                    className: 'cui-simple-fold-btn cui-update-progress',
                    'data-cui-simple-btn': 'progress',
                    'data-cui-tip-title': bi('📊 更新进度摘要', '📊 Refresh Progress Summary'),
                    'data-cui-tip': bi('让参谋模型结合最新对话梳理刚做了什么、改动范围与下一步', 'Ask Chief model to summarize latest changes & next step'),
                    disabled: Boolean(view.secRegenerating || narrative.summarizing),
                    onClick: e => {
                      e.stopPropagation()
                      void loadChiefView(true, { syncHandoff: !isHandoffPinned && syncOnDigest })
                    },
                  },
                  h('span', { className: 'cui-simple-big-ico', 'aria-hidden': 'true' }, h(Icon, { name: 'refresh', size: 13 })),
                  h('span', { className: 'cui-simple-big-label' }, (view.secRegenerating || narrative.summarizing) ? bi('整理中…', 'Updating…') : bi('更新进度', 'Check Progress')),
                ),
              ),
              simpleDigestCollapsed
                ? h('div', { className: 'cui-simple-progress-preview' }, focusTask?.title || digestPreview)
                : h(
                    React.Fragment,
                    null,
                    focusTask && !narrative.text?.trim()
                      ? h('div', { className: 'cui-current-task' },
                          h('span', null, focusTask.status === 'blocked' ? bi('待处理', 'Blocked') : focusTask.status === 'doing' ? bi('进行中', 'In progress') : bi('接下来', 'Next')),
                          h('span', { title: focusTask.title }, focusTask.title))
                      : null,
                    managedRun && managedRun.tripped
                      ? h(
                          'div',
                          {
                            className: 'cui-banner',
                            'data-cui-budget-tripped-banner': '1',
                            style: {
                              marginTop: 8,
                              padding: '8px 10px',
                              borderRadius: 8,
                              border: '1px solid rgba(255, 107, 107, 0.45)',
                              background: 'rgba(255, 107, 107, 0.12)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                              flexWrap: 'wrap',
                            },
                          },
                          h(
                            'div',
                            { style: { flex: '1 1 180px', fontSize: 12, lineHeight: 1.45 } },
                            h('strong', { style: { color: '#ff6b6b' } }, bi('🛑 自动托管已达预算上限 · ', '🛑 Managed budget tripped · ')),
                            h('span', null, managedRun.trippedReason || bi('常规后台监督已暂停，人工问答不受影响。', 'Background patrol paused; manual Q&A still works.')),
                            h('span', { style: { opacity: 0.85, marginLeft: 6 } }, bi(`（终检保底剩余 ${finalGateRemain}/${finalGateReserve}）`, ` (Final gate reserve ${finalGateRemain}/${finalGateReserve})`)),
                          ),
                          h('button', {
                            type: 'button',
                            className: 'cui-btn',
                            onClick: () => void updateSecConfig({ resetManagedBudget: true }),
                          }, bi('重置预算', 'Reset budget')),
                        )
                      : null,
                    simpleTasks.length > 0
                      ? h(
                          'div',
                          { className: 'cui-simple-progress-meter' },
                          h(
                            'div',
                            { className: 'cui-simple-progress-nums' },
                            h('span', null, bi(`已完成 ${simpleDone} / 共 ${simpleTasks.length} 步`, `Done ${simpleDone} / ${simpleTasks.length}`)),
                            simpleBlocked > 0
                              ? h('span', { className: 'cui-simple-progress-warn' }, bi(`⚠ ${simpleBlocked} 步待处理`, `⚠ ${simpleBlocked} blocked`))
                              : h('span', { className: 'cui-simple-progress-pct' }, `${simplePct}%`),
                          ),
                          h('div', { className: 'cui-simple-progress-track' },
                            h('div', { className: 'cui-simple-progress-fill', style: { width: `${Math.max(simpleDone > 0 ? 6 : 0, simplePct)}%` } })),
                        )
                      : null,
                    useSixBriefCards
                      ? h(
                          'div',
                          { className: 'dnb-editorial-body cui-simple-editorial' },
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
                          simpleVisibleBriefRows.length > 0
                            ? h(
                                'div',
                                { className: 'dnb-six-brief' },
                                simpleVisibleBriefRows.map(row =>
                                  h(
                                    'div',
                                    { key: row.key, className: 'dnb-six-row', 'data-role': row.role || 'plain' },
                                    h('span', { className: 'dnb-six-tag' }, row.shortKey || row.key),
                                    h('span', { className: 'dnb-six-body' }, row.body),
                                  ),
                                ),
                              )
                            : null,
                          simpleExtraBriefCount > 0
                            ? h('button', {
                                type: 'button',
                                className: 'cui-simple-fold-btn',
                                onClick: () => setSimpleProgressExpanded(v => !v),
                              }, simpleProgressExpanded
                                ? bi('收起详情', 'Show less')
                                : bi(`展开更多 (${simpleExtraBriefCount})`, `Show more (${simpleExtraBriefCount})`))
                            : null,
                          alertRows.length === 0 && quietEmptyRows.length > 0
                            ? h('div', { className: 'cui-simple-quiet-line' },
                                `✓ ${quietEmptyRows.map(q => q.shortPhrase).join(' · ')}`)
                            : null,
                        )
                      : (blocks.length > 0
                          ? (() => {
                              const hasMoreBlocks = blocks.length > 2 || blocks.slice(0, 2).some(b => (b && b.items ? b.items.length : 0) > 3)
                              const visibleBlocks = simpleProgressExpanded ? blocks : blocks.slice(0, 2)
                              return h(
                                'div',
                                { className: 'dnb-editorial-body cui-simple-editorial' },
                                visibleBlocks.map((blk, i) =>
                                  h(
                                    'div',
                                    { key: i, className: 'cui-simple-summary-block' },
                                    blk.heading ? renderStructuredHeading(blk.heading, true) : null,
                                    (simpleProgressExpanded ? (blk.items || []) : (blk.items || []).slice(0, 3)).map((it, j) => renderStructuredItem(it, `s-${i}-${j}`)),
                                  ),
                                ),
                                hasMoreBlocks
                                  ? h('button', {
                                      type: 'button',
                                      className: 'cui-simple-fold-btn',
                                      onClick: () => setSimpleProgressExpanded(v => !v),
                                    }, simpleProgressExpanded ? bi('收起详情', 'Show less') : bi('展开详情', 'Show details'))
                                  : null,
                              )
                            })()
                          : null),
                  ),
              simpleActionFootNode,
            ),
        renderHostTeamAlertStrip(),
      ),

      // Zone 2 · Advisor Review Tail (only when an active or recent advisor record exists)
      hasAdvisorTail
        ? h(
            'section',
            { className: 'cui-home-zone', 'data-cui-home-zone': 'advisor' },
            h('div', { className: 'cui-home-zone-hd' },
              h('span', { className: 'cui-home-zone-title' }, advBusyNow ? bi('正在复核', 'Reviewing') : bi('上次复核', 'Last Review'))),
            h(AdvisorTurnTail, {
              sessionId: view.sessionId,
              variant: 'panel',
              consults: advConsults,
            }),
          )
        : null,

      // Zone 3 · Recent Q&A Feed (deduped against Advisor zone, full latest turn, real card separation)
      simpleTurns.length > 0
        ? h(
            'section',
            { className: 'cui-home-zone', 'data-cui-home-zone': 'chat' },
            h(
              'div',
              { className: 'cui-home-zone-hd' },
              h('span', { className: 'cui-home-zone-title' },
                bi(`近期对话 (${simpleTurns.length})`, `Recent Chat (${simpleTurns.length})`)),
              simpleTurns.length > 3
                ? h('button', {
                    type: 'button',
                    className: 'cui-simple-fold-btn cui-home-zone-fold',
                    onClick: () => setSimpleShowAllQa(v => !v),
                  }, simpleShowAllQa
                    ? bi('只看最近 3 轮', 'Show recent 3')
                    : bi(`展开更早 ${Math.min(simpleTurns.length, 10) - 3} 轮`, `Earlier (${Math.min(simpleTurns.length, 10) - 3})`))
                : null,
            ),
            h(
              'div',
              { className: 'dnb-qa-stream' },
              (simpleShowAllQa ? simpleTurns.slice(0, 10) : simpleTurns.slice(0, 3)).map((turn, turnIdx) => {
                const isLatestTurn = turnIdx === 0
                const q = turn.question
                const ttsState = view.ttsPlayer || {}
                const repliesToShow = Array.isArray(turn.replies) ? turn.replies : []
                return h(
                  'div',
                  { key: turn.id, className: 'cui-simple-qa-card', 'data-latest': isLatestTurn ? '1' : '0' },
                  q && q.text
                    ? h('div', { className: 'cui-simple-qa-q' },
                        h('span', { className: 'dnb-qa-who', 'data-role': 'user' }, bi('我', 'Me')),
                        h('span', null, q.text))
                    : null,
                  repliesToShow.map(item => {
                    const txt = String(item.text || '').trim()
                    if (!txt) return null
                    const meta = item === latestInFeed ? view.secLatestReply : item
                    const details = [
                      ...(Array.isArray(meta.actions) ? meta.actions : []),
                      meta.memoryRecall?.count && bi(`参考了 ${meta.memoryRecall.count} 条记忆`, `Used ${meta.memoryRecall.count} memories`),
                      meta.moodBadge?.text,
                    ].filter(Boolean)
                    const lineCount = (txt.match(/\n/g) || []).length
                    const isLongReply = isLatestTurn
                      ? txt.length > 1200
                      : (txt.length > 280 || lineCount >= 6)
                    const replyExpanded = Boolean(expandedReplyIds[item.id])
                    const clamped = Boolean(isLongReply && !replyExpanded)
                    const ttsId = 'chat:' + item.id
                    const speaking = ttsState.itemId === ttsId && (ttsState.status === 'playing' || ttsState.status === 'loading')
                    return h(
                      'div',
                      { key: item.id, className: 'cui-simple-qa-a' },
                      h('div', {
                        className: 'cui-simple-qa-a-body',
                        ...(clamped ? { 'data-clamped': '1' } : {}),
                      }, renderStructuredText(txt)),
                      details.length > 0 && h('details', { className: 'cui-home-more' },
                        h('summary', null, bi('处理详情', 'Details')),
                        h('div', null, details.join(' · '))),
                      h(
                        'div',
                        { className: 'cui-simple-qa-a-ops' },
                        isLongReply
                          ? h('button', {
                              type: 'button',
                              className: 'dnb-mini-btn',
                              style: { marginRight: 'auto' },
                              onClick: () => setExpandedReplyIds(prev => ({ ...prev, [item.id]: !prev[item.id] })),
                            }, replyExpanded ? bi('收起全文 ▴', 'Collapse ▴') : bi('展开全文 ▾', 'Expand ▾'))
                          : null,
                        h('button', {
                          type: 'button',
                          className: 'dnb-mini-btn',
                          'data-cui-copy-reply': '1',
                          onClick: () => copyText(txt, bi('📋 已复制回复', '📋 Copied')),
                        }, h(Icon, { name: 'copy', size: 11 }), bi('复制', 'Copy')),
                        item.role === 'chief'
                          ? h('button', {
                              type: 'button',
                              className: 'dnb-mini-btn',
                              onClick: () => {
                                if (speaking) stopChiefSpeech()
                                else void speakChiefText(txt, { itemId: ttsId, label: bi('助手回复', 'Reply'), style: 'full' })
                              },
                            }, h(Icon, { name: speaking ? 'stop' : 'volume', size: 11 }), speaking ? bi('停止', 'Stop') : bi('朗读', 'Speak'))
                          : null,
                      ),
                    )
                  }),
                )
              }),
            ),
          )
        : null,
    )
  }

  return h(
    'div',
    {
      className: 'dnb-view cui-page-wrap',
      'data-cui-page': 'chief',
      'data-cui-theme': resolvedTheme,
    },
    chiefDeskBarNode,
    homeModelBarNode,
    dualChannelStripNode,
    h('section', { className: 'cui-home-zone cui-advisor-zone', 'data-cui-home-zone': 'advisor' },
      h(AdvisorTurnTail, { sessionId: view.sessionId, variant: 'panel', consults: advConsults })),
    // Editorial Goal Brief or Standard Structured Digest
    h('div', { className: 'cui-home-zone', 'data-cui-home-zone': 'digest', 'data-dnb-section': 'chief-digest' },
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
        bodyStyle: { padding: '6px 14px 12px' },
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
              renderEditorialMeta(),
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
          ? h(
              'div',
              { className: 'dnb-editorial-body' },
              blocks.map((blk, i) =>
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
                h('span', null),
                renderEditorialMeta(),
              ),
            )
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
                    onClick: () => patch({ settingsOpen: true, themeOpen: false }),
                  }, modeBadge),
                  h('span', { className: 'cui-chief-onb-kbd' }, bi('Alt+K 命令面板 · Alt+V 语音', 'Alt+K Palette · Alt+V Voice')),
                )
              })(),
            ),
      ),
    ),

    renderHostTeamAlertStrip(),

    // Partitioned Chief Q&A Turn Collections vs System / Execution Receipts
    visibleChat.length > 0
      ? (() => {
          const turns = groupChatHistoryTurnsNewestFirst(visibleChat.slice(-32))
          const qaCount = turns.filter(t => t.kind === 'turn').length
          const receiptCount = turns.filter(t => t.replies.some(r => isReceiptChatItem(r))).length
          const filteredTurns = chatFilter === 'receipt'
            ? turns.filter(t => t.replies.some(r => isReceiptChatItem(r)))
            : (chatFilter === 'qa' ? turns.filter(t => t.kind === 'turn') : turns)

          const formatChiefReplyEffortBadge = (it) => {
            const eff = String((it && it.thinkingEffort) || '').trim().toLowerCase()
            if (!eff) return ''
            const opt = THINKING_EFFORT_OPTIONS.find(o => o.key === eff)
            const label = opt ? opt.shortLabel : eff
            return (it && it.thinkingEffortMode === 'auto') ? `自动思考·${label}` : `思考${label}`
          }

          const isExpandableReply = (item) => {
            if (!item) return false
            if (isReceiptChatItem(item)) return true
            const txt = String(item.text || '')
            return txt.includes('\n') || txt.length > 96
          }

          const renderExtMemoryPill = (item, keyPrefix = '') => {
            const mr = item && item.memoryRecall
            const mb = item && item.moodBadge
            if ((!mr || !mr.count) && (!mb || !mb.text)) return null
            const recKey = `${keyPrefix}${item.id || item.at || 'latest'}`
            const recOpen = Boolean(expandedRecallIds[recKey])
            return h(
              'div',
              { style: { marginTop: 6, display: 'flex', flexDirection: 'column', gap: 4 } },
              h(
                'div',
                { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
                mr && mr.count
                  ? h('button', {
                      type: 'button',
                      className: 'dnb-mini-btn',
                      style: { fontSize: 10.5, padding: '2px 7px' },
                      onClick: () => setExpandedRecallIds(prev => ({ ...prev, [recKey]: !prev[recKey] })),
                    }, `${recOpen ? '▾' : '▸'} 🧠 ${bi(`已参考 ${mr.count} 条外部记忆`, `Referenced ${mr.count} external memor${mr.count > 1 ? 'ies' : 'y'}`)}${mr.provider ? ` · ${mr.provider}` : ''}${mr.latencyMs ? ` · ${mr.latencyMs}ms` : ''}`)
                  : null,
                mb && mb.text
                  ? h('span', {
                      className: 'dnb-tag',
                      title: mb.detail || mb.text,
                      style: { fontSize: 10.5, opacity: 0.9 },
                    }, `${mb.glyph || '💫'} ${mb.text}`)
                  : null,
              ),
              recOpen && mr && Array.isArray(mr.items) && mr.items.length > 0
                ? h(
                    'div',
                    {
                      style: {
                        padding: '6px 8px',
                        borderRadius: 8,
                        border: '1px solid var(--dnb-border)',
                        background: 'var(--dnb-surface-2, rgba(127,127,127,0.06))',
                        fontSize: 11,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                      },
                    },
                    mr.items.map((rec, rIdx) =>
                      h(
                        'div',
                        { key: rec.id || rIdx, style: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6 } },
                        h('span', { style: { color: 'var(--dnb-text-2)', lineHeight: 1.4 } },
                          `[${rec.evidence === 'observed' ? '实证' : rec.evidence === 'inferred' ? '推断' : '记录'}${rec.source ? ' · ' + rec.source : ''}] ${rec.preview}`),
                        mr.canRetract && rec.id
                          ? h('button', {
                              type: 'button',
                              className: 'dnb-mini-btn',
                              style: { fontSize: 10, flexShrink: 0 },
                              onClick: () => void retractExternalMemoryApi([rec.id]),
                            }, bi('撤回', 'Retract'))
                          : null,
                      ),
                    ),
                  )
                : null,
            )
          }

          const renderTurnReplyCard = (item) => {
            const isReceipt = isReceiptChatItem(item)
            const effortBadge = formatChiefReplyEffortBadge(item)
            const expandable = isExpandableReply(item)
            const isReplyOpen = !expandable || Boolean(expandedReplyIds[item.id])
            const actionsArr = Array.isArray(item.actions) ? item.actions.filter(Boolean) : []
            const primaryActionLabel = actionsArr[0] || (isReceipt ? bi('操作记录', 'Log') : bi('参谋长回答', 'Reply'))
            const isSleepAction = /休眠|关停/.test(primaryActionLabel)
            const actionTone = isSleepAction ? 'muted' : (isReceipt ? 'sage' : 'accent')
            const summaryLine = extractReplySummaryLine(item.text) || clampTitle(String(item.text || ''), 88)
            const toggleReply = () => setExpandedReplyIds(prev => ({
              ...prev,
              [item.id]: !prev[item.id],
            }))
            const ttsState = view.ttsPlayer || {}
            const ttsItemId = 'chat:' + item.id
            const canCopyReply = Boolean(String(item.text || '').trim())
            const copyBtn = canCopyReply
              ? h('button', {
                  type: 'button',
                  className: 'dnb-tts-btn cui-copy-reply-btn',
                  'data-cui-copy-reply': '1',
                  'aria-label': bi('复制这条回复', 'Copy reply'),
                  title: bi('一键复制完整内容', 'Copy full reply'),
                  onClick: e => {
                    e.stopPropagation()
                    copyText(String(item.text || ''), bi('📋 已复制参谋长回复', '📋 Reply copied'))
                  },
                }, h(Icon, { name: 'copy', size: 11 }))
              : null
            const canSpeakReply = item.role === 'chief' && Boolean(String(item.text || '').trim())
            const isThisSpeaking = ttsState.itemId === ttsItemId && (ttsState.status === 'playing' || ttsState.status === 'loading')
            const ttsBtn = canSpeakReply
              ? h('button', {
                  type: 'button',
                  className: 'dnb-tts-btn',
                  'data-active': isThisSpeaking ? '1' : '0',
                  'aria-label': isThisSpeaking ? bi('停止朗读', 'Stop reading') : bi('朗读这条回复', 'Read reply aloud'),
                  title: isThisSpeaking ? bi('点击停止朗读', 'Click to stop') : bi('朗读这条回复', 'Read this reply aloud'),
                  onClick: e => {
                    e.stopPropagation()
                    if (isThisSpeaking) stopChiefSpeech()
                    else void speakChiefText(item.text, { itemId: ttsItemId, label: summaryLine || bi('参谋长回复', 'Chief Reply'), style: 'full' })
                  },
                }, h(Icon, { name: isThisSpeaking ? 'stop' : 'volume', size: 11 }))
              : null

            const archMatch = isReceipt ? String(item.text || '').match(/#(arch-[a-z0-9-]+)/i) : null
            const linkedArchiveId = archMatch ? archMatch[1] : ''
            const archiveJumpBtn = linkedArchiveId
              ? h(
                  'div',
                  { style: { marginTop: 6, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
                  h('button', {
                    type: 'button',
                    className: 'dnb-pill',
                    'data-cui-receipt-archive-jump': linkedArchiveId,
                    style: { height: 22, padding: '0 9px', fontSize: 11 },
                    'data-cui-tip': bi('跳转到「资料」页展开这份自动备份内容', 'Open Docs tab and view this auto-saved backup'),
                    onClick: e => {
                      e.stopPropagation()
                      patch({ tab: 'archive', archiveFocusKey: `session:${linkedArchiveId}` })
                      void loadArchiveDetail(linkedArchiveId, false, { scope: 'session' })
                    },
                  }, bi('🗄️ 查看自动备份内容', '🗄️ View Auto-Saved Backup')),
                )
              : null

            if (!expandable) {
              return h(
                'div',
                {
                  key: item.id,
                  className: 'dnb-turn-reply-item',
                  'data-role': isReceipt ? 'receipt' : (item.role === 'chief' ? 'chief' : 'user'),
                  'data-open': '1',
                },
                h(
                  'div',
                  { className: 'dnb-reply-short-head' },
                  h('span', { className: 'dnb-reply-action-txt', 'data-tone': actionTone },
                    item.isOneStopReport
                      ? bi('执行总结', 'Summary')
                      : (item.resumeTaskId ? bi('授权后继续', 'Resumed') : primaryActionLabel)),
                  h(
                    'div',
                    { style: { display: 'inline-flex', alignItems: 'center', gap: 5 } },
                    copyBtn,
                    ttsBtn,
                    h(
                      'span',
                      { className: 'dnb-reply-time' },
                      effortBadge ? `${effortBadge} · ${timeLabel(item.at)}` : timeLabel(item.at),
                    ),
                  ),
                ),
                renderStructuredText(item.text),
                archiveJumpBtn,
                renderExtMemoryPill(item, 'short-'),
              )
            }

            return h(
              'div',
              {
                key: item.id,
                className: 'dnb-turn-reply-item',
                'data-role': isReceipt ? 'receipt' : (item.role === 'chief' ? 'chief' : 'user'),
                'data-open': isReplyOpen ? '1' : '0',
              },
              h(
                'div',
                { className: 'dnb-reply-summary-row' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dnb-reply-summary-btn',
                    title: isReplyOpen ? bi('点击收起详情', 'Click to collapse') : bi('点击展开详情', 'Click to expand'),
                    onClick: toggleReply,
                  },
                  h(
                    'span',
                    { className: 'dnb-reply-summary-left' },
                    h('span', { className: 'dnb-reply-chevron' }, isReplyOpen ? '▾' : '▸'),
                    h('span', { className: 'dnb-reply-summary-text' }, summaryLine),
                  ),
                  h(
                    'span',
                    { className: 'dnb-reply-summary-right' },
                    h('span', { className: 'dnb-reply-action-txt', 'data-tone': actionTone }, primaryActionLabel),
                    h('span', { className: 'dnb-reply-time' }, timeLabel(item.at)),
                  ),
                ),
                copyBtn,
                ttsBtn,
              ),
              isReplyOpen
                ? h(
                    'div',
                    { className: 'dnb-reply-detail' },
                    renderStructuredText(item.text),
                    archiveJumpBtn,
                    renderExtMemoryPill(item, 'exp-'),
                    (effortBadge || actionsArr.length > 1 || item.isOneStopReport || item.resumeTaskId)
                      ? h(
                          'div',
                          { className: 'dnb-reply-detail-meta' },
                          item.isOneStopReport ? h('span', null, bi('一站式战报回执', 'One-stop report')) : null,
                          item.resumeTaskId ? h('span', null, bi('授权后继续结果', 'Resumed after approval')) : null,
                          effortBadge ? h('span', null, `${bi('思考深度', 'Effort')}: ${effortBadge}`) : null,
                          actionsArr.map((actTag, idx) => h('span', { key: idx }, actTag)),
                        )
                      : null,
                  )
                : null,
            )
          }

          const collapsedMap = view.qaCollapsedTurnIds || {}
          const anyTurnCollapsed = filteredTurns.some(t => Boolean(collapsedMap[t.id]))
          const allRepliesExpanded = filteredTurns.every(t =>
            t.replies.every(r => !isExpandableReply(r) || Boolean(expandedReplyIds[r.id])),
          )
          const allExpandedNow = showHistory && filteredTurns.length > 0 && !anyTurnCollapsed && allRepliesExpanded

          return h(
            'div',
            { className: 'cui-home-zone', 'data-cui-home-zone': 'chat', 'data-dnb-section': 'chief-chat' },
            h(
              AccCard,
              {
                open: showHistory,
                onToggle: () => setShowHistory(v => !v),
              tone: 'slate',
              className: 'dnb-qa-section',
              title: bi('问答与记录', 'Q&A & Log'),
              count: `${turns.length}`,
              bodyStyle: { padding: 0 },
              actions: h(
                'div',
                { className: 'dnb-text-filter-bar dnb-qa-filter-quiet', style: { padding: 0, gap: 4 } },
                [
                  { key: 'all', label: `${bi('全部', 'All')} ${turns.length}` },
                  { key: 'qa', label: `${bi('问答', 'Q&A')} ${qaCount}` },
                  { key: 'receipt', label: `${bi('含回执', 'With Log')} ${receiptCount}` },
                ].map(opt =>
                  h('button', {
                    key: opt.key,
                    type: 'button',
                    className: 'dnb-text-filter-btn',
                    'data-active': chatFilter === opt.key ? '1' : '0',
                    onClick: () => {
                      setChatFilter(opt.key)
                      if (!showHistory) setShowHistory(true)
                    },
                  }, opt.label),
                ),
                filteredTurns.length > 0
                  ? h(
                      React.Fragment,
                      null,
                      h('span', { className: 'dnb-qa-filter-sep', 'aria-hidden': 'true' }, '|'),
                      h('button', {
                        type: 'button',
                        className: 'dnb-text-filter-btn',
                        title: allExpandedNow ? bi('全部折叠', 'Collapse all') : bi('全部展开', 'Expand all'),
                        onClick: () => {
                          if (!showHistory) {
                            setShowHistory(true)
                            patch({ qaCollapsedTurnIds: {} })
                            const nextExpanded = {}
                            for (const t of filteredTurns) {
                              for (const r of t.replies) {
                                if (isExpandableReply(r)) nextExpanded[r.id] = true
                              }
                            }
                            setExpandedReplyIds(nextExpanded)
                            return
                          }
                          if (allExpandedNow) {
                            const nextMap = {}
                            for (const t of filteredTurns) nextMap[t.id] = true
                            patch({ qaCollapsedTurnIds: nextMap })
                            setExpandedReplyIds({})
                          } else {
                            patch({ qaCollapsedTurnIds: {} })
                            const nextExpanded = {}
                            for (const t of filteredTurns) {
                              for (const r of t.replies) {
                                if (isExpandableReply(r)) nextExpanded[r.id] = true
                              }
                            }
                            setExpandedReplyIds(nextExpanded)
                          }
                        },
                      }, allExpandedNow ? bi('全部折叠', 'Collapse all') : bi('全部展开', 'Expand all')),
                    )
                  : null,
              ),
            },
            filteredTurns.length > 0
              ? h(
                  'div',
                  { className: 'dnb-qa-stream' },
                  filteredTurns.map(turn => {
                    const q = turn.question
                    const repliesToShow = chatFilter === 'receipt' && turn.kind === 'system'
                      ? turn.replies.filter(r => isReceiptChatItem(r))
                      : turn.replies
                    const isTurnCollapsed = Boolean(collapsedMap[turn.id])
                    const toggleTurn = () => patch({
                      qaCollapsedTurnIds: {
                        ...(view.qaCollapsedTurnIds || {}),
                        [turn.id]: !isTurnCollapsed,
                      },
                    })
                    return h(
                      'div',
                      {
                        key: turn.id,
                        className: 'dnb-qa-turn-box',
                        'data-turn-kind': turn.kind,
                        'data-collapsed': isTurnCollapsed ? '1' : '0',
                      },
                      q
                        ? h(
                            'div',
                            {
                              className: 'dnb-turn-question',
                              title: isTurnCollapsed ? '点击展开这轮对话' : '点击收起这轮对话',
                              onClick: toggleTurn,
                            },
                            h(
                              'div',
                              { className: 'dnb-turn-q-row' },
                              h(
                                'div',
                                { className: 'dnb-turn-q-main' },
                                h('span', { className: 'dnb-qa-who', 'data-role': 'user' }, bi('你', 'You')),
                                q.imageCount > 0
                                  ? h('span', { className: 'dnb-qa-img-pill' }, `🖼 ×${q.imageCount}`)
                                  : null,
                                q.text
                                  ? h('span', {
                                      className: 'dnb-turn-q-text',
                                      'data-clamped': isTurnCollapsed ? '1' : '0',
                                    }, q.text)
                                  : null,
                              ),
                              h(
                                'div',
                                { className: 'dnb-turn-q-meta' },
                                isTurnCollapsed && repliesToShow.length > 0
                                  ? h('span', null, `${repliesToShow.length} 条`)
                                  : null,
                                h('span', null, timeLabel(q.at)),
                                h(Icon, {
                                  name: 'chevron',
                                  size: 12,
                                  style: {
                                    color: 'var(--dnb-text-3)',
                                    transform: isTurnCollapsed ? 'rotate(0deg)' : 'rotate(90deg)',
                                    transition: 'transform 0.16s ease',
                                  },
                                }),
                              ),
                            ),
                          )
                        : h(
                            'div',
                            {
                              className: 'dnb-turn-question',
                              title: isTurnCollapsed ? '点击展开这组记录' : '点击收起这组记录',
                              onClick: toggleTurn,
                            },
                            h(
                              'div',
                              { className: 'dnb-turn-q-row' },
                              h(
                                'div',
                                { className: 'dnb-turn-q-main' },
                                h('span', { className: 'dnb-qa-who', 'data-role': 'system' }, bi('系统', 'Sys')),
                                h('span', { className: 'dnb-turn-q-text', style: { color: 'var(--dnb-text-2)', fontWeight: 450 } },
                                  bi('系统自动记录', 'System log')),
                              ),
                              h(
                                'div',
                                { className: 'dnb-turn-q-meta' },
                                repliesToShow.length > 0
                                  ? h('span', null, `${repliesToShow.length} 条`)
                                  : null,
                                turn.at ? h('span', null, timeLabel(turn.at)) : null,
                                h(Icon, {
                                  name: 'chevron',
                                  size: 12,
                                  style: {
                                    color: 'var(--dnb-text-3)',
                                    transform: isTurnCollapsed ? 'rotate(0deg)' : 'rotate(90deg)',
                                    transition: 'transform 0.16s ease',
                                  },
                                }),
                              ),
                            ),
                          ),
                      !isTurnCollapsed && repliesToShow.length > 0
                        ? h(
                            'div',
                            { className: 'dnb-turn-replies' },
                            repliesToShow.map(renderTurnReplyCard),
                          )
                        : null,
                    )
                  }),
                )
              : h('div', { className: 'dnb-cell', style: { fontSize: 11.5, color: 'var(--dnb-text-3)' } },
                  chatFilter === 'receipt' ? '还没有操作记录' : '还没有提问记录'),
          ),
          )
        })()
      : null,
  )
}

export { ChiefVoiceController, ChiefComposerBar }
