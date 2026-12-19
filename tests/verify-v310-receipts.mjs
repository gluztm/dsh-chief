import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createTurnReceipts } from '../src/server/board/turn-receipts.js'
const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-v310-'))
process.env.DSH_HOME = cwd
process.env.DSH_CHIEF_DATA_DIR = path.join(cwd, 'chief')
process.env.DSH_CHIEF_WALLS_FILE = path.join(cwd, 'walls.json')
const state = await import('../src/server/core/chief-state.js')
const { deliverCrossMessage } = await import('../src/server/core/chief-network.js')
const { handleMissions } = await import('../src/server/core/api-handlers-v300.js')
const { createBoardStore } = await import('../src/server/board/board-store.js')
const { createMissionStore } = await import('../src/server/board/mission-store.js')
const { createSubagentRuntime } = await import('../src/server/board/subagent-runtime.js')
const { createModelTools } = await import('../src/server/core/model-tools.js')
const deps = { hostState: { subagentRootMap: new Map(), subagentTreeCache: new Map(), dormantTitleCache: new Map(),
  detectedHarnessProviders: new Map(), activeBubbleRuns: new Map(), recentBubbleRuns: [], liveToolActivity: new Map() } }
Object.assign(deps, createBoardStore(deps))
Object.assign(deps, createMissionStore(deps))
Object.assign(deps, createSubagentRuntime(deps))
deps.receipts = createTurnReceipts(deps)
const owner = 'sess-owner', a = 'sess-alpha', b = 'sess-beta'
const ids = [owner, a, b]
const incoming = []
const agents = new Map(ids.map(id => [id, { id, status: 'idle', session: { id, header: { title: id, cwd } },
  followup: msg => { incoming.push({ id, msg }) } }]))
