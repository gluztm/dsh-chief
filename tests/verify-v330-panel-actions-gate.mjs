#!/usr/bin/env node
/**
 * verify-v330-panel-actions-gate.mjs
 *
 * Direct HTTP-route end-to-end coverage for the 16 panel actions reported by
 * tools/check-action-surface.mjs (plus wall.setScope and handoff.setSyncOnDigest):
 *   - Collaboration & Tasks: task.dispatch, task.verify, team.interrupt, team.steer
 *   - Bounds: bounds.add, bounds.edit, bounds.pin, bounds.remove
 *   - Goal & Handoff: goal.approve, goal.reject, handoff.pin, handoff.reset, handoff.save
 *   - Guard Walls: wall.merge, wall.remove, wall.save
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG = path.resolve(__dirname, '..')

const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-chief-panel-actions-home-'))
const wsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-chief-panel-actions-ws-'))
const prevEnv = {
  HOME: process.env.HOME,
  USERPROFILE: process.env.USERPROFILE,
  DSH_HOME: process.env.DSH_HOME,
  DSH_CHIEF_DATA_DIR: process.env.DSH_CHIEF_DATA_DIR,
}

process.env.HOME = tmpHome
process.env.USERPROFILE = tmpHome
process.env.DSH_HOME = path.join(tmpHome, '.dsh')
process.env.DSH_CHIEF_DATA_DIR = path.join(tmpHome, 'notebook')
fs.mkdirSync(path.join(process.env.DSH_HOME, 'chief'), { recursive: true })
fs.mkdirSync(process.env.DSH_CHIEF_DATA_DIR, { recursive: true })

const { apply } = await import(pathToFileURL(path.join(PKG, 'index.js')).href)

function makeHarness() {
  const routes = new Map()
  const tools = new Map()
  const eventHandlers = new Map()
  const cleanups = []
  const agentList = []
  const agentMap = new Map()
  const descendants = new Map()
  const activationCalls = []
  const sentMessages = []
  const interruptCalls = []

  let resolveNamePassthrough = false
  const leadSid = 'session-panel-lead'
  const otherSid = 'session-panel-other'

  const makeLead = (sid, name) => ({
    id: sid,
    status: 'idle',
    cwd: wsDir,
    name,
    options: { provider: 'mock-a', model: 'model-parent', reasoningEffort: 'medium' },
    model: {
      current: () => ({ provider: 'mock-a', model: 'model-parent', reasoningEffort: 'medium' }),
      async select() {},
    },
    inject() { return true },
    followup() { return true },
    steer() { return true },
    session: {
      modelId: 'model-parent',
      providerId: 'mock-a',
      header: { cwd: wsDir, config: { provider: 'mock-a', model: 'model-parent' } },
      requestHeader: () => ({ cwd: wsDir, config: { provider: 'mock-a', model: 'model-parent' } }),
      deriveMessages: () => [],
      snapshotEvents: () => [],
    },
  })

  const leadAgent = makeLead(leadSid, 'lead')
  const otherAgent = makeLead(otherSid, 'other-lead')
  agentMap.set(leadSid, leadAgent)
  agentMap.set(otherSid, otherAgent)
  agentList.push(leadAgent, otherAgent)

  const runtime = {
    get(name) {
      return this[name] || null
    },
    connection: { requestRejection: () => null },
    workingDirectory: {
      defaultDirectory: wsDir,
      get: (sess) => (sess && sess.header && sess.header.cwd) || wsDir,
    },
    workspaceRegistry: {
      list: () => [{ id: 'ws-panel-actions', path: wsDir, sessionIds: [leadSid, otherSid], updatedAt: Date.now() }],
      archivedSessionIds: [],
    },
    sandboxPolicy: {
      defaultMode: 'workspace-write',
      workspaceRoot: wsDir,
      additionalWritableRoots: [],
    },
    subagentModelSelection: {
      defaultRoute: () => ({ provider: 'mock-a', model: 'model-parent' }),
      allowedRoutes: () => [
        { provider: 'mock-a', model: 'model-parent' },
        { provider: 'mock-b', model: 'model-worker' },
      ],
    },
    agents: {
      list: () => agentList.slice(),
      get: (sid) => agentMap.get(sid) || null,
    },
    subagents: {
      rootOf(agent) {
        if (!agent) return null
        return agent.parentId ? (agentMap.get(agent.parentId) || { id: agent.parentId }) : agent
      },
      namesOf(agent) {
        if (!agent || !agent.parentId) return { self: 'lead', parent: '' }
        return { self: agent.name || 'worker', parent: 'lead' }
      },
      async listDescendants(rootId) {
        return descendants.get(rootId) || []
      },
      async resolveName(_caller, targetName) {
        for (const a of agentList) {
          if (a.parentId && a.name === targetName) return a.id
        }
        if (resolveNamePassthrough) return targetName
        throw new Error(`unknown subagent ${targetName}`)
      },
      async startActivation(payload) {
        activationCalls.push(payload)
        const name = payload.name
        const parent = payload.parent
        const childId = `session-child-${name}`
        const childAgent = {
          id: childId,
          parentId: parent.id,
          name,
          status: 'running',
          cwd: wsDir,
          options: payload.agentOptions || { provider: 'mock-a', model: 'model-parent' },
          model: {
            current: () => payload.agentOptions || { provider: 'mock-a', model: 'model-parent' },
            async select() {},
          },
          inject() { return true },
          session: {
            header: { cwd: wsDir, config: payload.agentOptions || { provider: 'mock-a', model: 'model-parent' } },
            requestHeader: () => ({ cwd: wsDir, config: payload.agentOptions || { provider: 'mock-a', model: 'model-parent' } }),
            deriveMessages: () => [],
            snapshotEvents: () => [],
          },
        }
        agentMap.set(childId, childAgent)
        agentList.push(childAgent)
        const list = descendants.get(parent.id) || []
        list.push({ id: childId, parentId: parent.id, path: name, name, label: payload.label, mode: 'continuable' })
        descendants.set(parent.id, list)
        return { name, childId }
      },
      async sendMessage(_caller, targetId, blocks) {
        const text = Array.isArray(blocks) ? blocks.map(b => b.text || '').join('\n') : String(blocks || '')
        sentMessages.push({ targetId, text })
        return 'msg-panel-' + sentMessages.length
      },
      interrupt(targetId, opts) {
        interruptCalls.push({ targetId, opts })
      },
    },
    llm: {
      listProviders: () => [
        { id: 'mock-a', name: 'Mock A' },
        { id: 'mock-b', name: 'Mock B' },
      ],
      listModels: async (provId) => (
        provId === 'mock-b'
          ? [{ id: 'model-worker', name: 'Mock Worker' }]
          : [{ id: 'model-parent', name: 'Mock Parent' }]
      ),
      resolveModelInfo: async () => ({ defaultMaxTokens: 4096 }),
    },
    webServer: {
      register(route) {
        routes.set(route.path, route.handler)
        return () => routes.delete(route.path)
      },
    },
    tools: {
      register(def) {
        tools.set(def.name, def)
        return () => tools.delete(def.name)
      },
    },
    systemPrompt: {
      section() {
        return () => {}
      },
    },
  }

  const ctx = {
    get: name => runtime[name] || null,
    inject(_names, fn) {
      return fn({
        get: name => runtime[name] || null,
        effect: fn2 => {
          const d = typeof fn2 === 'function' ? fn2() : undefined
          if (typeof d === 'function') cleanups.push(d)
        },
        webServer: runtime.webServer,
        tools: runtime.tools,
        systemPrompt: runtime.systemPrompt,
        llm: runtime.llm,
      })
    },
    effect(fn) {
      const d = typeof fn === 'function' ? fn() : undefined
      if (typeof d === 'function') cleanups.push(d)
    },
    on(event, fn) {
      if (!eventHandlers.has(event)) eventHandlers.set(event, [])
      eventHandlers.get(event).push(fn)
      return () => {}
    },
  }

  apply(ctx)

  async function callRoute(routeWithQs, method = 'GET', bodyObj = null) {
    const urlPath = routeWithQs.split('?')[0]
    const handler = routes.get(urlPath)
    assert.ok(handler, `Missing route handler for ${urlPath}`)
    let statusCode = 200
    let bodyOut = ''
    const chunks = bodyObj !== null && bodyObj !== undefined
      ? [Buffer.from(JSON.stringify(bodyObj), 'utf8')]
      : []
    const req = Object.assign(Readable.from(chunks), {
      method,
      url: routeWithQs,
      headers: { host: '127.0.0.1:3456', origin: 'http://127.0.0.1:3456' },
      socket: { remoteAddress: '127.0.0.1' },
      destroy() {},
    })
    const res = {
      statusCode: 200,
      setHeader() {},
      end(chunk) {
        statusCode = this.statusCode
        bodyOut = chunk ? String(chunk) : ''
      },
    }
    await handler(req, res)
    return { status: statusCode, data: bodyOut ? JSON.parse(bodyOut) : null }
  }

  async function postAction(payload) {
    return callRoute('/api/dsh-chief/action', 'POST', { session: leadSid, by: 'user', ...payload })
  }

  return {
    leadSid,
    otherSid,
    leadAgent,
    activationCalls,
    sentMessages,
    interruptCalls,
    cleanups,
    setResolveNamePassthrough(v) { resolveNamePassthrough = Boolean(v) },
    callRoute,
    postAction,
  }
}

const h = makeHarness()

try {
  // =========================================================================
  // 1. Collaboration & Tasks: task.dispatch, task.verify, team.steer, team.interrupt
  // =========================================================================
  const depAdd = await h.postAction({ action: 'task.add', title: '前置契约检查' })
  assert.equal(depAdd.status, 200)
  const depId = depAdd.data.task.id

  const blockedAdd = await h.postAction({
    action: 'task.add',
    title: '被阻塞下游任务',
    blockedBy: [depId],
    subagent: 'worker-blocked',
  })
  assert.equal(blockedAdd.status, 200)
  const blockedId = blockedAdd.data.task.id

  const dispatchBlocked = await h.postAction({
    action: 'task.dispatch',
    id: blockedId,
    agent: 'worker-blocked',
  })
  assert.equal(dispatchBlocked.status, 400, 'task.dispatch must refuse task with unresolved blockedBy')
  assert.match(dispatchBlocked.data.error, /未完成的前置依赖/)

  const t1Add = await h.postAction({
    action: 'task.add',
    title: '实现面板动作门禁验证',
    subagent: 'worker-a',
    assumption: '接口保持幂等',
  })
  assert.equal(t1Add.status, 200)
  const t1Id = t1Add.data.task.id

  // #14 out-of-whitelist modelRef must fail cleanly
  const dispatchBadModel = await h.postAction({
    action: 'task.dispatch',
    id: t1Id,
    agent: 'worker-a',
    modelRef: 'evil/unauthorized-model',
  })
  assert.equal(dispatchBadModel.status, 400)
  assert.match(dispatchBadModel.data.error, /不在宿主允许范围内/)

  // Missing task id must fail cleanly
  const dispatchMissing = await h.postAction({
    action: 'task.dispatch',
    id: 't-does-not-exist',
    agent: 'worker-a',
  })
  assert.equal(dispatchMissing.status, 400)
  assert.match(dispatchMissing.data.error, /no such task/)

  // Valid task.dispatch with allowed non-parent modelRef
  const dispatchOk = await h.postAction({
    action: 'task.dispatch',
    id: t1Id,
    agent: 'worker-a',
    modelRef: 'mock-b/model-worker',
    reasoningEffort: 'high',
    prompt: '请先校验所有边界参数',
  })
  assert.equal(dispatchOk.status, 200, 'task.dispatch should succeed for valid task and allowed modelRef')
  assert.equal(dispatchOk.data.dispatched.agent, 'worker-a')
  assert.ok(dispatchOk.data.dispatched.childSessionId)
  assert.equal(dispatchOk.data.dispatched.mode, 'spawn:spawn')
  assert.equal(dispatchOk.data.task.status, 'doing')
  assert.equal(dispatchOk.data.board.cursor.expectedTaskId, t1Id)
  assert.equal(h.activationCalls.length, 1)
  assert.deepEqual(h.activationCalls[0].agentOptions, {
    provider: 'mock-b',
    model: 'model-worker',
    reasoningEffort: 'high',
  })

  // Re-dispatching an already active subagent reuses existing session via send_message
  const dispatchReuse = await h.postAction({
    action: 'task.dispatch',
    id: t1Id,
    agent: 'worker-a',
    prompt: '补充验证结果',
  })
  assert.equal(dispatchReuse.status, 200)
  assert.equal(dispatchReuse.data.dispatched.mode, 'send_message')
  assert.equal(h.activationCalls.length, 1, 're-dispatching existing subagent must not spawn a second activation')
  assert.equal(h.sentMessages.length, 1)

  // task.verify: failure paths then success + snapshot persistence check
  const verifyBadIdx = await h.postAction({
    action: 'task.verify',
    id: t1Id,
    assumptionIndex: 9,
    note: '越界索引',
  })
  assert.equal(verifyBadIdx.status, 400)
  assert.match(verifyBadIdx.data.error, /no such assumption index/)

  const verifyMissingTask = await h.postAction({
    action: 'task.verify',
    id: 't-missing',
    assumptionIndex: 0,
  })
  assert.equal(verifyMissingTask.status, 400)
  assert.match(verifyMissingTask.data.error, /no such task/)

  const verifyOk = await h.postAction({
    action: 'task.verify',
    id: t1Id,
    assumptionIndex: 0,
    note: '单测与真机核对通过',
  })
  assert.equal(verifyOk.status, 200)
  assert.equal(verifyOk.data.task.assumptions[0].verified, true)
  assert.ok(verifyOk.data.task.assumptions[0].verifiedAt > 0)
  assert.equal(verifyOk.data.task.assumptions[0].note, '单测与真机核对通过')

  const snapAfterVerify = await h.callRoute(`/api/dsh-chief/snapshot?session=${h.leadSid}`, 'GET')
  const verifiedTask = snapAfterVerify.data.board.tasks.find(t => t.id === t1Id)
  assert.equal(verifiedTask.assumptions[0].verified, true)
  assert.equal(verifiedTask.assumptions[0].note, '单测与真机核对通过')

  // team.steer: empty message, unknown agent, then valid steer
  const steerEmpty = await h.postAction({
    action: 'team.steer',
    id: t1Id,
    agent: 'worker-a',
    message: '   ',
  })
  assert.equal(steerEmpty.status, 400)
  assert.match(steerEmpty.data.error, /requires message/)

  const steerUnknown = await h.postAction({
    action: 'team.steer',
    id: t1Id,
    agent: 'ghost-worker',
    message: 'hello',
  })
  assert.equal(steerUnknown.status, 400)
  assert.match(steerUnknown.data.error, /找不到子代理/)

  const steerOk = await h.postAction({
    action: 'team.steer',
    id: t1Id,
    agent: 'worker-a',
    message: '请补充边界异常用例',
  })
  assert.equal(steerOk.status, 200)
  assert.equal(steerOk.data.agent, 'worker-a')
  assert.ok(steerOk.data.messageId)
  assert.equal(h.sentMessages.at(-1).text, '请补充边界异常用例')
  assert.ok(steerOk.data.board.log.some(l => String(l.text || '').includes('向子代理 worker-a 发送引导指令')))

  // team.interrupt: unknown agent, then valid interrupt
  const interruptUnknown = await h.postAction({
    action: 'team.interrupt',
    id: t1Id,
    agent: 'ghost-worker',
  })
  assert.equal(interruptUnknown.status, 400)
  assert.match(interruptUnknown.data.error, /找不到子代理/)

  const interruptOk = await h.postAction({
    action: 'team.interrupt',
    id: t1Id,
    agent: 'worker-a',
  })
  assert.equal(interruptOk.status, 200)
  assert.equal(interruptOk.data.interrupted, 'worker-a')
  assert.equal(h.interruptCalls.length, 1)
  assert.equal(h.interruptCalls[0].opts.kind, 'ancestor')
  assert.equal(h.interruptCalls[0].opts.agent, h.leadAgent)
  const interruptedTask = interruptOk.data.board.tasks.find(t => t.id === t1Id)
  assert.equal(interruptedTask.status, 'blocked')
  assert.match(interruptedTask.note, /\[已中断子代理 worker-a\]/)

  // DSH 0.3.0-rc.4 compatibility: resolveName returns unknown single-token names verbatim
  // instead of throwing; task.dispatch must still spawn via startActivation (not sendMessage),
  // and team.steer / team.interrupt must reject unknown targets cleanly.
  h.setResolveNamePassthrough(true)
  try {
    const tPassAdd = await h.postAction({
      action: 'task.add',
      title: 'DSH 0.3.0 单 token 透传兼容验证',
      subagent: 'worker-passthrough',
    })
    assert.equal(tPassAdd.status, 200)
    const sentBefore = h.sentMessages.length
    const actBefore = h.activationCalls.length
    const dispatchPass = await h.postAction({
      action: 'task.dispatch',
      id: tPassAdd.data.task.id,
      agent: 'worker-passthrough',
      modelRef: 'mock-b/model-worker',
    })
    assert.equal(dispatchPass.status, 200, 'task.dispatch must spawn when resolveName passes through unknown single-token name')
    assert.equal(dispatchPass.data.dispatched.mode, 'spawn:spawn')
    assert.equal(h.activationCalls.length, actBefore + 1)
    assert.equal(h.sentMessages.length, sentBefore)

    const steerPassMiss = await h.postAction({
      action: 'team.steer',
      id: tPassAdd.data.task.id,
      agent: 'ghost-passthrough',
      message: 'should fail',
    })
    assert.equal(steerPassMiss.status, 400)
    assert.match(steerPassMiss.data.error, /找不到子代理/)

    const intPassMiss = await h.postAction({
      action: 'team.interrupt',
      id: tPassAdd.data.task.id,
      agent: 'ghost-passthrough',
    })
    assert.equal(intPassMiss.status, 400)
    assert.match(intPassMiss.data.error, /找不到子代理/)
  } finally {
    h.setResolveNamePassthrough(false)
  }
  console.log('[PASS] Collaboration & Task panel actions (task.dispatch, task.verify, team.steer, team.interrupt)')

  // =========================================================================
  // 2. Bounds: bounds.add, bounds.edit, bounds.pin, bounds.remove
  // =========================================================================
  const boundsAddEmpty = await h.postAction({ action: 'bounds.add', field: 'forbidden', item: '   ' })
  assert.equal(boundsAddEmpty.status, 400)
  const boundsAddBadField = await h.postAction({ action: 'bounds.add', field: 'badcol', item: 'x' })
  assert.equal(boundsAddBadField.status, 400)

  const boundsAddLocal = await h.postAction({
    action: 'bounds.add',
    field: 'forbidden',
    item: '禁止强制推送',
    pinned: false,
  })
  assert.equal(boundsAddLocal.status, 200)
  assert.equal(boundsAddLocal.data.pinned, false)
  assert.ok(boundsAddLocal.data.board.bounds.forbidden.includes('禁止强制推送'))

  const otherSnapLocal = await h.callRoute(`/api/dsh-chief/snapshot?session=${h.otherSid}`, 'GET')
  assert.equal(otherSnapLocal.data.board.bounds.forbidden.includes('禁止强制推送'), false, 'local bound must not leak to other session')

  const boundsAddGlobal = await h.postAction({
    action: 'bounds.add',
    field: 'allowed',
    item: '只改目标模块',
    pinned: true,
  })
  assert.equal(boundsAddGlobal.status, 200)
  assert.equal(boundsAddGlobal.data.pinned, true)

  const otherSnapGlobal = await h.callRoute(`/api/dsh-chief/snapshot?session=${h.otherSid}`, 'GET')
  assert.ok(otherSnapGlobal.data.board.bounds.allowed.includes('只改目标模块'), 'pinned bound must appear in other session')

  // bounds.edit: missing args, local edit, global edit
  const boundsEditMissing = await h.postAction({ action: 'bounds.edit', field: 'forbidden', oldItem: '', item: 'x' })
  assert.equal(boundsEditMissing.status, 400)

  const boundsEditLocal = await h.postAction({
    action: 'bounds.edit',
    field: 'forbidden',
    oldItem: '禁止强制推送',
    item: '禁止 git push --force',
  })
  assert.equal(boundsEditLocal.status, 200)
  assert.equal(boundsEditLocal.data.board.bounds.forbidden.includes('禁止强制推送'), false)
  assert.ok(boundsEditLocal.data.board.bounds.forbidden.includes('禁止 git push --force'))

  const boundsEditGlobal = await h.postAction({
    action: 'bounds.edit',
    field: 'allowed',
    oldItem: '只改目标模块',
    item: '仅修改目标模块及对应单测',
  })
  assert.equal(boundsEditGlobal.status, 200)
  assert.equal(boundsEditGlobal.data.pinned, true)
  const otherSnapAfterEdit = await h.callRoute(`/api/dsh-chief/snapshot?session=${h.otherSid}`, 'GET')
  assert.ok(otherSnapAfterEdit.data.board.bounds.allowed.includes('仅修改目标模块及对应单测'))
  assert.equal(otherSnapAfterEdit.data.board.bounds.allowed.includes('只改目标模块'), false)

  // bounds.pin: empty error, promote to global, demote to local, pause, resume
  const boundsPinEmpty = await h.postAction({ action: 'bounds.pin', field: 'forbidden', item: '' })
  assert.equal(boundsPinEmpty.status, 400)

  const pinPromote = await h.postAction({
    action: 'bounds.pin',
    field: 'forbidden',
    item: '禁止 git push --force',
    pinned: true,
  })
  assert.equal(pinPromote.status, 200)
  assert.equal(pinPromote.data.pinned, true)
  const otherSnapPin = await h.callRoute(`/api/dsh-chief/snapshot?session=${h.otherSid}`, 'GET')
  assert.ok(otherSnapPin.data.board.bounds.forbidden.includes('禁止 git push --force'))

  const pinDemote = await h.postAction({
    action: 'bounds.pin',
    field: 'forbidden',
    item: '禁止 git push --force',
    pinned: false,
  })
  assert.equal(pinDemote.status, 200)
  assert.equal(pinDemote.data.pinned, false)
  assert.ok(pinDemote.data.board.bounds.forbidden.includes('禁止 git push --force'))
  const otherSnapUnpin = await h.callRoute(`/api/dsh-chief/snapshot?session=${h.otherSid}`, 'GET')
  assert.equal(otherSnapUnpin.data.board.bounds.forbidden.includes('禁止 git push --force'), false)

  const pinPause = await h.postAction({
    action: 'bounds.pin',
    field: 'forbidden',
    item: '禁止 git push --force',
    paused: true,
  })
  assert.equal(pinPause.status, 200)
  assert.equal(pinPause.data.paused, true)
  assert.equal(pinPause.data.board.bounds.forbidden.includes('禁止 git push --force'), false)
  assert.ok(pinPause.data.board.pausedBounds.forbidden.includes('禁止 git push --force'))

  const pinResume = await h.postAction({
    action: 'bounds.pin',
    field: 'forbidden',
    item: '禁止 git push --force',
    paused: false,
  })
  assert.equal(pinResume.status, 200)
  assert.equal(pinResume.data.paused, false)
  assert.ok(pinResume.data.board.bounds.forbidden.includes('禁止 git push --force'))
  assert.equal(pinResume.data.board.pausedBounds.forbidden.includes('禁止 git push --force'), false)

  // bounds.remove: empty error, remove local + global
  const boundsRemEmpty = await h.postAction({ action: 'bounds.remove', field: 'forbidden', item: '' })
  assert.equal(boundsRemEmpty.status, 400)

  const boundsRemLocal = await h.postAction({
    action: 'bounds.remove',
    field: 'forbidden',
    item: '禁止 git push --force',
  })
  assert.equal(boundsRemLocal.status, 200)
  assert.equal(boundsRemLocal.data.board.bounds.forbidden.includes('禁止 git push --force'), false)

  const boundsRemGlobal = await h.postAction({
    action: 'bounds.remove',
    field: 'allowed',
    item: '仅修改目标模块及对应单测',
  })
  assert.equal(boundsRemGlobal.status, 200)
  const otherSnapRem = await h.callRoute(`/api/dsh-chief/snapshot?session=${h.otherSid}`, 'GET')
  assert.equal(otherSnapRem.data.board.bounds.allowed.includes('仅修改目标模块及对应单测'), false)
  console.log('[PASS] Bounds panel actions (bounds.add, bounds.edit, bounds.pin, bounds.remove)')

  // =========================================================================
  // 3. Goal & Handoff: goal.reject, goal.approve, handoff.save, handoff.pin, handoff.reset, handoff.setSyncOnDigest
  // =========================================================================
  const modeGoal = await h.postAction({ action: 'mode.set', mode: 'goal' })
  assert.equal(modeGoal.status, 200)
  const proposeGoal = await h.postAction({
    action: 'goal.proposeApproval',
    objective: '完成 3.3.0 面板动作闭环测试',
    summary: '全部 16 项面板动作已完成验证',
    evidence: 'verify-v330-panel-actions-gate.mjs',
  })
  assert.equal(proposeGoal.status, 200)
  assert.equal(proposeGoal.data.goalApproval.status, 'pending')

  const goalReject = await h.postAction({
    action: 'goal.reject',
    reason: '需补充 3.3.0 真机联调证据',
  })
  assert.equal(goalReject.status, 200)
  assert.equal(goalReject.data.goalApproval.status, 'rejected')
  assert.equal(goalReject.data.goalApproval.rejectReason, '需补充 3.3.0 真机联调证据')
  assert.equal(goalReject.data.mode, 'goal')

  const goalApprove = await h.postAction({ action: 'goal.approve' })
  assert.equal(goalApprove.status, 200)
  assert.equal(goalApprove.data.goalApproval.status, 'approved')
  assert.equal(goalApprove.data.mode, 'plan')
  assert.ok(goalApprove.data.board.memory.some(m => String(m.title || '').includes('目标结项批准')))

  // handoff.save
  const customHandoffText = '# 自定义交接单\n已完成 16 项面板动作验证'
  const handoffSave = await h.postAction({
    action: 'handoff.save',
    text: customHandoffText,
    source: 'human',
  })
  assert.equal(handoffSave.status, 200)
  assert.equal(handoffSave.data.handoff.source, 'human')
  assert.equal(handoffSave.data.handoff.customText, customHandoffText)

  const handoffGetSaved = await h.callRoute(`/api/dsh-chief/handoff?session=${h.leadSid}`, 'GET')
  assert.equal(handoffGetSaved.status, 200)
  assert.equal(handoffGetSaved.data.text, customHandoffText)

  // handoff.pin (true -> protect against chief overwrite -> false)
  const handoffPinOn = await h.postAction({ action: 'handoff.pin', pinned: true })
  assert.equal(handoffPinOn.status, 200)
  assert.equal(handoffPinOn.data.handoff.pinned, true)

  const handoffOverwriteBlocked = await h.postAction({
    action: 'handoff.save',
    text: '助手试图覆写已定住交接单',
    source: 'chief',
    by: 'chief',
  })
  assert.equal(handoffOverwriteBlocked.status, 400)
  assert.equal(handoffOverwriteBlocked.data.pinned, true)
  const handoffStillIntact = await h.callRoute(`/api/dsh-chief/handoff?session=${h.leadSid}`, 'GET')
  assert.equal(handoffStillIntact.data.text, customHandoffText)

  const handoffPinOff = await h.postAction({ action: 'handoff.pin', pinned: false })
  assert.equal(handoffPinOff.status, 200)
  assert.equal(handoffPinOff.data.handoff.pinned, false)

  // handoff.reset
  const handoffReset = await h.postAction({ action: 'handoff.reset' })
  assert.equal(handoffReset.status, 200)
  assert.equal(handoffReset.data.handoff.source, 'auto')
  assert.equal(handoffReset.data.handoff.customText, '')
  assert.equal(handoffReset.data.handoff.pinned, false)

  // handoff.pin on auto mode with snapshotText freezes then unfreezes cleanly
  const handoffFreeze = await h.postAction({
    action: 'handoff.pin',
    pinned: true,
    snapshotText: '# 自动冻结快照',
  })
  assert.equal(handoffFreeze.status, 200)
  assert.equal(handoffFreeze.data.handoff.frozenFromAuto, true)
  assert.equal(handoffFreeze.data.handoff.customText, '# 自动冻结快照')

  const handoffUnfreeze = await h.postAction({ action: 'handoff.pin', pinned: false })
  assert.equal(handoffUnfreeze.status, 200)
  assert.equal(handoffUnfreeze.data.handoff.frozenFromAuto, false)
  assert.equal(handoffUnfreeze.data.handoff.customText, '')

  // handoff.setSyncOnDigest
  const syncOn = await h.postAction({ action: 'handoff.setSyncOnDigest', enabled: true })
  assert.equal(syncOn.status, 200)
  assert.equal(syncOn.data.handoff.syncOnDigest, true)
  const syncOff = await h.postAction({ action: 'handoff.setSyncOnDigest', enabled: false })
  assert.equal(syncOff.status, 200)
  assert.equal(syncOff.data.handoff.syncOnDigest, false)
  console.log('[PASS] Goal & Handoff panel actions (goal.approve, goal.reject, handoff.save, handoff.pin, handoff.reset)')

  // =========================================================================
  // 4. Guard Walls: wall.save, wall.setScope, wall.merge, wall.remove
  // =========================================================================
  const wallBadTitle = await h.postAction({
    action: 'wall.save',
    wall: { title: '  ', ruleType: 'forbid_cmd', patterns: ['rm -rf'] },
  })
  assert.equal(wallBadTitle.status, 400)

  const wallBadPatterns = await h.postAction({
    action: 'wall.save',
    wall: { title: '空条件规则', ruleType: 'forbid_cmd', patterns: [] },
  })
  assert.equal(wallBadPatterns.status, 400)

  const w1Save = await h.postAction({
    action: 'wall.save',
    wall: {
      title: '禁跑强制清理命令',
      ruleType: 'forbid_cmd',
      patterns: ['git\\s+clean\\s+-fd'],
      scope: 'global',
      reason: '防止误删未跟踪文件',
      writeOnly: false,
      source: 'manual',
    },
  })
  assert.equal(w1Save.status, 200)
  const w1Id = w1Save.data.wall.id
  assert.ok(w1Id)
  assert.ok(w1Save.data.guardWalls.some(w => w.id === w1Id))

  const w2Save = await h.postAction({
    action: 'wall.save',
    wall: {
      title: '禁跑强推命令',
      ruleType: 'forbid_cmd',
      patterns: ['git\\s+push\\s+--force'],
      scope: 'global',
      reason: '防止覆盖远端历史',
      writeOnly: false,
      source: 'manual',
    },
  })
  assert.equal(w2Save.status, 200)
  const w2Id = w2Save.data.wall.id

  const w3Save = await h.postAction({
    action: 'wall.save',
    wall: {
      title: '禁碰密钥文件',
      ruleType: 'forbid_path',
      patterns: ['secrets/**'],
      scope: 'workspace',
      reason: '保护凭据目录',
      writeOnly: true,
      source: 'manual',
    },
  })
  assert.equal(w3Save.status, 200)
  const w3Id = w3Save.data.wall.id

  // wall.setScope transitions
  for (const nextScope of ['workspace', 'paused', 'global']) {
    const scRes = await h.postAction({ action: 'wall.setScope', wallId: w1Id, scope: nextScope })
    assert.equal(scRes.status, 200)
    const found = scRes.data.guardWalls.find(w => w.id === w1Id)
    assert.equal(found.scope, nextScope)
  }

  // wall.merge: cross-type merge must fail, same-type merge must succeed
  const mergeCrossType = await h.postAction({
    action: 'wall.merge',
    wallIds: [w1Id, w3Id],
    autoGroup: false,
  })
  assert.equal(mergeCrossType.status, 400)

  const mergeSameType = await h.postAction({
    action: 'wall.merge',
    wallIds: [w1Id, w2Id],
    autoGroup: false,
  })
  assert.equal(mergeSameType.status, 200)
  assert.equal(mergeSameType.data.mergedCount, 2)
  assert.equal(mergeSameType.data.createdCount, 1)
  const mergedWall = mergeSameType.data.wall
  assert.ok(mergedWall && mergedWall.id)
  assert.ok(mergedWall.patterns.includes('git\\s+clean\\s+-fd'))
  assert.ok(mergedWall.patterns.includes('git\\s+push\\s+--force'))
  assert.equal(mergeSameType.data.guardWalls.some(w => w.id === w1Id || w.id === w2Id), false)

  // wall.remove: missing id fails, existing ids succeed
  const wallRemoveMissing = await h.postAction({ action: 'wall.remove', wallId: 'wall-nonexistent' })
  assert.equal(wallRemoveMissing.status, 400)

  const wallRemoveMerged = await h.postAction({ action: 'wall.remove', wallId: mergedWall.id })
  assert.equal(wallRemoveMerged.status, 200)
  assert.equal(wallRemoveMerged.data.guardWalls.some(w => w.id === mergedWall.id), false)

  const wallRemoveW3 = await h.postAction({ action: 'wall.remove', wallId: w3Id })
  assert.equal(wallRemoveW3.status, 200)
  assert.equal(wallRemoveW3.data.guardWalls.some(w => w.id === w3Id), false)
  console.log('[PASS] Guard Wall panel actions (wall.save, wall.setScope, wall.merge, wall.remove)')

  console.log('ALL 16+ PANEL ACTIONS GATE PASSED')
} finally {
  for (const fn of h.cleanups) {
    try { fn() } catch {}
  }
  for (const [k, v] of Object.entries(prevEnv)) {
    if (v === undefined) delete process.env[k]
    else process.env[k] = v
  }
  fs.rmSync(tmpHome, { recursive: true, force: true })
  fs.rmSync(wsDir, { recursive: true, force: true })
}
