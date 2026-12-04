#!/usr/bin/env node
/**
 * verify-v240-advisor-evolution-gate.mjs
 *
 * Regression gate for dsh-chief v2.4.0 Advisor Evolution:
 *   - E1: Three-tier advisor config persistence (__none__, global pause, context tiers, vision, version 2.4.0)
 *   - E2: Standalone `chief_advisor` tool (consult + request_support), stripUndefinedDeep, pre-execute bypass, 0-byte isolation
 *   - E3: Runtime consult controls (AbortController cancel without route blacklist, 5-min timeout 300_000, truncated mark, fail-open)
 *   - E4: Configurable context window tiers (compact/standard/wide) & multimodal image extraction + vision fallback
 *   - E5: Positive `support_request` channel (L0 queued, skips auto-runner, unblock_rule pauses wall + notifies @lead)
 *   - E6: `switch_model` single-session fix, `approval/request` & `user-questions/request` wait tracking, HTTP `?advisorOnly=1` & `/advisor`
 *   - E7: Client UI (`AdvisorTurnTail` 0s/15s/35s/done/aborted/truncated, `conversation.chat.turnTail`, pickers, settings, shell)
 */

import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { EventEmitter } from 'node:events'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG = path.resolve(__dirname, '..')
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-v240-gate-'))
const prevEnv = {
  DSH_HOME: process.env.DSH_HOME,
  HOME: process.env.HOME,
  USERPROFILE: process.env.USERPROFILE,
}

process.env.DSH_HOME = tmpRoot
process.env.HOME = tmpRoot
process.env.USERPROFILE = tmpRoot

function modUrl(rel) {
  return pathToFileURL(path.join(PKG, rel)).href
}

function hasUndefinedDeep(val) {
  if (val === undefined) return true
  if (val === null || typeof val !== 'object') return false
  if (Array.isArray(val)) return val.some(hasUndefinedDeep)
  return Object.values(val).some(hasUndefinedDeep)
}

function findNode(node, pred) {
  if (!node || typeof node !== 'object') return null
  if (Array.isArray(node)) {
    for (const c of node) {
      const hit = findNode(c, pred)
      if (hit) return hit
    }
    return null
  }
  if (pred(node)) return node
  if (node.props && node.props.children !== undefined) return findNode(node.props.children, pred)
  return null
}

function nodeText(node) {
  if (node == null) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(nodeText).join('')
  if (typeof node === 'object' && node.props && node.props.children !== undefined) return nodeText(node.props.children)
  return ''
}

