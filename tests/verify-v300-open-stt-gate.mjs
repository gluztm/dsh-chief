#!/usr/bin/env node
/**
 * verify-v300-open-stt-gate.mjs — DSH Chief v3.0.0 开放 STT 与 DIY 契约门禁（T1–T8）
 */
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG = path.resolve(__dirname, '..')
const modUrl = (rel) => pathToFileURL(path.join(PKG, rel)).href

const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-chief-v300-stt-'))
const prevEnv = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE, DSH_HOME: process.env.DSH_HOME }
process.env.HOME = tmpHome
process.env.USERPROFILE = tmpHome
process.env.DSH_HOME = path.join(tmpHome, '.dsh')
fs.mkdirSync(path.join(process.env.DSH_HOME, 'chief'), { recursive: true })

const SAFETY_MD5 = {
  'src/server/chief-executor.js': '3e67d1f68d7c6be42f83028934e9bdf7',
  'src/server/safety/audit-log.js': '4676b02c29dcf1d1ab8058555f487e2d',
  'src/server/safety/command-analyzer.js': '9660261e4a8cc5c0d8ddaa9b1206966e',
  'src/server/safety/guard-walls.js': 'e4f9df1e0c77da099263e037bdbbcab8',
  'src/server/safety/index.js': '3c9661bd7e281b911413493982a71cce',
  'src/server/safety/invariant-guards.js': '77b40d11322c0c72630a022e0206f1dc',
  'src/server/safety/path-guard.js': 'c01c8a7471b214fe6015e9ea9e018468',
  'src/server/safety/policy-engine.js': 'bd4b4a0f41f186f25dac0622ece0e177',
  'src/server/safety/policy-plugin.js': 'f24fff12e577effa2cd99f3db38219a1',
  'src/server/safety/tool-gate.js': '04a64665a08b87ea24d0575afb5a0a3e',
}

