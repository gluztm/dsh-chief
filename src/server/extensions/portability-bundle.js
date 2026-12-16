/**
 * portability-bundle.js
 *
 * DSH Chief v2.5.0 (Phase 1.5) three-domain observability, secret-safe portability
 * (`.chief-bundle.zip`), AI diagnostics snapshot, and 4-step rollback-guarded import.
 *
 * Domains:
 *   1. `runtime` (READ-ONLY): runtime status, direct audit slice (`auditJsonlPath()`),
 *      alerts/llmLedger/managedRun/taskLedger summary, recent board log. NEVER written back on import.
 *   2. `config` (GLOBAL ONLY): top-level `state.config` (strictly stripped of `workspaces` & `links`),
 *      global `pinnedBounds`, `guard-walls.json`, and `PROMPTS.json`.
 *   3. `vault` (0-BYTE ISOLATED): Chief `MEMORY.md`, `USER_PROFILE.json/.md`, `DIARY.json/.md`,
 *      `voice-inbox/`, `global-vault/vault-chief-global.json`, and `precipitated/vault-global.json`.
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createZipBuffer, parseZipBuffer, sha256Hex, isSafeZipEntryPath } from './portability-zip.js'
import {
  redactConfigObject,
  redactSecretString,
  redactHomePaths,
  containsLeakedSecret,
  mergeSecretSafeConfig,
} from './portability-redactor.js'
import {
  HUMAN_BOUNDS_CONFIRM_TOKEN,
  auditJsonlPath,
  guardWallsFilePath,
  listGuardWalls,
  mutateGuardWalls,
} from '../safety/index.js'
import { BACKEND_BUILD, BOUND_FIELDS, normalizeBounds, str } from '../board/board-schema.js'
import { loadChiefState, mutateChiefState } from '../core/chief-state.js'
import {
  clamp,
  normalizeState,
  summarizeLlmLedger,
  resolveWorkspaceConfig,
} from '../core/state-schema.js'
import {
  globalChiefVaultFilePath,
  globalPrecipitatedFilePath,
  acquireFileLock,
  atomicWriteJson,
  computeEntryContentHash,
  invalidateArchiveCache,
  normalizeArchiveStore,
  readJsonSafe,
} from '../memory/archive-core.js'
import { loadGlobalVaultRaw, saveGlobalVaultRaw, archiveFilePath } from '../memory/archive-cabinets.js'
import { loadPrecipitatedStoreRaw } from '../memory/archive-precipitated.js'
import { evaluateColdResumeStateSync } from './hygiene-cold-compact.js'
import { computeSubagentRetirementStatus } from './hygiene-subagent-retire.js'
import { archiveTargetForRoot } from '../core/state-media.js'
import {
  defaultChiefMemoryDir,
  defaultChiefMemoryFile,
  listBuiltinMemoryItems,
} from '../memory/external-memory-connectors.js'
import {
  getMemoryPrompts,
  saveMemoryPrompt,
  resetMemoryPrompt,
  loadUserProfile,
  saveUserProfile,
  listDiaryEntries,
  PROFILE_SECTION_KEYS,
} from '../memory/external-memory-studio.js'
import { voiceInboxDir } from './voice-inbox.js'

export const BUNDLE_SCHEMA_VERSION = 'dsh-chief.bundle/v1'
export const SNAPSHOT_SCHEMA_VERSION = 'dsh-chief.snapshot/v1'
export const MAX_IMPORT_ZIP_BASE64_CHARS = 28 * 1024 * 1024
export const ROLLBACK_KEEP_COUNT = 3
const AUDIT_HARD_CAP = 5000

function resolveDshHome() {
  const env = process.env && typeof process.env.DSH_HOME === 'string' ? process.env.DSH_HOME.trim() : ''
  return env || path.join(os.homedir(), '.dsh')
}

export function chiefDataRootDir() {
  return path.join(resolveDshHome(), 'chief')
}

export function rollbacksDirPath() {
  return path.join(chiefDataRootDir(), 'rollbacks')
}

function rollbackIndexPath() {
  return path.join(rollbacksDirPath(), 'index.json')
}

function atomicWriteText(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  const tmp = `${filePath}.${process.pid}.${Date.now().toString(36)}.${Math.random().toString(36).slice(2, 6)}.tmp`
  fs.writeFileSync(tmp, content, 'utf8')
  try {
    fs.renameSync(tmp, filePath)
  } catch (err) {
    try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp) } catch {}
    throw err
  }
}

function resolveBoundRoot(deps, rawSessionId = '') {
  const raw = String(rawSessionId || '').trim()
  if (!raw || raw === 'global') return ''
  try {
    const resolved = deps && typeof deps.resolveRootSessionId === 'function'
      ? String(deps.resolveRootSessionId(raw) || raw).trim()
      : raw
    return !resolved || resolved === 'global' ? '' : resolved
  } catch {
    return raw === 'global' ? '' : raw
  }
}

export function estimateSnapshotTokens(text = '') {
  const s = String(text || '')
  let cjk = 0
  let ascii = 0
  for (let i = 0; i < s.length; i += 1) {
    if (s.charCodeAt(i) > 127) cjk += 1
    else ascii += 1
  }
  return Math.max(1, Math.ceil(cjk * 0.85 + ascii * 0.28))
}

function sanitizeJsonBuffer(obj) {
  return Buffer.from(JSON.stringify(obj, null, 2) + '\n', 'utf8')
}

function parseJsonBufSafe(buf, fallback = null) {
  if (!buf) return fallback
  try {
    return JSON.parse(Buffer.isBuffer(buf) ? buf.toString('utf8') : String(buf))
  } catch {
    return fallback
  }
}

function normalizeScopesInput(rawScopes, mode = 'full') {
  if (mode === 'diagnostics') return ['runtime']
  const allowed = ['runtime', 'config', 'vault']
  if (!Array.isArray(rawScopes) || rawScopes.length === 0) {
    return ['config', 'vault']
  }
  const picked = allowed.filter(s => rawScopes.includes(s))
  return picked.length ? picked : ['config', 'vault']
}

/* -------------------------------------------------------------------------- */
/* Domain 1: `runtime` (Read-Only Observability & Diagnostics Logs)           */
/* -------------------------------------------------------------------------- */

function readRedactedAuditSlice(limitSpec = 200) {
  const file = auditJsonlPath()
  if (!fs.existsSync(file)) return []
  let raw = ''
  try {
    raw = fs.readFileSync(file, 'utf8')
  } catch {
    return []
  }
  const lines = raw.split(/\r?\n/).filter(Boolean)
  const cap = limitSpec === 'all'
    ? AUDIT_HARD_CAP
    : Math.max(1, Math.min(AUDIT_HARD_CAP, Math.round(Number(limitSpec) || 200)))
  const sliced = []
  for (let i = Math.max(0, lines.length - cap); i < lines.length; i += 1) {
    const line = lines[i]
    try {
      const obj = JSON.parse(line)
      if (obj && typeof obj === 'object') {
        const clean = redactConfigObject(obj)
        sliced.push({ obj: clean, rawLine: JSON.stringify(clean) })
        continue
      }
    } catch {}
    const safeLine = redactSecretString(line)
    sliced.push({ obj: null, rawLine: safeLine })
  }
  return sliced
}

