import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG = path.resolve(__dirname, '..')

test('v4.0.1: openDeliverableFile quotes Windows /select path with spaces and enables windowsVerbatimArguments', async () => {
  const { openDeliverableFile } = await import('../src/server/core/delivered-files.js')
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'chief space dir '))
  const noSpaceBase = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-nospace-'))
  try {
    fs.writeFileSync(path.join(base, 'demo.html'), '<h1>ok</h1>', 'utf8')
    fs.writeFileSync(path.join(noSpaceBase, 'demo.html'), '<h1>ok</h1>', 'utf8')
    const calls = []
    const mockSpawn = (cmd, args, opts) => {
      calls.push({ cmd, args, opts })
      return { on() {}, unref() {} }
    }
    const r1 = openDeliverableFile(base, 'demo.html', { action: 'reveal', platform: 'win32', spawnFn: mockSpawn })
    assert.equal(r1.ok, true)
    assert.equal(calls[0].cmd, 'explorer.exe')
    assert.ok(calls[0].args[0].startsWith('/select,"'))
    assert.ok(calls[0].args[0].endsWith('"'))
    assert.equal(calls[0].opts.windowsVerbatimArguments, true)

    const r2 = openDeliverableFile(noSpaceBase, 'demo.html', { action: 'reveal', platform: 'win32', spawnFn: mockSpawn })
    assert.equal(r2.ok, true)
    assert.ok(calls[1].args[0].startsWith('/select,'))
    assert.equal(calls[1].opts.windowsVerbatimArguments, true)
  } finally {
    fs.rmSync(base, { recursive: true, force: true })
    fs.rmSync(noSpaceBase, { recursive: true, force: true })
  }
})

test('v4.0.1: extractLatestTurnDigest extracts images from tool messages and nested tool_result blocks', async () => {
  const { extractLatestTurnDigest } = await import('../src/server/core/turn-digest.js')
  const imgA = { type: 'image', data: 'QUFBQUFBQUFBQUFBQUFBQQ==', mediaType: 'image/png' }
  const imgB = { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'QkJCQkJCQkJCQkJCQkJCQg==' } }
  const agent = {
    id: 's1',
    session: {
      deriveMessages: () => [
        { role: 'user', content: [{ type: 'text', text: 'check screenshots' }] },
        { role: 'assistant', content: [{ type: 'tool_use', name: 'read_image', input: { path: 'a.png' } }] },
        { role: 'tool', content: [imgA, imgA] },
        { role: 'user', content: [{ type: 'tool_result', content: [{ type: 'text', text: 'ok' }, imgB] }] },
        { role: 'assistant', content: [{ type: 'text', text: 'done reading' }] },
      ],
    },
  }
  const dig = extractLatestTurnDigest(agent, 1, { includeImages: true, maxImages: 4, maxMessages: 8, scanTail: 20 })
  assert.equal(dig.imageCount, 2, 'must deduplicate imgA and capture both tool & tool_result images')
  const capped = extractLatestTurnDigest(agent, 1, { includeImages: true, maxImages: 1, maxMessages: 8, scanTail: 20 })
  assert.equal(capped.imageCount, 1, 'must respect maxImages cap')
})

test('v4.0.1: chief_advisor schema exposes imagePaths and advisor-consult validates workspace image files', () => {
  const modelToolsSrc = fs.readFileSync(path.join(PKG, 'src/server/core/model-tools.js'), 'utf8')
  const consultSrc = fs.readFileSync(path.join(PKG, 'src/server/core/advisor-consult.js'), 'utf8')
  assert.ok(modelToolsSrc.includes('imagePaths: {'), 'advisorTool schema must declare imagePaths')
  assert.ok(modelToolsSrc.includes('imagePaths: Array.isArray(passed.imagePaths)'), 'advisorTool must forward imagePaths')
  assert.ok(consultSrc.includes('resolveSafeWorkspaceFile(wsCwd, absOrRel)'), 'advisor-consult must confine imagePaths to workspace')
  assert.ok(consultSrc.includes("'.png': 'image/png'"), 'advisor-consult must allowlist image extensions')
})

