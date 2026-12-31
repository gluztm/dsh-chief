import { priceBook } from './model-prices.js'
/**
 * chief-view.js
 *
 * Situation awareness view, narrative synthesis, and concise fallback reports for DSH Chief.
 */

import crypto from 'node:crypto'
import { stripToolCallMarkup, listGuardWalls } from '../chief-executor.js'
import {
  buildChiefIdentityPromptLine,
  AUTO_SUMMARY_COOLDOWN_MS,
  CHAT_OPPORTUNISTIC_SUMMARY_COOLDOWN_MS,
  SUMMARY_MAX_TOKENS,
  collectChiefVisibleArchives,
  resolveSessionWorkspaceCwd,
  clamp,
  resolveWorkspaceConfig,
  loadChiefState,
  mutateChiefState,
  computeClusterSig,
  emptyWorkspace,
  ensureWorkspace,
  ensureMissionWorkspace,
  getMissionWorkspace,
  hydrateArchivedWorkspace,
  clusterView,
  shortAgentBriefName,
  stripCheckpointNoise,
  isInternalCheckpointNoise,
  beginChiefActiveWork,
  endChiefActiveWork,
  getChiefActiveWork,
  summarizeLlmLedger,
  stripModelControlMarkup,
  isHostSessionUnmaterializedBlank,
  pruneStaleBlankSessionWorkspace,
  sweepStaleBlankWorkspaces,
} from './chief-state.js'
import { redactExternalMemoryConfigForUi, redactTtsConfigForUi, redactSttConfigForUi, redactPagerConfigForUi } from './state-schema.js'
import { resolveProjectKey } from '../memory/archives.js'
import { getExternalMemoryRuntimeStatus } from '../memory/external-memory.js'
import { listChiefModels, callChiefLlm } from './chief-models.js'
import { getAdvisorConsultState } from './advisor-consult.js'
import { collectClusterPeerProgress, listPeerDirectory, computeBubbleState } from './chief-network.js'
import { evaluateColdResumeStateSync } from '../extensions/hygiene-cold-compact.js'
import { computeSubagentRetirementStatus } from '../extensions/hygiene-subagent-retire.js'
import { loadRepoChiefPolicy } from '../extensions/repo-policy-loader.js'
import { readHostTeamTasks, readHostTeamTasksAsync, evaluateSubagentTeamHealth } from '../extensions/host-teams-bridge.js'
import { redactSecretString } from '../extensions/portability-redactor.js'
import { collectLiveConversationsDigest } from './turn-digest.js'
import { collectDeliveredWorkspaceFiles } from './delivered-files.js'
import { summarizeResultLibrary } from './result-library.js'

let idleAutoPilotHook = null

export function registerIdleAutoPilotHook(fn) {
  idleAutoPilotHook = typeof fn === 'function' ? fn : null
}

const SUMMARY_FORMAT_REV = 'v6-live-session-scoped'

const NARRATIVE_SYSTEM = [
  '你是「DSH 助手」，负责把当前工作区和协同团队的目标、进展、纪律与红线边界，提炼成用户一眼扫完就能掌握全局的「摘要」。',
  '文件写入或回读用【已写入】或【已回读】表示。没有实跑证据时写【测试未执行】或【测试状态未知】，不得写【已验证】或暗示测试通过。',
  '严格遵守以下【简明结构化 · 分点作答】规范：',
  '1. 使用简体中文，语气精炼干脆、直击要害，严禁寒暄套话与冗长铺垫。',
  '2. 全文分为 2 到 4 个模块，每个模块以一行 `## 模块短标题` 开头（如 `## 核心目标与态势`、`## 关键结论与进展`、`## 协作纪律与边界`）。',
  '3. **每个模块下方必须全部使用 `- ` 分点列表作答（严禁写成挤在一起的长段落散文！）**。每一点控制在 1 行（最多不超过 2 行），推荐在要点开头用方括号短标签提亮，如 `- 【总目标】…`、`- 【推进中】…`、`- 【已完】…`、`- 【已验证】…`、`- 【结论】…`、`- 【待办】…`、`- 【注意】…`、`- 【受阻】…`、`- 【禁止红线】…`、`- 【必做事项】…`。',
  '4. **去噪与聚合铁律**：遇到大量同前缀或已结束的后台巡检子代理（如 `mnemon-review-*`），**严禁逐一报菜名罗列**，必须合并成一句话统计；自动忽略 `[dsh-mnemon:...]` 等系统内部检查点噪音。',
  '5. 具体路径、端口、版本号、命令原样保留，同一事实绝不重复，只陈述真实输入，第一个 `## ` 之前不要输出任何多余字符。',
  '6. **严格本局隔离铁律**：本摘要**只总结当前对话及已明确联动协同任务的真实进展**；严禁把与本对话无关的历史项目结论、全局知识库背景或通用全局红线冒充为本任务的『当前定案』『纪律与红线』或『下一步建议』；若当前对话刚起步或尚无足够结论，请直接基于已有实时指令与动作如实简述，绝不套用无关旧事或胡编凑数。',
].join('\n')

const CONCISE_BRIEF_NARRATIVE_EXTRA = [
  '',
  '⚡ 【极简战报模式已开启 — 分结构分点大白话（最高优先级覆盖细节规则！）】：',
  '- **不套死板模板，只讲重点大白话**：跳过超长盘符路径、代码行号、端口号、字节/Token/耗时等琐碎流水账。',
  '- **按当前真实情况自由分 2~3 个小节（以 `## 小节标题` 开头），每节下用 `- ` 分点（总共 3~6 条短句，每条 15~50 字）讲清重点**：',
  '  - 例如按「## 核心进展」「## 风险与需拍板（真有再写）」「## 下一步建议」等结构灵活展开；',
  '  - **有什么说什么，绝不凑数**：当前顺畅无阻塞就不必写“暂无受阻”；不需要用户提供或拍板就不必硬凑“暂无需您提供”；把做了什么结果、还差什么、该怎么走说透就行。',
].join('\n')

function resolveEffectiveSessionObjective(board) {
  if (!board || !board.objective) return ''
  if (board.inherited && board.inherited.objective) return ''
  return String(board.objective).trim()
}

function resolveSessionLocalBounds(board) {
  const raw = (board && board.bounds) || { allowed: [], forbidden: [], notes: [] }
  if (board && board.localBounds && typeof board.localBounds === 'object') {
    return {
      allowed: Array.isArray(board.localBounds.allowed) ? board.localBounds.allowed : [],
      forbidden: Array.isArray(board.localBounds.forbidden) ? board.localBounds.forbidden : [],
      notes: Array.isArray(board.localBounds.notes) ? board.localBounds.notes : [],
    }
  }
  const pinned = (board && board.pinnedBounds) || { allowed: [], forbidden: [], notes: [] }
  const pinAllowed = new Set(pinned.allowed || [])
  const pinForbidden = new Set(pinned.forbidden || [])
  const pinNotes = new Set(pinned.notes || [])
  return {
    allowed: (raw.allowed || []).filter(x => !pinAllowed.has(x)),
    forbidden: (raw.forbidden || []).filter(x => !pinForbidden.has(x)),
    notes: (raw.notes || []).filter(x => !pinNotes.has(x)),
  }
}