function collectRuntimeDomain(deps, { sessionId = '', auditLimit = 200 } = {}) {
  const state = loadChiefState({ forceDisk: true })
  const rootSid = resolveBoundRoot(deps, sessionId)
  const effCfg = resolveWorkspaceConfig(state, rootSid || 'global')

  const auditSlice = readRedactedAuditSlice(auditLimit)
  const auditJsonl = auditSlice.map(x => x.rawLine).join('\n') + (auditSlice.length ? '\n' : '')
  const blockedAuditCount = auditSlice.filter(
    x => x.obj && (x.obj.decision === 'blocked' || x.obj.decision === 'deny'),
  ).length

  const recentAlerts = []
  let managedRunTripped = false
  let managedRunTripReason = ''
  const workspaceSummaries = []

  const workspaces = state && state.workspaces && typeof state.workspaces === 'object' ? state.workspaces : {}
  for (const [wsId, ws] of Object.entries(workspaces)) {
    if (!ws || typeof ws !== 'object') continue
    if (Array.isArray(ws.alertEvents)) {
      for (const ev of ws.alertEvents.slice(-15)) {
        if (!ev || typeof ev !== 'object') continue
        recentAlerts.push({
          ...redactConfigObject(ev),
          workspace: wsId === 'global' ? 'global' : `ws-${sha256Hex(wsId).slice(0, 8)}`,
        })
      }
    }
    const ledgerSummary = summarizeLlmLedger(ws.llmLedger, resolveWorkspaceConfig(state, wsId))
    if (ledgerSummary && ledgerSummary.managedRun && ledgerSummary.managedRun.tripped) {
      managedRunTripped = true
      managedRunTripReason = redactSecretString(ledgerSummary.managedRun.reason || 'tripped')
    }
    if (ledgerSummary && ((ledgerSummary.total && ledgerSummary.total.calls > 0) || (Array.isArray(ws.taskLedger) && ws.taskLedger.length > 0))) {
      workspaceSummaries.push({
        workspace: wsId === 'global' ? 'global' : `ws-${sha256Hex(wsId).slice(0, 8)}`,
        totalCalls: Number(ledgerSummary.total && ledgerSummary.total.calls) || 0,
        totalTokens: Number(ledgerSummary.total && ledgerSummary.total.totalTokens) || 0,
        taskLedgerCount: Array.isArray(ws.taskLedger) ? ws.taskLedger.length : 0,
      })
    }
  }
  recentAlerts.sort((a, b) => (Number(b.at) || 0) - (Number(a.at) || 0))
  const cappedAlerts = recentAlerts.slice(0, 50)

  let boardSummary = { objectivePresent: false, mode: 'plan', taskCount: 0, openTaskCount: 0, recentLog: [] }
  try {
    const board = rootSid && deps && typeof deps.boardForSession === 'function' && typeof deps.boardFileFor === 'function'
      ? deps.boardForSession(deps.boardFileFor(rootSid))
      : (deps && typeof deps.loadBoard === 'function' ? deps.loadBoard() : null)
    if (board && typeof board === 'object') {
      const tasks = Array.isArray(board.tasks) ? board.tasks : []
      const logs = Array.isArray(board.log) ? board.log.slice(-60) : []
      boardSummary = {
        objectivePresent: Boolean(String(board.objective || '').trim()),
        mode: board.mode === 'goal' ? 'goal' : 'plan',
        taskCount: tasks.length,
        openTaskCount: tasks.filter(t => t && t.status !== 'done').length,
        recentLog: logs.map(item => redactConfigObject(item)),
      }
    }
  } catch {}

  const digestMap = deps && deps.hostState && deps.hostState.digestSeenByAgent instanceof Map
    ? deps.hostState.digestSeenByAgent
    : null
  const lastCompactAt = Number(deps && deps.hostState && deps.hostState.lastCompactAt) || 0
  const extBus = deps && deps.hostState && deps.hostState.extensionBus ? deps.hostState.extensionBus : null
  const extReportMap = deps && deps.hostState && deps.hostState.lastExtContextReport instanceof Map
    ? deps.hostState.lastExtContextReport
    : null
  const lastExtReport = rootSid && extReportMap ? (extReportMap.get(rootSid) || null) : null
  const extSatList = extBus && typeof extBus.listSatellites === 'function' ? extBus.listSatellites() : []
  const presenceMode = extBus && typeof extBus.getPresenceMode === 'function'
    ? extBus.getPresenceMode(rootSid || 'global')
    : ((effCfg.extensions && effCfg.extensions.presenceDnd)
        ? 'dnd'
        : (effCfg.runMode === 'managed' ? 'away' : (effCfg.runMode === 'patrol' ? 'working' : 'casual')))

  // Project only counters. Never include raw decisions, annotations, task IDs or filenames.
  const receipt = rootSid && effCfg.sessionEnabled ? deps?.receipts?.summary(rootSid) : null
  const runtimeStatus = {
    schema: 'dsh-chief.runtime-status/v1',
    ...(receipt ? { receiptStats: {
      status: receipt.latest?.status || 'unknown',
      waiting: receipt.question?.count || 0,
      recentResults: receipt.results?.length || 0,
      unconfirmed: receipt.delivery ? receipt.delivery.expected - receipt.delivery.sent : 0,
    } } : {}),
    collectedAt: new Date().toISOString(),
    coreVersion: BACKEND_BUILD,
    runMode: effCfg.runMode || 'off',
    chatterMode: effCfg.chatterMode || 'keypoint',
    permissionCeiling: effCfg.permissionMode || 'advisor',
    presenceMode,
    satellitesConnected: extSatList.length,
    digestSourceKind: 'dsh-chief-digest',
    ignoredEchoEnabled: true,
    activeAgentsTracked: digestMap ? digestMap.size : 0,
    digestCacheEntries: digestMap ? digestMap.size : 0,
    lastCompactAt,
    recentAuditCount: auditSlice.length,
    blockedAuditCount,
    recentAlertsCount: cappedAlerts.length,
    managedRunTripped,
    managedRunTripReason,
    ...(lastExtReport ? { extContext: redactConfigObject(lastExtReport) } : {}),
    providersHealth: {
      advisorEnabled: effCfg.advisorEnabled !== false,
      advisorModelConfigured: Boolean(effCfg.advisorDefaultModelRef || effCfg.modelRef),
      advisorContextTier: effCfg.advisorContextTier || 'standard',
      ttsEnabled: Boolean(effCfg.tts && effCfg.tts.enabled),
      ttsEndpointConfigured: Boolean(effCfg.tts && effCfg.tts.endpoint),
      remotePagerEnabled: Boolean(effCfg.remotePager && effCfg.remotePager.enabled),
      externalMemoryEnabled: Boolean(effCfg.externalMemory && effCfg.externalMemory.enabled),
    },
    board: {
      objectivePresent: boardSummary.objectivePresent,
      mode: boardSummary.mode,
      taskCount: boardSummary.taskCount,
      openTaskCount: boardSummary.openTaskCount,
    },
  }

  const alertsAndLedgers = {
    recentAlerts: cappedAlerts,
    managedRunTripped,
    managedRunTripReason,
    workspaceSummaries: workspaceSummaries.slice(0, 24),
  }

  const files = new Map()
  files.set('runtime/runtime-status.json', sanitizeJsonBuffer(runtimeStatus))
  files.set('runtime/audit-recent.jsonl', Buffer.from(auditJsonl, 'utf8'))
  files.set('runtime/alerts-and-ledgers.json', sanitizeJsonBuffer(alertsAndLedgers))
  files.set('runtime/board-log-recent.json', sanitizeJsonBuffer(boardSummary))

  return { runtimeStatus, alertsAndLedgers, boardSummary, files }
}

/* -------------------------------------------------------------------------- */
/* Domain 2: `config` (Global Settings & Guardrails — NO `workspaces`)        */
/* -------------------------------------------------------------------------- */

function collectConfigDomain(deps, { sanitize = true } = {}) {
  const state = loadChiefState({ forceDisk: true })
  const normalizedGlobal = normalizeState({ version: state.version, config: state.config }).config
  const globalSettings = sanitize ? redactConfigObject(normalizedGlobal) : normalizedGlobal

  const sharedBoard = deps && typeof deps.loadBoard === 'function' ? deps.loadBoard() : { bounds: {}, pausedBounds: {} }
  const pinnedBounds = {
    version: 1,
    bounds: normalizeBounds(sharedBoard && sharedBoard.bounds),
    pausedBounds: normalizeBounds(sharedBoard && sharedBoard.pausedBounds),
  }

  const rawWalls = listGuardWalls({})
  const walls = rawWalls.map(w => {
    const cleanWall = {
      id: w.id,
      title: w.title,
      ruleType: w.ruleType,
      scope: w.scope,
      projectKey: sanitize ? redactHomePaths(w.projectKey || '') : (w.projectKey || ''),
      patterns: Array.isArray(w.patterns) ? (sanitize ? w.patterns.map(p => redactHomePaths(p)) : [...w.patterns]) : [],
      pinnedByUser: w.pinnedByUser !== false,
      reason: sanitize ? redactSecretString(w.reason || '') : (w.reason || ''),
      createdAt: Number(w.createdAt) || Date.now(),
      updatedAt: Number(w.updatedAt) || Date.now(),
    }
    return cleanWall
  })
  const guardWallsPayload = { version: 1, walls }

  const promptsRes = getMemoryPrompts()
  const customPrompts = {}
  for (const item of (promptsRes.prompts || [])) {
    if (item && item.customized && item.content) {
      customPrompts[item.key] = {
        content: sanitize ? redactSecretString(item.content) : item.content,
        updatedAt: Number(item.updatedAt) || Date.now(),
      }
    }
  }
  const promptsPayload = { version: 1, prompts: customPrompts }

  const files = new Map()
  files.set('config/global-settings.json', sanitizeJsonBuffer(globalSettings))
  files.set('config/pinned-bounds.json', sanitizeJsonBuffer(pinnedBounds))
  files.set('config/guard-walls.json', sanitizeJsonBuffer(guardWallsPayload))
  files.set('config/prompts.json', sanitizeJsonBuffer(promptsPayload))

  return {
    globalSettings,
    pinnedBounds,
    guardWallsPayload,
    promptsPayload,
    files,
  }
}

