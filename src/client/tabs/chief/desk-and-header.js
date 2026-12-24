/**
 * src/client/tabs/chief/desk-and-header.js — 渠道 1：认知桌面条、官方团队提醒与编辑元信息渲染。
 * Extracted from src/client/tabs/chief.js.
 */
import { h } from '../../react-runtime.js'
import { bi } from '../../i18n.js'
import { store, patch } from '../../store.js'
import { clampTitle, relativeTimeLabel, shortModelName, isInternalProbeName } from '../../utils.js'
import { copyText, mutateArchiveApi } from '../../api.js'
import { buildSessionReportMarkdown, downloadSessionReportMarkdown } from '../../report.js'
import { Icon, parseNarrativeBlocks, parseSixGoalBrief, isBenignQuietStatusText } from '../../components/common.js'


export function computeChiefTabViewData({ board, view, conversation, sec }) {
  const narrative = sec.narrative || {}
  const chat = (conversation && !view.sessionId)
    ? []
    : (Array.isArray(sec.chat) ? sec.chat : [])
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

  return {
    narrative,
    chat,
    notes,
    isConciseMode,
    hasRealBoardProgress,
    isZeroTokenEmptyPlaceholder,
    sixGoalRows,
    useSixBriefCards,
    blocks,
    hState,
    hMeta,
    isHandoffPinned,
    syncOnDigest,
    exportReport,
    digestStatusText,
    digestPreview,
    chiefLedger,
    managedRun,
    finalGateReserve,
    finalGateRemain,
    ledgerTotalCalls,
    ledgerTotalTok,
    ledgerChipLabel,
    modelLabel,
    isSimpleMode,
    goalRow,
    blockedRow,
    userNeedRow,
    alertRows,
    quietEmptyRows,
    mainBriefRows,
    deskItemsData,
  }
}

export function renderChiefHostTeamAlertStrip(ctx) {
  const { hostTeamWarnAlerts } = ctx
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
          onClick: () => patch({ tab: 'peers', settingsOpen: false }),
        }, bi('查看协同', 'View activity')),
      ),
    )
  }

export function renderChiefEditorialMeta(ctx) {
  const { narrative, digestStatusText, ledgerTotalCalls, ledgerChipLabel, modelLabel } = ctx
  return (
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
              patch({ settingsOpen: true, settingsSubTab: 'safety' })
            },
          }, ledgerChipLabel)
        : null,
      h('span', null, digestStatusText),
    )
  )
}

export function renderChiefDeskChips(ctx) {
  const { view, deskItemsData } = ctx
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




export function renderChiefDeskHeadSummary(ctx) {
  const { deskItemsData } = ctx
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




export function renderChiefDeskTuneBtn() {
  return h('button', {
    type: 'button',
    className: 'cui-chief-desk-tune',
    'data-cui-chief-desk-tune': '1',
    'aria-label': bi('调整认知桌面设置', 'Tune Cognitive Desk'),
    'data-cui-tip-title': bi('认知桌面设置', 'Cognitive Desk Settings'),
    'data-cui-tip': bi('跳转并展开容量预设、槽位上限、Token 预算与批量清空操作。', 'Jump to Desk presets, slot/token caps & batch actions.'),
    onClick: () => patch({ tab: 'archive', archiveOpenDeskSettings: true }),
  }, h(Icon, { name: 'sliders', size: 11 }))
}