/** Remove noisy technical trivia (long paths, line ranges, ports, byte/ms counts) when Concise Brief Mode (`极简战报模式`) is enabled. */
export function sanitizeConciseBriefText(text) {
  const src = String(text || '')
  if (!src.trim()) return ''
  return src
    .replace(/!?\[([^\]\n]{1,120})\]\(\s*<?(?:(?:file:\/\/)?\/?[A-Za-z]:[\\/][^)\r\n>]+|\/(?:[\w.-]+\/)+[^)\r\n>]+)>?\s*\)/gi, '$1')
    .replace(/!?\[([^\]\n]{1,120})\]\(\s*<?(?:(?:file:\/\/)?\/?[A-Za-z]:[\\/][^\r\n]+|\/(?:[\w.-]+\/)+[^\r\n]+)(?:…|\.\.\.)\s*$/gim, '$1')
    .replace(/<(?:file:\/\/)?\/?[A-Za-z]:[\\/][^>\r\n]+>/gi, '本地相关目录')
    .replace(/[A-Za-z]:[\\/](?:(?:[^\s"'`<>()\[\]（）【】，,。;；：:\\/]| (?![A-Za-z]:[\\/])(?=[A-Za-z0-9._-]+(?:[\\/]|(?:\.[A-Za-z0-9]{1,8}\b)|(?:\.{2,3}|…))))+[\\/])*(?:[^\s"'`<>()\[\]（）【】，,。;；：:\\/]| (?=[A-Za-z0-9._-]+(?:[\\/]|(?:\.[A-Za-z0-9]{1,8}\b)|(?:\.{2,3}|…))))+(?:\.{2,3}|…)?/g, '本地相关目录')
    .replace(/(?:^|\s)\/(?:[\w.-]+\/)+[\w.-]*/g, ' 相关路径')
    .replace(/`([^`\n]{1,96})`/g, '$1')
    .replace(/\bL(?:[4-9]|\d{2,})(?:\s*[-~–]\s*L?\d+)?\b|\bL[0-3]\s*[-~–]\s*L?\d+\b/g, '相关位置')
    .replace(/(?:端口|port)\s*\d{2,5}/gi, '对应端口')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Synthesize structured, plain-language bullet brief when Concise Brief Mode (`极简战报模式`) falls back offline. */
const INTERNAL_CONCLUSION_TEXT_RE = /(?:已通过\s*Chief\+Router\s*原路回传问询|看板侧提示该问询已结案|优先问询回执|Advisor\s*只读通道|Chief\+Router\s*通道|chief_router\b|reply_inquiry\b|#inq-[a-z0-9-]+|已原路回传|未向老板直接发送零散消息|统一由参谋长向|收到主对话直传请求|水泡派单|链式接力|L0\s*顾问只读督导巡检|L1\s*助手督导建议|强介入督导|主动取档上桌|梦境漫游)/i

function trimAtReadableBoundary(text, maxLen) {
  const s = String(text || '').trim()
  if (s.length <= maxLen) return s
  const slice = s.slice(0, maxLen)
  const minKeep = Math.floor(maxLen * 0.5)
  let cutIdx = -1
  for (let i = slice.length - 1; i >= minKeep; i -= 1) {
    if (/[，,；;：:。！？!?、\s]/.test(slice[i])) {
      cutIdx = i
      break
    }
  }
  const head = cutIdx >= minKeep ? slice.slice(0, cutIdx) : slice
  return head.replace(/[，,、；;：:\s]+$/, '') + '…'
}

export function isInternalChannelConclusionText(raw) {
  const s = String(raw || '').trim()
  if (!s) return false
  return INTERNAL_CONCLUSION_TEXT_RE.test(s)
}

export function sanitizeRuntimeGuardForView(rawGuard, tasks = []) {
  const rgView = (rawGuard && typeof rawGuard === 'object') ? { ...rawGuard } : {}
  const pTasks = Array.isArray(tasks) ? tasks.filter(Boolean) : []
  const pAllDone = pTasks.length > 0 && pTasks.every(t => t.status === 'done')
  if (pAllDone && rgView.circuitBroken && rgView.circuitKind !== 'hazard') {
    rgView.circuitBroken = false
    rgView.circuitReason = ''
    rgView.circuitKind = ''
    rgView.circuitDetail = ''
  }
  return rgView
}

export function resolveEffectiveRunMode(cfg = {}) {
  const explicit = typeof cfg.runMode === 'string' ? cfg.runMode.trim().toLowerCase() : ''
  if (explicit === 'off' || explicit === 'patrol' || explicit === 'managed') return explicit
  if (cfg.stopped || cfg.paceMode === 'stopped') return 'off'
  if (cfg.paceMode === 'auto') return 'managed'
  if (cfg.paceMode === 'smart') return 'patrol'
  return 'off'
}

/**
 * Build a concise 1-2 sentence conclusion summary when a task finishes without deliverable files.
 * Adapts verbosity based on Chief internal memory preferences and concise-brief setting.
 */
export function buildConclusionSummary({
  liveConversations = [],
  board = null,
  narrativeText = '',
  facts = [],
  conciseBrief = true,
  deliveredFiles = [],
  liveToolActivity = null,
  savedConclusion = null,
  chat = [],
} = {}) {
  if (Array.isArray(deliveredFiles) && deliveredFiles.length > 0) return null
  const lead = (Array.isArray(liveConversations) ? liveConversations : []).find(c => c && c.kind === 'lead') || null
  const tasks = Array.isArray(board?.tasks) ? board.tasks.filter(Boolean) : []
  const allTasksDone = tasks.length > 0 && tasks.every(t => t.status === 'done')
  const hasDoingTask = tasks.some(t => t.status === 'doing')
  const isRunning = Boolean(liveToolActivity?.running || lead?.status === 'running')
  const rawLeadCandidate = String(lead?.lastAssistant || '').trim()
  const rawLeadText = isInternalChannelConclusionText(rawLeadCandidate) ? '' : rawLeadCandidate
  if ((isRunning || hasDoingTask) && !allTasksDone) return null

  const cleanTextForConclusion = (raw) => {
    const scrubbed = redactSecretString(String(raw || '').trim())
    if (!scrubbed) return { scrubbed: '', normalized: '' }
    const cleanLines = scrubbed
      .split(/\r?\n/)
      .map(l => l.trim())
      .filter(l => l && !/^#+\s+/.test(l) && !/^---+$/.test(l))
      .map(l => l
        .replace(/^[-*•]\s+/, '')
        .replace(/^【[^】]{1,14}】\s*/, '')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .trim())
      .filter(Boolean)
    return { scrubbed, normalized: cleanLines.join(' ') }
  }

  const NOISE_SENTENCE_RE = /^(?:按你的当前指令推进任务|核对无误后即可批准结项|保持当前节奏推进|待命中|暂无需您额外提供|暂无受阻|当前会话刚启动|尚无沉淀摘要)/
  const pickSubstantiveChiefChat = (list) => {
    const arr = Array.isArray(list) ? list : []
    for (let i = arr.length - 1; i >= 0; i -= 1) {
      const m = arr[i]
      if (!m || m.role !== 'chief') continue
      if (m.kind === 'consult' || m.kind === 'chatter' || m.internalChannel) continue
      if (m.receiptEvent && m.receiptEvent.kind === 'compaction') continue
      const t = String(m.text || '').trim()
      if (!t || t.length < 8) continue
      if (isInternalChannelConclusionText(t)) continue
      if (/^(?:收到[，,]?\s*我来安排主对话处理|已确认并交由后台开始执行|这项任务需要交由主对话|请在弹出的确认窗口)/.test(t)) continue
      if (/^\s*(?:-\s*)?【(?:✅|⛔|⚠️|🛡️|🔐|📋|⚡|已允许|已拒绝|已批准|已执行|智选压缩|逐项授权)/.test(t)) continue
      return t
    }
    return ''
  }

  let sourceText = rawLeadText
  if (
    !sourceText
    && savedConclusion
    && typeof savedConclusion === 'object'
    && String(savedConclusion.summary || '').trim()
    && !isInternalChannelConclusionText(savedConclusion.summary)
    && !isInternalChannelConclusionText(savedConclusion.chatSummary)
    && !isInternalChannelConclusionText(savedConclusion.headline)
  ) {
    return { ...savedConclusion, ready: true }
  }
  if (!sourceText && allTasksDone) {
    const nar = String(narrativeText || '').trim()
    const narClean = cleanTextForConclusion(nar).normalized
    const narHasSignal = narClean
      .split(/(?<=[。！？!?])\s*(?:-\s+)?|(?<![A-Za-z0-9_)\]])\s+-\s+(?![A-Za-z0-9_(])/)
      .map(s => s.replace(/^(?:[-•]\s+|\s+)/, '').trim())
      .some(s => s.length >= 4 && !NOISE_SENTENCE_RE.test(s))
    sourceText = narHasSignal ? nar : pickSubstantiveChiefChat(chat)
  }
  if (!sourceText || sourceText.length < 6) {
    if (!allTasksDone) return null
    const firstTitle = clamp(String(tasks[0].title || '本轮任务').trim(), tasks.length === 1 ? 48 : 36)
    const fallbackSummary = tasks.length === 1
      ? `已完成「${firstTitle}」。`
      : `已完成「${firstTitle}」等 ${tasks.length} 项任务，本轮已收口。`
    return {
      ready: true,
      headline: clamp(firstTitle || '本轮任务已完成', 28),
      summary: fallbackSummary,
      chatSummary: fallbackSummary,
      detail: '',
      detailLevel: 'plain',
      preferenceNote: '',
      at: Number(liveToolActivity?.endedAt || Date.now()) || Date.now(),
    }
  }

  const factList = Array.isArray(facts) ? facts.filter(Boolean) : []
  const sortedFacts = [
    ...factList.filter(f => f.category === 'preference'),
    ...factList.filter(f => f.category !== 'preference'),
  ]
  const ENG_RE = /工程细节|保留.*(?:路径|命令|指标|参数|版本号|报错|日志|验证)|技术细节|详细一点|详细说明|完整细节/
  const PLAIN_RE = /大白话|通俗|少.*(?:黑话|术语|细节)|只看结论|简洁|一两句|精简|不要.*(?:长篇|流水账)/
  let detailLevel = conciseBrief !== false ? 'plain' : 'balanced'
  let preferenceNote = ''
  for (const f of sortedFacts) {
    const fTxt = String(f.text || '').trim()
    if (!fTxt) continue
    if (ENG_RE.test(fTxt)) {
      detailLevel = 'engineering'
      preferenceNote = '已按偏好保留关键工程要点'
      break
    }
    if (PLAIN_RE.test(fTxt)) {
      detailLevel = 'plain'
      preferenceNote = '已按记忆偏好精简转达'
      break
    }
  }

  const { scrubbed, normalized: rawNormalized } = cleanTextForConclusion(sourceText)
  let normalized = rawNormalized
  if (detailLevel === 'plain') {
    normalized = sanitizeConciseBriefText(normalized)
  }
  normalized = normalized.replace(/\s+/g, ' ').trim()
  if (!normalized) return null

  const rawSentences = normalized
    .split(/(?<=[。！？!?])\s*(?:-\s+)?|(?<![A-Za-z0-9_)\]])\s+-\s+(?![A-Za-z0-9_(])/)
    .map(s => s.replace(/^(?:[-•]\s+|\s+)/, '').trim())
    .filter(s => s.length >= 4 && !NOISE_SENTENCE_RE.test(s))
  const maxLen = detailLevel === 'plain' ? 115 : 155
  let picked = []
  let lenSum = 0
  for (const sen of rawSentences.slice(0, 4)) {
    if (picked.length >= 2) break
    if (picked.length > 0 && lenSum + sen.length > maxLen) break
    picked.push(sen)
    lenSum += sen.length
  }
  if (!picked.length && allTasksDone) {
    const firstTitle = clamp(String(tasks[0].title || '本轮任务').trim(), tasks.length === 1 ? 48 : 36)
    const fallbackSummary = tasks.length === 1
      ? `已完成「${firstTitle}」。`
      : `已完成「${firstTitle}」等 ${tasks.length} 项任务，本轮已收口。`
    return {
      ready: true,
      headline: clamp(firstTitle || '本轮任务已完成', 28),
      summary: fallbackSummary,
      chatSummary: fallbackSummary,
      detail: '',
      detailLevel: 'plain',
      preferenceNote: '',
      at: Number(liveToolActivity?.endedAt || Date.now()) || Date.now(),
    }
  }
  let summary = picked.join('') || normalized
  if (summary.length > maxLen) summary = trimAtReadableBoundary(summary, maxLen)
  if (!/[。！？!?…]$/.test(summary)) summary += '。'
  const chatMaxLen = detailLevel === 'plain' ? 420 : 600
  const chatPicked = []
  let chatLenSum = 0
  for (const sen of rawSentences) {
    if (chatPicked.length > 0 && chatLenSum + sen.length > chatMaxLen) break
    chatPicked.push(sen)
    chatLenSum += sen.length
    if (chatLenSum >= chatMaxLen) break
  }
  let chatSummary = chatPicked.join('') || normalized
  if (chatSummary.length > chatMaxLen) chatSummary = trimAtReadableBoundary(chatSummary, chatMaxLen)
  if (!/[。！？!?…]$/.test(chatSummary)) chatSummary += '。'
  if (isInternalChannelConclusionText(summary) || isInternalChannelConclusionText(chatSummary)) return null

  const firstClause = summary.split(/[。！？!?；;：:]/)[0].trim()
  const headline = clamp(firstClause || '本轮任务已完成', 28)
  return {
    ready: true,
    headline,
    summary,
    chatSummary,
    detail: clamp(scrubbed, 2000),
    detailLevel,
    preferenceNote,
    at: Number(liveToolActivity?.endedAt || Date.now()) || Date.now(),
  }
}

export function buildConciseSixLineReport({ board, blocked = [], doing = [], todo = [], done = [], workers = [], suggestions = [], needFromUserHint = '', liveDigest = null }) {
  const clean = (s, max = 56) => sanitizeConciseBriefText(clamp(String(s || '').replace(/\s+/g, ' ').trim(), max))
  const planSteps = Array.isArray(board && board.plan) ? board.plan.filter(Boolean) : []
  const openPlan = planSteps.filter(s => !s.done)
  const donePlan = planSteps.filter(s => s.done)
  const leadLive = Array.isArray(liveDigest && liveDigest.entries)
    ? (liveDigest.entries.find(e => e && e.kind === 'lead') || liveDigest.entries[0] || null)
    : null
  const effectiveObjective = resolveEffectiveSessionObjective(board)
  const liveGoalFallback = leadLive ? (leadLive.openingUser || leadLive.lastUser || '') : ''
  const objText = effectiveObjective
    ? clean(effectiveObjective, 58)
    : (liveGoalFallback ? clean(liveGoalFallback, 58) : '按你的当前指令推进任务')
  const progressPoints = [`- 【总目标】${objText}`]

  if (doing.length > 0) {
    progressPoints.push(`- 【正在做】${clean(doing[0].title, 54)}`)
  } else if (blocked.length > 0) {
    progressPoints.push(`- 【当前卡点】正在处理受阻事项：${clean(blocked[0].title, 48)}`)
  } else if (todo.length > 0) {
    progressPoints.push(`- 【接下来】准备推进：${clean(todo[0].title, 52)}`)
  } else if (openPlan.length > 0) {
    progressPoints.push(`- 【当前阶段】${clean(openPlan[0].text, 54)}`)
  } else if (leadLive && (leadLive.lastAssistant || (leadLive.recentTools && leadLive.recentTools.length > 0))) {
    const liveStatusText = leadLive.lastAssistant
      ? clean(leadLive.lastAssistant, 56)
      : `正在调用 ${clean(leadLive.recentTools.slice(-2).join('、'), 42)}`
    progressPoints.push(`- 【${leadLive.status === 'running' ? '正在做' : '最新推进'}】${liveStatusText}`)
  } else if (done.length > 0 || (donePlan.length > 0 && !openPlan.length)) {
    progressPoints.push('- 【当前进展】主要阶段事项已基本收尾，等最终核对后即可交卷')
  } else {
    progressPoints.push('- 【当前状态】待命中，确定方向或补充具体要求后就能直接开跑')
  }
  if (done.length > 0 && (doing.length > 0 || todo.length > 0)) {
    progressPoints.push(`- 【已完成】${done.slice(-2).map(d => clean(d.title, 28)).join('、')}`)
  }

  const blockerPoints = []
  if (blocked.length > 0) {
    const b0 = blocked[0]
    blockerPoints.push(`- 【受阻项】${clean(b0.title, 44)}${b0.note ? `（原因：${clean(b0.note, 36)}）` : ''}`)
  }
  const pendingBoundOrApproval = (Array.isArray(suggestions) ? suggestions : []).find(
    s => s && s.status === 'pending' && (s.kind === 'goal_approval' || s.kind === 'bound' || s.kind === 'advice'),
  )
  if (needFromUserHint) {
    blockerPoints.push(`- 【需你配合】${clean(needFromUserHint, 54)}`)
  } else if (pendingBoundOrApproval) {
    blockerPoints.push(`- 【待你拍板】请确认「${clean(pendingBoundOrApproval.title, 40)}」`)
  } else if (blocked.length > 0 && /权限|登录|账号|密钥|token|重启|确认|决定|选择/i.test(String(blocked[0].note || blocked[0].title || ''))) {
    blockerPoints.push('- 【需你配合】需要你协助授权、提供凭据或拍板选定解决路线')
  } else if (openPlan.length > 0 && /用户|确认|拍板|点头|决定|选择/.test(String(openPlan[0].text || ''))) {
    blockerPoints.push(`- 【待你拍板】${clean(openPlan[0].text, 44)}`)
  }

  let adviceText = '保持当前节奏推进，最后跑一遍核心结果核对即可'
  if (pendingBoundOrApproval && pendingBoundOrApproval.kind === 'advice') {
    adviceText = clean(pendingBoundOrApproval.reason || pendingBoundOrApproval.draftText || pendingBoundOrApproval.title, 56)
  } else if (blocked.length > 0) {
    adviceText = '建议先集中疏通最上面的卡点，再继续往后推'
  } else if (todo.length > 0 && workers.some(w => w.status === 'running')) {
    adviceText = '等后台并行任务回齐结果后，集中核对一次即可'
  } else if (openPlan.length > 0 && doing.length === 0 && todo.length === 0) {
    adviceText = '确认好下一步方向后就能顺畅往下推'
  } else if (todo.length > 0) {
    adviceText = '先把手头在做的项收口，紧接着拿下剩余待办'
  } else if ((done.length > 0 || (donePlan.length > 0 && !openPlan.length)) && !doing.length && !todo.length) {
    adviceText = '核对无误后即可批准结项或开启下一个目标'
  }

  const out = [
    '## 核心目标与进展',
    ...progressPoints,
  ]
  if (blockerPoints.length > 0) {
    out.push('', '## 卡点与需确认', ...blockerPoints)
  }
  out.push('', '## 下一步建议', `- ${adviceText}`)
  return out.join('\n')
}

export function summarizeSubagentsCompact(workers) {
  if (!Array.isArray(workers) || workers.length === 0) return ''
  const running = workers.filter(w => w.status === 'running')
  const idle = workers.filter(w => w.status !== 'running')
  const parts = []
  if (running.length > 0) {
    const detail = running.slice(0, 4).map(w => {
      const cleanTask = w.taskTitle && !isInternalCheckpointNoise(w.taskTitle) ? `（推进：${clamp(w.taskTitle, 28)}）` : ''
      return `@${shortAgentBriefName(w.name)}${cleanTask}`
    }).join('、')
    parts.push(`${running.length} 运行中：${detail}${running.length > 4 ? ' 等' : ''}`)
  }
  if (idle.length > 0) {
    if (running.length === 0 && idle.length <= 3) {
      parts.push(`待命：${idle.map(w => '@' + shortAgentBriefName(w.name)).join('、')}`)
    } else {
      parts.push(`${idle.length} 已结束/待命`)
    }
  }
  return `共 ${workers.length} 名子代理（${parts.join('；')}）`
}

function buildNarrativeInput({ board, facts, cluster, targets, peerProgress = [], archiveDigest = null, liveDigest = null }) {
  const effectiveObjective = resolveEffectiveSessionObjective(board)
  const bounds = resolveSessionLocalBounds(board)
  const cursor = (board && board.cursor) || {}
  const planSteps = Array.isArray(board && board.plan) ? board.plan.filter(Boolean) : []
  const tasks = Array.isArray(board && board.tasks) ? board.tasks : []
  const memory = (Array.isArray(board && board.memory) ? board.memory : [])
    .filter(m => m && !isInternalCheckpointNoise(m.title || m.text))
  const anchors = (Array.isArray(board && board.notes) ? board.notes : [])
    .filter(n => n && !n.shared && (n.tags || []).includes('anchor'))
  const liveLines = Array.isArray(liveDigest && liveDigest.summaryLines) ? liveDigest.summaryLines : []

  const lines = []
  if (effectiveObjective) lines.push(`当前总目标：${effectiveObjective}`)
  if (cursor.step || cursor.next || cursor.blocked) {
    lines.push(`实时断点游标：当前="${cursor.step || '无'}"${cursor.next ? ` | 下一步="${cursor.next}"` : ''}${cursor.blocked ? ` | 受阻="${cursor.blocked}"` : ''}`)
  }
  if (planSteps.length > 0) {
    lines.push(`计划步骤：${planSteps.slice(0, 8).map(s => `${s.done ? '[✓]' : '[ ]'} ${clamp(s.text, 64)}`).join('；')}`)
  }
  if ((bounds.forbidden || []).length) lines.push(`本任务禁止红线：${bounds.forbidden.join('；')}`)
  if ((bounds.allowed || []).length) lines.push(`本任务必做事项：${bounds.allowed.join('；')}`)
  if ((bounds.notes || []).length) lines.push(`本任务边界注意：${bounds.notes.join('；')}`)

  if (liveLines.length > 0) {
    lines.push('', '【当前主对话与子代理实时对话现场（最高优先级依据）】', ...liveLines)
  }

  if (cluster.length > 1) {
    lines.push(`跨窗口协同频道：当前已串联 ${cluster.length} 个主对话窗口协同作业（网络内自动共享进度）。`)
  }
  if (Array.isArray(peerProgress) && peerProgress.length > 0) {
    lines.push('', '【协同对话网络共享进度】')
    for (const p of peerProgress) {
      lines.push(`- 联动对话「${p.name}」[${p.status === 'running' ? '🟢运行中' : '⚪空闲'}]：目标="${p.objective || '未设'}" | 任务=${p.doneCount}完/${p.doingCount}做/${p.blockedCount}阻/${p.todoCount}待${p.cursorStep ? ` | 断点=${p.cursorStep}` : ''}`)
      if (Array.isArray(p.topTasks) && p.topTasks.length) {
        lines.push(`  · 在手任务：${p.topTasks.join('；')}`)
      }
      if (Array.isArray(p.recentConclusions) && p.recentConclusions.length) {
        lines.push(`  · 近期结论：${p.recentConclusions.join('；')}`)
      }
    }
  }
  const activeWorkers = targets.filter(t => t.kind === 'subagent' && !/^mnemon-(?:review|run)/i.test(String(t.name || t.key || '')))
  if (activeWorkers.length > 0) {
    lines.push(`子代理态势：${summarizeSubagentsCompact(activeWorkers)}`)
  }

  if (facts.length > 0) {
    lines.push('', '【本局持久记忆与纪律条目】')
    for (const f of facts) {
      lines.push(`- [${f.category}] ${f.text}`)
    }
  }

  if (anchors.length > 0) {
    lines.push('', '【本局关键锚点笔记】')
    for (const a of anchors.slice(0, 8)) {
      lines.push(`- ${a.title}：${clamp(a.body, 220)}`)
    }
  }

  if (tasks.length > 0) {
    const done = tasks.filter(t => t.status === 'done')
    const open = tasks.filter(t => t.status !== 'done')
    lines.push('', '【任务图态势】')
    for (const t of open.slice(0, 10)) {
      lines.push(`- 未完 [${t.status}] #${t.id} ${t.title}${t.owner ? '（@' + shortAgentBriefName(t.owner) + '）' : ''}${t.note ? '：' + clamp(t.note, 120) : ''}`)
    }
    for (const t of done.slice(-8)) {
      lines.push(`- 已完 #${t.id} ${t.title}${t.evidence ? '（证据：' + clamp(t.evidence, 140) + '）' : ''}`)
    }
  }

  if (memory.length > 0) {
    lines.push('', '【近期回合关键结论】')
    for (const m of memory.slice(-10)) {
      const cleaned = stripCheckpointNoise(m.title || m.text)
      if (cleaned) lines.push(`- [${m.section}] ${clamp(cleaned, 180)}`)
    }
  }

  if (archiveDigest) {
    const dSess = Array.isArray(archiveDigest.deskSessionItems) ? archiveDigest.deskSessionItems : []
    const dGlob = Array.isArray(archiveDigest.deskGlobalItems) ? archiveDigest.deskGlobalItems : []
    const dFlip = Array.isArray(archiveDigest.deskFlippedItems) ? archiveDigest.deskFlippedItems : []
    const mGlob = Array.isArray(archiveDigest.mountedGlobalItems) ? archiveDigest.mountedGlobalItems : []
    const sAll = Array.isArray(archiveDigest.sessionItems) ? archiveDigest.sessionItems : []
    const deskAll = [
      ...dSess.map(it => `[桌面·本局(主可见)] 《${clamp(it.title, 40)}》：${clamp(it.summary || it.body, 140)}`),
      ...dGlob.map(it => `[桌面·全局(主可见)] 《${clamp(it.title, 40)}》：${clamp(it.summary || it.body, 140)}`),
      ...dFlip.map(it => `[桌面·冷藏已翻牌(主可见)] 《${clamp(it.title, 40)}》：${clamp(it.summary || it.rawBody, 140)}`),
    ]
    if (deskAll.length > 0) {
      lines.push('', '【当前认知桌面置顶（主对话与助手共同可见）】', ...deskAll.slice(0, 6).map(x => '- ' + x))
    }
    if (mGlob.length > 0) {
      lines.push('', '【本局主动拉阅的全局档案】')
      for (const it of mGlob.slice(0, 5)) {
        lines.push(`- [全局参阅] 《${clamp(it.title, 40)}》：${clamp(it.summary || it.body, 120)}`)
      }
    }
    const localUnpinned = sAll.filter(it => !it.takenOut).slice(0, 4).map(it =>
      `- [本局档案] 《${clamp(it.title, 36)}》${it.hasHook ? '🪝[' + (it.hookKeywords || []).slice(0, 3).join('·') + ']' : ''}：${clamp(it.summary, 90)}`,
    )
    if (localUnpinned.length > 0) {
      lines.push('', '【本局已沉淀工程档案（仅作本局背景参考）】', ...localUnpinned)
    }
  }

  return lines.join('\n').trim()
}

