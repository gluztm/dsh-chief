import { priceBook } from './model-prices.js'
/**
 * HTTP API route handlers (chief) extracted from api-routes.js.
 */
import { isInternalProfileCwd, pathWithin, workspaceInfo } from './workspace-paths.js'
import path from 'node:path'
import { routeSimpleChiefAsk, attachDeliveredMetaToLatestChat } from './simple-router.js'
import {auditChecks} from './team-constraints.js'
import {confirmedDecisions} from './result-intent.js'
import { localAllocation,teamRules,verifyTeam,scheduleBrief,infeasibleBrief,applyLocalPresentation } from './team-checks.js'
import { nativeExecutor } from './native-team.js'
import { controlTeam } from './team-run.js'
import { resultEdit } from './result-edit.js'
import { resultLibrary } from './result-library.js'
import {
  loadChiefState,
  resolveWorkspaceConfig,
  setPeerLink,
  listChiefModels,
  deliverCrossMessage,
  getChiefView,
  recommendAndSetCompactThreshold,
  askOrCommandChief,
  callChiefLlm,
  consolidateBoundsWithChief,
  handleSuggestionDecision,
  executeBatchSuggestions,
  updateChiefConfig,
  suggestCoreObjectiveWithChief,
  relayArchivesWithChief,
  handleApprovalDecision,
  handleElevationDecision,
  scheduleChiefTurnReview,
} from './chief.js'
import {
  mutateChiefState,
  ensureWorkspace,
  ensureMissionWorkspace,
  queueChiefApproval,
  normalizeSuggestion,
  hasValidChiefRiskAck,
  isChiefSessionEnabled,
  ADVISOR_MODEL_NONE,
  setBubbleHarnessMembership,
  setBubbleManualLock,
  appendChiefAuditLog,
  clamp,
  SUGGESTIONS_CAP,
  CHAT_CAP,
  nextId,
  clearSessionScratchState,
  isHostSessionUnmaterializedBlank,
  pruneStaleBlankSessionWorkspace,
  sweepStaleBlankWorkspaces,
  beginChiefActiveWork,
  endChiefActiveWork,
  getChiefActiveWork,
  resolveMissionKey,
  resolveSessionWorkspaceCwd,
} from './chief-state.js'
import { readDeliverableFile, saveExportedDocumentToDownloads, listAvailableOpenWithApps, openDeliverableFile, resolveSafeWorkspaceFile, kindForExt } from './delivered-files.js'
import { buildChiefCompactFn } from './chief-compaction.js'
import { consultChiefAdvisor, getAdvisorConsultState, cancelActiveAdvisorConsult } from './advisor-consult.js'
import {
  listPeerDirectory,
  computeBubbleState,
  dispatchBubbleHarness,
  refreshBubbleDiscovery,
} from './chief-network.js'
import {
  DEFAULT_CHIEF_PERMISSION_MODE,
  normalizePermissionMode,
  permissionRank,
  buildCapabilityScope,
} from '../chief-executor.js'

const FAST_VIEW_TIMEOUT_MS = 4000

