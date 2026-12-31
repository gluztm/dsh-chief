import { priceBook } from './model-prices.js'
/**
 * HTTP API route handlers (board) extracted from api-routes.js.
 */
import { getExternalMemoryRuntimeStatus } from '../memory/external-memory.js'
import { extractAgentModelRef } from './chief-models.js'
import { redactExternalMemoryConfigForUi, redactTtsConfigForUi, redactSttConfigForUi } from './state-schema.js'
import { renderDigest } from '../memory/digest.js'
import { memorySections, renderMemoryDigest } from '../memory/memory.js'
import {
  loadChiefState,
  resolveWorkspaceConfig,
  getLinkedCluster,
  proposeBoundToChief,
} from './chief.js'
import { getChiefActiveWork, getMissionWorkspace, resolveMissionKey, summarizeLlmLedger } from './chief-state.js'
import { resolveProjectKey, getArchiveMeta, getThreeTierArchiveCounts } from '../memory/archives.js'
import { evaluateColdResumeStateSync } from '../extensions/hygiene-cold-compact.js'
import { computeSubagentRetirementStatus } from '../extensions/hygiene-subagent-retire.js'
import { DEFAULT_CHIEF_PERMISSION_MODE, HUMAN_BOUNDS_CONFIRM_TOKEN, listGuardWalls } from '../chief-executor.js'
import { isInternalChannelConclusionText, sanitizeRuntimeGuardForView, resolveEffectiveRunMode } from './chief-view.js'
import { summarizeResultLibrary } from './result-library.js'
import {
  BACKEND_BUILD,
  emptyBoard,
  normalizeBoundFieldName,
  guardCount,
  safe,
} from '../board/board-schema.js'