/* -------------------------------------------------------------------------- */
/* Domain 3: `vault` (Chief Memory, Profile, Diary, Voice Inbox, Global Vault) */
/* -------------------------------------------------------------------------- */

function collectVaultDomain({ sanitize = true } = {}) {
  const files = new Map()
  const memFile = defaultChiefMemoryFile()
  let memoryMarkdown = ''
  if (fs.existsSync(memFile)) {
    try {
      const rawMem = fs.readFileSync(memFile, 'utf8')
      memoryMarkdown = sanitize ? redactSecretString(rawMem) : rawMem
    } catch {}
  }
  const memoryItems = listBuiltinMemoryItems()
  files.set('vault/memory/MEMORY.md', Buffer.from(memoryMarkdown, 'utf8'))

  const profileRes = loadUserProfile()
  const rawProfile = profileRes && profileRes.profile ? profileRes.profile : { version: 1, updatedAt: 0, sections: {} }
  const profileJson = sanitize ? redactConfigObject(rawProfile) : rawProfile
  const profileMdFile = profileRes && profileRes.profilePath
  let profileMd = ''
  if (profileMdFile && fs.existsSync(profileMdFile)) {
    try {
      const raw = fs.readFileSync(profileMdFile, 'utf8')
      profileMd = sanitize ? redactSecretString(raw) : raw
    } catch {}
  }
  files.set('vault/memory/USER_PROFILE.json', sanitizeJsonBuffer(profileJson))
  files.set('vault/memory/USER_PROFILE.md', Buffer.from(profileMd, 'utf8'))

  const memDir = defaultChiefMemoryDir()
  const diaryJsonPath = path.join(memDir, 'DIARY.json')
  const diaryMdPath = path.join(memDir, 'DIARY.md')
  const rawDiary = readJsonSafe(diaryJsonPath, { version: 1, entries: [] }) || { version: 1, entries: [] }
  const diaryJson = sanitize ? redactConfigObject(rawDiary) : rawDiary
  let diaryMd = ''
  if (fs.existsSync(diaryMdPath)) {
    try {
      const raw = fs.readFileSync(diaryMdPath, 'utf8')
      diaryMd = sanitize ? redactSecretString(raw) : raw
    } catch {}
  }
  files.set('vault/memory/DIARY.json', sanitizeJsonBuffer(diaryJson))
  files.set('vault/memory/DIARY.md', Buffer.from(diaryMd, 'utf8'))

  // Voice inbox index + pending/processed markdown files
  const inboxBase = voiceInboxDir()
  const inboxIdxPath = path.join(inboxBase, 'index.json')
  const rawInboxIdx = readJsonSafe(inboxIdxPath, { version: 1, entries: [], lastDigest: null }) || { version: 1, entries: [], lastDigest: null }
  files.set('vault/voice-inbox/index.json', sanitizeJsonBuffer(sanitize ? redactConfigObject(rawInboxIdx) : rawInboxIdx))
  let voicePendingCount = 0
  let voiceProcessedCount = 0
  for (const bucket of ['pending', 'processed']) {
    const dir = path.join(inboxBase, bucket)
    if (!fs.existsSync(dir)) continue
    let mdFiles = []
    try {
      mdFiles = fs.readdirSync(dir).filter(f => f.endsWith('.md')).sort().slice(-60)
    } catch {
      mdFiles = []
    }
    for (const fname of mdFiles) {
      try {
        const raw = fs.readFileSync(path.join(dir, fname), 'utf8')
        const safeText = sanitize ? redactSecretString(raw) : raw
        files.set(`vault/voice-inbox/${bucket}/${fname}`, Buffer.from(safeText, 'utf8'))
        if (bucket === 'pending') voicePendingCount += 1
        else voiceProcessedCount += 1
      } catch {}
    }
  }

  // Global engineering archives (`global-vault/vault-chief-global.json`)
  const globalVault = loadGlobalVaultRaw({ vaultScope: 'global' })
  const exportGlobalVault = sanitize
    ? redactConfigObject({
        ...globalVault,
        items: (Array.isArray(globalVault.items) ? globalVault.items : []).map(it => ({
          ...it,
          takenOutSessions: [],
          chiefMountedSessions: [],
          chiefPulledSessions: [],
        })),
      })
    : globalVault
  files.set('vault/global-archives.json', sanitizeJsonBuffer(exportGlobalVault))

  // Double-blind precipitated cold vault (`precipitated/vault-global.json` — strictly 0-byte isolated!)
  const precVault = loadPrecipitatedStoreRaw('global', {})
  const exportPrecVault = sanitize
    ? redactConfigObject({
        ...precVault,
        items: (Array.isArray(precVault.items) ? precVault.items : []).map(it => ({
          ...it,
          flippedOutSessions: [],
        })),
      })
    : precVault
  files.set('vault/precipitated.json', sanitizeJsonBuffer(exportPrecVault))

  let lockedProfileCount = 0
  for (const key of PROFILE_SECTION_KEYS) {
    const row = Array.isArray(profileJson.sections && profileJson.sections[key]) ? profileJson.sections[key][0] : null
    if (row && row.locked) lockedProfileCount += 1
  }

  return {
    counts: {
      memoryItems: memoryItems.length,
      lockedProfileSections: lockedProfileCount,
      diaryEntries: Array.isArray(diaryJson.entries) ? diaryJson.entries.length : 0,
      voicePendingCount,
      voiceProcessedCount,
      globalArchives: Array.isArray(globalVault.items) ? globalVault.items.length : 0,
      precipitatedEntries: Array.isArray(precVault.items) ? precVault.items.length : 0,
    },
    files,
  }
}

/* -------------------------------------------------------------------------- */
/* Compact Human+AI Snapshot (`README-SNAPSHOT.md`, <= 1200 tokens)           */
/* -------------------------------------------------------------------------- */

function formatSnapshotBody({ exportedAt, scopes, runtimeData, configData, vaultData, maxTokens = 1200 }) {
  const rs = runtimeData.runtimeStatus
  const alerts = runtimeData.alertsAndLedgers
  const cfg = configData.globalSettings
  const pb = configData.pinnedBounds
  const walls = configData.guardWallsPayload.walls || []
  const vc = vaultData.counts

  const lockedNames = []
  const profileSec = loadUserProfile().profile?.sections || {}
  for (const k of PROFILE_SECTION_KEYS) {
    const first = Array.isArray(profileSec[k]) ? profileSec[k][0] : null
    if (first && first.locked) lockedNames.push(k)
  }

  const pinnedBoundCount = BOUND_FIELDS.reduce(
    (sum, col) => sum + ((pb.bounds && Array.isArray(pb.bounds[col]) ? pb.bounds[col].length : 0)),
    0,
  )

  const buildText = (includeAlerts) => {
    const bodyLines = [
      '# Chief State Snapshot',
      '',
      '## 1. Runtime & Logs (Read-Only)',
      `- runMode: ${rs.runMode} | chatterMode: ${rs.chatterMode} | permissionCeiling: ${rs.permissionCeiling}`,
      `- digestSourceKind: ${rs.digestSourceKind} (ignored-echo: ${rs.ignoredEchoEnabled})`,
      `- activeAgentsTracked: ${rs.activeAgentsTracked} | digestCacheEntries: ${rs.digestCacheEntries} | lastCompactAt: ${rs.lastCompactAt || 0}`,
      `- recentAuditCount: ${rs.recentAuditCount} (blocked: ${rs.blockedAuditCount}) | recentAlerts: ${rs.recentAlertsCount} | managedRunTripped: ${rs.managedRunTripped}`,
    ]
    if (includeAlerts && alerts.recentAlerts.length > 0) {
      const top = alerts.recentAlerts[0]
      bodyLines.push(`- latestAlert: ${clamp(top.title || top.kind || 'alert', 80)} (${top.kind || 'info'})`)
    }
    bodyLines.push(
      '',
      '## 2. Config & Guardrails',
      `- uiSkin: ${cfg.uiSkin || 'glass'} | guardWalls: ${walls.length} | pinnedBounds: ${pinnedBoundCount} | promptsCustomized: ${Object.keys(configData.promptsPayload.prompts || {}).length}`,
      `- advisor: ${cfg.advisorEnabled !== false ? 'on' : 'paused'} | tts: ${rs.providersHealth.ttsEnabled ? 'on' : 'off'} | remotePager: ${rs.providersHealth.remotePagerEnabled ? 'on' : 'off'} | extMem: ${rs.providersHealth.externalMemoryEnabled ? 'on' : 'off'}`,
      '',
      '## 3. Vault Summary (0-Byte Isolated from @lead)',
      `- memoryEntries: ${vc.memoryItems} | profileLockedSections: ${JSON.stringify(lockedNames)} | diaryEntries: ${vc.diaryEntries}`,
      `- globalArchives: ${vc.globalArchives} | precipitatedColdEntries: ${vc.precipitatedEntries} | voiceInbox: ${vc.voicePendingCount}/${vc.voiceProcessedCount}`,
    )

    const bodyRaw = redactSecretString(bodyLines.join('\n'))
    const header = [
      '---',
      `schema: ${SNAPSHOT_SCHEMA_VERSION}`,
      `exportedAt: "${exportedAt}"`,
      `coreVersion: "${BACKEND_BUILD}"`,
      'sanitized: true',
      `scopes: ${JSON.stringify(scopes)}`,
      `estimatedTokens: 0`,
      '---',
      '',
    ].join('\n')
    const draft = `${header}${bodyRaw}\n`
    const tokens = estimateSnapshotTokens(draft)
    return {
      markdown: draft.replace('estimatedTokens: 0', `estimatedTokens: ${tokens}`),
      estimatedTokens: tokens,
    }
  }

  let built = buildText(true)
  if (built.estimatedTokens > maxTokens) {
    built = buildText(false)
  }
  if (built.estimatedTokens > maxTokens) {
    // Hard character cap preserving frontmatter if extreme limits requested
    const charCap = Math.max(240, Math.floor(maxTokens * 2.2))
    const trimmed = built.markdown.slice(0, charCap)
    const tok = estimateSnapshotTokens(trimmed)
    built = {
      markdown: trimmed.replace(/estimatedTokens:\s*\d+/, `estimatedTokens: ${Math.min(maxTokens, tok)}`),
      estimatedTokens: Math.min(maxTokens, tok),
    }
  }
  if (containsLeakedSecret(built.markdown)) {
    throw new Error('Snapshot redaction guard aborted: secret pattern detected')
  }
  return built
}

