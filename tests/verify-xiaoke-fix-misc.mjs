import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { EventEmitter } from 'node:events'
import { fileURLToPath, pathToFileURL } from 'node:url'

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const modUrl = rel => pathToFileURL(path.join(PKG, rel)).href

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-xiaoke-fix-misc-'))
const prevEnv = {
  DSH_HOME: process.env.DSH_HOME,
  DSH_CHIEF_DATA_DIR: process.env.DSH_CHIEF_DATA_DIR,
  DSH_CHIEF_WALLS_FILE: process.env.DSH_CHIEF_WALLS_FILE,
  DSH_CHIEF_GH_BIN: process.env.DSH_CHIEF_GH_BIN,
  DSH_CHIEF_DISABLE_GITHUB_FETCH: process.env.DSH_CHIEF_DISABLE_GITHUB_FETCH,
}
process.env.DSH_HOME = tmpRoot
process.env.DSH_CHIEF_DATA_DIR = path.join(tmpRoot, 'chief')
process.env.DSH_CHIEF_WALLS_FILE = path.join(tmpRoot, 'walls.json')

const delayMs = ms => new Promise(r => setTimeout(r, ms))
const failures = []

async function runCheck(label, fn) {
  try {
    await fn()
    console.log(`[PASS] ${label}`)
  } catch (err) {
    const msg = err && err.stack ? err.stack : String(err)
    console.error(`[FAIL] ${label}: ${err && err.message ? err.message : err}`)
    failures.push({ label, msg })
  }
}