export async function handleSnapshot(ctx, req, res) {
  const { runtime, archiveTarget, boardFileFor, boardForSession, boundaries, fetchTeamTasks, getSessionContextBreakdown, makeChiefDeps, probeSubagentSupport, refreshSubagentTree, resolveAgentIdentity, resolveRootSessionId, sendJson, resolveBoundRootSid, collectDeskItemsForUi } = ctx
  try {
    let sessionId = ''
    try {
      sessionId = new URL(req.url || '/', 'http://127.0.0.1').searchParams.get('session') || ''
    } catch {}
    const board = sessionId ? boardForSession(boardFileFor(sessionId)) : emptyBoard()
    const subagents = sessionId ? await refreshSubagentTree(runtime, sessionId, board) : []
    const agentIdentity = sessionId ? resolveAgentIdentity(runtime, sessionId) : null
    const secState = loadChiefState()
    const rootSid = resolveRootSessionId(sessionId) || sessionId || 'global'
    const cluster = getLinkedCluster(secState, rootSid)
    let pendingSuggestions = 0
    let factsCount = 0
    let mailboxCount = 0
    for (const cid of cluster) {
      const ws = secState.workspaces && secState.workspaces[cid]
      const rws = getMissionWorkspace(secState, cid)
      if (ws) {
        if (Array.isArray(ws.suggestions)) pendingSuggestions += ws.suggestions.filter(s => s.status === 'pending').length
        if (Array.isArray(ws.mailbox)) mailboxCount += ws.mailbox.length
      }
      if (rws && Array.isArray(rws.facts)) factsCount += rws.facts.length
    }
    let followModelRef = ''
    try {
      const agentsSvc = runtime && runtime.get('agents')
      const agDirect = agentsSvc && typeof agentsSvc.get === 'function' ? agentsSvc.get(sessionId) : null
      const agRoot = agentsSvc && typeof agentsSvc.get === 'function' && rootSid && rootSid !== sessionId ? agentsSvc.get(rootSid) : null
      followModelRef = extractAgentModelRef(agDirect) || extractAgentModelRef(agRoot) || ''
      if (!followModelRef) {
        const defSel = runtime && runtime.get('agentDefaultModel')?.currentSelection?.()
        if (defSel && defSel.provider && defSel.model && !String(defSel.provider).startsWith('local-agent')) {
          followModelRef = `${defSel.provider}/${defSel.model}`
        }
      }
    } catch {}
    const effCfg = resolveWorkspaceConfig(secState, rootSid)
    let pinnedModelRef = effCfg.modelRef || ''
    if (pinnedModelRef) {
      try {
        const llmSvc = runtime && runtime.get('llm')
        if (llmSvc && typeof llmSvc.listProviders === 'function') {
          const provs = new Set((llmSvc.listProviders() || []).map(p => p && p.id).filter(Boolean))
          const pName = pinnedModelRef.split('/')[0]
          if (provs.size > 0 && !provs.has(pName)) pinnedModelRef = ''
        }
      } catch {}
    }
    const rootWs = secState.workspaces && secState.workspaces[rootSid]
    const riverWs = getMissionWorkspace(secState, rootSid)
    const tacticalModes = effCfg.tacticalModes || {}
    const flippedIds = (riverWs && Array.isArray(riverWs.flippedPrecipitatedIds)) ? riverWs.flippedPrecipitatedIds.slice() : []
    const boundRootSid = resolveBoundRootSid(sessionId)
    const logicalArchSid = resolveMissionKey(boundRootSid || rootSid)
    const sessionArchOpt = archiveTarget(runtime, boundRootSid, { cabinetId: board.activeCabinetId, vaultScope: 'session' })
    const extProjectKey = resolveProjectKey(sessionArchOpt.cwd || '')
    const extMemoryRedacted = redactExternalMemoryConfigForUi(effCfg.externalMemory)
    const extMemoryStatus = getExternalMemoryRuntimeStatus(effCfg.externalMemory, {
      sessionId: rootSid,
      workspaceCwd: sessionArchOpt.cwd || '',
      projectKey: extProjectKey,
    })
    const archiveMeta = {
      ...getArchiveMeta(logicalArchSid || boundRootSid, sessionArchOpt),
      counts: getThreeTierArchiveCounts(logicalArchSid || boundRootSid, flippedIds, sessionArchOpt),
    }
    const hostCompat = probeSubagentSupport(runtime)
    const contextUsage = sessionId ? getSessionContextBreakdown(runtime, sessionId) : null
    const chiefDeps = typeof makeChiefDeps === 'function'
      ? makeChiefDeps(runtime)
      : {
          runtime,
          hostState: ctx.deps && ctx.deps.hostState,
          resolveRootSessionId,
          boardForSession,
          boardFileFor,
          getSessionContextBreakdownSync: (s, ag) => getSessionContextBreakdown(runtime, s, ag),
        }
    const coldResume = sessionId
      ? evaluateColdResumeStateSync(chiefDeps, { sessionId: rootSid, usage: contextUsage, state: secState, board })
      : null
    const retireInfo = sessionId
      ? computeSubagentRetirementStatus(chiefDeps, { sessionId: rootSid, state: secState, board })
      : { completedAllCount: 0, completedRetirableCount: 0, archivedCount: 0, archivedSubagents: [] }
    const extBus = ctx.deps && ctx.deps.hostState && ctx.deps.hostState.extensionBus
    const extensionsMeta = extBus && typeof extBus.getStatusSummary === 'function'
      ? extBus.getStatusSummary(rootSid)
      : {
          apiVersion: 'dsh-chief.extension/v1',
          satellitesCount: 0,
          activeSatellitesCount: 0,
          contextProvidersCount: 0,
          allDisconnected: Boolean(effCfg.extensions && effCfg.extensions.allDisconnected),
          presenceMode: (effCfg.extensions && effCfg.extensions.presenceDnd) ? 'dnd' : (effCfg.runMode === 'managed' ? 'away' : (effCfg.runMode === 'patrol' ? 'working' : 'casual')),
          presenceDnd: Boolean(effCfg.extensions && effCfg.extensions.presenceDnd),
          extContextMaxTokens: (effCfg.extensions && effCfg.extensions.extContextMaxTokens) || 1500,
        }
    const rawLiveAct = (ctx.deps && ctx.deps.hostState && ctx.deps.hostState.liveToolActivity instanceof Map && rootSid)
      ? ctx.deps.hostState.liveToolActivity.get(rootSid)
      : null
    const liveActStale = Boolean(
      rawLiveAct
      && rawLiveAct.running
      && !rawLiveAct.leadRunning
      && !(Array.isArray(subagents) && subagents.some(a => a && a.status === 'running'))
      && (Date.now() - (Number(rawLiveAct.updatedAt) || 0) > 120_000),
    )
    const liveToolActivity = rawLiveAct
      ? {
          running: Boolean(rawLiveAct.running) && !liveActStale,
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
    const nowSnap = Date.now()
    const snapTeamTasks = sessionId ? fetchTeamTasks(runtime, { id: sessionId }) : undefined
    const snapPendingApprovalsCount = ((rootWs && Array.isArray(rootWs.pendingApprovals)) ? rootWs.pendingApprovals : [])
      .filter(a => a && a.status === 'pending' && !(Number(a.expiresAt) > 0 && nowSnap > Number(a.expiresAt))).length
    const snapHasPendingElevation = Boolean(
      rootWs
      && rootWs.pendingElevation
      && rootWs.pendingElevation.status === 'pending'
      && !(Number(rootWs.pendingElevation.expiresAt) > 0 && nowSnap > Number(rootWs.pendingElevation.expiresAt)),
    )
    const snapActiveWork = getChiefActiveWork(rootSid)
    const snapTasks = Array.isArray(board && board.tasks) ? board.tasks.filter(Boolean) : []
    const snapAllDone = snapTasks.length > 0 && snapTasks.every(t => t.status === 'done')
    const snapHasDoing = snapTasks.some(t => t.status === 'doing')
    const snapBusy = Boolean((liveToolActivity && liveToolActivity.running) || (snapActiveWork && snapActiveWork.id) || snapHasDoing)
    const snapLlmLedger = summarizeLlmLedger(rootWs && rootWs.llmLedger, effCfg)
    const telCollector = ctx.deps?.hostState?.turnTelemetry
    if (effCfg.sessionEnabled) telCollector?.hydrateSession?.(rootSid, runtime)
    const liveTelemetry = (rootSid && telCollector?.getSnapshot)
      ? telCollector.getSnapshot(rootSid, {
          priceRef: followModelRef,
          now: nowSnap,
          contextUsage,
          tacticalModes,
          coldResume,
          llmLedger: snapLlmLedger,
        })
      : null
    if (effCfg.sessionEnabled) priceBook.syncIfDue(liveTelemetry?.pricing)
    const librarySummary = (effCfg.sessionEnabled && rootSid && rootSid !== 'global')
      ? summarizeResultLibrary(rootSid)
      : { count: 0, curatedFilePaths: [] }
    const rawSavedConc = (rootWs && rootWs.lastConclusion && rootWs.lastConclusion.summary
      && !isInternalChannelConclusionText(rootWs.lastConclusion.summary)
      && !isInternalChannelConclusionText(rootWs.lastConclusion.headline))
      ? rootWs.lastConclusion
      : null
    sendJson(res, 200, {
      ok: true,
      board,
      subagents,
      agentIdentity,
      teamTasks: snapTeamTasks,
      boundaries: boundaries(runtime, sessionId),
      hostCompat,
      chiefMeta: {
        backendBuild: BACKEND_BUILD,
        hostCompat,
        chiefName: effCfg.chiefName || '',
        chatterMode: effCfg.chatterMode || 'keypoint',
        sessionEnabled: Boolean(effCfg.sessionEnabled),
        receipts: effCfg.sessionEnabled && rootSid && ctx.deps?.receipts
          ? ctx.deps.receipts.summary(rootSid) : null,
        waitingCenter: effCfg.sessionEnabled && rootSid && rootSid !== 'global' && ctx.deps?.waitingCenter?.getViewSummary
          ? ctx.deps.waitingCenter.getViewSummary(rootSid, {
              board,
              hostJobs: (ctx.deps?.hostState?.hostJobsMonitor?.listJobs?.(rootSid)) || [],
              subagents: Array.isArray(subagents) ? subagents : [],
              hostTeamSummary: { teamTasks: Array.isArray(snapTeamTasks) ? snapTeamTasks : [] },
              config: effCfg,
              stopped: Boolean(effCfg.stopped || effCfg.paceMode === 'stopped'),
              presenceDnd: Boolean(effCfg.extensions && effCfg.extensions.presenceDnd),
            })
          : null,
        defaultAutoEnableSessions: Boolean(effCfg.defaultAutoEnableSessions),
        globalSafetyGuardEnabled: effCfg.globalSafetyGuardEnabled !== false,
        sessionSafetyGuardEnabled: effCfg.sessionSafetyGuardEnabled !== false,
        externalMemory: extMemoryRedacted,
        externalMemoryStatus: extMemoryStatus,
        paceMode: effCfg.paceMode || 'manual',
        runMode: resolveEffectiveRunMode(effCfg),
        managedIdleTimeoutMs: effCfg.managedIdleTimeoutMs || (60 * 60 * 1000),
        notifyEnabled: effCfg.notifyEnabled !== false,
        notifySound: Boolean(effCfg.notifySound),
        tts: redactTtsConfigForUi(effCfg.tts),
        stt: redactSttConfigForUi(effCfg.stt),
        uiLang: effCfg.uiLang || 'auto',
        managedBudgetMaxCalls: effCfg.managedBudgetMaxCalls ?? 0,
        managedBudgetMaxTokens: effCfg.managedBudgetMaxTokens ?? 0,
        llmLedgerSummary: snapLlmLedger,
        alertEvents: ((rootWs && Array.isArray(rootWs.alertEvents)) ? rootWs.alertEvents : []).slice(-12),
        thinkingEffort: effCfg.thinkingEffort || 'auto',
        teamEffortMode: effCfg.teamEffortMode || 'auto',
        lockedModelEfforts: effCfg.lockedModelEfforts || {},
        stopped: Boolean(effCfg.stopped || effCfg.paceMode === 'stopped'),
        permissionMode: effCfg.permissionMode || DEFAULT_CHIEF_PERMISSION_MODE,
        capabilities: effCfg.capabilities || {},
        policyPluginsCount: Array.isArray(effCfg.policyPlugins) ? effCfg.policyPlugins.length : 0,
        chiefRiskAcknowledged: Boolean(effCfg.chiefRiskVerified),
        chiefRiskVerified: Boolean(effCfg.chiefRiskVerified),
        pendingApprovalsCount: snapPendingApprovalsCount,
        hasPendingElevation: snapHasPendingElevation,
        auditLog: ((rootWs && Array.isArray(rootWs.auditLog)) ? rootWs.auditLog : []).slice(-50).reverse(),
        autoPilot: Boolean(effCfg.autoPilot),
        tacticalModes,
        runtimeGuard: sanitizeRuntimeGuardForView(rootWs && rootWs.runtimeGuard, snapTasks),
        flippedCount: flippedIds.length,
        modelRef: pinnedModelRef,
        followModelRef,
        resolvedModelRef: pinnedModelRef || followModelRef || '',
        pendingSuggestions,
        factsCount,
        mailboxCount,
        linkedPeersCount: Math.max(0, cluster.length - 1),
        activeWork: snapActiveWork,
        liveToolActivity,
        conclusionSummary: (snapBusy && !snapAllDone) ? null : rawSavedConc,
        contextUsage,
        liveTelemetry,
        librarySummary,
        coldResume,
        archivedSubagents: retireInfo.archivedSubagents,
        hygieneStatus: {
          completedAllCount: retireInfo.completedAllCount,
          completedRetirableCount: retireInfo.completedRetirableCount,
          archivedCount: retireInfo.archivedCount,
        },
        extensions: effCfg.extensions,
        extensionsMeta,
        missionMeta: (ctx.deps && typeof ctx.deps.buildMissionMetaForSnapshot === 'function')
          ? ctx.deps.buildMissionMetaForSnapshot(runtime, sessionId || rootSid)
          : null,
      },
      archiveMeta,
      deskItems: boundRootSid ? collectDeskItemsForUi(runtime, boundRootSid, board.activeCabinetId) : [],
      guardWalls: listGuardWalls({ cwd: sessionArchOpt.cwd }),
    })
  } catch (error) {
    sendJson(res, 500, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}

export async function handleDigest(ctx, req, res) {
  const { runtime, boardFileFor, boardForSession, collectDigestArchiveContext, fetchTeamTasks, linkedPeersForSession, loadBoard, refreshSubagentTree, resolveAgentIdentity, resolveRootSessionId, sendJson } = ctx
  try {
    let sessionId = ''
    try {
      sessionId = new URL(req.url || '/', 'http://127.0.0.1').searchParams.get('session') || ''
    } catch {}
    const board = sessionId ? loadBoard(boardFileFor(sessionId)) : emptyBoard()
    const fullBoard = sessionId ? boardForSession(boardFileFor(sessionId)) : board
    const subagents = sessionId ? await refreshSubagentTree(runtime, sessionId, fullBoard) : []
    const agentIdentity = sessionId ? resolveAgentIdentity(runtime, sessionId) : null
    const rootSid = resolveRootSessionId(sessionId) || sessionId
    const linked = linkedPeersForSession(runtime, rootSid)
    const archCtx = collectDigestArchiveContext(runtime, rootSid, fullBoard.activeCabinetId)
    const rawLiveAct = (ctx.deps && ctx.deps.hostState && ctx.deps.hostState.liveToolActivity instanceof Map && rootSid)
      ? ctx.deps.hostState.liveToolActivity.get(rootSid)
      : null
    const liveToolActivity = rawLiveAct
      ? {
          running: Boolean(rawLiveAct.running),
          toolCalls: Number(rawLiveAct.toolCalls) || 0,
          editedFilesCount: Array.isArray(rawLiveAct.editedFiles) ? rawLiveAct.editedFiles.length : 0,
          recentFiles: Array.isArray(rawLiveAct.editedFiles) ? rawLiveAct.editedFiles.slice(-3) : [],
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
    sendJson(res, 200, {
      ok: true,
      digest: renderDigest(fullBoard, {
        subagents,
        agentIdentity,
        teamTasks: sessionId ? fetchTeamTasks(runtime, { id: sessionId }) : undefined,
        takenOutArchives: archCtx.takenOutArchives,
        sessionHookedArchives: archCtx.sessionHookedArchives,
        desktopUsedTokens: archCtx.desktopUsedTokens,
        smartCompactActive: archCtx.smartCompactActive,
        chiefPermissionMode: archCtx.chiefPermissionMode,
        linkedPeersCount: linked.linkedPeersCount,
        linkedPeersProgress: linked.linkedPeersProgress,
      }),
      sessions: board.sessions || {},
      updatedAt: board.updatedAt,
    })
  } catch (error) {
    sendJson(res, 500, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}

export async function handleMemory(ctx, req, res) {
  const { boardFileFor, loadBoard, sendJson } = ctx
  let sessionId = ''
  try {
    sessionId = new URL(req.url || '/', 'http://127.0.0.1').searchParams.get('session') || ''
  } catch {}
  const board = sessionId ? loadBoard(boardFileFor(sessionId)) : emptyBoard()
  sendJson(res, 200, {
    ok: true,
    sections: memorySections(board, 8),
    count: (board.memory || []).length,
    digest: renderMemoryDigest(board, 400),
    settings: board.settings || {},
    updatedAt: board.updatedAt,
  })
}

export async function handleTransfer(ctx, req, res) {
  const { runtime, transferChief, sendJson, readBody } = ctx
  try {
    const body = await readBody(req)
    const result = await transferChief(runtime, body, typeof body.session === 'string' ? body.session : '')
    sendJson(res, result.ok ? 200 : 400, result)
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}

export async function handleSessions(ctx, req, res) {
  const { runtime, boardFileFor, loadBoard, readPending, sessionName, transcriptTimes, sendJson } = ctx
  let sessionId = ''
  try {
    sessionId = new URL(req.url || '/', 'http://127.0.0.1').searchParams.get('session') || ''
  } catch {}
  const agents = runtime.get('agents')
  const own = loadBoard(boardFileFor(sessionId))
  const shared = loadBoard()
  const fresher = (a, b) => ((a && a.lastSeen) || 0) >= ((b && b.lastSeen) || 0) ? a : b
  const heartbeat = id => {
    const a = (own.sessions || {})[id]
    const b = (shared.sessions || {})[id]
    return fresher(a, b) || {}
  }
  const settings = shared.settings || {}
  const list = agents && typeof agents.list === 'function' ? agents.list() : []
  const archived = safe(() => runtime.get('workspaceRegistry').archivedSessionIds, [])
  const retired = Array.isArray(archived) ? archived : []
  const live = list.filter(agent => {
    const id = String(agent.id)
    return id === sessionId || !retired.includes(id)
  })
  const touched = transcriptTimes()
  sendJson(res, 200, {
    ok: true,
    sessions: live.map(agent => {
      const id = String(agent.id)
      const row = heartbeat(id)
      const seen = row.lastSeen || touched.get(id) || 0
      return {
        id,
        name: sessionName(runtime, agent),
        turns: row.turns || 0,
        lastSeen: seen,
      }
    }),
    archived: retired.length,
    pending: readPending() ? { at: readPending().at, by: readPending().by } : null,
    autoInject: !(settings.autoInject === false),
    guardIdle: !(settings.guardIdle === false),
    guardMaxPerSession: guardCount(settings.guardMaxPerSession, 3, 0, 20),
    guardShortAnswer: guardCount(settings.guardShortAnswer, 600, 0, 10000),
  })
}

export async function handleHandoff(ctx, req, res) {
  const { runtime, boardFileFor, boardForSession, readPending, resolveEffectiveHandoff, sendJson } = ctx
  let sessionId = ''
  try {
    sessionId = new URL(req.url || '/', 'http://127.0.0.1').searchParams.get('session') || ''
  } catch {}
  const board = sessionId ? boardForSession(boardFileFor(sessionId)) : emptyBoard()
  const pending = readPending()
  const hInfo = resolveEffectiveHandoff(runtime, sessionId, board)
  sendJson(res, 200, {
    ok: true,
    text: hInfo.text,
    autoText: hInfo.autoText,
    source: hInfo.source,
    isCustom: hInfo.isCustom,
    pinned: hInfo.pinned,
    pinnedAt: hInfo.pinnedAt,
    pinnedBy: hInfo.pinnedBy,
    updatedAt: hInfo.updatedAt,
    handoffAt: hInfo.handoffAt,
    syncOnDigest: hInfo.syncOnDigest,
    isIncomplete: hInfo.isIncomplete,
    isStale: hInfo.isStale,
    hasNarrativeUpdate: hInfo.hasNarrativeUpdate,
    autoInject: !((board.settings || {}).autoInject === false),
    guardIdle: !((board.settings || {}).guardIdle === false),
    pending: pending ? { at: pending.at, by: pending.by, failedTarget: pending.failedTarget || '' } : null,
  })
}

export async function handleAction(ctx, req, res) {
  const { runtime, archiveTarget, boardFileFor, boardForSession, boundaries, executeSubagentAction, makeChiefDeps, refreshSubagentTree, runAction, sendJson, readBody, markSessionActivated, requirePost } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req)
    const sessionId = body && typeof body.session === 'string' ? body.session : ''
    const actName = body && typeof body.action === 'string' ? body.action : ''
    if (actName && actName !== 'snapshot') markSessionActivated(sessionId)
    if (actName === 'bounds.propose') {
      const propRes = proposeBoundToChief(makeChiefDeps(runtime), {
        sessionId,
        by: typeof body.by === 'string' ? body.by : 'operator',
        field: normalizeBoundFieldName(body.field) || 'forbidden',
        item: typeof body.item === 'string' ? body.item : (typeof body.text === 'string' ? body.text : ''),
        items: Array.isArray(body.items) ? body.items : undefined,
        reason: typeof body.reason === 'string' ? body.reason : '',
      })
      const board = sessionId ? boardForSession(boardFileFor(sessionId)) : emptyBoard()
      const subagents = sessionId ? await refreshSubagentTree(runtime, sessionId, board) : []
      sendJson(res, propRes.ok ? 200 : 400, {
        ...propRes,
        board,
        subagents,
        boundaries: boundaries(runtime, sessionId),
      })
      return
    }
    if (actName === 'task.dispatch' || actName === 'team.steer' || actName === 'team.interrupt') {
      const subResult = await executeSubagentAction(runtime, body, null)
      sendJson(res, subResult.ok ? 200 : 400, {
        ...subResult,
        boundaries: boundaries(runtime, sessionId),
      })
      return
    }
    const result = runAction({
      ...(body && typeof body === 'object' ? body : {}),
      _callerOrigin: 'human_ui',
      _humanConfirmToken: HUMAN_BOUNDS_CONFIRM_TOKEN,
    })
    const mergedBoard = result.ok && result.board && sessionId
      ? boardForSession(boardFileFor(sessionId))
      : result.board
    const subagents = sessionId && mergedBoard ? await refreshSubagentTree(runtime, sessionId, mergedBoard) : []
    let actionCwd = process.cwd()
    try { actionCwd = archiveTarget(runtime, sessionId, { vaultScope: 'session' }).cwd || actionCwd } catch {}
    sendJson(res, result.ok ? 200 : 400, {
      ...result,
      ...(mergedBoard ? { board: mergedBoard } : {}),
      ...(Array.isArray(result.guardWalls) ? {} : { guardWalls: listGuardWalls({ cwd: actionCwd }) }),
      subagents,
      boundaries: boundaries(runtime, sessionId),
    })
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}
