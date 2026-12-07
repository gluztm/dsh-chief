#!/usr/bin/env node
/**
 * verify-v240-prefix-cache-gate.mjs
 *
 * Regression gate for Issue #9 / PR #10 (KV prefix cache preservation & clock jitter hardening):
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
 *   - K7: Subagents mapped via `subagentRootMap` track their own digest seen key independently from lead,
 *         including when `agent.id !== agent.session.id`.
 *   - K8: Reject/aborted/non-array `decision.messages` inputs pass through untouched without throwing.
 *   - K9: Advancing wall clock (+15m / +29m) on aged todo/cursor must NOT cause minute/hour hash churn or
 *         premature reinjection, and `turn-digest` skips `dsh-chief-digest` messages cleanly.
 *   - K10: ADR-02 dual-condition fallback reinjection (`>= 30min OR >= 25 steps`) fires ONLY on non-empty boards
 *          (and resets cleanly afterward), while empty boards never trigger periodic fallback.
 *   - K11: Real LRU eviction preserves an actively refreshed lead key while evicting older entries > 256.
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

const prevEnv = {
  DSH_HOME: process.env.DSH_HOME,
  DSH_CHIEF_DATA_DIR: process.env.DSH_CHIEF_DATA_DIR,
  DSH_CHIEF_WALLS_FILE: process.env.DSH_CHIEF_WALLS_FILE,
}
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
  const turnDigestMod = await import(modUrl('src/server/core/turn-digest.js'))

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
      rootOf: (agent) => (agent.parentId ? { id: agent.parentId } : agent),
      namesOf: (agent) => (agent.parentId ? { self: 'worker', parent: 'lead' } : { self: 'lead' }),
      resolveName: () => null,
    },
  }

  bus.apply(makeMockCtx(services, eventHandlers))

  const chiefSec = promptSections.find(s => s && s.name === 'dsh-chief')
  assert.ok(chiefSec && typeof chiefSec.text === 'function', 'K1: dsh-chief systemPrompt.section must be registered')
  assert.equal(chiefSec.interpolate, false, 'K1: dsh-chief systemPrompt.section must disable variable interpolation')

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
    async () => ({ kind: 'enter', messages: [userMsg] }),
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
    async () => ({ kind: 'enter', messages: [userMsg] }),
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
    async () => ({ kind: 'enter', messages: [userMsg] }),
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
    async () => ({ kind: 'enter', messages: [userMsg] }),
  )
  assert.equal(resAfterCompactEv.messages.length, 2, 'K5: session/event compact must invalidate digest cache and re-inject')

  for (const fn of toolsResultHandlers) {
    fn({ name: 'session_compact', agent: { id: sidActive }, arguments: {} }, { isError: false, content: 'ok' })
  }
  const resAfterCompactTool = await preStep(
    { agent: { id: sidActive }, signal: new AbortController().signal },
    async () => ({ kind: 'enter', messages: [userMsg] }),
  )
  assert.equal(resAfterCompactTool.messages.length, 2, 'K5: tools/result session_compact must invalidate digest cache and re-inject')
  console.log('[K5 PASS] Compaction events invalidate digest cache for immediate re-injection')

  // K6: Plain unenabled session gets 0-byte injection
  const plainDecision = { kind: 'enter', messages: [userMsg] }
  const resPlain = await preStep(
    { agent: { id: sidPlain }, signal: new AbortController().signal },
    async () => plainDecision,
  )
  assert.strictEqual(resPlain, plainDecision, 'K6: plain session pre-step must return original decision untouched')
  console.log('[K6 PASS] Plain session 0-byte isolation in pre-step verified')

  // K7: Subagent tracks digest deduplication independently of lead & handles agent.id !== session.id
  hostState.subagentRootMap.set(sidChild, sidActive)
  const childSession = { id: 'sess-k-child-surface' }
  const childAgent = { id: sidChild, parentId: sidActive, session: childSession }
  const resChild = await preStep(
    { agent: childAgent, signal: new AbortController().signal },
    async () => ({ kind: 'enter', messages: [userMsg] }),
  )
  assert.equal(resChild.messages.length, 2, 'K7: child subagent first step must still receive root board digest after lead')
  assert.equal(resChild.messages[1].source?.kind, 'dsh-chief-digest')
  assert.ok(JSON.stringify(resChild.messages[1].content).includes('UPDATED_OBJECTIVE_GAMMA'))
  const resChild2 = await preStep(
    { agent: childAgent, signal: new AbortController().signal },
    async () => ({ kind: 'enter', messages: [userMsg] }),
  )
  assert.equal(resChild2.messages.length, 1, 'K7: child subagent second unchanged step suppresses duplicate digest')
  for (const fn of sessionEventHandlers) {
    fn({ id: 'sess-k-unrelated' }, { type: 'session/compacted', data: {} })
  }
  const stepFor = (agent) => preStep({ agent }, async () => ({ kind: 'enter', messages: [userMsg] }))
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
  const abortDec = { kind: 'enter', messages: [userMsg] }
  assert.strictEqual(
    await preStep({ agent: { id: sidActive }, signal: ac.signal }, async () => abortDec),
    abortDec,
    'K8: aborted signal must pass through untouched',
  )
  const badMsgsDec = { kind: 'enter', messages: 'not-an-array' }
  assert.strictEqual(
    await preStep({ agent: { id: sidActive }, signal: new AbortController().signal }, async () => badMsgsDec),
    badMsgsDec,
    'K8: non-array decision.messages must pass through untouched',
  )
  console.log('[K8 PASS] Reject, aborted, and non-array guardrails verified')

  // K9: Clock stability (no minute/hour hash churn within <30m window) & turn-digest exclusion
  const sidK9 = 'sess-k9-clock'
  stateMod.activateChiefSession(sidK9, { force: true })
  const k9BoardFile = bus.boardFileFor(sidK9)
  const savedDateNow = Date.now
  const k9NowBase = savedDateNow()
  let k9InitialHash = ''
  try {
    Date.now = () => k9NowBase
    bus.withBoardLock(k9BoardFile, () => {
      const b = bus.loadBoard(k9BoardFile)
      b.objective = 'K9_STABLE_CLOCK_OBJECTIVE'
      b.tasks = [{ id: 'tk9', title: '等待处理旧任务', status: 'todo', at: k9NowBase - 15 * 60_000 }]
      b.cursor = { step: '停滞断点', next: '继续执行', at: new Date(k9NowBase - 3 * 3600_000).toISOString() }
      bus.saveBoard(b, k9BoardFile)
    })
    const k9First = await preStep(
      { agent: { id: sidK9 }, signal: new AbortController().signal },
      async () => ({ kind: 'enter', messages: [userMsg] }),
    )
    assert.equal(k9First.messages.length, 2, 'K9: board with aged todo & cursor injects once')
    k9InitialHash = k9First.messages[1].source?.hash || ''
    const k9Txt = JSON.stringify(k9First.messages[1].content)
    assert.ok(k9Txt.includes('停留超过 10 分钟'), 'K9: aged todo warning present with stable copy')
    assert.ok(k9Txt.includes('停留超过 2 小时'), 'K9: aged cursor warning present with stable copy')
    assert.equal(k9Txt.includes('15 分钟'), false, 'K9: must not embed fluctuating minute count')
    assert.equal(k9Txt.includes('3 小时'), false, 'K9: must not embed fluctuating hour count')

    Date.now = () => k9NowBase + 15 * 60_000
    const k9Plus15m = await preStep(
      { agent: { id: sidK9 }, signal: new AbortController().signal },
      async () => ({ kind: 'enter', messages: [userMsg] }),
    )
    assert.equal(k9Plus15m.messages.length, 1, 'K9: advancing clock +15m must NOT cause minute hash churn')

    Date.now = () => k9NowBase + 29 * 60_000
    const k9Plus29m = await preStep(
      { agent: { id: sidK9 }, signal: new AbortController().signal },
      async () => ({ kind: 'enter', messages: [userMsg] }),
    )
    assert.equal(k9Plus29m.messages.length, 1, 'K9: advancing clock +29m must NOT trigger premature reinjection')
  } finally {
    Date.now = savedDateNow
  }

  const advisorMockMsgs = [
    { id: 'u-1', role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '真实用户问题' }] },
    { id: 'd-1', role: 'user', source: { kind: 'dsh-chief-digest', form: 'digest' }, content: [{ type: 'text', text: '## 参谋看板\n不应被当作用户回合' }] },
    { id: 'a-1', role: 'assistant', content: [{ type: 'text', text: '收到，正在处理' }] },
  ]
  const tdOut = turnDigestMod.extractLatestTurnDigest({ id: sidActive, session: { deriveMessages: () => advisorMockMsgs } }, 0)
  assert.equal(tdOut.turnNumber, 1, 'K9: dsh-chief-digest must not inflate user turnNumber')
  assert.equal(tdOut.text.includes('## 参谋看板'), false, 'K9: dsh-chief-digest must not pollute advisor turn digest')
  console.log('[K9 PASS] Clock stability (+15m/+29m zero churn) & advisor turn-digest exclusion verified')

  // K10: ADR-02 dual-condition fallback reinjection (>= 30min OR >= 25 steps, non-empty board only)
  try {
    // 10a: Time fallback at +30m on non-empty board, then suppressed at +31m
    Date.now = () => k9NowBase + 30 * 60_000
    const k10TimeHit = await preStep(
      { agent: { id: sidK9 }, signal: new AbortController().signal },
      async () => ({ kind: 'enter', messages: [userMsg] }),
    )
    assert.equal(k10TimeHit.messages.length, 2, 'K10a: >= 30min on non-empty board triggers ADR-02 fallback reinject')
    assert.equal(k10TimeHit.messages[1].source?.kind, 'dsh-chief-digest')
    assert.equal(k10TimeHit.messages[1].source?.hash, k9InitialHash, 'K10a: time fallback reinjects same stable hash')

    Date.now = () => k9NowBase + 31 * 60_000
    const k10TimeReset = await preStep(
      { agent: { id: sidK9 }, signal: new AbortController().signal },
      async () => ({ kind: 'enter', messages: [userMsg] }),
    )
    assert.equal(k10TimeReset.messages.length, 1, 'K10a: step right after 30m fallback suppresses duplicate')

    // 10b: Step fallback at 25 steps on non-empty board with fixed clock, then suppressed on next step
    const sidK10Steps = 'sess-k10-steps'
    stateMod.activateChiefSession(sidK10Steps, { force: true })
    const k10StepsBoardFile = bus.boardFileFor(sidK10Steps)
    Date.now = () => k9NowBase
    bus.withBoardLock(k10StepsBoardFile, () => {
      const b = bus.loadBoard(k10StepsBoardFile)
      b.objective = 'K10_STEPS_OBJECTIVE'
      bus.saveBoard(b, k10StepsBoardFile)
    })
    const k10Step1 = await preStep(
      { agent: { id: sidK10Steps }, signal: new AbortController().signal },
      async () => ({ kind: 'enter', messages: [userMsg] }),
    )
    assert.equal(k10Step1.messages.length, 2, 'K10b: first step injects digest on non-empty board')
    const k10StepHash = k10Step1.messages[1].source?.hash

    for (let s = 2; s <= 25; s += 1) {
      const skip = await preStep(
        { agent: { id: sidK10Steps }, signal: new AbortController().signal },
        async () => ({ kind: 'enter', messages: [userMsg] }),
      )
      assert.equal(skip.messages.length, 1, `K10b: step ${s} (< 25 steps since digest) must stay deduplicated`)
    }

    const k10Step26 = await preStep(
      { agent: { id: sidK10Steps }, signal: new AbortController().signal },
      async () => ({ kind: 'enter', messages: [userMsg] }),
    )
    assert.equal(k10Step26.messages.length, 2, 'K10b: step 26 (25 steps since digest) triggers ADR-02 step fallback')
    assert.equal(k10Step26.messages[1].source?.kind, 'dsh-chief-digest')
    assert.equal(k10Step26.messages[1].source?.hash, k10StepHash, 'K10b: step fallback reinjects same digest hash')

    const k10Step27 = await preStep(
      { agent: { id: sidK10Steps }, signal: new AbortController().signal },
      async () => ({ kind: 'enter', messages: [userMsg] }),
    )
    assert.equal(k10Step27.messages.length, 1, 'K10b: step right after step fallback resets counter and suppresses')

    // 10c: Empty board must NOT trigger time (>=30m) or step (>=25) fallback reinjection
    const sidK10Empty = 'sess-k10-empty'
    stateMod.activateChiefSession(sidK10Empty, { force: true })
    const k10EmptyFirst = await preStep(
      { agent: { id: sidK10Empty }, signal: new AbortController().signal },
      async () => ({ kind: 'enter', messages: [userMsg] }),
    )
    assert.equal(k10EmptyFirst.messages.length, 2, 'K10c: empty board still injects initial baseline digest once')

    for (let s = 2; s <= 30; s += 1) {
      Date.now = () => k9NowBase + s * 5 * 60_000
      const emptyFollow = await preStep(
        { agent: { id: sidK10Empty }, signal: new AbortController().signal },
        async () => ({ kind: 'enter', messages: [userMsg] }),
      )
      assert.equal(emptyFollow.messages.length, 1, `K10c: empty board step ${s} must NEVER trigger ADR-02 fallback`)
    }
    console.log('[K10 PASS] ADR-02 dual-condition fallback (>=30m / >=25 steps on non-empty board, empty exempt) verified')
  } finally {
    Date.now = savedDateNow
  }

  // K11: True LRU eviction keeps actively touched lead while evicting cold entries beyond 256
  stateMod.mutateChiefState((st) => {
    for (let i = 0; i < 260; i += 1) {
      const ws = stateMod.ensureWorkspace(st, `sess-lru-${i}`)
      ws.config = { ...stateMod.resolveWorkspaceConfig(st, `sess-lru-${i}`), sessionEnabled: true }
    }
  })
  for (let i = 0; i < 130; i += 1) {
    await preStep({ agent: { id: `sess-lru-${i}` }, signal: new AbortController().signal }, async () => ({ kind: 'enter', messages: [userMsg] }))
  }
  // Touch sidActive again (unchanged board -> refreshes LRU position without duplicate message)
  const resTouch = await preStep({ agent: { id: sidActive }, signal: new AbortController().signal }, async () => ({ kind: 'enter', messages: [userMsg] }))
  assert.equal(resTouch.messages.length, 1, 'K11: LRU refresh step must not re-inject unchanged digest')
  for (let i = 130; i < 260; i += 1) {
    await preStep({ agent: { id: `sess-lru-${i}` }, signal: new AbortController().signal }, async () => ({ kind: 'enter', messages: [userMsg] }))
  }
  assert.ok(hostState.digestSeenByAgent.size <= 256, 'K11: digestSeenByAgent must stay bounded within max size')
  assert.equal(hostState.digestSeenByAgent.has(sidActive), true, 'K11: actively refreshed sidActive must survive LRU eviction')
  assert.equal(hostState.digestSeenByAgent.has('sess-lru-0'), false, 'K11: coldest untouched agent entry must be evicted')
  console.log('[K11 PASS] True LRU cache eviction preserves active lead and trims stale entries')

  console.log('V240_PREFIX_CACHE_GATE OK (checks=K1-K11)')
} finally {
  if (prevEnv.DSH_HOME === undefined) delete process.env.DSH_HOME
  else process.env.DSH_HOME = prevEnv.DSH_HOME
  if (prevEnv.DSH_CHIEF_DATA_DIR === undefined) delete process.env.DSH_CHIEF_DATA_DIR
  else process.env.DSH_CHIEF_DATA_DIR = prevEnv.DSH_CHIEF_DATA_DIR
  if (prevEnv.DSH_CHIEF_WALLS_FILE === undefined) delete process.env.DSH_CHIEF_WALLS_FILE
  else process.env.DSH_CHIEF_WALLS_FILE = prevEnv.DSH_CHIEF_WALLS_FILE
  try {
    fs.rmSync(tmpRoot, { recursive: true, force: true })
  } catch {}
}