async function getChiefViewWithTimeout(chiefDeps, sid, opts = { autoSummarize: false }, timeoutMs = FAST_VIEW_TIMEOUT_MS) {
  const viewPromise = getChiefView(chiefDeps, sid, opts)
  viewPromise.catch(() => {})
  let timer = null
  try {
    return await Promise.race([
      viewPromise,
      new Promise((resolve) => {
        timer = setTimeout(() => resolve(null), timeoutMs)
        if (timer && typeof timer.unref === 'function') timer.unref()
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export async function handleChiefView(ctx, req, res) {
  const { runtime, boardFileFor, boardForSession, makeChiefDeps, sendJson, readBody, markSessionActivated } = ctx
  try {
    const url = new URL(req.url || '/', 'http://127.0.0.1')
    let sessionId = url.searchParams.get('session') || ''
    const advisorOnly = url.searchParams.get('advisorOnly') === '1'
    if (advisorOnly) {
      const rootSid = (typeof ctx.resolveRootSessionId === 'function' ? ctx.resolveRootSessionId(sessionId) : '') || sessionId || 'global'
      const st = loadChiefState()
      const effCfg = resolveWorkspaceConfig(st, rootSid)
      const sessionEnabled = isChiefSessionEnabled(st, rootSid)
      const consults = getAdvisorConsultState(rootSid)
      sendJson(res, 200, {
        ok: true,
        sessionId: rootSid,
        enabled: Boolean(consults.enabled),
        sessionEnabled,
        advisorEnabled: effCfg.advisorEnabled !== false,
        advisorDisabled: Boolean(effCfg.advisorDisabled),
        advisorEffectiveEnabled: effCfg.advisorEffectiveEnabled !== false,
        advisorContextTier: effCfg.advisorContextTier || 'standard',
        advisorVision: effCfg.advisorVision !== false,
        modelRef: effCfg.modelRef || '',
        advisorModelRef: effCfg.advisorModelRef || '',
        advisorThinkingEffort: effCfg.advisorThinkingEffort || '',
        advisorDefaultModelRef: effCfg.advisorDefaultModelRef || '',
        active: consults.active || null,
        recent: Array.isArray(consults.history) ? consults.history : (Array.isArray(consults.recent) ? consults.recent : []),
        history: Array.isArray(consults.history) ? consults.history : [],
      })
      return
    }
    let regenerate = url.searchParams.get('regenerate') === '1'
    const qSync = url.searchParams.get('syncHandoff')
    let syncHandoff = qSync === '1' || qSync === 'true' ? true : (qSync === '0' || qSync === 'false' ? false : undefined)
    if (req.method === 'POST') {
      const body = await readBody(req).catch(() => ({}))
      if (typeof body.session === 'string' && body.session) sessionId = body.session
      if (body.regenerate === true) regenerate = true
      if (typeof body.syncHandoff === 'boolean') syncHandoff = body.syncHandoff
    }
    if (regenerate) markSessionActivated(sessionId)
    const view = await getChiefView(makeChiefDeps(runtime), sessionId, { regenerate, autoSummarize: !regenerate, syncHandoff })
    if (view && view.handoffSyncResult && view.handoffSyncResult.synced && sessionId) {
      sendJson(res, 200, { ...view, board: boardForSession(boardFileFor(sessionId)) })
      return
    }
    sendJson(res, 200, view)
  } catch (error) {
    sendJson(res, 500, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}

export async function handleChiefAsk(ctx, req, res) {
  const { runtime, boardFileFor, boardForSession, makeChiefDeps, sendJson, readBody, markSessionActivated, requirePost } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req)
    const sessionId = typeof body.session === 'string' ? body.session : ''
    const rawText = typeof body.text === 'string' ? body.text.trim() : ''
    const quickAction = typeof body.quickAction === 'string' ? body.quickAction.trim().slice(0, 40) : ''
    if (quickAction === 'model_prices') {
      const root = ctx.resolveRootSessionId?.(sessionId) || sessionId
      if (!root || root === 'global' || !isChiefSessionEnabled(loadChiefState(), root)) {
        return sendJson(res, 403, { ok: false, error: '请先启用当前会话。' })
      }
      const ref = body.modelRef
      if (typeof ref !== 'string' || !ref || ref.length > 200) return sendJson(res, 400, { ok: false, error: '模型无效。' })
      if (body.op === 'refresh' && priceBook.describe(ref).official) {
        await priceBook.refresh(true)
      } else if (body.op === 'auto' && priceBook.describe(ref).official) {
        try { priceBook.setAuto(body.enabled) } catch {
          return sendJson(res, 400, { ok: false, error: '无法修改自动同步。' })
        }
      } else if (body.op === 'custom') {
        try { priceBook.setCustom(ref, body.rates) } catch {
          return sendJson(res, 400, { ok: false, error: '单价无效或本地价格表无法保存。' })
        }
      } else if (body.op !== 'read') return sendJson(res, 400, { ok: false, error: '不支持此操作。' })
      return sendJson(res, 200, { ok: true, pricing: priceBook.describe(ref) })
    }
    const clearBoardAndPending = (sid) => {
      let cleared = false
      try {
        const b = typeof ctx.resetSessionBoardScratch === 'function'
          ? ctx.resetSessionBoardScratch(sid, { clearObjective: true, preserveBounds: true })
          : null
        if (b && b.cleared) cleared = true
      } catch {}
      try {
        if (typeof ctx.clearPendingForSession === 'function' && ctx.clearPendingForSession(sid)) {
          cleared = true
        }
      } catch {}
      return cleared
    }
    const resetBlankHostTitle = async (rt, sid) => {
      try {
        if (!rt || typeof rt.get !== 'function' || !isHostSessionUnmaterializedBlank(rt, sid)) return false
        const titleSvc = rt.get('sessionTitle')
        if (!titleSvc || typeof titleSvc.rename !== 'function') return false
        let sessionObj = null
        const sessions = rt.get('sessions')
        const directSession = sessions && typeof sessions.get === 'function' ? sessions.get(sid) : null
        if (directSession) {
          sessionObj = directSession
        } else {
          const agents = rt.get('agents')
          const directAgent = agents && typeof agents.get === 'function' ? agents.get(sid) : null
          if (directAgent && directAgent.session) {
            sessionObj = directAgent.session
          } else {
            const sc = rt.get('sessionController')
            if (sc && typeof sc.resolveAgent === 'function') {
              const resolved = await sc.resolveAgent(sid).catch(() => null)
              if (resolved && resolved.session) sessionObj = resolved.session
              else if (resolved && resolved.agent && resolved.agent.session) sessionObj = resolved.agent.session
            }
          }
        }
        if (!sessionObj) return false
        const curSnap = typeof titleSvc.get === 'function' ? titleSvc.get(sessionObj) : null
        const curTitle = String((curSnap && curSnap.title) || '').trim()
        if (!curTitle) return false
        await Promise.resolve(titleSvc.rename(sessionObj, ''))
        return true
      } catch {
        return false
      }
    }
    if (quickAction !== 'reset_chat' && sessionId && sessionId !== 'global') {
      const preRootSid = (typeof ctx.resolveRootSessionId === 'function' ? ctx.resolveRootSessionId(sessionId) : '') || sessionId
      pruneStaleBlankSessionWorkspace(runtime, preRootSid, { onCleared: clearBoardAndPending })
    }
    const canRun=()=>{
      const state=loadChiefState()
      const cfg=resolveWorkspaceConfig(state,sessionId)
      return isChiefSessionEnabled(state,sessionId)&&!cfg.stopped&&cfg.paceMode!=='stopped'&&!cfg.advisorDisabled&&cfg.advisorEnabled!==false
    }
    if (quickAction === 'create_simple_session') {
      const controller = runtime && typeof runtime.get === 'function' ? runtime.get('sessionController') : null
      if (!controller || typeof controller.create !== 'function') {
        return sendJson(res, 503, {
          ok: false,
          code: 'NO_SESSION_CONTROLLER',
          error: '当前宿主暂不支持自动新建对话，请先点击左侧「新会话」后再发送。',
        })
      }
      let preferredWsId = typeof body.workspaceId === 'string' ? body.workspaceId.trim() : ''
      let preferredCwd = typeof body.cwd === 'string' ? body.cwd.trim() : ''
      const rejectInternal = () => sendJson(res, 400, { ok: false, code: 'INTERNAL_WORKSPACE', error: '请选择项目目录，不能使用宿主配置目录。' })
      if (isInternalProfileCwd(preferredCwd)) return rejectInternal()
      let reg = null
      let wsRows = []
      try {
        reg = runtime.get('workspaceRegistry')
        const rawList = reg && typeof reg.list === 'function' ? reg.list() : []
        wsRows = Array.isArray(rawList)
          ? rawList
          : (Array.isArray(rawList && rawList.workspaces) ? rawList.workspaces : (Array.isArray(rawList && rawList.items) ? rawList.items : []))
      } catch {}
      const options = wsRows.filter(Boolean).map(w => workspaceInfo(reg, w))
      const listed = preferredWsId ? options.find(info => info.id === preferredWsId) : null
      let live = null
      if (preferredWsId && typeof reg?.get === 'function') {
        try {
          const row = reg.get(preferredWsId)
          if (row) live = workspaceInfo(reg, row)
        } catch {}
      }
      if (listed?.internal || live?.internal) return rejectInternal()
      let picked = live || listed
      if (!preferredWsId && !preferredCwd) {
        const valid = options.filter(info => !info.internal)
        if (options.length > 0 && valid.length === 0) return rejectInternal()
        picked = valid.find(({ row }) => row.active || row.isDefault || row.current) || valid[0]
        preferredWsId = picked?.id || ''
      }
      if (picked) {
        if (picked.remote) preferredCwd = ''
        else if (!preferredCwd || !picked.dirs.some(dir => pathWithin(dir, preferredCwd))) {
          preferredCwd = picked.dirs[0] || ''
        }
      }
      const candidates = []
      const seenKeys = new Set()
      const pushCandidate = (opts) => {
        const k = JSON.stringify(opts)
        if (seenKeys.has(k)) return
        seenKeys.add(k)
        candidates.push(opts)
      }
      if (preferredWsId) pushCandidate({ workspaceId: preferredWsId })
      if (preferredCwd) pushCandidate({ cwd: preferredCwd })
      if (!picked && !preferredCwd) pushCandidate({})
      let newSid = ''
      let usedOpts = null
      let lastErr = ''
      for (const opts of candidates) {
        try {
          const created = await controller.create(opts)
          const cand = created && (created.sessionId || created.id) ? String(created.sessionId || created.id).trim() : ''
          if (cand) {
            newSid = cand
            usedOpts = opts
            break
          }
        } catch (err) {
          lastErr = String((err && err.message) || err || '')
        }
      }
      if (!newSid) {
        return sendJson(res, 500, {
          ok: false,
          error: lastErr || '自动新建对话失败，请稍后重试或点击左侧「新会话」。',
        })
      }
      if (typeof markSessionActivated === 'function') {
        try { markSessionActivated(newSid) } catch {}
      }
      try {
        updateChiefConfig({
          sessionId: newSid,
          sessionEnabled: true,
          permissionMode: 'strategist',
          _fromUiPanel: true,
          byUser: true,
          by: 'operator',
        })
      } catch {}
      const resolvedWsId = String((usedOpts && usedOpts.workspaceId) || '').trim()
      const resolvedCwd = String((usedOpts && usedOpts.cwd) || (resolvedWsId && preferredCwd) || '').trim()
      return sendJson(res, 200, {
        ok: true,
        sessionId: newSid,
        ...(resolvedWsId ? { workspaceId: resolvedWsId } : {}),
        ...(resolvedCwd ? { cwd: resolvedCwd } : {}),
      })
    }
    if (quickAction === 'team_run') {
      if (!sessionId || sessionId==='global' || (ctx.resolveRootSessionId(sessionId)||sessionId)!==sessionId ||
          !isChiefSessionEnabled(loadChiefState(),sessionId)) return sendJson(res,403,{ok:false,error:'请先启用主会话'})
      const deps=makeChiefDeps(runtime)
      const cfgForTeam=resolveWorkspaceConfig(loadChiefState(),sessionId)
      const advisorReviewEnabled=!(cfgForTeam.tacticalModes&&cfgForTeam.tacticalModes.advisorReviewEnabled===false)
      const native=['start','answer','resume'].includes(body.team?.action)?nativeExecutor(deps,sessionId):null
      const out=controlTeam(sessionId,body.team,opts=>callChiefLlm(deps,opts),canRun,undefined,native,null,Date.now(),res=>attachDeliveredMetaToLatestChat(sessionId,res),{advisorReviewEnabled})
      if(out?.run?.status==='done'&&out.run.result?.id){
        attachDeliveredMetaToLatestChat(sessionId,out.run.result)
        const view=await getChiefView(deps,sessionId,{autoSummarize:false,chatTriggered:false}).catch(()=>null)
        return sendJson(res,200,view?{...out,view}:out)
      }
      return sendJson(res,200,out)
    }
    if (quickAction === 'deliver_file') {
      const rootSid = (ctx.resolveRootSessionId(sessionId) || sessionId)
      if (!sessionId || sessionId === 'global' || rootSid !== sessionId || !isChiefSessionEnabled(loadChiefState(), rootSid)) {
        return sendJson(res, 403, { ok: false, error: '请在已启用的主会话中下载成品' })
      }
      const deps = makeChiefDeps(runtime)
      const wsCwd = resolveSessionWorkspaceCwd(deps, rootSid)
      if (!wsCwd) return sendJson(res, 409, { ok: false, code: 'NO_BOUND_WORKSPACE', error: '未找到可用的会话工作区，请重新选择项目。' })
      const delivered = readDeliverableFile(wsCwd, body.relPath, { saveToDownloads: body.saveToDownloads === true })
      if (!delivered.ok) return sendJson(res, delivered.status || 400, { ok: false, error: delivered.error || '无法读取成品文件' })
      return sendJson(res, 200, delivered)
    }
    if (quickAction === 'deliver_file_apps') {
      const rootSid = (ctx.resolveRootSessionId(sessionId) || sessionId)
      if (!sessionId || sessionId === 'global' || rootSid !== sessionId || !isChiefSessionEnabled(loadChiefState(), rootSid)) {
        return sendJson(res, 403, { ok: false, error: '请在已启用的主会话中查看打开方式' })
      }
      const ext = path.extname(String(body.relPath || ''))
      return sendJson(res, 200, { ok: true, apps: listAvailableOpenWithApps(ext) })
    }
    if (quickAction === 'deliver_file_open') {
      const rootSid = (ctx.resolveRootSessionId(sessionId) || sessionId)
      if (!sessionId || sessionId === 'global' || rootSid !== sessionId || !isChiefSessionEnabled(loadChiefState(), rootSid)) {
        return sendJson(res, 403, { ok: false, error: '请在已启用的主会话中打开成品' })
      }
      const deps = makeChiefDeps(runtime)
      const wsCwd = resolveSessionWorkspaceCwd(deps, rootSid)
      if (!wsCwd) return sendJson(res, 409, { ok: false, code: 'NO_BOUND_WORKSPACE', error: '未找到可用的会话工作区，请重新选择项目。' })
      const out = openDeliverableFile(wsCwd, body.relPath, {
        action: body.action === 'reveal' ? 'reveal' : 'open',
        appId: String(body.appId || 'default'),
      })
      return sendJson(res, out.ok ? 200 : (out.status || 400), out)
    }
    if (quickAction === 'export_result_file') {
      const rootSid = (ctx.resolveRootSessionId(sessionId) || sessionId)
      if (!sessionId || sessionId === 'global' || rootSid !== sessionId || !isChiefSessionEnabled(loadChiefState(), rootSid)) {
        return sendJson(res, 403, { ok: false, error: '请在已启用的主会话中导出成品' })
      }
      const out = saveExportedDocumentToDownloads(body.filename, body.content)
      return sendJson(res, out.ok ? 200 : (out.status || 400), out)
    }
    if (quickAction === 'result_library') {
      if (!sessionId || sessionId === 'global' || (ctx.resolveRootSessionId(sessionId)||sessionId)!==sessionId ||
          !isChiefSessionEnabled(loadChiefState(),sessionId)) return sendJson(res,403,{ok:false,error:'请在已启用的主会话中打开作品'})
      const libAction = body.library?.action
      if (!['open','list','snapshot','restore','rename','delete','curate_file','uncurate_file'].includes(libAction)) return sendJson(res,400,{ok:false,error:'不支持的作品操作'})
      if (libAction === 'uncurate_file') {
        const out = resultLibrary(sessionId, {
          action: 'uncurate_file',
          relPath: body.library?.relPath,
        })
        return sendJson(res, 200, { ok: true, ...out })
      }
      if (libAction === 'curate_file') {
        const wsCwd = resolveSessionWorkspaceCwd(makeChiefDeps(runtime), sessionId)
        if (!wsCwd) return sendJson(res, 409, { ok: false, code: 'NO_BOUND_WORKSPACE', error: '未找到可用的会话工作区，请重新选择项目。' })
        const resolved = resolveSafeWorkspaceFile(wsCwd, body.library?.relPath)
        if (!resolved.ok) return sendJson(res, resolved.status || 400, { ok: false, error: resolved.error || '文件路径无效' })
        const ext = path.extname(resolved.relPath).toLowerCase()
        const fileName = path.basename(resolved.relPath)
        const curated = resultLibrary(sessionId, {
          action: 'curate_file',
          relPath: resolved.relPath,
          name: fileName,
          kind: kindForExt(ext),
          size: resolved.stat.size,
          mtimeMs: resolved.stat.mtimeMs,
          ...(body.library?.title !== undefined ? { title: body.library.title } : {}),
        })
        return sendJson(res, 200, { ok: true, ...curated })
      }
      return sendJson(res,200,{ok:true,...resultLibrary(sessionId,body.library)})
    }
    if (quickAction === 'reset_chat') {
      const rootSid = (typeof ctx.resolveRootSessionId === 'function' ? ctx.resolveRootSessionId(sessionId) : '') || sessionId
      if (!rootSid || rootSid === 'global' || rootSid !== sessionId) {
        return sendJson(res, 400, { ok: false, error: '无效会话' })
      }
      const onlyIfBlank = body.onlyIfBlank === true
      let teamBusy = false
      let activeTeamRunId = ''
      try {
        const tr = controlTeam(rootSid, { action: 'read' }, async () => ({ ok: false }), () => false)
        teamBusy = Boolean(tr && tr.run && tr.run.status === 'running')
        activeTeamRunId = (tr && tr.run && tr.run.id) ? String(tr.run.id) : ''
      } catch {}
      if (onlyIfBlank) {
        if (teamBusy) return sendJson(res, 200, { ok: true, cleared: false, reason: 'team_running' })
        const resReset = pruneStaleBlankSessionWorkspace(runtime, rootSid, { force: false, onCleared: clearBoardAndPending })
        if (resReset.cleared && isHostSessionUnmaterializedBlank(runtime, rootSid)) {
          await resetBlankHostTitle(runtime, rootSid)
        }
        return sendJson(res, 200, { ok: true, ...resReset })
      }
      if (!isChiefSessionEnabled(loadChiefState(), rootSid)) {
        return sendJson(res, 403, { ok: false, error: '请先启用当前对话中的参谋长。' })
      }
      if (teamBusy && activeTeamRunId) {
        try {
          controlTeam(rootSid, { action: 'stop', id: activeTeamRunId }, async () => ({ ok: false }), () => false)
        } catch {}
      }
      const isBlankNow = isHostSessionUnmaterializedBlank(runtime, rootSid)
      const resReset = clearSessionScratchState(rootSid, { clearFacts: isBlankNow })
      let boardCleared = false
      if ((body.clearBoard === true || isBlankNow) && resolveMissionKey(rootSid) === rootSid) {
        boardCleared = clearBoardAndPending(rootSid)
      }
      if (isBlankNow) {
        await resetBlankHostTitle(runtime, rootSid)
      }
      let sweptBlankCount = 0
      if (body.sweepAllBlank === true) {
        const swept = sweepStaleBlankWorkspaces(runtime, {
          excludeRootId: rootSid,
          forceOtherBlank: true,
          onCleared: clearBoardAndPending,
        })
        sweptBlankCount = Number(swept && swept.count) || 0
      }
      const view = await getChiefView(makeChiefDeps(runtime), rootSid, { autoSummarize: false, chatTriggered: false }).catch(() => null)
      return sendJson(res, 200, {
        ok: true,
        ...resReset,
        cleared: Boolean(resReset.cleared || boardCleared),
        boardCleared,
        sweptBlankCount,
        ...(view ? { view } : {}),
      })
    }
    if (quickAction === 'interrupt_lead') {
      const rootSid = (typeof ctx.resolveRootSessionId === 'function' ? ctx.resolveRootSessionId(sessionId) : '') || sessionId || 'global'
      if (!rootSid || rootSid === 'global') {
        return sendJson(res, 400, { ok: false, error: '当前为空白新对话，暂无可暂停的主对话' })
      }
      const stateNow = loadChiefState()
      if (!isChiefSessionEnabled(stateNow, rootSid)) {
        return sendJson(res, 403, { ok: false, skipped: 'session-disabled', error: '当前会话未启用参谋长。' })
      }
      markSessionActivated(rootSid)
      const chiefDeps = makeChiefDeps(runtime)
      const intRes = typeof chiefDeps.controlMainAgent === 'function'
        ? await chiefDeps.controlMainAgent({
            rootId: rootSid,
            sessionId: sessionId || rootSid,
            op: 'interrupt',
            byUser: true,
          }).catch(err => ({ ok: false, error: String((err && err.message) || err || '中断主对话失败') }))
        : { ok: false, error: '当前宿主不支持直接中断主对话' }
      if (typeof chiefDeps.cancelAutoContinue === 'function') {
        try { chiefDeps.cancelAutoContinue(rootSid, 'telemetry-cockpit-pause') } catch {}
      }
      return sendJson(res, intRes && intRes.ok === false ? 400 : 200, {
        ...intRes,
        quickAction: 'interrupt_lead',
      })
    }
    if (quickAction === 'rescue_compact') {
      const rootSid = (typeof ctx.resolveRootSessionId === 'function' ? ctx.resolveRootSessionId(sessionId) : '') || sessionId || 'global'
      if (!rootSid || rootSid === 'global') {
        return sendJson(res, 400, { ok: false, skipped: 'blank-context', error: '当前为空白新对话，暂无可压缩的历史上下文' })
      }
      const stateNow = loadChiefState()
      if (!isChiefSessionEnabled(stateNow, rootSid)) {
        return sendJson(res, 403, { ok: false, skipped: 'session-disabled', error: '当前会话未启用参谋长。' })
      }
      markSessionActivated(rootSid)
      const chiefDeps = makeChiefDeps(runtime)
      const compactReason = typeof body?.reason === 'string' && body.reason.trim()
        ? clamp(body.reason.trim(), 180)
        : '遥测驾驶舱一键抢救压缩'
      const out = await buildChiefCompactFn(chiefDeps, rootSid)(compactReason)
      const view = await getChiefView(chiefDeps, rootSid, { autoSummarize: false }).catch(() => null)
      return sendJson(res, out && out.ok === false && !out.noop ? 400 : 200, {
        ...out,
        quickAction: 'rescue_compact',
        ...(view ? { view } : {}),
      })
    }
    if (quickAction === 'result_edit') {
      const root = ctx.resolveRootSessionId(sessionId) || sessionId
      const state = loadChiefState()
      if (!sessionId || sessionId === 'global' || root !== sessionId || !isChiefSessionEnabled(state, root)) {
        return sendJson(res, 403, { ok:false, error:'请先启用主会话中的参谋长。' })
      }
      const config = resolveWorkspaceConfig(state, root)
      if (config.stopped || config.paceMode === 'stopped' || config.advisorDisabled || config.advisorEnabled === false) {
        return sendJson(res, 403, { ok:false, error:'模型已暂停，请先检查设置。' })
      }
      const edited = await resultEdit(root, body.edit, opts => callChiefLlm(makeChiefDeps(runtime), opts))
      return sendJson(res, 200, edited)
    }
    const advMatch = /^\/advisor(?:\s+(.*))?$/i.exec(rawText)
    const runManualConsult = async ({ targetSid, questionText = '', slashHandled = false }) => {
      const rootSid = (typeof ctx.resolveRootSessionId === 'function' ? ctx.resolveRootSessionId(targetSid) : '') || targetSid || 'global'
      if (!rootSid || rootSid === 'global') {
        sendJson(res, 400, { ok: false, error: '当前尚未选中具体对话，无法发起顾问把关。' })
        return
      }
      markSessionActivated(rootSid)
      const consultOut = await consultChiefAdvisor(makeChiefDeps(runtime), {
        sessionId: rootSid,
        stage: typeof body.stage === 'string' && body.stage ? body.stage : 'general',
        question: questionText,
        by: 'operator',
        bypassThrottle: true,
      })
      const advisorConsults = getAdvisorConsultState(rootSid)
      const view = await getChiefView(makeChiefDeps(runtime), rootSid, { autoSummarize: false }).catch(() => null)
      sendJson(res, consultOut && consultOut.ok === false ? 400 : 200, {
        ok: consultOut && consultOut.ok !== false,
        ...(slashHandled ? { slashHandled: true, command: 'advisor' } : {}),
        quickAction: 'advisor_consult',
        reply: consultOut && consultOut.available
          ? `【🩺 顾问把关 · ${consultOut.stageLabel || '通用复核'}】\n${consultOut.advice || ''}`
          : ((consultOut && (consultOut.advice || consultOut.error)) || '顾问把关未返回建议。'),
        consult: consultOut,
        advisorConsults,
        ...(view ? { view } : {}),
      })
    }
    if (quickAction === 'advisor_consult') {
      await runManualConsult({ targetSid: sessionId, questionText: rawText, slashHandled: false })
      return
    }
    if (advMatch) {
      const rootSid = (typeof ctx.resolveRootSessionId === 'function' ? ctx.resolveRootSessionId(sessionId) : '') || sessionId || 'global'
      const arg = String(advMatch[1] || '').trim()
      const lowArg = arg.toLowerCase()
      const reviewMatch = /^(?:review|consult)(?:\s+(.*))?$/i.exec(arg)
      if (reviewMatch) {
        await runManualConsult({ targetSid: rootSid, questionText: String(reviewMatch[1] || '').trim(), slashHandled: true })
        return
      }
      let reply = ''
      if (lowArg === 'on') {
        updateChiefConfig({
          sessionId: rootSid,
          advisorEnabled: true,
          advisorDisabled: false,
          _fromUiPanel: true,
          byUser: true,
          by: 'operator',
        })
        reply = '已开启顾问总开关并恢复本对话顾问（各对话原先选好的模型均保留）。'
      } else if (lowArg === 'off') {
        updateChiefConfig({
          sessionId: rootSid,
          advisorEnabled: false,
          _fromUiPanel: true,
          byUser: true,
          by: 'operator',
        })
        reply = '已关闭全局顾问总开关（各对话已选模型配置已保留，可随时 `/advisor on` 恢复）。'
      } else if (lowArg === 'none' || lowArg === ADVISOR_MODEL_NONE) {
        updateChiefConfig({
          sessionId: rootSid,
          modelRef: ADVISOR_MODEL_NONE,
          _fromUiPanel: true,
          byUser: true,
          by: 'operator',
        })
        reply = '已在本对话单独关闭顾问（设为「无」，不影响其他对话，之前选过的模型已保留）。'
      } else if (/^exam(?:\s+(.*))?$/i.test(arg)) {
        const examArg = String((/^exam(?:\s+(.*))?$/i.exec(arg) || [])[1] || '').trim()
        const isFollow = !examArg || examArg.toLowerCase() === 'follow' || examArg.toLowerCase() === 'auto'
        updateChiefConfig({
          sessionId: rootSid,
          advisorModelRef: isFollow ? '' : examArg,
          ...(isFollow ? {} : { advisorDisabled: false }),
          _fromUiPanel: true,
          byUser: true,
          by: 'operator',
        })
        reply = isFollow
          ? '已将考官顾问模型恢复为「跟随日常参谋模型」。'
          : `已将本对话考官顾问（强模型）切换为：${examArg}`
      } else if (arg && lowArg !== 'status') {
        updateChiefConfig({
          sessionId: rootSid,
          modelRef: arg,
          advisorDisabled: false,
          _fromUiPanel: true,
          byUser: true,
          by: 'operator',
        })
        reply = `已将本对话顾问模型切换为：${arg}`
      }
      const stAfter = loadChiefState()
      const cfgAfter = resolveWorkspaceConfig(stAfter, rootSid)
      const enabledAfter = isChiefSessionEnabled(stAfter, rootSid)
      if (!reply) {
        reply = `顾问状态：全局总开关 ${cfgAfter.advisorEnabled !== false ? '开启' : '已关闭'}｜日常参谋 ${cfgAfter.advisorDisabled ? '无（已停用）' : (cfgAfter.modelRef || cfgAfter.advisorDefaultModelRef || '跟随主对话')}｜考官顾问 ${cfgAfter.advisorModelRef || '跟随日常参谋'}｜上下文档位 ${cfgAfter.advisorContextTier || 'standard'}｜带图 ${cfgAfter.advisorVision !== false ? '开' : '关'}`
      }
      const view = enabledAfter
        ? await getChiefView(makeChiefDeps(runtime), rootSid, { autoSummarize: false }).catch(() => null)
        : null
      sendJson(res, 200, {
        ok: true,
        slashHandled: true,
        command: 'advisor',
        reply,
        advisorStatus: {
          advisorEnabled: cfgAfter.advisorEnabled !== false,
          advisorDisabled: Boolean(cfgAfter.advisorDisabled),
          advisorEffectiveEnabled: cfgAfter.advisorEffectiveEnabled !== false,
          advisorContextTier: cfgAfter.advisorContextTier || 'standard',
          advisorVision: cfgAfter.advisorVision !== false,
          modelRef: cfgAfter.modelRef || '',
          advisorModelRef: cfgAfter.advisorModelRef || '',
          advisorThinkingEffort: cfgAfter.advisorThinkingEffort || '',
          advisorDefaultModelRef: cfgAfter.advisorDefaultModelRef || '',
        },
        ...(view ? { view } : {}),
      })
      return
    }
    if (body.interactiveResult === true) {
      const root = (typeof ctx.resolveRootSessionId === 'function' ? ctx.resolveRootSessionId(sessionId) : '') || sessionId
      if (!sessionId || sessionId === 'global' || root !== sessionId || !isChiefSessionEnabled(loadChiefState(), sessionId)) {
        return sendJson(res, 403, { ok: false, speaker: 'chief_router', error: '请先启用当前对话中的参谋长。' })
      }
      markSessionActivated(sessionId)
      const chiefDeps = makeChiefDeps(runtime)
      const askWorkId = beginChiefActiveWork(root, { kind: 'ask', tone: 'neon', tab: 'chief', label: '参谋长正在处理你的请求…' })
      let routed
      try {
        routed = await routeSimpleChiefAsk({
          ctx,
          chiefDeps,
          sessionId,
          rawText,
          body,
          quickAction,
          canRun,
          askOrCommandChief,
          callChiefLlm,
          getChiefView,
        })
      } finally {
        endChiefActiveWork(root, askWorkId)
      }
      const payload = routed.payload || { ok: false, error: '未能完成处理' }
      const board = payload.ok && sessionId ? boardForSession(boardFileFor(sessionId)) : undefined
      return sendJson(res, routed.httpStatus || (payload.ok ? 200 : 400), board ? { ...payload, board } : payload)
    }
    markSessionActivated(sessionId)
    const interactiveResult = false
    const chiefDeps = makeChiefDeps(runtime)
    const base = interactiveResult && body.resultBase ? resultLibrary(sessionId,{...body.resultBase,action:'open'}) : null
    if (base && base.book.revision!==body.resultBase.revision) return sendJson(res,400,{ok:false,error:'作品已更新，请重新打开'})
    const native=interactiveResult&&!base&&!body.previousResult&&rawText.length<=1800&&canRun()&&nativeExecutor(chiefDeps,sessionId)
    const started=Date.now()
    const fresh=interactiveResult&&!base&&!body.previousResult&&!quickAction&&!body.voiceChat&&!body.images?.length&&
      (!body.target||body.target==='auto')&&rawText.length<=1800
    const automatic=fresh&&native&&scheduleBrief(rawText)
    const conflict=automatic&&infeasibleBrief(teamRules(rawText))
    const askRoot = (typeof ctx.resolveRootSessionId === 'function' ? ctx.resolveRootSessionId(sessionId) : '') || sessionId || 'global'
    const classicAskWorkId = getChiefActiveWork(askRoot)
      ? ''
      : beginChiefActiveWork(askRoot, { kind: 'ask', tone: 'neon', tab: 'chief', label: '参谋长正在处理你的请求…' })
    let out
    try {
      out = conflict ? {ok:true,reply:conflict,actionBadges:['本机核验 · 0 次模型调用']}
        : automatic ? {ok:true,reply:'已收到，正在处理，完成后会直接交付给你。',teamRun:controlTeam(sessionId,
        {action:'start',text:rawText},opts=>callChiefLlm(chiefDeps,opts),canRun,undefined,native).run}
        : (fresh&&canRun()&&localAllocation(rawText)) || await askOrCommandChief(chiefDeps, {
        autoTeam:!!native,
        interactiveResult,
        previousResult: base?.spec || body.previousResult,
        sessionId,
        text: typeof body.text === 'string' ? body.text : '',
        forcedTarget: typeof body.target === 'string' ? body.target : '',
        forcedMode: typeof body.mode === 'string' ? body.mode : 'steer',
        quickAction: typeof body.quickAction === 'string' ? body.quickAction.trim().slice(0, 40) : '',
        images: Array.isArray(body.images) ? body.images : [],
        voiceChat: Boolean(body.voiceChat),
        voiceTranscriptId: typeof body.voiceTranscriptId === 'string' ? body.voiceTranscriptId.trim() : '',
      })
    } finally {
      if (classicAskWorkId) endChiefActiveWork(askRoot, classicAskWorkId)
    }
    if(native&&out.ok&&out.delegation){
      out.teamRun=controlTeam(sessionId,{action:'start',text:rawText},opts=>callChiefLlm(chiefDeps,opts),canRun,undefined,native,out.delegation,started).run
      delete out.delegation
    }
    let resultIntent
    if(fresh&&out.ok&&out.artifact){
      const rules=teamRules(rawText)
      applyLocalPresentation(out.artifact,rules)
      const {errors,passed}=verifyTeam(out.artifact,rules)
      const extra=auditChecks(out.artifact,out.checks)
      errors.push(...extra.errors)
      passed.push(...extra.passed)
      const constraints=out.checks||[]
      resultIntent={rules,decisions:confirmedDecisions(rawText),checks:constraints,locks:[]}
      delete out.checks
      if(errors.length&&native&&extra.targets.length){
        out.teamRun=controlTeam(sessionId,{action:'start',text:rawText},opts=>callChiefLlm(chiefDeps,opts),canRun,undefined,native,{candidate:out.artifact,constraints},started).run
        delete out.artifact
        out.reply='已保留候选结果，正在修正细节问题。'
      }else if(errors.length){
        delete out.artifact
        out.reply=out.artifactError='未能交付，内容核对未通过：'+errors.join('；')
      }else if(passed.length)out.actionBadges=[...(out.actionBadges||[]),'本机核验 '+passed.length+' 项']
    }
    if (interactiveResult && out.ok && out.artifact) {
      try {
        if (!isChiefSessionEnabled(loadChiefState(),sessionId)) throw Error('会话已停用')
        const saved=resultLibrary(sessionId,base?{id:base.book.id,version:base.version,revision:base.book.revision,action:'save'}:{action:'save',intent:resultIntent},out.artifact)
        out.resultMeta={book:saved.book,version:saved.version,focus:saved.intent?.focus}
      } catch (error) {
        if(base&&/^(与保留条件冲突|已锁定|行结构已变化)/.test(error.message)){
          delete out.artifact
          out.reply=out.artifactError=error.message
        }else out.artifactError='未写入作品库，可能存在版本冲突或存储不足。请先导出本次结果，再重新打开作品。'
      }
    }
    const board = out.ok && sessionId ? boardForSession(boardFileFor(sessionId)) : undefined
    sendJson(res, out.ok ? 200 : 400, board ? { ...out, board } : out)
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}

export async function handleChiefRelayArchives(ctx, req, res) {
  const { runtime, makeChiefDeps, resolveRootSessionId, sendJson, readBody, markSessionActivated, requirePost } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req)
    const sessionId = typeof body?.session === 'string' ? body.session : ''
    const rootSid = resolveRootSessionId(sessionId) || sessionId || 'global'
    markSessionActivated(rootSid)
    const out = await relayArchivesWithChief(makeChiefDeps(runtime), {
      sessionId: rootSid,
      items: Array.isArray(body?.items) ? body.items : [],
      instruction: typeof body?.instruction === 'string' ? body.instruction : '',
      target: typeof body?.target === 'string' ? body.target : 'lead',
      mode: typeof body?.mode === 'string' ? body.mode : 'steer',
      cabinetId: typeof body?.cabinetId === 'string' ? body.cabinetId : '',
    })
    sendJson(res, out && out.ok === false ? 400 : 200, out)
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}

export async function handleChiefRelay(ctx, req, res) {
  const { runtime, makeChiefDeps, sendJson, readBody, markSessionActivated, requirePost } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req)
    const sessionId = typeof body.session === 'string' ? body.session : ''
    markSessionActivated(sessionId)
    const out = await deliverCrossMessage(makeChiefDeps(runtime), {
      fromSession: sessionId,
      fromLabel: typeof body.by === 'string' && body.by ? body.by : 'DSH 助手',
      target: typeof body.target === 'string' ? body.target : 'lead',
      readOnly: body.readOnly === true,
      subject: typeof body.subject === 'string' ? body.subject : '',
      text: typeof body.text === 'string' ? body.text : '',
      mode: typeof body.mode === 'string' ? body.mode : 'steer',
      images: Array.isArray(body.images) ? body.images : [],
    })
    const view = await getChiefView(makeChiefDeps(runtime), sessionId, { autoSummarize: false })
    sendJson(res, out.ok ? 200 : 400, { ...out, view })
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}

export async function handleChiefModels(ctx, req, res) {
  const { runtime, makeChiefDeps, sendJson } = ctx
  try {
    const url = new URL(req.url || '/', 'http://127.0.0.1')
    const fresh = url.searchParams.get('fresh') === '1'
    const sessionId = url.searchParams.get('session') || ''
    const catalog = await listChiefModels(makeChiefDeps(runtime), fresh, sessionId)
    sendJson(res, 200, { ok: true, ...catalog })
  } catch (error) {
    sendJson(res, 500, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}

export async function handleChiefConfig(ctx, req, res) {
  const { deps, runtime, boardFileFor, boardForSession, makeChiefDeps, resolveRootSessionId, runAction, sendJson, readBody, requirePost } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req)
    const sessionId = typeof body?.session === 'string' ? body.session : ''
    const rootSid = resolveRootSessionId(sessionId) || sessionId || 'global'
    const cleanBody = (body && typeof body === 'object') ? { ...body } : {}
    delete cleanBody._fromUiPanel
    delete cleanBody.directSwitchMainModel
    delete cleanBody.directSetAgentEffort
    if (cleanBody.cancelAdvisorConsult === true) {
      const cancelled = cancelActiveAdvisorConsult(rootSid, String(cleanBody.reason || 'user_cancelled'))
      sendJson(res, 200, {
        ok: true,
        cancelled,
        advisorConsults: getAdvisorConsultState(rootSid),
      })
      return
    }
    if (cleanBody.hostJobAction && typeof cleanBody.hostJobAction === 'object') {
      const mon = deps && deps.hostState ? deps.hostState.hostJobsMonitor : null
      if (!mon || typeof mon.controlJob !== 'function') {
        sendJson(res, 200, { ok: false, unavailable: true, error: '当前环境未挂载后台任务监视器' })
        return
      }
      const ctrlRes = await mon.controlJob(rootSid, cleanBody.hostJobAction)
      sendJson(res, 200, {
        ...ctrlRes,
        hostJobs: mon.listJobs(rootSid),
      })
      return
    }
    if (cleanBody.toggleLockAgentEffort && typeof cleanBody.toggleLockAgentEffort === 'object') {
      const lkTarget = String(cleanBody.toggleLockAgentEffort.target || 'lead').trim().slice(0, 64)
      const lkVal = Boolean(cleanBody.toggleLockAgentEffort.locked)
      const rawAliases = Array.isArray(cleanBody.toggleLockAgentEffort.aliases)
        ? cleanBody.toggleLockAgentEffort.aliases.map(x => String(x || '').trim().slice(0, 64)).filter(Boolean)
        : []
      const shortT = lkTarget.includes('/') ? lkTarget.split('/').pop() : ''
      const allKeys = Array.from(new Set([lkTarget, shortT, ...rawAliases].filter(Boolean)))
      if (allKeys.length) {
        const nextLocks = {
          ...((cleanBody.lockedModelEfforts && typeof cleanBody.lockedModelEfforts === 'object') ? cleanBody.lockedModelEfforts : {}),
        }
        for (const k of allKeys) nextLocks[k] = lkVal
        cleanBody.lockedModelEfforts = nextLocks
      }
    }
    const updated = updateChiefConfig({
      ...cleanBody,
      sessionId: rootSid,
      _fromUiPanel: true,
      byUser: true,
      by: 'operator',
    })
    let effortRes = null
    if (updated && updated.ok !== false && body && body.directSetAgentEffort && typeof body.directSetAgentEffort === 'object') {
      const chiefDeps = makeChiefDeps(runtime)
      if (typeof chiefDeps.controlMainAgent === 'function') {
        effortRes = await chiefDeps.controlMainAgent({
          rootId: rootSid,
          sessionId: sessionId || rootSid,
          op: 'set_effort',
          target: body.directSetAgentEffort.target || 'lead',
          reasoningEffort: body.directSetAgentEffort.effort || 'medium',
          reason: '用户从助手面板手动调节模型思考强度',
          byUser: true,
        }).catch(err => ({ ok: false, error: String(err && err.message || err) }))
      }
    }
    let switchModelRes = null
    if (updated && updated.ok !== false && body && body.directSwitchMainModel && typeof body.directSwitchMainModel === 'object') {
      const targetSidForModel = sessionId || (rootSid !== 'global' ? rootSid : '')
      const reqRef = String(body.directSwitchMainModel.modelRef || '').trim()
      if (!targetSidForModel) {
        switchModelRes = { ok: false, error: '请先打开或新建一个对话后再切换主对话模型' }
      } else if (!reqRef) {
        switchModelRes = { ok: false, error: '请选择要切换的主对话模型' }
      } else {
        const chiefDeps = makeChiefDeps(runtime)
        if (typeof chiefDeps.controlMainAgent === 'function') {
          switchModelRes = await chiefDeps.controlMainAgent({
            rootId: rootSid,
            sessionId: targetSidForModel,
            op: 'switch_model',
            target: 'lead',
            modelRef: reqRef,
            ...(body.directSwitchMainModel.reasoningEffort ? { reasoningEffort: String(body.directSwitchMainModel.reasoningEffort).trim() } : {}),
            reason: '用户从参谋模型列表手动切换主对话模型',
            byUser: true,
          }).catch(err => ({ ok: false, error: String(err && err.message || err) }))
        } else {
          switchModelRes = { ok: false, error: '当前宿主暂不支持直接切换主对话模型' }
        }
      }
    }
    const wantsInterventionOn = Boolean(body && body.tacticalModes && body.tacticalModes.intervention === true)
    const coreObjDraft = typeof body?.coreObjective === 'string' ? body.coreObjective.trim() : ''
    const targetSessionForBoard = sessionId || (rootSid !== 'global' ? rootSid : '')
    if (updated && updated.ok !== false && wantsInterventionOn && coreObjDraft && targetSessionForBoard) {
      runAction({
        action: 'objective.set',
        objective: coreObjDraft,
        session: targetSessionForBoard,
        by: 'operator',
        _fromInterventionSetup: true,
      })
    }
    if (updated && (updated.emergencyStopped || (updated.config && (updated.config.stopped || updated.config.paceMode === 'stopped')))) {
      if (deps.hostState.activeAutoContinue && typeof deps.hostState.activeAutoContinue.cancelSession === 'function') {
        deps.hostState.activeAutoContinue.cancelSession(sessionId, 'chief stopped')
        if (rootSid && rootSid !== sessionId) deps.hostState.activeAutoContinue.cancelSession(rootSid, 'chief stopped')
      }
      try {
        deps.waitingCenter?.recordSessionStopped?.(rootSid, updated.emergencyStopped ? 'emergency_stop' : 'session_stopped')
      } catch {}
    }
    let immediateKickoff = null
    if (updated && updated.ok !== false && wantsInterventionOn && targetSessionForBoard && body && body.startImmediately === true) {
      const boardNow = boardForSession(boardFileFor(targetSessionForBoard))
      const lockedGoal = coreObjDraft || String((boardNow && boardNow.objective) || '').trim()
      const stateNow = loadChiefState()
      const ownWsNow = stateNow.workspaces && stateNow.workspaces[rootSid]
      const cfgNow = resolveWorkspaceConfig(stateNow, rootSid)
      const effectivePerm = normalizePermissionMode(cfgNow.permissionMode || DEFAULT_CHIEF_PERMISSION_MODE, {
        requireAck: true,
        hasChiefRiskAck: hasValidChiefRiskAck(ownWsNow),
      })
      const permRk = permissionRank(effectivePerm)
      const agentsSvc = runtime && typeof runtime.get === 'function' ? runtime.get('agents') : null
      const leadAg = agentsSvc && typeof agentsSvc.get === 'function' ? agentsSvc.get(targetSessionForBoard) : null
      const leadRunning = Boolean(leadAg && leadAg.status === 'running')
      if (lockedGoal && !cfgNow.stopped) {
        const kickoffText = [
          '【强介入已开启并锁定核心总目标 — 立即开始推进】',
          `🎯 锁定核心总目标：${lockedGoal}`,
          '请立即围绕上述已锁定的核心总目标核对当前看板任务与未完成项并直接推进执行（若已有待办先继续推进并在收尾时提交实测验证），无需等待用户再次手动输入“继续”。',
        ].join('\n')
        if (leadRunning) {
          immediateKickoff = { triggered: false, alreadyRunning: true, mode: effectivePerm }
        } else if (permRk >= 3) {
          const chiefDeps = makeChiefDeps(runtime)
          const delivRes = await deliverCrossMessage(chiefDeps, {
            fromSession: rootSid,
            fromLabel: 'DSH 助手 (强介入锁定目标立即推进)',
            target: 'lead',
            subject: '强介入已开启 · 立即围绕总目标推进',
            text: kickoffText,
            mode: 'followup',
            envelopeKind: 'execution_request',
          }).catch(err => ({ ok: false, error: String(err && err.message || err) }))
          mutateChiefState((st) => {
            const ws = ensureMissionWorkspace(st, rootSid)
            ws.chat.push({
              id: nextId('chat'),
              role: 'chief',
              kind: 'receipt',
              text: `- 【⚡ 强介入已锁定目标并立即推进】已自动向 \`@lead\` 下发首轮推进请求\n- 【🎯 锁定总目标】${lockedGoal.slice(0, 180)}`,
              actions: [delivRes && delivRes.ok ? '⚡ 已立即唤醒推进' : '⚠️ 唤醒未送达'],
              at: Date.now(),
            })
            if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
          })
          immediateKickoff = { triggered: Boolean(delivRes && delivRes.ok), mode: effectivePerm }
        } else if (permRk === 2) {
          queueChiefApproval(rootSid, {
            category: 'main_workflow',
            operationLabel: '强介入开启 · 立即唤醒主对话推进',
            targetLabel: '主对话 (@lead)',
            reason: '强介入已锁定核心总目标，按 L2 参谋模式请您一键放行首轮推进执行请求（之后无需手动发“继续”）',
            impact: '允许后立即向 @lead 投递首轮强介入推进指令',
            preview: lockedGoal.slice(0, 220),
            kind: 'relay',
            capabilityScope: buildCapabilityScope({ kind: 'relay', tool: 'relay', target: 'lead' }),
            payload: {
              fromSession: rootSid,
              fromLabel: 'DSH 助手 (强介入锁定目标立即推进)',
              target: 'lead',
              subject: '强介入已开启 · 立即推进',
              text: kickoffText,
              mode: 'followup',
              envelopeKind: 'execution_request',
            },
            by: 'chief',
          })
          immediateKickoff = { triggered: false, queuedApproval: true, mode: effectivePerm }
        } else {
          mutateChiefState((st) => {
            const ws = ensureWorkspace(st, rootSid)
            const rws = ensureMissionWorkspace(st, rootSid)
            const sug = normalizeSuggestion({
              kind: 'relay',
              fromAgent: '⚡ 强介入首轮就绪',
              title: '立即向主对话发首轮强介入推进指令',
              reason: `已锁定核心总目标并开启强介入（当前 ${effectivePerm === 'assistant' ? 'L1 助手档' : 'L0 顾问档'}，无权直改主对话工作流；升至 L2/L3 即可全自动推跑）。`,
              target: 'lead',
              targetLabel: '主对话 (@lead)',
              mode: 'followup',
              draftText: kickoffText,
            })
            if (sug) {
              ws.suggestions.push(sug)
              if (ws.suggestions.length > SUGGESTIONS_CAP) ws.suggestions = ws.suggestions.slice(-SUGGESTIONS_CAP)
            }
            rws.chat.push({
              id: nextId('chat'),
              role: 'chief',
              kind: 'receipt',
              text: `- 【⚡ 强介入已锁定核心总目标（当前 ${effectivePerm === 'assistant' ? 'L1' : 'L0'} 仅监督待命）】已生成首轮推进建议，升至 L2/L3 即可直接自动推动 \`@lead\`。\n- 【🎯 锁定总目标】${lockedGoal.slice(0, 180)}`,
              actions: ['🎯 目标已锁定'],
              at: Date.now(),
            })
            if (rws.chat.length > CHAT_CAP) rws.chat = rws.chat.slice(-CHAT_CAP)
          })
          immediateKickoff = { triggered: false, queuedSuggestion: true, mode: effectivePerm }
        }
      }
    }
    const cfgActive = updated && updated.config ? updated.config : null
    const switchedToActiveRunOrIntv = Boolean(
      wantsInterventionOn
      || body?.runMode === 'managed'
      || body?.runMode === 'patrol'
      || body?.paceMode === 'auto'
      || body?.paceMode === 'smart'
      || body?.autoPilot === true,
    )
    const cfgIntvOn = Boolean(cfgActive && cfgActive.tacticalModes && cfgActive.tacticalModes.intervention === true)
    const cfgManagedOn = Boolean(cfgActive && cfgActive.runMode === 'managed')
    const cfgHasActionableTask = !cfgIntvOn && cfgManagedOn && targetSessionForBoard
      ? (Array.isArray(boardForSession(boardFileFor(targetSessionForBoard))?.tasks)
        && boardForSession(boardFileFor(targetSessionForBoard)).tasks.some(t => t && (t.status === 'doing' || t.status === 'todo')))
      : false
    if (
      updated
      && updated.ok !== false
      && targetSessionForBoard
      && !(immediateKickoff && immediateKickoff.triggered)
      && cfgActive
      && !cfgActive.stopped
      && (cfgIntvOn || cfgHasActionableTask)
      && switchedToActiveRunOrIntv
    ) {
      const agentsSvcNow = runtime && typeof runtime.get === 'function' ? runtime.get('agents') : null
      const leadAgNow = agentsSvcNow && typeof agentsSvcNow.get === 'function' ? agentsSvcNow.get(targetSessionForBoard) : null
      if (leadAgNow && leadAgNow.status !== 'running') {
        scheduleChiefTurnReview(makeChiefDeps(runtime), {
          agent: leadAgNow,
          sessionId: targetSessionForBoard,
          abnormalTrigger: 'config_activated',
        })
      }
    }
    const needsFullSyncView = Boolean(
      (body && body.directSwitchMainModel)
      || (body && body.directSetAgentEffort)
      || (immediateKickoff && (immediateKickoff.triggered || immediateKickoff.queuedApproval || immediateKickoff.queuedSuggestion)),
    )
    const view = needsFullSyncView
      ? await getChiefView(makeChiefDeps(runtime), sessionId, { autoSummarize: false })
      : await getChiefViewWithTimeout(makeChiefDeps(runtime), sessionId, { autoSummarize: false })
    const latestBoard = targetSessionForBoard ? boardForSession(boardFileFor(targetSessionForBoard)) : null
    const curChiefName = (updated && updated.config && typeof updated.config.chiefName === 'string')
      ? updated.config.chiefName
      : (resolveWorkspaceConfig(loadChiefState(), rootSid).chiefName || '')
    sendJson(res, updated && updated.ok === false ? 400 : 200, {
      ...updated,
      chiefName: curChiefName,
      ...(updated && updated.config
        ? { config: { ...updated.config, chiefName: curChiefName } }
        : {}),
      ...(effortRes ? { effortRes } : {}),
      ...(switchModelRes ? { switchModelRes } : {}),
      ...(immediateKickoff ? { immediateKickoff } : {}),
      ...(latestBoard ? { board: latestBoard } : {}),
      ...(view ? { view } : { viewDeferred: true }),
    })
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}

export async function handleChiefApproval(ctx, req, res) {
  const { runtime, boardFileFor, boardForSession, makeChiefDeps, sendJson, readBody, markSessionActivated, requirePost } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req)
    const sessionId = typeof body?.session === 'string' ? body.session : ''
    markSessionActivated(sessionId)
    const out = await handleApprovalDecision(makeChiefDeps(runtime), {
      sessionId,
      approvalId: typeof body?.id === 'string' ? body.id : '',
      decision: body?.decision === 'approve' ? 'approve' : 'reject',
      reason: typeof body?.reason === 'string' ? body.reason : '',
      expectedEpoch: Number(body?.expectedEpoch ?? body?.controlEpoch ?? 0) || 0,
    })
    const board = out.ok && sessionId ? boardForSession(boardFileFor(sessionId)) : undefined
    sendJson(res, out.ok ? 200 : 400, board ? { ...out, board } : out)
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}

export async function handleChiefElevation(ctx, req, res) {
  const { runtime, boardFileFor, boardForSession, makeChiefDeps, sendJson, readBody, markSessionActivated, requirePost } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req)
    const sessionId = typeof body?.session === 'string' ? body.session : ''
    markSessionActivated(sessionId)
    const out = await handleElevationDecision(makeChiefDeps(runtime), {
      sessionId,
      elevationId: typeof body?.id === 'string' ? body.id : '',
      decision: body?.decision === 'approve' ? 'approve' : 'reject',
      targetMode: typeof body?.targetMode === 'string' ? body.targetMode : '',
      confirmedChiefRisk: Boolean(body?.confirmedChiefRisk),
    })
    const board = sessionId ? boardForSession(boardFileFor(sessionId)) : undefined
    sendJson(res, out.ok ? 200 : 400, board ? { ...out, board } : out)
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}

export async function handleChiefSuggestObjective(ctx, req, res) {
  const { runtime, makeChiefDeps, sendJson, readBody, markSessionActivated, requirePost } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req).catch(() => ({}))
    const sessionId = typeof body?.session === 'string' ? body.session : ''
    markSessionActivated(sessionId)
    const out = await suggestCoreObjectiveWithChief(makeChiefDeps(runtime), {
      sessionId,
      draft: typeof body?.draft === 'string' ? body.draft : '',
      mode: typeof body?.mode === 'string' ? body.mode : 'auto',
      previousSuggestions: Array.isArray(body?.previousSuggestions) ? body.previousSuggestions : [],
    })
    sendJson(res, out && out.ok === false ? 400 : 200, out)
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}

export async function handleChiefRecommendCompact(ctx, req, res) {
  const { runtime, makeChiefDeps, sendJson, readBody, markSessionActivated, requirePost } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req).catch(() => ({}))
    const sessionId = typeof body?.session === 'string' ? body.session : ''
    markSessionActivated(sessionId)
    const out = await recommendAndSetCompactThreshold(makeChiefDeps(runtime), { sessionId })
    sendJson(res, out && out.ok === false ? 400 : 200, out)
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}

export async function handleChiefLink(ctx, req, res) {
  const { deps, runtime, makeChiefDeps, resolveRootSessionId, sendJson, readBody, markSessionActivated, requirePost } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req)
    const sessionId = typeof body.session === 'string' ? body.session : ''
    const rootA = resolveRootSessionId(sessionId) || sessionId
    const op = typeof body.op === 'string' ? body.op.trim() : ''
    const chiefDeps = makeChiefDeps(runtime)

    if (op === 'bubble_refresh') {
      const scanInfo = refreshBubbleDiscovery(runtime, deps.hostState)
      const view = await getChiefViewWithTimeout(chiefDeps, rootA, { autoSummarize: false })
      const bNow = (view && view.bubble) || computeBubbleState(chiefDeps, rootA, loadChiefState(), null)
      const totalHarnesses = ((bNow.enrolledHarnesses || []).filter(h => h && h.installed !== false).length)
        + ((bNow.availableHarnesses || []).length)
      const otherList = Array.isArray(view && view.otherSessions) ? view.otherSessions : []
      sendJson(res, 200, {
        ok: true,
        refreshed: {
          harnesses: totalHarnesses || Number(scanInfo && scanInfo.localHarnesses) || 0,
          otherSessions: otherList.length,
          dormantSessions: otherList.filter(s => s && s.dormant).length,
        },
        bubble: bNow,
        ...(view ? { view } : { viewDeferred: true }),
      })
      return
    }

    markSessionActivated(rootA)
    const dirNow = await listPeerDirectory(chiefDeps, rootA).catch(() => ({ targets: [], cluster: [] }))
    const bState = computeBubbleState(chiefDeps, rootA, loadChiefState(), dirNow)
    const LOCK_ERR = '🔒 协同水泡工作中已锁死结构，不允许中途拆解或改动编队；请等待全员收工或点击「⏹ 急停解体」'

    if (op === 'bubble_emergency_stop') {
      const subagents = runtime && typeof runtime.get === 'function' ? runtime.get('subagents') : null
      const agentsSvc = runtime && typeof runtime.get === 'function' ? runtime.get('agents') : null
      const fence = deps.hostState && deps.hostState.cancelFence
      const fencedIds = new Set()
      if (rootA && fence && typeof fence.arm === 'function') {
        fence.arm(rootA, 'bubble_emergency_stop')
        fencedIds.add(rootA)
      }
      let stoppedCount = 0
      if (deps.hostState.activeBubbleRuns instanceof Map) {
        for (const [rKey, run] of [...deps.hostState.activeBubbleRuns.entries()]) {
          if (!run || (run.rootId && run.rootId !== rootA)) continue
          try { run.abortController?.abort() } catch {}
          try { if (typeof run.terminate === 'function') run.terminate() } catch {}
          if (run.childId && fence && typeof fence.arm === 'function' && !fencedIds.has(run.childId)) {
            fence.arm(run.childId, 'bubble_emergency_stop')
            fencedIds.add(run.childId)
          }
          try {
            if (run.childId && subagents && typeof subagents.interrupt === 'function') {
              subagents.interrupt(run.childId, { kind: 'user' })
            }
          } catch {}
          deps.hostState.activeBubbleRuns.delete(rKey)
          stoppedCount += 1
        }
      }
      for (const peer of (dirNow.targets || [])) {
        if (!peer || !peer.id) continue
        if (fence && typeof fence.arm === 'function' && !fencedIds.has(peer.id)) {
          fence.arm(peer.id, 'bubble_emergency_stop')
          fencedIds.add(peer.id)
        }
        if (peer.kind === 'subagent' && peer.status === 'running') {
          if (subagents && typeof subagents.interrupt === 'function') {
            try {
              subagents.interrupt(peer.id, { kind: 'user' })
              stoppedCount += 1
            } catch {}
          }
        } else if (peer.kind === 'peer-session' && peer.id !== rootA) {
          if (peer.status === 'running' && agentsSvc && typeof agentsSvc.get === 'function') {
            try {
              const peerAgent = agentsSvc.get(peer.id)
              if (peerAgent && typeof peerAgent.cancel === 'function') {
                peerAgent.cancel({ kind: 'user' })
                stoppedCount += 1
              }
            } catch {}
          }
          try {
            deps.hostState.activeAutoContinue?.cancelSession?.(peer.id, 'bubble emergency stop')
          } catch {}
        }
      }
      try {
        deps.hostState.activeAutoContinue?.cancelSession?.(rootA, 'bubble emergency stop')
      } catch {}
      try {
        updateChiefConfig({
          sessionId: rootA,
          emergencyStopIntervention: true,
          byUser: true,
          _fromUiPanel: true,
        })
      } catch {}
      try {
        const jm = deps.hostState && deps.hostState.hostJobsMonitor
        if (jm && typeof jm.listJobs === 'function' && typeof jm.controlJob === 'function') {
          for (const job of jm.listJobs(rootA)) {
            if (job && (job.status === 'running' || job.status === 'stopping')) {
              try {
                const kr = await jm.controlJob(rootA, { op: 'kill', jobId: job.jobId })
                if (kr && kr.ok) stoppedCount += 1
              } catch {}
            }
          }
        }
      } catch {}
      setBubbleManualLock(rootA, { locked: false, reason: 'emergency_stop' })
      appendChiefAuditLog(rootA, {
        kind: 'bubble_emergency_stop',
        decision: 'allowed',
        tool: 'bubble_emergency_stop',
        reason: `触发水泡急停解体，终止 ${stoppedCount} 个在途成员并释放结构锁`,
      })
      mutateChiefState((st) => {
        const ws = ensureMissionWorkspace(st, rootA)
        ws.chat.push({
          id: nextId('chat'),
          role: 'chief',
          kind: 'receipt',
          text: `- 【⏹ 水泡急停解体】已中断 ${stoppedCount} 个在途执行并解除协同编队锁死。`,
          actions: ['🔓 结构已解锁'],
          at: Date.now(),
        })
        if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
      })
      const view = await getChiefView(chiefDeps, rootA, { autoSummarize: false })
      sendJson(res, 200, { ok: true, stoppedCount, view })
      return
    }

    if (op === 'bubble_lock') {
      const wantLock = Boolean(body.locked)
      if (!wantLock && bState.autoLocked) {
        sendJson(res, 409, {
          ok: false,
          locked: true,
          error: '🔒 仍有成员或外部 Harness 运行中，无法直接解锁；请等待完结或点击「⏹ 急停解体」',
          bubble: bState,
        })
        return
      }
      const lockRes = setBubbleManualLock(rootA, {
        locked: wantLock,
        reason: typeof body.reason === 'string' ? body.reason : '',
      })
      if (!lockRes.ok) {
        sendJson(res, 400, lockRes)
        return
      }
      const view = await getChiefViewWithTimeout(chiefDeps, rootA, { autoSummarize: false })
      const bNext = (view && view.bubble) || computeBubbleState(chiefDeps, rootA, loadChiefState(), dirNow)
      sendJson(res, 200, { ...lockRes, bubble: bNext, ...(view ? { view } : { viewDeferred: true }) })
      return
    }

    if (op === 'harness_toggle') {
      if (bState.locked && body.force !== true) {
        sendJson(res, 409, { ok: false, locked: true, error: LOCK_ERR, bubble: bState })
        return
      }
      const hRes = setBubbleHarnessMembership(rootA, {
        provider: body.provider,
        label: body.label,
        role: body.role,
        joined: Boolean(body.joined),
      })
      if (!hRes.ok) {
        sendJson(res, 400, hRes)
        return
      }
      const view = await getChiefViewWithTimeout(chiefDeps, rootA, { autoSummarize: false })
      const bNext = (view && view.bubble) || computeBubbleState(chiefDeps, rootA, loadChiefState(), dirNow)
      sendJson(res, 200, { ...hRes, bubble: bNext, ...(view ? { view } : { viewDeferred: true }) })
      return
    }

    if (op === 'harness_dispatch') {
      const provider = clamp(String(body.provider || '').trim(), 64)
      const taskText = typeof body.text === 'string' ? body.text.trim() : ''
      const taskLabel = clamp(String(body.label || taskText || provider).trim(), 48)
      const rawChain = body.chainNext && typeof body.chainNext === 'object' ? body.chainNext : null
      const chainNext = rawChain && rawChain.provider
        ? { provider: clamp(String(rawChain.provider).trim(), 64), instruction: clamp(String(rawChain.instruction || '').trim(), 600) }
        : null
      const disp = await dispatchBubbleHarness(chiefDeps, {
        rootId: rootA,
        provider,
        text: taskText,
        label: taskLabel,
        fromLabel: resolveWorkspaceConfig(loadChiefState(), rootA).chiefName || 'DSH 助手',
        force: body.force === true,
        allowAutoEnroll: true,
        readOnly: body.readOnly === true,
        chainNext,
      })
      if (!disp.ok) {
        const status = disp.statusCode || (disp.locked ? 409 : 400)
        sendJson(res, status, disp)
        return
      }
      const view = await getChiefView(chiefDeps, rootA, { autoSummarize: false })
      sendJson(res, 200, { ok: true, runId: disp.runId, childId: disp.childId, transport: disp.transport, sandbox: disp.sandbox, view })
      return
    }

    if (bState.locked && body.force !== true) {
      sendJson(res, 409, { ok: false, locked: true, error: LOCK_ERR, bubble: bState })
      return
    }
    const peerSession = typeof body.peerSession === 'string' ? body.peerSession : ''
    const rootB = resolveRootSessionId(peerSession) || peerSession
    const linked = Boolean(body.linked)
    const out = setPeerLink(rootA, rootB, linked)
    if (!out.ok) {
      sendJson(res, 400, out)
      return
    }
    const view = await getChiefView(chiefDeps, rootA, { autoSummarize: false })
    sendJson(res, 200, { ...out, view })
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}

export async function handleChiefSuggestion(ctx, req, res) {
  const { runtime, boardFileFor, boardForSession, makeChiefDeps, sendJson, readBody, markSessionActivated, requirePost } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req)
    const sessionId = typeof body.session === 'string' ? body.session : ''
    markSessionActivated(sessionId)
    const isBatch = body.decision === 'execute_batch' || body.batch === true
    const out = isBatch
      ? await executeBatchSuggestions(makeChiefDeps(runtime), {
          sessionId,
          ids: Array.isArray(body.ids) ? body.ids : [],
          includeGoalApproval: Boolean(body.includeGoalApproval),
          pinGlobalDefault: typeof body.pinGlobal === 'boolean'
            ? body.pinGlobal
            : (typeof body.pinGlobalDefault === 'boolean' ? body.pinGlobalDefault : undefined),
        })
      : await handleSuggestionDecision(makeChiefDeps(runtime), {
          sessionId,
          suggestionId: typeof body.id === 'string' ? body.id : '',
          decision: body.decision === 'approve' ? 'approve' : 'dismiss',
          editedText: typeof body.text === 'string' ? body.text : '',
          boundField: typeof body.boundField === 'string' ? body.boundField : '',
          pinGlobal: typeof body.pinGlobal === 'boolean' ? body.pinGlobal : undefined,
        })
    const board = out.ok && sessionId ? boardForSession(boardFileFor(sessionId)) : undefined
    sendJson(res, out.ok ? 200 : 400, board ? { ...out, board } : out)
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}

export async function handleChiefConsolidateBounds(ctx, req, res) {
  const { runtime, boardFileFor, boardForSession, makeChiefDeps, sendJson, readBody, markSessionActivated, requirePost } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req)
    const sessionId = typeof body.session === 'string' ? body.session : ''
    markSessionActivated(sessionId)
    const out = await consolidateBoundsWithChief(makeChiefDeps(runtime), {
      sessionId,
      field: typeof body.field === 'string' ? body.field : '',
      items: Array.isArray(body.items) ? body.items : [],
      instruction: typeof body.instruction === 'string' ? body.instruction : '',
    })
    const board = sessionId ? boardForSession(boardFileFor(sessionId)) : undefined
    sendJson(res, out.ok ? 200 : 400, board ? { ...out, board } : out)
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}
