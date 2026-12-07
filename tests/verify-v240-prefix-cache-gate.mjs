#!/usr/bin/env node
/**
 * verify-v240-prefix-cache-gate.mjs
 *
 * Regression gate for Issue #9 (KV prefix cache preservation):
 *   - K1: `systemPrompt.section('dsh-chief')` stays byte-identical across board objective/plan/log mutations
 *         (containing '## 参谋看板' anchor without dynamic board content) and returns '' for plain sessions.
 *   - K2: Active session's first `agent/pre-step` appends the digest at the tail of `decision.messages`
 *         with plugin-owned `source.kind === 'dsh-chief-digest'` (NOT `'runtime-context'`, which `dsh-agent-loop`
 *         swallows instead of appending to `session`), `source.form === 'digest'`, non-empty `source.hash`,
 *         preserves existing `decision.messages[0]` at index 0, lands in `session.append('user/message', ...)`
 *         through the `dsh-agent-loop` surface gate, and is treated as `ignored-echo` by `auto-continue`.
 *   - K3: Unchanged board on consecutive `agent/pre-step` calls does not re-inject a duplicate digest.
 *   - K4: Mutating board objective or plan triggers a fresh digest injection on the next step with a new hash.
 *   - K5: Compaction (`session/event` compact event and `tools/result` `session_compact`) invalidates the
 *         digest cache so the next step re-injects even when the board itself has not changed.
 *   - K6: Plain (unenabled) sessions experience 0-byte injection in `agent/pre-step`.
 *   - K7: Subagents mapped via `subagentRootMap` track their own digest seen key independently from lead.
 *   - K8: Reject/aborted/non-array `decision.messages` inputs pass through untouched without throwing.
 */

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG = path.resolve(__dirname, '..')

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-v240-prefix-cache-'))
const dshHome = path.join(tmpRoot, 'dsh-home')
const chiefDataDir = path.join(tmpRoot, 'chief-data')
fs.mkdirSync(dshHome, { recursive: true })
fs.mkdirSync(chiefDataDir, { recursive: true })

process.env.DSH_HOME = dshHome
process.env.DSH_CHIEF_DATA_DIR = chiefDataDir
process.env.DSH_CHIEF_WALLS_FILE = path.join(chiefDataDir, 'guard-walls.json')

function modUrl(rel) {
  return pathToFileURL(path.join(PKG, rel)).href
}

function makeMockCtx(services, handlers = new Map()) {
  return {
    get(name) {
      return Object.prototype.hasOwnProperty.call(services, name) ? services[name] : undefined
    },
    on(ev, fn) {
      if (!handlers.has(ev)) handlers.set(ev, [])
      handlers.get(ev).push(fn)
      return () => {}
    },
    effect(fn) {
      try {
        const res = typeof fn === 'function' ? fn() : null
        return typeof res === 'function' ? res : () => {}
      } catch {
        return () => {}
      }
    },
    inject(_deps, cb) {
      cb(this)
      return () => {}
    },
    provide() {},
  }
}

