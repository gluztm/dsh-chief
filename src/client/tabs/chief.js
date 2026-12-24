/**
 * Main Panel Tab components — Chief / Assistant Tab 总控门面（1 总控 + 2 渠道）
 *
 *   - 渠道 1：./chief/desk-and-header.js   （认知桌面条、提醒条、编辑元信息）
 *   - 渠道 2：./chief/overview-sections.js （进展摘要卡）
 */
import { SimpleConversation } from '../simple/home.js'
import { accessResults } from '../simple/result-library.js'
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
import {
  computeChiefTabViewData,
  renderChiefHostTeamAlertStrip,
  renderChiefEditorialMeta,
  renderChiefDeskChips,
  renderChiefDeskHeadSummary,
  renderChiefDeskTuneBtn,
} from './chief/desk-and-header.js'
import { renderChiefDigestSection } from './chief/overview-sections.js'
import { CuiExpertPulseHero } from './chief/expert-visuals.js'

const INTERNAL_CHANNEL_TEXT_RE = /(?:^\s*(?:-\s*)?【[^】]*(?:优先问询回执|Advisor\s*只读通道|Chief\+Router\s*通道|收到主对话直传请求|水泡派单|链式接力|L0\s*顾问只读督导巡检|L1\s*助手督导建议|强介入督导|主动取档上桌|梦境漫游|@\S+\s*(?:交卷|异常中断))[^】]*】|^\s*(?:已通过\s*Chief\+Router\s*原路回传问询|看板侧提示该问询已结案))/i
const LEAKED_TOOL_RECEIPT_RE = /(?:工具\s*#\d+[^\n]*执行回执|"toolCalls"\s*:\s*\[)/i

function stripEmbeddedToolCallsSimple(input) {
  const s = String(input || '')
  let out = ''
  let i = 0
  while (i < s.length) {
    const idx = s.indexOf('{', i)
    if (idx === -1) {
      out += s.slice(i)
      break
    }
    let depth = 0
    let inStr = false
    let esc = false
    let end = -1
    for (let j = idx; j < s.length; j += 1) {
      const ch = s[j]
      if (inStr) {
        if (esc) esc = false
        else if (ch === '\\') esc = true
        else if (ch === '"') inStr = false
        continue
      }
      if (ch === '"') { inStr = true; continue }
      if (ch === '{') depth += 1
      else if (ch === '}') {
        depth -= 1
        if (depth === 0) { end = j; break }
      }
    }
    if (end !== -1) {
      const candidate = s.slice(idx, end + 1)
      if (/"toolCalls"\s*:\s*\[/i.test(candidate)) {
        out += s.slice(i, idx)
        try {
          const obj = JSON.parse(candidate)
          const rep = obj && typeof obj.reply === 'string' ? obj.reply.trim() : ''
          if (rep && !rep.startsWith('{')) out += `\n${rep}\n`
        } catch {}
        i = end + 1
        continue
      }
    }
    out += s.slice(i, idx + 1)
    i = idx + 1
  }
  return out
}

function stripLeakedToolCallsText(raw) {
  let s = String(raw || '')
  if (!LEAKED_TOOL_RECEIPT_RE.test(s)) return s
  s = s.replace(/```(?:json|js|javascript)?\s*(\{[\s\S]*?"toolCalls"\s*:\s*\[[\s\S]*?\})\s*```/gi, (_, jsonBody) => {
    try {
      const obj = JSON.parse(jsonBody)
      if (obj && typeof obj === 'object' && Array.isArray(obj.toolCalls)) {
        const rep = typeof obj.reply === 'string' ? obj.reply.trim() : ''
        return rep && !rep.startsWith('{') ? `\n${rep}\n` : '\n'
      }
    } catch {}
    return '\n'
  })
  s = s.replace(/^\s*#{1,4}\s*工具\s*#\d+[^\n]*执行回执[^\n]*$/gim, '')
  s = s.replace(/^\s*工具\s*#\d+\s+[A-Za-z0-9_.-]+\s+执行回执[^\n]*$/gim, '')
  s = s.replace(/^\s*##\s*第\s*\d+\s*步实权工具真实执行结果[^\n]*$/gim, '')
  s = stripEmbeddedToolCallsSimple(s)
  const trimmed = s.trim()
  if (/^\s*\{[\s\S]*"toolCalls"\s*:\s*\[[\s\S]*\}\s*$/i.test(trimmed)) {
    try {
      const obj = JSON.parse(trimmed)
      if (obj && typeof obj === 'object' && Array.isArray(obj.toolCalls)) {
        s = (typeof obj.reply === 'string' && !obj.reply.trim().startsWith('{')) ? obj.reply : ''
      }
    } catch {
      s = ''
    }
  }
  return s.replace(/^\s*#{1,6}\s*$/gm, '').replace(/\n{3,}/g, '\n\n').trim()
}

export function isInternalChannelChatItem(item) {
  if (!item || typeof item !== 'object') return false
  if (item.role === 'user') return false
  if (item.kind === 'consult' || item.kind === 'chatter') return true
  if (item.internalChannel) return true
  const acts = Array.isArray(item.actions) ? item.actions : []
  if (acts.some(a => /问询已回执|主对话直传求助|转交\s*@|编队工作中已锁死|解开对应执行锁|L0\s*只读巡检|L1\s*内务自治/.test(String(a || '')))) {
    return true
  }
  const rawTxt = String(item.text || '')
  if (item.role === 'chief' && LEAKED_TOOL_RECEIPT_RE.test(rawTxt)) {
    if (!stripLeakedToolCallsText(rawTxt).trim()) return true
  }
  return INTERNAL_CHANNEL_TEXT_RE.test(rawTxt)
}

export function isReceiptChatItem(item) {
  if (!item || typeof item !== 'object') return false
  if (item.kind === 'chatter' || item.kind === 'consult') return false
  if (item.kind === 'receipt' || item.kind === 'completion') return true
  if (item.kind === 'qa') return false
  if (item.role !== 'chief') return false
  const acts = Array.isArray(item.actions) ? item.actions : []
  if (acts.length > 0) return true
  return /^\s*-?\s*【(?:✅|⛔|⚠️|🛡️|🔐|📋|⚡|已允许|已拒绝|已批准|已执行|统一执行)/.test(String(item.text || ''))
}

export function formatSimpleChatText(rawText, receiptEvent = null) {
  const kind = receiptEvent && typeof receiptEvent === 'object' ? String(receiptEvent.kind || '') : ''
  if (kind === 'compaction') return bi('已自动整理上下文并保存阶段记录，继续推进更流畅。', 'Context auto-compacted and stage notes saved.')
  if (kind === 'approval_exec') return bi('已确认并交由后台开始执行。', 'Confirmed — background execution started.')
  if (kind === 'approval_failed') return bi('该步骤暂未完成，可重试或调整方案。', 'Step did not finish — ready to retry.')
  if (kind === 'approval_rejected') return bi('已拒绝本次操作。', 'Action declined.')
  if (kind === 'away_sleep') return bi('离桌托管已按保护规则自动暂停，随时可继续。', 'Away mode paused automatically by safety limits.')
  const s = String(rawText || '').trim()
  if (!s) return ''
  if (/^(?:-\s*)?(?:【[^】]*(?:智选压缩|隔夜冷压)[^】]*】|✦?\s*(?:智选压缩|隔夜冷压)\b)/.test(s)) {
    return bi('已自动整理上下文并保存阶段记录，继续推进更流畅。', 'Context auto-compacted and stage notes saved.')
  }
  if (/^(?:-\s*)?【[^】]*已允许并执行[^】]*】/.test(s)) {
    return bi('已确认并交由后台开始执行。', 'Confirmed — background execution started.')
  }
  if (/^(?:-\s*)?【[^】]*已拒绝本次操作[^】]*】/.test(s)) {
    return bi('已拒绝本次操作。', 'Action declined.')
  }
  if (/^(?:-\s*)?【[^】]*托管自动休眠[^】]*】/.test(s)) {
    return bi('离桌托管已按保护规则自动暂停，随时可继续。', 'Away mode paused automatically by safety limits.')
  }
  if (/^(?:-\s*)?【[^】]*已批准提权[^】]*】/.test(s)) {
    return bi('已确认执行权限，正在继续推进。', 'Execution permission confirmed — continuing.')
  }
  if (/^(?:-\s*)?【[^】]*(?:已申请提权|已发起提权请示)[^】]*】/.test(s)) {
    return bi('需要你的授权确认，同意后会立即继续。', 'Needs your approval to proceed.')
  }
  if (/^(?:-\s*)?【[^】]*(?:主动取档上桌|梦境漫游|强介入督导|一站式战报回执|逐项授权|已完成抢救与上下文压缩|压缩未完成|托管硬预算熔断)[^】]*】/.test(s)) {
    return bi('已完成一次后台协同整理。', 'Completed a background sync step.')
  }
  const cleanedLines = stripLeakedToolCallsText(s)
    .split(/\r?\n/)
    .filter(line => !/^\s*(?:-\s*)?【(?:派单未发出\s*·\s*拦截回执|🔐?\s*(?:已申请提权|已发起提权请示)|🔒?\s*权限受限[^】]*|⚠️?\s*主对话通道受阻|🛑?\s*托管硬预算熔断)】/.test(line))
    .map(line => line
      .replace(/（relay）/gi, '')
      .replace(/\(relay\)/gi, '')
      .replace(/【(?:⚠️?\s*主对话通道受阻|🔒?\s*权限受限[^】]*)】\s*/g, '')
      .replace(/「(?:L[0-3]|相关位置)\s*·\s*[^」]+」/g, '当前模式'))
    .join('\n')
    .replace(/^\s*#{1,6}\s*$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return cleanedLines || (LEAKED_TOOL_RECEIPT_RE.test(s) ? '' : s)
}

const STALE_CONFIRM_FULL_LINE_RE = /^\s*(?:这项任务需要交由主对话动手制作并写入文件[，,]?)?\s*请在弹出的(?:确认窗口中点击「允许本次操作」|权限确认中同意升级)[^\n]*$/
const STALE_CONFIRM_TAIL_RE = /[，,。；;\s]*请在弹出的(?:确认窗口中点击「允许本次操作」|权限确认中同意升级)[^\n]*$/

export function prepareSimpleTurnReplies({ rawReplies = [], latestInFeed = null, hasLatestHighlight = false } = {}) {
  const src = Array.isArray(rawReplies) ? rawReplies : []
  const quietTexts = new Set([
    bi('已确认并交由后台开始执行。', 'Confirmed — background execution started.'),
    bi('已确认执行权限，正在继续推进。', 'Execution permission confirmed — continuing.'),
    bi('已完成一次后台协同整理。', 'Completed a background sync step.'),
    bi('已自动整理上下文并保存阶段记录，继续推进更流畅。', 'Context auto-compacted and stage notes saved.'),
  ])

  const filtered = []
  for (let idx = 0; idx < src.length; idx += 1) {
    const it = src[idx]
    if (!it) continue
    const body = formatSimpleChatText(it.text, it.receiptEvent)
    if (!/请在弹出的(?:确认窗口中点击|权限确认中同意)/.test(body)) {
      filtered.push({ reply: it, displayText: body })
      continue
    }
    const hasLaterConfirmed = src.slice(idx + 1).some(later => {
      const lb = formatSimpleChatText(later?.text, later?.receiptEvent)
      return /已确认|开始执行|已交由|已交付|已完成/.test(lb)
    })
    if (!hasLaterConfirmed) {
      filtered.push({ reply: it, displayText: body })
      continue
    }
    const stripped = body
      .split(/\r?\n/)
      .filter(line => !STALE_CONFIRM_FULL_LINE_RE.test(line))
      .map(line => line.replace(STALE_CONFIRM_TAIL_RE, '').trim())
      .filter(Boolean)
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
    if (stripped) {
      filtered.push({ reply: { ...it, _simpleDisplayText: stripped }, displayText: stripped })
    }
  }

  const isQuietEntry = (entry) => Boolean(
    entry.reply?.role === 'chief'
    && !entry.reply.delivered
    && !entry.reply.suggestions?.length
    && entry.displayText
    && quietTexts.has(entry.displayText),
  )
  const hasSubstantiveChiefReply = filtered.some(entry => entry.reply?.role === 'chief' && entry.displayText && !isQuietEntry(entry))
  let promoteIndex = -1
  if (!hasSubstantiveChiefReply) {
    for (let i = filtered.length - 1; i >= 0; i -= 1) {
      if (isQuietEntry(filtered[i])) {
        promoteIndex = i
        break
      }
    }
  }

  const repliesToShow = []
  const quietLines = []
  let firstQuietId = ''
  for (let i = 0; i < filtered.length; i += 1) {
    const { reply } = filtered[i]
    const quiet = isQuietEntry(filtered[i])
    if (!quiet || i === promoteIndex || (reply === latestInFeed && hasLatestHighlight)) {
      repliesToShow.push(reply)
      continue
    }
    if (!firstQuietId) firstQuietId = reply.id
    quietLines.push(filtered[i].displayText)
  }
  if (quietLines.length > 0) {
    repliesToShow.push({ id: firstQuietId || 'quiet-merged', quietLog: quietLines })
  }
  return repliesToShow
}

export function ChiefTab({ board, view, themeId = '', conversation = null }) {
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

  const {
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
  } = computeChiefTabViewData({ board, view, conversation, sec })

  const chiefDeskBarNode = !deskItemsData
    ? null
    : h(
        'div',
        { className: 'cui-chief-desk-bar', 'data-cui-chief-desk-bar': '1' },
        h(
          'div',
          { className: 'cui-chief-desk-head-row' },
          renderChiefDeskHeadSummary({ deskItemsData }),
          renderChiefDeskTuneBtn(),
        ),
        renderChiefDeskChips({ view, deskItemsData }),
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
          renderChiefDeskHeadSummary({ deskItemsData }),
          h(
            'div',
            { className: 'cui-simple-desk-ops' },
            h('button', {
              type: 'button',
              className: 'cui-simple-fold-btn cui-simple-desk-toggle',
              onClick: () => setSimpleDeskExpanded(v => !v),
            }, simpleDeskExpanded ? bi('收起', 'Hide') : bi('展开', 'Show')),
            renderChiefDeskTuneBtn(),
          ),
        ),
        simpleDeskExpanded ? renderChiefDeskChips({ view, deskItemsData }) : null,
      )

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

  const homeModelBarNode = (() => {
    const mMeta = view.chiefMeta || {}
    if (mMeta.sessionEnabled === false) return null
    const catalog = view.secModelsCatalog || (sec && sec.models) || null
    const followRef = (catalog && (catalog.followRef || catalog.defaultRef)) || mMeta.followModelRef || ''
    const chiefRawRef = mMeta.modelRef || followRef || ''
    const chiefOff = chiefRawRef === '__none__'
    const chiefDisp = chiefOff ? null : compactModelDisplay(chiefRawRef, catalog, 42)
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
    const advDisp = advisorOff ? null : compactModelDisplay(advisorRefEff, catalog, 42)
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
        'data-compact': '1',
      },
      h(
        'button',
        {
          type: 'button',
          className: 'cui-home-model-tile',
          'data-cui-home-model-slot': 'chief',
          'data-role': 'chief',
          'data-off': chiefOff ? '1' : '0',
          'data-cui-tip-title': bi('参谋 · 日常（日常问答与统筹）', 'Chief · Daily (Q&A & Routing)'),
          'data-cui-tip-meta': chiefSub,
          'data-cui-tip': bi(
            '负责日常问答、统筹路由、子代理协同、进度摘要与无感优先问询（chief_router）。点击直接切换日常模型与思考深度。',
            'Handles daily Q&A, routing, coordination, summaries & silent inquiries (chief_router). Click to pick daily model & effort.',
          ),
          title: `${(chiefDisp && chiefDisp.full) || chiefRawRef || chiefName} · ${chiefSub}`,
          onClick: e => openModelSlot('chief', e),
        },
        h('span', { className: 'cui-home-model-role' },
          h('span', { className: 'cui-home-model-dot', 'aria-hidden': 'true' }),
          bi('参谋', 'Chief')),
        h('span', { className: 'cui-home-model-name' }, chiefName),
        chiefSlotBadge
          ? h('span', {
              className: 'cui-home-model-badge',
              ...(chiefSlotBadge.alert ? { 'data-alert': chiefSlotBadge.alert } : {}),
            }, chiefSlotBadge.text)
          : null,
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
          'data-cui-tip-title': bi('复核 · 只读（查风险与终检）', 'Reviewer · Read-Only'),
          'data-cui-tip-meta': advisorOff
            ? bi('当前已暂停', 'Paused')
            : (hasExplicitAdvisor
                ? `${bi('独立复核 · ', 'Dedicated · ')}${mMeta.advisorModelRef}`
                : advisorSub),
          'data-cui-tip': bi(
            '专责完工前终检、计划前复核、连续卡死与改卷红牌等关键节点（chief_advisor，只读复核、绝不改代码），必要时发只读无感核查或阻断结案。点击即可配置。',
            'Read-only second-opinion reviewer for before_done, before_plan, stuck loops & red cards (chief_advisor, never edits code). Click to assign a stronger model.',
          ),
          title: `${(advDisp && advDisp.full) || advisorRefEff || advisorName} · ${advisorSub}`,
          onClick: e => openModelSlot('advisor', e),
        },
        h('span', { className: 'cui-home-model-role' },
          h('span', { className: 'cui-home-model-dot', 'aria-hidden': 'true' }),
          bi('复核', 'Review')),
        h('span', { className: 'cui-home-model-name' }, advisorName),
        advisorSlotBadge
          ? h('span', {
              className: 'cui-home-model-badge',
              ...(advisorSlotBadge.alert ? { 'data-alert': advisorSlotBadge.alert } : {}),
            }, advisorSlotBadge.text)
          : null,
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
  const visibleChat = conversation
    ? chat.filter(item => item && (item.role === 'user' || (item.role === 'chief' && !isInternalChannelChatItem(item))))
    : (latestReview ? chat.filter(item => {
        if (item?.kind !== 'consult') return true
        if (item.consultId) return item.consultId !== latestReview.id
        const advice = String(latestReview.advice || '').trim()
        return !advice || !item.at || item.at !== latestReview.finishedAt ||
          !String(item.text || '').trim().endsWith(advice)
      }) : chat)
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
    const pendingPrompt = view.secBusy && view.secPendingPrompt && typeof view.secPendingPrompt === 'object'
      && (!view.secPendingPrompt.sessionId || view.secPendingPrompt.sessionId === view.sessionId)
      ? String(view.secPendingPrompt.text || '').trim()
      : ''
    const simpleBaseChat = pendingPrompt
      ? (() => {
          const lastUser = [...visibleChat].reverse().find(m => m && m.role === 'user')
          const alreadyPersisted = Boolean(
            lastUser
            && String(lastUser.text || '').trim() === pendingPrompt
            && Number(lastUser.at || 0) >= Number(view.secPendingPrompt.at || 0) - 5000,
          )
          if (alreadyPersisted) return visibleChat
          return [
            ...visibleChat,
            {
              id: 'pending-user-' + (view.secPendingPrompt.at || Date.now()),
              role: 'user',
              text: pendingPrompt,
              at: Number(view.secPendingPrompt.at) || Date.now(),
              _optimistic: true,
            },
          ]
        })()
      : visibleChat
    const allSimpleTurnsNewest = groupChatHistoryTurnsNewestFirst(simpleBaseChat).filter(t => t.kind === 'turn')
    const simpleTurns = allSimpleTurnsNewest.slice(0, 30)
    const isEmptyFirstRun = Boolean(isZeroTokenEmptyPlaceholder && simpleTasks.length === 0 && simpleTurns.length === 0)
    const simpleVisibleBriefRows = simpleProgressExpanded ? mainBriefRows : mainBriefRows.slice(0, 4)
    const simpleExtraBriefCount = Math.max(0, mainBriefRows.length - 4)
    const allTurns = conversation ? simpleTurns.slice().reverse() : simpleTurns
    const displayedTurns = simpleShowAllQa ? simpleTurns.slice() : simpleTurns.slice(0, 3)
    if (conversation) displayedTurns.reverse()
    const chatFeed = simpleTurns.length > 0
        ? h(
            'section',
            { className: 'cui-home-zone', 'data-cui-home-zone': 'chat' },
            h(
              'div',
              { className: 'cui-home-zone-hd' },
              !conversation && h('span', { className: 'cui-home-zone-title' },
                bi(`近期对话 (${simpleTurns.length})`, `Recent Chat (${simpleTurns.length})`)),
              simpleTurns.length > 3
                ? h('button', {
                    type: 'button',
                    className: 'cui-simple-fold-btn cui-home-zone-fold',
                    onClick: () => setSimpleShowAllQa(v => !v),
                  }, simpleShowAllQa
                    ? bi('只看最近 3 轮', 'Show recent 3')
                    : bi(`展开更早 ${simpleTurns.length - 3} 轮`, `Earlier (${simpleTurns.length - 3})`))
                : null,
            ),
            h(
              'div',
              { className: 'dnb-qa-stream' },
              displayedTurns.map(turn => {
                const isLatestTurn = turn === simpleTurns[0]
                const q = turn.question
                const ttsState = view.ttsPlayer || {}
                const rawRepliesToShow = Array.isArray(turn.replies) ? turn.replies : []
                const hasLatestHighlight = Boolean(view.c4Output?.book || view.c4Team?.run?.result || sec.suggestions?.some(s => s.status === 'pending'))
                const repliesToShow = conversation
                  ? prepareSimpleTurnReplies({ rawReplies: rawRepliesToShow, latestInFeed, hasLatestHighlight })
                  : rawRepliesToShow
                return h(
                  'div',
                  { key: turn.id, className: 'cui-simple-qa-card', 'data-latest': isLatestTurn ? '1' : '0' },
                  q && q.text
                    ? h('div', { className: 'cui-simple-qa-q', 'data-turn-id': turn.id, tabIndex: conversation ? -1 : undefined },
                        h('span', { className: 'dnb-qa-who', 'data-role': 'user' }, bi('我', 'Me')),
                        h('span', null, q.text))
                    : null,
                  repliesToShow.map(item => {
                    if (item.quietLog) return h('details', { key: item.id, className: 'c4-quiet-log' },
                      h('summary', null, bi('后台记录 · ', 'Background log · ') + item.quietLog.length),
                      item.quietLog.map((line, index) => h('div', { key: index }, line)))
                    const txt = conversation
                      ? (typeof item._simpleDisplayText === 'string' ? item._simpleDisplayText : formatSimpleChatText(item.text, item.receiptEvent))
                      : String(item.text || '').trim()
                    if (!txt) return null
                    const meta = item === latestInFeed ? view.secLatestReply : item
                    const details = conversation ? [] : [
                      ...(Array.isArray(meta.actions) ? meta.actions : []),
                      meta.memoryRecall?.count && bi(`参考了 ${meta.memoryRecall.count} 条记忆`, `Used ${meta.memoryRecall.count} memories`),
                      meta.moodBadge?.text,
                    ].filter(Boolean)
                    const deliveredResult = conversation
                      ? (item.delivered?.id
                          ? item.delivered
                          : (isLatestTurn && item === latestInFeed
                              ? (view.c4Output?.sid === view.sessionId && view.c4Output?.book
                                  ? { id: view.c4Output.book.id, version: view.c4Output.version, title: view.c4Output.spec?.title }
                                  : (view.c4Team?.sid === view.sessionId && view.c4Team?.run?.status === 'done' && view.c4Team.run.result
                                      ? view.c4Team.run.result
                                      : null))
                              : null))
                      : null
                    const hasPendingSug = conversation && isLatestTurn && item === latestInFeed &&
                      Array.isArray(sec.suggestions) && sec.suggestions.some(s => s && s.status === 'pending')
                    const outputAlreadyOpen = Boolean(deliveredResult && view.c4Output?.sid === view.sessionId && view.c4Output?.book?.id === deliveredResult.id)
                    const replyBadge = conversation && item.role === 'chief'
                      ? (deliveredResult ? (outputAlreadyOpen ? '' : bi('已交付', 'Delivered')) : (hasPendingSug ? bi('建议', 'Suggestion') : ''))
                      : ''
                    const lineCount = (txt.match(/\n/g) || []).length
                    const isLongReply = isLatestTurn
                      ? txt.length > 1200
                      : (txt.length >= 420 || lineCount >= 9)
                    const replyExpanded = Boolean(expandedReplyIds[item.id])
                    const clamped = Boolean(isLongReply && !replyExpanded)
                    const ttsId = 'chat:' + item.id
                    const speaking = ttsState.itemId === ttsId && (ttsState.status === 'playing' || ttsState.status === 'loading')
                    const chiefLabel = String(view.chiefMeta?.chiefName || bi('参谋', 'Chief')).trim() || bi('参谋', 'Chief')
                    const replyTimeText = Number(item.at) > 0 ? timeLabel(item.at) : ''
                    const showDeliverAnchor = Boolean(conversation && deliveredResult && !outputAlreadyOpen)
                    return h(
                      'div',
                      { key: item.id, className: 'cui-simple-qa-a' },
                      conversation && item.role === 'chief'
                        ? h('div', { className: 'cui-simple-qa-a-head' },
                            h('span', { className: 'cui-simple-qa-dot', 'aria-hidden': 'true' }),
                            h('span', { className: 'cui-simple-qa-who' }, chiefLabel),
                            replyTimeText ? h('span', { className: 'cui-simple-qa-time' }, replyTimeText) : null)
                        : null,
                      h('div', {
                        className: 'cui-simple-qa-a-body',
                        ...(clamped ? { 'data-clamped': '1' } : {}),
                      }, renderStructuredText(txt)),
                      showDeliverAnchor
                        ? h('button', {
                            type: 'button',
                            className: 'cui-simple-qa-deliver-chip',
                            'data-c4-deliver-anchor': '1',
                            onClick: () => void accessResults('open', deliveredResult, deliveredResult.version),
                          },
                            h(Icon, { name: 'layers', size: 13 }),
                            h('span', { className: 'cui-simple-qa-deliver-title' },
                              String(deliveredResult.title || bi('本次成品', 'Deliverable'))),
                            h('span', { className: 'cui-simple-qa-deliver-ver' },
                              bi('已交付', 'Delivered') + (deliveredResult.version ? ' · V' + deliveredResult.version : '')),
                            h('span', { className: 'cui-simple-qa-deliver-go' },
                              bi('打开作品', 'Open result'),
                              h(Icon, { name: 'chevron', size: 11 })))
                        : null,
                      !conversation && details.length > 0 && h('details', { className: 'cui-home-more' },
                        h('summary', null, bi('处理详情', 'Details')),
                        h('div', null, details.join(' · '))),
                      h(
                        'div',
                        { className: 'cui-simple-qa-a-ops' },
                        replyBadge && !showDeliverAnchor
                          ? h('span', {
                              className: 'c4-tag',
                              'data-tone': deliveredResult ? 'ok' : 'info',
                            }, replyBadge)
                          : null,
                        deliveredResult && !outputAlreadyOpen && !showDeliverAnchor
                          ? h('button', {
                              type: 'button',
                              className: 'dnb-mini-btn',
                              onClick: () => void accessResults('open', deliveredResult, deliveredResult.version),
                            }, bi('打开作品', 'Open result'))
                          : null,
                        isLongReply
                          ? h('button', {
                              type: 'button',
                              className: 'dnb-mini-btn',
                              'data-cui-expand-reply': '1',
                              style: { marginRight: 'auto' },
                              onClick: () => setExpandedReplyIds(prev => ({ ...prev, [item.id]: !prev[item.id] })),
                            }, replyExpanded ? bi('收起全文', 'Collapse') : bi('展开全文', 'Expand'))
                          : null,
                        h('button', {
                          type: 'button',
                          className: 'dnb-mini-btn',
                          'data-cui-copy-reply': '1',
                          onClick: () => copyText(txt, conversation ? bi('已复制', 'Copied') : bi('📋 已复制回复', '📋 Copied')),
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
        : null
    if (conversation) {
      return h(SimpleConversation, {
        ...conversation, view, board, feed: chatFeed, displayedTurns, allTurns, onExpandAllTurns: () => setSimpleShowAllQa(true),
      })
    }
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
                        else patch({ tab: 'missions', settingsOpen: false })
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
        renderChiefHostTeamAlertStrip({ hostTeamWarnAlerts }),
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

      chatFeed,
    )
  }

  return h(
    'div',
    {
      className: 'dnb-view cui-page-wrap',
      'data-cui-page': 'chief',
      'data-cui-expert-home': '1',
      'data-cui-theme': resolvedTheme,
    },
    dualChannelStripNode,
    renderChiefHostTeamAlertStrip({ hostTeamWarnAlerts }),
    h(CuiExpertPulseHero, {
      key: view.sessionId,
      view,
      board,
      sec,
      ledger: chiefLedger,
      focusTask,
      onOpenModelSlot: openModelSlot,
    }),
    homeModelBarNode,
    chiefDeskBarNode,
    h('section', { className: 'cui-home-zone cui-advisor-zone', 'data-cui-home-zone': 'advisor' },
      h(AdvisorTurnTail, { sessionId: view.sessionId, variant: 'panel', consults: advConsults })),
    // Editorial Goal Brief or Standard Structured Digest
    renderChiefDigestSection({
      view,
      sec,
      narrative,
      chat,
      brief: {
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
      },
      meta: {
        digestStatusText,
        ledgerTotalCalls,
        ledgerChipLabel,
        modelLabel,
      },
      ui: {
        emptyStatusExpanded,
        setEmptyStatusExpanded,
        digestExpanded,
        setDigestExpanded,
      },
      focusTask,
    }),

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
