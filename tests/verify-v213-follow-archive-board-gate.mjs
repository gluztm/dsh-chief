#!/usr/bin/env node
/**
 * verify-v213-follow-archive-board-gate.mjs
 *
 * Regression gate covering DSH Chief v2.1.0 fixes:
 *   - G1: Follow-mode reads live `model/selection` over stale `request/header`; per-session modelRef no longer leaks globally
 *   - G2: `archive.save` / `mutateArchive` accepts `summary + points` without explicit `title/body`; `chief-review` writes `sessionArchives` & orthogonally reroutes forensic items out of `MEMORY.md`
 *   - G3: `parsePlanStepInput` recognizes `[✓]`/`[x]`/`✅` (not `[✗]`/`[ ]`), strips marker clutter, `normalizeBoard` heals legacy boards, and `task.update` accepts `s-...` plan step IDs
 *   - G4: L2 `chief.request` paired suggestion & approval deduplicate mutually via `linkedApprovalId`
 *   - G5: `auto-continue` skips immediate 1.5s retry when provider returns explicit >=30s rate-limit cooldown (`reset in 4 minutes`)
 */

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG = path.resolve(__dirname, '..')

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-v213-gate-'))
const dshHome = path.join(tmpRoot, 'dsh-home')
const chiefDataDir = path.join(tmpRoot, 'chief-data')
const boardDir = path.join(tmpRoot, 'boards')
fs.mkdirSync(dshHome, { recursive: true })
fs.mkdirSync(chiefDataDir, { recursive: true })
fs.mkdirSync(boardDir, { recursive: true })

process.env.DSH_HOME = dshHome
process.env.DSH_CHIEF_DATA_DIR = chiefDataDir

function modUrl(rel) {
  return pathToFileURL(path.join(PKG, rel)).href
}

