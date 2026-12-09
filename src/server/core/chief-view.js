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
  clusterView,
  shortAgentBriefName,
  stripCheckpointNoise,
  isInternalCheckpointNoise,
  beginChiefActiveWork,
  endChiefActiveWork,
  getChiefActiveWork,
  summarizeLlmLedger,
  stripModelControlMarkup,
} from './chief-state.js'
import { redactExternalMemoryConfigForUi, redactTtsConfigForUi, redactPagerConfigForUi } from './state-schema.js'
import { resolveProjectKey } from '../memory/archives.js'
import { getExternalMemoryRuntimeStatus } from '../memory/external-memory.js'
import { listChiefModels, callChiefLlm } from './chief-models.js'
import { getAdvisorConsultState } from './advisor-consult.js'
import { collectClusterPeerProgress, listPeerDirectory, computeBubbleState } from './chief-network.js'
import { evaluateColdResumeStateSync } from '../extensions/hygiene-cold-compact.js'
import { computeSubagentRetirementStatus } from '../extensions/hygiene-subagent-retire.js'

let idleAutoPilotHook = null

export function registerIdleAutoPilotHook(fn) {
  idleAutoPilotHook = typeof fn === 'function' ? fn : null
}

const SUMMARY_FORMAT_REV = 'v5-six-goal-lines'

const NARRATIVE_SYSTEM = [
  '你是「DSH 助手」，负责把当前工作区和协同团队的目标、进展、纪律与红线边界，提炼成用户一眼扫完就能掌握全局的「摘要」。',
  '严格遵守以下【简明结构化 · 分点作答】规范：',
  '1. 使用简体中文，语气精炼干脆、直击要害，严禁寒暄套话与冗长铺垫。',
  '2. 全文分为 2 到 4 个模块，每个模块以一行 `## 模块短标题` 开头（如 `## 核心目标与态势`、`## 关键结论与进展`、`## 协作纪律与红线`、`## 协作纪律与边界`）。',
  '3. **每个模块下方必须全部使用 `- ` 分点列表作答（严禁写成挤在一起的长段落散文！）**。每一点控制在 1 行（最多不超过 2 行），推荐在要点开头用方括号短标签提亮，如 `- 【总目标】…`、`- 【推进中】…`、`- 【已完】…`、`- 【已验证】…`、`- 【结论】…`、`- 【待办】…`、`- 【待收尾】…`、`- 【注意】…`、`- 【归因纪律】…`、`- 【收尾纪律】…`、`- 【并列直接原因】…`、`- 【受阻】…`、`- 【禁止红线】…`、`- 【必做事项】…`。',
  '4. **去噪与聚合铁律**：遇到大量同前缀或已结束的后台巡检子代理（如 `mnemon-review-*`），**严禁逐一报菜名罗列**，必须合并成一句话统计；自动忽略 `[dsh-mnemon:...]` 等系统内部检查点噪音。',
  '5. 具体路径、端口、版本号、命令原样保留，同一事实绝不重复，只陈述真实输入，第一个 `## ` 之前不要输出任何多余字符。',
].join('\n')

const CONCISE_BRIEF_NARRATIVE_EXTRA = [
  '',
  '⚡ 【极简战报模式已开启 — 分结构分点大白话（最高优先级覆盖细节规则！）】：',
  '- **不套死板模板，只讲重点大白话**：跳过本地长路径、函数名、代码行号、端口号、字节/Token/耗时、版本号或终端命令等琐碎流水账。',
  '- **按当前真实情况自由分 2~3 个小节（以 `## 小节标题` 开头），每节下用 `- ` 分点（总共 3~6 条短句，每条 15~50 字）讲清重点**：',
  '  - 例如按「## 核心进展」「## 风险与需拍板（真有再写）」「## 下一步建议」等结构灵活展开；',
  '  - **有什么说什么，绝不凑数**：当前顺畅无阻塞就不必写“暂无受阻”；不需要用户提供或拍板就不必硬凑“暂无需您提供”；把做了什么结果、还差什么、该怎么走说透就行。',
].join('\n')

