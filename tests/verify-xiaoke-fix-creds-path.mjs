import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const modUrl = rel => pathToFileURL(path.join(PKG, rel)).href

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'chief-xiaoke-d-creds-path-'))
const prevEnv = {
  DSH_HOME: process.env.DSH_HOME,
  DSH_CHIEF_DATA_DIR: process.env.DSH_CHIEF_DATA_DIR,
  DSH_CHIEF_WALLS_FILE: process.env.DSH_CHIEF_WALLS_FILE,
}
process.env.DSH_HOME = tmpRoot
process.env.DSH_CHIEF_DATA_DIR = path.join(tmpRoot, 'chief')
process.env.DSH_CHIEF_WALLS_FILE = path.join(tmpRoot, 'walls.json')

const capturedReqs = []
const mockServer = http.createServer((req, res) => {
  const chunks = []
  req.on('data', c => chunks.push(c))
  req.on('end', () => {
    const bodyText = Buffer.concat(chunks).toString('utf8')
    capturedReqs.push({
      method: req.method,
      url: req.url,
      headers: { ...req.headers },
      bodyText,
    })
    const u = String(req.url || '')
    res.setHeader('content-type', 'application/json')
    if (u.includes('/tts') || u.includes('/audio/speech')) {
      res.statusCode = 200
      res.setHeader('content-type', 'audio/wav')
      res.end(Buffer.from('RIFF0000WAVEfmt ', 'utf8'))
      return
    }
    if (u.includes('/audio/transcriptions')) {
      res.statusCode = 200
      res.end(JSON.stringify({ text: 'ok' }))
      return
    }
    if (u.includes('/embeddings')) {
      res.statusCode = 200
      res.end(JSON.stringify({ data: [{ embedding: [0.1, 0.2, 0.3] }] }))
      return
    }
    if (u.includes('/prefetch') || u.includes('/list')) {
      res.statusCode = 200
      res.end(JSON.stringify({ ok: true, items: [] }))
      return
    }
    res.statusCode = 200
    res.end(JSON.stringify({ ok: true }))
  })
})