try {
  const modelsMod = await import(modUrl('src/server/core/chief-models.js'))
  const stateMod = await import(modUrl('src/server/core/chief-state.js'))
  const archivesMod = await import(modUrl('src/server/memory/archives.js'))
  const schemaMod = await import(modUrl('src/server/board/board-schema.js'))
  const storeMod = await import(modUrl('src/server/board/board-store.js'))
  const actionsMod = await import(modUrl('src/server/board/board-actions.js'))
  const digestMod = await import(modUrl('src/server/memory/digest.js'))
  const reviewMod = await import(modUrl('src/server/core/chief-review.js'))
  const cmdOpsMod = await import(modUrl('src/server/core/command-ops.js'))
  const approvalsMod = await import(modUrl('src/server/core/chief-approvals.js'))
  const autoContMod = await import(modUrl('src/server/board/auto-continue.js'))

  // =========================================================================
  // G1: Live model/selection priority + no global modelRef leak
  // =========================================================================
  const agentWithNewerSel = {
    session: {
      requestHeader: () => ({ config: { provider: 'devin', model: 'swe-2-1' } }),
      snapshotEvents: () => [
        { type: 'request/header', data: { header: { config: { provider: 'devin', model: 'swe-2-1' } } } },
        { type: 'assistant/message', data: { text: 'old turn' } },
        { type: 'model/selection', data: { provider: 'loomy', model: 'deepseek-v4-flash-1017' } },
      ],
    },
  }
  assert.equal(
    modelsMod.extractAgentModelRef(agentWithNewerSel),
    'loomy/deepseek-v4-flash-1017',
    'G1: newer model/selection event must override stale requestHeader()',
  )

  const agentWithNewerHeader = {
    session: {
      snapshotEvents: () => [
        { type: 'model/selection', data: { provider: 'loomy', model: 'deepseek-v4-flash-1017' } },
        { type: 'request/header', data: { header: { config: { provider: 'workbuddy-global', model: 'deepseek-v4.1-flash' } } } },
      ],
    },
  }
  assert.equal(
    modelsMod.extractAgentModelRef(agentWithNewerHeader),
    'workbuddy-global/deepseek-v4.1-flash',
    'G1: newer request/header event must win over older model/selection',
  )

  stateMod.updateChiefConfig({ sessionId: 'sess-g1-a', modelRef: 'devin/swe-2-1' })
  const stAfterA = stateMod.loadChiefState()
  assert.equal(stAfterA.config.modelRef, '', 'G1: pinning a model inside session A must not leak into global config.modelRef')
  assert.equal(stateMod.resolveWorkspaceConfig(stAfterA, 'sess-g1-a').modelRef, 'devin/swe-2-1')
  assert.equal(stateMod.resolveWorkspaceConfig(stAfterA, 'sess-g1-b').modelRef, '', 'G1: unrelated session B must stay in follow mode')

  stateMod.updateChiefConfig({ sessionId: 'sess-g1-a', modelRef: '' })
  assert.equal(
    stateMod.resolveWorkspaceConfig(stateMod.loadChiefState(), 'sess-g1-a').modelRef,
    '',
    'G1: setting modelRef to "" must restore follow mode on sess-g1-a cleanly',
  )

  stateMod.updateChiefConfig({ sessionId: 'sess-g1-b', paceMode: 'smart' })
  assert.equal(
    stateMod.loadChiefState().workspaces['sess-g1-b']?.config?.modelRef,
    undefined,
    'G1: lazy ws.config initialization must not freeze inherited global modelRef when modelRef is not explicitly patched',
  )

  // =========================================================================
  stateMod.updateChiefConfig({ sessionId: 'sess-g1-a', modelScope: 'global', modelRef: 'provider/team-default' })
  const inherited = () => stateMod.resolveWorkspaceConfig(stateMod.loadChiefState(), 'sess-g1-b').modelRef
  assert.equal(inherited(), 'provider/team-default')
  stateMod.updateChiefConfig({ sessionId: 'sess-g1-a', modelRef: '' })
  assert.equal(inherited(), 'provider/team-default', 'G1: follow in one chat must not clear the global model')
  stateMod.updateChiefConfig({ sessionId: 'sess-g1-a', modelScope: 'global', modelRef: '' })
  assert.equal(inherited(), '')

  // G2: Archive tolerance (`summary + points`) & chief-review sessionArchives split
  // =========================================================================
  const archTarget = { rootSessionId: 'sess-g2', vaultScope: 'session', cwd: tmpRoot }
  const savedFromPoints = archivesMod.mutateArchive({
    op: 'save',
    vaultScope: 'session',
    folder: 'incidents',
    summary: 'ELECTRON_RUN_AS_NODE 追凶终局：确认宿主 workerNodeModeEnv 注入',
    paperclip: 'gold',
    points: [
      { title: '毒源定位', cue: 'DSH app.asar workerNodeModeEnv', detail: '子进程继承 ELECTRON_RUN_AS_NODE=1' },
      { title: '三层叠加', cue: 'Clash AI 组 HK 节点导致 Gemini 拒服', detail: '切换至 US/SG 节点恢复' },
    ],
    rootSessionId: 'sess-g2',
  }, archTarget)
  assert.equal(savedFromPoints.ok, true, 'G2: mutateArchive must accept summary + points without explicit title/body')
  assert.ok(savedFromPoints.item.title.includes('ELECTRON_RUN_AS_NODE'), 'G2: synthesized title should use summary/point')
  assert.ok(savedFromPoints.item.body.includes('workerNodeModeEnv'), 'G2: synthesized body should include structured points')

  const splitRes = reviewMod.splitMemoryAndArchiveChanges(
    [
      { op: 'add', category: 'preference', text: '汇报先给结论再附证据' },
      {
        op: 'add',
        category: 'architecture',
        text: '追凶终局：app.asar 里的 workerNodeModeEnv 在启动子进程时注入 ELECTRON_RUN_AS_NODE=1，导致桌面端应用降级为纯 Node 模式',
      },
    ],
    [],
  )
  assert.equal(splitRes.memoryChanges.length, 1, 'G2: concise preference must remain in memoryChanges')
  assert.equal(splitRes.memoryChanges[0].text, '汇报先给结论再附证据')
  assert.equal(splitRes.sessionArchives.length, 1, 'G2: heavy forensic finding must be rerouted to sessionArchives')
  assert.equal(splitRes.sessionArchives[0].folder, 'incidents')

  const reviewSid = 'sess-g2-review'
  const boardStore = storeMod.createBoardStore({ resolveRootSessionId: s => s })
  const reviewBoardFile = boardStore.boardFileFor(reviewSid)
  const b2 = boardStore.loadBoard(reviewBoardFile)
  b2.objective = '排查并根治环境异常'
  boardStore.saveBoard(b2, reviewBoardFile)
  stateMod.mutateChiefState((s) => {
    const ws = stateMod.ensureWorkspace(s, reviewSid)
    ws.config = { ...(ws.config || {}), sessionEnabled: true, permissionMode: 'strategist' }
  })
  const revOut = await reviewMod.runTurnReview({
    runtime: { get: () => null },
    hostState: { activeRuntime: null },
    resolveRootSessionId: id => id,
    getSessionCwd: () => tmpRoot,
    refreshSubagentTree: async () => [],
    sessionName: (_rt, id) => String(id || ''),
    withBoardLock: boardStore.withBoardLock,
    boardFile: boardStore.boardFile,
    boardFileFor: boardStore.boardFileFor,
    loadBoard: boardStore.loadBoard,
    saveBoard: boardStore.saveBoard,
    boardForSession: boardStore.boardForSession,
    getSubagentRoster: () => [],
    callLlmOverride: async () => ({
      ok: true,
      modelRef: 'mock/test',
      text: JSON.stringify({
        memoryChanges: [{ op: 'add', category: 'preference', text: '以后报错直接给根因和验证结果' }],
        sessionArchives: [
          {
            title: 'DSH workerNodeModeEnv 污染链条取证',
            folder: 'incidents',
            summary: '主进程 workerNodeModeEnv 写入 ELECTRON_RUN_AS_NODE=1',
            tags: ['electron', 'env'],
            paperclip: 'gold',
            points: [{ title: '证据链', cue: 'ppid 追溯命中主进程', detail: 'explorer.exe 无毒，DSH 子树带毒' }],
          },
        ],
        boardOps: [],
        planAssessment: { stale: false, reason: '' },
        goalStatus: 'in_progress',
        shouldIntervene: false,
        interventionText: '',
        shouldCompactNow: false,
        compactReason: '',
        suggestions: [],
        desktopArchivePin: null,
      }),
    }),
  }, {
    agent: {
      session: {
        id: reviewSid,
        deriveMessages: () => [
          { role: 'user', content: [{ type: 'text', text: '查一下毒源' }] },
          { role: 'assistant', content: [{ type: 'text', text: '已锁定真凶为 workerNodeModeEnv，并完成取证。' }] },
        ],
      },
    },
    sessionId: reviewSid,
    turn: 1,
    force: true,
  })
  assert.equal(revOut.ok, true, 'G2: runTurnReview should succeed')
  const storedSessArch = archivesMod.loadArchiveStore({ rootSessionId: reviewSid, vaultScope: 'session', cwd: tmpRoot })
  assert.ok(
    storedSessArch.items.some(it => it.title.includes('workerNodeModeEnv')),
    'G2: runTurnReview must automatically persist sessionArchives into session archive cabinet',
  )
  const storedFacts = stateMod.loadChiefState().workspaces[reviewSid]?.facts || []
  assert.ok(storedFacts.some(f => f.text.includes('以后报错直接给根因')), 'G2: preference stays in Chief memory facts')
  assert.equal(storedFacts.some(f => f.text.includes('workerNodeModeEnv')), false, 'G2: forensic dossier must not pollute MEMORY facts')

  // =========================================================================
  // G3: Plan step checkbox parsing `[✓]`/`[x]` & `task.update` step-ID support
  // =========================================================================
  const p1 = schemaMod.parsePlanStepInput('1.[✓] 破案第一/二层因果链')
  assert.equal(p1.done, true)
  assert.equal(p1.text, '1. 破案第一/二层因果链')

  const p2 = schemaMod.parsePlanStepInput('[x] 部署登录兜底脚本')
  assert.equal(p2.done, true)
  assert.equal(p2.text, '部署登录兜底脚本')

  const p3 = schemaMod.parsePlanStepInput('✅ 内存取证深挖毒源')
  assert.equal(p3.done, true)
  assert.equal(p3.text, '内存取证深挖毒源')

  const p4 = schemaMod.parsePlanStepInput('5.[ ] 桌面端实测验证')
  assert.equal(p4.done, false)
  assert.equal(p4.text, '5. 桌面端实测验证')

  const p5 = schemaMod.parsePlanStepInput('[✗] 未通过的步骤')
  assert.equal(p5.done, false)

  const healedLegacyBoard = schemaMod.normalizeBoard({
    plan: [
      { id: 's-old-1', text: '1.[✓] 破案第一层', done: false },
      { id: 's-old-2', text: '2.[ ] 实测第二层', done: false },
    ],
  })
  assert.equal(healedLegacyBoard.plan[0].done, true, 'G3: normalizeBoard must auto-heal legacy "[✓]" step to done:true')
  assert.equal(healedLegacyBoard.plan[0].text, '1. 破案第一层')
  assert.equal(healedLegacyBoard.plan[1].done, false)

  const todoSteps = digestMod.planFromTodos({
    todos: [{ content: '1.[✓] 同步检查', status: 'pending' }],
  })
  assert.equal(todoSteps[0].done, true)
  assert.equal(todoSteps[0].text, '1. 同步检查')

  const boardActions = actionsMod.createBoardActions({
    hostState: { activeRuntime: null },
    resolveRootSessionId: s => s,
    boardFile: boardStore.boardFile,
    boardFileFor: boardStore.boardFileFor,
    withBoardLock: boardStore.withBoardLock,
    loadBoard: boardStore.loadBoard,
    saveBoard: boardStore.saveBoard,
    boardForSession: boardStore.boardForSession,
    getSessionCwd: () => tmpRoot,
    refreshSubagentTree: async () => [],
    probeSubagentSupport: () => ({}),
    dispatchPlanStepToSubagent: async () => ({ ok: false }),
    hydrateEffectiveHandoff: () => '',
    pushSubagentCard: () => null,
    subagentMeta: () => ({}),
    getSubagentRoster: () => [],
  })
  const g3Sid = 'sess-g3'
  const setRes = boardActions.runAction({
    action: 'plan.set',
    steps: [
      { id: 's-g3-1', text: '1.[✓] 已做完这一步' },
      { id: 's-g3-2', text: '2. 下一步待做' },
    ],
    session: g3Sid,
    by: 'lead',
  })
  assert.equal(setRes.ok, true)
  assert.equal(setRes.board.plan[0].done, true)
  assert.equal(setRes.board.plan[1].done, false)

  const stepUpdateRes = boardActions.runAction({
    action: 'task.update',
    id: 's-g3-2',
    status: 'done',
    evidence: '实测恢复',
    session: g3Sid,
    by: 'lead',
  })
  assert.equal(stepUpdateRes.ok, true, 'G3: task.update with plan step ID (s-...) must succeed cleanly')
  assert.equal(stepUpdateRes.mappedFromPlanStep, true)
  assert.equal(stepUpdateRes.step.done, true)
  assert.equal(stepUpdateRes.step.summary, '实测恢复')

  // =========================================================================
  // G4: L2 linkedApprovalId mutual deduplication (no double relay)
  // =========================================================================
  const g4Sid = 'sess-g4'
  stateMod.mutateChiefState((s) => {
    const ws = stateMod.ensureWorkspace(s, g4Sid)
    ws.config = { ...(ws.config || {}), sessionEnabled: true, permissionMode: 'strategist' }
  })
  let deliverCount = 0
  const fakeLeadAgent = {
    id: g4Sid,
    status: 'idle',
    followup: () => { deliverCount += 1 },
    steer: () => { deliverCount += 1 },
  }
  const g4Deps = {
    runtime: {
      get: (name) => (name === 'agents' ? { get: (id) => (id === g4Sid ? fakeLeadAgent : null) } : null),
    },
    hostState: { activeRuntime: null },
    resolveRootSessionId: s => s,
    getSessionCwd: () => tmpRoot,
    refreshSubagentTree: async () => [{ name: 'lead', id: g4Sid, status: 'idle' }],
    sessionName: (_rt, id) => String(id || ''),
    appendBoardLog: () => {},
    withBoardLock: boardStore.withBoardLock,
    boardFile: boardStore.boardFile,
    boardFileFor: boardStore.boardFileFor,
    loadBoard: boardStore.loadBoard,
    saveBoard: boardStore.saveBoard,
    boardForSession: boardStore.boardForSession,
    getSubagentRoster: () => [],
  }
  const reqOut = await cmdOpsMod.handleLeadDirectRequestToChief(g4Deps, {
    fromSession: g4Sid,
    subject: '同步结果',
    text: '请批复下一步操作',
  })
  assert.equal(reqOut.ok, true)
  const wsG4 = stateMod.loadChiefState().workspaces[g4Sid]
  assert.equal(wsG4.pendingApprovals.length, 1)
  assert.equal(wsG4.suggestions.length, 1)
  assert.equal(wsG4.suggestions[0].linkedApprovalId, wsG4.pendingApprovals[0].id)

  const sugRes = await approvalsMod.handleSuggestionDecision(g4Deps, {
    sessionId: g4Sid,
    suggestionId: wsG4.suggestions[0].id,
    decision: 'approve',
  })
  assert.equal(sugRes.ok, true)
  assert.equal(deliverCount, 1, 'G4: suggestion approval delivers once')
  const aprReplay = await approvalsMod.handleApprovalDecision(g4Deps, {
    sessionId: g4Sid,
    approvalId: wsG4.pendingApprovals[0].id,
    decision: 'approve',
  })
  assert.equal(aprReplay.ok, false, 'G4: linked pendingApproval must already be closed so second click cannot re-deliver')
  assert.equal(deliverCount, 1, 'G4: total physical deliveries must stay 1')

  // =========================================================================
  // G5: 429 rate-limit cooldown parser & immediate retry suppression
  // =========================================================================
  assert.equal(
    autoContMod.parseRateLimitCooldownMs({
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Reached free model rate limit. Reset in 4 minutes.',
    }),
    240_000,
  )
  let acScheduledCount = 0
  const acEngine = autoContMod.createAutoContinueEngine({
    createMessage: text => text,
    getAgent: async () => ({
      id: 'sess-g5',
      status: 'idle',
      followUp: () => { acScheduledCount += 1 },
    }),
    isChiefStopped: () => false,
    resolveRootSessionId: s => s,
    delayMs: 10,
  })
  const evRes429 = acEngine.onSessionEvent(
    { id: 'sess-g5' },
    {
      type: 'turn/end',
      data: {
        turn: 1,
        reason: {
          kind: 'error',
          error: { status: 429, code: 'RATE_LIMIT', message: 'Reached free model rate limit, reset in 4 minutes.' },
        },
      },
    },
  )
  assert.equal(evRes429.action, 'rate-limit-cooldown-skipped')
  assert.equal(evRes429.scheduled, false)
  assert.equal(evRes429.cooldownMs, 240_000)

  console.log('[verify-v213] ALL G1..G5 ASSERTIONS PASSED!')
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true })
}
