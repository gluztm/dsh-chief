#!/usr/bin/env node
/**
 * verify-v300-mission-gate.mjs — DSH Chief v3.0.0 战线 Mission 解耦门禁（M1–M8）
 */
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG = path.resolve(__dirname, '..')
const modUrl = (rel) => pathToFileURL(path.join(PKG, rel)).href

const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-chief-v300-mission-'))
const prevEnv = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE, DSH_HOME: process.env.DSH_HOME }
process.env.HOME = tmpHome
process.env.USERPROFILE = tmpHome
process.env.DSH_HOME = path.join(tmpHome, '.dsh')
fs.mkdirSync(path.join(process.env.DSH_HOME, 'chief'), { recursive: true })
fs.mkdirSync(path.join(process.env.DSH_HOME, 'sessions'), { recursive: true })

// Sentinel native JSONL session file — must remain 100% untouched
const sentinelJsonl = path.join(process.env.DSH_HOME, 'sessions', 'sess-legacy-jsonl.jsonl')
const sentinelBody = JSON.stringify({ role: 'user', content: 'keep untouched' }) + '\n'
fs.writeFileSync(sentinelJsonl, sentinelBody, 'utf8')
const sentinelHash = crypto.createHash('md5').update(sentinelBody).digest('hex')

const SAFETY_MD5 = {
  'src/server/chief-executor.js': '3e67d1f68d7c6be42f83028934e9bdf7',
  'src/server/safety/audit-log.js': '4676b02c29dcf1d1ab8058555f487e2d',
  'src/server/safety/command-analyzer.js': 'e8756b7ef41d94ba219f762b7563f014',
  'src/server/safety/guard-walls.js': '0eba862d8e2571fa5a89970f61d35363',
  'src/server/safety/index.js': '3c9661bd7e281b911413493982a71cce',
  'src/server/safety/invariant-guards.js': '1f03c39765f1400e265f0fe4d1799de7',
  'src/server/safety/path-guard.js': 'b480219776335b5f9b35ebe3686fc023',
  'src/server/safety/policy-engine.js': 'bd4b4a0f41f186f25dac0622ece0e177',
  'src/server/safety/policy-plugin.js': 'f24fff12e577effa2cd99f3db38219a1',
  'src/server/safety/tool-gate.js': '04a64665a08b87ea24d0575afb5a0a3e',
}