try {
  const storeMod = await import(modUrl('src/server/board/board-store.js'))
  const subagentMod = await import(modUrl('src/server/board/subagent-runtime.js'))
  const actionsMod = await import(modUrl('src/server/board/board-actions.js'))
  const toolsMod = await import(modUrl('src/server/core/model-tools.js'))
  const routesMod = await import(modUrl('src/server/core/api-routes.js'))
  const hooksMod = await import(modUrl('src/server/core/runtime-hooks.js'))
  const stateMod = await import(modUrl('src/server/core/chief-state.js'))
  const autoContMod = await import(modUrl('src/server/board/auto-continue.js'))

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
  }
  const bus = { hostState }
  Object.assign(bus, storeMod.createBoardStore(bus))
  Object.assign(bus, subagentMod.createSubagentRuntime(bus))
  Object.assign(bus, actionsMod.createBoardActions(bus))
  Object.assign(bus, toolsMod.createModelTools(bus))
  Object.assign(bus, routesMod.createApiRoutes(bus))
  Object.assign(bus, hooksMod.createRuntimeHooks(bus))

  const promptSections = []
  const eventHandlers = new Map()
  const services = {
    systemPrompt: {
      section(def) {
        promptSections.push(def)
        return () => {}
      },
    },
    llm: { chat: async () => ({ content: 'ok' }) },
    subprocess: { spawn: () => {} },
    tools: { register: () => () => {} },
    webServer: { register: () => () => {} },
    subagents: {
      providers: new Map(),
      rootOf: (agent) => agent.parentId ? { id: agent.parentId } : agent,
      namesOf: (agent) => agent.parentId ? { self: 'worker', parent: 'lead' } : { self: 'lead' },
      resolveName: () => null,
    },
  }

  bus.apply(makeMockCtx(services, eventHandlers))

  const chiefSec = promptSections.find(s => s && s.name === 'dsh-chief')
  assert.ok(chiefSec && typeof chiefSec.text === 'function', 'K1: dsh-chief systemPrompt.section must be registered')

  const preStepHandlers = eventHandlers.get('agent/pre-step') || []
  assert.ok(preStepHandlers.length >= 1, 'K2: agent/pre-step handler must be registered')
  const preStep = preStepHandlers[0]

  const sessionEventHandlers = eventHandlers.get('session/event') || []
  const toolsResultHandlers = eventHandlers.get('tools/result') || []
  assert.ok(sessionEventHandlers.length >= 1, 'K5: session/event handler must be registered')
  assert.ok(toolsResultHandlers.length >= 1, 'K5: tools/result handler must be registered')

  const sidActive = 'sess-k-active'
  const sidPlain = 'sess-k-plain'
  const sidChild = 'sess-k-child'
  stateMod.activateChiefSession(sidActive, { force: true })

  const boardFile = bus.boardFileFor(sidActive)
  const updateBoard = (mutator) => bus.withBoardLock(boardFile, () => {
    const b = bus.loadBoard(boardFile)
    mutator(b)
    bus.saveBoard(b, boardFile)
  })

  // K1: Static systemPrompt section across dynamic board mutations + 0-byte plain isolation
  updateBoard((b) => {
    b.objective = 'INITIAL_DYNAMIC_OBJECTIVE_ALPHA'
    b.plan = [{ text: 'STEP_ALPHA', status: 'doing' }]
    b.log = [{ at: Date.now(), by: 'agent', text: 'LOG_ENTRY_ALPHA' }]
  })
  const secPrompt1 = chiefSec.text({ agent: { id: sidActive }, session: { id: sidActive } })
  assert.ok(secPrompt1.includes('## 参谋看板'), 'K1: active section must include ## 参谋看板 anchor')
  assert.equal(secPrompt1.includes('INITIAL_DYNAMIC_OBJECTIVE_ALPHA'), false, 'K1: section must not embed dynamic objective')
  assert.equal(secPrompt1.includes('LOG_ENTRY_ALPHA'), false, 'K1: section must not embed dynamic log text')

  updateBoard((b) => {
    b.objective = 'CHANGED_DYNAMIC_OBJECTIVE_BETA'
    b.plan = [{ text: 'STEP_BETA', status: 'done' }]
    b.log.push({ at: Date.now(), by: 'agent', text: 'LOG_ENTRY_BETA' })
  })
  const secPrompt2 = chiefSec.text({ agent: { id: sidActive }, session: { id: sidActive } })
  assert.equal(secPrompt2, secPrompt1, 'K1: systemPrompt.section must remain byte-identical across board mutations')
  const realNow = Date.now
  try {
    const now = realNow()
    Date.now = () => now + 60 * 60_000
    assert.equal(chiefSec.text({ agent: { id: sidActive }, session: { id: sidActive } }), secPrompt1,
      'K1: systemPrompt.section must remain byte-identical as time advances')
  } finally {
    Date.now = realNow
  }
  assert.equal(chiefSec.text({ agent: { id: sidPlain }, session: { id: sidPlain } }), '', 'K1: plain session section must return empty string')
  console.log('[K1 PASS] Byte-identical systemPrompt anchor & plain 0-byte isolation verified')

  // K2: First active pre-step appends plugin-owned digest (`dsh-chief-digest`) after existing decision.messages
  // and survives dsh-agent-loop's `runtime-context` filter into session `user/message` persistence.
  const AGENT_LOOP_SWALLOWED_KINDS = new Set(['runtime-context'])
  const simulateDshAgentLoopAppend = (decision, hostContext) => {
    // Mirrors dsh-agent-loop/lib/index.js:873 (DSH 0.2.2-rc.5)
    const appended = []
    let contextAdmitted = false
    for (const message of decision.messages) {
      if (message?.source?.kind === 'runtime-context') {
        if (hostContext !== void 0 && !contextAdmitted) {
          appended.push({ type: 'user/message', surfaceOp: 'append', data: hostContext })
          contextAdmitted = true
        }
      } else {
        appended.push({ type: 'user/message', surfaceOp: 'append', data: message })
      }
    }
    return appended
  }

  const userMsg = { role: 'user', content: 'USER_PROMPT_FIRST' }
  const res1 = await preStep(
    { agent: { id: sidActive }, signal: new AbortController().signal },
    async () => ({ kind: 'continue', messages: [userMsg] }),
  )
  assert.equal(res1.messages.length, 2, 'K2: first pre-step must append digest message')
  assert.deepEqual(res1.messages[0], userMsg, 'K2: existing decision.messages[0] must remain at index 0')
  const digest1 = res1.messages[1]
  assert.equal(digest1.source?.kind, 'dsh-chief-digest', 'K2: digest envelope source.kind must be dsh-chief-digest')
  assert.equal(
    AGENT_LOOP_SWALLOWED_KINDS.has(digest1.source?.kind),
    false,
    'K2: digest source.kind must not be intercepted/swallowed by dsh-agent-loop',
  )
  assert.equal(digest1.source?.form, 'digest', 'K2: digest envelope source.form must be digest')
  assert.ok(typeof digest1.source?.hash === 'string' && digest1.source.hash.length > 0, 'K2: digest envelope must carry non-empty hash')
  const digest1Text = JSON.stringify(digest1.content)
  assert.ok(digest1Text.includes('## 参谋看板'), 'K2: digest content must include board header')
  assert.ok(digest1Text.includes('CHANGED_DYNAMIC_OBJECTIVE_BETA'), 'K2: digest content must include current objective')

  const sessionAppended = simulateDshAgentLoopAppend(res1, { role: 'user', source: { kind: 'runtime-context' }, content: 'HOST_CTX' })
  assert.equal(sessionAppended.length, 2, 'K2: dsh-agent-loop must append both user message and digest to session surface')
  assert.equal(sessionAppended[1].data.source?.kind, 'dsh-chief-digest', 'K2: session appended user/message must retain dsh-chief-digest kind')
  assert.ok(JSON.stringify(sessionAppended[1].data.content).includes('CHANGED_DYNAMIC_OBJECTIVE_BETA'), 'K2: session appended digest must carry live board objective')

  const acProbe = autoContMod.createAutoContinueEngine({
    createMessage: async (text, kind) => ({ role: 'user', source: { kind }, content: text }),
    getAgent: async () => null,
    isChiefStopped: () => false,
    canAutoContinue: () => ({ allowed: false }),
    resolveRootSessionId: (sid) => sid,
    onLog: () => {},
  })
  const acRes = acProbe.onSessionEvent({ id: sidActive }, sessionAppended[1])
  assert.equal(acRes?.action, 'ignored-echo', 'K2: auto-continue must treat appended dsh-chief-digest user/message as ignored-echo')
  console.log('[K2 PASS] First active pre-step appends dsh-chief-digest, lands in session user/message, and is ignored by auto-continue')

  // K3: Unchanged board on consecutive pre-step skips duplicate digest injection
  const res2 = await preStep(
    { agent: { id: sidActive }, signal: new AbortController().signal },
    async () => ({ kind: 'continue', messages: [userMsg] }),
  )
  assert.equal(res2.messages.length, 1, 'K3: unchanged board must not re-inject duplicate digest')
  assert.deepEqual(res2.messages[0], userMsg, 'K3: existing message preserved untouched')
  console.log('[K3 PASS] Unchanged board suppresses duplicate digest injection')

  // K4: Mutating board objective/plan triggers fresh digest with a distinct hash
  updateBoard((b) => {
    b.objective = 'UPDATED_OBJECTIVE_GAMMA'
    b.plan = [{ text: 'STEP_GAMMA', status: 'doing' }]
  })
  const res3 = await preStep(
    { agent: { id: sidActive }, signal: new AbortController().signal },
    async () => ({ kind: 'continue', messages: [userMsg] }),
  )
  assert.equal(res3.messages.length, 2, 'K4: changed board must inject updated digest')
  const digest3 = res3.messages[1]
  assert.equal(digest3.source?.kind, 'dsh-chief-digest')
  assert.notEqual(digest3.source?.hash, digest1.source?.hash, 'K4: updated digest hash must change')
  assert.ok(JSON.stringify(digest3.content).includes('UPDATED_OBJECTIVE_GAMMA'), 'K4: updated digest must reflect new objective')
  console.log('[K4 PASS] Board mutation triggers fresh digest injection with updated hash')

  // K5: Compaction invalidates digest cache so next step re-injects even without board changes
  for (const fn of sessionEventHandlers) {
    fn({ id: sidActive }, { type: 'session/compacted', data: {} })
  }
  const resAfterCompactEv = await preStep(
    { agent: { id: sidActive }, signal: new AbortController().signal },
    async () => ({ kind: 'continue', messages: [userMsg] }),
  )
  assert.equal(resAfterCompactEv.messages.length, 2, 'K5: session/event compact must invalidate digest cache and re-inject')

  for (const fn of toolsResultHandlers) {
    fn({ name: 'session_compact', agent: { id: sidActive }, arguments: {} }, { isError: false, content: 'ok' })
  }
  const resAfterCompactTool = await preStep(
    { agent: { id: sidActive }, signal: new AbortController().signal },
    async () => ({ kind: 'continue', messages: [userMsg] }),
  )
  assert.equal(resAfterCompactTool.messages.length, 2, 'K5: tools/result session_compact must invalidate digest cache and re-inject')
  console.log('[K5 PASS] Compaction events invalidate digest cache for immediate re-injection')

  // K6: Plain unenabled session gets 0-byte injection
  const plainDecision = { kind: 'continue', messages: [userMsg] }
  const resPlain = await preStep(
    { agent: { id: sidPlain }, signal: new AbortController().signal },
    async () => plainDecision,
  )
  assert.strictEqual(resPlain, plainDecision, 'K6: plain session pre-step must return original decision untouched')
  console.log('[K6 PASS] Plain session 0-byte isolation in pre-step verified')

  // K7: Subagent tracks digest deduplication independently of lead
  hostState.subagentRootMap.set(sidChild, sidActive)
  const childSession = { id: 'sess-k-child-surface' }
  const childAgent = { id: sidChild, parentId: sidActive, session: childSession }
  const resChild = await preStep(
    { agent: childAgent, signal: new AbortController().signal },
    async () => ({ kind: 'continue', messages: [userMsg] }),
  )
  assert.equal(resChild.messages.length, 2, 'K7: child subagent first step must still receive root board digest after lead')
  assert.equal(resChild.messages[1].source?.kind, 'dsh-chief-digest')
  assert.ok(JSON.stringify(resChild.messages[1].content).includes('UPDATED_OBJECTIVE_GAMMA'))
  const resChild2 = await preStep(
    { agent: childAgent, signal: new AbortController().signal },
    async () => ({ kind: 'continue', messages: [userMsg] }),
  )
  assert.equal(resChild2.messages.length, 1, 'K7: child subagent second unchanged step suppresses duplicate digest')
  for (const fn of sessionEventHandlers) {
    fn({ id: 'sess-k-unrelated' }, { type: 'session/compacted', data: {} })
  }
  const stepFor = (agent) => preStep({ agent }, async () => ({ kind: 'continue', messages: [userMsg] }))
  assert.equal((await stepFor(childAgent)).messages.length, 1, 'K7: unrelated compaction must preserve the child digest cache')

  for (const fn of sessionEventHandlers) {
    fn(childSession, { type: 'session/compacted', data: {} })
  }
  assert.equal((await stepFor(childAgent)).messages.length, 2, 'K7: compact event with a different session ID must re-inject the child digest')
  assert.equal((await stepFor({ id: sidActive })).messages.length, 1, 'K7: child compaction must preserve the lead digest cache')
  for (const fn of toolsResultHandlers) {
    fn({ name: 'session_compact', agent: childAgent, arguments: {} }, { isError: false, content: 'ok' })
  }
  assert.equal((await stepFor(childAgent)).messages.length, 2, 'K7: compact tool result must re-inject the child digest')
  console.log('[K7 PASS] Subagent deduplication and targeted compaction with distinct IDs verified')

  // K8: Reject / aborted / non-array messages guardrails
  const rejectDec = { kind: 'reject', messages: [userMsg] }
  assert.strictEqual(
    await preStep({ agent: { id: sidActive }, signal: new AbortController().signal }, async () => rejectDec),
    rejectDec,
    'K8: reject decision must pass through untouched',
  )
  const ac = new AbortController()
  ac.abort()
  const abortDec = { kind: 'continue', messages: [userMsg] }
  assert.strictEqual(
    await preStep({ agent: { id: sidActive }, signal: ac.signal }, async () => abortDec),
    abortDec,
    'K8: aborted signal must pass through untouched',
  )
  const badMsgsDec = { kind: 'continue', messages: 'not-an-array' }
  assert.strictEqual(
    await preStep({ agent: { id: sidActive }, signal: new AbortController().signal }, async () => badMsgsDec),
    badMsgsDec,
    'K8: non-array decision.messages must pass through untouched',
  )
  console.log('[K8 PASS] Reject, aborted, and non-array guardrails verified')
  console.log('V240_PREFIX_CACHE_GATE OK (checks=K1-K8)')
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true })
}