async function run() {
  const schemaExt = await import(modUrl('src/server/core/schema-media-ext.js'))
  const stateMod = await import(modUrl('src/server/core/chief-state.js'))
  const sttMod = await import(modUrl('src/server/extensions/chief-stt.js'))
  const busMod = await import(modUrl('src/server/extensions/extension-bus.js'))
  const routesMod = await import(modUrl('src/server/core/api-routes.js'))
  const redactorMod = await import(modUrl('src/server/extensions/portability-redactor.js'))
  const boardStoreMod = await import(modUrl('src/server/board/board-store.js'))
  const boardSchemaMod = await import(modUrl('src/server/board/board-schema.js'))

  // Start mock STT HTTP server (handles /v1/audio/transcriptions, /local/multi, /local/json, /wake, /probe)
  const receivedReqs = []
  const mockServer = http.createServer((req, res) => {
    const chunks = []
    req.on('data', c => chunks.push(c))
    req.on('end', () => {
      const buf = Buffer.concat(chunks)
      const bodyStr = buf.toString('utf8')
      receivedReqs.push({
        url: req.url,
        method: req.method,
        headers: { ...req.headers },
        bodyStr,
        bytes: buf.length,
      })
      res.setHeader('content-type', 'application/json')
      if (req.url.startsWith('/v1/audio/transcriptions')) {
        res.end(JSON.stringify({ text: 'OpenAI Mock OK' }))
      } else if (req.url.startsWith('/local/multi')) {
        res.end(JSON.stringify({ data: { segments: { '0': { text: 'Local Multipart OK' } } } }))
      } else if (req.url.startsWith('/local/json')) {
        const parsed = JSON.parse(bodyStr || '{}')
        res.end(JSON.stringify({ result: parsed.mimeType ? 'Local JSON OK' : 'bad' }))
      } else if (req.url.startsWith('/wake/v1/audio/transcriptions')) {
        res.end(JSON.stringify({ text: '唤醒成功 参谋长' }))
      } else if (req.url.startsWith('/probe/v1/audio/transcriptions')) {
        res.end(JSON.stringify({ text: '' }))
      } else {
        res.statusCode = 404
        res.end(JSON.stringify({ error: 'not found' }))
      }
    })
  })
  await new Promise(resolve => mockServer.listen(0, '127.0.0.1', resolve))
  const port = mockServer.address().port
  const baseUrl = `http://127.0.0.1:${port}`

  const sid = 'sess-v300-stt-1'
  stateMod.activateChiefSession(sid, 'stt-test')
  const bFile = path.join(tmpHome, 'board-stt.json')
  const runtime = {
    get(name) {
      if (name === 'connection') {
        return {
          requestRejection({ headers = {} }) {
            const org = String(headers.origin || '').toLowerCase()
            if (org && !org.includes('127.0.0.1') && !org.includes('localhost')) return 403
            return 0
          },
        }
      }
      return null
    },
  }
  const hostState = {
    digestSeenByAgent: new Map(),
    lastModelTurnAt: new Map(),
    coldCompactInFlight: new Set(),
    lastExtContextReport: null,
    extensionBus: null,
    activeRuntime: runtime,
  }
  const deps = {
    hostState,
    resolveRootSessionId: s => String(s || '').trim() || 'global',
    boardFile: () => bFile,
    boardFileFor: () => bFile,
    loadChiefState: stateMod.loadChiefState,
    saveChiefState: stateMod.saveChiefState,
    ensureWorkspace: stateMod.ensureWorkspace,
    normalizeText: (s, max = 500) => String(s || '').trim().slice(0, max),
    boundaries: () => ({ allowed: [], forbidden: [], notes: [] }),
  }
  Object.assign(deps, boardStoreMod.createBoardStore(deps))
  deps.saveBoard(boardSchemaMod.emptyBoard(), bFile)
  const bus = busMod.createChiefExtensionBus(deps, null)
  hostState.extensionBus = bus

  const sampleWav = sttMod.synthesizeProbeSilentWav(200)

  try {
    // T1: Schema normalization + write-only secret redaction + clear flags
    const rawStt = schemaExt.normalizeSttConfig({
      provider: 'openai-compatible',
      baseUrl: `${baseUrl}/v1`,
      model: 'whisper-1',
      apiKey: 'sk-super-secret-value-123456',
      wakeSeparateEngine: true,
      wakeApiKey: 'sk-wake-secret-999999',
      extraHeadersJson: '{"x-custom-token":"hdr-secret-abc"}',
    })
    assert.equal(rawStt.apiKey, 'sk-super-secret-value-123456')
    const uiSafe = schemaExt.redactSttConfigForUi(rawStt)
    assert.equal(uiSafe.apiKey, '', 'T1: apiKey redacted in UI view')
    assert.equal(uiSafe.hasApiKey, true, 'T1: hasApiKey true')
    assert.equal(uiSafe.wakeApiKey, '', 'T1: wakeApiKey redacted in UI view')
    assert.equal(uiSafe.hasWakeApiKey, true, 'T1: hasWakeApiKey true')
    assert.equal(uiSafe.extraHeadersJson, '', 'T1: extraHeadersJson redacted')
    assert.equal(uiSafe.hasExtraHeaders, true, 'T1: hasExtraHeaders true')
    assert.deepEqual(uiSafe.extraHeaderKeys, ['x-custom-token'], 'T1: exposes only header key names')
    assert.equal(redactorMod.containsLeakedSecret('hello world'), false)
    assert.equal(redactorMod.containsLeakedSecret('sk-proj-abcdefghijklmnopqrstuvwxyz0123456789'), true)

    const cleared = schemaExt.normalizeSttConfig({ clearApiKey: true, clearExtraHeaders: true }, rawStt)
    assert.equal(cleared.apiKey, '', 'T1: clearApiKey wipes stored key')
    assert.equal(cleared.extraHeadersJson, '', 'T1: clearExtraHeaders wipes headers')

    // T2: openai-compatible mock transcription (multipart + headers + prompt)
    const t2Cfg = schemaExt.normalizeSttConfig({
      provider: 'openai-compatible',
      baseUrl: `${baseUrl}/v1`,
      model: 'whisper-test-v1',
      apiKey: 'test-oa-key',
      language: 'zh-CN',
      prompt: 'DSH,参谋长',
      extraHeadersJson: '{"x-tenant":"chief-diy"}',
    })
    const t2Res = await sttMod.transcribeChiefAudioV3(
      runtime,
      { sttCfg: t2Cfg, extensionBus: bus },
      { audioBase64: sampleWav.toString('base64'), mimeType: 'audio/wav' },
    )
    assert.equal(t2Res.ok, true, 'T2: openai-compatible succeeded')
    assert.equal(t2Res.text, 'OpenAI Mock OK')
    const oaReq = receivedReqs.find(r => r.url === '/v1/audio/transcriptions')
    assert.ok(oaReq && oaReq.headers.authorization === 'Bearer test-oa-key', 'T2: Bearer auth sent')
    assert.equal(oaReq.headers['x-tenant'], 'chief-diy', 'T2: custom header sent')
    assert.ok(oaReq.bodyStr.includes('whisper-test-v1'), 'T2: model multipart part included')
    assert.ok(oaReq.bodyStr.includes('DSH,参谋长'), 'T2: hotword prompt included')

    // T3: local-http multipart nested path & json-base64
    const t3MultiCfg = schemaExt.normalizeSttConfig({
      provider: 'local-http',
      baseUrl: `${baseUrl}/local/multi`,
      localHttpFormat: 'multipart',
      localHttpFileField: 'audio',
      localHttpTextPath: 'data.segments.0.text',
    })
    const t3Multi = await sttMod.transcribeChiefAudioV3(
      runtime,
      { sttCfg: t3MultiCfg, extensionBus: bus },
      { audioBase64: sampleWav.toString('base64'), mimeType: 'audio/wav' },
    )
    assert.equal(t3Multi.ok, true)
    assert.equal(t3Multi.text, 'Local Multipart OK', 'T3: nested object path extracted')

    const t3JsonCfg = schemaExt.normalizeSttConfig({
      provider: 'local-http',
      baseUrl: `${baseUrl}/local/json`,
      localHttpFormat: 'json-base64',
      localHttpTextPath: 'result',
    })
    const t3Json = await sttMod.transcribeChiefAudioV3(
      runtime,
      { sttCfg: t3JsonCfg, extensionBus: bus },
      { audioBase64: sampleWav.toString('base64'), mimeType: 'audio/wav' },
    )
    assert.equal(t3Json.ok, true)
    assert.equal(t3Json.text, 'Local JSON OK', 'T3: json-base64 mode works')

    // T4: Extension bus registerSttProvider + disable/secret/unregister guards
    let leakMode = false
    bus.registerSatellite({ id: 'stt-sat-1', name: 'STT Sat', capabilities: ['stt'] })
    bus.publicApi.registerSttProvider({
      id: 'stt-sat-1',
      satelliteId: 'stt-sat-1',
      name: 'Test Extension STT',
      kind: 'local',
      async transcribe() {
        if (leakMode) return { ok: true, text: 'Bearer sk-proj-abcdefghijklmnopqrstuvwxyz0123456789' }
        return { ok: true, text: 'Extension STT OK' }
      },
    })
    const t4Cfg = schemaExt.normalizeSttConfig({ provider: 'extension', extensionProviderId: 'stt-sat-1' })
    const t4Ok = await sttMod.transcribeChiefAudioV3(
      runtime,
      { sttCfg: t4Cfg, extensionBus: bus },
      { audioBase64: sampleWav.toString('base64'), mimeType: 'audio/wav' },
    )
    assert.equal(t4Ok.ok, true)
    assert.equal(t4Ok.text, 'Extension STT OK', 'T4: extension provider transcribed')

    leakMode = true
    const t4Leak = await sttMod.transcribeChiefAudioV3(
      runtime,
      { sttCfg: t4Cfg, extensionBus: bus },
      { audioBase64: sampleWav.toString('base64'), mimeType: 'audio/wav' },
    )
    assert.equal(t4Leak.ok, false, 'T4: secret leak from extension blocked')
    assert.equal(t4Leak.code, 'SECRET_REJECTED')
    leakMode = false

    // Disable satellite -> blocked
    bus.setSatelliteEnabled('stt-sat-1', false)
    const t4Disabled = await sttMod.transcribeChiefAudioV3(
      runtime,
      { sttCfg: t4Cfg, extensionBus: bus },
      { audioBase64: sampleWav.toString('base64'), mimeType: 'audio/wav' },
    )
    assert.equal(t4Disabled.ok, false, 'T4: disabled satellite STT rejected')
    assert.equal(t4Disabled.code, 'EXT_STT_DISABLED')
    bus.unregisterSatellite('stt-sat-1')
    assert.equal(sttMod.listSttProviders(bus).some(p => p.id === 'stt-sat-1'), false, 'T4: unregister cleans up STT provider')

    // T5: Wake word dual-path routing (`mode: 'wake'` -> `routeMode: 'wake'`)
    const t5Cfg = schemaExt.normalizeSttConfig({
      provider: 'openai-compatible',
      baseUrl: `${baseUrl}/v1`,
      model: 'main-big-model',
      wakeSeparateEngine: true,
      wakeProvider: 'openai-compatible',
      wakeBaseUrl: `${baseUrl}/wake/v1`,
      wakeModel: 'wake-tiny-model',
    })
    const t5Wake = await sttMod.transcribeChiefAudioV3(
      runtime,
      { sttCfg: t5Cfg, extensionBus: bus },
      { audioBase64: sampleWav.toString('base64'), mimeType: 'audio/wav', mode: 'wake' },
    )
    assert.equal(t5Wake.ok, true)
    assert.equal(t5Wake.text, '唤醒成功 参谋长', 'T5: wake routed to separate wake endpoint')
    assert.equal(t5Wake.routeMode, 'wake')

    const t5Main = await sttMod.transcribeChiefAudioV3(
      runtime,
      { sttCfg: t5Cfg, extensionBus: bus },
      { audioBase64: sampleWav.toString('base64'), mimeType: 'audio/wav', mode: 'dictation' },
    )
    assert.equal(t5Main.text, 'OpenAI Mock OK', 'T5: dictation stays on main engine')
    assert.equal(t5Main.routeMode, 'main')

    // T6: auto fallback chain (failing dsh-local -> openai-compatible)
    const t6Cfg = schemaExt.normalizeSttConfig({
      provider: 'auto',
      fallbackChain: ['dsh-local', 'openai-compatible'],
      baseUrl: `${baseUrl}/v1`,
      model: 'whisper-1',
    })
    const t6Fallback = await sttMod.transcribeChiefAudioV3(
      runtime,
      { sttCfg: t6Cfg, extensionBus: bus },
      { audioBase64: sampleWav.toString('base64'), mimeType: 'audio/wav' },
    )
    assert.equal(t6Fallback.ok, true, 'T6: auto chain falls back to working provider')
    assert.equal(t6Fallback.text, 'OpenAI Mock OK')

    // T7: HTTP /api/dsh-chief/stt/probe via createApiRoutes + endpoint-change secret isolation
    const st = stateMod.loadChiefState()
    const ws = stateMod.ensureWorkspace(st, sid)
    ws.config.stt = schemaExt.normalizeSttConfig({
      provider: 'openai-compatible',
      baseUrl: `${baseUrl}/probe/v1`,
      apiKey: 'stored-secret-should-not-leak-to-new-host',
    })
    stateMod.saveChiefState(st)
    const routesApi = routesMod.createApiRoutes(deps)
    const routeList = routesApi.routeTable(runtime)
    const probeRoute = routeList.find(r => r.path.endsWith('/stt/probe'))
    assert.ok(probeRoute, 'T7: /stt/probe route mounted in createApiRoutes')
    const apiServer = http.createServer((req, res) => {
      if (req.url.startsWith(probeRoute.path)) {
        void probeRoute.handler(req, res)
      } else {
        res.statusCode = 404; res.end()
      }
    })
    await new Promise(resolve => apiServer.listen(0, '127.0.0.1', resolve))
    const apiPort = apiServer.address().port
    try {
      const badOrigin = await fetch(`http://127.0.0.1:${apiPort}${probeRoute.path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://attacker.test' },
        body: JSON.stringify({ op: 'providers', session: sid }),
      })
      assert.equal(badOrigin.status, 403, 'T7: cross-origin rejected')

      receivedReqs.length = 0
      const isoProbe = await fetch(`http://127.0.0.1:${apiPort}${probeRoute.path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: `http://127.0.0.1:${apiPort}` },
        body: JSON.stringify({
          op: 'probe',
          session: sid,
          target: 'main',
          stt: {
            provider: 'openai-compatible',
            baseUrl: `${baseUrl}/v1`, // changed from /probe to /v1!
            model: 'whisper-1',
          },
        }),
      })
      assert.equal(isoProbe.status, 200)
      const isoJson = await isoProbe.json()
      assert.equal(isoJson.ok, true)
      const sentToNewHost = receivedReqs.find(r => r.url === '/v1/audio/transcriptions')
      assert.ok(sentToNewHost, 'T7: probe hit draft endpoint')
      assert.equal(sentToNewHost.headers.authorization, undefined, 'T7: stored apiKey NOT leaked to changed endpoint')
    } finally {
      await new Promise(resolve => apiServer.close(resolve))
    }

    // T8: Contract docs, E7 budget, zero banned words, 10 MD5 safety locks
    const contractFiles = [
      'docs/contracts/README.md',
      'docs/contracts/extension-v1.md',
      'docs/contracts/stt-provider-v1.md',
      'docs/contracts/prompts-v1.md',
      'docs/contracts/themes-and-packs-v1.md',
    ]
    for (const rel of contractFiles) {
      const full = path.join(PKG, rel)
      assert.equal(fs.existsSync(full), true, `T8: contract doc exists: ${rel}`)
      const txt = fs.readFileSync(full, 'utf8')
      assert.ok(txt.length > 100, `T8: contract doc non-empty: ${rel}`)
      assert.equal(txt.includes('\u505a\u68a6'), false, `T8: zero banned term in ${rel}`)
    }

    const e7Size = ['src/server/extensions/extension-bus.js', 'src/server/core/api-handlers-v260.js', 'src/client/v3/extension-slots.js']
      .reduce((acc, rel) => acc + fs.statSync(path.join(PKG, rel)).size, 0)
    assert.ok(e7Size <= 40960, `T8: E7 budget <= 40960B (actual ${e7Size})`)

    for (const [rel, expectedMd5] of Object.entries(SAFETY_MD5)) {
      const actual = crypto.createHash('md5').update(fs.readFileSync(path.join(PKG, rel), 'utf8')).digest('hex')
      assert.equal(actual, expectedMd5, `T8: safety kernel MD5 lock intact: ${rel}`)
    }

    console.log('V300_OPEN_STT_GATE OK (T1-T8 = 8/8)')
  } finally {
    await new Promise(resolve => mockServer.close(resolve))
    process.env.HOME = prevEnv.HOME
    process.env.USERPROFILE = prevEnv.USERPROFILE
    process.env.DSH_HOME = prevEnv.DSH_HOME
    fs.rmSync(tmpHome, { recursive: true, force: true })
  }
}

run().catch((err) => {
  console.error('V300_OPEN_STT_GATE FAILED:', err)
  process.exit(1)
})
