#!/usr/bin/env node
/**
 * verify-v214-audit-hardening-gate.mjs
 *
 * Self-contained regression gate covering DSH Chief v2.1.0 external audit fixes (Batch 1 + Batch 2):
 *   - P0-6: SSRF metadata block, env whitelist, cross-origin key isolation, path guard, probe cred isolation
 *   - P0-7: Fail-Closed guard() (403), requirePost (405), bubble_emergency_stop single-arg call
 *   - P0-8 (+ peripheral P0-1/P0-2): active session pre-execute blocks relative/symlink .env & private keys + fail-closed catch, unactivated C6 bypass preserved
 *   - P0-9 + P2-3: suggestion replay guard, approval expiry/hash/downgrade block, model_effort byUser: true, elevation expiry & cap
 *   - P0-10: session config mutations never clobber global config
 *   - P1-1 / P1-2 / P1-4 / P1-5 / P1-6 / P1-8 / P1-10 / P1-11 / P1-12 / P2-1 / P2-4 / P2-5
 */

import assert from 'node:assert/strict'
import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG = path.resolve(__dirname, '..')

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-v214-gate-'))
const dshHome = path.join(tmpRoot, 'dsh-home')
const chiefDataDir = path.join(tmpRoot, 'chief-data')
const wsDir = path.join(tmpRoot, 'workspace')
fs.mkdirSync(dshHome, { recursive: true })
fs.mkdirSync(chiefDataDir, { recursive: true })
fs.mkdirSync(wsDir, { recursive: true })

process.env.DSH_HOME = dshHome
process.env.DSH_CHIEF_DATA_DIR = chiefDataDir
process.env.DSH_CHIEF_WALLS_FILE = path.join(tmpRoot, 'walls.json')

function modUrl(rel) {
  return pathToFileURL(path.join(PKG, rel)).href
}

let mockServer = null
const capturedTtsAuthHeaders = []

