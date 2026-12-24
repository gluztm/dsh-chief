/**
 * runtime-hooks-engines.js — 渠道 1：扩展总线、共享看板一次性迁移、自动续跑引擎、后台作业监听与评审事件桥。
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

export function createRuntimeHookEngines(env) {
  const { deps, ctx, runtime, boardFile, boardFileFor, boardForSession, getSessionCwd, getSubagentRoster, loadBoard, makeChiefDeps, resolveAgentIdentity, resolveRootSessionId, saveBoard, sessionBoardFile, withBoardLock } = env

    const extensionBus = createChiefExtensionBus(makeChiefDeps(runtime), ctx)
    deps.hostState.extensionBus = extensionBus
    try {
      if (ctx && typeof ctx.provide === 'function') {
        ctx.provide('chiefMemoryHost', extensionBus.memoryHost || createChiefMemoryHostService())
        ctx.provide('dshChief', extensionBus.publicApi)
      }
    } catch {}
    try {
      if (ctx && typeof ctx.effect === 'function') {
        ctx.effect(() => () => {
          try { extensionBus.dispose() } catch {}
          if (deps.hostState.extensionBus === extensionBus) {
            deps.hostState.extensionBus = null
          }
        }, 'dsh-chief: extension-bus lifecycle cleanup')
      }
    } catch {}

    // 1) Not inflated, not reminded: every prompt assembly carries a small digest,
    //    so a compacted transcript does not take the objective and the open steps
    //    away from the next turn.
    // Migrate a pre-split shared board into per-session boards ONCE: the first
    // session that claims it copies it, so anchors are not lost and no session
    // silently inherits another's tasks.
    ;(function migrateSharedBoard() {
      try {
        const sharedFile = boardFile()
        const dir = path.join(path.dirname(sharedFile), 'boards')
        const flag = path.join(path.dirname(sharedFile), '.split-done')
        if (fs.existsSync(flag)) return
        let stat
        try { stat = fs.statSync(sharedFile) } catch { return }
        if (!stat || !stat.isFile()) return
        const board = normalizeBoard(JSON.parse(fs.readFileSync(sharedFile, 'utf8')))
        const touched = Object.keys(board.sessions || {})
        const targets = new Set(touched)
        // Every note/task that carries a session id also seeds that board; a
        // session with only a heartbeat still gets the shared anchors.
        for (const note of board.notes || []) if (note.session) targets.add(String(note.session))
        for (const task of board.tasks || []) if (task.session) targets.add(String(task.session))
        // No owner at all → keep it as the shared/anchor board only.
        if (!targets.size) return
        const anchors = (board.notes || []).filter(note => (note.tags || []).includes('anchor'))
        fs.mkdirSync(dir, { recursive: true })
        for (const sid of targets) {
          const dst = sessionBoardFile(sid)
          if (fs.existsSync(dst)) continue
          // Seed only what is machine-wide: settings, the heartbeat table, the log
          // tail and the shared anchors. NOT the objective, NOT the plan, NOT the
          // bounds — those stay on the shared board and are inherited on every
          // read (boardForSession), so freezing a copy into each session would
          // recreate exactly the cross-session pollution the split removed.
          const seed = emptyBoard()
          seed.settings = board.settings || seed.settings
          seed.notes = anchors
          seed.sessions = board.sessions || {}
          seed.log = board.log || []
          fs.writeFileSync(dst, JSON.stringify(seed, null, 2), 'utf8')
        }
        fs.writeFileSync(flag, JSON.stringify({ at: nowMs(), seeded: [...targets] }, null, 2), 'utf8')
        // Shrink the shared board to the machine-wide facts only: the objective,
        // the plan, the bounds and the anchors are what a new session inherits,
        // while tasks/notes/memory stay per-session.
        withBoardLock(sharedFile, () => {
          const slim = emptyBoard()
          slim.settings = board.settings || slim.settings
          slim.bounds = board.bounds || slim.bounds
          slim.notes = anchors
          slim.sessions = board.sessions || {}
          slim.log = board.log || []
          slim.objective = board.objective
          slim.objectiveBy = board.objectiveBy
          slim.objectiveAt = board.objectiveAt
          slim.plan = board.plan
          saveBoard(slim, sharedFile)
        })
      } catch {}
    })()

    // Precipitate legacy shared-board engineering notes into `archives.json` ONCE
    // (after creating `board.pre-archive-backup.json`), sealing them as cold lazy-loaded dossiers.
    bootstrapArchivesFromSharedBoard({
      sharedFile: boardFile(),
      loadBoard,
      saveBoard,
      pushLog,
    })

    const isExplicitStopped = (rootKey, sid) => {
      try {
        const st = loadChiefState()
        const rk = resolveRootSessionId(rootKey || sid) || rootKey || sid
        const cfg = resolveWorkspaceConfig(st, rk)
        return Boolean(cfg.stopped || cfg.paceMode === 'stopped')
      } catch {
        return false
      }
    }

    const isRootStopped = (rootKey, sid) => {
      try {
        const st = loadChiefState()
        const rk = resolveRootSessionId(rootKey || sid) || rootKey || sid
        const cfg = resolveWorkspaceConfig(st, rk)
        return Boolean(cfg.stopped || cfg.paceMode === 'stopped' || (cfg.runMode === 'off' && !(cfg.tacticalModes && cfg.tacticalModes.intervention)))
      } catch {
        return false
      }
    }

    const isSessionActive = (sid, agentObj = null) => {
      try {
        const raw = String(sid || (agentObj && agentObj.id) || '').trim()
        const rk = resolveRootSessionId(raw, agentObj) || raw
        if (!rk || rk === 'global') return false
        if (typeof deps.isRetiredSession === 'function' && deps.isRetiredSession(rk)) return false
        return isChiefSessionEnabled(loadChiefState(), rk)
      } catch {
        return false
      }
    }

    const autoContinue = createAutoContinueEngine({
      hostResumeEnabled: () => {
        try { return runtime.get('sessionAutoResume') ? true : undefined }
        catch { return true } // Unknown ownership: do not resend a restored interruption.
      },
      createMessage: (text, sourceKind) => buildMessageEnvelope(text, sourceKind),
      getAgent: async (sid) => {
        try {
          const agents = runtime && runtime.get ? runtime.get('agents') : null
          const direct = agents && typeof agents.get === 'function' ? agents.get(sid) : null
          if (direct) return direct
          const ctrl = runtime && runtime.get ? runtime.get('sessionController') : null
          if (ctrl && typeof ctrl.resolveAgent === 'function') {
            const resolved = await ctrl.resolveAgent(sid)
            if (resolved && resolved.agent) return resolved.agent
          }
          return null
        } catch {
          return null
        }
      },
      isChiefStopped: (rootId, sid) => isRootStopped(rootId, sid),
      canAutoContinue: ({ sessionId, rootId, trigger, detail, toolSummary, lastIncomingWorkAt }) => {
        try {
          const key = rootId || sessionId || 'global'
          const state = loadChiefState()
          const ws = state && state.workspaces && state.workspaces[key] ? state.workspaces[key] : null
          const effCfg = resolveWorkspaceConfig(state, key)
          const runMode = effCfg && effCfg.runMode ? effCfg.runMode : 'off'
          const interventionOn = Boolean(effCfg && effCfg.tacticalModes && effCfg.tacticalModes.intervention)
          if ((effCfg && effCfg.stopped) || (runMode !== 'patrol' && runMode !== 'managed' && !interventionOn)) {
            return { allowed: false, skipped: 'run-mode-off', logMessage: '助手处于「⏸ 关停」模式，仅 patrol/managed 或强介入激活时允许 Auto continue 唤醒' }
          }

          // Check forbidden bounds and active guard walls BEFORE continuing
          const cwdForCheck = (key && key !== 'global' && getSessionCwd(runtime, key)) || process.cwd()
          const board = key && key !== 'global' ? boardForSession(boardFileFor(key)) : null

          const isChildSession = Boolean(rootId && sessionId && rootId !== sessionId)
          const isSilentTrigger = String(trigger || '').includes(':silent') || trigger === 'turn/end:no-visible-output' || trigger === 'idle-stall'
          if (isChildSession) {
            if (isSilentTrigger) {
              return { allowed: false, skipped: 'child-subagent-silent', logMessage: '子代理静默/完工收尾，跳过自动恢复以免误唤醒' }
            }
            const ident = resolveAgentIdentity(runtime, sessionId, null)
            const selfName = String((ident && ident.self) || '').toLowerCase()
            const shortSelf = selfName.split('/').pop()
            const hasOpenDoingTask = Boolean(board && Array.isArray(board.tasks) && board.tasks.some(t => {
              if (!t || t.status !== 'doing') return false
              if (t.session && String(t.session) === sessionId) return true
              const tSub = String(t.subagent || '').toLowerCase()
              const tOwn = String(t.owner || '').toLowerCase()
              return Boolean(selfName && (tSub === selfName || tOwn === selfName || tSub.split('/').pop() === shortSelf || tOwn.split('/').pop() === shortSelf))
            }))
            if (!hasOpenDoingTask) {
              return { allowed: false, skipped: 'child-subagent-done', logMessage: '子代理已无进行中任务（已完工），跳过断线恢复以免状态波动' }
            }
          }

          if (!isChildSession && (String(trigger || '').includes(':silent') || trigger === 'turn/end:no-visible-output')) {
            if (toolSummary && toolSummary.hadExternalWaitTool) {
              return { allowed: false, skipped: 'waiting-external-tool', logMessage: '本轮已执行外部协同/等待工具，跳过静默断线恢复' }
            }
            const rosterNow = key && key !== 'global' ? getSubagentRoster(runtime, key, board) : []
            const hasRunningChild = rosterNow.some(a => a && a.name !== 'lead' && a.verifiedInstance !== false && !a.stale && a.status === 'running')
            if (hasRunningChild) {
              return { allowed: false, skipped: 'waiting-running-subagent', logMessage: '存在运行中子代理，主对话静默等待期跳过断线恢复' }
            }
            const hasActiveJob = Boolean(key && key !== 'global' && deps.hostState && deps.hostState.hostJobsMonitor && deps.hostState.hostJobsMonitor.hasActiveJobs(key))
            if (hasActiveJob) {
              return { allowed: false, skipped: 'waiting-host-job', logMessage: '存在运行中宿主后台任务，主对话静默等待期跳过断线恢复' }
            }
            if (board) {
              const open = openWork(board)
              const hasAnyItems = (Array.isArray(board.plan) && board.plan.length > 0) || (Array.isArray(board.tasks) && board.tasks.length > 0)
              const hasUnansweredPeer = hasUnansweredIncomingPeerMail(state, key)
              const latestBoardDoneAt = Math.max(0, ...((Array.isArray(board.tasks) ? board.tasks : []).map(t => Number(t && t.updatedAt) || 0)))
              const hasFreshDirective = Boolean(lastIncomingWorkAt && (Date.now() - lastIncomingWorkAt < 120_000) && (!latestBoardDoneAt || lastIncomingWorkAt > latestBoardDoneAt))
              if (hasAnyItems && open.total === 0 && !hasUnansweredPeer && !hasFreshDirective) {
                return { allowed: false, skipped: 'board-all-done', logMessage: '看板任务与步骤已全部完成，跳过静默断线恢复' }
              }
              const cursorBlocked = Boolean(board.cursor && String(board.cursor.blocked || '').trim())
              const allTasksBlocked = open.tasks.length > 0 && open.tasks.every(t => t.status === 'blocked')
              if (cursorBlocked || allTasksBlocked) {
                return { allowed: false, skipped: 'waiting-external-blocker', logMessage: '当前处于已登记受阻/外部等待状态，跳过静默断线恢复' }
              }
            }
          }
          const detailSample = `${trigger || ''} ${detail || ''}`.trim()
          const safetyGuardEnabled = !(effCfg && effCfg.tacticalModes && effCfg.tacticalModes.safetyGuardEnabled === false)
          const safetyGuard = evaluateSafetyGuardHardRules({
            tool: 'relay',
            opClass: 'workflow',
            command: shouldInspectRelayAsCommand(detailSample) ? detailSample : '',
            content: detailSample,
            board,
            safetyGuardEnabled,
          })
          if (safetyGuard && safetyGuard.blocked) {
            appendChiefAuditLog(key, {
              mode: effCfg.permissionMode || 'advisor',
              stage: 'safety_guard',
              rule: safetyGuard.rule || 'auto_continue_blocked',
              decision: 'blocked',
              operation: '断线恢复边界检查',
              target: sessionId,
              reason: safetyGuard.reason,
              outcome: 'blocked',
              by: 'auto-continue',
            })
            return { allowed: false, skipped: 'guard-wall-blocked', logMessage: `安全防护阻断自动恢复：${safetyGuard.reason}` }
          }
          const activeWalls = listGuardWalls({ cwd: cwdForCheck })
          if (detail && Array.isArray(activeWalls) && activeWalls.some(w => w && w.activeNow && ['forbid_cmd', 'deny_tool', 'forbid_path', 'require_approval_cmd'].includes(w.ruleType) && Array.isArray(w.patterns) && w.patterns.some(p => p && String(detail).includes(p)))) {
            return { allowed: false, skipped: 'guard-wall-blocked', logMessage: '触发自定义拦截规则，已暂停自动恢复等待人工确认' }
          }

          const hasAck = hasValidChiefRiskAck(ws)
          const mode = normalizePermissionMode(effCfg && effCfg.permissionMode, {
            requireAck: true,
            hasChiefRiskAck: hasAck,
          })
          if (mode === 'advisor') {
            return { allowed: false, skipped: 'advisor-readonly', logMessage: 'L0 顾问模式（只读）：检测到断流仅作提示，不向主对话发送恢复请求' }
          }
          if (mode === 'assistant') {
            mutateChiefState((s) => {
              const w = ensureWorkspace(s, key)
              const sug = normalizeSuggestion({
                kind: 'advice',
                fromAgent: '⚡ 断流检测提醒',
                title: `主对话断流待手动恢复（${trigger}）`,
                reason: detail ? String(detail).slice(0, 160) : 'L1 助手模式不接管主对话工作流，点此一键下发恢复请求。',
                target: 'lead',
                targetLabel: '主对话 (@lead)',
                mode: 'followup',
                draftText: `[EXECUTION_REQUEST] 检测到上一轮中断（${trigger}），请核查进度后继续推进。`,
              })
              if (sug && !w.suggestions.some(x => x && x.status === 'pending' && x.title === sug.title)) {
                w.suggestions.push(sug)
                if (w.suggestions.length > SUGGESTIONS_CAP) w.suggestions = w.suggestions.slice(-SUGGESTIONS_CAP)
              }
            })
            return { allowed: false, skipped: 'assistant-no-workflow', logMessage: 'L1 助手模式：已记入建议卡提醒断流，跳过主对话工作流恢复' }
          }
          if (mode === 'strategist') {
            let ledgerId = ''
            mutateChiefState((s) => {
              const w = ensureWorkspace(s, key)
              const entry = upsertTaskLedgerOnWs(w, {
                kind: 'auto_continue',
                status: 'awaiting_approval',
                originalText: `[断线恢复 · ${trigger}] ${detail ? String(detail).slice(0, 160) : '异常中断恢复'}`,
                forcedTarget: 'lead',
                lastReceipt: '等待 L2 逐项授权唤醒主对话',
              })
              if (entry) ledgerId = entry.taskId || entry.id
            })
            const apr = queueChiefApproval(key, {
              category: 'main_workflow',
              operationLabel: '断线自动恢复主对话',
              targetLabel: '主对话 (@lead)',
              reason: `检测到会话中断或未收口（${trigger}），已核验安全防护与拦截规则，L2 参谋模式需您允许后唤醒恢复`,
              impact: '点击「允许本次操作」后将发出 [EXECUTION_REQUEST] 信封唤醒主对话继续推进',
              preview: detail ? String(detail).slice(0, 220) : `触发原因：${trigger}`,
              dedupeKey: `autocont:${sessionId}:${trigger}:${Math.floor(Date.now() / 15_000)}`,
              kind: 'auto_continue',
              taskId: ledgerId,
              resumeTaskId: ledgerId,
              payload: { sessionId, trigger, detail: detail || '', taskId: ledgerId },
              by: 'auto-continue',
            })
            appendChiefAuditLog(key, {
              mode,
              stage: 'permission_gate',
              decision: 'pending_approval',
              operation: '断线自动恢复主对话',
              target: sessionId,
              reason: `触发源：${trigger}`,
              outcome: 'pending',
              by: 'auto-continue',
            })
            return {
              allowed: false,
              skipped: 'pending-approval',
              approvalId: apr && apr.id,
              taskId: ledgerId,
              logMessage: `L2 参谋模式：已提交断线恢复逐项授权弹窗（${trigger}）`,
            }
          }
          let l3TaskId = ''
          mutateChiefState((s) => {
            const w = ensureWorkspace(s, key)
            const entry = upsertTaskLedgerOnWs(w, {
              kind: 'auto_continue',
              status: 'running',
              originalText: `[L3 断线自动恢复 · ${trigger}] ${detail ? String(detail).slice(0, 160) : '异常中断自动恢复'}`,
              forcedTarget: 'lead',
              lastReceipt: '已过安全防护与拦截规则核验，准备下发 [EXECUTION_REQUEST]',
            })
            if (entry) l3TaskId = entry.taskId || entry.id
          })
          return { allowed: true, taskId: l3TaskId }
        } catch {
          return { allowed: false, skipped: 'permission-error' }
        }
      },
      resolveRootSessionId: (sid) => resolveRootSessionId(sid) || sid,
      onLog: (sid, msg) => {
        try {
          const rootId = resolveRootSessionId(sid) || sid
          if (!rootId) return
          const file = boardFileFor(rootId)
          withBoardLock(file, () => {
            const board = loadBoard(file)
            pushLog(board, `🔄 断线恢复：${msg}`, 'chief', sid)
            saveBoard(board, file)
          })
          if (String(msg || '').includes('断线恢复已触发')) {
            recordWorkspaceAlertEvent(rootId, {
              kind: 'auto_continue_rescue',
              level: 'info',
              title: '🔄 断流救活已触发恢复',
              body: String(msg).slice(0, 180),
              dedupeKey: `rescue:${rootId}:${Math.floor(Date.now() / 5_000)}`,
            })
          }
        } catch {}
      },
      onRecoveryBlocked: ({ rootId, trigger, skipped, reason }) => {
        try {
          if (!rootId || rootId === 'global') return
          syncPeerDropToWaitingSenders(makeChiefDeps(runtime), {
            droppedRootId: rootId,
            trigger,
            skipped,
            reason: reason || skipped || trigger,
          })
        } catch {}
      },
    })
    deps.hostState.activeAutoContinue = autoContinue
    ctx.effect(() => () => {
      if (deps.hostState.activeAutoContinue === autoContinue) deps.hostState.activeAutoContinue = null
      autoContinue.dispose()
    }, 'dsh-chief: auto-continue cleanup')

    const hostJobsMonitor = createHostJobsMonitor({
      resolveRootSessionId: (sid) => resolveRootSessionId(sid) || sid,
      getKnownOwners: (rootId) => {
        try {
          const rid = String(rootId || '').trim()
          if (!rid || rid === 'global') return []
          const board = boardForSession(boardFileFor(rid))
          const roster = getSubagentRoster(runtime, rid, board) || []
          const owners = [rid]
          for (const a of roster) {
            if (a && a.id) owners.push(String(a.id))
            if (a && a.sessionId) owners.push(String(a.sessionId))
          }
          return [...new Set(owners.filter(Boolean))]
        } catch {
          return []
        }
      },
      isSessionActive: sid => {
        if (!isSessionActive(sid)) return false
        const cfg = resolveWorkspaceConfig(loadChiefState(), sid)
        return !cfg.stopped && cfg.paceMode !== 'stopped'
      },
      onJobSettled: (job) => {
        try {
          if (!job || !job.rootId) return
          const file = boardFileFor(job.rootId)
          withBoardLock(file, () => {
            const board = loadBoard(file)
            const exitStr = job.exitCode !== null ? `exit=${job.exitCode}` : (job.status || 'settled')
            const artPart = job.artifactPath ? `, 产物: ${job.artifactPath}` : ''
            pushLog(board, `📡 后台任务已结束：${job.label} (${exitStr}${artPart})`, 'chief', job.sessionId || job.rootId)
            saveBoard(board, file)
          })
        } catch {}
      },
      onJobEvent: (eventType, job) => {
        try {
          if (!job || !job.rootId || !isSessionActive(job.rootId)) return
          const isEphemeralShellJob = !job.delegationId && /^(?:pwsh|powershell|bash|sh|cmd)-[a-f0-9]{8,}$/i.test(String(job.jobId || ''))
          if (isEphemeralShellJob) return
          deps.waitingCenter?.recordJobEvent?.(job.rootId, { eventType, job })
        } catch {}
      },
    })
    deps.hostState.hostJobsMonitor = hostJobsMonitor
    if (!deps.hostState.cancelFence) deps.hostState.cancelFence = createCancelFenceRegistry()
    if (!deps.hostState.deliveryIdempotency) deps.hostState.deliveryIdempotency = createIdempotentDeliveryRegistry()
    hostJobsMonitor.attachToContext(ctx)
    ctx.effect(() => () => {
      if (deps.hostState.hostJobsMonitor === hostJobsMonitor) deps.hostState.hostJobsMonitor = null
      hostJobsMonitor.dispose()
    }, 'dsh-chief: host jobs monitor cleanup')

    ctx.inject(['llm'], llmCtx => {
      let ownLlm = null
      try {
        ownLlm = (llmCtx && typeof llmCtx.get === 'function' ? llmCtx.get('llm') : null)
          || (llmCtx && llmCtx.llm)
          || null
      } catch {}
      if (ownLlm) deps.hostState.activeLlm = ownLlm
      llmCtx.effect(() => () => {
        if (deps.hostState.activeLlm === ownLlm) deps.hostState.activeLlm = null
      }, 'dsh-chief: chief llm service')
    })
    if (typeof ctx.on === 'function') {
      ctx.effect(() => {
        const d1 = ctx.on('llm/adapters-updated', () => invalidateChiefModelCatalog())
        const d2 = ctx.on('settings/document-updated', () => invalidateChiefModelCatalog())
        const handleWorkflowEvent = (payload) => {
          try {
            const sid = String((payload && (payload.sessionId || payload.rootId || payload.conversationId || (payload.session && payload.session.id))) || '')
            const rootId = sid ? (resolveRootSessionId(sid) || sid) : ''
            if (!rootId || !isSessionActive(rootId)) return
            if (deps.receipts && typeof deps.receipts.recordWorkflowReview === 'function') {
              const wfCwd = getSessionCwd(runtime, rootId)
              const repoPol = wfCwd ? loadRepoChiefPolicy(wfCwd) : null
              const activePol = repoPol && !repoPol.blocked && repoPol.policy ? repoPol.policy : undefined
              deps.receipts.recordWorkflowReview(rootId, payload, activePol)
              const revSrc = (payload && payload.review && typeof payload.review === 'object') ? payload.review : payload
              const revTaskId = String((revSrc && (revSrc.delegationId || revSrc.taskId)) || (payload && (payload.delegationId || payload.taskId)) || '').trim()
              if (revTaskId && deps.waitingCenter && typeof deps.waitingCenter.recordReviewSettled === 'function') {
                const rawVerdict = String((revSrc && (revSrc.verdict || revSrc.status)) || (payload && (payload.verdict || payload.status)) || 'unknown').trim()
                deps.waitingCenter.recordReviewSettled(rootId, {
                  delegationId: revTaskId,
                  attempt: Number(revSrc?.attempt ?? payload?.attempt) || undefined,
                  artifactVersion: Number((revSrc && revSrc.artifactVersion) || (payload && payload.artifactVersion)) || 0,
                  verdict: rawVerdict,
                  evidence: String((revSrc && (revSrc.summary || revSrc.reason || revSrc.evidence)) || '').slice(0, 220),
                  proofRequest: String((revSrc && revSrc.proofRequest) || '').slice(0, 220),
                  consultId: String((revSrc && (revSrc.reviewId || revSrc.runId || revSrc.executionId)) || '').slice(0, 80),
                })
              }
              const wfId = String((revSrc && revSrc.workflowId) || (payload && payload.workflowId) || 'default').trim()
              const wfRunId = String((revSrc && (revSrc.runId || revSrc.executionId)) || (payload && (payload.runId || payload.executionId)) || '').trim()
              const wfStage = String((revSrc && revSrc.stage) || 'code').trim() || 'code'
              const roundCheck = trackMutualReviewRound(`${rootId}:${wfId}:${wfRunId}:${wfStage}`, {
                kind: wfStage === 'repair' ? 'repair' : 'code',
                limits: mergeRepoPolicyLimits({}, activePol),
              })
              if (roundCheck && roundCheck.tripped) {
                const bFile = boardFileFor(rootId)
                withBoardLock(bFile, () => {
                  const b = loadBoard(bFile)
                  pushLog(b, `🛑 外部 Workflow 评审/返工轮次触及熔断上限 (${roundCheck.round}/${roundCheck.limit})，建议由人工拍板`, 'guard', rootId)
                  saveBoard(b, bFile)
                })
              }
            }
          } catch {}
        }
        const d3 = ctx.on('workflow/review-completed', handleWorkflowEvent)
        const d4 = ctx.on('workflow/settled', handleWorkflowEvent)
        const d5 = ctx.on('review/verdict', handleWorkflowEvent)
        return () => {
          if (typeof d1 === 'function') d1()
          if (typeof d2 === 'function') d2()
          if (typeof d3 === 'function') d3()
          if (typeof d4 === 'function') d4()
          if (typeof d5 === 'function') d5()
        }
      }, 'dsh-chief: model catalog invalidation listeners')
    }

  return {
    extensionBus,
    isExplicitStopped,
    isRootStopped,
    isSessionActive,
    autoContinue,
    hostJobsMonitor,
  }
}
