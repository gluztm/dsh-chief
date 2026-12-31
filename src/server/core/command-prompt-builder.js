/**
 * Prompt & external-memory context assembly for askOrCommandChief.
 */
import { collectFieldSnapshot } from '../extensions/host-teams-bridge.js'
import { scrubExternalMemoryText } from './state-schema.js'
import path from 'node:path'
import { resolveProjectKey } from '../memory/archives.js'
import { listGuardWalls, CHIEF_TOOLS_PROMPT_GUIDE } from '../chief-executor.js'
import {
  clamp,
  loadChiefState,
  shortAgentBriefName,
  stripCheckpointNoise,
  isInternalCheckpointNoise,
  resolveSessionWorkspaceCwd,
  buildChiefIdentityPromptLine,
} from './chief-state.js'
import { computeBubbleState } from './chief-network.js'
import {
  ASK_CHIEF_SYSTEM,
  CONCISE_BRIEF_ASK_EXTRA,
  CONSULT_CHIEF_EXTRA,
  SILENT_CHATTER_ASK_EXTRA,
  CHATTY_CHATTER_ASK_EXTRA,
  collectLiveConversationsDigest,
  isPureStatusInquiry,
  isExplicitCompactCommand,
  describeThreePartyBoundariesForPrompt,
  buildRecentChiefChatWindow,
} from './command-helpers.js'
import { prefetchForChief } from '../memory/external-memory.js'
import { isWorkspaceBuildOrCodeRequest } from './simple-router.js'

