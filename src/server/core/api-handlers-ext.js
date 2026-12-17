/**
 * HTTP API route handlers (ext) extracted from api-routes.js.
 */
import fs from 'node:fs'
import path from 'node:path'
import { getGithubStarStatus, toggleGithubStar } from '../extensions/github-star.js'
import {
  getExternalMemoryRuntimeStatus,
  probeExternalMemory,
  retractExternalMemory,
  notifyDreamOrIdleAsync,
  discoverExternalMemorySources,
  importExternalMemorySource,
  listExternalMemoryItems,
  addExternalMemoryItem,
  updateExternalMemoryItem,
  removeExternalMemoryItem,
  archiveExternalMemoryItem,
  restoreExternalMemoryItem,
  rollbackExternalMemoryItem,
  decayExternalMemory,
  reinforceExternalMemoryItems,
  readExternalMemorySource,
  rebuildExternalMemoryIndex,
  probeEmbeddingApi,
  getMemoryPrompts,
  saveMemoryPrompt,
  resetMemoryPrompt,
  loadUserProfile,
  saveUserProfile,
  listDiaryEntries,
  addDiaryEntry,
  updateDiaryEntry,
  removeDiaryEntry,
  distillMemoryBatch,
  isSystemMaintenanceNoise,
} from '../memory/external-memory.js'
import { callChiefLlm } from './chief-models.js'
import { getMissionWorkspace, resolveMissionKey } from './chief-state.js'
import {
  redactExternalMemoryConfigForUi,
  normalizeExternalMemoryConfig,
  normalizeTtsConfig,
  normalizePagerConfig,
} from './state-schema.js'
import {
  getChiefTtsStatus,
  synthesizeChiefSpeech,
  probeChiefTts,
  transcribeChiefAudio,
} from '../extensions/chief-tts.js'
import { transcribeChiefAudioV3 } from '../extensions/chief-stt.js'
import { getRemotePagerStatus, sendRemotePagerMessage, testRemotePager } from '../extensions/remote-pager.js'
import { appendVoiceTranscript, listVoiceTranscripts, deleteVoiceTranscript } from '../extensions/voice-inbox.js'
import { runManagedDreamRoam } from './chief-archives.js'
import {
  loadChiefState,
  resolveWorkspaceConfig,
  getChiefView,
  organizeArchivesWithChief,
  harvestTurnDetailsToArchive,
  precipitateExperienceWithChief,
  distillSessionArchivesToGlobal,
  updateWorkspaceFlippedIds,
  mutateChiefFact,
} from './chief.js'
import { designCustomThemeWithChief } from '../extensions/chief-theme-diy.js'
import {
  resolveProjectKey,
  loadArchiveStore,
  getArchiveMeta,
  getThreeTierArchiveCounts,
  listArchiveHeaders,
  getArchiveDetail,
  mutateArchive,
  getPrecipitatedDetail,
  mutatePrecipitated,
  copyPrecipitatedToVault,
} from '../memory/archives.js'
import { distillMissionSopDraft, adoptSopMemoryDraft } from '../memory/memory-sop-reuse.js'
import { pushLog } from '../board/board-schema.js'

