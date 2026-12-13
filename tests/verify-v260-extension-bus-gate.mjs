#!/usr/bin/env node
/**
 * verify-v260-extension-bus-gate.mjs — DSH Chief v2.6.0 Phase 2 Extension Bus Gate (E1-E8)
 */
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { EventEmitter } from 'node:events'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG = path.resolve(__dirname, '..')
const modUrl = (rel) => pathToFileURL(path.join(PKG, rel)).href

const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-chief-v260-ext-'))
const prevEnv = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE, DSH_HOME: process.env.DSH_HOME }
process.env.HOME = tmpHome
process.env.USERPROFILE = tmpHome
process.env.DSH_HOME = path.join(tmpHome, '.dsh')
fs.mkdirSync(path.join(process.env.DSH_HOME, 'chief'), { recursive: true })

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
  const schemaMod = await import(modUrl('src/server/core/state-schema.js'))
  const stateMod = await import(modUrl('src/server/core/chief-state.js'))
  const busMod = await import(modUrl('src/server/extensions/extension-bus.js'))
  const acMod = await import(modUrl('src/server/board/auto-continue.js'))
  const boardStoreMod = await import(modUrl('src/server/board/board-store.js'))
  const boardSchemaMod = await import(modUrl('src/server/board/board-schema.js'))
  const routesMod = await import(modUrl('src/server/core/api-routes.js'))
  const itemMod = await import(modUrl('src/client/v3/item-renderers.js'))

  const sidOn = 'sess-v260-ext-on'
  const sidOff = 'sess-v260-ext-off'
  stateMod.activateChiefSession(sidOn, 'test-ext')

  const hostState = {
    digestSeenByAgent: new Map(),
    lastModelTurnAt: new Map(),
    coldCompactInFlight: new Set(),
    lastExtContextReport: null,
    extensionBus: null,
    activeRuntime: null,
    autoSteeredTurns: new Map(),
    activeBubbleRuns: new Map(),
    detectedHarnessProviders: new Map(),
  }

  let llmMockReply = '早安，工程进度稳稳推进中！'
  const bFile = path.join(tmpHome, 'board-on.json')
  const deps = {
    hostState,
    resolveRootSessionId: (s) => s,
    loadChiefState: stateMod.loadChiefState,
    boardFile: () => bFile,
    boardFileFor: () => bFile,
    callLlmOverride: async () => ({
      ok: true,
      text: llmMockReply,
      usage: { inputTokens: 40, outputTokens: 20, totalTokens: 60 },
      modelRef: 'mock/test',
    }),
  }
  Object.assign(deps, boardStoreMod.createBoardStore(deps))
  deps.boardFile = () => bFile
  deps.boardFileFor = () => bFile
  deps.saveBoard(boardSchemaMod.emptyBoard(), bFile)

  const bus = busMod.createChiefExtensionBus(deps, null)
  hostState.extensionBus = bus

  try {
    // E1: Satellite registry + kill switch
    assert.equal(bus.apiVersion, 'dsh-chief.extension/v1')
    const regRes = bus.registerSatellite({
      id: 'chief-pet',
      name: 'Desktop Pet',
      version: '0.1.0',
      description: 'Test satellite',
      capabilities: ['events', 'persona'],
    })
    assert.equal(regRes.ok, true, 'E1 registerSatellite must succeed')
    assert.equal(bus.listSatellites().length, 1)

    bus.setSatelliteEnabled('chief-pet', false)
    assert.equal(bus.listSatellites()[0].enabled, false, 'E1 per-satellite disable must reflect in list')
    bus.setSatelliteEnabled('chief-pet', true)
    assert.equal(bus.listSatellites()[0].effectiveActive, true)

    bus.setAllDisconnected(true)
    assert.equal(bus.getStatusSummary(sidOn).allDisconnected, true)
    bus.setAllDisconnected(false)
    console.log('[E1 PASS] Satellite registry, per-satellite toggle & master kill switch verified')

    // E2: Pipe A whitelist, 0-byte isolation, SHA-1 dedupe, 600ms timeout circuit, token budget
    const rej = bus.registerContextProvider({ id: 'bad-mood', satelliteId: 'chief-pet', category: 'entertainment', collect: () => 'vibe' })
    assert.equal(rej.ok, false)
    assert.equal(rej.code, 'PIPE_A_CATEGORY_REJECTED', 'E2 Pipe A must reject non-engineering categories')

    let ctxPayload = 'git_branch=feat/v260 dirty_files=1'
    bus.registerContextProvider({
      id: 'git-status',
      satelliteId: 'chief-pet',
      category: 'engineering',
      priority: 80,
      collect: () => ctxPayload,
    })

    const isoOut = await bus.collectPipeAContext({ sessionId: sidOff, agentId: sidOff })
    assert.equal(isoOut, null, 'E2 unenabled session MUST preserve strict 0-byte Pipe A isolation')

    const first = await bus.collectPipeAContext({ sessionId: sidOn, agentId: sidOn })
    assert.ok(first && first.text.includes('git_branch=feat/v260'), 'E2 Pipe A injects engineering context for active session')
    assert.equal(first.sourceKind, 'dsh-chief-ext-context')

    const dup = await bus.collectPipeAContext({ sessionId: sidOn, agentId: sidOn })
    assert.equal(dup, null, 'E2 SHA-1 dedupe suppresses unchanged Pipe A output')

    let slowCalls = 0
    bus.registerContextProvider({
      id: 'slow-prov',
      satelliteId: 'chief-pet',
      category: 'telemetry',
      collect: () => new Promise((resolve) => { slowCalls += 1; setTimeout(() => resolve('late'), 900) }),
    })
    for (let i = 0; i < 4; i++) {
      await bus.collectPipeAContext({ sessionId: sidOn, agentId: sidOn, force: true })
    }
    assert.equal(slowCalls, 3, 'E2 600ms timeout circuit breaker must trip after 3 timeouts and stop invoking slow provider')

    ctxPayload = 'E'.repeat(18000)
    const capped = await bus.collectPipeAContext({ sessionId: sidOn, agentId: sidOn, force: true })
    assert.ok(capped && capped.truncated === true && capped.totalTokens <= 1500, `E2 Pipe A must cap to 1500 tokens default, got ${capped && capped.totalTokens}`)
    console.log('[E2 PASS] Pipe A engineering whitelist, 0-byte isolation, SHA-1 dedupe, 600ms circuit & token cap verified')

    // E3: auto-continue echo ignore
    const ac = acMod.createAutoContinueEngine({ isSessionActive: () => true })
    const acRes = ac.onSessionEvent({ id: sidOn }, {
      type: 'user/message',
      data: { source: { kind: 'dsh-chief-ext-context' }, message: { role: 'user', content: 'ext' } },
    })
    assert.equal(acRes.action, 'ignored-echo', 'E3 auto-continue must ignore dsh-chief-ext-context echo')
    console.log('[E3 PASS] auto-continue dsh-chief-ext-context echo ignore verified')

    // E4: Pipe B chiefPersona secret rejection, vibe/low memory, quota, managed degrade, 0 @lead pollution
    const secMem = await bus.chiefPersona.remember({ satelliteId: 'chief-pet', sessionId: sidOn, text: 'apiKey sk-proj-secret1234567890abcdef' })
    assert.equal(secMem.blocked, true)
    assert.equal(secMem.code, 'SECRET_REJECTED', 'E4 Pipe B remember must reject secrets')

    const okMem = await bus.chiefPersona.remember({ satelliteId: 'chief-pet', sessionId: sidOn, text: '喜欢深夜喝热乌龙并配简洁进度汇报' })
    assert.equal(okMem.ok, true, 'E4 Pipe B remember stores valid vibe memory')
    assert.equal(okMem.item.category, 'vibe')
    assert.equal(okMem.item.source, 'satellite:chief-pet')
    assert.equal(okMem.item.weight, 'low')
    assert.equal(itemMod.cuiMemBucket('vibe'), 'bond', 'E4 frontend cuiMemBucket maps vibe -> bond')

    const retOut = await bus.chiefPersona.retract({ satelliteId: 'chief-pet', sessionId: sidOn, ids: [okMem.item.id] })
    assert.equal(retOut.ok, true, 'E4 Pipe B retract removes satellite memory cleanly')

    const manRes = stateMod.updateChiefConfig({ session: sidOn, permissionMode: 'chief', runMode: 'managed', confirmedChiefRisk: true, confirmedAutoPilot: true })
    assert.equal(manRes.ok, true, 'E4 managed config update must succeed: ' + JSON.stringify(manRes))
    const managedSay = await bus.chiefPersona.say({ satelliteId: 'chief-pet', sessionId: sidOn, prompt: '问候', fallbackText: '静默托管中' })
    assert.equal(managedSay.degraded, true, 'E4 managedSay: ' + JSON.stringify(managedSay))
    assert.equal(managedSay.usedLlm, false, 'E4 managed mode must degrade Pipe B speech')

    stateMod.updateChiefConfig({ session: sidOn, permissionMode: 'strategist', runMode: 'patrol', extensions: { entertainmentDailyMaxCalls: 2 } })
    const s1 = await bus.chiefPersona.say({ satelliteId: 'chief-pet', sessionId: sidOn, prompt: '你好' })
    const s2 = await bus.chiefPersona.say({ satelliteId: 'chief-pet', sessionId: sidOn, prompt: '继续加油' })
    const s3 = await bus.chiefPersona.say({ satelliteId: 'chief-pet', sessionId: sidOn, prompt: '第三次' })
    assert.equal(s1.usedLlm, true, 'E4 s1 failed: ' + JSON.stringify(s1))
    assert.equal(s2.usedLlm, true, 'E4 s2 failed: ' + JSON.stringify(s2))
    assert.equal(s3.degraded, true)
    assert.equal(s3.reason, 'daily-entertainment-calls-exceeded', 'E4 entertainmentLedger must enforce daily cap')
    assert.equal((deps.loadBoard(bFile).logs || []).length, 0, 'E4 Pipe B must never pollute @lead board')
    console.log('[E4 PASS] Pipe B secret guard, vibe/low tagging, managed degrade & entertainment quota verified')

    // E5: chiefEvents 15 events (13 base + 2 mission lifecycle events), redaction, lifecycle bridge & presenceMode
    assert.equal(busMod.CHIEF_EVENT_TYPES.length, 15, 'E5 must define exact 15 chief event types')
    const captured = []
    const unsub = bus.chiefEvents.subscribe('*', (payload, ev) => captured.push(ev), { satelliteId: 'chief-pet' })
    bus.emit('chief:guard-blocked', {
      sessionId: sidOn,
      apiKey: 'sk-live-secret1234567890abcdef',
      token: 'ghp_1234567890abcdefghijklmnopqr',
      totalTokens: 1234,
    })
    assert.equal(captured.length, 1)
    assert.ok(String(captured[0].payload.apiKey).startsWith('[REDACTED') && !String(captured[0].payload.apiKey).includes('sk-'), 'E5 apiKey redacted')
    assert.ok(String(captured[0].payload.token).startsWith('[REDACTED') && !String(captured[0].payload.token).includes('ghp_'), 'E5 token redacted')
    assert.equal(captured[0].payload.totalTokens, 1234, 'E5 numeric telemetry keys survive redaction')

    schemaMod.emitChiefLifecycleEvent('chief:approval-pending', { sessionId: sidOn, approvalId: 'apr-e5' })
    assert.ok(captured.some(e => e.type === 'chief:approval-pending' && e.payload.approvalId === 'apr-e5'), 'E5 lifecycle sink forwards to chiefEvents')
    unsub()

    assert.equal(bus.derivePresenceMode(sidOn), 'working')
    stateMod.updateChiefConfig({ session: sidOn, extensions: { presenceDnd: true } })
    assert.equal(bus.derivePresenceMode(sidOn), 'dnd', 'E5 presenceDnd overrides presenceMode to dnd')
    stateMod.updateChiefConfig({ session: sidOn, extensions: { presenceDnd: false }, runMode: 'off' })
    assert.equal(bus.derivePresenceMode(sidOn), 'casual')
    console.log('[E5 PASS] 13 chiefEvents, secret redaction, lifecycle sink & presenceMode verified')

    // E6: Extension HTTP routes & fail-closed guard
    const routes = new Map()
    const apiFactory = routesMod.createApiRoutes({
      hostState,
      archiveTarget: () => ({ cwd: tmpHome, vaultScope: 'session' }),
      boardFile: () => bFile,
      boardFileFor: () => bFile,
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
      resolveRootSessionId: (s) => s,
      saveBoard: deps.saveBoard,
      withBoardLock: deps.withBoardLock,
      sessionBoardFile: () => bFile,
      boardTool: () => {},
    })
    let rejCode = 0
    const routeList = apiFactory.routeTable({ get: (k) => k === 'connection' ? { requestRejection: () => rejCode } : null })
    for (const r of routeList) routes.set(r.path, r.handler)
    assert.equal(routeList.length, 38, 'E6 api-routes must register 38 routes')

    const callHttp = (routePath, { method = 'POST', body = {} } = {}) => new Promise((resolve) => {
      const handler = routes.get(routePath)
      assert.ok(handler, `Missing route ${routePath}`)
      const req = new EventEmitter()
      req.method = method
      req.url = routePath
      req.headers = { host: '127.0.0.1:3000', origin: 'http://127.0.0.1:3000', 'content-type': 'application/json' }
      let text = ''
      const res = {
        statusCode: 200,
        setHeader() {},
        writeHead(c) { this.statusCode = c },
        end(d) { text += String(d || ''); resolve({ statusCode: this.statusCode, json: text ? JSON.parse(text) : {} }) },
      }
      void handler(req, res)
      if (method === 'POST') req.emit('data', Buffer.from(JSON.stringify(body)))
      req.emit('end')
    })

    rejCode = 403
    const blocked = await callHttp('/api/dsh-chief/extensions/status')
    assert.equal(blocked.statusCode, 403, 'E6 guard fail-closed returns 403')
    rejCode = 0
    const badMethod = await callHttp('/api/dsh-chief/extensions/control', { method: 'GET' })
    assert.equal(badMethod.statusCode, 405, 'E6 GET returns 405')

    const ctrl1 = await callHttp('/api/dsh-chief/extensions/control', { body: { action: 'disconnect_all', session: sidOn } })
    assert.equal(ctrl1.json.ok, true)
    assert.equal(ctrl1.json.allDisconnected, true)
    const ctrl2 = await callHttp('/api/dsh-chief/extensions/control', { body: { action: 'reconnect_all', session: sidOn } })
    assert.equal(ctrl2.json.allDisconnected, false)
    const stOut = await callHttp('/api/dsh-chief/extensions/status', { body: { session: sidOn, includeSummary: true } })
    assert.equal(stOut.json.ok, true)
    assert.ok(stOut.json.threeDomain && stOut.json.threeDomain.footprint, 'E6 status returns threeDomain summary when requested')
    console.log('[E6 PASS] Extension HTTP routes & fail-closed guards verified')

    // E7: <= 40 KB source budget + client bundle markers + entry <= 260 lines + zero banned words
    const files3 = [
      path.join(PKG, 'src/server/extensions/extension-bus.js'),
      path.join(PKG, 'src/server/core/api-handlers-v260.js'),
      path.join(PKG, 'src/client/v3/extension-slots.js'),
    ]
    const totalBytes = files3.reduce((s, f) => s + fs.statSync(f).size, 0)
    assert.ok(totalBytes <= 40960, `E7 Core extension bus delta ${totalBytes} exceeds 40960B budget!`)

    const entryLines = fs.readFileSync(path.join(PKG, 'src/client/entry.js'), 'utf8').split(/\r?\n/).length
    assert.ok(entryLines <= 260, `E7 entry.js ${entryLines} lines exceeds 260 limit`)

    const clientJs = fs.readFileSync(path.join(PKG, 'client.js'), 'utf8')
    for (const marker of ['CHIEF_SIDEBAR_CHILD_SLOTS', 'CuiSatellitesCard', 'dshChiefUi', 'chief.settings.extensions']) {
      assert.ok(clientJs.includes(marker), `E7 client.js missing marker ${marker}`)
    }
    const banned = '\u505a\u68a6'
    for (const f of files3) assert.equal(fs.readFileSync(f, 'utf8').includes(banned), false, `E7 banned word in ${f}`)
    console.log(`[E7 PASS] Core delta ${totalBytes}B <= 40960B, entry.js=${entryLines} lines, client markers verified`)

    // E8: 10 Safety Kernel MD5 lock verification
    for (const [rel, expectedMd5] of Object.entries(SAFETY_MD5)) {
      const md5 = crypto.createHash('md5').update(fs.readFileSync(path.join(PKG, rel))).digest('hex')
      assert.equal(md5, expectedMd5, `E8 safety kernel MD5 changed for ${rel}`)
    }
    console.log('[E8 PASS] All 10 Safety Kernel MD5 checksums remain strictly locked')
    console.log(`V260_EXTENSION_BUS_GATE OK (E1-E8=8/8, deltaBytes=${totalBytes})`)
  } finally {
    try { bus.dispose() } catch {}
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v
    }
    fs.rmSync(tmpHome, { recursive: true, force: true })
  }
}

run().catch((err) => {
  console.error('V260_EXTENSION_BUS_GATE FAILED:', err)
  process.exit(1)
})
