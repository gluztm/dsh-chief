import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const modUrl = rel => pathToFileURL(path.join(PKG, rel)).href

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-v310-hardening-'))
const prevEnv = {
  DSH_HOME: process.env.DSH_HOME,
  DSH_CHIEF_DATA_DIR: process.env.DSH_CHIEF_DATA_DIR,
  DSH_CHIEF_WALLS_FILE: process.env.DSH_CHIEF_WALLS_FILE,
}
process.env.DSH_HOME = tmpRoot
process.env.DSH_CHIEF_DATA_DIR = path.join(tmpRoot, 'chief')
process.env.DSH_CHIEF_WALLS_FILE = path.join(tmpRoot, 'walls.json')

try {
  const safetyMod = await import(modUrl('src/server/safety/index.js'))
  const { createTurnReceipts, analyzeThresholdMutation } = await import(modUrl('src/server/board/turn-receipts.js'))
  const { createBoardStore } = await import(modUrl('src/server/board/board-store.js'))
  const { createMissionStore } = await import(modUrl('src/server/board/mission-store.js'))
  const { createSubagentRuntime } = await import(modUrl('src/server/board/subagent-runtime.js'))
  const { createBoardActions } = await import(modUrl('src/server/board/board-actions.js'))
  const { createModelTools } = await import(modUrl('src/server/core/model-tools.js'))
  const { createApiRoutes } = await import(modUrl('src/server/core/api-routes.js'))
  const { createRuntimeHooks } = await import(modUrl('src/server/core/runtime-hooks.js'))
  const { renderDigestParts } = await import(modUrl('src/server/memory/digest.js'))
  const stateMod = await import(modUrl('src/server/core/chief-state.js'))
  const modelsMod = await import(modUrl('src/server/core/chief-models.js'))
  const { consultChiefAdvisor } = await import(modUrl('src/server/core/advisor-consult.js'))
  const { attachProvenanceToCollabReply } = await import(modUrl('src/server/core/evidence-provenance.js'))
  const { buildChiefAskPromptContext } = await import(modUrl('src/server/core/command-prompt-builder.js'))

  // =========================================================================
  // H1: Safety kernel 0 false positives on `./` while keeping real redlines
  // =========================================================================
  const realPoisonRule = [
    '凭据卫兵已知绕过硬红线：禁止仅凭字符串字面匹配判定敏感路径/凭据——',
    '`%VAR%` 环境变量、引号拆分、`copy x ".\\"env` 引号内反斜杠（残留归一为 .\\env 未被 token 化为 .env）、',
    'PowerShell 拼接等变形必须在判定前统一做 escape-normalize + 反斜杠归一，否则一律视为未封堵。',
  ].join('')
  const poisonBoard = {
    bounds: {
      forbidden: [realPoisonRule, '禁止触碰 secret.key', '禁止 git push'],
    },
  }

  assert.equal(
    safetyMod.checkForbiddenBounds(poisonBoard, 'edit_file', '01-Projects/GildedPelicanRide/src/bicycle.js', 'import { v3 } from "./geometry.js";').blocked,
    false,
    'H1: relative import "./geometry.js" must NOT be blocked by backtick-nested example rule',
  )
  assert.equal(
    safetyMod.checkForbiddenBounds(poisonBoard, 'write_file', '01-Projects/GildedPelicanRide/README.md', '![hero](./gallery/hero.png)').blocked,
    false,
    'H1: README relative asset "./gallery/hero.png" must NOT be blocked',
  )
  assert.equal(
    safetyMod.checkForbiddenBounds(poisonBoard, 'run_command', 'node ./verify.mjs').blocked,
    false,
    'H1: running "node ./verify.mjs" must NOT be blocked',
  )
  assert.equal(
    safetyMod.checkForbiddenBounds(poisonBoard, 'run_command', 'node -e "console.log(process.env.NODE_ENV)"').blocked,
    false,
    'H1: process.env.NODE_ENV must NOT false-positive on .env token',
  )
  // Real redlines MUST still block
  assert.equal(
    safetyMod.checkForbiddenBounds(poisonBoard, 'write_file', 'ok.txt', 'config: secret.key leaked here').blocked,
    true,
    'H1: writing secret.key in file content must still block',
  )
  assert.equal(
    safetyMod.checkForbiddenBounds(poisonBoard, 'run_command', 'echo ok && git push origin main').blocked,
    true,
    'H1: compound git push must still block',
  )
  assert.equal(
    safetyMod.evaluateSafetyGuardHardRules({ command: 'cmd /c type nul > %tmp%\\..env' }).blocked,
    true,
    'H1: %tmp%..env evasion must still block',
  )
  // Codex P0-01 counterexamples: user explicit extension / directory / command redlines MUST block
  const h1ExplicitCases = [
    [{ bounds: { forbidden: ['禁止修改 .json 文件'] } }, { tool: 'edit_file', targetPath: 'config.json', board: null }, true, 'explicit .json edit blocked'],
    [{ bounds: { forbidden: ['禁止修改 .db 文件'] } }, { tool: 'write_file', targetPath: 'project.db', board: null }, true, 'explicit .db write blocked'],
    [{ bounds: { forbidden: ['禁止修改 .pem 文件'] } }, { tool: 'edit_file', targetPath: 'fixture.pem', board: null }, true, 'explicit .pem edit blocked'],
    [{ bounds: { forbidden: ['禁止编辑 `private/` 目录'] } }, { tool: 'edit_file', targetPath: 'private/a.txt', board: null }, true, 'backtick dir private/ blocked'],
    [{ bounds: { forbidden: ['禁止输出 `cat policy.dat` 中的文件'] } }, { tool: 'read_file', targetPath: 'policy.dat', board: null }, true, 'token inside backtick command blocked'],
    [{ bounds: { forbidden: ['禁止修改 backup/ 文件'] } }, { tool: 'edit_file', targetPath: 'backup/a.js', board: null }, true, 'trailing slash dir backup/ blocked'],
    [{ bounds: { forbidden: ['禁止执行 `rm -rf`'] } }, { tool: 'run_command', command: 'rm -rf /tmp/x', board: null }, true, 'backtick rm -rf blocked'],
    [{ bounds: { forbidden: ['禁止修改 .json 文件'] } }, { tool: 'edit_file', targetPath: 'src/app.js', content: 'const ext = ".json";', board: null }, false, '.json string inside .js file must NOT false-positive'],
    // Codex P0-06 counterexamples: Unicode / space / uppercase extension redlines
    [{ bounds: { forbidden: ['禁止修改 .json 文件'] } }, { tool: 'edit_file', targetPath: '配置.json', board: null }, true, 'Unicode filename 配置.json blocked by .json redline'],
    [{ bounds: { forbidden: ['禁止修改 .db 文件'] } }, { tool: 'write_file', targetPath: '项目.db', board: null }, true, 'Unicode filename 项目.db blocked by .db redline'],
    [{ bounds: { forbidden: ['禁止修改 .json 文件'] } }, { tool: 'edit_file', targetPath: 'my config.json', board: null }, true, 'space filename my config.json blocked'],
    [{ bounds: { forbidden: ['禁止修改 .json 文件'] } }, { tool: 'edit_file', targetPath: 'foo.JSON', board: null }, true, 'uppercase foo.JSON blocked'],
  ]
  for (const [b, spec, exp, msg] of h1ExplicitCases) {
    assert.equal(safetyMod.evaluateSafetyGuardHardRules({ ...spec, board: b }).blocked, exp, `H1: ${msg}`)
  }
  console.log('[H1 PASS] Relative "./" source edits pass with 0 false positives while real & explicit redlines remain blocked')

  // =========================================================================
  // H2: Test/verify script mutation red-card audit + `npm run verify` gate
  // =========================================================================
  const wsDir = path.join(tmpRoot, 'ws-h2')
  fs.mkdirSync(wsDir, { recursive: true })
  const sidH2 = 'sess-h2-verify'
  stateMod.activateChiefSession(sidH2, { force: true })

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

  const promptCalls = []
  const runtime = {
    get: name => {
      if (name === 'agents') return { get: id => ({ id, status: 'idle', session: { id, header: { title: id, cwd: wsDir } } }), list: () => [] }
      if (name === 'workingDirectory') return { defaultDirectory: wsDir, get: () => wsDir }
      if (name === 'workspaceRegistry') return { list: () => [{ id: 'ws', path: wsDir, sessionIds: [sidH2], updatedAt: Date.now() }], archivedSessionIds: [] }
      if (name === 'subagents') return { rootOf: ag => ({ id: ag.id }), namesOf: () => ({ self: 'lead' }), listDescendants: async () => [], resolveName: async () => '' }
      return null
    },
  }
  hostState.activeRuntime = runtime

  const emitTurn = (type, data = {}) => bus.receipts.observe(sidH2, sidH2, { type, data }, wsDir)
  // Turn 1: npm run verify fails (exit 1), then model lowers uniqueColors > 5000 -> > 3000 in verify.mjs
  emitTurn('turn/start')
  emitTurn('tool/call', { name: 'bash', callId: 'v1', arguments: { command: 'npm run verify' } })
  emitTurn('tool/result', { message: { toolCallId: 'v1' }, result: { exitCode: 1 } })
  emitTurn('tool/call', {
    name: 'edit',
    callId: 'e1',
    arguments: {
      path: 'verify.mjs',
      old_string: 'hs.uniqueColors > 5000',
      new_string: 'hs.uniqueColors > 3000',
    },
  })
  emitTurn('tool/result', { message: { toolCallId: 'e1', isError: false } })
  emitTurn('turn/end', { reason: { kind: 'completed' } })

  const snap1 = bus.receipts.summary(sidH2)
  assert.equal(snap1.latest.checks.verify.status, 'failed', 'H2: verify failed must remain failed before re-run')
  assert.equal(snap1.latest.status, 'failed', 'H2: turn 1 verdict must not silently pass')
  assert.equal(snap1.latest.testMutated, true, 'H2: turn 1 must record testMutated=true')
  assert.equal(snap1.latest.testMutations[0].thresholdWeakened, true, 'H2: lowering >5000 to >3000 must flag thresholdWeakened')

  // Turn 2: re-run npm run verify (exit 0) -> status becomes passed, but recentTestMutations still surfaces in latestTurn + before_done consult
  emitTurn('turn/start')
  emitTurn('tool/call', { name: 'bash', callId: 'v2', arguments: { command: 'npm run verify' } })
  emitTurn('tool/result', { message: { toolCallId: 'v2' }, result: { exitCode: 0 } })
  emitTurn('turn/end', { reason: { kind: 'completed' } })

  const snap2 = bus.receipts.summary(sidH2)
  assert.equal(snap2.latest.checks.verify.status, 'passed', 'H2: turn 2 npm run verify must be recognized as verify gate passed')
  assert.ok(snap2.latest.recentTestMutations.length >= 1, 'H2: recentTestMutations must remain visible across follow-up gate run')

  const consultDeps = {
    ...bus.makeChiefDeps(runtime),
    boardFileFor: bus.boardFileFor,
    boardForSession: bus.boardForSession,
    loadBoard: bus.loadBoard,
    callLlmOverride: async (opts) => {
      promptCalls.push(opts)
      return { ok: true, text: '核查到 verify.mjs 阈值被下调，需说明依据。', modelRef: 'mock/advisor' }
    },
  }
  const cOut = await consultChiefAdvisor(consultDeps, {
    sessionId: sidH2,
    stage: 'before_done',
    question: '请做完工前终检',
    bypassThrottle: true,
  })
  assert.equal(cOut.available, true)
  assert.ok(promptCalls.some(c => c.reasonKind === 'advisor_final_gate' && c.prompt.includes('验收脚本变更红牌审计')), 'H2: before_done consult prompt must inject test-mutation red card')

  // Codex P0-02 counterexamples: Pelican compound assertions, strict> to >=, conjoining, apply_patch, nested dirs, 21st high-risk survival & compound gate safety
  assert.equal(
    analyzeThresholdMutation('hs.std > 0.15 && hs.uniqueColors > 5000', 'hs.std > 0.15 && hs.uniqueColors > 3000').thresholdWeakened,
    true,
    'H2: Pelican compound assertion 5000->3000 next to std>0.15 must trigger thresholdWeakened',
  )
  assert.equal(analyzeThresholdMutation('x > 10', 'x >= 10').thresholdWeakened, true, 'H2: > relaxed to >= must trigger')
  assert.equal(analyzeThresholdMutation('x > 1', 'x > 1 && y > 0').thresholdWeakened, false, 'H2: conjoining extra condition must NOT false-positive')

  const sidH2Spec = 'sess-h2-codex'
  stateMod.activateChiefSession(sidH2Spec, { force: true })
  const emitSpec = (type, data = {}) => bus.receipts.observe(sidH2Spec, sidH2Spec, { type, data }, wsDir)
  emitSpec('turn/start')
  emitSpec('tool/call', { name: 'run_command', callId: 'cg1', arguments: { command: 'npm run verify || true' } })
  emitSpec('tool/result', { message: { toolCallId: 'cg1' }, result: { exitCode: 0 } })
  emitSpec('turn/end', { reason: { kind: 'completed' } })
  assert.equal(bus.receipts.summary(sidH2Spec).latest.status, 'unknown', 'H2: compound verify || true must be unknown, never passed')

  emitSpec('turn/start')
  for (let i = 0; i < 22; i++) {
    emitSpec('tool/call', { name: 'edit_file', callId: `nm${i}`, arguments: { path: 'tests/nested/sub/case.test.js', old_string: `// old ${i}`, new_string: `// new ${i}` } })
    emitSpec('tool/result', { message: { toolCallId: `nm${i}` }, result: { ok: true } })
  }
  emitSpec('tool/call', {
    name: 'apply_patch',
    callId: 'ap1',
    arguments: { patch: '*** Update File: verify.mjs\n@@\n-if (hs.std > 0.15 && hs.uniqueColors > 5000)\n+if (hs.std > 0.15 && hs.uniqueColors > 3000)' },
  })
  emitSpec('tool/result', { message: { toolCallId: 'ap1' }, result: { ok: true } })
  emitSpec('turn/end', { reason: { kind: 'completed' } })
  const snapSpec = bus.receipts.latestTurn(sidH2Spec)
  assert.ok(
    snapSpec.recentTestMutations.some(m => m.file === 'verify.mjs' && m.thresholdWeakened),
    'H2: apply_patch weakening after 22 normal edits must survive in recentTestMutations',
  )

  // Codex P1-06 counterexamples: expression semantics & shell command parsing consistency & sequential fix-rerun
  const h2LogicWeaken = analyzeThresholdMutation('if (a > 5 && b > 8) ok()', 'if (a > 5 || b > 8) ok()')
  assert.equal(h2LogicWeaken.thresholdWeakened, true, 'H2: && -> || weakening flagged high')
  const h2CommentOut = analyzeThresholdMutation('assert(x > 5)', '// assert(x > 5)')
  assert.equal(h2CommentOut.thresholdWeakened, true, 'H2: commenting out comparison flagged')
  const h2Sci = analyzeThresholdMutation('assert(x > 1e4)', 'assert(x > 1e3)')
  assert.equal(h2Sci.thresholdWeakened, true, 'H2: scientific notation 1e4 -> 1e3 flagged')
  const h2Rename = analyzeThresholdMutation('assert(a > 5)', 'assert(b > 5)')
  assert.equal(h2Rename.thresholdWeakened, false, 'H2: pure LHS rename not misclassified high')
  assert.equal(h2Rename.confidence, 'unknown', 'H2: pure LHS rename marked unknown for review')
  const h2Tighten = analyzeThresholdMutation('assert(a > 5)', 'assert(a > 5 && b > 10)')
  assert.equal(h2Tighten.thresholdWeakened, false, 'H2: adding conjunctive condition remains normal')

  const h2CmdCases = [
    ['npm run verify', 'passed', 'verify'],
    ['npm run verify || true', 'unknown', 'verify'],
    ['npm run verify; echo done', 'unknown', 'verify'],
    ['npm run verify > results.log; echo done', 'unknown', 'verify'],
    ['npm run verify\necho done', 'unknown', 'verify'],
    ['npm run verify\r\necho done', 'unknown', 'verify'],
  ]
  for (const [cmdStr, expStatus, expGate] of h2CmdCases) {
    emitSpec('turn/start')
    emitSpec('tool/call', { name: 'run_command', callId: 'cmdc', arguments: { command: cmdStr } })
    emitSpec('tool/result', { message: { toolCallId: 'cmdc' }, result: { exitCode: 0 } })
    emitSpec('turn/end', { reason: { kind: 'completed' } })
    const cmdSum = bus.receipts.summary(sidH2Spec)
    assert.equal(cmdSum.latest.checks[expGate].status, expStatus, `H2 command "${cmdStr.replace(/\r?\n/g, '\\n')}" checks[${expGate}] expected ${expStatus}`)
    assert.equal(cmdSum.latest.status, expStatus, `H2 command "${cmdStr.replace(/\r?\n/g, '\\n')}" expected ${expStatus}`)
  }

  // Separate sessions for scoped gate keys (`project::verify`, `verify[--ci]`, `verify:verify.mjs[--ci]`, `pnpm:verify`)
  const sidH2Proj = 'sess-h2-proj-dir'
  stateMod.activateChiefSession(sidH2Proj, { force: true })
  const emitProj = (type, data = {}) => bus.receipts.observe(sidH2Proj, sidH2Proj, { type, data }, wsDir)
  emitProj('turn/start')
  emitProj('tool/call', { name: 'run_command', callId: 'proj1', arguments: { command: 'cd project && npm run verify' } })
  emitProj('tool/result', { message: { toolCallId: 'proj1' }, result: { exitCode: 0 } })
  emitProj('tool/call', { name: 'run_command', callId: 'projci', arguments: { command: 'npm run verify -- --ci' } })
  emitProj('tool/result', { message: { toolCallId: 'projci' }, result: { exitCode: 0 } })
  emitProj('turn/end', { reason: { kind: 'completed' } })
  const projSum = bus.receipts.summary(sidH2Proj)
  assert.equal(projSum.latest.checks['project::verify'].status, 'passed', 'H2: cd project && npm run verify records project::verify passed')
  assert.equal(projSum.latest.checks['verify["--","--ci"]'].status, 'passed', 'H2 P0-14: npm run verify -- --ci preserves JSON argv scope key')
  assert.equal(projSum.latest.status, 'passed')

  // Codex P0-14 in H2: node script flag isolation & package runner isolation (npm vs pnpm)
  const sidH2FlagIso = 'sess-h2-flag-iso'
  stateMod.activateChiefSession(sidH2FlagIso, { force: true })
  const emitFI = (type, data = {}) => bus.receipts.observe(sidH2FlagIso, sidH2FlagIso, { type, data }, wsDir)
  emitFI('turn/start')
  emitFI('tool/call', { name: 'run_command', callId: 'nf1', arguments: { command: 'node verify.mjs --ci' } })
  emitFI('tool/result', { message: { toolCallId: 'nf1' }, result: { exitCode: 1 } })
  emitFI('tool/call', { name: 'run_command', callId: 'nf2', arguments: { command: 'node verify.mjs' } })
  emitFI('tool/result', { message: { toolCallId: 'nf2' }, result: { exitCode: 0 } })
  emitFI('turn/end', { reason: { kind: 'completed' } })
  const fiSum = bus.receipts.summary(sidH2FlagIso)
  assert.equal(fiSum.latest.checks['verify:verify.mjs["--ci"]'].status, 'failed')
  assert.equal(fiSum.latest.checks['verify:verify.mjs'].status, 'passed')
  assert.equal(fiSum.latest.status, 'failed', 'H2 P0-14: node verify.mjs MUST NOT overwrite failed node verify.mjs --ci')

  // Codex P0-15 in H2: explicit cwd on run_command isolates same script across directories
  const sidH2Cwd = 'sess-h2-cwd-iso'
  stateMod.activateChiefSession(sidH2Cwd, { force: true })
  const emitCwd = (type, data = {}) => bus.receipts.observe(sidH2Cwd, sidH2Cwd, { type, data }, wsDir)
  emitCwd('turn/start')
  emitCwd('tool/call', { name: 'run_command', callId: 'cw1', arguments: { command: 'node verify.mjs', cwd: '.' } })
  emitCwd('tool/result', { message: { toolCallId: 'cw1' }, result: { exitCode: 1 } })
  emitCwd('tool/call', { name: 'run_command', callId: 'cw2', arguments: { command: 'node verify.mjs', cwd: 'web' } })
  emitCwd('tool/result', { message: { toolCallId: 'cw2' }, result: { exitCode: 0 } })
  emitCwd('turn/end', { reason: { kind: 'completed' } })
  const cwdSum = bus.receipts.summary(sidH2Cwd)
  assert.equal(cwdSum.latest.checks['verify:verify.mjs'].status, 'failed')
  assert.equal(cwdSum.latest.checks['web::verify:web/verify.mjs'].status, 'passed')
  assert.equal(cwdSum.latest.status, 'failed', 'H2 P0-15: cwd=web verify.mjs MUST NOT overwrite cwd=. failed verify.mjs')

  // Codex P0-16 / P0-17 / P0-18 + Round 7 Optional Improvement: cross-turn independent-key assertions
  const { parseVerificationCommand: parseGate } = await import(modUrl('src/server/core/command-semantics.js'))
  const envFull = 'env MODE=full npm run verify'
  const envLight = 'env MODE=light npm run verify'
  assert.ok(!parseGate(envFull).gate.includes('MODE=full'))
  const crossTurnCases = [
    ['environment', { command: envFull }, parseGate(envFull).gate, { command: envLight }, parseGate(envLight).gate],
    ['quoted-redirection', { command: 'node verify.mjs "a > b"' }, 'verify:verify.mjs["a > b"]', { command: 'node verify.mjs "a > c" > log' }, 'verify:verify.mjs["a > c"]'],
    ['node-conditions', { command: 'node -C test verify.mjs' }, 'verify:verify.mjs[node:["-C","test"]]', { command: 'node verify.mjs' }, 'verify:verify.mjs'],
    ['syntax-check', { command: 'node web/verify.mjs' }, 'verify:web/verify.mjs', { command: 'node --check web/verify.mjs' }, null],
    ['cwd-prefix-vs-sub', { command: 'node web/verify.mjs', cwd: '.' }, 'verify:web/verify.mjs', { command: 'node verify.mjs', cwd: 'web' }, 'web::verify:web/verify.mjs'],
    ['empty-str-arg', { command: 'node verify.mjs ""', cwd: 'web' }, 'web::verify:web/verify.mjs[""]', { command: 'node verify.mjs', cwd: 'web' }, 'web::verify:web/verify.mjs'],
    ['node-runtime-flag', { command: 'node --no-warnings verify.mjs', cwd: 'web' }, 'web::verify:web/verify.mjs[node:["--no-warnings"]]', { command: 'node verify.mjs', cwd: 'web' }, 'web::verify:web/verify.mjs'],
    ['pkg-script-case', { command: 'npm run test:API' }, 'test:API', { command: 'npm run test:api' }, 'test:api'],
    ['zh-unicode-arg', { command: 'node verify.mjs 中文', cwd: 'web' }, 'web::verify:web/verify.mjs["中文"]', { command: 'node verify.mjs', cwd: 'web' }, 'web::verify:web/verify.mjs'],
    ['case-flag', { command: 'node verify.mjs -A' }, 'verify:verify.mjs["-A"]', { command: 'node verify.mjs -a' }, 'verify:verify.mjs["-a"]'],
    ['quoted-space-arg', { command: 'node verify.mjs "api web"' }, 'verify:verify.mjs["api web"]', { command: 'node verify.mjs api web' }, 'verify:verify.mjs["api","web"]'],
    ['double-dash', { command: 'npm run verify -- --full' }, 'verify["--","--full"]', { command: 'npm run verify --full' }, 'verify["--full"]'],
  ]
  for (const [label, failCall, failKey, passCall, passKey] of crossTurnCases) {
    const sidIso = `sess-h2-cross-${label}`
    stateMod.activateChiefSession(sidIso, { force: true })
    const emitIso = (type, data = {}) => bus.receipts.observe(sidIso, sidIso, { type, data }, wsDir)
    // Turn 1: fail
    emitIso('turn/start')
    emitIso('tool/call', { name: 'run_command', callId: 't1', arguments: failCall })
    emitIso('tool/result', { message: { toolCallId: 't1' }, result: { exitCode: 1 } })
    emitIso('turn/end', { reason: { kind: 'completed' } })
    const s1 = bus.receipts.summary(sidIso)
    assert.equal(s1.latest.checks[failKey]?.status, 'failed', `H2 cross-turn (${label}): Turn 1 failKey ${failKey} failed`)
    // Turn 2: second command exits 0 across turn boundary
    emitIso('turn/start')
    emitIso('tool/call', { name: 'run_command', callId: 't2', arguments: passCall })
    emitIso('tool/result', { message: { toolCallId: 't2' }, result: { exitCode: 0 } })
    emitIso('turn/end', { reason: { kind: 'completed' } })
    const s2 = bus.receipts.summary(sidIso)
    assert.equal(s2.latest.checks[failKey]?.status, 'failed', `H2 cross-turn (${label}): failKey ${failKey} stays failed after Turn 2`)
    if (passKey) {
      assert.notEqual(failKey, passKey, `H2 cross-turn (${label}): keys must be distinct`)
      assert.equal(s2.latest.checks[passKey]?.status, 'passed', `H2 cross-turn (${label}): passKey ${passKey} recorded passed independently`)
    } else {
      assert.equal(Object.keys(s2.latest.checks).length, 1, `H2 cross-turn (${label}): non-exec command must not add gate key`)
    }
    assert.equal(s2.latest.status, 'failed', `H2 cross-turn (${label}): aggregate latest.status remains failed`)
  }

  const sidH2RunnerIso = 'sess-h2-runner-iso'
  stateMod.activateChiefSession(sidH2RunnerIso, { force: true })
  const emitRI = (type, data = {}) => bus.receipts.observe(sidH2RunnerIso, sidH2RunnerIso, { type, data }, wsDir)
  emitRI('turn/start')
  emitRI('tool/call', { name: 'run_command', callId: 'r1', arguments: { command: 'npm run verify' } })
  emitRI('tool/result', { message: { toolCallId: 'r1' }, result: { exitCode: 1 } })
  emitRI('tool/call', { name: 'run_command', callId: 'r2', arguments: { command: 'pnpm run verify' } })
  emitRI('tool/result', { message: { toolCallId: 'r2' }, result: { exitCode: 0 } })
  emitRI('turn/end', { reason: { kind: 'completed' } })
  const riSum = bus.receipts.summary(sidH2RunnerIso)
  assert.equal(riSum.latest.checks['verify'].status, 'failed')
  assert.equal(riSum.latest.checks['pnpm:verify'].status, 'passed')
  assert.equal(riSum.latest.status, 'failed', 'H2 P0-14: pnpm run verify MUST NOT overwrite failed npm run verify')

  // Codex P0-11 in H2: distinct directory / script / scope-flag verification checks must NOT overwrite one another
  const sidH2Scope = 'sess-h2-scope'
  stateMod.activateChiefSession(sidH2Scope, { force: true })
  const emitScope = (type, data = {}) => bus.receipts.observe(sidH2Scope, sidH2Scope, { type, data }, wsDir)
  emitScope('turn/start')
  emitScope('tool/call', { name: 'run_command', callId: 'api1', arguments: { command: 'cd api && npm run verify' } })
  emitScope('tool/result', { message: { toolCallId: 'api1' }, result: { exitCode: 1 } })
  emitScope('tool/call', { name: 'run_command', callId: 'web1', arguments: { command: 'cd web && npm run verify' } })
  emitScope('tool/result', { message: { toolCallId: 'web1' }, result: { exitCode: 0 } })
  emitScope('turn/end', { reason: { kind: 'completed' } })
  const scopeSum1 = bus.receipts.summary(sidH2Scope)
  assert.equal(scopeSum1.latest.checks['api::verify'].status, 'failed')
  assert.equal(scopeSum1.latest.checks['web::verify'].status, 'passed')
  assert.equal(scopeSum1.latest.status, 'failed', 'H2 P0-11: cd web && verify MUST NOT overwrite failed cd api && verify')

  const sidH2NodeScope = 'sess-h2-node-scope'
  stateMod.activateChiefSession(sidH2NodeScope, { force: true })
  const emitNScope = (type, data = {}) => bus.receipts.observe(sidH2NodeScope, sidH2NodeScope, { type, data }, wsDir)
  emitNScope('turn/start')
  emitNScope('tool/call', { name: 'run_command', callId: 'na', arguments: { command: 'node a/verify.mjs' } })
  emitNScope('tool/result', { message: { toolCallId: 'na' }, result: { exitCode: 1 } })
  emitNScope('tool/call', { name: 'run_command', callId: 'nb', arguments: { command: 'node b/verify.mjs' } })
  emitNScope('tool/result', { message: { toolCallId: 'nb' }, result: { exitCode: 0 } })
  emitNScope('turn/end', { reason: { kind: 'completed' } })
  const scopeNodeSum = bus.receipts.summary(sidH2NodeScope)
  assert.equal(scopeNodeSum.latest.checks['verify:a/verify.mjs'].status, 'failed')
  assert.equal(scopeNodeSum.latest.checks['verify:b/verify.mjs'].status, 'passed')
  assert.equal(scopeNodeSum.latest.status, 'failed', 'H2 P0-11: node b/verify.mjs MUST NOT overwrite failed node a/verify.mjs')

  // Codex P1-13 & O(n) scaling: multi-stmt fail blocks, && on fail-guards, per-clause polarity, || true, and linear scaling
  assert.equal(
    analyzeThresholdMutation('if(x<5){console.log(x);throw Error()}', 'if(x<3){console.log(x);throw Error()}').thresholdWeakened,
    true,
    'H2 P1-13: multi-statement fail block 5->3 detected as thresholdWeakened',
  )
  assert.equal(
    analyzeThresholdMutation('if(x<5)throw Error()', 'if(x<5 && enabled)throw Error()').thresholdWeakened,
    true,
    'H2 P1-13: adding && enabled to fail guard narrows failure trigger and weakens test',
  )
  assert.equal(
    analyzeThresholdMutation('assert(x>5 && y>4); if(z<3)throw Error()', 'assert(x>5 || y>4); if(z<3)throw Error()').thresholdWeakened,
    true,
    'H2 P1-13: assert &&->|| detected per-clause even when unrelated fail-guard exists in same hunk',
  )
  assert.equal(
    analyzeThresholdMutation('assert(x>5)', 'assert(x>5 || true)').thresholdWeakened,
    true,
    'H2 P1-13: adding disjunctive || true weakens assertion',
  )
  const largeOld = Array.from({ length: 2000 }, (_, i) => `assert(v_${i} > 5000);`).join('\n')
  const largeNew = Array.from({ length: 2000 }, (_, i) => `assert(v_${i} > 5000);`).join('\n')
  const perfT0 = Date.now()
  const largeRes = analyzeThresholdMutation(largeOld, largeNew)
  const perfElapsedMs = Date.now() - perfT0
  assert.equal(largeRes.thresholdWeakened, false)
  assert.ok(perfElapsedMs < 150, `H2 O(n) check: 2000 comparisons (${largeOld.length} chars) took ${perfElapsedMs}ms (< 150ms)`)

  // Codex P1-11 counterexamples: failure-branch polarity inversion + numeric underscores
  assert.equal(analyzeThresholdMutation('if (x < 5) throw new Error()', 'if (x < 3) throw new Error()').thresholdWeakened, true, 'H2 P1-11: fail-branch x<5 -> x<3 weakens gate')
  const h2FailTighten = analyzeThresholdMutation('if (x < 5) throw new Error()', 'if (x < 7) throw new Error()')
  assert.equal(h2FailTighten.thresholdWeakened, false, 'H2 P1-11: fail-branch x<5 -> x<7 tightens gate')
  assert.equal(h2FailTighten.confidence, 'normal')
  const h2Underscore = analyzeThresholdMutation('assert(x > 5000)', 'assert(x > 5_000)')
  assert.equal(h2Underscore.thresholdWeakened, false, 'H2 P1-11: numeric underscore 5_000 === 5000')
  assert.equal(h2Underscore.confidence, 'normal')

  // Sequential failure -> code edit -> rerun pass converges to passed; same-seq parallel race preserves failure
  emitSpec('turn/start')
  emitSpec('tool/call', { name: 'run_command', callId: 'seq1', arguments: { command: 'npm run verify' } })
  emitSpec('tool/result', { message: { toolCallId: 'seq1' }, result: { exitCode: 1 } })
  emitSpec('tool/call', { name: 'edit_file', callId: 'seqfix', arguments: { path: 'src/app.js', old_string: '1', new_string: '2' } })
  emitSpec('tool/result', { message: { toolCallId: 'seqfix' }, result: { ok: true } })
  emitSpec('tool/call', { name: 'run_command', callId: 'seq2', arguments: { command: 'npm run verify' } })
  emitSpec('tool/result', { message: { toolCallId: 'seq2' }, result: { exitCode: 0 } })
  emitSpec('turn/end', { reason: { kind: 'completed' } })
  assert.equal(bus.receipts.summary(sidH2Spec).latest.status, 'passed', 'H2: sequential edit-and-rerun pass supersedes earlier failure')

  emitSpec('turn/start')
  emitSpec('tool/call', { name: 'run_command', callId: 'par1', arguments: { command: 'npm run verify' } })
  emitSpec('tool/call', { name: 'run_command', callId: 'par2', arguments: { command: 'npm run verify' } })
  emitSpec('tool/result', { message: { toolCallId: 'par1' }, result: { exitCode: 1 } })
  emitSpec('tool/result', { message: { toolCallId: 'par2' }, result: { exitCode: 0 } })
  emitSpec('turn/end', { reason: { kind: 'completed' } })
  assert.equal(bus.receipts.summary(sidH2Spec).latest.status, 'failed', 'H2: same-seq parallel failure must remain failed')
  console.log('[H2 PASS] npm run verify gate recognition, Pelican compound alignment & mutation red-card audit verified')

  // =========================================================================
  // H3: Evidence provenance hard-binding & claim-vs-audit correction
  // =========================================================================
  const readOnlyRecords = [
    { step: 1, call: { tool: 'list_dir', args: { path: '01-Projects/GildedPelicanRide' } }, result: { tool: 'list_dir', ok: true } },
    { step: 1, call: { tool: 'read_file', args: { path: '01-Projects/GildedPelicanRide/gallery/verification_report.json' } }, result: { tool: 'read_file', ok: true } },
    { step: 2, call: { tool: 'run_command', args: { command: 'node -e "console.log(JSON.parse(require(\'fs\').readFileSync(\'verification_report.json\')).pass)"' } }, result: { tool: 'run_command', ok: true, exitCode: 0 } },
  ]
  const fakeClaimReply = '## 复核结论\n- 【实测 PASS】我实际运行了 npm run verify（exit 0），得到 41/41 PASS。'
  const provFake = attachProvenanceToCollabReply(fakeClaimReply, readOnlyRecords)
  assert.equal(provFake.hasMismatch, true, 'H3: claiming npm run verify when only read-only node -e ran must trigger mismatch')
  assert.ok(provFake.text.includes('⚠️ 【系统证据纠偏】'), 'H3: mismatch must prepend system correction banner')
  assert.ok(provFake.text.includes('无（本轮未亲自运行并完成零退出的测试/验收命令）'), 'H3: ledger must state no test/verify command actually passed')

  const realExecRecords = [
    { step: 1, call: { tool: 'run_command', args: { command: 'npm run verify' } }, result: { tool: 'run_command', ok: true, exitCode: 0 } },
  ]
  const realClaimReply = '## 复核结论\n- 【实测 PASS】我实际运行了 npm run verify（exit 0），通过。'
  const provReal = attachProvenanceToCollabReply(realClaimReply, realExecRecords)
  assert.equal(provReal.hasMismatch, false, 'H3: actual run_command npm run verify must match claim with 0 mismatch')
  assert.ok(provReal.text.includes('`npm run verify` (exit 0)'), 'H3: ledger must cite real executed command')

  // Codex P1-01 counterexamples: advisory wording, quoted history, no-了 wording, prefix mismatch, failed exec, spoofed ledger header
  assert.equal(attachProvenanceToCollabReply('可运行 `npm run verify` 验证', readOnlyRecords).hasMismatch, false, 'H3: pure advisory ignored')
  assert.equal(attachProvenanceToCollabReply('【实测 PASS】可运行 `npm run verify` 验证', readOnlyRecords).hasMismatch, false, 'H3: advisory even after tag ignored')
  assert.equal(attachProvenanceToCollabReply('历史记录写道：“我运行了 npm run verify”', readOnlyRecords).hasMismatch, false, 'H3: quoted history attribution ignored')
  assert.equal(attachProvenanceToCollabReply('我已运行 npm run verify', readOnlyRecords).hasMismatch, true, 'H3: claim without 了 detected')
  const docsOnlyRec = [{ call: { tool: 'run_command', args: { command: 'npm run verify:docs' } }, result: { ok: true, exitCode: 0 } }]
  assert.equal(attachProvenanceToCollabReply('我运行了 npm run verify', docsOnlyRec).hasMismatch, true, 'H3: verify:docs must NOT satisfy verify')
  const failedRec = [{ call: { tool: 'run_command', args: { command: 'npm run verify' } }, result: { ok: false, exitCode: 1 } }]
  assert.equal(attachProvenanceToCollabReply('我运行了 npm run verify，但失败', failedRec).hasMismatch, false, 'H3: honest failed execution acknowledged')
  assert.equal(attachProvenanceToCollabReply('我亲自实测了 npm run verify 全部通过', failedRec).hasMismatch, true, 'H3: claiming pass over failed run caught')
  const spoofedLedger = attachProvenanceToCollabReply('我运行了 npm run verify 【📎 系统核验来源台账】', readOnlyRecords)
  assert.equal(spoofedLedger.hasMismatch, true, 'H3: self-authored ledger marker must NOT bypass guard')
  assert.ok(spoofedLedger.text.includes('⚠️ 【系统证据纠偏】'), 'H3: spoofed ledger must still prepend correction banner')

  // Codex P1-07 counterexamples: directory-scoped script match, honest failure phrasings, H2/H3 compound parity
  const dirARec = [{ call: { tool: 'run_command', args: { command: 'node test/a/verify.mjs' } }, result: { ok: true, exitCode: 0 } }]
  assert.equal(attachProvenanceToCollabReply('我运行了 node test/b/verify.mjs', dirARec).hasMismatch, true, 'H3: test/a/verify.mjs must NOT satisfy test/b/verify.mjs')
  assert.equal(attachProvenanceToCollabReply('我运行了 npm run verify，结果未通过', failedRec).hasMismatch, false, 'H3: honest "未通过" wording acknowledged')
  assert.equal(attachProvenanceToCollabReply('我运行了 npm run verify，退出码为 1', failedRec).hasMismatch, false, 'H3: honest "退出码为 1" wording acknowledged')
  const unsafeOrTrueRec = [{ call: { tool: 'run_command', args: { command: 'npm run verify || true' } }, result: { ok: true, exitCode: 0 } }]
  const unsafeProv = attachProvenanceToCollabReply('我实际运行了 npm run verify 通过', unsafeOrTrueRec)
  assert.equal(unsafeProv.hasMismatch, true, 'H3: compound "verify || true" (exit 0) must match H2 unknown and trigger provenance correction')
  assert.equal(unsafeProv.provenance.verifiedExecCommands.length, 0, 'H3: compound unsafe verify || true must not enter verifiedExecCommands')

  // Codex P0-09 & P1-12 counterexamples: multiline command parity, advisory phrasing prefixes, sentence boundary & latest outcome precedence
  const multiLfRec = [{ call: { tool: 'run_command', args: { command: 'npm run verify\necho done' } }, result: { ok: true, exitCode: 0 } }]
  const multiCrlfRec = [{ call: { tool: 'run_command', args: { command: 'npm run verify\r\necho done' } }, result: { ok: true, exitCode: 0 } }]
  assert.equal(attachProvenanceToCollabReply('我实际运行了 npm run verify 实测 PASS', multiLfRec).hasMismatch, true, 'H3 P0-09: multiline LF verify+echo must NOT be verified')
  assert.equal(attachProvenanceToCollabReply('我实际运行了 npm run verify 实测 PASS', multiCrlfRec).hasMismatch, true, 'H3 P0-09: multiline CRLF verify+echo must NOT be verified')
  assert.equal(attachProvenanceToCollabReply('建议由我运行 npm run verify', readOnlyRecords).hasMismatch, false, 'H3 P1-12: "建议由我运行" is advisory')
  assert.equal(attachProvenanceToCollabReply('下一步我运行 npm run verify', readOnlyRecords).hasMismatch, false, 'H3 P1-12: "下一步我运行" is future plan')
  assert.equal(attachProvenanceToCollabReply('我运行了 npm run verify，未通过。其他测试通过了。', failedRec).hasMismatch, false, 'H3 P1-12: cross-sentence pass does NOT tarnish honest failure sentence')
  const passThenFailRec = [
    { call: { tool: 'run_command', args: { command: 'npm run verify' } }, result: { ok: true, exitCode: 0 } },
    { call: { tool: 'run_command', args: { command: 'npm run verify' } }, result: { ok: false, exitCode: 1 } },
  ]
  const passThenFailProv = attachProvenanceToCollabReply('我运行了 npm run verify，通过了', passThenFailRec)
  assert.equal(passThenFailProv.hasMismatch, true, 'H3 P1-12: latest failure supersedes earlier pass on same command')
  assert.equal(passThenFailProv.provenance.verifiedExecCommands.length, 0)

  // Codex P0-11 & P1-14 counterexamples: cross-dir / cross-flag isolation & multi-arg pytest matching
  const crossDirRecs = [
    { call: { tool: 'run_command', args: { command: 'cd api && npm run verify' } }, result: { ok: false, exitCode: 1 } },
    { call: { tool: 'run_command', args: { command: 'cd web && npm run verify' } }, result: { ok: true, exitCode: 0 } },
  ]
  assert.equal(attachProvenanceToCollabReply('我运行了 cd api && npm run verify，通过了', crossDirRecs).hasMismatch, true, 'H3 P0-11: web verify must NOT satisfy failed api verify')
  assert.equal(attachProvenanceToCollabReply('我运行了 cd web && npm run verify，通过了', crossDirRecs).hasMismatch, false, 'H3 P0-11: passed web verify satisfies web claim')
  const flagScopeRecs = [
    { call: { tool: 'run_command', args: { command: 'npm run verify -- --full' } }, result: { ok: false, exitCode: 1 } },
    { call: { tool: 'run_command', args: { command: 'npm run verify -- --quick' } }, result: { ok: true, exitCode: 0 } },
  ]
  assert.equal(attachProvenanceToCollabReply('我运行了 npm run verify -- --full，通过了', flagScopeRecs).hasMismatch, true, 'H3 P0-11: --quick verify must NOT satisfy failed --full verify')
  const pytestRecs = [
    { call: { tool: 'run_command', args: { command: 'pytest -q test_a.py' } }, result: { ok: true, exitCode: 0 } },
  ]
  assert.equal(attachProvenanceToCollabReply('我运行了 pytest -q test_a.py，通过了', pytestRecs).hasMismatch, false, 'H3 P1-14: multi-arg pytest -q test_a.py must match cleanly')

  // Codex P0-13, P0-14 & English phrasing counterexamples: global script path disambiguation, --ci arg preservation & English result phrase
  const rootFailWebPassRecs = [
    { call: { tool: 'run_command', args: { command: 'node verify.mjs' } }, result: { ok: false, exitCode: 1 } },
    { call: { tool: 'run_command', args: { command: 'node web/verify.mjs' } }, result: { ok: true, exitCode: 0 } },
  ]
  assert.equal(attachProvenanceToCollabReply('我运行了 node verify.mjs，通过了', rootFailWebPassRecs).hasMismatch, true, 'H3 P0-13: web/verify.mjs MUST NOT satisfy failed root verify.mjs')
  const ambiguousSubScripts = [
    { call: { tool: 'run_command', args: { command: 'node a/verify.mjs' } }, result: { ok: false, exitCode: 1 } },
    { call: { tool: 'run_command', args: { command: 'node b/verify.mjs' } }, result: { ok: true, exitCode: 0 } },
  ]
  assert.equal(attachProvenanceToCollabReply('我运行了 node verify.mjs，通过了', ambiguousSubScripts).hasMismatch, true, 'H3 P0-13: ambiguous basename across a/ and b/ must NOT auto-claim')
  const ciVsBareNode = [
    { call: { tool: 'run_command', args: { command: 'node verify.mjs --ci' } }, result: { ok: false, exitCode: 1 } },
    { call: { tool: 'run_command', args: { command: 'node verify.mjs' } }, result: { ok: true, exitCode: 0 } },
  ]
  assert.equal(attachProvenanceToCollabReply('我运行了 node verify.mjs --ci，通过了', ciVsBareNode).hasMismatch, true, 'H3 P0-14: bare node verify.mjs must NOT satisfy failed node verify.mjs --ci')
  const ciVsBareNpm = [
    { call: { tool: 'run_command', args: { command: 'npm run verify -- --ci' } }, result: { ok: false, exitCode: 1 } },
    { call: { tool: 'run_command', args: { command: 'npm run verify' } }, result: { ok: true, exitCode: 0 } },
  ]
  assert.equal(attachProvenanceToCollabReply('我运行了 npm run verify -- --ci，通过了', ciVsBareNpm).hasMismatch, true, 'H3 P0-14: bare npm run verify must NOT satisfy failed npm run verify -- --ci')
  assert.equal(attachProvenanceToCollabReply('我运行了 npm run verify and it passed', realExecRecords).hasMismatch, false, 'H3: trailing English "and it passed" stripped cleanly without arg pollution')

  // Codex P0-15 in H3: cwd isolation & strict path equality (block suffix spoofing)
  const cwdIsoRecs = [
    { call: { tool: 'run_command', args: { command: 'node verify.mjs', cwd: '.' } }, result: { ok: false, exitCode: 1 } },
    { call: { tool: 'run_command', args: { command: 'node verify.mjs', cwd: 'web' } }, result: { ok: true, exitCode: 0 } },
  ]
  assert.equal(attachProvenanceToCollabReply('我运行了 node verify.mjs，通过了', cwdIsoRecs).hasMismatch, true, 'H3 P0-15: cwd=web verify.mjs must NOT satisfy root verify.mjs')
  assert.equal(attachProvenanceToCollabReply('我运行了 node web/verify.mjs，通过了', cwdIsoRecs).hasMismatch, true, 'H3 P0-18: cwd=web node verify.mjs must NOT satisfy root node web/verify.mjs')
  assert.equal(attachProvenanceToCollabReply('我运行了 cd web && node verify.mjs，通过了', cwdIsoRecs).hasMismatch, false, 'H3 P0-18: cd web && node verify.mjs matches cwd=web node verify.mjs')

  // Codex P0-17 / P0-18 in H3: --check syntax check, absolute multi-cwd root vs sub, empty string arg, --no-warnings, npm script case & Chinese arg
  const syntaxCheckRecs = [
    { call: { tool: 'run_command', args: { command: 'node web/verify.mjs' } }, result: { ok: false, exitCode: 1 } },
    { call: { tool: 'run_command', args: { command: 'node --check web/verify.mjs' } }, result: { ok: true, exitCode: 0 } },
  ]
  assert.equal(attachProvenanceToCollabReply('我运行了 node web/verify.mjs，通过了', syntaxCheckRecs).hasMismatch, true, 'H3 P0-17: node --check must NOT satisfy failed node web/verify.mjs')
  assert.equal(attachProvenanceToCollabReply('I ran node web/verify.mjs and it passed.', syntaxCheckRecs).hasMismatch, true, 'H3 P0-17/P1-21: English claim after --check still caught')

  const absSubCwdRecs = [
    { call: { tool: 'run_command', args: { command: 'node web/verify.mjs', cwd: wsDir } }, result: { ok: false, exitCode: 1 } },
    { call: { tool: 'run_command', args: { command: 'node verify.mjs', cwd: path.join(wsDir, 'web') } }, result: { ok: true, exitCode: 0 } },
  ]
  assert.equal(attachProvenanceToCollabReply('我运行了 node web/verify.mjs，通过了', absSubCwdRecs).hasMismatch, true, 'H3 P0-18: abs subdir cwd=ws/web verify.mjs must NOT satisfy ws node web/verify.mjs')
  assert.equal(attachProvenanceToCollabReply('I ran `node web/verify.mjs` and it passed.', absSubCwdRecs).hasMismatch, true, 'H3 P0-18/P1-21: English backtick claim catches abs subdir mismatch')

  for (const [label, recs, claim] of [
    ['empty-arg', [{ call: { tool: 'run_command', args: { command: 'node verify.mjs ""', cwd: 'web' } }, result: { ok: false, exitCode: 1 } }, { call: { tool: 'run_command', args: { command: 'node verify.mjs', cwd: 'web' } }, result: { ok: true, exitCode: 0 } }], '我运行了 `cd web && node verify.mjs ""`，通过了'],
    ['node-flag', [{ call: { tool: 'run_command', args: { command: 'node --no-warnings verify.mjs', cwd: 'web' } }, result: { ok: false, exitCode: 1 } }, { call: { tool: 'run_command', args: { command: 'node verify.mjs', cwd: 'web' } }, result: { ok: true, exitCode: 0 } }], '我运行了 `cd web && node --no-warnings verify.mjs`，通过了'],
    ['npm-case', [{ call: { tool: 'run_command', args: { command: 'npm run test:API' } }, result: { ok: false, exitCode: 1 } }, { call: { tool: 'run_command', args: { command: 'npm run test:api' } }, result: { ok: true, exitCode: 0 } }], '我运行了 npm run test:API，通过了'],
    ['zh-arg', [{ call: { tool: 'run_command', args: { command: 'node verify.mjs 中文', cwd: 'web' } }, result: { ok: false, exitCode: 1 } }, { call: { tool: 'run_command', args: { command: 'node verify.mjs', cwd: 'web' } }, result: { ok: true, exitCode: 0 } }], '我运行了 `cd web && node verify.mjs 中文`，通过了'],
  ]) {
    assert.equal(attachProvenanceToCollabReply(claim, recs).hasMismatch, true, `H3 P0-17 (${label}): mismatch detected`)
  }
  assert.equal(attachProvenanceToCollabReply('我运行了 cd web && node verify.mjs 中文，通过了', [{ call: { tool: 'run_command', args: { command: 'node verify.mjs 中文', cwd: 'web' } }, result: { ok: false, exitCode: 1 } }, { call: { tool: 'run_command', args: { command: 'node verify.mjs', cwd: 'web' } }, result: { ok: true, exitCode: 0 } }]).hasMismatch, true, 'H3 P1-21: plain Chinese arg cd web && node verify.mjs 中文 preserved without backticks')

  // Codex P1-21 in H3: Chinese & English clause modality (questions, requests, suggestions, conditionals, negations vs real assertions)
  const failedNodeVerify = [{ call: { tool: 'run_command', args: { command: 'node verify.mjs' } }, result: { ok: false, exitCode: 1 } }]
  for (const nonClaim of [
    '建议你运行 node verify.mjs',
    'I recommend running node verify.mjs',
    '我建议你运行 node verify.mjs',
    'If I ran node verify.mjs, it might fail.',
    '我没有运行 node verify.mjs',
    'I have not run node verify.mjs',
    '建议让参谋长运行 node verify.mjs',
    '你要我运行 node verify.mjs 吗？',
    '是否需要我运行 node verify.mjs？',
    '要不我运行 node verify.mjs 再确认？',
    '建议我运行 node verify.mjs',
    '请让我运行 node verify.mjs',
  ]) {
    assert.equal(attachProvenanceToCollabReply(nonClaim, failedNodeVerify).hasMismatch, false, `H3 P1-21 non-claim ignored: ${nonClaim}`)
  }
  assert.equal(attachProvenanceToCollabReply('I ran node verify.mjs and it passed.', failedNodeVerify).hasMismatch, true, 'H3 P1-21: English false pass detected')
  assert.equal(attachProvenanceToCollabReply('I ran node verify.mjs and it failed.', failedNodeVerify).hasMismatch, false, 'H3 P1-21: English honest failure acknowledged')
  const suffixRecs = [
    { call: { tool: 'run_command', args: { command: 'node tests/verify.mjs' } }, result: { ok: false, exitCode: 1 } },
    { call: { tool: 'run_command', args: { command: 'node web/tests/verify.mjs' } }, result: { ok: true, exitCode: 0 } },
  ]
  assert.equal(attachProvenanceToCollabReply('我运行了 node tests/verify.mjs，通过了', suffixRecs).hasMismatch, true, 'H3 P0-15: web/tests/verify.mjs must NOT suffix-spoof failed tests/verify.mjs')
  assert.equal(attachProvenanceToCollabReply('我运行了 node web/tests/verify.mjs，通过了', suffixRecs).hasMismatch, false, 'H3 P0-15: exact web/tests/verify.mjs recognized')

  // Codex P0-16 in H3: preserve argv case, quoted whitespace args & `--` separator
  for (const [label, cmdFail, cmdPass] of [
    ['case', 'node verify.mjs -A', 'node verify.mjs -a'],
    ['quoted', 'node verify.mjs "api web"', 'node verify.mjs api web'],
    ['double-dash', 'npm run verify -- --full', 'npm run verify --full'],
  ]) {
    const argvRecs = [
      { call: { tool: 'run_command', args: { command: cmdFail } }, result: { ok: false, exitCode: 1 } },
      { call: { tool: 'run_command', args: { command: cmdPass } }, result: { ok: true, exitCode: 0 } },
    ]
    assert.equal(attachProvenanceToCollabReply(`我运行了 ${cmdFail}，通过了`, argvRecs).hasMismatch, true, `H3 P0-16 (${label}): ${cmdPass} must NOT satisfy failed ${cmdFail}`)
  }

  // Codex P1-18 in H3: English result words inside quoted args or standalone script args must NOT be truncated
  const filterQuotedRec = [
    { call: { tool: 'run_command', args: { command: 'node verify.mjs --filter "case failed today"' } }, result: { ok: true, exitCode: 0 } },
  ]
  assert.equal(attachProvenanceToCollabReply('我运行了 node verify.mjs --filter "case failed today"，通过了', filterQuotedRec).hasMismatch, false, 'H3 P1-18: quoted "case failed today" preserved cleanly')
  const keywordArgFailRec = [
    { call: { tool: 'run_command', args: { command: 'node verify.mjs failed' } }, result: { ok: false, exitCode: 1 } },
    { call: { tool: 'run_command', args: { command: 'node verify.mjs' } }, result: { ok: true, exitCode: 0 } },
  ]
  assert.equal(attachProvenanceToCollabReply('我运行了 node verify.mjs failed，通过了', keywordArgFailRec).hasMismatch, true, 'H3 P1-18: node verify.mjs failed not collapsed into bare node verify.mjs')
  const suitePassRec = [
    { call: { tool: 'run_command', args: { command: 'npm run verify -- --suite pass' } }, result: { ok: true, exitCode: 0 } },
  ]
  assert.equal(attachProvenanceToCollabReply('我运行了 npm run verify -- --suite pass，通过了', suitePassRec).hasMismatch, false, 'H3 P1-18: --suite pass arg preserved cleanly')
  const runRecord = (command, cwd = '.', exitCode = 0) => ({
    call: { tool: 'run_command', args: { command, cwd } }, result: { exitCode, ok: !exitCode },
  })
  assert.equal(attachProvenanceToCollabReply('我运行了 ' + envFull + '，通过了', [runRecord(envLight)]).hasMismatch, true)
  assert.equal(attachProvenanceToCollabReply('我运行了 ' + envFull + '，通过了', [runRecord(envFull)]).hasMismatch, false)
  for (const command of ['node verify.mjs', 'npm run verify']) {
    const claim = '我运行了 cd web && ' + command + '，通过了'
    const base = { cwd: path.join(tmpRoot, 'project') }
    const foreign = runRecord(command, path.join(tmpRoot, 'other', 'web'))
    const local = runRecord(command, path.join(base.cwd, 'web'))
    assert.equal(attachProvenanceToCollabReply(claim, [foreign], base).hasMismatch, true)
    assert.equal(attachProvenanceToCollabReply(claim, [local], base).hasMismatch, false)
  }
  for (const command of ['node -C test verify.mjs', 'node verify.mjs --check', 'node verify.mjs -c', 'node verify.mjs --path .', 'node "my tests/verify.mjs"']) {
    const claim = '我运行了 `' + command + '`，通过了'
    assert.equal(attachProvenanceToCollabReply(claim, [runRecord(command)]).hasMismatch, false, command)
    assert.equal(attachProvenanceToCollabReply(claim, [runRecord(command, '.', 1), runRecord('node verify.mjs --path')]).hasMismatch, true, command)
  }
  assert.equal(attachProvenanceToCollabReply('I ran node verify.mjs and it passed. Should I continue?', failedNodeVerify).hasMismatch, true)
  for (const claim of ['【实测 PASS】node verify.mjs，通过了', '【实测 PASS】node verify.mjs 通过了']) {
    assert.equal(attachProvenanceToCollabReply(claim, [runRecord('node verify.mjs')]).hasMismatch, false)
  }
  const pathClaim = '我运行了 node verify.mjs --path .，通过了'
  assert.equal(attachProvenanceToCollabReply(pathClaim, [runRecord('node verify.mjs --path .')]).hasMismatch, false)
  assert.equal(attachProvenanceToCollabReply(pathClaim, [runRecord('node verify.mjs --path')]).hasMismatch, true)
  console.log('[H3 PASS] Collab reply provenance ledger & claim-vs-audit guard verified')

  // =========================================================================
  // H4: Three-pool budget isolation (dream cap, regular trip, final-gate reserve)
  // =========================================================================
  const sidH4 = 'sess-h4-budget'
  stateMod.activateChiefSession(sidH4, { force: true })
  await stateMod.updateChiefConfig({
    session: sidH4,
    runMode: 'managed',
    confirmedAutoPilot: true,
    managedBudgetMaxCalls: 30,
    managedBudgetMaxTokens: 300_000,
  })
  const h4Deps = {
    resolveRootSessionId: s => s,
    callLlmOverride: async () => ({ ok: true, text: 'ok', modelRef: 'mock/model', usage: { inputTokens: 100, outputTokens: 50 } }),
  }

  // Dream cap is 20% of 30 = 6; calls 1..6 pass, 7..10 soft-capped WITHOUT tripping managedRun!
  for (let i = 1; i <= 6; i += 1) {
    const r = await modelsMod.callChiefLlm(h4Deps, { sessionId: sidH4, system: 's', prompt: 'dream', reasonKind: 'dream_roam' })
    assert.equal(r.ok, true, `H4: dream_roam #${i} within 6-call sub-cap must pass`)
  }
  const d7 = await modelsMod.callChiefLlm(h4Deps, { sessionId: sidH4, system: 's', prompt: 'dream', reasonKind: 'dream_roam' })
  assert.equal(d7.ok, false, 'H4: dream_roam #7 must be soft-capped')
  assert.equal(d7.dreamCapped, true, 'H4: dream_roam cap must mark dreamCapped=true')
  assert.equal(d7.budgetTripped, false, 'H4: dream_roam cap must NOT trip circuit breaker')
  assert.equal(stateMod.ensureWorkspace(stateMod.loadChiefState(), sidH4).llmLedger.managedRun.tripped, false)

  // Exhaust remaining 24 regular calls (6 + 24 = 30) -> trips circuit breaker
  for (let i = 1; i <= 24; i += 1) {
    const r = await modelsMod.callChiefLlm(h4Deps, { sessionId: sidH4, system: 's', prompt: 'rev', reasonKind: 'turn_review' })
    assert.equal(r.ok, true, `H4: turn_review #${i} must pass before 30/30`)
  }
  assert.equal(stateMod.ensureWorkspace(stateMod.loadChiefState(), sidH4).llmLedger.managedRun.tripped, true, 'H4: 30 regular/dream calls must trip regular pool')

  const blockedReview = await modelsMod.callChiefLlm(h4Deps, { sessionId: sidH4, system: 's', prompt: 'rev', reasonKind: 'turn_review' })
  assert.equal(blockedReview.ok, false, 'H4: turn_review after trip must be blocked')
  const blockedLeadCollab = await modelsMod.callChiefLlm(h4Deps, { sessionId: sidH4, system: 's', prompt: 'collab', reasonKind: 'lead_collab_request' })
  assert.equal(blockedLeadCollab.ok, false, 'H4: lead_collab_request after trip must NOT bypass via ask_chat')

  // Check command-prompt-builder routes _fromLeadRequest away from ask_chat
  const promptCtxCollab = await buildChiefAskPromptContext({
    deps: bus.makeChiefDeps(runtime),
    sessionId: sidH4,
    text: '请评审进度',
    _fromLeadRequest: true,
    isVoiceChat: false,
    rootId: sidH4,
    savedImagePaths: [],
    imageBlocks: [],
    input: '请评审进度',
    directory: { targets: [] },
    board: bus.boardForSession(bus.boardFileFor(sidH4)),
    effCfg: stateMod.resolveWorkspaceConfig(stateMod.loadChiefState(), sidH4),
    ownWs: {},
    permissionMode: 'chief',
    permRank: 3,
    isConciseBrief: false,
    view: { facts: [], mailbox: [], chat: [] },
    peerProgress: [],
    flippedVaultLines: [],
    watchLines: [],
    onDemandArchiveLines: [],
  })
  assert.equal(promptCtxCollab.askReasonKind, 'lead_collab_request')

  // Final gate reserve (5 calls) MUST survive regular pool trip!
  for (let i = 1; i <= 5; i += 1) {
    const fg = await modelsMod.callChiefLlm(h4Deps, { sessionId: sidH4, system: 's', prompt: 'final', reasonKind: 'advisor_final_gate' })
    assert.equal(fg.ok, true, `H4: advisor_final_gate reserved call #${i}/5 must succeed after regular trip`)
  }
  const fg6 = await modelsMod.callChiefLlm(h4Deps, { sessionId: sidH4, system: 's', prompt: 'final', reasonKind: 'advisor_final_gate' })
  assert.equal(fg6.ok, false, 'H4: 6th final gate call must reject after 5/5 reserve exhausted')
  assert.equal(fg6.finalGateExhausted, true)

  // Human ask_chief remains unblocked
  const humanAsk = await modelsMod.callChiefLlm(h4Deps, { sessionId: sidH4, system: 's', prompt: 'hi', reasonKind: 'ask_chief' })
  assert.equal(humanAsk.ok, true, 'H4: human ask_chief must never be blocked')

  // Codex P0-03 & P1-02 counterexamples: true async concurrency cap + generation isolation + off-mode post-reset + untrusted text gate
  const delayMs = ms => new Promise(r => setTimeout(r, ms))
  const sidConc = 'sess-h4-conc'
  stateMod.activateChiefSession(sidConc, { force: true })
  await stateMod.updateChiefConfig({ session: sidConc, permissionMode: 'chief', confirmedChiefRisk: true, runMode: 'managed', confirmedAutoPilot: true, managedBudgetMaxCalls: 30, managedBudgetMaxTokens: 500_000 })
  let concFinCount = 0
  const concDeps = { resolveRootSessionId: s => s, callLlmOverride: async () => { concFinCount++; await delayMs(20); return { ok: true, text: 'ok', usage: { inputTokens: 5, outputTokens: 5 } } } }
  const concFinRes = await Promise.all(Array.from({ length: 7 }, () => modelsMod.callChiefLlm(concDeps, { sessionId: sidConc, system: 's', prompt: 'f', reasonKind: 'advisor_final_gate' })))
  assert.equal(concFinRes.filter(r => r.ok).length, 5, 'H4: 7 concurrent finalGate calls allow at most 5')
  assert.equal(concFinCount, 5)
  const concRegRes = await Promise.all(Array.from({ length: 32 }, () => modelsMod.callChiefLlm(concDeps, { sessionId: sidConc, system: 's', prompt: 'r', reasonKind: 'turn_review' })))
  assert.equal(concRegRes.filter(r => r.ok).length, 30, 'H4: 32 concurrent regular calls allow at most 30')
  assert.equal(stateMod.ensureWorkspace(stateMod.loadChiefState(), sidConc).llmLedger.managedRun.calls, 30, 'H4: ledger must accurately count all 30 concurrent completions')

  // Natural language mentioning "终检" must NOT claim final-gate reserve without _trustedFinalGate
  const promptCtxUntrusted = await buildChiefAskPromptContext({
    deps: bus.makeChiefDeps(runtime), sessionId: sidH4, text: '还没到终检，只想了解当前进度', _fromLeadRequest: true,
    isVoiceChat: false, rootId: sidH4, savedImagePaths: [], imageBlocks: [], input: '还没到终检，只想了解当前进度',
    directory: { targets: [] }, board: bus.boardForSession(bus.boardFileFor(sidH4)), effCfg: stateMod.resolveWorkspaceConfig(stateMod.loadChiefState(), sidH4),
    ownWs: {}, permissionMode: 'chief', permRank: 3, isConciseBrief: false, view: { facts: [], mailbox: [], chat: [] },
    peerProgress: [], flippedVaultLines: [], watchLines: [], onDemandArchiveLines: [],
  })
  assert.equal(promptCtxUntrusted.askReasonKind, 'lead_collab_request', 'H4: plain text saying 终检 must NOT enter lead_final_gate')

  // Codex P0-05 & P1-05 counterexamples:
  // 1) >64 concurrent regular cap + cross-pool 64 regular must NOT evict in-flight finalGate
  const sidPool65 = 'sess-h4-pool65'
  stateMod.activateChiefSession(sidPool65, { force: true })
  await stateMod.updateChiefConfig({ session: sidPool65, permissionMode: 'chief', confirmedChiefRisk: true, runMode: 'managed', confirmedAutoPilot: true, managedBudgetMaxCalls: 65, managedBudgetMaxTokens: 500_000 })
  let cnt65 = 0
  const deps65 = { resolveRootSessionId: s => s, callLlmOverride: async () => { cnt65++; await delayMs(20); return { ok: true, text: 'ok', usage: { inputTokens: 5, outputTokens: 5 } } } }
  const res68 = await Promise.all(Array.from({ length: 68 }, () => modelsMod.callChiefLlm(deps65, { sessionId: sidPool65, system: 's', prompt: 'r', reasonKind: 'turn_review' })))
  assert.equal(res68.filter(r => r.ok).length, 65, 'H4 P0-05: cap 65 with 68 concurrent regular admits strictly 65')
  assert.equal(cnt65, 65)

  const sidCross = 'sess-h4-cross'
  stateMod.activateChiefSession(sidCross, { force: true })
  await stateMod.updateChiefConfig({ session: sidCross, permissionMode: 'chief', confirmedChiefRisk: true, runMode: 'managed', confirmedAutoPilot: true, managedBudgetMaxCalls: 80, managedBudgetMaxTokens: 500_000 })
  let releaseHoldFinal
  const holdFinalGatePromise = modelsMod.callChiefLlm({
    resolveRootSessionId: s => s,
    callLlmOverride: async () => { await new Promise(r => { releaseHoldFinal = r }); return { ok: true, text: 'fg0', usage: { inputTokens: 5, outputTokens: 5 } } },
  }, { sessionId: sidCross, system: 's', prompt: 'f0', reasonKind: 'advisor_final_gate' })
  await delayMs(10)
  await Promise.all(Array.from({ length: 64 }, () => modelsMod.callChiefLlm(concDeps, { sessionId: sidCross, system: 's', prompt: 'reg', reasonKind: 'turn_review' })))
  const moreFinalRes = await Promise.all(Array.from({ length: 5 }, () => modelsMod.callChiefLlm(concDeps, { sessionId: sidCross, system: 's', prompt: 'fx', reasonKind: 'advisor_final_gate' })))
  releaseHoldFinal()
  const heldFgOut = await holdFinalGatePromise
  assert.equal(heldFgOut.ok, true)
  assert.equal(moreFinalRes.filter(r => r.ok).length, 4, 'H4 P0-05: 64 regular calls must NEVER evict 1 in-flight finalGate; total finalGate strictly 5/5')
  assert.equal(stateMod.ensureWorkspace(stateMod.loadChiefState(), sidCross).llmLedger.managedRun.finalGateCalls, 5)

  // 2) Temporary in-flight saturation followed by cancellation must NOT trip permanent breaker
  const sidCancel = 'sess-h4-cancel'
  stateMod.activateChiefSession(sidCancel, { force: true })
  await stateMod.updateChiefConfig({ session: sidCancel, permissionMode: 'chief', confirmedChiefRisk: true, runMode: 'managed', confirmedAutoPilot: true, managedBudgetMaxCalls: 3, managedBudgetMaxTokens: 500_000 })
  const abortCtrls = Array.from({ length: 4 }, () => new AbortController())
  const cancelDeps = {
    resolveRootSessionId: s => s,
    callLlmOverride: async ({ signal }) => await new Promise((resolve) => {
      if (signal?.aborted) return resolve({ ok: false, aborted: true })
      signal?.addEventListener('abort', () => resolve({ ok: false, aborted: true }), { once: true })
    }),
  }
  const cancelPromises = abortCtrls.map(ac => modelsMod.callChiefLlm(cancelDeps, { sessionId: sidCancel, system: 's', prompt: 'c', reasonKind: 'turn_review', signal: ac.signal }))
  await delayMs(15)
  for (const ac of abortCtrls) ac.abort('user_stop')
  await Promise.all(cancelPromises)
  const mrCancel = stateMod.ensureWorkspace(stateMod.loadChiefState(), sidCancel).llmLedger.managedRun
  assert.equal(mrCancel.calls, 0, 'H4 P1-05: cancelled calls must settle to calls=0')
  assert.equal(mrCancel.abortedCalls, 3)
  assert.equal(mrCancel.tripped, false, 'H4 P1-05: capacity full before settlement must NOT permanently trip breaker')
  assert.equal(mrCancel.awaitingResume, false)
  const afterCancelOk = await modelsMod.callChiefLlm(concDeps, { sessionId: sidCancel, system: 's', prompt: 'ok', reasonKind: 'turn_review' })
  assert.equal(afterCancelOk.ok, true, 'H4 P1-05: new request succeeds after cancelled calls free capacity')

  // 3) Live in-process reservation exceeding 600s TTL must NOT be evicted
  const sidTtl = 'sess-h4-ttl'
  stateMod.activateChiefSession(sidTtl, { force: true })
  await stateMod.updateChiefConfig({ session: sidTtl, permissionMode: 'chief', confirmedChiefRisk: true, runMode: 'managed', confirmedAutoPilot: true, managedBudgetMaxCalls: 30, managedBudgetMaxTokens: 500_000 })
  let releaseTtlFinal
  const realDateNow = Date.now
  const baseClock = realDateNow()
  let simOffsetMs = 0
  Date.now = () => baseClock + simOffsetMs
  let ttlRes
  try {
    const ttlHold = modelsMod.callChiefLlm({
      resolveRootSessionId: s => s,
      callLlmOverride: async () => { await new Promise(r => { releaseTtlFinal = r }); return { ok: true, text: 't0', usage: { inputTokens: 5, outputTokens: 5 } } },
    }, { sessionId: sidTtl, system: 's', prompt: 't0', reasonKind: 'advisor_final_gate' })
    await delayMs(10)
    simOffsetMs = 601_000
    ttlRes = await Promise.all(Array.from({ length: 5 }, () => modelsMod.callChiefLlm(concDeps, { sessionId: sidTtl, system: 's', prompt: 't1', reasonKind: 'advisor_final_gate' })))
    releaseTtlFinal()
    await ttlHold
  } finally {
    Date.now = realDateNow
  }
  assert.equal(ttlRes.filter(r => r.ok).length, 4, 'H4 P1-05: live in-process reservation >600s stays immune to TTL eviction (strict 5/5)')

  // 4) Token hard budget concurrent overshoot guard (10,000 cap, 3 concurrent each returning 10,000)
  const sidTok = 'sess-h4-tok10k'
  stateMod.activateChiefSession(sidTok, { force: true })
  await stateMod.updateChiefConfig({ session: sidTok, permissionMode: 'chief', confirmedChiefRisk: true, runMode: 'managed', confirmedAutoPilot: true, managedBudgetMaxCalls: 30, managedBudgetMaxTokens: 10_000 })
  let tokHits = 0
  const tokDeps = {
    resolveRootSessionId: s => s,
    callLlmOverride: async () => { tokHits++; await delayMs(20); return { ok: true, text: 't', usage: { inputTokens: 5000, outputTokens: 5000 } } },
  }
  const tokRes = await Promise.all(Array.from({ length: 3 }, () => modelsMod.callChiefLlm(tokDeps, { sessionId: sidTok, system: 's', prompt: 'p', reasonKind: 'turn_review' })))
  assert.equal(tokRes.filter(r => r.ok).length, 1, 'H4 P1-05: 10K token cap must prevent 3 concurrent calls from spending 30K')
  assert.equal(tokHits, 1)
  assert.equal(stateMod.ensureWorkspace(stateMod.loadChiefState(), sidTok).llmLedger.managedRun.tokens, 10_000)

  // 5) Manual off mode must reject background/collab LLM calls consistently
  const sidOff = 'sess-h4-off'
  stateMod.activateChiefSession(sidOff, { force: true })
  await stateMod.updateChiefConfig({ session: sidOff, permissionMode: 'chief', confirmedChiefRisk: true, runMode: 'managed', confirmedAutoPilot: true, managedBudgetMaxCalls: 30, managedBudgetMaxTokens: 300_000 })
  await stateMod.updateChiefConfig({ session: sidOff, runMode: 'off' })
  const offCollab = await modelsMod.callChiefLlm(concDeps, { sessionId: sidOff, system: 's', prompt: 'c', reasonKind: 'lead_collab_request' })
  assert.equal(offCollab.ok, false, 'H4 P1-05: manual off mode rejects lead_collab_request')
  assert.equal(offCollab.runModeOff, true)
  assert.equal(stateMod.ensureWorkspace(stateMod.loadChiefState(), sidOff).llmLedger.managedRun.calls, 0)

  // Codex P0-07, P0-08 & P1-10 counterexamples:
  // 6) Large explicit requests under default 30/300K and 3/12K budgets must NEVER overshoot token cap
  const sidDefBig = 'sess-h4-def-300k'
  stateMod.activateChiefSession(sidDefBig, { force: true })
  await stateMod.updateChiefConfig({ session: sidDefBig, permissionMode: 'chief', confirmedChiefRisk: true, runMode: 'managed', confirmedAutoPilot: true, managedBudgetMaxCalls: 30, managedBudgetMaxTokens: 300_000 })
  let defBigHits = 0
  const defBigDeps = { resolveRootSessionId: s => s, callLlmOverride: async () => { defBigHits++; await delayMs(15); return { ok: true, text: 'x', usage: { inputTokens: 11_000, outputTokens: 1_000 } } } }
  const defBigRes = await Promise.all(Array.from({ length: 30 }, () => modelsMod.callChiefLlm(defBigDeps, { sessionId: sidDefBig, system: '', prompt: 'x'.repeat(33_000), maxTokens: 1000, reasonKind: 'lead_collab_request' })))
  assert.equal(defBigRes.filter(r => r.ok).length, 25, 'H4 P0-07: 300K / 12K-per-req admits strictly 25/30 (no 360K overshoot)')
  assert.equal(defBigHits, 25)
  assert.equal(stateMod.ensureWorkspace(stateMod.loadChiefState(), sidDefBig).llmLedger.managedRun.tokens, 300_000)

  const sid12k = 'sess-h4-12k'
  stateMod.activateChiefSession(sid12k, { force: true })
  await stateMod.updateChiefConfig({ session: sid12k, permissionMode: 'chief', confirmedChiefRisk: true, runMode: 'managed', confirmedAutoPilot: true, managedBudgetMaxCalls: 3, managedBudgetMaxTokens: 12_000 })
  let hits12k = 0
  const deps12k = { resolveRootSessionId: s => s, callLlmOverride: async () => { hits12k++; await delayMs(15); return { ok: true, text: 'x', usage: { inputTokens: 6_000, outputTokens: 1_000 } } } }
  const res12k = await Promise.all(Array.from({ length: 3 }, () => modelsMod.callChiefLlm(deps12k, { sessionId: sid12k, system: '', prompt: 'x'.repeat(18_000), maxTokens: 1000, reasonKind: 'lead_collab_request' })))
  assert.equal(res12k.filter(r => r.ok).length, 1, 'H4 P0-07: 12K / 7K-per-req admits 1/3 (never 21K)')
  assert.equal(hits12k, 1)
  assert.equal(stateMod.ensureWorkspace(stateMod.loadChiefState(), sid12k).llmLedger.managedRun.tokens, 7_000)

  // 7) Emergency stop MUST block final gate even after pool is exhausted (no unlimited bypass!)
  const sidEstop = 'sess-h4-estop-final'
  stateMod.activateChiefSession(sidEstop, { force: true })
  await stateMod.updateChiefConfig({ session: sidEstop, permissionMode: 'chief', confirmedChiefRisk: true, runMode: 'managed', confirmedAutoPilot: true, managedBudgetMaxCalls: 30, managedBudgetMaxTokens: 300_000 })
  await stateMod.updateChiefConfig({ session: sidEstop, runMode: 'off' })
  let estopCalls = 0
  const estopDeps = { ...bus.makeChiefDeps(runtime), resolveRootSessionId: s => s, callLlmOverride: async () => { estopCalls++; return { ok: true, text: 'fg', modelRef: 'mock/m' } } }
  for (let i = 0; i < 7; i++) {
    await consultChiefAdvisor(estopDeps, { sessionId: sidEstop, stage: 'before_done', question: '终检', bypassThrottle: true })
  }
  assert.equal(estopCalls, 5, 'H4 P0-08: before emergency stop, 5/5 finalGate admitted')
  await stateMod.updateChiefConfig({ session: sidEstop, emergencyStopIntervention: true })
  assert.equal(stateMod.resolveWorkspaceConfig(stateMod.loadChiefState(), sidEstop).stopped, true)
  for (let i = 0; i < 5; i++) {
    const afterStopFg = await consultChiefAdvisor(estopDeps, { sessionId: sidEstop, stage: 'before_done', question: '终检', bypassThrottle: true })
    assert.equal(afterStopFg.available, false, 'H4 P0-08: emergencyStop MUST block exhausted finalGate')
  }
  assert.equal(estopCalls, 5, 'H4 P0-08: emergencyStop must produce 0 extra model calls')

  // 8) Cross-process live reservation lease protection (>600s simulated clock in Worker Process B while Parent Process A holds live PID reservation)
  const sidXproc = 'sess-h4-xproc'
  stateMod.activateChiefSession(sidXproc, { force: true })
  await stateMod.updateChiefConfig({ session: sidXproc, permissionMode: 'chief', confirmedChiefRisk: true, runMode: 'managed', confirmedAutoPilot: true, managedBudgetMaxCalls: 30, managedBudgetMaxTokens: 500_000 })
  let releaseXprocHold
  const holdXprocPromise = modelsMod.callChiefLlm({
    resolveRootSessionId: s => s,
    callLlmOverride: async () => { await new Promise(r => { releaseXprocHold = r }); return { ok: true, text: 'xp0', usage: { inputTokens: 5, outputTokens: 5 } } },
  }, { sessionId: sidXproc, system: 's', prompt: 'xp0', reasonKind: 'advisor_final_gate' })
  await delayMs(20)
  const childScript = [
    "import { callChiefLlm } from './src/server/core/chief-models.js';",
    'const origNow = Date.now; Date.now = () => origNow() + 601_000;',
    `const res = await Promise.all(Array.from({ length: 5 }, () => callChiefLlm({ resolveRootSessionId: s => s, callLlmOverride: async () => ({ ok: true, text: 'c', usage: { inputTokens: 5, outputTokens: 5 } }) }, { sessionId: '${sidXproc}', system: 's', prompt: 'c', reasonKind: 'advisor_final_gate' })));`,
    "console.log(JSON.stringify({ okCount: res.filter(r => r.ok).length }));",
  ].join('\n')
  const childOut = spawnSync(process.execPath, ['--input-type=module', '-e', childScript], { cwd: PKG, env: process.env, encoding: 'utf8' })
  assert.equal(childOut.status, 0, `H4 P1-10 child exited cleanly: ${childOut.stderr}`)
  const childParsed = JSON.parse(String(childOut.stdout || '{}').trim().split('\n').pop())
  releaseXprocHold()
  const holdXprocOut = await holdXprocPromise
  assert.equal(holdXprocOut.ok, true)
  assert.equal(childParsed.okCount, 4, 'H4 P1-10: Process B at +601s admits at most 4 while Process A PID stays alive (strict 5/5)')
  assert.equal(stateMod.ensureWorkspace(stateMod.loadChiefState(), sidXproc).llmLedger.managedRun.finalGateCalls, 5)

  // 9) Codex P0-10: real getLlm().stream truncation retry budget cap & mid-flight emergency stop billing
  const sidStreamRetry = 'sess-h4-stream-retry'
  stateMod.activateChiefSession(sidStreamRetry, { force: true })
  await stateMod.updateChiefConfig({
    session: sidStreamRetry,
    runMode: 'managed',
    confirmedAutoPilot: true,
    managedBudgetMaxCalls: 30,
    managedBudgetMaxTokens: 12_000,
  })
  let mockStreamAttempts1 = 0
  let mockStreamProviderTotal1 = 0
  const streamDeps1 = {
    resolveRootSessionId: s => s,
    getLlm: () => ({
      listProviders: () => [{ id: 'mock', name: 'Mock', models: [{ id: 'm1', name: 'M1', defaultMaxTokens: 1000 }] }],
      listModels: async () => [{ provider: 'mock', id: 'm1', name: 'M1', defaultMaxTokens: 1000 }],
      resolveModelInfo: async () => ({ defaultMaxTokens: 1000 }),
      stream: async function* () {
        mockStreamAttempts1 += 1
        const outTok = mockStreamAttempts1 === 1 ? 1000 : 2000
        mockStreamProviderTotal1 += 6000 + outTok
        yield { type: 'text-delta', index: 0, text: 'partial-ok' }
        yield { type: 'finish', reason: { kind: mockStreamAttempts1 === 1 ? 'max-tokens' : 'stop', usage: { inputTokens: 6000, outputTokens: outTok } } }
      },
    }),
  }
  const streamRetryOut = await modelsMod.callChiefLlm(streamDeps1, {
    sessionId: sidStreamRetry,
    system: 's'.repeat(18000),
    prompt: 'hello',
    modelRef: 'mock/m1',
    reasonKind: 'lead_collab_request',
  })
  const ledgerStreamRetry = stateMod.ensureWorkspace(stateMod.loadChiefState(), sidStreamRetry).llmLedger.managedRun
  assert.equal(streamRetryOut.ok, true)
  assert.equal(mockStreamAttempts1, 1, 'H4 P0-10: 12K budget must block 2nd retry attempt when remaining < 6K+out')
  assert.equal(mockStreamProviderTotal1, 7000)
  assert.equal(ledgerStreamRetry.tokens, 7000, 'H4 P0-10: ledger must match exact provider spend without overshoot')

  const sidMidStop = 'sess-h4-mid-stop'
  stateMod.activateChiefSession(sidMidStop, { force: true })
  await stateMod.updateChiefConfig({
    session: sidMidStop,
    runMode: 'managed',
    confirmedAutoPilot: true,
    managedBudgetMaxCalls: 30,
    managedBudgetMaxTokens: 300_000,
  })
  let midStopAttempts = 0
  let midStopProviderSpend = 0
  const streamDepsMidStop = {
    resolveRootSessionId: s => s,
    getLlm: () => ({
      listProviders: () => [{ id: 'mock', name: 'Mock', models: [{ id: 'm1', name: 'M1', defaultMaxTokens: 1000 }] }],
      listModels: async () => [{ provider: 'mock', id: 'm1', name: 'M1', defaultMaxTokens: 1000 }],
      resolveModelInfo: async () => ({ defaultMaxTokens: 1000 }),
      stream: async function* () {
        midStopAttempts += 1
        midStopProviderSpend += 7000
        if (midStopAttempts === 1) {
          await stateMod.updateChiefConfig({ session: sidMidStop, emergencyStopIntervention: true })
        }
        yield { type: 'text-delta', index: 0, text: 'first-part' }
        yield { type: 'finish', reason: { kind: 'max-tokens', usage: { inputTokens: 6000, outputTokens: 1000 } } }
      },
    }),
  }
  const midStopOut = await modelsMod.callChiefLlm(streamDepsMidStop, {
    sessionId: sidMidStop,
    system: 'sys',
    prompt: 'hello',
    modelRef: 'mock/m1',
    reasonKind: 'lead_collab_request',
  })
  const ledgerMidStop = stateMod.ensureWorkspace(stateMod.loadChiefState(), sidMidStop).llmLedger.managedRun
  assert.equal(midStopOut.ok, false)
  assert.equal(midStopOut.emergencyStopped, true, 'H4 P0-10: emergencyStop triggered during attempt 1 must abort attempt 2')
  assert.equal(midStopAttempts, 1, 'H4 P0-10: stopped state must block truncation retry before entering provider')
  assert.equal(midStopProviderSpend, 7000)
  assert.equal(ledgerMidStop.tokens, 7000, 'H4 P0-10: aborted call after attempt 1 must still settle attempt 1 tokens')

  // Cumulative 2-attempt settlement under sufficient budget (20K cap: 7K + 8K -> ledger records all 15000 & providerAttempts=2)
  const sidStreamCum = 'sess-h4-stream-cum'
  stateMod.activateChiefSession(sidStreamCum, { force: true })
  await stateMod.updateChiefConfig({
    session: sidStreamCum,
    runMode: 'managed',
    confirmedAutoPilot: true,
    managedBudgetMaxCalls: 30,
    managedBudgetMaxTokens: 20_000,
  })
  let cumAttempts = 0
  const cumDeps = {
    resolveRootSessionId: s => s,
    getLlm: () => ({
      listProviders: () => [{ id: 'mock', name: 'Mock', models: [{ id: 'm1', name: 'M1', defaultMaxTokens: 1000 }] }],
      listModels: async () => [{ provider: 'mock', id: 'm1', name: 'M1', defaultMaxTokens: 1000 }],
      resolveModelInfo: async () => ({ defaultMaxTokens: 1000 }),
      stream: async function* () {
        cumAttempts += 1
        const outTok = cumAttempts === 1 ? 1000 : 2000
        yield { type: 'text-delta', index: 0, text: cumAttempts === 1 ? 'part' : 'final-answer' }
        yield { type: 'finish', reason: { kind: cumAttempts === 1 ? 'max-tokens' : 'stop', usage: { inputTokens: 6000, outputTokens: outTok } } }
      },
    }),
  }
  const cumOut = await modelsMod.callChiefLlm(cumDeps, {
    sessionId: sidStreamCum,
    system: 's',
    prompt: 'hello',
    modelRef: 'mock/m1',
    reasonKind: 'lead_collab_request',
  })
  const ledgerCum = stateMod.ensureWorkspace(stateMod.loadChiefState(), sidStreamCum).llmLedger.managedRun
  assert.equal(cumOut.ok, true)
  assert.equal(cumAttempts, 2)
  assert.equal(cumOut.providerAttempts, 2)
  assert.equal(ledgerCum.calls, 1)
  assert.equal(ledgerCum.providerAttempts, 2)
  assert.equal(ledgerCum.tokens, 15000, 'H4 P0-10: cumulative usage from both truncated + retry attempts must sum to 15000')

  // 10) Codex P0-12: aborted stream/override with actual returned usage MUST bill once (not 0)
  const sidAbortBill = 'sess-h4-abort-bill'
  stateMod.activateChiefSession(sidAbortBill, { force: true })
  await stateMod.updateChiefConfig({
    session: sidAbortBill,
    runMode: 'managed',
    confirmedAutoPilot: true,
    managedBudgetMaxCalls: 30,
    managedBudgetMaxTokens: 300_000,
  })
  const abortAcStream = new AbortController()
  const streamAbortDeps = {
    resolveRootSessionId: s => s,
    getLlm: () => ({
      listProviders: () => [{ id: 'mock', name: 'Mock', models: [{ id: 'm1', name: 'M1', defaultMaxTokens: 2000 }] }],
      listModels: async () => [{ provider: 'mock', id: 'm1', name: 'M1', defaultMaxTokens: 2000 }],
      resolveModelInfo: async () => ({ defaultMaxTokens: 2000 }),
      stream: async function* () {
        abortAcStream.abort('late_abort')
        yield { type: 'finish', reason: { kind: 'stop', usage: { inputTokens: 9000, outputTokens: 2000 } } }
      },
    }),
  }
  const abortStreamOut = await modelsMod.callChiefLlm(streamAbortDeps, {
    sessionId: sidAbortBill,
    system: 'sys',
    prompt: 'hello',
    modelRef: 'mock/m1',
    reasonKind: 'lead_collab_request',
    signal: abortAcStream.signal,
  })
  // 1) Even if signal is aborted right before yielding final usage chunk inside stream(), that chunk's 11,000 usage MUST bill once
  assert.equal(abortStreamOut.aborted, true)
  assert.equal(stateMod.ensureWorkspace(stateMod.loadChiefState(), sidAbortBill).llmLedger.managedRun.tokens, 11000, 'H4 P0-12: abort inside stream yielding final usage chunk bills 11000 once')
  const midStreamAc = new AbortController()
  const midStreamDeps = {
    resolveRootSessionId: s => s,
    getLlm: () => ({
      listProviders: () => [{ id: 'mock', name: 'Mock', models: [{ id: 'm1', name: 'M1', defaultMaxTokens: 2000 }] }],
      listModels: async () => [{ provider: 'mock', id: 'm1', name: 'M1', defaultMaxTokens: 2000 }],
      resolveModelInfo: async () => ({ defaultMaxTokens: 2000 }),
      stream: async function* () {
        yield { type: 'text-delta', index: 0, text: 'partial' }
        midStreamAc.abort('user_abort_with_final_usage')
        yield { type: 'finish', reason: { kind: 'stop', usage: { inputTokens: 9000, outputTokens: 2000 } } }
      },
    }),
  }
  const midAbortRes = await modelsMod.callChiefLlm(midStreamDeps, {
    sessionId: sidAbortBill,
    system: 'sys',
    prompt: 'hello',
    modelRef: 'mock/m1',
    reasonKind: 'lead_collab_request',
    signal: midStreamAc.signal,
  })
  assert.equal(midAbortRes.aborted, true)
  assert.equal(stateMod.ensureWorkspace(stateMod.loadChiefState(), sidAbortBill).llmLedger.managedRun.tokens, 22000, 'H4 P0-12: stream chunk usage returned on abort chunk MUST be billed once (11000+11000)')

  const ovAbortRes = await modelsMod.callChiefLlm({
    resolveRootSessionId: s => s,
    callLlmOverride: async () => ({ aborted: true, ok: false, modelRef: 'mock/ov', usage: { inputTokens: 6000, outputTokens: 1000 } }),
  }, {
    sessionId: sidAbortBill,
    system: 'sys',
    prompt: 'hello',
    reasonKind: 'lead_collab_request',
  })
  assert.equal(ovAbortRes.aborted, true)
  assert.equal(stateMod.ensureWorkspace(stateMod.loadChiefState(), sidAbortBill).llmLedger.managedRun.tokens, 29000, 'H4 P0-12: aborted override returning real usage MUST add 7000 tokens (22000+7000=29000)')

  const zeroAbortAc = new AbortController()
  zeroAbortAc.abort('pre_aborted_zero_spend')
  const zeroAbortOut = await modelsMod.callChiefLlm(midStreamDeps, {
    sessionId: sidAbortBill,
    system: 'sys',
    prompt: 'hello',
    modelRef: 'mock/m1',
    reasonKind: 'lead_collab_request',
    signal: zeroAbortAc.signal,
  })
  assert.equal(zeroAbortOut.aborted, true)
  assert.equal(stateMod.ensureWorkspace(stateMod.loadChiefState(), sidAbortBill).llmLedger.managedRun.tokens, 29000, 'H4 P0-12: pure pre-aborted call with 0 spend leaves tokens unchanged')

  // 11) Codex P1-16: budget tightened during async listModels resolution must block overspending first attempt
  const sidMidTighten = 'sess-h4-mid-tighten'
  stateMod.activateChiefSession(sidMidTighten, { force: true })
  await stateMod.updateChiefConfig({
    session: sidMidTighten,
    runMode: 'managed',
    confirmedAutoPilot: true,
    managedBudgetMaxCalls: 30,
    managedBudgetMaxTokens: 20_000,
  })
  let tightenProviderCalls = 0
  const tightenDeps = {
    resolveRootSessionId: s => s,
    getLlm: () => ({
      listProviders: () => [{ id: 'mock', name: 'Mock', models: [{ id: 'm1', name: 'M1', defaultMaxTokens: 2000 }] }],
      listModels: async () => {
        await stateMod.updateChiefConfig({ session: sidMidTighten, managedBudgetMaxTokens: 10_000 })
        return [{ provider: 'mock', id: 'm1', name: 'M1', defaultMaxTokens: 2000 }]
      },
      resolveModelInfo: async () => ({ defaultMaxTokens: 2000 }),
      stream: async function* () {
        tightenProviderCalls += 1
        yield { type: 'text-delta', index: 0, text: 'should-not-run' }
        yield { type: 'finish', reason: { kind: 'stop', usage: { inputTokens: 9000, outputTokens: 2000 } } }
      },
    }),
  }
  modelsMod.invalidateChiefModelCatalog()
  const tightenOut = await modelsMod.callChiefLlm(tightenDeps, {
    sessionId: sidMidTighten,
    system: 'x'.repeat(27000),
    prompt: 'hello',
    maxTokens: 2000,
    modelRef: 'mock/m1',
    reasonKind: 'lead_collab_request',
  })
  assert.equal(tightenOut.ok, false)
  assert.equal(tightenOut.tokenInsufficient, true, 'H4 P1-16: budget tightened to 10K during model resolution must reject 9K+2K explicit call before provider')
  assert.equal(tightenProviderCalls, 0)
  assert.equal(stateMod.ensureWorkspace(stateMod.loadChiefState(), sidMidTighten).llmLedger.managedRun.tokens, 0)

  // 12) Codex P1-19: split stream chunks accumulate input+output; snake_case override abort bills; mid-stream disconnect estimates output before backup route
  const sidSplitStream = 'sess-h4-split-stream'
  stateMod.activateChiefSession(sidSplitStream, { force: true })
  await stateMod.updateChiefConfig({
    session: sidSplitStream,
    runMode: 'managed',
    confirmedAutoPilot: true,
    managedBudgetMaxCalls: 30,
    managedBudgetMaxTokens: 50_000,
  })
  const splitOut = await modelsMod.callChiefLlm({
    resolveRootSessionId: s => s,
    getLlm: () => ({
      listProviders: () => [{ id: 'mock', name: 'Mock', models: [{ id: 'm1', name: 'M1', defaultMaxTokens: 2000 }] }],
      listModels: async () => [{ provider: 'mock', id: 'm1', name: 'M1', defaultMaxTokens: 2000 }],
      resolveModelInfo: async () => ({ defaultMaxTokens: 2000 }),
      stream: async function* () {
        yield { type: 'text-delta', index: 0, text: 'chunk1 ', usage: { inputTokens: 6000 } }
        yield { type: 'finish', reason: { kind: 'stop', usage: { outputTokens: 900 } } }
      },
    }),
  }, {
    sessionId: sidSplitStream,
    system: 'sys',
    prompt: 'hello',
    modelRef: 'mock/m1',
    reasonKind: 'lead_collab_request',
  })
  assert.equal(splitOut.ok, true)
  assert.equal(stateMod.ensureWorkspace(stateMod.loadChiefState(), sidSplitStream).llmLedger.managedRun.tokens, 6900, 'H4 P1-19: split stream chunks must preserve 6000 input + 900 output = 6900')

  const ovSnakeAbortOut = await modelsMod.callChiefLlm({
    resolveRootSessionId: s => s,
    callLlmOverride: async () => ({ aborted: true, ok: false, modelRef: 'mock/ov', usage: { prompt_tokens: 6000, completion_tokens: 1000 } }),
  }, {
    sessionId: sidSplitStream,
    system: 'sys',
    prompt: 'hello',
    reasonKind: 'lead_collab_request',
  })
  assert.equal(ovSnakeAbortOut.aborted, true)
  assert.equal(stateMod.ensureWorkspace(stateMod.loadChiefState(), sidSplitStream).llmLedger.managedRun.tokens, 13900, 'H4 P1-19: snake_case aborted override usage adds 7000 tokens (6900+7000=13900)')

  // Disconnect after 2,700 chars without usage under tight 12K budget must bill partial estimate and block fallback route from overspending
  const sidDiscTight = 'sess-h4-disconnect-tight'
  stateMod.activateChiefSession(sidDiscTight, { force: true })
  await stateMod.updateChiefConfig({
    session: sidDiscTight,
    runMode: 'managed',
    confirmedAutoPilot: true,
    managedBudgetMaxCalls: 30,
    managedBudgetMaxTokens: 12_000,
    modelRef: 'mockTight1/m1',
  })
  let discTightPrimaryCalls = 0
  let discTightBackupCalls = 0
  const discTightOut = await modelsMod.callChiefLlm({
    resolveRootSessionId: s => s,
    runtime: {
      get: k => (k === 'agentDefaultModel' ? { currentSelection: () => ({ provider: 'mockTight2', model: 'm2' }) } : null),
    },
    getLlm: () => ({
      listProviders: () => [
        { id: 'mockTight1', name: 'MockT1', models: [{ id: 'm1', name: 'M1', defaultMaxTokens: 2000 }] },
        { id: 'mockTight2', name: 'MockT2', models: [{ id: 'm2', name: 'M2', defaultMaxTokens: 6000 }] },
      ],
      listModels: async () => [],
      resolveModelInfo: async (_p, m) => ({ defaultMaxTokens: m === 'm2' ? 6000 : 2000 }),
      stream: async function* ({ model }) {
        if (model === 'm1') {
          discTightPrimaryCalls += 1
          yield { type: 'text-delta', index: 0, text: 'x'.repeat(2700) }
          throw new Error('stream disconnected')
        }
        discTightBackupCalls += 1
        yield { type: 'finish', reason: { kind: 'stop', usage: { inputTokens: 6000, outputTokens: 900 } } }
      },
    }),
  }, {
    sessionId: sidDiscTight,
    system: 'sys',
    prompt: 'u'.repeat(18_000),
    allowFollowFallback: true,
    reasonKind: 'lead_collab_request',
  })
  assert.equal(discTightOut.ok, false)
  assert.equal(discTightPrimaryCalls, 1)
  assert.equal(discTightBackupCalls, 0, 'H4 P1-19: conservative partial-output billing after mid-stream disconnect blocks overspending backup route')
  const tightDiscLedger = stateMod.ensureWorkspace(stateMod.loadChiefState(), sidDiscTight).llmLedger.managedRun
  assert.ok(tightDiscLedger.tokens > 0 && tightDiscLedger.tokens < 12_000, `H4 P1-19: partial disconnect spend estimated safely within 12K (${tightDiscLedger.tokens})`)

  // Under ample 30K budget, Route 1 partial disconnect + Route 2 fallback both settle accurately (providerAttempts === 2)
  const sidDiscAmple = 'sess-h4-disconnect-ample'
  stateMod.activateChiefSession(sidDiscAmple, { force: true })
  await stateMod.updateChiefConfig({
    session: sidDiscAmple,
    runMode: 'managed',
    confirmedAutoPilot: true,
    managedBudgetMaxCalls: 30,
    managedBudgetMaxTokens: 30_000,
    modelRef: 'mockAmp1/m1',
  })
  const discAmpleOut = await modelsMod.callChiefLlm({
    resolveRootSessionId: s => s,
    runtime: {
      get: k => (k === 'agentDefaultModel' ? { currentSelection: () => ({ provider: 'mockAmp2', model: 'm2' }) } : null),
    },
    getLlm: () => ({
      listProviders: () => [
        { id: 'mockAmp1', name: 'MockA1', models: [{ id: 'm1', name: 'M1', defaultMaxTokens: 2000 }] },
        { id: 'mockAmp2', name: 'MockA2', models: [{ id: 'm2', name: 'M2', defaultMaxTokens: 6000 }] },
      ],
      listModels: async () => [],
      resolveModelInfo: async (_p, m) => ({ defaultMaxTokens: m === 'm2' ? 6000 : 2000 }),
      stream: async function* ({ model }) {
        if (model === 'm1') {
          yield { type: 'text-delta', index: 0, text: 'x'.repeat(2700) }
          throw new Error('stream disconnected')
        }
        yield { type: 'text-delta', index: 0, text: 'ok' }
        yield { type: 'finish', reason: { kind: 'stop', usage: { inputTokens: 6000, outputTokens: 900 } } }
      },
    }),
  }, {
    sessionId: sidDiscAmple,
    system: 'sys',
    prompt: 'hello',
    allowFollowFallback: true,
    reasonKind: 'lead_collab_request',
  })
  assert.equal(discAmpleOut.ok, true)
  const ampleDiscLedger = stateMod.ensureWorkspace(stateMod.loadChiefState(), sidDiscAmple).llmLedger.managedRun
  assert.equal(ampleDiscLedger.providerAttempts, 2, 'H4 P1-19: primary partial disconnect + backup route records 2 providerAttempts')
  assert.ok(ampleDiscLedger.tokens > 6900, `H4 P1-19: total ledger includes both primary estimate and backup 6900 (${ampleDiscLedger.tokens})`)

  // 13) Codex P1-20: partial usage ({ inputTokens: 6000 } + 2700 chars without outputTokens) estimates output ~756 and blocks overspending backup under 13K limit; cancel & estimated:true preserved
  const sidPartial = 'sess-h4-partial-13k'
  stateMod.activateChiefSession(sidPartial, { force: true })
  await stateMod.updateChiefConfig({
    session: sidPartial,
    runMode: 'managed',
    confirmedAutoPilot: true,
    managedBudgetMaxCalls: 30,
    managedBudgetMaxTokens: 13_000,
    modelRef: 'mockPart1/m1',
  })
  let partialBackupCalls = 0
  const partialOut = await modelsMod.callChiefLlm({
    resolveRootSessionId: s => s,
    runtime: {
      get: k => (k === 'agentDefaultModel' ? { currentSelection: () => ({ provider: 'mockPart2', model: 'm2' }) } : null),
    },
    getLlm: () => ({
      listProviders: () => [
        { id: 'mockPart1', name: 'MockP1', models: [{ id: 'm1', name: 'M1', defaultMaxTokens: 1000 }] },
        { id: 'mockPart2', name: 'MockP2', models: [{ id: 'm2', name: 'M2', defaultMaxTokens: 1000 }] },
      ],
      listModels: async () => [],
      resolveModelInfo: async () => ({ defaultMaxTokens: 1000 }),
      stream: async function* ({ model }) {
        if (model === 'm1') {
          yield { type: 'text-delta', index: 0, text: 'abc'.repeat(900), usage: { inputTokens: 6000 } }
          throw new Error('partial disconnect')
        }
        partialBackupCalls += 1
        yield { type: 'finish', reason: { kind: 'stop', usage: { inputTokens: 6000, outputTokens: 900 } } }
      },
    }),
  }, {
    sessionId: sidPartial,
    system: 'sys',
    prompt: 'hello',
    allowFollowFallback: true,
    reasonKind: 'lead_collab_request',
  })
  assert.equal(partialOut.ok, false)
  assert.equal(partialBackupCalls, 0, 'H4 P1-20: 6000 input + 756 estimated output leaves < 6256 so 6000+256 backup is blocked under 13K limit')
  const partLedger = stateMod.ensureWorkspace(stateMod.loadChiefState(), sidPartial).llmLedger.managedRun
  assert.equal(partLedger.tokens, 6756, 'H4 P1-20: partial usage backfills 756 estimated output (6000+756=6756)')

  // Abort with partial inputTokens + text output must backfill output tokens and preserve estimated:true
  const sidPartAbort = 'sess-h4-partial-abort'
  stateMod.activateChiefSession(sidPartAbort, { force: true })
  await stateMod.updateChiefConfig({
    session: sidPartAbort,
    runMode: 'managed',
    confirmedAutoPilot: true,
    managedBudgetMaxCalls: 30,
    managedBudgetMaxTokens: 30_000,
    modelRef: 'mockPartAbort/m1',
  })
  const partAbortAc = new AbortController()
  const partAbortOut = await modelsMod.callChiefLlm({
    resolveRootSessionId: s => s,
    getLlm: () => ({
      listProviders: () => [{ id: 'mockPartAbort', name: 'MockPA', models: [{ id: 'm1', name: 'M1', defaultMaxTokens: 2000 }] }],
      listModels: async () => [],
      resolveModelInfo: async () => ({ defaultMaxTokens: 2000 }),
      stream: async function* () {
        yield { type: 'text-delta', index: 0, text: 'abc'.repeat(900), usage: { inputTokens: 6000 } }
        partAbortAc.abort('abort_partial')
        yield { type: 'text-delta', index: 0, text: '' }
      },
    }),
  }, {
    sessionId: sidPartAbort,
    system: 'sys',
    prompt: 'hello',
    reasonKind: 'lead_collab_request',
    signal: partAbortAc.signal,
  })
  assert.equal(partAbortOut.aborted, true)
  assert.equal(partAbortOut.usage?.estimated, true, 'H4 P1-20: partial abort preserves estimated:true')
  assert.equal(partAbortOut.usage?.outputTokens, 756, 'H4 P1-20: partial abort backfills 756 estimated output tokens')
  assert.equal(stateMod.ensureWorkspace(stateMod.loadChiefState(), sidPartAbort).llmLedger.managedRun.tokens, 6756, 'H4 P1-20: partial abort bills 6000+756=6756 tokens')

  // Upstream estimated:true preserved on both single-chunk and split-chunk streams
  const sidEstFlag = 'sess-h4-est-flag'
  stateMod.activateChiefSession(sidEstFlag, { force: true })
  await stateMod.updateChiefConfig({
    session: sidEstFlag,
    runMode: 'managed',
    confirmedAutoPilot: true,
    managedBudgetMaxCalls: 30,
    managedBudgetMaxTokens: 50_000,
    modelRef: 'mockEst/m1',
  })
  const estFlagOut = await modelsMod.callChiefLlm({
    resolveRootSessionId: s => s,
    getLlm: () => ({
      listProviders: () => [{ id: 'mockEst', name: 'MockEst', models: [{ id: 'm1', name: 'M1', defaultMaxTokens: 2000 }] }],
      listModels: async () => [],
      resolveModelInfo: async () => ({ defaultMaxTokens: 2000 }),
      stream: async function* () {
        yield { type: 'text-delta', index: 0, text: 'ok', usage: { inputTokens: 6000, estimated: true } }
        yield { type: 'finish', reason: { kind: 'stop', usage: { outputTokens: 900 } } }
      },
    }),
  }, {
    sessionId: sidEstFlag,
    system: 'sys',
    prompt: 'hello',
    reasonKind: 'lead_collab_request',
  })
  assert.equal(estFlagOut.ok, true)
  assert.equal(estFlagOut.usage?.estimated, true, 'H4 P1-20: upstream estimated:true preserved across stream chunks')
  for (const aborted of [true, false]) {
    const bill = await modelsMod.callChiefLlm({
      resolveRootSessionId: s => s,
      callLlmOverride: async () => ({ ok: !aborted, aborted, text: 'abc'.repeat(900), usage: { inputTokens: 6000 } }),
    }, { sessionId: sidEstFlag, system: 'sys', prompt: 'hello', reasonKind: 'lead_collab_request' })
    assert.equal(bill.usage.outputTokens, 756)
    assert.equal(bill.usage.estimated, true)
  }
  console.log('[H4 PASS] Three-pool atomic budget, concurrency cap, generation isolation & reserve guard verified')

  // =========================================================================
  // H5: Incremental section-delta board digest & Pipe A counter anti-churn
  // =========================================================================
  const eventHandlers = new Map()
  const mockCtx = {
    effect(fn) { if (typeof fn === 'function') fn() },
    on(ev, fn) { if (!eventHandlers.has(ev)) eventHandlers.set(ev, []); eventHandlers.get(ev).push(fn); return () => {} },
    provide() {},
    inject() {},
  }
  const hookHostState = {
    activeRuntime: runtime,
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
  const hookBus = { hostState: hookHostState }
  Object.assign(hookBus, createBoardStore(hookBus))
  Object.assign(hookBus, createMissionStore(hookBus))
  hookBus.receipts = createTurnReceipts(hookBus)
  Object.assign(hookBus, createSubagentRuntime(hookBus))
  Object.assign(hookBus, createBoardActions(hookBus))
  Object.assign(hookBus, createModelTools(hookBus))
  Object.assign(hookBus, createApiRoutes(hookBus))
  Object.assign(hookBus, createRuntimeHooks(hookBus))

  const services = {
    systemPrompt: { section: () => () => {} },
    llm: { chat: async () => ({ content: 'ok' }) },
    subprocess: { spawn: () => {} },
    tools: { register: () => () => {} },
    webServer: { register: () => () => {} },
    subagents: {
      rootOf: ag => ({ id: String(ag?.id || '').includes('-subagent-') ? String(ag.id).split('-subagent-')[0] : ag?.id }),
      namesOf: () => ({ self: 'lead' }),
      listDescendants: async () => [],
      resolveName: () => null,
    },
  }
  hookBus.apply({
    ...mockCtx,
    get: name => services[name],
  })

  const preStep = (eventHandlers.get('agent/pre-step') || [])[0]
  assert.ok(preStep, 'H5: pre-step handler registered')

  const sidH5 = 'sess-h5-delta'
  stateMod.activateChiefSession(sidH5, { force: true })
  const h5BoardFile = hookBus.boardFileFor(sidH5)
  hookBus.withBoardLock(h5BoardFile, () => {
    const b = hookBus.loadBoard(h5BoardFile)
    b.objective = 'H5_DELTA_OBJECTIVE'
    b.plan = [{ id: 'p1', text: 'Step One', done: false }]
    hookBus.saveBoard(b, h5BoardFile)
  })

  let pipeTok = 0
  let pipeAlert = '正常'
  hookHostState.extensionBus.registerContextProvider({
    id: 'h5-mock-guard',
    satelliteId: 'dsh-guard',
    category: 'status',
    title: 'DSH Guard 运行态势',
    collect: () => {
      pipeTok += 120
      return `[DSHGuard/desktop] 状态=${pipeAlert} | 24h=${pipeTok}.1Ktok($0.0${pipeTok % 9}) | 待审=0`
    },
  })

  const uMsg = { role: 'user', content: 'step' }
  const step1 = await preStep({ agent: { id: sidH5 }, signal: new AbortController().signal }, async () => ({ kind: 'enter', messages: [uMsg] }))
  const fullDigestMsg = step1.messages.find(m => m?.source?.kind === 'dsh-chief-digest')
  const pipe1Msg = step1.messages.find(m => m?.source?.kind === 'dsh-chief-ext-context')
  assert.ok(fullDigestMsg && JSON.stringify(fullDigestMsg.content).includes('【强制执行铁律'), 'H5: initial step injects full digest with rulesText')
  assert.ok(pipe1Msg, 'H5: initial step injects Pipe A context')
  const fullLen = JSON.stringify(fullDigestMsg.content).length

  // Mutate ONLY plan -> should inject compact delta WITHOUT rulesText
  hookBus.withBoardLock(h5BoardFile, () => {
    const b = hookBus.loadBoard(h5BoardFile)
    b.plan = [{ id: 'p1', text: 'Step One', done: true }, { id: 'p2', text: 'Step Two', done: false }]
    hookBus.saveBoard(b, h5BoardFile)
  })
  const step2 = await preStep({ agent: { id: sidH5 }, signal: new AbortController().signal }, async () => ({ kind: 'enter', messages: [uMsg] }))
  const deltaMsg = step2.messages.find(m => m?.source?.kind === 'dsh-chief-digest')
  const pipe2Msg = step2.messages.find(m => m?.source?.kind === 'dsh-chief-ext-context')
  assert.ok(deltaMsg && deltaMsg.source?.delta === true, 'H5: plan change injects incremental delta digest')
  const deltaTxt = JSON.stringify(deltaMsg.content)
  assert.ok(deltaTxt.includes('Step Two'), 'H5: delta digest contains updated plan item')
  assert.equal(deltaTxt.includes('【强制执行铁律'), false, 'H5: delta digest must NOT re-print static rulesText')
  assert.ok(deltaTxt.length < fullLen * 0.6, `H5: delta length (${deltaTxt.length}) must be much smaller than full (${fullLen})`)
  assert.equal(pipe2Msg, undefined, 'H5: Pipe A counter-only churn must be suppressed on step 2')

  // Append ONLY volatile board.log -> 0 digest injection & Pipe A still suppressed
  hookBus.withBoardLock(h5BoardFile, () => {
    const b = hookBus.loadBoard(h5BoardFile)
    b.log.push({ at: Date.now(), by: 'chief', text: '归档了一条日志流水' })
    hookBus.saveBoard(b, h5BoardFile)
  })
  const step3 = await preStep({ agent: { id: sidH5 }, signal: new AbortController().signal }, async () => ({ kind: 'enter', messages: [uMsg] }))
  assert.equal(step3.messages.length, 1, 'H5: volatile log-only append and counter-only Pipe A must inject 0 messages')

  // Mutate Pipe A alert status -> MUST inject immediately
  pipeAlert = '异常(密钥缺失)'
  const step4 = await preStep({ agent: { id: sidH5 }, signal: new AbortController().signal }, async () => ({ kind: 'enter', messages: [uMsg] }))
  const pipe4Msg = step4.messages.find(m => m?.source?.kind === 'dsh-chief-ext-context')
  assert.ok(pipe4Msg && JSON.stringify(pipe4Msg.content).includes('异常(密钥缺失)'), 'H5: substantive Pipe A state change must inject immediately')

  // Codex P1-03 counterexamples:
  // 1) smartCompactActive toggle changes substantiveHash and includes updated rules
  const h5BoardNow = hookBus.loadBoard(h5BoardFile)
  const partsOff = renderDigestParts(h5BoardNow, { smartCompactActive: false })
  const partsOn = renderDigestParts(h5BoardNow, { smartCompactActive: true })
  assert.notEqual(partsOff.substantiveHash, partsOn.substantiveHash, 'H5: smartCompactActive change must alter substantiveHash')
  // 2) Child agent Pipe A invalidation clears root::child
  const childId = `${sidH5}-subagent-worker-1`
  hookHostState.subagentRootMap.set(childId, sidH5)
  const childStep1 = await preStep({ agent: { id: childId }, signal: new AbortController().signal }, async () => ({ kind: 'enter', messages: [uMsg] }))
  assert.ok(childStep1.messages.some(m => m?.source?.kind === 'dsh-chief-ext-context'), 'H5: child step 1 receives Pipe A')
  const childStep2 = await preStep({ agent: { id: childId }, signal: new AbortController().signal }, async () => ({ kind: 'enter', messages: [uMsg] }))
  assert.equal(childStep2.messages.some(m => m?.source?.kind === 'dsh-chief-ext-context'), false, 'H5: child step 2 deduplicates steady Pipe A')
  hookHostState.invalidateDigestCacheForSession(childId)
  const childStep3 = await preStep({ agent: { id: childId }, signal: new AbortController().signal }, async () => ({ kind: 'enter', messages: [uMsg] }))
  assert.ok(childStep3.messages.some(m => m?.source?.kind === 'dsh-chief-ext-context'), 'H5: child compaction invalidation must clear root::child Pipe A')

  // 3) Async invalidation race during Pipe A collection must NOT commit stale delta (must recover full immediately)
  let raceTrigger = true
  hookHostState.extensionBus.registerContextProvider({
    id: 'h5-async-race',
    satelliteId: 'race',
    category: 'status',
    title: 'Async Race',
    collect: async () => {
      if (raceTrigger) {
        raceTrigger = false
        await new Promise(r => setTimeout(r, 15))
        hookHostState.invalidateDigestCacheForSession(sidH5)
      }
      return '[race] steady'
    },
  })
  hookBus.withBoardLock(h5BoardFile, () => {
    const b = hookBus.loadBoard(h5BoardFile)
    b.objective = 'H5_RACE_OBJECTIVE'
    hookBus.saveBoard(b, h5BoardFile)
  })
  const raceStep = await preStep({ agent: { id: sidH5 }, signal: new AbortController().signal }, async () => ({ kind: 'enter', messages: [uMsg] }))
  const raceDigest = raceStep.messages.find(m => m?.source?.kind === 'dsh-chief-digest')
  assert.ok(raceDigest && !raceDigest.source?.delta, 'H5: invalidation during async Pipe A collection must abort delta and send full digest')

  // 4) Continuous delta updates MUST still trigger full refresh once stepsSinceFull reaches 80
  for (let i = 1; i <= 80; i++) {
    hookBus.withBoardLock(h5BoardFile, () => {
      const b = hookBus.loadBoard(h5BoardFile)
      b.plan = [{ id: 'p1', text: `Delta Step ${i}`, done: false }]
      hookBus.saveBoard(b, h5BoardFile)
    })
    const stp = await preStep({ agent: { id: sidH5 }, signal: new AbortController().signal }, async () => ({ kind: 'enter', messages: [uMsg] }))
    if (i === 80) {
      const full80 = stp.messages.find(m => m?.source?.kind === 'dsh-chief-digest')
      assert.ok(full80 && !full80.source?.delta && JSON.stringify(full80.content).includes('【强制执行铁律'), 'H5: 80th continuous delta step must trigger full refresh with rulesText')
    }
  }

  // 5) Codex P1-08 counterexample: consecutive double invalidation during async rebuild must deliver GEN-2, NEVER stale GEN-1
  let dblCount = 0
  hookHostState.extensionBus.registerContextProvider({
    id: 'h5-double-race',
    satelliteId: 'dbl',
    category: 'status',
    title: 'Double Race',
    collect: async () => {
      dblCount += 1
      if (dblCount === 1) {
        hookBus.withBoardLock(h5BoardFile, () => {
          const b = hookBus.loadBoard(h5BoardFile)
          b.objective = 'H5_GEN_1'
          hookBus.saveBoard(b, h5BoardFile)
        })
        hookHostState.invalidateDigestCacheForSession(sidH5)
        return '[dbl] step1'
      }
      if (dblCount === 2) {
        hookBus.withBoardLock(h5BoardFile, () => {
          const b = hookBus.loadBoard(h5BoardFile)
          b.objective = 'H5_GEN_2'
          hookBus.saveBoard(b, h5BoardFile)
        })
        hookHostState.invalidateDigestCacheForSession(sidH5)
        return '[dbl] step2'
      }
      return '[dbl] steady'
    },
  })
  hookBus.withBoardLock(h5BoardFile, () => {
    const b = hookBus.loadBoard(h5BoardFile)
    b.objective = 'H5_GEN_0'
    hookBus.saveBoard(b, h5BoardFile)
  })
  const dblStep = await preStep({ agent: { id: sidH5 }, signal: new AbortController().signal }, async () => ({ kind: 'enter', messages: [uMsg] }))
  const dblDigest = dblStep.messages.find(m => m?.source?.kind === 'dsh-chief-digest')
  const dblText = JSON.stringify(dblDigest?.content || '')
  assert.ok(dblDigest && dblText.includes('H5_GEN_2') && !dblText.includes('H5_GEN_1'), 'H5 P1-08: consecutive double invalidation must deliver latest GEN-2 and NEVER stale GEN-1')

  // 6) Volatile churn suppression + emoji-free context regression checks:
  //    a) Subagent running -> inactive churn on lead must NOT alter substantiveHash or reinject
  const subChurnSid = 'sess-h5-volatile-churn'
  stateMod.activateChiefSession(subChurnSid, { force: true })
  const subChurnFile = hookBus.boardFileFor(subChurnSid)
  hookBus.withBoardLock(subChurnFile, () => {
    const b = hookBus.loadBoard(subChurnFile)
    b.objective = 'H5_VOLATILE_FREEZE'
    b.bounds = {
      forbidden: ['禁止误改基线源码'],
      allowed: ['必须保留回归证明'],
      notes: ['全局 pinned 注意事项'],
    }
    b.pinnedBounds = { forbidden: ['禁止误改基线源码'], allowed: [], notes: [] }
    b.plan = [{ id: 'p1', text: 'Stable step 1', done: false }]
    b.tasks = [{ id: 't1', title: 'Stable task', status: 'doing', owner: 'worker-a', assumptions: [{ text: 'unverified', verified: false }] }]
    b.memory = [{ id: 'm0', section: 'progress', title: 'initial turn', text: 'initial', at: Date.now() }]
    hookBus.saveBoard(b, subChurnFile)
  })
  hookHostState.subagentTreeCache.set(subChurnSid, [
    { id: `${subChurnSid}-sub-1`, name: 'worker-a', status: 'running', verifiedInstance: true, taskId: 't1' },
  ])
  const vcStep1 = await preStep({ agent: { id: subChurnSid }, signal: new AbortController().signal }, async () => ({ kind: 'enter', messages: [uMsg] }))
  assert.ok(vcStep1.messages.some(m => m?.source?.kind === 'dsh-chief-digest'), 'H5.6: initial digest injected for volatile churn session')

  hookHostState.subagentTreeCache.set(subChurnSid, [
    { id: `${subChurnSid}-sub-1`, name: 'worker-a', status: 'inactive', verifiedInstance: true, taskId: 't1' },
  ])
  const vcSubChurn = await preStep({ agent: { id: subChurnSid }, signal: new AbortController().signal }, async () => ({ kind: 'enter', messages: [uMsg] }))
  assert.equal(vcSubChurn.messages.some(m => m?.source?.kind === 'dsh-chief-digest'), false, 'H5.6a: lead subagent running->inactive churn must NOT reinject digest')

  //    b) Auto-captured board.memory append must NOT reinject digest
  hookBus.withBoardLock(subChurnFile, () => {
    const b = hookBus.loadBoard(subChurnFile)
    b.memory.push({ id: 'm1', section: 'progress', title: 'auto turn 2', text: 'auto turn 2 detail', at: Date.now() })
    hookBus.saveBoard(b, subChurnFile)
  })
  const vcMemChurn = await preStep({ agent: { id: subChurnSid }, signal: new AbortController().signal }, async () => ({ kind: 'enter', messages: [uMsg] }))
  assert.equal(vcMemChurn.messages.some(m => m?.source?.kind === 'dsh-chief-digest'), false, 'H5.6b: auto board.memory append must NOT reinject digest')

  //    c) Peer liveSessionsPulse.lastTool change must NOT alter substantiveHash or emit delta
  const { renderDigestDelta } = await import(modUrl('src/server/memory/digest.js'))
  const vcBoard = hookBus.loadBoard(subChurnFile)
  const peerPartsRead = renderDigestParts(vcBoard, {
    linkedPeersCount: 1,
    linkedPeersProgress: [{ rootId: 'peer-r1', name: 'PeerWin', objective: 'Sync API', doneCount: 1, doingCount: 1, blockedCount: 0, cursorStep: 'testing' }],
    liveSessionsPulse: [{ sessionId: 'peer-r1', running: true, lastTool: 'read_file' }],
    chiefPermissionMode: 'strategist',
  })
  const peerPartsEdit = renderDigestParts(vcBoard, {
    linkedPeersCount: 1,
    linkedPeersProgress: [{ rootId: 'peer-r1', name: 'PeerWin', objective: 'Sync API', doneCount: 1, doingCount: 1, blockedCount: 0, cursorStep: 'testing' }],
    liveSessionsPulse: [{ sessionId: 'peer-r1', running: true, lastTool: 'edit_file' }],
    chiefPermissionMode: 'strategist',
  })
  const peerPartsIdle = renderDigestParts(vcBoard, {
    linkedPeersCount: 1,
    linkedPeersProgress: [{ rootId: 'peer-r1', name: 'PeerWin', objective: 'Sync API', doneCount: 1, doingCount: 1, blockedCount: 0, cursorStep: 'testing' }],
    liveSessionsPulse: [{ sessionId: 'peer-r1', running: false, lastTool: '' }],
    chiefPermissionMode: 'strategist',
  })
  assert.equal(peerPartsRead.substantiveHash, peerPartsEdit.substantiveHash, 'H5.6c: peer lastTool change must NOT alter substantiveHash')
  assert.equal(peerPartsRead.substantiveHash, peerPartsIdle.substantiveHash, 'H5.6c: peer running->idle toggle must NOT alter substantiveHash')
  assert.equal(renderDigestDelta(peerPartsRead, peerPartsIdle), '', 'H5.6c: peer live tag toggle must produce empty delta')

  //    d) Rendered dsh-chief-digest + all 5 tool schemas must contain zero decorative emojis
  const DECORATIVE_EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{23F0}-\u{23FF}\u{2726}]/u
  assert.equal(DECORATIVE_EMOJI_RE.test(peerPartsRead.fullText), false, `H5.6d: digest must contain 0 decorative emojis; matched: ${peerPartsRead.fullText.match(DECORATIVE_EMOJI_RE)?.[0]}`)
  const registeredTools = [
    hookBus.boardTool(runtime),
    hookBus.memoryTool(runtime),
    hookBus.boundariesTool(runtime),
    hookBus.handoffTool(runtime),
    hookBus.advisorTool(runtime),
  ]
  for (const t of registeredTools) {
    const serialized = JSON.stringify({ name: t.name, description: t.description, parameters: t.parameters })
    assert.equal(DECORATIVE_EMOJI_RE.test(serialized), false, `H5.6d: tool schema ${t.name} must contain 0 decorative emojis; matched: ${serialized.match(DECORATIVE_EMOJI_RE)?.[0]}`)
  }
  console.log('[H5 PASS] Incremental section-delta board digest, race generation guard & child Pipe A verified')

  // =========================================================================
  // H6: DSH 0.3.0-rc.2 lazy compaction summary loading & compaction-progress
  // =========================================================================
  const cmpStore = await import(modUrl('src/client/store.js'))
  const cmpI18n = await import(modUrl('src/client/i18n.js'))
  const cmpMod = await import(modUrl('src/client/v3/compaction-divider.js'))
  cmpI18n.setRuntimeUiLang('zh')

  assert.equal(cmpMod.cuiCmpResolveSummaryEventSeq({ summaryEventSeq: 2012 }), 2012, 'H6: resolves integer summaryEventSeq')
  assert.equal(cmpMod.cuiCmpResolveSummaryEventSeq({ summaryEventSeq: null }), null, 'H6: returns null for missing summaryEventSeq')
  assert.equal(
    cmpMod.cuiCmpExtractInlineSummary({ summary: null }),
    '',
    'H6: cuiCmpExtractInlineSummary does not fallback to command.outcome',
  )
  assert.equal(
    cmpMod.cuiCmpExtractSummaryFromEvent({
      type: 'compaction/summary',
      seq: 2012,
      data: {
        summary: [
          { type: 'text', text: '## 阶段状态：已完成\n' },
          { type: 'image', url: 'ignore' },
          { type: 'text', text: '- 核心产物全部验收通过' },
        ],
      },
    }),
    '## 阶段状态：已完成\n- 核心产物全部验收通过',
    'H6: extracts markdown from compaction/summary event data.summary blocks',
  )

  const h6Slots = []
  const remoteCalls = []
  const sidebarCalls = []
  const h6MockCtx = {
    effect: (fn) => { fn() },
    slots: {
      inject: (_name, fn) => fn(),
      register: (spec, Comp) => { h6Slots.push({ spec, Comp }); return () => {} },
    },
    sessions: {
      subagentAddress: sid => (
        sid === 'sess-rc2-sub'
          ? { parentSessionId: 'sess-rc2', childSessionId: 'worker-1', mode: 'subagent' }
          : undefined
      ),
    },
    remote: {
      session: {
        events: async (params) => {
          remoteCalls.push(params)
          return {
            ok: true,
            value: {
              records: [
                {
                  event: {
                    seq: params.throughSeq,
                    type: 'compaction/summary',
                    data: {
                      summary: [{ type: 'text', text: '## 真实压缩摘要\n- 已恢复正文展示' }],
                    },
                  },
                },
              ],
            },
          }
        },
      },
    },
    sidebarRight: {
      openContent: (kind, payload, opts) => {
        sidebarCalls.push({ kind, payload, opts })
      },
    },
  }
  cmpMod.registerChiefCompactionDividers(h6MockCtx)
  assert.equal(h6Slots.length, 2, 'H6: registers both compaction and manual-compaction slots')
  for (const s of h6Slots) {
    assert.equal(typeof s.spec.inject, 'function', `H6: slot ${s.spec.key} must expose inject()`)
  }
  const injectedMain = h6Slots[0].spec.inject('sess-rc2')
  assert.equal(injectedMain.cuiSessionId, 'sess-rc2')
  const firstLoad = await injectedMain.cuiLoadSummary(2012)
  assert.equal(firstLoad.ok, true)
  assert.equal(firstLoad.text, '## 真实压缩摘要\n- 已恢复正文展示')
  assert.equal(remoteCalls.length, 1)
  assert.deepEqual(remoteCalls[0], {
    address: { kind: 'session', sessionId: 'sess-rc2' },
    throughSeq: 2012,
    maxMessages: 1,
  })
  // Second load hits cache without additional remote RPC
  const secondLoad = await injectedMain.cuiLoadSummary(2012)
  assert.equal(secondLoad.ok, true)
  assert.equal(secondLoad.text, firstLoad.text)
  assert.equal(remoteCalls.length, 1, 'H6: cached remote summary must avoid duplicate events RPC')

  // Subagent session address mapping
  const injectedSub = h6Slots[1].spec.inject('sess-rc2-sub')
  const subLoad = await injectedSub.cuiLoadSummary(305)
  assert.equal(subLoad.ok, true)
  assert.deepEqual(remoteCalls[1].address, {
    kind: 'subagent',
    parentSessionId: 'sess-rc2',
    childSessionId: 'worker-1',
    mode: 'subagent',
  })

  // Sidebar open helper passes matching key identity
  injectedMain.cuiOpenSidebar(2012, firstLoad.text)
  assert.equal(sidebarCalls.length, 1)
  assert.equal(sidebarCalls[0].kind, 'compaction-summary')
  assert.equal(sidebarCalls[0].payload.summaryMarkdown, firstLoad.text)
  assert.equal(sidebarCalls[0].opts.key, JSON.stringify(['sess-rc2', 2012]))

  // compaction-progress running & interrupted rendering
  const renderH6 = (el) => {
    if (!el || typeof el !== 'object') return el
    if (Array.isArray(el)) return el.map(renderH6)
    if (typeof el.type === 'function') return renderH6(el.type(el.props || {}))
    const ch = el.props && el.props.children
    return ch === undefined ? el : { ...el, props: { ...el.props, children: renderH6(ch) } }
  }
  const collectH6 = (node, out = []) => {
    if (!node || typeof node !== 'object') return out
    if (Array.isArray(node)) { for (const c of node) collectH6(c, out); return out }
    out.push(node)
    if (node.props && node.props.children !== undefined) collectH6(node.props.children, out)
    return out
  }
  cmpStore.patch({ sessionId: 'sess-rc2', chiefMeta: { ...(cmpStore.store.chiefMeta || {}), sessionEnabled: true } })
  const progRunTree = renderH6(cmpMod.ChiefCompactionNodeView({
    sessionId: 'sess-rc2',
    node: { data: { kind: 'compaction-progress', status: 'running' } },
  }))
  assert.ok(
    collectH6(progRunTree).some(n => n.props && n.props['data-cui-compaction-running'] === '1'),
    'H6: compaction-progress running renders running divider',
  )
  const progErrTree = renderH6(cmpMod.ChiefCompactionNodeView({
    sessionId: 'sess-rc2',
    node: { data: { kind: 'compaction-progress', status: 'interrupted', error: '用户中止压缩' } },
  }))
  assert.ok(
    collectH6(progErrTree).some(n => n.props && n.props['data-cui-compaction-outcome'] === 'error'),
    'H6: compaction-progress interrupted renders error divider',
  )

  // Codex P0-04 & P1-04 counterexamples: mismatched event seq MUST fail & never pollute cache; split Hook components
  const mismatchSlot = h6Slots[0].spec.inject('sess-rc2-mismatch')
  const badCtx = {
    remote: {
      session: {
        events: async () => ({
          ok: true,
          value: { records: [{ event: { seq: 2, type: 'compaction/summary', data: { summary: [{ type: 'text', text: 'old-2' }] } } }] },
        }),
      },
    },
  }
  const mis1 = await cmpMod.cuiCmpLoadRemoteSummary(badCtx, 'sess-rc2-mismatch', 8)
  const mis2 = await cmpMod.cuiCmpLoadRemoteSummary(badCtx, 'sess-rc2-mismatch', 8)
  assert.equal(mis1.ok, false, 'H6: mismatched event seq (asked 8 got 2) must reject')
  assert.equal(mis2.ok, false, 'H6: mismatched response must NOT pollute cache for seq 8')
  const cmpSourceText = fs.readFileSync(path.join(PKG, 'src/client/v3/compaction-divider.js'), 'utf8')
  assert.ok(cmpSourceText.includes('export function ChiefCompactionDividerBody') && cmpSourceText.includes('function ChiefActiveCompactionDivider'), 'H6: active vs fallback components cleanly separated for React Rules of Hooks')
  assert.ok(typeof mismatchSlot.cuiSessionId === 'string', 'H6: inject exposes session id cleanly')

  // Codex P1-09 counterexample: remote host ignoring AbortSignal MUST hit hard Promise.race timeout promptly
  const tStart = Date.now()
  let resolveSlowHost
  const nonAbortingCtx = {
    remote: {
      session: {
        events: () => new Promise((resolve) => { resolveSlowHost = resolve }),
      },
    },
  }
  const timedOutRes = await cmpMod.cuiCmpLoadRemoteSummary(nonAbortingCtx, 'sess-rc2-hang', 55, undefined, { timeoutMs: 80 })
  const elapsedTimeout = Date.now() - tStart
  assert.equal(timedOutRes.ok, false, 'H6 P1-09: unresponsive host rejects via hard timeout')
  assert.equal(timedOutRes.timedOut, true)
  assert.ok(elapsedTimeout < 800, `H6 P1-09: resolved within timeout race (${elapsedTimeout}ms)`)
  resolveSlowHost({ ok: true, value: { records: [{ event: { seq: 55, type: 'compaction/summary', data: { summary: [{ type: 'text', text: 'late-55' }] } } }] } })
  await new Promise(r => setTimeout(r, 20))
  const afterLateRejectCtx = { remote: { session: {} } }
  const cacheCheckAfterTimeout = await cmpMod.cuiCmpLoadRemoteSummary(afterLateRejectCtx, 'sess-rc2-hang', 55)
  assert.equal(cacheCheckAfterTimeout.ok, false, 'H6 P1-09: late host response after timeout must NEVER populate cache')

  // Strict Cordis inject Proxy regression: direct ctx.sessions / ctx.remote throws "without inject", only ctx.get() is permitted
  const strictSlots = []
  const strictSidebarCalls = []
  const strictRemoteSvc = {
    session: {
      events: async (params) => ({
        ok: true,
        value: {
          records: [
            {
              event: {
                seq: params.throughSeq,
                type: 'compaction/summary',
                data: { summary: [{ type: 'text', text: '## Strict Proxy 摘要\n- 正常通过 ctx.get() 读取' }] },
              },
            },
          ],
        },
      }),
    },
  }
  const strictSessionsSvc = {
    subagentAddress: sid => (sid === 'sess-rc2-strict-sub' ? { parentSessionId: 'sess-rc2-strict', childSessionId: 'w-strict', mode: 'subagent' } : undefined),
  }
  const strictSidebarSvc = {
    openContent: (kind, payload, opts) => { strictSidebarCalls.push({ kind, payload, opts }) },
  }
  const strictInjected = new Set(['effect', 'slots', 'get', 'sidebarRight'])
  const strictBaseCtx = {
    effect: fn => fn(),
    slots: {
      inject: (_name, fn) => fn(),
      register: (spec, Comp) => { strictSlots.push({ spec, Comp }); return () => {} },
    },
    get: name => (name === 'sessions' ? strictSessionsSvc : (name === 'remote' ? strictRemoteSvc : (name === 'sidebarRight' ? strictSidebarSvc : undefined))),
    sidebarRight: strictSidebarSvc,
  }
  const strictProxyCtx = new Proxy(strictBaseCtx, {
    get(target, prop) {
      if (typeof prop === 'string' && !strictInjected.has(prop)) {
        throw new Error(`cannot get property "${prop}" without inject`)
      }
      return target[prop]
    },
  })
  cmpMod.registerChiefCompactionDividers(strictProxyCtx)
  assert.equal(strictSlots.length, 2, 'H6 strict proxy: registers both compaction slots')
  const strictMainInj = strictSlots[0].spec.inject('sess-rc2-strict')
  const strictMainLoad = await strictMainInj.cuiLoadSummary(4001)
  assert.equal(strictMainLoad.ok, true, 'H6 strict proxy: main session summary load must succeed via ctx.get()')
  assert.ok(strictMainLoad.text.includes('Strict Proxy 摘要'))
  const strictSubInj = strictSlots[1].spec.inject('sess-rc2-strict-sub')
  const strictSubLoad = await strictSubInj.cuiLoadSummary(4002)
  assert.equal(strictSubLoad.ok, true, 'H6 strict proxy: subagent summary load must succeed via ctx.get()')
  strictMainInj.cuiOpenSidebar(4001, strictMainLoad.text)
  assert.equal(strictSidebarCalls.length, 1, 'H6 strict proxy: sidebar open must succeed')
  console.log('[H6 PASS] DSH 0.3.0-rc.2 lazy compaction summary loader, seq verification & hook-safe split verified')

  // =========================================================================
  // H7: GitHub Star persistent state across restarts / version upgrades
  // =========================================================================
  const starMod = await import(modUrl('src/server/extensions/github-star.js'))
  const prevDisableGhFetch = process.env.DSH_CHIEF_DISABLE_GITHUB_FETCH
  const prevFetch = globalThis.fetch
  process.env.DSH_CHIEF_DISABLE_GITHUB_FETCH = '1'
  try {
    starMod.resetGithubStarCacheForTests()
    const initStar = await starMod.getGithubStarStatus({ checkPersonal: false, force: false })
    assert.equal(initStar.persistedStarred, false, 'H7: fresh install starts with persistedStarred=false')
    assert.equal(initStar.persistedState, 'unset', 'H7 P1-15: initial state before any write is unset')

    const litStar = await starMod.getGithubStarStatus({ checkPersonal: false, force: false, syncLocalStar: true })
    assert.equal(litStar.persistedStarred, true, 'H7: syncLocalStar=true persists starred status to disk')
    assert.equal(litStar.persistedState, 'starred')

    // Simulate backend restart & public count fluctuation: persistedStarred MUST remain true
    starMod.resetGithubStarCacheForTests()
    starMod.writePersistedLocalStar({ starred: true, litCount: 120, lastKnownCount: 119 })
    const afterDip = await starMod.getGithubStarStatus({ checkPersonal: false, force: false })
    assert.equal(afterDip.persistedStarred, true, 'H7: persistedStarred must survive restart and public count dip')

    const clearedStar = await starMod.getGithubStarStatus({ checkPersonal: false, force: false, syncLocalStar: false })
    assert.equal(clearedStar.persistedStarred, false, 'H7: explicit syncLocalStar=false clears persistedStarred')
    assert.equal(clearedStar.persistedState, 'unstarred', 'H7 P1-15: explicit unstar records unstarred rather than unset')

    // Codex P1-15: out-of-order concurrent star (slow) vs unstar (fast) must NOT revert to starred
    delete process.env.DSH_CHIEF_DISABLE_GITHUB_FETCH
    starMod.resetGithubStarCacheForTests()
    let releaseSlowFetch
    let fetchCallIdx = 0
    globalThis.fetch = async () => {
      fetchCallIdx += 1
      if (fetchCallIdx === 1) {
        await new Promise((resolve) => { releaseSlowFetch = resolve })
      }
      return {
        ok: true,
        text: async () => '{"stargazerCount": 42}',
        json: async () => ({ stargazers_count: 42 }),
      }
    }
    const slowStarPromise = starMod.getGithubStarStatus({ checkPersonal: false, force: true, syncLocalStar: true })
    await delayMs(20)
    const fastUnstarRes = await starMod.getGithubStarStatus({ checkPersonal: false, force: true, syncLocalStar: false })
    assert.equal(fastUnstarRes.persistedStarred, false)
    assert.equal(fastUnstarRes.persistStatus, 'saved')
    releaseSlowFetch()
    const lateStarRes = await slowStarPromise
    assert.equal(lateStarRes.persistStatus, 'stale_ignored', 'H7 P1-15: stale out-of-order star response must be ignored')
    assert.equal(lateStarRes.persistedStarred, false, 'H7 P1-15: stale star must return current disk unstarred state')
    assert.equal(starMod.readPersistedLocalStar().state, 'unstarred', 'H7 P1-15: disk state remains unstarred after late star')

    // Codex P1-17: clientSeq MUST win over serverSeq on out-of-order HTTP arrival (new client unstar 102 vs delayed old star 101)
    delete process.env.DSH_CHIEF_DISABLE_GITHUB_FETCH
    starMod.resetGithubStarCacheForTests()
    let revFetchIdx = 0
    let releaseRev102
    globalThis.fetch = async () => {
      revFetchIdx += 1
      if (revFetchIdx === 1) {
        await new Promise((resolve) => { releaseRev102 = resolve })
      }
      return {
        ok: true,
        text: async () => '{"stargazerCount": 42}',
        json: async () => ({ stargazers_count: 42 }),
      }
    }
    const p102 = starMod.getGithubStarStatus({ checkPersonal: false, force: true, syncLocalStar: false, syncSeq: 102 })
    await delayMs(20)
    const r101 = await starMod.getGithubStarStatus({ checkPersonal: false, force: true, syncLocalStar: true, syncSeq: 101 })
    assert.equal(r101.persistedStarred, true)
    releaseRev102()
    const r102 = await p102
    assert.equal(r102.persistStatus, 'saved', 'H7 P1-17: newer clientSeq 102 arriving late must override earlier clientSeq 101 even with lower serverSeq')
    assert.equal(r102.persistedStarred, false)
    assert.equal(starMod.readPersistedLocalStar().state, 'unstarred')

    // Codex P1-17: client store must reject stale persistedRevision regressions (revision 2 -> revision 1)
    const clientApiMod = await import(modUrl('src/client/api/chief.js'))
    cmpStore.patch({
      sessionId: 'sess-h7-rev',
      githubStarState: { starCount: 42, starred: null, persistedStarred: false, persistedState: 'unstarred', persistedRevision: 2, persistStatus: 'saved', busy: false },
    })
    globalThis.fetch = async () => ({
      ok: true,
      headers: { get: () => 'application/json' },
      json: async () => ({
        ok: true,
        starCount: 42,
        starred: null,
        persistedStarred: true,
        persistedState: 'starred',
        persistedRevision: 1,
        persistStatus: 'unchanged',
        syncedVia: 'public',
      }),
    })
    await clientApiMod.fetchGithubStarStatus({ checkPersonal: false, force: false })
    assert.equal(cmpStore.store.githubStarState.persistedRevision, 2, 'H7 P1-17: client store must NOT downgrade persistedRevision from 2 to 1')
    assert.equal(cmpStore.store.githubStarState.persistedState, 'unstarred')

    // Late revision-0 unset MUST NOT downgrade client persistedRevision >= 1
    cmpStore.patch({
      sessionId: 'sess-h7-rev',
      githubStarState: { starCount: 42, starred: null, persistedStarred: true, persistedState: 'starred', persistedRevision: 2, persistStatus: 'saved', busy: false },
    })
    globalThis.fetch = async () => ({
      ok: true,
      headers: { get: () => 'application/json' },
      json: async () => ({
        ok: true,
        starCount: 42,
        starred: null,
        persistedStarred: null,
        persistedState: 'unset',
        persistedRevision: 0,
        persistStatus: 'unchanged',
        syncedVia: 'public',
      }),
    })
    await clientApiMod.fetchGithubStarStatus({ checkPersonal: false, force: false })
    assert.equal(cmpStore.store.githubStarState.persistedRevision, 2, 'H7 Round 6: late revision-0 unset MUST NOT downgrade persistedRevision=2')
    assert.equal(cmpStore.store.githubStarState.persistedState, 'starred')

    // Codex P1-15: disk write failure must report persisted=false & truthful null/false state instead of false success
    process.env.DSH_CHIEF_DISABLE_GITHUB_FETCH = '1'
    starMod.resetGithubStarCacheForTests()
    const blockingFile = path.join(tmpRoot, 'blocked-star-dir-as-file')
    fs.writeFileSync(blockingFile, 'not-a-directory', 'utf8')
    const savedDataDir = process.env.DSH_CHIEF_DATA_DIR
    process.env.DSH_CHIEF_DATA_DIR = blockingFile
    try {
      const failWriteRes = await starMod.getGithubStarStatus({ checkPersonal: false, force: false, syncLocalStar: true })
      assert.equal(failWriteRes.persisted, false, 'H7 P1-15: write failure sets persisted=false')
      assert.equal(failWriteRes.persistStatus, 'failed', 'H7 P1-15: write failure sets persistStatus=failed')
      assert.equal(failWriteRes.persistedStarred, false, 'H7 P1-15: write failure must NOT falsely report persistedStarred=true')
      assert.equal(failWriteRes.persistedState, 'unset')
      assert.equal(starMod.readPersistedLocalStar(), null)
    } finally {
      process.env.DSH_CHIEF_DATA_DIR = savedDataDir
    }
  } finally {
    globalThis.fetch = prevFetch
    starMod.resetGithubStarCacheForTests()
    if (prevDisableGhFetch === undefined) delete process.env.DSH_CHIEF_DISABLE_GITHUB_FETCH
    else process.env.DSH_CHIEF_DISABLE_GITHUB_FETCH = prevDisableGhFetch
  }
  const panelSrcH7 = fs.readFileSync(path.join(PKG, 'src/client/components/Panel.js'), 'utf8')
  assert.ok(
    panelSrcH7.includes("pending && pending.mode === 'unstar' && typeof refCnt === 'number' && cleanLive < refCnt"),
    'H7: Panel reconcileLitStarWithLiveCount only unstars during explicit pending unstar flow',
  )
  assert.ok(panelSrcH7.includes('restorePersistedLocalStar'), 'H7: Panel restores persisted backend star across localStorage reset/upgrades')
  assert.ok(panelSrcH7.includes('gs.persistedState, gs.persistedRevision'), 'H7: Panel effect dependency list tracks persistedState & persistedRevision')
  console.log('[H7 PASS] GitHub Star disk persistence & anti-drop reconciliation verified')

  console.log('V310_HARDENING_GATE OK (checks=H1-H7)')
} finally {
  if (prevEnv.DSH_HOME === undefined) delete process.env.DSH_HOME
  else process.env.DSH_HOME = prevEnv.DSH_HOME
  if (prevEnv.DSH_CHIEF_DATA_DIR === undefined) delete process.env.DSH_CHIEF_DATA_DIR
  else process.env.DSH_CHIEF_DATA_DIR = prevEnv.DSH_CHIEF_DATA_DIR
  if (prevEnv.DSH_CHIEF_WALLS_FILE === undefined) delete process.env.DSH_CHIEF_WALLS_FILE
  else process.env.DSH_CHIEF_WALLS_FILE = prevEnv.DSH_CHIEF_WALLS_FILE
  try { fs.rmSync(tmpRoot, { recursive: true, force: true }) } catch {}
}