function safeFileBytes(filePath) {
  try {
    if (!filePath || !fs.existsSync(filePath)) return 0
    const st = fs.statSync(filePath)
    return st && st.isFile() ? Math.max(0, Number(st.size) || 0) : 0
  } catch {
    return 0
  }
}

export function collectFootprintCheckup(deps, { sessionId = '' } = {}) {
  const rootSid = resolveBoundRoot(deps, sessionId)
  const state = loadChiefState({ forceDisk: true })
  const effCfg = resolveWorkspaceConfig(state, rootSid || 'global')

  let boardBytes = 0
  let sessionArchiveBytes = 0
  if (rootSid && deps && typeof deps.boardFileFor === 'function') {
    boardBytes = safeFileBytes(deps.boardFileFor(rootSid))
    try {
      const sOpt = archiveTargetForRoot(deps, rootSid, { vaultScope: 'session' })
      sessionArchiveBytes = safeFileBytes(archiveFilePath(sOpt))
    } catch {}
  } else {
    boardBytes = safeFileBytes(path.join(chiefDataRootDir(), 'board.json'))
  }
  const globalVaultBytes = safeFileBytes(globalChiefVaultFilePath({ vaultScope: 'global' }))
  const precipitatedBytes = safeFileBytes(globalPrecipitatedFilePath({}))
  const memDir = defaultChiefMemoryDir()
  const memoryBytes = safeFileBytes(defaultChiefMemoryFile())
    + safeFileBytes(path.join(memDir, 'USER_PROFILE.json'))
    + safeFileBytes(path.join(memDir, 'DIARY.json'))
  const totalChiefBytes = boardBytes + sessionArchiveBytes + globalVaultBytes + precipitatedBytes + memoryBytes

  const coldState = evaluateColdResumeStateSync(deps, { sessionId: rootSid, state })
  const retireStatus = computeSubagentRetirementStatus(deps, { sessionId: rootSid, state })
  const digestMap = deps && deps.hostState && deps.hostState.digestSeenByAgent instanceof Map
    ? deps.hostState.digestSeenByAgent
    : null
  const extBus = deps && deps.hostState && deps.hostState.extensionBus ? deps.hostState.extensionBus : null
  const extSnap = extBus && typeof extBus.getStatusSummary === 'function'
    ? extBus.getStatusSummary(rootSid || 'global')
    : {
        apiVersion: 'dsh-chief.extension/v1',
        satellitesCount: 0,
        activeSatellitesCount: 0,
        contextProvidersCount: 0,
        allDisconnected: Boolean(effCfg.extensions && effCfg.extensions.allDisconnected),
        presenceMode: (effCfg.extensions && effCfg.extensions.presenceDnd) ? 'dnd' : 'casual',
        presenceDnd: Boolean(effCfg.extensions && effCfg.extensions.presenceDnd),
        extContextMaxTokens: (effCfg.extensions && effCfg.extensions.extContextMaxTokens) || 1500,
      }

  return {
    sessionId: rootSid || '',
    storage: {
      boardBytes,
      sessionArchiveBytes,
      globalVaultBytes,
      precipitatedBytes,
      memoryBytes,
      totalChiefBytes,
    },
    agents: {
      totalSubagents: retireStatus.totalSubagents,
      runningSubagents: retireStatus.runningSubagents,
      completedAllCount: retireStatus.completedAllCount,
      completedRetirableCount: retireStatus.completedRetirableCount,
      archivedCount: retireStatus.archivedCount,
    },
    cache: {
      cacheState: coldState.cacheState,
      eligible: coldState.eligible,
      idleMin: coldState.idleMin,
      ttlMin: coldState.ttlMin,
      totalTokens: coldState.totalTokens,
      contextWindow: coldState.contextWindow,
      minTokens: coldState.minTokens,
      prunerAvailable: coldState.prunerAvailable,
      digestCacheEntries: digestMap ? digestMap.size : 0,
      lastColdCompactAt: coldState.lastColdCompactAt || 0,
      reason: coldState.reason,
    },
    extensions: extSnap,
  }
}

export function buildDiagnosticsSnapshot(deps, { sessionId = '', scopes, maxTokens = 1200, auditLimit = 200 } = {}) {
  const resolvedScopes = normalizeScopesInput(scopes && scopes.length ? scopes : ['runtime', 'config', 'vault'], 'full')
  const runtimeData = collectRuntimeDomain(deps, { sessionId, auditLimit })
  const configData = collectConfigDomain(deps, { sanitize: true })
  const vaultData = collectVaultDomain({ sanitize: true })
  const footprint = collectFootprintCheckup(deps, { sessionId })
  const exportedAt = new Date().toISOString()

  const snap = formatSnapshotBody({
    exportedAt,
    scopes: resolvedScopes,
    runtimeData,
    configData,
    vaultData,
    maxTokens: Math.max(200, Math.min(2000, Number(maxTokens) || 1200)),
  })

  return {
    ok: true,
    schema: SNAPSHOT_SCHEMA_VERSION,
    exportedAt,
    coreVersion: BACKEND_BUILD,
    sanitized: true,
    scopes: resolvedScopes,
    estimatedTokens: snap.estimatedTokens,
    markdown: snap.markdown,
    runtimeStatus: runtimeData.runtimeStatus,
    footprint,
    counts: {
      auditLines: runtimeData.runtimeStatus.recentAuditCount,
      blockedAuditCount: runtimeData.runtimeStatus.blockedAuditCount,
      alertsCount: runtimeData.runtimeStatus.recentAlertsCount,
      guardWalls: (configData.guardWallsPayload.walls || []).length,
      pinnedBounds: BOUND_FIELDS.reduce((s, c) => s + ((configData.pinnedBounds.bounds[c] || []).length), 0),
      ...vaultData.counts,
      rollbacksCount: listBundleRollbacks().length,
    },
  }
}

