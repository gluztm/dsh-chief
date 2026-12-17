import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const modUrl = rel => pathToFileURL(path.join(PKG, rel)).href

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-xiaoke-runtime-'))
const prevEnv = {
  DSH_HOME: process.env.DSH_HOME,
  DSH_CHIEF_DATA_DIR: process.env.DSH_CHIEF_DATA_DIR,
  DSH_CHIEF_WALLS_FILE: process.env.DSH_CHIEF_WALLS_FILE,
}
process.env.DSH_HOME = tmpRoot
process.env.DSH_CHIEF_DATA_DIR = path.join(tmpRoot, 'chief')
process.env.DSH_CHIEF_WALLS_FILE = path.join(tmpRoot, 'walls.json')

try {
  const { createTurnReceipts } = await import(modUrl('src/server/board/turn-receipts.js'))
  const { createBoardStore } = await import(modUrl('src/server/board/board-store.js'))
  const { createMissionStore } = await import(modUrl('src/server/board/mission-store.js'))
  const { createSubagentRuntime } = await import(modUrl('src/server/board/subagent-runtime.js'))
  const { createBoardActions } = await import(modUrl('src/server/board/board-actions.js'))
  const { createModelTools } = await import(modUrl('src/server/core/model-tools.js'))
  const { createApiRoutes } = await import(modUrl('src/server/core/api-routes.js'))
  const { createRuntimeHooks } = await import(modUrl('src/server/core/runtime-hooks.js'))
  const { getChiefView } = await import(modUrl('src/server/core/chief-view.js'))
  const stateMod = await import(modUrl('src/server/core/chief-state.js'))

  // =========================================================================
  // P0-1: Subagent turn-stopping when captureTurn returns null & doing task exists
  // =========================================================================
  const wsDir = path.join(tmpRoot, 'ws-runtime')
  fs.mkdirSync(wsDir, { recursive: true })
  const rootId = 'sess-p01-root'
  const childId = `${rootId}-subagent-worker-a`
  stateMod.activateChiefSession(rootId, { force: true })

  const eventsByTurn = {
    // Turn 1: empty / no visible output -> captureTurn returns null
    1: [
      { type: 'turn/start', data: { turn: 1 } },
      { type: 'turn/end', data: { turn: 1 } },
    ],
    // Turn 2: explicit completion message -> auto-settles task & unlocks downstream
    2: [
      { type: 'turn/start', data: { turn: 2 } },
      {
        type: 'assistant/message',
        data: { turn: 2, message: { role: 'assistant', content: [{ type: 'text', text: '修复成功，子代理任务已全部完成。' }] } },
      },
      { type: 'turn/end', data: { turn: 2 } },
    ],
  }

  const agents = new Map([
    [rootId, { id: rootId, status: 'idle', session: { id: rootId, header: { title: 'Lead', cwd: wsDir }, snapshotEvents: () => [] } }],
    [childId, {
      id: childId,
      status: 'idle',
      session: {
        id: childId,
        header: { title: 'Worker A', cwd: wsDir },
        snapshotEvents: () => [...(eventsByTurn[1] || []), ...(eventsByTurn[2] || [])],
      },
    }],
  ])

  const services = {
    agents: { get: id => agents.get(id), list: () => [...agents.values()] },
    sessionController: { resolveAgent: async id => ({ agent: agents.get(id) }) },
    sessionTitle: { get: s => ({ title: s?.header?.title || '' }), rename: () => {} },
    workingDirectory: { defaultDirectory: wsDir, get: () => wsDir },
    workspaceRegistry: { list: () => [{ id: 'ws', path: wsDir, sessionIds: [rootId], updatedAt: Date.now() }], archivedSessionIds: [] },
    systemPrompt: { section: () => () => {} },
    llm: { chat: async () => ({ content: 'ok' }) },
    subprocess: { spawn: () => {} },
    tools: { register: () => () => {} },
    webServer: { register: () => () => {} },
    subagents: {
      rootOf: ag => ({ id: String(ag?.id || '').includes('-subagent-') ? String(ag.id).split('-subagent-')[0] : ag?.id }),
      namesOf: ag => (ag?.id === childId ? { self: 'worker-a', parent: 'lead' } : { self: 'lead', parent: '' }),
      listDescendants: async () => [],
      resolveName: () => null,
    },
  }
  const runtime = { get: name => services[name] || null }

  const hostState = {
    activeRuntime: runtime,
    activeLlm: null,
    activeSubprocess: null,
    activeAutoContinue: null,
    autoSteeredTurns: new Map(),
    subagentRootMap: new Map([[childId, rootId]]),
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

  const eventHandlers = new Map()
  const mockCtx = {
    get: name => services[name] || null,
    inject: () => {},
    effect: fn => fn(),
    on: (name, handler) => {
      if (!eventHandlers.has(name)) eventHandlers.set(name, [])
      eventHandlers.get(name).push(handler)
      return () => {}
    },
    logger: () => ({ info() {}, warn() {}, error() {} }),
  }
  bus.apply(mockCtx)

  const turnStopping = (eventHandlers.get('agent/turn-stopping') || [])[0]
  assert.ok(turnStopping, 'P0-1: agent/turn-stopping handler must be registered')

  const boardFile = bus.boardFileFor(rootId)
  bus.withBoardLock(boardFile, () => {
    const b = bus.loadBoard(boardFile)
    b.objective = 'P0-1 子代理空输出保护与下游解锁'
    b.tasks = [
      { id: 't1', title: '子代理执行任务', status: 'doing', subagent: 'worker-a', owner: 'worker-a', session: childId, blockedBy: [] },
      { id: 't2', title: '下游依赖任务', status: 'blocked', subagent: '', owner: 'lead', session: '', blockedBy: ['t1'] },
    ]
    bus.saveBoard(b, boardFile)
  })

  // Fire turn 1 (empty turn -> capturedEntry === null)
  turnStopping({ agent: agents.get(childId), turn: 1 })

  const afterEmptyTurn = bus.loadBoard(boardFile)
  const guardErrors = (afterEmptyTurn.log || []).filter(l => String(l?.text || '').includes('空转拦截自身出错'))
  assert.equal(guardErrors.length, 0, `P0-1: empty capturedEntry must NOT throw TypeError into guard log, got: ${JSON.stringify(guardErrors)}`)
  assert.ok(afterEmptyTurn.sessions && afterEmptyTurn.sessions[childId], 'P0-1: child heartbeat must still be saved when capturedEntry is null')
  assert.equal(afterEmptyTurn.tasks.find(t => t.id === 't1')?.status, 'doing', 'P0-1: t1 stays doing on empty turn')

  // Fire turn 2 (explicit done -> t1 settles to done and t2 unlocks to todo)
  turnStopping({ agent: agents.get(childId), turn: 2 })
  const afterDoneTurn = bus.loadBoard(boardFile)
  assert.equal(afterDoneTurn.tasks.find(t => t.id === 't1')?.status, 'done', 'P0-1: t1 auto-settles to done on explicit completion turn')
  assert.equal(afterDoneTurn.tasks.find(t => t.id === 't2')?.status, 'todo', 'P0-1: downstream t2 unlocks via reconcileTaskDependencies')
  console.log('[P0-1 PASS] null capturedEntry on doing task no longer throws TypeError; heartbeat saved and downstream unlock intact')

  // =========================================================================
  // P1-8: composeHandoffFromNarrative must receive { board, narrativeText, ... }
  // =========================================================================
  const p18RootId = 'sess-p18-root'
  stateMod.activateChiefSession(p18RootId, { force: true })
  const p18BoardFile = bus.boardFileFor(p18RootId)
  bus.withBoardLock(p18BoardFile, () => {
    const b = bus.loadBoard(p18BoardFile)
    b.objective = 'P1-8 验证交接单目标'
    b.cursor = { step: '核对参数签名', next: '同步非空交接单', blocked: '' }
    b.plan = [{ id: 'p1', text: '修复对象传参', done: false }]
    b.tasks = [{ id: 't1', title: '验证同步内容', status: 'doing', note: '不可丢失任务说明', blockedBy: [] }]
    b.handoff = {
      at: 0,
      by: '',
      session: p18RootId,
      customText: '',
      pinned: false,
      syncOnDigest: true,
      updatedAt: 0,
      source: 'auto',
    }
    bus.saveBoard(b, p18BoardFile)
  })
  const sharedBoardFile = bus.boardFile()
  bus.withBoardLock(sharedBoardFile, () => {
    const sb = bus.loadBoard(sharedBoardFile)
    sb.bounds = {
      forbidden: ['禁止生成空壳交接单'],
      allowed: ['保留完整交接上下文'],
      notes: ['P1-8 回归检查'],
    }
    bus.saveBoard(sb, sharedBoardFile)
  })

  const chiefDeps = bus.makeChiefDeps(runtime)
  const viewRes = await getChiefView(chiefDeps, p18RootId, {
    regenerate: false,
    autoSummarize: false,
    syncHandoff: true,
    _skipAutoPilotCheck: true,
  })
  assert.equal(viewRes.handoffSyncResult?.synced, true, `P1-8: syncHandoff=true should succeed, got: ${JSON.stringify(viewRes.handoffSyncResult)}`)

  const p18BoardAfter = bus.boardForSession(p18BoardFile)
  const syncedText = String(p18BoardAfter.handoff?.customText || '')
  assert.ok(syncedText.includes('P1-8 验证交接单目标'), `P1-8: synced handoff must include objective, got:\n${syncedText}`)
  assert.ok(syncedText.includes('核对参数签名'), 'P1-8: synced handoff must include cursor step')
  assert.ok(syncedText.includes('## 助手态势研判与进展摘要'), 'P1-8: synced handoff must include narrativeText section')
  assert.ok(syncedText.includes('修复对象传参'), 'P1-8: synced handoff must include open plan steps')
  assert.ok(syncedText.includes('验证同步内容'), 'P1-8: synced handoff must include open tasks')
  assert.ok(syncedText.includes('禁止生成空壳交接单'), 'P1-8: synced handoff must include active bounds')

  // Verify pinned protection still blocks overwrite
  bus.withBoardLock(p18BoardFile, () => {
    const b = bus.loadBoard(p18BoardFile)
    b.handoff.pinned = true
    b.handoff.customText = 'PINNED_KEEP_ME'
    bus.saveBoard(b, p18BoardFile)
  })
  const viewPinned = await getChiefView(chiefDeps, p18RootId, {
    regenerate: false,
    autoSummarize: false,
    syncHandoff: true,
    _skipAutoPilotCheck: true,
  })
  assert.equal(viewPinned.handoffSyncResult?.skipped, 'pinned-by-human', 'P1-8: pinned handoff must still be skipped')
  assert.equal(bus.boardForSession(p18BoardFile).handoff.customText, 'PINNED_KEEP_ME', 'P1-8: pinned customText must stay intact')
  console.log('[P1-8 PASS] getChiefView syncHandoff passes { board, narrativeText, ... } and populates full handoff packet')
} finally {
  if (prevEnv.DSH_HOME === undefined) delete process.env.DSH_HOME
  else process.env.DSH_HOME = prevEnv.DSH_HOME
  if (prevEnv.DSH_CHIEF_DATA_DIR === undefined) delete process.env.DSH_CHIEF_DATA_DIR
  else process.env.DSH_CHIEF_DATA_DIR = prevEnv.DSH_CHIEF_DATA_DIR
  if (prevEnv.DSH_CHIEF_WALLS_FILE === undefined) delete process.env.DSH_CHIEF_WALLS_FILE
  else process.env.DSH_CHIEF_WALLS_FILE = prevEnv.DSH_CHIEF_WALLS_FILE
  fs.rmSync(tmpRoot, { recursive: true, force: true })
}