const services = {
  agents: { get: id => agents.get(id), list: () => [...agents.values()] },
  sessionController: { resolveAgent: async id => ({ agent: agents.get(id) }) },
  sessionTitle: { get: s => ({ title: s.header.title }) },
  workingDirectory: { defaultDirectory: cwd, get: () => cwd },
  workspaceRegistry: { list: () => [{ id: 'ws', path: cwd, sessionIds: ids, updatedAt: Date.now() }], archivedSessionIds: [] },
  subagents: { rootOf: ag => ({ id: ag.id }), namesOf: () => ({ self: 'lead' }), listDescendants: async () => [], resolveName: async () => '' },
}
const runtime = { get: name => services[name] }
deps.hostState.activeRuntime = runtime
for (const id of ids) state.activateChiefSession(id, { force: true })
for (const target of [a, b]) {
  state.setPeerLink(owner, target, true)
  const result = await deliverCrossMessage(deps.makeChiefDeps(runtime), {
    fromSession: owner, target, text: 'Review compatibility', mode: 'followup',
    envelopeKind: 'execution_request', taskId: target, recordBoardLog: false,
  })
  assert(result.deliveredPhysical, JSON.stringify(result))
}
assert.equal(incoming.length, 2)
const scope = deps.makeChiefDeps(runtime).decisionScope
assert.notEqual(scope(a, a), scope(b, b), 'unknown write domains stay separate')
for (const worker of [a, b]) {
  const file = deps.boardFileFor(worker)
  const board = deps.loadBoard(file)
  board.tasks = [worker, worker + '-next', worker + '-other'].map(id => ({
    id, title: 'Review', status: 'doing', writeScopes: [id.endsWith('-other') ? 'lib' : 'src'],
  }))
  deps.saveBoard(board, file)
}
assert.notEqual(scope(a, a), scope(b, b + '-other'))
assert.equal(scope(a, a), scope(b, b))
const ask = id => deps.receipts.ask(id, cwd, { taskId: id, decisionKey: 'compat.v1', question: 'Keep old API?' }, scope)
const tool = createModelTools(deps).advisorTool(runtime)
const request = { mode: 'request_support', category: 'decision', taskId: a, decisionKey: 'compat.v1', question: 'Keep old API?' }
const response = await tool.execute(request, { agent: agents.get(a) })
assert(response.ok, JSON.stringify(response))
const q = response.questionId
assert(q)
assert.equal(ask(a), q)
assert.equal(ask(b), q)
assert.equal(deps.receipts.summary(owner).question.count, 2)
assert.equal(deps.receipts.ask(a, os.tmpdir(), { taskId: a, decisionKey: 'compat.v1', question: 'Keep old API?' }, scope), null)
assert.equal(deps.receipts.ask(b, cwd, { taskId: a, decisionKey: 'compat.v1', question: 'Keep old API?' }, scope), null)
const answer = async (op, id, text) => {
  let result
  await handleMissions({ deps, runtime, makeChiefDeps: deps.makeChiefDeps,
    sendJson: (_, status, data) => { result = { status, data } }, requirePost: () => true,
    readBody: () => ({ op, id, text, session: owner }), resolveBoundRootSid: sid => sid }, {}, {})
  return result
}
deps.receipts = createTurnReceipts(deps)
assert.equal(deps.receipts.summary(owner).question.count, 2)
const duplicate = await deliverCrossMessage(deps.makeChiefDeps(runtime), {
  fromSession: owner, target: a, text: 'Retry', mode: 'followup',
  envelopeKind: 'execution_request', taskId: a, recordBoardLog: false,
})
assert.equal(duplicate.ok, false)
assert.equal(incoming.length, 2)
const first = await answer('answer', q, 'Keep compatibility')
assert.equal(first.data.sent, 2, JSON.stringify(first))
assert.equal((await answer('answer', q, 'Duplicate')).status, 409)
assert.deepEqual(incoming.slice(2).map(r => r.id).sort(), [a, b])
const event = (sid, type, data = {}) => deps.receipts.observe(sid, sid, { type, data }, cwd)
const start = sid => event(sid, 'turn/start')
const end = sid => event(sid, 'turn/end', { reason: { kind: 'completed' } })
const check = (sid, command, exitCode) => {
  event(sid, 'tool/call', { name: 'bash', callId: command, arguments: { command } })
  event(sid, 'tool/result', { message: { toolCallId: command }, result: { exitCode } })
}
start(a)
check(a, 'npm test', 1)
check(a, 'npm run lint', 0)
end(a)
start(b)
check(b, 'npm test', 0)
end(b)
const results = () => deps.receipts.summary(owner).results.sort((x, y) => x.task.localeCompare(y.task)).map(r => r.status)
assert.deepEqual(results(), ['failed', 'passed'])
start(owner)
event(owner, 'tool/call', { name: 'multi_edit', callId: 'w', arguments: { edits: [{ path: 'a/index.js' }, { path: 'b/index.js' }] } })
event(owner, 'tool/result', { message: { toolCallId: 'w', isError: false } })
end(owner)
assert.deepEqual(results(), ['failed', 'stale'])
const latest = deps.receipts.summary(owner).latest
assert.deepEqual(latest.written, ['a/index.js', 'b/index.js'])
const note = '保留兼容层'.repeat(180)
const revision = await answer('revision', latest.id, note)
assert.equal(revision.data.sent, 1, JSON.stringify(revision))
assert(JSON.stringify(incoming.at(-1)).includes(note))
assert.equal((await answer('revision', latest.id, note)).status, 409)
const file = path.join(cwd, 'chief', 'receipts', owner + '.jsonl')
assert(fs.readFileSync(file, 'utf8').includes(note))
fs.appendFileSync(file, '{"incomplete":')
start(owner)
check(owner, 'npm test', 0)
end(owner)
assert.equal(deps.receipts.summary(owner).latest.status, 'passed')
deps.receipts = createTurnReceipts(deps)
assert.equal(deps.receipts.summary(owner).latest.status, 'unknown')
assert.equal((await answer('answer', q, 'Duplicate')).status, 409)
console.log('PASS 2 cross-window requests → 1 decision → 2 deliveries, restart replay, partial line, per-check status, shared workspace stale, 900-character rework')
for (const id of [a, b]) {
  const claim = deps.receipts.claim(owner, id, id + '-next', cwd)
  deps.receipts.assigned(claim)
  assert(deps.receipts.ask(id, cwd, { ...request, taskId: id + '-next' }, scope))
}
const next = deps.receipts.summary(owner).question
const previous = deps.getSessionBinding
deps.getSessionBinding = sid => sid === a ? { ...previous(sid), retired: true } : previous(sid)
const sent = []
const partial = await deps.receipts.respond(owner, { op: 'answer', id: next.id, text: 'keep' }, scope,
  async target => { sent.push(target.worker.sid); throw new Error('timeout') })
