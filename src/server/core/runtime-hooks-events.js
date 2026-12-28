/**
 * runtime-hooks-events.js — 渠道 2：agent/pre-step、tools/result、agent/created、session/event 及防打转心跳监听。
 * Extracted from src/server/core/runtime-hooks.js.
 */
import { nativeWorkerGuard,isNativeWorker } from './native-team.js'
/**
 * runtime-hooks.js
 *
 * Cordis plugin lifecycle initialization, board migration, idle guard, auto-continue, routes, and tool registration.
 */

import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { renderDigestParts, renderDigestDelta } from '../memory/digest.js'
import { appendMemory, captureTurn } from '../memory/memory.js'
import {
  buildNotice,
  buildMidTurnSpinNotice,
  clearCallTrail,
  clearMidTurnSpin,
  detectMidTurnSpin,
  isExternalWaitTool,
  isPlanWrite,
  markMidTurnSpinActed,
  noteCallResult,
  noteCallTrail,
  noteExternalWait,
  noteIntervention,
  notePlanWrite,
  noteToolCall,
  openWork,
  remainingInterventions,
  shouldGuard,
} from '../board/idle-guard.js'
import {
  loadChiefState,
  mutateChiefState,
  resolveWorkspaceConfig,
  invalidateChiefModelCatalog,
  buildMessageEnvelope,
  consumePreStepDelta,
  scheduleChiefTurnReview,
  hasValidChiefRiskAck,
  queueChiefApproval,
  appendChiefAuditLog,
} from './chief.js'
import {
  touchWorkspaceActivity,
  upsertTaskLedgerOnWs,
  normalizeSuggestion,
  ensureWorkspace,
  ensureMissionWorkspace,
  recordWorkspaceAlertEvent,
  isChiefSessionEnabled,
  activateChiefSession,
  SUGGESTIONS_CAP,
  CHAT_CAP,
  nextId,
  clamp,
} from './chief-state.js'
import { createAutoContinueEngine } from '../board/auto-continue.js'
import {
  clearPeerDropState,
  hasUnansweredIncomingPeerMail,
  syncPeerDropToWaitingSenders,
} from './chief-network.js'
import { bootstrapArchivesFromSharedBoard, resolveProjectKey } from '../memory/archives.js'
import { createChiefMemoryHostService, resolveWorkspaceExternalPolicy, syncChiefTurnAsync } from '../memory/external-memory.js'
import { normalizePermissionMode, buildCapabilityScope, evaluatePreExecuteDefense, evaluateSafetyGuardHardRules, listGuardWalls } from '../chief-executor.js'
import { shouldInspectRelayAsCommand } from './command-helpers.js'
import { abortConsultOnUserMessage, cancelActiveAdvisorConsult } from './advisor-consult.js'
import { emitChiefLifecycleEvent } from './state-schema.js'
import { createChiefExtensionBus, EXT_CONTEXT_SOURCE_KIND } from '../extensions/extension-bus.js'
import { createHostJobsMonitor } from '../extensions/host-jobs-monitor.js'
import { readHostTeamTasks } from '../extensions/host-teams-bridge.js'
import { redactSecretString } from '../extensions/portability-redactor.js'
import { loadRepoChiefPolicy, applyRepoForbiddenBounds, mergeRepoPolicyLimits } from '../extensions/repo-policy-loader.js'
import { trackMutualReviewRound } from './model-tier-router.js'
import { createCancelFenceRegistry, createIdempotentDeliveryRegistry } from './collab-guardrails.js'
import { evaluateColdResumeStateSync, executeColdResumeCompact } from '../extensions/hygiene-cold-compact.js'
import { markSessionCompacting, isSessionCompacting } from './chief-compaction.js'
import { buildConclusionSummary, isInternalChannelConclusionText, syncHostSessionTitleFromProgress } from './chief-view.js'
import { extractLatestTurnDigest } from './turn-digest.js'
import {
  recordSubagentFinished,
  reactivateArchivedSubagentIfRunning,
  retireCompletedSubagents,
} from '../extensions/hygiene-subagent-retire.js'
import {
  newId,
  nowMs,
  emptyBoard,
  CAP_TASK_EVIDENCE,
  reconcileTaskDependencies,
  normalizeNote,
  normalizeBoard,
  normalizeCursorBlocked,
  pushLog,
  guardLogText,
} from '../board/board-schema.js'

