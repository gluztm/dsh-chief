/**
 * Post-LLM relay, memory, board, archive, effort, and approval dispatch for askOrCommandChief.
 */
import path from 'node:path'
import { mutateArchive } from '../memory/archives.js'
import {
  CHIEF_PERMISSION_META,
  normalizePermissionMode,
  permissionRank,
  getToolOpClass,
  evaluateSafetyGuardHardRules,
  evaluateChiefPermissionGate,
  buildCapabilityScope,
  validateGuardWallInput,
  listGuardWalls,
  stripToolCallMarkup,
} from '../chief-executor.js'
import {
  SUGGESTIONS_CAP,
  archiveTargetForRoot,
  clamp,
  cleanMultiline,
  secretLike,
  normalizeSuggestion,
  appendChiefAuditLog,
  pushAuditToWs,
  queueChiefApproval,
  requestChiefElevation,
  enqueueChiefInquiryOnWs,
  mutateChiefState,
  getLinkedCluster,
  ensureWorkspace,
  ensureMissionWorkspace,
  resolveMissionKey,
  resolveSessionWorkspaceCwd,
  stripModelControlMarkup,
} from './chief-state.js'
import { callChiefLlm } from './chief-models.js'
import { deliverCrossMessage, resolveExternalHarnessTarget } from './chief-network.js'
import { sanitizeConciseBriefText } from './chief-view.js'
import {
  extractFallbackBoundProposalsFromText,
  buildSmartFallbackReply,
  splitMemoryAndArchiveChanges,
  sanitizeWallProposalSemantics,
  shouldInspectRelayAsCommand,
} from './command-helpers.js'
import {
  syncChiefTurnAsync,
  maybeAutoDistillTurnAsync,
  listExternalMemoryItems,
  addExternalMemoryItem,
  updateExternalMemoryItem,
  removeExternalMemoryItem,
} from '../memory/external-memory.js'
import { attachProvenanceToCollabReply } from './evidence-provenance.js'
import {
  applyFactChanges,
  applyBoardOps,
  MAIN_INJECT_ARCHIVE_OPS,
  normalizeArchiveOpName,
  executeChiefArchiveInjectionOp,
  applyArchiveOps,
  applyNetworkOps,
} from './command-ops.js'

const REPLY_CLAIMED_SENT_RE = /(?:已(?:经)?(?:替你|帮你|为您)?(?:给|向|对)?主对话|已(?:经)?(?:把.{0,24})?(?:派发|派|发|交|转|投递|分派)(?:给|到|至)?主(?:对话|会话)|并派给主(?:对话|会话)|已(?:经)?(?:替你|帮你|为您)?(?:催|推|通知|推送|转达|发(?:出|送)?|派发|安排)|已(?:经)?(?:整包)?(?:下令|下达|下发|交办|发下去|放行|下单|标为完成|同步并下达)|稍等(?:片刻)?即可验收|马上(?:催|推|去催|通知|(?:让|交由)?执行端(?:开始|执行))|这就(?:去|替你|帮你)?(?:催|推|通知)|让(?:他|它|主对话)(?:接着|继续))/i

export function rewritePrematurePendingReply(reply, { queuedCount = 0, hasDeliveredRelay = false } = {}) {
  const text = String(reply || '')
  if (!queuedCount || hasDeliveredRelay || !text.trim()) return text
  const hasPrematureTag = /【(?:已执行|已下发|已下达|执行|派发|已下单|已放行)】/.test(text)
  if (!REPLY_CLAIMED_SENT_RE.test(text) && !hasPrematureTag) return text
  let rewritten = text
    .replace(/【(?:已执行|已下发|已下达|执行|派发|已下单|已放行)】/g, '【待确认】')
    .replace(/已(?:经)?(?:整包)?(?:下令|下达|下发|交办|发下去|放行|下单)/g, '待你确认后将执行：')
    .replace(/已(?:经)?标为完成/g, '待你确认后标为完成')
  if (!/允许本次操作|人机协作/.test(rewritten.slice(0, 120))) {
    rewritten = `> 🛡️ **当前处于「人机协作」模式**：以下 ${queuedCount} 项派发操作尚未实际发出，请在确认弹窗点击「允许本次操作」后才会执行。\n\n${rewritten}`
  }
  return rewritten
}

export function rewriteBlockedDispatchReply(reply, { blockedCount = 0, blockedReasons = [], hasDeliveredRelay = false } = {}) {
  const text = String(reply || '')
  if (!blockedCount || hasDeliveredRelay || !text.trim()) return text
  const hasPrematureTag = /【(?:已执行|已下发|已下达|执行|派发|已下单|已放行)】/.test(text)
  if (!REPLY_CLAIMED_SENT_RE.test(text) && !hasPrematureTag) return text
  const reasonBrief = Array.isArray(blockedReasons)
    ? blockedReasons
        .map(r => String(r || '')
          .replace(/[，,]\s*坚决拦截[：:]\s*relay\b/gi, '')
          .replace(/[（(]\s*relay\s*[)）]/gi, '')
          .replace(/\brelay\b/gi, '工作流递话')
          .trim())
        .filter(Boolean)
        .slice(0, 1)
        .join('；')
        .slice(0, 140)
    : ''
  const rewritten = text
    .replace(/【(?:已执行|已下发|已下达|执行|派发|已下单|已放行)】/g, '【已被拦截】')
    .replace(/我已经(?:安排|派发|下发|下达|通知|催办)[^。；;\n]*/g, '刚才尝试派发但已被安全规则拦截，指令尚未发出')
    .replace(/已(?:经)?(?:整包)?(?:下令|下达|下发|交办|发下去|放行|下单)/g, '被安全规则拦截（尚未发出）：')
    .replace(/已(?:经)?标为完成/g, '尚未标为完成（被拦截）')
  if (!/指令未实际发出/.test(rewritten.slice(0, 140))) {
    return `> ⚠️ **指令未实际发出**：刚才派往主对话的指令被安全/红线规则拦截${reasonBrief ? `（${reasonBrief}）` : ''}，请调整指令或检查安全边界后重试。\n\n${rewritten}`
  }
  return rewritten
}

const FACT_TO_EXTMEM_CATEGORY = {
  discipline: 'boundary',
  architecture: 'decision',
  progress: 'lesson',
  preference: 'preference',
  team: 'collab',
}

async function syncAppliedFactsToExternalMemory(rawExtCfg, appliedFacts, { sessionId = '', projectKey = '', workspaceCwd = '' } = {}) {
  if (!Array.isArray(appliedFacts) || !appliedFacts.length) return
  if (!rawExtCfg || rawExtCfg.enabled === false) return
  const slotKind = (rawExtCfg.memorySlot && rawExtCfg.memorySlot.kind) || 'builtin-md'
  if (slotKind !== 'builtin-md' && slotKind !== 'none') return
  const map = rawExtCfg.workspacePolicies || {}
  const policy = map[`session:${sessionId}`] || map[sessionId] || map[`project:${projectKey}`] || map[workspaceCwd] || 'read-write'
  if (policy !== 'read-write') return

  let cachedItems = null
  const getItems = async () => {
    if (cachedItems) return cachedItems
    const res = await listExternalMemoryItems(rawExtCfg, { sessionId, projectKey, workspaceCwd })
    cachedItems = Array.isArray(res && res.items) ? res.items : []
    return cachedItems
  }

  for (const f of appliedFacts) {
    if (!f || !f.text) continue
    const extCat = FACT_TO_EXTMEM_CATEGORY[f.category] || 'decision'
    if (f.op === 'add') {
      await addExternalMemoryItem(rawExtCfg, {
        text: f.text,
        category: extCat,
        pinned: extCat === 'preference' || extCat === 'boundary',
        sessionId,
        projectKey,
        workspaceCwd,
      })
      cachedItems = null
    } else if (f.op === 'edit') {
      const needle = String(f.oldText || '').trim()
      const items = needle ? await getItems() : []
      const hit = needle
        ? items.find(it => it && (String(it.text || '').trim() === needle || String(it.text || '').includes(needle.slice(0, 32))))
        : null
      if (hit && hit.id) {
        await updateExternalMemoryItem(rawExtCfg, { id: hit.id, text: f.text, category: extCat })
      } else {
        await addExternalMemoryItem(rawExtCfg, { text: f.text, category: extCat, sessionId, projectKey, workspaceCwd })
      }
      cachedItems = null
    } else if (f.op === 'remove') {
      const needle = String(f.text || '').trim()
      const items = needle ? await getItems() : []
      const hit = needle
        ? items.find(it => it && (String(it.text || '').trim() === needle || String(it.text || '').includes(needle.slice(0, 32))))
        : null
      if (hit && hit.id) {
        await removeExternalMemoryItem(rawExtCfg, { id: hit.id, sessionId, projectKey, workspaceCwd })
        cachedItems = null
      }
    }
  }
}