export function exportChiefBundle(deps, { mode = 'full', scopes, sessionId = '', auditLimit = 200 } = {}) {
  const cleanMode = mode === 'diagnostics' ? 'diagnostics' : 'full'
  const resolvedScopes = normalizeScopesInput(scopes, cleanMode)
  const exportedAt = new Date().toISOString()

  const runtimeData = collectRuntimeDomain(deps, { sessionId, auditLimit })
  const configData = collectConfigDomain(deps, { sanitize: true })
  const vaultData = collectVaultDomain({ sanitize: true })

  const snap = formatSnapshotBody({
    exportedAt,
    scopes: resolvedScopes,
    runtimeData,
    configData,
    vaultData,
    maxTokens: 1200,
  })

  const bundleFiles = new Map()
  if (resolvedScopes.includes('runtime')) {
    for (const [k, v] of runtimeData.files.entries()) bundleFiles.set(k, v)
  }
  if (resolvedScopes.includes('config')) {
    for (const [k, v] of configData.files.entries()) bundleFiles.set(k, v)
  }
  if (resolvedScopes.includes('vault')) {
    for (const [k, v] of vaultData.files.entries()) bundleFiles.set(k, v)
  }

  bundleFiles.set('README-SNAPSHOT.md', Buffer.from(snap.markdown, 'utf8'))

  // Final zero-leak verification over all exported payloads
  for (const [name, buf] of bundleFiles.entries()) {
    const txt = buf.toString('utf8')
    if (containsLeakedSecret(txt)) {
      throw new Error(`Export secret guard aborted at ${name}`)
    }
  }

  const fileChecksums = {}
  for (const [name, buf] of bundleFiles.entries()) {
    fileChecksums[name] = sha256Hex(buf)
  }

  const manifest = {
    schemaVersion: BUNDLE_SCHEMA_VERSION,
    compatibleCore: '>=2.5.0 <3.0.0',
    coreVersion: BACKEND_BUILD,
    exportedAt,
    sanitized: true,
    mode: cleanMode,
    scopes: resolvedScopes,
    files: fileChecksums,
  }
  const manifestBuf = sanitizeJsonBuffer(manifest)
  const zipEntries = [
    { name: 'manifest.json', data: manifestBuf },
    ...[...bundleFiles.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, data]) => ({ name, data })),
  ]
  const zipBuf = createZipBuffer(zipEntries)
  const dateTag = exportedAt.slice(0, 10).replace(/-/g, '')
  const filename = cleanMode === 'diagnostics'
    ? `dsh-chief-diagnostics-${dateTag}.zip`
    : `dsh-chief-export-${dateTag}.chief-bundle.zip`

  return {
    ok: true,
    filename,
    bytes: zipBuf.byteLength,
    sha256: sha256Hex(zipBuf),
    base64: zipBuf.toString('base64'),
    manifest,
    snapshotMarkdown: snap.markdown,
    estimatedTokens: snap.estimatedTokens,
    counts: {
      fileCount: zipEntries.length,
      runtimeFiles: [...bundleFiles.keys()].filter(k => k.startsWith('runtime/')).length,
      configFiles: [...bundleFiles.keys()].filter(k => k.startsWith('config/')).length,
      vaultFiles: [...bundleFiles.keys()].filter(k => k.startsWith('vault/')).length,
      ...vaultData.counts,
    },
  }
}

/* -------------------------------------------------------------------------- */
/* Rollback Vault Management (Rolling 3 local raw snapshots)                  */
/* -------------------------------------------------------------------------- */

function buildRawLocalRollbackZip(deps, reason = 'pre_import') {
  const exportedAt = new Date().toISOString()
  const configData = collectConfigDomain(deps, { sanitize: false })
  const vaultData = collectVaultDomain({ sanitize: false })
  const files = new Map()
  for (const [k, v] of configData.files.entries()) files.set(k, v)
  for (const [k, v] of vaultData.files.entries()) files.set(k, v)

  const fileChecksums = {}
  for (const [name, buf] of files.entries()) {
    fileChecksums[name] = sha256Hex(buf)
  }
  const manifest = {
    schemaVersion: BUNDLE_SCHEMA_VERSION,
    compatibleCore: '>=2.5.0 <3.0.0',
    coreVersion: BACKEND_BUILD,
    exportedAt,
    sanitized: false,
    internalRollback: true,
    reason,
    scopes: ['config', 'vault'],
    files: fileChecksums,
  }
  const zipEntries = [
    { name: 'manifest.json', data: sanitizeJsonBuffer(manifest) },
    ...[...files.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, data]) => ({ name, data })),
  ]
  return { zipBuf: createZipBuffer(zipEntries), manifest }
}

export function listBundleRollbacks() {
  const raw = readJsonSafe(rollbackIndexPath(), { version: 1, items: [] })
  const list = Array.isArray(raw && raw.items) ? raw.items : []
  return list.filter(it => it && typeof it.id === 'string' && fs.existsSync(path.join(rollbacksDirPath(), path.basename(it.filename || ''))))
}