try {
  // Spin up local mock server for TTS cross-origin / pager dedupe tests
  mockServer = http.createServer(async (req, res) => {
    const chunks = []
    for await (const c of req) chunks.push(c)
    if (req.url && req.url.startsWith('/tts')) {
      capturedTtsAuthHeaders.push(req.headers.authorization || '')
      res.setHeader('content-type', 'audio/wav')
      res.end(Buffer.from('RIFF\x24\x00\x00\x00WAVEfmt '))
      return
    }
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ ok: true }))
  })
  await new Promise(resolve => mockServer.listen(0, '127.0.0.1', resolve))
  const mockPort = mockServer.address().port
  const mockBaseUrl = `http://127.0.0.1:${mockPort}`

  const schemaStateMod = await import(modUrl('src/server/core/state-schema.js'))
  const chiefStateMod = await import(modUrl('src/server/core/chief-state.js'))
  const boardSchemaMod = await import(modUrl('src/server/board/board-schema.js'))
  const boardStoreMod = await import(modUrl('src/server/board/board-store.js'))
  const boardActionsMod = await import(modUrl('src/server/board/board-actions.js'))
  const subagentMod = await import(modUrl('src/server/board/subagent-runtime.js'))
  const modelToolsMod = await import(modUrl('src/server/core/model-tools.js'))
  const routesMod = await import(modUrl('src/server/core/api-routes.js'))
  const hooksMod = await import(modUrl('src/server/core/runtime-hooks.js'))
  const approvalsMod = await import(modUrl('src/server/core/chief-approvals.js'))
  const compactionMod = await import(modUrl('src/server/core/chief-compaction.js'))
  const modelsMod = await import(modUrl('src/server/core/chief-models.js'))
  const cmdHelpersMod = await import(modUrl('src/server/core/command-helpers.js'))
  const extMemMod = await import(modUrl('src/server/memory/external-memory-connectors.js'))
  const ttsMod = await import(modUrl('src/server/extensions/chief-tts.js'))
  const pagerMod = await import(modUrl('src/server/extensions/remote-pager.js'))
  const voiceInboxMod = await import(modUrl('src/server/extensions/voice-inbox.js'))
  const idleGuardMod = await import(modUrl('src/server/board/idle-guard.js'))
  const autoContMod = await import(modUrl('src/server/board/auto-continue.js'))
  const archivesMod = await import(modUrl('src/server/memory/archives.js'))

  // =========================================================================
  // 1. P0-6: SSRF metadata block, env whitelist, TTS cross-origin key, vault path & probe isolation
  // =========================================================================
  assert.equal(schemaStateMod.normalizeHttpEndpointUrl('http://169.254.169.254/latest/meta-data'), '', 'P0-6: AWS metadata IP must be blocked')
  assert.equal(schemaStateMod.normalizeHttpEndpointUrl('http://metadata.google.internal/computeMetadata/v1/'), '', 'P0-6: GCP metadata host must be blocked')
  assert.equal(schemaStateMod.normalizeHttpEndpointUrl('http://100.100.100.200/latest/'), '', 'P0-6: Alibaba metadata IP must be blocked')
  assert.equal(schemaStateMod.normalizeHttpEndpointUrl('http://0.0.0.0:8080/x'), '', 'P0-6: 0.0.0.0 must be blocked')
  assert.ok(schemaStateMod.normalizeHttpEndpointUrl('https://api.example.com/v1/audio').startsWith('https://api.example.com'), 'P0-6: valid external HTTPS URL must pass')

  assert.equal(schemaStateMod.isAllowedCredentialEnvName('HOME'), false, 'P0-6: non-credential env var HOME must be blocked')
  assert.equal(schemaStateMod.isAllowedCredentialEnvName('PATH'), false, 'P0-6: non-credential env var PATH must be blocked')
  assert.equal(schemaStateMod.isAllowedCredentialEnvName('DEEPSEEK_API_KEY'), true, 'P0-6: DEEPSEEK_API_KEY must be allowed')
  assert.equal(schemaStateMod.isAllowedCredentialEnvName('MY_SERVICE_TOKEN'), true, 'P0-6: *_TOKEN must be allowed')
  assert.deepEqual(extMemMod.buildAuthHeaders({ authTokenEnv: 'PATH' }), {}, 'P0-6: buildAuthHeaders must refuse PATH env lookup')

  // Cross-origin TTS check: hostCtx apiKeyEnv must NOT leak to unrelated third-party endpoint
  process.env.DEEPSEEK_API_KEY = 'sk-secret-deepseek-test-token-12345'
  const ttsRuntime = {
    get: (name) => {
      if (name === 'settings') {
        return {
          describe: () => [{
            ns: 'llm-deepseek',
            value: { apiKeyEnv: 'DEEPSEEK_API_KEY', baseURL: 'https://api.deepseek.com' },
          }],
        }
      }
      return null
    },
  }
  capturedTtsAuthHeaders.length = 0
  await ttsMod.synthesizeChiefSpeech(
    ttsRuntime,
    { enabled: true, provider: 'deepseek', endpoint: `${mockBaseUrl}/tts`, apiKeyEnv: '' },
    { text: 'hello test' },
  )
  assert.equal(
    capturedTtsAuthHeaders.includes('Bearer sk-secret-deepseek-test-token-12345'),
    false,
    'P0-6: host DEEPSEEK_API_KEY must NOT be sent to third-party custom TTS endpoint',
  )

  const unsafeImport = await extMemMod.importMemoriesFromSource(
    { kind: 'markdown_folder', vaultPath: path.join(os.homedir(), '.ssh') },
    path.join(tmpRoot, 'mem-out'),
  )
  assert.equal(unsafeImport.ok, false, 'P0-6: importMemoriesFromSource must reject ~/.ssh')

  // =========================================================================
  // 2. Setup wired routes & hooks for P0-6 probe, P0-7, P0-8, P1-9
  // =========================================================================
  const sidActive = 'sess-v214-active'
  const sidPlain = 'sess-v214-plain'
  const agentMap = new Map([
    [sidActive, { id: sidActive, cwd: wsDir, status: 'idle', session: { id: sidActive, cwd: wsDir, ownEvents: () => [] } }],
    [sidPlain, { id: sidPlain, cwd: wsDir, status: 'idle', session: { id: sidPlain, cwd: wsDir, ownEvents: () => [] } }],
  ])

  const bus = {
    deps: null,
    hostState: {
      activeRuntime: null,
      activeLlm: null,
      activeSubprocess: null,
      activeAutoContinue: null,
      autoSteeredTurns: new Map(),
      subagentRootMap: new Map(),
      subagentTreeCache: new Map(),
      detectedHarnessProviders: new Map(),
      activeBubbleRuns: new Map(),
      handoffSeq: 0,
    },
  }
  Object.assign(bus, boardStoreMod.createBoardStore(bus))
  Object.assign(bus, subagentMod.createSubagentRuntime(bus))
  Object.assign(bus, boardActionsMod.createBoardActions(bus))
  Object.assign(bus, modelToolsMod.createModelTools(bus))
  Object.assign(bus, routesMod.createApiRoutes(bus))
  Object.assign(bus, hooksMod.createRuntimeHooks(bus))
  if (typeof bus.resolveRootSessionId !== 'function') bus.resolveRootSessionId = sid => String(sid || '').trim() || 'global'
  if (typeof bus.getSessionCwd !== 'function') bus.getSessionCwd = () => wsDir
  if (typeof bus.resolveAgentIdentity !== 'function') bus.resolveAgentIdentity = () => ({ self: 'lead' })
  if (typeof bus.refreshSubagentTree !== 'function') bus.refreshSubagentTree = async () => []
  if (typeof bus.sessionName !== 'function') bus.sessionName = (_r, id) => String(id || '')
  if (typeof bus.makeChiefDeps !== 'function') {
    bus.makeChiefDeps = () => ({
      resolveRootSessionId: bus.resolveRootSessionId,
      boardForSession: bus.boardForSession,
      boardFileFor: bus.boardFileFor,
      refreshSubagentTree: bus.refreshSubagentTree,
      sessionName: bus.sessionName,
      getSessionCwd: bus.getSessionCwd,
      archiveTarget: bus.archiveTarget,
      hostState: bus.hostState,
    })
  }

  const toolHooks = {}
  const sysCtx = {
    inject: (_names, cb) => cb({
      systemPrompt: { section: () => () => {} },
      webServer: { register: () => () => {}, route: () => () => {} },
      tools: { register: () => () => {} },
      agents: { get: id => agentMap.get(id) || null, list: () => [...agentMap.values()] },
      sessions: { get: id => ({ id, blank: false, seq: 3 }) },
      get: (n) => {
        if (n === 'systemPrompt') return { section: () => () => {} }
        if (n === 'webServer') return { register: () => () => {}, route: () => () => {} }
        if (n === 'tools') return { register: () => () => {} }
        if (n === 'agents') return { get: id => agentMap.get(id) || null, list: () => [...agentMap.values()] }
        if (n === 'sessions') return { get: id => ({ id, blank: false, seq: 3 }) }
        return null
      },
      effect: fn => { if (typeof fn === 'function') fn() },
      on: (ev, fn) => {
        toolHooks[ev] = fn
        return () => {}
      },
    }),
    get: (n) => {
      if (n === 'connection') return { requestRejection: () => 0 }
      if (n === 'agents') return { get: id => agentMap.get(id) || null, list: () => [...agentMap.values()] }
      if (n === 'sessions') return { get: id => ({ id, blank: false, seq: 3 }) }
      if (n === 'workspaceRegistry') return { resolve: () => ({ id: 'ws-v214', cwd: wsDir }) }
      return null
    },
    on: () => () => {},
    effect: fn => { if (typeof fn === 'function') fn() },
    provide: () => {},
  }
  bus.hostState.activeRuntime = sysCtx
  bus.apply(sysCtx)
  const routeTable = bus.routeTable(sysCtx)
  const routeNoConn = bus.routeTable({ get: () => null })

  const callRoute = async (table, routePath, { method = 'POST', query = '', body = null } = {}) => {
    const entry = table.find(r => r.path === routePath || r.path.endsWith(routePath))
    assert.ok(entry, `route must exist: ${routePath}`)
    let statusCode = 200
    let bodyOut = ''
    const req = {
      method,
      url: entry.path + query,
      headers: {},
      on: (ev, fn) => {
        if (ev === 'data' && body !== null) fn(Buffer.from(JSON.stringify(body), 'utf8'))
        if (ev === 'end') fn()
      },
    }
    const res = {
      get statusCode() { return statusCode },
      set statusCode(v) { statusCode = v },
      setHeader: () => {},
      end: (txt = '') => { bodyOut = String(txt) },
    }
    await entry.handler(req, res)
    return { statusCode, json: bodyOut ? JSON.parse(bodyOut) : null }
  }

  // P0-7: Fail-Closed guard() 403 & requirePost 405 & bubble_emergency_stop
  const guardDenied = await callRoute(routeNoConn, '/snapshot', { method: 'GET' })
  assert.equal(guardDenied.statusCode, 403, 'P0-7: missing connection guard must fail closed with 403')

  const getOnPost = await callRoute(routeTable, '/chief/config', { method: 'GET', query: `?session=${sidActive}` })
  assert.equal(getOnPost.statusCode, 405, 'P0-7: POST-only mutating route must reject GET with 405')

  const actRes = chiefStateMod.updateChiefConfig({ sessionId: sidActive, sessionEnabled: true, byUser: true, _fromUiPanel: true })
  assert.equal(actRes.ok, true, 'P0-8 setup: sidActive must activate cleanly')
  chiefStateMod.mutateChiefState((s) => {
    const ws = chiefStateMod.ensureWorkspace(s, sidActive)
    ws.config = { ...(ws.config || {}), sessionEnabled: true, tacticalModes: { ...(ws.config?.tacticalModes || {}), intervention: true } }
  })
  assert.equal(
    chiefStateMod.resolveWorkspaceConfig(chiefStateMod.loadChiefState(), sidActive).tacticalModes.intervention,
    true,
    'P0-7 setup: intervention must be enabled before bubble_emergency_stop',
  )
  const stopRes = await callRoute(routeTable, '/chief/link', {
    method: 'POST',
    body: { op: 'bubble_emergency_stop', session: sidActive },
  })
  assert.equal(stopRes.statusCode, 200)
  assert.equal(stopRes.json.ok, true, 'P0-7: bubble_emergency_stop single-arg updateChiefConfig must succeed')
  assert.equal(
    chiefStateMod.resolveWorkspaceConfig(chiefStateMod.loadChiefState(), sidActive).tacticalModes.intervention,
    false,
    'P0-7: bubble_emergency_stop must turn off intervention',
  )

  // P0-6: probe cred isolation when probe URL host/path changes + SSRF metadata url reject
  await callRoute(routeTable, '/chief/config', {
    method: 'POST',
    body: {
      session: sidActive,
      externalMemory: {
        enabled: true,
        memorySlot: {
          kind: 'chief-http',
          endpoint: `${mockBaseUrl}/orig-slot`,
          authToken: 'secret-token-should-not-leak',
        },
      },
    },
  })
  const ssrfProbe = await callRoute(routeTable, '/chief/fact', {
    method: 'POST',
    body: {
      op: 'ext_mem.probe',
      session: sidActive,
      slot: 'memory',
      config: { enabled: true, memorySlot: { kind: 'chief-http', endpoint: 'http://169.254.169.254/latest/' } },
    },
  })
  assert.equal(ssrfProbe.statusCode, 400, 'P0-6: ext_mem.probe SSRF metadata URL must return 400')
  assert.equal(ssrfProbe.json.ok, false, 'P0-6: ext_mem.probe SSRF metadata URL must fail')

  capturedTtsAuthHeaders.length = 0
  await callRoute(routeTable, '/chief/fact', {
    method: 'POST',
    body: {
      op: 'ext_mem.probe',
      session: sidActive,
      slot: 'memory',
      config: { enabled: true, memorySlot: { kind: 'chief-http', endpoint: `${mockBaseUrl}/tts` } },
    },
  })
  assert.equal(
    capturedTtsAuthHeaders.includes('Bearer secret-token-should-not-leak'),
    false,
    'P0-6: ext_mem.probe with changed endpoint must not inherit saved authToken',
  )

  // P0-8 (+ P0-1/P0-2 peripheral): active session blocks relative .env & fails closed on hook error; unactivated C6 passes
  const preExec = toolHooks['tools/pre-execute']
  assert.equal(typeof preExec, 'function', 'tools/pre-execute hook must be registered')
  let plainNextCalled = false
  const plainVerdict = await preExec({ agent: agentMap.get(sidPlain), name: 'file_read', arguments: { path: '.env' } }, async () => { plainNextCalled = true; return { kind: 'allow' } })
  assert.equal(plainNextCalled, true, 'P0-8/C6: unactivated session must still bypass pre-execute')
  assert.equal(plainVerdict.kind, 'allow', 'P0-8/C6: unactivated session must return allow from next()')

  const relEnvVerdict = await preExec({ agent: agentMap.get(sidActive), name: 'file_read', arguments: { path: '.env' } }, async () => ({ kind: 'allow' }))
  assert.equal(relEnvVerdict.kind, 'deny', 'P0-1/P0-2/P0-8: active session must deny relative .env read via peripheral path guard')

  // Exception in pre-execute -> Fail-Closed deny
  const errVerdict = await preExec({ agent: agentMap.get(sidActive), get name() { throw new Error('boom') } }, async () => ({ kind: 'allow' }))
  assert.equal(errVerdict.kind, 'deny', 'P0-8: unexpected exception in pre-execute must fail closed')

  // =========================================================================
  // 3. P0-9 & P2-3: Suggestions replay, approvals expiry/hash/downgrade/effort, elevation expiry/cap
  // =========================================================================
  const sidPriv = 'sess-v214-priv'
  chiefStateMod.mutateChiefState((s) => {
    const ws = chiefStateMod.ensureWorkspace(s, sidPriv)
    ws.config = { ...(ws.config || {}), sessionEnabled: true, permissionMode: 'strategist' }
    ws.suggestions.push(
      {
        id: 'sug-replay-1',
        kind: 'advice',
        title: '测试建议',
        draftText: '继续测试',
        target: 'chief',
        status: 'pending',
        at: Date.now(),
      },
      {
        id: 'sug-effort-1',
        kind: 'model_effort',
        title: '建议调整思考强度',
        target: 'lead',
        effortSpec: { target: 'lead', effort: 'high', reason: 'P2-3 test' },
        status: 'pending',
        at: Date.now(),
      },
    )
  })
  let receivedByUserFlag = null
  const mockControlMainAgent = async (opts) => {
    receivedByUserFlag = opts.byUser
    return { ok: true }
  }
  const depsPriv = {
    resolveRootSessionId: x => x,
    boardForSession: bus.boardForSession,
    boardFileFor: bus.boardFileFor,
    refreshSubagentTree: async () => [],
    sessionName: (_r, id) => String(id || ''),
    getSessionCwd: () => wsDir,
    controlMainAgent: mockControlMainAgent,
    hostState: bus.hostState,
  }
  const firstSug = await approvalsMod.handleSuggestionDecision(
    depsPriv,
    { sessionId: sidPriv, suggestionId: 'sug-replay-1', decision: 'dismiss' },
  )
  assert.equal(firstSug.ok, true)
  const replaySug = await approvalsMod.handleSuggestionDecision(
    depsPriv,
    { sessionId: sidPriv, suggestionId: 'sug-replay-1', decision: 'approve' },
  )
  assert.equal(replaySug.ok, false)
  assert.equal(replaySug.replayed, true, 'P0-9: replaying resolved suggestion must be blocked')

  const sugEffortRes = await approvalsMod.handleSuggestionDecision(
    depsPriv,
    { sessionId: sidPriv, suggestionId: 'sug-effort-1', decision: 'approve' },
  )
  assert.equal(sugEffortRes.ok, true)
  assert.equal(receivedByUserFlag, true, 'P2-3: model_effort suggestion approval must forward byUser: true')

  chiefStateMod.mutateChiefState((s) => {
    const ws = chiefStateMod.ensureWorkspace(s, sidPriv)
    const toolPayload = { tool: 'chief_board', args: { action: 'snapshot' } }
    const goodHash = schemaStateMod.computeApprovalPayloadHash('tool', toolPayload)
    ws.pendingApprovals.push(
      {
        id: 'apr-exp',
        kind: 'tool',
        operationLabel: '过期测试',
        targetLabel: 'x',
        payload: toolPayload,
        payloadHash: goodHash,
        status: 'pending',
        createdAt: Date.now() - 60000,
        expiresAt: Date.now() - 1000,
      },
      {
        id: 'apr-badhash',
        kind: 'tool',
        operationLabel: '篡改哈希测试',
        targetLabel: 'x',
        payload: toolPayload,
        payloadHash: '0'.repeat(64),
        status: 'pending',
        createdAt: Date.now(),
        expiresAt: Date.now() + 60000,
      },
      {
        id: 'apr-downgraded',
        kind: 'tool',
        operationLabel: '降级测试',
        targetLabel: 'x',
        payload: toolPayload,
        payloadHash: goodHash,
        status: 'pending',
        createdAt: Date.now(),
        expiresAt: Date.now() + 60000,
      },
    )
  })
  const expRes = await approvalsMod.handleApprovalDecision(depsPriv, { sessionId: sidPriv, approvalId: 'apr-exp', decision: 'approve' })
  assert.equal(expRes.ok, false)
  assert.equal(expRes.expired, true, 'P0-9: expired approval must be rejected')

  const badHashRes = await approvalsMod.handleApprovalDecision(depsPriv, { sessionId: sidPriv, approvalId: 'apr-badhash', decision: 'approve' })
  assert.equal(badHashRes.ok, false)
  assert.equal(badHashRes.tampered, true, 'P0-9: tampered payloadHash must be rejected')

  // Downgrade to L0 advisor, then try approving apr-downgraded
  chiefStateMod.updateChiefConfig({ sessionId: sidPriv, permissionMode: 'advisor' })
  const downRes = await approvalsMod.handleApprovalDecision(depsPriv, { sessionId: sidPriv, approvalId: 'apr-downgraded', decision: 'approve' })
  assert.equal(downRes.ok, false)
  assert.equal(downRes.downgraded, true, 'P0-9: L0 mode must block historical L2+ tool approval')

  // Elevation expiry + escalation cap (cannot elevate to chief without confirmedChiefRisk, and capped at elev.targetMode)
  chiefStateMod.mutateChiefState((s) => {
    const ws = chiefStateMod.ensureWorkspace(s, sidPriv)
    ws.pendingElevation = { id: 'elv-exp', targetMode: 'strategist', expiresAt: Date.now() - 1000, reason: 'old' }
  })
  const elvExpRes = await approvalsMod.handleElevationDecision(depsPriv, { sessionId: sidPriv, elevationId: 'elv-exp', decision: 'approve' })
  assert.equal(elvExpRes.ok, false, 'P0-9: expired elevation must be rejected')

  chiefStateMod.mutateChiefState((s) => {
    const ws = chiefStateMod.ensureWorkspace(s, sidPriv)
    ws.pendingElevation = { id: 'elv-cap', targetMode: 'assistant', expiresAt: Date.now() + 60000, reason: 'need L1' }
  })
  const elvCapRes = await approvalsMod.handleElevationDecision(depsPriv, {
    sessionId: sidPriv,
    elevationId: 'elv-cap',
    decision: 'approve',
    targetMode: 'chief',
    confirmedChiefRisk: false,
  })
  assert.equal(elvCapRes.ok, true)
  assert.equal(
    chiefStateMod.resolveWorkspaceConfig(chiefStateMod.loadChiefState(), sidPriv).permissionMode,
    'assistant',
    'P0-9: unacknowledged escalation must be capped at pendingElevation.targetMode',
  )

  // =========================================================================
  // 4. P1-1 / P1-2 / P1-4 / P1-5 / P1-6 / P1-8 / P1-10 / P1-11 / P1-12 / P2-1 / P2-4 / P2-5
  // =========================================================================
  // P1-1: >80 events still finds model/selection
  const paddedEvents = [{ type: 'model/selection', data: { provider: 'loomy', model: 'deepseek-v4-deep' } }]
  for (let i = 0; i < 120; i += 1) paddedEvents.push({ type: 'tool/call', data: { name: 'noop' } })
  assert.equal(
    modelsMod.extractAgentModelRef({ session: { snapshotEvents: () => paddedEvents } }),
    'loomy/deepseek-v4-deep',
    'P1-1: extractAgentModelRef must scan past 80 trailing non-model events',
  )

  // P1-2: splitMemoryAndArchiveChanges exported cleanly from command-helpers
  assert.equal(typeof cmdHelpersMod.splitMemoryAndArchiveChanges, 'function', 'P1-2: splitMemoryAndArchiveChanges exported from command-helpers')

  // P1-4: voice-inbox filters by sessionId
  const vDir = path.join(tmpRoot, 'voice-inbox')
  voiceInboxMod.appendVoiceTranscript({ text: 'alpha session voice', sessionId: 'sess-va', customDir: vDir })
  voiceInboxMod.appendVoiceTranscript({ text: 'beta session voice', sessionId: 'sess-vb', customDir: vDir })
  const vaList = voiceInboxMod.listVoiceTranscripts({ customDir: vDir, sessionId: 'sess-va' })
  assert.equal(vaList.pending.length, 1)
  assert.equal(vaList.pending[0].sessionId, 'sess-va', 'P1-4: voice inbox must isolate by sessionId')

  // P1-5: auto-continue treats 429 insufficient_quota as permanent (not transient retry)
  let acContinued = 0
  const ac = autoContMod.createAutoContinueEngine({
    getAgent: async () => ({
      id: 'sess-ac-429',
      status: 'error',
      session: {
        steer: async () => { acContinued += 1 },
        followUp: async () => { acContinued += 1 },
      },
    }),
    canAutoContinue: () => ({ allowed: true }),
    baseDelayMs: 20,
  })
  ac.onSessionEvent({ id: 'sess-ac-429' }, { type: 'turn/end', data: { reason: { kind: 'error', message: '429 insufficient_quota: check your plan' } } })
  await new Promise(r => setTimeout(r, 80))
  assert.equal(acContinued, 0, 'P1-5: 429 insufficient_quota must not trigger auto-continue')
  ac.dispose()

  // P1-6: compact rejection sets compactRejectedAt & clears pendingSmartCompact
  chiefStateMod.mutateChiefState((s) => {
    const ws = chiefStateMod.ensureWorkspace(s, sidPriv)
    ws.runtimeGuard.pendingSmartCompact = { ratioPct: 85, at: Date.now() }
    ws.pendingApprovals.push({
      id: 'apr-compact-rej',
      kind: 'compact',
      operationLabel: '智能压缩',
      targetLabel: 'sess',
      payload: { reason: 'threshold' },
      payloadHash: schemaStateMod.computeApprovalPayloadHash('compact', { reason: 'threshold' }),
      status: 'pending',
      createdAt: Date.now(),
      expiresAt: Date.now() + 60000,
    })
  })
  await approvalsMod.handleApprovalDecision(depsPriv, { sessionId: sidPriv, approvalId: 'apr-compact-rej', decision: 'reject' })
  const wsAfterCompactRej = chiefStateMod.loadChiefState().workspaces[sidPriv]
  assert.ok(wsAfterCompactRej.runtimeGuard.compactRejectedAt > 0, 'P1-6: compact rejection must record compactRejectedAt')
  assert.equal(wsAfterCompactRej.runtimeGuard.pendingSmartCompact, null, 'P1-6: compact rejection must clear pendingSmartCompact')

  // P1-8: stringifyArgs handles object arguments & readAnswer preserves head + tail
  assert.equal(idleGuardMod.isPlanWrite('chief_board', { action: 'plan.set' }), true, 'P1-8: object arguments must match isPlanWrite')
  const longText = '开头背景信息'.repeat(60) + ' ... 结尾：正在等待用户确认后继续执行'
  const ans = idleGuardMod.readAnswer({
    snapshotEvents: () => [{
      type: 'assistant/message',
      data: { turn: 1, message: { content: [{ type: 'text', text: longText }] } },
    }],
  }, 1)
  assert.ok(ans.lastText.includes('等待用户确认'), 'P1-8: readAnswer must preserve trailing wait/blocker text over 400 chars')

  // P1-10: asList comma safety + plan.set ID preservation + task.update planStepId match
  assert.deepEqual(
    boardSchemaMod.asList('第一步，先检查配置是否生效，确认无误再推进。\n第二步，跑全量测试。'),
    ['第一步，先检查配置是否生效，确认无误再推进。', '第二步，跑全量测试。'],
    'P1-10: multi-line asList must not split lines by commas',
  )
  assert.deepEqual(
    boardSchemaMod.asList('单行超长自然语言句子，如果包含较长从句与逗号说明，绝不能被错误地按逗号切碎成零散的句子片段导致计划和任务板结构崩坏'),
    ['单行超长自然语言句子，如果包含较长从句与逗号说明，绝不能被错误地按逗号切碎成零散的句子片段导致计划和任务板结构崩坏'],
    'P1-10: long single-line prose with comma must remain a single item',
  )
  assert.deepEqual(boardSchemaMod.asList('tagA, tagB, tagC'), ['tagA', 'tagB', 'tagC'], 'P1-10: short tag list still splits')

  const sidBoard = 'sess-v214-board'
  await bus.runAction({ action: 'plan.set', session: sidBoard, steps: ['第一步：初始化数据库'] })
  const firstStepId = bus.boardForSession(bus.boardFileFor(sidBoard)).plan[0].id
  await bus.runAction({ action: 'task.add', session: sidBoard, title: '执行脚本', planStepId: firstStepId })
  const addedTaskId = bus.boardForSession(bus.boardFileFor(sidBoard)).tasks[0].id
  await bus.runAction({ action: 'plan.set', session: sidBoard, steps: ['第一步：初始化数据库', '第二步：跑测试'] })
  assert.equal(bus.boardForSession(bus.boardFileFor(sidBoard)).plan[0].id, firstStepId, 'P1-10: plan.set must preserve matching step ID')
  await bus.runAction({ action: 'task.update', session: sidBoard, id: addedTaskId, status: 'done' })
  assert.equal(bus.boardForSession(bus.boardFileFor(sidBoard)).plan[0].done, true, 'P1-10: task.update must mark linked planStepId done')

  // P1-11: corrupt board/archive JSON backed up instead of silently lost
  const corruptBoardPath = path.join(tmpRoot, 'corrupt-board-test.json')
  fs.writeFileSync(corruptBoardPath, '{not valid json', 'utf8')
  const loadedCorrupt = bus.loadBoard(corruptBoardPath)
  assert.equal(loadedCorrupt.plan.length, 0)
  const baks = fs.readdirSync(tmpRoot).filter(n => n.startsWith('corrupt-board-test.json.corrupt.') && n.endsWith('.bak'))
  assert.equal(baks.length, 1, 'P1-11: corrupted board file must be backed up as .corrupt.*.bak')

  // P1-12: secret scrubbing & P2-4 per-session pager dedupe
  const scrubbed = schemaStateMod.scrubExternalMemoryText('failed with Bearer abcdefghijklmnopqrstuv and sk-1234567890abcdef123456')
  assert.equal(scrubbed.includes('sk-1234567890abcdef123456'), false, 'P1-12: scrubExternalMemoryText must redact sk- token')
  assert.equal(scrubbed.includes('abcdefghijklmnopqrstuv'), false, 'P1-12: scrubExternalMemoryText must redact Bearer token')

  const pagerResA = await pagerMod.sendRemotePagerMessage(
    { enabled: true, channel: 'webhook', webhookUrl: `${mockBaseUrl}/pager`, cooldownSec: 60 },
    { kind: 'wall_blocked', sessionId: 'sess-p1', dedupeKey: 'same', title: 'Alert A' },
  )
  const pagerResB = await pagerMod.sendRemotePagerMessage(
    { enabled: true, channel: 'webhook', webhookUrl: `${mockBaseUrl}/pager`, cooldownSec: 60 },
    { kind: 'wall_blocked', sessionId: 'sess-p2', dedupeKey: 'same', title: 'Alert B' },
  )
  assert.equal(pagerResA.ok, true)
  assert.equal(pagerResB.ok, true)
  assert.notEqual(pagerResB.skipped, true, 'P2-4: different sessionIds must not swallow each other in pager cooldown')

  // P2-1: transport.js no bare loadArchives(false) call
  const transportSrc = fs.readFileSync(path.join(PKG, 'src/client/api/transport.js'), 'utf8')
  assert.equal(/[^.]loadArchives\s*\(/.test(transportSrc), false, 'P2-1: transport.js must not call bare loadArchives()')

  // P2-5: organize endpoint respects filterScope independently of vaultScope
  const savedForOrg = archivesMod.mutateArchive({
    op: 'save',
    vaultScope: 'session',
    folder: 'architecture',
    title: '测试卷宗 P2-5',
    summary: '用于验证 filterScope 与 vaultScope 解耦',
    body: '详细内容，包含架构梳理与要点',
    hasHook: true,
    organizedBy: 'chief',
    points: [{ title: '点1', cue: '线索', detail: '详述' }, { title: '点2', cue: '线索2', detail: '详述2' }],
    rootSessionId: sidActive,
  }, bus.archiveTarget(sysCtx, sidActive, { vaultScope: 'session' }))
  assert.equal(savedForOrg.ok, true)
  const orgRes = await callRoute(routeTable, '/archives/organize', {
    method: 'POST',
    body: { session: sidActive, vaultScope: 'session', filterScope: 'all', scope: 'session' },
  })
  assert.equal(orgRes.statusCode, 200)
  assert.ok(orgRes.json && orgRes.json.ok, 'P2-5: /archives/organize with independent filterScope & vaultScope must succeed')

  // =========================================================================
  // 5. Batch 3 Safety Kernel Upgrade Gates (P0-1 ~ P0-5, P0-9 kernel, P1-12 kernel)
  // =========================================================================
  const safetyMod = await import(modUrl('src/server/safety/index.js'))
  const execMod = await import(modUrl('src/server/chief-executor.js'))
  const presetsMod = await import(modUrl('tests/fixtures/legacy-guard-wall-presets.mjs'))

  // P0-1: relative path credential & symlink resolution using explicit baseDir/cwd
  const secretEnvFile = path.join(wsDir, '.env')
  const serverKeyFile = path.join(wsDir, 'server.key')
  fs.writeFileSync(secretEnvFile, 'SECRET_FIND_ME=sk-live-abcdef1234567890abcdef\n', 'utf8')
  fs.writeFileSync(serverKeyFile, '-----BEGIN PRIVATE KEY-----\nSECRET_FIND_ME\n-----END PRIVATE KEY-----\n', 'utf8')
  assert.equal(safetyMod.isSensitiveCredentialPath('.env', wsDir), true, 'P0-1: relative .env resolved against cwd must be caught')
  assert.equal(safetyMod.isSensitiveCredentialPath('server.key', wsDir), true, 'P0-1: *.key resolved against cwd must be caught')
  let symlinkCreated = false
  const symlinkPath = path.join(wsDir, 'innocent-note.txt')
  try {
    fs.symlinkSync('.env', symlinkPath)
    symlinkCreated = true
  } catch {}
  if (symlinkCreated) {
    assert.equal(safetyMod.isSensitiveCredentialPath('innocent-note.txt', wsDir), true, 'P0-1: relative symlink to .env must be caught')
    const preSym = safetyMod.evaluatePreExecuteDefense({ tool: 'read_file', args: { path: 'innocent-note.txt' }, cwd: wsDir })
    assert.equal(preSym.decision, 'deny', 'P0-1: evaluatePreExecuteDefense must deny relative symlink to .env')
  }

  // P0-2: preset-secret-files wildcards (*.key, *.pem, .env.*, secrets.*) work on files and commands
  const secretWallPreset = (presetsMod.DEFAULT_GUARD_WALL_PRESETS || []).find(p => p.id === 'preset-secret-files')
  assert.ok(secretWallPreset, 'preset-secret-files must exist')
  const testWalls = [{ ...secretWallPreset, enabled: true, scope: 'global', activeNow: true }]
  for (const fname of ['tls.key', 'cert.pem', '.env.production', 'secrets.yaml']) {
    const fw = safetyMod.evaluateGuardWalls({ tool: 'read_file', opClass: 'read', targetPath: fname, cwd: wsDir, walls: testWalls })
    assert.equal(fw.decision, 'block', `P0-2: preset-secret-files wildcard must block file ${fname}`)
  }
  const cwKey = safetyMod.evaluateGuardWalls({ tool: 'run_command', opClass: 'workspace', command: 'cat server.key', cwd: wsDir, walls: testWalls })
  assert.equal(cwKey.decision, 'block', 'P0-2: preset-secret-files must block command cat server.key')
  const cwEnv = safetyMod.evaluateGuardWalls({ tool: 'run_command', opClass: 'workspace', command: 'type .env.local', cwd: wsDir, walls: testWalls })
  assert.equal(cwEnv.decision, 'block', 'P0-2: preset-secret-files must block command type .env.local')

  // P0-3: search_files enforces credential, guard-wall & policy-plugin prefix filtering + `--` rg separator + ReDoS cap + redaction
  const cfgDir = path.join(wsDir, 'config')
  const srcDir = path.join(wsDir, 'src')
  fs.mkdirSync(cfgDir, { recursive: true })
  fs.mkdirSync(srcDir, { recursive: true })
  fs.writeFileSync(path.join(cfgDir, 'blocked.txt'), 'SECRET_FIND_ME inside forbidden config\n', 'utf8')
  fs.writeFileSync(path.join(srcDir, 'app.js'), '// SECRET_FIND_ME with sk-1234567890abcdef123456\nexport const ok = true\n', 'utf8')
  const p03Plugins = [{
    id: 'p03-forbid-cfg',
    name: 'Forbid Config',
    version: '1.0.0',
    source: 'workspace',
    enabled: true,
    rules: { forbidPathPrefixes: ['config'] },
  }]
  const searchRes = await execMod.executeChiefToolCall(bus.makeChiefDeps(), {
    tool: 'search_files',
    args: { path: '.', pattern: 'SECRET_FIND_ME' },
  }, {
    rootId: sidActive,
    cwd: wsDir,
    permissionMode: 'advisor',
    policyPlugins: p03Plugins,
    board: {},
  })
  assert.equal(searchRes.ok, true, 'P0-3: search_files on allowed workspace must succeed')
  const joinedHits = (searchRes.hits || []).join('\n')
  assert.equal(joinedHits.includes('.env'), false, 'P0-3: search_files must never leak .env matches')
  assert.equal(joinedHits.includes('server.key'), false, 'P0-3: search_files must never leak server.key matches')
  assert.equal(joinedHits.includes('blocked.txt'), false, 'P0-3: search_files must respect forbidPathPrefixes')
  assert.equal(joinedHits.includes('sk-1234567890abcdef123456'), false, 'P0-3: search_files must redact matched secrets')
  assert.ok(joinedHits.includes('app.js'), 'P0-3: search_files must still match safe src/app.js')

  // Option injection (`--no-ignore` / `--hidden`) & ReDoS pattern must execute safely without crashing or returning .env
  const optInjRes = await execMod.executeChiefToolCall(bus.makeChiefDeps(), {
    tool: 'search_files',
    args: { path: '.', pattern: '--no-ignore' },
  }, { rootId: sidActive, cwd: wsDir, permissionMode: 'advisor', policyPlugins: p03Plugins, board: {} })
  assert.equal(optInjRes.ok, true)
  assert.equal((optInjRes.hits || []).some(h => h.includes('.env')), false, 'P0-3: --no-ignore option injection must not leak .env')
  const redosRes = await execMod.executeChiefToolCall(bus.makeChiefDeps(), {
    tool: 'search_files',
    args: { path: '.', pattern: '(a+)+$' },
  }, { rootId: sidActive, cwd: wsDir, permissionMode: 'advisor', policyPlugins: p03Plugins, board: {} })
  assert.equal(redosRes.ok, true, 'P0-3: nested quantifier ReDoS pattern must degrade safely')

  // P0-4: disjoint restrictFsWritePrefixes intersection [] must fail closed (block all writes)
  const pSrc = { id: 'p-src', name: 'Only Src', version: '1.0.0', source: 'workspace', enabled: true, rules: { restrictFsWritePrefixes: ['src'] } }
  const pDocs = { id: 'p-docs', name: 'Only Docs', version: '1.0.0', source: 'workspace', enabled: true, rules: { restrictFsWritePrefixes: ['docs'] } }
  const disjointWrite = await execMod.executeChiefToolCall(bus.makeChiefDeps(), {
    tool: 'write_file',
    args: { path: 'src/evil.js', content: 'x' },
  }, {
    rootId: sidActive,
    cwd: wsDir,
    permissionMode: 'chief',
    hasChiefRiskAck: true,
    policyPlugins: [pSrc, pDocs],
    board: {},
  })
  assert.equal(disjointWrite.ok, false)
  assert.equal(disjointWrite.denied, true, 'P0-4: empty prefix intersection [] must deny workspace write instead of failing open')

  // P0-5: command-analyzer & invariant-guards bypass hardening
  assert.equal(safetyMod.isDestructiveShellCommand('cat > a.md <<EOF\n$(rm -rf /)\nEOF'), true, 'P0-5: unquoted heredoc $(rm -rf /) must be blocked')
  assert.equal(safetyMod.isDestructiveShellCommand("cat > a.md <<'EOF'\nrm -rf /\nEOF"), false, 'P0-5: quoted heredoc remains non-destructive')
  assert.equal(safetyMod.isDestructiveShellCommand('rm -r -f /'), true, 'P0-5: split rm -r -f / must be blocked')
  assert.equal(safetyMod.isDestructiveShellCommand('rm --recursive --force /etc'), true, 'P0-5: rm --recursive --force must be blocked')
  assert.equal(safetyMod.isDestructiveShellCommand('rd /s /q C:\\Windows'), true, 'P0-5: rd /s /q C:\\Windows must be blocked')
  assert.equal(safetyMod.isDestructiveShellCommand('Remove-Item C:\\* -Force -Recurse'), true, 'P0-5: reversed Remove-Item flags must be blocked')
  assert.equal(safetyMod.isDestructiveShellCommand('ri C:\\* -Force -Recurse'), true, 'P0-5: ri alias must be blocked')
  assert.equal(safetyMod.isDestructiveShellCommand('echo <(rm -rf /)'), true, 'P0-5: process substitution <(rm -rf /) must be blocked')
  assert.equal(safetyMod.commandTouchesSensitiveCredential('cat server.key').touched, true, 'P0-5: *.key command touch blocked')
  assert.equal(safetyMod.commandTouchesSensitiveCredential('type credentials.json').touched, true, 'P0-5: credentials.json command touch blocked')
  assert.equal(safetyMod.commandTouchesSensitiveCredential('cat .aws/credentials').touched, true, 'P0-5: .aws/credentials command touch blocked')
  assert.equal(safetyMod.commandTouchesSensitiveCredential('cat secrets.yaml').touched, true, 'P0-5: secrets.yaml command touch blocked')
  const encCmd = Buffer.from('rm -rf /', 'utf16le').toString('base64')
  assert.ok(safetyMod.decodeEncodedPowerShell(`powershell /ec ${encCmd}`).includes('rm -rf /'), 'P0-5: powershell /ec decoded')
  assert.ok(
    safetyMod.splitCompoundCommand('C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe -co "rm -rf /"').some(s => s.includes('rm -rf /')),
    'P0-5: full-path powershell.exe -co unwrapped',
  )

  // P0-9 (kernel): capabilityScope binds write_file contentSha256 & edit_file editSha256
  const writeScope = safetyMod.buildCapabilityScope({ kind: 'tool', tool: 'write_file', args: { path: 'src/app.js', content: 'ORIGINAL' }, cwd: wsDir })
  assert.ok(writeScope.contentSha256, 'P0-9 kernel: write_file scope must carry contentSha256')
  const tamperedContentCheck = safetyMod.verifyCapabilityScope(writeScope, { kind: 'tool', tool: 'write_file', args: { path: 'src/app.js', content: 'TAMPERED' }, cwd: wsDir })
  assert.equal(tamperedContentCheck.ok, false)
  assert.equal(tamperedContentCheck.rule, 'capability_scope_mismatch', 'P0-9 kernel: content tampering must fail verifyCapabilityScope')

  // P1-12 (kernel): expanded secret redaction + strict sessionId filtering on readRecentAuditJsonl
  const redAudit = safetyMod.redactAuditText('pat=github_pat_1234567890abcdef123456 gho=gho_1234567890abcdef12 xoxb=xoxb-1234567890-abcdef Basic QWxhZGRpbjpvcGVu https://alice:secret@git.example.com/repo')
  for (const leak of ['github_pat_1234567890abcdef123456', 'gho_1234567890abcdef12', 'xoxb-1234567890-abcdef', 'QWxhZGRpbjpvcGVu', 'secret@git']) {
    assert.equal(redAudit.includes(leak), false, `P1-12 kernel: audit log must redact ${leak}`)
  }
  safetyMod.appendAuditJsonlRecord({ operation: 'op_unscoped', decision: 'ok' }, '')
  safetyMod.appendAuditJsonlRecord({ operation: 'op_sess_b', decision: 'ok' }, 'sess-audit-B')
  safetyMod.appendAuditJsonlRecord({ operation: 'op_sess_a', decision: 'ok' }, 'sess-audit-A')
  const recA = safetyMod.readRecentAuditJsonl({ sessionId: 'sess-audit-A', limit: 20 })
  assert.equal(recA.length, 1, 'P1-12 kernel: readRecentAuditJsonl(sessionId) must strictly return matching session records')
  assert.equal(recA[0].operation, 'op_sess_a')

  console.log('[verify-v214] ALL AUDIT HARDENING & KERNEL GATES PASSED')
} finally {
  if (mockServer) {
    await new Promise(resolve => mockServer.close(resolve))
  }
  try {
    fs.rmSync(tmpRoot, { recursive: true, force: true })
  } catch {}
}