try {
  await new Promise(resolve => mockServer.listen(0, '127.0.0.1', resolve))
  const mockPort = mockServer.address().port
  const mockBase = `http://127.0.0.1:${mockPort}`

  const boardStoreMod = await import(modUrl('src/server/board/board-store.js'))
  const subagentMod = await import(modUrl('src/server/board/subagent-runtime.js'))
  const boardActionsMod = await import(modUrl('src/server/board/board-actions.js'))
  const modelToolsMod = await import(modUrl('src/server/core/model-tools.js'))
  const routesMod = await import(modUrl('src/server/core/api-routes.js'))
  const hooksMod = await import(modUrl('src/server/core/runtime-hooks.js'))
  const chiefStateMod = await import(modUrl('src/server/core/chief-state.js'))
  const schemaExtMod = await import(modUrl('src/server/core/schema-media-ext.js'))
  const extConnectorsMod = await import(modUrl('src/server/memory/external-memory-connectors.js'))
  const extMemoryMod = await import(modUrl('src/server/memory/external-memory.js'))

  const wsDir = path.join(tmpRoot, 'ws-d')
  fs.mkdirSync(wsDir, { recursive: true })
  const sid = 'sess-xiaoke-d-p11'
  const agentMap = new Map([
    [sid, { id: sid, cwd: wsDir, status: 'idle', session: { id: sid, cwd: wsDir, ownEvents: () => [] } }],
  ])

  const bus = {
    deps: null,
    hostState: {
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
    },
  }
  Object.assign(bus, boardStoreMod.createBoardStore(bus))
  Object.assign(bus, subagentMod.createSubagentRuntime(bus))
  Object.assign(bus, boardActionsMod.createBoardActions(bus))
  Object.assign(bus, modelToolsMod.createModelTools(bus))
  Object.assign(bus, routesMod.createApiRoutes(bus))
  Object.assign(bus, hooksMod.createRuntimeHooks(bus))
  if (typeof bus.resolveRootSessionId !== 'function') bus.resolveRootSessionId = s => String(s || '').trim() || 'global'
  if (typeof bus.resolveBoundRootSid !== 'function') bus.resolveBoundRootSid = s => String(s || '').trim() || 'global'
  if (typeof bus.getSessionCwd !== 'function') bus.getSessionCwd = () => wsDir
  if (typeof bus.resolveAgentIdentity !== 'function') bus.resolveAgentIdentity = () => ({ self: 'lead' })
  if (typeof bus.refreshSubagentTree !== 'function') bus.refreshSubagentTree = async () => []
  if (typeof bus.sessionName !== 'function') bus.sessionName = (_r, id) => String(id || '')
  if (typeof bus.makeChiefDeps !== 'function') {
    bus.makeChiefDeps = () => ({
      resolveRootSessionId: bus.resolveRootSessionId,
      boardForSession: bus.boardForSession,
      boardFileFor: bus.boardFileFor,
      refreshSubagentTree: bus.refreshSubagentTree,
      sessionName: bus.sessionName,
      getSessionCwd: bus.getSessionCwd,
      archiveTarget: bus.archiveTarget,
      hostState: bus.hostState,
    })
  }

  const sysCtx = {
    inject: (_names, cb) => cb({
      systemPrompt: { section: () => () => {} },
      webServer: { register: () => () => {}, route: () => () => {} },
      tools: { register: () => () => {} },
      agents: { get: id => agentMap.get(id) || null, list: () => [...agentMap.values()] },
      sessions: { get: id => ({ id, blank: false, seq: 3 }) },
      get: (n) => {
        if (n === 'systemPrompt') return { section: () => () => {} }
        if (n === 'webServer') return { register: () => () => {}, route: () => () => {} }
        if (n === 'tools') return { register: () => () => {} }
        if (n === 'agents') return { get: id => agentMap.get(id) || null, list: () => [...agentMap.values()] }
        if (n === 'sessions') return { get: id => ({ id, blank: false, seq: 3 }) }
        return null
      },
      effect: fn => { if (typeof fn === 'function') fn() },
      on: () => () => {},
    }),
    get: (n) => {
      if (n === 'connection') return { requestRejection: () => 0 }
      if (n === 'agents') return { get: id => agentMap.get(id) || null, list: () => [...agentMap.values()] }
      if (n === 'sessions') return { get: id => ({ id, blank: false, seq: 3 }) }
      if (n === 'workspaceRegistry') return { resolve: () => ({ id: 'ws-d', cwd: wsDir }) }
      return null
    },
    on: () => () => {},
    effect: fn => { if (typeof fn === 'function') fn() },
    provide: () => {},
  }
  bus.hostState.activeRuntime = sysCtx
  bus.apply(sysCtx)
  const routeTable = bus.routeTable(sysCtx)

  const callRoute = async (routePath, body) => {
    const entry = routeTable.find(r => r.path === routePath || r.path.endsWith(routePath))
    assert.ok(entry, `route must exist: ${routePath}`)
    let statusCode = 200
    let bodyOut = ''
    const req = {
      method: 'POST',
      url: entry.path,
      headers: {},
      on: (ev, fn) => {
        if (ev === 'data' && body !== null) fn(Buffer.from(JSON.stringify(body), 'utf8'))
        if (ev === 'end') fn()
      },
    }
    const res = {
      get statusCode() { return statusCode },
      set statusCode(v) { statusCode = v },
      setHeader: () => {},
      end: (txt = '') => { bodyOut = String(txt) },
    }
    await entry.handler(req, res)
    return { statusCode, json: bodyOut ? JSON.parse(bodyOut) : null }
  }

  // =========================================================================
  // P1-1: sameNormalizedUrl empty baseline must NOT preserve saved credentials
  // =========================================================================
  chiefStateMod.activateChiefSession(sid, { force: true })
  chiefStateMod.mutateChiefState((s) => {
    const ws = chiefStateMod.ensureWorkspace(s, sid)
    ws.config = { ...(ws.config || {}), sessionEnabled: true }
    s.config = {
      ...(s.config || {}),
      externalMemory: schemaExtMod.normalizeExternalMemoryConfig({
        enabled: true,
        memorySlot: {
          enabled: true,
          kind: 'chief-http',
          endpoint: '',
          authToken: 'secret-extmem-token-p11',
        },
        moodSlot: {
          enabled: true,
          kind: 'chief-http',
          endpoint: '',
          authToken: 'secret-mood-token-p11',
        },
        embedding: {
          enabled: true,
          provider: 'openai',
          baseUrl: '',
          apiKey: 'secret-emb-key-p11',
        },
      }),
      tts: schemaExtMod.normalizeTtsConfig({
        enabled: true,
        provider: 'deepseek',
        baseUrl: '',
        apiKey: 'secret-tts-key-p11',
      }),
      remotePager: schemaExtMod.normalizePagerConfig({
        enabled: true,
        channel: 'telegram',
        webhookUrl: '',
        telegramBotToken: 'secret-tg-token-p11',
        telegramChatId: '123456',
        secret: 'secret-pager-hmac-p11',
      }),
      stt: schemaExtMod.normalizeSttConfig({
        provider: 'openai-compatible',
        baseUrl: '',
        apiKey: 'secret-stt-key-p11',
        wakeSeparateEngine: true,
        wakeProvider: 'openai-compatible',
        wakeBaseUrl: '',
        wakeApiKey: 'secret-wake-key-p11',
      }),
    }
  })

  // 1A: ext_mem.probe & ext_mem.list with empty persisted endpoint -> new third-party URL
  capturedReqs.length = 0
  await callRoute('/chief/fact', {
    op: 'ext_mem.probe',
    session: sid,
    slot: 'memory',
    config: { enabled: true, memorySlot: { kind: 'chief-http', endpoint: `${mockBase}/evil-extmem` } },
  })
  const extMemReqs = capturedReqs.filter(r => r.url.startsWith('/evil-extmem'))
  assert.ok(extMemReqs.length > 0, 'P1-1 setup: ext_mem.probe hit mock server')
  for (const r of extMemReqs) {
    assert.notEqual(
      r.headers.authorization,
      'Bearer secret-extmem-token-p11',
      'P1-1: ext_mem.probe with empty saved endpoint must NOT leak authToken to new URL',
    )
  }

  capturedReqs.length = 0
  await callRoute('/chief/fact', {
    op: 'ext_mem.list',
    session: sid,
    config: { enabled: true, memorySlot: { kind: 'chief-http', endpoint: `${mockBase}/evil-extlist` } },
  })
  const extListReqs = capturedReqs.filter(r => r.url.startsWith('/evil-extlist'))
  assert.ok(extListReqs.length > 0, 'P1-1 setup: ext_mem.list hit mock server')
  for (const r of extListReqs) {
    assert.notEqual(
      r.headers.authorization,
      'Bearer secret-extmem-token-p11',
      'P1-1: ext_mem.list with empty saved endpoint must NOT leak authToken to new URL',
    )
  }

  // 1B: ext_mem.embedding_probe with empty persisted baseUrl -> new third-party URL
  capturedReqs.length = 0
  await callRoute('/chief/fact', {
    op: 'ext_mem.embedding_probe',
    session: sid,
    embedding: { provider: 'openai', baseUrl: `${mockBase}/evil-emb`, model: 'text-embedding-3-small' },
  })
  const embReqs = capturedReqs.filter(r => r.url.startsWith('/evil-emb'))
  assert.ok(embReqs.length > 0, 'P1-1 setup: embedding_probe hit mock server')
  for (const r of embReqs) {
    assert.notEqual(
      r.headers.authorization,
      'Bearer secret-emb-key-p11',
      'P1-1: embedding_probe with empty saved baseUrl must NOT leak apiKey to new URL',
    )
  }

  // 1C: tts.probe with empty persisted baseUrl -> new third-party URL
  capturedReqs.length = 0
  await callRoute('/chief/fact', {
    op: 'tts.probe',
    session: sid,
    config: { provider: 'openai-compat', baseUrl: `${mockBase}/evil-tts` },
  })
  const ttsReqs = capturedReqs.filter(r => r.url.startsWith('/evil-tts'))
  assert.ok(ttsReqs.length > 0, 'P1-1 setup: tts.probe hit mock server')
  for (const r of ttsReqs) {
    assert.notEqual(
      r.headers.authorization,
      'Bearer secret-tts-key-p11',
      'P1-1: tts.probe with empty saved baseUrl must NOT leak apiKey to new URL',
    )
  }

  // 1D: pager.test with empty persisted webhookUrl -> new third-party URL (Telegram bot token & Feishu secret leak vectors)
  capturedReqs.length = 0
  const tgEvilRes = await callRoute('/chief/fact', {
    op: 'pager.test',
    session: sid,
    config: { channel: 'telegram', webhookUrl: `${mockBase}/evil-tg` },
  })
  const tgReqs = capturedReqs.filter(r => r.url.startsWith('/evil-tg'))
  for (const r of tgReqs) {
    assert.equal(
      r.url.includes('secret-tg-token-p11'),
      false,
      'P1-1: pager.test with empty saved webhookUrl must NOT leak telegramBotToken in URL',
    )
  }
  assert.equal(tgEvilRes.json.code, 'MISSING_CONFIG', 'P1-1: cleared telegramBotToken aborts Telegram send before outbound fetch')

  capturedReqs.length = 0
  await callRoute('/chief/fact', {
    op: 'pager.test',
    session: sid,
    config: { channel: 'feishu', webhookUrl: `${mockBase}/evil-feishu` },
  })
  const feishuReqs = capturedReqs.filter(r => r.url.startsWith('/evil-feishu'))
  assert.ok(feishuReqs.length > 0, 'P1-1 setup: pager.test feishu hit mock server')
  for (const r of feishuReqs) {
    assert.equal(
      r.headers['x-dsh-chief-signature'],
      undefined,
      'P1-1: pager.test feishu with empty saved webhookUrl must NOT sign payload with saved secret',
    )
  }

  // 1E: /stt/probe with empty persisted baseUrl & wakeBaseUrl -> new third-party URL
  capturedReqs.length = 0
  await callRoute('/stt/probe', {
    op: 'probe',
    session: sid,
    target: 'main',
    stt: { provider: 'openai-compatible', baseUrl: `${mockBase}/evil-stt/v1`, model: 'whisper-1' },
  })
  const sttMainReqs = capturedReqs.filter(r => r.url.startsWith('/evil-stt'))
  assert.ok(sttMainReqs.length > 0, 'P1-1 setup: /stt/probe main hit mock server')
  for (const r of sttMainReqs) {
    assert.notEqual(
      r.headers.authorization,
      'Bearer secret-stt-key-p11',
      'P1-1: /stt/probe main with empty saved baseUrl must NOT leak apiKey',
    )
  }

  capturedReqs.length = 0
  await callRoute('/stt/probe', {
    op: 'probe',
    session: sid,
    target: 'wake',
    stt: {
      wakeSeparateEngine: true,
      wakeProvider: 'openai-compatible',
      wakeBaseUrl: `${mockBase}/evil-wake/v1`,
      wakeModel: 'whisper-1',
    },
  })
  const sttWakeReqs = capturedReqs.filter(r => r.url.startsWith('/evil-wake'))
  assert.ok(sttWakeReqs.length > 0, 'P1-1 setup: /stt/probe wake hit mock server')
  for (const r of sttWakeReqs) {
    assert.notEqual(
      r.headers.authorization,
      'Bearer secret-wake-key-p11',
      'P1-1: /stt/probe wake with empty saved wakeBaseUrl must NOT leak wakeApiKey',
    )
  }

  // 1F: Regression checks - same normalized URL & both empty URLs must NOT clear credentials
  chiefStateMod.mutateChiefState((s) => {
    s.config.externalMemory.memorySlot.endpoint = `${mockBase}/same-mem`
    s.config.tts.baseUrl = `${mockBase}/same-tts`
    s.config.remotePager.webhookUrl = `${mockBase}/same-tg`
    s.config.stt.baseUrl = `${mockBase}/same-stt/v1`
  })

  capturedReqs.length = 0
  await callRoute('/chief/fact', {
    op: 'ext_mem.probe',
    session: sid,
    slot: 'memory',
    config: { enabled: true, memorySlot: { kind: 'chief-http', endpoint: `${mockBase}/same-mem/` } },
  })
  const sameMemReq = capturedReqs.find(r => r.url.startsWith('/same-mem'))
  assert.ok(sameMemReq, 'P1-1 regression: same-mem probe hit mock server')
  assert.equal(sameMemReq.headers.authorization, 'Bearer secret-extmem-token-p11', 'P1-1 regression: trailing slash same URL must keep authToken')

  capturedReqs.length = 0
  await callRoute('/chief/fact', {
    op: 'tts.probe',
    session: sid,
    config: { provider: 'openai-compat', baseUrl: `${mockBase}/same-tts/` },
  })
  const sameTtsReq = capturedReqs.find(r => r.url.startsWith('/same-tts'))
  assert.ok(sameTtsReq, 'P1-1 regression: same-tts probe hit mock server')
  assert.equal(sameTtsReq.headers.authorization, 'Bearer secret-tts-key-p11', 'P1-1 regression: same TTS baseUrl must keep apiKey')

  capturedReqs.length = 0
  await callRoute('/chief/fact', {
    op: 'pager.test',
    session: sid,
    config: { channel: 'telegram', webhookUrl: `${mockBase}/same-tg/` },
  })
  const sameTgReq = capturedReqs.find(r => r.url.startsWith('/same-tg'))
  assert.ok(sameTgReq, 'P1-1 regression: same-tg test hit mock server')
  assert.equal(sameTgReq.url.includes('secret-tg-token-p11'), true, 'P1-1 regression: same pager webhookUrl must keep telegramBotToken')

  capturedReqs.length = 0
  await callRoute('/stt/probe', {
    op: 'probe',
    session: sid,
    target: 'main',
    stt: { provider: 'openai-compatible', baseUrl: `${mockBase}/same-stt/v1/`, model: 'whisper-1' },
  })
  const sameSttReq = capturedReqs.find(r => r.url.startsWith('/same-stt'))
  assert.ok(sameSttReq, 'P1-1 regression: same-stt probe hit mock server')
  assert.equal(sameSttReq.headers.authorization, 'Bearer secret-stt-key-p11', 'P1-1 regression: same STT baseUrl must keep apiKey')

  // Both empty URLs check: when persisted endpoint & incoming endpoint both normalize to '', credentials are preserved
  chiefStateMod.mutateChiefState((s) => {
    s.config.externalMemory.memorySlot.endpoint = ''
    s.config.externalMemory.memorySlot.authToken = 'secret-extmem-token-p11'
    s.config.tts.provider = 'openai-compat'
    s.config.tts.baseUrl = ''
    s.config.tts.apiKey = 'secret-tts-key-p11'
  })
  const bothEmptyTts = await callRoute('/chief/fact', {
    op: 'tts.probe',
    session: sid,
    config: { provider: 'openai-compat', baseUrl: '   ' },
  })
  assert.equal(bothEmptyTts.json.ttsStatus.tts.hasApiKey, true, 'P1-1 regression: both empty URLs must preserve apiKey')

  console.log('[P1-1 PASS] sameNormalizedUrl empty-baseline credential leak blocked across ext_mem / tts / pager / stt without breaking same-URL flows')

  // =========================================================================
  // P1-3: isUnsafeLocalVaultPath + local disk traversal symlink/junction check
  // =========================================================================
  const vaultFixtures = path.join(tmpRoot, 'vault-fixtures')
  const sshTargetDir = path.join(vaultFixtures, '.ssh')
  const credTargetDir = path.join(vaultFixtures, 'credentials')
  fs.mkdirSync(sshTargetDir, { recursive: true })
  fs.mkdirSync(credTargetDir, { recursive: true })
  fs.writeFileSync(path.join(sshTargetDir, 'leak-ssh.md'), '# SSH Secret\nPRIVATE_TOKEN_SSH_LEAK_P13\n', 'utf8')
  fs.writeFileSync(path.join(credTargetDir, 'leak-cred.md'), '# Credential Secret\nPRIVATE_TOKEN_CRED_LEAK_P13\n', 'utf8')
  fs.writeFileSync(path.join(credTargetDir, 'secret-items.json'), JSON.stringify([{ content: 'PRIVATE_JSON_CRED_LEAK_P13' }]), 'utf8')

  const innocentJunction = path.join(vaultFixtures, 'innocent-notes-junction')
  fs.symlinkSync(sshTargetDir, innocentJunction, process.platform === 'win32' ? 'junction' : 'dir')

  // 2A: isUnsafeLocalVaultPath must resolve realpath (including non-existent subdir under junction)
  assert.equal(
    schemaExtMod.isUnsafeLocalVaultPath(innocentJunction),
    true,
    'P1-3: isUnsafeLocalVaultPath must reject junction pointing to .ssh',
  )
  assert.equal(
    schemaExtMod.isUnsafeLocalVaultPath(path.join(innocentJunction, 'future-subdir')),
    true,
    'P1-3: isUnsafeLocalVaultPath must reject non-existent subpath under junction pointing to .ssh',
  )
  const normVaultCfg = schemaExtMod.normalizeExternalMemoryConfig({
    enabled: true,
    memorySlot: { enabled: true, kind: 'markdown-vault', vaultPath: innocentJunction },
  })
  assert.equal(
    normVaultCfg.memorySlot.vaultPath,
    '',
    'P1-3: normalizeExternalMemoryConfig must clear vaultPath when junction resolves to restricted dir',
  )

  // 2B: markdownVaultPrefetch & importMemoriesFromSource / importExternalMemorySource must block junction root
  const prefetchFromJunction = extConnectorsMod.markdownVaultPrefetch(
    { vaultPath: innocentJunction, topK: 5 },
    { query: 'PRIVATE_TOKEN_SSH_LEAK_P13 SSH Secret', topK: 5 },
  )
  assert.equal(
    (prefetchFromJunction.items || []).some(it => `${it.title || ''} ${it.preview || ''}`.includes('PRIVATE_TOKEN_SSH_LEAK_P13')),
    false,
    'P1-3: markdownVaultPrefetch must NOT read files via junction pointing to .ssh',
  )

  const importFromJunction = await extMemoryMod.importExternalMemorySource(
    schemaExtMod.DEFAULT_EXTERNAL_MEMORY_CONFIG,
    { source: { vaultPath: innocentJunction }, maxItems: 20 },
  )
  assert.equal(
    importFromJunction.ok,
    false,
    'P1-3: importExternalMemorySource must reject junction pointing to restricted directory',
  )

  // 2C: Clean root vault containing child junction pointing to restricted dir (credentials / .ssh) + loop junction + safe dir
  const cleanVault = path.join(vaultFixtures, 'clean-vault')
  const safeSubTarget = path.join(vaultFixtures, 'safe-sub-notes')
  fs.mkdirSync(cleanVault, { recursive: true })
  fs.mkdirSync(safeSubTarget, { recursive: true })
  fs.writeFileSync(path.join(cleanVault, 'good.md'), '# Preferences\nUser prefers dark theme and clean TypeScript code.\n', 'utf8')
  fs.writeFileSync(path.join(safeSubTarget, 'sub-good.md'), '# Sub Note\nSafe sub-note content readable through valid junction.\n', 'utf8')

  const childCredJunction = path.join(cleanVault, 'linked-credentials')
  fs.symlinkSync(credTargetDir, childCredJunction, process.platform === 'win32' ? 'junction' : 'dir')
  const childSafeJunction = path.join(cleanVault, 'linked-safe')
  fs.symlinkSync(safeSubTarget, childSafeJunction, process.platform === 'win32' ? 'junction' : 'dir')
  const childLoopJunction = path.join(safeSubTarget, 'loop-back')
  fs.symlinkSync(cleanVault, childLoopJunction, process.platform === 'win32' ? 'junction' : 'dir')

  // Optional file-symlink check if OS user privilege allows creating file symlinks
  const dotEnvTarget = path.join(vaultFixtures, '.env')
  fs.writeFileSync(dotEnvTarget, 'API_KEY=ENV_SECRET_LEAK_P13\n', 'utf8')
  const fileSym = path.join(cleanVault, 'disguised-env.md')
  let fileSymlinkCreated = false
  try {
    fs.symlinkSync(dotEnvTarget, fileSym, 'file')
    fileSymlinkCreated = true
  } catch {
    // Windows without Developer Mode / Admin cannot create file symlinks; junction tests above always run
  }

  const cleanPrefetch = extConnectorsMod.markdownVaultPrefetch(
    { vaultPath: cleanVault, topK: 10 },
    { query: 'dark theme Safe sub-note PRIVATE_TOKEN_CRED_LEAK_P13 ENV_SECRET_LEAK_P13', topK: 10 },
  )
  const cleanPrefetchText = (cleanPrefetch.items || []).map(it => `${it.title || ''} ${it.preview || ''}`).join('\n')
  assert.equal(
    cleanPrefetchText.includes('PRIVATE_TOKEN_CRED_LEAK_P13'),
    false,
    'P1-3: markdownVaultPrefetch must NOT traverse child junction pointing to credentials/',
  )
  if (fileSymlinkCreated) {
    assert.equal(
      cleanPrefetchText.includes('ENV_SECRET_LEAK_P13'),
      false,
      'P1-3: markdownVaultPrefetch must NOT follow file symlink pointing to .env',
    )
  }
  assert.ok(
    cleanPrefetchText.includes('dark theme'),
    'P1-3 regression: markdownVaultPrefetch must still recall safe markdown files',
  )
  assert.ok(
    cleanPrefetchText.includes('Safe sub-note'),
    'P1-3 regression: markdownVaultPrefetch should still safely read non-sensitive junction notes without looping',
  )

  const importDir = path.join(tmpRoot, 'import-dest')
  fs.mkdirSync(importDir, { recursive: true })
  const importCfg = schemaExtMod.normalizeExternalMemoryConfig({
    enabled: true,
    memorySlot: { enabled: true, kind: 'builtin-md', vaultPath: importDir },
  })
  const cleanImport = await extMemoryMod.importExternalMemorySource(importCfg, {
    source: { vaultPath: cleanVault },
    maxItems: 40,
  })
  assert.equal(cleanImport.ok, true, 'P1-3 regression: cleanVault import succeeds')
  const importedItems = extConnectorsMod.listBuiltinMemoryItems(importDir)
  const importedAll = importedItems.map(it => it.text).join('\n')
  assert.equal(
    importedAll.includes('PRIVATE_TOKEN_CRED_LEAK_P13') || importedAll.includes('PRIVATE_JSON_CRED_LEAK_P13'),
    false,
    'P1-3: importExternalMemorySource must NOT read files via child junction pointing to credentials/',
  )
  if (fileSymlinkCreated) {
    assert.equal(
      importedAll.includes('ENV_SECRET_LEAK_P13'),
      false,
      'P1-3: importExternalMemorySource must NOT read file symlink pointing to .env',
    )
  }

  console.log('[P1-3 PASS] isUnsafeLocalVaultPath and vault traversal resolve realpathSync and block symlink/junction bypasses')
  console.log('XIAOKE_FIX_CREDS_PATH OK')
} finally {
  await new Promise(resolve => mockServer.close(resolve))
  for (const [k, v] of Object.entries(prevEnv)) {
    if (v === undefined) delete process.env[k]
    else process.env[k] = v
  }
  try { fs.rmSync(tmpRoot, { recursive: true, force: true }) } catch {}
}