try {
  // Ensure clean DSH workspace cwd for guard-wall tests
  const wsCwd = path.join(tmpRoot, 'proj')
  fs.mkdirSync(wsCwd, { recursive: true })

  // =========================================================================
  // E1: Three-Tier Config Persistence & v2.4.0 Version Alignment
  // =========================================================================
  const pkgJson = JSON.parse(fs.readFileSync(path.join(PKG, 'package.json'), 'utf8'))
  const schemaMod = await import(modUrl('src/server/board/board-schema.js'))
  const constMod = await import(modUrl('src/client/constants.js'))
  assert.equal(pkgJson.version, '2.4.0', 'E1 package.json must be 2.4.0')
  assert.equal(schemaMod.BACKEND_BUILD, '2.4.0', 'E1 BACKEND_BUILD must be 2.4.0')
  assert.equal(constMod.EXPECTED_BACKEND_BUILD, '2.4.0', 'E1 EXPECTED_BACKEND_BUILD must be 2.4.0')

  // Banned-word guard across all text files in pkg/
  const walkFiles = (dir, out = []) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.name === 'node_modules' || ent.name === '.git') continue
      const full = path.join(dir, ent.name)
      if (ent.isDirectory()) walkFiles(full, out)
      else if (/\.(?:js|mjs|md|json|txt)$/i.test(ent.name) && ent.name !== 'client.js') out.push(full)
    }
    return out
  }
  const banned = '\u505a\u68a6'
  for (const fp of walkFiles(PKG)) {
    const raw = fs.readFileSync(fp, 'utf8')
    assert.equal(raw.includes(banned), false, `E1 banned term found in ${path.relative(PKG, fp)}`)
  }

  const stateMod = await import(modUrl('src/server/core/chief-state.js'))
  const sessA = 'v240-sess-a'
  const sessB = 'v240-sess-b'
  stateMod.activateChiefSession(sessA)
  stateMod.activateChiefSession(sessB)

  // Global default advisor model + session override
  stateMod.updateChiefConfig({ sessionId: 'global', advisorScope: 'global', advisorDefaultModelRef: 'openai/gpt-5', byUser: true, by: 'operator' })
  stateMod.updateChiefConfig({ sessionId: sessA, modelRef: 'anthropic/claude-opus-4-6', advisorContextTier: 'wide', advisorVision: false, byUser: true, by: 'operator' })

  let cfgA = stateMod.resolveWorkspaceConfig(stateMod.loadChiefState(), sessA)
  let cfgB = stateMod.resolveWorkspaceConfig(stateMod.loadChiefState(), sessB)
  assert.equal(cfgA.modelRef, 'anthropic/claude-opus-4-6')
  assert.equal(cfgB.advisorDefaultModelRef, 'openai/gpt-5')
  assert.equal(cfgB.modelRef, 'openai/gpt-5', 'E1 session B inherits global default advisor model')
  assert.equal(cfgA.advisorContextTier, 'wide')
  assert.equal(cfgA.advisorVision, false)

  // Per-session '__none__' disables ONLY sessA while preserving its saved modelRef & not leaking to global/sessB
  stateMod.updateChiefConfig({ sessionId: sessA, modelRef: stateMod.ADVISOR_MODEL_NONE, byUser: true, by: 'operator' })
  cfgA = stateMod.resolveWorkspaceConfig(stateMod.loadChiefState(), sessA)
  cfgB = stateMod.resolveWorkspaceConfig(stateMod.loadChiefState(), sessB)
  assert.equal(cfgA.advisorDisabled, true, 'E1 __none__ sets advisorDisabled on target session')
  assert.equal(cfgA.advisorEffectiveEnabled, false)
  assert.equal(cfgA.modelRef, 'anthropic/claude-opus-4-6', 'E1 __none__ preserves previous session modelRef in config')
  assert.equal(cfgB.advisorDisabled, false, 'E1 __none__ must not leak to sibling session B')
  assert.equal(cfgB.modelRef, 'openai/gpt-5', 'E1 global default & sibling session model remain intact')

  // Restoring session A via explicit model or empty model clears advisorDisabled
  stateMod.updateChiefConfig({ sessionId: sessA, modelRef: 'anthropic/claude-opus-4-6', byUser: true, by: 'operator' })
  cfgA = stateMod.resolveWorkspaceConfig(stateMod.loadChiefState(), sessA)
  assert.equal(cfgA.advisorDisabled, false)
  assert.equal(cfgA.advisorEffectiveEnabled, true)

  // Global master switch pause preserves all models and restores cleanly
  stateMod.updateChiefConfig({ sessionId: sessA, advisorEnabled: false, byUser: true, by: 'operator' })
  cfgA = stateMod.resolveWorkspaceConfig(stateMod.loadChiefState(), sessA)
  cfgB = stateMod.resolveWorkspaceConfig(stateMod.loadChiefState(), sessB)
  assert.equal(cfgA.advisorEnabled, false)
  assert.equal(cfgA.advisorEffectiveEnabled, false)
  assert.equal(cfgB.advisorEffectiveEnabled, false)
  assert.equal(cfgA.modelRef, 'anthropic/claude-opus-4-6', 'E1 global off preserves session A modelRef')
  assert.equal(cfgB.advisorDefaultModelRef, 'openai/gpt-5', 'E1 global off preserves global default modelRef')

  stateMod.updateChiefConfig({ sessionId: sessA, advisorEnabled: true, advisorContextTier: 'standard', advisorVision: true, byUser: true, by: 'operator' })
  cfgA = stateMod.resolveWorkspaceConfig(stateMod.loadChiefState(), sessA)
  assert.equal(cfgA.advisorEffectiveEnabled, true)
  console.log('[E1 PASS] Three-tier advisor config, __none__ preservation, global pause, and v2.4.0 alignment')

  // =========================================================================
  // E2 & E3 & E4: chief_advisor tool, pre-execute bypass, Abort/5m/Truncated, Tier & Vision
  // =========================================================================
  const modelToolsMod = await import(modUrl('src/server/core/model-tools.js'))
  const hooksMod = await import(modUrl('src/server/core/runtime-hooks.js'))
  const execMod = await import(modUrl('src/server/chief-executor.js'))
  const digestMod = await import(modUrl('src/server/core/turn-digest.js'))
  const consultMod = await import(modUrl('src/server/core/advisor-consult.js'))

  // E4 digest window & multimodal extraction
  const fakePngB64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII='
  const richMsgs = [
    { id: 'u1', role: 'user', content: [{ type: 'text', text: '初始需求：排查打包崩溃并核对截图布局。' }] },
    { id: 'a1', role: 'assistant', content: [{ type: 'text', text: '正在定位第1轮历史错误' }] },
    { id: 'u2', role: 'user', content: [{ type: 'text', text: '补充第2轮约束' }] },
    { id: 'a2', role: 'assistant', content: [{ type: 'text', text: '正在检查第2轮构建' }] },
    { id: 'u3', role: 'user', content: [{ type: 'text', text: '第3轮追加确认' }] },
    { id: 'a3', role: 'assistant', content: [{ type: 'text', text: '第3轮验证输出' }] },
    {
      id: 'u4',
      role: 'user',
      content: [
        { type: 'text', text: '这是报错截图，请看按钮对齐' },
        { type: 'image_url', image_url: { url: `data:image/png;base64,${fakePngB64}` } },
        { type: 'image_url', image_url: { url: `data:image/png;base64,${fakePngB64}` } },
        { type: 'image', source: { type: 'base64', media_type: 'image/png', data: fakePngB64 } },
      ],
    },
  ]
  const richAgent = { id: sessA, cwd: wsCwd, session: { deriveMessages: () => richMsgs } }
  const compactDig = digestMod.extractLatestTurnDigest(richAgent, 4, { maxMessages: 4, scanTail: 8, includeImages: true, maxImages: 1 })
  const wideDig = digestMod.extractLatestTurnDigest(richAgent, 4, { maxMessages: 24, scanTail: 40, includeImages: true, maxImages: 4 })
  assert.equal(compactDig.turnNumber, 4, 'E4 turnNumber records active user turn index')
  assert.equal(compactDig.imageCount, 1, 'E4 compact tier caps imageBlocks to maxImages=1')
  assert.equal(wideDig.imageCount, 2, 'E4 duplicate identical image_url is deduped while distinct block formats both extract cleanly')
  assert.ok(wideDig.text.includes('正在定位第1轮历史错误') && !compactDig.text.includes('正在定位第1轮历史错误'), 'E4 wider context tier includes earlier turns')

  // Verify stripUndefinedDeep removes nested undefined properties
  const cleanedObj = digestMod.stripUndefinedDeep({ a: 1, b: undefined, nested: { x: 'ok', y: undefined }, arr: [1, undefined, { z: undefined, ok: true }] })
  assert.equal(hasUndefinedDeep(cleanedObj), false, 'E2 stripUndefinedDeep removes all undefined values')
  assert.equal('b' in cleanedObj, false)
  assert.equal('y' in cleanedObj.nested, false)

  // Verify runtime-hooks registers chief_advisor and exempts it from pre-execute guard
  const registeredTools = new Map()
  const registeredHooks = new Map()
  const hookBus = {
    hostState: { activeRuntime: null, autoSteeredTurns: new Map(), activeBubbleRuns: new Map(), detectedHarnessProviders: new Map() },
    boardFile: () => path.join(tmpRoot, 'board-global.json'),
    boardFileFor: sid => path.join(tmpRoot, `board-${sid}.json`),
    boardForSession: () => schemaMod.emptyBoard(),
    loadBoard: () => schemaMod.emptyBoard(),
    saveBoard: () => {},
    withBoardLock: async (_f, fn) => await fn(),
    boundaries: () => ({ allowed: [], forbidden: [], notes: [] }),
    executeSubagentAction: async () => ({ ok: false }),
    fetchTeamTasks: async () => [],
    refreshSubagentTree: async () => [],
    resolveAgentIdentity: () => ({ isChild: false, self: 'lead' }),
    resolveEffectiveHandoff: () => ({ text: '', pinned: false, source: 'auto' }),
    resolveRootSessionId: s => s,
    getSessionCwd: () => wsCwd,
    getSubagentRoster: () => [],
    linkedPeersForSession: () => ({ linkedPeersCount: 0 }),
    runAction: () => ({ ok: true }),
    transferChief: async () => ({ ok: false }),
    injectInto: () => false,
    routeTable: () => [],
    clearPending: () => {},
    clearPendingDeploy: () => {},
    readPending: () => null,
    readPendingDeploy: () => null,
    collectDigestArchiveContext: () => ({}),
    deployStateToTargetChief: async () => ({ ok: false }),
    probeSubagentSupport: () => ({ present: false, namedSubagentsSupported: true }),
    syncObjective: () => {},
    syncPlanFromTodos: () => {},
    syncSubagentToolCall: () => {},
    makeChiefDeps: () => ({
      runtime: null,
      resolveRootSessionId: s => s,
      boardFileFor: sid => path.join(tmpRoot, `board-${sid}.json`),
      boardForSession: () => schemaMod.emptyBoard(),
      sharedBoardFile: () => path.join(tmpRoot, 'board-global.json'),
      loadBoard: () => schemaMod.emptyBoard(),
      refreshSubagentTree: async (_rt, sid) => [{ name: 'lead', id: sid || sessA, status: 'idle', kind: 'lead' }],
      sessionName: (_rt, agOrId) => (typeof agOrId === 'string' ? agOrId : (agOrId && agOrId.id) || 'lead'),
      resolveAgentIdentity: () => ({ isChild: false, self: 'lead' }),
      getSessionCwd: () => wsCwd,
      findLiveCallerAgent: id => (id === sessA ? richAgent : null),
      callLlmOverride: async (opts) => llmMock(opts),
    }),
  }

  let llmMock = async () => ({ ok: true, modelRef: 'anthropic/claude-opus-4-6', text: '① 满足需求 ② 可立即跑 npm run test:ci。' })
  Object.assign(hookBus, modelToolsMod.createModelTools(hookBus))
  const hooks = hooksMod.createRuntimeHooks(hookBus)
  const fakeCordisCtx = {
    get: () => null,
    provide: () => {},
    effect: (fn) => { try { return fn() } catch { return () => {} } },
    inject: (names, cb) => {
      if (names.includes('tools')) {
        cb({
          effect: fn => fn(),
          tools: { register: t => { registeredTools.set(t.name, t); return () => {} } },
          on: (evt, fn) => {
            if (!registeredHooks.has(evt)) registeredHooks.set(evt, [])
            registeredHooks.get(evt).push(fn)
            return () => {}
          },
        })
      }
    },
    on: (evt, fn) => {
      if (!registeredHooks.has(evt)) registeredHooks.set(evt, [])
      registeredHooks.get(evt).push(fn)
      return () => {}
    },
  }
  hooks.apply(fakeCordisCtx)

  const advTool = registeredTools.get('chief_advisor')
  assert.ok(advTool, 'E2 runtime-hooks registers standalone chief_advisor tool')
  const preExecHandlers = registeredHooks.get('tools/pre-execute') || []
  assert.ok(preExecHandlers.length > 0)
  let nextCalled = false
  const preVerdict = await preExecHandlers[0]({ name: 'chief_advisor', agent: richAgent, arguments: { mode: 'consult', question: 'rm -rf test' } }, () => { nextCalled = true; return 'PASSED_NEXT' })
  assert.equal(nextCalled, true, 'E2 tools/pre-execute exempts chief_advisor without blocking')
  assert.equal(preVerdict, 'PASSED_NEXT')

  // Plain session stays 0-byte isolated
  const plainSid = 'v240-plain-session'
  const plainRes = await advTool.execute({ stage: 'before_edit', question: 'hello' }, { agent: { id: plainSid } })
  assert.equal(plainRes.ok, false)
  assert.equal(hasUndefinedDeep(plainRes), false)
  assert.equal(stateMod.isChiefSessionEnabled(stateMod.loadChiefState(), plainSid), false, 'E2 plain session retains 0-byte isolation')

  // Truncated + 300_000 timeout + vision fallback verification via consultChiefAdvisor
  const capturedCalls = []
  llmMock = async (opts) => {
    capturedCalls.push(opts)
    return {
      ok: true,
      modelRef: 'anthropic/claude-opus-4-6',
      text: '建议先收敛接口边界…',
      truncated: true,
      finishKind: 'length',
      degradedToTextOnly: true,
    }
  }
  const cTrunc = await advTool.execute({ mode: 'consult', stage: 'before_edit', question: '准备重构接口' }, { agent: richAgent })
  assert.equal(cTrunc.ok, true)
  assert.equal(cTrunc.available, true)
  assert.equal(cTrunc.truncated, true, 'E3 truncated advisor output sets truncated=true')
  assert.equal(cTrunc.degradedToTextOnly, true, 'E4 vision unsupported route gracefully sets degradedToTextOnly=true')
  assert.ok(cTrunc.advice.includes('已达单次输出上限'), 'E3 truncated advice appends user-visible hint')
  assert.equal(capturedCalls[0].timeoutMs, 300_000, 'E3 advisor timeout default is 5 minutes (300_000 ms)')
  assert.equal(hasUndefinedDeep(cTrunc), false, 'E2 tool output strictly has zero undefined values')

  // E3 AbortController: in-flight consult cancelled on user message without blacklisting route
  const modelsMod = await import(modUrl('src/server/core/chief-models.js'))
  let seenSignalAborted = false
  llmMock = (opts) => new Promise((resolve) => {
    opts.signal.addEventListener('abort', () => {
      seenSignalAborted = true
      resolve({ ok: false, aborted: true, abortReason: 'user_interrupted', error: 'aborted' })
    }, { once: true })
  })
  const inflightPromise = consultMod.consultChiefAdvisor(hookBus.makeChiefDeps(), {
    sessionId: sessA,
    callerAgent: richAgent,
    stage: 'pivot',
    question: '慢查询等待取消测试',
  })
  await new Promise(r => setTimeout(r, 30))
  const midState = consultMod.getAdvisorConsultState(sessA)
  assert.ok(midState.active && midState.active.status === 'running', 'E3 active consult exposed while in-flight')

  // Emit user/message via Cordis session/event to trigger instant abort
  for (const fn of (registeredHooks.get('session/event') || [])) {
    fn({ id: sessA }, { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: '停一下先改这里' }] } })
  }
  const abortedRes = await inflightPromise
  assert.equal(seenSignalAborted, true, 'E3 user message aborts in-flight LLM AbortSignal')
  assert.equal(abortedRes.aborted, true)
  assert.equal(abortedRes.available, false)
  assert.equal(consultMod.getAdvisorConsultState(sessA).active, null, 'E3 active consult clears after abort')

  // Verify model route cooldown map remained clean (not blacklisted after abort)
  assert.equal(modelsMod.isRouteBlacklisted ? modelsMod.isRouteBlacklisted('anthropic/claude-opus-4-6') : false, false)

  // Real callChiefLlm abort test ensures route stays healthy (does not fail over or trip cooldown)
  const abortCtrl = new AbortController()
  const abortMockLlm = {
    listModels: async () => [{ provider: 'mock', id: 'adv', name: 'Mock Adv', inputModalities: ['text'] }],
    resolveModelInfo: async () => ({ inputModalities: ['text'] }),
    async *stream({ signal }) {
      await new Promise((_res, rej) => {
        signal.addEventListener('abort', () => rej(new Error('AbortError')), { once: true })
      })
    },
  }
  stateMod.updateChiefConfig({ sessionId: sessA, modelRef: 'mock/adv', byUser: true, by: 'operator' })
  modelsMod.invalidateChiefModelCatalog()
  setTimeout(() => abortCtrl.abort('user_stop'), 20)
  const rawAbortCall = await modelsMod.callChiefLlm({ getLlm: () => abortMockLlm, resolveRootSessionId: s => s }, {
    sessionId: sessA,
    reasonKind: 'advisor_consult',
    prompt: 'hello',
    imageBlocks: [{ type: 'image', mediaType: 'image/png', data: fakePngB64 }],
    allowTextFallbackOnVisionMiss: true,
    signal: abortCtrl.signal,
  })
  assert.equal(rawAbortCall.aborted, true, `E3 callChiefLlm respects external AbortSignal: ${JSON.stringify(rawAbortCall)}`)

  // Ensure route is STILL selected and succeeds right after abort (no cooldown penalty!)
  let callCountAfterAbort = 0
  const okMockLlm = {
    listModels: async () => [{ provider: 'mock', id: 'adv', name: 'Mock Adv', inputModalities: ['text'] }],
    resolveModelInfo: async () => ({ inputModalities: ['text'] }),
    async *stream(req) {
      callCountAfterAbort += 1
      const hasImage = req.messages.some(m => Array.isArray(m.content) && m.content.some(b => b && b.type !== 'text'))
      assert.equal(hasImage, false, 'E4 non-vision model downgrades image blocks cleanly to text-only')
      yield { type: 'text-delta', text: '恢复可用', delta: '恢复可用' }
      yield { type: 'finish', reason: { kind: 'stop' } }
    },
  }
  modelsMod.invalidateChiefModelCatalog()
  const recoverCall = await modelsMod.callChiefLlm({ getLlm: () => okMockLlm, resolveRootSessionId: s => s }, {
    sessionId: sessA,
    reasonKind: 'advisor_consult',
    prompt: 'hello again',
    imageBlocks: [{ type: 'image', mediaType: 'image/png', data: fakePngB64 }],
    allowTextFallbackOnVisionMiss: true,
  })
  assert.equal(recoverCall.ok, true, `E3 aborted route is never blacklisted on user abort: ${JSON.stringify(recoverCall)}`)
  assert.equal(recoverCall.degradedToTextOnly, true)
  assert.equal(callCountAfterAbort, 1)
  stateMod.updateChiefConfig({ sessionId: sessA, modelRef: 'anthropic/claude-opus-4-6', byUser: true, by: 'operator' })
  console.log('[E2/E3/E4 PASS] chief_advisor tool, stripUndefinedDeep, pre-execute exemption, AbortSignal, 300_000 timeout, truncation & vision degradation')

  // =========================================================================
  // E5: Positive `support_request` Channel (L0 + skip autoRunner + unblock wall)
  // =========================================================================
  const approvalsMod = await import(modUrl('src/server/core/chief-approvals.js'))
  stateMod.updateChiefConfig({ sessionId: sessA, permissionMode: 'advisor', byUser: true, by: 'operator' })
  const wallAdd = execMod.mutateGuardWalls({
    op: 'save',
    wall: {
      id: 'v240-safe-cli-wall',
      title: '阻止 my-safe-cli',
      ruleType: 'forbid_cmd',
      patterns: ['my-safe-cli'],
      scope: 'workspace',
      source: 'manual',
    },
    cwd: wsCwd,
    callerOrigin: 'human_ui',
    humanConfirmToken: execMod.HUMAN_BOUNDS_CONFIRM_TOKEN,
  })
  assert.equal(wallAdd.ok, true, `E5 wall setup: ${JSON.stringify(wallAdd)}`)
  const wallId = wallAdd.wall.id

  const supRes = await advTool.execute({
    mode: 'request_support',
    category: 'unblock_rule',
    wallId,
    title: '申请暂停误拦规则阻止 my-safe-cli',
    detail: '需要运行 my-safe-cli verify 才能验证修复',
  }, { agent: richAgent })
  assert.equal(supRes.ok, true)
  assert.equal(supRes.queued, true)
  assert.equal(supRes.category, 'unblock_rule')
  assert.equal(supRes.matchedWallId, wallId)

  const deliveredCross = []
  const steeredToLead = []
  const approvalDeps = {
    ...hookBus.makeChiefDeps(),
    refreshSubagentTree: async (_rt, sid) => [{ name: 'lead', id: sid || sessA, status: 'idle', kind: 'lead' }],
    sessionName: (_rt, agOrId) => (typeof agOrId === 'string' ? agOrId : (agOrId && agOrId.id) || 'lead'),
    findLiveCallerAgent: id => (id === sessA ? { id: sessA, cwd: wsCwd, followup: (msg) => steeredToLead.push(msg), steer: (msg) => steeredToLead.push(msg) } : null),
    sharedBoardFile: () => path.join(tmpRoot, 'board-global.json'),
    getSessionCwd: () => wsCwd,
    getSubagentRoster: () => [],
    resolveAgentIdentity: () => ({ isChild: false, self: 'lead' }),
    loadBoard: () => schemaMod.emptyBoard(),
    boardFile: () => path.join(tmpRoot, 'board-global.json'),
    appendBoardLog: () => {},
  }
  const batchSkipAuto = await approvalsMod.executeBatchSuggestions(approvalDeps, { sessionId: sessA, byAutoRunner: true, skipChatReceipt: true })
  assert.equal(batchSkipAuto.executedCount, 0, 'E5 support_request is never auto-executed by autoRunner')

  const wsBeforeApprove = stateMod.loadChiefState().workspaces[sessA]
  const supSug = wsBeforeApprove.suggestions.find(x => x && x.kind === 'support_request' && x.status === 'pending')
  assert.ok(supSug, 'E5 support_request queued in workspace suggestions in L0 mode')

  approvalDeps.runtime = {
    get(k) {
      if (k === 'agents') {
        return {
          get: id => (id === sessA ? { id: sessA, cwd: wsCwd, followup: (msg) => steeredToLead.push(msg), steer: (msg) => steeredToLead.push(msg) } : null),
          list: () => [{ id: sessA, cwd: wsCwd }],
        }
      }
      return null
    },
  }
  const appOut = await approvalsMod.handleSuggestionDecision(approvalDeps, { sessionId: sessA, suggestionId: supSug.id, decision: 'approve' })
  assert.equal(appOut.ok, true)
  assert.equal(appOut.supportApproved.wallPaused, true, 'E5 approving unblock_rule support card pauses custom guard wall')
  const wallsNow = execMod.listGuardWalls({ cwd: wsCwd })
  const pausedWall = wallsNow.find(w => w.id === wallId)
  assert.equal(Boolean(pausedWall && pausedWall.scope === 'paused'), true, 'E5 wall is persisted with scope=paused')
  assert.ok(steeredToLead.length >= 1, 'E5 approving support card notifies @lead to resume')
  console.log('[E5 PASS] Positive support_request channel (L0 queue, auto-runner skip, wall pause & @lead resume)')

  // =========================================================================
  // E6: `switch_model` single-session fix, wait events, `?advisorOnly=1` & `/advisor`
  // =========================================================================
  const subRtMod = await import(modUrl('src/server/board/subagent-runtime.js'))
  const acMod = await import(modUrl('src/server/board/auto-continue.js'))
  const idleMod = await import(modUrl('src/server/board/idle-guard.js'))
  const handlersMod = await import(modUrl('src/server/core/api-handlers-chief.js'))

  let targetSelectCalled = null
  let globalSelectCalled = null
  const mockSubRt = subRtMod.createSubagentRuntime({
    hostState: hookBus.hostState,
    boardFile: hookBus.boardFile,
    boardFileFor: hookBus.boardFileFor,
    loadBoard: hookBus.loadBoard,
    saveBoard: hookBus.saveBoard,
    withBoardLock: hookBus.withBoardLock,
    resolveRootSessionId: s => s,
    getSessionCwd: () => wsCwd,
  })
  const fakeSwitchRuntime = {
    get(k) {
      if (k === 'agents') {
        return {
          get: id => (id === sessA ? {
            id: sessA,
            model: { select: async (opts) => { targetSelectCalled = `${opts.provider}/${opts.model}`; return { ok: true } } },
          } : null),
          list: () => [],
        }
      }
      if (k === 'sessionController') {
        return { selectModel: async (ref) => { globalSelectCalled = ref; return { ok: true } } }
      }
      return null
    },
  }
  const swOut = await mockSubRt.makeChiefDeps(fakeSwitchRuntime).controlMainAgent({
    rootId: sessA,
    sessionId: sessA,
    op: 'switch_model',
    modelRef: 'openai/gpt-5',
    byUser: true,
  })
  assert.equal(swOut.ok, true)
  assert.equal(targetSelectCalled, 'openai/gpt-5', 'E6 switch_model prefers targetAgent.model.select()')
  assert.equal(globalSelectCalled, null, 'E6 switch_model must not call global sessionController.selectModel when agent select succeeds')

  // approval/request & user-questions/request wait tracking in auto-continue & runtime-hooks
  const acEngine = acMod.createAutoContinueEngine({ resolveRootSessionId: s => s, isChiefStopped: () => false })
  acEngine.onSessionEvent({ id: sessA }, { type: 'turn/start', data: { turn: 9 } })
  acEngine.onSessionEvent({ id: sessA }, { type: 'approval/request', data: { turn: 9 } })
  const endResAc = acEngine.onSessionEvent({ id: sessA }, { type: 'turn/end', data: { turn: 9, reason: { kind: 'completed' } } })
  assert.equal(endResAc.action, 'completed')
  assert.equal(endResAc.scheduled, false, 'E6 approval/request prevents spurious silent auto-continue')

  for (const fn of (registeredHooks.get('session/event') || [])) {
    fn({ id: sessA }, { type: 'user-questions/request', data: { turn: 12 } })
  }
  assert.equal(idleMod.turnCalledExternalWait(sessA, 12, null), true, 'E6 runtime-hooks marks user-questions/request as external wait in idle-guard')

  // HTTP ?advisorOnly=1 (must NEVER activate plain sessions) & /advisor zero-LLM slash commands
  const callApiHandler = async (handler, { method = 'GET', url = '/', body = null } = {}) => {
    const req = new EventEmitter()
    req.method = method
    req.url = url
    let status = 200
    let json = null
    const res = { statusCode: 200 }
    let activated = false
    const ctxApi = {
      runtime: fakeSwitchRuntime,
      boardFileFor: hookBus.boardFileFor,
      boardForSession: hookBus.boardForSession,
      makeChiefDeps: hookBus.makeChiefDeps,
      resolveRootSessionId: s => s,
      markSessionActivated: () => { activated = true },
      requirePost: (rq, rs) => (rq.method === 'POST'),
      readBody: async () => body || {},
      sendJson: (_rs, code, payload) => { status = code; json = payload },
    }
    await handler(ctxApi, req, res)
    return { status, json, activated }
  }

  const advViewPlain = await callApiHandler(handlersMod.handleChiefView, { url: `/api/dsh-chief/chief/view?advisorOnly=1&session=${plainSid}` })
  assert.equal(advViewPlain.status, 200)
  assert.equal(advViewPlain.activated, false, 'E6 ?advisorOnly=1 does not activate plain session')
  assert.equal(advViewPlain.json.sessionEnabled, false)
  assert.equal(stateMod.isChiefSessionEnabled(stateMod.loadChiefState(), plainSid), false)

  const advViewA = await callApiHandler(handlersMod.handleChiefView, { url: `/api/dsh-chief/chief/view?advisorOnly=1&session=${sessA}` })
  assert.equal(advViewA.status, 200)
  assert.equal(advViewA.json.sessionEnabled, true)
  assert.ok(Array.isArray(advViewA.json.history) && advViewA.json.history.length >= 2)

  // /advisor slash commands (zero LLM, never activates plain session on status)
  const slashStatusPlain = await callApiHandler(handlersMod.handleChiefAsk, { method: 'POST', body: { session: plainSid, text: '/advisor status' } })
  assert.equal(slashStatusPlain.status, 200)
  assert.equal(slashStatusPlain.activated, false, 'E6 /advisor status stays read-only on plain session')
  assert.equal(slashStatusPlain.json.slashHandled, true)

  const slashOff = await callApiHandler(handlersMod.handleChiefAsk, { method: 'POST', body: { session: sessA, text: '/advisor off' } })
  assert.equal(slashOff.json.slashHandled, true)
  assert.equal(slashOff.json.advisorStatus.advisorEnabled, false)
  const slashOn = await callApiHandler(handlersMod.handleChiefAsk, { method: 'POST', body: { session: sessA, text: '/advisor on' } })
  assert.equal(slashOn.json.advisorStatus.advisorEnabled, true)
  console.log('[E6 PASS] switch_model single-session select, wait-event tracking, ?advisorOnly=1 & /advisor slash commands')

  // =========================================================================
  // E7: Client UI, `conversation.chat.turnTail`, Pickers, Settings, Shell & Bundle
  // =========================================================================
  const clientJsRes = fs.readFileSync(path.join(PKG, 'client.js'), 'utf8')
  assert.ok(clientJsRes.includes('conversation.chat.turnTail') && clientJsRes.includes('dsh-chief-advisor-tail'), 'E7 client.js bundle registers conversation.chat.turnTail slot')

  const tailMod = await import(modUrl('src/client/v3/advisor-turn-tail.js'))
  const nowFixed = 1_700_000_000_000
  assert.equal(tailMod.buildAdvisorTurnTailModel({ sessionEnabled: false }, 1, nowFixed), null, 'E7 tail hidden on plain session')

  const m5 = tailMod.buildAdvisorTurnTailModel({
    sessionEnabled: true,
    active: { id: 'c1', turn: 4, status: 'running', stageLabel: '动手前复核', modelLabel: 'Opus', startedAt: nowFixed - 5000 },
    history: [],
  }, 4, nowFixed)
  assert.equal(m5.showElapsed, false)
  assert.equal(m5.showLongWaitTip, false)
  assert.equal(m5.canStop, true)

  const m18 = tailMod.buildAdvisorTurnTailModel({
    sessionEnabled: true,
    active: { id: 'c1', turn: 4, status: 'running', stageLabel: '动手前复核', modelLabel: 'Opus', startedAt: nowFixed - 18_000 },
    history: [],
  }, 4, nowFixed)
  assert.equal(m18.showElapsed, true)
  assert.ok(m18.headline.includes('18s'))
  assert.equal(m18.showLongWaitTip, false)

  const m42 = tailMod.buildAdvisorTurnTailModel({
    sessionEnabled: true,
    active: { id: 'c1', turn: 4, status: 'running', stageLabel: '动手前复核', modelLabel: 'Opus', startedAt: nowFixed - 42_000 },
    history: [],
  }, 4, nowFixed)
  assert.equal(m42.showElapsed, true)
  assert.equal(m42.showLongWaitTip, true)
  assert.ok(m42.longWaitTip.includes('5 分钟'))

  const mTrunc = tailMod.buildAdvisorTurnTailModel({
    sessionEnabled: true,
    active: null,
    history: [{ id: 'c2', turn: 4, status: 'done', truncated: true, stageLabel: '完工前终检', modelLabel: 'Opus', elapsedMs: 12000, advice: 'Truncated text' }],
  }, 4, nowFixed)
  assert.equal(mTrunc.truncated, true)
  assert.equal(mTrunc.statusTag, '已达单次长度上限（已截断）')

  // ModelPickerPopover & SuggestionBanner & ChiefSettingsSection & Shell
  const pickersMod = await import(modUrl('src/client/components/modals/pickers.js'))
  const pickerTree = pickersMod.ModelPickerPopover({
    view: {
      secModelMenuOpen: true,
      chiefMeta: {
        modelRef: '__none__',
        advisorEnabled: false,
        advisorDisabled: true,
        advisorContextTier: 'wide',
        advisorVision: false,
        followModelRef: 'fast/lead',
      },
      secModelsCatalog: { followRef: 'fast/lead', models: [{ ref: 'anthropic/claude-opus-4-6', provider: 'anthropic', id: 'claude-opus-4-6', name: 'Opus' }] },
    },
  })
  assert.ok(findNode(pickerTree, n => n?.props?.['data-cui-advisor-global-paused'] === '1'), 'E7 ModelPicker shows global paused banner')
  assert.ok(findNode(pickerTree, n => n?.props?.['data-cui-model-none'] === '1'), 'E7 ModelPicker includes per-chat None (__none__) item')
  assert.ok(findNode(pickerTree, n => n?.props?.['data-cui-advisor-tier'] === 'wide'), 'E7 ModelPicker includes context tier toggles')
  assert.ok(findNode(pickerTree, n => n?.props?.['data-cui-advisor-vision'] === '1'), 'E7 ModelPicker includes vision toggle')

  const sugTree = pickersMod.SuggestionBanner({
    view: {
      secBusy: false,
      secView: {
        suggestions: [
          { id: 's-adv', status: 'pending', kind: 'advice', title: '普通建议', target: 'lead', targetLabel: '主对话', draftText: 'x' },
          { id: 's-sup', status: 'pending', kind: 'support_request', title: '请求放行误拦规则', target: 'support', supportSpec: { category: 'unblock_rule', wallTitle: '自定义墙' }, draftText: 'y' },
        ],
      },
    },
  })
  const firstBadge = findNode(sugTree, n => typeof n?.props?.className === 'string' && n.props.className.includes('dnb-tag') && nodeText(n).includes('🧰 请求支持'))
  assert.ok(firstBadge, 'E7 SuggestionBanner prioritizes support_request with support badge')

  const settingsMod = await import(modUrl('src/client/v3/settings-section.js'))
  const settingsTree = settingsMod.ChiefSettingsSection()
  assert.ok(findNode(settingsTree, n => n?.props?.['data-cui-advisor-settings'] === '1'), 'E7 ChiefSettingsSection renders global advisor settings card')

  const shellSrc = fs.readFileSync(path.join(PKG, 'src/client/v3/shell.js'), 'utf8')
  assert.ok(shellSrc.includes("bi('顾问已关', 'Adv Off')") && shellSrc.includes("bi('顾问：无', 'No Adv')"), 'E7 shell status pill reflects global off & session none')
  assert.ok(shellSrc.includes("'data-cui-advisor-usage': '1'") && shellSrc.includes('meta.advisorConsults.active'), 'E7 shell status pill popover shows advisor consult usage & links active status')

  const chiefTabSrc = fs.readFileSync(path.join(PKG, 'src/client/tabs/chief.js'), 'utf8')
  assert.ok(chiefTabSrc.includes('AdvisorTurnTail') && chiefTabSrc.includes("variant: 'panel'"), 'E7 Chief Home mounts AdvisorTurnTail in compact panel mode')

  assert.equal(tailMod.AdvisorTurnTail({ sessionId: 's-idle-ui', variant: 'panel', consults: { sessionEnabled: false } }), null, 'E7 AdvisorTurnTail panel mode stays hidden on plain session')
  const panelRunTree = tailMod.AdvisorTurnTail({
    sessionId: 's-panel-run',
    variant: 'panel',
    consults: {
      sessionEnabled: true,
      active: { id: 'c-run', turn: 2, status: 'running', stageLabel: '动手前复核', modelLabel: 'Opus', startedAt: Date.now() - 16_000 },
      history: [],
    },
  })
  assert.ok(findNode(panelRunTree, n => n?.props?.['data-cui-advisor-panel-bar'] === '1' && n?.props?.['data-variant'] === 'panel'), 'E7 AdvisorTurnTail panel mode renders panel bar attrs')
  assert.ok(findNode(panelRunTree, n => n?.props?.['data-cui-advisor-stop'] === '1'), 'E7 AdvisorTurnTail panel mode renders Stop button while running')
  assert.equal(findNode(panelRunTree, n => n?.props?.['data-cui-advisor-dismiss'] === '1'), null, 'E7 AdvisorTurnTail panel mode omits dismiss button while running')

  const panelDoneTree = tailMod.AdvisorTurnTail({
    sessionId: 's-panel-done',
    variant: 'panel',
    consults: {
      sessionEnabled: true,
      active: null,
      history: [
        { id: 'c-1', turn: 1, status: 'done', stageLabel: '初始架构审视', modelLabel: 'Opus', elapsedMs: 5000, advice: 'ok' },
        { id: 'c-2', turn: 2, status: 'done', stageLabel: '完工前终检', modelLabel: 'Opus', elapsedMs: 9000, advice: 'Looks good' },
      ],
    },
  })
  assert.ok(findNode(panelDoneTree, n => n?.props?.['data-cui-advisor-dismiss'] === '1'), 'E7 AdvisorTurnTail panel mode renders dismiss button on finished consult')
  assert.ok(nodeText(panelDoneTree).includes('共 2 次') || nodeText(panelDoneTree).includes('2 total'), 'E7 AdvisorTurnTail panel mode displays total consult count when > 1')

  const panelSrc = fs.readFileSync(path.join(PKG, 'src/client/components/Panel.js'), 'utf8')
  assert.ok(panelSrc.includes("'dsh-chief:github-starred-v2'"), 'E7 Star button bumps storage key to drop legacy optimistic flags')
  assert.ok(panelSrc.includes("'dsh-chief:github-star-meta-v1'"), 'E7 Star button persists baseline star metadata for restart reconciliation')
  assert.ok(panelSrc.includes("'dsh-chief:github-star-pending-v1'"), 'E7 Star button persists pending state across tab switches/remounts')
  assert.ok(panelSrc.includes('onMouseEnter: handleMouseEnter'), 'E7 Star button pre-warms live baseline on hover')
  assert.ok(panelSrc.includes('minSeen') && panelSrc.includes('sessionStorage'), 'E7 Star button tracks dip trough minSeen in sessionStorage')
  assert.ok(panelSrc.includes('markVerifiedUnstarred') && panelSrc.includes('reconcileLitStarWithLiveCount'), 'E7 Star button supports unstar detection and restart reconciliation')
  assert.ok(panelSrc.includes("startPendingWebStar('unstar')"), 'E7 Star button arms unstar watch when clicked while starred in web mode')
  const caseCSeg = panelSrc.slice(panelSrc.indexOf('// Case C:'))
  assert.equal(caseCSeg.includes('setLocalStarred(true)'), false, 'E7 Star button Case C must never optimistically setLocalStarred(true) before +1 verification')
  assert.ok(panelSrc.includes('res.starCount > prevCnt') && panelSrc.includes('markVerifiedStarred(true, res.starCount)'), 'E7 Star button lights up on verified return +1 only')
  assert.ok(panelSrc.includes('bootRecheckTimer') && panelSrc.includes('6000') && panelSrc.includes('clearTimeout(bootRecheckTimer)'), 'E7 Star button performs +6s delayed cold-boot unstar propagation recheck and cleans up timer')

  const starMod = await import(modUrl('src/server/extensions/github-star.js'))
  let mockMode = 'hovercard'
  let mockHoverStars = '116'
  let mockRepoHtmlStars = 1234
  let mockApiStars = 888
  const mockStarSrv = http.createServer((req, res) => {
    const u = String(req.url || '').split('?')[0]
    if (u === '/gluztm/dsh-chief/hovercard') {
      if (mockMode === 'fail_web') {
        res.writeHead(503, { 'content-type': 'text/plain' })
        res.end('unavailable')
        return
      }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      res.end(`<a href="/gluztm/dsh-chief/stargazers"><svg></svg>\n  ${mockHoverStars}\n</a>`)
      return
    }
    if (u === '/gluztm/dsh-chief') {
      if (mockMode === 'fail_web') {
        res.writeHead(503, { 'content-type': 'text/plain' })
        res.end('unavailable')
        return
      }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      res.end(`<script>{"stargazerCount":${mockRepoHtmlStars}}</script>`)
      return
    }
    if (u === '/repos/gluztm/dsh-chief') {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ stargazers_count: mockApiStars }))
      return
    }
    res.writeHead(404)
    res.end('not found')
  })
  await new Promise(resolve => mockStarSrv.listen(0, '127.0.0.1', resolve))
  const mockBase = `http://127.0.0.1:${mockStarSrv.address().port}`
  const prevStarEnv = {
    DSH_CHIEF_GITHUB_WEB_BASE: process.env.DSH_CHIEF_GITHUB_WEB_BASE,
    DSH_CHIEF_GITHUB_API_BASE: process.env.DSH_CHIEF_GITHUB_API_BASE,
    DSH_CHIEF_DISABLE_GITHUB_FETCH: process.env.DSH_CHIEF_DISABLE_GITHUB_FETCH,
  }
  try {
    delete process.env.DSH_CHIEF_DISABLE_GITHUB_FETCH
    process.env.DSH_CHIEF_GITHUB_WEB_BASE = mockBase
    process.env.DSH_CHIEF_GITHUB_API_BASE = mockBase
    starMod.resetGithubStarCacheForTests()

    const r1 = await starMod.getGithubStarStatus({ checkPersonal: false, force: true })
    assert.equal(r1.starSource, 'hovercard')
    assert.equal(r1.starCount, 116)

    mockHoverStars = '117'
    const r2 = await starMod.getGithubStarStatus({ checkPersonal: false, force: true })
    assert.equal(r2.starSource, 'hovercard')
    assert.equal(r2.starCount, 117)

    mockHoverStars = '1.2k'
    mockRepoHtmlStars = 1234
    const r3 = await starMod.getGithubStarStatus({ checkPersonal: false, force: true })
    assert.equal(r3.starSource, 'repo_html')
    assert.equal(r3.starCount, 1234)

    mockMode = 'fail_web'
    mockApiStars = 888
    const r4 = await starMod.getGithubStarStatus({ checkPersonal: false, force: true })
    assert.equal(r4.starSource, 'api')
    assert.equal(r4.starCount, 888)
  } finally {
    starMod.resetGithubStarCacheForTests()
    for (const [k, v] of Object.entries(prevStarEnv)) {
      if (v === undefined) delete process.env[k]
      else process.env[k] = v
    }
    await new Promise(resolve => mockStarSrv.close(resolve))
  }
  console.log('[E7 PASS] Client AdvisorTurnTail, conversation.chat.turnTail, pickers, settings, shell & 3-tier Star verified')

  console.log('V240_ADVISOR_EVOLUTION_GATE_OK (E1..E7 all passed)')
} finally {
  if (prevEnv.DSH_HOME === undefined) delete process.env.DSH_HOME
  else process.env.DSH_HOME = prevEnv.DSH_HOME
  if (prevEnv.HOME === undefined) delete process.env.HOME
  else process.env.HOME = prevEnv.HOME
  if (prevEnv.USERPROFILE === undefined) delete process.env.USERPROFILE
  else process.env.USERPROFILE = prevEnv.USERPROFILE
  try {
    fs.rmSync(tmpRoot, { recursive: true, force: true })
  } catch {}
}
