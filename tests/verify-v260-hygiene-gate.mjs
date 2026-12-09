#!/usr/bin/env node
/**
 * verify-v260-hygiene-gate.mjs — DSH Chief v2.6.0 Long-Horizon Bloat Prevention Gate (H1-H6)
 */
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG = path.resolve(__dirname, '..')
const modUrl = (rel) => pathToFileURL(path.join(PKG, rel)).href

const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-chief-v260-hyg-'))
const prevEnv = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE, DSH_HOME: process.env.DSH_HOME }
process.env.HOME = tmpHome
process.env.USERPROFILE = tmpHome
process.env.DSH_HOME = path.join(tmpHome, '.dsh')
fs.mkdirSync(path.join(process.env.DSH_HOME, 'chief'), { recursive: true })
fs.mkdirSync(path.join(process.env.DSH_HOME, 'sessions'), { recursive: true })

async function run() {
  const stateMod = await import(modUrl('src/server/core/chief-state.js'))
  const coldMod = await import(modUrl('src/server/extensions/hygiene-cold-compact.js'))
  const retireMod = await import(modUrl('src/server/extensions/hygiene-subagent-retire.js'))
  const portMod = await import(modUrl('src/server/extensions/portability-bundle.js'))
  const busMod = await import(modUrl('src/server/extensions/extension-bus.js'))
  const boardStoreMod = await import(modUrl('src/server/board/board-store.js'))
  const boardSchemaMod = await import(modUrl('src/server/board/board-schema.js'))
  const routesMod = await import(modUrl('src/server/core/api-routes.js'))

  const sidOn = 'sess-v260-hyg-on'
  const sidOff = 'sess-v260-hyg-off'
  const subId = 'sub-worker-01'
  const wsDir = path.join(tmpHome, 'workspace-proj')
  fs.mkdirSync(wsDir, { recursive: true })
  const bFileOn = path.join(tmpHome, 'board-on.json')
  const bFileOff = path.join(tmpHome, 'board-off.json')

  const bOn = boardSchemaMod.emptyBoard()
  bOn.objective = '完成 v2.6.0 长程防膨胀验收'
  bOn.tasks.push({ id: 't1', title: '完成冷缓存剪枝检查', status: 'done', subagent: subId, session: subId, evidence: '验证剪枝通过', updatedAt: Date.now() - 25 * 60_000 })
  boardSchemaMod.pushLog(bOn, '已验证 Stage 1/2/3 检查轨迹', 'lead', sidOn)

  stateMod.activateChiefSession(sidOn, 'test-hygiene')
  stateMod.updateChiefConfig({
    session: sidOn,
    permissionMode: 'strategist',
    tacticalModes: {
      coldResumeEnabled: true,
      coldResumeAutoSilent: true,
      coldCacheTtlMin: 60,
      coldResumeMinTokens: 20000,
      subagentAutoRetireEnabled: true,
      subagentRetireAfterMin: 10,
    },
  })

  const hostState = {
    digestSeenByAgent: new Map([[sidOn, { sessionId: sidOn, hash: 'h0' }], [subId, { sessionId: subId, hash: 'h1' }]]),
    lastModelTurnAt: new Map(),
    coldCompactInFlight: new Set(),
    lastExtContextReport: null,
    extensionBus: null,
    activeRuntime: null,
    invalidateDigestCacheForSession: null,
  }

  let compactCalled = 0
  let pruneCalled = 0
  let rosterList = [
    { id: subId, name: 'explorer-1', parentId: sidOn, mode: 'continuable', status: 'idle', description: 'Code explorer' },
  ]
  const fakeAgent = {
    id: sidOn,
    status: 'idle',
    session: {
      id: sidOn,
      surface: { nodes: [] },
      ownEvents: () => [
        { type: 'user/message', data: { message: { role: 'user', content: '检查仓库构建' } } },
        { type: 'assistant/message', data: { message: { role: 'assistant', content: '已完成排查并记录。' } } },
      ],
    },
  }
  const fakeRuntime = {
    get(name) {
      if (name === 'agents') return { get: (id) => (id === sidOn ? fakeAgent : null), list: () => [fakeAgent] }
      if (name === 'toolResultPruner') {
        return {
          pruneSession(sess) {
            pruneCalled += 1
            assert.equal(sess, fakeAgent.session)
            return { pruned: ['call-1', 'call-2'], charsRemoved: 4200 }
          },
        }
      }
      return null
    },
  }

  let measuredTokens = 85000
  const deps = {
    hostState,
    runtime: fakeRuntime,
    resolveRootSessionId: (s) => (s === subId ? sidOn : s),
    boardFile: () => bFileOn,
    boardFileFor: (s) => (s === sidOff ? bFileOff : bFileOn),
    appendBoardLog: (sid, text, by) => {
      const bf = sid === sidOff ? bFileOff : bFileOn
      const b = deps.loadBoard(bf)
      boardSchemaMod.pushLog(b, text, by, sid)
      deps.saveBoard(b, bf)
    },
    getSessionCwd: () => wsDir,
    archiveTarget: (_rt, _sid, opts) => ({ ...(opts || {}), cwd: wsDir }),
    getSubagentRoster: () => rosterList,
    getAgentStatus: () => 'idle',
    getSessionContextBreakdownSync: () => ({ contextWindow: 128000, totalTokens: measuredTokens, seq: 12 }),
    measureSessionTokens: async () => ({ contextWindow: 128000, totalTokens: measuredTokens, seq: 12 }),
    compactSessionNow: async (sid) => {
      compactCalled += 1
      return { ok: true, noop: false, compactedSession: sid }
    },
    transcriptTimes: () => new Map(),
    invalidateDigestCacheForSession: (s) => hostState.digestSeenByAgent.delete(s),
  }
  Object.assign(deps, boardStoreMod.createBoardStore(deps))
  deps.boardFile = () => bFileOn
  deps.boardFileFor = (s) => (s === sidOff ? bFileOff : bFileOn)
  deps.saveBoard(bOn, bFileOn)
  const bus = busMod.createChiefExtensionBus(deps, null)
  hostState.extensionBus = bus
  const emittedEvents = []
  const unsub = bus.chiefEvents.subscribe('chief:session-compact', (p) => emittedEvents.push(p))

  try {
    // H1: Warm KV cache protection + 3-stage Cold-Resume Compact + force bypass
    hostState.lastModelTurnAt.set(sidOn, Date.now() - 10 * 60_000) // only 10m idle (< 60m TTL -> warm)
    const warmEval = coldMod.evaluateColdResumeStateSync(deps, { sessionId: sidOn })
    assert.equal(warmEval.cacheState, 'warm')
    assert.equal(warmEval.eligible, false)

    const blockedWarm = await coldMod.executeColdResumeCompact(deps, { sessionId: sidOn, force: false })
    assert.equal(blockedWarm.ok, false)
    assert.equal(blockedWarm.skipped, 'cache-still-warm', 'H1 unforced cold-compact must protect warm KV prefix cache')
    assert.equal(compactCalled, 0)

    // Advance idle past TTL (95m -> cold)
    hostState.lastModelTurnAt.set(sidOn, Date.now() - 95 * 60_000)
    const coldEval = coldMod.evaluateColdResumeStateSync(deps, { sessionId: sidOn })
    assert.equal(coldEval.cacheState, 'cold')
    assert.equal(coldEval.eligible, true)
    assert.equal(coldEval.autoSilent, true)

    const coldRun = await coldMod.executeColdResumeCompact(deps, { sessionId: sidOn, force: false })
    assert.equal(coldRun.ok, true, `H1 cold-resume compact should succeed: ${coldRun && coldRun.error}`)
    assert.equal(pruneCalled, 1, 'H1 Stage 1 must invoke toolResultPruner.pruneSession')
    assert.equal(coldRun.prunedCount, 2)
    assert.equal(coldRun.charsRemoved, 4200)
    assert.ok(coldRun.harvestId, 'H1 Stage 2 must harvest archive into Session Cabinet')
    assert.equal(compactCalled, 1, 'H1 Stage 3 must run host compactSessionNow')
    assert.equal(emittedEvents.length, 1, 'H1 must emit chief:session-compact event')
    console.log('[H1 PASS] Warm KV cache protection & 3-stage Cold-Resume Compact verified')

    // H2: Strict 0-byte isolation on disabled session
    const offEval = coldMod.evaluateColdResumeStateSync(deps, { sessionId: sidOff })
    assert.equal(offEval.enabled, false)
    assert.equal(offEval.reason, 'session-disabled')
    const offRun = await coldMod.executeColdResumeCompact(deps, { sessionId: sidOff, force: true })
    assert.equal(offRun.ok, false)
    assert.equal(offRun.skipped, 'session-disabled', 'H2 disabled session must refuse cold compact')
    const offRet = retireMod.retireCompletedSubagents(deps, { sessionId: sidOff, forceAllCompleted: true })
    assert.equal(offRet.retiredCount, 0)
    assert.equal(fs.existsSync(bFileOff), false, 'H2 disabled session must leave 0 bytes on disk')
    console.log('[H2 PASS] 0-byte hygiene isolation on disabled sessions verified')

    // H3: Zero-destructive Subagent auto-precipitation & retirement + host JSONL immutability + restore
    const hostSessDir = path.join(process.env.DSH_HOME, 'sessions', subId)
    fs.mkdirSync(hostSessDir, { recursive: true })
    const hostJsonl = path.join(hostSessDir, 'events.jsonl')
    const rawJsonl = JSON.stringify({ type: 'turn/end', data: { ok: true } }) + '\n'
    fs.writeFileSync(hostJsonl, rawJsonl, 'utf8')

    retireMod.recordSubagentFinished(sidOn, subId, Date.now() - 20 * 60_000)
    const statusBefore = retireMod.computeSubagentRetirementStatus(deps, { sessionId: sidOn })
    assert.equal(statusBefore.completedRetirableCount, 1)

    const retRes = retireMod.retireCompletedSubagents(deps, { sessionId: sidOn, forceAllCompleted: false })
    assert.equal(retRes.ok, true)
    assert.equal(retRes.retiredCount, 1)
    assert.ok(retRes.retired[0].archiveEntryId, 'H3 subagent retirement must distill into Session Cabinet archive')
    assert.equal(hostState.digestSeenByAgent.has(subId), false, 'H3 digestSeenByAgent pruned cleanly')
    assert.equal(fs.readFileSync(hostJsonl, 'utf8'), rawJsonl, 'H3 CRITICAL: host JSONL transcript MUST remain 100% untouched')

    const restRes = retireMod.restoreArchivedSubagent(deps, { sessionId: sidOn, target: subId })
    assert.equal(restRes.ok, true)
    assert.equal(restRes.archivedSubagents.length, 0, 'H3 restoreArchivedSubagent removes entry cleanly')

    retireMod.retireCompletedSubagents(deps, { sessionId: sidOn, forceAllCompleted: true })
    assert.equal(retireMod.reactivateArchivedSubagentIfRunning(sidOn, subId, 'explorer-1'), true, 'H3 reactivate clears archived entry when subagent runs again')
    console.log('[H3 PASS] Zero-destructive subagent retirement, host JSONL immutability & restore verified')

    // H4: Three-Domain Footprint Checkup & Diagnostics Snapshot integration
    const fp = portMod.collectFootprintCheckup(deps, { sessionId: sidOn })
    assert.ok(fp.storage && fp.storage.totalChiefBytes > 0, 'H4 footprint storage bytes reported')
    assert.ok(fp.agents && fp.cache && fp.extensions && fp.extensions.apiVersion === 'dsh-chief.extension/v1')
    const diag = portMod.buildDiagnosticsSnapshot(deps, { sessionId: sidOn })
    assert.ok(diag.footprint && diag.runtimeStatus && diag.runtimeStatus.presenceMode)
    console.log('[H4 PASS] Three-Domain lightweight footprint checkup verified')

    // H5: Client bundle markers for v2.6.0 hygiene UI
    const clientJs = fs.readFileSync(path.join(PKG, 'client.js'), 'utf8')
    for (const marker of ['data-cui-hygiene-card', 'data-cui-archived-subagents', 'data-cui-footprint-strip', 'cold_resume', 'runColdCompactApi', 'retireSubagentsApi', 'restoreArchivedSubagentApi']) {
      assert.ok(clientJs.includes(marker), `H5 client.js missing hygiene marker: ${marker}`)
    }
    console.log('[H5 PASS] Client bundle hygiene UI markers verified')

    // H6: HTTP /hygiene/cold-compact & /hygiene/retire-subagents fail-closed guards
    const routes = new Map()
    const apiFactory = routesMod.createApiRoutes({
      hostState,
      archiveTarget: deps.archiveTarget,
      boardFile: deps.boardFile,
      boardFileFor: deps.boardFileFor,
      boardForSession: deps.boardForSession,
      boundariesTool: () => ({}),
      clearPending: () => {},
      clearPendingDeploy: () => {},
      handoffTool: () => {},
      loadBoard: deps.loadBoard,
      makeChiefDeps: () => deps,
      memoryTool: () => {},
      readPending: () => null,
      readPendingDeploy: () => null,
      resolveRootSessionId: deps.resolveRootSessionId,
      saveBoard: deps.saveBoard,
      withBoardLock: deps.withBoardLock,
      sessionBoardFile: deps.boardFileFor,
      boardTool: () => {},
    })
    let rejCode = 0
    for (const r of apiFactory.routeTable({ get: (k) => k === 'connection' ? { requestRejection: () => rejCode } : null })) {
      routes.set(r.path, r.handler)
    }
    const callRoute = (rp, body = {}, method = 'POST') => new Promise((resolve) => {
      const h = routes.get(rp)
      const req = new EventEmitter()
      req.method = method
      req.url = rp
      req.headers = { host: '127.0.0.1:3000', origin: 'http://127.0.0.1:3000', 'content-type': 'application/json' }
      let txt = ''
      const res = {
        statusCode: 200,
        setHeader() {},
        writeHead(c) { this.statusCode = c },
        end(d) { txt += String(d || ''); resolve({ status: this.statusCode, json: txt ? JSON.parse(txt) : {} }) },
      }
      void h(req, res)
      if (method === 'POST') req.emit('data', Buffer.from(JSON.stringify(body)))
      req.emit('end')
    })

    rejCode = 403
    assert.equal((await callRoute('/api/dsh-chief/hygiene/cold-compact', { session: sidOn })).status, 403)
    rejCode = 0
    assert.equal((await callRoute('/api/dsh-chief/hygiene/retire-subagents', {}, 'GET')).status, 405)

    const rStatus = await callRoute('/api/dsh-chief/hygiene/retire-subagents', { session: sidOn, action: 'status' })
    assert.equal(rStatus.status, 200)
    const rRetire = await callRoute('/api/dsh-chief/hygiene/retire-subagents', { session: sidOn, action: 'retire' })
    assert.equal(rRetire.json.retiredCount, 1)
    const rRestore = await callRoute('/api/dsh-chief/hygiene/retire-subagents', { session: sidOn, action: 'restore', target: subId })
    assert.equal(rRestore.json.ok, true)
    console.log('[H6 PASS] Hygiene HTTP routes & fail-closed guards verified')
    console.log('V260_HYGIENE_GATE OK (H1-H6=6/6)')
  } finally {
    try { unsub(); bus.dispose() } catch {}
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v
    }
    fs.rmSync(tmpHome, { recursive: true, force: true })
  }
}

run().catch((err) => {
  console.error('V260_HYGIENE_GATE FAILED:', err)
  process.exit(1)
})
