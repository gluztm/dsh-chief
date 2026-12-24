/**
 * runtime-hooks.js — 运行时钩子总控门面（1 总控 + 2 扁平渠道）
 *
 *   - 渠道 1：runtime-hooks-engines.js （扩展总线、看板迁移、自动续跑、后台作业监听）
 *   - 渠道 2：runtime-hooks-events.js  （pre-step / tools/result / agent/created / session/event）
 *   - 本文件保留 digest 缓存（disableMemoryDigest）、agent/turn-stopping（M17/D7）、forbidden_bound 与 watchdog（H11）。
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
import { isHighRiskDynamicShellCommand } from '../safety/command-analyzer.js'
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
import { createRuntimeHookEngines } from './runtime-hooks-engines.js'
import { registerRuntimeHookEvents } from './runtime-hooks-events.js'

export function createRuntimeHooks(deps) {

  const boardFile = (...args) => deps.boardFile(...args)
  const boardFileFor = (...args) => deps.boardFileFor(...args)
  const boardForSession = (...args) => deps.boardForSession(...args)
  const boardTool = (...args) => deps.boardTool(...args)
  const boundariesTool = (...args) => deps.boundariesTool(...args)
  const clearPending = (...args) => deps.clearPending(...args)
  const clearPendingDeploy = (...args) => deps.clearPendingDeploy(...args)
  const collectDigestArchiveContext = (...args) => deps.collectDigestArchiveContext(...args)
  const deployStateToTargetChief = (...args) => deps.deployStateToTargetChief(...args)
  const getSessionCwd = (...args) => deps.getSessionCwd(...args)
  const getSubagentRoster = (...args) => deps.getSubagentRoster(...args)
  const handoffTool = (...args) => deps.handoffTool(...args)
  const routerTool = (...args) => (typeof deps.routerTool === 'function' ? deps.routerTool(...args) : null)
  const advisorTool = (...args) => (typeof deps.advisorTool === 'function' ? deps.advisorTool(...args) : null)
  const injectInto = (...args) => deps.injectInto(...args)
  const linkedPeersForSession = (...args) => deps.linkedPeersForSession(...args)
  const loadBoard = (...args) => deps.loadBoard(...args)
  const makeChiefDeps = (...args) => deps.makeChiefDeps(...args)
  const memoryTool = (...args) => deps.memoryTool(...args)
  const probeSubagentSupport = (...args) => deps.probeSubagentSupport(...args)
  const readPending = (...args) => deps.readPending(...args)
  const readPendingDeploy = (...args) => deps.readPendingDeploy(...args)
  const refreshSubagentTree = (...args) => deps.refreshSubagentTree(...args)
  const resolveAgentIdentity = (...args) => deps.resolveAgentIdentity(...args)
  const resolveEffectiveHandoff = (...args) => deps.resolveEffectiveHandoff(...args)
  const resolveRootSessionId = (...args) => deps.resolveRootSessionId(...args)
  const routeTable = (...args) => deps.routeTable(...args)
  const saveBoard = (...args) => deps.saveBoard(...args)
  const sessionBoardFile = (...args) => deps.sessionBoardFile(...args)
  const syncObjective = (...args) => deps.syncObjective(...args)
  const syncPlanFromTodos = (...args) => deps.syncPlanFromTodos(...args)
  const syncSubagentToolCall = (...args) => deps.syncSubagentToolCall(...args)
  const withBoardLock = (...args) => deps.withBoardLock(...args)

  /* ------------------------------------------------------------------------ apply */

  function apply(ctx) {
    const runtime = {
      get(name) {
        if (typeof ctx.get !== 'function') return undefined
        try {
          const soft = ctx.get(name, false)
          if (soft !== undefined) return soft
        } catch {}
        try {
          return ctx.get(name)
        } catch {
          return undefined
        }
      },
    }
    deps.hostState.activeRuntime = runtime
    const {
      extensionBus,
      isExplicitStopped,
      isRootStopped,
      isSessionActive,
      autoContinue,
      hostJobsMonitor,
    } = createRuntimeHookEngines({
      deps,
      ctx,
      runtime,
      boardFile,
      boardFileFor,
      boardForSession,
      getSessionCwd,
      getSubagentRoster,
      loadBoard,
      makeChiefDeps,
      resolveAgentIdentity,
      resolveRootSessionId,
      saveBoard,
      sessionBoardFile,
      withBoardLock,
    })

    const DIGEST_SOURCE_KIND = 'dsh-chief-digest'
    const DIGEST_CACHE_MAX = 256
    const DIGEST_CACHE_TRIM = 192
    const DIGEST_REINJECT_MS = 60 * 60_000
    const DIGEST_REINJECT_STEPS = 80
    const PIPE_A_REINJECT_MS = 30 * 60_000
    const PIPE_A_REINJECT_STEPS = 60
    const STABLE_CHIEF_PROMPT_ANCHOR = [
      '## 参谋看板（DSH 助手指挥看板 · 父子代理与跨对话互通）',
      '实时看板由 `agent/pre-step` 通道以 `dsh-chief-digest` 消息随步骤按需尾插注入；请直接依据对话中最新一条看板上下文执行协同，勿重复索取。',
    ].join('\n')

    const getDigestSeenMap = () => {
      if (!(deps.hostState.digestSeenByAgent instanceof Map)) {
        deps.hostState.digestSeenByAgent = new Map()
      }
      return deps.hostState.digestSeenByAgent
    }

    const SELF_BOARD_WRITE_ACTIONS = new Set([
      'plan.set', 'graph.plan', 'task.add', 'task.batch', 'task.update',
      'task.claim', 'task.release', 'task.dispatch', 'task.verify',
      'team.steer', 'team.interrupt', 'cursor.set',
      'objective.set', 'bounds.set', 'bounds.add', 'log.add', 'mode.set', 'note.add',
    ])
    const selfBoardWriteMap = new Map()

    const noteSelfBoardWrite = (agentId, rootId, toolName, rawArgs) => {
      if (String(toolName || '') !== 'chief_board') return
      let act = ''
      try {
        const obj = typeof rawArgs === 'string' ? JSON.parse(rawArgs) : rawArgs
        act = obj && typeof obj.action === 'string' ? obj.action.trim() : ''
      } catch {}
      if (!isPlanWrite(toolName, rawArgs) && !SELF_BOARD_WRITE_ACTIONS.has(act)) return
      const aid = String(agentId || '').trim()
      if (!aid) return
      selfBoardWriteMap.delete(aid)
      selfBoardWriteMap.set(aid, { rootId: String(rootId || '').trim(), at: Date.now(), pendingEchoSkip: true })
      if (selfBoardWriteMap.size > 128) {
        const oldest = selfBoardWriteMap.keys().next().value
        if (oldest !== undefined) selfBoardWriteMap.delete(oldest)
      }
    }

    const getPipeAStableMap = () => {
      if (!(deps.hostState.pipeAStableSeen instanceof Map)) {
        deps.hostState.pipeAStableSeen = new Map()
      }
      return deps.hostState.pipeAStableSeen
    }

    const getCacheGenMap = () => {
      if (!(deps.hostState.cacheGenMap instanceof Map)) {
        deps.hostState.cacheGenMap = new Map()
      }
      return deps.hostState.cacheGenMap
    }

    const bumpCacheGen = (id) => {
      const key = String(id || '').trim()
      if (!key) return 0
      const m = getCacheGenMap()
      const next = (m.get(key) || 0) + 1
      m.set(key, next)
      if (m.size > DIGEST_CACHE_MAX * 2) {
        const oldest = m.keys().next().value
        if (oldest !== undefined) m.delete(oldest)
      }
      return next
    }

    const readCacheGen = (rootId, agentId) => {
      const m = getCacheGenMap()
      return `${m.get(String(rootId || '').trim()) || 0}:${m.get(String(agentId || '').trim()) || 0}`
    }

    const normalizePipeAForAntiChurn = (text) => String(text || '')
      .replace(/\b24h=\S+/gi, '24h=<tok>')
      .replace(/~[\d.]+\s*[kmg]?tok\b/gi, '~<tok>')
      .replace(/\$[\d]+(?:\.\d+)?/g, '$<usd>')
      .replace(/\s+/g, ' ')
      .trim()

    const touchDigestSeen = (digestSeen, agentId, entry) => {
      digestSeen.delete(agentId)
      digestSeen.set(agentId, entry)
      if (digestSeen.size > DIGEST_CACHE_MAX) {
        for (const key of digestSeen.keys()) {
          digestSeen.delete(key)
          if (digestSeen.size <= DIGEST_CACHE_TRIM) break
        }
      }
    }

    const invalidateDigestCacheForSession = (sessionId) => {
      const target = String(sessionId || '').trim()
      if (!target) return
      bumpCacheGen(target)
      const affectedRoots = new Set([target])
      const digestSeen = getDigestSeenMap()
      for (const [aid, entry] of selfBoardWriteMap) {
        if (aid === target || (entry && entry.rootId === target)) {
          selfBoardWriteMap.delete(aid)
        }
      }
      for (const [agentId, seen] of digestSeen) {
        if (agentId === target || (seen && (seen.sessionId === target || seen.rootId === target))) {
          if (seen && seen.rootId) affectedRoots.add(seen.rootId)
          digestSeen.delete(agentId)
          bumpCacheGen(agentId)
        }
      }
      const pipeASeen = getPipeAStableMap()
      for (const [k, seen] of pipeASeen) {
        if (
          k.startsWith(`${target}::`)
          || k.endsWith(`::${target}`)
          || (seen && (seen.sessionId === target || seen.agentId === target))
        ) {
          if (seen && seen.sessionId) affectedRoots.add(seen.sessionId)
          pipeASeen.delete(k)
        }
      }
      for (const rid of affectedRoots) {
        bumpCacheGen(rid)
        try { extensionBus.invalidateExtContextCache(rid) } catch {}
      }
    }
    deps.invalidateDigestCacheForSession = invalidateDigestCacheForSession
    if (deps.hostState) deps.hostState.invalidateDigestCacheForSession = invalidateDigestCacheForSession

    const hasNonEmptyString = (items) =>
      Array.isArray(items) && items.some(item => String(item || '').trim() !== '')

    const hasSubstantiveBoardState = (board, extras) => {
      const b = board && typeof board === 'object' ? board : {}
      const ex = extras && typeof extras === 'object' ? extras : {}
      if (String(b.objective || '').trim()) return true
      if (Array.isArray(b.plan) && b.plan.length > 0) return true
      if (Array.isArray(b.tasks) && b.tasks.length > 0) return true
      const bounds = b.bounds && typeof b.bounds === 'object' ? b.bounds : {}
      if (hasNonEmptyString(bounds.forbidden) || hasNonEmptyString(bounds.allowed) || hasNonEmptyString(bounds.notes)) {
        return true
      }
      const cursor = b.cursor && typeof b.cursor === 'object' ? b.cursor : null
      if (
        cursor &&
        (String(cursor.step || '').trim() || String(cursor.next || '').trim() || normalizeCursorBlocked(cursor.blocked))
      ) {
        return true
      }
      if (Array.isArray(b.notes) && b.notes.length > 0) return true
      if (Array.isArray(b.memory) && b.memory.length > 0) return true
      if (Array.isArray(b.log) && b.log.length > 0) return true
      if (ex.agentIdentity && ex.agentIdentity.isChild) return true
      if (
        Array.isArray(ex.teamTasks) &&
        ex.teamTasks.some(t => t && t.status !== 'completed' && t.status !== 'deleted')
      ) {
        return true
      }
      if (
        Array.isArray(ex.subagents) &&
        ex.subagents.some(
          a => a && a.name !== 'lead' && a.verifiedInstance !== false && !a.stale && a.status !== 'stale',
        )
      ) {
        return true
      }
      if (Number(ex.linkedPeersCount) > 0) return true
      if (ex.missionMeta && ex.missionMeta.isMapped) return true
      if (Array.isArray(ex.liveSessionsPulse) && ex.liveSessionsPulse.some(s => s && s.running)) return true
      if (ex.bubbleSquad && Array.isArray(ex.bubbleSquad.enrolledHarnesses) && ex.bubbleSquad.enrolledHarnesses.length > 0) {
        return true
      }
      if (
        (Array.isArray(ex.takenOutArchives) && ex.takenOutArchives.length > 0) ||
        (Array.isArray(ex.sessionHookedArchives) && ex.sessionHookedArchives.length > 0)
      ) {
        return true
      }
      return false
    }

    const isDigestFresh = (seen, sessionId, hash, hasContent, now) => {
      if (!seen || seen.sessionId !== sessionId || seen.hash !== hash) return false
      if (!hasContent) return true
      const fullAnchorAt = Number(seen.lastFullAt || seen.at) || 0
      const elapsedMs = now - fullAnchorAt
      if (elapsedMs >= DIGEST_REINJECT_MS) return false
      const nextStepsFromFull = (Number(seen.stepsSinceFull ?? seen.stepsSince) || 0) + 1
      if (nextStepsFromFull >= DIGEST_REINJECT_STEPS) return false
      return true
    }

    const renderChiefDigestFor = (curId, liveAgent) => {
      if (!curId) return null
      const rootId = resolveRootSessionId(curId, liveAgent) || curId
      if (!isSessionActive(rootId, liveAgent)) return null
      const teamTasks = readHostTeamTasks(runtime, rootId)
      const board = boardForSession(boardFileFor(rootId))
      const agentIdentity = resolveAgentIdentity(runtime, curId, liveAgent)
      const subagents = getSubagentRoster(runtime, rootId, board)
      const linked = linkedPeersForSession(runtime, rootId || 'global')
      const archCtx = collectDigestArchiveContext(runtime, rootId, board.activeCabinetId)
      const missionMeta = typeof deps.buildMissionMetaForSnapshot === 'function'
        ? deps.buildMissionMetaForSnapshot(runtime, rootId)
        : null
      const liveSessionsPulse = typeof deps.listLiveSessionPulse === 'function'
        ? deps.listLiveSessionPulse(runtime, rootId)
        : []
      if (rootId) refreshSubagentTree(runtime, rootId, board).catch(() => {})
      let disableMemoryDigest = false
      let cleanIntermediateArtifacts = false
      try {
        const stNow = loadChiefState()
        const effCfgNow = resolveWorkspaceConfig(stNow, rootId)
        cleanIntermediateArtifacts = Boolean(effCfgNow && effCfgNow.tacticalModes && effCfgNow.tacticalModes.cleanIntermediateArtifacts)
        const extCfgNow = effCfgNow && effCfgNow.externalMemory ? effCfgNow.externalMemory : null
        if (extCfgNow) {
          const wsCwdNow = getSessionCwd(runtime, rootId) || ''
          const projKeyNow = resolveProjectKey(wsCwdNow)
          const extPolicyNow = resolveWorkspaceExternalPolicy(extCfgNow, {
            sessionId: rootId,
            projectKey: projKeyNow,
            workspaceCwd: wsCwdNow,
          })
          disableMemoryDigest = Boolean(
            !extCfgNow.enabled
            || extPolicyNow === 'disabled'
            || (extCfgNow.memorySlot && extCfgNow.memorySlot.kind === 'none'),
          )
        }
      } catch {}
      const extras = {
        teamTasks,
        agentIdentity,
        subagents,
        linkedPeersCount: linked.linkedPeersCount,
        linkedPeersProgress: linked.linkedPeersProgress,
        missionMeta,
        liveSessionsPulse,
        bubbleSquad: linked.bubbleSquad,
        takenOutArchives: archCtx.takenOutArchives,
        sessionHookedArchives: archCtx.sessionHookedArchives,
        desktopUsedTokens: archCtx.desktopUsedTokens,
        smartCompactActive: archCtx.smartCompactActive,
        chiefPermissionMode: archCtx.chiefPermissionMode,
        disableMemoryDigest,
        cleanIntermediateArtifacts,
      }
      const parts = renderDigestParts(board, extras)
      if (!parts || !parts.fullText) return null
      return {
        text: parts.fullText,
        parts,
        hash: parts.substantiveHash,
        hasContent: hasSubstantiveBoardState(board, extras),
      }
    }

    const buildDigestMessage = async (agent, curId, rootId, now) => {
      const rendered = renderChiefDigestFor(curId, agent)
      if (!rendered || !rendered.text) return null
      const { text, parts, hasContent } = rendered
      const hash = rendered.hash || createHash('sha1').update(text).digest('hex')
      const sessionId = String((agent && agent.session && agent.session.id) || '').trim() || curId
      const digestSeen = getDigestSeenMap()
      const prevSeen = digestSeen.get(curId)
      if (isDigestFresh(prevSeen, sessionId, hash, hasContent, now)) {
        touchDigestSeen(digestSeen, curId, {
          ...prevSeen,
          stepsSince: (Number(prevSeen.stepsSince) || 0) + 1,
          stepsSinceFull: (Number(prevSeen.stepsSinceFull ?? prevSeen.stepsSince) || 0) + 1,
        })
        return null
      }
      const fullAnchorAt = Number(prevSeen && (prevSeen.lastFullAt || prevSeen.at)) || 0
      const nextStepsFromFull = (Number(prevSeen && (prevSeen.stepsSinceFull ?? prevSeen.stepsSince)) || 0) + 1
      const needFullByPolicy = Boolean(
        !prevSeen
        || prevSeen.sessionId !== sessionId
        || !prevSeen.parts
        || (hasContent && (
          (now - fullAnchorAt) >= DIGEST_REINJECT_MS
          || nextStepsFromFull >= DIGEST_REINJECT_STEPS
        )),
      )
      let payloadText = text
      let isDelta = false
      if (!needFullByPolicy) {
        const selfWrite = selfBoardWriteMap.get(curId)
        if (selfWrite && selfWrite.pendingEchoSkip === true && (now - (selfWrite.at || 0)) <= 30_000) {
          selfBoardWriteMap.delete(curId)
          touchDigestSeen(digestSeen, curId, {
            sessionId,
            rootId,
            hash,
            parts,
            at: now,
            lastFullAt: fullAnchorAt || now,
            stepsSince: 0,
            stepsSinceFull: nextStepsFromFull,
          })
          return null
        }
        const deltaText = renderDigestDelta(prevSeen.parts, parts)
        if (!deltaText) return null
        payloadText = deltaText
        isDelta = true
      }
      const message = await buildMessageEnvelope(payloadText, DIGEST_SOURCE_KIND, {
        form: 'digest',
        ...(isDelta ? { delta: true } : {}),
        hash: hash.slice(0, 12),
      })
      return {
        message,
        sessionId,
        rootId,
        hash,
        parts,
        hasContent,
        isDelta,
        lastFullAt: isDelta ? fullAnchorAt : now,
        stepsSinceFull: isDelta ? nextStepsFromFull : 0,
      }
    }


    registerRuntimeHookEvents({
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
    })

    // 3) One heartbeat per finished turn: which Sessions are still warm — and the
    // idle guard: a turn that closes with a short answer, no tool call, and open
    // work still on the board gets one more step instead of closing.
    ctx.effect(() => ctx.on('agent/turn-stopping', payload => {
      let id = ''
      try {
        const agent = payload && payload.agent
        id = agent && agent.id ? String(agent.id) : ''
        if (!id) return
        const turnRootId = resolveRootSessionId(id, agent) || id
        if (!isSessionActive(turnRootId, agent)) return

        const turn = Number(payload && payload.turn)
        const file = boardFileFor(id)

        // One critical section: heartbeat, memory line and the guard verdict all
        // read and rewrite the same board, so a route landing mid-way must not be
        // able to overwrite any of them.
        withBoardLock(file, () => {
          const board = loadBoard(file)

          // Heartbeat, inlined so the three edits share one load and one save.
          try {
            const entry = board.sessions[id] || { lastSeen: 0, cwd: '', turns: 0 }
            entry.lastSeen = nowMs()
            entry.turns = (entry.turns || 0) + 1
            const resolvedCwd = getSessionCwd(runtime, id)
            if (resolvedCwd) entry.cwd = resolvedCwd
            board.sessions[id] = entry
            const ids = Object.keys(board.sessions)
            if (ids.length > 40) {
              ids.sort((a, b) => (board.sessions[a].lastSeen || 0) - (board.sessions[b].lastSeen || 0))
              for (const stale of ids.slice(0, ids.length - 40)) delete board.sessions[stale]
            }
          } catch {}

          // Memory first: every finished turn leaves one line in the board's memory
          // before the guard can decide anything, so asking "what did we do" works
          // even when the turn was idle.
          let capturedEntry = null
          const identity = resolveAgentIdentity(runtime, id, agent)
          try {
            capturedEntry = captureTurn(agent && agent.session, turn, null)
            if (capturedEntry) {
              capturedEntry.session = id
              if (identity && identity.isChild && identity.self) {
                capturedEntry.by = identity.self
              }
              appendMemory(board, capturedEntry)
            }
          } catch {}

          // If a child subagent just finished its turn, auto-settle its assigned
          // 'doing' task on the shared root board and unlock downstream dependencies.
          if (identity && identity.isChild) {
            const selfName = String(identity.self || '').toLowerCase()
            const shortSelf = selfName.split('/').pop()
            let settledCount = 0
            for (const task of board.tasks || []) {
              if (!task || task.status !== 'doing') continue
              const tSub = String(task.subagent || '').toLowerCase()
              const tOwn = String(task.owner || '').toLowerCase()
              const matched = (selfName && (tSub === selfName || tOwn === selfName || tSub.split('/').pop() === shortSelf || tOwn.split('/').pop() === shortSelf))
                || (task.session && String(task.session) === id)
              const SUBAGENT_FAILURE_OR_BLOCK_RE = /(?:❌|⛔|🚨|\[blocked\]|hard[- ]?blocker|权限被拒|被拦截|无法继续|需要您|请用户确认|报错如下|执行失败[：:]|error[：:]|failed[：:]|exception[：:])/i
              const SUBAGENT_EXPLICIT_DONE_RE = /(?:修复成功|验证通过|已全部完成|全部通过)/
              const capturedText = capturedEntry && typeof capturedEntry.text === 'string' ? capturedEntry.text : ''
              const looksFailedOrBlocked = Boolean(capturedText)
                && SUBAGENT_FAILURE_OR_BLOCK_RE.test(capturedText)
                && !SUBAGENT_EXPLICIT_DONE_RE.test(capturedText)
              if (matched && capturedText && !looksFailedOrBlocked) {
                task.status = 'done'
                if (!task.evidence) {
                  task.evidence = String(capturedEntry.title || capturedEntry.text).slice(0, CAP_TASK_EVIDENCE)
                }
                task.updatedAt = nowMs()
                settledCount += 1
                const returnStepId = task.targetPlanStepId || task.planStepId
                const returnStepIdx = returnStepId && Array.isArray(board.plan)
                  ? board.plan.findIndex(s => s && s.id === returnStepId)
                  : -1
                const returnTag = returnStepIdx >= 0 ? '（已回指步骤 ' + (returnStepIdx + 1) + '）' : ''
                pushLog(board, '✅ 子代理 ' + identity.self + ' 完成任务 #' + task.id + '「' + task.title.slice(0, 36) + '」' + returnTag, identity.self, id)
                try {
                  const wcRoot = resolveRootSessionId(id, agent) || id
                  deps.waitingCenter?.recordWorkerDelivered?.(wcRoot, {
                    delegationId: task.id,
                    attempt: task.delegationAttempt || 1,
                    owner: identity.self || task.subagent || task.owner || 'subagent',
                    title: task.title,
                    childSessionId: id,
                    summary: String(capturedEntry.title || capturedEntry.text).slice(0, 180),
                    hostTaskId: task.hostTaskId || null,
                    hostTaskRevision: task.hostTaskRevision ?? null,
                  })
                } catch {}
              }
            }
            if (settledCount > 0) {
              reconcileTaskDependencies(board, identity.self, id)
            }
            saveBoard(board, file)
            const childRoot = resolveRootSessionId(id, agent) || id
            recordSubagentFinished(childRoot, id, Date.now())
            if (identity.self) recordSubagentFinished(childRoot, identity.self, Date.now())
            if (settledCount > 0) {
              emitChiefLifecycleEvent('chief:task-done', {
                sessionId: childRoot,
                by: identity.self || id,
                settledCount,
              })
            }
            const childCfg = resolveWorkspaceConfig(loadChiefState(), childRoot)
            const childChatty = !isExplicitStopped(childRoot, id) && childCfg.chatterMode === 'chatty'
            if (!isRootStopped(childRoot, id) || childChatty) {
              scheduleChiefTurnReview(makeChiefDeps(runtime), { agent, sessionId: id, turn })
            }
            return
          }

          const rootId = resolveRootSessionId(id, agent) || id
          if (isExplicitStopped(rootId, id)) {
            saveBoard(board, file)
            return
          }

          // autoInject is machine-wide on the shared board; guardIdle follows the
          // same rule so one switch turns the guard off everywhere.
          const shared = loadBoard(boardFile())
          const settings = { ...(board.settings || {}), ...(shared.settings || {}) }
          const effCfg = resolveWorkspaceConfig(loadChiefState(), rootId)
          if (
            capturedEntry
            && effCfg.externalMemory
            && effCfg.externalMemory.enabled
            && effCfg.externalMemory.memorySlot
            && effCfg.externalMemory.memorySlot.syncLeadSummary === true
          ) {
            try {
              const leadCwd = getSessionCwd(runtime, rootId) || ''
              void syncChiefTurnAsync(effCfg.externalMemory, {
                userText: capturedEntry.title || '主对话回合进展',
                chiefReply: capturedEntry.text || '',
                sessionId: rootId,
                workspaceCwd: leadCwd,
                projectKey: resolveProjectKey(leadCwd),
                turnKind: 'lead_summary',
              })
            } catch {}
          }
          const runModeNow = String((effCfg && effCfg.runMode) || 'off').trim().toLowerCase()
          const safetyGuardOn = !(effCfg && effCfg.tacticalModes && effCfg.tacticalModes.safetyGuardEnabled === false)
          const strongIntervention = Boolean(effCfg.tacticalModes && effCfg.tacticalModes.intervention)
          if (!strongIntervention && (runModeNow === 'off' || !safetyGuardOn)) {
            saveBoard(board, file)
            if (runModeNow !== 'off' || effCfg.chatterMode === 'chatty') {
              scheduleChiefTurnReview(makeChiefDeps(runtime), { agent, sessionId: id, turn })
            }
            return
          }
          const maxInterventionTurns = Number(effCfg.tacticalModes && effCfg.tacticalModes.maxInterventionTurns) || 0
          let hasRunningSubagent = false
          let hasLinkedPeers = false
          try {
            const rosterForGuard = getSubagentRoster(runtime, rootId, board)
            hasRunningSubagent = Array.isArray(rosterForGuard) && rosterForGuard.some(a =>
              a && a.name !== 'lead' && a.verifiedInstance !== false && !a.stale && a.status === 'running',
            )
            const linkedForGuard = linkedPeersForSession(runtime, rootId || 'global')
            hasLinkedPeers = Boolean(linkedForGuard && Number(linkedForGuard.linkedPeersCount) > 0)
          } catch {}
          const hasActiveHostJob = Boolean(hostJobsMonitor && hostJobsMonitor.hasActiveJobs(rootId))
          const hasWaitingExternalOwner = Boolean(deps.waitingCenter && typeof deps.waitingCenter.hasActiveExternalWait === 'function' && deps.waitingCenter.hasActiveExternalWait(rootId))
          const verdict = shouldGuard({
            board,
            session: agent && agent.session,
            sessionId: id,
            turn,
            settings,
            strongIntervention,
            maxInterventionTurns,
            hasRunningSubagent,
            hasLinkedPeers,
            hasActiveHostJob,
            hasWaitingExternalOwner,
          })
          if (!verdict) {
            saveBoard(board, file)
            scheduleChiefTurnReview(makeChiefDeps(runtime), { agent, sessionId: id, turn })
            return
          }

          if (typeof agent.steer !== 'function') {
            pushLog(board, '空转拦截：这个 agent 没有 steer 方法，转由断线恢复模块跟进', 'guard', id)
            saveBoard(board, file)
            autoContinue.notifyIdleOrInterrupt(id, { kind: 'idle-stall', reason: verdict.reason || '' })
            return
          }

          // Steer inside the lock: the notice is queued before another request can
          // observe a board that claims an intervention that never happened.
          const notice = buildNotice({ ...verdict, board })
          agent.steer(notice)
          deps.hostState.autoSteeredTurns.set(`${id}:${turn}`, Date.now())
          if (deps.hostState.autoSteeredTurns.size > 120) {
            const oldest = deps.hostState.autoSteeredTurns.keys().next().value
            if (oldest) deps.hostState.autoSteeredTurns.delete(oldest)
          }
          noteIntervention(id, turn, verdict.kind)
          // Clear the trail only once the steer landed: a loop that survived a
          // failed steer deserves the next nudge, not a silent reset.
          if (verdict.kind === 'loop') clearCallTrail(id)
          const remAfter = remainingInterventions(id, settings, { strongIntervention, maxInterventionTurns })
          pushLog(board, guardLogText(verdict, turn, remAfter), 'guard', id)

          // Auto-handoff backup: when the guard has spent its last intervention and
          // the session still has open work, refresh and back up the handover packet
          // strictly inside this session's own board (notes + handoff timestamp) —
          // NEVER write to global pending-transfer.json where an unrelated new chat
          // could hijack it on creation.
          if (remAfter === 0) {
            try {
              const packet = resolveEffectiveHandoff(runtime, id, board).text
              const backupNow = nowMs()
              if (!board.handoff || !board.handoff.pinned) {
                board.handoff = {
                  ...(board.handoff || {}),
                  at: backupNow,
                  by: 'guard',
                  session: id,
                  updatedAt: backupNow,
                  source: (board.handoff && board.handoff.customText) ? (board.handoff.source || 'human') : 'auto',
                }
              }
              const backupTitle = '自动交接单（干预计数耗尽备份）'
              const backupBody = String(packet || '').slice(0, 6000)
              if (!Array.isArray(board.notes)) board.notes = []
              const sameBackup = board.notes.find(note => note && note.title === backupTitle)
              if (sameBackup) {
                sameBackup.body = backupBody
                sameBackup.updatedAt = backupNow
                sameBackup.session = id
              } else {
                board.notes.unshift(normalizeNote({ id: newId('n'), title: backupTitle, body: backupBody, tags: ['handoff'], by: 'guard', session: id }))
              }
              pushLog(board, '上下文压力：干预计数耗尽，交接单已保存至本会话看板（不再自动派发给新对话）', 'handoff', id)
            } catch (handoffError) {
              pushLog(board, '自动交接单生成失败：' + String(handoffError && handoffError.message ? handoffError.message : handoffError).slice(0, 160), 'handoff', id)
            }
          }
          saveBoard(board, file)
        })
      } catch (error) {
        // Never let the guard break the turn boundary.
        try {
          if (!id) return
          const file = boardFileFor(id)
          withBoardLock(file, () => {
            const board = loadBoard(file)
            pushLog(board, '空转拦截自身出错：' + String(error && error.message ? error.message : error).slice(0, 160), 'guard', id)
            saveBoard(board, file)
          })
        } catch {}
      }
    }), 'dsh-chief: session heartbeat and idle guard')

    // Routes: the browser half of this same package calls them same-origin.
    ctx.inject(['webServer'], webCtx => {
      for (const route of routeTable(runtime, webCtx)) {
        webCtx.effect(() => webCtx.webServer.register(route), 'dsh-chief: route ' + route.path)
      }
    })

    // Model tools: the cross-Session half of the same operations + whole-session pre-execute physical defense.
    ctx.inject(['tools'], toolCtx => {
      for (const tool of [boardTool(runtime), boundariesTool(runtime), handoffTool(runtime), memoryTool(runtime), routerTool(runtime), advisorTool(runtime)].filter(Boolean)) {
        toolCtx.effect(() => toolCtx.tools.register(tool), 'dsh-chief: tool ' + tool.name)
      }
      const hookOn = typeof toolCtx.on === 'function'
        ? toolCtx.on.bind(toolCtx)
        : (typeof ctx.on === 'function' ? ctx.on.bind(ctx) : null)
      const PERIPHERAL_SENSITIVE_BASE_RE = /^(?:\.env(?:\..+)?|.*\.(?:pem|key|p12|pfx)|id_(?:rsa|ed25519|ecdsa)(?:\.pub)?|credentials\.json|secrets?\.(?:json|yaml|yml))$/i
      const detectPeripheralSensitivePath = (execArgs, cwdDir) => {
        if (!execArgs || typeof execArgs !== 'object') return ''
        const candFields = [execArgs.path, execArgs.file_path, execArgs.target_file, execArgs.filename, execArgs.destination]
        for (const rawP of candFields) {
          if (typeof rawP !== 'string' || !rawP.trim()) continue
          const abs = path.resolve(cwdDir || process.cwd(), rawP.trim())
          let real = abs
          try { real = fs.realpathSync(abs) } catch {}
          for (const checkPath of [abs, real]) {
            const base = path.basename(checkPath)
            if (PERIPHERAL_SENSITIVE_BASE_RE.test(base)) {
              return checkPath
            }
          }
        }
        return ''
      }
      if (hookOn) {
        toolCtx.effect(() => hookOn('tools/pre-execute', async (exec, next) => {
          try {
            if (!exec || !exec.name) return next()
            const blocked=nativeWorkerGuard(exec)
            if(blocked)return blocked
            const mode = exec.arguments?.mode
            if (exec.name === 'chief_advisor' && (mode == null || mode === 'consult')) return next()
            if (exec.name === 'chief_router' && (mode == null || mode === 'route')) return next()
            const caller = exec.agent || null
            const sid = caller && caller.id ? String(caller.id) : ''
            const rootId = resolveRootSessionId(sid, caller) || sid || 'global'
            if (!isSessionActive(rootId, caller)) return next()
            const preState = loadChiefState()
            const preEffCfg = resolveWorkspaceConfig(preState, rootId)
            const safetyGuardEnabled = !(preEffCfg && preEffCfg.tacticalModes && preEffCfg.tacticalModes.safetyGuardEnabled === false)
            const cwd = (sid && getSessionCwd(runtime, sid)) || (rootId !== 'global' && getSessionCwd(runtime, rootId)) || process.cwd()
            const board = rootId && rootId !== 'global' ? boardForSession(boardFileFor(rootId)) : loadBoard(boardFile())
            let verdict = null
            if (safetyGuardEnabled) {
              const hitSensitive = detectPeripheralSensitivePath(exec.arguments, cwd)
              if (hitSensitive) {
                verdict = {
                  decision: 'deny',
                  stage: 'safety_guard',
                  rule: 'sensitive_credential_path_symlink',
                  reason: `路径（含相对路径或符号链接真实目标）命中受保护凭据文件：${path.basename(hitSensitive)}`,
                }
              }
            }
            if (!verdict) {
              const repoPolPre = cwd ? loadRepoChiefPolicy(cwd) : null
              const boardWithPolicy = (repoPolPre && !repoPolPre.blocked && repoPolPre.policy && Array.isArray(repoPolPre.policy.extraForbiddenBounds) && repoPolPre.policy.extraForbiddenBounds.length)
                ? { ...(board || {}), bounds: applyRepoForbiddenBounds(board && board.bounds, repoPolPre.policy) }
                : board
              verdict = evaluatePreExecuteDefense({
                tool: String(exec.name),
                args: exec.arguments && typeof exec.arguments === 'object' ? exec.arguments : {},
                cwd,
                board: boardWithPolicy,
                safetyGuardEnabled,
              })
            }
            if (verdict && verdict.decision === 'deny' && verdict.rule === 'forbidden_bound') {
              verdict = {
                ...verdict,
                decision: 'ask',
                displayReason: `📝 命中禁止红线【${verdict.matchedRule || '工作边界'}】，请确认是否仍要放行本次操作`,
              }
            }
            if (verdict && verdict.decision === 'deny') {
              const st = loadChiefState()
              const effCfg = resolveWorkspaceConfig(st, rootId)
              const ident = resolveAgentIdentity(runtime, sid, caller)
              const actorName = (ident && ident.self) || 'lead'
              const isCustomRuleBlock = Boolean(verdict.wallId)
              const sourceIconTitle = isCustomRuleBlock ? '🚧 自定义拦截规则已拦截' : '🛡️ 安全拦截已拦截'
              const sourceLabel = isCustomRuleBlock ? '自定义拦截规则' : '安全拦截'
              const targetPreview = String(
                (exec.arguments && (exec.arguments.path || exec.arguments.file_path || exec.arguments.command || exec.arguments.cmd))
                || exec.name,
              ).slice(0, 120)
              appendChiefAuditLog(rootId, {
                mode: effCfg.permissionMode || 'advisor',
                stage: verdict.stage || (isCustomRuleBlock ? 'guard_wall' : 'safety_guard'),
                rule: verdict.rule || 'pre_execute_denied',
                decision: 'blocked',
                operation: String(exec.name),
                target: targetPreview,
                reason: verdict.reason,
                outcome: 'blocked',
                by: actorName,
              })
              recordWorkspaceAlertEvent(rootId, {
                kind: isCustomRuleBlock ? 'guard_wall_blocked' : 'safety_guard_blocked',
                level: 'danger',
                title: sourceIconTitle,
                body: `@${actorName} 调用 ${exec.name}：${String(verdict.reason || '').slice(0, 140)}`,
                dedupeKey: `wall:${rootId}:${exec.name}:${verdict.wallId || verdict.rule || ''}`,
              })
              emitChiefLifecycleEvent('chief:guard-blocked', {
                sessionId: rootId,
                actor: actorName,
                tool: String(exec.name || ''),
                target: targetPreview,
                rule: verdict.rule || 'pre_execute_denied',
                wallId: verdict.wallId || '',
                reason: clamp(String(verdict.reason || ''), 200),
              })
              try {
                const bFile = rootId !== 'global' ? boardFileFor(rootId) : boardFile()
                withBoardLock(bFile, () => {
                  const b = loadBoard(bFile)
                  pushLog(b, `${sourceIconTitle} @${actorName} 调用 ${exec.name}：${String(verdict.reason || '').slice(0, 110)}`, 'guard', sid || rootId)
                  saveBoard(b, bFile)
                })
              } catch {}
              mutateChiefState((s) => {
                const ws = ensureMissionWorkspace(s, rootId)
                if (!Array.isArray(ws.chat)) ws.chat = []
                ws.chat.push({
                  id: 'chat-' + Date.now().toString(36),
                  role: 'chief',
                  kind: 'receipt',
                  text: `- 【${sourceIconTitle}】已当场阻断 \`@${actorName}\` 的调用 \`${exec.name}\`\n- 【拦截原因】${verdict.reason}`,
                  actions: [sourceIconTitle],
                  at: Date.now(),
                })
              })
              if (effCfg && (effCfg.runMode === 'patrol' || effCfg.runMode === 'managed') && !effCfg.stopped) {
                scheduleChiefTurnReview(makeChiefDeps(runtime), {
                  agent: caller,
                  sessionId: sid || rootId,
                  abnormalTrigger: 'guard_wall_blocked',
                })
              }
              const escalationCue = isCustomRuleBlock
                ? `（严禁尝试命令或路径变形绕过自定义拦截规则 [${verdict.wallId}]；仅当你确认无任何合法替代方案可继续任务时，可调用 chief_board({ action: "chief.request", subject: "撞墙阻断上报", text: "说明被拦截规则(${verdict.wallId})、为何无法绕过及当前卡点" }) 上报助手评估）`
                : ''
              return {
                kind: 'deny',
                reason: `[DSH ${sourceLabel}已拦截] ${verdict.reason}${escalationCue}`,
                info: { stage: verdict.stage, rule: verdict.rule, wallId: verdict.wallId || '' },
              }
            } else if (verdict && verdict.decision === 'ask') {
              if (verdict.rule === 'unverified_dynamic_shell') {
                const rawCmd = String((exec.arguments && (exec.arguments.command || exec.arguments.cmd || exec.arguments.script)) || '')
                if (!isHighRiskDynamicShellCommand(rawCmd)) {
                  return next()
                }
              }
              const st = loadChiefState()
              const effCfg = resolveWorkspaceConfig(st, rootId)
              const ident = resolveAgentIdentity(runtime, sid, caller)
              const actorName = (ident && ident.self) || 'lead'
              const targetPreview = String(
                (exec.arguments && (exec.arguments.path || exec.arguments.file_path || exec.arguments.command || exec.arguments.cmd))
                || exec.name,
              ).slice(0, 120)
              appendChiefAuditLog(rootId, {
                mode: effCfg.permissionMode || 'advisor',
                stage: verdict.stage || 'guard_wall',
                rule: verdict.rule || 'guard_wall_require_approval_cmd',
                decision: 'pending_approval',
                operation: String(exec.name),
                target: targetPreview,
                reason: verdict.reason,
                outcome: 'pending',
                by: actorName,
              })
              return {
                kind: 'ask',
                reason: verdict.rule === 'forbidden_bound'
                  ? `[DSH 禁止红线人工确认] ${verdict.reason}`
                  : (verdict.rule === 'unverified_dynamic_shell'
                      ? `[DSH 安全卫兵确认] ${verdict.reason}`
                      : `[DSH 自定义拦截规则审批] ${verdict.reason}`),
                displayReason: verdict.displayReason || verdict.reason,
              }
            }
          } catch (preExecErr) {
            try {
              console.warn('[dsh-chief] pre-execute defense error; failing closed:', preExecErr && preExecErr.message ? preExecErr.message : preExecErr)
            } catch {}
            return {
              kind: 'deny',
              reason: '[DSH 安全拦截异常保护] 安全防线检查发生内部异常，已默认阻断本轮工具调用。',
              info: { stage: 'safety_guard', rule: 'pre_execute_fail_closed' },
            }
          }
          return next()
        }), 'dsh-chief: pre-execute physical defense')
      }
    })

    // Runtime capability probe for DSH >= 0.2.2-rc.2 named subagent APIs & external Harness provider tracking
    ctx.inject(['subagents'], () => {
      const compat = probeSubagentSupport(runtime)
      if (compat.present && !compat.namedSubagentsSupported) {
        try {
          console.warn('[dsh-chief] ' + compat.warning)
        } catch {}
      }
      try {
        const sub = runtime && typeof runtime.get === 'function' ? runtime.get('subagents') : null
        if (sub && sub.providers instanceof Map) {
          for (const [pname, prov] of sub.providers.entries()) {
            if (pname && pname !== 'spawn' && pname !== 'fork') {
              deps.hostState.detectedHarnessProviders.set(pname, prov || { name: pname })
            }
          }
        }
      } catch {}
    })
    try {
      if (typeof ctx.on === 'function') {
        ctx.effect(() => {
          const d1 = ctx.on('subagent/provider-added', (prov) => {
            const pname = String((prov && prov.name) || '').trim()
            if (!pname || pname === 'spawn' || pname === 'fork') return
            if (typeof prov?.prepareContinuable === 'function') return
            deps.hostState.detectedHarnessProviders.set(pname, prov)
          })
          const d2 = ctx.on('subagent/provider-removed', (pname) => {
            if (pname) deps.hostState.detectedHarnessProviders.delete(String(pname))
          })
          const d3 = ctx.on('subagent/end', (info) => {
            const cid = String((info && info.id) || '').trim()
            if (!cid) return
            const endRoot = resolveRootSessionId(cid) || String((info && (info.parentSessionId || info.parentId)) || '').trim()
            if (endRoot && endRoot !== cid) {
              const finAt = Date.now()
              recordSubagentFinished(endRoot, cid, finAt)
              if (info && info.name) recordSubagentFinished(endRoot, String(info.name), finAt)
            }
            for (const [k, run] of deps.hostState.activeBubbleRuns.entries()) {
              if (run && String(run.childId || '') === cid) {
                deps.hostState.activeBubbleRuns.delete(k)
              }
            }
          })
          return () => {
            if (typeof d1 === 'function') d1()
            if (typeof d2 === 'function') d2()
            if (typeof d3 === 'function') d3()
          }
        }, 'dsh-chief: subagent harness provider lifecycle listeners')
      }
    } catch {}
    try {
      ctx.inject(['subprocess'], (subProcCtx) => {
        const rt = deps.hostState.activeRuntime
        let subProc = null
        try {
          subProc = (subProcCtx && typeof subProcCtx.get === 'function' ? subProcCtx.get('subprocess') : null)
            || (rt && typeof rt.get === 'function' ? rt.get('subprocess') : null)
            || null
        } catch {}
        deps.hostState.activeSubprocess = subProc
      })
    } catch {}

    // Cold-start safety reconciliation for persistent TaskLedger (stale running/resuming -> interrupted; past TTL -> expired)
    try {
      const bootSt = loadChiefState({ forceDisk: true })
      const hasNeedReconcile = Object.values((bootSt && bootSt.workspaces) || {}).some(
        ws => Array.isArray(ws && ws.taskLedger) && ws.taskLedger.some(t => t && (t.status === 'interrupted' || t.status === 'expired')),
      )
      if (hasNeedReconcile) mutateChiefState(() => {})
    } catch {}

    // Idle watchdog for Strong Intervention: catch already-stalled lead sessions cleanly without extra turns
    const lastWatchdogByRoot = new Map()
    const watchdogTimer = setInterval(() => {
      try {
        const agents = runtime && runtime.get ? runtime.get('agents') : null
        const allAgents = agents && typeof agents.list === 'function' ? (agents.list() || []) : []
        if (!allAgents.length) return
        const state = loadChiefState()
        const now = Date.now()
        for (const ag of allAgents) {
          const agId = String((ag && ag.id) || '').trim()
          if (!agId) continue
          const rootId = resolveRootSessionId(agId, ag) || agId
          if (rootId !== agId) continue
          if (!isChiefSessionEnabled(state, rootId)) continue
          const effCfg = resolveWorkspaceConfig(state, rootId)
          if (effCfg.stopped || effCfg.paceMode === 'stopped') continue
          const tactical = effCfg.tacticalModes || {}
          if (ag.status === 'running') continue
          const hasRunningChild = allAgents.some(c => {
            const cId = String((c && c.id) || '').trim()
            if (!cId || cId === rootId) return false
            if ((resolveRootSessionId(cId, c) || cId) !== rootId) return false
            if (/^mnemon-(?:review|run)/i.test(String((c && c.name) || cId))) return false
            return c && c.status === 'running'
          })
          const hygieneDeps = makeChiefDeps(runtime)
          if (tactical.subagentAutoRetireEnabled) {
            try {
              retireCompletedSubagents(hygieneDeps, { sessionId: rootId, forceAllCompleted: false })
            } catch {}
          }
          if (
            !hasRunningChild
            && tactical.coldResumeEnabled
            && tactical.coldResumeAutoSilent
            && effCfg.permissionMode === 'chief'
            && !(deps.hostState.coldCompactInFlight instanceof Set && deps.hostState.coldCompactInFlight.has(rootId))
          ) {
            try {
              const coldEval = evaluateColdResumeStateSync(hygieneDeps, { sessionId: rootId, now, state, agent: ag })
              if (coldEval && coldEval.eligible && coldEval.autoSilent) {
                Promise.resolve()
                  .then(() => executeColdResumeCompact(hygieneDeps, {
                    sessionId: rootId,
                    force: false,
                    trigger: 'watchdog_auto_silent',
                    by: 'watchdog',
                  }))
                  .catch(() => {})
              }
            } catch {}
          }
          if (!tactical.intervention) continue
          if (hasRunningChild) continue
          if (hostJobsMonitor && typeof hostJobsMonitor.hasActiveJobs === 'function' && hostJobsMonitor.hasActiveJobs(rootId)) continue

          const ws = state.workspaces && state.workspaces[rootId] ? state.workspaces[rootId] : null
          const rg = (ws && ws.runtimeGuard) || {}
          if (rg.circuitBroken || rg.hazardAlert) continue
          const hasPendingApr = Array.isArray(ws && ws.pendingApprovals) && ws.pendingApprovals.some(a => a && a.status === 'pending')
          if (hasPendingApr || (ws && ws.pendingElevation)) continue
          const hasPendingGoalSug = Array.isArray(ws && ws.suggestions) && ws.suggestions.some(s => s && s.status === 'pending' && s.kind === 'goal_approval')
          if (hasPendingGoalSug) continue

          const refAt = Math.max(Number(rg.lastActivityAt) || 0, Number(lastWatchdogByRoot.get(rootId)) || 0)
          if (now - refAt < 22_000) continue
          lastWatchdogByRoot.set(rootId, now)
          scheduleChiefTurnReview(makeChiefDeps(runtime), {
            agent: ag,
            sessionId: rootId,
            abnormalTrigger: 'idle_watchdog',
          })
        }
      } catch {}
    }, 25_000)
    watchdogTimer.unref?.()
    ctx.effect(() => () => clearInterval(watchdogTimer), 'dsh-chief: strong intervention watchdog cleanup')
  }

  return {
    apply,
  }
}