try {
  const { createBoardStore } = await import(modUrl('src/server/board/board-store.js'))
  const { createMissionStore } = await import(modUrl('src/server/board/mission-store.js'))
  const { createTurnReceipts } = await import(modUrl('src/server/board/turn-receipts.js'))
  const { createSubagentRuntime } = await import(modUrl('src/server/board/subagent-runtime.js'))
  const { createBoardActions } = await import(modUrl('src/server/board/board-actions.js'))
  const { createModelTools } = await import(modUrl('src/server/core/model-tools.js'))
  const { createApiRoutes } = await import(modUrl('src/server/core/api-routes.js'))
  const { createRuntimeHooks } = await import(modUrl('src/server/core/runtime-hooks.js'))
  const stateMod = await import(modUrl('src/server/core/chief-state.js'))
  const { askOrCommandChief, handleLeadDirectRequestToChief } = await import(modUrl('src/server/core/chief-commands.js'))
  const { runTurnReview } = await import(modUrl('src/server/core/chief-review.js'))
  const { inFlightReviews, lastReviewAtByRoot, reviewErrorTrackByRoot } = await import(modUrl('src/server/core/review-helpers.js'))
  const starMod = await import(modUrl('src/server/extensions/github-star.js'))
  const cmpStore = await import(modUrl('src/client/store.js'))
  const clientApiMod = await import(modUrl('src/client/api/chief.js'))

  const wsDir = path.join(tmpRoot, 'ws')
  fs.mkdirSync(wsDir, { recursive: true })

  const hostState = {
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
    digestSeenByAgent: new Map(),
    pipeAStableSeen: new Map(),
    lastCompactAt: 0,
    lastModelTurnAt: new Map(),
    extensionBus: null,
    lastExtContextReport: new Map(),
    coldCompactInFlight: new Set(),
    liveToolActivity: new Map(),
  }
  const bus = { hostState }
  Object.assign(bus, createBoardStore(bus))
  Object.assign(bus, createMissionStore(bus))
  bus.receipts = createTurnReceipts(bus)
  Object.assign(bus, createSubagentRuntime(bus))
  Object.assign(bus, createBoardActions(bus))
  Object.assign(bus, createModelTools(bus))
  Object.assign(bus, createApiRoutes(bus))
  Object.assign(bus, createRuntimeHooks(bus))

  const runtime = {
    get: name => {
      if (name === 'agents') {
        return {
          get: id => ({ id, status: 'idle', session: { id, header: { title: id, cwd: wsDir } } }),
          list: () => [],
        }
      }
      if (name === 'workingDirectory') return { defaultDirectory: wsDir, get: () => wsDir }
      if (name === 'workspaceRegistry') {
        return {
          list: () => [{ id: 'ws', path: wsDir, sessionIds: ['sess-p14', 'sess-p11'], updatedAt: Date.now() }],
          archivedSessionIds: [],
        }
      }
      if (name === 'subagents') {
        return {
          rootOf: ag => ({ id: ag.id }),
          namesOf: () => ({ self: 'lead' }),
          listDescendants: async () => [],
          resolveName: async () => '',
        }
      }
      return null
    },
  }
  hostState.activeRuntime = runtime

  // =========================================================================
  // P1-4: `_trustedFinalGate` passthrough in askOrCommandChief & handleLeadDirectRequestToChief
  // =========================================================================
  await runCheck('P1-4 _trustedFinalGate passthrough & strict === true guard', async () => {
    const sidP14 = 'sess-p14'
    stateMod.activateChiefSession(sidP14, { force: true })
    await stateMod.updateChiefConfig({
      session: sidP14,
      permissionMode: 'chief',
      confirmedChiefRisk: true,
      runMode: 'managed',
      confirmedAutoPilot: true,
      managedBudgetMaxCalls: 20,
      managedBudgetMaxTokens: 500_000,
    })

    const capturedReasonKinds = []
    const deps = {
      ...bus.makeChiefDeps(runtime),
      callLlmOverride: async (opts) => {
        capturedReasonKinds.push(opts.reasonKind)
        return {
          ok: true,
          text: JSON.stringify({ reply: '- 【结论】已核验', actions: [], memoryChanges: [] }),
          usage: { inputTokens: 12, outputTokens: 12 },
        }
      },
    }

    // 1) Trusted caller explicitly passing _trustedFinalGate: true to askOrCommandChief
    const askTrusted = await askOrCommandChief(deps, {
      sessionId: sidP14,
      text: '请求终检复核',
      _fromLeadRequest: true,
      _trustedFinalGate: true,
    })
    assert.equal(askTrusted.ok, true, 'askOrCommandChief trusted final gate should succeed')
    assert.equal(
      capturedReasonKinds.at(-1),
      'lead_final_gate',
      'askOrCommandChief must forward _trustedFinalGate: true so reasonKind becomes lead_final_gate',
    )

    // 2) Untrusted / text-only "终检" or non-boolean truthy value must NEVER enter lead_final_gate
    await askOrCommandChief(deps, {
      sessionId: sidP14,
      text: '请求终检复核',
      _fromLeadRequest: true,
      _trustedFinalGate: 'true',
    })
    assert.equal(
      capturedReasonKinds.at(-1),
      'lead_collab_request',
      'non-boolean _trustedFinalGate="true" + "终检" text must stay lead_collab_request',
    )

    // 3) Trusted caller via handleLeadDirectRequestToChief
    const leadTrusted = await handleLeadDirectRequestToChief(deps, {
      fromSession: sidP14,
      subject: '终检',
      text: '请完成终检复核',
      _trustedFinalGate: true,
    })
    assert.equal(leadTrusted.ok, true, 'handleLeadDirectRequestToChief trusted final gate should succeed')
    assert.equal(
      capturedReasonKinds.at(-1),
      'lead_final_gate',
      'handleLeadDirectRequestToChief must forward _trustedFinalGate: true to askOrCommandChiefRunner',
    )

    // 4) handleLeadDirectRequestToChief without _trustedFinalGate === true must stay lead_collab_request
    await handleLeadDirectRequestToChief(deps, {
      fromSession: sidP14,
      subject: '终检',
      text: '自然语言提到终检但不可信',
    })
    assert.equal(
      capturedReasonKinds.at(-1),
      'lead_collab_request',
      'handleLeadDirectRequestToChief without _trustedFinalGate === true must stay lead_collab_request',
    )
  })

  // =========================================================================
  // P1-11: `inFlightReviews` TOCTOU race & lock release on early return / error
  // =========================================================================
  await runCheck('P1-11 inFlightReviews atomic lock before awaits & guaranteed cleanup', async () => {
    const sidP11 = 'sess-p11'
    stateMod.activateChiefSession(sidP11, { force: true })
    const cfgP11 = await stateMod.updateChiefConfig({
      session: sidP11,
      permissionMode: 'chief',
      confirmedChiefRisk: true,
      runMode: 'managed',
      confirmedAutoPilot: true,
      confirmedInterventionRisk: true,
      tacticalModes: { smartCompact: true, intervention: true },
      managedBudgetMaxCalls: 20,
      managedBudgetMaxTokens: 500_000,
    })
    assert.equal(cfgP11.ok, true, `updateChiefConfig failed: ${cfgP11.error || ''}`)

    const mockMessages = [
      { role: 'user', content: [{ type: 'text', text: '请继续推进并检查状态' }] },
      { role: 'assistant', content: [{ type: 'text', text: '收到，正在检查。' }] },
    ]
    const mockAgent = {
      id: sidP11,
      status: 'idle',
      session: {
        id: sidP11,
        header: { title: sidP11, cwd: wsDir },
        messages: mockMessages,
        deriveMessages: () => mockMessages,
      },
    }

    let releaseMeasureGate
    let measureCalled = 0
    let llmCalls = 0
    const p11Deps = {
      ...bus.makeChiefDeps(runtime),
      getAgentStatus: () => 'idle',
      measureSessionTokens: async () => {
        measureCalled += 1
        if (measureCalled === 1) {
          await new Promise((resolve) => { releaseMeasureGate = resolve })
        }
        return { totalTokens: 1000, contextWindow: 100_000 }
      },
      callLlmOverride: async () => {
        llmCalls += 1
        return {
          ok: true,
          text: JSON.stringify({ summary: 'ok', intervention: null, memoryChanges: [], boardOps: [] }),
          usage: { inputTokens: 10, outputTokens: 10 },
        }
      },
    }

    inFlightReviews.delete(sidP11)
    lastReviewAtByRoot.delete(sidP11)
    reviewErrorTrackByRoot.delete(sidP11)

    const firstPromise = runTurnReview(p11Deps, { agent: mockAgent, sessionId: sidP11, turn: { id: 't1' } })
    await delayMs(40)

    // While firstPromise is awaiting measureSessionTokens (before LLM call), second concurrent call must be rejected immediately
    const secondRes = await runTurnReview(p11Deps, { agent: mockAgent, sessionId: sidP11, turn: { id: 't1' } })
    assert.equal(secondRes.skipped, 'in-flight', 'concurrent runTurnReview during async pre-checks must skip with in-flight')

    releaseMeasureGate?.()
    const firstRes = await firstPromise
    assert.equal(firstRes.ok, true, 'first runTurnReview should complete cleanly')
    assert.equal(llmCalls, 1, 'exactly 1 LLM review call should execute under concurrent TOCTOU race')
    assert.equal(inFlightReviews.has(sidP11), false, 'inFlightReviews must be released after completion')

    // Early return after await (e.g., off mode smart-compact-light) must release lock
    lastReviewAtByRoot.delete(sidP11)
    await stateMod.updateChiefConfig({
      session: sidP11,
      runMode: 'off',
      tacticalModes: { smartCompact: true, intervention: false },
    })
    const earlyRes = await runTurnReview({
      ...p11Deps,
      measureSessionTokens: async () => ({ totalTokens: 100, contextWindow: 100_000 }),
    }, { agent: mockAgent, sessionId: sidP11, turn: { id: 't2' } })
    assert.equal(earlyRes.skipped, 'smart-compact-light')
    assert.equal(inFlightReviews.has(sidP11), false, 'inFlightReviews must be released after early return')

    // Exception thrown inside pre-check must also release lock
    lastReviewAtByRoot.delete(sidP11)
    await stateMod.updateChiefConfig({
      session: sidP11,
      runMode: 'managed',
      confirmedAutoPilot: true,
      confirmedInterventionRisk: true,
      tacticalModes: { smartCompact: true, intervention: true },
    })
    await assert.rejects(
      () => runTurnReview({
        ...p11Deps,
        boardForSession: () => { throw new Error('boom-board') },
      }, { agent: mockAgent, sessionId: sidP11, turn: { id: 't3' } }),
      /boom-board/,
    )
    assert.equal(inFlightReviews.has(sidP11), false, 'inFlightReviews must be released after thrown error')
  })

  // =========================================================================
  // P2-1: `toggleGithubStar` returns `persistedRevision` so client does not discard valid star updates
  // =========================================================================
  await runCheck('P2-1 toggleGithubStar returns persistedRevision for client toggleGithubStarApi', async () => {
    process.env.DSH_CHIEF_DISABLE_GITHUB_FETCH = '1'
    const fakeGhBin = path.join(tmpRoot, process.platform === 'win32' ? 'gh.cmd' : 'gh')
    fs.writeFileSync(fakeGhBin, '@echo off\r\n', 'utf8')
    process.env.DSH_CHIEF_GH_BIN = fakeGhBin
    starMod.resetGithubStarCacheForTests()

    const subprocessSvc = {
      spawn: ({ argv = [] } = {}) => {
        const stdout = new EventEmitter()
        const stderr = new EventEmitter()
        const done = new Promise((resolve) => {
          setImmediate(() => {
            const isMutation = argv.includes('-X')
            if (isMutation) {
              resolve({ exitCode: 0 })
            } else {
              // initial queryPersonalGhStar: not yet starred (exitCode 1, HTTP 404)
              stderr.emit('data', Buffer.from('gh: Not Found (HTTP 404)\n'))
              resolve({ exitCode: 1 })
            }
          })
        })
        return { stdout, stderr, done, terminate: () => {} }
      },
    }

    // Establish initial persistedRevision = 1 on disk & in client store
    const initStatus = await starMod.getGithubStarStatus({ checkPersonal: false, force: false, syncLocalStar: false })
    assert.equal(initStatus.persistedRevision, 1)
    assert.equal(initStatus.persistedState, 'unstarred')

    cmpStore.patch({
      sessionId: 'sess-p21',
      githubStarState: {
        starCount: 42,
        starred: false,
        persistedStarred: false,
        persistedState: 'unstarred',
        persistedRevision: initStatus.persistedRevision,
        persistStatus: 'saved',
        busy: false,
      },
    })

    const prevFetch = globalThis.fetch
    let serverToggleOut = null
    globalThis.fetch = async (_url, init) => {
      const body = init && init.body ? JSON.parse(String(init.body)) : {}
      if (body.op === 'github.star_toggle') {
        serverToggleOut = await starMod.toggleGithubStar({ subprocessSvc, desired: body.desired })
        const jsonText = JSON.stringify(serverToggleOut)
        return {
          ok: true,
          status: 200,
          headers: { get: () => 'application/json' },
          text: async () => jsonText,
          json: async () => serverToggleOut,
        }
      }
      throw new Error(`unexpected fetch op: ${body.op}`)
    }

    try {
      const apiOut = await clientApiMod.toggleGithubStarApi({ desired: true })
      assert.ok(serverToggleOut && serverToggleOut.ok, 'toggleGithubStar should succeed')
      assert.equal(serverToggleOut.mode, 'gh_direct', 'toggleGithubStar must execute gh_direct branch')
      assert.equal(serverToggleOut.persistedRevision, 2, 'toggleGithubStar must return incremented persistedRevision=2')
      assert.equal(apiOut.persistedRevision, 2)
      assert.equal(cmpStore.store.githubStarState.starred, true, 'client store must update starred=true (not discarded as stale)')
      assert.equal(cmpStore.store.githubStarState.persistedStarred, true, 'client store must update persistedStarred=true')
      assert.equal(cmpStore.store.githubStarState.persistedState, 'starred', 'client store must update persistedState=starred')
      assert.equal(cmpStore.store.githubStarState.persistedRevision, 2, 'client store must advance persistedRevision to 2')
    } finally {
      globalThis.fetch = prevFetch
      starMod.resetGithubStarCacheForTests()
    }
  })

  if (failures.length > 0) {
    throw new Error(`${failures.length} check(s) failed: ${failures.map(f => f.label).join(', ')}`)
  }
  console.log('XIAOKE_FIX_MISC OK (checks=P1-4,P1-11,P2-1)')
} finally {
  if (prevEnv.DSH_HOME === undefined) delete process.env.DSH_HOME
  else process.env.DSH_HOME = prevEnv.DSH_HOME
  if (prevEnv.DSH_CHIEF_DATA_DIR === undefined) delete process.env.DSH_CHIEF_DATA_DIR
  else process.env.DSH_CHIEF_DATA_DIR = prevEnv.DSH_CHIEF_DATA_DIR
  if (prevEnv.DSH_CHIEF_WALLS_FILE === undefined) delete process.env.DSH_CHIEF_WALLS_FILE
  else process.env.DSH_CHIEF_WALLS_FILE = prevEnv.DSH_CHIEF_WALLS_FILE
  if (prevEnv.DSH_CHIEF_GH_BIN === undefined) delete process.env.DSH_CHIEF_GH_BIN
  else process.env.DSH_CHIEF_GH_BIN = prevEnv.DSH_CHIEF_GH_BIN
  if (prevEnv.DSH_CHIEF_DISABLE_GITHUB_FETCH === undefined) delete process.env.DSH_CHIEF_DISABLE_GITHUB_FETCH
  else process.env.DSH_CHIEF_DISABLE_GITHUB_FETCH = prevEnv.DSH_CHIEF_DISABLE_GITHUB_FETCH
  try { fs.rmSync(tmpRoot, { recursive: true, force: true }) } catch {}
}