/** Deterministic structured bullet summary when no LLM key is configured or while first summary is warming up. */
function buildFallbackNarrative({ board, facts, targets, peerProgress = [], conciseBrief = false, suggestions = [], liveDigest = null }) {
  const sections = []
  const effectiveObjective = resolveEffectiveSessionObjective(board)
  const localBounds = resolveSessionLocalBounds(board)
  const cursor = (board && board.cursor) || {}
  const tasks = Array.isArray(board && board.tasks) ? board.tasks : []
  const blocked = tasks.filter(t => t.status === 'blocked')
  const doing = tasks.filter(t => t.status === 'doing')
  const todo = tasks.filter(t => t.status === 'todo')
  const done = tasks.filter(t => t.status === 'done')
  const workers = targets.filter(t => t.kind === 'subagent' && !/^mnemon-(?:review|run)/i.test(String(t.name || t.key || '')))
  const leadLive = Array.isArray(liveDigest && liveDigest.entries)
    ? (liveDigest.entries.find(e => e && e.kind === 'lead') || liveDigest.entries[0] || null)
    : null

  if (conciseBrief) {
    return buildConciseSixLineReport({ board, blocked, doing, todo, done, workers, suggestions, liveDigest })
  }

  const statusBullets = []
  if (effectiveObjective) {
    statusBullets.push(`- 【总目标】${clamp(effectiveObjective, 150)}`)
  } else if (leadLive && (leadLive.openingUser || leadLive.lastUser)) {
    statusBullets.push(`- 【当前主对话任务】${clamp(leadLive.openingUser || leadLive.lastUser, 150)}`)
  }
  if (cursor.step) {
    statusBullets.push(`- 【当前断点】${clamp(cursor.step, 120)}${cursor.next ? ' → 下一步：' + clamp(cursor.next, 70) : ''}`)
  }
  for (const b of blocked.slice(0, 4)) {
    statusBullets.push(`- 【受阻】${clamp(b.title, 70)}${b.note ? ' — ' + clamp(b.note, 70) : ''}`)
  }
  for (const d of doing.slice(0, 4)) {
    const who = d.subagent || d.owner ? `（@${shortAgentBriefName(d.subagent || d.owner)}）` : ''
    statusBullets.push(`- 【推进中】${clamp(d.title, 72)}${who}`)
  }
  if (tasks.length > 0) {
    statusBullets.push(`- 【任务进度】已完成 ${done.length} 项 / 推进中 ${doing.length} 项 / 受阻 ${blocked.length} 项 / 待推进 ${todo.length} 项`)
  } else if (leadLive) {
    if (leadLive.recentTools && leadLive.recentTools.length > 0) {
      statusBullets.push(`- 【近期动作】${clamp(leadLive.recentTools.slice(-4).join(' → '), 140)}`)
    }
    if (leadLive.lastAssistant) {
      statusBullets.push(`- 【最新进展】${clamp(leadLive.lastAssistant, 140)}`)
    }
  }
  if (workers.length > 0) {
    statusBullets.push(`- 【子代理团队】${summarizeSubagentsCompact(workers)}`)
  }
  if (Array.isArray(peerProgress) && peerProgress.length > 0) {
    for (const p of peerProgress.slice(0, 4)) {
      statusBullets.push(`- 【协同进度·${clamp(p.name, 22)}】${p.objective ? clamp(p.objective, 70) + ' · ' : ''}任务 ${p.doneCount}完/${p.doingCount}做${p.blockedCount ? `/${p.blockedCount}阻` : ''}${p.cursorStep ? '（断点：' + clamp(p.cursorStep, 32) + '）' : ''}`)
    }
  }
  if (statusBullets.length > 0) {
    sections.push('## 核心目标与态势\n' + statusBullets.join('\n'))
  }

  const otherFacts = facts.filter(f => f.category !== 'discipline' && f.category !== 'preference')
  const mem = (Array.isArray(board && board.memory) ? board.memory : [])
    .filter(m => m && !isInternalCheckpointNoise(m.title || m.text))
    .slice(-5)
  const progressBullets = [
    ...otherFacts.slice(-5).map(f => `- 【结论】${clamp(stripCheckpointNoise(f.text), 130)}`),
    ...mem.map(m => `- 【进展】${clamp(stripCheckpointNoise(m.title || m.text), 120)}`),
  ]
  if (progressBullets.length > 0) {
    sections.push('## 关键结论与进展\n' + progressBullets.join('\n'))
  }

  const disciplines = facts.filter(f => f.category === 'discipline' || f.category === 'preference')
  const ruleBullets = []
  for (const f of (localBounds.forbidden || []).slice(0, 6)) ruleBullets.push(`- 【禁止红线】${clamp(f, 110)}`)
  for (const a of (localBounds.allowed || []).slice(0, 4)) ruleBullets.push(`- 【必做事项】${clamp(a, 110)}`)
  for (const n of (localBounds.notes || []).slice(0, 3)) ruleBullets.push(`- 【注意事项】${clamp(n, 110)}`)
  for (const d of disciplines.slice(-5)) ruleBullets.push(`- 【协作纪律】${clamp(d.text, 120)}`)
  if (ruleBullets.length > 0) {
    sections.push('## 协作纪律与边界\n' + ruleBullets.join('\n'))
  }

  if (sections.length === 0) {
    return '## 尚无沉淀摘要\n- 【状态】当前会话刚启动，暂未沉淀阶段结论或本局推进记录\n- 【用法】主对话推进或下方与助手交流后，可随时点「更新摘要」汇总本局态势'
  }
  return sections.join('\n\n')
}

