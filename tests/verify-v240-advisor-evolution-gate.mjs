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
 *   - E8: Cross-Session Collaboration Closure (auto-activate muted peer on link, cross-session reply target hint,
 *         local-cli settlement wakeup & timeout, emergency peer cancel + digest priority, dormant peer subagent + dual-side mail log)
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
  assert.ok(pkgJson.version && pkgJson.version === schemaMod.BACKEND_BUILD && schemaMod.BACKEND_BUILD === constMod.EXPECTED_BACKEND_BUILD, 'E1 version constants must align')
  assert.ok(/^(?:2\.[4-9]|[3-9]\.)/.test(pkgJson.version), 'E1 version must be >= 2.4.0, got ' + pkgJson.version)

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
  assert.ok(clientJsRes.includes('权限逐级包含') && clientJsRes.includes('包含 L0 全部只读分析与建议'), 'E7 client.js spells out cumulative L0-L3 permission inheritance')
  for (const uiRel of [
    'src/client/tabs/chief-composer.js',
    'src/client/v3/shell.js',
    'src/client/v3/settings-section.js',
    'src/client/components/modals/pickers.js',
  ]) {
    assert.equal(fs.readFileSync(path.join(PKG, uiRel), 'utf8').includes('顾问会诊'), false, `E7 UI file ${uiRel} must not use 顾问会诊 wording`)
  }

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
  assert.ok(shellSrc.includes('data-cui-usage-bucket') && clientJsRes.includes('顾问把关（独立只读顾问）') && clientJsRes.includes('梦境漫游（空闲整理）'), 'E7 shell usage popover carries CuiTooltipLayer hints for advisor, chat, review & dream buckets')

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

  // =========================================================================
  // E8: Cross-Session Collaboration Closure Gate
  // =========================================================================
  const noop = () => {}
  const netMod = await import(modUrl('src/server/core/chief-network.js'))
  const boardDigestMod = await import(modUrl('src/server/memory/digest.js'))

  // E8.1 Auto-activate muted peer on setPeerLink(true) without muting on unlink
  const e8RootA = 'e8-session-alpha'
  const e8MutedPeer = 'e8-session-muted-beta'
  const e8DormantPeer = 'e8-session-dormant-gamma'
  const e8ChildSubId = 'e8-child-worker-1'
  const e8DormantChildId = 'e8-dormant-worker-x'

  stateMod.activateChiefSession(e8RootA, { force: true })
  stateMod.mutateChiefState((st) => {
    const wsB = stateMod.ensureWorkspace(st, e8MutedPeer)
    wsB.config = { ...stateMod.resolveWorkspaceConfig(st, e8MutedPeer), sessionEnabled: false }
  })
  assert.equal(stateMod.isChiefSessionEnabled(stateMod.loadChiefState(), e8MutedPeer), false, 'E8.1 precondition: muted peer starts disabled')

  const linkOn = stateMod.setPeerLink(e8RootA, e8MutedPeer, true)
  assert.equal(linkOn.ok, true)
  assert.equal(stateMod.isChiefSessionEnabled(stateMod.loadChiefState(), e8RootA), true)
  assert.equal(stateMod.isChiefSessionEnabled(stateMod.loadChiefState(), e8MutedPeer), true, 'E8.1 setPeerLink(true) must auto-activate muted peer session')

  const linkOff = stateMod.setPeerLink(e8RootA, e8MutedPeer, false)
  assert.equal(linkOff.ok, true)
  assert.equal(stateMod.isChiefSessionEnabled(stateMod.loadChiefState(), e8MutedPeer), true, 'E8.1 setPeerLink(false) preserves sessionEnabled state')

  assert.equal(stateMod.setPeerLink(e8RootA, e8MutedPeer, true).ok, true)
  assert.equal(stateMod.setPeerLink(e8RootA, e8DormantPeer, true).ok, true)

  // Shared mock host runtime for E8.2..E8.5
  const e8Followups = new Map()
  const e8Cancels = []
  const e8SubInterrupts = []
  const e8AcCancels = []
  const e8PathASent = []
  const e8ResolveCalls = []
  const e8SpawnedRuns = []
  let e8PeerStatus = 'idle'
  let e8ChildStatus = 'inactive'

  const e8Boards = new Map([
    [e8RootA, { ...schemaMod.emptyBoard(), objective: 'Alpha 主控目标' }],
    [e8MutedPeer, { ...schemaMod.emptyBoard(), objective: 'Beta 对端协同目标' }],
    [e8DormantPeer, { ...schemaMod.emptyBoard(), objective: 'Gamma 休眠对端目标' }],
  ])

  const makeMockAgent = (id, title, getStatus = () => 'idle') => ({
    id,
    cwd: wsCwd,
    get status() { return getStatus() },
    session: { header: { title } },
    followup: (msg) => {
      if (!e8Followups.has(id)) e8Followups.set(id, [])
      e8Followups.get(id).push(msg)
    },
    steer: (msg) => {
      if (!e8Followups.has(id)) e8Followups.set(id, [])
      e8Followups.get(id).push(msg)
    },
    cancel: (cause) => e8Cancels.push({ id, cause }),
  })

  const e8AlphaAgent = makeMockAgent(e8RootA, 'Alpha主窗口')
  const e8BetaAgent = makeMockAgent(e8MutedPeer, 'Beta对端窗口', () => e8PeerStatus)
  const e8GammaAgent = makeMockAgent(e8DormantPeer, 'Gamma休眠窗口')
  const e8ChildAgent = makeMockAgent(e8ChildSubId, 'worker1', () => e8ChildStatus)

  const e8Subprocess = {
    spawn(spec) {
      const stdout = new EventEmitter()
      const stderr = new EventEmitter()
      let resolveDone
      const done = new Promise(res => { resolveDone = res })
      const rec = {
        spec,
        terminated: false,
        pushOut: s => stdout.emit('data', Buffer.from(String(s), 'utf8')),
        pushErr: s => stderr.emit('data', Buffer.from(String(s), 'utf8')),
        resolveDone: outcome => resolveDone(outcome),
      }
      e8SpawnedRuns.push(rec)
      return {
        stdout,
        stderr,
        done,
        terminate: () => {
          rec.terminated = true
          resolveDone({ exitCode: 130 })
        },
      }
    },
  }

  const e8HostState = {
    subagentRootMap: new Map([[e8ChildSubId, e8RootA], [e8DormantChildId, e8DormantPeer]]),
    subagentTreeCache: new Map(),
    activeBubbleRuns: new Map(),
    recentBubbleRuns: [],
    detectedHarnessProviders: new Map(),
    activeSubprocess: e8Subprocess,
    activeAutoContinue: { cancelSession: (sid, reason) => e8AcCancels.push({ sid, reason }) },
  }

  const e8Runtime = {
    get(k) {
      if (k === 'agents') {
        return {
          // NOTE: e8DormantPeer is intentionally absent here so resolveAgent() wakes it on demand in E8.5!
          get: id => (id === e8RootA ? e8AlphaAgent : (id === e8MutedPeer ? e8BetaAgent : (id === e8ChildSubId ? e8ChildAgent : null))),
          list: () => [e8AlphaAgent, e8BetaAgent, e8ChildAgent],
        }
      }
      if (k === 'sessionController') {
        return {
          resolveAgent: async (sid) => {
            e8ResolveCalls.push(sid)
            if (sid === e8DormantPeer) return { agent: e8GammaAgent }
            return { error: { code: 'session/not-found', message: 'not found' } }
          },
        }
      }
      if (k === 'subagents') {
        return {
          listDescendants: async (rootSid) => {
            if (rootSid === e8RootA) return [{ id: e8ChildSubId, parentId: e8RootA, name: 'worker1', path: 'worker1', mode: 'continuable' }]
            if (rootSid === e8DormantPeer) return [{ id: e8DormantChildId, parentId: e8DormantPeer, name: 'workerX', path: 'workerX', mode: 'continuable' }]
            return []
          },
          sendMessage: async (caller, targetChildId, content) => {
            e8PathASent.push({ callerId: caller.id, targetChildId, content })
            return `msg_${e8PathASent.length}`
          },
          interrupt: (id, authority) => e8SubInterrupts.push({ id, authority }),
        }
      }
      if (k === 'subprocess') return e8Subprocess
      return null
    },
  }

  const e8SubRt = subRtMod.createSubagentRuntime({
    hostState: e8HostState,
    boardFile: () => path.join(tmpRoot, 'e8-board-global.json'),
    boardFileFor: sid => path.join(tmpRoot, `e8-board-${sid}.json`),
    loadBoard: f => e8Boards.get(path.basename(f).replace(/^e8-board-|\.json$/g, '')) || schemaMod.emptyBoard(),
    saveBoard: noop,
    withBoardLock: (_f, fn) => fn(),
    resolveRootSessionId: sid => e8HostState.subagentRootMap.get(sid) || sid,
    getSessionCwd: () => wsCwd,
  })
  const e8Deps = {
    runtime: e8Runtime,
    hostState: e8HostState,
    resolveRootSessionId: (sid) => e8HostState.subagentRootMap.get(sid) || sid,
    resolveAgentIdentity: e8SubRt.resolveAgentIdentity,
    boardFileFor: sid => path.join(tmpRoot, `e8-board-${sid}.json`),
    boardForSession: f => e8Boards.get(path.basename(f).replace(/^e8-board-|\.json$/g, '')) || schemaMod.emptyBoard(),
    loadBoard: f => e8Boards.get(path.basename(f).replace(/^e8-board-|\.json$/g, '')) || schemaMod.emptyBoard(),
    refreshSubagentTree: e8SubRt.refreshSubagentTree,
    sessionName: (_rt, agOrSid) => {
      if (typeof agOrSid === 'string') {
        if (agOrSid === e8RootA) return 'Alpha主窗口'
        if (agOrSid === e8MutedPeer) return 'Beta对端窗口'
        if (agOrSid === e8DormantPeer) return 'Gamma休眠窗口'
        return ''
      }
      return agOrSid?.session?.header?.title || ''
    },
    findLiveCallerAgent: e8SubRt.findLiveCallerAgent,
    appendBoardLog: noop,
    getSessionCwd: () => wsCwd,
  }

  // E8.2 Cross-session envelope & pre-step delta carry exact return target (never chief-only)
  const crossSend = await netMod.deliverCrossMessage(e8Deps, {
    fromSession: e8RootA,
    fromLabel: 'agent',
    target: 'Beta对端窗口',
    text: '请核查接口规范后回传结果',
    mode: 'followup',
  })
  assert.equal(crossSend.ok, true)
  assert.equal(crossSend.deliveredPhysical, true)
  const betaMsgs = e8Followups.get(e8MutedPeer) || []
  assert.equal(betaMsgs.length, 1)
  const betaBody = (betaMsgs[0].content || []).map(c => c.text || '').join('\n')
  assert.ok(betaBody.includes(`target: "${e8RootA}"`), 'E8.2 cross-session envelope must include exact sender target ID')
  assert.ok(betaBody.includes('切勿只发给 "chief"'), 'E8.2 cross-session envelope must warn against replying only to local chief')

  // Unread silent incoming peer mail via consumePreStepDelta must also carry reply target
  const silentPeerMail = await netMod.deliverCrossMessage(e8Deps, {
    fromSession: e8RootA,
    fromLabel: 'agent',
    target: 'Beta对端窗口',
    text: '补充排队消息检查',
    mode: 'silent',
  })
  assert.equal(silentPeerMail.ok, true)
  const betaDelta = await netMod.consumePreStepDelta(e8Deps, e8BetaAgent)
  const betaDeltaTxt = (betaDelta?.content || []).map(c => c.text || '').join('\n')
  assert.ok(betaDeltaTxt.includes(`target: "${e8RootA}"`), 'E8.2 consumePreStepDelta cross-session mail must include reply target hint')

  // E8.3 local-cli completion wakeup + chain terminal wakeup + timeout auto-abort
  const fakeCodexBin = path.join(tmpRoot, process.platform === 'win32' ? 'fake-codex-e8.exe' : 'fake-codex-e8')
  const fakeGeminiBin = path.join(tmpRoot, process.platform === 'win32' ? 'fake-gemini-e8.exe' : 'fake-gemini-e8')
  fs.writeFileSync(fakeCodexBin, 'dummy')
  fs.writeFileSync(fakeGeminiBin, 'dummy')
  const prevBinEnv = {
    DSH_CHIEF_CODEX_BIN: process.env.DSH_CHIEF_CODEX_BIN,
    DSH_CHIEF_GEMINI_BIN: process.env.DSH_CHIEF_GEMINI_BIN,
  }
  try {
    process.env.DSH_CHIEF_CODEX_BIN = fakeCodexBin
    process.env.DSH_CHIEF_GEMINI_BIN = fakeGeminiBin
    netMod.detectLocalHarnessBinaries({ force: true })

    // Case 1: Single-hop local-cli completion automatically wakes idle lead
    const hSingle = await netMod.dispatchBubbleHarness(e8Deps, {
      rootId: e8RootA,
      provider: 'codex',
      text: '单棒自检代码',
      label: 'Codex Single',
    })
    assert.equal(hSingle.ok, true)
    assert.equal(hSingle.transport, 'local-cli')
    const run1 = e8SpawnedRuns[e8SpawnedRuns.length - 1]
    run1.pushOut('CODEX_SINGLE_DONE_OK')
    run1.resolveDone({ exitCode: 0 })
    await new Promise(r => setTimeout(r, 90))

    const alphaWakes1 = e8Followups.get(e8RootA) || []
    assert.equal(alphaWakes1.length, 1, 'E8.3 local-cli single-hop completion must wake idle lead once')
    const wakeTxt1 = (alphaWakes1[0].content || []).map(c => c.text || '').join('\n')
    assert.ok(wakeTxt1.includes('CODEX_SINGLE_DONE_OK') && wakeTxt1.includes('@codex'))
    const stAfterWake = stateMod.loadChiefState()
    const wokenMail = (stAfterWake.workspaces[e8RootA].mailbox || []).find(m => m && String(m.text || '').includes('CODEX_SINGLE_DONE_OK'))
    assert.ok(wokenMail && wokenMail.deliveredPhysical === true && wokenMail.routedStatus === 'delivered', 'E8.3 woken harness receipt must flip deliveredPhysical & routedStatus')
    assert.ok(wokenMail.readBy.includes(e8RootA), 'E8.3 woken harness receipt must mark rootId readBy to prevent duplicate pre-step delta')

    // Case 2: 2-hop chain waits until final hop settles before waking lead
    const hChain = await netMod.dispatchBubbleHarness(e8Deps, {
      rootId: e8RootA,
      provider: 'codex',
      text: '第一棒改造',
      label: 'Codex Chain Hop 1',
      chainNext: { provider: 'gemini', instruction: '复核第一棒产出' },
    })
    assert.equal(hChain.ok, true)
    const hop1 = e8SpawnedRuns[e8SpawnedRuns.length - 1]
    hop1.pushOut('HOP1_OUT')
    hop1.resolveDone({ exitCode: 0 })
    await new Promise(r => setTimeout(r, 80))
    assert.equal((e8Followups.get(e8RootA) || []).length, 1, 'E8.3 chain Hop 1 completion must NOT prematurely wake lead while Hop 2 runs')

    const hop2 = e8SpawnedRuns[e8SpawnedRuns.length - 1]
    hop2.pushOut('HOP2_FINAL_VERIFIED')
    hop2.resolveDone({ exitCode: 0 })
    await new Promise(r => setTimeout(r, 90))
    assert.equal((e8Followups.get(e8RootA) || []).length, 2, 'E8.3 chain final hop completion must wake lead')
    const wakeTxt2 = ((e8Followups.get(e8RootA) || [])[1].content || []).map(c => c.text || '').join('\n')
    assert.ok(wakeTxt2.includes('HOP2_FINAL_VERIFIED') && wakeTxt2.includes('@gemini'))

    // Case 3: Stalled local-cli hits timeoutMs, auto-terminates, releases lock & wakes lead
    const hHang = await netMod.dispatchBubbleHarness(e8Deps, {
      rootId: e8RootA,
      provider: 'codex',
      text: '模拟挂死进程',
      label: 'Codex Hang',
      timeoutMs: 120,
    })
    assert.equal(hHang.ok, true)
    const hangRun = e8SpawnedRuns[e8SpawnedRuns.length - 1]
    hangRun.pushOut('PARTIAL_BEFORE_HANG')
    await new Promise(r => setTimeout(r, 260))

    assert.equal(hangRun.terminated, true, 'E8.3 timeout must terminate stalled CLI handle')
    assert.equal(e8HostState.activeBubbleRuns.size, 0, 'E8.3 timeout must clear activeBubbleRuns so bubble lock releases')
    assert.equal(e8HostState.recentBubbleRuns[e8HostState.recentBubbleRuns.length - 1].status, 'timeout', 'E8.3 timeout must record status=timeout')
    assert.equal((e8Followups.get(e8RootA) || []).length, 3, 'E8.3 timeout must wake lead with timeout alert')
    const wakeTxtTimeout = ((e8Followups.get(e8RootA) || [])[2].content || []).map(c => c.text || '').join('\n')
    assert.ok(wakeTxtTimeout.includes('超时终止') && wakeTxtTimeout.includes('PARTIAL_BEFORE_HANG'))
  } finally {
    if (prevBinEnv.DSH_CHIEF_CODEX_BIN === undefined) delete process.env.DSH_CHIEF_CODEX_BIN
    else process.env.DSH_CHIEF_CODEX_BIN = prevBinEnv.DSH_CHIEF_CODEX_BIN
    if (prevBinEnv.DSH_CHIEF_GEMINI_BIN === undefined) delete process.env.DSH_CHIEF_GEMINI_BIN
    else process.env.DSH_CHIEF_GEMINI_BIN = prevBinEnv.DSH_CHIEF_GEMINI_BIN
    netMod.detectLocalHarnessBinaries({ force: true })
  }

  // E8.4 Emergency stop cancels running peer-session + subagent; digest preserves peer list on crowded board
  e8PeerStatus = 'running'
  e8ChildStatus = 'running'
  let stopStatus = 200
  let stopJson = null
  const stopReq = new EventEmitter()
  stopReq.method = 'POST'
  stopReq.url = '/api/dsh-chief/chief/link'
  await handlersMod.handleChiefLink({
    deps: { hostState: e8HostState },
    runtime: e8Runtime,
    makeChiefDeps: () => e8Deps,
    resolveRootSessionId: s => s,
    markSessionActivated: noop,
    requirePost: () => true,
    readBody: async () => ({ op: 'bubble_emergency_stop', session: e8RootA }),
    sendJson: (_rs, code, payload) => { stopStatus = code; stopJson = payload },
  }, stopReq, {})
  assert.equal(stopStatus, 200)
  assert.equal(stopJson.ok, true)
  assert.ok(e8Cancels.some(c => c.id === e8MutedPeer && c.cause?.kind === 'user'), 'E8.4 bubble_emergency_stop must call peerAgent.cancel({ kind: user }) on running peer-session')
  assert.ok(e8SubInterrupts.some(c => c.id === e8ChildSubId && c.authority?.kind === 'user'), 'E8.4 bubble_emergency_stop must call subagents.interrupt on running subagent')
  assert.ok(e8AcCancels.some(c => c.sid === e8MutedPeer) && e8AcCancels.some(c => c.sid === e8RootA), 'E8.4 bubble_emergency_stop must cancel auto-continue on both root & peers')
  e8PeerStatus = 'idle'
  e8ChildStatus = 'inactive'

  const crowdedBoard = {
    ...schemaMod.emptyBoard(),
    objective: '大型复杂协同系统端到端集成改造与门禁回归验证',
    bounds: {
      forbidden: Array.from({ length: 6 }, (_, i) => `禁止越权操作测试红线第${i + 1}条：严禁在未确认前擅自改动无关模块`),
      allowed: Array.from({ length: 5 }, (_, i) => `必做交付第${i + 1}条：每次修改后跑通完整单元测试并核查输出`),
      notes: Array.from({ length: 4 }, (_, i) => `注意事项第${i + 1}条：保持编码格式与跨窗口接口向后兼容`),
    },
    plan: Array.from({ length: 6 }, (_, i) => ({ id: `p${i + 1}`, text: `长规划步骤 ${i + 1}：核查并验证上游与下游全部接口契约一致性细节 `.repeat(2), done: false })),
    tasks: Array.from({ length: 10 }, (_, i) => ({ id: `t${i + 1}`, title: `长任务节点 ${i + 1}：排查并修复跨对话联动状态同步逻辑细节 `.repeat(2), status: i < 3 ? 'doing' : 'todo', owner: 'worker1' })),
    notes: [{ id: 'n1', title: '硬事实锚点', body: '关键架构锚点正文 '.repeat(30), tags: ['anchor'], pinned: true }],
  }
  const crowdedDigest = boardDigestMod.renderDigest(crowdedBoard, {
    linkedPeersCount: 2,
    linkedPeersProgress: [
      { rootId: e8MutedPeer, name: 'Beta对端窗口', objective: '联调接口验证', doneCount: 2, doingCount: 1, blockedCount: 0, cursorStep: '等待回信' },
      { rootId: e8DormantPeer, name: 'Gamma休眠窗口', objective: '单测补全', doneCount: 1, doingCount: 1, blockedCount: 0, cursorStep: '构建中' },
    ],
  })
  assert.ok(crowdedDigest.includes('🌐 协同网络共享进度'), 'E8.4 digest must keep linkedPeersProgress visible even on full/crowded boards')
  assert.ok(crowdedDigest.includes(`target="${e8MutedPeer}"`) && crowdedDigest.includes(`target="${e8DormantPeer}"`), 'E8.4 digest must keep all peer target IDs unclipped')
  assert.ok(crowdedDigest.includes('【强制执行铁律'), 'E8.4 digest must retain rules block after body')

  // E8.5 Dormant peer subagent wakeup via resolveAgent(peer.rootId) + dual-side pair mailbox persistence
  const dormantSend = await netMod.deliverCrossMessage(e8Deps, {
    fromSession: e8RootA,
    fromLabel: 'agent',
    target: 'Gamma休眠窗口/workerX',
    text: '跨窗唤醒休眠子代理执行核验',
    mode: 'steer',
  })
  assert.equal(dormantSend.ok, true, 'E8.5 cross-session send to dormant peer subagent must succeed via resolveAgent(peer.rootId)')
  assert.equal(dormantSend.deliveredPhysical, true)
  assert.equal(dormantSend.deliveryMode, 'subagent-send')
  assert.equal(dormantSend.resolvedAgentId, e8DormantChildId)
  assert.ok(e8ResolveCalls.includes(e8DormantPeer), 'E8.5 must invoke sessionController.resolveAgent on dormant peer rootId')
  assert.ok(e8PathASent.some(s => s.callerId === e8DormantPeer && s.targetChildId === e8DormantChildId), 'E8.5 subagents.sendMessage must use woken root callerAgent')

  const dualState = stateMod.loadChiefState()
  const recvMailCopy = (dualState.workspaces[e8DormantPeer]?.mailbox || []).find(m => m && m.id === dormantSend.mail.id)
  const sendMailCopy = (dualState.workspaces[e8RootA]?.mailbox || []).find(m => m && m.id === dormantSend.mail.id)
  assert.ok(recvMailCopy && sendMailCopy, 'E8.5 pair cross-session mail must persist on BOTH sender and recipient workspaces')
  const mergedCluster = stateMod.clusterView(dualState, e8RootA)
  assert.equal(mergedCluster.mailbox.filter(m => m && m.id === dormantSend.mail.id).length, 1, 'E8.5 clusterView must deduplicate mirrored pair mail by id')

  stateMod.setPeerLink(e8RootA, e8DormantPeer, false)
  const detachedState = stateMod.loadChiefState()
  assert.ok((detachedState.workspaces[e8RootA]?.mailbox || []).some(m => m && m.id === dormantSend.mail.id), 'E8.5 sender keeps sent mail log after unlinking peer')
  const alphaPreAfterSend = await netMod.consumePreStepDelta(e8Deps, e8AlphaAgent)
  const alphaPreText = (alphaPreAfterSend?.content || []).map(c => c.text || '').join('\n')
  assert.equal(alphaPreText.includes('跨窗唤醒休眠子代理执行核验'), false, 'E8.5 mirrored outgoing mail must NEVER bounce back into sender pre-step delta')

  // E8.6 L0 advisor background review retains `advice` suggestion cards without mutating Chief facts or messaging @lead
  const reviewMod = await import(modUrl('src/server/core/chief-review.js'))
  const e8L0Sess = 'e8-l0-advice-retainer'
  stateMod.activateChiefSession(e8L0Sess, { force: true })
  let e8L0LeadInjects = 0
  const e8L0Agent = {
    id: e8L0Sess,
    cwd: wsCwd,
    status: 'idle',
    session: {
      deriveMessages: () => [
        { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '帮忙看下配置' }] },
        { role: 'assistant', content: [{ type: 'text', text: '已完成检查，准备汇报建议。' }] },
      ],
    },
    followup: () => { e8L0LeadInjects += 1 },
    steer: () => { e8L0LeadInjects += 1 },
  }
  const e8L0Res = await reviewMod.runTurnReview({
    runtime: { get: () => null },
    hostState: e8HostState,
    resolveRootSessionId: s => s,
    resolveAgentIdentity: () => ({ self: 'lead', isChild: false }),
    getSubagentRoster: () => [],
    refreshSubagentTree: async () => [],
    boardFileFor: sid => path.join(tmpRoot, `e8-l0-board-${sid}.json`),
    sharedBoardFile: () => path.join(tmpRoot, 'e8-l0-board-global.json'),
    boardForSession: () => ({ ...schemaMod.emptyBoard(), objective: '验证 L0 建议卡保留' }),
    loadBoard: () => ({ ...schemaMod.emptyBoard(), objective: '验证 L0 建议卡保留' }),
    getSessionCwd: () => wsCwd,
    sessionName: () => 'L0测试窗口',
    appendBoardLog: noop,
    runAction: () => ({ ok: true }),
    answerMemory: () => [],
    callLlmOverride: async () => ({
      ok: true,
      text: JSON.stringify({
        summary: '发现可优化边界配置',
        shouldIntervene: false,
        goalStatus: 'in_progress',
        suggestions: [
          { kind: 'advice', title: 'L0后台建议', reason: '提醒核对边界配置', target: 'lead', draftText: '建议检查配置' },
        ],
        memoryChanges: [
          { op: 'add', text: '不应写入的事实', category: 'risk' },
        ],
      }),
    }),
  }, { agent: e8L0Agent, sessionId: e8L0Sess, turn: { index: 1 }, force: true })
  assert.equal(e8L0Res.ok, true, 'E8.6 L0 background review must succeed')
  const e8L0Ws = stateMod.loadChiefState({ forceDisk: true }).workspaces[e8L0Sess]
  assert.ok(
    (e8L0Ws.suggestions || []).some(s => s && s.kind === 'advice' && s.status === 'pending' && s.title === 'L0后台建议'),
    'E8.6 L0 background review must retain advice suggestions in workspace',
  )
  assert.equal((e8L0Ws.facts || []).length, 0, 'E8.6 L0 background review must NOT write Chief facts')
  assert.equal(e8L0LeadInjects, 0, 'E8.6 L0 background review must NOT message @lead')

  console.log('[E8 PASS] Cross-session closure & L0 advice: muted-peer auto-enable, exact reply hints, local-cli wake/timeout, emergency peer cancel, digest priority, dormant subagent & L0 advice retention')

  console.log('V240_ADVISOR_EVOLUTION_GATE_OK (E1..E8 all passed)')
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
