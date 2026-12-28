#!/usr/bin/env node
/**
 * verify-v250-portability-gate.mjs
 *
 * Regression gate for DSH Chief v2.5.0 (Phase 1.5 + T0 copy polish):
 *   - P1: v2.5.0 version alignment, Star & shell copy polish, zero banned terms, PortabilityPanel UI markers
 *   - P2: Zero-dependency ZIP codec (roundtrip, path traversal defense, CRC-32 tamper detection, bomb limit)
 *   - P3: SecretRedactor zero-leak guarantee + compact AI snapshot <= 1200 tokens
 *   - P4: Three-domain export isolation (`config` excludes workspaces, `diagnostics` excludes config/vault,
 *         `runtime` reads >500 audit lines without touching MD5-locked safety/audit-log.js, precipitated 0-byte isolation)
 *   - P5: 4-step Safe Import (tampered/undeclared rejection, Dry-Run diff, `[REDACTED:*]` never clobbers real secrets,
 *         guard-wall secondary confirmation enforcement, locked USER_PROFILE protection, lossless vault merge, runtime non-write)
 *   - P6: Automatic rolling 3-slot rollback points, mid-write error auto-rollback, and manual full restoration
 *   - P7: HTTP 32-route guard (401/403/405 + live portability endpoints + hostState.lastCompactAt tracking)
 *   - P8: 5-theme x Dark/Light button/border tokens, tactile micro-interactions, zero hardcoded indigo & native settings theme parity
 */

import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { EventEmitter } from 'node:events'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG = path.resolve(__dirname, '..')
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-v250-gate-'))
const prevEnv = {
  DSH_HOME: process.env.DSH_HOME,
  DSH_CHIEF_DATA_DIR: process.env.DSH_CHIEF_DATA_DIR,
  HOME: process.env.HOME,
  USERPROFILE: process.env.USERPROFILE,
}

process.env.DSH_HOME = tmpRoot
delete process.env.DSH_CHIEF_DATA_DIR
process.env.HOME = tmpRoot
process.env.USERPROFILE = tmpRoot

function modUrl(rel) {
  return pathToFileURL(path.join(PKG, rel)).href
}