export const summarizingLocks = new Map()

const PROGRESS_TITLE_PLACEHOLDERS = [
  /^尚无沉淀摘要/,
  /^当前会话刚启动/,
  /^按你的当前指令推进任务/,
  /^未命名/,
  /^(?:只在指定(?:任务)?目录|指定工作目录|主对话(?:刚起步|正按要求|正在)|哈基米(?:记录到|确认)|计划.*步全部完成|五步计划全部收口|目录与日志模型已确认)/,
  /哈基米(?:记录到|确认)|\blead\b/i,
]

function cleanProgressTitleCandidate(raw) {
  let s = String(raw || '')
    .replace(/\r/g, '')
    .trim()
    .replace(/^[-*•·]\s+/, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^【[^】]{1,16}】\s*[：:]?\s*/, '')
    .replace(/^(?:已全部完成|已完成|推进中|核心进展|最新进展|总目标|当前状态|当前阶段|关键结论|协同通过|认知已修正|勘误已闭环)\s*[：:]\s*/, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!s) return ''
  // Prefer the first concise clause when separated by full-stop / semicolon / em-dash
  const clause = s.split(/[。；;\n]|——/)[0].trim()
  if (clause.length >= 6) s = clause
  s = s.replace(/[，,、：:；;。.\-—\s]+$/, '').trim()
  if (!s || s.length < 2) return ''
  if (PROGRESS_TITLE_PLACEHOLDERS.some(re => re.test(s))) return ''
  return s.length > 28 ? trimAtReadableBoundary(s, 28) : s
}