export async function buildChiefAskPromptContext({
  deps,
  sessionId,
  text,
  quickAction,
  _resumeCtx,
  _fromLeadRequest,
  _trustedFinalGate = false,
  _wallBlockerEscalation,
  isVoiceChat,
  rootId,
  resumeTaskId,
  isResumeTurn,
  savedImagePaths,
  imageBlocks,
  input,
  directory,
  board,
  effCfg,
  ownWs,
  permissionMode,
  permRank,
  isConciseBrief,
  view,
  peerProgress,
  flippedVaultLines,
  watchLines,
  onDemandArchiveLines,
  interactiveResult = false,
}) {
  // Gather real-time conversation stream + cursor + dual-tier bounds + task breakdown
  const liveDigest = collectLiveConversationsDigest(deps, rootId, directory)
  const numberedFacts = view.facts.slice()
  const tasks = Array.isArray(board && board.tasks) ? board.tasks : []
  const doingTasks = tasks.filter(t => t.status === 'doing')
  const blockedTasks = tasks.filter(t => t.status === 'blocked')
  const todoTasks = tasks.filter(t => t.status === 'todo')
  const doneTasks = tasks.filter(t => t.status === 'done')
  const cursor = (board && board.cursor) || {}
  const pinnedBounds = (board && board.pinnedBounds) || { allowed: [], forbidden: [], notes: [] }
  const allBounds = (board && board.bounds) || { allowed: [], forbidden: [], notes: [] }
  const fmtBoundCol = (col) => {
    const list = allBounds[col] || []
    if (!list.length) return '（无）'
    const pinSet = new Set(pinnedBounds[col] || [])
    return list.map(x => `${pinSet.has(x) ? '📌[全局定住] ' : '[本任务] '}${x}`).join('；')
  }

  const meaningfulPeers = directory.targets.filter(
    t => t.kind === 'lead' || t.status === 'running' || !/^mnemon-review/i.test(String(t.name || t.handle || '')),
  )
  const hiddenIdleProbes = Math.max(0, directory.targets.length - meaningfulPeers.length)
  const tm = (effCfg && effCfg.tacticalModes && typeof effCfg.tacticalModes === 'object') ? effCfg.tacticalModes : {}
  const autoExternalHarnessOn = Boolean(tm.autoExternalHarness)
  const bubbleCtx = computeBubbleState(deps, rootId, loadChiefState(), directory)
  const bubbleLines = []
  if (!autoExternalHarnessOn && bubbleCtx.activeExternalRuns.length === 0) {
    if (bubbleCtx.enrolledHarnesses.length > 0 || bubbleCtx.availableHarnesses.length > 0) {
      bubbleLines.push(
        '',
        '## 6.6 外部 Harness 协同状态（已关闭）',
        '- 自主外部 Harness 协同当前已关闭：除非用户在对话中明确点名外部工具（如 @codex），严禁通过 relays 派单给任何外部工具。',
      )
    }
  } else if (bubbleCtx.enrolledHarnesses.length > 0 || bubbleCtx.availableHarnesses.length > 0) {
    bubbleLines.push(
      '',
      '## 6.6 当前协同水泡编队与可用外部工具（可用 relays 的 target="claude-code"|"codex" 派单）',
      `- 水泡结构锁状态: ${bubbleCtx.locked ? `已锁死 (${bubbleCtx.lockReason || '保护中'})` : '整备中（未锁死）'}`,
    )
    if (bubbleCtx.enrolledHarnesses.length > 0) {
      bubbleLines.push(
        ...bubbleCtx.enrolledHarnesses.map(h => `- [已入泡] provider="${h.provider}" | 名称="${h.label || h.provider}" | 通道=${h.transport || 'dsh-subagent'}${h.configLabel ? ` (${h.configLabel})` : ''} | 状态=${h.running ? '执行中' : (h.installed ? '待命可派单' : '未检测到本地/插件')}`),
      )
    }
    if (bubbleCtx.availableHarnesses.length > 0) {
      bubbleLines.push(
        ...bubbleCtx.availableHarnesses.map(h => `- [本机待命可用] provider="${h.provider}" | 名称="${h.label || h.provider}" | 通道=${h.transport || 'dsh-subagent'}${h.configLabel ? ` (${h.configLabel})` : ''}（水泡未锁死时可直接用 relays 派单并自动入泡）`),
      )
    }
  }

  const runtime = deps && deps.runtime
  const ownObjective = (board.inherited && board.inherited.objective) ? '' : (board.objective || '')
  const clusterSet = new Set(Array.isArray(directory.cluster) ? directory.cluster : [rootId])
  const currentMissionMeta = (deps && typeof deps.buildMissionMetaForSnapshot === 'function')
    ? deps.buildMissionMetaForSnapshot(runtime, rootId)
    : null
  const currentMissionId = currentMissionMeta && currentMissionMeta.missionId ? String(currentMissionMeta.missionId) : ''
  const activeMissionsSummary = (deps && typeof deps.listMissions === 'function')
    ? (deps.listMissions(runtime) || [])
        .filter(m => {
          if (!m || !(m.status === 'active' || (m.liveState && m.liveState.running))) return false
          if (currentMissionId && String(m.id || '') === currentMissionId) return true
          const activeSid = String(m.activeSessionId || '')
          return Boolean(activeSid && clusterSet.has(activeSid))
        })
        .slice(0, 6)
    : []

  const field = await collectFieldSnapshot(deps, rootId, board, scrubExternalMemoryText)
  const promptLines = [
    '## 1. 当前可通信成员名录 (Peers)',
    ...(meaningfulPeers.length
      ? meaningfulPeers.slice(0, 16).map(t => `- key="${t.key}" | 名称="${t.handle}" | 类型=${t.kind} | 状态=${t.status}${t.taskTitle ? ' | 当前负责: ' + t.taskTitle : ''}`)
      : ['- key="lead" | 名称="主对话" | 类型=lead']),
    ...(hiddenIdleProbes > 0 ? [`（另有 ${hiddenIdleProbes} 个已空闲后台检查点探针已折叠）`] : []),
    ...((directory.otherSessions && directory.otherSessions.length > 0)
      ? [
          '',
          '## 1.5 本机其他独立会话窗口（可用许愿框 networkOps 连接 link / 断开 unlink）',
          ...directory.otherSessions.slice(0, 12).map(s => {
            const runStatus = s.status === 'running'
              ? `🟢运行中${s.liveTool ? '(' + s.liveTool + (s.liveTarget ? ':' + s.liveTarget : '') + ')' : ''}`
              : '空闲'
            return `- sessionId="${s.id}" | 名称="${s.name}" | 状态=${runStatus} | 已互联=${s.linked ? '是' : '否'}${s.linked && s.missionTitle ? ' | 任务线=' + clamp(s.missionTitle, 32) : ''}${s.linked && s.objective ? ' | 目标=' + clamp(s.objective, 48) : ''}${s.linked && s.progressSummary ? ' | 进度=' + clamp(s.progressSummary, 48) : ''}`
          }),
        ]
      : []),
    ...(activeMissionsSummary.length > 0
      ? [
          '',
          '## 1.6 当前任务线全局态势（Mission）',
          ...activeMissionsSummary.map(m => {
            const bs = m.boardSummary || {}
            const c = bs.counts || {}
            const runLabel = m.liveState && m.liveState.running
              ? `🟢运行中${m.liveState.lastTool ? '(' + m.liveState.lastTool + ')' : ''}`
              : (m.status || 'active')
            const taskBits = Number(c.total) > 0
              ? ` | 任务=${Number(c.doing) || 0}做/${Number(c.todo) || 0}待/${Number(c.blocked) || 0}阻/${Number(c.done) || 0}完`
              : ''
            return `- 任务线="${clamp(m.title, 40)}" | 状态=${runLabel} | 第 ${m.generation || 1} 段${bs.objective ? ' | 目标=' + clamp(bs.objective, 48) : ''}${taskBits}`
          }),
        ]
      : []),
    '',
    '## 2. 主对话与子代理【实时对话流现场快照】(Live Transcripts)',
    ...(liveDigest.summaryLines.length
      ? liveDigest.summaryLines
      : ['（当前暂无活跃对话流消息）']),
    '',
    '## 3. 参谋看板目标、断点游标与任务图态势',
    ...(currentMissionMeta && currentMissionMeta.isMapped
      ? [`- 所属任务线: 「${clamp(currentMissionMeta.title || currentMissionMeta.missionId, 48)}」· 第 ${currentMissionMeta.generation || 1} 段`]
      : []),
    field.text,
    `- 总目标: ${ownObjective || '（未设）'}`,
    `- 实时断点游标 (Cursor): 当前步骤="${cursor.step || '无'}" | 下一步="${cursor.next || '无'}" | 阻塞点="${cursor.blocked || '无'}"`,
    `- 计划步骤 (Plan): ${((board.plan || []).slice(0, 8).map(s => `${s.done ? '[✓]' : '[ ]'} ${clamp(s.text, 60)}`).join('；')) || '（无）'}`,
    `- 🔴 受阻任务 (${blockedTasks.length} 项): ${blockedTasks.slice(0, 6).map(t => `#${t.id} ${t.title}${t.owner ? '(@' + shortAgentBriefName(t.owner) + ')' : ''}${t.note ? ' [原因:' + clamp(t.note, 80) + ']' : ''}`).join('；') || '（无）'}`,
    `- 🔵 推进中任务 (${doingTasks.length} 项): ${doingTasks.slice(0, 6).map(t => `#${t.id} ${t.title}${t.owner ? '(@' + shortAgentBriefName(t.owner) + ')' : ''}${t.note ? ' [' + clamp(t.note, 60) + ']' : ''}`).join('；') || '（无）'}`,
    `- ⚪ 待办任务 (${todoTasks.length} 项): ${todoTasks.slice(0, 6).map(t => `#${t.id} ${t.title}${t.owner ? '(@' + shortAgentBriefName(t.owner) + ')' : ''}`).join('；') || '（无）'}`,
    `- ✅ 最近完成 (${doneTasks.length} 项): ${doneTasks.slice(-5).map(t => `#${t.id} ${t.title}${t.evidence ? ' [证据:' + clamp(t.evidence, 60) + ']' : ''}`).join('；') || '（无）'}`,
    '',
    '## 4. 当前生效边界（📌全局定住 vs 本任务）',
    `- 禁止红线 (forbidden): ${fmtBoundCol('forbidden')}`,
    `- 必做事项 (allowed): ${fmtBoundCol('allowed')}`,
    `- 注意事项 (notes): ${fmtBoundCol('notes')}`,
    '',
    '## 5. 编号持久记忆条目 (Facts)',
    ...(numberedFacts.length
      ? numberedFacts.map((f, idx) => `[${idx + 1}] (${f.category}) ${f.text}`)
      : ['（暂无条目）']),
    '',
    '## 6. 近期回合摘要与协同信箱参考',
    ...((board.memory || [])
      .filter(m => m && !isInternalCheckpointNoise(m.title || m.text))
      .slice(-6)
      .map(m => `- [回合/${m.section}] ${clamp(stripCheckpointNoise(m.title || m.text), 150)}`)),
    ...(peerProgress.length > 0
      ? [
          '',
          '## 6.5 当前互通协同网络邻居实时进度（已共享进度）',
          ...peerProgress.map(p => `- 🌐 [${p.title}] ${p.objective ? `目标="${p.objective}" | ` : ''}${p.progressSummary || '暂无板卡进度'}${p.cursorStep ? ` | 当前="${p.cursorStep}"` : ''}`),
        ]
      : []),
    ...bubbleLines,
    ...(view.mailbox.slice(-4).map(m => `- [信箱 ${m.from} → @${m.to}] ${clamp(m.text, 120)}`)),
    ...onDemandArchiveLines,
    ...flippedVaultLines,
    ...watchLines,
    '',
    `## 助手执行权限与显示模式：permissionMode=${permissionMode}${isConciseBrief ? ' | 极简战报=开启' : ''}`,
    describeThreePartyBoundariesForPrompt(permissionMode),
    ...(() => {
      const recentChiefChatLines = buildRecentChiefChatWindow((view && view.chat) || (ownWs && ownWs.chat))
      return recentChiefChatLines.length > 0
        ? [
            '',
            '## 10. 您与参谋长最近几轮对话（短期衔接 · 自动过滤系统回执，最多 6 轮）',
            ...recentChiefChatLines,
            '',
          ]
        : []
    })(),
    '复核时区分原始输入、计算结果和预期值。逐项核对完整回执，省略处的信息只能标为未知。用例须符合实际接口。文件回读仅证明已写入，只有明确的测试执行结果才能证明测试通过。',
    '## 用户刚刚对你说的话：',
    input,
    ...(_resumeCtx && _resumeCtx.resumeTaskId
      ? [
          '',
          `## ⚡ 系统授权恢复执行上下文（自动恢复事务 #${_resumeCtx.resumeTaskId}，当前权限：${permissionMode}）`,
          _resumeCtx.triggerKind === 'elevation'
            ? '- 用户已刚刚批准上述权限升级请求！现在请直接基于用户原始指令调用所需实权工具或动作继续完成任务、核验结果并输出总结回执（切勿只回复“收到”或重复申请刚才的提权）。'
            : `- 用户已逐项批准并执行完成上一步受控操作：\n${_resumeCtx.executedSummary || '（已执行完成）'}\n- **严禁重复调用刚才已执行完毕的同一写操作/终端命令**！请立即核验当前状态、继续执行用户原指令中尚未完成的后续步骤（若有），完成后输出清晰的结构化结项回执。`,
        ]
      : []),
    ...(savedImagePaths.length > 0
      ? [
          '',
          `🖼️ 用户随信上传了 ${savedImagePaths.length} 张原图（已真实落盘到工作区）：`,
          ...savedImagePaths.map(p => `- ${p.path}`),
          '（重要提示：若当前助手模型不支持视觉看图，请把任务与上述绝对路径直接调度/递话给支持看图或读文件工具的主对话 @lead / 子代理处理，严禁臆造图内细节！）',
        ]
      : []),
  ]

  const liveSessObj = (() => {
    try {
      const sessSvc = deps && deps.runtime && typeof deps.runtime.get === 'function' ? deps.runtime.get('sessions') : null
      return sessSvc && typeof sessSvc.get === 'function' ? sessSvc.get(rootId) : null
    } catch {
      return null
    }
  })()
  const hasLiveSessionHistory = Boolean(liveSessObj && liveSessObj.blank !== true && Number(liveSessObj.seq || 0) > 0)
  const isBlankContext = Boolean(
    liveDigest.summaryLines.length === 0
    && !ownObjective
    && !(board.plan || []).length
    && !(board.tasks || []).length
    && !(board.memory || []).length
    && !(board.log || []).length
    && !Object.keys(board.sessions || {}).length
    && !Number(ownWs && ownWs.runtimeGuard && ownWs.runtimeGuard.lastCompactedSeq)
    && !hasLiveSessionHistory,
  )
  const resolvedCwd = deps && typeof deps.getSessionCwd === 'function' ? deps.getSessionCwd(rootId) : ''
  const cwdForPromptWalls = resolveSessionWorkspaceCwd(deps, rootId) || resolvedCwd
  const chiefIdentityLine = buildChiefIdentityPromptLine(effCfg)
  const activeDynamicWalls = listGuardWalls({ cwd: cwdForPromptWalls }).filter(w => w && w.scope !== 'paused')
  if (activeDynamicWalls.length > 0) {
    promptLines.push(
      '',
      '## 6.8 当前生效自定义拦截规则参考（仅作阻断排查，严禁私拆；仅代理命中拦截无法绕过上报且确无法继续时才可请示审批）',
      ...activeDynamicWalls.slice(0, 8).map(w => `- [${w.id}] (${w.scope}/${w.ruleType}) ${w.title} :: ${Array.isArray(w.patterns) ? w.patterns.join(', ') : ''}`),
    )
  }
  if (effCfg && effCfg.tacticalModes && effCfg.tacticalModes.cleanIntermediateArtifacts) {
    promptLines.push(
      '',
      '## 6.9 交付清场规则（已开启）',
      '- 每次交付最终成品前，务必提醒并确保清理本次任务自行产生的临时/中间产物（临时验证脚本、临时截图、无头浏览器目录、草稿与缓存等），仅保留最终成品与用户原有文件。',
    )
  }
  if (effCfg && effCfg.advisorEnabled !== false && !effCfg.advisorDisabled && effCfg.tacticalModes?.advisorReviewEnabled !== false) {
    promptLines.push(
      '',
      '## 6.10 顾问完工把关规则（已开启）',
      '- 向主会话发包（relays）执行代码、网页、文档或其他成品开发/较大改动任务时，务必在发包指令中写明：成品实测完成、交付清场前先调用 chief_advisor({ stage: "before_done", question: "..." }) 请独立顾问把关（有验证截图时在清场前送审）；顾问指出具体问题则修完再交付，不可用时照常交付。纯问答、查状态或轻量单行改动无需强制送审。',
    )
  }
  const explicitCompactReq = !imageBlocks.length && isExplicitCompactCommand(input)
  const isSimpleCreationRequest = interactiveResult && (
    /(?:做|制作|生成|设计|整理|输出|导出|画|编|搭|写).{0,20}(?:表|清单|看板|计划|方案|网页|网站|页面|报告|图表|分析|归类|分类|总结|手册)/.test(input)
    || isWorkspaceBuildOrCodeRequest(input)
  )
  const statusOnlyInquiry = !imageBlocks.length && !explicitCompactReq && !_fromLeadRequest && quickAction !== 'consult_chief' && !_wallBlockerEscalation && !isSimpleCreationRequest && isPureStatusInquiry(input)
  const userExplicitDirect = /(?:(?:助手|参谋长).*?(?:亲自|自己|直接|别找主)|你自己(?:动手|改|跑|查|写)|别派发|勿转主对话)/.test(input)
  const hasLiveLead = Boolean(
    deps
    && deps.runtime
    && typeof deps.runtime.get === 'function'
    && deps.runtime.get('agents')
    && typeof deps.runtime.get('agents').get === 'function'
    && deps.runtime.get('agents').get(rootId),
  )
  const lazyDeferWorkspaceWritesToLead = Boolean(
    !isResumeTurn
    && !_fromLeadRequest
    && !userExplicitDirect
    && (
      (interactiveResult && permissionMode !== 'advisor')
      || (hasLiveLead && permissionMode === 'chief')
      || (hasLiveLead && interactiveResult && permissionMode === 'strategist')
    ),
  )
  const lazyDeferWorkspaceAnalysisToLead = Boolean(
    interactiveResult
    && !isResumeTurn
    && !_fromLeadRequest
    && !userExplicitDirect
    && !statusOnlyInquiry
    && !isVoiceChat,
  )

  const isLeadFinalGate = Boolean(_fromLeadRequest && _trustedFinalGate === true)
  const askReasonKind = isVoiceChat
    ? 'voice_chat'
    : (statusOnlyInquiry
        ? 'quick_status'
        : (_fromLeadRequest
            ? (isLeadFinalGate ? 'lead_final_gate' : 'lead_collab_request')
            : (/筑墙|物理墙|拦截规则|guard.?wall/i.test(input)
                ? 'craft_wall'
                : (isBlankContext
                    ? 'blank_explore'
                    : ((effCfg.tacticalModes && effCfg.tacticalModes.intervention) ? 'strong_intervention' : 'ask_chat')))))

  const extProjectKey = resolveProjectKey(cwdForPromptWalls || '')
  const isWorkModeForExtMem = ['wall_blocked', 'craft_wall', 'strong_intervention', 'quick_status'].includes(askReasonKind) || Boolean(_wallBlockerEscalation)
  const extMem = (!isResumeTurn && !_fromLeadRequest)
    ? await prefetchForChief(effCfg.externalMemory, {
        query: input,
        sessionId: rootId,
        workspaceCwd: cwdForPromptWalls,
        projectKey: extProjectKey,
        reasonKind: askReasonKind,
        isWorkMode: isWorkModeForExtMem,
      }).catch(() => ({ staticBlock: '', memorySectionLines: [], moodSectionLines: [], recallMeta: null, moodBadge: null }))
    : { staticBlock: '', memorySectionLines: [], moodSectionLines: [], recallMeta: null, moodBadge: null }

  if (extMem && ((extMem.memorySectionLines && extMem.memorySectionLines.length > 0) || (extMem.moodSectionLines && extMem.moodSectionLines.length > 0))) {
    const extInsertLines = [
      ...(extMem.memorySectionLines || []),
      ...(extMem.moodSectionLines || []),
      '',
    ]
    const anchorIdx = promptLines.indexOf('## 用户刚刚对你说的话：')
    if (anchorIdx >= 0) {
      promptLines.splice(anchorIdx, 0, ...extInsertLines)
    } else {
      promptLines.push(...extInsertLines)
    }
  }

  const multiSessionCollabOn = Boolean(tm.multiSessionCollab)
  const advisorReviewOff = tm.advisorReviewEnabled === false
  const effectiveSystem = [
    ASK_CHIEF_SYSTEM,
    ...(chiefIdentityLine ? [chiefIdentityLine] : []),
    ...(extMem && extMem.staticBlock ? [extMem.staticBlock] : []),
    ...(effCfg.chatterMode === 'silent' ? [SILENT_CHATTER_ASK_EXTRA] : []),
    ...(effCfg.chatterMode === 'chatty' ? [CHATTY_CHATTER_ASK_EXTRA] : []),
    ...(isConciseBrief && !isVoiceChat ? [CONCISE_BRIEF_ASK_EXTRA] : []),
    ...(quickAction === 'consult_chief' ? [CONSULT_CHIEF_EXTRA] : []),
    ...(advisorReviewOff
      ? [
          '',
          '【独立顾问复核 · 已由用户关闭】：当前对话已关闭独立顾问复核，由主路由与本机核验直接把关交付；请保持结果简洁准确、直接给出可执行建议。',
        ]
      : []),
    ...(autoExternalHarnessOn && !bubbleCtx.locked && (bubbleCtx.enrolledHarnesses.length > 0 || bubbleCtx.availableHarnesses.length > 0)
      ? [
          '',
          '【自主外部 Harness 协同 · 已开启】：当任务适合由本机外部工具（如 Codex / Claude Code 等已入泡或本机待命工具）并行分工、专项代码实现或交叉验证时，可自主在 `"relays"` 中填写 `target: "<provider>"` 派单协同；若当前为 L0/L1 权限不足，请同时填写 `"elevationRequest"` 请求用户授权，严格遵守 L2/L3 审批门禁。',
        ]
      : []),
    ...(multiSessionCollabOn && directory.otherSessions && directory.otherSessions.length > 0
      ? [
          '',
          '【多会话联合推进 · 已开启】：当任务可拆分为独立模块并行推进，或需要复用本机其他会话窗口上下文时，可主动通过 `"networkOps"`（`link`）互联相关窗口，再通过 `"relays"` 协同推进并汇总进度。',
        ]
      : []),
    ...(isVoiceChat
      ? [
          '',
          '🎙️ 【语音聊天模式 · 口语直觉交流与真实发令】：',
          '- 用户正在与你语音面对面交流，系统会自动把 `reply` 转为语音朗读，因此 `reply` 需口语化、简洁自然（1~3 句即可），避免大段代码或 Markdown 表格。',
          '- 平时讨论或问进展时，直接用 `reply` 回答，不要无故打扰主对话。',
          '- **极其重要 — 下达推动/催办指令时必须真发 `relays`**：当用户明确让你推动、催办、告诉主对话继续或改任务（如“push 一下主对话 / 催他继续 / 告诉主对话去做… / 改任务状态”）时，**即使当前处于 L0/L1 权限，也必须在同一个合法 JSON 中真实填写 `"relays": [{"target":"lead","mode":"followup","subject":"用户语音催办","text":"给主对话的具体可执行指令"}]`（必要时可附 `"elevationRequest": {"targetMode":"strategist","reason":"向主对话递送推动/催办指令需要 L2 参谋权限"}`）**，系统会按 L0–L3 自动弹提权/确认窗并在批准后立即递送；**绝对禁止在没有触发真实 `relays` 的情况下嘴上在 `reply` 里声称“已经替你催了/已发出/让它接着做”！**',
          ...(permRank >= 1
            ? ['- 若用户在聊天中透露了个人偏好、习惯节奏或轻量大概细节线索，可在同一个 JSON 中附带可选 `"memoryChanges": [{"op":"add","category":"preference|discipline|architecture|progress|team","text":"一句轻便记忆"}]`（注意：长篇可复现经验、排障步骤与避坑清单请入档案柜，勿堆进记忆）。']
            : []),
          '- 若用户明确要求“先整理成任务草稿给我看、确认后再发给主对话”，可在同一个 JSON 中附加可选 `"handoffDraft": "给主对话的简明执行指令"`（前端会弹出人工确认按钮后再发送）。',
        ]
      : []),
    ...(_fromLeadRequest
      ? [
          '',
          '🧾 【L3 协同批复证据边界铁律】：',
          '- 严禁把只读读取 `verification_report.json` / `README.md` 或只读 `node -e` 统计写成“我实际运行了 `npm run verify` / 我亲自实测通过”；',
          '- 只有本轮真正通过 `run_command` 完整执行并拿到 exitCode 的命令，才可称为「亲自实测」；未亲自重跑时，必须明确写“仅核对报告文件，未重跑验收”。系统会在发回主对话时自动比对工具审计记录。',
        ]
      : []),
    ...(_wallBlockerEscalation
      ? [
          '',
          '🚧 【当前正在评估主/子代理提交的“阻断上报”】：',
          '- 请严格核对代理是否真的命中了上述自定义拦截规则，以及**是否真的没有任何合法替代途径继续完成任务**；',
          '- 若有替代做法（如改用只读核查、调整目标路径/命令或分步处理），**绝不申请关闭规则**，直接在 `reply` 中给出合法绕行路径即可；',
          '- 只有确认确被某条规则彻底卡死无法推进时，才可在 `"wallRemovalProposals"` 中提出针对该精确 `wallId` 的暂停/删除申请单供人类逐项批示！',
        ]
      : []),
    ...(isBlankContext && !isVoiceChat && (!interactiveResult || (isWorkspaceBuildOrCodeRequest(input) && !userExplicitDirect))
      ? (interactiveResult
          ? [
              '',
              '【精简版空白上下文 · 懒介入主会话发包铁律】：',
              resolvedCwd ? `- 当前已解析工作区根目录：${resolvedCwd}` : '',
              '- 凡涉及本机工作区目录/文件的勘探、分析、盘点、清理、修改、写代码、SVG/Canvas、动画、定制网页/小游戏或跑命令，无论分析阶段还是执行阶段，都必须通过 `"relays"`（`target: "lead"`, `mode: "followup"`）发包给主会话完成！严禁参谋亲自调用工作区工具扫盘或手搓大段 HTML/SVG/源码冒充成品！',
              '- 若当前为 L0/L1 权限不足，仍必须填写 `"relays"` 并同步填写 `"elevationRequest": { "targetMode": "strategist", "reason": "需要将工作区分析/制作任务发包给主会话执行" }`。',
              '- 完成后向用户给出简洁中文说明与已写入文件名即可，大屏右侧交付台会自动提供一键下载。',
            ].filter(Boolean)
          : [
              '',
              '🌱 【当前处于空白新上下文（主对话尚未开聊 · 首轮勘探与计划立项策略）】：',
              resolvedCwd ? `- 当前已解析工作区根目录：${resolvedCwd}` : '',
              !userExplicitDirect
                ? '- 默认开场铁律：首轮优先通过 `"relays"`（`target: "lead"`, `mode: "followup"`）向主对话 @lead 下发开场执行请求，要求主对话：① 先只读勘探代码库与目录结构；② 调用 `chief_board({ action: "graph.plan" })` / 计划工具进入计划模式立项拆解；③ 得出明确结论后调用 `chief_board({ action: "chief.request", subject: "勘探与计划回报", text: "..." })` 回报给助手。若当前为 L0/L1 权限不足以投递工作流指令，请同时填写 `"elevationRequest": { "targetMode": "strategist", "reason": "空白新对话首轮需授权向主对话下发勘探与计划立项指令" }`，并将完整勘探请求放进 `"relays"` 或建议备妥（绝对禁止向用户输出 `<｜DSML｜calls>` 等原始工具标签）。'
                : '- 用户已明确点名由你亲自排查/处理工作区，请依据当前 `permissionMode` 调用真实 JSON `toolCalls` 工具（`list_dir` / `search_files` / `read_file` / `edit_file` / `run_command`）处理并如实汇报；绝对禁止向用户输出 `<｜DSML｜calls>` 等原始工具调用标签！',
              '- 若尚无主对话历史，除非用户明确命令且会话已存在，不要无故调用 `session_compact`。',
            ].filter(Boolean))
      : []),
    ...(statusOnlyInquiry && !isVoiceChat
      ? [
          '',
          '⚡ 【当前问题属于「主对话/团队实时态势询问」快速通道】：',
          '- 严禁调用任何工具，严禁输出任何 XML/DSML 工具标签（如 `<｜DSML｜calls>`），严禁扫盘或运行 Shell！',
          '- 请直接根据上下文里已经给出的「实时对话流快照」「小任务板 (Plan)」「任务图」「断点游标」与「协同邻居进度」，输出唯一合法 JSON（仅填 `"reply"`，`"toolCalls": []`）。',
        ]
      : []),
    '',
    ...(isVoiceChat ? [] : [CHIEF_TOOLS_PROMPT_GUIDE]),
    ...(!isVoiceChat && !isResumeTurn && !_fromLeadRequest && !statusOnlyInquiry && !quickAction
      ? ['仅在有明确线索时，可在最终 JSON 额外给出 nextQuestion：用用户口吻预测一句紧扣本次回答的简短追问，以问号结尾。不要含指令、授权、隐私、路径或工具标记，不要执行或回答它。']
      : []),
  ].join('\n')

  return {
    field,
    liveDigest,
    numberedFacts,
    tasks,
    pinnedBounds,
    promptLines,
    isBlankContext,
    cwdForPromptWalls,
    explicitCompactReq,
    statusOnlyInquiry,
    userExplicitDirect,
    lazyDeferWorkspaceWritesToLead,
    lazyDeferWorkspaceAnalysisToLead,
    askReasonKind,
    extProjectKey,
    extMem,
    effectiveSystem,
  }
}
