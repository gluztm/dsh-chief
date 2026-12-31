import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { setRuntimeUiLang } from '../src/client/i18n.js'
import { formatSimpleChatText, prepareSimpleTurnReplies, isInternalChannelChatItem } from '../src/client/tabs/chief.js'
import { sanitizeConciseBriefText } from '../src/server/core/chief-view.js'
import { normalizeTaskLedgerEntry } from '../src/server/core/state-schema.js'
import { handleElevationDecision } from '../src/server/core/chief-approvals.js'
import { mutateChiefState, ensureWorkspace, loadChiefState, getLinkedCluster, updateChiefConfig, isChiefSessionEnabled, resolveWorkspaceConfig } from '../src/server/core/chief-state.js'
import { handleChiefAsk, handleChiefConfig } from '../src/server/core/api-handlers-chief.js'
import { resultLibrary } from '../src/server/core/result-library.js'

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
setRuntimeUiLang('zh')

test('sanitizeConciseBriefText preserves L0-L3 mode tags while sanitizing code line refs', () => {
  const out = sanitizeConciseBriefText('当前处于「L0 · 顾问模式」，见 server.js L12-L40、L1-L3 与 L88')
  assert.ok(out.includes('L0 · 顾问模式'), `must preserve L0..L3 mode tag, got: ${out}`)
  assert.ok(!out.includes('L12-L40') && !out.includes('L88') && !out.includes('L1-L3'))
  assert.ok(out.includes('相关位置'))
})

test('formatSimpleChatText humanizes elevation and blocked-relay receipts without internal jargon', () => {
  const approvedHuman = formatSimpleChatText('- 【🔐 已批准提权】当前会话权限已升级为「L2 · 参谋模式」。')
  assert.ok(!/L[0-3]|相关位置|relay/i.test(approvedHuman))
  assert.match(approvedHuman, /已确认执行权限/)

  const appliedHuman = formatSimpleChatText('- 【🔐 已申请提权】当前为「相关位置 · 顾问模式」，已向您发起提权至「相关位置 · 参谋模式」的申请弹窗。')
  assert.ok(!/L[0-3]|相关位置|顾问模式|参谋模式|relay/i.test(appliedHuman))

  const mixedHuman = formatSimpleChatText(
    '收到，准备开工。\n- 【派单未发出 · 拦截回执】发往 @lead 的工作流递话已被拦截（当前处于「相关位置 · 顾问模式」(relay)）。\n- 【🔐 已申请提权】当前为「相关位置 · 顾问模式」。',
  )
  assert.ok(mixedHuman.includes('收到，准备开工'))
  assert.ok(!/派单未发出|相关位置|顾问模式|relay/i.test(mixedHuman))
})

test('submitChiefBar auto-upgrades Simple Mode to strategist and approvals light up secBusy', () => {
  const chiefApiSrc = fs.readFileSync(path.join(PKG, 'src/client/api/chief.js'), 'utf8')
  assert.match(chiefApiSrc, /permissionMode:\s*'strategist'/)
  const approvalsTeamSrc = fs.readFileSync(path.join(PKG, 'src/client/api/chief/approvals-team.js'), 'utf8')
  assert.match(approvalsTeamSrc, /secBusy:\s*true,\s*secBusyStartedAt:\s*startedAt/)
})