function saveRollbackPoint(deps, reason = 'pre_import') {
  const dir = rollbacksDirPath()
  fs.mkdirSync(dir, { recursive: true })
  const id = `rb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
  const filename = `${id}.chief-bundle.zip`
  const filePath = path.join(dir, filename)
  const { zipBuf, manifest } = buildRawLocalRollbackZip(deps, reason)

  const tmp = `${filePath}.${process.pid}.tmp`
  fs.writeFileSync(tmp, zipBuf)
  fs.renameSync(tmp, filePath)

  const existing = listBundleRollbacks()
  const nextEntry = {
    id,
    filename,
    reason,
    createdAt: Date.now(),
    bytes: zipBuf.byteLength,
    sha256: sha256Hex(zipBuf),
    coreVersion: manifest.coreVersion,
  }
  const combined = [nextEntry, ...existing]
  const kept = combined.slice(0, ROLLBACK_KEEP_COUNT)
  const dropped = combined.slice(ROLLBACK_KEEP_COUNT)
  for (const old of dropped) {
    try {
      const oldPath = path.join(dir, path.basename(old.filename || ''))
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath)
    } catch {}
  }
  atomicWriteJson(rollbackIndexPath(), { version: 1, items: kept })
  return nextEntry
}

/* -------------------------------------------------------------------------- */
/* Step 1-2 of Import: Parse, Validate & Dry-Run Diff Preview                 */
/* -------------------------------------------------------------------------- */

const ALLOWED_BUNDLE_PREFIXES = ['config/', 'vault/', 'runtime/']

function decodeAndValidateBundleZip(base64Str, { allowInternalRaw = false } = {}) {
  if (typeof base64Str !== 'string' || !base64Str.trim()) {
    throw new Error('请先选择要导入的 .chief-bundle.zip 文件')
  }
  const cleanB64 = base64Str.replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '')
  if (cleanB64.length > MAX_IMPORT_ZIP_BASE64_CHARS) {
    throw new Error('导入文件体积超出安全上限')
  }
  const buf = Buffer.from(cleanB64, 'base64')
  const entries = parseZipBuffer(buf)

  const manifestBuf = entries.get('manifest.json')
  if (!manifestBuf) {
    throw new Error('迁移包缺少 manifest.json，已拒绝导入')
  }
  const manifest = parseJsonBufSafe(manifestBuf, null)
  if (!manifest || manifest.schemaVersion !== BUNDLE_SCHEMA_VERSION) {
    throw new Error(`不支持的迁移包版本: ${manifest && manifest.schemaVersion ? manifest.schemaVersion : 'unknown'}`)
  }
  if (manifest.internalRollback && !allowInternalRaw) {
    throw new Error('内部回滚快照不支持手动当作外部包直接导入，请使用一键回滚')
  }
  const declared = manifest.files && typeof manifest.files === 'object' ? manifest.files : null
  if (!declared) {
    throw new Error('manifest.json 缺少 files 校验表')
  }

  for (const entryName of entries.keys()) {
    if (entryName === 'manifest.json' || entryName === 'README-SNAPSHOT.md') continue
    if (!isSafeZipEntryPath(entryName) || !ALLOWED_BUNDLE_PREFIXES.some(p => entryName.startsWith(p))) {
      throw new Error(`发现未授权路径条目，已拦截导入: ${entryName}`)
    }
    if (!Object.prototype.hasOwnProperty.call(declared, entryName)) {
      throw new Error(`发现未在 manifest 声明的游离文件，已拦截导入: ${entryName}`)
    }
  }

  for (const [name, expectedHash] of Object.entries(declared)) {
    if (name !== 'README-SNAPSHOT.md' && (!isSafeZipEntryPath(name) || !ALLOWED_BUNDLE_PREFIXES.some(p => name.startsWith(p)))) {
      throw new Error(`manifest 声明了非法路径条目: ${name}`)
    }
    const fileBuf = entries.get(name)
    if (!fileBuf) {
      throw new Error(`迁移包缺失 manifest 声明的文件: ${name}`)
    }
    const actualHash = sha256Hex(fileBuf)
    if (String(actualHash).toLowerCase() !== String(expectedHash || '').toLowerCase()) {
      throw new Error(`文件校验和不一致 (${name})，包可能被篡改或损坏`)
    }
  }

  return { manifest, entries }
}

function parseMemoryLinesMap(markdownText = '') {
  const lines = String(markdownText || '').replace(/\r\n/g, '\n').split('\n')
  const headerLines = []
  const items = []
  for (const line of lines) {
    const t = line.trim()
    if (!t || t.startsWith('#') || t.startsWith('>')) {
      if (items.length === 0) headerLines.push(line)
      continue
    }
    const idM = t.match(/\|\s*id=([^|\]]+)/)
    const id = idM ? idM[1].trim() : ''
    const bodyMatch = t.match(/^-\s+\[[^\]]+\]\s*(.+)$/) || t.match(/^[-*]\s+(.+)$/)
    const text = bodyMatch ? bodyMatch[1].trim() : ''
    if (text) items.push({ id, text, line })
  }
  return { headerLines, items }
}

function wallsDiffer(existingWalls = [], incomingWalls = []) {
  const norm = list => JSON.stringify(
    (Array.isArray(list) ? list : [])
      .map(w => ({
        id: w.id,
        title: w.title,
        ruleType: w.ruleType,
        scope: w.scope,
        patterns: w.patterns,
      }))
      .sort((a, b) => String(a.id || '').localeCompare(String(b.id || ''))),
  )
  return norm(existingWalls) !== norm(incomingWalls)
}

function computeDryRunSummary(deps, manifest, entries, { configMode = 'overwrite', vaultMode = 'merge', selectedScopes } = {}) {
  const keys = [...entries.keys()]
  const hasRuntime = keys.some(k => k.startsWith('runtime/'))
  const hasConfig = keys.some(k => k.startsWith('config/'))
  const hasVault = keys.some(k => k.startsWith('vault/'))

  const wanted = Array.isArray(selectedScopes) && selectedScopes.length
    ? selectedScopes
    : ['config', 'vault']
  const applyConfig = hasConfig && wanted.includes('config')
  const applyVault = hasVault && wanted.includes('vault')

  const curState = loadChiefState({ forceDisk: true })
  const curGlobalCfg = normalizeState({ config: curState.config }).config
  const curBoard = deps && typeof deps.loadBoard === 'function' ? deps.loadBoard() : { bounds: {} }
  const curPinned = normalizeBounds(curBoard && curBoard.bounds)
  const curWalls = listGuardWalls({})

  const preservedSecretKeys = []
  const updatedConfigKeys = []
  const securityConfirmReasons = []
  let touchesGuardWalls = false
  let touchesSafetySwitches = false

  if (applyConfig) {
    const incCfg = parseJsonBufSafe(entries.get('config/global-settings.json'), null)
    if (incCfg && typeof incCfg === 'object') {
      const merged = mergeSecretSafeConfig(curGlobalCfg, incCfg, {
        mode: configMode === 'fill_missing' ? 'fill_missing' : 'overwrite',
        preservedSecretKeys,
      })
      for (const k of Object.keys(incCfg)) {
        if (JSON.stringify(curGlobalCfg[k]) !== JSON.stringify(merged[k])) {
          updatedConfigKeys.push(k)
        }
      }
      if (JSON.stringify(curGlobalCfg.policyPlugins || []) !== JSON.stringify(merged.policyPlugins || [])) {
        touchesSafetySwitches = true
        securityConfirmReasons.push('包含策略插件规则变更')
      }
      const prevSafe = !(curGlobalCfg.tacticalModes && curGlobalCfg.tacticalModes.safetyGuardEnabled === false)
      const nextSafe = !(merged.tacticalModes && merged.tacticalModes.safetyGuardEnabled === false)
      if (prevSafe !== nextSafe || curGlobalCfg.permissionMode !== merged.permissionMode) {
        touchesSafetySwitches = true
        securityConfirmReasons.push('包含全局安全拦截开关变更')
      }
    }
    const incPinned = parseJsonBufSafe(entries.get('config/pinned-bounds.json'), null)
    const targetPinned = normalizeBounds(incPinned && (incPinned.bounds || incPinned))
    const boundsChanged = JSON.stringify(curPinned) !== JSON.stringify(targetPinned)
    if (boundsChanged && (targetPinned.allowed.length || targetPinned.forbidden.length || targetPinned.notes.length || configMode === 'overwrite')) {
      touchesSafetySwitches = true
      securityConfirmReasons.push('包含全局红线/共享规矩变更')
    }

    const incWallsPayload = parseJsonBufSafe(entries.get('config/guard-walls.json'), null)
    const incWalls = Array.isArray(incWallsPayload && incWallsPayload.walls) ? incWallsPayload.walls : []
    if (incWallsPayload && wallsDiffer(curWalls, incWalls)) {
      if (configMode !== 'fill_missing' || incWalls.some(iw => !curWalls.some(cw => cw.id === iw.id))) {
        touchesGuardWalls = true
        securityConfirmReasons.push(`包含物理驻墙规则变更（导入包 ${incWalls.length} 条）`)
      }
    }
  }

  // Vault diff summary
  let vaultDiff = {
    memoryAdded: 0,
    memorySkipped: 0,
    protectedProfileSections: [],
    diaryAdded: 0,
    diarySkipped: 0,
    globalArchiveAdded: 0,
    globalArchiveSkipped: 0,
    precipitatedAdded: 0,
    precipitatedSkipped: 0,
    voiceInboxAdded: 0,
  }

  if (applyVault) {
    const memBuf = entries.get('vault/memory/MEMORY.md')
    if (memBuf) {
      const parsedInc = parseMemoryLinesMap(memBuf.toString('utf8'))
      const curItems = listBuiltinMemoryItems()
      const curIds = new Set(curItems.map(x => x.id).filter(Boolean))
      const curTexts = new Set(curItems.map(x => x.text.trim()))
      for (const it of parsedInc.items) {
        if (vaultMode !== 'replace' && ((it.id && curIds.has(it.id)) || curTexts.has(it.text.trim()))) {
          vaultDiff.memorySkipped += 1
        } else {
          vaultDiff.memoryAdded += 1
        }
      }
    }

    const curProf = loadUserProfile().profile?.sections || {}
    for (const k of PROFILE_SECTION_KEYS) {
      const first = Array.isArray(curProf[k]) ? curProf[k][0] : null
      if (first && first.locked) vaultDiff.protectedProfileSections.push(k)
    }

    const incDiary = parseJsonBufSafe(entries.get('vault/memory/DIARY.json'), null)
    if (incDiary && Array.isArray(incDiary.entries)) {
      const curDiary = listDiaryEntries('', 200).entries || []
      const curKeys = new Set(curDiary.map(d => d.id || `${d.date}|${d.time}|${d.summary}`))
      for (const d of incDiary.entries) {
        const k = d.id || `${d.date}|${d.time}|${d.summary}`
        if (vaultMode !== 'replace' && curKeys.has(k)) vaultDiff.diarySkipped += 1
        else vaultDiff.diaryAdded += 1
      }
    }

    const incGlobal = parseJsonBufSafe(entries.get('vault/global-archives.json'), null)
    if (incGlobal && Array.isArray(incGlobal.items)) {
      const curGlobal = loadGlobalVaultRaw({ vaultScope: 'global' }).items || []
      const curIds = new Set(curGlobal.map(x => x.id).filter(Boolean))
      const curHashes = new Set(curGlobal.map(computeEntryContentHash))
      for (const it of incGlobal.items) {
        if (vaultMode !== 'replace' && ((it.id && curIds.has(it.id)) || curHashes.has(computeEntryContentHash(it)))) {
          vaultDiff.globalArchiveSkipped += 1
        } else {
          vaultDiff.globalArchiveAdded += 1
        }
      }
    }

    const incPrec = parseJsonBufSafe(entries.get('vault/precipitated.json'), null)
    if (incPrec && Array.isArray(incPrec.items)) {
      const curPrec = loadPrecipitatedStoreRaw('global', {}).items || []
      const curIds = new Set(curPrec.map(x => x.id).filter(Boolean))
      const curKeys = new Set(curPrec.map(x => `${x.title}::${sha256Hex(x.rawBody || x.body || '')}`))
      for (const it of incPrec.items) {
        const k = `${it.title}::${sha256Hex(it.rawBody || it.body || '')}`
        if (vaultMode !== 'replace' && ((it.id && curIds.has(it.id)) || curKeys.has(k))) {
          vaultDiff.precipitatedSkipped += 1
        } else {
          vaultDiff.precipitatedAdded += 1
        }
      }
    }

    vaultDiff.voiceInboxAdded = keys.filter(k => k.startsWith('vault/voice-inbox/pending/') || k.startsWith('vault/voice-inbox/processed/')).length
  }

  return {
    ok: true,
    manifest: {
      schemaVersion: manifest.schemaVersion,
      coreVersion: manifest.coreVersion,
      exportedAt: manifest.exportedAt,
      mode: manifest.mode || 'full',
      sanitized: Boolean(manifest.sanitized),
      scopes: manifest.scopes || [],
    },
    hasImportableData: applyConfig || applyVault,
    requiresSecurityConfirm: touchesGuardWalls || touchesSafetySwitches,
    touchesGuardWalls,
    touchesSafetySwitches,
    securityConfirmReasons,
    config: {
      included: applyConfig,
      mode: configMode === 'fill_missing' ? 'fill_missing' : 'overwrite',
      updatedConfigKeys,
      preservedSecretKeys: [...new Set(preservedSecretKeys)],
    },
    vault: {
      included: applyVault,
      mode: vaultMode === 'replace' ? 'replace' : 'merge',
      ...vaultDiff,
    },
    runtime: {
      present: hasRuntime,
      ignored: true,
      note: '运行态日志仅作只读排障参考，导入时严格忽略、永不回写。',
    },
  }
}

export function previewChiefBundleImport(deps, { base64, configMode = 'overwrite', vaultMode = 'merge', selectedScopes } = {}) {
  const { manifest, entries } = decodeAndValidateBundleZip(base64)
  return computeDryRunSummary(deps, manifest, entries, { configMode, vaultMode, selectedScopes })
}

/* -------------------------------------------------------------------------- */
/* Step 3-4 of Import: Backup Rollback Point, Atomic Apply & Restore          */
/* -------------------------------------------------------------------------- */

function applyEntriesToLocalStore(
  deps,
  entries,
  {
    configMode = 'overwrite',
    vaultMode = 'merge',
    applyConfig = true,
    applyVault = true,
    internalSystemRestore = false,
    securityConfirmToken = '',
    __onStageForTest = null,
  } = {},
) {
  const fillMissingConfig = !internalSystemRestore && configMode === 'fill_missing'
  const replaceVault = internalSystemRestore || vaultMode === 'replace'
  const preservedSecretKeys = []

  // STRICTLY NEVER apply `runtime/` files
  if (applyConfig) {
    if (__onStageForTest) __onStageForTest('before_config_state')
    const incCfg = parseJsonBufSafe(entries.get('config/global-settings.json'), null)
    if (incCfg && typeof incCfg === 'object') {
      mutateChiefState((state) => {
        const currentNorm = normalizeState({ version: state.version, config: state.config }).config
        const mergedCfg = mergeSecretSafeConfig(currentNorm, incCfg, {
          mode: fillMissingConfig ? 'fill_missing' : 'overwrite',
          preservedSecretKeys,
        })
        state.config = normalizeState({ version: state.version, config: mergedCfg }).config
        // NEVER touch state.workspaces or state.links!
      })
    }

    const incPinned = parseJsonBufSafe(entries.get('config/pinned-bounds.json'), null)
    if (incPinned && typeof incPinned === 'object' && deps && typeof deps.withBoardLock === 'function' && typeof deps.boardFile === 'function') {
      const targetBounds = normalizeBounds(incPinned.bounds || incPinned)
      const targetPaused = normalizeBounds(incPinned.pausedBounds || {})
      deps.withBoardLock(deps.boardFile(), () => {
        const board = deps.loadBoard()
        if (fillMissingConfig) {
          for (const col of BOUND_FIELDS) {
            const cur = new Set(board.bounds[col] || [])
            for (const rule of (targetBounds[col] || [])) cur.add(rule)
            board.bounds[col] = [...cur].slice(0, 20)
          }
        } else {
          board.bounds = targetBounds
          board.pausedBounds = targetPaused
        }
        deps.saveBoard(board)
      })
    }

    const incWallsPayload = parseJsonBufSafe(entries.get('config/guard-walls.json'), null)
    if (incWallsPayload && Array.isArray(incWallsPayload.walls)) {
      const curWalls = listGuardWalls({})
      const curIds = new Set(curWalls.map(w => w.id))
      const targetIds = new Set(incWallsPayload.walls.map(w => w.id))
      const tokenToUse = internalSystemRestore ? HUMAN_BOUNDS_CONFIRM_TOKEN : securityConfirmToken

      if (!fillMissingConfig) {
        for (const cw of curWalls) {
          if (!targetIds.has(cw.id)) {
            const remRes = mutateGuardWalls({
              op: 'remove',
              wallId: cw.id,
              callerOrigin: 'human_ui',
              humanConfirmToken: tokenToUse,
            })
            if (!remRes || !remRes.ok) {
              throw new Error((remRes && remRes.error) || `移除旧物理驻墙失败: ${cw.id}`)
            }
          }
        }
      }
      for (const iw of incWallsPayload.walls) {
        if (fillMissingConfig && curIds.has(iw.id)) continue
        const saveRes = mutateGuardWalls({
          op: 'save',
          wall: iw,
          cwd: iw.projectKey || '',
          callerOrigin: 'human_ui',
          humanConfirmToken: tokenToUse,
        })
        if (!saveRes || !saveRes.ok) {
          throw new Error((saveRes && saveRes.error) || `写入物理驻墙失败: ${iw.id}`)
        }
      }
    }

    const incPrompts = parseJsonBufSafe(entries.get('config/prompts.json'), null)
    if (incPrompts && incPrompts.prompts && typeof incPrompts.prompts === 'object') {
      const curPrompts = new Set((getMemoryPrompts().prompts || []).filter(p => p.customized).map(p => p.key))
      if (!fillMissingConfig) {
        resetMemoryPrompt('all')
      }
      for (const [k, v] of Object.entries(incPrompts.prompts)) {
        if (fillMissingConfig && curPrompts.has(k)) continue
        if (v && typeof v.content === 'string' && v.content.trim()) {
          saveMemoryPrompt(k, v.content)
        }
      }
    }
  }

  if (applyVault) {
    if (__onStageForTest) __onStageForTest('before_vault_memory')
    const memBuf = entries.get('vault/memory/MEMORY.md')
    if (memBuf) {
      const memText = memBuf.toString('utf8')
      const memFile = defaultChiefMemoryFile()
      if (replaceVault) {
        if (memText.trim() || fs.existsSync(memFile)) {
          atomicWriteText(memFile, memText)
        }
      } else {
        const curItems = listBuiltinMemoryItems()
        const curIds = new Set(curItems.map(x => x.id).filter(Boolean))
        const curTexts = new Set(curItems.map(x => x.text.trim()))
        const parsedInc = parseMemoryLinesMap(memText)
        const toAppend = parsedInc.items.filter(it => !((it.id && curIds.has(it.id)) || curTexts.has(it.text.trim())))
        if (toAppend.length > 0) {
          const header = '# DSH 助手记忆本 (MEMORY.md)\n\n> 本文件为纯文本 Markdown，你可以随时用记事本或 Obsidian 打开修改；仅对助手生效，对主对话 @lead 保持 0 字节隔离。\n\n'
          const prev = fs.existsSync(memFile) ? fs.readFileSync(memFile, 'utf8') : header
          const suffix = toAppend.map(it => it.line).join('\n') + '\n'
          const next = prev.endsWith('\n') || !prev ? (prev + suffix) : (prev + '\n' + suffix)
          atomicWriteText(memFile, next)
        }
      }
    }

    const incProfile = parseJsonBufSafe(entries.get('vault/memory/USER_PROFILE.json'), null)
    if (incProfile && incProfile.sections && typeof incProfile.sections === 'object') {
      const curProfile = loadUserProfile().profile
      if (internalSystemRestore) {
        saveUserProfile(incProfile)
      } else {
        const nextSections = { ...(curProfile.sections || {}) }
        for (const key of PROFILE_SECTION_KEYS) {
          const curArr = Array.isArray(nextSections[key]) ? nextSections[key] : []
          const curFirst = curArr[0] || null
          if (curFirst && curFirst.locked) {
            // Respect locked USER_PROFILE section — never silently overwrite
            continue
          }
          const incArr = Array.isArray(incProfile.sections[key]) ? incProfile.sections[key] : []
          if (replaceVault) {
            nextSections[key] = incArr
          } else if (incArr.length > 0 && (!curFirst || !curFirst.text)) {
            nextSections[key] = incArr
          }
        }
        saveUserProfile({ ...curProfile, sections: nextSections })
      }
    }

    const incDiary = parseJsonBufSafe(entries.get('vault/memory/DIARY.json'), null)
    const memDir = defaultChiefMemoryDir()
    const diaryJsonFile = path.join(memDir, 'DIARY.json')
    const diaryMdFile = path.join(memDir, 'DIARY.md')
    if (incDiary && Array.isArray(incDiary.entries)) {
      const curDiary = readJsonSafe(diaryJsonFile, { version: 1, entries: [] }) || { version: 1, entries: [] }
      const curEntries = Array.isArray(curDiary.entries) ? curDiary.entries : []
      let finalEntries
      if (replaceVault) {
        finalEntries = incDiary.entries.slice(0, 200)
      } else {
        const seen = new Set(curEntries.map(d => d.id || `${d.date}|${d.time}|${d.summary}`))
        const added = incDiary.entries.filter(d => !seen.has(d.id || `${d.date}|${d.time}|${d.summary}`))
        finalEntries = [...curEntries, ...added].sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0)).slice(0, 200)
      }
      atomicWriteJson(diaryJsonFile, { version: 1, entries: finalEntries })
      const mdLines = [
        '# 日记本 (DIARY.md)',
        '',
        '> 按时间记录与你并肩协作的点滴，仅助手可见（对 `@lead` 严格 0 字节隔离）。',
        '',
      ]
      for (const e of finalEntries) {
        mdLines.push(`## ${e.date || ''} ${e.time || ''} · ${e.title || ''} [${e.moodTag || '日常'}]`)
        mdLines.push('')
        mdLines.push(e.summary || '')
        if (Array.isArray(e.highlights) && e.highlights.length) {
          mdLines.push('')
          for (const hLine of e.highlights) mdLines.push(`- ${hLine}`)
        }
        mdLines.push('')
      }
      atomicWriteText(diaryMdFile, mdLines.join('\n'))
    }

    // Voice inbox restoration / merge
    const inboxBase = voiceInboxDir()
    if (replaceVault) {
      for (const bucket of ['pending', 'processed']) {
        const bDir = path.join(inboxBase, bucket)
        if (fs.existsSync(bDir)) {
          for (const f of fs.readdirSync(bDir)) {
            try { fs.unlinkSync(path.join(bDir, f)) } catch {}
          }
        }
      }
    }
    for (const [name, buf] of entries.entries()) {
      if (name.startsWith('vault/voice-inbox/pending/') || name.startsWith('vault/voice-inbox/processed/')) {
        const parts = name.split('/')
        const bucket = parts[2]
        const baseName = path.basename(parts[3] || '')
        if (!baseName || !baseName.endsWith('.md')) continue
        const target = path.join(inboxBase, bucket, baseName)
        if (replaceVault || !fs.existsSync(target)) {
          atomicWriteText(target, buf.toString('utf8'))
        }
      }
    }
    const incVoiceIdx = parseJsonBufSafe(entries.get('vault/voice-inbox/index.json'), null)
    if (incVoiceIdx && Array.isArray(incVoiceIdx.entries)) {
      const idxPath = path.join(inboxBase, 'index.json')
      if (replaceVault) {
        atomicWriteJson(idxPath, incVoiceIdx)
      } else {
        const curIdx = readJsonSafe(idxPath, { version: 1, entries: [], lastDigest: null }) || { version: 1, entries: [], lastDigest: null }
        const curEntries = Array.isArray(curIdx.entries) ? curIdx.entries : []
        const seenIds = new Set(curEntries.map(e => e.id).filter(Boolean))
        const merged = [...curEntries, ...incVoiceIdx.entries.filter(e => !e.id || !seenIds.has(e.id))].slice(0, 120)
        atomicWriteJson(idxPath, { ...curIdx, entries: merged })
      }
    }

    if (__onStageForTest) __onStageForTest('before_vault_archives')
    // Global engineering archives (`global-vault/vault-chief-global.json`)
    const incGlobal = parseJsonBufSafe(entries.get('vault/global-archives.json'), null)
    if (incGlobal && Array.isArray(incGlobal.items)) {
      const gFile = globalChiefVaultFilePath({ vaultScope: 'global' })
      const release = acquireFileLock(gFile)
      try {
        if (replaceVault) {
          const clean = normalizeArchiveStore({ ...incGlobal, isSystemGlobalVault: true, projectKey: 'global' })
          saveGlobalVaultRaw(clean, { vaultScope: 'global' })
        } else {
          const cur = loadGlobalVaultRaw({ vaultScope: 'global' })
          const curItems = Array.isArray(cur.items) ? cur.items : []
          const curIds = new Set(curItems.map(x => x.id).filter(Boolean))
          const curHashes = new Set(curItems.map(computeEntryContentHash))
          const added = incGlobal.items.filter(it => !((it.id && curIds.has(it.id)) || curHashes.has(computeEntryContentHash(it))))
          saveGlobalVaultRaw({ ...cur, items: [...curItems, ...added] }, { vaultScope: 'global' })
        }
        invalidateArchiveCache()
      } finally {
        release()
      }
    }

    // Double-blind precipitated cold vault (`precipitated/vault-global.json` — strictly 0-byte isolated!)
    const incPrec = parseJsonBufSafe(entries.get('vault/precipitated.json'), null)
    if (incPrec && Array.isArray(incPrec.items)) {
      const pFile = globalPrecipitatedFilePath({})
      const release = acquireFileLock(pFile)
      try {
        const scrubFlipOut = items => (Array.isArray(items) ? items : []).map(it => (
          internalSystemRestore ? it : { ...it, flippedOutSessions: [] }
        ))
        if (replaceVault) {
          atomicWriteJson(pFile, {
            version: 1,
            projectKey: 'global',
            updatedAt: Date.now(),
            items: scrubFlipOut(incPrec.items).slice(0, 200),
          })
        } else {
          const cur = loadPrecipitatedStoreRaw('global', {})
          const curItems = Array.isArray(cur.items) ? cur.items : []
          const curIds = new Set(curItems.map(x => x.id).filter(Boolean))
          const curKeys = new Set(curItems.map(x => `${x.title}::${sha256Hex(x.rawBody || x.body || '')}`))
          const added = scrubFlipOut(incPrec.items).filter(it => {
            const k = `${it.title}::${sha256Hex(it.rawBody || it.body || '')}`
            return !((it.id && curIds.has(it.id)) || curKeys.has(k))
          })
          atomicWriteJson(pFile, {
            version: 1,
            projectKey: 'global',
            updatedAt: Date.now(),
            items: [...curItems, ...added].slice(0, 200),
          })
        }
        invalidateArchiveCache()
      } finally {
        release()
      }
    }
  }

  return { preservedSecretKeys: [...new Set(preservedSecretKeys)] }
}