export async function handleChiefFact(ctx, req, res) {
  const { deps, runtime, archiveTarget, makeChiefDeps, resolveRootSessionId, sendJson, readBody, markSessionActivated, requirePost, sameNormalizedUrl, sanitizeExtMemProbeBase, boardForSession, boardFileFor } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req)
    const sessionId = typeof body.session === 'string' ? body.session : ''
    const rawOp = typeof body.op === 'string' ? body.op : 'add'
    if (rawOp === 'github.star_status' || rawOp === 'github.star_toggle') {
      const subSvc = (runtime && typeof runtime.get === 'function' ? runtime.get('subprocess') : null)
        || (deps && deps.hostState && deps.hostState.activeSubprocess)
        || null
      const out = rawOp === 'github.star_status'
        ? await getGithubStarStatus({
            subprocessSvc: subSvc,
            checkPersonal: Boolean(body.checkPersonal),
            force: Boolean(body.force),
            syncLocalStar: typeof body.syncLocalStar === 'boolean' ? body.syncLocalStar : null,
            syncSeq: Number(body.syncSeq) || 0,
          })
        : await toggleGithubStar({
            subprocessSvc: subSvc,
            desired: typeof body.desired === 'boolean' ? body.desired : null,
          })
      sendJson(res, out && out.ok === false ? 400 : 200, out)
      return
    }
    if (rawOp.startsWith('ext_mem.')) {
      const rootSid = resolveRootSessionId(sessionId) || sessionId || 'global'
      const stNow = loadChiefState()
      const effCfgNow = resolveWorkspaceConfig(stNow, rootSid)
      const archOptNow = archiveTarget(runtime, rootSid === 'global' ? '' : rootSid, { vaultScope: 'session' })
      const wsCwd = (archOptNow && archOptNow.cwd) || ''
      const projKey = resolveProjectKey(wsCwd)
      if (rawOp === 'ext_mem.status') {
        sendJson(res, 200, {
          ok: true,
          externalMemory: redactExternalMemoryConfigForUi(effCfgNow.externalMemory),
          externalMemoryStatus: getExternalMemoryRuntimeStatus(effCfgNow.externalMemory, {
            sessionId: rootSid,
            workspaceCwd: wsCwd,
            projectKey: projKey,
          }),
        })
        return
      }
      if (rawOp === 'ext_mem.probe') {
        const probeCfg = body.config && typeof body.config === 'object'
          ? normalizeExternalMemoryConfig(body.config, sanitizeExtMemProbeBase(effCfgNow.externalMemory, body.config))
          : effCfgNow.externalMemory
        const out = await probeExternalMemory(probeCfg, {
          slot: body.slot === 'mood' ? 'mood' : 'memory',
          testQuery: typeof body.query === 'string' && body.query.trim() ? body.query.trim() : '当前项目偏好与核心约束',
          sessionId: rootSid,
          workspaceCwd: wsCwd,
          projectKey: projKey,
        })
        sendJson(res, out && out.ok ? 200 : 400, {
          ...out,
          externalMemoryStatus: getExternalMemoryRuntimeStatus(probeCfg, {
            sessionId: rootSid,
            workspaceCwd: wsCwd,
            projectKey: projKey,
          }),
        })
        return
      }
      if (rawOp === 'ext_mem.retract') {
        const ids = Array.isArray(body.ids) ? body.ids : (typeof body.id === 'string' ? [body.id] : [])
        const out = await retractExternalMemory(effCfgNow.externalMemory, {
          ids,
          sessionId: rootSid,
          workspaceCwd: wsCwd,
          projectKey: projKey,
        })
        sendJson(res, out && out.ok ? 200 : 400, out)
        return
      }
      if (rawOp === 'ext_mem.sync_now') {
        const out = await notifyDreamOrIdleAsync(effCfgNow.externalMemory, {
          sessionId: rootSid,
          workspaceCwd: wsCwd,
          projectKey: projKey,
          reason: 'manual_sync',
        })
        sendJson(res, 200, {
          ok: true,
          result: out,
          externalMemoryStatus: getExternalMemoryRuntimeStatus(effCfgNow.externalMemory, {
            sessionId: rootSid,
            workspaceCwd: wsCwd,
            projectKey: projKey,
          }),
        })
        return
      }
      if (rawOp === 'ext_mem.discover') {
        const sources = await discoverExternalMemorySources()
        sendJson(res, 200, { ok: true, sources })
        return
      }
      if (rawOp === 'ext_mem.import_source') {
        const srcSpec = body.source && typeof body.source === 'object' ? body.source : body
        const out = await importExternalMemorySource(effCfgNow.externalMemory, {
          source: srcSpec,
          maxItems: Number(body.maxItems) || 60,
        })
        sendJson(res, out && out.ok === false ? 400 : 200, out)
        return
      }
      if (rawOp === 'ext_mem.list') {
        const listCfg = body.config && typeof body.config === 'object'
          ? normalizeExternalMemoryConfig(body.config, sanitizeExtMemProbeBase(effCfgNow.externalMemory, body.config))
          : effCfgNow.externalMemory
        const out = await listExternalMemoryItems(listCfg, {
          limit: Number(body.limit) || 500,
          sessionId: rootSid,
          workspaceCwd: wsCwd,
          projectKey: projKey,
          scope: typeof body.scope === 'string' ? body.scope : 'all',
        })
        sendJson(res, out && out.ok === false ? 400 : 200, out)
        return
      }
      if (rawOp === 'ext_mem.add') {
        const out = await addExternalMemoryItem(effCfgNow.externalMemory, {
          text: typeof body.text === 'string' ? body.text : '',
          category: typeof body.category === 'string' ? body.category : '',
          pinned: Boolean(body.pinned),
          scope: typeof body.scope === 'string' ? body.scope : 'global',
          ...(typeof body.origin === 'string' ? { origin: body.origin } : {}),
          ...(typeof body.slot === 'string' ? { slot: body.slot } : {}),
          ...(body.importance !== undefined ? { importance: body.importance } : {}),
          ...(typeof body.ttlCategory === 'string' ? { ttlCategory: body.ttlCategory } : {}),
          ...(body.replaces !== undefined ? { replaces: body.replaces } : {}),
          ...(typeof body.evidence === 'string' ? { evidence: body.evidence } : {}),
          ...(typeof body.sourceEvidence === 'string' ? { sourceEvidence: body.sourceEvidence } : {}),
          sessionId: rootSid,
          workspaceCwd: wsCwd,
          projectKey: projKey,
        })
        sendJson(res, out && out.ok === false ? 400 : 200, out)
        return
      }
      if (rawOp === 'ext_mem.update') {
        const out = await updateExternalMemoryItem(effCfgNow.externalMemory, {
          id: typeof body.id === 'string' ? body.id : '',
          ...(typeof body.text === 'string' ? { text: body.text } : {}),
          ...(typeof body.category === 'string' ? { category: body.category } : {}),
          ...(typeof body.pinned === 'boolean' ? { pinned: body.pinned } : {}),
          ...(typeof body.status === 'string' ? { status: body.status } : {}),
          ...(typeof body.archivedReason === 'string' ? { archivedReason: body.archivedReason } : {}),
          ...(typeof body.origin === 'string' ? { origin: body.origin } : {}),
          ...(typeof body.slot === 'string' ? { slot: body.slot } : {}),
          ...(body.importance !== undefined ? { importance: body.importance } : {}),
          ...(typeof body.ttlCategory === 'string' ? { ttlCategory: body.ttlCategory } : {}),
          ...(typeof body.scope === 'string' ? { scope: body.scope } : {}),
          ...(typeof body.currentScope === 'string' ? { currentScope: body.currentScope } : {}),
          reinforce: Boolean(body.reinforce),
          sessionId: rootSid,
          workspaceCwd: wsCwd,
          projectKey: projKey,
        })
        sendJson(res, out && out.ok === false ? 400 : 200, out)
        return
      }
      if (rawOp === 'ext_mem.archive') {
        const out = await archiveExternalMemoryItem(effCfgNow.externalMemory, {
          id: typeof body.id === 'string' ? body.id : '',
          reason: typeof body.reason === 'string' ? body.reason : (typeof body.archivedReason === 'string' ? body.archivedReason : ''),
          ...(typeof body.currentScope === 'string' ? { currentScope: body.currentScope } : {}),
          projectKey: projKey,
        })
        sendJson(res, out && out.ok === false ? 400 : 200, out)
        return
      }
      if (rawOp === 'ext_mem.restore') {
        const out = await restoreExternalMemoryItem(effCfgNow.externalMemory, {
          id: typeof body.id === 'string' ? body.id : '',
          ...(typeof body.currentScope === 'string' ? { currentScope: body.currentScope } : {}),
          projectKey: projKey,
        })
        sendJson(res, out && out.ok === false ? 400 : 200, out)
        return
      }
      if (rawOp === 'ext_mem.rollback') {
        const out = await rollbackExternalMemoryItem(effCfgNow.externalMemory, {
          id: typeof body.id === 'string' ? body.id : '',
          versionIndex: Number(body.versionIndex) || 0,
          ...(typeof body.currentScope === 'string' ? { currentScope: body.currentScope } : {}),
          projectKey: projKey,
        })
        sendJson(res, out && out.ok === false ? 400 : 200, out)
        return
      }
      if (rawOp === 'ext_mem.decay') {
        const out = await decayExternalMemory(effCfgNow.externalMemory, {
          decayFactor: Number.isFinite(Number(body.decayFactor)) ? Number(body.decayFactor) : 0.5,
          projectKey: projKey,
        })
        sendJson(res, 200, out)
        return
      }
      if (rawOp === 'ext_mem.reinforce') {
        const ids = Array.isArray(body.ids) ? body.ids : (typeof body.id === 'string' ? [body.id] : [])
        const out = await reinforceExternalMemoryItems(effCfgNow.externalMemory, { ids, projectKey: projKey })
        sendJson(res, 200, out)
        return
      }
      if (rawOp === 'ext_mem.read_source') {
        const out = await readExternalMemorySource(effCfgNow.externalMemory, {
          idOrRef: typeof body.id === 'string' && body.id ? body.id : (typeof body.sourceRef === 'string' ? body.sourceRef : ''),
          reinforce: body.reinforce !== false,
          projectKey: projKey,
        })
        sendJson(res, out && out.ok === false ? 400 : 200, out)
        return
      }
      if (rawOp === 'ext_mem.rebuild_index') {
        const out = await rebuildExternalMemoryIndex(effCfgNow.externalMemory, { projectKey: projKey })
        sendJson(res, 200, out)
        return
      }
      if (rawOp === 'ext_mem.distill_sop') {
        const customVaultDirSop = (effCfgNow.externalMemory && effCfgNow.externalMemory.memorySlot && effCfgNow.externalMemory.memorySlot.vaultPath) || ''
        const missionObj = (typeof body.missionId === 'string' && body.missionId.trim() && deps && typeof deps.getMission === 'function')
          ? deps.getMission(body.missionId.trim())
          : null
        const boardSid = (missionObj && missionObj.activeSessionId) || rootSid
        let boardSnap = null
        if (boardSid && boardSid !== 'global' && typeof boardForSession === 'function' && typeof boardFileFor === 'function') {
          try { boardSnap = boardForSession(boardFileFor(boardSid)) } catch {}
        }
        let activeDossiers = []
        try {
          const storeData = loadArchiveStore(archOptNow)
          activeDossiers = Array.isArray(storeData && storeData.items) ? storeData.items : []
        } catch {}
        const out = distillMissionSopDraft({
          title: typeof body.title === 'string' ? body.title : '',
          mission: missionObj,
          board: boardSnap,
          dossiers: activeDossiers,
          notes: typeof body.notes === 'string' ? body.notes : '',
          scope: typeof body.scope === 'string' ? body.scope : (projKey ? 'workspace' : 'global'),
          projectKey: projKey,
          customDir: customVaultDirSop,
        })
        const listed = out && out.ok
          ? await listExternalMemoryItems(effCfgNow.externalMemory, { sessionId: rootSid, projectKey: projKey, workspaceCwd: wsCwd })
          : { items: [], stats: null, counts: null }
        sendJson(res, out && out.ok === false ? 400 : 200, {
          ...out,
          ...(listed.items && listed.items.length ? { items: listed.items, stats: listed.stats, counts: listed.counts } : {}),
        })
        return
      }
      if (rawOp === 'ext_mem.adopt_sop') {
        const customVaultDirSop = (effCfgNow.externalMemory && effCfgNow.externalMemory.memorySlot && effCfgNow.externalMemory.memorySlot.vaultPath) || ''
        const out = adoptSopMemoryDraft({
          id: typeof body.id === 'string' ? body.id : '',
          currentScope: typeof body.currentScope === 'string' ? body.currentScope : '',
          projectKey: projKey,
          customDir: customVaultDirSop,
          promoteTo: body.promoteTo === 'shared' ? 'shared' : 'user',
          targetSlot: typeof body.targetSlot === 'string' ? body.targetSlot : '',
        })
        const listed = out && out.ok
          ? await listExternalMemoryItems(effCfgNow.externalMemory, { sessionId: rootSid, projectKey: projKey, workspaceCwd: wsCwd })
          : { items: [], stats: null, counts: null }
        sendJson(res, out && out.ok === false ? 400 : 200, {
          ...out,
          ...(listed.items && listed.items.length ? { items: listed.items, stats: listed.stats, counts: listed.counts } : {}),
        })
        return
      }
      if (rawOp === 'ext_mem.remove') {
        const out = await removeExternalMemoryItem(effCfgNow.externalMemory, {
          id: typeof body.id === 'string' ? body.id : '',
          ...(typeof body.scope === 'string' ? { scope: body.scope } : {}),
          sessionId: rootSid,
          workspaceCwd: wsCwd,
          projectKey: projKey,
        })
        sendJson(res, out && out.ok === false ? 400 : 200, out)
        return
      }
      const customVaultDir = (effCfgNow.externalMemory && effCfgNow.externalMemory.memorySlot && effCfgNow.externalMemory.memorySlot.vaultPath) || ''
      if (rawOp === 'ext_mem.embedding_probe') {
        const savedEmb = (effCfgNow.externalMemory && effCfgNow.externalMemory.embedding) || {}
        const rawEmb = body.embedding && typeof body.embedding === 'object' ? body.embedding : {}
        const embBaseChanged = Boolean(rawEmb.baseUrl && !sameNormalizedUrl(rawEmb.baseUrl, savedEmb.baseUrl))
        const embPrev = embBaseChanged ? { ...savedEmb, apiKey: '', apiKeyEnv: '' } : savedEmb
        const mergedEmb = normalizeExternalMemoryConfig({ embedding: { ...rawEmb, enabled: true } }, { embedding: embPrev }).embedding
        const out = await probeEmbeddingApi(mergedEmb)
        sendJson(res, out && out.ok ? 200 : 400, out)
        return
      }
      if (rawOp === 'ext_mem.diary_list') {
        const out = listDiaryEntries(customVaultDir, Number(body.limit) || 40)
        sendJson(res, 200, out)
        return
      }
      if (rawOp === 'ext_mem.diary_add') {
        const out = addDiaryEntry({
          title: typeof body.title === 'string' ? body.title : '',
          summary: typeof body.summary === 'string' ? body.summary : (typeof body.text === 'string' ? body.text : ''),
          highlights: Array.isArray(body.highlights) ? body.highlights : [],
          moodTag: typeof body.moodTag === 'string' ? body.moodTag : '日常',
          source: 'manual',
          sessionId: rootSid,
        }, customVaultDir)
        sendJson(res, out && out.ok === false ? 400 : 200, out)
        return
      }
      if (rawOp === 'ext_mem.diary_update') {
        const out = updateDiaryEntry(typeof body.id === 'string' ? body.id : '', {
          ...(typeof body.title === 'string' ? { title: body.title } : {}),
          ...(typeof body.summary === 'string' ? { summary: body.summary } : {}),
          ...(Array.isArray(body.highlights) ? { highlights: body.highlights } : {}),
          ...(typeof body.moodTag === 'string' ? { moodTag: body.moodTag } : {}),
        }, customVaultDir)
        sendJson(res, out && out.ok === false ? 400 : 200, out)
        return
      }
      if (rawOp === 'ext_mem.diary_delete') {
        const out = removeDiaryEntry(typeof body.id === 'string' ? body.id : '', customVaultDir)
        sendJson(res, out && out.ok === false ? 400 : 200, out)
        return
      }
      if (rawOp === 'ext_mem.profile_get') {
        sendJson(res, 200, loadUserProfile(customVaultDir))
        return
      }
      if (rawOp === 'ext_mem.profile_save') {
        const out = saveUserProfile(body.profile && typeof body.profile === 'object' ? body.profile : body, customVaultDir)
        sendJson(res, out && out.ok === false ? 400 : 200, out)
        return
      }
      if (rawOp === 'ext_mem.prompts_get') {
        sendJson(res, 200, getMemoryPrompts(customVaultDir))
        return
      }
      if (rawOp === 'ext_mem.prompts_save') {
        const out = saveMemoryPrompt(
          typeof body.key === 'string' ? body.key : '',
          typeof body.content === 'string' ? body.content : '',
          customVaultDir,
        )
        sendJson(res, out && out.ok === false ? 400 : 200, out)
        return
      }
      if (rawOp === 'ext_mem.prompts_reset') {
        const out = resetMemoryPrompt(typeof body.key === 'string' ? body.key : 'all', customVaultDir)
        sendJson(res, out && out.ok === false ? 400 : 200, out)
        return
      }
      if (rawOp === 'ext_mem.distill_now') {
        let turns = Array.isArray(body.turns) ? body.turns : []
        const riverWsNow = getMissionWorkspace(stNow, rootSid)
        if (!turns.length && riverWsNow && Array.isArray(riverWsNow.chat)) {
          const chatList = riverWsNow.chat.slice(-16)
          const paired = []
          let pendingUser = ''
          for (const msg of chatList) {
            if (!msg) continue
            if (msg.kind === 'receipt' || msg.kind === 'system') continue
            const txt = String(msg.text || '')
            if (!txt.trim() || isSystemMaintenanceNoise(txt)) continue
            if (msg.role === 'user') {
              if (pendingUser) paired.push({ userText: pendingUser, chiefReply: '' })
              pendingUser = txt
            } else if (msg.role === 'chief') {
              paired.push({ userText: pendingUser, chiefReply: txt })
              pendingUser = ''
            }
          }
          if (pendingUser) paired.push({ userText: pendingUser, chiefReply: '' })
          turns = paired.slice(-8)
        }
        const chiefDeps = makeChiefDeps(runtime)
        const out = await distillMemoryBatch({
          rawCfg: effCfgNow.externalMemory,
          turns,
          sessionId: rootSid,
          projectKey: projKey,
          customDir: customVaultDir,
          callLlm: chiefDeps && (typeof chiefDeps.getLlm === 'function' || typeof chiefDeps.callLlmOverride === 'function')
            ? (opts => callChiefLlm(chiefDeps, { sessionId: rootSid, ...opts }))
            : null,
          forceHeuristic: Boolean(body.forceHeuristic),
        })
        if (!out.ok) {
          sendJson(res, 400, out)
          return
        }
        const listed = await listExternalMemoryItems(effCfgNow.externalMemory, {
          limit: 500,
          sessionId: rootSid,
          workspaceCwd: wsCwd,
          projectKey: projKey,
        })
        const prof = loadUserProfile(customVaultDir)
        const dr = listDiaryEntries(customVaultDir, 40)
        sendJson(res, 200, {
          ...out,
          profile: prof.profile,
          profilePath: prof.profilePath,
          diary: dr.entries,
          diaryPath: dr.diaryPath,
          items: listed.items || [],
          stats: listed.stats || null,
          counts: listed.counts || null,
        })
        return
      }
      sendJson(res, 400, { ok: false, error: '未知 ext_mem 操作: ' + rawOp })
      return
    }
    if (rawOp === 'theme.diy') {
      const out = await designCustomThemeWithChief(makeChiefDeps(runtime), {
        sessionId,
        prompt: typeof body.prompt === 'string' ? body.prompt : '',
        currentTheme: body.currentTheme && typeof body.currentTheme === 'object' ? body.currentTheme : null,
        images: Array.isArray(body.images) ? body.images : [],
        extractedSwatches: Array.isArray(body.extractedSwatches) ? body.extractedSwatches : [],
      })
      sendJson(res, out && out.ok === false ? 400 : 200, out)
      return
    }
    if (rawOp.startsWith('tts.')) {
      const rootSid = resolveRootSessionId(sessionId) || sessionId || 'global'
      const stNow = loadChiefState()
      const effCfgNow = resolveWorkspaceConfig(stNow, rootSid)
      if (rawOp === 'tts.status') {
        const statusOut = await getChiefTtsStatus(runtime, effCfgNow.tts)
        sendJson(res, 200, statusOut)
        return
      }
      if (rawOp === 'tts.probe') {
        const rawTts = body.config && typeof body.config === 'object' ? body.config : null
        const ttsBase = rawTts && rawTts.baseUrl && !sameNormalizedUrl(rawTts.baseUrl, effCfgNow.tts && effCfgNow.tts.baseUrl)
          ? { ...(effCfgNow.tts || {}), apiKey: '', apiKeyEnv: '' }
          : effCfgNow.tts
        const probeCfg = rawTts
          ? normalizeTtsConfig(rawTts, ttsBase)
          : effCfgNow.tts
        const out = await probeChiefTts(runtime, probeCfg, {
          sampleText: typeof body.text === 'string' ? body.text : '',
        })
        const ttsStatus = await getChiefTtsStatus(runtime, probeCfg)
        sendJson(res, out && out.ok ? 200 : 400, { ...out, ttsStatus })
        return
      }
      if (rawOp === 'tts.synthesize') {
        const rawTts = body.config && typeof body.config === 'object' ? body.config : null
        const ttsBase = rawTts && rawTts.baseUrl && !sameNormalizedUrl(rawTts.baseUrl, effCfgNow.tts && effCfgNow.tts.baseUrl)
          ? { ...(effCfgNow.tts || {}), apiKey: '', apiKeyEnv: '' }
          : effCfgNow.tts
        const draftCfg = rawTts
          ? normalizeTtsConfig(rawTts, ttsBase)
          : effCfgNow.tts
        const mergedCfg = normalizeTtsConfig({
          ...(typeof body.provider === 'string' ? { provider: body.provider } : {}),
          ...(typeof body.voiceId === 'string' ? { voiceId: body.voiceId } : {}),
          ...(typeof body.format === 'string' ? { format: body.format } : {}),
          ...(body.speed !== undefined ? { speed: body.speed } : {}),
        }, draftCfg)
        const reqAc = new AbortController()
        const onResClose = () => {
          if (!res.writableEnded) {
            try { reqAc.abort(new Error('client-disconnected')) } catch {}
          }
        }
        if (res && typeof res.on === 'function') {
          res.on('close', onResClose)
        }
        let out = null
        try {
          out = await synthesizeChiefSpeech(runtime, mergedCfg, {
            text: typeof body.text === 'string' ? body.text : '',
            style: body.style === 'brief' || body.style === 'full' ? body.style : mergedCfg.speechStyle,
            voiceId: typeof body.voiceId === 'string' ? body.voiceId : mergedCfg.voiceId,
            speed: body.speed !== undefined ? body.speed : mergedCfg.speed,
            format: typeof body.format === 'string' ? body.format : mergedCfg.format,
            maxChars: body.maxChars,
            signal: reqAc.signal,
          })
        } finally {
          if (res) {
            try {
              if (typeof res.off === 'function') res.off('close', onResClose)
              else if (typeof res.removeListener === 'function') res.removeListener('close', onResClose)
            } catch {}
          }
        }
        if ((out && out.cancelled) && (res.writableEnded || res.destroyed || reqAc.signal.aborted)) {
          return
        }
        if (!out || !out.ok) {
          const errStatus = out && (out.code === 'EMPTY_TEXT' || out.code === 'MISSING_BASE_URL') ? 400 : 502
          sendJson(res, errStatus, out || { ok: false, error: '语音合成失败' })
          return
        }
        if (out.mode === 'browser') {
          sendJson(res, 200, out)
          return
        }
        const wantsBinary = body.binary === true || String((req.headers && req.headers.accept) || '').includes('audio/')
        if (wantsBinary) {
          res.statusCode = 200
          res.setHeader('content-type', out.mimeType || 'audio/wav')
          res.setHeader('cache-control', 'no-store')
          res.setHeader('x-dsh-chief-tts-provider', out.provider || '')
          res.setHeader('x-dsh-chief-tts-chars', String(out.chars || 0))
          res.setHeader('x-dsh-chief-tts-truncated', out.truncated ? '1' : '0')
          res.end(out.buffer)
          return
        }
        sendJson(res, 200, {
          ok: true,
          mode: 'audio',
          provider: out.provider,
          voiceId: out.voiceId,
          format: out.format,
          mimeType: out.mimeType,
          bytes: out.bytes,
          chars: out.chars,
          truncated: out.truncated,
          textUsed: out.textUsed,
          latencyMs: out.latencyMs,
          audioBase64: out.buffer.toString('base64'),
        })
        return
      }
      if (rawOp === 'tts.transcribe') {
        const sttMode = body.mode === 'wake' ? 'wake' : (body.mode === 'voice_chat' ? 'voice_chat' : 'dictation')
        const explicitLang = typeof body.language === 'string' ? body.language.trim() : ''
        const chiefNameNow = typeof effCfgNow?.chiefName === 'string' ? effCfgNow.chiefName.trim() : ''
        const effectiveLang = explicitLang || ((sttMode === 'wake' && (!chiefNameNow || /[\u4e00-\u9fff]/.test(chiefNameNow))) ? 'zh' : '')
        const sttOut = await transcribeChiefAudioV3(
          runtime,
          { ttsCfg: effCfgNow.tts, sttCfg: effCfgNow.stt, extensionBus: deps && deps.hostState ? deps.hostState.extensionBus : null },
          {
            audioBase64: typeof body.audioBase64 === 'string' ? body.audioBase64 : '',
            mimeType: typeof body.mimeType === 'string' ? body.mimeType : 'audio/wav',
            mode: sttMode,
            prefer: typeof body.prefer === 'string' ? body.prefer : 'auto',
            language: effectiveLang,
          },
        )
        if (!sttOut || !sttOut.ok) {
          if (sttOut && sttOut.code === 'EMPTY_TRANSCRIPT') {
            if (sttMode === 'wake') {
              sendJson(res, 200, {
                ok: true,
                empty: true,
                text: '',
                code: 'EMPTY_TRANSCRIPT',
                provider: sttOut.provider || '',
              })
              return
            }
            sendJson(res, 200, {
              ok: false,
              code: 'EMPTY_TRANSCRIPT',
              error: sttOut.error || '未识别到有效语音内容',
              provider: sttOut.provider || '',
            })
            return
          }
          sendJson(res, sttOut && sttOut.code === 'EMPTY_AUDIO' ? 400 : 502, sttOut || { ok: false, error: '语音转写失败' })
          return
        }
        let savedInbox = null
        if (body.saveToInbox !== false && sttMode !== 'wake') {
          savedInbox = appendVoiceTranscript({
            text: sttOut.text,
            mode: sttMode,
            provider: sttOut.provider || 'dsh-local',
            sessionId: rootSid,
            durationMs: Number(body.durationMs) || 0,
          })
        }
        sendJson(res, 200, {
          ...sttOut,
          voiceTranscriptId: savedInbox && savedInbox.ok ? savedInbox.id : '',
          voiceInboxFile: savedInbox && savedInbox.ok ? savedInbox.fileName : '',
        })
        return
      }
      if (rawOp === 'tts.voice_inbox_record') {
        const rec = appendVoiceTranscript({
          text: typeof body.text === 'string' ? body.text : '',
          mode: body.mode === 'voice_chat' ? 'voice_chat' : 'dictation',
          provider: typeof body.provider === 'string' ? body.provider : 'browser',
          sessionId: rootSid,
          durationMs: Number(body.durationMs) || 0,
          chiefReply: typeof body.chiefReply === 'string' ? body.chiefReply : '',
        })
        sendJson(res, rec && rec.ok ? 200 : 400, rec || { ok: false, error: '保存语音手记失败' })
        return
      }
      if (rawOp === 'tts.voice_inbox_list') {
        const listScope = body.scope === 'all' ? 'all' : 'session'
        const listOut = listVoiceTranscripts({
          limit: Number(body.limit) || 40,
          sessionId: rootSid,
          scope: listScope,
        })
        sendJson(res, 200, listOut)
        return
      }
      if (rawOp === 'tts.voice_inbox_delete') {
        const delOut = deleteVoiceTranscript(typeof body.id === 'string' ? body.id : '')
        sendJson(res, delOut && delOut.ok ? 200 : 400, delOut)
        return
      }
      if (rawOp === 'tts.voice_inbox_dream_now') {
        const digestScope = body.scope === 'all' ? 'all' : 'session'
        const roamOut = await runManagedDreamRoam(makeChiefDeps(runtime), {
          sessionId: digestScope === 'all' ? 'global' : rootSid,
          maxPerVault: 6,
        })
        sendJson(res, roamOut && roamOut.ok ? 200 : 500, roamOut || { ok: false, error: '梦境整理失败' })
        return
      }
      sendJson(res, 400, { ok: false, error: '未知 tts 操作: ' + rawOp })
      return
    }
    if (rawOp.startsWith('pager.')) {
      const rootSid = resolveRootSessionId(sessionId) || sessionId || 'global'
      const stNow = loadChiefState()
      const effCfgNow = resolveWorkspaceConfig(stNow, rootSid)
      if (rawOp === 'pager.status') {
        sendJson(res, 200, getRemotePagerStatus(effCfgNow.remotePager))
        return
      }
      if (rawOp === 'pager.test') {
        const rawPager = body.config && typeof body.config === 'object' ? body.config : null
        const pagerBase = rawPager && rawPager.webhookUrl && !sameNormalizedUrl(rawPager.webhookUrl, effCfgNow.remotePager && effCfgNow.remotePager.webhookUrl)
          ? { ...(effCfgNow.remotePager || {}), secret: '', telegramBotToken: '' }
          : effCfgNow.remotePager
        const mergedCfg = rawPager
          ? normalizePagerConfig(rawPager, pagerBase)
          : effCfgNow.remotePager
        const out = await testRemotePager(mergedCfg, {
          text: typeof body.text === 'string' ? body.text : '',
        })
        const pagerStatus = getRemotePagerStatus(mergedCfg)
        sendJson(res, out && out.ok ? 200 : 400, { ...out, pagerStatus })
        return
      }
      if (rawOp === 'pager.send') {
        const rawPager = body.config && typeof body.config === 'object' ? body.config : null
        const pagerBase = rawPager && rawPager.webhookUrl && !sameNormalizedUrl(rawPager.webhookUrl, effCfgNow.remotePager && effCfgNow.remotePager.webhookUrl)
          ? { ...(effCfgNow.remotePager || {}), secret: '', telegramBotToken: '' }
          : effCfgNow.remotePager
        const mergedCfg = rawPager
          ? normalizePagerConfig(rawPager, pagerBase)
          : effCfgNow.remotePager
        const out = await sendRemotePagerMessage(
          mergedCfg,
          {
            kind: 'manual',
            level: typeof body.level === 'string' ? body.level : 'info',
            title: typeof body.title === 'string' && body.title.trim() ? body.title.trim() : '助手主动战报推送',
            body: typeof body.body === 'string' && body.body.trim() ? body.body.trim() : '请回 DSH 桌面端查看当前任务进展。',
            sessionId: rootSid,
          },
          { bypassCooldown: true },
        )
        const pagerStatus = getRemotePagerStatus(mergedCfg)
        sendJson(res, out && out.ok ? 200 : 400, { ...out, pagerStatus })
        return
      }
      sendJson(res, 400, { ok: false, error: '未知 pager 操作: ' + rawOp })
      return
    }
    markSessionActivated(sessionId)
    const out = mutateChiefFact(makeChiefDeps(runtime), {
      sessionId,
      op: rawOp,
      id: typeof body.id === 'string' ? body.id : '',
      text: typeof body.text === 'string' ? body.text : '',
      category: typeof body.category === 'string' ? body.category : 'discipline',
      pinned: Boolean(body.pinned),
      ...(typeof body.origin === 'string' ? { origin: body.origin } : {}),
      ...(typeof body.slot === 'string' ? { slot: body.slot } : {}),
      ...(body.replaces !== undefined ? { replaces: body.replaces } : {}),
      ...(typeof body.supersededReason === 'string' ? { supersededReason: body.supersededReason } : {}),
      ...(body.versionIndex !== undefined ? { versionIndex: body.versionIndex } : {}),
    })
    if (!out.ok) {
      sendJson(res, 400, out)
      return
    }
    const view = await getChiefView(makeChiefDeps(runtime), sessionId, { autoSummarize: false })
    sendJson(res, 200, { ...out, view })
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}