export function registerRuntimeHookEvents(env) {
  const {
    deps,
    ctx,
    runtime,
    boardFile,
    boardFileFor,
    boardForSession,
    clearPending,
    clearPendingDeploy,
    deployStateToTargetChief,
    getSessionCwd,
    injectInto,
    loadBoard,
    makeChiefDeps,
    readPending,
    readPendingDeploy,
    resolveAgentIdentity,
    resolveRootSessionId,
    saveBoard,
    syncObjective,
    syncPlanFromTodos,
    syncSubagentToolCall,
    withBoardLock,
    extensionBus,
    isExplicitStopped,
    isRootStopped,
    isSessionActive,
    autoContinue,
    hostJobsMonitor,
    DIGEST_CACHE_MAX,
    DIGEST_CACHE_TRIM,
    PIPE_A_REINJECT_MS,
    PIPE_A_REINJECT_STEPS,
    STABLE_CHIEF_PROMPT_ANCHOR,
    getDigestSeenMap,
    noteSelfBoardWrite,
    getPipeAStableMap,
    readCacheGen,
    normalizePipeAForAntiChurn,
    touchDigestSeen,
    invalidateDigestCacheForSession,
    isDigestFresh,
    buildDigestMessage,
  } = env

    ctx.effect(() => ctx.on('agent/pre-step', async ({ agent, signal }, next) => {
      const decision = await next()
      try {
        if (!decision || decision.kind === 'reject' || signal?.aborted || !Array.isArray(decision.messages)) {
          return decision
        }
        const curId = String(agent && agent.id ? agent.id : '').trim()
        if (!curId) return decision
        const rootId = resolveRootSessionId(curId, agent) || curId
        if (!isSessionActive(rootId, agent)) return decision

        const collectPipeAEnvelope = async (genNow) => {
          let extMsgLocal = null
          let commitPipeA = null
          try {
            const curIdent = resolveAgentIdentity(runtime, curId, agent)
            const extOut = await extensionBus.collectPipeAContext({
              sessionId: rootId,
              agentId: curId,
              agentName: (curIdent && curIdent.self) || (agent && agent.name) || '',
              isMain: rootId === curId,
            })
            if (readCacheGen(rootId, curId) !== genNow) {
              return { invalidated: true, extMsg: null, commitPipeA: null }
            }
            if (extOut && extOut.text) {
              const pipeKey = `${rootId}::${curId}`
              const stableHash = createHash('sha1').update(normalizePipeAForAntiChurn(extOut.text)).digest('hex')
              const pipeASeen = getPipeAStableMap()
              const prevPipe = pipeASeen.get(pipeKey)
              const nowCheck = Date.now()
              const pipeFresh = Boolean(
                prevPipe
                && prevPipe.hash === stableHash
                && (nowCheck - (Number(prevPipe.at) || 0)) < PIPE_A_REINJECT_MS
                && ((Number(prevPipe.stepsSince) || 0) + 1) < PIPE_A_REINJECT_STEPS,
              )
              if (pipeFresh) {
                commitPipeA = () => {
                  pipeASeen.set(pipeKey, {
                    ...prevPipe,
                    agentId: curId,
                    stepsSince: (Number(prevPipe.stepsSince) || 0) + 1,
                  })
                }
              } else {
                extMsgLocal = await buildMessageEnvelope(extOut.text, EXT_CONTEXT_SOURCE_KIND, {
                  form: 'ext-context',
                  totalTokens: extOut.totalTokens || 0,
                  providersIncluded: extOut.providersIncluded || 0,
                })
                commitPipeA = () => {
                  pipeASeen.delete(pipeKey)
                  pipeASeen.set(pipeKey, { sessionId: rootId, agentId: curId, hash: stableHash, at: nowCheck, stepsSince: 0 })
                  if (pipeASeen.size > DIGEST_CACHE_MAX) {
                    for (const k of pipeASeen.keys()) {
                      pipeASeen.delete(k)
                      if (pipeASeen.size <= DIGEST_CACHE_TRIM) break
                    }
                  }
                }
              }
            }
          } catch {}
          return { invalidated: false, extMsg: extMsgLocal, commitPipeA }
        }

        const deltaMsg = await consumePreStepDelta(makeChiefDeps(runtime), agent)
        const MAX_GEN_RETRIES = 4
        let attemptGen = 0
        let digest = null
        let pipeRes = { invalidated: false, extMsg: null, commitPipeA: null }
        let genStable = false

        for (let attempt = 0; attempt < MAX_GEN_RETRIES; attempt++) {
          attemptGen = readCacheGen(rootId, curId)
          const now = Date.now()
          digest = await buildDigestMessage(agent, curId, rootId, now)
          pipeRes = await collectPipeAEnvelope(attemptGen)
          if (!pipeRes.invalidated && readCacheGen(rootId, curId) === attemptGen) {
            genStable = true
            break
          }
        }

        const digestSeen = getDigestSeenMap()
        const commitNow = Date.now()
        // 代次锁同时保护“消息投递”和“缓存写回”，绝不把过期 GEN-1 看板喂给主模型
        const genMatchedAtCommit = Boolean(genStable && readCacheGen(rootId, curId) === attemptGen)
        const appendDigest = Boolean(
          genMatchedAtCommit
          && digest
          && !isDigestFresh(digestSeen.get(curId), digest.sessionId, digest.hash, digest.hasContent, commitNow),
        )
        const extMsg = genMatchedAtCommit ? pipeRes.extMsg : null
        if (genMatchedAtCommit && typeof pipeRes.commitPipeA === 'function') {
          pipeRes.commitPipeA()
        }
        const injected = [appendDigest && digest.message, deltaMsg, extMsg].filter(Boolean)
        if (!injected.length) return decision
        const updatedDecision = { ...decision, messages: [...decision.messages, ...injected] }
        if (appendDigest && genMatchedAtCommit) {
          touchDigestSeen(digestSeen, curId, {
            sessionId: digest.sessionId,
            rootId: digest.rootId,
            hash: digest.hash,
            parts: digest.parts,
            at: commitNow,
            lastFullAt: digest.isDelta ? digest.lastFullAt : commitNow,
            stepsSince: 0,
            stepsSinceFull: digest.isDelta ? digest.stepsSinceFull : 0,
          })
          emitChiefLifecycleEvent('chief:digest-updated', {
            sessionId: rootId,
            agentId: curId,
            hasContent: Boolean(digest.hasContent),
            hash: String(digest.hash || '').slice(0, 12),
          })
        }
        return updatedDecision
      } catch {
        return decision
      }
    }), 'dsh-chief: chief pre-step digest + delta')

    ctx.inject(['systemPrompt'], spCtx => {
      let systemPrompt
      try {
        systemPrompt = spCtx && typeof spCtx.get === 'function' ? spCtx.get('systemPrompt') : undefined
      } catch {}
      if (!systemPrompt || typeof systemPrompt.section !== 'function') return
      // Always on, and always FIRST, with byte-constant text per active session
      // so board/log/subagent updates delivered via `agent/pre-step` never break
      // the system-prompt prefix cache.
      const readScopedAgent = (c) => {
        try {
          if (c && typeof c.get === 'function') return c.get('agent') || null
        } catch {}
        return null
      }
      const fallbackAgent = readScopedAgent(spCtx)
      const fallbackAgentId = fallbackAgent && fallbackAgent.id ? String(fallbackAgent.id) : ''
      spCtx.effect(() => systemPrompt.section({
        name: 'dsh-chief',
        order: -10000,
        interpolate: false,
        text: (promptCtx) => {
          const liveAgent = (promptCtx && promptCtx.agent) || readScopedAgent(spCtx) || null
          const promptSessionId = promptCtx && promptCtx.session && promptCtx.session.id
            ? String(promptCtx.session.id)
            : ''
          const curId = (liveAgent && liveAgent.id ? String(liveAgent.id) : '') || promptSessionId || fallbackAgentId
          const rootId = resolveRootSessionId(curId, liveAgent) || curId
          if (!isSessionActive(rootId, liveAgent)) return ''
          return STABLE_CHIEF_PROMPT_ANCHOR
        },
      }), 'dsh-chief: prompt digest')
    })

    // 2) Whatever plan or subagent delegation the model executed is mirrored into the board.
    ctx.effect(() => ctx.on('tools/result', (exec, result) => {
      try {
        if (!exec || !result) return
        const caller = exec.agent || null
        const sessionId = caller && caller.id ? String(caller.id) : ''
        const rootId = resolveRootSessionId(sessionId, caller) || sessionId
        if (!isSessionActive(rootId, caller)) return
        if (exec.callId && deps.receipts) {
          deps.receipts.observe(rootId, sessionId, { type: 'tool/result',
            data: { callId: exec.callId, isError: result.isError, result: result.value } })
        }
        if (result.isError) return
        if (exec.name === 'todo_write') syncPlanFromTodos(exec.arguments, rootId)
        else if (exec.name === 'create_goal' || exec.name === 'update_goal') syncObjective(exec.name, exec.arguments, rootId)
        else if (exec.name === 'subagent' || exec.name === 'subagent_fork' || exec.name === 'send_message' || exec.name === 'interrupt_agent') {
          syncSubagentToolCall(runtime, exec, result)
        } else if (exec.name === 'session_compact') {
          if (deps.hostState) deps.hostState.lastCompactAt = Date.now()
          invalidateDigestCacheForSession(sessionId.trim())
        }
      } catch {}
    }), 'dsh-chief: plan & subagent mirror')

    // 2b) A transferred packet + staged Chief deployment waits for one new Session.
    ctx.effect(() => ctx.on('agent/created', async payload => {
      try {
        const agent = payload && payload.agent
        if (!agent || !agent.id) return
        const id = String(agent.id)

        if(isNativeWorker(id))return
        const pendingDeploy = readPendingDeploy()
        if (pendingDeploy && pendingDeploy.fromSessionId && pendingDeploy.fromSessionId !== id) {
          clearPendingDeploy()
          activateChiefSession(id, { force: true })
          try {
            deployStateToTargetChief(runtime, {
              fromSessionId: pendingDeploy.fromSessionId,
              toSessionId: id,
              archiveTransferPolicy: pendingDeploy.archiveTransferPolicy || 'none',
              archiveDrawer: pendingDeploy.archiveDrawer || '',
              toCabinetId: pendingDeploy.toCabinetId || '',
              customNote: pendingDeploy.customNote || '',
            })
          } catch {}
        }

        const pending = readPending()
        if (!pending) return
        activateChiefSession(id, { force: true })
        const delivered = await injectInto(agent, pending.text)
        if (delivered.ok) clearPending()
        const file = boardFileFor(id)
        const short = id.replace(/^session-/, '').slice(0, 8)
        withBoardLock(file, () => {
          const board = loadBoard(file)
          pushLog(
            board,
            (delivered.ok ? '交接单已被本会话领取 ' : '交接单投放失败（' + delivered.error + '），仍待领取：') + short,
            'agent',
            id,
          )
          // An injected packet only reaches the conversation, so the board the
          // claimant actually opens would look empty. Keep the packet itself on
          // that board, as a note, so the next reader sees the handover there.
          if (delivered.ok) {
            const title = '接手：' + (String(pending.text).split('\n')[0] || '上一段对话').replace(/^#\s*交接单\s*·\s*/, '').slice(0, 120)
            const body = String(pending.text).slice(0, 6000)
            const same = board.notes.find(note => note.title === title)
            if (same) {
              same.body = body
              same.updatedAt = nowMs()
              same.session = id
            } else {
              board.notes.unshift(normalizeNote({ id: newId('n'), title, body, tags: ['handoff'], by: 'agent', session: id }))
            }
          }
          return saveBoard(board, file)
        })
      } catch {}
    }), 'dsh-chief: deliver pending transfer')

    function handleMidTurnSpinCheck(id, rootId) {
      try {
        const agents = runtime && runtime.get ? runtime.get('agents') : null
        const liveAgent = agents && typeof agents.get === 'function' ? agents.get(id) : null
        if (!liveAgent || liveAgent.status !== 'running') return

        const st = loadChiefState()
        const effCfg = resolveWorkspaceConfig(st, rootId)
        if (effCfg.stopped || effCfg.paceMode === 'stopped') return

        const strongIntervention = Boolean(effCfg.tacticalModes && effCfg.tacticalModes.intervention)
        const shared = loadBoard(boardFile())
        const board = boardForSession(boardFileFor(id))
        const settings = { ...(board.settings || {}), ...(shared.settings || {}) }
        const guardIdleEnabled = settings.guardIdle !== false
        if (!strongIntervention && !guardIdleEnabled) return

        const spin = detectMidTurnSpin(id, { strongIntervention })
        if (!spin) return

        const canSteer = typeof liveAgent.steer === 'function'
        const logLine = guardLogText({ kind: 'mid-turn-spin', spin }, 0, 0)
        const ident = resolveAgentIdentity(runtime, id, liveAgent)
        const targetHandle = (ident && ident.isChild && ident.self) ? ident.self : 'lead'

        if (spin.kind === 'exact-loop' && guardIdleEnabled) {
          if (!canSteer) return
          liveAgent.steer(buildMidTurnSpinNotice(spin, board))
          markMidTurnSpinActed(id)
          const bFile = boardFileFor(id)
          withBoardLock(bFile, () => {
            const b = loadBoard(bFile)
            pushLog(b, logLine, 'guard', id)
            saveBoard(b, bFile)
          })
          scheduleChiefTurnReview(makeChiefDeps(runtime), { agent: liveAgent, sessionId: id, abnormalTrigger: 'mid_turn_spin' })
          return
        }

        if (!strongIntervention) return
        const wsSnap = st.workspaces && st.workspaces[rootId] ? st.workspaces[rootId] : null
        const permMode = normalizePermissionMode(effCfg.permissionMode, {
          requireAck: true,
          hasChiefRiskAck: hasValidChiefRiskAck(wsSnap),
        })
        const spinSummary = `${spin.name || 'tool'}${spin.preview ? ' (' + String(spin.preview).slice(0, 60) + ')' : ''}`

        if (permMode === 'chief' && canSteer) {
          liveAgent.steer(buildMidTurnSpinNotice(spin, board))
          markMidTurnSpinActed(id)
          mutateChiefState((s) => {
            const ws = ensureMissionWorkspace(s, rootId)
            ws.chat.push({
              id: nextId('chat'),
              role: 'chief',
              kind: 'receipt',
              text: `- 【⚡ 强介入 · 运行中空转急刹】已当场插话制止 \`@${targetHandle}\` 原地空转/连续报错（${spin.kind} ×${spin.count}：${clamp(spinSummary, 140)}）。`,
              actions: [`⚡ 急刹 ×${spin.count}`],
              at: Date.now(),
            })
            if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
          })
          appendChiefAuditLog(rootId, {
            mode: permMode,
            stage: 'executor',
            rule: 'mid_turn_spin_brake',
            decision: 'executed',
            operation: '强介入运行中空转急刹',
            target: id,
            reason: `${spin.kind} ×${spin.count}: ${clamp(spinSummary, 120)}`,
            outcome: 'ok',
            by: 'chief',
          })
        } else if (permMode === 'strategist') {
          markMidTurnSpinActed(id)
          const noticeObj = buildMidTurnSpinNotice(spin, board)
          const noticeTxt = (noticeObj.content && noticeObj.content[0] && noticeObj.content[0].text) || ''
          queueChiefApproval(rootId, {
            category: 'main_workflow',
            operationLabel: '强介入 · 运行中空转急刹插话',
            targetLabel: targetHandle === 'lead' ? '主对话 (@lead)' : `@${targetHandle}`,
            reason: `检测到运行中连续空转/报错（${spin.kind} ×${spin.count}），L2 参谋模式需您授权后插话急刹`,
            impact: '允许后立即向运行中的目标插入纠偏通知',
            preview: clamp(spinSummary, 200),
            dedupeKey: `midspin:${rootId}:${spin.kind}:${spin.name}`,
            kind: 'relay',
            capabilityScope: buildCapabilityScope({ kind: 'relay', tool: 'relay', target: targetHandle }),
            payload: {
              fromSession: rootId,
              fromLabel: 'DSH 助手 (运行中空转急刹)',
              target: targetHandle,
              subject: '运行中空转急刹',
              text: noticeTxt,
              mode: 'steer',
            },
            by: 'chief',
          })
        } else {
          markMidTurnSpinActed(id)
          mutateChiefState((s) => {
            const ws = ensureMissionWorkspace(s, rootId)
            ws.chat.push({
              id: nextId('chat'),
              role: 'chief',
              kind: 'receipt',
              text: `- 【👁 运行中空转告警 (${permMode === 'assistant' ? 'L1' : 'L0'})】检测到 \`@${targetHandle}\` 正在连续空转/报错（${spin.kind} ×${spin.count}：${clamp(spinSummary, 140)}），当前权限不自动插话。`,
              actions: ['⚠️ 运行空转告警'],
              at: Date.now(),
            })
            if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
          })
        }
        const bFile = boardFileFor(id)
        withBoardLock(bFile, () => {
          const b = loadBoard(bFile)
          pushLog(b, logLine, 'guard', id)
          saveBoard(b, bFile)
        })
        scheduleChiefTurnReview(makeChiefDeps(runtime), { agent: liveAgent, sessionId: id, abnormalTrigger: 'mid_turn_spin' })
      } catch {}
    }

    const classifyLiveToolPhase = (toolName) => {
      const t = String(toolName || '').toLowerCase()
      if (/chief_board|plan|task\./i.test(t)) return 'plan'
      if (/read|view|cat|open|list|stat|search|grep|find|glob|rg|fetch|web|outline/i.test(t)) return 'read'
      if (/write|edit|patch|replace|create_file|multi_edit|str_replace|apply_edits/i.test(t)) return 'write'
      if (/bash|shell|exec|command|terminal|run_check|test|verify|build|browser|playwright|chrome/i.test(t)) return 'verify'
      return 'work'
    }
    const settleActivePhase = (entry, now) => {
      if (!entry || !entry.activePhaseKey || !Array.isArray(entry.phases)) return
      const segStart = Number(entry.activePhaseSegStart) || 0
      const p = entry.phases.find(it => it && it.key === entry.activePhaseKey)
      if (p) {
        if (segStart > 0 && now >= segStart) {
          p.ms = (Number(p.ms) || 0) + (now - segStart)
        }
        p.segStart = 0
        p.endedAt = now
        p.updatedAt = now
      }
      entry.activePhaseKey = ''
      entry.activePhaseSegStart = 0
    }
    const isCompactionCommandEvent = (event) => {
      if (!event || (event.type !== 'command/run' && event.type !== 'command/done')) return false
      const d = event.data && typeof event.data === 'object' ? event.data : {}
      const cmd = String(d.command || d.name || d.text || '').trim()
      return /^\/?compact(?:\s|$)/i.test(cmd)
    }
    const recordLiveToolActivity = (rootId, agentId, event) => {
      try {
        const map = deps.hostState && deps.hostState.liveToolActivity
        if (!(map instanceof Map) || !rootId || !event) return
        const now = Date.now()
        if (
          event.type !== 'turn/end'
          && (
            isSessionCompacting(deps.hostState, rootId, now)
            || String(event.type || '').toLowerCase().includes('compact')
            || (event.type === 'tool/call' && String(event.data?.name || '').trim() === 'session_compact')
          )
        ) {
          return
        }
        const isMain = String(agentId || '') === String(rootId)
        if (event.type === 'turn/start' && isMain) {
          if (map.size > 64 && !map.has(rootId)) {
            const firstKey = map.keys().next().value
            if (firstKey) map.delete(firstKey)
          }
          map.set(rootId, {
            leadRunning: true,
            running: true,
            toolCalls: 0,
            editedFiles: [],
            phases: [],
            activePhaseKey: '',
            activePhaseSegStart: 0,
            lastTool: '',
            lastTarget: '',
            lastCommand: '',
            lastResultOk: true,
            turnStartedAt: now,
            updatedAt: now,
            endedAt: 0,
          })
          return
        }
        if (event.type === 'tool/call' && event.data) {
          let entry = map.get(rootId)
          if (!entry) {
            entry = {
              running: true,
              toolCalls: 0,
              editedFiles: [],
              phases: [],
              activePhaseKey: '',
              activePhaseSegStart: 0,
              lastTool: '',
              lastTarget: '',
              lastCommand: '',
              lastResultOk: true,
              turnStartedAt: now,
              updatedAt: now,
              endedAt: 0,
            }
            map.set(rootId, entry)
          }
          if (!Array.isArray(entry.phases)) entry.phases = []
          const toolName = String(event.data.name || '').trim()
          let argsObj = event.data.arguments
          if (typeof argsObj === 'string') {
            try { argsObj = JSON.parse(argsObj) } catch { argsObj = null }
          }
          if (!argsObj || typeof argsObj !== 'object') argsObj = {}
          if (isMain) {
            entry.leadRunning = true
            entry.running = true
          } else {
            entry.childUpdatedAt = now
            if (!entry.leadRunning) entry.running = true
          }
          entry.toolCalls = (Number(entry.toolCalls) || 0) + 1
          if (isMain && (toolName === 'subagent' || toolName === 'subagent_fork')) {
            entry.leadDispatchAt = now
            entry.leadDispatchCall = event.data.callId
          }
          entry.lastTool = toolName
          entry.updatedAt = now
          const rawPath = String(
            argsObj.path
            || argsObj.Path
            || argsObj.file_path
            || argsObj.filePath
            || argsObj.target_file
            || argsObj.filename
            || (Array.isArray(argsObj.edits) && argsObj.edits[0] && argsObj.edits[0].path)
            || '',
          ).trim()
          const baseName = rawPath ? path.posix.basename(rawPath.replace(/\\/g, '/')) : ''
          if (/write|edit|patch|replace|create_file|multi_edit|str_replace|apply_edits/i.test(toolName)) {
            if (baseName) {
              if (!entry.editedFiles.includes(baseName) && entry.editedFiles.length < 30) {
                entry.editedFiles.push(baseName)
              }
              entry.lastTarget = baseName
            }
          } else if (/bash|shell|exec|command|terminal|run_check/i.test(toolName)) {
            const rawCmd = String(argsObj.command || argsObj.cmd || argsObj.CommandLine || '').trim()
            const firstLine = redactSecretString(rawCmd.split(/\r?\n/)[0].trim().slice(0, 48))
            if (firstLine) {
              entry.lastCommand = firstLine
              entry.lastTarget = firstLine
            }
          } else if (baseName) {
            entry.lastTarget = baseName
          } else {
            const hint = String(argsObj.pattern || argsObj.query || '').trim().slice(0, 36)
            if (hint) entry.lastTarget = hint
          }
          const phaseKey = classifyLiveToolPhase(toolName)
          if (entry.activePhaseKey !== phaseKey) {
            settleActivePhase(entry, now)
            let p = entry.phases.find(it => it && it.key === phaseKey)
            if (!p) {
              if (entry.phases.length >= 6) entry.phases.shift()
              p = {
                key: phaseKey,
                startedAt: now,
                updatedAt: now,
                endedAt: 0,
                segStart: now,
                ms: 0,
                count: 0,
                lastTarget: '',
              }
              entry.phases.push(p)
            } else {
              p.segStart = now
              p.endedAt = 0
            }
            entry.activePhaseKey = phaseKey
            entry.activePhaseSegStart = now
          }
          const curPhase = entry.phases.find(it => it && it.key === phaseKey)
          if (curPhase) {
            curPhase.count = (Number(curPhase.count) || 0) + 1
            curPhase.updatedAt = now
            if (entry.lastTarget) curPhase.lastTarget = redactSecretString(String(entry.lastTarget).slice(0, 36))
          }
          return
        }
        if (event.type === 'tool/result' && event.data) {
          const entry = map.get(rootId)
          if (!entry) return
          entry.updatedAt = now
          entry.lastResultOk = !(event.data.error || event.data.isError)
          if (isMain && !entry.lastResultOk && entry.leadDispatchCall && entry.leadDispatchCall === event.data.callId) {
            entry.leadDispatchAt = 0
          }
          if (entry.activePhaseKey && Array.isArray(entry.phases)) {
            const p = entry.phases.find(it => it && it.key === entry.activePhaseKey)
            if (p) p.updatedAt = now
          }
          return
        }
        if (event.type === 'turn/end' && isMain) {
          const entry = map.get(rootId)
          if (!entry) return
          settleActivePhase(entry, now)
          entry.leadRunning = false
          entry.running = false
          entry.endedAt = now
          entry.updatedAt = now
        }
      } catch {}
    }

    // 2c) Incremental record of what each turn actually did + Auto-Continue detection
    // on interruptions / transient failures / empty outputs (unless Chief is stopped).
    ctx.effect(() => ctx.on('session/event', (session, event) => {
      try {
        if (!event || !session || !session.id || isNativeWorker(session.id)) return
        if (event.type === 'model/selection') {
          invalidateChiefModelCatalog()
        }
        const id = String(session.id)
        if (String(event.type || '').toLowerCase().includes('compact')) {
          if (deps.hostState) deps.hostState.lastCompactAt = Date.now()
          invalidateDigestCacheForSession(id.trim())
          emitChiefLifecycleEvent('chief:session-compact', {
            sessionId: resolveRootSessionId(id) || id,
            via: 'host-event',
            eventType: String(event.type || ''),
          })
        }
        const rootIdForAct = resolveRootSessionId(id) || id
        if (
          event.type === 'compaction/start'
          || (event.type === 'command/run' && isCompactionCommandEvent(event))
        ) {
          markSessionCompacting(deps.hostState, rootIdForAct, true)
        } else if (
          event.type === 'compaction/summary'
          || event.type === 'compaction/applied'
          || event.type === 'compaction/end'
          || (event.type === 'command/done' && isCompactionCommandEvent(event))
        ) {
          markSessionCompacting(deps.hostState, rootIdForAct, false)
        }
        const compactingNow = isSessionCompacting(deps.hostState, rootIdForAct)
        if (!isSessionActive(rootIdForAct)) {
          if (event.type === 'turn/end') {
            recordLiveToolActivity(rootIdForAct, id, event)
            try { deps.hostState?.turnTelemetry?.observeSessionEvent(rootIdForAct, id, event) } catch {}
          }
          return
        }
        if (
          !compactingNow
          && id === rootIdForAct
          && (
            event.type === 'turn/start'
            || event.type === 'step/start'
            || event.type === 'request/header'
            || event.type === 'model/selection'
            || event.type === 'assistant/chunk'
            || event.type === 'assistant/message'
            || event.type === 'tool/result'
            || event.type === 'turn/end'
          )
        ) {
          try { deps.hostState?.turnTelemetry?.observeSessionEvent(rootIdForAct, id, event) } catch {}
        }
        if (!compactingNow && deps.receipts && ['turn/start', 'turn/end', 'tool/call', 'tool/result'].includes(event.type)) {
          try {
            deps.receipts.observe(rootIdForAct, id, event,
              event.type === 'turn/start' ? getSessionCwd(runtime, rootIdForAct) : '')
          } catch (err) {
            console.warn('[chief] receipt unavailable', err?.code || 'storage')
          }
        }
        if (
          id === rootIdForAct
          && (
            event.type === 'compaction/summary'
            || event.type === 'compaction/applied'
            || (event.type === 'compaction/end' && !(event.data && event.data.error))
          )
        ) {
          const compNow = Date.now()
          let compSeq = 0
          try {
            if (typeof session.ownEvents === 'function') {
              const evs = session.ownEvents()
              if (Array.isArray(evs)) compSeq = evs.length
            }
          } catch {}
          mutateChiefState((s) => {
            const ws = ensureWorkspace(s, rootIdForAct)
            ws.runtimeGuard.lastCompactedAt = compNow
            if (compSeq > 0) ws.runtimeGuard.lastCompactedSeq = compSeq
          })
        }
        if (event.type === 'turn/start' || event.type === 'user/message' || event.type === 'message/user' || event.type === 'tool/call' || event.type === 'turn/end') {
          touchWorkspaceActivity(rootIdForAct)
        }
        if (event.type === 'turn/start') {
          recordLiveToolActivity(rootIdForAct, id, event)
          clearMidTurnSpin(id)
          if (id === rootIdForAct) clearPeerDropState(rootIdForAct)
          else reactivateArchivedSubagentIfRunning(rootIdForAct, id)
          emitChiefLifecycleEvent('chief:turn-start', {
            sessionId: rootIdForAct,
            agentId: id,
            isMain: id === rootIdForAct,
          })
        } else if (event.type === 'user/message' || event.type === 'message/user') {
          if (!event.surfaceOp || event.surfaceOp === 'append') {
            const evData = event.data && typeof event.data === 'object' ? event.data : {}
            const msgObj = evData.message && typeof evData.message === 'object' ? evData.message : evData
            const srcKind = String((evData.source && evData.source.kind) || (msgObj.source && msgObj.source.kind) || '').trim()
            if (!srcKind || srcKind === 'user') {
              abortConsultOnUserMessage(rootIdForAct)
              if (id === rootIdForAct) {
                try {
                  mutateChiefState((s) => {
                    const ws = ensureWorkspace(s, rootIdForAct)
                    if (ws && ws.lastConclusion) ws.lastConclusion = null
                    if (ws && ws.runtimeGuard && ws.runtimeGuard.circuitBroken && ws.runtimeGuard.circuitKind !== 'hazard') {
                      ws.runtimeGuard.circuitBroken = false
                      ws.runtimeGuard.circuitReason = ''
                      ws.runtimeGuard.circuitKind = ''
                      ws.runtimeGuard.circuitDetail = ''
                    }
                  })
                } catch {}
              }
            }
          }
        } else if (event.type === 'approval/request' || event.type === 'user-questions/request') {
          noteExternalWait(id, event.data && event.data.turn)
        } else if (event.type === 'tool/call' && event.data) {
          recordLiveToolActivity(rootIdForAct, id, event)
          const turn = event.data.turn
          noteToolCall(id, turn)
          noteSelfBoardWrite(id, rootIdForAct, event.data.name, event.data.arguments)
          if (isPlanWrite(event.data.name, event.data.arguments)) notePlanWrite(id, turn)
          if (isExternalWaitTool(event.data.name, event.data.arguments)) noteExternalWait(id, turn)
          noteCallTrail(id, event.data.name, event.data.arguments)
          handleMidTurnSpinCheck(id, rootIdForAct)
        } else if (event.type === 'tool/result' && event.data) {
          recordLiveToolActivity(rootIdForAct, id, event)
          noteCallResult(id, event.data)
          handleMidTurnSpinCheck(id, rootIdForAct)
        }
        const recovery = autoContinue.onSessionEvent(session, event)

        if (event.type === 'turn/end') {
          recordLiveToolActivity(rootIdForAct, id, event)
          const endNow = Date.now()
          if (deps.hostState && deps.hostState.lastModelTurnAt instanceof Map) {
            deps.hostState.lastModelTurnAt.set(id, endNow)
            if (rootIdForAct && rootIdForAct !== id) deps.hostState.lastModelTurnAt.set(rootIdForAct, endNow)
          }
          if (deps.hostState && deps.hostState.cancelFence && typeof deps.hostState.cancelFence.release === 'function') {
            deps.hostState.cancelFence.release(id)
            if (rootIdForAct && id === rootIdForAct) deps.hostState.cancelFence.release(rootIdForAct)
          }
          if (rootIdForAct && rootIdForAct !== id) {
            recordSubagentFinished(rootIdForAct, id, endNow)
          }
          const rawReason = event.data && event.data.reason
          const reason = String(rawReason && typeof rawReason === 'object' ? (rawReason.kind || '') : (rawReason || '')).toLowerCase()
          const nestedReason = String(rawReason && typeof rawReason === 'object' && rawReason.reason && typeof rawReason.reason === 'object' ? (rawReason.reason.kind || '') : '').toLowerCase()
          emitChiefLifecycleEvent('chief:turn-end', {
            sessionId: rootIdForAct || id,
            agentId: id,
            isMain: id === rootIdForAct,
            reason,
            turn: Number.isFinite(Number(event.data && event.data.turn)) ? Number(event.data.turn) : undefined,
          })
          const isStoppedByUserOrPolicy = reason === 'aborted' || reason === 'blocked' || nestedReason === 'aborted' || nestedReason === 'blocked'
          if (isStoppedByUserOrPolicy || reason === 'interrupted' || nestedReason === 'interrupted') {
            cancelActiveAdvisorConsult(rootIdForAct, 'turn_aborted')
          }
          if (recovery?.action === 'host-resume' || recovery?.scheduled || isExplicitStopped(rootIdForAct, id)) return
          if (isSessionCompacting(deps.hostState, rootIdForAct, endNow)) return
          const abnormalTrig = (reason === 'error' || nestedReason === 'error')
            ? 'turn_error'
            : ((reason === 'interrupted' || nestedReason === 'interrupted' || reason === 'max-tokens' || reason === 'no-visible-output') ? 'stream_interrupted' : '')
          const turnNum = Number(event.data && event.data.turn)
          const steerKey = `${id}:${turnNum}`
          const steeredAt = deps.hostState.autoSteeredTurns.get(steerKey) || 0
          if (steeredAt) deps.hostState.autoSteeredTurns.delete(steerKey)
          const stNow = loadChiefState()
          const rootId = resolveRootSessionId(id) || id
          const cfgNow = resolveWorkspaceConfig(stNow, rootId)
          const strongIntervention = Boolean(cfgNow.tacticalModes && cfgNow.tacticalModes.intervention)
          const chattyOn = !isExplicitStopped(rootId, id) && cfgNow.chatterMode === 'chatty'
          const agents = runtime && runtime.get ? runtime.get('agents') : null
          const liveAgent = agents && typeof agents.get === 'function' ? agents.get(id) : null
          if (
            liveAgent
            && id === rootId
            && !isStoppedByUserOrPolicy
            && reason !== 'error'
            && nestedReason !== 'error'
            && reason !== 'interrupted'
            && nestedReason !== 'interrupted'
          ) {
            try {
              const turnDigest = extractLatestTurnDigest(liveAgent, event.data && event.data.turn)
              const lastLeadText = String((turnDigest && turnDigest.lastAssistantText) || '').trim()
              if (turnDigest && lastLeadText.length >= 6 && !isInternalChannelConclusionText(lastLeadText)) {
                const wsNow = ensureWorkspace(stNow, rootId)
                const boardNow = boardForSession(boardFileFor(rootId))
                const turnConclusion = buildConclusionSummary({
                  liveConversations: [{ kind: 'lead', status: 'idle', lastAssistant: lastLeadText }],
                  board: boardNow,
                  facts: wsNow.facts || [],
                  conciseBrief: Boolean(cfgNow.tacticalModes && cfgNow.tacticalModes.conciseBrief),
                  deliveredFiles: [],
                  liveToolActivity: { running: false, endedAt: endNow },
                })
                if (turnConclusion && turnConclusion.summary) {
                  mutateChiefState((s) => {
                    const ws = ensureMissionWorkspace(s, rootId) || ensureWorkspace(s, rootId)
                    ws.lastConclusion = turnConclusion
                    if (
                      isChiefSessionEnabled(s, rootId)
                      && ws.runtimeGuard.lastCompletionChatStamp !== turnDigest.stamp
                    ) {
                      const hasUserMsg = Array.isArray(ws.chat) && ws.chat.some(m => m && m.role === 'user')
                      const chatText = String(turnConclusion.chatSummary || turnConclusion.summary || '').trim()
                      let alreadyCompleted = false
                      if (hasUserMsg) {
                        let lastUserIdx = -1
                        for (let ci = ws.chat.length - 1; ci >= 0; ci -= 1) {
                          if (ws.chat[ci] && ws.chat[ci].role === 'user') { lastUserIdx = ci; break }
                        }
                        const tailAfterUser = lastUserIdx >= 0 ? ws.chat.slice(lastUserIdx + 1) : []
                        alreadyCompleted = tailAfterUser.some(m => {
                          if (!m) return false
                          if (m.kind === 'completion') return true
                          const mText = String(m.text || '').trim()
                          return Boolean(mText && (mText === chatText || mText === turnConclusion.summary))
                        })
                      } else {
                        const recentTail = Array.isArray(ws.chat) ? ws.chat.slice(-6) : []
                        alreadyCompleted = recentTail.some(m => {
                          if (!m) return false
                          if (m.receiptEvent && m.receiptEvent.stamp && m.receiptEvent.stamp === turnDigest.stamp) return true
                          const mText = String(m.text || '').trim()
                          return Boolean(mText && (mText === chatText || mText === turnConclusion.summary))
                        })
                      }
                      if (!alreadyCompleted && chatText) {
                        ws.runtimeGuard.lastCompletionChatStamp = turnDigest.stamp
                        ws.chat.push({
                          id: nextId('chat'),
                          role: 'chief',
                          kind: 'completion',
                          text: chatText,
                          receiptEvent: { kind: 'completion', headline: turnConclusion.headline, stamp: turnDigest.stamp },
                          at: endNow,
                        })
                        if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
                      }
                    }
                  })
                  void syncHostSessionTitleFromProgress(makeChiefDeps(runtime), rootId, {
                    board: boardNow,
                    chat: wsNow.chat || [],
                    onlyIfUnnamed: true,
                  }).catch(() => {})
                }
              }
            } catch {}
          }
          if (!isStoppedByUserOrPolicy && (strongIntervention || !(steeredAt && Date.now() - steeredAt < 30_000))) {
            if (!isRootStopped(rootId, id) || abnormalTrig || chattyOn) {
              if (liveAgent) {
                scheduleChiefTurnReview(makeChiefDeps(runtime), {
                  agent: liveAgent,
                  sessionId: id,
                  turn: event.data && event.data.turn,
                  ...(abnormalTrig ? { abnormalTrigger: abnormalTrig } : {}),
                })
              }
            }
          }
        }
      } catch {}
    }), 'dsh-chief: tool call ledger & auto-continue')

}