/** Derive a concise, up-to-date conversation title from the latest refreshed progress summary. */
export function deriveSessionTitleFromProgress({ narrativeText = '', board = null, liveDigest = null, chat = [] } = {}) {
  const lines = String(narrativeText || '').replace(/\r\n/g, '\n').split('\n')
  const preferredBullets = []
  const otherBullets = []
  let inPreferredSection = false
  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue
    if (/^#{1,3}\s+/.test(line)) {
      inPreferredSection = /(?:核心进展|核心目标|当前阶段|当前进展|关键结论|总目标)/.test(line)
      continue
    }
    if (/^[-*•]\s+/.test(line)) {
      const cleaned = cleanProgressTitleCandidate(line)
      if (!cleaned) continue
      if (inPreferredSection) preferredBullets.push(cleaned)
      else otherBullets.push(cleaned)
    }
  }
  if (preferredBullets.length > 0) return preferredBullets[0]
  if (otherBullets.length > 0) return otherBullets[0]

  const obj = cleanProgressTitleCandidate(resolveEffectiveSessionObjective(board))
  if (obj) return obj

  const tasks = Array.isArray(board && board.tasks) ? board.tasks : []
  const activeTask = tasks.find(t => t && (t.status === 'doing' || t.status === 'blocked')) || tasks.find(t => t && t.status === 'todo')
  const taskTitle = cleanProgressTitleCandidate(activeTask && activeTask.title)
  if (taskTitle) return taskTitle

  const leadLive = Array.isArray(liveDigest && liveDigest.entries)
    ? (liveDigest.entries.find(e => e && e.kind === 'lead') || liveDigest.entries[0] || null)
    : null
  const liveTitle = cleanProgressTitleCandidate(leadLive && (leadLive.lastUser || leadLive.openingUser))
  if (liveTitle) return liveTitle
  const firstUserMsg = (Array.isArray(chat) ? chat : []).find(m => m && m.role === 'user' && String(m.text || '').trim())
  const chatTitle = cleanProgressTitleCandidate(firstUserMsg && firstUserMsg.text)
  if (chatTitle) return chatTitle
  return ''
}

let lastBlankSweepAt = 0
const BLANK_SWEEP_INTERVAL_MS = 30_000
const lastAutoTitleTryAt = new Map()
const AUTO_TITLE_TRY_COOLDOWN_MS = 15_000
const UNNAMED_SESSION_TITLE_RE = /^(?:未命名|新对话|新会话|untitled|new chat|session-[a-z0-9-]+)$/i

/** Rename the live DSH host session on every progress refresh so the left sidebar title stays fresh. */
export async function syncHostSessionTitleFromProgress(deps, rootId, { narrativeText = '', board = null, liveDigest = null, chat = [], onlyIfUnnamed = false } = {}) {
  try {
    const sid = String(rootId || '').trim()
    if (!sid || sid === 'global') return false
    const runtime = deps && deps.runtime
    if (!runtime || typeof runtime.get !== 'function') return false
    if (isHostSessionUnmaterializedBlank(runtime, sid)) return false
    const curState = loadChiefState()
    const ws = curState && curState.workspaces && curState.workspaces[sid]
    const hasPendingGate = Boolean(
      ws
      && (
        (Array.isArray(ws.pendingApprovals) && ws.pendingApprovals.some(a => a && a.status === 'pending'))
        || (ws.pendingElevation && ws.pendingElevation.status === 'pending')
      ),
    )
    const hasRealHistory = Boolean(liveDigest && Array.isArray(liveDigest.summaryLines) && liveDigest.summaryLines.length > 0)
    if (hasPendingGate && !hasRealHistory) return false
    const titleSvc = runtime.get('sessionTitle')
    if (!titleSvc || typeof titleSvc.rename !== 'function') return false

    const nextTitle = deriveSessionTitleFromProgress({ narrativeText, board, liveDigest, chat })
    if (!nextTitle) return false

    let sessionObj = null
    const sessions = runtime.get('sessions')
    const directSession = sessions && typeof sessions.get === 'function' ? sessions.get(sid) : null
    if (directSession) {
      sessionObj = directSession
    } else {
      const agents = runtime.get('agents')
      const directAgent = agents && typeof agents.get === 'function' ? agents.get(sid) : null
      if (directAgent && directAgent.session) {
        sessionObj = directAgent.session
      }
    }
    const sc = runtime.get('sessionController')
    if (!sessionObj && sc && typeof sc.resolveAgent === 'function') {
      const resolved = await sc.resolveAgent(sid).catch(() => null)
      if (resolved && resolved.session) sessionObj = resolved.session
      else if (resolved && resolved.agent && resolved.agent.session) sessionObj = resolved.agent.session
    }
    if (!sessionObj) {
      if (!onlyIfUnnamed && sc && typeof sc.rename === 'function') {
        try {
          await Promise.resolve(sc.rename({ sessionId: sid, title: nextTitle }))
          return true
        } catch {
          return false
        }
      }
      return false
    }

    const curSnap = typeof titleSvc.get === 'function' ? titleSvc.get(sessionObj) : null
    const curTitle = String((curSnap && curSnap.title) || '').trim()
    if (onlyIfUnnamed && curTitle && !UNNAMED_SESSION_TITLE_RE.test(curTitle)) return false
    if (curTitle === nextTitle) return false

    await Promise.resolve(titleSvc.rename(sessionObj, nextTitle))
    return true
  } catch {
    return false
  }
}