test('v4.0.1: console-state prevents fake 4-step done, multi-day elapsed blowup, and unstarted duration bars', async () => {
  const { deriveSimpleConsoleState } = await import('../src/client/simple/console-state.js')
  const now = Date.parse('2026-12-24T06:00:00Z')
  const twoDaysAgo = now - 2 * 24 * 3600 * 1000
  const board = {
    tasks: [
      { id: 'old-1', title: '旧任务', status: 'done', createdAt: twoDaysAgo, startedAt: twoDaysAgo + 1000, completedAt: twoDaysAgo + 60_000, updatedAt: twoDaysAgo + 60_000 },
      { id: 'cur-1', title: '返工任务', status: 'doing', createdAt: now - 30 * 60_000, startedAt: now - 25 * 60_000, updatedAt: now },
      { id: 'cur-2', title: '待验收', status: 'todo', createdAt: now - 92 * 60_000, startedAt: 0, updatedAt: now },
      { id: 'cur-3', title: '待交付', status: 'blocked', blockedBy: ['cur-2'], createdAt: now - 92 * 60_000, startedAt: 0, updatedAt: now },
    ],
  }
  const view = {
    sessionId: 's-rework',
    secBusy: false,
    chiefMeta: {
      sessionEnabled: true,
      deliveredFiles: [{ relPath: 'out/demo.html', name: 'demo.html', size: 1234 }],
    },
  }
  const snap = deriveSimpleConsoleState({ view, board, now })
  assert.notEqual(snap.phase, 'delivered', 'must not flip to delivered when open tasks remain')
  assert.notDeepEqual(snap.stepStates, ['done', 'done', 'done', 'done'], 'must not show 4 green checks mid-rework')
  assert.ok(snap.timing.elapsedAnchor >= now - 30 * 60_000, `elapsedAnchor must stay on current batch, got ${snap.timing.elapsedAnchor}`)
  const rowKeys = snap.timing.durationRows.map(r => r.key)
  assert.ok(rowKeys.includes('cur-1'), 'active task must appear in durationRows')
  assert.equal(rowKeys.includes('cur-2'), false, 'todo task must never show fake duration bars')
  assert.equal(rowKeys.includes('cur-3'), false, 'blocked task must never show fake duration bars')
})

test('v4.0.1: home.js distinguishes DAG queued tasks from hard blockers', () => {
  const homeSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/home.js'), 'utf8')
  assert.ok(homeSrc.includes('t.blockedBy.some(id => !doneTaskIds.has(id))'), 'home.js must exclude DAG-queued tasks from 受阻 headline')
})

test('v4.0.1: formatVoiceCaption strips Markdown noise and caps length', async () => {
  const { formatVoiceCaption } = await import('../src/client/v3/voice-stage.js')
  const raw = '## 结论汇总\n- 【进度】已完成 **[官网](<D:/a b/index.html>)** 的 **光影** 修复！\n```js\nconsole.log(1)\n```\n> ' + 'A'.repeat(300)
  const out = formatVoiceCaption(raw, 120)
  assert.equal(out.includes('##'), false)
  assert.equal(out.includes('**'), false)
  assert.equal(out.includes('```'), false)
  assert.equal(out.includes('console.log'), false)
  assert.equal(out.includes('官网'), true)
  assert.equal(out.includes('<D:/a b/index.html>'), false)
  assert.ok(out.length <= 121)
})

test('v4.0.1: client hygiene checks (dropdown anchor, okMsg auto-dismiss, Alt+V dedupe, Escape exit, CSS token, mode switching feedback)', () => {
  const deliverablesSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/deliverables.js'), 'utf8')
  const panelSrc = fs.readFileSync(path.join(PKG, 'src/client/components/Panel.js'), 'utf8')
  const stageCssSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/styles/stage.js'), 'utf8')
  const collabSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/collab-controls.js'), 'utf8')

  assert.ok(deliverablesSrc.includes("closest('.c4-root')"), 'deliver menu must position relative to .c4-root containing block')
  assert.ok(deliverablesSrc.includes('setTimeout(() => setOkMsg'), 'okMsg banner must auto-dismiss')
  assert.ok(panelSrc.includes('__dnbShortcutHandled'), 'Panel shortcut listener must dedupe across dual mounts')
  assert.ok(panelSrc.includes("key === 'Escape' && store.voiceModeActive"), 'Escape must exit voice mode')
  assert.equal(stageCssSrc.includes('--c4-ink'), false, 'undefined --c4-ink CSS token must be removed')
  assert.ok(collabSrc.includes("bi('切换中…', 'Switching…')"), 'Collab switch must show switching feedback while busy')
})