export function restoreBundleRollback(deps, { rollbackId = '' } = {}) {
  const list = listBundleRollbacks()
  if (!list.length) {
    return { ok: false, status: 404, error: '当前没有可用的导入回滚备份点' }
  }
  const target = rollbackId
    ? list.find(it => it.id === rollbackId)
    : list[0]
  if (!target) {
    return { ok: false, status: 404, error: `未找到指定的回滚备份点: ${rollbackId}` }
  }
  const rbFile = path.join(rollbacksDirPath(), path.basename(target.filename))
  const zipBuf = fs.readFileSync(rbFile)
  const { entries } = decodeAndValidateBundleZip(zipBuf.toString('base64'), { allowInternalRaw: true })

  applyEntriesToLocalStore(deps, entries, {
    configMode: 'overwrite',
    vaultMode: 'replace',
    applyConfig: true,
    applyVault: true,
    internalSystemRestore: true,
    securityConfirmToken: HUMAN_BOUNDS_CONFIRM_TOKEN,
  })

  return {
    ok: true,
    restoredId: target.id,
    restoredCreatedAt: target.createdAt,
    rollbacks: listBundleRollbacks(),
  }
}

export function executeChiefBundleImport(
  deps,
  {
    base64,
    configMode = 'overwrite',
    vaultMode = 'merge',
    selectedScopes,
    confirmSecurityChanges = false,
    securityConfirmToken = '',
    __onStageForTest = null,
  } = {},
) {
  const { manifest, entries } = decodeAndValidateBundleZip(base64)
  const preview = computeDryRunSummary(deps, manifest, entries, { configMode, vaultMode, selectedScopes })

  if (!preview.hasImportableData) {
    return {
      ok: true,
      applied: false,
      ignoredRuntimeOnly: true,
      preview,
      message: '当前包内仅含只读运行日志或未勾选可导入域，未修改本地任何设置或资料。',
    }
  }

  if (preview.requiresSecurityConfirm) {
    const confirmed = confirmSecurityChanges === true && securityConfirmToken === HUMAN_BOUNDS_CONFIRM_TOKEN
    if (!confirmed) {
      return {
        ok: false,
        status: 400,
        blocked: true,
        requiresSecurityConfirm: true,
        securityConfirmReasons: preview.securityConfirmReasons,
        error: '导入包含物理驻墙或安全开关变更，必须先在确认界面勾选二次安全确认！',
      }
    }
  }

  const rollbackMeta = saveRollbackPoint(deps, 'pre_import')
  try {
    const applied = applyEntriesToLocalStore(deps, entries, {
      configMode,
      vaultMode,
      applyConfig: preview.config.included,
      applyVault: preview.vault.included,
      internalSystemRestore: false,
      securityConfirmToken,
      __onStageForTest,
    })
    return {
      ok: true,
      applied: true,
      rollbackId: rollbackMeta.id,
      rollbacks: listBundleRollbacks(),
      preservedSecretKeys: applied.preservedSecretKeys,
      preview,
    }
  } catch (applyErr) {
    // Automatic atomic rollback on any mid-write failure
    try {
      restoreBundleRollback(deps, { rollbackId: rollbackMeta.id })
      return {
        ok: false,
        status: 500,
        rolledBack: true,
        rollbackId: rollbackMeta.id,
        error: `导入写盘途中发生异常，已自动回滚至导入前快照：${applyErr && applyErr.message ? applyErr.message : applyErr}`,
      }
    } catch (rbErr) {
      return {
        ok: false,
        status: 500,
        rolledBack: false,
        rollbackId: rollbackMeta.id,
        error: `导入失败且回滚异常: ${applyErr && applyErr.message ? applyErr.message : applyErr}; rollback: ${rbErr && rbErr.message ? rbErr.message : rbErr}`,
      }
    }
  }
}