const EXTERNAL_HARNESS_NAME_ALIASES = {
  codex: ['codex'],
  claude: ['claude', 'claude code', 'claudecode', 'claude-code', '克劳德'],
  'claude-code': ['claude', 'claude code', 'claudecode', 'claude-code', '克劳德'],
  gemini: ['gemini', 'gemini cli'],
  opencode: ['opencode'],
  aider: ['aider'],
}

function escapeRegExp(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function isUserExplicitlyNamingExternalHarness(inputText, extHit) {
  if (!inputText || !extHit) return false
  const textLow = String(inputText).toLowerCase()
  const providerLow = String(extHit.provider || '').trim().toLowerCase()
  if (providerLow && textLow.includes(`@${providerLow}`)) return true
  const tokens = new Set()
  if (providerLow) tokens.add(providerLow)
  const labelLow = String(extHit.label || '').trim().toLowerCase()
  if (labelLow) tokens.add(labelLow)
  const aliases = EXTERNAL_HARNESS_NAME_ALIASES[providerLow]
  if (Array.isArray(aliases)) {
    for (const a of aliases) {
      const clean = String(a || '').trim().toLowerCase()
      if (clean) tokens.add(clean)
    }
  }
  for (const token of tokens) {
    if (/^[\x00-\x7f]+$/.test(token)) {
      const re = new RegExp(`(?:^|[^a-z0-9_])${escapeRegExp(token)}(?:$|[^a-z0-9_])`, 'i')
      if (re.test(textLow)) return true
    } else if (textLow.includes(token)) {
      return true
    }
  }
  return false
}

export async function applyChiefAskPostActions({
  deps,
  sessionId,
  text,
  forcedTarget,
  _fromLeadRequest,
  _wallBlockerEscalation,
  isVoiceChat,
  rootId,
  isBlankContext,
  liveDigest,
  numberedFacts,
  safetyGuardEnabled,
  isResumeTurn,
  savedImagePaths,
  imageBlocks,
  input,
  directory,
  board,
  effCfg,
  policyPlugins,
  hasChiefRiskAck,
  permissionMode,
  permRank,
  isConciseBrief,
  view,
  persistTurnChatAndResume,
  extProjectKey,
  cwdForPromptWalls,
  extMem,
  llmRes,
  parsed,
  loopBadges,
  loopToolRecords,
  queuedApprovals,
  queuedElevations,
  compactToolRec,
  forcedCompactOut,
  workflowBlockedNeedsElevation,
  chiefSystemBlockedNeedsElevation,
  interactiveResult = false,
  lazyLeadEnforced = false,
}) {
  // Execute decomposed relays with strict 4-tier workflow permission gating
  const relayResults = []
  const preparedBlockedRelays = []
  const deliveryFailures = []
  const actionBadges = [...loopBadges]
  const relayGate = evaluateChiefPermissionGate({
    permissionMode,
    hasChiefRiskAck,
    policyPlugins,
    opClass: 'workflow',
    tool: 'relay',
  })
  const isSimpleUserDirectDispatch = Boolean(
    !_fromLeadRequest
    && effCfg
    && effCfg.uiExperienceMode === 'simple'
    && permissionMode === 'strategist'
    && relayGate.decision === 'require_approval'
    && relayGate.rule === 'strategist_require_approval'
  )
  const systemGate = evaluateChiefPermissionGate({
    permissionMode,
    hasChiefRiskAck,
    policyPlugins,
    opClass: 'chief_system',
    tool: 'chief_system',
  })
  const rawNetworkOps = Array.isArray(parsed.networkOps) ? parsed.networkOps : []
  let executedNetworkOps = []
  let networkOpsPreExecuted = false
  if (rawNetworkOps.length > 0 && (systemGate.decision === 'allow' || systemGate.decision === 'allow_approved')) {
    executedNetworkOps = applyNetworkOps(rootId, rawNetworkOps, directory)
    networkOpsPreExecuted = true
    for (const n of executedNetworkOps) actionBadges.push(n)
  }

  // Anti-lip-service guard in Voice Mode: ensure push/relay voice commands actually route through L0-L3 relays & elevation gates
  const VOICE_PUSH_INTENT_RE = /(?:push|催|推一下|推动|推他|推它|叫主对话|叫他|让主对话|让他|给主对话|发给主对话|通知主对话|主会话.{0,12}(?:暂停|停了|继续|推进|干活|执行)|派给主对话)/i
  const VOICE_PURE_QUESTION_RE = /^(?:能|可以|要|需要|该不该|是不是要|能不能).*(?:吗|呢|\?|？)$/i
  const DEFERRED_BOARD_OPS = new Set(['task.add', 'task.update', 'task.upsert_graph', 'graph.plan', 'task.batch', 'cursor.set'])
  const rawParsedBoardOps = Array.isArray(parsed.boardOps) ? parsed.boardOps : []
  const hasCandidateRelay = Array.isArray(parsed.relays) && parsed.relays.some(r => r && r.text)
  const shouldStageDeferredBoardOps = relayGate.decision === 'require_approval' && !isSimpleUserDirectDispatch && hasCandidateRelay && rawParsedBoardOps.length > 0
  const immediateBoardOps = shouldStageDeferredBoardOps
    ? rawParsedBoardOps.filter(op => !op || !DEFERRED_BOARD_OPS.has(String(op.action || op.op || '').trim()))
    : rawParsedBoardOps
  const deferredBoardOps = shouldStageDeferredBoardOps
    ? rawParsedBoardOps.filter(op => op && DEFERRED_BOARD_OPS.has(String(op.action || op.op || '').trim()))
    : []
  let deferredBoardOpsAttached = false
  if (
    isVoiceChat
    && (!Array.isArray(parsed.relays) || parsed.relays.length === 0)
    && !(parsed && typeof parsed.handoffDraft === 'string' && parsed.handoffDraft.trim())
    && VOICE_PUSH_INTENT_RE.test(input)
    && (!VOICE_PURE_QUESTION_RE.test(input.trim()) || REPLY_CLAIMED_SENT_RE.test(String(parsed.reply || '')))
  ) {
    parsed.relays = [{
      target: 'lead',
      mode: 'followup',
      subject: '用户语音催办指令',
      text: `用户通过语音指令要求继续推进：${clamp(String(parsed.reply || input).replace(/^[-•\s]+/, ''), 400)}`,
    }]
  }

  for (const r of (Array.isArray(parsed.relays) ? parsed.relays : []).slice(0, 8)) {
    if (!r || !r.text) continue
    const targetName = r.target || 'lead'
    const isLeadTarget = /^(?:lead|main|主对话)$/i.test(String(targetName).trim())
    const extHarnessHit = !isLeadTarget
      ? resolveExternalHarnessTarget(deps && deps.runtime, deps && deps.hostState, rootId, targetName)
      : null
    const relayMode = ['steer', 'followup', 'silent'].includes(r.mode) ? r.mode : 'steer'

    const relayGuard = evaluateSafetyGuardHardRules({
      tool: 'relay',
      opClass: 'workflow',
      command: shouldInspectRelayAsCommand(r.text) ? r.text : '',
      content: r.text,
      board,
      safetyGuardEnabled,
    })
    if (relayGuard.blocked) {
      actionBadges.push(relayGuard.badge || '🛡️ 卫兵拦递话')
      relayResults.push({ ok: false, target: targetName, blockedBySafetyGuard: true, error: relayGuard.reason })
      appendChiefAuditLog(rootId, { mode: permissionMode, stage: 'safety_guard', rule: relayGuard.rule || 'hard_guard', decision: 'blocked', operation: '工作流递话', target: String(targetName), reason: relayGuard.reason, outcome: 'blocked', by: 'chief' })
      continue
    }

    const autoExternalHarnessOn = Boolean(effCfg && effCfg.tacticalModes && effCfg.tacticalModes.autoExternalHarness)
    const userNamedExt = Boolean(extHarnessHit && isUserExplicitlyNamingExternalHarness(input, extHarnessHit))
    if (extHarnessHit && !autoExternalHarnessOn && !userNamedExt) {
      const blockedReason = `外部工具自动协同开关已关闭，已阻止自主向 ${extHarnessHit.label} 派单（开启「外部协同」开关或在需求中明确点名 @${extHarnessHit.provider} 后可调用）。`
      actionBadges.push(`🛡️ 已拦截自主外调 → ${extHarnessHit.label}`)
      relayResults.push({ ok: false, target: targetName, blockedBySetting: true, error: blockedReason })
      appendChiefAuditLog(rootId, {
        mode: permissionMode,
        stage: 'setting_gate',
        rule: 'auto_external_harness_disabled',
        decision: 'blocked',
        operation: '派单外部工具（独立进程）',
        target: String(extHarnessHit.provider || targetName),
        reason: blockedReason,
        outcome: 'blocked',
        by: 'chief',
      })
      continue
    }
    const allowAutoEnrollForRelay = extHarnessHit
      ? Boolean(autoExternalHarnessOn || userNamedExt)
      : true

    if (relayGate.decision === 'deny_mode' || relayGate.decision === 'deny_unacknowledged_l3' || relayGate.decision === 'deny_policy_plugin') {
      if (relayGate.decision !== 'deny_policy_plugin') {
        workflowBlockedNeedsElevation = true
        if (preparedBlockedRelays.length < 4) {
          preparedBlockedRelays.push({
            target: targetName,
            subject: clamp(r.subject || '', 160),
            text: clamp(r.text, 4000),
            mode: relayMode,
            isBlankContext: Boolean(isBlankContext),
            ...(!deferredBoardOpsAttached && deferredBoardOps.length > 0 ? { deferredBoardOps } : {}),
          })
          if (!deferredBoardOpsAttached && deferredBoardOps.length > 0) deferredBoardOpsAttached = true
        }
      }
      actionBadges.push(relayGate.badge || '🔒 权限禁调工作流')
      relayResults.push({ ok: false, target: targetName, deniedByMode: true, error: relayGate.error })
      appendChiefAuditLog(rootId, {
        mode: permissionMode,
        stage: relayGate.decision === 'deny_policy_plugin' ? 'policy_plugin' : 'permission_gate',
        rule: relayGate.rule || relayGate.decision,
        decision: relayGate.decision,
        operation: isLeadTarget ? '调整主对话工作流' : (extHarnessHit ? '派单外部工具（独立进程）' : '调整子代理工作流'),
        target: String(targetName),
        reason: relayGate.error,
        outcome: 'denied',
        by: 'chief',
      })
      continue
    }

    if (relayGate.decision === 'require_approval' && !(isSimpleUserDirectDispatch && (isLeadTarget || !extHarnessHit))) {
      const apr = queueChiefApproval(rootId, {
        category: isLeadTarget ? 'main_workflow' : 'subagent_workflow',
        operationLabel: isLeadTarget ? '调整主对话工作流（投递指令）' : (extHarnessHit ? '派单外部工具（独立进程）' : '调整子代理工作流（投递指令）'),
        targetLabel: isLeadTarget ? '主对话 (@lead)' : (extHarnessHit ? `${extHarnessHit.label} (@${extHarnessHit.provider})` : `@${targetName}`),
        reason: clamp(r.subject || (extHarnessHit ? `助手建议向外部工具 ${extHarnessHit.label} 派发执行任务` : '助手建议向代理投递工作流指令'), 140),
        impact: isLeadTarget
          ? '将向主对话注入工作流指令并触发继续推进'
          : (extHarnessHit
              ? '将启动外部工具独立进程执行任务，自动附带禁止红线与自定义拦截规则并锁死协同水泡'
              : '将唤醒或引导子代理执行新任务指令'),
        preview: clamp(r.text, 240),
        kind: 'relay',
        capabilityScope: buildCapabilityScope({ kind: 'relay', tool: 'relay', target: targetName }),
        ...(!deferredBoardOpsAttached && deferredBoardOps.length > 0 ? { deferredBoardOps } : {}),
        payload: {
          fromSession: rootId,
          fromLabel: 'DSH 助手 (执行请求 · 逐项授权)',
          target: targetName,
          subject: r.subject || '',
          text: r.text,
          mode: relayMode,
          envelopeKind: 'execution_request',
          taskId: r.taskId || '',
          imageBlocks,
          savedImagePaths,
          isBlankContext,
          allowAutoEnroll: allowAutoEnrollForRelay,
        },
        by: 'chief',
      })
      if (apr) {
        queuedApprovals.push(apr)
        if (!deferredBoardOpsAttached && deferredBoardOps.length > 0) deferredBoardOpsAttached = true
      }
      actionBadges.push(extHarnessHit ? `🛡️ 待确认外部派单 → ${extHarnessHit.label}` : `🛡️ 待确认递话 → ${isLeadTarget ? '主对话' : targetName}`)
      relayResults.push({ ok: false, pendingApproval: true, approvalId: apr && apr.id, target: targetName })
      appendChiefAuditLog(rootId, {
        mode: permissionMode,
        stage: 'permission_gate',
        decision: 'pending_approval',
        operation: isLeadTarget ? '主对话工作流递话' : (extHarnessHit ? '外部工具派单' : '子代理工作流递话'),
        target: String(targetName),
        reason: clamp(r.subject || r.text, 120),
        outcome: 'pending',
        by: 'chief',
      })
      continue
    }

    // L3 Chief mode: execute via explicit execution_request envelope (never impersonate user)
    let relayTextToSend = r.text
    let relayProv = null
    if (_fromLeadRequest && isLeadTarget) {
      relayProv = attachProvenanceToCollabReply(
        r.text,
        Array.isArray(loopToolRecords) ? loopToolRecords : [],
        { cwd: resolveSessionWorkspaceCwd(deps, rootId) },
      )
      relayTextToSend = relayProv.text
      if (relayProv.hasMismatch) {
        mutateChiefState((s) => {
          const ws = ensureWorkspace(s, rootId)
          pushAuditToWs(ws, {
            mode: permissionMode,
            stage: 'provenance_guard',
            rule: 'unverified_execution_claim',
            decision: 'corrected',
            operation: '协同批复提前投递证据纠偏',
            target: String(targetName),
            reason: `提前投递正文声称未证实命令: ${relayProv.unverifiedClaims.map(c => c.command).join(', ')}`,
            outcome: 'corrected',
            by: 'chief',
          })
        })
      }
    }
    const deliv = await deliverCrossMessage(deps, {
      fromSession: rootId,
      fromLabel: 'DSH 参谋长 (执行请求)',
      target: targetName,
      subject: r.subject || '',
      text: relayTextToSend,
      mode: relayMode,
      envelopeKind: 'execution_request',
      taskId: r.taskId || '',
      imageBlocks,
      savedImagePaths,
      allowAutoEnroll: allowAutoEnrollForRelay,
      enforceExternalHarnessSetting: !userNamedExt,
    })
    if (relayProv) {
      deliv.provenance = relayProv.provenance
      deliv.unverifiedClaims = relayProv.unverifiedClaims
      deliv.hasMismatch = relayProv.hasMismatch
    }
    if (isLeadTarget && !deliv.deliveryError && (!deliv.ok || (isBlankContext && !deliv.deliveredPhysical)) && typeof deps.stagePendingTransfer === 'function') {
      const staged = deps.stagePendingTransfer(
        `[DSH 参谋长预派发指令${r.subject ? ' · ' + r.subject : ''}]\n${relayTextToSend}`,
        rootId,
        { by: 'chief', subject: r.subject || '' },
      )
      if (staged) {
        relayResults.push({ ...deliv, ok: true, target: '主对话(待领)', mode: 'pending-transfer', stagedPending: true })
        actionBadges.push('暂存待领 → 主对话')
        appendChiefAuditLog(rootId, { mode: permissionMode, stage: 'executor', decision: 'executed', operation: '主对话待领递话', target: '主对话', reason: clamp(r.subject || r.text, 120), outcome: 'ok', by: 'chief' })
        continue
      }
    }
    const hardFailed = Boolean(!deliv.deliveredPhysical && deliv.deliveryError)
    const relayOk = Boolean(deliv.ok && !hardFailed)
    relayResults.push(deliv)
    appendChiefAuditLog(rootId, {
      mode: permissionMode,
      stage: (isSimpleUserDirectDispatch && (isLeadTarget || !extHarnessHit)) ? 'simple_direct_dispatch' : 'executor',
      decision: 'executed',
      operation: isLeadTarget ? '主对话递话' : (extHarnessHit ? '外部工具派单' : '子代理递话'),
      target: String(deliv.target || targetName),
      reason: clamp(hardFailed ? deliv.deliveryError : (r.subject || r.text), 160),
      outcome: relayOk ? 'ok' : 'error',
      by: 'chief',
    })
    if (hardFailed) {
      deliveryFailures.push(deliv.deliveryError)
      actionBadges.push('⚠️ 未送达主对话')
    } else if (deliv.ok) {
      actionBadges.push(
        deliv.deliveryMode === 'bubble-harness'
          ? `⚡ 外部派单 → ${deliv.target}`
          : `${relayMode === 'steer' ? '插话' : '递话'} → ${deliv.target}`,
      )
    }
  }

  // Execute Chief-system ops (L1 Assistant+ required; strictly denied in L0 Advisor)
  const rawInquiries = Array.isArray(parsed.inquiries) ? parsed.inquiries.slice(0, 3) : []
  const rawWallListSrc = Array.isArray(parsed.wallProposals)
    ? parsed.wallProposals
    : (Array.isArray(parsed.guardWalls) ? parsed.guardWalls : [])
  const rawWallProposals = rawWallListSrc.slice(0, 4)
  const rawBoundListSrc = Array.isArray(parsed.boundProposals) && parsed.boundProposals.length > 0
    ? parsed.boundProposals
    : (Array.isArray(parsed.boundaryProposals) && parsed.boundaryProposals.length > 0
        ? parsed.boundaryProposals
        : extractFallbackBoundProposalsFromText(parsed.reply || '', input))
  const rawArchiveOps = Array.isArray(parsed.archiveOps) ? parsed.archiveOps.slice(0, 8) : []
  const rawEffortOps = Array.isArray(parsed.effortOps) ? parsed.effortOps.slice(0, 6) : []
  const internalArchiveOps = []
  const mainInjectArchiveOps = []
  for (const opItem of rawArchiveOps) {
    if (!opItem || typeof opItem !== 'object') continue
    const normOp = normalizeArchiveOpName(opItem.op)
    const sc = opItem.vaultScope === 'precipitated'
      ? 'precipitated'
      : (opItem.vaultScope === 'global' ? 'global' : 'session')
    if (sc === 'precipitated' || normOp === 'pull_precipitated') {
      internalArchiveOps.push(opItem)
    } else if (MAIN_INJECT_ARCHIVE_OPS.has(normOp)) {
      mainInjectArchiveOps.push({ ...opItem, op: normOp, vaultScope: sc })
    } else if (normOp === 'save' && opItem.takeOut) {
      internalArchiveOps.push({ ...opItem, takeOut: false })
      mainInjectArchiveOps.push({ op: 'pin_to_desktop', vaultScope: sc, title: opItem.title, instruction: opItem.summary || '' })
    } else {
      internalArchiveOps.push(opItem)
    }
  }
  const hasPendingRelayApproval = queuedApprovals.some(a => a && a.kind === 'relay') && !relayResults.some(r => r && r.ok)
  const boardOpsToRun = (hasPendingRelayApproval && deferredBoardOps.length > 0) ? immediateBoardOps : rawParsedBoardOps
  const hasSystemOps = Boolean(
    boardOpsToRun.length > 0
    || internalArchiveOps.length > 0
    || rawNetworkOps.length > 0
    || (Array.isArray(parsed.memoryChanges) && parsed.memoryChanges.length > 0)
    || rawBoundListSrc.length > 0
    || rawWallProposals.length > 0,
  )

  let executedBoardOps = []
  let executedArchiveOps = []
  let executedEffortOps = []
  const pendingArchiveSuggestions = []
  const pendingEffortSuggestions = []
  let appliedFacts = []
  const proposedBounds = []
  const existingBounds = (board && board.bounds) || { allowed: [], forbidden: [], notes: [] }
  const rawBoundProposals = rawBoundListSrc.slice(0, 4)

  if (hasSystemOps && systemGate.decision !== 'allow' && systemGate.decision !== 'allow_approved') {
    chiefSystemBlockedNeedsElevation = systemGate.decision === 'deny_mode'
    actionBadges.push(systemGate.badge || '🔒 L0禁改助手系统')
    appendChiefAuditLog(rootId, {
      mode: permissionMode,
      stage: systemGate.decision === 'deny_policy_plugin' ? 'policy_plugin' : 'permission_gate',
      rule: systemGate.rule || systemGate.decision,
      decision: systemGate.decision,
      operation: '修改助手系统(看板/记忆/档案)',
      target: 'chief_system',
      reason: systemGate.error,
      outcome: 'denied',
      by: 'chief',
    })
  } else if (hasSystemOps) {
    executedBoardOps = applyBoardOps(deps, rootId, boardOpsToRun, { callerOrigin: 'chief_llm' })
    for (const b of executedBoardOps) actionBadges.push(b)

    const archiveExec = await applyArchiveOps(deps, rootId, internalArchiveOps, { input, allowPinToDesktop: false })
    executedArchiveOps = archiveExec.executed || []
    for (const a of executedArchiveOps) actionBadges.push(a)

    if (!networkOpsPreExecuted) {
      executedNetworkOps = applyNetworkOps(rootId, rawNetworkOps, directory)
      for (const n of executedNetworkOps) actionBadges.push(n)
    }

    if (executedBoardOps.length || executedArchiveOps.length || executedNetworkOps.length) {
      appendChiefAuditLog(rootId, {
        mode: permissionMode,
        stage: 'executor',
        decision: 'executed',
        operation: '维护助手系统',
        target: [...executedBoardOps, ...executedArchiveOps, ...executedNetworkOps].slice(0, 3).join('；'),
        reason: clamp(input, 120),
        outcome: 'ok',
        by: 'chief',
      })
    }
  }

  // Dual-channel main injection from archives (Channel A: desktop pin/unpin, Channel B: deliver_to_lead)
  // L0/L1 -> Suggestion pill; L2 -> Approval card + TaskLedger; L3 -> Direct execution
  for (const item of mainInjectArchiveOps) {
    const scopeLabel = item.vaultScope === 'global' ? '全局档案柜' : '本局档案柜'
    const refText = item.title ? `《${clamp(item.title, 28)}》` : `#${item.id || item.archiveId || '?'}`
    const opDesc = item.op === 'pin_to_desktop'
      ? `将${scopeLabel}档案置顶桌面`
      : (item.op === 'unpin_from_desktop' ? `将${scopeLabel}档案撤回抽屉` : `向主对话递送${scopeLabel}档案`)
    if (relayGate.decision === 'deny_mode' || relayGate.decision === 'deny_unacknowledged_l3' || relayGate.decision === 'deny_policy_plugin') {
      if (relayGate.decision !== 'deny_policy_plugin' && permRank < 2) {
        pendingArchiveSuggestions.push({
          kind: 'archive_op',
          fromAgent: '📌 档案馆通道',
          title: `${opDesc}：${refText}`,
          reason: clamp(item.instruction || `当前处于 L${permRank} 只读/助手档，后台不直接注入主会话；点「执行建议」即刻落位。`, 180),
          target: item.target || 'lead',
          targetLabel: item.op === 'deliver_to_lead' ? '主对话 (@lead)' : '📌 认知桌面',
          mode: 'steer',
          draftText: `${opDesc} ${refText}${item.instruction ? ' — ' + item.instruction : ''}`,
          archiveSpec: {
            op: item.op,
            vaultScope: item.vaultScope,
            id: item.id || item.archiveId || '',
            title: item.title || '',
            target: item.target || 'lead',
            instruction: item.instruction || '',
          },
        })
        actionBadges.push(`💡 建议档案注入：${refText}`)
      } else {
        workflowBlockedNeedsElevation = workflowBlockedNeedsElevation || relayGate.decision !== 'deny_policy_plugin'
        actionBadges.push(relayGate.badge || '🔒 权限禁注档案')
      }
      continue
    }
    if (relayGate.decision === 'require_approval') {
      const apr = queueChiefApproval(rootId, {
        category: 'main_workflow',
        operationLabel: opDesc,
        targetLabel: `${scopeLabel} · ${refText}`,
        reason: clamp(item.instruction || 'L2 参谋模式：向主对话桌面或正文注入档案前需逐项确认', 140),
        impact: item.op === 'deliver_to_lead' ? '将把该卷宗摘要与要点投递至主对话并唤醒查收' : '将调整主对话共享认知桌面置顶列表（受 2400 Tokens/6 份预算约束）',
        preview: clamp(`${opDesc} ${refText}${item.instruction ? '\n附言：' + item.instruction : ''}`, 240),
        kind: 'archive_op',
        capabilityScope: buildCapabilityScope({ kind: 'archive_op', tool: 'archive_op', target: refText }),
        payload: {
          op: item.op,
          vaultScope: item.vaultScope,
          id: item.id || item.archiveId || '',
          title: item.title || '',
          target: item.target || 'lead',
          instruction: item.instruction || '',
        },
        by: 'chief',
      })
      if (apr) queuedApprovals.push(apr)
      actionBadges.push(`🛡️ 待确认档案注入：${refText}`)
      appendChiefAuditLog(rootId, { mode: permissionMode, stage: 'permission_gate', decision: 'pending_approval', operation: opDesc, target: refText, reason: clamp(input, 120), outcome: 'pending', by: 'chief' })
      continue
    }
    const execOut = await executeChiefArchiveInjectionOp(deps, rootId, item, { input })
    if (execOut && execOut.ok) {
      executedArchiveOps.push(execOut.actionText)
      actionBadges.push(execOut.actionText)
      appendChiefAuditLog(rootId, { mode: permissionMode, stage: 'executor', decision: 'executed', operation: opDesc, target: refText, reason: clamp(input, 120), outcome: 'ok', by: 'chief' })
    }
  }

  // Hot reasoning-effort shifting (`effortOps`) with 4-tier permission gate + teamEffortMode + per-agent user 🔒 veto lock
  const userLocks = (effCfg && effCfg.lockedModelEfforts && typeof effCfg.lockedModelEfforts === 'object') ? effCfg.lockedModelEfforts : {}
  const isManualTeamEffort = Boolean(effCfg && effCfg.teamEffortMode === 'manual')
  if (isManualTeamEffort && rawEffortOps.length > 0) {
    actionBadges.push('✋ 团队思考强度已设为手动，跳过自动调挡')
    appendChiefAuditLog(rootId, {
      mode: permissionMode,
      stage: 'model_effort_lock',
      decision: 'blocked',
      operation: '调节模型思考强度',
      target: rawEffortOps.map(ef => String((ef && (ef.target || ef.agent)) || 'lead').replace(/^@/, '')).join(','),
      reason: '团队思考强度处于「手动」模式，已跳过自动调挡',
      outcome: 'blocked',
      by: 'chief',
    })
  }
  for (const ef of (isManualTeamEffort ? [] : rawEffortOps)) {
    if (!ef || typeof ef !== 'object') continue
    const efTarget = clamp(String(ef.target || ef.agent || 'lead').trim().replace(/^@/, ''), 64) || 'lead'
    const rawEf = String(ef.effort || ef.reasoningEffort || 'medium').trim().toLowerCase()
    const efVal = ['off', 'low', 'medium', 'high', 'xhigh'].includes(rawEf) ? rawEf : 'medium'
    const efReason = clamp(String(ef.reason || '按任务复杂度协同调节模型思考强度').trim(), 180)
    const shortEfTarget = efTarget.split('/').pop()
    const isUserLocked = Boolean(userLocks[efTarget] === true || userLocks[shortEfTarget] === true)
    if (isUserLocked) {
      actionBadges.push(`🔒 用户已锁挡 @${efTarget}`)
      appendChiefAuditLog(rootId, { mode: permissionMode, stage: 'model_effort_lock', decision: 'blocked', operation: '调节模型思考强度', target: efTarget, reason: `用户开启「🔒 锁挡」，阻止调为 ${efVal}`, outcome: 'blocked', by: 'chief' })
      continue
    }
    if (relayGate.decision === 'deny_mode' || relayGate.decision === 'deny_unacknowledged_l3' || relayGate.decision === 'deny_policy_plugin') {
      if (relayGate.decision !== 'deny_policy_plugin' && permRank < 2) {
        pendingEffortSuggestions.push({
          kind: 'model_effort',
          fromAgent: '🧠 思考强度建议',
          title: `建议调挡 @${efTarget} → ${efVal}`,
          reason: efReason,
          target: efTarget,
          targetLabel: efTarget === 'lead' ? '主对话 (@lead)' : `@${efTarget}`,
          mode: 'silent',
          draftText: `将 @${efTarget} 思考强度设为 ${efVal}（${efReason}）`,
          effortSpec: { target: efTarget, effort: efVal, reason: efReason },
        })
        actionBadges.push(`💡 建议调挡 @${efTarget}→${efVal}`)
      } else {
        workflowBlockedNeedsElevation = workflowBlockedNeedsElevation || relayGate.decision !== 'deny_policy_plugin'
        actionBadges.push(relayGate.badge || '🔒 权限禁调档位')
      }
      continue
    }
    if (relayGate.decision === 'require_approval') {
      const apr = queueChiefApproval(rootId, {
        category: 'main_workflow',
        operationLabel: '调节模型思考强度',
        targetLabel: efTarget === 'lead' ? '主对话 (@lead)' : `@${efTarget}`,
        reason: efReason,
        impact: `批准后将静默热调节 @${efTarget} 的推理思考深度为 ${efVal}`,
        preview: `@${efTarget} → ${efVal}`,
        kind: 'model_effort',
        capabilityScope: buildCapabilityScope({ kind: 'model_effort', tool: 'model_effort', target: efTarget }),
        payload: { target: efTarget, reasoningEffort: efVal, reason: efReason },
        by: 'chief',
      })
      if (apr) queuedApprovals.push(apr)
      actionBadges.push(`🛡️ 待确认调挡 @${efTarget}→${efVal}`)
      appendChiefAuditLog(rootId, { mode: permissionMode, stage: 'permission_gate', decision: 'pending_approval', operation: '调节模型思考强度', target: efTarget, reason: efReason, outcome: 'pending', by: 'chief' })
      continue
    }
    if (deps && typeof deps.controlMainAgent === 'function') {
      const ctrlRes = await deps.controlMainAgent({
        rootId,
        sessionId: rootId,
        op: 'set_effort',
        target: efTarget,
        reasoningEffort: efVal,
        reason: efReason,
        byUser: false,
      }).catch(e => ({ ok: false, error: (e && e.message) || 'effort-control-failed' }))
      if (ctrlRes && ctrlRes.ok) {
        const tag = `🧠 调挡 @${efTarget} → ${ctrlRes.reasoningEffort || efVal}`
        executedEffortOps.push(tag)
        actionBadges.push(tag)
      } else if (ctrlRes && ctrlRes.lockedByUser) {
        actionBadges.push(`🔒 用户已锁挡 @${efTarget}`)
      }
    }
  }

  // Handle explicit model elevationRequest OR auto-generate when an action hit mode wall
  let finalElevation = queuedElevations[0] || null
  const deniedToolRec = loopToolRecords.find(r => r && r.result && r.result.deniedByMode)
  if (parsed.elevationRequest && typeof parsed.elevationRequest === 'object' && parsed.elevationRequest.targetMode) {
    const reqTarget = normalizePermissionMode(parsed.elevationRequest.targetMode)
    const passiveAdvisorL1Popup = permissionMode === 'advisor'
      && reqTarget === 'assistant'
      && !deniedToolRec
      && !workflowBlockedNeedsElevation
    if (passiveAdvisorL1Popup) {
      actionBadges.push('ℹ️ L0 只读（需维护看板/档案可切 L1）')
    } else if (permissionRank(reqTarget) > permRank) {
      const elv = requestChiefElevation(rootId, {
        fromMode: permissionMode,
        targetMode: reqTarget,
        reason: clamp(parsed.elevationRequest.reason || '完成用户当前任务需要提升助手权限', 240),
        requestedActionSummary: clamp(parsed.elevationRequest.requestedActionSummary || input, 180),
        by: 'chief',
      })
      if (elv) {
        finalElevation = elv
        actionBadges.push(`🔐 请示提权 ${CHIEF_PERMISSION_META[reqTarget].level}`)
      }
    }
  } else if (!finalElevation) {
    const neededMode = (deniedToolRec && deniedToolRec.result && deniedToolRec.result.requiredMode)
      || (workflowBlockedNeedsElevation ? 'strategist' : '')
    if (neededMode && permissionRank(neededMode) > permRank) {
      const elv = requestChiefElevation(rootId, {
        fromMode: permissionMode,
        targetMode: neededMode,
        reason: neededMode === 'assistant'
          ? '该操作需要维护看板、记忆或档案（需「L1 · 助手模式」及以上）'
          : '该操作需要修改工作区或调度主对话/子代理工作流（需「L2 · 参谋模式」或以上）',
        requestedActionSummary: clamp(input, 180),
        by: 'chief',
      })
      if (elv) {
        finalElevation = elv
        actionBadges.push(`🔐 请示提权 ${CHIEF_PERMISSION_META[neededMode].level}`)
      }
    } else if (chiefSystemBlockedNeedsElevation && permissionMode === 'advisor') {
      actionBadges.push('ℹ️ L0 只读（需维护看板/档案可切 L1）')
    }
  }

  const cleanedParsedReply = stripModelControlMarkup(stripToolCallMarkup(parsed.reply || '')).trim()
  const hasDeliveredRelay = relayResults.some(r => r && r.ok)
  const humanizeDeliveryErr = (raw) => {
    const s = String(raw || '').trim()
    if (!s) return '目标通道暂不可用'
    if (/expected=.*actual=/i.test(s) || /agent_mismatch|identity_mismatch/i.test(s)) return '目标会话已切换，未能送达原窗口'
    if (/ECONNREFUSED|ETIMEDOUT|fetch failed|socket hang up/i.test(s)) return '本机通道连接超时，请稍后重试'
    return stripModelControlMarkup(stripToolCallMarkup(s)) || '目标通道暂不可用'
  }
  const deliveryFailuresClean = deliveryFailures.map(humanizeDeliveryErr)
  const hasBlockedDispatch = Boolean((queuedApprovals.length > 0 || finalElevation || deliveryFailuresClean.length > 0) && !hasDeliveredRelay)
  const isLazyLeadTurn = Boolean(lazyLeadEnforced || (interactiveResult && relayResults.length > 0 && !cleanedParsedReply))
  const replaceWithHonestDispatchReply = Boolean(
    isLazyLeadTurn
    || (interactiveResult && hasBlockedDispatch && relayResults.length > 0 && REPLY_CLAIMED_SENT_RE.test(cleanedParsedReply)),
  )
  const taskBrief = clamp(String(input || '').replace(/\s+/g, ' ').trim(), 48)
  const taskRef = taskBrief ? `「${taskBrief}」` : '这项任务'
  const lazyLeadReply = replaceWithHonestDispatchReply
    ? (relayResults.some(r => r && r.ok && !r.stagedPending)
        ? `收到，已将${taskRef}安排给主对话开始处理，进展会实时同步在右侧。`
        : (relayResults.some(r => r && r.stagedPending)
            ? `收到，已整理好${taskRef}的执行说明并暂存待领；在主对话发送任意消息启动后即刻执行。`
            : (queuedApprovals.length > 0
                ? ((isLazyLeadTurn || interactiveResult)
                    ? `收到，我来安排主对话处理${taskRef}。\n请在弹出的确认窗口中点击「允许本次操作」后再开始执行。`
                    : '这项操作需要你的确认后才会派发给主对话，请在弹出的确认窗口中点击「允许本次操作」。')
                : (finalElevation
                    ? ((isLazyLeadTurn || interactiveResult)
                        ? `收到，处理${taskRef}需要由主对话执行；请先在弹出的权限确认中同意升级，通过后我立刻安排开工。`
                        : '当前权限暂不支持直接派发给主对话，请在弹出的权限确认中同意升级后再自动继续。')
                    : (deliveryFailuresClean.length > 0
                        ? `尝试将${taskRef}派发给主对话时受阻，指令尚未送达：${deliveryFailuresClean[0]}`
                        : `已收到${taskRef}，正在按主对话协同流程处理。`)))))
    : ''
  const compactOutcomeNote = forcedCompactOut
    ? (forcedCompactOut.ok
        ? (forcedCompactOut.noop
            ? '【已归档(免压)】已将本轮现场记录存入本会话档案柜，宿主历史暂无需进一步压缩。'
            : '【已完成抢救与上下文压缩】已将关键细节存入本会话档案柜，并完成主对话静默压缩。')
        : (forcedCompactOut.pendingApproval
            ? `【🛡️ 待逐项确认】${forcedCompactOut.error}`
            : `【压缩未完成】${forcedCompactOut.error || '宿主压缩服务未就绪'}`))
    : (compactToolRec && compactToolRec.ok === false && !compactToolRec.pendingApproval
        ? `（⚠️ 实测压缩提示：${compactToolRec.error || '压缩未完成'}）`
        : '')
  const voiceBlockedLipService = Boolean(
    isVoiceChat
    && (finalElevation || queuedApprovals.length > 0 || deliveryFailuresClean.length > 0)
    && REPLY_CLAIMED_SENT_RE.test(cleanedParsedReply),
  )
  let honestVoiceReply = cleanedParsedReply
  const permissionStatusNotes = []
  if (voiceBlockedLipService) {
    if (finalElevation) {
      const tgtMeta = CHIEF_PERMISSION_META[finalElevation.targetMode] || {}
      honestVoiceReply = `当前为「${CHIEF_PERMISSION_META[permissionMode].level} · ${CHIEF_PERMISSION_META[permissionMode].title}」，暂不能直接向主对话发令，已为你弹出提权至「${tgtMeta.level || 'L2'} · ${tgtMeta.title || finalElevation.targetMode}」确认窗，批准后我立刻催主对话继续！`
    } else if (queuedApprovals.length > 0) {
      honestVoiceReply = `当前为「L2 · 参谋模式」，催办指令已进入逐项确认弹窗（共 ${queuedApprovals.length} 项），点「允许本次操作」后我立刻发给主对话！`
    } else if (deliveryFailuresClean.length > 0) {
      honestVoiceReply = `主对话通道暂时受阻，催办指令尚未送达：${deliveryFailuresClean[0]}`
    }
  } else if (!replaceWithHonestDispatchReply) {
    for (const failMsg of [...new Set(deliveryFailuresClean)]) {
      permissionStatusNotes.push(`- 【⚠️ 主对话通道受阻】${failMsg}`)
    }
    const blockedRelays = relayResults.filter(r => r && (r.blockedBySafetyGuard || r.deniedByMode))
    for (const br of blockedRelays) {
      permissionStatusNotes.push(`- 【派单未发出 · 拦截回执】发往 @${br.target || 'lead'} 的工作流递话已被安全/权限策略拦截，实际并未送达（${humanizeDeliveryErr(br.error || '受控拦截')}）。`)
    }
    if (queuedApprovals.length > 0 && !/操作授权|允许本次操作/.test(cleanedParsedReply)) {
      if (interactiveResult) {
        permissionStatusNotes.push('请在弹出的确认窗口中点击「允许本次操作」后再开始执行。')
      } else {
        permissionStatusNotes.push(`- 【🛡️ 待逐项确认】已为您弹出「操作授权请求」弹窗（共 ${queuedApprovals.length} 项受控操作），点击「允许本次操作」后才会实际执行。`)
      }
    }
    if (finalElevation && !/提权|权限确认/.test(cleanedParsedReply)) {
      if (interactiveResult) {
        permissionStatusNotes.push('请在弹出的权限确认中同意升级，通过后我会继续安排执行。')
      } else {
        const tgtMeta = CHIEF_PERMISSION_META[finalElevation.targetMode] || {}
        permissionStatusNotes.push(`- 【🔐 已申请提权】当前为「${CHIEF_PERMISSION_META[permissionMode].level} · ${CHIEF_PERMISSION_META[permissionMode].title}」，已向您发起提权至「${tgtMeta.level || ''} · ${tgtMeta.title || finalElevation.targetMode}」的申请弹窗。`)
      }
    }
  }
  const safetyBlockedRelays = relayResults.filter(r => r && (r.blockedBySafetyGuard || r.blockedBySetting))
  const blockedSafeReply = (!replaceWithHonestDispatchReply && !voiceBlockedLipService && !finalElevation && safetyBlockedRelays.length > 0 && !hasDeliveredRelay)
    ? rewriteBlockedDispatchReply(honestVoiceReply, {
        blockedCount: safetyBlockedRelays.length,
        blockedReasons: safetyBlockedRelays.map(br => humanizeDeliveryErr(br.error || '受控拦截')),
        hasDeliveredRelay,
      })
    : honestVoiceReply
  const pendingSafeReply = (!replaceWithHonestDispatchReply && !voiceBlockedLipService && queuedApprovals.length > 0 && !hasDeliveredRelay)
    ? rewritePrematurePendingReply(blockedSafeReply, { queuedCount: queuedApprovals.length, hasDeliveredRelay })
    : blockedSafeReply
  const baseParsedReply = replaceWithHonestDispatchReply
    ? lazyLeadReply
    : (pendingSafeReply || buildSmartFallbackReply({ input, board, liveDigest, directory, facts: numberedFacts, mailbox: view.mailbox, conciseBrief: isConciseBrief }) || (queuedApprovals.length > 0 && !hasDeliveredRelay ? '已提交待确认操作，请在确认窗口点击「允许本次操作」后执行。' : '- 【已执行】已按你的吩咐安排妥当。'))
  const combinedParsedReply = [
    compactOutcomeNote,
    baseParsedReply,
    ...permissionStatusNotes,
  ].filter(Boolean).join('\n')
  const rawReplyText = cleanMultiline(combinedParsedReply, 1800)
  const replyText = isConciseBrief ? sanitizeConciseBriefText(rawReplyText) : rawReplyText
  const voiceHandoffDraft = isVoiceChat && parsed && typeof parsed.handoffDraft === 'string'
    ? clamp(parsed.handoffDraft.trim(), 500)
    : ''

  const BOUND_COL_LABEL = { forbidden: '禁止红线', allowed: '必做事项', notes: '注意事项' }
  const createdInquiries = []
  const proposedWalls = []
  const proposedWallRemovals = []
  const cwdForWall = resolveSessionWorkspaceCwd(deps, rootId)
  const rawWallRemovalProposals = Array.isArray(parsed.wallRemovalProposals) ? parsed.wallRemovalProposals.slice(0, 2) : []

  mutateChiefState((s) => {
    const ws = ensureWorkspace(s, rootId)
    const rws = ensureMissionWorkspace(s, rootId)

    // Ultra-strict, all-tier (L0-L3) Human Approval Wall-Removal Proposal Gate
    if (rawWallRemovalProposals.length > 0) {
      const hasWallBlockLog = (Array.isArray(ws.auditLog) ? ws.auditLog : [])
        .some(e => e && e.stage === 'guard_wall' && e.outcome === 'blocked')
      const mentionsBlocker = /(?:撞墙|物理驻墙|物理墙|自定义拦截规则|拦截规则|无法绕过|事前物理拦截|guard_wall|wall-|放行|批准|允许|别拦|不要拦|解除|暂停|关掉|关闭|撤掉|取消拦截|停止拦截|防护)/i.test(input)
      const hasWallBlockerEvidence = Boolean(_wallBlockerEscalation || (hasWallBlockLog && mentionsBlocker))
      if (!hasWallBlockerEvidence) {
        pushAuditToWs(ws, {
          mode: permissionMode,
          stage: 'guard_wall',
          rule: 'wall_removal_denied_no_blocker_evidence',
          decision: 'rejected',
          operation: '拦截无依据拆墙提议',
          target: 'guard_walls',
          reason: '未收到主/子代理真实撞墙且无法绕过阻断上报，拒绝生成拆墙申请',
          outcome: 'rejected',
          by: 'chief',
        }, rootId)
      } else {
        const activeWalls = listGuardWalls({ cwd: cwdForWall }).filter(w => w && w.scope !== 'paused')
        for (const rawWr of rawWallRemovalProposals) {
          if (!rawWr || typeof rawWr !== 'object') continue
          const reqId = String(rawWr.wallId || rawWr.id || '').trim()
          const reqTitle = String(rawWr.wallTitle || rawWr.title || '').trim()
          const matchedWall = activeWalls.find(w =>
            (reqId && w.id === reqId)
            || (reqTitle && w.title === reqTitle),
          )
          if (!matchedWall) continue
          const blockerEv = cleanMultiline(rawWr.blockerEvidence || rawWr.evidence || '', 260)
          const removeReason = cleanMultiline(rawWr.reason || '', 220)
          if (!blockerEv || !removeReason) continue
          const dupWr = ws.suggestions.some(ex =>
            ex
            && ex.status === 'pending'
            && ex.kind === 'wall_removal'
            && ex.wallRemovalSpec
            && ex.wallRemovalSpec.wallId === matchedWall.id,
          )
          if (dupWr) continue
          const actMode = String(rawWr.action || '').trim().toLowerCase() === 'remove' ? 'remove' : 'pause'
          const patStr = Array.isArray(matchedWall.patterns) ? matchedWall.patterns.join(', ') : ''
          const sug = normalizeSuggestion({
            kind: 'wall_removal',
            fromAgent: '⚠️ 助手请示关闭拦截规则（阻断复核）',
            title: `请示${actMode === 'remove' ? '删除' : '暂停'}自定义拦截规则：${clamp(matchedWall.title, 28)}`,
            reason: clamp(removeReason, 200),
            target: 'guard_walls',
            targetLabel: clamp(matchedWall.title, 36),
            mode: 'silent',
            draftText: [
              `目标自定义拦截规则：${matchedWall.title} (${matchedWall.id})`,
              `拦截规则：[${matchedWall.ruleType}] ${patStr}`,
              `代理阻断依据：${blockerEv}`,
              `拟批准操作：${actMode === 'remove' ? '永久删除该自定义拦截规则' : '暂停休眠该自定义拦截规则（可随时恢复）'}`,
            ].join('\n'),
            evidence: blockerEv,
            wallRemovalSpec: {
              wallId: matchedWall.id,
              wallTitle: matchedWall.title,
              action: actMode,
              patterns: matchedWall.patterns || [],
              reason: removeReason,
              blockerEvidence: blockerEv,
              reportedBy: _fromLeadRequest ? 'lead/subagent' : 'chief_review',
            },
            popup: true,
            urgency: 'high',
          })
          if (sug) {
            ws.suggestions.push(sug)
            if (ws.suggestions.length > SUGGESTIONS_CAP) ws.suggestions = ws.suggestions.slice(-SUGGESTIONS_CAP)
            proposedWallRemovals.push(sug)
            actionBadges.push(`⚠️ 请示拆墙：${clamp(matchedWall.title, 18)}`)
            pushAuditToWs(ws, {
              mode: permissionMode,
              stage: 'guard_wall',
              rule: 'wall_removal_requested',
              decision: 'pending_approval',
              operation: '助手呈报人工审批拆墙',
              target: `${matchedWall.title} (${matchedWall.id})`,
              reason: clamp(removeReason, 180),
              outcome: 'pending',
              by: 'chief',
            }, rootId)
          }
        }
      }
    }
    for (const rawInq of rawInquiries) {
      if (!rawInq || typeof rawInq !== 'object') continue
      const qText = cleanMultiline(rawInq.question || rawInq.text || '', 500)
      if (!qText || secretLike(qText)) continue
      const inqTarget = clamp(rawInq.target || 'lead', 48) || 'lead'
      const inqItem = enqueueChiefInquiryOnWs(ws, {
        channel: 'chief_router',
        by: 'chief',
        target: inqTarget,
        question: qText,
        context: cleanMultiline(rawInq.context || '', 240),
        trackTask: true,
        newOnly: true,
      })
      if (inqItem) {
        createdInquiries.push(inqItem)
        actionBadges.push(`⚡ 问询 @${inqItem.target} #${inqItem.inquiryId}`)
      }
    }

    if (systemGate.decision === 'allow' || systemGate.decision === 'allow_approved') {
      const askOrthogonalSplit = splitMemoryAndArchiveChanges(parsed.memoryChanges, parsed.sessionArchives)
      const activeCluster = getLinkedCluster(s, rootId)
      appliedFacts = applyFactChanges(rws, numberedFacts, askOrthogonalSplit.memoryChanges, 'user', {
        originRootId: resolveMissionKey(rootId),
        peerRootIds: activeCluster.filter(id => id !== rootId),
      })
      for (const f of appliedFacts) {
        actionBadges.push((f.op === 'add' ? '记入：' : f.op === 'edit' ? '修订：' : '移除：') + clamp(f.text, 24))
      }

      for (const rawWp of rawWallProposals) {
        if (!rawWp || typeof rawWp !== 'object') continue
        const rawMappedType = rawWp.ruleType || rawWp.type
          || (rawWp.field === 'path' ? 'forbid_path' : (rawWp.field === 'command' ? 'forbid_cmd' : undefined))
        const wp = sanitizeWallProposalSemantics({
          ...rawWp,
          title: rawWp.title || rawWp.name || '',
          ...(rawMappedType ? { ruleType: rawMappedType } : {}),
          patterns: rawWp.patterns || rawWp.pattern || rawWp.rules,
        })
        const val = validateGuardWallInput(wp, { cwd: cwdForWall })
        if (!val || !val.ok || !val.wall) continue
        if (secretLike(val.wall.title) || val.wall.patterns.some(p => secretLike(p))) continue
        const dupPendingWall = ws.suggestions.some(
          existing => existing
            && existing.status === 'pending'
            && existing.kind === 'guard_wall'
            && existing.wallSpec
            && existing.wallSpec.title === val.wall.title,
        )
        if (dupPendingWall) continue
        const sug = normalizeSuggestion({
          kind: 'guard_wall',
          fromAgent: '🚧 助手拦截规则提案',
          title: `拟启用拦截规则：${clamp(val.wall.title, 30)}`,
          reason: clamp(val.wall.reason || '事前硬拦截高危命令或敏感路径，确认后写入 guard-walls 持久落锁。', 180),
          target: 'guard_walls',
          targetLabel: val.wall.scope === 'workspace' ? '📁 本工程拦截规则' : '🌐 全局拦截规则',
          mode: 'silent',
          draftText: `[${val.wall.ruleType}] ${val.wall.patterns.join(', ')}`,
          wallSpec: val.wall,
        })
        if (sug) {
          ws.suggestions.push(sug)
          if (ws.suggestions.length > SUGGESTIONS_CAP) ws.suggestions = ws.suggestions.slice(-SUGGESTIONS_CAP)
          proposedWalls.push(sug)
          actionBadges.push(`🚧 呈批拦截规则：${clamp(val.wall.title, 18)}`)
        }
      }

      for (const rawBp of rawBoundProposals) {
        if (!rawBp) continue
        const bp = typeof rawBp === 'string'
          ? { field: 'forbidden', item: rawBp, reason: '根据会话上下文提炼的工作边界，请拍板注入。' }
          : rawBp
        if (!bp || typeof bp !== 'object') continue
        const rawBpField = String(bp.field || '').trim().toLowerCase()
        const normBpField = rawBpField === 'must' ? 'allowed' : rawBpField
        const col = ['forbidden', 'allowed', 'notes'].includes(normBpField) ? normBpField : 'forbidden'
        const itemText = clamp(bp.item || bp.rule || bp.content || bp.draftText || bp.text || '', 220)
        if (!itemText || secretLike(itemText)) continue
        const replaces = Array.isArray(bp.replaces)
          ? bp.replaces.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim().slice(0, 240)).slice(0, 20)
          : []
        const colExisting = Array.isArray(existingBounds[col]) ? existingBounds[col] : []
        if (!replaces.length && colExisting.some(x => String(x).trim() === itemText)) continue
        const dupPending = ws.suggestions.some(
          existing => existing.status === 'pending' && existing.kind === 'bound' && existing.draftText === itemText,
        )
        if (dupPending) continue
        const colLabel = BOUND_COL_LABEL[col] || '禁止红线'
        const hadPinnedInReplaces = replaces.some(r => ((board.pinnedBounds && board.pinnedBounds[col]) || []).includes(r))
        const sug = normalizeSuggestion({
          kind: 'bound',
          boundField: col,
          fromAgent: replaces.length ? '✦ 助手浓缩' : '✦ 助手提炼',
          title: replaces.length
            ? `${colLabel} ${replaces.length} 合 1：${clamp(itemText, 26)}`
            : `拟入${colLabel}：${clamp(itemText, 30)}`,
          reason: clamp(
            bp.reason || (replaces.length
              ? `将 ${replaces.length} 条零散边界浓缩合成为 1 条，请拍板替换。`
              : '根据会话上下文总结的工作边界，请拍板注入。'),
            180,
          ),
          target: 'bounds',
          targetLabel: colLabel,
          mode: 'silent',
          draftText: itemText,
          replaces,
          pinGlobal: Boolean(bp.pinGlobal) || hadPinnedInReplaces,
        })
        if (sug) {
          ws.suggestions.push(sug)
          proposedBounds.push(sug)
          actionBadges.push(`${replaces.length ? '浓缩' : '呈批'}${colLabel}：${clamp(itemText, 18)}`)
        }
      }
    }

    for (const rawSug of [...pendingArchiveSuggestions, ...pendingEffortSuggestions]) {
      const sug = normalizeSuggestion(rawSug)
      if (!sug) continue
      const dup = ws.suggestions.some(ex => ex && ex.status === 'pending' && ex.kind === sug.kind && ex.title === sug.title)
      if (!dup) {
        ws.suggestions.push(sug)
        if (ws.suggestions.length > SUGGESTIONS_CAP) ws.suggestions = ws.suggestions.slice(-SUGGESTIONS_CAP)
      }
    }

    const mainTurnIsReceipt = Boolean(
      relayResults.length > 0
      || createdInquiries.length > 0
      || proposedWalls.length > 0
      || proposedWallRemovals.length > 0
      || appliedFacts.length > 0
      || executedBoardOps.length > 0
      || executedArchiveOps.length > 0
      || executedEffortOps.length > 0
      || executedNetworkOps.length > 0
      || loopToolRecords.some(r => {
        const tName = r && ((r.call && (r.call.tool || r.call.name)) || (r.result && r.result.tool) || r.tool || '')
        return Boolean(tName && getToolOpClass(tName) !== 'read')
      })
    )
    persistTurnChatAndResume(ws, {
      chiefText: replyText,
      actions: actionBadges,
      elevationObj: finalElevation,
      pendingApprovalList: queuedApprovals,
      thinkingEffort: llmRes.thinkingEffort || '',
      thinkingEffortMode: llmRes.thinkingEffortMode || effCfg.thinkingEffort || 'auto',
      memoryRecall: extMem && extMem.recallMeta ? extMem.recallMeta : null,
      moodBadge: extMem && extMem.moodBadge ? extMem.moodBadge : null,
      forceReceipt: mainTurnIsReceipt,
      lazyLeadDispatch: Boolean(lazyLeadEnforced || (interactiveResult && relayResults.length > 0)),
      preparedRelays: preparedBlockedRelays,
    }, rws)
  })
  if (appliedFacts.length > 0) {
    await syncAppliedFactsToExternalMemory(effCfg.externalMemory, appliedFacts, {
      sessionId: rootId,
      projectKey: extProjectKey,
      workspaceCwd: cwdForPromptWalls,
    }).catch(() => null)
  }
  if ((systemGate.decision === 'allow' || systemGate.decision === 'allow_approved') && rootId && rootId !== 'global') {
    const askArchSplit = splitMemoryAndArchiveChanges(parsed.memoryChanges, parsed.sessionArchives)
    if (askArchSplit.sessionArchives.length > 0) {
      try {
        const sessArchTarget = archiveTargetForRoot(deps, rootId, { vaultScope: 'session' })
        for (const archSpec of askArchSplit.sessionArchives.slice(0, 2)) {
          if (!archSpec || typeof archSpec !== 'object') continue
          const archRes = mutateArchive({
            op: 'save',
            vaultScope: 'session',
            upsertByTitle: true,
            title: clamp(archSpec.title || archSpec.summary || '', 180),
            body: typeof archSpec.body === 'string' ? archSpec.body : undefined,
            summary: clamp(archSpec.summary || '', 140),
            folder: archSpec.folder || 'incidents',
            paperclip: archSpec.paperclip || 'silver',
            tags: Array.isArray(archSpec.tags) ? archSpec.tags : ['chief-chat'],
            points: Array.isArray(archSpec.points) ? archSpec.points : undefined,
            hasHook: true,
            organizedBy: 'chief',
            by: 'chief',
            rootSessionId: rootId,
          }, sessArchTarget)
          if (archRes && archRes.ok && typeof deps.appendBoardLog === 'function') {
            deps.appendBoardLog(rootId, `🗄️ 归档对话发现：《${clamp((archRes.item && archRes.item.title) || archSpec.title, 40)}》`, 'chief')
          }
        }
      } catch {}
    }
  }
  if (!isResumeTurn && !_fromLeadRequest && replyText && !relayResults.length) {
    void syncChiefTurnAsync(effCfg.externalMemory, {
      userText: input,
      chiefReply: replyText,
      sessionId: rootId,
      workspaceCwd: cwdForPromptWalls,
      projectKey: extProjectKey,
      turnKind: 'chief_chat',
    })
    void maybeAutoDistillTurnAsync({
      rawCfg: effCfg.externalMemory,
      userText: input,
      chiefReply: replyText,
      sessionId: rootId,
      workspaceCwd: cwdForPromptWalls,
      projectKey: extProjectKey,
      callLlm: deps && deps.callLlmOverride ? null : (opts => callChiefLlm(deps, { sessionId: rootId, ...opts })),
    })
  }

  // Gently wake idle lead/peer for queued inquiries (if currently running, agent/pre-step picks them up without interruption)
  if (createdInquiries.length > 0 && deps && deps.runtime && typeof deps.runtime.get === 'function') {
    const agentsSvc = deps.runtime.get('agents')
    const leadAgent = agentsSvc && typeof agentsSvc.get === 'function' ? agentsSvc.get(rootId) : null
    if (leadAgent && leadAgent.status && leadAgent.status !== 'running') {
      for (const inqItem of createdInquiries) {
        if (!/^(?:lead|主对话)$/i.test(inqItem.target || 'lead')) continue
        try {
          const nudgeRes = await deliverCrossMessage(deps, {
            fromSession: rootId,
            fromLabel: 'DSH 助手 (优先问询)',
            target: inqItem.target || 'lead',
            subject: `#${inqItem.inquiryId}`,
            text: `${inqItem.question}${inqItem.context ? `\n背景：${inqItem.context}` : ''}\n请调用 chief_router({ mode: "reply_inquiry", inquiryId: "${inqItem.inquiryId}", text: "..." })（亦兼容 chief_board({ action: "inquiry.reply", ... })）原路回传，无需中断原计划。`,
            mode: 'followup',
            envelopeKind: 'inquiry',
            taskId: inqItem.inquiryId,
            recordBoardLog: false,
          })
          if (nudgeRes && nudgeRes.deliveredPhysical) {
            mutateChiefState((s) => {
              const ws = ensureWorkspace(s, rootId)
              const rec = Array.isArray(ws.inquiries) && ws.inquiries.find(q => q && q.inquiryId === inqItem.inquiryId)
              if (rec && rec.status === 'pending') {
                rec.status = 'delivered'
                rec.deliveredAt = Date.now()
              }
            })
          }
        } catch {}
      }
    }
  }

  return {
    relayResults,
    actionBadges,
    executedBoardOps,
    executedArchiveOps,
    executedNetworkOps,
    executedEffortOps,
    appliedFacts,
    proposedBounds,
    finalElevation,
    replyText,
    voiceHandoffDraft,
    createdInquiries,
    proposedWalls,
    proposedWallRemovals,
    queuedApprovals,
  }
}