export async function handleArchives(ctx, req, res) {
  const { runtime, archiveTarget, boardFile, boardFileFor, boardForSession, loadBoard, saveBoard, withBoardLock, sendJson, readBody, resolveArchiveHttpScope, resolveBoundRootSid, markSessionActivated, collectDeskItemsForUi } = ctx
  try {
    const url = new URL(req.url || '/', 'http://127.0.0.1')
    if (req.method === 'GET' || !req.method) {
      const sessionId = url.searchParams.get('session') || ''
      const rootSid = resolveBoundRootSid(sessionId)
      const query = url.searchParams.get('q') || ''
      const folder = url.searchParams.get('folder') || ''
      const paperclip = url.searchParams.get('paperclip') || ''
      const statusFilter = url.searchParams.get('status') || 'all'
      const reqScope = resolveArchiveHttpScope(url.searchParams.get('scope') || url.searchParams.get('vaultScope') || '')
      const workingScope = reqScope === 'global' ? 'global' : 'session'
      const cabinetId = workingScope === 'global' ? '' : (url.searchParams.get('cabinetId') || '')
      const targetOpt = archiveTarget(runtime, rootSid, { cabinetId, vaultScope: workingScope })
      const logicalSid = resolveMissionKey(rootSid)
      const st = loadChiefState()
      const ws = getMissionWorkspace(st, rootSid)
      const flippedIds = (ws && Array.isArray(ws.flippedPrecipitatedIds)) ? ws.flippedPrecipitatedIds.slice() : []
      const out = listArchiveHeaders(logicalSid, {
        query,
        folder,
        paperclip,
        status: statusFilter,
        vaultScope: workingScope,
        includePrecipitated: true,
        flippedIds,
      }, targetOpt)
      sendJson(res, 200, {
        ...out,
        requestedScope: reqScope,
        flippedPrecipitatedIds: flippedIds,
        deskItems: collectDeskItemsForUi(runtime, rootSid, cabinetId),
        counts: out.counts || getThreeTierArchiveCounts(logicalSid, flippedIds, targetOpt),
        archiveMeta: getArchiveMeta(logicalSid, targetOpt),
      })
      return
    }

    const body = await readBody(req)
    const sessionId = typeof body.session === 'string' ? body.session : ''
    const rootSid = resolveBoundRootSid(sessionId)
    markSessionActivated(rootSid || sessionId)
    const op = typeof body.op === 'string' ? body.op : 'save'
    const reqScope = resolveArchiveHttpScope(body.vaultScope || body.scope || '')
    const workingScope = reqScope === 'global' ? 'global' : 'session'
    const cabinetId = workingScope === 'global' ? '' : (typeof body.cabinetId === 'string' ? body.cabinetId : '')
    const targetOpt = archiveTarget(runtime, rootSid, { cabinetId, vaultScope: workingScope })
    const projectKey = resolveProjectKey(targetOpt.cwd)
    const logicalSid = resolveMissionKey(rootSid)

    if (['flipOut', 'sealBack', 'deletePrecipitated', 'updatePrecipitated'].includes(op)) {
      const pid = typeof body.id === 'string' ? body.id : (typeof body.precipitatedId === 'string' ? body.precipitatedId : '')
      const pRes = mutatePrecipitated(projectKey, {
        ...body,
        id: pid,
        precipitatedId: pid,
        op,
        rootSessionId: logicalSid,
      }, targetOpt)
      if (!pRes.ok) {
        sendJson(res, 400, pRes)
        return
      }
      if (rootSid) {
        if (op === 'flipOut' && pid) updateWorkspaceFlippedIds(rootSid, { flippedId: pid })
        else if ((op === 'sealBack' || op === 'deletePrecipitated') && pid) updateWorkspaceFlippedIds(rootSid, { sealId: pid })
      }
      const stAfter = loadChiefState()
      const wsAfter = getMissionWorkspace(stAfter, rootSid)
      const flippedAfter = (wsAfter && Array.isArray(wsAfter.flippedPrecipitatedIds)) ? wsAfter.flippedPrecipitatedIds.slice() : []
      const archives = listArchiveHeaders(logicalSid, { vaultScope: workingScope, includePrecipitated: true, flippedIds: flippedAfter }, targetOpt)
      sendJson(res, 200, {
        ...pRes,
        archives,
        deskItems: collectDeskItemsForUi(runtime, rootSid, cabinetId),
        counts: archives.counts || getThreeTierArchiveCounts(logicalSid, flippedAfter, targetOpt),
        flippedPrecipitatedIds: flippedAfter,
        archiveMeta: getArchiveMeta(logicalSid, targetOpt),
      })
      return
    }

    if (op === 'pullPrecipitated') {
      const pid = typeof body.id === 'string' ? body.id : (typeof body.precipitatedId === 'string' ? body.precipitatedId : '')
      const targetScope = resolveArchiveHttpScope(body.targetScope || body.toScope || 'session') === 'global' ? 'global' : 'session'
      const copyRes = copyPrecipitatedToVault(projectKey, {
        ...body,
        id: pid,
        precipitatedId: pid,
        targetScope,
        rootSessionId: logicalSid,
      }, targetOpt)
      if (!copyRes.ok) {
        sendJson(res, 400, copyRes)
        return
      }
      const stAfter = loadChiefState()
      const wsAfter = getMissionWorkspace(stAfter, rootSid)
      const flippedAfter = (wsAfter && Array.isArray(wsAfter.flippedPrecipitatedIds)) ? wsAfter.flippedPrecipitatedIds.slice() : []
      const archives = listArchiveHeaders(logicalSid, { vaultScope: workingScope, includePrecipitated: true, flippedIds: flippedAfter }, targetOpt)
      sendJson(res, 200, {
        ...copyRes,
        archives,
        deskItems: collectDeskItemsForUi(runtime, rootSid, cabinetId),
        counts: archives.counts || getThreeTierArchiveCounts(logicalSid, flippedAfter, targetOpt),
        flippedPrecipitatedIds: flippedAfter,
        archiveMeta: getArchiveMeta(logicalSid, targetOpt),
      })
      return
    }

    if (op === 'precipitateNotes') {
      // Sweep active board.notes (session / rootSession / matched shared notes) into active working cabinet
      const NOTE_SWEEP_SECRET_RE = /(?:sk-[a-zA-Z0-9_-]{16,}|ghp_[a-zA-Z0-9]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,}|Bearer\s+[A-Za-z0-9._~+/=-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----|-----BEGIN [A-Z ]*PRIVATE KEY-----)/g
      const noteIds = Array.isArray(body.noteIds) && body.noteIds.length > 0
        ? new Set(body.noteIds.map(String))
        : null
      let sweptCount = 0
      const sweptIds = new Set()
      const savedFolders = new Set()
      let lastCabId = ''

      const saveNoteIntoArchive = (note) => {
        const paperclip = (note.pinned || (note.tags || []).includes('anchor')) ? 'gold' : undefined
        const basePayload = {
          op: 'save',
          vaultScope: workingScope,
          sourceNoteId: note.id,
          title: note.title,
          body: note.body,
          tags: note.tags,
          paperclip,
          by: note.by || 'user',
          rootSessionId: (targetOpt && targetOpt.rootSessionId) || logicalSid,
        }
        let saved = mutateArchive(basePayload, targetOpt)
        if (!saved.ok && typeof saved.error === 'string' && /秘钥|凭据|密钥|SECRET|Token/i.test(saved.error)) {
          const redactedTitle = String(note.title || '').replace(NOTE_SWEEP_SECRET_RE, '[REDACTED]')
          const redactedBody = String(note.body || '').replace(NOTE_SWEEP_SECRET_RE, '[REDACTED]')
          saved = mutateArchive({
            ...basePayload,
            title: redactedTitle,
            body: redactedBody,
          }, targetOpt)
        }
        return saved
      }

      const sweepFromFile = (targetFile, { allowUnfiltered = true } = {}) => {
        if (!targetFile || !fs.existsSync(targetFile)) return
        withBoardLock(targetFile, () => {
          const b = loadBoard(targetFile)
          if (!Array.isArray(b.notes) || !b.notes.length) return
          const keep = []
          let fileSwept = 0
          let changed = false
          for (const note of b.notes) {
            if (!note || !note.id) {
              keep.push(note)
              continue
            }
            if (sweptIds.has(note.id)) {
              changed = true
              continue
            }
            if (noteIds) {
              if (!noteIds.has(note.id)) {
                keep.push(note)
                continue
              }
            } else if (!allowUnfiltered && (note.pinned || (Array.isArray(note.tags) && note.tags.includes('anchor')))) {
              keep.push(note)
              continue
            }
            const saved = saveNoteIntoArchive(note)
            if (saved.ok) {
              sweptCount += 1
              fileSwept += 1
              changed = true
              sweptIds.add(note.id)
              if (saved.item && saved.item.folder) savedFolders.add(saved.item.folder)
              const cab = (saved.meta && saved.meta.activeCabinetId) || saved.activeCabinetId || saved.cabinetId || ''
              if (cab) lastCabId = cab
            } else {
              keep.push(note)
            }
          }
          if (changed) {
            b.notes = keep
            if (fileSwept > 0) {
              pushLog(b, `🗄️ 已将 ${fileSwept} 篇便签收纳进「${workingScope === 'global' ? '全局' : '本会话'}档案柜」`, 'operator', sessionId)
            }
            saveBoard(b, targetFile)
          }
        })
      }

      if (sessionId) {
        const candidateFiles = []
        const addFile = (f, allowUnfiltered) => {
          if (!f) return
          const norm = path.resolve(f)
          if (!candidateFiles.some(x => x.norm === norm)) {
            candidateFiles.push({ file: f, norm, allowUnfiltered })
          }
        }
        addFile(boardFileFor(sessionId), true)
        if (rootSid && rootSid !== sessionId) addFile(boardFileFor(rootSid), true)
        for (const cand of candidateFiles) {
          sweepFromFile(cand.file, { allowUnfiltered: cand.allowUnfiltered })
        }
        if ((noteIds && sweptIds.size < noteIds.size) || sweptCount === 0) {
          sweepFromFile(boardFile(), { allowUnfiltered: false })
        }
      } else {
        sweepFromFile(boardFile(), { allowUnfiltered: true })
      }

      if (rootSid && workingScope !== 'global' && lastCabId) {
        const bFile = boardFileFor(rootSid)
        withBoardLock(bFile, () => {
          const b = loadBoard(bFile)
          if (!b.activeCabinetId) {
            b.activeCabinetId = lastCabId
            saveBoard(b, bFile)
          }
        })
      }

      const finalOpt = archiveTarget(runtime, rootSid || sessionId, {
        cabinetId: lastCabId || cabinetId,
        vaultScope: workingScope,
      })
      const stNow = loadChiefState()
      const wsNow = getMissionWorkspace(stNow, rootSid)
      const flippedNow = (wsNow && Array.isArray(wsNow.flippedPrecipitatedIds)) ? wsNow.flippedPrecipitatedIds.slice() : []
      const board = sessionId ? boardForSession(boardFileFor(sessionId)) : boardForSession(boardFile())
      const archives = listArchiveHeaders(logicalSid, { vaultScope: workingScope, includePrecipitated: true, flippedIds: flippedNow }, finalOpt)
      sendJson(res, 200, {
        ok: true,
        sweptCount,
        savedFolders: [...savedFolders],
        board,
        archives,
        deskItems: collectDeskItemsForUi(runtime, rootSid, lastCabId || cabinetId || ''),
        counts: archives.counts || getThreeTierArchiveCounts(logicalSid, flippedNow, finalOpt),
        archiveMeta: getArchiveMeta(logicalSid, finalOpt),
      })
      return
    }

    const out = mutateArchive({
      ...body,
      vaultScope: workingScope,
      op,
      rootSessionId: logicalSid,
    }, targetOpt)
    if (!out.ok) {
      sendJson(res, 400, out)
      return
    }
    const isCrossCopy = op === 'copyToGlobal' || op === 'copyToSession'
    const usedCabId = out.activeCabinetId || out.cabinetId || ''
    if (rootSid && workingScope !== 'global' && !isCrossCopy && usedCabId && op !== 'listCabinets') {
      const bFile = boardFileFor(rootSid)
      withBoardLock(bFile, () => {
        const b = loadBoard(bFile)
        if (op === 'switchCabinet' || op === 'createCabinet' || !b.activeCabinetId) {
          b.activeCabinetId = usedCabId
          saveBoard(b, bFile)
        }
      })
    }
    const stNow = loadChiefState()
    const wsNow = getMissionWorkspace(stNow, rootSid)
    const flippedNow = (wsNow && Array.isArray(wsNow.flippedPrecipitatedIds)) ? wsNow.flippedPrecipitatedIds.slice() : []
    const finalOpt = isCrossCopy
      ? targetOpt
      : archiveTarget(runtime, rootSid || sessionId, { cabinetId: out.activeCabinetId || cabinetId || out.cabinetId, vaultScope: workingScope })
    const archives = listArchiveHeaders(logicalSid, { vaultScope: workingScope, includePrecipitated: true, flippedIds: flippedNow }, finalOpt)
    const board = sessionId ? boardForSession(boardFileFor(sessionId)) : undefined
    sendJson(res, 200, {
      ...out,
      archives,
      deskItems: collectDeskItemsForUi(runtime, rootSid, out.activeCabinetId || cabinetId || out.cabinetId || ''),
      diffSummary: out.diffSummary || archives.diffSummary,
      counts: out.counts || archives.counts || getThreeTierArchiveCounts(logicalSid, flippedNow, finalOpt),
      ...(board ? { board } : {}),
      archiveMeta: getArchiveMeta(logicalSid, finalOpt),
    })
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}

export async function handleArchivesDetail(ctx, req, res) {
  const { runtime, archiveTarget, sendJson, resolveArchiveHttpScope, resolveBoundRootSid } = ctx
  try {
    const url = new URL(req.url || '/', 'http://127.0.0.1')
    const id = url.searchParams.get('id') || ''
    const sessionId = url.searchParams.get('session') || ''
    const reqScope = resolveArchiveHttpScope(url.searchParams.get('scope') || url.searchParams.get('vaultScope') || '')
    const cabinetId = reqScope === 'global' ? '' : (url.searchParams.get('cabinetId') || '')
    const isPrecip = url.searchParams.get('precipitated') === '1' || url.searchParams.get('precipitated') === 'true' || reqScope === 'precipitated'
    const rootSid = resolveBoundRootSid(sessionId)
    const logicalSid = resolveMissionKey(rootSid)
    const targetOpt = archiveTarget(runtime, rootSid, { cabinetId, vaultScope: reqScope === 'global' ? 'global' : 'session' })
    const out = isPrecip
      ? getPrecipitatedDetail(resolveProjectKey(targetOpt.cwd), id, logicalSid, targetOpt)
      : getArchiveDetail(id, logicalSid, targetOpt)
    sendJson(res, out.ok ? 200 : 404, out)
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}

export async function handleArchivesOrganize(ctx, req, res) {
  const { runtime, archiveTarget, makeChiefDeps, sendJson, readBody, resolveArchiveHttpScope, resolveBoundRootSid, markSessionActivated, requirePost } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req)
    const sessionId = typeof body.session === 'string' ? body.session : ''
    const rootSid = resolveBoundRootSid(sessionId)
    markSessionActivated(rootSid || sessionId)
    const vaultScope = resolveArchiveHttpScope(body.vaultScope || body.scope) === 'global' ? 'global' : 'session'
    const cabinetId = vaultScope === 'global' ? '' : (typeof body.cabinetId === 'string' ? body.cabinetId : '')
    const targetOpt = archiveTarget(runtime, rootSid, { cabinetId, vaultScope })
    const filterScope = typeof body.filterScope === 'string' && body.filterScope
      ? body.filterScope
      : (body.scope === 'all' || body.scope === 'unorganized' ? body.scope : 'unorganized')
    const out = await organizeArchivesWithChief(makeChiefDeps(runtime), {
      sessionId: rootSid || 'global',
      vaultScope,
      cabinetId,
      ids: Array.isArray(body.ids) ? body.ids : [],
      folder: typeof body.folder === 'string' ? body.folder : '',
      scope: filterScope,
      filterScope,
      instruction: typeof body.instruction === 'string' ? body.instruction : '',
      ...(typeof body.reasonKind === 'string' && body.reasonKind ? { reasonKind: body.reasonKind } : {}),
    })
    const stNow = loadChiefState()
    const logicalSid = resolveMissionKey(rootSid)
    const wsNow = getMissionWorkspace(stNow, rootSid)
    const flippedNow = (wsNow && Array.isArray(wsNow.flippedPrecipitatedIds)) ? wsNow.flippedPrecipitatedIds.slice() : []
    sendJson(res, out.ok ? 200 : 400, {
      ...out,
      counts: getThreeTierArchiveCounts(logicalSid, flippedNow, targetOpt),
      archiveMeta: getArchiveMeta(logicalSid, targetOpt),
    })
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}

export async function handleArchivesDistillToGlobal(ctx, req, res) {
  const { runtime, archiveTarget, makeChiefDeps, sendJson, readBody, resolveBoundRootSid, markSessionActivated, collectDeskItemsForUi, requirePost } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req)
    const sessionId = typeof body.session === 'string' ? body.session : ''
    const rootSid = resolveBoundRootSid(sessionId)
    if (!rootSid) {
      sendJson(res, 400, { ok: false, error: '当前未绑定具体会话，无法从本会话档案柜提炼' })
      return
    }
    markSessionActivated(rootSid)
    const cabinetId = typeof body.cabinetId === 'string' ? body.cabinetId : ''
    const targetOpt = archiveTarget(runtime, rootSid, { cabinetId, vaultScope: 'session' })
    const out = await distillSessionArchivesToGlobal(makeChiefDeps(runtime), {
      sessionId: rootSid,
      cabinetId,
      ids: Array.isArray(body.ids) ? body.ids : null,
      folder: typeof body.folder === 'string' ? body.folder : '',
      clearSource: Boolean(body.clearSource),
      instruction: typeof body.instruction === 'string' ? body.instruction : '',
    })
    const stNow = loadChiefState()
    const logicalSid = resolveMissionKey(rootSid)
    const wsNow = getMissionWorkspace(stNow, rootSid)
    const flippedNow = (wsNow && Array.isArray(wsNow.flippedPrecipitatedIds)) ? wsNow.flippedPrecipitatedIds.slice() : []
    sendJson(res, out.ok ? 200 : 400, {
      ...out,
      deskItems: collectDeskItemsForUi(runtime, rootSid, cabinetId),
      counts: getThreeTierArchiveCounts(logicalSid, flippedNow, targetOpt),
      archiveMeta: getArchiveMeta(logicalSid, targetOpt),
    })
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}