assert.deepEqual(sent, [b])
assert.deepEqual(partial, { ok: true, sent: 0, expected: 2 })
assert.equal((await answer('answer', next.id, 'retry')).status, 409)
assert.equal(deps.receipts.summary(owner).delivery.sent, 0)
assert.equal(deps.receipts.summary(a), null)
console.log('PASS retired worker exclusion, uncertain delivery visible, no blind resends')
const { exportChiefBundle } = await import('../src/server/extensions/portability-bundle.js')
const { parseZipBuffer } = await import('../src/server/extensions/portability-zip.js')
const diagnostic = exportChiefBundle(deps, { sessionId: owner, mode: 'diagnostics' })
const entries = parseZipBuffer(Buffer.from(diagnostic.base64, 'base64'))
const diag = JSON.parse(entries.get('runtime/runtime-status.json').toString())
assert.equal(diag.receiptStats.unconfirmed, 2)
for (const [name, data] of entries) {
  assert(!name.startsWith('receipts/'))
  assert(!data.toString().includes('保留兼容层'))
  assert(!data.toString().includes('Keep old API?'))
}
console.log('PASS runtime counters only, no decisions or annotations exported')
deps.getSessionBinding = previous
start(owner)
check(owner, 'npm test', 1)
end(owner)
start(owner)
check(owner, 'npm run lint', 0)
end(owner)
assert.equal(deps.receipts.summary(owner).latest.status, 'failed')
start(owner)
event(owner, 'tool/call', { callId: 'tests', name: 'bash', arguments: { command: 'npm test' } })
event(owner, 'tool/call', { callId: 'edit', name: 'str_replace_editor', arguments: { command: 'insert', path: 'edit.js' } })
event(owner, 'tool/result', { message: { toolCallId: 'tests' } })
event(owner, 'tool/result', { message: { toolCallId: 'edit' } })
event(owner, 'tool/result', { callId: 'tests', result: { exitCode: 0 } })
end(owner)
assert.equal(deps.receipts.summary(owner).latest.status, 'stale')
start(owner)
check(owner, 'npm run lint', 0)
event(owner, 'tool/call', { callId: 'gate', name: 'bash', arguments: { command: 'npm test' } })
event(owner, 'tool/result', { message: { toolCallId: 'gate' } })
event(owner, 'tool/result', { callId: 'gate', result: { exitCode: 0 } })
end(owner)
assert.equal(deps.receipts.summary(owner).latest.status, 'passed')
assert.equal(deps.receipts.ask(a,cwd,{...request,question:'授予写权限'},scope), null)
assert.equal(deps.receipts.ask(a,cwd,{...request,question:'Bearer sk-'+'x'.repeat(40)},scope), null)
assert.equal(deps.receipts.settle(a, a+'-next', 'cancelled'), true)
assert.equal(deps.receipts.settle(b, b+'-next', 'completed'), true)
start(b)
check(b, 'npm test', 1)
end(b)
assert.equal(results()[1], 'failed')
const waiting = ask(b)
assert(waiting)
assert.equal(deps.receipts.settle(b, b, 'cancelled'), true)
assert.equal((await answer('answer', waiting, 'late')).status, 409)
start(a)
assert.equal(deps.receipts.settle(a, a, 'completed'), true)
check(a, 'npm test', 1)
end(a)
assert.equal(results()[0], 'failed')
await state.updateChiefConfig({session:a,emergencyStopIntervention:true})
const blocked = await deliverCrossMessage(deps.makeChiefDeps(runtime), {
  fromSession: owner, target: a, text: 'must not reach', mode: 'followup',
  envelopeKind: 'execution_request', taskId: 'stopped-peer', recordBoardLog: false,
})
assert.equal(blocked.ok,false)
assert.equal(incoming.length,5)
console.log('PASS cross-turn failure, interleaved calls, dual result order, late failure, cancelled question, secrets and stopped peer')

const lead = 'lead-two'
for (const worker of ['one', 'two', 'three']) {
  deps.receipts.assigned(deps.receipts.claim(lead, worker, worker, cwd))
  if (worker === 'two') {
    start(worker)
    check(worker, 'npm test', 1)
    end(worker)
    assert.equal(deps.receipts.summary(lead).peerStatus, 'failed')
  }
  start(worker)
  check(worker, 'npm test', 0)
  assert(deps.receipts.settle(worker, worker, 'completed'))
  end(worker)
}
const report = deps.receipts.summary(lead)
assert.equal(report.total, 3)
assert.equal(report.question, undefined)
assert.equal(report.peerStatus, 'passed')
for (const worker of ['left', 'right']) {
  const dir = path.join(cwd, worker)
  deps.receipts.assigned(deps.receipts.claim(lead, worker, worker, dir))
  assert.equal(deps.receipts.ask(worker, dir, { ...request, taskId: worker, question: '申请写权限' }, () => 'same'), null)
  assert(deps.receipts.ask(worker, dir, { ...request, taskId: worker }, () => 'same'))
}
assert.equal(deps.receipts.summary(lead).question.count, 1)
assert(deps.receipts.claim(lead, 'timeout', 'job', cwd))
deps.receipts = createTurnReceipts(deps)
assert.equal(deps.receipts.summary(lead).unconfirmed, 1)
assert.equal(deps.receipts.claim(lead, 'timeout', 'job', cwd), null)
console.log('PASS three simulated tasks with retry, separate workspaces, permission exclusion, unconfirmed dispatch after restart')