async function run() {
  const pkgMod = await import(modUrl('index.js'))
  const missionMod = await import(modUrl('src/server/board/mission-store.js'))
  const schemaMod = await import(modUrl('src/server/core/state-schema.js'))
  const stateMod = await import(modUrl('src/server/core/chief-state.js'))
  const storeMod = await import(modUrl('src/server/board/board-store.js'))
  const boardSchemaMod = await import(modUrl('src/server/board/board-schema.js'))
  const actionsMod = await import(modUrl('src/server/board/board-actions.js'))
  const archMod = await import(modUrl('src/server/memory/archives.js'))
  const mediaMod = await import(modUrl('src/server/core/state-media.js'))
  const chiefMod = await import(modUrl('src/server/core/chief.js'))
  const digestMod = await import(modUrl('src/server/memory/digest.js'))
  const busMod = await import(modUrl('src/server/extensions/extension-bus.js'))
  const routesMod = await import(modUrl('src/server/core/api-routes.js'))

  const boardsDir = path.join(tmpHome, 'boards')
  fs.mkdirSync(boardsDir, { recursive: true })
  const wsAlpha = path.join(tmpHome, 'repo-alpha')
  fs.mkdirSync(wsAlpha, { recursive: true })

  let nextCreatedSeq = 1
  const createdSessions = []
  const sessionCwds = new Map()
  const liveAgentsMap = new Map()
  const kickedMessages = []
  const mkMockAgent = (sid) => ({
    id: sid,
    status: 'idle',
    async followup(msg) {
      kickedMessages.push({ sid, via: 'followup', msg })
    },
  })
  const runtime = {
    get(name) {
      if (name === 'agents') {
        return {
          get(sid) { return liveAgentsMap.get(sid) || null },
          list() { return Array.from(liveAgentsMap.values()) },
        }
      }
      if (name === 'sessionController') {
        return {
          async create(opts = {}) {
            const sid = `sess-created-${nextCreatedSeq++}`
            createdSessions.push({ sid, ...opts })
            sessionCwds.set(sid, opts.cwd || wsAlpha)
            liveAgentsMap.set(sid, mkMockAgent(sid))
            return { sessionId: sid, ...opts }
          },
          async resolveAgent(sid) {
            const ag = liveAgentsMap.get(sid) || mkMockAgent(sid)
            liveAgentsMap.set(sid, ag)
            return { agent: ag }
          },
          async prompt(req, source) {
            kickedMessages.push({ sid: req.sessionId, via: 'controller-prompt', req, source, msg: { content: req.content, source } })
            return { accepted: true }
          },
        }
      }
      if (name === 'connection') {
        return {
          requestRejection({ headers = {} }) {
            const org = String(headers.origin || '').toLowerCase()
            if (org && !org.includes('127.0.0.1') && !org.includes('localhost')) return 403
            return 0
          },
        }
      }
      return null
    },
  }
  const hostState = {
    digestSeenByAgent: new Map(),
    lastModelTurnAt: new Map(),
    coldCompactInFlight: new Set(),
    lastExtContextReport: null,
    extensionBus: null,
    activeRuntime: runtime,
    autoSteeredTurns: new Set(),
    liveToolActivity: new Map(),
  }

  const emittedEvents = []
  const deps = {
    hostState,
    resolveRootSessionId: (s) => String(s || '').trim() || 'global',
    getSessionCwd: (_rtOrSid, maybeSid) => {
      const sid = typeof maybeSid === 'string' ? maybeSid : _rtOrSid
      return sessionCwds.get(sid) || wsAlpha
    },
    resolveWorkspaceIdForSession: () => 'ws-v300-test',
    resolveBoundRootSid: (s) => String(s || '').trim() || 'global',
    readPending: () => null,
    writePending: () => {},
    readPendingDeploy: () => null,
    writePendingDeploy: () => {},
    getSessionContextBreakdown: () => null,
    listLinkedPeerSessionIds: () => [],
    linkedPeersForSession: () => [],
    refreshSubagentTree: () => [],
    executeSubagentAction: () => ({ ok: true }),
    fetchTeamTasks: () => [],
    probeSubagentSupport: () => ({ supported: true }),
    resolveAgentIdentity: () => ({ role: 'lead' }),
    transcriptTimes: () => ({}),
    makeChiefDeps: () => deps,
    sessionName: (sid) => `Session-${sid}`,
    sharedBoardFile: () => path.join(process.env.DSH_HOME, 'chief', 'board.json'),
    sessionBoardFile: (root) => path.join(process.env.DSH_HOME, 'chief', 'boards', `${deps.resolveMissionId(root)}.json`),
    boardFile: (sid) => {
      const root = deps.resolveRootSessionId(sid)
      return root && root !== 'global' ? deps.sessionBoardFile(root) : deps.sharedBoardFile()
    },
    boardFileFor: (root) => (root && root !== 'global' ? deps.sessionBoardFile(root) : deps.sharedBoardFile()),
    loadChiefState: stateMod.loadChiefState,
    saveChiefState: stateMod.saveChiefState,
    ensureWorkspace: stateMod.ensureWorkspace,
    ensureMissionWorkspace: stateMod.ensureMissionWorkspace,
    activateChiefSession: stateMod.activateChiefSession,
    deactivateChiefSession: stateMod.deactivateChiefSession,
    isChiefSessionEnabled: stateMod.isChiefSessionEnabled,
    buildHandoffMarkdown: () => ({ text: '# Auto Handoff\n- Objective: Deliver v3.0.0\n' }),
    normalizeText: (s, max = 500) => String(s || '').trim().slice(0, max),
    clip: (s, max = 200) => String(s || '').slice(0, max),
    archiveTarget: (rt, rootId, extra = '') => mediaMod.archiveTargetForRoot(deps, rootId, extra),
    mutateArchive: archMod.mutateArchive,
  }

  const missionStore = missionMod.createMissionStore(deps)
  Object.assign(deps, missionStore)
  stateMod.registerMissionIdResolver(missionStore.resolveMissionId)
  schemaMod.registerMissionRetiredChecker(missionStore.isRetiredSession)
  stateMod.registerRetiredSessionChecker(missionStore.isRetiredSession)
  Object.assign(deps, storeMod.createBoardStore(deps))
  deps.sharedBoardFile = deps.boardFile
  deps.boardFile = (sid) => {
    const root = deps.resolveRootSessionId(sid)
    return root && root !== 'global' ? deps.sessionBoardFile(root) : deps.sharedBoardFile()
  }
  deps.boardFileFor = (root) => (root && root !== 'global' ? deps.sessionBoardFile(root) : deps.sharedBoardFile())
  const unregEvent = schemaMod.registerChiefLifecycleSink((type, payload) => {
    emittedEvents.push({ type, payload })
  })
  deps.emitChiefEvent = (type, payload) => {
    emittedEvents.push({ type, payload })
    bus?.emitChiefEvent?.(type, payload)
  }

  const bus = busMod.createChiefExtensionBus(deps, null)
  hostState.extensionBus = bus
  const boardActions = actionsMod.createBoardActions(deps)
  deps.runAction = boardActions.runAction
  deps.boundaries = boardActions.boundaries

  try {
    // M1: Legacy unmapped session fallback
    const legacySid = 'sess-legacy-unmapped'
    assert.equal(deps.resolveMissionId(legacySid), legacySid, 'M1: legacy session resolves to itself')
    assert.equal(deps.isRetiredSession(legacySid), false, 'M1: legacy session not retired')

    // M2: Lazy implicit Mission creation (zero-copy missionId === rootSid)
    const oldSid = 'sess-mission-lead-1'
    sessionCwds.set(oldSid, wsAlpha)
    stateMod.activateChiefSession(oldSid, 'v300-test')
    const impMsn = deps.ensureImplicitMissionForSession(runtime, oldSid, { title: 'Alpha Mainline', objective: 'Ship M1' })
    assert.ok(impMsn && impMsn.id, 'M2: implicit mission returned')
    assert.equal(impMsn.id, oldSid, 'M2: implicit mission keeps zero-copy id === rootSid')
    assert.equal(impMsn.generation, 1)
    assert.equal(deps.resolveMissionId(oldSid), oldSid)

    // M3: Same-cwd blank session candidate discovery & independent isolation
    const blankSid = 'sess-blank-sibling'
    sessionCwds.set(blankSid, wsAlpha)
    const snapMeta = deps.buildMissionMetaForSnapshot(runtime, blankSid)
    assert.equal(snapMeta.isMapped, false, 'M3: unmapped blank session sees isMapped=false')
    assert.ok(snapMeta.candidateMissions.some(c => c.id === impMsn.id), 'M3: discovers active same-cwd Mission')
    const ind = deps.createIndependentMissionForSession(runtime, blankSid, 'Independent Branch')
    assert.equal(ind.ok, true)
    assert.notEqual(ind.mission.id, impMsn.id, 'M3: independent mission is isolated')

    // M4: 2-sec pit-stop swap (zero-copy river, board, archive + handoff pinned on desk + reset runtimeGuard)
    const bFile = deps.boardFile(oldSid)
    const board = deps.loadBoard(bFile)
    board.objective = 'Zero-copy v3.0.0 Mission'
    board.tasks.push({ id: 't-keep', title: 'Survive pit-stop swap', status: 'in_progress', updatedAt: Date.now() })
    deps.saveBoard(board, bFile)

    const st1 = stateMod.loadChiefState()
    const riverWs = stateMod.ensureMissionWorkspace(st1, oldSid)
    riverWs.chat.push({ id: 'c1', role: 'chief', text: 'River survives swap', ts: Date.now() })
    riverWs.facts.push({ id: 'f1', text: 'Mission invariant fact', at: Date.now() })
    const sessWs = stateMod.ensureWorkspace(st1, oldSid)
    sessWs.runtimeGuard = {
      interventionTurns: 4,
      unchangedCount: 3,
      circuitBroken: true,
      circuitReason: 'test-circuit',
    }
    stateMod.saveChiefState(st1)

    const oldTargetOpt = mediaMod.archiveTargetForRoot(deps, oldSid)
    const archRes = archMod.mutateArchive({
      op: 'save',
      rootSessionId: oldSid,
      title: 'Architecture Note',
      summary: 'Important detail kept in Mission archive',
      body: 'Full details...',
      folder: 'notes',
      by: 'test',
    }, oldTargetOpt)
    assert.equal(archRes.ok, true, 'M4: saved archive item before swap')
    const archRec = archRes.item

    const peerSid = 'sess-peer-collab-1'
    stateMod.activateChiefSession(peerSid, 'v300-peer')
    stateMod.setPeerLink(oldSid, peerSid, true)

    const swapRes = await deps.pitStopSwapMission(runtime, {
      sessionId: oldSid,
      customNote: 'Proceed cleanly on #2',
    })
    assert.equal(swapRes.ok, true, 'M4: pitStopSwapMission succeeded')
    const newSid = swapRes.newSessionId
    assert.ok(newSid && newSid !== oldSid, 'M4: new 0-history session created')
    assert.equal(swapRes.generation, 2, 'M4: generation incremented to #2')
    assert.ok(swapRes.handoffArchiveId, 'M4: handoff archive created and pinned on desk')
    assert.equal(swapRes.migratedPeersCount, 1, 'M4: migrated linked peer window to new session')
    const stAfterPeer = stateMod.loadChiefState({ forceDisk: true })
    const peerClusterAfter = stateMod.getLinkedCluster(stAfterPeer, peerSid)
    assert.ok(peerClusterAfter.includes(newSid) && !peerClusterAfter.includes(oldSid), 'M4: peer cluster auto-rebound oldSid -> newSid')
    assert.equal(deps.resolveMissionId(newSid), impMsn.id, 'M4: new session resolves to same Mission ID')
    assert.equal(deps.resolveMissionId(oldSid), impMsn.id, 'M4: retired session still resolves Mission ID for read-only view')

    // Verify zero-copy inheritance on new session
    const newBoard = deps.loadBoard(deps.boardFile(newSid))
    assert.equal(newBoard.objective, 'Zero-copy v3.0.0 Mission', 'M4: board objective inherited without copy')
    assert.ok(newBoard.tasks.some(t => t.id === 't-keep'), 'M4: task inherited without copy')
    const st2 = stateMod.loadChiefState()
    const newRiver = stateMod.ensureMissionWorkspace(st2, newSid)
    assert.ok(newRiver.chat.some(m => m.id === 'c1'), 'M4: Chief river chat inherited')
    assert.ok(newRiver.facts.some(f => f.id === 'f1'), 'M4: Chief facts inherited')
    const newTargetOpt = mediaMod.archiveTargetForRoot(deps, newSid)
    const listedArch = archMod.listArchiveHeaders(deps.resolveMissionId(newSid), {}, newTargetOpt)
    assert.ok(listedArch.items.some(a => a.id === archRec.id), 'M4: archives inherited cleanly')
    const handoffItem = listedArch.items.find(a => a.id === swapRes.handoffArchiveId)
    assert.ok(handoffItem && handoffItem.takenOut === true, 'M4: swap handoff pinned on desk')
    const newSessWs = stateMod.ensureWorkspace(st2, newSid)
    assert.equal(newSessWs.runtimeGuard.interventionTurns, 0, 'M4: runtimeGuard counter reset on new host')
    assert.equal(newSessWs.runtimeGuard.circuitBroken, false, 'M4: circuit breaker reset on new host')
    assert.ok(emittedEvents.some(e => e.type === 'chief:mission-swapped' && e.payload.newSessionId === newSid), 'M4: emitted swap event')

    // M5: Single-active battery lock on retired session
    assert.equal(deps.isRetiredSession(oldSid), true, 'M5: old session marked retired')
    assert.equal(deps.isRetiredSession(newSid), false, 'M5: new session is active')
    const stAfter = stateMod.loadChiefState()
    assert.equal(schemaMod.isChiefSessionEnabled(stAfter, oldSid), false, 'M5: retired session forced disabled for auto-hooks')
    assert.equal(schemaMod.isChiefSessionEnabled(stAfter, newSid), true, 'M5: new active session auto-enabled')

    const retiredWrite = boardActions.runAction({
      action: 'task.add',
      session: oldSid,
      title: 'Blocked write from retired chat',
    })
    assert.equal(retiredWrite.ok, false, 'M5: retired session blocked from mutating Mission board')
    assert.equal(retiredWrite.retired, true, 'M5: returns retired: true flag')
    assert.equal(retiredWrite.activeSessionId, newSid, 'M5: directs to active session ID')
    assert.ok(!deps.loadBoard(deps.boardFile(newSid)).tasks.some(t => t.title === 'Blocked write from retired chat'), 'M5: no board mutation leaked')

    const activeWrite = boardActions.runAction({
      action: 'task.add',
      session: newSid,
      title: 'Valid write from active #2',
    })
    assert.equal(activeWrite.ok, true, 'M5: active #2 writes normally')

    // M6: Standby Commander Room Mission CRUD + bind
    const standby = deps.createStandbyMission(runtime, { title: 'Standby Room Mission', cwd: wsAlpha, objective: 'Wait for order' })
    assert.ok(standby && standby.id, 'M6: standby mission created without session')
    assert.equal(standby.activeSessionId, '')
    assert.equal(deps.renameMission(standby.id, 'Renamed Standby').mission.title, 'Renamed Standby', 'M6: rename')
    assert.equal(deps.setMissionStatus(standby.id, 'paused').mission.status, 'paused', 'M6: pause')
    assert.equal(deps.setMissionStatus(standby.id, 'active').mission.status, 'active', 'M6: resume')
    const bound = deps.bindSessionToMission(runtime, { missionId: standby.id, sessionId: 'sess-fresh-claim' })
    assert.equal(bound.ok, true)
    assert.equal(deps.resolveMissionId('sess-fresh-claim'), standby.id, 'M6: bind maps session -> mission')

    // M7: HTTP /api/dsh-chief/missions via createApiRoutes + native JSONL untouched check
    const routesApi = routesMod.createApiRoutes(deps)
    const routeList = routesApi.routeTable(runtime)
    const missionsRoute = routeList.find(r => r.path.endsWith('/missions'))
    assert.ok(missionsRoute, 'M7: /missions route mounted in createApiRoutes')
    const server = http.createServer((req, res) => {
      if (req.url.startsWith(missionsRoute.path)) {
        void missionsRoute.handler(req, res)
      } else {
        res.statusCode = 404; res.end()
      }
    })
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
    const port = server.address().port
    try {
      const crossRes = await fetch(`http://127.0.0.1:${port}${missionsRoute.path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://evil.example' },
        body: JSON.stringify({ op: 'list', session: newSid }),
      })
      assert.equal(crossRes.status, 403, 'M7: cross-origin POST rejected 403')

      const getRes = await fetch(`http://127.0.0.1:${port}${missionsRoute.path}`)
      assert.equal(getRes.status, 405, 'M7: GET rejected 405')

      const listRes = await fetch(`http://127.0.0.1:${port}${missionsRoute.path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: `http://127.0.0.1:${port}` },
        body: JSON.stringify({ op: 'list', session: newSid }),
      })
      assert.equal(listRes.status, 200)
      const listJson = await listRes.json()
      assert.equal(listJson.ok, true)
      assert.ok(listJson.missions.length >= 3, 'M7: HTTP list returns created missions')

      // M9: Blank cwd fallback, live tool/task telemetry, @lead digest visibility & client.js markers
      const blankCreateRes = await fetch(`http://127.0.0.1:${port}${missionsRoute.path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: `http://127.0.0.1:${port}` },
        body: JSON.stringify({
          op: 'create',
          session: newSid,
          title: 'Inherited CWD Line',
          cwd: '',
          objective: 'Verify auto cwd inheritance',
          launchSession: false,
        }),
      })
      assert.equal(blankCreateRes.status, 200)
      const blankCreateJson = await blankCreateRes.json()
      assert.equal(blankCreateJson.ok, true, 'M9: blank cwd mission create succeeds')
      assert.equal(blankCreateJson.mission.cwd, wsAlpha, 'M9: blank cwd inherits active session workspace')

      boardActions.runAction({
        action: 'task.update',
        session: newSid,
        id: 't-keep',
        status: 'doing',
      })
      hostState.liveToolActivity.set(newSid, {
        running: true,
        toolCalls: 4,
        lastTool: 'edit_file',
        lastTarget: 'app.js',
        updatedAt: Date.now(),
      })
      const liveListRes = await fetch(`http://127.0.0.1:${port}${missionsRoute.path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: `http://127.0.0.1:${port}` },
        body: JSON.stringify({ op: 'list', session: blankSid }),
      })
      assert.equal(liveListRes.status, 200)
      const liveListJson = await liveListRes.json()
      assert.equal(liveListJson.ok, true)
      const liveMsn = liveListJson.missions.find(m => m.id === impMsn.id)
      assert.ok(liveMsn && liveMsn.boardSummary && liveMsn.boardSummary.objective === 'Zero-copy v3.0.0 Mission', 'M9: summarizeMission includes boardSummary.objective')
      assert.ok(liveMsn.boardSummary.counts && liveMsn.boardSummary.counts.doing >= 1, 'M9: summarizeMission counts active doing tasks')
      assert.ok(Array.isArray(liveMsn.boardSummary.activeTasks) && liveMsn.boardSummary.activeTasks.length >= 1, 'M9: summarizeMission exposes activeTasks titles')
      assert.equal(liveMsn.liveState && liveMsn.liveState.running, true, 'M9: summarizeMission exposes live running state')
      assert.equal(liveMsn.liveState && liveMsn.liveState.lastTool, 'edit_file', 'M9: summarizeMission exposes active tool name')
      assert.equal(liveMsn.latestHandoffArchiveId, swapRes.handoffArchiveId, 'M9: summarizeMission exposes latestHandoffArchiveId')
      assert.equal(typeof liveMsn.activeSessionHasMessages, 'boolean', 'M9: summarizeMission exposes activeSessionHasMessages')
      assert.ok(Array.isArray(liveListJson.liveSessions) && liveListJson.liveSessions.some(s => s.sessionId === newSid && s.running), 'M9: op=list returns liveSessions pulse')

      const pulseForOther = deps.listLiveSessionPulse(runtime, blankSid)
      const renderedWithLive = digestMod.renderDigest(newBoard, {
        missionMeta: deps.buildMissionMetaForSnapshot(runtime, blankSid),
        liveSessionsPulse: pulseForOther,
      })
      assert.ok(renderedWithLive.includes('🧵 任务线：'), 'M9: renderDigest surfaces current Mission header')
      assert.ok(renderedWithLive.includes('🟢 本机正在运行的其他会话'), 'M9: renderDigest surfaces other running sessions to @lead')
      assert.ok(renderedWithLive.includes('edit_file'), 'M9: renderDigest includes live tool name')
      const renderedQuiet = digestMod.renderDigest(newBoard, { missionMeta: null, liveSessionsPulse: [] })
      assert.equal(renderedQuiet.includes('🟢 本机正在运行的其他会话'), false, 'M9: zero-noise when no running peer sessions')

      // M10: Cross-generation archive.pull/read/save on Mission cabinet + auto kickoff handover
      assert.equal(swapRes.kickedOff, true, 'M10: pitStopSwapMission automatically kicked off new session #2')
      const gen2Kick = kickedMessages.find(k => k.sid === newSid)
      assert.ok(gen2Kick && gen2Kick.msg && Array.isArray(gen2Kick.msg.content), 'M10: kickoff message delivered to gen #2')
      assert.equal(gen2Kick.via, 'controller-prompt', 'M10: prefers DSH native sessionController.prompt')
      assert.equal(gen2Kick.source && gen2Kick.source.kind, 'user', 'M10: sends prompt with source.kind=user so hero screen exits')
      assert.equal(gen2Kick.req && gen2Kick.req.mode, 'queue', 'M10: uses queue mode for kickoff prompt')
      assert.equal(gen2Kick.req && gen2Kick.req.content[0] && gen2Kick.req.content[0].type, 'text', 'M10: prompt content part is text')
      const gen2KickText = gen2Kick.msg.content.map(c => c.text || '').join('\n')
      assert.ok(gen2KickText.includes(swapRes.handoffArchiveId) && gen2KickText.includes('Zero-copy v3.0.0 Mission'), 'M10: kickoff brief includes mission objective & handoffArchiveId')

      // M10b: Fallback path when ctrl.prompt absent and resolveAgent returns Agent directly (real DSH contract)
      const directKickMessages = []
      const directRuntime = {
        get(name) {
          if (name === 'agents') return { get: () => null, list: () => [] }
          if (name === 'sessionController') {
            return {
              async resolveAgent(sid) {
                return {
                  id: sid,
                  async followup(msg) { directKickMessages.push({ sid, msg }) },
                }
              },
            }
          }
          return runtime.get(name)
        },
      }
      const directRes = await deps.kickoffMissionSession(directRuntime, {
        sessionId: newSid,
        missionId: impMsn.id,
        customNote: 'Direct resolveAgent fallback',
      })
      assert.equal(directRes.ok, true, 'M10: resolves direct Agent returned by resolveAgent(sid)')
      assert.equal(directRes.via, 'agent-followup', 'M10: delivers via agent.followup when ctrl.prompt absent')
      assert.equal(directKickMessages.length, 1, 'M10: direct Agent followup called once')
      assert.equal(directKickMessages[0].msg && directKickMessages[0].msg.source && directKickMessages[0].msg.source.kind, 'user', 'M10: fallback envelope uses source.kind=user')

      const pullGen2 = boardActions.runAction({
        action: 'archive.pull',
        session: newSid,
        id: swapRes.handoffArchiveId,
      })
      assert.equal(pullGen2.ok, true, 'M10: gen #2 archive.pull succeeds on shared Mission cabinet')
      assert.ok(pullGen2.archiveItem && pullGen2.archiveItem.id === swapRes.handoffArchiveId, 'M10: pulled exact handoff dossier from gen #1')
      assert.ok(String(pullGen2.archiveItem.body || '').includes('Zero-copy v3.0.0 Mission'), 'M10: pulled handoff body preserves gen #1 context')

      const readGen2 = boardActions.runAction({
        action: 'archive.read',
        session: newSid,
        id: archRec.id,
      })
      assert.equal(readGen2.ok, true, 'M10: gen #2 archive.read reads dossier saved in gen #1')

      const saveGen2 = boardActions.runAction({
        action: 'archive.save',
        session: newSid,
        title: 'Gen #2 Finding',
        summary: 'Saved in gen #2 should land in shared Mission cabinet',
        body: 'Verified gen #2 archive share',
        folder: 'findings',
      })
      assert.equal(saveGen2.ok, true, 'M10: gen #2 archive.save succeeds')
      const gen1CanReadGen2 = boardActions.runAction({
        action: 'archive.read',
        session: oldSid,
        id: saveGen2.archiveSaved.id,
      })
      assert.equal(gen1CanReadGen2.ok, true, 'M10: gen #1 & gen #2 resolve exact same Mission archive cabinet')

      const httpKickRes = await fetch(`http://127.0.0.1:${port}${missionsRoute.path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: `http://127.0.0.1:${port}` },
        body: JSON.stringify({ op: 'kickoff', missionId: impMsn.id, targetSessionId: newSid, customNote: 'Manual wake' }),
      })
      assert.equal(httpKickRes.status, 200)
      const httpKickJson = await httpKickRes.json()
      assert.equal(httpKickJson.ok, true, 'M10: HTTP op=kickoff wakes active mission session cleanly')
    } finally {
      await new Promise(resolve => server.close(resolve))
    }

    const postSentinelHash = crypto.createHash('md5').update(fs.readFileSync(sentinelJsonl, 'utf8')).digest('hex')
    assert.equal(postSentinelHash, sentinelHash, 'M7: %DSH_HOME%/sessions/*.jsonl strictly untouched')

    // M8: Safety kernel MD5 locks + public API shape + zero banned words
    for (const [rel, expectedMd5] of Object.entries(SAFETY_MD5)) {
      const actual = crypto.createHash('md5').update(fs.readFileSync(path.join(PKG, rel), 'utf8')).digest('hex')
      assert.equal(actual, expectedMd5, `M8: safety kernel MD5 lock intact: ${rel}`)
    }
    assert.equal(Object.keys(chiefMod).length, 67, 'M8: chief.js keeps 67 exports')
    assert.equal(Object.keys(archMod).length, 42, 'M8: archives.js keeps 42 exports')
    assert.equal(Object.keys(pkgMod).length, 6, 'M8: index.js keeps 6 exports')

    const mCode = fs.readFileSync(path.join(PKG, 'src/server/board/mission-store.js'), 'utf8')
      + fs.readFileSync(path.join(PKG, 'src/client/v3/mission-room.js'), 'utf8')
    assert.equal(mCode.includes('\u505a\u68a6'), false, 'M8: zero banned term')
    const builtClient = fs.readFileSync(path.join(PKG, 'client.js'), 'utf8')
    assert.ok(builtClient.includes('data-cui-live-sessions'), 'M9: client.js includes live sessions section')
    assert.ok(builtClient.includes('data-cui-mission-tasks'), 'M9: client.js includes mission task summary')
    assert.ok(builtClient.includes('data-cui-mission-history'), 'M9: client.js includes mission history review buttons')
    assert.ok(builtClient.includes('交接摘要'), 'M9: client.js includes handoff shortcut button')
    assert.ok(builtClient.includes('唤醒对话'), 'M10: client.js includes one-click wake chat action')
    assert.equal(builtClient.includes('\u505a\u68a6'), false, 'M9: client.js zero banned term')

    // M11: Issue #13 — DIY Workshop preset/wallpaper unapply, snapshot rollback & saveCustomSkin(null)
    const workshopSrc = fs.readFileSync(path.join(PKG, 'src/client/v3/diy-workshop.js'), 'utf8')
    const themeDiySrc = fs.readFileSync(path.join(PKG, 'src/client/components/modals/theme-diy.js'), 'utf8')
    assert.ok(workshopSrc.includes('data-cui-diy-unapply-preset'), 'M11: diy-workshop.js exposes unapply-preset trigger')
    assert.ok(workshopSrc.includes('data-cui-diy-unapply-wallpaper'), 'M11: diy-workshop.js exposes unapply-wallpaper trigger')
    assert.equal(workshopSrc.includes('disabled: isActive'), false, 'M11: active preset/wallpaper cards are never disabled')
    assert.ok(themeDiySrc.includes('entrySnapshotRef') && themeDiySrc.includes('restoreSnapshot(true)'), 'M11: theme-diy.js preserves entrySnapshotRef and forces rollback on cancelAndClose')
    assert.ok(builtClient.includes('data-cui-diy-unapply-preset') && builtClient.includes('data-cui-diy-unapply-wallpaper'), 'M11: built client.js includes unapply preset & wallpaper attrs')

    const schemaMediaMod = await import(modUrl('src/server/core/schema-media-ext.js'))
    assert.equal(schemaMediaMod.normalizeServerCustomSkin(null), null, 'M11: server normalizeServerCustomSkin(null) clears customSkin')

    const customThemeMod = await import(modUrl('src/client/custom-theme.js'))
    const clientStoreMod = await import(modUrl('src/client/store.js'))
    const workshopMod = await import(modUrl('src/client/v3/diy-workshop.js'))

    const mkMemStorage = () => {
      const m = new Map()
      return {
        getItem: k => (m.has(String(k)) ? m.get(String(k)) : null),
        setItem: (k, v) => { m.set(String(k), String(v)) },
        removeItem: k => { m.delete(String(k)) },
        clear: () => { m.clear() },
      }
    }
    const prevLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
    const prevSessionStorage = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
    const prevSyncTheme = clientStoreMod.runtimeRefs.syncThemeToServer
    const prevStoreUiSkin = clientStoreMod.store.uiSkin
    const prevStoreCustomSkin = clientStoreMod.store.customSkin
    const syncedPatches = []
    try {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: mkMemStorage() })
      Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, writable: true, value: mkMemStorage() })
      clientStoreMod.runtimeRefs.syncThemeToServer = (payload) => { syncedPatches.push(payload) }

      const eyeCarePreset = workshopMod.CUI_DIY_COLOR_PRESETS[0]
      assert.ok(eyeCarePreset && eyeCarePreset.diySeed, 'M11: eye-care preset seed exists')

      // Case 1: Base theme -> apply preset -> unapply preset
      clientStoreMod.saveUiSkin('editorial', { syncServer: false })
      workshopMod.cuiDiyCapturePreApplySnapshot('preset', {
        uiSkin: clientStoreMod.store.uiSkin,
        customSkin: clientStoreMod.store.customSkin,
      })
      clientStoreMod.saveCustomSkin({ ...eyeCarePreset.diySeed, source: 'manual' }, { activate: true })
      assert.equal(clientStoreMod.store.uiSkin, 'custom', 'M11 Case 1: preset activates custom skin')
      assert.ok(globalThis.localStorage.getItem(customThemeMod.CUSTOM_SKIN_STORAGE_KEY), 'M11 Case 1: preset writes localStorage customSkin')
      syncedPatches.length = 0
      const unapplyBase = workshopMod.cuiDiyUnapplyPreset(
        { uiSkin: clientStoreMod.store.uiSkin, customSkin: clientStoreMod.store.customSkin },
        'linen',
      )
      assert.deepEqual(unapplyBase, { restored: 'base', uiSkin: 'editorial' }, 'M11 Case 1: unapply returns to pre-apply base theme')
      assert.equal(clientStoreMod.store.uiSkin, 'editorial', 'M11 Case 1: store.uiSkin restored to editorial')
      assert.equal(globalThis.localStorage.getItem(customThemeMod.CUSTOM_SKIN_STORAGE_KEY), null, 'M11 Case 1: customSkin localStorage cleared')
      assert.equal(clientStoreMod.store.customSkin.updatedAt, 0, 'M11 Case 1: store.customSkin reset to default updatedAt=0')
      assert.equal(syncedPatches.at(-1)?.customSkin, null, 'M11 Case 1: server sync sends customSkin: null')
      assert.equal(syncedPatches.at(-1)?.uiSkin, 'editorial', 'M11 Case 1: server sync sends uiSkin: editorial')

      // Case 2: Custom skin X -> apply preset -> unapply preset restores X
      clientStoreMod.saveCustomSkin({
        name: 'CustomX',
        accentHex: '#aa3366',
        secondaryHex: '#4488cc',
        warmHex: '#eeaa44',
        bgTintHex: '#181022',
        source: 'manual',
      }, { activate: true })
      workshopMod.cuiDiyCapturePreApplySnapshot('preset', {
        uiSkin: clientStoreMod.store.uiSkin,
        customSkin: clientStoreMod.store.customSkin,
      })
      clientStoreMod.saveCustomSkin({ ...eyeCarePreset.diySeed, source: 'manual' }, { activate: true })
      assert.equal(clientStoreMod.store.customSkin.accentHex, eyeCarePreset.diySeed.accentHex)
      const unapplyCustom = workshopMod.cuiDiyUnapplyPreset(
        { uiSkin: clientStoreMod.store.uiSkin, customSkin: clientStoreMod.store.customSkin },
        'slate',
      )
      assert.deepEqual(unapplyCustom, { restored: 'custom', uiSkin: 'custom' }, 'M11 Case 2: unapply restores previous custom skin')
      assert.equal(clientStoreMod.store.uiSkin, 'custom')
      assert.equal(clientStoreMod.store.customSkin.accentHex, '#aa3366', 'M11 Case 2: accentHex restored to CustomX')
      assert.equal(clientStoreMod.store.customSkin.bgTintHex, '#181022', 'M11 Case 2: bgTintHex restored to CustomX')

      // Case 3: No snapshot fallback unapply preset -> base theme from v3Theme
      workshopMod.cuiDiyClearPreApplySnapshots()
      clientStoreMod.saveCustomSkin({ ...eyeCarePreset.diySeed, source: 'manual' }, { activate: true })
      syncedPatches.length = 0
      const unapplyFallback = workshopMod.cuiDiyUnapplyPreset(
        { uiSkin: clientStoreMod.store.uiSkin, customSkin: clientStoreMod.store.customSkin },
        'linen',
      )
      assert.deepEqual(unapplyFallback, { restored: 'base', uiSkin: 'editorial' }, 'M11 Case 3: fallback unapply restores v3Theme base skin')
      assert.equal(globalThis.localStorage.getItem(customThemeMod.CUSTOM_SKIN_STORAGE_KEY), null)
      assert.equal(syncedPatches.at(-1)?.customSkin, null)

      // Case 4a: Base theme -> apply wallpaper -> unapply wallpaper restores base theme
      clientStoreMod.saveUiSkin('classic', { syncServer: false })
      workshopMod.cuiDiyCapturePreApplySnapshot('wallpaper', {
        uiSkin: clientStoreMod.store.uiSkin,
        customSkin: clientStoreMod.store.customSkin,
      })
      clientStoreMod.saveCustomSkin({
        bgImageUrl: 'https://raw.githubusercontent.com/gluztm/dsh-chief-hub/main/wallpapers/demo.png',
        bgImageStorage: 'https',
        bgImageEnabled: true,
        source: 'manual',
      }, { activate: true })
      syncedPatches.length = 0
      const unapplyWpBase = workshopMod.cuiDiyUnapplyWallpaper(
        { uiSkin: clientStoreMod.store.uiSkin, customSkin: clientStoreMod.store.customSkin },
        'slate',
      )
      assert.deepEqual(unapplyWpBase, { restored: 'base', uiSkin: 'classic' }, 'M11 Case 4a: wallpaper unapply restores classic')
      assert.equal(clientStoreMod.store.uiSkin, 'classic')
      assert.equal(syncedPatches.at(-1)?.customSkin, null)

      // Case 4b: Custom skin Y -> apply wallpaper -> unapply wallpaper keeps colors and clears wallpaper
      clientStoreMod.saveCustomSkin({
        name: 'CustomY',
        accentHex: '#bb4477',
        bgTintHex: '#101820',
        bgImageUrl: '',
        bgImageStorage: '',
        bgImageEnabled: false,
        source: 'manual',
      }, { activate: true })
      workshopMod.cuiDiyCapturePreApplySnapshot('wallpaper', {
        uiSkin: clientStoreMod.store.uiSkin,
        customSkin: clientStoreMod.store.customSkin,
      })
      clientStoreMod.saveCustomSkin({
        bgImageUrl: 'https://raw.githubusercontent.com/gluztm/dsh-chief-hub/main/wallpapers/demo.png',
        bgImageStorage: 'https',
        bgImageEnabled: true,
        source: 'manual',
      }, { activate: true })
      const unapplyWpCustom = workshopMod.cuiDiyUnapplyWallpaper(
        { uiSkin: clientStoreMod.store.uiSkin, customSkin: clientStoreMod.store.customSkin },
        'slate',
      )
      assert.deepEqual(unapplyWpCustom, { restored: 'custom', uiSkin: 'custom' }, 'M11 Case 4b: wallpaper unapply restores CustomY')
      assert.equal(clientStoreMod.store.customSkin.accentHex, '#bb4477')
      assert.equal(clientStoreMod.store.customSkin.bgImageUrl, '')
      assert.equal(clientStoreMod.store.customSkin.bgImageEnabled, false)
    } finally {
      workshopMod.cuiDiyClearPreApplySnapshots()
      clientStoreMod.runtimeRefs.syncThemeToServer = prevSyncTheme
      clientStoreMod.patch({ uiSkin: prevStoreUiSkin, customSkin: prevStoreCustomSkin })
      if (prevLocalStorage) Object.defineProperty(globalThis, 'localStorage', prevLocalStorage)
      else delete globalThis.localStorage
      if (prevSessionStorage) Object.defineProperty(globalThis, 'sessionStorage', prevSessionStorage)
      else delete globalThis.sessionStorage
    }

    console.log('V300_MISSION_GATE OK (M1-M11 = 11/11)')
  } finally {
    unregEvent?.()
    process.env.HOME = prevEnv.HOME
    process.env.USERPROFILE = prevEnv.USERPROFILE
    process.env.DSH_HOME = prevEnv.DSH_HOME
    fs.rmSync(tmpHome, { recursive: true, force: true })
  }
}

run().catch((err) => {
  console.error('V300_MISSION_GATE FAILED:', err)
  process.exit(1)
})