/** Remove noisy technical trivia (paths, code filenames, ports, byte/ms counts) when Concise Brief Mode (`极简战报模式`) is enabled. */
export function sanitizeConciseBriefText(text) {
  const src = String(text || '')
  if (!src.trim()) return ''
  return src
    .replace(/[A-Za-z]:\\[^\s"'`）)】]+/g, '本地相关目录')
    .replace(/(?:^|\s)\/(?:[\w.-]+\/)+[\w.-]*/g, ' 相关路径')
    .replace(/\b[\w.-]+\.(?:m?[jt]sx?|py|json|ya?ml|md|css|html|sh|ps1)\b/gi, '相关模块')
    .replace(/`[^`]{2,64}`/g, '对应能力')
    .replace(/\bv?\d+\.\d+\.\d+(?:-[a-z0-9.]+)?\b/gi, '当前版本')
    .replace(/\bL\d+(?:\s*[-~–]\s*L?\d+)?\b/g, '相关位置')
    .replace(/(?:端口|port)\s*\d{2,5}/gi, '对应端口')
    .replace(/\b\d+(?:\.\d+)?\s*(?:ms|毫秒|KB|MB|GB|bytes?)(?![a-z0-9_])/gi, '相应规模')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Synthesize structured, plain-language bullet brief when Concise Brief Mode (`极简战报模式`) falls back offline. */
export function buildConciseSixLineReport({ board, blocked = [], doing = [], todo = [], done = [], workers = [], suggestions = [], needFromUserHint = '' }) {
  const clean = (s, max = 56) => sanitizeConciseBriefText(clamp(String(s || '').replace(/\s+/g, ' ').trim(), max))
  const planSteps = Array.isArray(board && board.plan) ? board.plan.filter(Boolean) : []
  const openPlan = planSteps.filter(s => !s.done)
  const donePlan = planSteps.filter(s => s.done)
  const objText = (board && board.objective) ? clean(board.objective, 58) : '按你的当前指令推进任务'
  const progressPoints = [`- 【总目标】${objText}`]

  if (doing.length > 0) {
    progressPoints.push(`- 【正在做】${clean(doing[0].title, 54)}`)
  } else if (blocked.length > 0) {
    progressPoints.push(`- 【当前卡点】正在处理受阻事项：${clean(blocked[0].title, 48)}`)
  } else if (todo.length > 0) {
    progressPoints.push(`- 【接下来】准备推进：${clean(todo[0].title, 52)}`)
  } else if (openPlan.length > 0) {
    progressPoints.push(`- 【当前阶段】${clean(openPlan[0].text, 54)}`)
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

function buildNarrativeInput({ board, facts, cluster, targets, peerProgress = [], archiveDigest = null }) {
  const bounds = (board && board.bounds) || { allowed: [], forbidden: [], notes: [] }
  const tasks = Array.isArray(board && board.tasks) ? board.tasks : []
  const memory = (Array.isArray(board && board.memory) ? board.memory : [])
    .filter(m => m && !isInternalCheckpointNoise(m.title || m.text))
  const anchors = (Array.isArray(board && board.notes) ? board.notes : []).filter(n => (n.tags || []).includes('anchor'))

  const lines = []
  if (board && board.objective) lines.push(`当前总目标：${board.objective}`)
  if ((bounds.forbidden || []).length) lines.push(`禁止红线：${bounds.forbidden.join('；')}`)
  if ((bounds.allowed || []).length) lines.push(`必做事项：${bounds.allowed.join('；')}`)
  if ((bounds.notes || []).length) lines.push(`边界注意：${bounds.notes.join('；')}`)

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
    lines.push('', '【持久记忆与纪律条目】')
    for (const f of facts) {
      lines.push(`- [${f.category}] ${f.text}`)
    }
  }

  if (anchors.length > 0) {
    lines.push('', '【关键锚点笔记】')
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
    const gHooks = Array.isArray(archiveDigest.globalHookIndex) ? archiveDigest.globalHookIndex : []
    const recentWatch = Array.isArray(archiveDigest.recentlyUnpinnedWatch) ? archiveDigest.recentlyUnpinnedWatch : []
    const deskAll = [
      ...dSess.map(it => `[桌面·本局(主可见)] 《${clamp(it.title, 40)}》：${clamp(it.summary || it.body, 140)}`),
      ...dGlob.map(it => `[桌面·全局(主可见)] 《${clamp(it.title, 40)}》：${clamp(it.summary || it.body, 140)}`),
      ...dFlip.map(it => `[桌面·冷藏已翻牌(主可见)] 《${clamp(it.title, 40)}》：${clamp(it.summary || it.rawBody, 140)}`),
    ]
    if (deskAll.length > 0) {
      lines.push('', '【当前认知桌面置顶（主对话与助手共同可见）】', ...deskAll.slice(0, 6).map(x => '- ' + x))
    }
    if (mGlob.length > 0) {
      lines.push('', '【助手已拉阅的全局档案（主对话不可见）】')
      for (const it of mGlob.slice(0, 5)) {
        lines.push(`- [全局参阅] 《${clamp(it.title, 40)}》：${clamp(it.summary || it.body, 120)}`)
      }
    }
    const vaultIndexLines = [
      ...sAll.filter(it => !it.takenOut).slice(0, 6).map(it => `- [本局档案·助手随时可读] 《${clamp(it.title, 36)}》${it.hasHook ? '🪝[' + (it.hookKeywords || []).slice(0, 3).join('·') + ']' : '(待织钩)'}：${clamp(it.summary, 90)}`),
      ...gHooks.slice(0, 5).map(it => `- [全局钩子·助手见钩可拉] 《${clamp(it.title, 36)}》🪝[${(it.hookKeywords || []).slice(0, 3).join('·')}] ${clamp(it.hookCue, 60)}`),
      ...recentWatch.slice(0, 3).map(w => `- [近期撤下桌面·待观察] 《${clamp(w.title, 36)}》`),
    ]
    if (vaultIndexLines.length > 0) {
      lines.push('', '【助手后台档案柜与钩子索引（未置顶桌面，主对话不注入）】', ...vaultIndexLines)
    }
  }

  return lines.join('\n').trim()
}

/** Deterministic structured bullet summary when no LLM key is configured or while first summary is warming up. */
function buildFallbackNarrative({ board, facts, targets, peerProgress = [], conciseBrief = false, suggestions = [] }) {
  const sections = []
  const tasks = Array.isArray(board && board.tasks) ? board.tasks : []
  const blocked = tasks.filter(t => t.status === 'blocked')
  const doing = tasks.filter(t => t.status === 'doing')
  const todo = tasks.filter(t => t.status === 'todo')
  const done = tasks.filter(t => t.status === 'done')
  const workers = targets.filter(t => t.kind === 'subagent' && !/^mnemon-(?:review|run)/i.test(String(t.name || t.key || '')))

  if (conciseBrief) {
    return buildConciseSixLineReport({ board, blocked, doing, todo, done, workers, suggestions })
  }

  const statusBullets = []
  if (board && board.objective) {
    statusBullets.push(`- 【总目标】${clamp(board.objective, 150)}`)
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

  const bounds = (board && board.bounds) || { allowed: [], forbidden: [], notes: [] }
  const disciplines = facts.filter(f => f.category === 'discipline' || f.category === 'preference')
  const ruleBullets = []
  for (const f of (bounds.forbidden || []).slice(0, 6)) ruleBullets.push(`- 【禁止红线】${clamp(f, 110)}`)
  for (const a of (bounds.allowed || []).slice(0, 4)) ruleBullets.push(`- 【必做事项】${clamp(a, 110)}`)
  for (const n of (bounds.notes || []).slice(0, 3)) ruleBullets.push(`- 【注意事项】${clamp(n, 110)}`)
  for (const d of disciplines.slice(-5)) ruleBullets.push(`- 【协作纪律】${clamp(d.text, 120)}`)
  if (ruleBullets.length > 0) {
    sections.push('## 协作纪律与边界\n' + ruleBullets.join('\n'))
  }

  if (sections.length === 0) {
    return '## 尚无沉淀摘要\n- 【状态】当前会话刚启动，暂未沉淀阶段结论或红线纪律\n- 【用法】可在下方助手栏直接立规矩、查进展，或用一句话拆话调度主对话与各子代理'
  }
  return sections.join('\n\n')
}

export const summarizingLocks = new Map()

export async function getChiefView(deps, sessionId, { regenerate = false, autoSummarize = false, chatTriggered = false, syncHandoff = undefined, _skipAutoPilotCheck = false } = {}) {
  const rootId = deps.resolveRootSessionId(sessionId) || String(sessionId || 'global')
  const directory = await listPeerDirectory(deps, rootId)
  const board = deps.boardForSession(deps.boardFileFor(rootId))
  const state = loadChiefState()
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

  const rawInput = buildNarrativeInput({
    board,
    facts: view.facts,
    cluster: directory.cluster,
    targets: directory.targets,
    peerProgress,
    archiveDigest,
  })
  const inputHash = rawInput
    ? crypto.createHash('sha256').update(SUMMARY_FORMAT_REV + '\n' + (isConciseBrief ? 'concise:1' : 'concise:0') + '\n' + currentSig + '\n' + rawInput).digest('hex').slice(0, 24)
    : 'empty'

  const isClusterSigValid = (nar) => {
    if (!nar || !nar.text) return false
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
          ? '\n\n请开启【极简战报模式】：自由分 2~3 个小节并用简短大白话列表讲清重点，跳过琐碎参数，不硬套模板凑空话：'
          : '\n\n请按上述规范输出简体中文摘要：'),
        maxTokens: SUMMARY_MAX_TOKENS,
      })
      if (res.ok && res.text) {
        const finalNarText = isConciseBrief ? sanitizeConciseBriefText(res.text) : res.text
        mutateChiefState((s) => {
          const ws = ensureWorkspace(s, rootId)
          ws.narrative = {
            hash: inputHash,
            text: finalNarText,
            at: Date.now(),
            byModel: res.modelRef || '',
            clusterSig: currentSig,
          }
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
  const narrativeText = (hasLatestSaved && (!isConciseBrief || latestFresh))
    ? (isConciseBrief ? sanitizeConciseBriefText(latestView.narrative.text) : latestView.narrative.text)
    : buildFallbackNarrative({ board, facts: latestView.facts, targets: directory.targets, peerProgress, conciseBrief: isConciseBrief, suggestions: latestView.suggestions })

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
        ? deps.composeHandoffFromNarrative(rootId, narrativeText)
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
    : (ownWs.narrative && ownWs.narrative.at ? ownWs.narrative.at : (board.updatedAt || 0))
  const finalNarrativeText = ownWs.narrative && ownWs.narrative.text && (!isConciseBrief || latestFresh)
    ? (isConciseBrief ? sanitizeConciseBriefText(ownWs.narrative.text) : ownWs.narrative.text)
    : narrativeText
  const coldResume = rootId && rootId !== 'global'
    ? evaluateColdResumeStateSync(deps, { sessionId: rootId, state: finalState, board })
    : null
  const retireInfo = rootId && rootId !== 'global'
    ? computeSubagentRetirementStatus(deps, { sessionId: rootId, state: finalState, board })
    : { completedAllCount: 0, completedRetirableCount: 0, archivedCount: 0, archivedSubagents: [] }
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
  return {
    ok: true,
    rootId,
    config: {
      ...effectiveConfig,
      externalMemory: extMemRedacted,
      tts: redactTtsConfigForUi(effectiveConfig.tts),
      remotePager: redactPagerConfigForUi(effectiveConfig.remotePager),
      chiefName: effectiveConfig.chiefName || '',
    },
    coldResume,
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
      byModel: hasLatestSaved ? (latestView.narrative.byModel || '') : ((ownWs.narrative && ownWs.narrative.byModel) || ''),
      clusterSig: currentSig,
      isLiveZeroToken: !hasLatestSaved && !(ownWs.narrative && ownWs.narrative.text),
      hasUnsummarizedChanges: Boolean(rawInput && !latestFresh && !(ownWs.narrative && ownWs.narrative.hash === inputHash)),
      summarizing: summarizingLocks.has(rootId),
      fresh: latestFresh || Boolean(ownWs.narrative && ownWs.narrative.hash === inputHash),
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
    flippedPrecipitatedIds: (ownWs.flippedPrecipitatedIds || []).slice(),
    runtimeGuard: { ...ownWs.runtimeGuard },
    chiefRiskAck: ownWs.chiefRiskAck ? { ...ownWs.chiefRiskAck } : null,
    pendingApprovals: (Array.isArray(ownWs.pendingApprovals) ? ownWs.pendingApprovals : []).slice(-15).reverse(),
    pendingElevation: ownWs.pendingElevation ? { ...ownWs.pendingElevation } : null,
    taskLedger: (Array.isArray(ownWs.taskLedger) ? ownWs.taskLedger : []).slice(-15).reverse(),
    inquiries: (Array.isArray(ownWs.inquiries) ? ownWs.inquiries : []).slice(-12).reverse(),
    guardWalls: listGuardWalls({ cwd: wsCwd }),
    activeWork: getChiefActiveWork(rootId),
    advisorConsults: getAdvisorConsultState(rootId),
    llmLedger: summarizeLlmLedger(ownWs.llmLedger, effectiveConfig),
    alertEvents: (Array.isArray(ownWs.alertEvents) ? ownWs.alertEvents : []).slice(-12),
    bubble: computeBubbleState(deps, rootId, finalState, directory),
    auditLog: (Array.isArray(ownWs.auditLog) ? ownWs.auditLog : []).slice(-50).reverse(),
  }
}