export async function handleArchivesHarvest(ctx, req, res) {
  const { runtime, archiveTarget, makeChiefDeps, sendJson, readBody, resolveBoundRootSid, markSessionActivated, requirePost } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req)
    const sessionId = typeof body.session === 'string' ? body.session : ''
    const rootSid = resolveBoundRootSid(sessionId)
    markSessionActivated(rootSid || sessionId)
    const cabinetId = typeof body.cabinetId === 'string' ? body.cabinetId : ''
    const vaultScope = 'session'
    const targetOpt = archiveTarget(runtime, rootSid, { cabinetId, vaultScope })
    const out = await harvestTurnDetailsToArchive(makeChiefDeps(runtime), {
      sessionId: rootSid,
      vaultScope,
      cabinetId,
      trigger: 'manual',
      focusHint: typeof body.focusHint === 'string' ? body.focusHint : '',
    })
    const stNow = loadChiefState()
    const logicalSid = resolveMissionKey(rootSid)
    const wsNow = getMissionWorkspace(stNow, rootSid)
    const flippedNow = (wsNow && Array.isArray(wsNow.flippedPrecipitatedIds)) ? wsNow.flippedPrecipitatedIds.slice() : []
    sendJson(res, out.ok ? 200 : 400, {
      ...out,
      counts: getThreeTierArchiveCounts(logicalSid, flippedNow, targetOpt),
      archiveMeta: getArchiveMeta(logicalSid, targetOpt),
    })
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}