test('handleElevationDecision fast-path dispatches preparedRelays directly with zero redundant LLM calls', async () => {
  const normLedger = normalizeTaskLedgerEntry({
    id: 'rtask-fast-1',
    kind: 'elevation_resume',
    status: 'awaiting_elevation',
    originalText: '做个鹈鹕骑车 html',
    resumeSpec: {
      originalText: '做个鹈鹕骑车 html',
      preparedRelays: [{ target: 'lead', subject: '鹈鹕', text: '创建 pelican_bike.html', mode: 'steer' }],
    },
  })
  assert.equal(normLedger.resumeSpec.preparedRelays.length, 1)

  const prevDshHome = process.env.DSH_HOME
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-elev-fast-'))
  process.env.DSH_HOME = tmpHome
  fs.mkdirSync(path.join(tmpHome, 'chief'), { recursive: true })
  try {
    const fastSid = 'sess-elev-fast-' + Date.now()
    let llmCalls = 0
    const deliveredPayloads = []
    updateChiefConfig({ sessionId: fastSid, permissionMode: 'advisor', _fromUiPanel: true, byUser: true })
    mutateChiefState(st => {
      const ws = ensureWorkspace(st, fastSid)
      ws.pendingElevation = {
        id: 'elv-fast-1',
        status: 'pending',
        fromMode: 'advisor',
        targetMode: 'strategist',
        reason: '需要派发主对话',
        taskId: 'rtask-fast-1',
        resumeTaskId: 'rtask-fast-1',
        createdAt: Date.now(),
      }
      ws.taskLedger = [normLedger]
    })
    const fastRes = await handleElevationDecision({
      resolveRootSessionId: s => s,
      refreshSubagentTree: async () => [{ name: 'lead', id: fastSid, status: 'idle' }],
      appendBoardLog: () => {},
      sessionName: () => 'test-pelican',
      getSubagentRoster: () => [],
      getSessionCwd: () => tmpHome,
      resolveWorkspaceIdForSession: () => 'ws-fast-test',
      boardForSession: () => ({ tasks: [], bounds: {} }),
      boardFileFor: () => '',
      runtime: {
        get: k => k === 'agents'
          ? { get: () => ({ id: fastSid, followup: async msg => { deliveredPayloads.push(msg); return { ok: true } }, steer: async msg => { deliveredPayloads.push(msg); return { ok: true } } }) }
          : null,
      },
      callLlm: async () => { llmCalls++; return { ok: true, text: '{}' } },
    }, { sessionId: fastSid, elevationId: 'elv-fast-1', decision: 'approve', targetMode: 'strategist' })

    assert.equal(llmCalls, 0, 'elevation fast-path must NOT invoke redundant LLM call')
    assert.equal(fastRes.ok, true)
    assert.equal(fastRes.resumed, true)
    assert.ok(deliveredPayloads.length >= 1, 'prepared relay must be delivered directly to lead')
    assert.equal(loadChiefState().workspaces[fastSid].taskLedger[0].status, 'completed')
  } finally {
    if (prevDshHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prevDshHome
    fs.rmSync(tmpHome, { recursive: true, force: true })
  }
})

test('decideApproval and decideElevation dismiss modals optimistically before awaiting network', () => {
  const src = fs.readFileSync(path.join(PKG, 'src/client/api/chief/approvals-team.js'), 'utf8')
  const aprIdx = src.indexOf('export async function decideApproval')
  const aprAwait = src.indexOf('await runRequest()', aprIdx)
  const aprDismiss = src.indexOf('dismissedApprovalIds: { ...prevDismissed, [approvalId]: true }', aprIdx)
  assert.ok(aprDismiss > aprIdx && aprDismiss < aprAwait, 'decideApproval must dismiss modal before awaiting request')
  assert.ok(src.slice(aprIdx, aprAwait).includes("openApprovalModalId: ''"))

  const elvIdx = src.indexOf('export async function decideElevation')
  const elvAwait = src.indexOf("await call('chief/elevation'", elvIdx)
  const elvDismiss = src.indexOf('dismissedElevationIds: { ...prevDismissedElev, [elevationId]: true }', elvIdx)
  assert.ok(elvDismiss > elvIdx && elvDismiss < elvAwait, 'decideElevation must dismiss modal before awaiting request')
})

test('parseWinAppPathsRegistryOutput & live listAvailableOpenWithApps detect VS Code and Firefox', async () => {
  const { parseWinAppPathsRegistryOutput, listAvailableOpenWithApps } = await import('../src/server/core/delivered-files.js')
  const sample = [
    '',
    'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\code.exe',
    '    (Default)    REG_SZ    "D:\\Applications\\Microsoft VS Code\\Code.exe"',
    '',
    'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\firefox.exe',
    '    (Default)    REG_SZ    D:\\Applications\\Mozilla Firefox\\firefox.exe',
    '',
  ].join('\r\n')
  const map = parseWinAppPathsRegistryOutput(sample)
  assert.equal(map.get('code.exe'), 'D:\\Applications\\Microsoft VS Code\\Code.exe')
  assert.equal(map.get('firefox.exe'), 'D:\\Applications\\Mozilla Firefox\\firefox.exe')
  if (process.platform === 'win32') {
    const ids = listAvailableOpenWithApps('.html').map(a => a.id)
    for (const expected of ['default', 'edge', 'chrome', 'firefox', 'vscode', 'notepad']) {
      assert.ok(ids.includes(expected), `expected .html open-with list to include ${expected}, got: ${ids.join(', ')}`)
    }
  }
})

test('create_simple_session skips internal profile dirs, falls back workspaceId -> cwd, and enables strategist mode', async () => {
  const prevDshHome = process.env.DSH_HOME
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-auto-sess-'))
  process.env.DSH_HOME = tmpHome
  fs.mkdirSync(path.join(tmpHome, 'chief'), { recursive: true })
  try {
    const createCalls = []
    const activated = []
    let lastStatus = 0
    let lastJson = null
    const ctx = {
      requirePost: () => true,
      readBody: async () => ({ session: '', quickAction: 'create_simple_session' }),
      sendJson: (_res, status, payload) => { lastStatus = status; lastJson = payload },
      markSessionActivated: sid => activated.push(sid),
      runtime: {
        get: (key) => {
          if (key === 'workspaceRegistry') {
            return {
              list: () => [
                { id: 'ws-internal', path: 'C:\\Users\\demo\\.dsh\\profiles\\default', active: true },
                { id: 'ws-user', path: 'D:\\Projects\\DemoApp', active: false },
              ],
            }
          }
          if (key === 'sessionController') {
            return {
              create: async (opts) => {
                createCalls.push(opts)
                if (opts && opts.workspaceId) throw new Error('workspaceId rejected')
                return { sessionId: 'sess-auto-created-01' }
              },
            }
          }
          return null
        },
      },
    }
    await handleChiefAsk(ctx, { method: 'POST', url: '/api/chief/ask' }, {})
    assert.equal(lastStatus, 200)
    assert.equal(lastJson.ok, true)
    assert.equal(lastJson.sessionId, 'sess-auto-created-01')
    assert.equal(lastJson.cwd, 'D:\\Projects\\DemoApp')
    assert.deepEqual(createCalls, [
      { workspaceId: 'ws-user' },
      { cwd: 'D:\\Projects\\DemoApp' },
    ])
    assert.deepEqual(activated, ['sess-auto-created-01'])
    const st = loadChiefState()
    assert.equal(isChiefSessionEnabled(st, 'sess-auto-created-01'), true)
    assert.equal(resolveWorkspaceConfig(st, 'sess-auto-created-01').permissionMode, 'strategist')

    // Missing sessionController returns 503 with friendly message
    let errStatus = 0
    let errJson = null
    await handleChiefAsk({
      ...ctx,
      sendJson: (_res, status, payload) => { errStatus = status; errJson = payload },
      runtime: { get: () => null },
    }, { method: 'POST', url: '/api/chief/ask' }, {})
    assert.equal(errStatus, 503)
    assert.equal(errJson.ok, false)
    assert.equal(errJson.code, 'NO_SESSION_CONTROLLER')
    assert.match(errJson.error, /新会话/)
  } finally {
    if (prevDshHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prevDshHome
    fs.rmSync(tmpHome, { recursive: true, force: true })
  }
})

test('chief-composer unlocks empty-session Simple Mode input and shows auto-create placeholder', () => {
  const src = fs.readFileSync(path.join(PKG, 'src/client/tabs/chief-composer.js'), 'utf8')
  assert.doesNotMatch(src, /minimal\s*&&\s*\(!view\.sessionId\s*\|\|\s*view\.chiefMeta\?\.sessionEnabled === false\)/)
  assert.match(src, /minimal\s*&&\s*Boolean\(view\.sessionId\s*&&\s*view\.chiefMeta\?\.sessionEnabled === false\)/)
  assert.match(src, /回车会自动新建对话并开工/)
})

test('submitChiefBar auto-creates session via apiBridge.adoptSession, refreshes reqEpoch, and stays on main page', () => {
  const transportSrc = fs.readFileSync(path.join(PKG, 'src/client/api/transport.js'), 'utf8')
  assert.match(transportSrc, /adoptSession:\s*null/)
  const apiSrc = fs.readFileSync(path.join(PKG, 'src/client/api.js'), 'utf8')
  assert.match(apiSrc, /apiBridge\.adoptSession\s*=\s*adoptSession/)
  const chiefSrc = fs.readFileSync(path.join(PKG, 'src/client/api/chief.js'), 'utf8')
  assert.match(chiefSrc, /quickAction:\s*'create_simple_session'/)
  assert.match(chiefSrc, /apiBridge\.adoptSession\('simple-page',\s*newSid\)/)
  assert.match(chiefSrc, /reqEpoch\s*=\s*Number\(store\.sessionEpoch\s*\|\|\s*0\)/)
  assert.match(chiefSrc, /openChiefInMainPage\(\)/)
  assert.doesNotMatch(chiefSrc, /openChiefInRightbar/)
  assert.match(chiefSrc, /secInput:\s*rawInput/)
})

test('resultLibrary supports rename and delete with optimistic locking and api-handlers allowlist', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-shelf-ux-'))
  try {
    const spec = {
      title: '预算分配初稿',
      columns: ['项目', '金额'],
      rows: [['交通', 500], ['餐饮', 300]],
      views: ['table'],
      format: 'html',
    }
    const created = resultLibrary('sid-shelf', { action: 'save' }, spec, dir)
    const id = created.book.id
    assert.throws(
      () => resultLibrary('sid-shelf', { action: 'rename', id, revision: 99, title: '坏版本' }, null, dir),
      /更新/,
    )
    const renamed = resultLibrary('sid-shelf', { action: 'rename', id, revision: created.book.revision, title: '预算终稿   V2' }, null, dir)
    assert.equal(renamed.book.title, '预算终稿 V2')
    assert.equal(renamed.books[0].title, '预算终稿 V2')
    assert.equal(resultLibrary('sid-shelf', { action: 'list' }, null, dir).books[0].title, '预算终稿 V2')
    assert.throws(
      () => resultLibrary('sid-shelf', { action: 'delete', id, revision: created.book.revision }, null, dir),
      /更新/,
    )
    const deleted = resultLibrary('sid-shelf', { action: 'delete', id, revision: renamed.book.revision }, null, dir)
    assert.equal(deleted.deletedId, id)
    assert.equal(deleted.books.length, 0)
    assert.equal(resultLibrary('sid-shelf', { action: 'list' }, null, dir).books.length, 0)

    const apiSrc = fs.readFileSync(path.join(PKG, 'src/server/core/api-handlers-chief.js'), 'utf8')
    assert.match(apiSrc, /\['open','list','snapshot','restore','rename','delete','curate_file','uncurate_file'\]/)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('ResultShelf provides right-click context menu, inline rename, and respects style hygiene rules', () => {
  const src = fs.readFileSync(path.join(PKG, 'src/client/simple/result-library.js'), 'utf8')
  assert.match(src, /onContextMenu:/)
  assert.match(src, /role:\s*'menu'/)
  for (const label of ['打开作品', '继续修改', '导出成品', '重命名', '复制标题', '删除作品', '再次点击确认删除']) {
    assert.ok(src.includes(label), `expected shelf context menu to include ${label}`)
  }
  assert.doesNotMatch(src, /gradient\(/i)
  assert.doesNotMatch(src, /box-shadow\s*:(?!\s*none\b)/i)
  assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b/)
  assert.doesNotMatch(src, /\brgba?\s*\(/i)
})

test('cards.js replaces flat square hover block with rounded theme-aware card hover and context menu styles', () => {
  const css = fs.readFileSync(path.join(PKG, 'src/client/simple/styles/cards.js'), 'utf8')
  assert.doesNotMatch(css, /\.c4-root \.c4-shelf \.c4-entry\s*\{[\s\S]*?border-radius:\s*0;/)
  assert.match(css, /\.c4-root \.c4-shelf \.c4-entry-row\s*\{[\s\S]*?border-radius:\s*var\(--c4-radius-card\)/)
  assert.match(css, /\.c4-root \.c4-shelf \.c4-entry-row:hover\s*\{[\s\S]*?background:\s*var\(--c4-surface-hover\);[\s\S]*?border-color:\s*var\(--c4-accent-edge\);/)
  assert.match(css, /\.c4-root \.c4-shelf-ctx\s*\{/)
  assert.doesNotMatch(css, /box-shadow\s*:(?!\s*none\b)/i)
  assert.doesNotMatch(css, /gradient\(/i)
})

test('preview theme button, theme-pickers.js, and openThemeStudio are completely removed', () => {
  assert.equal(fs.existsSync(path.join(PKG, 'src/client/v3/theme-pickers.js')), false)
  for (const rel of ['src/client/v3/shell.js', 'src/client/tabs/settings.js', 'src/client/store.js', 'src/client/v3/shell/chrome-and-modals.js']) {
    const src = fs.readFileSync(path.join(PKG, rel), 'utf8')
    assert.doesNotMatch(src, /预览主题|openThemeStudio|themeStudioTab|themeOpen/, `dead preview-theme code must be removed from ${rel}`)
  }
})

test('handleChiefConfig directSwitchMainModel switches lead model cleanly and rejects missing session', async () => {
  const prevDshHome = process.env.DSH_HOME
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-switch-lead-'))
  process.env.DSH_HOME = tmpHome
  fs.mkdirSync(path.join(tmpHome, 'chief'), { recursive: true })
  try {
    const calls = []
    let status = 0
    let payload = null
    const baseCtx = {
      requirePost: () => true,
      readBody: async () => ({ session: 'sess-lead-1', directSwitchMainModel: { modelRef: 'anthropic/claude-opus-4' } }),
      resolveRootSessionId: s => s,
      sendJson: (_r, st, data) => { status = st; payload = data },
      makeChiefDeps: () => ({
        controlMainAgent: async args => {
          calls.push(args)
          return { ok: true, selected: { provider: 'anthropic', model: 'claude-opus-4' } }
        },
        refreshSubagentTree: async () => [],
        getSubagentRoster: () => [],
        sessionName: () => 'test-lead',
        getSessionCwd: () => tmpHome,
        resolveWorkspaceIdForSession: () => 'ws-lead',
        resolveRootSessionId: s => s,
        boardForSession: () => ({ tasks: [], bounds: {} }),
        boardFileFor: () => '',
        runtime: { get: () => null },
      }),
      boardForSession: () => ({ tasks: [], bounds: {} }),
      boardFileFor: () => '',
      runAction: () => ({}),
      runtime: { get: () => null },
      deps: { hostState: {} },
    }
    await handleChiefConfig(baseCtx, { method: 'POST', url: '/api/chief/config' }, {})
    assert.equal(status, 200, `expected 200, got ${status}: ${JSON.stringify(payload?.error)}`)
    assert.equal(calls.length, 1)
    assert.equal(calls[0].op, 'switch_model')
    assert.equal(calls[0].target, 'lead')
    assert.equal(calls[0].modelRef, 'anthropic/claude-opus-4')
    assert.equal(payload.switchModelRes?.ok, true)

    // Missing session returns friendly error without throwing
    let noSidPayload = null
    await handleChiefConfig({
      ...baseCtx,
      readBody: async () => ({ session: '', directSwitchMainModel: { modelRef: 'openai/gpt-5' } }),
      sendJson: (_r, _st, data) => { noSidPayload = data },
    }, { method: 'POST', url: '/api/chief/config' }, {})
    assert.equal(noSidPayload.switchModelRes?.ok, false)
    assert.match(noSidPayload.switchModelRes?.error || '', /新建/)
  } finally {
    if (prevDshHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prevDshHome
    fs.rmSync(tmpHome, { recursive: true, force: true })
  }
})

test('composer-minimal renders single trigger button with theme-aware lead/chief/advisor list', () => {
  const src = fs.readFileSync(path.join(PKG, 'src/client/simple/composer-minimal.js'), 'utf8')
  assert.match(src, /c4-model-trigger/)
  assert.match(src, /c4-model-sheet/)
  assert.match(src, /directSwitchMainModel/)
  assert.match(src, /directSetAgentEffort/)
  for (const label of ['主对话', '路由模型', '顾问模型']) {
    assert.ok(src.includes(label), `model list must include ${label}`)
  }
  assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b/)
  assert.doesNotMatch(src, /\brgba?\s*\(/i)
  assert.doesNotMatch(src, /box-shadow\s*:(?!\s*none\b)/i)
})

test('openDeliverableFile disables windowsHide and strips Electron/Node/VSCode env vars', async () => {
  const { buildCleanDesktopLaunchEnv, openDeliverableFile } = await import('../src/server/core/delivered-files.js')
  const cleaned = buildCleanDesktopLaunchEnv({
    PATH: 'C:\\Windows\\System32',
    SystemRoot: 'C:\\Windows',
    ELECTRON_RUN_AS_NODE: '1',
    electron_run_as_node: '1',
    ELECTRON_NO_ASAR: '1',
    NODE_OPTIONS: '--max-old-space-size=4096',
    VSCODE_IPC_HOOK: '\\\\.\\pipe\\test',
    vscode_pid: '1234',
  })
  assert.equal(cleaned.PATH, 'C:\\Windows\\System32')
  assert.equal(cleaned.SystemRoot, 'C:\\Windows')
  for (const bad of ['ELECTRON_RUN_AS_NODE', 'electron_run_as_node', 'ELECTRON_NO_ASAR', 'NODE_OPTIONS', 'VSCODE_IPC_HOOK', 'vscode_pid']) {
    assert.equal(Object.prototype.hasOwnProperty.call(cleaned, bad), false, `${bad} must be stripped`)
  }

  const prevRunAsNode = process.env.ELECTRON_RUN_AS_NODE
  const prevNodeOpts = process.env.NODE_OPTIONS
  const prevVsHook = process.env.VSCODE_IPC_HOOK
  process.env.ELECTRON_RUN_AS_NODE = '1'
  process.env.NODE_OPTIONS = '--max-old-space-size=4096'
  process.env.VSCODE_IPC_HOOK = 'test-hook'
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-openwith-'))
  try {
    fs.writeFileSync(path.join(tmpDir, 'demo.html'), '<h1>ok</h1>', 'utf8')
    const captured = []
    const mockApps = [
      { id: 'vscode', label: 'Visual Studio Code', group: 'editor', execPath: 'D:\\Applications\\Microsoft VS Code\\Code.exe' },
      { id: 'notepad', label: '记事本', group: 'editor', execPath: 'C:\\Windows\\System32\\notepad.exe' },
    ]
    for (const appId of ['vscode', 'notepad']) {
      const res = openDeliverableFile(tmpDir, 'demo.html', {
        action: 'open',
        appId,
        platform: 'win32',
        discoveredApps: mockApps,
        spawnFn: (cmd, args, opts) => {
          captured.push({ appId, cmd, args, opts })
          return { on() {}, unref() {} }
        },
      })
      assert.equal(res.ok, true)
    }
    assert.equal(captured.length, 2)
    for (const entry of captured) {
      assert.equal(entry.opts.windowsHide, false, `${entry.appId} must launch with windowsHide: false`)
      assert.equal(entry.opts.env.ELECTRON_RUN_AS_NODE, undefined)
      assert.equal(entry.opts.env.NODE_OPTIONS, undefined)
      assert.equal(entry.opts.env.VSCODE_IPC_HOOK, undefined)
      const pathKey = Object.keys(entry.opts.env).find(k => k.toUpperCase() === 'PATH')
      assert.ok(pathKey, 'PATH/Path must be preserved')
      assert.equal(entry.opts.env[pathKey], process.env.PATH)
    }
  } finally {
    if (prevRunAsNode === undefined) delete process.env.ELECTRON_RUN_AS_NODE
    else process.env.ELECTRON_RUN_AS_NODE = prevRunAsNode
    if (prevNodeOpts === undefined) delete process.env.NODE_OPTIONS
    else process.env.NODE_OPTIONS = prevNodeOpts
    if (prevVsHook === undefined) delete process.env.VSCODE_IPC_HOOK
    else process.env.VSCODE_IPC_HOOK = prevVsHook
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('same-turn networkOps link runs before relays so peer delivery succeeds immediately', async () => {
  const { applyChiefAskPostActions } = await import('../src/server/core/command-post-actions.js')
  const prevDshHome = process.env.DSH_HOME
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-topo-link-'))
  process.env.DSH_HOME = tmpHome
  fs.mkdirSync(path.join(tmpHome, 'chief'), { recursive: true })
  try {
    const rootId = 'session-root-a'
    const peerId = 'session-peer-b'
    const sent = []
    let peerLinkedWhenSent = false
    const makeAgent = (id, name) => ({
      id,
      name,
      status: 'idle',
      followup(msg) {
        const st = loadChiefState()
        const cluster = getLinkedCluster(st, rootId)
        peerLinkedWhenSent = Array.isArray(cluster) && cluster.includes(peerId)
        sent.push({ id, msg })
        return { ok: true }
      },
      steer(msg) {
        sent.push({ id, msg })
        return { ok: true }
      },
    })
    const agentsMap = new Map([
      [rootId, makeAgent(rootId, '主窗口 A')],
      [peerId, makeAgent(peerId, '子窗 B')],
    ])
    const deps = {
      resolveRootSessionId: s => s,
      getSessionCwd: () => tmpHome,
      boardForSession: () => ({ tasks: [], bounds: { allowed: [], forbidden: [], notes: [] }, cursor: {}, notes: [], memory: [], plan: [] }),
      boardFileFor: () => '',
      loadBoard: () => ({ tasks: [], bounds: { allowed: [], forbidden: [], notes: [] }, cursor: {}, notes: [], memory: [], plan: [] }),
      refreshSubagentTree: async (_rt, sid) => [{ name: 'lead', id: sid, status: 'idle', verifiedInstance: true }],
      getSubagentRoster: () => [],
      sessionName: (_rt, a) => (a && a.name) || String(a || ''),
      appendBoardLog: () => {},
      runtime: {
        get: (name) => {
          if (name === 'agents') {
            return {
              get: id => agentsMap.get(id) || null,
              list: () => [...agentsMap.values()],
            }
          }
          return null
        },
      },
      hostState: {},
    }
    const res = await applyChiefAskPostActions({
      deps,
      sessionId: rootId,
      text: '联动子窗 B 并同步任务',
      forcedTarget: '',
      _fromLeadRequest: false,
      _wallBlockerEscalation: false,
      isVoiceChat: false,
      rootId,
      isBlankContext: false,
      liveDigest: null,
      numberedFacts: [],
      safetyGuardEnabled: true,
      isResumeTurn: false,
      savedImagePaths: [],
      imageBlocks: [],
      input: '联动子窗 B 并同步任务',
      directory: {
        rootId,
        targets: [],
        cluster: [rootId],
        otherSessions: [{ id: peerId, name: '子窗 B' }],
      },
      board: { tasks: [], bounds: { allowed: [], forbidden: [], notes: [] } },
      effCfg: {
        permissionMode: 'chief',
        thinkingEffort: 'auto',
        tacticalModes: { multiSessionCollab: true, autoExternalHarness: false },
        externalMemory: { enabled: false },
      },
      policyPlugins: [],
      hasChiefRiskAck: true,
      permissionMode: 'chief',
      permRank: 3,
      isConciseBrief: false,
      view: {},
      persistTurnChatAndResume: () => {},
      extProjectKey: '',
      cwdForPromptWalls: tmpHome,
      extMem: null,
      llmRes: { text: '', thinkingEffort: '', thinkingEffortMode: 'auto' },
      parsed: {
        reply: '已连接子窗 B 并派发子任务。',
        networkOps: [{ op: 'link', targetSessionId: peerId }],
        relays: [{ target: peerId, mode: 'followup', subject: '联调', text: '同步处理子任务' }],
      },
      loopBadges: [],
      loopToolRecords: [],
      queuedApprovals: [],
      queuedElevations: [],
      compactToolRec: null,
      forcedCompactOut: null,
      workflowBlockedNeedsElevation: false,
      chiefSystemBlockedNeedsElevation: false,
    })
    assert.equal(res.executedNetworkOps.length, 1, `expected 1 executed networkOp, got ${JSON.stringify(res.executedNetworkOps)}`)
    assert.equal(res.relayResults.length, 1)
    assert.equal(res.relayResults[0].ok, true, `expected relay ok, got ${JSON.stringify(res.relayResults[0])}`)
    assert.equal(sent.length, 1, 'peer agent must receive the same-turn relay')
    assert.equal(sent[0].id, peerId)
    assert.equal(peerLinkedWhenSent, true, 'peer link must be persisted before relay delivery runs')
  } finally {
    if (prevDshHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prevDshHome
    fs.rmSync(tmpHome, { recursive: true, force: true })
  }
})

test('autoExternalHarness backend hard gate blocks autonomous unenrolled calls while preserving explicit mentions and allowAutoEnroll contract', async () => {
  const { applyChiefAskPostActions } = await import('../src/server/core/command-post-actions.js')
  const { deliverCrossMessage } = await import('../src/server/core/chief-network.js')
  const prevDshHome = process.env.DSH_HOME
  const prevCodexBin = process.env.DSH_CHIEF_CODEX_BIN
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-ext-gate-'))
  process.env.DSH_HOME = tmpHome
  process.env.DSH_CHIEF_CODEX_BIN = process.execPath
  fs.mkdirSync(path.join(tmpHome, 'chief'), { recursive: true })
  try {
    const rootId = 'session-ext-gate'
    const baseDeps = {
      resolveRootSessionId: s => s,
      getSessionCwd: () => tmpHome,
      boardForSession: () => ({ tasks: [], bounds: { allowed: [], forbidden: [], notes: [] }, cursor: {}, notes: [], memory: [], plan: [] }),
      boardFileFor: () => '',
      loadBoard: () => ({ tasks: [], bounds: { allowed: [], forbidden: [], notes: [] }, cursor: {}, notes: [], memory: [], plan: [] }),
      refreshSubagentTree: async (_rt, sid) => [{ name: 'lead', id: sid, status: 'idle', verifiedInstance: true }],
      getSubagentRoster: () => [],
      sessionName: (_rt, s) => String(s || ''),
      appendBoardLog: () => {},
      runtime: {
        get: (name) => {
          if (name === 'subprocess') return { spawn: () => { throw new Error('should_not_spawn') } }
          if (name === 'agents') return { get: () => null, list: () => [] }
          return null
        },
      },
      hostState: {},
    }
    const basePostArgs = {
      deps: baseDeps,
      sessionId: rootId,
      forcedTarget: '',
      _fromLeadRequest: false,
      _wallBlockerEscalation: false,
      isVoiceChat: false,
      rootId,
      isBlankContext: false,
      liveDigest: null,
      numberedFacts: [],
      safetyGuardEnabled: true,
      isResumeTurn: false,
      savedImagePaths: [],
      imageBlocks: [],
      directory: { rootId, targets: [], cluster: [rootId], otherSessions: [] },
      board: { tasks: [], bounds: { allowed: [], forbidden: [], notes: [] } },
      policyPlugins: [],
      hasChiefRiskAck: true,
      isConciseBrief: false,
      view: {},
      persistTurnChatAndResume: () => {},
      extProjectKey: '',
      cwdForPromptWalls: tmpHome,
      extMem: null,
      llmRes: { text: '', thinkingEffort: '', thinkingEffortMode: 'auto' },
      loopBadges: [],
      loopToolRecords: [],
      queuedElevations: [],
      compactToolRec: null,
      forcedCompactOut: null,
      workflowBlockedNeedsElevation: false,
      chiefSystemBlockedNeedsElevation: false,
    }

    // Case 1: autoExternalHarness=false, unenrolled, user did not name @codex -> hard-blocked
    const q1 = []
    const r1 = await applyChiefAskPostActions({
      ...basePostArgs,
      text: '帮我生成周报',
      input: '帮我生成周报',
      effCfg: {
        permissionMode: 'chief',
        thinkingEffort: 'auto',
        tacticalModes: { autoExternalHarness: false },
        externalMemory: { enabled: false },
      },
      permissionMode: 'chief',
      permRank: 3,
      parsed: {
        reply: '准备外调 codex。',
        relays: [{ target: '@codex', mode: 'followup', subject: '周报', text: '生成周报' }],
      },
      queuedApprovals: q1,
    })
    assert.equal(r1.relayResults.length, 1)
    assert.equal(r1.relayResults[0].ok, false)
    assert.equal(r1.relayResults[0].blockedBySetting, true)
    assert.equal(q1.length, 0)

    // Case 2: autoExternalHarness=false, user explicitly names @codex -> allowed into L2 approval queue
    const q2 = []
    const r2 = await applyChiefAskPostActions({
      ...basePostArgs,
      text: '让 @codex 帮我检查日志',
      input: '让 @codex 帮我检查日志',
      effCfg: {
        permissionMode: 'strategist',
        thinkingEffort: 'auto',
        tacticalModes: { autoExternalHarness: false },
        externalMemory: { enabled: false },
      },
      permissionMode: 'strategist',
      permRank: 2,
      parsed: {
        reply: '准备请 Codex 检查日志。',
        relays: [{ target: '@codex', mode: 'followup', subject: '日志检查', text: '检查日志' }],
      },
      queuedApprovals: q2,
    })
    assert.equal(r2.relayResults.length, 1)
    assert.equal(r2.relayResults[0].blockedBySetting, undefined)
    assert.equal(r2.relayResults[0].pendingApproval, true)
    assert.equal(q2.length, 1)
    const wsAfter = ensureWorkspace(loadChiefState(), rootId)
    const persistedApr = Array.isArray(wsAfter.pendingApprovals) ? wsAfter.pendingApprovals.find(a => a && a.id === q2[0].id) : null
    assert.equal(persistedApr?.payload?.allowAutoEnroll, true)

    // Case 3: deliverCrossMessage with allowAutoEnroll: false refuses unenrolled harness
    const d3 = await deliverCrossMessage(baseDeps, {
      fromSession: rootId,
      target: '@codex',
      text: 'check',
      allowAutoEnroll: false,
    })
    assert.equal(d3.ok, false)
    assert.match(String(d3.error || ''), /尚未编入/)
  } finally {
    if (prevDshHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prevDshHome
    if (prevCodexBin === undefined) delete process.env.DSH_CHIEF_CODEX_BIN
    else process.env.DSH_CHIEF_CODEX_BIN = prevCodexBin
    fs.rmSync(tmpHome, { recursive: true, force: true })
  }
})

test('getChiefView includes liveToolActivity and home.js fast-poll covers running subagents and peer sessions', async () => {
  const { getChiefView } = await import('../src/server/core/chief-view.js')
  const prevDshHome = process.env.DSH_HOME
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-live-act-'))
  process.env.DSH_HOME = tmpHome
  fs.mkdirSync(path.join(tmpHome, 'chief'), { recursive: true })
  try {
    const sid = 'session-live-1'
    const liveMap = new Map([
      [sid, {
        running: true,
        toolCalls: 3,
        editedFiles: ['a.js', 'b.js'],
        leadDispatchAt: 1700000000000,
        lastTool: 'write_file',
        lastTarget: 'b.js',
        lastCommand: '',
        lastResultOk: true,
        turnStartedAt: 1700000000000,
        updatedAt: 1700000001000,
        endedAt: 0,
        phases: [{
          key: 'dispatch',
          startedAt: 1700000000000,
          updatedAt: 1700000001000,
          endedAt: 0,
          segStart: 1700000000000,
          ms: 1000,
          count: 1,
          lastTarget: 'b.js',
        }],
      }],
    ])
    const deps = {
      resolveRootSessionId: s => s,
      getSessionCwd: () => tmpHome,
      boardForSession: () => ({ tasks: [], bounds: { allowed: [], forbidden: [], notes: [] }, cursor: {}, notes: [], memory: [], plan: [] }),
      boardFileFor: () => '',
      refreshSubagentTree: async () => [{ name: 'lead', id: sid, status: 'running', verifiedInstance: true }],
      getSubagentRoster: () => [],
      sessionName: () => 'live-session',
      runtime: { get: () => null },
      hostState: { liveToolActivity: liveMap },
    }
    const view = await getChiefView(deps, sid, { autoSummarize: false, _skipAutoPilotCheck: true })
    assert.ok(view.liveToolActivity, 'getChiefView must include liveToolActivity')
    assert.equal(view.liveToolActivity.running, true)
    assert.equal(view.liveToolActivity.leadDispatchAt, 1700000000000)
    assert.equal(view.liveToolActivity.editedFilesCount, 2)
    assert.equal(view.liveToolActivity.phases[0].key, 'dispatch')

    const homeSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/home.js'), 'utf8')
    assert.match(homeSrc, /view\.subagents[\s\S]*status === 'running'/)
    assert.match(homeSrc, /view\.secView\?\.peers[\s\S]*kind === 'peer-session'[\s\S]*status === 'running'/)
  } finally {
    if (prevDshHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prevDshHome
    fs.rmSync(tmpHome, { recursive: true, force: true })
  }
})

test('SimpleHeader deduplicates theme switcher into Settings skin center + DIY modal without leaking into More menu', () => {
  const homeSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/home.js'), 'utf8')
  const storeSrc = fs.readFileSync(path.join(PKG, 'src/client/store.js'), 'utf8')
  const shellSrc = fs.readFileSync(path.join(PKG, 'src/client/v3/shell.js'), 'utf8')
  const baseCss = fs.readFileSync(path.join(PKG, 'src/client/simple/styles/base.js'), 'utf8')

  // Removed duplicate menu entries & nested settings back button
  assert.doesNotMatch(homeSrc, /'data-menu-item':\s*'themes'/)
  assert.doesNotMatch(homeSrc, /bi\('切换主题'/)
  assert.doesNotMatch(homeSrc, /id:\s*'models'/)
  assert.doesNotMatch(homeSrc, /id:\s*'restore-safety'/)
  assert.doesNotMatch(homeSrc, /'data-menu-item':\s*'prefs'/)
  assert.doesNotMatch(homeSrc, /c4-settings-back/)

  // Compact-only fallbacks for library & collab inside More menu (no duplicates on Full Page)
  const moreIdx = homeSrc.indexOf('!prefsOpen && (() => {')
  const prefsHeadIdx = homeSrc.indexOf('c4-prefs-head', moreIdx)
  assert.ok(moreIdx > 0 && prefsHeadIdx > moreIdx)
  const moreSlice = homeSrc.slice(moreIdx, prefsHeadIdx)
  assert.match(moreSlice, /!isPage && view\.sessionId && sessionEnabled && !view\.c4Shelf/)
  assert.match(moreSlice, /!isPage && onOpenCollab/)

  // Reset chat has two-step in-menu confirmation safeguard
  assert.match(moreSlice, /id:\s*'reset-chat',\s*keepOpen:\s*true/)
  assert.match(moreSlice, /setConfirmReset\(true\)/)
  assert.match(moreSlice, /data-c4-reset-cancel/)
  assert.match(moreSlice, /data-c4-reset-confirm/)

  // Standalone dual-tab Settings panel contains skin center, DIY, font, safety & clean artifacts
  const prefsIdx = homeSrc.indexOf("'data-c4-prefs-panel': '1'")
  assert.ok(prefsIdx > 0, 'prefs panel must exist')
  const prefsTabsIdx = homeSrc.indexOf('c4-prefs-tabs')
  assert.ok(prefsTabsIdx > 0 && prefsTabsIdx < prefsIdx, 'dual prefs tabs must sit above prefs panel')
  const prefsTabsSlice = homeSrc.slice(prefsTabsIdx, prefsIdx)
  assert.ok(prefsTabsSlice.includes("'appearance'") && prefsTabsSlice.includes("'general'"))
  const prefsSlice = homeSrc.slice(prefsIdx, homeSrc.indexOf("icon(isPage ? bi('切回右侧栏'", prefsIdx))
  for (const token of ['data-c4-skin-center', 'data-quick-theme', 'data-c4-diy-center', 'data-c4-open-diy', 'data-c4-claude-font', 'data-c4-clear-diy', 'data-c4-font-scale', 'data-c4-safety-toggle', 'data-c4-clean-artifacts']) {
    assert.ok(prefsSlice.includes(token), `Settings prefs panel must contain ${token}`)
  }
  assert.doesNotMatch(homeSrc, /#[0-9a-fA-F]{3,8}\b/)
  assert.doesNotMatch(homeSrc, /\brgba?\s*\(/i)
  assert.doesNotMatch(homeSrc, /gradient\(/i)
  assert.doesNotMatch(homeSrc, /box-shadow\s*:(?!\s*none\b)/i)

  // store.js opens floating CustomThemeModal directly without leaving Simple Mode
  const fnMatch = storeSrc.match(/export function openSimpleDiyModal\(\) \{[\s\S]*?\n\}/)
  assert.ok(fnMatch, 'store.js must export openSimpleDiyModal')
  assert.match(fnMatch[0], /customThemeModalOpen:\s*true/)
  assert.doesNotMatch(fnMatch[0], /tab:\s*'extensions'/)

  // shell.js passes DIY & theme font props into SimpleHeader
  for (const prop of ['v3Theme,', 'onClaudeFont: saveClaudeFont,', 'onOpenDiy: openSimpleDiyModal,', 'onClearDiy:']) {
    assert.ok(shellSrc.includes(prop), `shell.js must pass ${prop} to SimpleHeader`)
  }

  // base.js defines theme-aware skin center, DIY, dual-tab & reset-confirm styles with zero hardcoded hex/rgb
  for (const cls of ['.c4-skin-center', '.c4-skin-grid', '.c4-skin-tile', '.c4-diy-btn', '.c4-prefs-tabs', '.c4-prefs-tab', '.c4-menu-confirm', '.c4-menu-confirm-danger']) {
    assert.ok(baseCss.includes(cls), `base.js must style ${cls}`)
  }
  assert.doesNotMatch(baseCss, /#[0-9a-fA-F]{3,8}\b/)
  assert.doesNotMatch(baseCss, /\brgba?\s*\(/i)
})

test('applyChiefAskPostActions preserves Chief natural reply under L2 approval and personalizes lazy fallback', async () => {
  const { applyChiefAskPostActions } = await import('../src/server/core/command-post-actions.js')
  const prevDshHome = process.env.DSH_HOME
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-reply-keep-'))
  process.env.DSH_HOME = tmpHome
  fs.mkdirSync(path.join(tmpHome, 'chief'), { recursive: true })
  try {
    const rootId = 'session-reply-keep'
    const baseDeps = {
      resolveRootSessionId: s => s,
      getSessionCwd: () => tmpHome,
      boardForSession: () => ({ tasks: [], bounds: { allowed: [], forbidden: [], notes: [] }, cursor: {}, notes: [], memory: [], plan: [] }),
      boardFileFor: () => '',
      loadBoard: () => ({ tasks: [], bounds: { allowed: [], forbidden: [], notes: [] }, cursor: {}, notes: [], memory: [], plan: [] }),
      refreshSubagentTree: async (_rt, sid) => [{ name: 'lead', id: sid, status: 'idle', verifiedInstance: true }],
      getSubagentRoster: () => [],
      sessionName: (_rt, s) => String(s || ''),
      appendBoardLog: () => {},
      runtime: { get: () => null },
      hostState: {},
    }
    const baseArgs = {
      deps: baseDeps,
      sessionId: rootId,
      forcedTarget: '',
      _fromLeadRequest: false,
      _wallBlockerEscalation: false,
      isVoiceChat: false,
      rootId,
      isBlankContext: false,
      liveDigest: null,
      numberedFacts: [],
      safetyGuardEnabled: true,
      isResumeTurn: false,
      savedImagePaths: [],
      imageBlocks: [],
      directory: { rootId, targets: [], cluster: [rootId], otherSessions: [] },
      board: { tasks: [], bounds: { allowed: [], forbidden: [], notes: [] } },
      effCfg: {
        permissionMode: 'strategist',
        thinkingEffort: 'auto',
        tacticalModes: {},
        externalMemory: { enabled: false },
      },
      policyPlugins: [],
      hasChiefRiskAck: false,
      permissionMode: 'strategist',
      permRank: 2,
      isConciseBrief: false,
      view: {},
      persistTurnChatAndResume: () => {},
      extProjectKey: '',
      cwdForPromptWalls: tmpHome,
      extMem: null,
      llmRes: { text: '', thinkingEffort: '', thinkingEffortMode: 'auto' },
      loopBadges: [],
      loopToolRecords: [],
      queuedElevations: [],
      compactToolRec: null,
      forcedCompactOut: null,
      workflowBlockedNeedsElevation: false,
      chiefSystemBlockedNeedsElevation: false,
      interactiveResult: true,
    }

    // Case A: L2 approval preserves Chief LLM natural reply & appends lightweight confirm note
    const realReply = '收到，我会先备份云端 AstrBot 配置，再将 DeepSeekeco 改为 eco1214。'
    const resA = await applyChiefAskPostActions({
      ...baseArgs,
      text: '把当前云端服务器里的 astrbot 里面的 DeepSeekeco 全改成 eco1214',
      input: '把当前云端服务器里的 astrbot 里面的 DeepSeekeco 全改成 eco1214',
      parsed: {
        reply: realReply,
        relays: [{ target: 'lead', mode: 'followup', subject: '修改 AstrBot', text: '修改配置' }],
      },
      queuedApprovals: [],
      lazyLeadEnforced: false,
    })
    assert.ok(resA.replyText.includes(realReply), `must preserve Chief reply, got: ${resA.replyText}`)
    assert.ok(!resA.replyText.includes('动手制作并写入文件'), `must not overwrite with rigid template: ${resA.replyText}`)
    assert.match(resA.replyText, /请在弹出的确认窗口中点击「允许本次操作」后再开始执行。/)

    // Case B: lazyLeadEnforced fallback embeds task summary instead of rigid file-writing wording
    const resB = await applyChiefAskPostActions({
      ...baseArgs,
      text: '把云服务器里的 astrbot 改成 eco1214',
      input: '把云服务器里的 astrbot 改成 eco1214',
      parsed: {
        reply: '',
        relays: [{ target: 'lead', mode: 'followup', subject: '改配置', text: '执行改动' }],
      },
      queuedApprovals: [],
      lazyLeadEnforced: true,
    })
    assert.ok(resB.replyText.includes('astrbot') && resB.replyText.includes('eco1214'), `fallback must reference task brief, got: ${resB.replyText}`)
    assert.ok(!resB.replyText.includes('动手制作并写入文件'), `fallback must avoid rigid wording: ${resB.replyText}`)
  } finally {
    if (prevDshHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prevDshHome
    fs.rmSync(tmpHome, { recursive: true, force: true })
  }
})

test('prepareSimpleTurnReplies retains Chief reply body after approval and never leaves a turn with only quietLog', () => {
  // Case A: substantive Chief reply + trailing confirm prompt + later approval receipt
  const repliesA = [
    {
      id: 'r1',
      role: 'chief',
      kind: 'receipt',
      text: '收到，我会先检查云端 AstrBot 配置并备份，再逐项替换。\n请在弹出的确认窗口中点击「允许本次操作」后再开始执行。',
    },
    {
      id: 'r2',
      role: 'chief',
      kind: 'receipt',
      text: '- 【✅ 已允许并执行】调整主对话工作流（投递指令） · `主对话 (@lead)`\n  结果：已投递给 lead',
    },
  ]
  const outA = prepareSimpleTurnReplies({ rawReplies: repliesA })
  assert.equal(outA.length, 2)
  assert.equal(outA[0].quietLog, undefined)
  assert.ok(outA[0]._simpleDisplayText.includes('收到，我会先检查云端 AstrBot 配置并备份'))
  assert.ok(!outA[0]._simpleDisplayText.includes('请在弹出的确认窗口中点击'))
  assert.deepEqual(outA[1].quietLog, ['已确认并交由后台开始执行。'])

  // Case B: legacy persisted turn (pure old template + approval receipt) must promote last receipt so turn is never blank
  const repliesB = [
    {
      id: 'legacy-1',
      role: 'chief',
      kind: 'receipt',
      text: '这项任务需要交由主对话动手制作并写入文件，请在弹出的确认窗口中点击「允许本次操作」后再开始执行。',
    },
    {
      id: 'legacy-2',
      role: 'chief',
      kind: 'receipt',
      text: '- 【✅ 已允许并执行】调整主对话工作流（投递指令） · `主对话 (@lead)`\n  结果：已投递给 lead',
    },
  ]
  const outB = prepareSimpleTurnReplies({ rawReplies: repliesB })
  assert.ok(outB.some(item => !item.quietLog && item.role === 'chief'), 'must keep at least one visible Chief bubble instead of only quietLog')
  assert.equal(outB.length, 1)
  assert.equal(outB[0].id, 'legacy-2')
})

test('getChiefView exposes redacted liveConversations for lead and subagents', async () => {
  const { getChiefView } = await import('../src/server/core/chief-view.js')
  const prevDshHome = process.env.DSH_HOME
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-live-conv-'))
  process.env.DSH_HOME = tmpHome
  fs.mkdirSync(path.join(tmpHome, 'chief'), { recursive: true })
  try {
    const sid = 'session-lead-live'
    const fakeAgent = {
      id: sid,
      status: 'running',
      session: {
        deriveMessages: () => [
          { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '检查 AstrBot 配置' }] },
          {
            role: 'assistant',
            content: [
              { type: 'tool_use', name: 'read_file', input: { path: 'cmd_config.json' } },
              { type: 'text', text: '已完成备份，准备把模型改为 eco1214。' },
            ],
          },
        ],
      },
    }
    const deps = {
      resolveRootSessionId: s => s,
      getSessionCwd: () => tmpHome,
      boardForSession: () => ({ tasks: [], bounds: { allowed: [], forbidden: [], notes: [] }, cursor: {}, notes: [], memory: [], plan: [] }),
      boardFileFor: () => '',
      loadBoard: () => ({ tasks: [], bounds: { allowed: [], forbidden: [], notes: [] }, cursor: {}, notes: [], memory: [], plan: [] }),
      refreshSubagentTree: async () => [{ name: 'lead', id: sid, status: 'running', verifiedInstance: true }],
      getSubagentRoster: () => [],
      sessionName: () => 'lead-live',
      runtime: {
        get: (name) => (name === 'agents' ? { get: id => (id === sid ? fakeAgent : null), list: () => [fakeAgent] } : null),
      },
      hostState: {},
    }
    const view = await getChiefView(deps, sid, { autoSummarize: false, _skipAutoPilotCheck: true })
    assert.ok(Array.isArray(view.liveConversations), 'liveConversations must be an array')
    const lead = view.liveConversations.find(c => c && c.kind === 'lead')
    assert.ok(lead, 'lead conversation digest must be present')
    assert.equal(lead.status, 'running')
    assert.match(lead.lastAssistant, /已完成备份/)
    assert.ok(lead.recentTools.some(t => t.includes('read_file')))
  } finally {
    if (prevDshHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prevDshHome
    fs.rmSync(tmpHome, { recursive: true, force: true })
  }
})

test('stage-inspector & stage-visuals fix bare call counts, expose lead/advisor dialogues, and make stage items interactive', async () => {
  const { collectAdvisorDialogue, collectLeadLiveDetail, stagePhaseLabel } = await import('../src/client/simple/stage-inspector.js')
  const { C4StagePipeline } = await import('../src/client/simple/stage-visuals.js')

  assert.equal(stagePhaseLabel('work'), '推进处理')
  assert.equal(stagePhaseLabel('plan'), '规划')

  // Advisor dialogue merges active, history, holds, inquiries, and chat(kind='consult')
  const advData = collectAdvisorDialogue({
    chiefMeta: {
      tacticalModes: { advisorReviewEnabled: true },
      advisorConsults: {
        active: { id: 'act-1', stageLabel: '方案复核', question: '是否需要先备份？', elapsedMs: 3200 },
        history: [{ id: 'hist-1', stageLabel: '配置检查', verdict: 'advise', advice: '建议先备份 cmd_config.json。', finishedAt: 2000 }],
      },
      advisorHolds: [{ consultId: 'hist-1', reason: '缺少备份校验结果' }],
    },
    secView: {
      inquiries: [{ inquiryId: 'inq-1', channel: 'advisor', status: 'answered', question: '备份路径在哪？', answer: '/tmp/bak', createdAt: 1500 }],
      chat: [{ id: 'c1', kind: 'consult', text: '旧评审意见：确认端口未冲突。', at: 1000 }],
    },
  })
  assert.equal(advData.active?.id, 'act-1')
  assert.equal(advData.holds.length, 1)
  assert.equal(advData.inquiries.length, 1)
  assert.equal(advData.records.length, 2)
  assert.equal(advData.totalCount, 5)

  // Lead live detail extracts liveConversations, liveToolActivity, and chief-lead mailbox
  const leadData = collectLeadLiveDetail({
    sessionId: 'sess-1',
    secView: {
      liveConversations: [{ kind: 'lead', status: 'running', recentAssistants: ['正在检查服务器配置'], recentTools: ['read_file(cfg.json)'] }],
      mailbox: [{ id: 'm1', fromRootId: 'sess-1', toRootId: 'sess-1', from: '参谋', to: '主对话', text: '先备份再改配置', at: 100 }],
    },
    chiefMeta: {
      liveToolActivity: { running: true, toolCalls: 5, lastTarget: 'cfg.json', editedFilesCount: 1, recentFiles: ['cfg.json'] },
    },
  })
  assert.equal(leadData.running, true)
  assert.equal(leadData.recentAssistants[0], '正在检查服务器配置')
  assert.equal(leadData.recentTools[0], 'read_file(cfg.json)')
  assert.equal(leadData.mailbox.length, 1)

  // Pipeline phase 1 formats live phases with readable names (never bare "34 次")
  const tree = C4StagePipeline({
    view: {
      sessionId: 'sess-1',
      chiefMeta: {
        sessionEnabled: true,
        liveToolActivity: {
          running: true,
          phases: [{ key: 'work', count: 34, ms: 320000, lastTarget: '' }],
        },
      },
      secView: {},
    },
    board: { tasks: [] },
    phaseIndex: 1,
    onInspect: () => {},
  })
  const textBag = []
  const walk = node => {
    if (!node) return
    if (typeof node === 'string' || typeof node === 'number') { textBag.push(String(node)); return }
    if (Array.isArray(node)) { node.forEach(walk); return }
    if (node.props?.children) walk(node.props.children)
  }
  walk(tree)
  const joined = textBag.join(' | ')
  assert.match(joined, /推进处理\s*·\s*34\s*次/)

  // Style hygiene on inspector & visuals
  for (const rel of ['src/client/simple/stage-inspector.js', 'src/client/simple/stage-visuals.js']) {
    const src = fs.readFileSync(path.join(PKG, rel), 'utf8')
    assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b/, `${rel} must not contain hex colors`)
    assert.doesNotMatch(src, /\brgba?\s*\(/i, `${rel} must not contain rgb/rgba colors`)
    assert.doesNotMatch(src, /gradient\(/i, `${rel} must not contain gradient()`)
    assert.doesNotMatch(src, /box-shadow\s*:(?!\s*none\b)/i, `${rel} must not contain box-shadow`)
  }
})

test('isInternalChannelChatItem hides advisor inquiries and internal channel receipts from Simple chat while preserving Chief-User dialogue', () => {
  assert.equal(isInternalChannelChatItem({
    role: 'chief',
    kind: 'receipt',
    text: '- 【🩺 Advisor 只读通道 · 优先问询回执 #inq-1】已收到 `lead` 不中断原路回复：\n- 【问】库存查了吗？\n- 【答】已核查。',
    actions: ['问询已回执 #inq-1'],
  }), true)
  assert.equal(isInternalChannelChatItem({
    role: 'chief',
    kind: 'receipt',
    internalChannel: 'advisor_inquiry',
    fromRole: 'lead',
    toRole: 'advisor',
    text: '自定义无前缀文本',
  }), true)
  assert.equal(isInternalChannelChatItem({
    role: 'chief',
    kind: 'receipt',
    text: '- 【📨 收到主对话直传请求（L2 · 参谋逐项授权）】来自 lead',
  }), true)
  assert.equal(isInternalChannelChatItem({
    role: 'chief',
    kind: 'receipt',
    text: '- 【⚡ 水泡派单 · codex】已启动本机 CLI 直连执行',
  }), true)
  assert.equal(isInternalChannelChatItem({
    role: 'chief',
    kind: 'receipt',
    text: '- 【✅ @codex 交卷】已完成检查',
  }), true)
  assert.equal(isInternalChannelChatItem({
    role: 'chief',
    kind: 'receipt',
    text: '- 【👁 L0 顾问只读督导巡检】状态正常',
  }), true)

  // Chief <-> User messages remain visible
  assert.equal(isInternalChannelChatItem({
    role: 'user',
    text: '问询已回执是什么？',
  }), false)
  assert.equal(isInternalChannelChatItem({
    role: 'chief',
    kind: 'qa',
    text: '收到，我会先备份云端 AstrBot 配置再进行替换。',
  }), false)
  assert.equal(isInternalChannelChatItem({
    role: 'chief',
    kind: 'receipt',
    text: '收到，我会先备份云端 AstrBot 配置再进行替换。\n请在弹出的确认窗口中点击「允许本次操作」后再开始执行。',
    actions: ['🛡️ 待逐项确认 → 主对话'],
  }), false)
  assert.equal(isInternalChannelChatItem({
    role: 'chief',
    kind: 'receipt',
    text: '- 【✅ 已允许并执行】调整主对话工作流（投递指令） · `主对话 (@lead)`',
    actions: ['✅ 逐项授权执行'],
  }), false)
})

test('stage-inspector labels sender-to-recipient routes clearly and humanizes audit entries', async () => {
  const { humanParticipantLabel, formatAuditEntryHuman, collectAdvisorDialogue } = await import('../src/client/simple/stage-inspector.js')

  assert.equal(humanParticipantLabel('lead'), '主对话')
  assert.equal(humanParticipantLabel('agent'), '主对话')
  assert.equal(humanParticipantLabel('advisor'), '顾问')
  assert.equal(humanParticipantLabel('DSH 参谋长'), '参谋')
  assert.equal(humanParticipantLabel('harness:codex'), 'Codex')

  const qEnq = formatAuditEntryHuman({ operation: 'advisor.inquiry_enqueued', reason: '是否查过日志？' })
  assert.equal(qEnq.from, '顾问')
  assert.equal(qEnq.to, '主对话')
  assert.match(qEnq.label, /问询/)

  const qRep = formatAuditEntryHuman({ operation: 'advisor.inquiry_replied', reason: '已查活跃配置。' })
  assert.equal(qRep.from, '主对话')
  assert.equal(qRep.to, '顾问')
  assert.match(qRep.label, /回复/)

  const qCon = formatAuditEntryHuman({ operation: 'advisor.consult', target: 'stage=before_done' })
  assert.equal(qCon.from, '主对话')
  assert.equal(qCon.to, '顾问')
  assert.match(qCon.label, /复核/)

  const qRte = formatAuditEntryHuman({ operation: 'router.route', reason: '直行' })
  assert.equal(qRte.from, '参谋')
  assert.equal(qRte.to, '主对话')
  assert.match(qRte.label, /路由/)

  const adv = collectAdvisorDialogue({
    chiefMeta: {
      advisorConsults: {
        active: { id: 'a1', source: 'chief', stageLabel: '复核' },
        history: [{ id: 'h1', source: 'lead', stageLabel: '终检', advice: '可放行', finishedAt: 100 }],
      },
    },
    secView: {
      inquiries: [{ inquiryId: 'inq-1', channel: 'advisor', target: 'lead', answeredBy: 'lead', question: '查了吗', answer: '查了' }],
    },
  })
  assert.equal(adv.active.fromLabel, '参谋')
  assert.equal(adv.active.toLabel, '顾问')
  assert.equal(adv.inquiries[0].asker, '顾问')
  assert.equal(adv.inquiries[0].responder, '主对话')
  assert.equal(adv.records[0].fromLabel, '主对话')
  assert.equal(adv.records[0].toLabel, '顾问')

  const inspectorSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/stage-inspector.js'), 'utf8')
  assert.doesNotMatch(inspectorSrc, /#[0-9a-fA-F]{3,8}\b/)
  assert.doesNotMatch(inspectorSrc, /\brgba?\s*\(/i)
  assert.doesNotMatch(inspectorSrc, /gradient\(/i)
  assert.doesNotMatch(inspectorSrc, /box-shadow\s*:(?!\s*none\b)/i)
})

test('buildConclusionSummary adapts 1-2 sentence conclusion to Chief memory preferences and skips when files exist', async () => {
  const { buildConclusionSummary } = await import('../src/server/core/chief-view.js')
  const raw = '## 结论\n- 【已完成】已将活跃配置中的旧模型 ID 替换为 `eco1214`，并重启服务复验通过（HTTP 200）。\n- 详情见 `D:\\long\\path\\cfg.json` L12-L40。第三句不该挤进一两句摘要。'

  const plainOut = buildConclusionSummary({
    liveConversations: [{ kind: 'lead', status: 'idle', lastAssistant: raw }],
    facts: [{ category: 'preference', text: '汇报偏好大白话、只看结论，不要技术流水账' }],
    conciseBrief: true,
    deliveredFiles: [],
    liveToolActivity: { running: false },
  })
  assert.ok(plainOut && plainOut.ready)
  assert.equal(plainOut.detailLevel, 'plain')
  assert.match(plainOut.preferenceNote, /精简/)
  assert.ok(!plainOut.summary.includes('##') && !plainOut.summary.includes('L12-L40'))
  assert.ok(plainOut.summary.length <= 120)

  const engOut = buildConclusionSummary({
    liveConversations: [{ kind: 'lead', status: 'idle', lastAssistant: raw }],
    facts: [{ category: 'preference', text: '偏好保留工程细节与验证指标' }],
    conciseBrief: true,
    deliveredFiles: [],
    liveToolActivity: { running: false },
  })
  assert.ok(engOut && engOut.ready)
  assert.equal(engOut.detailLevel, 'engineering')
  assert.match(engOut.summary, /HTTP 200/)

  const skipped = buildConclusionSummary({
    liveConversations: [{ kind: 'lead', status: 'idle', lastAssistant: raw }],
    deliveredFiles: [{ name: 'demo.html' }],
    liveToolActivity: { running: false },
  })
  assert.equal(skipped, null)
})

test('C4StageInspector renders floating modal with visual flow banner and C4ConclusionCard displays summary cleanly', async () => {
  const { C4StageInspector, C4ConclusionCard } = await import('../src/client/simple/stage-inspector.js')
  const card = C4ConclusionCard({
    conclusion: {
      headline: '已完成替换并验证通过',
      summary: '已将活跃配置中的旧模型 ID 改为新版本，重启后服务正常。',
      detailLevel: 'plain',
      preferenceNote: '已按记忆偏好精简转达',
    },
    onOpenDetail: () => {},
    onCopy: () => {},
    onFollowup: () => {},
  })
  const textBag = []
  const collectText = n => {
    if (!n) return
    if (typeof n === 'string' || typeof n === 'number') { textBag.push(String(n)); return }
    if (Array.isArray(n)) { n.forEach(collectText); return }
    if (n.props?.children) collectText(n.props.children)
  }
  collectText(card)
  assert.ok(textBag.join(' ').includes('已完成替换并验证通过') || textBag.join(' ').includes('已将活跃配置'))
  assert.ok(textBag.join(' ').includes('查看完整过程'))
  assert.ok(textBag.join(' ').includes('复制结论'))

  const stageCss = [
    fs.readFileSync(path.join(PKG, 'src/client/simple/styles/stage.js'), 'utf8'),
    fs.readFileSync(path.join(PKG, 'src/client/simple/styles/stage-extras.js'), 'utf8'),
  ].join('\n')
  for (const cls of ['.c4-inspector-backdrop', '.c4-inspector-modal', '.c4-flow-banner', '.c4-dialog-bubble', '.c4-timeline', '.c4-conclusion-card']) {
    assert.ok(stageCss.includes(cls), `stage.js must define ${cls}`)
  }
  for (const cardCls of ['.c4-dialog-bubble', '.c4-detail-fold', '.c4-detail-card', '.c4-flow-banner', '.c4-tool-step', '.c4-detail-msg-block']) {
    const escaped = cardCls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const m = stageCss.match(new RegExp(escaped + '\\s*\\{[^}]*\\}'))
    assert.ok(m, `stage.js must define rule block for ${cardCls}`)
    assert.match(m[0], /border-radius:\s*var\(--c4-radius-card\)/, `${cardCls} must use --c4-radius-card so linen pill buttons do not turn cards into ovals`)
    assert.doesNotMatch(m[0], /border-radius:\s*var\(--c4-radius-btn\)/, `${cardCls} must not use --c4-radius-btn`)
  }
  assert.doesNotMatch(stageCss, /#[0-9a-fA-F]{3,8}\b/)
  assert.doesNotMatch(stageCss, /\brgba?\s*\(/i)

  const inspectorSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/stage-inspector.js'), 'utf8')
  assert.match(inspectorSrc, /c4-inspector-backdrop/)
  assert.match(inspectorSrc, /c4-inspector-modal/)
  assert.match(inspectorSrc, /renderStructuredText/)
})

test('unbound exited host jobs do not trigger false yellow waiting warnings in Simple Mode while real user waits remain dismissible', async () => {
  const { deriveSimpleConsoleState } = await import('../src/client/simple/console-state.js')
  const { aggregateSimpleProgress, aggregateSimpleDecisions } = await import('../src/client/simple/progress.js')

  const boardDone = {
    tasks: [{ id: 't1', title: '完成修改', status: 'done', startedAt: 1000, completedAt: 5000 }],
  }
  const passiveJobView = {
    sessionId: 'sess-passive',
    chiefMeta: {
      sessionEnabled: true,
      waitingCenter: {
        items: [
          {
            delegationId: 'job:solo-1',
            singleWakeupOwner: 'user',
            overallStatus: 'unknown',
            waitingReason: '独立作业已退出，未绑定委派',
            nextStep: '请核对作业产物，不自动判定交付或唤醒执行者',
            nodes: {
              job_settled: { applicable: true, status: 'settled' },
              worker_delivered: { status: 'pending' },
            },
          },
        ],
      },
    },
    secView: {
      conclusionSummary: { headline: '已完成', summary: '已完成全部修改并复验通过。' },
    },
  }
  const passiveSnap = deriveSimpleConsoleState({ view: passiveJobView, board: boardDone })
  assert.equal(passiveSnap.waitingUser, false)
  assert.equal(passiveSnap.phase, 'delivered')
  assert.equal(aggregateSimpleProgress({ view: passiveJobView, board: boardDone }), null)
  assert.equal(aggregateSimpleDecisions({ view: passiveJobView, board: boardDone }).some(i => i.id === 'wait:job:solo-1'), false)

  const realWaitView = {
    sessionId: 'sess-real',
    chiefMeta: {
      sessionEnabled: true,
      waitingCenter: {
        items: [
          {
            delegationId: 'w-real',
            singleWakeupOwner: 'user',
            overallStatus: 'waiting',
            waitingReason: '请确认导出范围',
          },
        ],
      },
    },
    secView: {},
  }
  const realSnap = deriveSimpleConsoleState({ view: realWaitView, board: { tasks: [] } })
  assert.equal(realSnap.waitingUser, true)
  const realDec = aggregateSimpleDecisions({ view: realWaitView, board: { tasks: [] } })
  const waitItem = realDec.find(i => i.id === 'wait:w-real')
  assert.ok(waitItem, 'real user wait must appear in decisions')
  assert.equal(waitItem.waitKey, 'w-real')
  assert.ok(waitItem.actionLabel, 'real user wait must be dismissible')

  const dismissedView = { ...realWaitView, dismissedWaitIds: { 'w-real': true } }
  assert.equal(deriveSimpleConsoleState({ view: dismissedView, board: { tasks: [] } }).waitingUser, false)
  assert.equal(aggregateSimpleDecisions({ view: dismissedView, board: { tasks: [] } }).some(i => i.id === 'wait:w-real'), false)
})

test('auto-compaction guards and maintenance markers prevent task progress bar and timer resets', async () => {
  const { markSessionCompacting, isSessionCompacting } = await import('../src/server/core/chief-compaction.js')
  const { deriveSimpleConsoleState } = await import('../src/client/simple/console-state.js')

  const hostState = {}
  const t0 = 1_700_000_000_000
  markSessionCompacting(hostState, 's1', true, t0)
  assert.equal(isSessionCompacting(hostState, 's1', t0 + 1000), true)
  markSessionCompacting(hostState, 's1', false, t0 + 2000)
  assert.equal(isSessionCompacting(hostState, 's1', t0 + 4000), true, 'tail window should stay active')
  assert.equal(isSessionCompacting(hostState, 's1', t0 + 8000), false, 'guard must expire after tail window')

  const T0 = 1_700_000_100_000
  const T1 = T0 + 120_000
  const compactedView = {
    sessionId: 's-compacted',
    secBusy: false,
    secRegenerating: false,
    chiefMeta: {
      sessionEnabled: true,
      activeWork: { id: 'cw1', kind: 'compaction', tone: 'archive', label: '自动压缩中' },
      liveToolActivity: { running: false, startedAt: T0, endedAt: T1 },
    },
    secView: {
      conclusionSummary: { headline: '已完成', summary: '本轮工作已完成。' },
      chat: [
        { id: 'c-task', role: 'chief', kind: 'qa', text: '已修改完成。', at: T1 - 1000 },
        { id: 'c-comp', role: 'chief', kind: 'receipt', receiptEvent: { kind: 'compaction' }, text: '- 【✦ 智选压缩】已完成静默压缩。', at: T1 + 600_000 },
      ],
    },
  }
  const boardDone = {
    tasks: [{ id: 't1', title: '完成修复', status: 'done', startedAt: T0, completedAt: T1 }],
  }
  const snap = deriveSimpleConsoleState({ view: compactedView, board: boardDone, now: T1 + 601_000 })
  assert.equal(snap.phase, 'delivered')
  assert.equal(snap.busy, false)
  assert.equal(snap.freshTurnPending, false)
  assert.equal(snap.links.chief, false)
  assert.equal(snap.timing.elapsedEnd, T1)

  const approvalsTeamSrc = fs.readFileSync(path.join(PKG, 'src/client/api/chief/approvals-team.js'), 'utf8')
  assert.match(approvalsTeamSrc, /const setTaskBusy = decision === 'approve' && !isCompactApprove/)
  assert.match(approvalsTeamSrc, /\.\.\.\(setTaskBusy \? \{ secBusy: true, secBusyStartedAt: startedAt \} : \{\}\)/)
})

test('buildConclusionSummary persists/falls back across restarts and all-done tasks finish 4-step pipeline', async () => {
  const { buildConclusionSummary } = await import('../src/server/core/chief-view.js')
  const { deriveSimpleConsoleState } = await import('../src/client/simple/console-state.js')

  const boardDone = { tasks: [{ id: 't1', title: '删除临时模型配置', status: 'done', startedAt: 1000, completedAt: 5000 }] }

  // Saved conclusion survives restart when liveConversations is empty
  const savedOut = buildConclusionSummary({
    liveConversations: [],
    board: boardDone,
    savedConclusion: { headline: '已清理完成', summary: '已删除临时配置并核验通过。', detailLevel: 'plain' },
    deliveredFiles: [],
    liveToolActivity: { running: false },
  })
  assert.ok(savedOut && savedOut.ready)
  assert.equal(savedOut.summary, '已删除临时配置并核验通过。')

  // No saved conclusion + template narrative -> falls back to substantive chief chat
  const chatFallback = buildConclusionSummary({
    liveConversations: [],
    board: boardDone,
    narrativeText: '按你的当前指令推进任务。核对无误后即可批准结项。',
    chat: [
      { role: 'chief', kind: 'qa', text: '收到，我来安排主对话处理删除临时配置。' },
      { role: 'chief', kind: 'completion', text: '已清理 astrbot-model-rename 目录内的 7 个临时证据文件，服务状态正常。' },
    ],
    deliveredFiles: [],
    liveToolActivity: { running: false },
  })
  assert.ok(chatFallback && chatFallback.ready)
  assert.match(chatFallback.summary, /已清理 astrbot-model-rename/)

  // No saved conclusion + no chat -> falls back to completed task title
  const taskFallback = buildConclusionSummary({
    liveConversations: [],
    board: boardDone,
    narrativeText: '尚无沉淀摘要',
    chat: [],
    deliveredFiles: [],
    liveToolActivity: { running: false },
  })
  assert.ok(taskFallback && taskFallback.ready)
  assert.match(taskFallback.summary, /删除临时模型配置/)

  // Still returns null when deliverable files exist
  assert.equal(buildConclusionSummary({
    liveConversations: [],
    board: boardDone,
    savedConclusion: { headline: '已清理完成', summary: '已删除临时配置。' },
    deliveredFiles: [{ name: 'report.md' }],
  }), null)

  // Client derives delivered 4/4 state even without server conclusionSummary
  const snap = deriveSimpleConsoleState({
    view: { sessionId: 'sess-all-done', chiefMeta: { sessionEnabled: true }, secView: {} },
    board: boardDone,
  })
  assert.equal(snap.allTasksDone, true)
  assert.equal(snap.phase, 'delivered')
  assert.deepEqual(snap.stepStates, ['done', 'done', 'done', 'done'])
  assert.equal(snap.hasConclusion, true)
  assert.match(snap.conclusion.summary, /删除临时模型配置/)
})

test('full recall list, merged quietLog, idle topology label hiding, and model trigger width hygiene', async () => {
  const { C4LiveTopology } = await import('../src/client/simple/stage-visuals.js')

  // Multiple scattered quiet logs merge into a single trailing quietLog entry
  const merged = prepareSimpleTurnReplies({
    rawReplies: [
      { id: 'q1', role: 'chief', kind: 'receipt', text: '- 【✅ 已允许并执行】操作一' },
      { id: 'body', role: 'chief', kind: 'qa', text: '这里是参谋的实质正文回复。' },
      { id: 'q2', role: 'chief', kind: 'receipt', text: '- 【✦ 智选压缩】已完成静默压缩。', receiptEvent: { kind: 'compaction' } },
    ],
  })
  assert.equal(merged.length, 2)
  assert.equal(merged[0].id, 'body')
  assert.equal(merged[1].quietLog.length, 2)

  // Topology hides "核查" text when advisor is idle and not hovered
  const collectText = (n, out = []) => {
    if (!n) return out
    if (typeof n === 'string' || typeof n === 'number') { out.push(String(n)); return out }
    if (Array.isArray(n)) { n.forEach(c => collectText(c, out)); return out }
    if (n.props?.children) collectText(n.props.children, out)
    return out
  }
  const idleTopo = C4LiveTopology({
    view: { sessionId: 's-idle', chiefMeta: { sessionEnabled: true, tacticalModes: { advisorReviewEnabled: true } }, secView: {} },
    board: { tasks: [] },
    onSelectNode: () => {},
  })
  assert.ok(!collectText(idleTopo).includes('核查'), 'idle topology must not keep permanent 核查 label')

  const activeTopo = C4LiveTopology({
    view: {
      sessionId: 's-adv',
      chiefMeta: {
        sessionEnabled: true,
        tacticalModes: { advisorReviewEnabled: true },
        advisorConsults: { active: { id: 'a1', source: 'lead', status: 'running', stageLabel: '复核' } },
      },
      secView: {},
    },
    board: { tasks: [] },
    onSelectNode: () => {},
  })
  assert.ok(collectText(activeTopo).includes('核查'), 'active lead-to-advisor review must display 核查 label')

  const homeSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/home.js'), 'utf8')
  assert.match(homeSrc, /allTurns/)
  assert.match(homeSrc, /onExpandAllTurns/)

  const baseCss = fs.readFileSync(path.join(PKG, 'src/client/simple/styles/base.js'), 'utf8')
  assert.match(baseCss, /\.c4-model-trigger\s*\{[\s\S]*?max-width:\s*268px;/)
  assert.doesNotMatch(baseCss, /#[0-9a-fA-F]{3,8}\b/)
  assert.doesNotMatch(baseCss, /\brgba?\s*\(/i)
})

test('completion replies remain visible and syncHostSessionTitleFromProgress auto-names unnamed sessions', async () => {
  const { syncHostSessionTitleFromProgress } = await import('../src/server/core/chief-view.js')
  const { formatSimpleChatText } = await import('../src/client/tabs/chief.js')

  assert.equal(isInternalChannelChatItem({ role: 'chief', kind: 'completion', text: '已删除中间产物目录。' }), false)
  assert.equal(formatSimpleChatText('已删除中间产物目录。', { kind: 'completion' }), '已删除中间产物目录。')

  const renamed = []
  let currentTitle = '未命名'
  const fakeSession = { id: 'sess-title', ownEvents: () => [{ type: 'user/message' }] }
  const fakeDeps = {
    runtime: {
      get: (name) => {
        if (name === 'agents') return { get: () => ({ id: 'sess-title', session: fakeSession }) }
        if (name === 'sessionTitle') {
          return {
            get: () => ({ title: currentTitle }),
            rename: (_s, next) => { currentTitle = next; renamed.push(next) },
          }
        }
        return null
      },
    },
  }
  const ok1 = await syncHostSessionTitleFromProgress(fakeDeps, 'sess-title', {
    chat: [{ role: 'user', text: '把云服务器里的 AstrBot 旧模型全改成 eco1214' }],
    onlyIfUnnamed: true,
  })
  assert.equal(ok1, true)
  assert.equal(renamed.length, 1)
  assert.match(renamed[0], /AstrBot/)

  // Custom non-default title must NOT be overwritten when onlyIfUnnamed=true
  currentTitle = '我的自定义标题'
  const ok2 = await syncHostSessionTitleFromProgress(fakeDeps, 'sess-title', {
    chat: [{ role: 'user', text: '另一条需求标题' }],
    onlyIfUnnamed: true,
  })
  assert.equal(ok2, false)
  assert.equal(renamed.length, 1)
})

test('Skin center places Classic tile alone centered on first row', () => {
  const baseCss = fs.readFileSync(path.join(PKG, 'src/client/simple/styles/base.js'), 'utf8')
  assert.match(baseCss, /\.c4-root \.c4-menu \.c4-skin-tile\[data-quick-theme="class"\]\s*\{[\s\S]*?grid-column:\s*1\s*\/\s*-1;[\s\S]*?justify-content:\s*center;/)
  assert.doesNotMatch(baseCss, /\.c4-skin-tile:last-child:nth-child\(odd\)/)
})

test('C4CollabDrawer and C4AutonomySwitch stay interactive on empty welcome page and auto-create session', async () => {
  const { C4CollabDrawer, C4AutonomySwitch } = await import('../src/client/simple/collab-controls.js')
  const collabSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/collab-controls.js'), 'utf8')
  const chiefApiSrc = fs.readFileSync(path.join(PKG, 'src/client/api/chief.js'), 'utf8')
  assert.match(chiefApiSrc, /export async function ensureSimpleSession/)
  assert.match(collabSrc, /ensureSimpleSession/)

  const walk = (n, out = []) => {
    if (!n) return out
    if (Array.isArray(n)) { n.forEach(c => walk(c, out)); return out }
    if (typeof n === 'object') {
      out.push(n)
      if (n.props?.children) walk(n.props.children, out)
    }
    return out
  }
  const emptyView = { sessionId: '', chiefMeta: { sessionEnabled: true }, secView: { bubble: { enrolledHarnesses: [], availableHarnesses: [] }, otherSessions: [] } }
  const drawerNodes = walk(C4CollabDrawer({ view: emptyView, open: true, onClose: () => {} }))
  for (const tid of ['advisorReview', 'autoExternalHarness', 'multiSessionCollab']) {
    const sw = drawerNodes.find(n => n.props?.['data-collab-toggle'] === tid)
    assert.ok(sw, `drawer must render toggle ${tid}`)
    assert.equal(Boolean(sw.props.disabled), false, `${tid} must not be disabled on empty welcome page`)
  }
  const createBtn = drawerNodes.find(n => n.type === 'button' && n.props?.className === 'c4-collab-primary-btn')
  assert.ok(createBtn, 'drawer must render start-mission button')
  assert.equal(Boolean(createBtn.props.disabled), false, 'start-mission must not be disabled on empty welcome page')

  const swNodes = walk(C4AutonomySwitch({ view: emptyView, compact: true }))
  for (const mode of ['collab', 'away']) {
    const btn = swNodes.find(n => n.props?.['data-autonomy'] === mode)
    assert.ok(btn, `autonomy switch must render ${mode}`)
    assert.equal(Boolean(btn.props.disabled), false, `${mode} button must stay clickable on empty welcome page`)
  }
})

test('custom-theme engine compiles full Simple Stage --c4-* tokens, wallpaper transparency, and Chief Hub store integration', async () => {
  const { normalizeCustomSkinConfig, buildCustomSkinCss } = await import('../src/client/custom-theme.js')
  const { cuiDiyBuildSkinBundle } = await import('../src/client/v3/diy/hub-store.js')

  const cfg = normalizeCustomSkinConfig({
    name: '极光大屏测试',
    accentHex: '#38bdf8',
    secondaryHex: '#4ade80',
    warmHex: '#f59e0b',
    bgTintHex: '#0f172a',
    bgImageEnabled: true,
    bgMediaType: 'video',
    bgImageUrl: 'https://github.com/user-attachments/assets/12345678-abcd-ef01-2345-6789abcdef01',
    stage: {
      baseLayout: 'glass',
      atmosphere: 'cyber-grid',
      motionStyle: 'pulse',
      tempoSec: 1.8,
      surfaceOpacity: 0.76,
      cardBlur: 14,
      topoEdgeStyle: 'dashed',
      topologyAccent: 'spectrum',
    },
  })
  assert.equal(cfg.stage.atmosphere, 'cyber-grid')
  assert.equal(cfg.stage.tempoSec, 1.8)
  assert.equal(cfg.stage.surfaceOpacity, 0.76)

  const css = buildCustomSkinCss(cfg)
  assert.match(css, /\.dnb-panel\.cui-v3-host\[data-dnb-skin="custom"\] \.cui-root\.c4-root\[data-cui-theme\]/)
  assert.match(css, /--c4-accent:/)
  assert.match(css, /--c4-tempo:\s*1\.8s;/)
  assert.match(css, /--c4-sky:\s*linear-gradient/)
  assert.match(css, /stroke-dasharray:\s*5 4;/)
  assert.match(css, /background-color:\s*transparent\s*!important;/)
  assert.match(css, /backdrop-filter:\s*blur\(14px\)/)

  const bundle = cuiDiyBuildSkinBundle({}, cfg)
  assert.equal(bundle.schema, 'custom-skin-v1')
  assert.equal(bundle.stage?.atmosphere, 'cyber-grid')
  assert.equal(bundle.bgMediaType, 'video')

  const diySrc = fs.readFileSync(path.join(PKG, 'src/client/components/modals/theme-diy.js'), 'utf8')
  assert.match(diySrc, /'data-diy-mode':\s*'hub'/)
  assert.match(diySrc, /data-cui-diy-stage-controls/)
  assert.match(diySrc, /useDiyCommunityHub/)

  // Video wallpaper regression: blob:file:///, auto atmosphere clear, translucent panes, drop takeover, preview guard
  const { sanitizeCustomImageUrl } = await import('../src/client/custom-theme.js')
  assert.equal(
    sanitizeCustomImageUrl('blob:file:///12345678-1234-1234-1234-1234567890ab'),
    'blob:file:///12345678-1234-1234-1234-1234567890ab',
  )
  const autoVideoCss = buildCustomSkinCss({
    ...cfg,
    stage: { ...cfg.stage, atmosphere: 'auto' },
  })
  assert.match(autoVideoCss, /--c4-stage-pane-bg:/)
  assert.match(autoVideoCss, /--c4-sky:\s*none;/)
  assert.match(autoVideoCss, /\.dnb-panel\[data-dnb-skin="custom"\] > \.dnb-bg-video/)
  assert.match(autoVideoCss, /:is\(\.c4-page-chat, \.c4-page-stage\)\s*\{\s*background:\s*var\(--c4-stage-pane-bg\)\s*!important;/)
  assert.match(diySrc, /extractDroppedMediaFile/)
  assert.match(diySrc, /stopPropagation\(\)/)
  assert.match(diySrc, /\(\?:image\|video\)\\\//)
  const panelSrc = fs.readFileSync(path.join(PKG, 'src/client/components/Panel.js'), 'utf8')
  assert.match(panelSrc, /effectiveSkin/)
  assert.match(panelSrc, /onCanPlay/)
  assert.match(panelSrc, /onLoadedData/)
  const transportSrc = fs.readFileSync(path.join(PKG, 'src/client/api/transport.js'), 'utf8')
  assert.match(transportSrc, /store\.customThemeModalOpen \|\| store\.diyPreviewCustom/)
})

test('C4LiveTopology replaces floating tips and bottom bars with ports, tri-layer energy flow, and non-freezing motion sampling', async () => {
  const visualsSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/stage-visuals.js'), 'utf8')
  const stageCss = [
    fs.readFileSync(path.join(PKG, 'src/client/simple/styles/stage.js'), 'utf8'),
    fs.readFileSync(path.join(PKG, 'src/client/simple/styles/stage-extras.js'), 'utf8'),
  ].join('\n')
  const homeSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/home.js'), 'utf8')

  // Removed floating chevrons and bottom double-line artifacts
  assert.doesNotMatch(visualsSrc, /c4-tip/)
  assert.doesNotMatch(visualsSrc, /c4-role-mark/)
  assert.doesNotMatch(stageCss, /\.c4-tip\b/)
  assert.doesNotMatch(stageCss, /\.c4-role-mark\b/)

  // New port anchors, core light packet, pill tags, rotating hub arc, and active node beacon
  for (const cls of ['c4-topo-port', 'c4-transit-core', 'c4-route-pill', 'c4-topo-hub-arc', 'c4-node-live-dot', 'c4-node-live-halo']) {
    assert.ok(visualsSrc.includes(cls), `stage-visuals.js must include ${cls}`)
    assert.ok(stageCss.includes(`.${cls}`), `stage.js must style .${cls}`)
  }

  // Lead running signal & hubBusy coverage
  assert.match(visualsSrc, /const leadSignal = l\.chief \? 'control' : \(l\.lead \? 'working' : ''\)/)
  assert.match(visualsSrc, /const hubBusy = Boolean\(snap\.links\.chief \|\| \(snap\.busy && !snap\.waitingUser\)\)/)

  // Removed animation-killing override and thick 5px glass edge
  assert.doesNotMatch(stageCss, /\.c4-link \.c4-topo-edge\.is-active\s*\{\s*stroke-dasharray:\s*none;\s*animation:\s*none;/)
  assert.doesNotMatch(stageCss, /data-cui-theme="glass"\]\s*\.c4-link\s*\.c4-topo-edge\.is-active\s*\{\s*stroke-width:\s*5;/)
  assert.match(stageCss, /@keyframes c4-transit\s*\{\s*from\s*\{\s*stroke-dashoffset:\s*0;\s*\}\s*to\s*\{\s*stroke-dashoffset:\s*-100;\s*\}\s*\}/)
  assert.match(stageCss, /@keyframes c4-topo-ripple/)
  assert.match(stageCss, /@keyframes c4-node-beacon/)
  assert.match(stageCss, /@keyframes c4-hub-breathe/)

  // FPS sampler settles before first check and retries gracefully instead of permanently freezing on mount jank
  assert.match(homeSrc, /root\.dataset\.motion = 'smooth'[\s\S]*?settleTimer = setTimeout\(sample, 450\)/)
  assert.match(homeSrc, /recoverTimer = setTimeout\(sample, 3500\)/)
  assert.match(homeSrc, /if \(\+\+count === 8\) return finish\(good >= 3\)/)

  // Center vertical route tag (e.g. 协调) renders in top layer symmetrically centered on x=180 with generous clearance
  const { C4LiveTopology } = await import('../src/client/simple/stage-visuals.js')
  const { deriveSimpleConsoleState } = await import('../src/client/simple/console-state.js')
  const activeSnap = deriveSimpleConsoleState({
    view: {
      sessionId: 's-topo-tag',
      secBusy: true,
      chiefMeta: { sessionEnabled: true, activeWork: { id: 'w1', kind: 'ask', label: '调度中' } },
      secView: {},
    },
    board: { tasks: [] },
  })
  const topo = C4LiveTopology({
    view: { sessionId: 's-topo-tag', chiefMeta: { sessionEnabled: true }, secView: {} },
    board: { tasks: [] },
    consoleState: activeSnap,
    v3Theme: 'prism',
  })
  const flatten = n => (!n || typeof n !== 'object') ? [] : (Array.isArray(n) ? n.flatMap(flatten) : [n, ...flatten(n.props?.children)])
  const textOf = n => (n == null || n === false) ? '' : (typeof n === 'string' || typeof n === 'number' ? String(n) : Array.isArray(n) ? n.map(textOf).join('') : textOf(n.props?.children))
  const svg = flatten(topo).find(n => n.type === 'svg' && n.props?.className === 'c4-topo-svg')
  assert.ok(svg, 'topology svg must exist')
  const svgChildren = Array.isArray(svg.props.children) ? svg.props.children.flat().filter(Boolean) : []
  const hubIdx = svgChildren.findIndex(c => String(c.props?.className || '').includes('c4-topo-hub'))
  const tagLayerIdx = svgChildren.findIndex(c => c.props?.className === 'c4-route-tags-layer')
  assert.ok(hubIdx >= 0 && tagLayerIdx > hubIdx, 'route tags layer must render above c4-topo-hub')
  const coordTag = flatten(svgChildren[tagLayerIdx]).find(n => n.props?.className === 'c4-route-tag' && textOf(n).includes('协调'))
  assert.ok(coordTag, 'active center vertical edge must render 协调 tag')
  const coordRect = flatten(coordTag).find(n => n.type === 'rect' && n.props?.className === 'c4-route-pill')
  const centerX = Number(coordRect.props.x) + Number(coordRect.props.width) / 2
  assert.equal(centerX, 180, `协调 pill must center symmetrically on x=180, got ${centerX}`)
  assert.ok(Number(coordRect.props.y) >= 48 && Number(coordRect.props.y) + Number(coordRect.props.height) <= 74, `协调 pill must sit cleanly between lead (y=41) and hub ring (y=79), got y=${coordRect.props.y}..${Number(coordRect.props.y) + Number(coordRect.props.height)}`)
  assert.match(stageCss, /\.c4-topo-hub-arc\s*\{[^}]*transform-origin:\s*180px 114px/)
  assert.match(stageCss, /\.c4-orbit\s*\{[^}]*transform-origin:\s*180px 114px/)
})

test('ResultCard adds checklist execution, smart select-recommended tools, and compact option-list actions without breaking plain reports', async () => {
  const {
    ResultCard,
    c4ResultRecommendedIds,
    c4ResultIsOptionList,
    c4ResultBuildSelectionPrompt,
  } = await import('../src/client/simple/result-card.js')

  const walk = (n, out = []) => {
    if (!n) return out
    if (Array.isArray(n)) { n.forEach(c => walk(c, out)); return out }
    if (typeof n === 'object') {
      out.push(n)
      if (n.props?.children) walk(n.props.children, out)
    }
    return out
  }
  const textOf = n => {
    if (n == null || n === false) return ''
    if (typeof n === 'string' || typeof n === 'number') return String(n)
    if (Array.isArray(n)) return n.map(textOf).join('')
    if (typeof n === 'object') {
      if (typeof n.type === 'function') return textOf(n.type(n.props || {}))
      if (n.props?.children !== undefined) return textOf(n.props.children)
    }
    return ''
  }

  // Reproduces screenshot: DSH-Data 死产物候选清单
  const checklistSpec = {
    title: 'DSH-Data 死产物候选清单',
    columns: ['名称', '类别', '占用(MB估)', '建议'],
    rows: [
      ['doc-*.js 文档生成脚本', '脚本', 0.04, '建议删'],
      ['.tmp / .trash', '缓存目录', 0.2, '建议删'],
      ['01-Projects / 02-Artifacts', '正式目录', 0, '保留'],
    ],
    views: ['table'],
    number: '占用(MB估)',
    filter: '',
    check: true,
    total: true,
    format: 'html',
  }
  assert.deepEqual(c4ResultRecommendedIds(checklistSpec), [0, 1])
  const prompt = c4ResultBuildSelectionPrompt(checklistSpec, [0, 1], { mode: 'apply' })
  assert.match(prompt, /已勾选 2 \/ 3 项/)
  assert.match(prompt, /doc-\*\.js/)
  assert.match(prompt, /未勾选的 1 项.*01-Projects.*保持原样\/跳过不动/)

  const checkTree = ResultCard({
    output: { sid: 's-chk', id: 1, version: 1, spec: checklistSpec, state: { selected: [0, 1] } },
    onApplySelection: () => {},
  })
  const checkNodes = walk(checkTree)
  const checkPrimary = checkNodes.find(n => n.props?.className === 'out-row out-primary-bar')
  assert.ok(checkPrimary)
  const checkBtns = walk(checkPrimary).filter(n => n.type === 'button').map(n => textOf(n).trim())
  assert.deepEqual(checkBtns, ['按已选执行 (2)', '带上已选追问', '修改', '导出'])
  const toolsBar = checkNodes.find(n => n.props?.className === 'out-check-tools')
  assert.ok(toolsBar, 'checklist must render quick selection tools')
  const toolLabels = walk(toolsBar).filter(n => n.type === 'button').map(n => textOf(n).trim())
  assert.deepEqual(toolLabels, ['全选', '反选', '按建议选'])

  // Non-checkbox option list keeps primary bar strictly ['修改', '导出'] and renders .out-option-bar below
  const optionSpec = {
    title: '迁移方案候选清单',
    columns: ['方案', '风险', '耗时'],
    rows: [
      ['方案 A：渐进迁移', '低', '2 天'],
      ['方案 B：一次性切换', '高', '0.5 天'],
    ],
    views: ['table'],
    number: '',
    filter: '',
    check: false,
    total: false,
    format: 'md',
  }
  assert.equal(c4ResultIsOptionList(optionSpec), true)
  const optNodes = walk(ResultCard({ output: { sid: 's-opt', id: 2, version: 1, spec: optionSpec } }))
  const optPrimary = optNodes.find(n => n.props?.className === 'out-row out-primary-bar')
  assert.deepEqual(walk(optPrimary).filter(n => n.type === 'button').map(n => textOf(n).trim()), ['修改', '导出'])
  assert.ok(optNodes.some(n => n.props?.className === 'out-row out-option-bar'))

  // Plain report stays clean without .out-option-bar
  const plainSpec = {
    title: '测试报告',
    columns: ['项目', '金额'],
    rows: [['甲', 100]],
    views: ['table'],
    number: '金额',
    filter: '',
    check: false,
    total: true,
    format: 'html',
  }
  assert.equal(c4ResultIsOptionList(plainSpec), false)
  const plainNodes = walk(ResultCard({ output: { sid: 's-pln', id: 3, version: 1, spec: plainSpec } }))
  assert.ok(!plainNodes.some(n => n.props?.className === 'out-row out-option-bar'))

  const rcSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/result-card.js'), 'utf8')
  assert.doesNotMatch(rcSrc, /预览/)
  assert.doesNotMatch(rcSrc, /#[0-9a-fA-F]{3,8}\b/)
  assert.doesNotMatch(rcSrc, /\brgba?\s*\(/i)
})

test('host pending interactions (CUA app approval, tool approval, plan review, question) report to Chief and settle synchronously', async () => {
  const {
    c4HostSummarizeInteraction,
    c4HostSyncSessionStatusMap,
    c4HostActInteraction,
  } = await import('../src/client/simple/host-interactions.js')
  const { deriveSimpleConsoleState } = await import('../src/client/simple/console-state.js')
  const { aggregateSimpleDecisions, SimpleDecisionStrip } = await import('../src/client/simple/progress.js')

  const calls = []
  const cuaLive = {
    kind: 'question',
    key: 'q-cua-1',
    questions: [{
      id: 'perm-1',
      question: 'Allow controlling WeChat?',
      detail: 'Click and type inside WeChat window.',
      options: [{ label: 'Allow once' }, { label: 'Always allow' }, { label: 'Reject' }],
      intent: {
        kind: 'approval',
        approve: 'Allow once',
        reject: 'Reject',
        always: 'Always allow',
        subject: { name: '微信' },
        display: {
          question: { en: 'Allow controlling WeChat?', zh: '允许操控「微信」吗？' },
          detail: { en: 'Click and type inside WeChat window.', zh: '将允许点击与输入操作' },
          approve: { en: 'Allow once', zh: '允许本次' },
        },
      },
    }],
    snapshot: () => ({ closed: false, channel: 'waterfall' }),
    answer: async ans => { calls.push({ type: 'cua', ans }) },
  }
  const toolLive = {
    kind: 'approval',
    key: 'apr-1',
    toolName: 'bash',
    callId: 'call-9',
    displayReason: { en: 'Run rm command', zh: '需要执行清理命令' },
    answerable: true,
    answer: async dec => { calls.push({ type: 'approval', dec }) },
  }
  const settledReview = {
    kind: 'question',
    key: 'q-old',
    review: [{ id: 'x', selected: ['A'] }],
    questions: [{ id: 'x', question: 'Old?', options: [{ label: 'A' }] }],
    snapshot: () => ({ closed: false, channel: 'waterfall' }),
  }
  const closedCard = {
    kind: 'question',
    key: 'q-closed',
    questions: [{ id: 'y', question: 'Closed?', options: [{ label: 'A' }] }],
    snapshot: () => ({ closed: true, channel: 'none' }),
  }

  assert.equal(c4HostSummarizeInteraction('s1', settledReview), null, 'settled review card must not trigger prompt')
  assert.equal(c4HostSummarizeInteraction('s1', closedCard), null, 'closed/channel-none card must not trigger prompt')

  const statusMap = new Map([
    ['s-main', { pendingInteraction: cuaLive }],
    ['s-other', { pendingInteraction: toolLive }],
  ])
  const summaries = c4HostSyncSessionStatusMap(statusMap)
  assert.equal(summaries['s-main'].uiKind, 'cua_approval')
  assert.equal(summaries['s-main'].subjectName, '微信')
  assert.equal(summaries['s-main'].title, '允许操控「微信」吗？')
  assert.equal(summaries['s-other'].uiKind, 'approval')
  assert.equal(summaries['s-other'].detail, '需要执行清理命令')

  // State & decisions prioritize current host interaction above safety guard reminder and surface other sessions
  const view = {
    sessionId: 's-main',
    chiefMeta: { sessionEnabled: true, safetyGuardReminder: { disabled: true } },
    secView: {},
    hostPendingInteractions: summaries,
  }
  const snap = deriveSimpleConsoleState({ view, board: { tasks: [] } })
  assert.equal(snap.waitingUser, true)
  assert.equal(snap.phase, 'waiting_user')
  assert.match(snap.caption, /微信/)

  const decisions = aggregateSimpleDecisions({ view, board: { tasks: [] } })
  assert.equal(decisions[0].kind, 'host_interaction')
  assert.equal(decisions[0].badge, '电脑操控授权')
  assert.ok(decisions.some(d => d.kind === 'host_interaction_other' && d.targetSessionId === 's-other'))

  const textOf = n => {
    if (n == null || n === false) return ''
    if (typeof n === 'string' || typeof n === 'number') return String(n)
    if (Array.isArray(n)) return n.map(textOf).join('')
    if (typeof n === 'object') {
      if (typeof n.type === 'function') return textOf(n.type(n.props || {}))
      if (n.props?.children !== undefined) return textOf(n.props.children)
    }
    return ''
  }
  const rendered = textOf(SimpleDecisionStrip({ items: decisions, view }))
  assert.match(rendered, /电脑操控授权/)
  assert.match(rendered, /微信/)
  assert.match(rendered, /允许本次/)
  assert.match(rendered, /始终允许/)
  assert.match(rendered, /拒绝/)
  assert.match(rendered, /去主对话查看/)

  // Answering settles the live host objects directly with exact protocol payloads
  const r1 = await c4HostActInteraction('s-main', 'q-cua-1', { answers: [{ id: 'perm-1', selected: ['Allow once'] }] })
  assert.equal(r1.ok, true)
  assert.deepEqual(calls[0], { type: 'cua', ans: { answers: [{ id: 'perm-1', selected: ['Allow once'] }] } })

  const r2 = await c4HostActInteraction('s-other', 'apr-1', { decision: 'allowed-once' })
  assert.equal(r2.ok, true)
  assert.deepEqual(calls[1], { type: 'approval', dec: 'allowed-once' })

  c4HostSyncSessionStatusMap(null)
  const entrySrc = fs.readFileSync(path.join(PKG, 'src/client/entry.js'), 'utf8')
  assert.match(entrySrc, /mountHostUiSessionBridge\(ctx\)/)
  const hostSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/host-interactions.js'), 'utf8')
  assert.match(hostSrc, /ctx\.inject\(\['uiSession'\]/)
  assert.doesNotMatch(hostSrc, /#[0-9a-fA-F]{3,8}\b/)
  assert.doesNotMatch(hostSrc, /\brgba?\s*\(/i)
})

test('switching sessions preserves active Chief runs, result books, and checklist state without blank-pruning data loss', async () => {
  const { createHash } = await import('node:crypto')
  const prevHome = process.env.DSH_HOME
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-switch-keep-'))
  process.env.DSH_HOME = tmpHome
  fs.mkdirSync(path.join(tmpHome, 'chief', 'results'), { recursive: true })
  try {
    const state = await import('../src/server/core/chief-state.js')
    const { handleChiefAsk } = await import('../src/server/core/api-handlers-chief.js')
    const { deriveSimpleConsoleState } = await import('../src/client/simple/console-state.js')

    const freshSid = 'sess-fresh-with-book'
    const oldBookSid = 'sess-old-with-book'
    const oldEmptySid = 'sess-old-empty'
    const blankSessions = new Map([
      [freshSid, { id: freshSid, blank: true, seq: 2, turns: 0, lastPromptAt: 0 }],
      [oldBookSid, { id: oldBookSid, blank: true, seq: 2, turns: 0, lastPromptAt: 0 }],
      [oldEmptySid, { id: oldEmptySid, blank: true, seq: 2, turns: 0, lastPromptAt: 0 }],
    ])
    const rt = {
      get: key => key === 'sessions' ? { get: id => blankSessions.get(id) || null, list: () => [...blankSessions.values()] } : null,
    }
    const seedChat = (sid, ts) => {
      state.mutateChiefState(s => {
        const ws = state.ensureWorkspace(s, sid)
        ws.chat = [
          { id: 'u1', role: 'user', text: '清理过时产物', at: ts },
          { id: 'c1', role: 'chief', kind: 'qa', text: '已生成清理清单', at: ts + 1 },
        ]
      })
    }
    const oldTs = state.CHIEF_SERVER_BOOT_AT - 120_000
    const freshTs = state.CHIEF_SERVER_BOOT_AT + 10_000
    seedChat(freshSid, freshTs)
    seedChat(oldBookSid, oldTs)
    seedChat(oldEmptySid, oldTs)

    // Persist a result book for oldBookSid so even pre-boot sessions with deliverables are preserved
    const bookHash = createHash('sha256').update(oldBookSid).digest('hex')
    fs.writeFileSync(path.join(tmpHome, 'chief', 'results', bookHash + '.json'), JSON.stringify({
      sid: oldBookSid,
      books: [{ id: 'b-1', head: 1, versions: [{ spec: { title: '清理清单' } }] }],
    }))

    // 1) reset_chat onlyIfBlank:true keeps fresh session and session with result book, clears old empty slot
    const invokeLeave = async sid => {
      let out
      await handleChiefAsk({
        runtime: rt,
        requirePost: () => true,
        readBody: async () => ({ session: sid, quickAction: 'reset_chat', onlyIfBlank: true }),
        resolveRootSessionId: s => s,
        boardFileFor: s => path.join(tmpHome, 'chief', s + '.board.json'),
        boardForSession: () => ({ tasks: [], bounds: { allowed: [], forbidden: [], notes: [] } }),
        markSessionActivated: () => {},
        makeChiefDeps: () => ({}),
        sendJson: (_, status, value) => { out = { status, value } },
      }, {}, {})
      return out
    }
    assert.equal((await invokeLeave(freshSid)).value.cleared, false)
    assert.equal((await invokeLeave(oldBookSid)).value.cleared, false)
    assert.equal(state.loadChiefState().workspaces[oldBookSid].chat.length, 2)
    assert.equal((await invokeLeave(oldEmptySid)).value.cleared, true)
    assert.equal(state.loadChiefState().workspaces[oldEmptySid].chat.length, 0)

    // 2) Default background sweepStaleBlankWorkspaces leaves fresh/book sessions untouched
    seedChat(oldEmptySid, oldTs)
    const sweepRes = state.sweepStaleBlankWorkspaces(rt, { excludeRootId: 'other-sid' })
    assert.ok(!sweepRes.swept.includes(freshSid))
    assert.ok(!sweepRes.swept.includes(oldBookSid))
    assert.ok(sweepRes.swept.includes(oldEmptySid))

    // 3) Backend chief/ask tracks activeWork & console-state reflects non-compaction activeWork as busy
    const apiHandlerSrc = fs.readFileSync(path.join(PKG, 'src/server/core/api-handlers-chief.js'), 'utf8')
    assert.match(apiHandlerSrc, /beginChiefActiveWork\(root,\s*\{\s*kind:\s*'ask'/)
    assert.match(apiHandlerSrc, /endChiefActiveWork\(root,\s*askWorkId\)/)
    const viewSrc = fs.readFileSync(path.join(PKG, 'src/server/core/chief-view.js'), 'utf8')
    assert.match(viewSrc, /sweepStaleBlankWorkspaces\([\s\S]*?forceOtherBlank:\s*false/)

    const busySnap = deriveSimpleConsoleState({
      view: {
        sessionId: freshSid,
        secBusy: false,
        chiefMeta: { sessionEnabled: true, activeWork: { id: 'cwork-1', kind: 'ask', label: '参谋长正在处理你的请求…' } },
        secView: {},
      },
      board: { tasks: [] },
    })
    assert.equal(busySnap.busy, true)
    assert.equal(busySnap.links.chief, true)

    // 4) Client adoptSession A -> B -> A preserves A's in-flight request & checklist selection without leaking into B
    const { store, patch, runtimeRefs, rememberSessionOutput, clearSessionOutput } = await import('../src/client/store.js')
    const { adoptSession } = await import('../src/client/api.js')
    const origFetch = globalThis.fetch
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ ok: true }) })
    try {
      patch({ sessionId: 'sess-A', c4Output: null, secBusy: false, secPendingPrompt: null })
      const outA = { sid: 'sess-A', id: 101, spec: { title: '清理清单' }, state: { selected: [0, 2] } }
      rememberSessionOutput('sess-A', outA)
      runtimeRefs.inFlightAskBySession.set('sess-A', { reqId: 'req-A', text: '帮我清理旧文件', startedAt: 12345, quickAction: '' })

      adoptSession('main', 'sess-B')
      assert.equal(store.sessionId, 'sess-B')
      assert.equal(store.c4Output, null, 'session B must not see session A checklist')
      assert.equal(store.secBusy, false, 'session B must not inherit session A busy flag')

      adoptSession('main', 'sess-A')
      assert.equal(store.sessionId, 'sess-A')
      assert.deepEqual(store.c4Output?.state?.selected, [0, 2], 'returning to A must restore checklist selection')
      assert.equal(store.secBusy, true, 'returning to A must restore in-flight busy state')
      assert.equal(store.secPendingPrompt?.text, '帮我清理旧文件')

      clearSessionOutput('sess-A')
      runtimeRefs.inFlightAskBySession.delete('sess-A')
    } finally {
      globalThis.fetch = origFetch
    }
  } finally {
    if (prevHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prevHome
    fs.rmSync(tmpHome, { recursive: true, force: true })
  }
})

test('pure-Chief turn derives non-zero elapsed time and topology unifies delivered wording', async () => {
  const { deriveSimpleConsoleState } = await import('../src/client/simple/console-state.js')
  const { C4LiveTopology } = await import('../src/client/simple/stage-visuals.js')
  const t0 = 1_700_000_000_000
  const pureSnap = deriveSimpleConsoleState({
    view: {
      sessionId: 's-pure-1',
      secBusy: false,
      chiefMeta: { sessionEnabled: true },
      secView: {
        chat: [
          { id: 'u1', role: 'user', text: '清理死产物候选清单', at: t0 },
          { id: 'c1', role: 'chief', text: '已整理 15 项候选。', at: t0 + 18_000 },
        ],
      },
    },
    board: { tasks: [] },
    output: { sid: 's-pure-1', id: 1, version: 1, book: { id: 'b1' }, spec: { title: '候选清单', columns: ['项'], rows: [['a']] } },
  })
  assert.equal(pureSnap.timing.elapsedAnchor, t0)
  assert.equal(pureSnap.timing.elapsedEnd, t0 + 18_000)

  const subSecSnap = deriveSimpleConsoleState({
    view: {
      sessionId: 's-pure-2',
      secBusy: false,
      chiefMeta: { sessionEnabled: true },
      secView: {
        chat: [
          { id: 'u1', role: 'user', text: '快答', at: t0 },
          { id: 'c1', role: 'chief', text: '好。', at: t0 + 120 },
        ],
      },
    },
    board: { tasks: [] },
  })
  assert.ok(subSecSnap.timing.elapsedEnd - subSecSnap.timing.elapsedAnchor >= 1000, 'sub-second pure-Chief turn floors to >=1s')

  const blankSnap = deriveSimpleConsoleState({
    view: { sessionId: 's-blank', secBusy: false, chiefMeta: { sessionEnabled: true }, secView: { chat: [] } },
    board: { tasks: [] },
  })
  assert.equal(blankSnap.timing.elapsedAnchor, 0)

  const topoTree = C4LiveTopology({
    view: { sessionId: 's-pure-1', chiefMeta: { sessionEnabled: true }, secView: {} },
    board: { tasks: [] },
    consoleState: pureSnap,
    v3Theme: 'class',
  })
  const textOf = n => {
    if (n == null || n === false) return ''
    if (typeof n === 'string' || typeof n === 'number') return String(n)
    if (Array.isArray(n)) return n.map(textOf).join('')
    if (n && typeof n.props === 'object') return textOf(n.props.children)
    return ''
  }
  const topoText = textOf(topoTree)
  assert.match(topoText, /已交付/, 'topology deliver node must match ResultCard 已交付 wording')
  assert.doesNotMatch(topoText, /已就绪/)
})

test('ResultCard supports Shift-range row selection, custom meter, and modal expand without forbidden preview text', async () => {
  const { ResultCard, c4ResultToggleRange } = await import('../src/client/simple/result-card.js')
  assert.deepEqual(c4ResultToggleRange([0, 1, 2, 3], [], null, 1, false), [1])
  assert.deepEqual(c4ResultToggleRange([0, 1, 2, 3], [0], 0, 2, true), [0, 1, 2])
  assert.deepEqual(c4ResultToggleRange([0, 1, 2, 3], [0, 1, 2, 3], 2, 0, true), [3])
  assert.deepEqual(c4ResultToggleRange([0, 1, 2, 3], [1], 99, 2, true), [1, 2])

  const walk = node => {
    if (!node || typeof node !== 'object') return []
    if (Array.isArray(node)) return node.flatMap(walk)
    return [node, ...walk(node.props?.children)]
  }
  const textOf = n => {
    if (n == null || n === false) return ''
    if (typeof n === 'string' || typeof n === 'number') return String(n)
    if (Array.isArray(n)) return n.map(textOf).join('')
    if (n && typeof n.props === 'object') return textOf(n.props.children)
    return ''
  }

  const checkOut = {
    sid: 's-rc-1',
    id: 7,
    version: 1,
    book: { id: 'b-rc-1', head: 1, revision: 1, history: [{ version: 1, parent: 0, title: '清理清单', at: Date.now() }] },
    spec: {
      title: '清理清单',
      columns: ['路径', '建议'],
      rows: [['a.tmp', '建议删'], ['b.tmp', '建议删'], ['keep.md', '保留']],
      views: ['table'],
      check: true,
      total: false,
      format: 'html',
    },
    state: { selected: [0] },
  }
  const checkNodes = walk(ResultCard({ output: checkOut }))
  assert.ok(checkNodes.some(n => n.props?.['data-action'] === 'expand'), 'ResultCard header must offer expand button')
  assert.ok(checkNodes.some(n => n.type === 'dialog' && n.props?.className === 'c4-out-dialog'), 'ResultCard must mount c4-out-dialog')
  assert.ok(checkNodes.some(n => n.props?.className === 'out-check-meter' && n.props?.role === 'progressbar'), 'checklist bar must use custom themed progressbar meter')
  const checkRows = checkNodes.filter(n => n.type === 'tr' && n.props?.['data-checkable'] === '1')
  assert.equal(checkRows.length, 3)
  assert.equal(checkRows[0].props['data-checked'], '1')
  assert.equal(checkRows[1].props['data-checked'], '0')

  const plainOut = {
    ...checkOut,
    id: 8,
    spec: { ...checkOut.spec, title: '纯报表', check: false },
    state: {},
  }
  const plainNodes = walk(ResultCard({ output: plainOut }))
  const primaryBar = plainNodes.find(n => n.props?.className === 'out-row out-primary-bar')
  assert.deepEqual(
    walk(primaryBar).filter(n => n.type === 'button').map(n => textOf(n).trim()),
    ['修改', '导出'],
  )

  const rcSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/result-card.js'), 'utf8')
  assert.doesNotMatch(rcSrc, /预览/)
})

test('Full-Page splitter clamp, waiting Live Ticker/nudges, chat deliver anchor dedup, and Workpack 3 style hygiene', async () => {
  const { c4ClampSplitPct, SimpleConversation } = await import('../src/client/simple/home.js')
  const { C4LiveActivityFeed } = await import('../src/client/simple/stage-visuals.js')
  const { simpleStyle } = await import('../src/client/simple/style.js')
  const { ChiefTab } = await import('../src/client/tabs/chief.js')

  assert.equal(c4ClampSplitPct(10), 32)
  assert.equal(c4ClampSplitPct(90), 68)
  assert.equal(c4ClampSplitPct(NaN), 48)
  assert.equal(c4ClampSplitPct(54.3), 54.3)

  const walk = node => {
    if (!node || typeof node !== 'object') return []
    if (Array.isArray(node)) return node.flatMap(walk)
    return [node, ...walk(node.props?.children)]
  }
  const textOf = n => {
    if (n == null || n === false) return ''
    if (typeof n === 'string' || typeof n === 'number') return String(n)
    if (Array.isArray(n)) return n.map(textOf).join('')
    if (n && typeof n.props === 'object') return textOf(n.props.children)
    return ''
  }

  const busyLiveNodes = walk(C4LiveActivityFeed({
    view: {
      sessionId: 's-live',
      secBusy: true,
      chiefMeta: {
        sessionEnabled: true,
        liveToolActivity: { running: true, lastTool: 'read_file', startedAt: Date.now() - 33_000 },
      },
      secView: {},
    },
    board: { tasks: [] },
    embedded: true,
    compact: true,
    overview: true,
    onInspect: () => {},
    onQuickPrompt: () => {},
  }))
  assert.ok(busyLiveNodes.some(n => n.type === 'button' && String(n.props?.className || '').includes('c4-live-pulse-bar')), 'overview busy ticker must be clickable')
  assert.ok(busyLiveNodes.some(n => n.props?.className === 'c4-live-nudges'), 'overview busy mode must surface mid-run nudge chips')
  const tickerButton = busyLiveNodes.find(n => n.type === 'button' && n.props?.className?.includes('c4-live-pulse-bar'))
  assert.equal(tickerButton.props.role, undefined)
  assert.ok(busyLiveNodes.some(n => n.props?.className === 'c4-live-pulse-text' && n.props.role === 'status'))
  const tickerTimeNode = busyLiveNodes.find(n => n.props?.className === 'c4-live-pulse-time')
  assert.ok(tickerTimeNode && /3\ds/.test(textOf(tickerTimeNode)), `overview live ticker must show real elapsed seconds, got ${textOf(tickerTimeNode)}`)
  assert.ok(!busyLiveNodes.some(n => n.type === 'button' && textOf(n).includes('快捷指令')), 'busy overview must not render redundant 快捷指令 toggle while nudge chips are visible')
  const stageVisualsSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/stage-visuals.js'), 'utf8')
  assert.ok(!stageVisualsSrc.includes('if (embedded || !snap.busy)'), 'embedded overview mode must tick elapsed timer during busy runs')

  // Full-Page SimpleConversation includes draggable splitter
  const homeNodes = walk(SimpleConversation({
    view: { sessionId: 's-page', chiefMeta: { sessionEnabled: true }, secView: { chat: [{ id: 'u1', role: 'user', text: '测试' }] } },
    board: { tasks: [] },
    team: null,
    output: null,
    v3Theme: 'slate',
    isPage: true,
    displayedTurns: [{ id: 't1', question: { text: '测试' }, replies: [] }],
    feed: { type: 'div', props: { children: 'ok' } },
    composer: null,
  }))
  assert.ok(homeNodes.some(n => n.props?.className === 'c4-page-splitter' && n.props?.role === 'separator'))

  const nativePage = (lead, options = {}) => walk(SimpleConversation({
    view: { sessionId: 's-native', chiefMeta: { sessionEnabled: true }, secView: { sessionId: 's-native', liveConversations: [lead] } },
    board: { tasks: [] }, isPage: true, v3Theme: 'slate', displayedTurns: [], feed: null, composer: null, ...options,
  }))
  const lead = { kind: 'lead', status: 'running', recentAssistants: ['第一步', '已核对文件'] }
  const nativeNodes = nativePage(lead)
  const preview = nodes => nodes.find(n => n.props?.['data-c4-native-reply'])
  assert.match(textOf(preview(nativeNodes)), /已核对文件/)
  assert.ok(nativeNodes.some(n => n.props?.['data-c4-open-lead']))
  assert.ok(preview(nativePage({ ...lead, status: 'idle' })), 'keep the last reply when the main chat finishes')
  assert.ok(!preview(nativePage({ ...lead, sessionId: 'old' })))
  assert.ok(!preview(nativePage({ ...lead, stale: true })))
  assert.ok(!preview(nativePage({ ...lead, recentAssistants: ['- 【隔夜冷压】#arch-123'] })))
  assert.ok(!preview(nativePage(lead, { feed: { type: 'div', props: { children: '已有回复' } } })))

  const unansweredTurn = { question: { text: '核对附件' }, replies: [] }
  const feedOptions = {
    feed: { type: 'div', props: { children: '核对附件' } },
    displayedTurns: [unansweredTurn], allTurns: [unansweredTurn],
  }
  const answeredLead = { ...lead, lastUser: '核对附件', repliedToLastUser: true }
  assert.ok(preview(nativePage(answeredLead, feedOptions)))
  assert.ok(!preview(nativePage({ ...answeredLead, lastUser: '其他任务' }, feedOptions)))
  assert.ok(!preview(nativePage({ ...answeredLead, repliedToLastUser: false }, feedOptions)))
  assert.ok(!preview(nativePage({ ...answeredLead, repliedToLastUser: false })))
  assert.ok(!preview(nativePage({ ...lead, lastUser: '核对附件' }, feedOptions)))
  assert.ok(!preview(nativePage(answeredLead, { ...feedOptions, allTurns: [unansweredTurn, unansweredTurn] })))
  assert.ok(!preview(nativePage(answeredLead, { ...feedOptions, displayedTurns: [{ ...unansweredTurn, replies: [{ text: '已有回复' }] }] })))
  const history = Array.from({ length: 200 }, (_, i) => ({ question: { text: String(i) }, replies: [] }))
  const longPage = nativePage(answeredLead, { ...feedOptions, allTurns: [...history, unansweredTurn] })
  assert.ok(preview(longPage))
  assert.ok(!longPage.some(n => n.props?.title === '定位到原文'), 'collapsed history does not mount hundreds of jump buttons')
  const staleView = { sessionId: 'next', chiefMeta: { sessionEnabled: true }, secView: { sessionId: 's-native', liveConversations: [answeredLead] } }
  const stalePage = nativePage(answeredLead, { ...feedOptions, view: staleView })
  assert.ok(!preview(stalePage) && !stalePage.some(n => n.props?.children === '核对附件'))
  const done = nativePage({ ...answeredLead, status: 'idle' }, { board: { tasks: [{ id: 't1', title: '核对附件', status: 'done' }] } })
  assert.ok(done.some(n => n.type === 'details' && n.props?.className === 'c4-process' && !n.props.open))
  assert.ok(nativeNodes.some(n => n.type === 'details' && n.props?.className === 'c4-process' && n.props.open))

  // ChiefTab micro-header & deliverable anchor chip respect outputAlreadyOpen deduplication
  const mkView = openOut => ({
    sessionId: 's-chat-1',
    chiefMeta: { sessionEnabled: true, chiefName: '小参谋' },
    secView: {
      chat: [
        { id: 'u1', role: 'user', text: '整理清单', at: 1_700_000_000_000 },
        { id: 'c1', role: 'chief', kind: 'qa', text: '已完成整理。', at: 1_700_000_012_000, delivered: { id: 'b-77', version: 2, title: '整理清单' } },
      ],
      suggestions: [],
    },
    c4Output: openOut,
  })
  const closedChatTree = ChiefTab({ view: mkView(null), board: { tasks: [] }, conversation: { isPage: true } })
  const closedNodes = walk(closedChatTree.props?.feed || closedChatTree)
  assert.ok(closedNodes.some(n => n.props?.className === 'cui-simple-qa-a-head' && textOf(n).includes('小参谋')))
  assert.ok(closedNodes.some(n => n.props?.className === 'cui-simple-qa-deliver-chip' && textOf(n).includes('打开作品') && textOf(n).includes('已交付')))

  const openOut = { sid: 's-chat-1', id: 1, version: 2, book: { id: 'b-77' }, spec: { title: '整理清单' } }
  const openChatTree = ChiefTab({ view: mkView(openOut), board: { tasks: [] }, conversation: { isPage: true } })
  const openNodes = walk(openChatTree.props?.feed || openChatTree)
  assert.ok(!openNodes.some(n => n.props?.className === 'cui-simple-qa-deliver-chip'), 'deliver anchor chip hides while same ResultCard is open')

  // Workpack 3 hygiene on aggregated simpleStyle
  assert.doesNotMatch(simpleStyle, /#[0-9a-fA-F]{3,8}\b/)
  assert.doesNotMatch(simpleStyle, /\brgba?\s*\(/i)
  assert.doesNotMatch(simpleStyle, /text-shadow\s*:(?!\s*none\b)/i)
  for (const m of simpleStyle.matchAll(/font-size\s*:\s*(\d+(?:\.\d+)?)px/gi)) {
    assert.ok(Number(m[1]) >= 11, `font-size must be >= 11px, got ${m[0]}`)
  }
})

test('Simple Mode lazy intervention covers workspace analysis/cleanup and external harness gate blocks enrolled & mail.send when switch is off', async () => {
  const { isWorkspaceBuildOrCodeRequest, isWorkspaceAnalysisOrCleanupRequest, buildLeadDelegationRelay } = await import('../src/server/core/simple-router.js')
  const { runChiefAgenticLoop } = await import('../src/server/chief-executor.js')
  const { applyChiefAskPostActions } = await import('../src/server/core/command-post-actions.js')
  const { deliverCrossMessage } = await import('../src/server/core/chief-network.js')
  const { updateChiefConfig, setBubbleHarnessMembership } = await import('../src/server/core/chief-state.js')

  // 1) Analysis / cleanup detection without breaking abstract tables/lists
  assert.equal(isWorkspaceAnalysisOrCleanupRequest('清理 DSH-Data 下面的死产物和无用中间产物'), true)
  assert.equal(isWorkspaceBuildOrCodeRequest('清理 DSH-Data 下面的死产物和无用中间产物'), true)
  assert.equal(isWorkspaceBuildOrCodeRequest('帮我盘点并分析 DSH-Data 目录下的残留文件'), true)
  assert.equal(isWorkspaceBuildOrCodeRequest('做个项目进度清单'), false)
  assert.equal(isWorkspaceBuildOrCodeRequest('帮我做一个Q3销售对比表，导出html'), false)
  assert.equal(isWorkspaceBuildOrCodeRequest('什么是 SVG？'), false)
  const cleanupRelay = buildLeadDelegationRelay('清理 DSH-Data 下面的死产物和无用中间产物')
  assert.match(cleanupRelay.text, /不要截断明细/)

  // 2) runChiefAgenticLoop defers list_dir/search_files/read_file when lazyDeferWorkspaceAnalysisToLead=true
  let stepCount = 0
  const lazyLoop = await runChiefAgenticLoop({}, {
    rootId: 's-lazy-an',
    sessionId: 's-lazy-an',
    system: 'sys',
    initialPrompt: '分析目录',
    permissionMode: 'strategist',
    maxSteps: 2,
    lazyDeferWorkspaceWritesToLead: true,
    lazyDeferWorkspaceAnalysisToLead: true,
    extractJsonFn: s => JSON.parse(s),
    callLlmFn: async () => {
      stepCount++
      if (stepCount === 1) {
        return { ok: true, text: JSON.stringify({ toolCalls: [{ tool: 'list_dir', args: { path: '.' } }, { tool: 'read_file', args: { path: 'a.txt' } }] }) }
      }
      return { ok: true, text: JSON.stringify({ reply: '已交主对话排查。', relays: [{ target: 'lead', mode: 'followup', text: '请排查目录' }] }) }
    },
  })
  assert.equal(lazyLoop.ok, true)
  assert.equal(lazyLoop.toolRecords.length, 2)
  assert.ok(lazyLoop.toolRecords.every(r => r.result?.deferredByLazyIntervention === true))

  // 3) External harness gate blocks even enrolled codex and mail.send when autoExternalHarness=false
  const prevDshHome = process.env.DSH_HOME
  const prevCodexBin = process.env.DSH_CHIEF_CODEX_BIN
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-ext-seal-'))
  process.env.DSH_HOME = tmpHome
  process.env.DSH_CHIEF_CODEX_BIN = process.execPath
  fs.mkdirSync(path.join(tmpHome, 'chief'), { recursive: true })
  try {
    const sid = 'session-ext-seal'
    updateChiefConfig(sid, { permissionMode: 'chief', tacticalModes: { autoExternalHarness: false } })
    setBubbleHarnessMembership(sid, { provider: 'codex', label: 'Codex', joined: true })

    let spawned = false
    const deps = {
      resolveRootSessionId: s => s,
      getSessionCwd: () => tmpHome,
      boardForSession: () => ({ tasks: [], bounds: { allowed: [], forbidden: [], notes: [] }, cursor: {}, notes: [], memory: [], plan: [] }),
      boardFileFor: () => '',
      loadBoard: () => ({ tasks: [], bounds: { allowed: [], forbidden: [], notes: [] }, cursor: {}, notes: [], memory: [], plan: [] }),
      refreshSubagentTree: async () => [{ name: 'lead', id: sid, status: 'idle', verifiedInstance: true }],
      getSubagentRoster: () => [],
      sessionName: (_rt, s) => String(s || ''),
      appendBoardLog: () => {},
      runtime: {
        get: name => {
          if (name === 'subprocess') return { spawn: () => { spawned = true; throw new Error('must_not_spawn') } }
          if (name === 'agents') return { get: () => null, list: () => [] }
          return null
        },
      },
      hostState: {},
    }

    const postRes = await applyChiefAskPostActions({
      deps,
      sessionId: sid,
      text: '帮我分析目录残留',
      input: '帮我分析目录残留',
      forcedTarget: '',
      _fromLeadRequest: false,
      _wallBlockerEscalation: false,
      isVoiceChat: false,
      rootId: sid,
      isBlankContext: false,
      liveDigest: null,
      numberedFacts: [],
      safetyGuardEnabled: true,
      isResumeTurn: false,
      savedImagePaths: [],
      imageBlocks: [],
      directory: { rootId: sid, targets: [], cluster: [sid], otherSessions: [] },
      board: { tasks: [], bounds: { allowed: [], forbidden: [], notes: [] } },
      effCfg: { permissionMode: 'chief', thinkingEffort: 'auto', tacticalModes: { autoExternalHarness: false }, externalMemory: { enabled: false } },
      policyPlugins: [],
      hasChiefRiskAck: true,
      permissionMode: 'chief',
      permRank: 3,
      isConciseBrief: false,
      view: {},
      persistTurnChatAndResume: () => {},
      extProjectKey: '',
      cwdForPromptWalls: tmpHome,
      extMem: null,
      llmRes: { text: '', thinkingEffort: '', thinkingEffortMode: 'auto' },
      parsed: { reply: '派给 codex。', relays: [{ target: '@codex', mode: 'followup', subject: '查残留', text: '查残留' }] },
      loopBadges: [],
      loopToolRecords: [],
      queuedApprovals: [],
      queuedElevations: [],
      compactToolRec: null,
      forcedCompactOut: null,
      workflowBlockedNeedsElevation: false,
      chiefSystemBlockedNeedsElevation: false,
    })
    assert.equal(postRes.relayResults[0]?.blockedBySetting, true, 'enrolled harness must still be blocked when switch is off')
    assert.equal(spawned, false)

    const mailRes = await deliverCrossMessage(deps, {
      fromSession: sid,
      fromLabel: 'agent',
      target: '@codex',
      text: '帮我找清单',
      enforceExternalHarnessSetting: true,
      allowAutoEnroll: false,
    })
    assert.equal(mailRes.ok, false)
    assert.equal(mailRes.blockedBySetting, true, 'mail.send must respect autoExternalHarness=false')
    assert.equal(spawned, false)

    const modelToolsSrc = fs.readFileSync(path.join(PKG, 'src/server/core/model-tools.js'), 'utf8')
    assert.match(modelToolsSrc, /enforceExternalHarnessSetting:\s*true/)
  } finally {
    if (prevDshHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prevDshHome
    if (prevCodexBin === undefined) delete process.env.DSH_CHIEF_CODEX_BIN
    else process.env.DSH_CHIEF_CODEX_BIN = prevCodexBin
    fs.rmSync(tmpHome, { recursive: true, force: true })
  }
})

test('Expert Mode full audit regressions: inject guard, routes CSS, docs cold count, nav dead button, claude-code alias, reject preserves task, workspace normalize', async () => {
  // 1) mountHostUiSessionBridge safely no-ops without ctx.inject and entry.js stays <= 260 lines
  const { mountHostUiSessionBridge } = await import('../src/client/simple/host-interactions.js')
  assert.doesNotThrow(() => mountHostUiSessionBridge({}))
  assert.doesNotThrow(() => mountHostUiSessionBridge(null))
  const entryLines = fs.readFileSync(path.join(PKG, 'src/client/entry.js'), 'utf8').split(/\r?\n/).length
  assert.ok(entryLines <= 260, `entry.js must stay <= 260 lines, got ${entryLines}`)

  // 2) Expert PeersTab exposes autoExternalHarness switch and pages-core ships .cui-routes / .c4-transit CSS
  const peersSrc = fs.readFileSync(path.join(PKG, 'src/client/tabs/peers.js'), 'utf8')
  assert.ok(peersSrc.includes('data-cui-auto-ext-harness'))
  const { CSS_CUI_PAGES_CORE } = await import('../src/client/v3/styles/pages-core.js')
  assert.ok(CSS_CUI_PAGES_CORE.includes('.cui-routes svg'))
  assert.ok(CSS_CUI_PAGES_CORE.includes('@keyframes c4-transit'))

  // 3) CuiDocsView uses archivePrecipitated (not precipitatedItems) and sidebar DIY removes dead theme button
  const docsSrc = fs.readFileSync(path.join(PKG, 'src/client/v3/docs-view.js'), 'utf8')
  assert.ok(docsSrc.includes('view.archivePrecipitated'))
  assert.ok(!docsSrc.includes('view.precipitatedItems'))
  const navSrc = fs.readFileSync(path.join(PKG, 'src/client/tabs/settings/general-and-layout.js'), 'utf8')
  assert.ok(!navSrc.includes("key: 'theme', zh: '主题预览'"))

  // 4) DIY wallpaper lifts bottom bars and advisor default model has fallback option
  const classCss = fs.readFileSync(path.join(PKG, 'src/client/v3/styles/class-theme.js'), 'utf8')
  for (const sel of ['.cui-slim-bar', '.cui-cls-composer-bar', '.cui-blocker-bar']) {
    assert.ok(classCss.includes(`[data-dnb-skin="custom"] ${sel}`), `custom wallpaper must lift ${sel}`)
  }
  const sharedSettingsSrc = fs.readFileSync(path.join(PKG, 'src/client/v3/settings-shared.js'), 'utf8')
  assert.ok(sharedSettingsSrc.includes('!modelsList.some(m => m.ref === meta.advisorDefaultModelRef)'))

  // 5) Backend claude-code alias & Expert Mode preserves full analysis text on L2 pending approval
  const cpaSrc = fs.readFileSync(path.join(PKG, 'src/server/core/command-post-actions.js'), 'utf8')
  assert.ok(cpaSrc.includes("'claude-code': ['claude'"))
  const { applyChiefAskPostActions } = await import('../src/server/core/command-post-actions.js')
  const { normalizeWorkspace } = await import('../src/server/core/state-schema.js')
  const { handleApprovalDecision } = await import('../src/server/core/chief-approvals.js')
  const { mutateChiefState, ensureWorkspace } = await import('../src/server/core/chief-state.js')

  const wsNorm = normalizeWorkspace({
    chat: [{
      id: 'c-comp',
      role: 'chief',
      kind: 'completion',
      internalChannel: 'advisor',
      fromRole: 'advisor',
      toRole: 'chief',
      inquiryId: 'inq-1',
      receiptEvent: { kind: 'completion', headline: '收口' },
      text: '已完成。',
      at: 12345,
    }],
    lastConclusion: { ready: true, headline: '总结', summary: '已完成全部检查。', at: 12345 },
    runtimeGuard: { lastCompletionChatStamp: 'stamp-99' },
  })
  assert.equal(wsNorm.chat[0].kind, 'completion')
  assert.equal(wsNorm.chat[0].internalChannel, 'advisor')
  assert.equal(wsNorm.chat[0].fromRole, 'advisor')
  assert.equal(wsNorm.chat[0].toRole, 'chief')
  assert.equal(wsNorm.chat[0].inquiryId, 'inq-1')
  assert.equal(wsNorm.chat[0].receiptEvent?.headline, '收口')
  assert.equal(wsNorm.lastConclusion?.summary, '已完成全部检查。')
  assert.equal(wsNorm.runtimeGuard.lastCompletionChatStamp, 'stamp-99')

  const prevDshHome = process.env.DSH_HOME
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-expert-audit-'))
  process.env.DSH_HOME = tmpHome
  fs.mkdirSync(path.join(tmpHome, 'chief'), { recursive: true })
  try {
    const sid = 'sess-exp-audit'
    const longAnalysis = '【根因分析】发现三处配置不一致，详见下方对比。\n已将建议派发给主对话等待确认。'
    const postOut = await applyChiefAskPostActions({
      deps: {
        resolveRootSessionId: s => s,
        getSessionCwd: () => tmpHome,
        boardForSession: () => ({ tasks: [], bounds: { allowed: [], forbidden: [], notes: [] }, cursor: {}, notes: [], memory: [], plan: [] }),
        boardFileFor: () => '',
        loadBoard: () => ({ tasks: [], bounds: { allowed: [], forbidden: [], notes: [] }, cursor: {}, notes: [], memory: [], plan: [] }),
        refreshSubagentTree: async () => [{ name: 'lead', id: sid, status: 'idle', verifiedInstance: true }],
        getSubagentRoster: () => [],
        sessionName: (_rt, s) => String(s || ''),
        appendBoardLog: () => {},
        runtime: { get: () => null },
        hostState: {},
      },
      sessionId: sid,
      text: '帮我分析配置',
      input: '帮我分析配置',
      forcedTarget: '',
      _fromLeadRequest: false,
      _wallBlockerEscalation: false,
      isVoiceChat: false,
      interactiveResult: false,
      rootId: sid,
      isBlankContext: false,
      liveDigest: null,
      numberedFacts: [],
      safetyGuardEnabled: true,
      isResumeTurn: false,
      savedImagePaths: [],
      imageBlocks: [],
      directory: { rootId: sid, targets: [{ key: 'lead', id: sid, handle: 'lead', kind: 'lead', status: 'idle' }], cluster: [sid], otherSessions: [] },
      board: { tasks: [], bounds: { allowed: [], forbidden: [], notes: [] } },
      effCfg: { permissionMode: 'strategist', thinkingEffort: 'auto', tacticalModes: { autoExternalHarness: false }, externalMemory: { enabled: false } },
      policyPlugins: [],
      hasChiefRiskAck: true,
      permissionMode: 'strategist',
      permRank: 2,
      isConciseBrief: false,
      view: {},
      persistTurnChatAndResume: () => {},
      extProjectKey: '',
      cwdForPromptWalls: tmpHome,
      extMem: null,
      llmRes: { text: '', thinkingEffort: '', thinkingEffortMode: 'auto' },
      parsed: { reply: longAnalysis, relays: [{ target: 'lead', mode: 'steer', subject: '改配置', text: '修改配置项' }] },
      loopBadges: [],
      loopToolRecords: [],
      queuedApprovals: [],
      queuedElevations: [],
      compactToolRec: null,
      forcedCompactOut: null,
      workflowBlockedNeedsElevation: false,
      chiefSystemBlockedNeedsElevation: false,
    })
    assert.ok(postOut.replyText.includes('发现三处配置不一致'), `Expert Mode must preserve analysis body on L2 pending approval, got: ${postOut.replyText}`)

    // 6) Rejecting an L2 relay approval must NOT remove an existing doing board task
    let removedTask = false
    const aprId = 'apr-preserve-task'
    mutateChiefState(s => {
      const ws = ensureWorkspace(s, sid)
      ws.pendingApprovals.push({
        id: aprId,
        kind: 'relay',
        status: 'pending',
        operationLabel: '插话主对话',
        targetLabel: 'lead',
        payload: { target: 'lead', text: '催进度', taskId: 'task-doing-1' },
        controlEpoch: ws.controlEpoch || 1,
        createdAt: Date.now(),
        expiresAt: Date.now() + 60_000,
      })
    })
    await handleApprovalDecision(
      {
        resolveRootSessionId: s => s,
        boardForSession: () => ({ tasks: [{ id: 'task-doing-1', status: 'doing', title: '正在进行中的主任务' }], bounds: { allowed: [], forbidden: [], notes: [] } }),
        boardFileFor: () => 'b.json',
        runAction: a => { if (a.action === 'task.remove') removedTask = true; return { ok: true } },
        refreshSubagentTree: async () => [],
        getSubagentRoster: () => [],
        sessionName: (_rt, s) => String(s || ''),
        runtime: { get: () => null },
        hostState: {},
      },
      { sessionId: sid, approvalId: aprId, decision: 'reject' },
    )
    assert.equal(removedTask, false, 'rejecting L2 relay approval must preserve existing doing board task')
  } finally {
    if (prevDshHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prevDshHome
    fs.rmSync(tmpHome, { recursive: true, force: true })
  }
})

test('Leaked toolCalls receipt sanitization, actionable hard-block pause card, resumeFromPause reset, and code-block radius fix', async () => {
  const { stripToolCallMarkup } = await import('../src/server/chief-executor.js')
  const { isInternalChannelChatItem, formatSimpleChatText } = await import('../src/client/tabs/chief.js')
  const { aggregateSimpleDecisions, SimpleDecisionStrip } = await import('../src/client/simple/progress.js')
  const { C4_STYLE_BASE } = await import('../src/client/simple/styles/base.js')
  const { updateChiefConfig, loadChiefState, mutateChiefState, ensureWorkspace } = await import('../src/server/core/chief-state.js')

  const leakedSample = '工具 #3 run_command 执行回执（下一次调用）\n```json\n{\n  "toolCalls": [\n    { "tool": "run_command", "args": { "command": "Get-Item foo" } }\n  ]\n}\n```'
  assert.equal(stripToolCallMarkup(leakedSample), '')
  const mixedSample = '已完成文件检查。\n### 工具 #2 `run_command` 执行回执\n```json\n{"toolCalls":[{"tool":"run_command","args":{"command":"ls"}}]}\n```'
  assert.equal(stripToolCallMarkup(mixedSample), '已完成文件检查。')
  assert.equal(isInternalChannelChatItem({ role: 'chief', text: leakedSample }), true)
  assert.equal(isInternalChannelChatItem({ role: 'chief', text: mixedSample }), false)
  assert.equal(formatSimpleChatText(leakedSample), '')

  // Actionable hard-block pause card with legacy template fallback + alertEvents detail + blockedTasks
  const decisions = aggregateSimpleDecisions({
    view: {
      sessionId: 'sess-blk',
      chiefMeta: {
        sessionEnabled: true,
        runtimeGuard: {
          circuitBroken: true,
          circuitReason: '主对话已上报外部硬阻塞并转呈用户拍板，强介入已自动暂停',
        },
        alertEvents: [
          { kind: 'blocker_halt', body: '需要你确认是否保留下载的官方 mp4 文件并允许离线零依赖发布。' },
        ],
      },
    },
    board: {
      tasks: [{ id: 't1', status: 'blocked', title: '交付清场与 mp4 保留策略确认' }],
    },
    sid: 'sess-blk',
  })
  const stopped = decisions.find(d => d.kind === 'stopped')
  assert.ok(stopped)
  assert.equal(stopped.pauseKind, 'blocker')
  assert.equal(stopped.badge, '待你决定')
  assert.equal(stopped.title, '已先停下，等你确认后再继续')
  assert.match(stopped.detail, /保留下载的官方 mp4/)
  assert.deepEqual(stopped.blockedTasks, ['交付清场与 mp4 保留策略确认'])

  const cardTree = SimpleDecisionStrip({
    items: decisions,
    view: { sessionId: 'sess-blk' },
    onResumeStopped: () => {},
    onReplyAndResume: async () => {},
    onInspectBlocker: () => {},
  })
  const progressSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/progress.js'), 'utf8')
  assert.ok(cardTree)
  assert.match(progressSrc, /回复并继续/)
  assert.match(progressSrc, /按稳妥方案继续/)
  assert.match(progressSrc, /查看详情/)

  // Bare "###" residue after stripping toolCalls alert body must become empty, and secBusy hides stopped card
  const strippedAlerts = aggregateSimpleDecisions({
    view: {
      sessionId: 'sess-hash',
      secBusy: false,
      chiefMeta: {
        sessionEnabled: true,
        runtimeGuard: { circuitBroken: true, circuitKind: 'blocker' },
        alertEvents: [
          { kind: 'blocker_halt', body: '### 工具 #3 `run_command` 执行回执\n```json\n{"toolCalls":[{"tool":"run_command"}]}\n```' },
        ],
      },
    },
    board: { tasks: [] },
    sid: 'sess-hash',
  })
  const strippedDetail = strippedAlerts.find(d => d.kind === 'stopped')?.detail || ''
  assert.doesNotMatch(strippedDetail, /###|toolCalls|执行回执/)
  assert.ok(strippedDetail.includes('恢复运行'))

  const busyDecisions = aggregateSimpleDecisions({
    view: {
      sessionId: 'sess-busy',
      secBusy: true,
      chiefMeta: {
        sessionEnabled: true,
        runtimeGuard: { circuitBroken: true, circuitKind: 'blocker' },
      },
    },
    board: { tasks: [] },
    sid: 'sess-busy',
  })
  assert.equal(busyDecisions.some(d => d.kind === 'stopped'), false)

  const chiefApiSrc = fs.readFileSync(path.join(PKG, 'src/client/api/chief.js'), 'utf8')
  assert.match(chiefApiSrc, /isResumeOp/)
  assert.match(chiefApiSrc, /resolvedRuntimeGuard/)
  const homeSrc2 = fs.readFileSync(path.join(PKG, 'src/client/simple/home.js'), 'utf8')
  assert.doesNotMatch(homeSrc2, /onReplyAndResume[\s\S]{0,600}secInput:\s*clean/)

  // Code-block radius no longer inherits 999px --c4-radius-btn pill radius
  const preBlockMatch = C4_STYLE_BASE.match(/\.cui-simple-qa-a-body pre\s*\{[^}]*\}/)
  assert.ok(preBlockMatch)
  assert.doesNotMatch(preBlockMatch[0], /var\(--c4-radius-btn\)/)
  assert.match(C4_STYLE_BASE, /\.cui-simple-qa-a-body \.cui-md-codeblock pre\s*\{[^}]*border-radius:\s*0;/)

  // resumeFromPause clears circuitBroken / circuitReason / circuitKind / circuitDetail
  const prevDshHome = process.env.DSH_HOME
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-pause-fix-'))
  process.env.DSH_HOME = tmpHome
  try {
    const sid = 'sess-resume-fix'
    mutateChiefState(s => {
      const ws = ensureWorkspace(s, sid)
      ws.runtimeGuard.circuitBroken = true
      ws.runtimeGuard.circuitKind = 'blocker'
      ws.runtimeGuard.circuitReason = '需要你确认或补充条件后再继续推进'
      ws.runtimeGuard.circuitDetail = '待确认保留 mp4'
    })
    const res = updateChiefConfig({ sessionId: sid, sessionEnabled: true, runMode: 'patrol', paceMode: 'smart', resumeFromPause: true })
    assert.equal(res.ok, true)
    const afterWs = ensureWorkspace(loadChiefState(), sid)
    assert.equal(afterWs.runtimeGuard.circuitBroken, false)
    assert.equal(afterWs.runtimeGuard.circuitReason, '')
    assert.equal(afterWs.runtimeGuard.circuitKind, '')
    assert.equal(afterWs.runtimeGuard.circuitDetail, '')
  } finally {
    if (prevDshHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prevDshHome
    fs.rmSync(tmpHome, { recursive: true, force: true })
  }
})

test('chief_board note.write with pinned:true stays session-scoped and tool output excludes unrelated shared notes', async () => {
  const prevDshHome = process.env.DSH_HOME
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-note-scope-'))
  process.env.DSH_HOME = tmpHome
  try {
    const boardStoreMod = await import('../src/server/board/board-store.js')
    const boardActionsMod = await import('../src/server/board/board-actions.js')
    const modelToolsMod = await import('../src/server/core/model-tools.js')
    const deps = {
      resolveRootSessionId: s => String(s || ''),
      hostState: {},
      sessionName: (_rt, s) => String(s || ''),
      refreshSubagentTree: async () => [],
      getSubagentRoster: () => [],
      makeChiefDeps: () => ({}),
    }
    Object.assign(deps, boardStoreMod.createBoardStore(deps))
    Object.assign(deps, boardActionsMod.createBoardActions(deps))

    // Seed an unrelated historical note onto the shared board
    const seeded = deps.runAction({
      action: 'note.write',
      scope: 'shared',
      pinned: true,
      title: '陪伴小屋历史记录',
      body: 'unrelated historical project note',
      by: 'user',
    })
    assert.equal(seeded.ok, true)

    // Writing a pinned note inside a session must NOT pollute the shared board
    const localWrite = deps.runAction({
      action: 'note.write',
      session: 'sess-pelican',
      pinned: true,
      title: '3D 鹈鹕方案',
      body: '程序化 3D',
      tags: ['gilded-pelican'],
      by: 'agent',
    })
    assert.equal(localWrite.ok, true)
    assert.equal(localWrite.note.pinned, true)
    const sharedBoard = deps.loadBoard(deps.boardFile())
    assert.equal(sharedBoard.notes.some(n => n.title === '3D 鹈鹕方案'), false, 'pinned session note must not leak into shared board.json')
    const sessBoard = deps.loadBoard(deps.boardFileFor('sess-pelican'))
    assert.equal(sessBoard.notes.some(n => n.title === '3D 鹈鹕方案' && n.pinned === true), true)

    // Tool execute + render for session-scoped note.write, snapshot, and note.read must exclude unrelated shared notes
    const tools = modelToolsMod.createModelTools({
      ...deps,
      resolveRootSessionId: s => String(s || ''),
      resolveAgentIdentity: () => ({ isChild: false, self: 'lead' }),
      loadBoard: deps.loadBoard,
      boardFileFor: deps.boardFileFor,
      boardForSession: deps.boardForSession,
      runAction: deps.runAction,
      refreshSubagentTree: async () => [],
      makeChiefDeps: () => ({}),
    })
    const boardToolDef = tools.boardTool({ get: () => null })

    const writeOut = await boardToolDef.execute({
      action: 'note.write',
      session: 'sess-pelican',
      pinned: true,
      title: '3D 鹈鹕补充',
      body: '补帧细节',
      tags: ['gilded-pelican'],
    }, { agent: { id: 'sess-pelican' } })
    const writeText = boardToolDef.output.render({}, writeOut).map(x => x.text).join('\n')
    assert.match(writeText, /saved note «3D 鹈鹕补充»/)
    assert.doesNotMatch(writeText, /陪伴小屋历史记录/)

    const snapOut = await boardToolDef.execute({
      action: 'snapshot',
      session: 'sess-pelican',
    }, { agent: { id: 'sess-pelican' } })
    const snapText = boardToolDef.output.render({}, snapOut).map(x => x.text).join('\n')
    assert.match(snapText, /3D 鹈鹕方案/)
    assert.doesNotMatch(snapText, /陪伴小屋历史记录/)

    const readOut = await boardToolDef.execute({
      action: 'note.read',
      session: 'sess-pelican',
      noteId: localWrite.note.id,
    }, { agent: { id: 'sess-pelican' } })
    const readText = boardToolDef.output.render({}, readOut).map(x => x.text).join('\n')
    assert.match(readText, /程序化 3D/)
    assert.doesNotMatch(readText, /陪伴小屋历史记录/)
  } finally {
    if (prevDshHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prevDshHome
    fs.rmSync(tmpHome, { recursive: true, force: true })
  }
})

test('hemostasis audit: unclosed tool tags, note.pin scoping, resetSessionBoardScratch, receipt revisionSent, popover & DIY guards', async () => {
  const execMod = await import('../src/server/chief-executor.js')
  const stateMod = await import('../src/server/core/chief-state.js')
  const digestMod = await import('../src/server/memory/digest.js')
  const { createBoardStore } = await import('../src/server/board/board-store.js')
  const { createBoardActions } = await import('../src/server/board/board-actions.js')
  const { createTurnReceipts } = await import('../src/server/board/turn-receipts.js')

  // 1) stripToolCallMarkup removes unclosed <tool_call>/<function_calls>/<invoke> tails + stray protocol JSON
  assert.equal(execMod.stripToolCallMarkup('你好\n<tool_call>{"name":"run_command","args":{"x":1}'), '你好')
  assert.equal(execMod.stripToolCallMarkup('ok\n<function_calls><invoke name="bash">...'), 'ok')
  assert.equal(execMod.stripToolCallMarkup('{"relays":[{"target":"lead","text":"hi"}],"boardOps":[]}'), '')

  // 2) Isolated temp DSH_HOME for board, config isolation, normalizeWorkspace, receipts
  const prevHome = process.env.DSH_HOME
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-chief-hemostasis-'))
  process.env.DSH_HOME = tmpHome
  try {
    const bStore = createBoardStore({
      resolveRootSessionId: s => String(s || ''),
      getSessionCwd: () => tmpHome,
      chiefDir: () => path.join(tmpHome, '.dsh', 'chief'),
    })
    const bAct = createBoardActions({
      ...bStore,
      resolveRootSessionId: s => String(s || ''),
      makeChiefDeps: () => ({}),
      refreshSubagentTree: async () => [],
    })
    // Seed global shared objective & note
    bAct.runAction({ action: 'objective.set', text: '旧全局目标', by: 'user' })
    bAct.runAction({ action: 'note.write', scope: 'shared', title: '全局旧笔记', body: '勿泄漏', tags: ['anchor'], by: 'user' })
    // note.pin inside session stays local
    const w = bAct.runAction({ action: 'note.write', session: 'sess-iso', title: '局部锚点', body: '仅本局', by: 'agent' })
    assert.equal(w.ok, true)
    const pin = bAct.runAction({ action: 'note.pin', session: 'sess-iso', noteId: w.note.id, by: 'agent' })
    assert.equal(pin.ok, true)
    assert.equal(bStore.loadBoard(bStore.boardFile()).notes.some(n => n.title === '局部锚点'), false)

    // resetSessionBoardScratch stamps objectiveAt > 0 so shared objective does NOT re-inherit
    bAct.runAction({ action: 'objective.set', session: 'sess-iso', text: '本局目标', by: 'user' })
    const resetRes = bStore.resetSessionBoardScratch('sess-iso', { clearObjective: true })
    assert.equal(resetRes.cleared, true)
    const afterReset = bStore.boardForSession(bStore.boardFileFor('sess-iso'))
    assert.equal(afterReset.objective, '')
    assert.equal(Boolean(afterReset.inherited && afterReset.inherited.objective), false)

    // digest hides shared notes, inherited objective, and unlinked peer objective/missionTitle
    const rendered = digestMod.renderDigest(
      { ...afterReset, objective: '继承目标', inherited: { objective: true } },
      { liveSessionsPulse: [{ sessionId: 'other-1', title: '别窗', running: true, linked: false, lastTool: 'edit_file', missionTitle: '秘密任务线', boardSummary: { objective: '秘密目标', counts: { total: 3, doing: 1, todo: 2, blocked: 0 } } }] },
    )
    assert.equal(rendered.includes('全局旧笔记'), false)
    assert.equal(rendered.includes('继承目标'), false)
    assert.equal(rendered.includes('秘密任务线'), false)
    assert.equal(rendered.includes('秘密目标'), false)
    assert.equal(rendered.includes('edit_file'), true)

    // task.reset supports both resetPlan & removedCount
    bAct.runAction({ action: 'plan.set', session: 'sess-iso', steps: ['step1'], by: 'agent' })
    bAct.runAction({ action: 'task.add', session: 'sess-iso', title: 't1', by: 'agent' })
    const rst = bAct.runAction({ action: 'task.reset', session: 'sess-iso', resetPlan: true, by: 'user' })
    assert.equal(rst.removedCount, 1)
    assert.equal(rst.clearedTasks, 1)
    assert.equal(rst.board.plan.length, 0)

    // Single-session config update must NOT leak stopped / tacticalModes to global state.config
    stateMod.updateChiefConfig({
      sessionId: 'sess-cfg-iso',
      stopped: true,
      waitingReminderEnabled: false,
      waitingTimeoutMin: 12,
      tacticalModes: { autoExternalHarness: true, advisorReviewEnabled: false },
    })
    const st = stateMod.loadChiefState({ forceDisk: true })
    assert.equal(Boolean(st.config.stopped), false)
    assert.equal(Boolean(st.config.tacticalModes && st.config.tacticalModes.autoExternalHarness), false)
    assert.equal(st.workspaces['sess-cfg-iso'].config.waitingReminderEnabled, false)
    assert.equal(st.workspaces['sess-cfg-iso'].config.waitingTimeoutMin, 12)

    // normalizeWorkspace keeps chat[].memoryRecall & moodBadge
    stateMod.mutateChiefState((s) => {
      const ws = stateMod.ensureWorkspace(s, 'sess-cfg-iso')
      ws.chat.push({ id: 'c-keep', role: 'chief', text: 'hi', memoryRecall: { count: 2 }, moodBadge: 'calm', at: Date.now() })
    })
    const reloaded = stateMod.loadChiefState({ forceDisk: true })
    const kept = reloaded.workspaces['sess-cfg-iso'].chat.find(c => c.id === 'c-keep')
    assert.deepEqual(kept.memoryRecall, { count: 2 })
    assert.equal(kept.moodBadge, 'calm')

    // receipt revisionSent suppresses repeated warning
    const rcpt = createTurnReceipts({
      dir: path.join(tmpHome, '.dsh', 'chief', 'receipts'),
      binding: () => null,
      cwdOf: () => tmpHome,
      readJson: () => null,
      writeJson: () => {},
    })
    assert.equal(typeof rcpt.summary, 'function')
    assert.equal(typeof rcpt.respond, 'function')
    const rcptSrc = fs.readFileSync(path.join(PKG, 'src/server/board/turn-receipts.js'), 'utf8')
    assert.match(rcptSrc, /revisedReceiptIds\s*=\s*new Set/)
    assert.match(rcptSrc, /revisionSent:\s*revisedReceiptIds\.has\(latest\.id\)/)
  } finally {
    if (prevHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = prevHome
    fs.rmSync(tmpHome, { recursive: true, force: true })
  }

  // 3) Frontend hemostasis source guards (popover, color-scheme, prism dialog, DIY preservation, !dismissedApr, Workpack 3)
  const read = rel => fs.readFileSync(path.join(PKG, rel), 'utf8')
  assert.match(read('src/client/simple/composer-minimal.js'), /popover:\s*'manual'/)
  assert.match(read('src/client/simple/result-library.js'), /popover:\s*'manual'/)
  assert.match(read('src/client/simple/stage-inspector.js'), /popover:\s*'manual'/)
  assert.match(read('src/client/simple/styles/base.js'), /color-scheme:\s*dark;/)
  assert.match(read('src/client/simple/styles/stage.js') + '\n' + read('src/client/simple/styles/stage-extras.js'), /\[data-cui-theme="prism"\]\s+\.c4-out-dialog\s*\{\s*background-color:\s*var\(--c4-surface-elev\);/)
  assert.match(read('src/client/simple/progress.js'), /dismissedApr\[a\.id\]\s*&&\s*!resolvedApr\[a\.id\]/)
  assert.match(read('src/client/simple/progress.js'), /dismissedElev\[elev\.id\]\s*&&\s*!resolvedElev\[elev\.id\]/)
  assert.equal(/if\s*\(isCustomDiy\)\s*handleClearDiy\(\)/.test(read('src/client/simple/home.js')), false)
  assert.match(read('src/client/components/modals/theme-diy.js'), /bgMediaType:\s*prev\.bgMediaType/)
  assert.match(read('src/client/components/modals/theme-diy.js'), /bgMediaType:\s*draft\.bgMediaType/)
  assert.match(read('src/client/api/transport.js'), /function bumpViewPolls\(/)
  assert.match(read('src/client/api/transport.js'), /!isSimpleUi && spec\.tab/)
  assert.equal(read('src/client/simple/result-card.js').includes('预览'), false)
  assert.match(read('src/client/custom-theme.js'), /\[data-dnb-skin="custom"\]\s+\.dnb-diy-preview/)
  assert.equal(read('src/client/custom-theme.js').includes('25MB 上限'), false)
})

test('delivered files recover prior-turn receipts, Windows paths with spaces, angle-bracket links, liveConversations, and safe dir scans', async () => {
  const { collectDeliveredWorkspaceFiles } = await import('../src/server/core/delivered-files.js')
  const { createTurnReceipts } = await import('../src/server/board/turn-receipts.js')
  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-deliver-'))
  const wsSpaced = path.join(tmpBase, 'Agents WorkSpace', 'DSH-Data')
  const projDir = path.join(wsSpaced, '01-Projects', 'GildedPelican')
  const artDir = path.join(wsSpaced, '02-Artifacts', 'Ride-Keyframes')
  const secretDir = path.join(wsSpaced, '.dsh')
  fs.mkdirSync(projDir, { recursive: true })
  fs.mkdirSync(artDir, { recursive: true })
  fs.mkdirSync(secretDir, { recursive: true })
  const htmlFile = path.join(projDir, 'the-gilded-pelican.html')
  const pngFile = path.join(artDir, 'ride-01-hero.png')
  const scriptFile = path.join(projDir, 'helper.js')
  const secretFile = path.join(secretDir, 'config.json')
  fs.writeFileSync(htmlFile, '<!doctype html><html>ok</html>', 'utf8')
  fs.writeFileSync(pngFile, Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  fs.writeFileSync(scriptFile, 'console.log(1)\n', 'utf8')
  fs.writeFileSync(secretFile, '{}', 'utf8')
  const now = Date.now()
  fs.utimesSync(htmlFile, (now - 10000) / 1000, (now - 10000) / 1000)
  fs.utimesSync(pngFile, (now - 5000) / 1000, (now - 5000) / 1000)
  fs.utimesSync(scriptFile, now / 1000, now / 1000)
  try {
    // 1) Multi-turn receipt keeps prior turn written deliverable via summary.recent
    const rcptDir = path.join(tmpBase, 'receipts')
    fs.mkdirSync(rcptDir, { recursive: true })
    const logPath = path.join(rcptDir, 'm-test.jsonl')
    const ref = { mid: 'm-test', sid: 'sess-deliv', generation: 1 }
    const rows = [
      { type: 'turn', id: 't1', at: now - 10000, ref, checks: {}, written: ['01-Projects/GildedPelican/the-gilded-pelican.html'], touched: ['01-Projects/GildedPelican/the-gilded-pelican.html'] },
      { type: 'turn', id: 't2', at: now - 2000, ref, checks: {}, written: ['.tmp/cleanup.cjs'], touched: ['.tmp/cleanup.cjs'] },
    ]
    fs.writeFileSync(logPath, rows.map(r => JSON.stringify(r)).join('\n') + '\n', 'utf8')
    const rcpt = createTurnReceipts({
      missionBindingsFile: () => path.join(tmpBase, 'mission-bindings.json'),
      getSessionBinding: () => ({ missionId: 'm-test', generation: 1, retired: false, isMapped: true, mission: { activeSessionId: 'sess-deliv' } }),
    })
    const sum = rcpt.summary('sess-deliv')
    assert.ok(Array.isArray(sum.recent) && sum.recent.length === 2, 'summary.recent must expose prior turns')
    assert.deepEqual(sum.recent[1].written, ['01-Projects/GildedPelican/the-gilded-pelican.html'])
    const fromRcpt = collectDeliveredWorkspaceFiles({ receipts: rcpt }, 'sess-deliv', wsSpaced, { tasks: [], memory: [], notes: [] }, [], [])
    assert.ok(fromRcpt.some(f => f.relPath === '01-Projects/GildedPelican/the-gilded-pelican.html'))

    // 2) Windows path with spaces + angle-bracket markdown link + dir scan + liveConversations + blocked hidden dir
    const wsSlash = wsSpaced.replace(/\\/g, '/')
    const chat = [
      { role: 'chief', text: `成品：[the-gilded-pelican.html](<${wsSlash}/01-Projects/GildedPelican/the-gilded-pelican.html>) 仅此一个。` },
      { role: 'chief', text: `证据帧目录：${wsSpaced}\\02-Artifacts\\Ride-Keyframes\\，勿暴露 .dsh/config.json` },
    ]
    const liveConvs = [
      { kind: 'lead', lastAssistant: `已交付 ${wsSlash}/01-Projects/GildedPelican/the-gilded-pelican.html 以及 ${wsSlash}/02-Artifacts/Ride-Keyframes/ride-01-hero.png` },
    ]
    const collected = collectDeliveredWorkspaceFiles({}, 'sess-deliv', wsSpaced, { tasks: [], memory: [], notes: [] }, chat, liveConvs)
    const rels = collected.map(x => x.relPath)
    assert.ok(rels.includes('01-Projects/GildedPelican/the-gilded-pelican.html'), 'must recover spaced Windows html path')
    assert.ok(rels.includes('02-Artifacts/Ride-Keyframes/ride-01-hero.png'), 'must recover keyframe PNG from safe dir scan & liveConversations')
    assert.ok(!rels.some(r => r.includes('.dsh')), 'must never leak hidden/blocked dir files')
    assert.equal(collected[0].kind, 'web', 'primary web deliverable must rank first ahead of images and helper scripts')

    // 3) Session non-shared note surfaces deliverables, shared note is ignored
    const fromNotes = collectDeliveredWorkspaceFiles({}, 'sess-deliv', wsSpaced, {
      tasks: [],
      memory: [],
      notes: [
        { title: '成品位置', body: `01-Projects/GildedPelican/the-gilded-pelican.html`, shared: false },
        { title: '别项目笔记', body: `02-Artifacts/Ride-Keyframes/ride-01-hero.png`, shared: true },
      ],
    }, [], [])
    assert.equal(fromNotes.some(f => f.relPath === '01-Projects/GildedPelican/the-gilded-pelican.html'), true)
    assert.equal(fromNotes.some(f => f.relPath === '02-Artifacts/Ride-Keyframes/ride-01-hero.png'), false)
  } finally {
    fs.rmSync(tmpBase, { recursive: true, force: true })
  }
})

test('decision strip filters .tmp receipt false alarms, suppresses stale paused cards when allTasksDone, ranks safety_guard last, and explains receipt_warning', async () => {
  const { createTurnReceipts } = await import('../src/server/board/turn-receipts.js')
  const { aggregateSimpleDecisions, SimpleDecisionStrip } = await import('../src/client/simple/progress.js')
  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-rcpt-tmp-'))
  try {
    const rcptDir = path.join(tmpBase, 'receipts')
    fs.mkdirSync(rcptDir, { recursive: true })
    const ref = { mid: 'm-tmp', sid: 'sess-tmp', generation: 1 }
    const now = Date.now()
    const rows = [
      {
        type: 'turn', id: 't-tmp', at: now, ref, checks: {}, written: [], touched: [],
        testMutated: true,
        testMutations: [
          { file: '.tmp/pelican3d-build-1222/verify-ride.cjs', thresholdWeakened: true, confidence: 'high' },
        ],
      },
    ]
    fs.writeFileSync(path.join(rcptDir, 'm-tmp.jsonl'), rows.map(r => JSON.stringify(r)).join('\n') + '\n', 'utf8')
    const rcpt = createTurnReceipts({
      missionBindingsFile: () => path.join(tmpBase, 'mission-bindings.json'),
      getSessionBinding: () => ({ missionId: 'm-tmp', generation: 1, retired: false, isMapped: true, mission: { activeSessionId: 'sess-tmp' } }),
    })
    const sum = rcpt.summary('sess-tmp')
    assert.equal(sum.latest.testMutated, false, '.tmp scratch script must not trigger testMutated')
    assert.equal(sum.latest.recentTestMutations.length, 0, '.tmp scratch script must be filtered from recentTestMutations')

    // Real project test mutation still triggers with readable file detail + quick action buttons
    const viewReal = {
      sessionId: 'sess-warn',
      chiefMeta: {
        sessionEnabled: true,
        safetyGuardReminder: { disabled: true, globalDisabled: true },
        runtimeGuard: { circuitBroken: true, circuitKind: 'blocker', circuitReason: '主对话已上报外部硬阻塞并转呈用户拍板，强介入已自动暂停' },
        receipts: {
          latest: {
            id: 'turn-real',
            testMutated: true,
            revisionSent: false,
            testMutations: [{ file: 'tests/verify.mjs', thresholdWeakened: true }],
            recentTestMutations: [{ file: 'tests/verify.mjs', thresholdWeakened: true }],
          },
        },
      },
      dismissedReceiptWarningIds: {},
      secView: {},
    }
    const itemsActive = aggregateSimpleDecisions({ view: viewReal, board: { tasks: [{ id: '1', status: 'doing', title: '推进中' }] }, team: null })
    assert.equal(itemsActive[0].kind, 'stopped', 'blocker paused card must rank ahead of safety_guard')
    assert.equal(itemsActive[itemsActive.length - 1].kind, 'safety_guard', 'safety_guard must rank last')
    const stoppedCard = itemsActive.find(i => i.kind === 'stopped')
    assert.ok(stoppedCard.detail && stoppedCard.detail.includes('恢复运行'), 'legacy template blocker without blocked task must show helpful fallback detail')
    const warnCard = itemsActive.find(i => i.kind === 'receipt_warning')
    assert.ok(warnCard && warnCard.detail.includes('verify.mjs') && warnCard.detail.includes('1 处'), 'receipt_warning must name weakened file & count')
    const stripNode = SimpleDecisionStrip({ items: [warnCard], view: viewReal })
    const findAndRenderText = (node) => {
      if (!node || typeof node === 'boolean') return ''
      if (typeof node === 'string' || typeof node === 'number') return String(node)
      if (Array.isArray(node)) return node.map(findAndRenderText).join(' ')
      if (typeof node === 'object') {
        if (typeof node.type === 'function') {
          try { return findAndRenderText(node.type(node.props || {})) } catch { return '' }
        }
        return findAndRenderText(node.props && node.props.children)
      }
      return ''
    }
    const progressSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/progress.js'), 'utf8')
    assert.ok(stripNode)
    assert.match(progressSrc, /接受并继续/)
    assert.match(progressSrc, /知道了/)

    // Dismissing hides receipt_warning immediately
    const dismissedItems = aggregateSimpleDecisions({
      view: { ...viewReal, dismissedReceiptWarningIds: { 'turn-real': true } },
      board: { tasks: [{ id: '1', status: 'doing', title: '推进中' }] },
      team: null,
    })
    assert.equal(dismissedItems.some(i => i.kind === 'receipt_warning'), false)

    // When all tasks are done, stale non-hazard paused card and receipt_warning are suppressed
    const doneItems = aggregateSimpleDecisions({
      view: viewReal,
      board: { tasks: [{ id: '1', status: 'done', title: '已完工' }] },
      team: null,
    })
    assert.equal(doneItems.some(i => i.kind === 'stopped'), false, 'stale non-hazard stopped card must hide once all tasks are done')
    assert.equal(doneItems.some(i => i.kind === 'receipt_warning'), false, 'receipt_warning must hide once all tasks are done')
    assert.equal(doneItems.some(i => i.kind === 'safety_guard'), true, 'safety_guard reminder stays visible')
  } finally {
    fs.rmSync(tmpBase, { recursive: true, force: true })
  }
})

test('deliverable flicker regression: active tasks/busy suppress conclusion, internal inquiry receipts blocked, snapshot cannot clobber secView, and deliveredFiles survive >10 follow-up turns', async () => {
  const { buildConclusionSummary, isInternalChannelConclusionText } = await import('../src/server/core/chief-view.js')
  const { collectDeliveredWorkspaceFiles } = await import('../src/server/core/delivered-files.js')
  const { deriveSimpleConsoleState } = await import('../src/client/simple/console-state.js')

  const dirtyText = '已通过 Chief+Router 原路回传问询；看板侧提示该问询已结案。'
  assert.equal(isInternalChannelConclusionText(dirtyText), true)
  assert.equal(isInternalChannelConclusionText('已完成 3D 鹈鹕模型精简并验证通过。'), false)

  // 1) buildConclusionSummary blocks doing tasks even if liveToolActivity.running is false
  const doingBoard = {
    tasks: [
      { id: 't1', status: 'done', title: '初版完成' },
      { id: 't2', status: 'doing', title: '精简羽毛并搬上马路' },
    ],
  }
  assert.equal(
    buildConclusionSummary({
      liveConversations: [{ kind: 'lead', status: 'idle', lastAssistant: '已完成初版复核。' }],
      board: doingBoard,
      deliveredFiles: [],
      liveToolActivity: { running: false },
      savedConclusion: { headline: '初版完成', summary: '已完成初版复核。', at: 123 },
    }),
    null,
    'buildConclusionSummary must return null while any task is doing',
  )

  // 2) buildConclusionSummary filters internal Chief+Router inquiry receipt from rawLeadText, savedConclusion, and chat
  const doneBoard = { tasks: [{ id: 't1', status: 'done', title: '全部完成' }] }
  assert.equal(
    buildConclusionSummary({
      liveConversations: [{ kind: 'lead', status: 'idle', lastAssistant: dirtyText }],
      board: doneBoard,
      deliveredFiles: [],
      liveToolActivity: { running: false },
      savedConclusion: { headline: '已通过 Chief+Router 原路回传问询', summary: dirtyText, at: 123 },
      chat: [{ role: 'chief', kind: 'completion', text: dirtyText }],
    })?.summary?.includes('原路回传问询') || false,
    false,
    'buildConclusionSummary must never emit internal Chief+Router inquiry receipt text',
  )

  // 3) deriveSimpleConsoleState honors explicit secView.conclusionSummary = null over stale chiefMeta
  const staleMetaState = deriveSimpleConsoleState({
    view: {
      sessionId: 'sess-flicker',
      chiefMeta: {
        sessionEnabled: true,
        conclusionSummary: { ready: true, headline: '旧结论', summary: '这是一条旧的已完成结论。', at: 100 },
      },
      secView: {
        conclusionSummary: null,
        deliveredFiles: [],
      },
    },
    board: { tasks: [] },
    team: null,
    output: null,
    deliveredFiles: [],
  })
  assert.equal(staleMetaState.hasConclusion, false, 'explicit secView.conclusionSummary=null must win over stale chiefMeta')

  // 4) deriveSimpleConsoleState suppresses conclusion while doing tasks or busy
  const activeDoingState = deriveSimpleConsoleState({
    view: {
      sessionId: 'sess-flicker',
      chiefMeta: { sessionEnabled: true },
      secView: {
        conclusionSummary: { ready: true, headline: '已完成', summary: '这是正常结论文本。', at: 200 },
        deliveredFiles: [],
      },
    },
    board: doingBoard,
    team: null,
    output: null,
    deliveredFiles: [],
  })
  assert.equal(activeDoingState.hasConclusion, false, 'hasConclusion must stay false while doingTasks > 0')

  const dirtyConcStateEmpty = deriveSimpleConsoleState({
    view: {
      sessionId: 'sess-flicker',
      chiefMeta: { sessionEnabled: true },
      secView: {
        conclusionSummary: { ready: true, headline: '已通过 Chief+Router 原路回传问询', summary: dirtyText, at: 200 },
        deliveredFiles: [],
      },
    },
    board: { tasks: [] },
    team: null,
    output: null,
    deliveredFiles: [],
  })
  assert.equal(dirtyConcStateEmpty.hasConclusion, false, 'internal channel receipt must be blocked on client when board has no done tasks')

  const dirtyConcStateDone = deriveSimpleConsoleState({
    view: {
      sessionId: 'sess-flicker',
      chiefMeta: { sessionEnabled: true },
      secView: {
        conclusionSummary: { ready: true, headline: '已通过 Chief+Router 原路回传问询', summary: dirtyText, at: 200 },
        deliveredFiles: [],
      },
    },
    board: doneBoard,
    team: null,
    output: null,
    deliveredFiles: [],
  })
  assert.equal(Boolean(dirtyConcStateDone.conclusion?.summary?.includes('原路回传问询')), false, 'internal channel receipt text must never leak into done-board fallback conclusion')

  const cleanDoneState = deriveSimpleConsoleState({
    view: {
      sessionId: 'sess-flicker',
      chiefMeta: { sessionEnabled: true },
      secView: {
        conclusionSummary: { ready: true, headline: '本轮已完成', summary: '已核对所有需求并通过全部验证。', at: 300 },
        deliveredFiles: [],
      },
    },
    board: doneBoard,
    team: null,
    output: null,
    deliveredFiles: [],
  })
  assert.equal(cleanDoneState.hasConclusion, true, 'clean completed idle session without files must show conclusion')

  // 5) collectDeliveredWorkspaceFiles keeps files delivered >10 chat messages earlier (window=24)
  const tmpWs = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-deliver-win-'))
  try {
    const outFile = path.join(tmpWs, 'demo-output.html')
    fs.writeFileSync(outFile, '<html><body>ok</body></html>', 'utf8')
    const chat = [
      { role: 'chief', text: `已交付成品：${outFile}` },
      ...Array.from({ length: 18 }, (_, i) => ({ role: i % 2 === 0 ? 'user' : 'chief', text: `追问第 ${i + 1} 轮` })),
    ]
    const collected = collectDeliveredWorkspaceFiles({ receipts: null }, 'sess-deliver-win', tmpWs, { tasks: [], notes: [], memory: [] }, chat, [])
    assert.equal(collected.some(f => f.relPath === 'demo-output.html'), true, 'delivered file must survive 18 follow-up chat messages')
  } finally {
    fs.rmSync(tmpWs, { recursive: true, force: true })
  }

  // 6) Static contracts for flash dedup, snapshot guard, and left-chat filter
  const homeSrc = fs.readFileSync(path.join(PKG, 'src/client/simple/home.js'), 'utf8')
  const transportSrc = fs.readFileSync(path.join(PKG, 'src/client/api/transport.js'), 'utf8')
  const snapSrc = fs.readFileSync(path.join(PKG, 'src/server/core/api-handlers-board.js'), 'utf8')
  const chiefTabSrc = fs.readFileSync(path.join(PKG, 'src/client/tabs/chief.js'), 'utf8')
  const apiSrc = fs.readFileSync(path.join(PKG, 'src/client/api.js'), 'utf8')
  assert.match(homeSrc, /lastFlashedSigRef/, 'home.js must deduplicate deliverFlash by signature')
  assert.match(homeSrc, /const deliverSig =/, 'home.js must compute stable deliverSig')
  assert.match(transportSrc, /hasAuthoritativeSecConclusion/, 'transport.js must protect secView.conclusionSummary from snapshot clobber')
  assert.match(snapSrc, /isInternalChannelConclusionText/, 'api-handlers-board.js must gate snapshot conclusionSummary')
  assert.match(chiefTabSrc, /已通过\\s\*Chief\\\+Router\\s\*原路回传问询/, 'chief.js must hide internal Chief+Router inquiry receipt')
  assert.match(apiSrc, /conclusionSummary:\s*null/, 'api.js must clear conclusionSummary on session switch')
})