export async function getChiefView(deps, sessionId, { regenerate = false, autoSummarize = false, chatTriggered = false, syncHandoff = undefined, _skipAutoPilotCheck = false } = {}) {
  const rootId = deps.resolveRootSessionId(sessionId) || String(sessionId || 'global')
  const clearBoardAndPending = (sid) => {
    let cleared = false
    try {
      const b = typeof deps.resetSessionBoardScratch === 'function'
        ? deps.resetSessionBoardScratch(sid, { clearObjective: true, preserveBounds: true })
        : null
      if (b && b.cleared) cleared = true
    } catch {}
    try {
      if (typeof deps.clearPendingForSession === 'function' && deps.clearPendingForSession(sid)) {
        cleared = true
      }
    } catch {}
    return cleared
  }
  pruneStaleBlankSessionWorkspace(deps && deps.runtime, rootId, { onCleared: clearBoardAndPending })
  const nowSweep = Date.now()
  if (nowSweep - lastBlankSweepAt >= BLANK_SWEEP_INTERVAL_MS) {
    lastBlankSweepAt = nowSweep
    sweepStaleBlankWorkspaces(deps && deps.runtime, {
      excludeRootId: rootId,
      forceOtherBlank: false,
      onCleared: clearBoardAndPending,
    })
  }
  const directory = await listPeerDirectory(deps, rootId)
  const board = deps.boardForSession(deps.boardFileFor(rootId))
  const state = loadChiefState()
  hydrateArchivedWorkspace(state, rootId)
  const view = clusterView(state, rootId)
  const modelsInfo = await listChiefModels(deps, false, rootId)
  const effCfgBefore = resolveWorkspaceConfig(state, rootId)
  const runMode = effCfgBefore.runMode || 'off'
  const isConciseBrief = Boolean(effCfgBefore.tacticalModes && effCfgBefore.tacticalModes.conciseBrief)
  const currentSig = view.clusterSig || computeClusterSig(directory.cluster)
  const peerProgress = directory.cluster.length > 1
    ? collectClusterPeerProgress(deps, directory.cluster, rootId)
    : []
  const archiveDigest = collectChiefVisibleArchives(deps, rootId, state)
  const liveDigest = collectLiveConversationsDigest(deps, rootId, directory)

  const rawInput = buildNarrativeInput({
    board,
    facts: view.facts,
    cluster: directory.cluster,
    targets: directory.targets,
    peerProgress,
    archiveDigest,
    liveDigest,
  })
  const inputHash = rawInput
    ? crypto.createHash('sha256').update(SUMMARY_FORMAT_REV + '\n' + (isConciseBrief ? 'concise:1' : 'concise:0') + '\n' + currentSig + '\n' + rawInput).digest('hex').slice(0, 24)
    : 'empty'

  const isClusterSigValid = (nar) => {
    if (!nar || !nar.text) return false
    if (nar.formatRev !== SUMMARY_FORMAT_REV) return false
    if (nar.clusterSig && nar.clusterSig !== currentSig) return false
    if (!nar.clusterSig && directory.cluster.length > 1) return false
    return true
  }

  const hasSaved = isClusterSigValid(view.narrative)
  const lastSummaryAt = Number((view.narrative && view.narrative.at) || 0)
  const isFresh = !rawInput || (hasSaved && view.narrative.hash === inputHash)
  const cooledForAuto = Date.now() - lastSummaryAt >= AUTO_SUMMARY_COOLDOWN_MS
  const cooledForChat = Date.now() - lastSummaryAt >= CHAT_OPPORTUNISTIC_SUMMARY_COOLDOWN_MS
  const allowBackgroundSummary = Boolean(effCfgBefore.sessionEnabled) && runMode === 'managed' && autoSummarize && !isFresh && cooledForAuto
  const allowChatSummary = Boolean(chatTriggered) && !isFresh && cooledForChat

  // Opportunistically refresh stale narrative in background after Chief chats (60s debounce),
  // explicitly on Regenerate, or on autoSummarize cooldown.
  if (rawInput && (regenerate || allowBackgroundSummary || allowChatSummary) && modelsInfo.available && !summarizingLocks.has(rootId)) {
    const bgSummaryWorkId = getChiefActiveWork(rootId)
      ? ''
      : beginChiefActiveWork(rootId, { tone: 'neon', tab: 'chief', label: '助手正在自动提炼全局摘要中...' })
    const job = (async () => {
      const identityLine = buildChiefIdentityPromptLine(effCfgBefore)
      const sysBase = identityLine ? `${NARRATIVE_SYSTEM}\n${identityLine}` : NARRATIVE_SYSTEM
      const sysPrompt = isConciseBrief
        ? (sysBase + CONCISE_BRIEF_NARRATIVE_EXTRA)
        : sysBase
      const res = await callChiefLlm(deps, {
        sessionId: rootId,
        reasonKind: chatTriggered ? 'chat_summary' : 'auto_summary',
        system: sysPrompt,
        prompt: rawInput + (isConciseBrief
          ? '\n\n请开启【极简战报模式】：仅围绕当前本局真实进展与协同任务，自由分 2~3 个小节并用简短大白话列表讲清重点，跳过琐碎参数，严禁硬套无关旧事凑空话：'
          : '\n\n请按上述规范输出简体中文摘要（严格聚焦当前对话本局及明确联动协同任务的真实进展）：'),
        maxTokens: SUMMARY_MAX_TOKENS,
      })
      if (res.ok && res.text) {
        const finalNarText = isConciseBrief ? sanitizeConciseBriefText(res.text) : res.text
        mutateChiefState((s) => {
          const ws = ensureMissionWorkspace(s, rootId)
          ws.narrative = {
            hash: inputHash,
            text: finalNarText,
            at: Date.now(),
            byModel: res.modelRef || '',
            clusterSig: currentSig,
            formatRev: SUMMARY_FORMAT_REV,
            conciseBrief: isConciseBrief,
          }
        })
        await syncHostSessionTitleFromProgress(deps, rootId, {
          narrativeText: finalNarText,
          board,
          liveDigest,
          onlyIfUnnamed: true,
        })
      }
    })().finally(() => {
      summarizingLocks.delete(rootId)
      if (bgSummaryWorkId) endChiefActiveWork(rootId, bgSummaryWorkId)
    })
    summarizingLocks.set(rootId, job)
    if (regenerate) {
      await job.catch(() => {})
    }
  }

  const latestState = loadChiefState()
  const latestView = clusterView(latestState, rootId)
  const hasLatestSaved = isClusterSigValid(latestView.narrative)
  const latestFresh = !rawInput || (hasLatestSaved && latestView.narrative.hash === inputHash)
  const canUseSavedNarrative = Boolean(rawInput && hasLatestSaved && Boolean(latestView.narrative.conciseBrief) === isConciseBrief)
  const narrativeText = canUseSavedNarrative
    ? (isConciseBrief ? sanitizeConciseBriefText(latestView.narrative.text) : latestView.narrative.text)
    : buildFallbackNarrative({ board, facts: latestView.facts, targets: directory.targets, peerProgress, conciseBrief: isConciseBrief, suggestions: latestView.suggestions, liveDigest })

  if (regenerate) {
    await syncHostSessionTitleFromProgress(deps, rootId, {
      narrativeText,
      board,
      liveDigest,
      onlyIfUnnamed: true,
    })
  }

  // Optional 1-click Handoff Packet Sync on Digest regeneration or explicit sync request (strictly blocked if pinned by human!)
  let handoffSyncResult = null
  const latestBoardBeforeSync = deps.boardForSession(deps.boardFileFor(rootId))
  const shouldSyncHandoff = syncHandoff !== undefined
    ? Boolean(syncHandoff)
    : Boolean(regenerate && latestBoardBeforeSync && latestBoardBeforeSync.handoff && latestBoardBeforeSync.handoff.syncOnDigest)
  if (shouldSyncHandoff && typeof deps.runAction === 'function') {
    const isPinned = Boolean(latestBoardBeforeSync && latestBoardBeforeSync.handoff && latestBoardBeforeSync.handoff.pinned)
    if (isPinned) {
      handoffSyncResult = {
        synced: false,
        skipped: 'pinned-by-human',
        reason: 'pinned',
        message: '交接单已被人工定住，助手跳过自动覆写',
      }
    } else {
      const composed = typeof deps.composeHandoffFromNarrative === 'function'
        ? deps.composeHandoffFromNarrative({
            board: latestBoardBeforeSync || board,
            narrativeText,
            cluster: directory && directory.cluster,
          })
        : ''
      if (composed && composed.trim()) {
        const saveRes = deps.runAction({
          action: 'handoff.save',
          session: rootId === 'global' ? '' : rootId,
          by: 'chief',
          source: 'chief',
          text: composed,
        })
        const isLocked = Boolean(saveRes && (saveRes.pinned || saveRes.locked))
        handoffSyncResult = saveRes && saveRes.ok
          ? { synced: true, at: Date.now() }
          : {
              synced: false,
              ...(isLocked ? { skipped: 'pinned-by-human' } : {}),
              reason: isLocked ? 'pinned' : 'error',
              message: (saveRes && saveRes.error) || '同步失败',
            }
      }
    }
  }

  const ownWsBeforeStop = (latestState.workspaces && latestState.workspaces[rootId]) || emptyWorkspace()
  const effectiveConfigBeforeStop = resolveWorkspaceConfig(latestState, rootId)
  if (
    !_skipAutoPilotCheck
    && rootId
    && rootId !== 'global'
    && effectiveConfigBeforeStop.sessionEnabled
    && (effectiveConfigBeforeStop.autoPilot || effectiveConfigBeforeStop.runMode === 'managed')
    && effectiveConfigBeforeStop.runMode === 'managed'
    && !effectiveConfigBeforeStop.stopped
  ) {
    if (idleAutoPilotHook) {
      await idleAutoPilotHook(deps, rootId, {
        allowStartupGrace: true,
        directory,
        currentFresh: latestFresh,
        fromViewCheck: true,
      }).catch(() => null)
    }
  }

  const finalState = loadChiefState()
  const finalView = clusterView(finalState, rootId)
  const ownWs = (finalState.workspaces && finalState.workspaces[rootId]) || emptyWorkspace()
  const riverWs = getMissionWorkspace(finalState, rootId) || ownWs
  const effectiveConfig = resolveWorkspaceConfig(finalState, rootId)
  const wsCwd = resolveSessionWorkspaceCwd(deps, rootId)
  const extMemRedacted = redactExternalMemoryConfigForUi(effectiveConfig.externalMemory)
  const extMemStatus = getExternalMemoryRuntimeStatus(effectiveConfig.externalMemory, {
    sessionId: rootId,
    workspaceCwd: wsCwd,
    projectKey: resolveProjectKey(wsCwd),
  })
  const narrativeAt = hasLatestSaved
    ? (latestView.narrative.at || 0)
    : (riverWs.narrative && riverWs.narrative.at ? riverWs.narrative.at : (board.updatedAt || 0))
  const canUseFinalNarrative = Boolean(rawInput && riverWs.narrative && riverWs.narrative.text && isClusterSigValid(riverWs.narrative) && Boolean(riverWs.narrative.conciseBrief) === isConciseBrief)
  const finalNarrativeText = canUseFinalNarrative
    ? (isConciseBrief ? sanitizeConciseBriefText(riverWs.narrative.text) : riverWs.narrative.text)
    : narrativeText
  const coldResume = rootId && rootId !== 'global'
    ? evaluateColdResumeStateSync(deps, { sessionId: rootId, state: finalState, board })
    : null
  let contextUsage = null
  if (rootId && rootId !== 'global' && typeof deps.getSessionContextBreakdownSync === 'function') {
    try { contextUsage = deps.getSessionContextBreakdownSync(rootId) } catch {}
  }
  const finalLlmLedger = summarizeLlmLedger(ownWs.llmLedger, effectiveConfig)
  const telCollector = deps?.hostState?.turnTelemetry
  if (effectiveConfig.sessionEnabled) telCollector?.hydrateSession?.(rootId, deps?.runtime)
  const librarySummary = (effectiveConfig.sessionEnabled && rootId && rootId !== 'global')
    ? summarizeResultLibrary(rootId)
    : { count: 0, curatedFilePaths: [] }
  const liveTelemetry = (rootId && rootId !== 'global' && telCollector?.getSnapshot)
    ? telCollector.getSnapshot(rootId, {
        priceRef: modelsInfo?.followRef || modelsInfo?.defaultRef,
        now: Date.now(),
        contextUsage,
        tacticalModes: effectiveConfig.tacticalModes,
        coldResume,
        llmLedger: finalLlmLedger,
      })
    : null
  if (effectiveConfig.sessionEnabled) priceBook.syncIfDue(liveTelemetry?.pricing)
  const retireInfo = rootId && rootId !== 'global'
    ? computeSubagentRetirementStatus(deps, { sessionId: rootId, state: finalState, board })
    : { completedAllCount: 0, completedRetirableCount: 0, archivedCount: 0, archivedSubagents: [] }
  const repoPolicyRes = loadRepoChiefPolicy(wsCwd)
  const progressBoard = latestBoardBeforeSync || board || {}
  const progressTasks = Array.isArray(progressBoard.tasks) ? progressBoard.tasks : []
  const boardProgressStatus = {
    total: progressTasks.length,
    done: progressTasks.filter(t => t && t.status === 'done').length,
    doing: progressTasks.filter(t => t && t.status === 'doing').length,
    blocked: progressTasks.filter(t => t && t.status === 'blocked').length,
    ready: progressTasks.filter(t => t && (t.status === 'todo' || t.status === 'ready')).length,
    cursorStep: (progressBoard.cursor && progressBoard.cursor.expectedTaskId) || '',
  }
  let hostTeamSummary = null
  let hostTeamTasksForWait = []
  let subagentsForWait = []
  try {
    const rt = (deps && (deps.runtime || (deps.hostState && deps.hostState.activeRuntime))) || null
    const rawTeamTasks = await readHostTeamTasksAsync(rt, rootId)
    hostTeamTasksForWait = Array.isArray(rawTeamTasks) ? rawTeamTasks : []
    const subagents = (deps && typeof deps.getSubagentRoster === 'function' && rootId && rootId !== 'global')
      ? deps.getSubagentRoster(rootId, progressBoard)
      : []
    subagentsForWait = Array.isArray(subagents) ? subagents : []
    hostTeamSummary = evaluateSubagentTeamHealth({
      subagents,
      teamTasks: rawTeamTasks || [],
      boardTasks: progressTasks,
      runtime: rt,
      teamAvailable: Array.isArray(rawTeamTasks),
    })
  } catch {}
  const hostJobsList = (deps && deps.hostState && deps.hostState.hostJobsMonitor && typeof deps.hostState.hostJobsMonitor.listJobs === 'function')
    ? deps.hostState.hostJobsMonitor.listJobs(rootId)
    : []
  let waitingCenter = null
  if (effectiveConfig.sessionEnabled && rootId && rootId !== 'global' && deps && deps.waitingCenter && typeof deps.waitingCenter.getViewSummary === 'function') {
    try {
      waitingCenter = deps.waitingCenter.getViewSummary(rootId, {
        board: progressBoard,
        hostJobs: hostJobsList,
        hostTeamSummary: { ...(hostTeamSummary || {}), teamTasks: hostTeamTasksForWait },
        subagents: subagentsForWait,
        config: effectiveConfig,
        stopped: Boolean(effectiveConfig.stopped || effectiveConfig.paceMode === 'stopped'),
        presenceDnd: Boolean(effectiveConfig.extensions && effectiveConfig.extensions.presenceDnd),
      })
    } catch {}
  }
  const extBus = deps && deps.hostState && deps.hostState.extensionBus
  const extensionsMeta = extBus && typeof extBus.getStatusSummary === 'function'
    ? extBus.getStatusSummary(rootId)
    : {
        apiVersion: 'dsh-chief.extension/v1',
        satellitesCount: 0,
        activeSatellitesCount: 0,
        contextProvidersCount: 0,
        allDisconnected: Boolean(effectiveConfig.extensions && effectiveConfig.extensions.allDisconnected),
        presenceMode: (effectiveConfig.extensions && effectiveConfig.extensions.presenceDnd) ? 'dnd' : (effectiveConfig.runMode === 'managed' ? 'away' : (effectiveConfig.runMode === 'patrol' ? 'working' : 'casual')),
        presenceDnd: Boolean(effectiveConfig.extensions && effectiveConfig.extensions.presenceDnd),
        extContextMaxTokens: (effectiveConfig.extensions && effectiveConfig.extensions.extContextMaxTokens) || 1500,
      }
  const rawLiveAct = (deps && deps.hostState && deps.hostState.liveToolActivity instanceof Map && rootId && rootId !== 'global')
    ? deps.hostState.liveToolActivity.get(rootId)
    : null
  const nowLiveCheck = Date.now()
  const rawLiveStale = Boolean(
    rawLiveAct
    && rawLiveAct.running
    && (nowLiveCheck - (Number(rawLiveAct.updatedAt) || 0) > 120_000)
    && !rawLiveAct.leadRunning
    && !((Array.isArray(liveDigest && liveDigest.entries) ? liveDigest.entries : []).some(e => e && e.status === 'running'))
    && !((Array.isArray(directory && directory.targets) ? directory.targets : []).some(a => a && a.status === 'running'))
    && !((Array.isArray(subagentsForWait) ? subagentsForWait : []).some(a => a && a.status === 'running')),
  )
  const liveToolActivity = rawLiveAct
    ? {
        running: Boolean(rawLiveAct.running) && !rawLiveStale,
        toolCalls: Number(rawLiveAct.toolCalls) || 0,
        editedFilesCount: Array.isArray(rawLiveAct.editedFiles) ? rawLiveAct.editedFiles.length : 0,
        recentFiles: Array.isArray(rawLiveAct.editedFiles) ? rawLiveAct.editedFiles.slice(-3) : [],
        leadRunning: Boolean(rawLiveAct.leadRunning),
        leadDispatchAt: Number(rawLiveAct.leadDispatchAt) || 0,
        lastTool: String(rawLiveAct.lastTool || ''),
        lastTarget: String(rawLiveAct.lastTarget || ''),
        lastCommand: String(rawLiveAct.lastCommand || ''),
        lastResultOk: rawLiveAct.lastResultOk !== false,
        startedAt: Number(rawLiveAct.turnStartedAt) || 0,
        updatedAt: Number(rawLiveAct.updatedAt) || 0,
        endedAt: Number(rawLiveAct.endedAt) || 0,
        phases: Array.isArray(rawLiveAct.phases)
          ? rawLiveAct.phases.slice(-6).map(p => ({
              key: String(p?.key || ''),
              startedAt: Number(p?.startedAt) || 0,
              updatedAt: Number(p?.updatedAt) || 0,
              endedAt: Number(p?.endedAt) || 0,
              segStart: Number(p?.segStart) || 0,
              ms: Number(p?.ms) || 0,
              count: Number(p?.count) || 0,
              lastTarget: String(p?.lastTarget || '').slice(0, 36),
            }))
          : [],
      }
    : null
  const liveConversations = Array.isArray(liveDigest && liveDigest.entries)
    ? liveDigest.entries.slice(0, 6).map(e => ({
        key: String(e.key || ''),
        handle: String(e.handle || e.key || ''),
        kind: String(e.kind || 'subagent'),
        status: String(e.status || 'idle'),
        taskTitle: redactSecretString(clamp(String(e.taskTitle || ''), 120)),
        lastUser: redactSecretString(clamp(String(e.lastUser || e.openingUser || ''), 240)),
        lastAssistant: redactSecretString(clamp(String(e.lastAssistant || ''), 900)),
        repliedToLastUser: e.repliedToLastUser === true,
        recentAssistants: Array.isArray(e.recentAssistants)
          ? e.recentAssistants.slice(-6).map(t => redactSecretString(clamp(String(t || ''), 1500)))
          : [],
        recentTools: Array.isArray(e.recentTools)
          ? e.recentTools.slice(-12).map(t => redactSecretString(clamp(String(t || ''), 88)))
          : [],
      }))
    : []
  const deliveredFilesList = effectiveConfig.sessionEnabled ? collectDeliveredWorkspaceFiles(deps, rootId, wsCwd, progressBoard, finalView.chat, liveConversations) : []
  const conclusionSummary = effectiveConfig.sessionEnabled
    ? buildConclusionSummary({
        liveConversations,
        board: progressBoard,
        narrativeText: finalNarrativeText,
        facts: finalView.facts,
        conciseBrief: isConciseBrief,
        deliveredFiles: deliveredFilesList,
        liveToolActivity,
        savedConclusion: ownWs.lastConclusion || null,
        chat: finalView.chat,
      })
    : null
  if (
    conclusionSummary
    && rootId
    && rootId !== 'global'
    && !isHostSessionUnmaterializedBlank(deps && deps.runtime, rootId)
    && (!ownWs.lastConclusion || ownWs.lastConclusion.summary !== conclusionSummary.summary)
  ) {
    try {
      mutateChiefState((s) => {
        const ws = ensureWorkspace(s, rootId)
        ws.lastConclusion = conclusionSummary
      })
    } catch {}
  }
  if (
    effectiveConfig.sessionEnabled
    && rootId
    && rootId !== 'global'
    && !regenerate
    && ((progressBoard && Array.isArray(progressBoard.tasks) && progressBoard.tasks.length > 0)
      || (Array.isArray(finalView.chat) && finalView.chat.some(m => m && m.role === 'user'))
      || (Array.isArray(liveDigest && liveDigest.entries) && liveDigest.entries.length > 0))
  ) {
    const nowTitle = Date.now()
    const prevTry = lastAutoTitleTryAt.get(rootId) || 0
    if (nowTitle - prevTry >= AUTO_TITLE_TRY_COOLDOWN_MS) {
      if (lastAutoTitleTryAt.size > 64) {
        const firstKey = lastAutoTitleTryAt.keys().next().value
        if (firstKey) lastAutoTitleTryAt.delete(firstKey)
      }
      lastAutoTitleTryAt.set(rootId, nowTitle)
      void syncHostSessionTitleFromProgress(deps, rootId, {
        narrativeText: finalNarrativeText,
        board: progressBoard,
        liveDigest,
        chat: finalView.chat,
        onlyIfUnnamed: true,
      }).catch(() => {})
    }
  }
  return {
    ok: true,
    rootId,
    config: {
      ...effectiveConfig,
      externalMemory: extMemRedacted,
      tts: redactTtsConfigForUi(effectiveConfig.tts),
      stt: redactSttConfigForUi(effectiveConfig.stt),
      remotePager: redactPagerConfigForUi(effectiveConfig.remotePager),
      chiefName: effectiveConfig.chiefName || '',
    },
    coldResume,
    contextUsage,
    liveTelemetry,
    librarySummary,
    archivedSubagents: retireInfo.archivedSubagents,
    hygieneStatus: {
      completedAllCount: retireInfo.completedAllCount,
      completedRetirableCount: retireInfo.completedRetirableCount,
      archivedCount: retireInfo.archivedCount,
    },
    extensionsMeta,
    externalMemoryStatus: extMemStatus,
    models: modelsInfo,
    narrative: {
      text: finalNarrativeText,
      at: narrativeAt,
      byModel: hasLatestSaved ? (latestView.narrative.byModel || '') : ((riverWs.narrative && riverWs.narrative.byModel) || ''),
      clusterSig: currentSig,
      isLiveZeroToken: !hasLatestSaved && !(riverWs.narrative && riverWs.narrative.text),
      hasUnsummarizedChanges: Boolean(rawInput && !latestFresh && !(riverWs.narrative && riverWs.narrative.hash === inputHash)),
      summarizing: summarizingLocks.has(rootId),
      fresh: latestFresh || Boolean(riverWs.narrative && riverWs.narrative.hash === inputHash),
    },
    ...(handoffSyncResult ? { handoffSyncResult } : {}),
    facts: finalView.facts.slice().reverse(),
    suggestions: finalView.suggestions.slice().reverse(),
    chat: finalView.chat.slice(-40).map((c) => {
      if (!c || typeof c !== 'object') return c
      const cleaned = stripModelControlMarkup(stripToolCallMarkup(c.text || ''))
      return cleaned !== c.text
        ? { ...c, text: cleaned || '（该条历史响应仅包含内部工具调用标记，已自动净化）' }
        : c
    }),
    mailbox: finalView.mailbox.slice(-30).reverse(),
    peers: directory.targets,
    otherSessions: directory.otherSessions,
    cluster: directory.cluster,
    peerProgress,
    flippedPrecipitatedIds: (riverWs.flippedPrecipitatedIds || []).slice(),
    runtimeGuard: sanitizeRuntimeGuardForView(ownWs.runtimeGuard, progressBoard && progressBoard.tasks),
    receipts: effectiveConfig.sessionEnabled && rootId && rootId !== 'global' && deps && deps.receipts && typeof deps.receipts.summary === 'function'
      ? deps.receipts.summary(rootId)
      : null,
    missionMeta: (deps && typeof deps.buildMissionMetaForSnapshot === 'function')
      ? deps.buildMissionMetaForSnapshot(deps.runtime, rootId)
      : null,
    chiefRiskAck: ownWs.chiefRiskAck ? { ...ownWs.chiefRiskAck } : null,
    controlEpoch: Math.max(1, Number(ownWs.controlEpoch) || 1),
    pendingApprovals: (Array.isArray(ownWs.pendingApprovals) ? ownWs.pendingApprovals : [])
      .filter(apr => !(apr && apr.status === 'pending' && Number(apr.expiresAt) > 0 && nowLiveCheck > Number(apr.expiresAt)))
      .slice(-15).reverse().map((apr) => {
      if (!apr || typeof apr !== 'object') return apr
      const { payload: _omitPayload, ...safeApr } = apr
      if (typeof safeApr.title === 'string') safeApr.title = redactSecretString(safeApr.title)
      if (typeof safeApr.reason === 'string') safeApr.reason = redactSecretString(safeApr.reason)
      if (typeof safeApr.target === 'string') safeApr.target = redactSecretString(safeApr.target)
      if (typeof safeApr.operation === 'string') safeApr.operation = redactSecretString(safeApr.operation)
      if (typeof safeApr.resultMessage === 'string') safeApr.resultMessage = redactSecretString(safeApr.resultMessage)
      return safeApr
    }),
    pendingElevation: (ownWs.pendingElevation && !(ownWs.pendingElevation.status === 'pending' && Number(ownWs.pendingElevation.expiresAt) > 0 && nowLiveCheck > Number(ownWs.pendingElevation.expiresAt)))
      ? { ...ownWs.pendingElevation }
      : null,
    taskLedger: (Array.isArray(ownWs.taskLedger) ? ownWs.taskLedger : []).slice(-15).reverse(),
    inquiries: (Array.isArray(ownWs.inquiries) ? ownWs.inquiries : []).slice(-12).reverse(),
    guardWalls: listGuardWalls({ cwd: wsCwd }),
    activeWork: getChiefActiveWork(rootId),
    advisorConsults: getAdvisorConsultState(rootId),
    advisorHolds: (Array.isArray(ownWs.advisorHolds) ? ownWs.advisorHolds : [])
      .filter(h => h && h.consultId && h.reason)
      .map(h => ({
        taskId: clamp(String(h.taskId || ''), 80),
        consultId: clamp(String(h.consultId || ''), 80),
        reason: redactSecretString(clamp(String(h.reason || ''), 260)),
        at: Number(h.at) || 0,
      })),
    llmLedger: finalLlmLedger,
    repoPolicy: repoPolicyRes && repoPolicyRes.present ? repoPolicyRes : null,
    boardProgressStatus,
    hostTeamSummary,
    hostJobs: hostJobsList,
    waitingCenter,
    safetyGuardReminder: (!effectiveConfig.globalSafetyGuardEnabled || !effectiveConfig.sessionSafetyGuardEnabled)
      ? {
          disabled: true,
          globalDisabled: !effectiveConfig.globalSafetyGuardEnabled,
          sessionDisabled: !effectiveConfig.sessionSafetyGuardEnabled,
        }
      : null,
    alertEvents: (Array.isArray(ownWs.alertEvents) ? ownWs.alertEvents : []).slice(-12),
    bubble: computeBubbleState(deps, rootId, finalState, directory),
    deliveredFiles: deliveredFilesList,
    conclusionSummary,
    liveToolActivity,
    liveConversations,
    auditLog: (Array.isArray(ownWs.auditLog) ? ownWs.auditLog : []).slice(-50).reverse(),
  }
}