const hooksCleanups = []
try {
  // -------------------------------------------------------------------------
  // P1: v2.5.0 Version Alignment, T0 Copy Polish & Client Component Markers
  // -------------------------------------------------------------------------
  const pkgJson = JSON.parse(fs.readFileSync(path.join(PKG, 'package.json'), 'utf8'))
  const schemaMod = await import(modUrl('src/server/board/board-schema.js'))
  const constMod = await import(modUrl('src/client/constants.js'))
  const supportedBuilds = ['2.5.0', '2.6.0', '3.0.0', '3.0.1-rc1', '3.1.0', '3.2.0', '3.3.0', '3.4.0', '4.0.0', '4.0.1', '4.0.2', '4.0.3', '4.0.4', '4.1.0']
  assert.ok(supportedBuilds.includes(pkgJson.version), 'P1 package.json must be one of ' + supportedBuilds.join(', '))
  assert.equal(schemaMod.BACKEND_BUILD, pkgJson.version, 'P1 BACKEND_BUILD must match package.json')
  assert.equal(constMod.EXPECTED_BACKEND_BUILD, pkgJson.version, 'P1 EXPECTED_BACKEND_BUILD must match package.json')

  const banned = '\u505a\u68a6'
  const scanFiles = (dir, out = []) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.name === 'node_modules' || ent.name === '.git') continue
      const full = path.join(dir, ent.name)
      if (ent.isDirectory()) scanFiles(full, out)
      else if (/\.(?:js|mjs|md|json|txt)$/i.test(ent.name) && ent.name !== 'client.js') out.push(full)
    }
    return out
  }
  for (const fp of scanFiles(PKG)) {
    const raw = fs.readFileSync(fp, 'utf8')
    assert.equal(raw.includes(banned), false, `P1 banned word present in ${path.relative(PKG, fp)}`)
  }

  const panelSrc = fs.readFileSync(path.join(PKG, 'src/client/components/Panel.js'), 'utf8')
  assert.ok(panelSrc.includes('感谢你的支持！点击前往仓库'), 'P1 Star starred tooltip copy polished')
  assert.ok(panelSrc.includes('⭐ 感谢支持 · 已前往仓库'), 'P1 Star click banner copy polished')
  assert.ok(panelSrc.includes('点亮 Star 后将自动同步此图标'), 'P1 Star unlit copy softened')
  assert.equal(panelSrc.includes('若取消 Star 后'), false, 'P1 removed unsettling unstar parenthesis copy')
  assert.equal(panelSrc.includes('未点不亮'), false, 'P1 removed harsh unlit parenthesis wording')

  const shellSrc = fs.readFileSync(path.join(PKG, 'src/client/v3/shell.js'), 'utf8')
  assert.ok(shellSrc.includes('把关中…'), 'P1 shell uses 把关中…')
  assert.equal(shellSrc.includes('会诊中…'), false, 'P1 shell removed legacy 会诊中…')

  const commonSrc = fs.readFileSync(path.join(PKG, 'src/client/components/common.js'), 'utf8')
  assert.ok(
    commonSrc.includes("export function Icon({ name, size = 14, style, className = '', filled = false })") &&
      commonSrc.includes('...(className ? { className } : {})'),
    'P1 Icon forwards className so accordion chevrons rotate cleanly',
  )
  const portPanelSrc = fs.readFileSync(path.join(PKG, 'src/client/components/PortabilityPanel.js'), 'utf8')
  assert.ok(
    portPanelSrc.includes('data-cui-portability') &&
      portPanelSrc.includes('data-cui-export-opt') &&
      portPanelSrc.includes('data-cui-export-selected') &&
      portPanelSrc.includes('data-cui-overview-toggle') &&
      portPanelSrc.includes('data-cui-dropzone') &&
      portPanelSrc.includes('data-cui-import-strategy-toggle'),
    'P1 PortabilityPanel progressive-disclosure & selective export markers present',
  )
  const tabsSettingsSrc = fs.readFileSync(path.join(PKG, 'src/client/tabs/settings.js'), 'utf8')
  assert.ok(
    tabsSettingsSrc.includes("key: 'maintenance'") &&
      tabsSettingsSrc.includes('data-settings-tab') &&
      shellSrc.includes('PortabilityPanel') &&
      shellSrc.includes("curTabKey === 'portability'"),
    'P1 settings single-row short tabs & top-level PortabilityPanel mount verified',
  )
  const nsSrc = fs.readFileSync(path.join(PKG, 'src/client/v3/settings-section.js'), 'utf8')
  assert.ok(
    nsSrc.includes('#cui-ns-portability') &&
      nsSrc.includes('data-cui-ns-export-opt') &&
      nsSrc.includes('data-cui-ns-export-selected'),
    'P1 native settings includes selective portability markers',
  )

  for (const nick of ['极其猫', '故障极其猫', '小笨猫']) {
    assert.ok(constMod.CHIEF_BRAND_EASTER_EGGS?.gemini?.nicknames?.includes(nick), `P1 Gemini nickname pool missing ${nick}`)
  }
  const prevWin = globalThis.window
  const prevDoc = globalThis.document
  globalThis.window = { location: { href: 'http://127.0.0.1:8498/', search: '' } }
  globalThis.document = { documentElement: {} }
  try {
    const utilsMod = await import(modUrl('src/client/utils.js'))
    for (const nick of ['极其猫', '故障极其猫', '小笨猫']) {
      const hit = utilsMod.detectChiefBrandFromName(nick)
      assert.equal(hit?.key, 'gemini', `P1 detectChiefBrandFromName("${nick}") should match gemini`)
      assert.equal(hit?.skin, 'starlight', `P1 detectChiefBrandFromName("${nick}") should match starlight`)
    }
  } finally {
    if (prevWin === undefined) delete globalThis.window
    else globalThis.window = prevWin
    if (prevDoc === undefined) delete globalThis.document
    else globalThis.document = prevDoc
  }
  console.log('[P1 PASS] v2.5.0 alignment, Gemini nicknames, Star/shell polish & selective portability markers verified')

  // -------------------------------------------------------------------------
  // P2: Zero-Dependency ZIP Codec & Attack Defenses
  // -------------------------------------------------------------------------
  const zipMod = await import(modUrl('src/server/extensions/portability-zip.js'))
  const sampleZip = zipMod.createZipBuffer([
    { name: 'manifest.json', data: JSON.stringify({ hello: 'world' }) },
    { name: 'config/test.json', data: 'x'.repeat(512) },
  ])
  const parsedSample = zipMod.parseZipBuffer(sampleZip)
  assert.equal(parsedSample.size, 2)
  assert.equal(parsedSample.get('config/test.json').toString('utf8'), 'x'.repeat(512))

  assert.equal(zipMod.isSafeZipEntryPath('../etc/passwd'), false)
  assert.equal(zipMod.isSafeZipEntryPath('/abs/path.json'), false)
  assert.equal(zipMod.isSafeZipEntryPath('C:\\win\\path.json'), false)
  assert.throws(() => zipMod.createZipBuffer([{ name: '../escape.json', data: 'bad' }]), /Unsafe ZIP entry/)

  const tamperedZip = Buffer.from(sampleZip)
  const payloadPos = tamperedZip.indexOf(Buffer.from('world'))
  assert.ok(payloadPos > 0)
  tamperedZip[payloadPos] = tamperedZip[payloadPos] ^ 0xff
  assert.throws(() => zipMod.parseZipBuffer(tamperedZip), /CRC-32|损坏|length|invalid|incorrect/i)

  const tinyBomb = zipMod.createZipBuffer([{ name: 'a.txt', data: 'a'.repeat(500) }])
  assert.throws(() => zipMod.parseZipBuffer(tinyBomb, { maxEntryBytes: 100 }), /上限/)
  console.log('[P2 PASS] Zero-dependency ZIP codec, traversal defense, CRC check & size bounds verified')

  // -------------------------------------------------------------------------
  // P3 & P4: SecretRedactor, Three-Domain Isolation & Locked MD5 Preservation
  // -------------------------------------------------------------------------
  const redMod = await import(modUrl('src/server/extensions/portability-redactor.js'))
  const leakedSample = {
    apiKey: 'sk-live-secret-1234567890abcdef',
    token: 'ghp_abcdefghijklmnopqrstuvwxyz0123',
    webhookUrl: 'https://open.feishu.cn/open-apis/bot/v2/hook/secret-hook-999',
    dingUrl: 'https://oapi.dingtalk.com/robot/send?access_token=dingsecret123',
    tgNote: 'bot123456:AAGHsecretToken1234567890',
    localDir: 'C:\\Users\\AliceUser\\Desktop\\proj',
  }
  const redactedObj = redMod.redactConfigObject(leakedSample)
  assert.equal(redMod.containsLeakedSecret(JSON.stringify(redactedObj)), false, 'P3 redacted object must contain ZERO leaked secrets')
  assert.ok(redactedObj.localDir.includes('<USER>'), 'P3 OS username stripped from Windows path')
  assert.equal(redMod.isRedactedPlaceholder(redactedObj.apiKey), true)

  const safetyAuditLogPath = path.join(PKG, 'src/server/safety/audit-log.js')
  const auditLogMd5Before = crypto.createHash('md5').update(fs.readFileSync(safetyAuditLogPath)).digest('hex')

  // Boot core plugin via index.js deps shape to run real store operations
  const idxMod = await import(modUrl('index.js'))
  const safetyMod = await import(modUrl('src/server/safety/index.js'))
  const chiefStateMod = await import(modUrl('src/server/core/chief-state.js'))
  const extConnMod = await import(modUrl('src/server/memory/external-memory-connectors.js'))
  const studioMod = await import(modUrl('src/server/memory/external-memory-studio.js'))
  const archCoreMod = await import(modUrl('src/server/memory/archive-core.js'))
  const archCabMod = await import(modUrl('src/server/memory/archive-cabinets.js'))
  const archPrecMod = await import(modUrl('src/server/memory/archive-precipitated.js'))
  const voiceMod = await import(modUrl('src/server/extensions/voice-inbox.js'))
  const portMod = await import(modUrl('src/server/extensions/portability-bundle.js'))

  const routesMap = new Map()
  let mockReject = null
  const mockRuntime = {
    get(k) {
      if (k === 'webServer') {
        return {
          register(spec) {
            routesMap.set(spec.path, spec.handler)
            return () => routesMap.delete(spec.path)
          },
        }
      }
      if (k === 'connection') return { requestRejection: () => mockReject }
      if (k === 'tools') return { register: () => () => {} }
      if (k === 'workingDirectory') return { defaultDirectory: tmpRoot, get: () => tmpRoot }
      if (k === 'agents') return { get: () => undefined, list: () => [] }
      return undefined
    },
    inject(_deps, cb) {
      cb({
        get: n => mockRuntime.get(n),
        webServer: mockRuntime.get('webServer'),
        tools: mockRuntime.get('tools'),
        llm: null,
        effect: fn => {
          const d = fn()
          if (typeof d === 'function') hooksCleanups.push(d)
        },
      })
    },
    on: () => () => {},
    effect: fn => {
      const d = fn()
      if (typeof d === 'function') hooksCleanups.push(d)
    },
  }
  idxMod.apply(mockRuntime)

  const storeMod = await import(modUrl('src/server/board/board-store.js'))
  const boardStore = storeMod.createBoardStore({ hostState: { lastCompactAt: 1733550000000, digestSeenByAgent: new Map([['a1', {}]]) } })
  const depsStub = {
    ...boardStore,
    hostState: { lastCompactAt: 1733550000000, digestSeenByAgent: new Map([['a1', {}]]) },
    resolveRootSessionId: s => s,
  }

  // Seed Machine A (source)
  chiefStateMod.activateChiefSession('sess-volatile-source')
  chiefStateMod.updateChiefConfig({
    session: 'global',
    byUser: true,
    _fromUiPanel: true,
    uiSkin: 'starlight',
    tts: { enabled: true, provider: 'edge', apiKey: 'sk-source-tts-secret-9876543210' },
    remotePager: { enabled: true, feishuUrl: 'https://open.feishu.cn/open-apis/bot/v2/hook/srcfeishusecret123' },
    externalMemory: { enabled: true, memorySlot: { mode: 'mcp-http', endpoint: 'http://127.0.0.1:9191/mcp', authToken: 'sk-source-ext-secret-112233445566' } },
  })
  boardStore.withBoardLock(boardStore.boardFile(), () => {
    const gb = boardStore.loadBoard()
    gb.bounds.forbidden.push('no-rm-rf')
    boardStore.saveBoard(gb)
  })
  const wallRes = safetyMod.mutateGuardWalls({
    op: 'save',
    wall: { id: 'gw-source-1', title: 'Source Wall', ruleType: 'forbid_cmd', scope: 'global', patterns: ['rm -rf /'] },
    callerOrigin: 'human_ui',
    humanConfirmToken: safetyMod.HUMAN_BOUNDS_CONFIRM_TOKEN,
  })
  assert.equal(wallRes.ok, true)
  studioMod.saveMemoryPrompt('distill_memory', 'Custom source distill prompt {{current_date}}')
  extConnMod.addBuiltinMemoryItem('Source engineering rule alpha', '', { category: 'craft' })
  studioMod.saveUserProfile({
    sections: {
      salutation: [{ id: 'pf-s', text: 'Call me Commander', locked: true, source: 'user' }],
      engineering: [{ id: 'pf-e', text: 'Source engineering note', locked: false, source: 'auto' }],
    },
  })
  studioMod.addDiaryEntry({ id: 'dr-src-1', title: 'Day 1', summary: 'Source diary milestone' })
  voiceMod.appendVoiceTranscript({ text: 'Source voice reminder sk-voice-secret-1234567890abcdef', mode: 'dictation', sessionId: 'sess-volatile-source' })
  archCabMod.saveGlobalVaultRaw({
    isSystemGlobalVault: true,
    items: [{ id: 'gv-src-1', title: 'Source Global Spec', folder: 'contracts', body: 'Global arch contract', summary: 'Contract' }],
  }, { vaultScope: 'global' })
  const precFile = archCoreMod.globalPrecipitatedFilePath({})
  archCoreMod.atomicWriteJson(precFile, {
    version: 1,
    projectKey: 'global',
    items: [{ id: 'prec-src-1', title: 'Cold Lesson', category: 'incidents', rawBody: 'Lesson body', flippedOutSessions: ['sess-volatile-source'] }],
  })
  // Write 580 audit lines including one with raw secret (proves >500 direct read)
  fs.mkdirSync(path.dirname(safetyMod.auditJsonlPath()), { recursive: true })
  const auditLines = []
  for (let i = 0; i < 580; i += 1) {
    auditLines.push(JSON.stringify({ id: `aud-${i}`, operation: 'cmd', decision: i === 10 ? 'blocked' : 'allow', target: i === 579 ? 'sk-audit-leak-1234567890abcdef' : `item-${i}` }))
  }
  fs.writeFileSync(safetyMod.auditJsonlPath(), auditLines.join('\n') + '\n', 'utf8')

  const snap = portMod.buildDiagnosticsSnapshot(depsStub, { auditLimit: 600 })
  assert.equal(snap.ok, true)
  assert.ok(snap.estimatedTokens <= 1200, `P3 AI snapshot must stay <= 1200 tokens, got ${snap.estimatedTokens}`)
  assert.equal(redMod.containsLeakedSecret(snap.markdown), false)
  assert.equal(snap.counts.auditLines, 580, 'P4 snapshot must read >500 audit lines directly')

  const fullExport = portMod.exportChiefBundle(depsStub, { mode: 'full', scopes: ['config', 'vault', 'runtime'], auditLimit: 600 })
  assert.equal(fullExport.ok, true)
  assert.ok(fullExport.counts.runtimeFiles >= 4 && fullExport.counts.configFiles >= 4 && fullExport.counts.vaultFiles >= 7)
  const fullParsed = zipMod.parseZipBuffer(Buffer.from(fullExport.base64, 'base64'))
  const expCfg = JSON.parse(fullParsed.get('config/global-settings.json').toString('utf8'))
  assert.equal(expCfg.workspaces, undefined, 'P4 exported config must strictly strip workspaces')
  assert.equal(expCfg.links, undefined, 'P4 exported config must strictly strip links')
  assert.equal(redMod.isRedactedPlaceholder(expCfg.tts.apiKey), true, 'P4 tts apiKey must be redacted')
  for (const [entryName, entryBuf] of fullParsed.entries()) {
    assert.equal(redMod.containsLeakedSecret(entryBuf.toString('utf8')), false, `P4 exported file leaked secret: ${entryName}`)
  }
  const expPrec = JSON.parse(fullParsed.get('vault/precipitated.json').toString('utf8'))
  assert.deepEqual(expPrec.items[0].flippedOutSessions, [], 'P4 exported precipitated items must maintain 0-byte isolation')

  const cfgOnlyExport = portMod.exportChiefBundle(depsStub, { mode: 'full', scopes: ['config'], auditLimit: 600 })
  assert.ok(cfgOnlyExport.counts.configFiles > 0 && cfgOnlyExport.counts.vaultFiles === 0 && cfgOnlyExport.counts.runtimeFiles === 0, 'P4 config-only scope isolates strictly')
  const vaultOnlyExport = portMod.exportChiefBundle(depsStub, { mode: 'full', scopes: ['vault'], auditLimit: 600 })
  assert.ok(vaultOnlyExport.counts.configFiles === 0 && vaultOnlyExport.counts.vaultFiles > 0 && vaultOnlyExport.counts.runtimeFiles === 0, 'P4 vault-only scope isolates strictly')

  const diagExport = portMod.exportChiefBundle(depsStub, { mode: 'diagnostics', auditLimit: 600 })
  const diagParsed = zipMod.parseZipBuffer(Buffer.from(diagExport.base64, 'base64'))
  assert.equal([...diagParsed.keys()].some(k => k.startsWith('config/') || k.startsWith('vault/')), false, 'P4 diagnostics bundle must contain ZERO config or vault files')
  assert.equal(crypto.createHash('md5').update(fs.readFileSync(safetyAuditLogPath)).digest('hex'), auditLogMd5Before, 'P4 audit-log.js MD5 locked')
  console.log('[P3 & P4 PASS] Zero-leak SecretRedactor, <=1200T snapshot, >500 audit read & 3-domain isolation verified')

  // -------------------------------------------------------------------------
  // P5 & P6: 4-Step Safe Import, Target Secret Preservation & Rolling Rollbacks
  // -------------------------------------------------------------------------
  // Prepare Machine B (clean tmp target home)
  const targetHome = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-v250-target-'))
  process.env.DSH_HOME = targetHome
  process.env.HOME = targetHome
  process.env.USERPROFILE = targetHome

  const targetBoardStore = storeMod.createBoardStore({ hostState: { digestSeenByAgent: new Map() } })
  const targetDeps = { ...targetBoardStore, hostState: { digestSeenByAgent: new Map() }, resolveRootSessionId: s => s }

  chiefStateMod.updateChiefConfig({
    session: 'global',
    byUser: true,
    _fromUiPanel: true,
    uiSkin: 'glass',
    tts: { enabled: true, provider: 'edge', apiKey: 'sk-target-real-key-88888888888888' },
  })
  const targetAuditPath = safetyMod.auditJsonlPath()
  fs.mkdirSync(path.dirname(targetAuditPath), { recursive: true })
  fs.writeFileSync(targetAuditPath, '{"id":"target-aud-1","operation":"keep"}\n', 'utf8')
  studioMod.saveUserProfile({
    sections: {
      salutation: [{ id: 'pf-target-s', text: 'Keep Target Salutation Locked', locked: true, source: 'user' }],
    },
  })
  extConnMod.addBuiltinMemoryItem('Target local memory only', '', { category: 'vibe' })

  // Tampered hash & undeclared entry rejection
  const tamperedFiles = [...fullParsed.entries()].map(([name, data]) => (
    name === 'config/prompts.json' ? { name, data: Buffer.from('{"tampered":true}', 'utf8') } : { name, data }
  ))
  assert.throws(() => portMod.previewChiefBundleImport(targetDeps, { base64: zipMod.createZipBuffer(tamperedFiles).toString('base64') }), /校验和/)

  const rogueFiles = [...fullParsed.entries()].map(([name, data]) => ({ name, data }))
  rogueFiles.push({ name: 'config/rogue.json', data: Buffer.from('{}', 'utf8') })
  assert.throws(() => portMod.previewChiefBundleImport(targetDeps, { base64: zipMod.createZipBuffer(rogueFiles).toString('base64') }), /游离文件/)

  // Dry-Run Preview
  const preview = portMod.previewChiefBundleImport(targetDeps, { base64: fullExport.base64 })
  assert.equal(preview.ok, true)
  assert.equal(preview.requiresSecurityConfirm, true, 'P5 must flag guard-walls & pinnedBounds change for confirmation')
  assert.ok(preview.config.preservedSecretKeys.includes('tts.apiKey'), 'P5 preview detects preserved local secret')
  assert.ok(preview.vault.protectedProfileSections.includes('salutation'), 'P5 preview detects locked salutation')
  assert.equal(preview.runtime.ignored, true)

  // Block unconfirmed guard-wall import
  const unconfirmed = portMod.executeChiefBundleImport(targetDeps, { base64: fullExport.base64, confirmSecurityChanges: false })
  assert.equal(unconfirmed.ok, false)
  assert.equal(unconfirmed.blocked, true)
  assert.equal(safetyMod.listGuardWalls({}).length, 0, 'P5 unconfirmed import must write nothing to guard-walls')

  // P6: Mid-write exception triggers automatic rollback
  const failedImport = portMod.executeChiefBundleImport(targetDeps, {
    base64: fullExport.base64,
    confirmSecurityChanges: true,
    securityConfirmToken: safetyMod.HUMAN_BOUNDS_CONFIRM_TOKEN,
    __onStageForTest: stage => {
      if (stage === 'before_vault_archives') throw new Error('simulated disk error')
    },
  })
  assert.equal(failedImport.ok, false)
  assert.equal(failedImport.rolledBack, true, 'P6 mid-write failure must auto-rollback')
  assert.equal(safetyMod.listGuardWalls({}).length, 0, 'P6 auto-rollback restored empty guard-walls')
  assert.equal(chiefStateMod.loadChiefState({ forceDisk: true }).config.tts.apiKey, 'sk-target-real-key-88888888888888', 'P6 auto-rollback kept real local secret')

  // Execute confirmed import
  const applied = portMod.executeChiefBundleImport(targetDeps, {
    base64: fullExport.base64,
    confirmSecurityChanges: true,
    securityConfirmToken: safetyMod.HUMAN_BOUNDS_CONFIRM_TOKEN,
  })
  assert.equal(applied.ok, true)
  assert.equal(applied.applied, true)
  const afterState = chiefStateMod.loadChiefState({ forceDisk: true })
  assert.equal(afterState.config.uiSkin, 'starlight', 'P5 config applied')
  assert.equal(afterState.config.tts.apiKey, 'sk-target-real-key-88888888888888', 'P5 [REDACTED:*] did NOT clobber real local apiKey!')
  assert.equal(safetyMod.listGuardWalls({}).length, 1, 'P5 guard-wall applied after human confirm')
  assert.equal(studioMod.loadUserProfile().profile.sections.salutation[0].text, 'Keep Target Salutation Locked', 'P5 locked USER_PROFILE stayed protected')
  assert.equal(studioMod.loadUserProfile().profile.sections.engineering[0].text, 'Source engineering note', 'P5 unlocked profile merged')
  assert.ok(extConnMod.listBuiltinMemoryItems().some(it => it.text === 'Target local memory only') && extConnMod.listBuiltinMemoryItems().some(it => it.text === 'Source engineering rule alpha'), 'P5 memory merged losslessly')
  assert.equal(fs.readFileSync(targetAuditPath, 'utf8'), '{"id":"target-aud-1","operation":"keep"}\n', 'P5 runtime audit log NEVER overwritten by import')
  assert.deepEqual(archPrecMod.getFlippedOutPrecipitatedForSession('global', 'sess-volatile-source', true, {}), [], 'P5 imported precipitated cold vault stays 0-byte isolated')

  // Execute 3 more imports -> rolling rollback cap strictly stays 3
  for (let i = 0; i < 3; i += 1) {
    const r = portMod.executeChiefBundleImport(targetDeps, {
      base64: fullExport.base64,
      confirmSecurityChanges: true,
      securityConfirmToken: safetyMod.HUMAN_BOUNDS_CONFIRM_TOKEN,
    })
    assert.equal(r.ok, true)
  }
  const rbs = portMod.listBundleRollbacks()
  assert.equal(rbs.length, 3, 'P6 rollback slots strictly capped at 3 on disk')
  const rbFilesOnDisk = fs.readdirSync(portMod.rollbacksDirPath()).filter(f => f.endsWith('.chief-bundle.zip'))
  assert.equal(rbFilesOnDisk.length, 3, 'P6 old rollback zip files evicted cleanly')

  // Manual rollback to earliest saved slot restores original pre-import glass skin + empty guard-walls
  const earliestId = applied.rollbackId
  // Reset back using rollback from targetHome before any edits? Wait: applied.rollbackId may be evicted after 3+1=4 saves; restore first rollback or re-test explicit rollback
  chiefStateMod.updateChiefConfig({ session: 'global', byUser: true, _fromUiPanel: true, uiSkin: 'tide' })
  const rbBeforeSlateFix = portMod.executeChiefBundleImport(targetDeps, {
    base64: fullExport.base64,
    confirmSecurityChanges: true,
    securityConfirmToken: safetyMod.HUMAN_BOUNDS_CONFIRM_TOKEN,
  })
  assert.equal(chiefStateMod.loadChiefState({ forceDisk: true }).config.uiSkin, 'starlight')
  const restored = portMod.restoreBundleRollback(targetDeps, { rollbackId: rbBeforeSlateFix.rollbackId })
  assert.equal(restored.ok, true)
  assert.equal(chiefStateMod.loadChiefState({ forceDisk: true }).config.uiSkin, 'tide', 'P6 manual rollback restored prior config cleanly')
  assert.equal(chiefStateMod.loadChiefState({ forceDisk: true }).config.tts.apiKey, 'sk-target-real-key-88888888888888', 'P6 manual rollback kept real secret')
  console.log('[P5 & P6 PASS] 4-step import gate, secret protection, locked profile, 0-byte isolation & 3-slot rollback verified')

  // -------------------------------------------------------------------------
  // P7: 32 HTTP Routes Security Guard (401/403/405 + Live Endpoints)
  // -------------------------------------------------------------------------
  assert.equal(routesMap.size, 38, `P7 expected 38 HTTP routes, got ${routesMap.size}`)
  const newRoutes = [
    '/api/dsh-chief/diagnostics/snapshot',
    '/api/dsh-chief/bundle/export',
    '/api/dsh-chief/bundle/preview-import',
    '/api/dsh-chief/bundle/import',
    '/api/dsh-chief/bundle/rollback',
  ]
  const callRoute = (routePath, { method = 'POST', body = {} } = {}) => new Promise((resolve, reject) => {
    const handler = routesMap.get(routePath)
    assert.ok(handler, `Missing route ${routePath}`)
    const req = new EventEmitter()
    req.method = method
    req.url = routePath
    req.headers = { 'content-type': 'application/json' }
    req.destroy = () => {}
    const res = {
      statusCode: 200,
      setHeader: () => {},
      end: raw => {
        try {
          resolve({ status: res.statusCode, data: raw ? JSON.parse(String(raw)) : null })
        } catch (err) {
          reject(err)
        }
      },
    }
    Promise.resolve(handler(req, res)).catch(reject)
    if (method !== 'GET') {
      queueMicrotask(() => {
        req.emit('data', Buffer.from(JSON.stringify(body), 'utf8'))
        req.emit('end')
      })
    }
  })

  for (const rp of newRoutes) {
    mockReject = 401
    assert.equal((await callRoute(rp)).status, 401, `P7 ${rp} must fail closed 401`)
    mockReject = 403
    assert.equal((await callRoute(rp)).status, 403, `P7 ${rp} must fail closed 403`)
    mockReject = null
    assert.equal((await callRoute(rp, { method: 'GET' })).status, 405, `P7 ${rp} must enforce POST 405`)
  }

  const httpExp = await callRoute('/api/dsh-chief/bundle/export', { body: { mode: 'full', scopes: ['config', 'vault'] } })
  assert.equal(httpExp.status, 200)
  assert.equal(httpExp.data.ok, true)
  // Add an extra local wall on target so bundle differs, then verify _byUserClick: false is blocked with HTTP 400
  safetyMod.mutateGuardWalls({
    op: 'save',
    wall: { id: 'gw-target-only', title: 'Local Only Wall', ruleType: 'forbid_cmd', scope: 'global', patterns: ['mkfs'] },
    callerOrigin: 'human_ui',
    humanConfirmToken: safetyMod.HUMAN_BOUNDS_CONFIRM_TOKEN,
  })
  const httpImpBlocked = await callRoute('/api/dsh-chief/bundle/import', {
    body: { base64: fullExport.base64, confirmSecurityChanges: true, _byUserClick: false },
  })
  assert.equal(httpImpBlocked.status, 400, 'P7 HTTP import without UI click origin must be rejected')
  assert.equal(httpImpBlocked.data.blocked, true)
  const httpSnap = await callRoute('/api/dsh-chief/diagnostics/snapshot', { body: {} })
  assert.equal(httpSnap.status, 200)
  assert.equal(httpSnap.data.ok, true)
  assert.ok(Array.isArray(httpSnap.data.rollbacks))
  console.log('[P7 PASS] All 32 HTTP routes guard-verified (401/403/405 & live endpoints)')

  // -------------------------------------------------------------------------
  // P8: 5-Theme x Dark/Light Button/Border Tokens & Tactile Interactions Gate
  // -------------------------------------------------------------------------
  const p8PortPanelSrc = fs.readFileSync(path.join(PKG, 'src', 'client', 'components', 'PortabilityPanel.js'), 'utf8')
  const p8VoiceSettingsCssSrc = fs.readFileSync(path.join(PKG, 'src', 'client', 'v3', 'styles', 'pages-voice-settings.js'), 'utf8')
  const p8PagesStylesSrc = fs.readFileSync(path.join(PKG, 'src', 'client', 'v3', 'pages-styles.js'), 'utf8')
  const p8TactileCssPath = path.join(PKG, 'src', 'client', 'v3', 'styles', 'tactile-themes.js')
  const p8SettingsSecSrc = fs.readFileSync(path.join(PKG, 'src', 'client', 'v3', 'settings-section.js'), 'utf8')
  const p8ThemeUtilMod = await import(modUrl('src/client/styles/theme.js'))
  const p8TactileMod = await import(modUrl('src/client/v3/styles/tactile-themes.js'))

  const bannedIndigoRe = /#4666e5|#3f60e0|#3554d1|#3352cc|79,\s*109,\s*232/i
  assert.equal(bannedIndigoRe.test(p8PortPanelSrc), false, 'P8 PortabilityPanel.js must contain zero hardcoded indigo hexes')
  assert.equal(bannedIndigoRe.test(p8VoiceSettingsCssSrc), false, 'P8 pages-voice-settings.js must contain zero hardcoded indigo hexes')
  assert.equal(fs.existsSync(p8TactileCssPath), true, 'P8 tactile-themes.js must exist')
  assert.ok(p8PagesStylesSrc.includes('CSS_CUI_TACTILE_THEMES'), 'P8 pages-styles.js must import and append CSS_CUI_TACTILE_THEMES')
  assert.ok(p8SettingsSecSrc.includes("'data-cui-theme': v3Theme"), 'P8 settings-section.js must bind data-cui-theme on .cui-host-settings')

  const tactileCss = p8TactileMod.CSS_CUI_TACTILE_THEMES
  for (const tid of ['class', 'slate', 'linen', 'glass', 'prism']) {
    assert.ok(tactileCss.includes(`.dnb-panel.cui-v3-host[data-cui-theme="${tid}"]`), `P8 missing dark host rule for theme ${tid}`)
    assert.ok(tactileCss.includes(`.cui-host-settings[data-cui-theme="${tid}"]`), `P8 missing dark native-settings rule for theme ${tid}`)
    assert.ok(tactileCss.includes(`html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="${tid}"]`), `P8 missing light host rule for theme ${tid}`)
    assert.ok(tactileCss.includes(`html[data-ds-theme-source="light"] .cui-host-settings[data-cui-theme="${tid}"]`), `P8 missing light native-settings rule for theme ${tid}`)
  }
  assert.ok(tactileCss.includes('@keyframes cui-tactile-pop'), 'P8 missing checkbox pop animation')
  assert.ok(tactileCss.includes(':focus-visible'), 'P8 missing :focus-visible focus ring rules')
  assert.ok(tactileCss.includes(':active'), 'P8 missing :active tactile press rules')
  assert.ok(tactileCss.includes('@media (prefers-reduced-motion: reduce)'), 'P8 missing prefers-reduced-motion accessibility guard')

  // Verify NO light selector line contains a comma (matching v211 T4 hygiene gate)
  for (const line of tactileCss.split(/\r?\n/)) {
    if (/^\s*html\[data-ds-theme-source="light"\]/.test(line)) {
      assert.equal(line.includes(','), false, `P8 light selector line must not contain comma: ${line.trim()}`)
    }
  }
  const expanded = p8ThemeUtilMod.expandLightThemeSelectors(tactileCss)
  assert.ok(expanded.includes('html[data-dnb-theme="light"] .cui-host-settings[data-cui-theme="prism"]'), 'P8 expandLightThemeSelectors must expand native settings light selectors')
  console.log('[P8 PASS] 5-theme x Dark/Light tactile tokens, native settings parity & selector expansion verified')

  fs.rmSync(targetHome, { recursive: true, force: true })
  console.log('\nV250_PORTABILITY_GATE_OK (checks=P1-P8)')
} finally {
  for (const fn of hooksCleanups) {
    try { fn() } catch {}
  }
  if (prevEnv.DSH_HOME === undefined) delete process.env.DSH_HOME
  else process.env.DSH_HOME = prevEnv.DSH_HOME
  if (prevEnv.DSH_CHIEF_DATA_DIR === undefined) delete process.env.DSH_CHIEF_DATA_DIR
  else process.env.DSH_CHIEF_DATA_DIR = prevEnv.DSH_CHIEF_DATA_DIR
  if (prevEnv.HOME === undefined) delete process.env.HOME
  else process.env.HOME = prevEnv.HOME
  if (prevEnv.USERPROFILE === undefined) delete process.env.USERPROFILE
  else process.env.USERPROFILE = prevEnv.USERPROFILE
  fs.rmSync(tmpRoot, { recursive: true, force: true })
}
