#!/usr/bin/env node
/**
 * verify-v260-hygiene-gate.mjs — DSH Chief v2.6.0 Long-Horizon Bloat Prevention & Render Hygiene Gate (H1-H9)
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
    // H1: Warm KV cache protection, unknown-idle protection, watchdog_auto_silent L3-only guard & 3-stage Cold-Resume Compact
    const sidUnknown = 'sess-v260-hyg-unknown'
    stateMod.activateChiefSession(sidUnknown, 'test-unknown-idle')
    stateMod.mutateChiefState((s) => {
      if (s.workspaces[sidUnknown] && s.workspaces[sidUnknown].runtimeGuard) {
        s.workspaces[sidUnknown].runtimeGuard.lastActivityAt = 0
      }
    })
    const unknownEval = coldMod.evaluateColdResumeStateSync(deps, { sessionId: sidUnknown })
    assert.equal(unknownEval.cacheState, 'unknown')
    const blockedUnknown = await coldMod.executeColdResumeCompact(deps, { sessionId: sidUnknown, force: false })
    assert.equal(blockedUnknown.ok, false)
    assert.equal(blockedUnknown.skipped, 'idle-unknown', 'H1 unforced cold-compact must refuse unmeasured unknown idle state')

    hostState.lastModelTurnAt.set(sidOn, Date.now() - 10 * 60_000) // only 10m idle (< 60m TTL -> warm)
    const warmEval = coldMod.evaluateColdResumeStateSync(deps, { sessionId: sidOn })
    assert.equal(warmEval.cacheState, 'warm')
    assert.equal(warmEval.eligible, false)

    const blockedWarm = await coldMod.executeColdResumeCompact(deps, { sessionId: sidOn, force: false })
    assert.equal(blockedWarm.ok, false)
    assert.equal(blockedWarm.skipped, 'cache-still-warm', 'H1 unforced cold-compact must protect warm KV prefix cache')
    assert.equal(compactCalled, 0)

    // Advance idle past TTL (95m -> cold); verify strict L3-only autoSilent gating across tiers
    hostState.lastModelTurnAt.set(sidOn, Date.now() - 95 * 60_000)
    const l2Eval = coldMod.evaluateColdResumeStateSync(deps, { sessionId: sidOn })
    assert.equal(l2Eval.cacheState, 'cold')
    assert.equal(l2Eval.eligible, true)
    assert.equal(l2Eval.permissionMode, 'strategist')
    assert.equal(l2Eval.autoSilent, false, 'H1 L2 strategist must NEVER auto-trim even when coldResumeAutoSilent=true')
    assert.equal(l2Eval.autoSilentBlockedByTier, true, 'H1 reports autoSilentBlockedByTier for non-L3 tiers')

    stateMod.updateChiefConfig({ session: sidOn, permissionMode: 'advisor' })
    const l0Eval = coldMod.evaluateColdResumeStateSync(deps, { sessionId: sidOn })
    assert.equal(l0Eval.autoSilent, false, 'H1 L0 advisor must NEVER auto-trim')

    stateMod.updateChiefConfig({ session: sidOn, permissionMode: 'chief', confirmedChiefRisk: true })
    const coldEval = coldMod.evaluateColdResumeStateSync(deps, { sessionId: sidOn })
    assert.equal(coldEval.cacheState, 'cold')
    assert.equal(coldEval.eligible, true)
    assert.equal(coldEval.permissionMode, 'chief')
    assert.equal(coldEval.autoSilent, true, 'H1 L3 chief + coldResumeAutoSilent allows automatic cold trim')
    assert.equal(coldEval.autoSilentBlockedByTier, false)
    stateMod.updateChiefConfig({ session: sidOn, permissionMode: 'strategist' })
    const blockedWatchdogL2 = await coldMod.executeColdResumeCompact(deps, {
      sessionId: sidOn,
      force: false,
      trigger: 'watchdog_auto_silent',
      by: 'watchdog',
    })
    assert.equal(blockedWatchdogL2.ok, false)
    assert.equal(blockedWatchdogL2.skipped, 'auto-silent-not-allowed', 'H1 watchdog_auto_silent must block non-L3 auto-trim')

    assert.equal(coldMod.hasOpenTurnInSession(fakeAgent), false, 'H1 closed/idle session has no open turn')
    assert.equal(coldMod.hasOpenTurnInSession({
      session: { ownEvents: () => [{ type: 'turn/start' }, { type: 'tool/call' }] },
    }), true, 'H1 active unclosed turn/start is detected as open turn')
    assert.equal(coldMod.hasOpenTurnInSession({
      session: { ownEvents: () => [{ type: 'turn/start' }, { type: 'turn/end' }] },
    }), false, 'H1 turn/end closes turn and disallows post-turn pruning')

    const coldRun = await coldMod.executeColdResumeCompact(deps, { sessionId: sidOn, force: false })
    assert.equal(coldRun.ok, true, `H1 cold-resume compact should succeed: ${coldRun && coldRun.error}`)
    assert.equal(pruneCalled, 0, 'H1 Stage 1 must skip toolResultPruner.pruneSession when no turn is open (prevents DSH V4 stored log is corrupt)')
    assert.equal(coldRun.prunedCount, 0)
    assert.equal(coldRun.charsRemoved, 0)
    assert.equal(coldRun.prunerSkippedReason, 'no-open-turn-v4-safety')
    assert.ok(coldRun.harvestId, 'H1 Stage 2 must harvest archive into Session Cabinet')
    const coldReceipt = stateMod.loadChiefState().workspaces[sidOn].chat.findLast(m => m.kind === 'receipt')
    assert.match(coldReceipt.text, /隔夜冷压/)
    assert.ok(!coldReceipt.text.includes(coldRun.harvestId))
    assert.equal(compactCalled, 1, 'H1 Stage 3 must run host compactSessionNow')
    assert.equal(coldRun.retiredSubagentCount, 1, 'H1 cold compact must cascade-retire idle completed subagent')
    assert.ok(Array.isArray(coldRun.retiredSubagentNames) && coldRun.retiredSubagentNames.includes('explorer-1'), 'H1 reports retired idle subagent name')
    assert.equal(emittedEvents.length, 1, 'H1 must emit chief:session-compact event')
    assert.equal(emittedEvents[0].retiredSubagentCount, 1, 'H1 event payload includes retiredSubagentCount')

    // Restore subId & reset poll guard before testing active Smart/Quota compact cascade & H3 standalone retirement
    assert.equal(retireMod.restoreArchivedSubagent(deps, { sessionId: sidOn, target: subId }).ok, true)
    hostState.digestSeenByAgent.set(subId, { sessionId: subId, hash: 'h1' })
    stateMod.mutateChiefState((s) => {
      if (s.workspaces[sidOn] && s.workspaces[sidOn].runtimeGuard) {
        s.workspaces[sidOn].runtimeGuard.lastSubagentRetireAt = 0
      }
    })

    // H1 supplementary black-box check: active executeHarvestAndCompact retires ONLY cold idle subagent, sparing running & warm children
    const compModH1 = await import(modUrl('src/server/core/chief-compaction.js'))
    const subCold2 = 'sub-cold-retire-2'
    const subRun2 = 'sub-running-2'
    const subWarm2 = 'sub-warm-2'
    const prevRoster = rosterList
    retireMod.recordSubagentFinished(sidOn, subCold2, Date.now() - 25 * 60_000)
    retireMod.recordSubagentFinished(sidOn, subWarm2, Date.now() - 60_000)
    rosterList = [
      { id: subCold2, name: 'cold-worker', parentId: sidOn, mode: 'continuable', status: 'idle', description: 'Cold child' },
      { id: subRun2, name: 'running-worker', parentId: sidOn, mode: 'continuable', status: 'running', description: 'Running child' },
      { id: subWarm2, name: 'warm-worker', parentId: sidOn, mode: 'continuable', status: 'idle', description: 'Warm child' },
    ]
    const countBefore = stateMod.loadChiefState().workspaces[sidOn].runtimeGuard.autoCompactCount || 0
    const rejectedCompact = await compModH1.executeHarvestAndCompact({
      ...deps, compactSessionNow: async () => ({ ok: false, error: 'host-declined' }),
    }, { sid: sidOn, rootId: sidOn, agent: fakeAgent, reason: 'H1 active Smart/Quota compact cascade check' })
    assert.equal(rejectedCompact.ok, false)
    assert.equal(rejectedCompact.error, 'host-declined')
    assert.ok(rejectedCompact.harvestId, 'saved details remain available after host rejection')
    assert.equal(stateMod.loadChiefState().workspaces[sidOn].runtimeGuard.autoCompactCount || 0, countBefore)
    const activeCompactRes = await compModH1.executeHarvestAndCompact(deps, {
      sid: sidOn,
      rootId: sidOn,
      agent: fakeAgent,
      reason: 'H1 active Smart/Quota compact cascade check',
      seq: 13,
      ratioPct: 45,
      totalTokens: 58000,
      contextWindow: 128000,
      logLabel: '✦ 智选压缩',
    })
    assert.equal(activeCompactRes.ok, true)
    assert.equal(activeCompactRes.harvestId, rejectedCompact.harvestId, 'retry reuses the pre-compaction archive')
    assert.equal(activeCompactRes.retiredSubagentCount, 1, 'H1 active compaction must retire ONLY cold idle subagent')
    assert.deepEqual(activeCompactRes.retiredSubagentNames, ['cold-worker'])
    assert.equal(retireMod.restoreArchivedSubagent(deps, { sessionId: sidOn, target: subCold2 }).ok, true)
    rosterList = prevRoster
    stateMod.mutateChiefState((s) => {
      if (s.workspaces[sidOn] && s.workspaces[sidOn].runtimeGuard) {
        s.workspaces[sidOn].runtimeGuard.lastSubagentRetireAt = 0
      }
    })
    console.log('[H1 PASS] Warm KV cache protection, compact cascade subagent retirement & 3-stage Cold-Resume Compact verified')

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

    // H7: Single-pass GPU backdrop hygiene, compositor layer bounds & singleton head <style> injection
    const readClient = (rel) => fs.readFileSync(path.join(PKG, 'src/client', rel), 'utf8')
    const classThemeCss = readClient('v3/styles/class-theme.js')
    const glassCss = readClient('v3/styles/glass.js')
    const tactileCss = readClient('v3/styles/tactile-themes.js')
    const interactionsCss = readClient('v3/styles/interactions.js')
    const shellBaseCss = readClient('v3/styles/shell-base.js')
    const baseStylesSrc = readClient('styles.js')
    const v3StylesSrc = readClient('v3/styles.js')

    assert.ok(
      classThemeCss.includes('host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"])::before'),
      'H7 hostGlass must use single static ::before backdrop layer',
    )
    assert.ok(
      /\.dnb-panel\.cui-v3-host\[data-cui-host-glass="1"\]:not\(\[data-cui-theme="glass"\]\):not\(\[data-dnb-skin="custom"\]\)\s+\.cui-card[\s\S]*?backdrop-filter:\s*none\s*!important/.test(classThemeCss),
      'H7 hostGlass per-card rules must disable per-card backdrop-filter',
    )
    assert.ok(glassCss.includes('.cui-cdx-float-stage::before'), 'H7 glass stage must use single static ::before blur layer')
    const cdxSectionBlock = glassCss.match(/\.cui-cdx-section\s*\{[^}]+\}/)?.[0] || ''
    const cdxCardBlock = glassCss.match(/\.cui-cdx-card\s*\{[^}]+\}/)?.[0] || ''
    assert.ok(cdxSectionBlock.includes('backdrop-filter: none'), 'H7 .cui-cdx-section must not nest backdrop-filter')
    assert.ok(cdxCardBlock.includes('backdrop-filter: none'), 'H7 .cui-cdx-card must disable per-card backdrop-filter')
    assert.equal(tactileCss.includes('--cui-t-card-backdrop: blur('), false, 'H7 tactile-themes must not set blur on --cui-t-card-backdrop')
    assert.ok(tactileCss.includes('--cui-t-card-backdrop: none;'), 'H7 glass tactile card backdrop must stay none')

    const idleCharBlock = interactionsCss.match(/\.cui-chief-char\s*\{[^}]+\}/)?.[0] || ''
    assert.equal(idleCharBlock.includes('will-change'), false, 'H7 idle .cui-chief-char must not hold permanent will-change layer')
    assert.ok(interactionsCss.includes('.cui-chief-pat-btn[data-patting="1"] .cui-chief-char'), 'H7 patting state dynamically enables will-change')

    const stageBlock = shellBaseCss.match(/\.cui-stage\s*\{[^}]+\}/)?.[0] || ''
    assert.ok(stageBlock.includes('isolation: isolate'), 'H7 .cui-stage isolates GPU compositing')
    assert.ok(stageBlock.includes('overscroll-behavior: contain'), 'H7 .cui-stage contains overscroll')

    assert.ok(baseStylesSrc.includes('dnb-chief-base-style'), 'H7 styles.js uses singleton head id dnb-chief-base-style')
    assert.ok(v3StylesSrc.includes('dnb-chief-v3-style'), 'H7 v3/styles.js uses singleton head id dnb-chief-v3-style')

    const themeUtilMod = await import(modUrl('src/client/styles/theme.js'))
    const prevDoc = globalThis.document
    const mockNodes = []
    const mockHead = {
      appendChild(el) {
        el.parentNode = mockHead
        if (!mockNodes.includes(el)) mockNodes.push(el)
        return el
      },
      insertBefore(el, ref) {
        el.parentNode = mockHead
        const idx = mockNodes.indexOf(ref)
        if (idx >= 0) mockNodes.splice(idx, 0, el)
        else mockNodes.push(el)
        return el
      },
    }
    globalThis.document = {
      head: mockHead,
      documentElement: mockHead,
      createElement(tag) {
        return { tagName: tag.toUpperCase(), id: '', attrs: {}, textContent: '', setAttribute(k, v) { this.attrs[k] = v } }
      },
      getElementById(id) { return mockNodes.find((n) => n.id === id) || null },
      querySelector() { return null },
    }
    try {
      assert.equal(themeUtilMod.ensureHeadStyleTag('dnb-chief-v3-style', 'data-cui', '3', '.a{}'), true)
      assert.equal(themeUtilMod.ensureHeadStyleTag('dnb-chief-base-style', 'data-dnb', '3', '.b{}'), true)
      assert.equal(themeUtilMod.ensureHeadStyleTag('dnb-chief-base-style', 'data-dnb', '3', '.b{}'), true)
      assert.equal(mockNodes.length, 2, 'H7 ensureHeadStyleTag deduplicates repeated injections')
      assert.equal(mockNodes[0].id, 'dnb-chief-base-style', 'H7 ensureHeadStyleTag preserves base -> v3 cascade order')
      assert.equal(mockNodes[1].id, 'dnb-chief-v3-style')
    } finally {
      if (prevDoc === undefined) delete globalThis.document
      else globalThis.document = prevDoc
    }
    console.log('[H7 PASS] Single-pass backdrop hygiene, compositor isolation & singleton head style verified')

    // H8: Session-scoped progress narrative isolation, live transcript awareness & concise readability
    const chiefViewMod = await import(modUrl('src/server/core/chief-view.js'))
    const archivesMod = await import(modUrl('src/server/memory/archives.js'))
    const actionsMod = await import(modUrl('src/server/board/board-actions.js'))
    const h8Dir = path.join(tmpHome, 'h8-boards')
    const h8WsDir = path.join(tmpHome, 'h8-workspace')
    fs.mkdirSync(h8Dir, { recursive: true })
    fs.mkdirSync(h8WsDir, { recursive: true })

    const sidBlank = 'sess-v260-h8-blank'
    const sidLive = 'sess-v260-h8-live'
    const h8Agents = new Map()
    const h8LlmCalls = []
    const h8LlmMock = {
      listProviders: () => [{ id: 'mock', name: 'MockProvider' }],
      listModels: async () => [{ id: 'fast', name: 'MockFast' }],
    }
    const h8Runtime = {
      get(name) {
        if (name === 'agents') return h8Agents
        if (name === 'llm') return h8LlmMock
        return null
      },
    }
    const h8HostState = {
      activeRuntime: h8Runtime,
      activeLlm: h8LlmMock,
      digestSeenByAgent: new Map(),
      lastModelTurnAt: new Map(),
      coldCompactInFlight: new Set(),
      extensionBus: null,
    }
    const h8Deps = {
      hostState: h8HostState,
      runtime: h8Runtime,
      getLlm: () => h8LlmMock,
      callLlmOverride: async ({ system, prompt }) => {
        h8LlmCalls.push({ system, prompt })
        return {
          ok: true,
          modelRef: 'mock/fast',
          text: '## 核心进展\n- 【总目标】完成大文件断点续传任务\n- 【推进中】已重构分片上传校验，继续补充断线重连与 `server.js` 处理',
        }
      },
      resolveRootSessionId: (s) => String(s || '').trim() || 'global',
      resolveBoundRootSid: (s) => String(s || '').trim() || 'global',
      resolveWorkspaceIdForSession: () => 'ws-h8',
      getSessionCwd: () => h8WsDir,
      isInternalProfileCwd: () => false,
      sessionName: (s) => String(s || ''),
      agentOf: (_rt, s) => h8Agents.get(s) || null,
      fetchTeamTasks: () => [],
      getSubagentRoster: () => [],
      listSubagents: () => [],
      refreshSubagentTree: async (_rt, rid) => [{ id: rid || 'global', name: 'lead', status: 'idle' }],
      linkedPeersForSession: () => [],
      makeChiefDeps: () => h8Deps,
    }
    Object.assign(h8Deps, boardStoreMod.createBoardStore(h8Deps))
    h8Deps.boardFile = () => path.join(h8Dir, 'board.json')
    h8Deps.sharedBoardFile = () => path.join(h8Dir, 'board.json')
    h8Deps.boardFileFor = (s) => path.join(h8Dir, `${String(s || 'global').replace(/[^\w-]/g, '')}.json`)
    Object.assign(h8Deps, actionsMod.createBoardActions(h8Deps))

    const shared汚染Board = boardSchemaMod.emptyBoard()
    shared汚染Board.objective = 'SHARED_OLD_NAPCAT_CLASH_OBJECTIVE'
    shared汚染Board.bounds = {
      allowed: ['GLOBAL_PINNED_ALLOWED_NAPCAT_BLACKBOX'],
      forbidden: ['GLOBAL_PINNED_FORBIDDEN_CLASH_YUNJI'],
      notes: ['GLOBAL_PINNED_NOTE_CLEANUP'],
    }
    shared汚染Board.notes = [{
      id: 'shared-anchor-1',
      title: 'GLOBAL_SHARED_ANCHOR_ELECTRON_RUN_AS_NODE',
      body: 'Old historical Claudia/NapCat/Clash investigation unrelated to current resume task.',
      tags: ['anchor'],
    }]
    h8Deps.saveBoard(shared汚染Board, h8Deps.boardFile())

    const h8GlobalOpt = h8Deps.archiveTarget(h8Runtime, sidBlank, { vaultScope: 'global' })
    const gSaveRes = archivesMod.mutateArchive({
      op: 'save',
      vaultScope: 'global',
      rootSessionId: sidBlank,
      folder: 'pitfalls',
      title: 'GLOBAL_HOOK_CLAUDIA_NAPCAT_FAILURE',
      summary: 'NapCat QQ login expired; Clash fallback Hong Kong node rejected.',
      organizedBy: 'chief',
      hasHook: true,
      hookKeywords: ['NapCat', 'Clash'],
      hookCue: 'Claudia NapCat Clash QQ',
    }, h8GlobalOpt)
    assert.equal(gSaveRes.ok, true, 'H8 should seed unrelated global hook item')
    assert.ok(
      stateMod.collectChiefVisibleArchives(h8Deps, sidBlank, stateMod.loadChiefState()).globalHookIndex.length >= 1,
      'H8 seeded global hook must appear in globalHookIndex',
    )

    stateMod.activateChiefSession(sidBlank, 'test-h8-blank')
    const blankView = await chiefViewMod.getChiefView(h8Deps, sidBlank, { regenerate: true, _skipAutoPilotCheck: true })
    assert.equal(h8LlmCalls.length, 0, 'H8 empty session with zero local signals must NOT burn LLM summarizing global hooks/bounds')
    for (const leaked of ['NAPCAT', 'CLASH', 'ELECTRON_RUN_AS_NODE', 'SHARED_OLD_NAPCAT', 'GLOBAL_PINNED']) {
      assert.equal(blankView.narrative.text.toUpperCase().includes(leaked), false, `H8 blank summary must NOT leak global noise: ${leaked}`)
    }

    stateMod.activateChiefSession(sidLive, 'test-h8-live')
    stateMod.updateChiefConfig({ session: sidLive, tacticalModes: { conciseBrief: true } })
    const longLiveMsgs = [
      { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '请帮我实现大文件断点续传任务' }] },
      { role: 'assistant', content: [{ type: 'text', text: '我先查看现有的上传模块和分片校验逻辑。' }, { type: 'tool_use', name: 'read_file', input: { path: 'src/upload/chunker.js' } }] },
      { role: 'assistant', content: [{ type: 'tool_use', name: 'read_file', input: { path: 'src/upload/resume-store.js' } }] },
      { role: 'assistant', content: [{ type: 'tool_use', name: 'edit_file', input: { path: 'src/upload/chunker.js' } }] },
      { role: 'assistant', content: [{ type: 'tool_use', name: 'edit_file', input: { path: 'src/upload/resume-store.js' } }] },
      { role: 'assistant', content: [{ type: 'tool_use', name: 'run_command', input: { command: 'node tests/resume-e2e.mjs' } }] },
      { role: 'assistant', content: [{ type: 'tool_use', name: 'read_file', input: { path: 'src/upload/manifest.js' } }] },
      { role: 'assistant', content: [{ type: 'tool_use', name: 'edit_file', input: { path: 'src/upload/manifest.js' } }] },
      { role: 'assistant', content: [{ type: 'tool_use', name: 'run_command', input: { command: 'node tests/resume-retry.mjs' } }] },
      { role: 'assistant', content: [{ type: 'text', text: '已完成分片 SHA-256 校验与 manifest 落盘，正在补断点重连边界单测。' }] },
    ]
    h8Agents.set(sidLive, {
      id: sidLive,
      status: 'running',
      session: {
        id: sidLive,
        deriveMessages: () => longLiveMsgs,
      },
    })

    const liveView = await chiefViewMod.getChiefView(h8Deps, sidLive, { regenerate: true, _skipAutoPilotCheck: true })
    assert.equal(h8LlmCalls.length, 1, 'H8 live session with active @lead transcript must synthesize summary even before board actions')
    const sentPrompt = h8LlmCalls[0].prompt
    assert.ok(sentPrompt.includes('实现大文件断点续传任务'), 'H8 summary prompt must retain opening user goal across >8 tool messages')
    assert.ok(sentPrompt.includes('已完成分片 SHA-256 校验'), 'H8 summary prompt must include latest @lead progress')
    for (const leaked of ['NAPCAT', 'CLASH', 'ELECTRON_RUN_AS_NODE', 'SHARED_OLD_NAPCAT', 'GLOBAL_PINNED']) {
      assert.equal(sentPrompt.toUpperCase().includes(leaked), false, `H8 live summary prompt must NOT include unrelated global noise: ${leaked}`)
    }
    assert.ok(liveView.narrative.text.includes('大文件断点续传任务'), 'H8 concise view retains task summary')
    assert.ok(liveView.narrative.text.includes('server.js'), 'H8 sanitizeConciseBriefText preserves short readable code tokens instead of replacing with 相关模块/对应能力')
    const sanitizedCheck = chiefViewMod.sanitizeConciseBriefText('保留 `^` 符号、`引号拆分` 与 `server.js` 语义')
    assert.equal(sanitizedCheck.includes('对应能力'), false, 'H8 sanitizeConciseBriefText must NOT produce 对应能力')
    assert.equal(sanitizedCheck.includes('相关模块'), false, 'H8 sanitizeConciseBriefText must NOT produce 相关模块')
    console.log('[H8 PASS] Session-scoped narrative isolation, live @lead awareness & concise readability verified')

    // H9: UI action feedback contracts for Cold Compact, Subagent Retire & Cold Vault Move
    const portabilitySrc = readClient('components/PortabilityPanel.js')
    const docsViewSrc = readClient('v3/docs-view.js')
    const blockerBarSrc = readClient('v3/blocker-bar.js')
    const peersTabSrc = readClient('tabs/peers.js')
    const apiArchivesSrc = readClient('api/archives.js')
    const apiChiefSrc = readClient('api/chief.js')

    assert.equal(portabilitySrc.includes('flashStatus('), false, 'H9 PortabilityPanel must NOT reference undefined flashStatus()')
    assert.equal(portabilitySrc.includes('data-cui-port-smart-compact'), false, 'H9 PortabilityPanel deduplicated: no duplicate compact toggle')
    assert.equal(portabilitySrc.includes('data-cui-action-cold-compact'), false, 'H9 PortabilityPanel deduplicated: no duplicate cold compact button')
    assert.equal(portabilitySrc.includes('data-cui-action-retire-subagents'), false, 'H9 PortabilityPanel deduplicated: no duplicate retire button')
    assert.equal(portabilitySrc.includes('CuiSatellitesCard'), false, 'H9 PortabilityPanel deduplicated: satellites moved out to top-level Extensions view')
    const settingsSrcH9 = readClient('tabs/settings.js')
    const sttSettingsSrcH9 = readClient('v3/stt-settings.js')
    const shellSrcH9 = readClient('v3/shell.js')
    for (const marker of ['data-cui-hygiene-feedback', 'cuiFormatColdCompactFeedback', 'cuiFormatRetireSubagentsFeedback', 'data-cui-action-cold-compact-force', 'data-cui-hygiene-adv-toggle', "key: 'maintenance'", 'patch({ notice']) {
      assert.ok(settingsSrcH9.includes(marker), `H9 settings.js missing slim/feedback contract: ${marker}`)
    }
    assert.equal(settingsSrcH9.includes('CuiSatellitesCard'), false, 'H9 settings.js deduplicated: CuiSatellitesCard promoted to top-level rail tool')
    assert.equal(settingsSrcH9.includes('PortabilityPanel'), false, 'H9 settings.js deduplicated: PortabilityPanel promoted to top-level rail tool')
    for (const marker of ['CuiSatellitesCard', 'PortabilityPanel', "curTabKey === 'extensions'", "curTabKey === 'portability'", 'data-mem-off']) {
      assert.ok(shellSrcH9.includes(marker), `H9 shell.js missing top-level tool or dimmed-tab contract: ${marker}`)
    }
    assert.equal(shellSrcH9.includes('cui-rail-dot'), false, 'H9 shell.js replaced static green dot')
    assert.equal(shellSrcH9.includes('cui-ed-tab-dot'), false, 'H9 shell.js replaced static green tab dot')
    assert.equal(shellSrcH9.includes('data-mem-active'), false, 'H9 shell.js keeps enabled memory tab uniform without shimmer glow')
    const memViewSrcH9 = readClient('v3/memory-view.js')
    const extMemSrcH9 = readClient('tabs/extmem.js')
    assert.ok(memViewSrcH9.includes('data-cui-memory-master-bar') && memViewSrcH9.includes('记忆总开关'), 'H9 memory-view must expose prominent 记忆总开关')
    assert.ok(extMemSrcH9.includes('记忆总开关') && extMemSrcH9.includes('data-cui-memory-master-switch'), 'H9 extmem must move 记忆总开关 to prominent top bar')
    assert.equal(extMemSrcH9.includes("bi('记忆桥接'"), false, 'H9 extmem removed legacy bottom-left 记忆桥接 switch label')
    assert.ok(sttSettingsSrcH9.includes('data-cui-stt-adv-toggle'), 'H9 stt-settings.js must fold advanced/wake options behind data-cui-stt-adv-toggle')
    assert.equal(settingsSrcH9.includes('presenceDnd'), false, 'H9 settings.js deduplicated: presenceDnd lives solely in CuiSatellitesCard')
    assert.equal(docsViewSrc.includes('precipitateConfirm'), false, 'H9 docs-view must NOT contain dead typo precipitateConfirm')
    assert.ok(docsViewSrc.includes('precipitateModal:'), 'H9 docs-view must open precipitateModal for global items')
    assert.ok(docsViewSrc.includes('distillGlobalModal:'), 'H9 docs-view must guide session items to distillGlobalModal first')
    assert.ok(apiArchivesSrc.includes('冷藏归档失败'), 'H9 precipitateArchivesApi must emit user-visible failure notice')
    assert.ok(apiChiefSrc.includes('error.payload'), 'H9 chief hygiene APIs must preserve structured skip payload on catch')
    assert.ok(blockerBarSrc.includes('coldBusy') && blockerBarSrc.includes('cui-host-blocker-feedback'), 'H9 blocker-bar must show busy state and inline dock feedback for cold compact')
    assert.ok(peersTabSrc.includes('cuiFormatRetireSubagentsFeedback') && peersTabSrc.includes('已还原 @'), 'H9 peers tab must show feedback for both retire and restore actions')
    console.log('[H9 PASS] Cold Compact, Subagent Retire & Cold Vault UI feedback contracts verified')

    // H10: Compaction divider UI contracts, zero-intrusion fallback & accessible unified compaction tooltips
    const cmpSrc = readClient('v3/compaction-divider.js')
    const composerSrc = readClient('tabs/chief-composer.js')
    const tacticalSrc = readClient('tabs/chief-tactical-menu.js')
    const settingsSrc = readClient('tabs/settings.js')
    const constantsSrc = readClient('constants.js')

    assert.ok(cmpSrc.includes('分隔线以上的消息不再发送给模型，由这份摘要代替'), 'H10 compaction divider must include honest notice copy')
    assert.ok(cmpSrc.includes('React.useState(false)'), 'H10 compaction divider must default to collapsed state')
    assert.equal(cmpSrc.includes('从此分叉'), false, 'H10 minimalist card must NOT include fork button')
    assert.equal(cmpSrc.includes('删除摘要即可恢复'), false, 'H10 notice copy must NOT claim deleting summary restores history')
    const cmpCommentRe = /\/\*[\s\S]*?\*\//g
    let cmpCm
    while ((cmpCm = cmpCommentRe.exec(cmpSrc)) !== null) {
      if (cmpSrc.indexOf('CUI_CMP_RAW_CSS') < cmpCm.index) {
        assert.equal(cmpCm[0].includes('`'), false, 'H10 compaction CSS comments must not contain backticks')
      }
    }
    for (const line of cmpSrc.split(/\r?\n/)) {
      if (/^\s*html\[data-ds-theme-source="light"\]/.test(line)) {
        assert.equal(line.includes(','), false, `H10 light CSS selector line must not contain comma: ${line.trim()}`)
      }
    }

    assert.ok(constantsSrc.includes('export const COMPACT_MODES_META'), 'H10 constants.js exports COMPACT_MODES_META')
    assert.ok(constantsSrc.includes('✦ 智选压缩') && constantsSrc.includes('📏 定额压缩') && constantsSrc.includes('🧊 隔夜冷压'), 'H10 COMPACT_MODES_META defines all 3 distinct labels')
    assert.ok(constantsSrc.includes('tipWhyZh') && constantsSrc.includes('重读一遍'), 'H10 COMPACT_MODES_META.cold concisely explains cold-cache re-read cost')
    assert.ok(composerSrc.includes('data-cui-quick-smart-compact') && composerSrc.includes('data-cui-tip-title'), 'H10 composer exposes accessible quick Smart Compact chip with hover tooltip')
    assert.ok(
      tacticalSrc.includes('data-cui-tactical-compact-card')
      && tacticalSrc.includes('data-cui-tactical-smart-compact')
      && tacticalSrc.includes('data-cui-tactical-threshold-compact')
      && tacticalSrc.includes('data-cui-tactical-quick-grid')
      && tacticalSrc.includes('data-cui-tactical-advanced-toggle'),
      'H10 tactical menu keeps clean 2-way Smart/Quota card + quick grid + Advanced Controls',
    )
    assert.equal(tacticalSrc.includes('data-cui-tactical-cold-mode'), false, 'H10 tactical menu must omit redundant cold mode card')
    assert.equal(tacticalSrc.includes('data-cui-tactical-cold-autotrim'), false, 'H10 tactical menu must omit redundant cold autotrim controls')
    assert.ok(
      settingsSrc.includes('data-cui-settings-smart-compact')
      && settingsSrc.includes('data-cui-settings-threshold-compact')
      && settingsSrc.includes('data-cui-settings-cold-compact')
      && settingsSrc.includes('data-cui-settings-cold-auto-trim'),
      'H10 Settings tab separates active Smart/Quota compaction from independent overnight cold reminder',
    )

    // H10 regression: 1M context window at 182K (18%) must NOT trigger smartHighPressureFallback hot-cut
    const reviewMod = await import(modUrl('src/server/core/chief-review.js'))
    const subagentMod1M = await import(modUrl('src/server/board/subagent-runtime.js'))
    const actionsMod1M = await import(modUrl('src/server/board/board-actions.js'))
    const toolsMod1M = await import(modUrl('src/server/core/model-tools.js'))
    const bus1M = {
      hostState: {
        activeRuntime: null,
        activeLlm: null,
        activeAutoContinue: null,
        autoSteeredTurns: new Map(),
        subagentRootMap: new Map(),
        subagentTreeCache: new Map(),
        dormantTitleCache: new Map(),
        detectedHarnessProviders: new Map(),
        activeBubbleRuns: new Map(),
        recentBubbleRuns: [],
        handoffSeq: 0,
      },
    }
    Object.assign(bus1M, boardStoreMod.createBoardStore(bus1M))
    Object.assign(bus1M, subagentMod1M.createSubagentRuntime(bus1M))
    Object.assign(bus1M, actionsMod1M.createBoardActions(bus1M))
    Object.assign(bus1M, toolsMod1M.createModelTools(bus1M))

    const sid1M = 'sess-v260-1m-no-hotcut'
    stateMod.activateChiefSession(sid1M, 'test-1m-window')
    await stateMod.updateChiefConfig({
      session: sid1M,
      permissionMode: 'chief',
      confirmedChiefRisk: true,
      runMode: 'patrol',
      tacticalModes: { autoCompact: true, smartCompact: true, coldResumeEnabled: false },
    })
    let compact1MCalls = 0
    const res1M = await reviewMod.runTurnReview({
      ...bus1M.makeChiefDeps({ get: () => null }),
      getAgentStatus: () => 'idle',
      measureSessionTokens: async () => ({ totalTokens: 182_000, contextWindow: 1_000_000, seq: 24 }),
      compactSessionNow: async () => { compact1MCalls += 1; return { ok: true } },
      callLlmOverride: async () => ({
        ok: true,
        text: JSON.stringify({
          memoryChanges: [],
          boardOps: [],
          planAssessment: { stale: false, reason: '' },
          goalStatus: 'in_progress',
          hazardStop: { triggered: false },
          shouldIntervene: false,
          shouldCompactNow: false,
          compactReason: '',
          suggestions: [],
        }),
      }),
    }, {
      agent: {
        id: sid1M,
        status: 'idle',
        session: {
          deriveMessages: () => [
            { role: 'user', content: [{ type: 'text', text: '继续测试 1M 窗口上下文占用率计算' }] },
            { role: 'assistant', content: [{ type: 'text', text: '当前工作阶段已完成，汇总结果已输出。' }] },
          ],
        },
      },
      sessionId: sid1M,
      turn: 1,
    })
    assert.equal(res1M.ok, true)
    assert.equal(res1M.smartCompacted, false, 'H10 1M window at 18% (182K) must NOT prematurely hot-compact via 180K absolute threshold')
    assert.equal(compact1MCalls, 0)
    for (const src of [composerSrc, tacticalSrc, portabilitySrc, settingsSrc]) {
      assert.ok(src.includes('data-cui-tip'), 'H10 compaction controls must provide rich data-cui-tip hover explanations')
      assert.equal(src.includes('\u505a\u68a6'), false, 'H10 modified UI sources must not contain banned words')
    }
    assert.equal(cmpSrc.includes('\u505a\u68a6'), false, 'H10 compaction-divider.js must not contain banned words')
    assert.ok(
      settingsSrc.includes('data-cui-settings-smart-compact')
      && settingsSrc.includes('data-cui-settings-cold-compact')
      && settingsSrc.includes('COMPACT_MODES_META.cold')
      && settingsSrc.includes('data-cui-action-cold-compact'),
      'H10 Settings tab unifies Smart Compact and Cold Cache Trim without duplicating into Migration tab',
    )

    const cmpStoreMod = await import(modUrl('src/client/store.js'))
    const cmpI18nMod = await import(modUrl('src/client/i18n.js'))
    const cmpMod = await import(modUrl('src/client/v3/compaction-divider.js'))
    cmpI18nMod.setRuntimeUiLang('zh')

    const h10Slots = []
    cmpMod.registerChiefCompactionDividers({
      effect: (fn) => { fn() },
      slots: {
        inject: (_n, fn) => fn(),
        register: (meta, Comp) => { h10Slots.push({ meta, Comp }); return () => {} },
      },
    })
    assert.equal(h10Slots.length, 2, 'H10 registers 2 conversation.chat.node slots')
    assert.ok(h10Slots.some(s => s.meta.key === 'compaction' && s.meta.priority === -10), 'H10 registers compaction at priority -10')
    assert.ok(h10Slots.some(s => s.meta.key === 'manual-compaction' && s.meta.priority === -10), 'H10 registers manual-compaction at priority -10')

    const renderH10 = (el) => {
      if (!el || typeof el !== 'object') return el
      if (Array.isArray(el)) return el.map(renderH10)
      if (typeof el.type === 'function') return renderH10(el.type(el.props || {}))
      const ch = el.props && el.props.children
      return ch === undefined ? el : { ...el, props: { ...el.props, children: renderH10(ch) } }
    }
    const collectH10 = (node, out = []) => {
      if (!node || typeof node !== 'object') return out
      if (Array.isArray(node)) { for (const c of node) collectH10(c, out); return out }
      out.push(node)
      if (node.props && node.props.children !== undefined) collectH10(node.props.children, out)
      return out
    }
    const textH10 = (node) => {
      if (node == null) return ''
      if (typeof node === 'string' || typeof node === 'number') return String(node)
      if (Array.isArray(node)) return node.map(textH10).join('')
      if (typeof node === 'object' && node.props && node.props.children !== undefined) return textH10(node.props.children)
      return ''
    }

    cmpStoreMod.patch({ sessionId: 'sess-h10-on', chiefMeta: { ...(cmpStoreMod.store.chiefMeta || {}), sessionEnabled: true } })
    const onTree = renderH10(cmpMod.ChiefCompactionNodeView({
      sessionId: 'sess-h10-on',
      node: { data: { kind: 'compaction', summary: '### 目标\n已验证完成', shadowedItemCount: 18, shadowedTokenCount: 42000 } },
    }))
    const onNodes = collectH10(onTree)
    const onRoot = onNodes.find(n => n.props && n.props['data-cui-compaction-divider'] === '1')
    assert.ok(onRoot, 'H10 active chief session renders .cui-cmp-wrap divider')
    assert.equal(onRoot.props['data-expanded'], '0', 'H10 divider starts collapsed by default')
    const onTxt = textH10(onTree)
    assert.ok(onTxt.includes('以上内容已压缩为摘要'), 'H10 divider renders headline label')
    assert.ok(onTxt.includes('已省略 18 条') && onTxt.includes('约 42K'), 'H10 divider renders shadowed stats')

    const expCardTree = renderH10(cmpMod.CuiCmpExpandedSummaryCard({ summaryText: '### 阶段摘要\n- 已修完模块', copied: false, onCopy: () => {} }))
    const expTxt = textH10(expCardTree)
    assert.ok(expTxt.includes('分隔线以上的消息不再发送给模型，由这份摘要代替'), 'H10 expanded card shows honest notice')
    assert.ok(expTxt.includes('已修完模块') && expTxt.includes('复制'), 'H10 expanded card renders markdown body and lightweight copy button')
    assert.equal(expTxt.includes('分叉'), false, 'H10 expanded card omits fork action')

    assert.equal(cmpMod.cuiCmpExtractSummaryText({ summary: [{ type: 'text', text: '## 阶段摘要\n已保留核心上下文' }] }), '## 阶段摘要\n已保留核心上下文', 'H10 extracts ContentBlock[] summary cleanly')
    assert.equal(cmpMod.cuiCmpExtractSummaryText({ summary: null }, { outcome: { kind: 'success', text: 'Compacted 12 items (~24K tokens).' } }), 'Compacted 12 items (~24K tokens).', 'H10 falls back to command.outcome.text when summary empty')

    const runTree = renderH10(cmpMod.ChiefManualCompactionNodeView({
      sessionId: 'sess-h10-on',
      node: { data: { command: { outcome: null }, compaction: null } },
    }))
    assert.ok(collectH10(runTree).some(n => n.props && n.props['data-cui-compaction-running'] === '1'), 'H10 running manual compaction renders progress divider')

    const okOutcomeTree = renderH10(cmpMod.ChiefManualCompactionNodeView({
      sessionId: 'sess-h10-on',
      node: { data: { command: { outcome: { kind: 'success', text: 'Compacted 445 history items (~401561 tokens).' } }, compaction: null } },
    }))
    const okOutcomeNodes = collectH10(okOutcomeTree)
    assert.ok(okOutcomeNodes.some(n => n.props && n.props['data-cui-compaction-outcome'] === 'ok'), 'H10 renders success command.outcome as ok')
    assert.ok(textH10(okOutcomeTree).includes('Compacted 445 history items'), 'H10 displays outcome.text instead of discarding it')

    const errOutcomeTree = renderH10(cmpMod.ChiefManualCompactionNodeView({
      sessionId: 'sess-h10-on',
      node: { data: { command: { outcome: { kind: 'error', text: 'No compactable history.' } }, compaction: null } },
    }))
    const errOutcomeNodes = collectH10(errOutcomeTree)
    assert.ok(errOutcomeNodes.some(n => n.props && n.props['data-cui-compaction-outcome'] === 'error'), 'H10 maps command.outcome.kind === error properly')
    assert.ok(textH10(errOutcomeTree).includes('No compactable history.'), 'H10 renders error outcome.text')

    cmpStoreMod.patch({ sessionId: 'sess-h10-off', chiefMeta: { ...(cmpStoreMod.store.chiefMeta || {}), sessionEnabled: false } })
    const offTree = renderH10(cmpMod.ChiefCompactionNodeView({
      sessionId: 'sess-h10-off',
      node: { data: { kind: 'compaction', summary: 'plain history' } },
    }))
    const offNodes = collectH10(offTree)
    assert.equal(offNodes.some(n => n.props && n.props['data-cui-compaction-divider'] === '1'), false, 'H10 non-enabled session must NOT render chief divider banner')
    assert.ok(offNodes.some(n => n.props && n.props['data-cui-compaction-native'] === '1'), 'H10 non-enabled session preserves native-equivalent compaction fallback')

    cmpStoreMod.patch({ sessionId: 'sess-h10-on', chiefMeta: { ...(cmpStoreMod.store.chiefMeta || {}), sessionEnabled: true } })
    const subTree = renderH10(cmpMod.ChiefCompactionNodeView({
      sessionId: 'sess-h10-on',
      session: { sessionId: 'sess-h10-on-subagent-worker-1', subagent: true },
      node: { data: { kind: 'compaction', summary: 'subagent summary' } },
    }))
    const subNodes = collectH10(subTree)
    assert.equal(subNodes.some(n => n.props && n.props['data-cui-compaction-divider'] === '1'), false, 'H10 subagent session must NOT render chief divider banner')
    assert.ok(subNodes.some(n => n.props && n.props['data-cui-compaction-native'] === '1'), 'H10 subagent session falls back cleanly')
    console.log('[H10 PASS] Compaction divider default-collapse, zero-intrusion fallback & unified tooltips verified')

    // H11: Voice Inbox session-scoped badge accuracy + themed Cold Cache Dock + L3-only auto-trim config
    const voiceInboxMod = await import(modUrl('src/server/extensions/voice-inbox.js'))
    const h11VoiceDir = path.join(tmpHome, 'h11-voice-inbox')
    voiceInboxMod.appendVoiceTranscript({ text: '会话A唯一待分拣语音', sessionId: 'sess-voice-A', customDir: h11VoiceDir })
    voiceInboxMod.appendVoiceTranscript({ text: '会话B语音1', sessionId: 'sess-voice-B', customDir: h11VoiceDir })
    voiceInboxMod.appendVoiceTranscript({ text: '会话B语音2', sessionId: 'sess-voice-B', customDir: h11VoiceDir })
    voiceInboxMod.appendVoiceTranscript({ text: '会话B语音3', sessionId: 'sess-voice-B', customDir: h11VoiceDir })

    const scopedListA = voiceInboxMod.listVoiceTranscripts({ sessionId: 'sess-voice-A', customDir: h11VoiceDir, scope: 'session' })
    assert.equal(scopedListA.pendingCount, 1, 'H11 session A scoped count must be 1')
    assert.equal(scopedListA.sessionPendingCount, 1)
    assert.equal(scopedListA.allPendingCount, 4, 'H11 total across all chats must be 4')
    assert.equal(scopedListA.otherSessionPendingCount, 3, 'H11 otherSessionPendingCount must be 3')

    const allListA = voiceInboxMod.listVoiceTranscripts({ sessionId: 'sess-voice-A', customDir: h11VoiceDir, scope: 'all' })
    assert.equal(allListA.pendingCount, 4, 'H11 all scope exposes all 4 notes')
    assert.equal(allListA.sessionPendingCount, 1, 'H11 all scope still preserves active sessionPendingCount=1 for header badge')

    const shellSrc = readClient('v3/shell.js')
    const voiceStageSrc = readClient('v3/voice-stage.js')
    const apiFacadeSrc = fs.readFileSync(path.join(PKG, 'src/client/api.js'), 'utf8')
    const hooksSrc = fs.readFileSync(path.join(PKG, 'src/server/core/runtime-hooks.js'), 'utf8')
    const coldCompactSrc = fs.readFileSync(path.join(PKG, 'src/server/extensions/hygiene-cold-compact.js'), 'utf8')

    assert.ok(shellSrc.includes('}, [view.sessionId])') && shellSrc.includes('sessionPendingCount'), 'H11 shell.js refreshes inbox on sessionId change and binds sessionPendingCount')
    assert.ok(apiFacadeSrc.includes('voiceInboxData: null'), 'H11 api.js clears stale voiceInboxData on session switch')
    assert.ok(apiChiefSrc.includes('const reqSid =') && apiChiefSrc.includes('=== reqSid'), 'H11 fetchVoiceInboxApi prevents cross-session race')
    assert.ok(voiceStageSrc.includes('cui-ios-voice') && !voiceStageSrc.includes('dnb-voice-orb'), 'H11 voice-stage uses classic iOS wave overlay without legacy orb room')

    const blockerMod = await import(modUrl('src/client/v3/blocker-bar.js'))
    assert.equal(blockerMod.cuiFormatIdleDuration(45), '45 分钟')
    assert.equal(blockerMod.cuiFormatIdleDuration(135), '2 小时 15 分')
    assert.equal(blockerMod.cuiFormatIdleDuration(9366), '6 天 12 小时', 'H11 cold idle timer formats long durations cleanly without raw 9366分钟')

    for (const skin of ['classic', 'editorial', 'botanical', 'starlight', 'class', 'tide', 'custom']) {
      const tv = blockerMod.cuiResolveHostDockThemeVars({ uiSkin: skin, hostGlass: skin === 'botanical', customSkin: { accentHex: '#a855f7', bgTintHex: '#101420' } })
      assert.ok(tv.styleVars && tv.styleVars['--cui-dk-bg'] && tv.styleVars['--cui-dk-accent'], `H11 dock resolves palette for skin=${skin}`)
    }

    assert.ok(blockerBarSrc.includes('data-cui-dock-tip-pop') && blockerBarSrc.includes('data-cui-dock-cold-config') && blockerBarSrc.includes('data-compact-dock') && blockerBarSrc.includes('--dsw-specific-menu'), 'H11 HostBlockerDock uses integrated compact composer styling, explainer popup, and inline timer config')
    assert.equal(blockerBarSrc.includes('backdrop-filter:'), false, 'H11 HostBlockerDock removes heavy per-dock backdrop-filter')
    const cssStart = blockerBarSrc.indexOf('const CUI_BLOCKER_DOCK_CSS')
    const cssEnd = blockerBarSrc.indexOf('export function ensureBlockerDockStyle', cssStart)
    const blockerCssSlice = cssStart >= 0 && cssEnd > cssStart ? blockerBarSrc.slice(cssStart, cssEnd) : ''
    assert.ok(blockerCssSlice.length > 100, 'H11 locates CUI_BLOCKER_DOCK_CSS slice')
    const blockerCommentRe = /\/\*[\s\S]*?\*\//g
    let blkCm
    while ((blkCm = blockerCommentRe.exec(blockerCssSlice)) !== null) {
      assert.equal(blkCm[0].includes('`'), false, 'H11 blocker-bar CSS comments must not contain backticks')
    }
    for (const line of blockerCssSlice.split(/\r?\n/)) {
      if (/^\s*html\[data-ds-theme-source="light"\]/.test(line)) {
        assert.equal(line.includes(','), false, `H11 blocker-bar light selector must not contain comma: ${line.trim()}`)
      }
    }

    assert.ok(hooksSrc.includes("effCfg.permissionMode === 'chief'") && hooksSrc.includes('!hasRunningChild'), 'H11 watchdog strictly gates silent auto-trim on L3 chief mode and zero running children')
    assert.ok(coldCompactSrc.includes("perm === 'chief'") && coldCompactSrc.includes('autoSilentBlockedByTier'), 'H11 evaluateColdResumeStateSync strictly gates autoSilent on L3 chief')
    assert.ok(settingsSrc.includes('data-cui-settings-cold-auto-trim'), 'H11 settings expose idle auto-compact toggle & L3 guard')
    for (const s of [shellSrc, voiceStageSrc, blockerBarSrc, hooksSrc, coldCompactSrc]) {
      assert.equal(s.includes('\u505a\u68a6'), false, 'H11 modified files contain 0 banned words')
    }

    cmpStoreMod.patch({
      sessionId: 'sess-h11-cold',
      uiSkin: 'starlight',
      hostGlass: true,
      chiefMeta: {
        sessionEnabled: true,
        permissionMode: 'strategist',
        tacticalModes: { coldResumeEnabled: true, coldResumeAutoSilent: true, coldCacheTtlMin: 60 },
        coldResume: { eligible: true, idleMin: 9366, ttlMin: 60, totalTokens: 78000, autoSilent: false },
      },
    })
    const coldDockTree = renderH10(blockerMod.HostBlockerDock({ sessionId: 'sess-h11-cold' }))
    const coldDockRoot = collectH10(coldDockTree).find(n => n.props && n.props['data-cui-host-blocker-dock'] === '1')
    assert.ok(coldDockRoot && coldDockRoot.props['data-cui-dock-theme'] === 'prism', 'H11 HostBlockerDock adapts theme token data-cui-dock-theme=prism')
    assert.equal(coldDockRoot.props['data-compact-dock'], '1', 'H11 single cold-trim prompt uses compact integrated ear layout')
    const coldDockTxt = textH10(coldDockTree)
    assert.ok(coldDockTxt.includes('🧊 闲置冷对话') && coldDockTxt.includes('6 天 12 小时') && coldDockTxt.includes('⏱ 60分') && coldDockTxt.includes('立即压缩'), 'H11 HostBlockerDock displays overnight Cold Chat label, humanized duration and timer config')
    assert.equal(coldDockTxt.includes('9366 分钟'), false)

    // Verify Blueprint Craft theme label and cross-brand nickname rolling
    const constMod11 = await import(modUrl('src/client/constants.js'))
    const utilsMod11 = await import(modUrl('src/client/utils.js'))
    const settingsSectionSrc = readClient('v3/settings-section.js')
    assert.equal(constMod11.CHIEF_BRAND_EASTER_EGGS.deepseek.skinLabelZh, '精密蓝图', 'H11 deepseek easter egg reflects 精密蓝图 theme name')
    assert.equal(constantsSrc.includes('原生简约'), false, 'H11 constants.js must not contain stale 原生简约 label')
    assert.ok(settingsSrc.includes("rollChiefBrandNickname('',") && settingsSectionSrc.includes("rollChiefBrandNickname('',"), 'H11 both Roll nickname buttons use full cross-brand pool')
    const rolledBrands = new Set()
    for (let i = 0; i < 40; i += 1) {
      const n = utilsMod11.rollChiefBrandNickname('', '')
      for (const [bk, egg] of Object.entries(constMod11.CHIEF_BRAND_EASTER_EGGS)) {
        if (egg.nicknames.includes(n)) rolledBrands.add(bk)
      }
    }
    assert.ok(rolledBrands.size >= 2, `H11 rollChiefBrandNickname('') draws across multiple brand pools (got ${[...rolledBrands].join(',')})`)

    // Verify HostBlockerDock suppresses approval/elevation banners, ChiefBlockerBar hides while modal open & shows when dismissed,
    // isTrulyBlockedTask avoids false DAG cascade alarms, and executeHostSessionCompaction prefers commands:/compact over direct compactNow.
    cmpStoreMod.patch({
      sessionId: 'sess-h11-apr-hide',
      board: { tasks: [] },
      dismissedApprovalIds: {},
      dismissedElevationIds: {},
      openApprovalModalId: '',
      chiefMeta: {
        sessionEnabled: true,
        pendingApprovals: [{ id: 'apr-hide-1', status: 'pending', kind: 'compact', operationLabel: '✦ 智选压缩主对话上下文 (/compact)' }],
        pendingElevation: { id: 'elev-hide-1', status: 'pending', fromMode: 'advisor', targetMode: 'strategist', reason: 'test' },
      },
      secView: { suggestions: [] },
    })
    assert.equal(blockerMod.HostBlockerDock({ sessionId: 'sess-h11-apr-hide' }), null, 'H11 HostBlockerDock must NOT show red approval/elevation banner above composer')

    const barWhileOpen = blockerMod.ChiefBlockerBar({ view: cmpStoreMod.store, board: { tasks: [] } })
    assert.equal(barWhileOpen, null, 'H11 ChiefBlockerBar hides duplicate approval strip while OperationApprovalModal is open')

    cmpStoreMod.patch({ dismissedApprovalIds: { 'apr-hide-1': true }, dismissedElevationIds: { 'elev-hide-1': true } })
    const barAfterDismiss = renderH10(blockerMod.ChiefBlockerBar({ view: cmpStoreMod.store, board: { tasks: [] } }))
    assert.ok(textH10(barAfterDismiss).includes('立即确认'), 'H11 ChiefBlockerBar surfaces recovery strip once modal is dismissed')

    const dagTasks = [
      { id: 't1', status: 'doing', title: 'step 1' },
      { id: 't2', status: 'blocked', blockedBy: ['t1'], title: 'step 2' },
      { id: 't3', status: 'blocked', blockedBy: ['t2'], title: 'step 3' },
      { id: 't4', status: 'blocked', blockedBy: ['t1'], blockedReason: '外部凭证缺失', title: 'step 4' },
    ]
    assert.equal(blockerMod.isTrulyBlockedTask(dagTasks[1], dagTasks), false, 'H11 sequential DAG task waiting on doing upstream is NOT flagged stuck')
    assert.equal(blockerMod.isTrulyBlockedTask(dagTasks[2], dagTasks), false, 'H11 transitive DAG waiting task is NOT flagged stuck while root active')
    assert.equal(blockerMod.isTrulyBlockedTask(dagTasks[3], dagTasks), true, 'H11 blocked task with explicit blockedReason IS flagged stuck')
    const dagQueue = blockerMod.buildUnifiedBlockerQueue(
      { sessionId: 'sess-h11-dag', chiefMeta: { sessionEnabled: true } },
      { tasks: dagTasks.slice(0, 3) },
    )
    assert.equal(dagQueue.some(it => it.kind === 'blocked_task'), false, 'H11 buildUnifiedBlockerQueue omits pure dependency-waiting DAG tasks')

    const subRtMod = await import(modUrl('src/server/board/subagent-runtime.js'))
    const rtBus = subRtMod.createSubagentRuntime({
      hostState: { subagentRootMap: new Map(), subagentTreeCache: new Map() },
      boardFileFor: () => bFileOn,
      boardFile: () => bFileOn,
      loadBoard: () => ({ ...bOn }),
      saveBoard: () => {},
      withBoardLock: (_f, fn) => fn(),
      resolveRootSessionId: (s) => s,
    })
    const sidCmd = 'sess-h11-cmd-compact'
    const fakeCmdAgent = { id: sidCmd, status: 'idle', ctx: {} }
    let cmdExecLine = ''
    let fallbackCompCalled = false
    const cmdPriorityRt = {
      get(name) {
        if (name === 'agents') return { get: (id) => (id === sidCmd ? fakeCmdAgent : null) }
        if (name === 'commands') {
          return {
            find: (_ag, cmdName) => (cmdName === 'compact' ? { name: 'compact' } : undefined),
            async execute(ag, line) {
              cmdExecLine = line
              return { commandId: 'cmd-h11-1', result: { kind: 'success', text: 'Compacted 12 history items (~42000 tokens).', sourceEventSeq: 99 } }
            },
          }
        }
        if (name === 'compaction') {
          return {
            async compactNow() {
              fallbackCompCalled = true
              return { shadowedSeqs: [1], shadowedTokenCount: 10 }
            },
          }
        }
        return null
      },
    }
    const cmdPriorityRes = await rtBus.executeHostSessionCompaction(cmdPriorityRt, sidCmd, 'ignored-cmd')
    assert.equal(cmdPriorityRes.ok, true)
    assert.equal(cmdPriorityRes.via, 'commands:/compact', 'H11 executeHostSessionCompaction prefers commands:/compact when available')
    assert.equal(cmdExecLine, '/compact')
    assert.equal(fallbackCompCalled, false, 'H11 executeHostSessionCompaction does not bypass commands:/compact')

    const fallbackOnlyRt = {
      get(name) {
        if (name === 'agents') return { get: (id) => (id === sidCmd ? fakeCmdAgent : null) }
        if (name === 'compaction') {
          return {
            async compactNow() {
              fallbackCompCalled = true
              return { shadowedSeqs: [1, 2], shadowedTokenCount: 500 }
            },
          }
        }
        return null
      },
    }
    const fallbackOnlyRes = await rtBus.executeHostSessionCompaction(fallbackOnlyRt, sidCmd, 'cmd-h11-fallback')
    assert.equal(fallbackOnlyRes.ok, true)
    assert.equal(fallbackOnlyRes.via, 'compaction.compactNow', 'H11 executeHostSessionCompaction falls back cleanly when commands service absent')
    assert.equal(fallbackCompCalled, true)

    // Verify Cold-Resume Compact never re-triggers / re-compacts already-compacted or thin-message sessions
    const tCompactPast = Date.now() - 180 * 60_000
    const sidAlready = 'sess-h11-already-compacted'
    stateMod.activateChiefSession(sidAlready, 'test-already-compacted')
    stateMod.updateChiefConfig({
      session: sidAlready,
      permissionMode: 'strategist',
      tacticalModes: { coldResumeEnabled: true, coldCacheTtlMin: 60, coldResumeMinTokens: 20000 },
    })
    stateMod.mutateChiefState((s) => {
      const ws = stateMod.ensureWorkspace(s, sidAlready)
      ws.runtimeGuard.lastColdCompactAt = tCompactPast
      ws.runtimeGuard.lastCompactedAt = tCompactPast
      ws.runtimeGuard.lastActivityAt = tCompactPast - 120 * 60_000
    })
    const alreadyEval = coldMod.evaluateColdResumeStateSync(
      { ...deps, runtime: { get: () => null }, getSessionContextBreakdownSync: () => ({ contextWindow: 128000, totalTokens: 85000, seq: 20 }) },
      { sessionId: sidAlready, usage: { contextWindow: 128000, totalTokens: 85000, seq: 20 } },
    )
    assert.equal(alreadyEval.alreadyCompacted, true, 'H11 already-compacted session flagged even past 10m cooldown')
    assert.equal(alreadyEval.eligible, false)
    assert.equal(alreadyEval.reason, 'already-compacted')
    const alreadySkipRun = await coldMod.executeColdResumeCompact(
      { ...deps, runtime: { get: () => null }, measureSessionTokens: async () => ({ contextWindow: 128000, totalTokens: 85000, seq: 20 }) },
      { sessionId: sidAlready, force: false },
    )
    assert.equal(alreadySkipRun.ok, false)
    assert.equal(alreadySkipRun.skipped, 'already-compacted', 'H11 unforced executeColdResumeCompact skips already-compacted session')

    // Manual /compact in ownEvents (ignoring chief digest) blocks repeat cold prompt until real new turn arrives
    const sidManual = 'sess-h11-manual-compact'
    stateMod.activateChiefSession(sidManual, 'test-manual-compact')
    stateMod.updateChiefConfig({
      session: sidManual,
      permissionMode: 'strategist',
      tacticalModes: { coldResumeEnabled: true, coldCacheTtlMin: 60, coldResumeMinTokens: 20000 },
    })
    stateMod.mutateChiefState((s) => {
      const ws = stateMod.ensureWorkspace(s, sidManual)
      ws.runtimeGuard.lastColdCompactAt = 0
      ws.runtimeGuard.lastCompactedAt = 0
      ws.runtimeGuard.lastActivityAt = Date.now() - 120 * 60_000
    })
    const manualEvents = [
      { type: 'user/message', data: { message: { role: 'user', content: 'hi' } } },
      { type: 'assistant/message', usage: { totalTokens: 231000, contextWindow: 128000 } },
      { type: 'compaction/summary', data: { shadowedTokenCount: 231000 } },
      { type: 'compaction/end', data: {} },
      { type: 'user/message', data: { source: { kind: 'dsh-chief-digest' }, message: { role: 'user', content: 'digest' } } },
    ]
    const manualAg = { id: sidManual, status: 'idle', session: { ownEvents: () => manualEvents } }
    const manualBeforeTurn = coldMod.evaluateColdResumeStateSync(
      { ...deps, runtime: { get: () => null } },
      { sessionId: sidManual, agent: manualAg, usage: { contextWindow: 128000, totalTokens: 65000, seq: 5 } },
    )
    assert.equal(manualBeforeTurn.alreadyCompacted, true, 'H11 compaction/summary + digest-only suffix stays alreadyCompacted')
    assert.equal(manualBeforeTurn.eligible, false)

    manualEvents.push(
      { type: 'user/message', data: { message: { role: 'user', content: 'continue task' } } },
      { type: 'assistant/message', data: { message: { role: 'assistant', content: 'done' } } },
      { type: 'turn/end', data: {} },
    )
    const manualAfterTurn = coldMod.evaluateColdResumeStateSync(
      { ...deps, runtime: { get: () => null } },
      { sessionId: sidManual, agent: manualAg, usage: { contextWindow: 128000, totalTokens: 65000, seq: 8 } },
    )
    assert.equal(manualAfterTurn.alreadyCompacted, false, 'H11 real new turn clears alreadyCompacted')
    assert.equal(manualAfterTurn.eligible, true)
    assert.equal(manualAfterTurn.reason, 'ready')

    // Projection with heavy system/tools overhead + thin 2.8K message zone triggers low-message-tokens guard
    const sidLowMsg = 'sess-h11-low-msg'
    stateMod.activateChiefSession(sidLowMsg, 'test-low-msg')
    stateMod.updateChiefConfig({
      session: sidLowMsg,
      permissionMode: 'strategist',
      tacticalModes: { coldResumeEnabled: true, coldCacheTtlMin: 60, coldResumeMinTokens: 20000 },
    })
    stateMod.mutateChiefState((s) => {
      const ws = stateMod.ensureWorkspace(s, sidLowMsg)
      ws.runtimeGuard.lastActivityAt = Date.now() - 120 * 60_000
    })
    const thinProjection = { source: 'projection', contextWindow: 128000, systemTokens: 48000, toolsTokens: 16000, overheadTokens: 64000, messageTokens: 2800, totalTokens: 66800, seq: 4 }
    const lowMsgEval = coldMod.evaluateColdResumeStateSync(
      { ...deps, runtime: { get: () => null } },
      { sessionId: sidLowMsg, usage: thinProjection },
    )
    assert.equal(lowMsgEval.lowMessageTokens, true, 'H11 thin 2.8K message zone flagged lowMessageTokens even when totalTokens=66.8K')
    assert.equal(lowMsgEval.eligible, false)
    assert.equal(lowMsgEval.reason, 'low-message-tokens')
    const lowMsgRun = await coldMod.executeColdResumeCompact(
      { ...deps, runtime: { get: () => null }, measureSessionTokens: async () => thinProjection },
      { sessionId: sidLowMsg, force: false },
    )
    assert.equal(lowMsgRun.ok, false)
    assert.equal(lowMsgRun.skipped, 'low-message-tokens', 'H11 unforced cold-compact skips thin message zone')

    // getSessionContextBreakdown must stop scanning old usage across compaction/summary boundary
    const sidBreak = 'sess-h11-breakdown-boundary'
    const breakAg = {
      id: sidBreak,
      status: 'idle',
      session: {
        ownEvents: () => [
          { type: 'request/header', data: { header: { config: { provider: 'deepseek', model: 'deepseek-chat' } } } },
          { type: 'assistant/message', usage: { totalTokens: 231000, contextWindow: 128000 } },
          { type: 'compaction/summary', data: { shadowedTokenCount: 231000 } },
          { type: 'compaction/end', data: {} },
        ],
      },
    }
    const breakRt = { get: (n) => (n === 'agents' ? { get: (id) => (id === sidBreak ? breakAg : null) } : null) }
    const brkOut = rtBus.getSessionContextBreakdown(breakRt, sidBreak)
    assert.equal(brkOut.totalTokens, 0, 'H11 getSessionContextBreakdown does not leak pre-compaction 231K usage')

    console.log('[H11 PASS] Voice Inbox session count, themed Cold Dock hover/timer & L3 auto-trim guard verified')

    // ---- H12: Flow Waiting-vs-Blocked Separation, liveToolActivity Heartbeat & L0 Quiet Elevation ----
    {
    // (A) buildTaskFlowModel treats pure blockedBy dependency queues as 'waiting', not coral 'blocked'
    const flowMod = await import(modUrl('src/client/tabs/tasks-flow.js'))
    const flowTasks = [
      { id: 't-step1', title: 'Step 1 running', status: 'doing', planStepId: 'p1' },
      { id: 't-step2', title: 'Step 2 queued', status: 'blocked', blockedBy: ['t-step1'], planStepId: 'p2' },
      { id: 't-step3', title: 'Step 3 true blocker', status: 'blocked', blockedBy: ['t-step1'], blockedReason: '缺少 API 凭证', planStepId: 'p3' },
    ]
    const flowBoard = {
      plan: [
        { id: 'p1', text: '准备环境', done: false },
        { id: 'p2', text: '并行改造', done: false },
        { id: 'p3', text: '凭证验证', done: false },
      ],
      tasks: flowTasks,
    }
    const flowModel = flowMod.buildTaskFlowModel(flowBoard, flowTasks, flowTasks, null, {})
    assert.equal(flowModel.stats.waitingStages, 1, 'H12 sequential blockedBy stage counts as waitingStages')
    assert.equal(flowModel.stats.blockedStages, 1, 'H12 explicit blockedReason stage stays blockedStages')
    assert.equal(flowModel.stages[1].status, 'waiting', 'H12 queued downstream stage resolves to waiting, not red blocked')
    assert.equal(flowModel.stages[2].status, 'blocked', 'H12 explicit blockedReason stage resolves to blocked')
    assert.equal(flowMod.resolveTaskVisualStatus(flowTasks[1], flowTasks), 'waiting')
    assert.equal(flowMod.resolveTaskVisualStatus(flowTasks[2], flowTasks), 'blocked')

    // (B) Zero-token, zero-disk liveToolActivity tracks session/event on active sessions & isolates disabled sessions
    const { apply } = await import(modUrl('index.js'))
    const h12Handlers = new Map()
    const h12Routes = []
    const h12Cleanups = []
    const runEffect = (efn) => {
      const cleanup = efn()
      if (typeof cleanup === 'function') h12Cleanups.push(cleanup)
    }
    const h12MockCtx = {
      inject: (depNames, fn) => {
        if (Array.isArray(depNames) && depNames.includes('tools')) return undefined
        if (Array.isArray(depNames) && depNames.includes('webServer')) {
          return fn({
            effect: runEffect,
            webServer: { register: (route) => { h12Routes.push(route) } },
            get: () => null,
            root: { get: () => null },
          })
        }
        return fn({
          effect: runEffect,
          on: (ev, lfn) => {
            if (!h12Handlers.has(ev)) h12Handlers.set(ev, [])
            h12Handlers.get(ev).push(lfn)
            return () => {}
          },
          get: () => null,
        })
      },
      effect: runEffect,
      on: (ev, fn) => {
        if (!h12Handlers.has(ev)) h12Handlers.set(ev, [])
        h12Handlers.get(ev).push(fn)
        return () => {}
      },
      get: (name) => {
        if (name === 'web') return { route: (opts) => { h12Routes.push(opts) } }
        if (name === 'agents') return { list: () => [], get: () => null }
        if (name === 'compaction') return null
        return null
      },
    }
    apply(h12MockCtx)
    const sessionListeners = h12Handlers.get('session/event') || []
    assert.ok(sessionListeners.length > 0, 'H12 session/event hook registered')
    const sidLive = 'sess-h12-live-act'
    const sidMuted = 'sess-h12-muted-act'
    stateMod.activateChiefSession(sidLive, 'test-live-act')
    const bFileLive = deps.boardFileFor(sidLive)
    const beforeExists = fs.existsSync(bFileLive)
    for (const fn of sessionListeners) {
      fn({ id: sidLive }, { type: 'turn/start', data: {} })
      fn({ id: sidLive }, { type: 'tool/call', data: { name: 'edit_file', arguments: { Path: 'D:\\repo\\pkg\\src\\app.js' } } })
      fn({ id: sidLive }, { type: 'tool/result', data: { ok: true } })
      fn({ id: sidLive }, { type: 'tool/call', data: { name: 'run_command', arguments: JSON.stringify({ CommandLine: 'npm test' }) } })
      fn({ id: sidLive }, { type: 'turn/end', data: { reason: 'done' } })
      fn({ id: sidMuted }, { type: 'turn/start', data: {} })
      fn({ id: sidMuted }, { type: 'tool/call', data: { name: 'edit_file', arguments: { Path: 'D:\\repo\\secret.js' } } })
    }
    assert.equal(fs.existsSync(bFileLive), beforeExists, 'H12 liveToolActivity does not touch board disk files')
    const snapRoute = h12Routes.find(r => r && r.path && r.path.endsWith('/snapshot'))
    assert.ok(snapRoute && typeof snapRoute.handler === 'function', 'H12 snapshot route registered')
    let snapPayload = null
    await snapRoute.handler(
      { url: `/snapshot?session=${encodeURIComponent(sidLive)}`, headers: {} },
      { writeHead: () => {}, setHeader: () => {}, end: (body) => { snapPayload = JSON.parse(body) } },
      { signal: { aborted: false }, principal: { kind: 'owner' } },
    )
    assert.ok(snapPayload && snapPayload.ok === true, 'H12 snapshot returns ok')
    assert.ok(snapPayload.chiefMeta && snapPayload.chiefMeta.liveToolActivity, 'H12 snapshot exposes chiefMeta.liveToolActivity')
    assert.equal(snapPayload.chiefMeta.liveToolActivity.running, false)
    assert.equal(snapPayload.chiefMeta.liveToolActivity.toolCalls, 2)
    assert.equal(snapPayload.chiefMeta.liveToolActivity.editedFilesCount, 1)
    assert.deepEqual(snapPayload.chiefMeta.liveToolActivity.recentFiles, ['app.js'])
    assert.equal(snapPayload.chiefMeta.liveToolActivity.lastCommand, 'npm test')
    let mutedSnap = null
    await snapRoute.handler(
      { url: `/snapshot?session=${encodeURIComponent(sidMuted)}`, headers: {} },
      { writeHead: () => {}, setHeader: () => {}, end: (body) => { mutedSnap = JSON.parse(body) } },
      { signal: { aborted: false }, principal: { kind: 'owner' } },
    )
    assert.equal(mutedSnap && mutedSnap.chiefMeta && mutedSnap.chiefMeta.liveToolActivity, null, 'H12 unenabled session has null liveToolActivity (0-byte isolation)')
    for (const c of h12Cleanups) { try { c() } catch {} }

    // (C) L0 patrol notice & routine lead sync does not pop surprise pendingElevation
    const chiefApiSrc = fs.readFileSync(path.join(PKG, 'src/client/api/chief.js'), 'utf8')
    assert.ok(chiefApiSrc.includes('已开启只读巡检'), 'H12 L0 patrol switch notice clarifies read-only behavior')
    const sidL0Sync = 'sess-h12-l0-sync'
    stateMod.activateChiefSession(sidL0Sync, 'test-l0-sync')
    stateMod.updateChiefConfig({ session: sidL0Sync, permissionMode: 'advisor' })
    const cmdOpsMod = await import(modUrl('src/server/core/command-ops.js'))
    const directRes = await cmdOpsMod.handleLeadDirectRequestToChief(deps, {
      fromSession: sidL0Sync,
      fromLabel: '主代理',
      subject: '收尾汇报',
      text: '已完成全部单元测试，结论已输出给用户。',
    })
    assert.equal(directRes.ok, true)
    assert.equal(directRes.elevationRequested || null, null, 'H12 routine post-completion report in L0 does not pop surprise pendingElevation')
    const wsL0After = stateMod.loadChiefState().workspaces[sidL0Sync]
    assert.equal((wsL0After && wsL0After.pendingElevation) || null, null, 'H12 workspace pendingElevation remains null after routine sync')

    // (D) Host /compact skipping ("could not produce a useful/smaller summary") maps to mild noop and sets cooldown
    const sidNoopSlash = 'sess-h12-noop-slash'
    const noopAg = { id: sidNoopSlash, status: 'idle', ctx: {} }
    const noopSlashRt = {
      get(name) {
        if (name === 'agents') return { get: (id) => (id === sidNoopSlash ? noopAg : null) }
        if (name === 'commands') {
          return {
            find: (_ag, cmdName) => (cmdName === 'compact' ? { name: 'compact' } : undefined),
            async execute() {
              return {
                commandId: 'cmd-h12-noop',
                result: { kind: 'error', text: 'Compaction could not produce a useful summary. The attempt is recorded in the session log.' },
              }
            },
          }
        }
        return null
      },
    }
    const noopSlashRes = await rtBus.executeHostSessionCompaction(noopSlashRt, sidNoopSlash, 'h12-noop-cmd')
    assert.equal(noopSlashRes.ok, true, 'H12 /compact "could not produce a useful summary" returns ok=true')
    assert.equal(noopSlashRes.noop, true, 'H12 /compact skip returns noop=true')
    assert.equal(noopSlashRes.via, 'commands:/compact')

    const sidNoopDirect = 'sess-h12-noop-direct'
    const noopDirectAg = { id: sidNoopDirect, status: 'idle', ctx: {} }
    const noopDirectRt = {
      get(name) {
        if (name === 'agents') return { get: (id) => (id === sidNoopDirect ? noopDirectAg : null) }
        if (name === 'compaction') {
          return {
            async compactNow() {
              throw new Error('manual compaction could not produce a smaller summary')
            },
          }
        }
        return null
      },
    }
    const noopDirectRes = await rtBus.executeHostSessionCompaction(noopDirectRt, sidNoopDirect, 'h12-noop-direct')
    assert.equal(noopDirectRes.ok, true, 'H12 compactNow "could not produce a smaller summary" returns ok=true')
    assert.equal(noopDirectRes.noop, true, 'H12 compactNow skip returns noop=true')
    assert.equal(noopDirectRes.via, 'compaction.compactNow')

    const sidColdNoop = 'sess-h12-cold-noop'
    stateMod.activateChiefSession(sidColdNoop, 'test-cold-noop')
    stateMod.updateChiefConfig({
      session: sidColdNoop,
      permissionMode: 'strategist',
      tacticalModes: { coldResumeEnabled: true, coldCacheTtlMin: 60, coldResumeMinTokens: 60000 },
    })
    const coldActAt = Date.now() - 120 * 60_000
    stateMod.mutateChiefState((s) => {
      const ws = stateMod.ensureWorkspace(s, sidColdNoop)
      ws.runtimeGuard.lastActivityAt = coldActAt
      ws.runtimeGuard.lastColdCompactAt = 0
      ws.runtimeGuard.lastCompactedAt = 0
    })
    const coldNoopRun = await coldMod.executeColdResumeCompact(
      {
        ...deps,
        runtime: { get: () => null },
        measureSessionTokens: async () => ({
          source: 'projection',
          contextWindow: 128000,
          systemTokens: 10000,
          toolsTokens: 2000,
          overheadTokens: 12000,
          messageTokens: 56000,
          totalTokens: 68000,
          seq: 18,
        }),
        executeHarvestAndCompact: async () => {
          stateMod.mutateChiefState((s) => {
            const ws = stateMod.ensureWorkspace(s, sidColdNoop)
            ws.runtimeGuard.lastCompactedAt = Date.now()
          })
          return { ok: true, noop: true, harvestId: 'arch-h12-noop', ratioPct: 53, retiredSubagentCount: 0, retiredSubagentNames: [], compactRes: noopSlashRes }
        },
      },
      { sessionId: sidColdNoop, force: false },
    )
    assert.equal(coldNoopRun.ok, true, 'H12 cold-resume noop completes cleanly without red error')
    assert.equal(coldNoopRun.noop, true)
    const wsColdNoopAfter = stateMod.loadChiefState().workspaces[sidColdNoop]
    assert.ok(wsColdNoopAfter.runtimeGuard.lastColdCompactAt > 0, 'H12 cold-resume noop persists lastColdCompactAt cooldown')
    const reEvalAfterNoop = coldMod.evaluateColdResumeStateSync(
      { ...deps, runtime: { get: () => null } },
      {
        sessionId: sidColdNoop,
        usage: {
          source: 'projection',
          contextWindow: 128000,
          systemTokens: 10000,
          toolsTokens: 2000,
          overheadTokens: 12000,
          messageTokens: 56000,
          totalTokens: 68000,
          seq: 18,
        },
      },
    )
    assert.equal(reEvalAfterNoop.eligible, false, 'H12 cold-resume stays ineligible after noop cooldown instead of looping reminders')
    }

    console.log('[H12 PASS] Waiting-vs-Blocked flow separation, liveToolActivity heartbeat & L0 quiet elevation verified')

    // H13: Menu trigger propagation guards, deferred outside-click listeners & cold-compact summary receipt propagation
    const clientMenuFiles = ['tabs/tasks-flow.js', 'tabs/plan.js', 'tabs/chief.js', 'tabs/tasks.js', 'tabs/boundaries.js', 'tabs/chief-composer.js', 'v3/docs-view.js', 'v3/shell.js']
    for (const rel of clientMenuFiles) {
      const txt = readClient(rel)
      const syncClickCloses = [...txt.matchAll(/^\s*document\.addEventListener\(['"]click['"],\s*close\)/gm)]
      assert.equal(syncClickCloses.length, 0, `H13 ${rel} must defer document.addEventListener('click', close) via setTimeout(..., 0)`)
    }
    const flowSrc = readClient('tabs/tasks-flow.js')
    const flowFnIdx = flowSrc.indexOf('function flowOpenStageMenu(')
    assert.ok(flowFnIdx >= 0 && flowSrc.slice(flowFnIdx, flowFnIdx + 320).includes('stopPropagation'), 'H13 flowOpenStageMenu must call e.stopPropagation()')
    for (const rel of ['tabs/plan.js', 'tabs/chief.js', 'tabs/boundaries.js']) {
      const txt = readClient(rel)
      const lines = txt.split(/\r?\n/)
      lines.forEach((ln, idx) => {
        if (ln.includes('dnb-more-wrap')) {
          const slice = lines.slice(idx, idx + 10).join('\n')
          assert.ok(slice.includes('stopPropagation'), `H13 ${rel}:${idx + 1} dnb-more-wrap menu trigger must stopPropagation`)
        }
      })
    }
    const commonSrc = readClient('components/common.js')
    assert.ok(commonSrc.includes('FixedContextMenu') && commonSrc.includes('onClick: e => e.stopPropagation()'), 'H13 FixedContextMenu stops propagation')
    assert.ok(readClient('tabs/plan.js').includes('FixedContextMenu'), 'H13 plan.js uses containing-block-safe FixedContextMenu')
    assert.ok(readClient('tabs/tasks.js').includes('FixedContextMenu'), 'H13 tasks.js uses containing-block-safe FixedContextMenu')
    assert.ok(readClient('v3/styles/pages-core.js').includes('.dnb-bento-hero:has(.dnb-more-menu)'), 'H13 prism cards allow overflowing .dnb-more-menu')
    const planSrcH13 = readClient('tabs/plan.js')
    for (const marker of ['data-cui-step-menu-subagent', 'data-cui-step-menu-toggle', 'data-cui-step-menu-delete', 'data-cui-step-subagent-submit', "action: 'task.dispatch'"]) {
      assert.ok(planSrcH13.includes(marker), `H13 plan.js missing concise 3-action step menu or subagent dispatch marker: ${marker}`)
    }
    assert.equal(planSrcH13.includes('data-cui-step-menu-ask'), false, 'H13 plan.js removed duplicate Ask item from step menu')
    assert.equal(planSrcH13.includes('这条是什么意思 / 为什么有这步'), false, 'H13 plan.js removed redundant explain menu item')
    assert.equal(planSrcH13.includes('让 AI 检查并标完成'), false, 'H13 plan.js removed redundant verify-complete menu item')
    assert.equal(flowSrc.includes('flowRenderInlineSubtaskAdder'), false, 'H13 tasks-flow.js removed obsolete inline subtask adder')
    assert.equal(flowSrc.includes('flowSubmitStageSubtask'), false, 'H13 tasks-flow.js removed obsolete subtask submit helper')
    const panelSrcH13 = readClient('components/Panel.js')
    const panelInnerSlice = panelSrcH13.slice(0, panelSrcH13.indexOf('export function MainPanel('))
    assert.ok(panelInnerSlice.includes("view.mainPageMode === 'missions'") && panelInnerSlice.includes('CuiMissionCommandRoom'), 'H13 PanelInner mounts CuiMissionCommandRoom for both MainPanel and ConversationChiefView')
    assert.equal(planSrcH13.includes('换新窗口接着做'), false, 'H13 plan.js removed redundant legacy handoff UI card')
    const missionRoomSrcH13 = readClient('v3/mission-room.js')
    for (const marker of ['在新对话中继续', "bi('任务线', 'Task Lines')", '已归档只读']) {
      assert.ok(shellSrc.includes(marker) || missionRoomSrcH13.includes(marker), `H13 missing clean plain naming marker: ${marker}`)
    }
    for (const oldTerm of ['续跑新对话', '换新对话续跑', '任务线续跑', '自动续跑', '任务线总览', '线程', '进站换胎', '换新脑子', '总司令室', '单活电池锁', '主力脑子']) {
      assert.equal(shellSrc.includes(oldTerm), false, `H13 shell.js removed melodramatic term: ${oldTerm}`)
      assert.equal(missionRoomSrcH13.includes(oldTerm), false, `H13 mission-room.js removed melodramatic term: ${oldTerm}`)
    }
    assert.ok(readClient('tabs/chief.js').includes('data-cui-receipt-archive-jump'), 'H13 chief.js receipt renders clickable archive jump pill')
    const diyWorkshopSrcH13 = readClient('v3/diy-workshop.js')
    for (const marker of ['CuiDiyWorkshopHub', 'CUI_DIY_COLOR_PRESETS', 'CUI_DIY_CONTRACTS', 'data-cui-diy-workshop', 'data-cui-diy-palette-grid', 'data-cui-diy-community-card', 'cui-diy-mini-preview', 'data-cui-diy-installer', 'remote.pluginManager', 'pluginNavigation']) {
      assert.ok(diyWorkshopSrcH13.includes(marker), `H13 diy-workshop.js exposes ${marker}`)
    }
    assert.ok(shellSrc.includes('CuiDiyWorkshopHub') && shellSrc.includes('DIY 工坊') && !shellSrc.includes('外观与 DIY 主题工坊') && shellSrc.includes('cui-pop-item-main') && shellSrc.includes('data-cui-wake-lock'), 'H13 shell.js upgrades extensions rail entry, popover icon alignment & managed wake-lock')
    assert.ok(readClient('tabs/plan.js').includes('data-cui-subagent-presets'), 'H13 plan.js provides reusable subagent role presets')
    assert.equal(shellSrc.includes('📋 任务线'), false, 'H13 shell.js replaced raw clipboard emoji in popover with unified SVG Icon')

    const commonMod = await import(modUrl('src/client/components/common.js'))
    const panelMenuPos = commonMod.computeContainingBlockMenuPos({
      x: 1860,
      y: 880,
      menuW: 214,
      menuH: 250,
      originX: 1480,
      originY: 40,
      bounds: { left: 1480, right: 1920, top: 40, bottom: 1040 },
      vw: 1920,
      vh: 1080,
    })
    assert.equal(panelMenuPos.left, 218, 'H13 FixedContextMenu converts viewport X into backdrop-filter containing-block coordinates (never 1694px offscreen)')
    assert.equal(panelMenuPos.top, 602 - 40, 'H13 FixedContextMenu flips menu cleanly upward above bottom trigger button inside panel')

    // Verify executeHostSessionCompaction & executeColdResumeCompact surface compaction/summary text + counts
    const sidSum = 'sess-h13-cold-summary-' + Date.now().toString(36)
    const sumAg = {
      id: sidSum,
      status: 'idle',
      session: {
        ownEvents: () => [
          { seq: 1, type: 'user/message', data: { content: [{ type: 'text', text: 'check compact summary visibility' }] } },
          {
            seq: 2,
            type: 'compaction/summary',
            data: {
              summary: [{ type: 'text', text: '## 阶段关键成果\n- 已修复冷压摘要与菜单冒泡问题' }],
              shadowedSeqs: [1, 2, 3, 4],
              shadowedTokenCount: 128000,
            },
          },
          { seq: 3, type: 'compaction/end', data: {} },
        ],
      },
    }
    const sumCmdRt = {
      get(name) {
        if (name === 'agents') return { get: (id) => (id === sidSum ? sumAg : null) }
        if (name === 'commands') {
          return {
            find: () => ({ name: 'compact' }),
            execute: async () => ({ commandId: 'cmd-h13', result: { kind: 'success', text: 'Compacted 4 history items.', sourceEventSeq: 2 } }),
          }
        }
        return null
      },
    }
    const sumCmdRes = await rtBus.executeHostSessionCompaction(sumCmdRt, sidSum, 'cmd-h13')
    assert.equal(sumCmdRes.ok, true)
    assert.equal(sumCmdRes.summaryText, '## 阶段关键成果\n- 已修复冷压摘要与菜单冒泡问题', 'H13 executeHostSessionCompaction extracts summaryText')
    assert.equal(sumCmdRes.shadowedItemCount, 4, 'H13 extracts shadowedItemCount')
    assert.equal(sumCmdRes.shadowedTokenCount, 128000, 'H13 extracts shadowedTokenCount')

    const formattedReceipt = compModH1.formatCompactionReceiptText('- 【🧊 隔夜冷压】完成（#arch-test-1）。', {
      compactionSummary: sumCmdRes.summaryText,
      harvestId: 'arch-test-1',
      shadowedItemCount: sumCmdRes.shadowedItemCount,
      shadowedTokenCount: sumCmdRes.shadowedTokenCount,
    })
    assert.ok(formattedReceipt.includes('### 本次压缩摘要') && formattedReceipt.includes('已修复冷压摘要与菜单冒泡问题'), 'H13 receipt embeds compaction summary')
    assert.ok(formattedReceipt.includes('已压缩 4 条历史（约 128K）'), 'H13 receipt embeds compressed stats')
    console.log('[H13 PASS] UI menu propagation guards & cold-compact summary extraction/receipt verified')

    console.log('V260_HYGIENE_GATE OK (H1-H13=13/13)')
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