export async function handleArchivesPrecipitate(ctx, req, res) {
  const { runtime, archiveTarget, makeChiefDeps, resolveRootSessionId, sendJson, readBody, resolveArchiveHttpScope, markSessionActivated, requirePost } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req)
    const sessionId = typeof body.session === 'string' ? body.session : ''
    const rootSid = resolveRootSessionId(sessionId) || sessionId
    markSessionActivated(rootSid)
    const cabinetId = typeof body.cabinetId === 'string' ? body.cabinetId : ''
    const vaultScope = resolveArchiveHttpScope(body.vaultScope || body.scope) === 'global' ? 'global' : 'session'
    if (vaultScope !== 'global') {
      sendJson(res, 400, { ok: false, error: '实行三级梯度制度：本会话档案请先升级入「🌐 全局档案柜」，再从全局档案柜沉淀为冷档案' })
      return
    }
    const targetOpt = archiveTarget(runtime, rootSid || sessionId, { cabinetId, vaultScope })
    const out = await precipitateExperienceWithChief(makeChiefDeps(runtime), {
      sessionId: rootSid,
      vaultScope,
      op: typeof body.op === 'string' ? body.op : 'cabinet',
      cabinetId,
      folder: typeof body.folder === 'string' ? body.folder : '',
      ids: Array.isArray(body.ids) ? body.ids : [],
      clearSource: Boolean(body.clearSource),
    })
    const stNow = loadChiefState()
    const logicalSid = resolveMissionKey(rootSid)
    const wsNow = getMissionWorkspace(stNow, rootSid)
    const flippedNow = (wsNow && Array.isArray(wsNow.flippedPrecipitatedIds)) ? wsNow.flippedPrecipitatedIds.slice() : []
    sendJson(res, out.ok ? 200 : 400, {
      ...out,
      counts: getThreeTierArchiveCounts(logicalSid, flippedNow, targetOpt),
      archiveMeta: getArchiveMeta(logicalSid, targetOpt),
    })
  } catch (error) {
    sendJson(res, 400, { ok: false, error: String(error && error.message ? error.message : error) })
  }
}
