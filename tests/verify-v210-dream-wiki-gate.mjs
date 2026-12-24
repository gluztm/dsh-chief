#!/usr/bin/env node
/**
 * verify-v210-dream-wiki-gate.mjs
 *
 * Self-contained v2.1.0 regression gate covering Claude-inspired 4-layer memory & Dream Roam 2.0:
 *   - T1: Dossier schema extensions (`dossierKind`, `supersededBy`, `compiledFrom`, `lastAuditedAt`) & legacy compatibility
 *   - T2: Search ranking (`supersededBy` 0.35x demotion + multi-term `wiki` synthesis boost)
 *   - T3: `supersede` & `mergeDossiers` snapshot preservation + lossless `rollbackHistory`
 *   - T4: `WIKI_PER_CABINET_CAP (5)` cap enforcement (block 6th new wiki, allow refreshing existing wiki)
 *   - T5: `runManagedDreamRoam` 2.0 E2E (transcript-backed `auditDossiersAgainstTranscript` + `compileTopicWikiPass` + idempotency)
 *   - T6: Offline heuristic bloat pruning (`pruneBloatedCabinetPass` soft-merge above `activeSoftLimit`)
 *   - T7: External `MEMORY.md` `sup=<id>` parse/format, superseded exclusion, `MAX_MEMORY_INDEX_LINES` (200) index ceiling,
 *         and purpose-driven `DEFAULT_MEMORY_PROMPTS` without overwriting user-customized `PROMPTS.json`
 */

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PKG = path.resolve(__dirname, '..')

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-v210-dream-wiki-'))
const dshHome = path.join(tmpRoot, 'dsh-home')
const chiefDataDir = path.join(tmpRoot, 'chief-data')
const workDir = path.join(tmpRoot, 'workspace')
const sharedBoardFile = path.join(tmpRoot, 'chief', 'board.json')
fs.mkdirSync(dshHome, { recursive: true })
fs.mkdirSync(chiefDataDir, { recursive: true })
fs.mkdirSync(workDir, { recursive: true })
fs.mkdirSync(path.dirname(sharedBoardFile), { recursive: true })

process.env.DSH_HOME = dshHome
process.env.DSH_CHIEF_DATA_DIR = chiefDataDir

function modUrl(rel) {
  return pathToFileURL(path.join(PKG, rel)).href
}

try {
  const coreMod = await import(modUrl('src/server/memory/archive-core.js'))
  const archMod = await import(modUrl('src/server/memory/archives.js'))
  const chiefArchMod = await import(modUrl('src/server/core/chief-archives.js'))
  const extConnMod = await import(modUrl('src/server/memory/external-memory-connectors.js'))
  const extStudioMod = await import(modUrl('src/server/memory/external-memory-studio.js'))
  const extMemMod = await import(modUrl('src/server/memory/external-memory.js'))
  const schemaMod = await import(modUrl('src/server/board/board-schema.js'))
  const constMod = await import(modUrl('src/client/constants.js'))

  const pkgJson = JSON.parse(fs.readFileSync(path.join(PKG, 'package.json'), 'utf8'))
  assert.match(String(pkgJson.version || ''), /^(?:2\.(?:[1-9]|[1-9]\d)|[3-9]\.\d+)\.\d+/, 'Version triad: package.json version must be >= 2.1.0')
  assert.equal(schemaMod.BACKEND_BUILD, pkgJson.version, `Version triad: BACKEND_BUILD must match package.json (${pkgJson.version})`)
  assert.equal(constMod.EXPECTED_BACKEND_BUILD, pkgJson.version, `Version triad: EXPECTED_BACKEND_BUILD must match package.json (${pkgJson.version})`)

  const sid1 = 'sess-v210-t1'
  const opt1 = { customSharedBoardFile: sharedBoardFile, cwd: workDir, rootSessionId: sid1, vaultScope: 'session' }

  // =========================================================================
  // T1: Schema extension & backward compatibility
  // =========================================================================
  const legacyNorm = coreMod.normalizeArchiveItem({
    id: 'arch-legacy-1',
    title: 'Legacy Note Without V210 Fields',
    body: 'Old engineering note body.',
  })
  assert.equal(legacyNorm.dossierKind, 'note')
  assert.equal(legacyNorm.supersededBy, '')
  assert.deepEqual(legacyNorm.compiledFrom, [])
  assert.equal(legacyNorm.lastAuditedAt, 0)

  const saveNoteA = archMod.mutateArchive({
    op: 'save',
    folder: 'contracts',
    paperclip: 'silver',
    title: 'API Gateway Timeout Contract',
    summary: 'Legacy 5s timeout limit on gateway proxy',
    body: 'Gateway timeout was 5s in early prototype.',
    hasHook: true,
    organizedBy: 'chief',
    by: 'chief',
  }, opt1)
  assert.equal(saveNoteA.ok, true)

  const saveNoteB = archMod.mutateArchive({
    op: 'save',
    folder: 'contracts',
    paperclip: 'silver',
    title: 'API Gateway Timeout Contract V2',
    summary: 'Updated 30s timeout limit with retry backoff on gateway proxy',
    body: 'Gateway timeout updated to 30s with exponential retry.',
    hasHook: true,
    organizedBy: 'chief',
    by: 'chief',
  }, opt1)
  assert.equal(saveNoteB.ok, true)

  const saveWiki1 = archMod.mutateArchive({
    op: 'save',
    folder: 'contracts',
    paperclip: 'gold',
    dossierKind: 'wiki',
    compiledFrom: [saveNoteA.item.id, saveNoteB.item.id, saveNoteA.item.id],
    title: 'Gateway Architecture & Retry Overview Wiki',
    summary: 'Cross-module gateway timeout retry contract architecture overview',
    body: 'Comprehensive gateway timeout retry contract and proxy architecture overview.',
    hasHook: true,
    organizedBy: 'chief',
    by: 'chief',
  }, opt1)
  assert.equal(saveWiki1.ok, true)
  assert.equal(saveWiki1.item.dossierKind, 'wiki')
  assert.deepEqual(saveWiki1.item.compiledFrom, [saveNoteA.item.id, saveNoteB.item.id])

  const metaT1 = archMod.getArchiveMeta(sid1, opt1)
  assert.equal(metaT1.wikiCount, 1)
  assert.equal(metaT1.activeNoteCount, 2)
  assert.equal(metaT1.activeSoftLimit, coreMod.ACTIVE_DOSSIER_SOFT_LIMIT)
  console.log('[T1 PASS] Dossier schema extensions & legacy backward compatibility verified')

  // =========================================================================
  // T2 & T3: Superseded demotion, multi-term wiki boost, snapshot & rollback
  // =========================================================================
  const supRes = archMod.mutateArchive({
    op: 'supersede',
    archiveId: saveNoteA.item.id,
    supersededBy: saveNoteB.item.id,
    supersededReason: 'Replaced by 30s retry timeout contract',
    by: 'chief',
  }, opt1)
  assert.equal(supRes.ok, true)
  assert.equal(supRes.item.supersededBy, saveNoteB.item.id)
  assert.equal(supRes.item.history.length >= 1, true, 'T3: supersede must preserve history snapshot')

  const rankSingle = archMod.searchArchives('Gateway Timeout Contract', { rootSessionId: sid1 }, opt1)
  const idxA = rankSingle.hits.findIndex(h => h.id === saveNoteA.item.id)
  const idxB = rankSingle.hits.findIndex(h => h.id === saveNoteB.item.id)
  assert.ok(idxB >= 0 && (idxA < 0 || idxB < idxA), 'T2: non-superseded note must outrank superseded note')

  const rankSynth = archMod.searchArchives('gateway timeout retry contract architecture overview', { rootSessionId: sid1 }, opt1)
  assert.equal(rankSynth.hits[0].id, saveWiki1.item.id, 'T2: multi-term synthesis query should boost active wiki')

  // Test rollbackHistory restores pre-superseded state losslessly
  const rbRes = archMod.mutateArchive({
    op: 'rollbackHistory',
    archiveId: saveNoteA.item.id,
    versionIndex: 0,
    by: 'user',
  }, opt1)
  assert.equal(rbRes.ok, true)
  assert.equal(rbRes.item.supersededBy, '', 'T3: rollbackHistory must cleanly restore pre-supersede state')

  // Re-test mergeDossiers (soft merge)
  const mergeRes = archMod.mutateArchive({
    op: 'mergeDossiers',
    keepId: saveNoteB.item.id,
    mergeId: saveNoteA.item.id,
    reason: 'Merged old 5s gateway note into V2',
    by: 'chief',
    removeMerged: false,
  }, opt1)
  assert.equal(mergeRes.ok, true)
  assert.equal(mergeRes.removed, false)
  assert.equal(mergeRes.mergedItem.supersededBy, saveNoteB.item.id)
  assert.equal(mergeRes.mergedItem.paperclip, 'copper')
  assert.ok(mergeRes.keepItem.body.includes('梦境合并自'))
  console.log('[T2 & T3 PASS] Ranking demotion/boost, supersede/mergeDossiers snapshots, and lossless rollback verified')

  // =========================================================================
  // T4: WIKI_PER_CABINET_CAP (5) enforcement
  // =========================================================================
  const sidCap = 'sess-v210-wikicap'
  const optCap = { customSharedBoardFile: sharedBoardFile, cwd: workDir, rootSessionId: sidCap, vaultScope: 'session' }
  const createdWikis = []
  for (let i = 1; i <= coreMod.WIKI_PER_CABINET_CAP; i += 1) {
    const r = archMod.mutateArchive({
      op: 'save',
      folder: 'plans',
      dossierKind: 'wiki',
      title: `Topic Wiki #${i}`,
      body: `Overview body for wiki ${i}`,
    }, optCap)
    assert.equal(r.ok, true, `Wiki #${i} should succeed`)
    createdWikis.push(r.item)
  }
  const sixthWiki = archMod.mutateArchive({
    op: 'save',
    folder: 'plans',
    dossierKind: 'wiki',
    title: 'Topic Wiki #6 Exceeds Cap',
    body: 'Should be rejected by WIKI_PER_CABINET_CAP',
  }, optCap)
  assert.equal(sixthWiki.ok, false, 'T4: 6th active wiki must be rejected')

  const refreshExistingWiki = archMod.mutateArchive({
    op: 'save',
    archiveId: createdWikis[0].id,
    dossierKind: 'wiki',
    title: 'Topic Wiki #1',
    body: 'Refreshed existing wiki content still allowed at cap.',
  }, optCap)
  assert.equal(refreshExistingWiki.ok, true, 'T4: updating an existing wiki at cap must succeed')
  console.log('[T4 PASS] WIKI_PER_CABINET_CAP (5) cap & refresh exemption verified')

  // =========================================================================
  // T5: runManagedDreamRoam 2.0 E2E (Transcript audit + Wiki synthesis + Idempotency)
  // =========================================================================
  const sidDream = 'sess-v210-dream'
  const optDream = { customSharedBoardFile: sharedBoardFile, cwd: workDir, rootSessionId: sidDream, vaultScope: 'session' }
  const dreamNotes = []
  for (let i = 1; i <= 5; i += 1) {
    const r = archMod.mutateArchive({
      op: 'save',
      folder: 'incidents',
      paperclip: i === 1 ? 'silver' : 'gold',
      title: i === 1 ? 'Old Redis Port 6379 Setup' : `Incident Note #${i} Cache Pipeline`,
      summary: i === 1 ? 'Redis runs on port 6379 in dev' : `Cache pipeline diagnostic rule #${i}`,
      body: i === 1 ? 'Use redis://127.0.0.1:6379 for local cache.' : `Detail for cache pipeline diagnostic #${i}.`,
      points: [
        { title: `Point ${i}.1`, cue: 'Summary cue', detail: `Detail ${i}.1` },
        { title: `Point ${i}.2`, cue: 'Extra cue', detail: `Detail ${i}.2` },
      ],
      hasHook: true,
      organizedBy: 'chief',
      by: 'chief',
    }, optDream)
    assert.equal(r.ok, true)
    dreamNotes.push(r.item)
  }

  let llmAuditCalls = 0
  let llmWikiCalls = 0
  const dreamDeps = {
    sharedBoardFile,
    resolveRootSessionId: s => s,
    getSessionCwd: () => workDir,
    runtime: {
      get: name => name === 'agents'
        ? {
            get: () => ({
              session: {
                deriveMessages: () => [
                  { role: 'user', content: [{ type: 'text', text: 'Local Redis moved from 6379 to 6380 in docker-compose.yml.' }] },
                  { role: 'assistant', content: [{ type: 'text', text: 'Confirmed: updated cache config to port 6380.' }] },
                ],
              },
            }),
          }
        : null,
    },
    callLlmOverride: async ({ system }) => {
      if (system.includes('Dream Audit')) {
        llmAuditCalls += 1
        return {
          ok: true,
          text: JSON.stringify({
            audits: [
              {
                id: dreamNotes[0].id,
                action: 'supersede',
                supersededBy: 'Redis Port 6380 Update',
                reason: 'Transcript confirmed Redis port moved from 6379 to 6380',
              },
            ],
          }),
        }
      }
      if (system.includes('Dream Wiki Synthesis')) {
        llmWikiCalls += 1
        return {
          ok: true,
          text: JSON.stringify({
            title: 'Cache & Redis Incidents Overview Wiki',
            summary: 'Synthesized incident rules and updated Redis 6380 configuration',
            tags: ['Redis', 'Cache'],
            hookKeywords: ['Redis', 'Cache', 'Wiki'],
            hookCue: 'Cache & Redis incident synthesis',
            points: [
              { title: 'Redis Port Migration', cue: 'Moved to 6380', detail: 'Use port 6380 per latest compose.' },
              { title: 'Cache Diagnostics', cue: 'Rules #2-#4', detail: 'Consolidated diagnostic checklist.' },
            ],
            body: '# Cache & Redis Incidents Overview Wiki\n\nSynthesized from active incident dossiers.',
          }),
        }
      }
      return { ok: false, text: '' }
    },
  }

  const dreamRes1 = await chiefArchMod.runManagedDreamRoam(dreamDeps, { sessionId: sidDream, wikiMinCluster: 4 })
  assert.equal(dreamRes1.ok, true)
  assert.ok(llmAuditCalls >= 1, 'T5: audit LLM must be called')
  assert.ok(dreamRes1.supersededCount >= 1, 'T5: old Redis 6379 dossier must be superseded')
  assert.ok(dreamRes1.wikiCompiledCount >= 1, 'T5: topic wiki must be compiled')

  const oldRedisAfter = archMod.getArchiveDetail(dreamNotes[0].id, sidDream, optDream).item
  assert.equal(oldRedisAfter.supersededBy, 'Redis Port 6380 Update')
  assert.equal(oldRedisAfter.paperclip, 'copper')
  assert.ok(oldRedisAfter.history.length >= 1, 'T5: superseded dossier keeps history snapshot')

  const headersAfter = archMod.listArchiveHeaders(sidDream, { vaultScope: 'session' }, optDream)
  const compiledWiki = headersAfter.items.find(it => it.dossierKind === 'wiki')
  assert.ok(compiledWiki, 'T5: compiled wiki header must appear in cabinet')
  assert.ok(compiledWiki.compiledFrom.length >= 3, 'T5: wiki compiledFrom must track source ids')

  // Run Dream Roam 2nd time immediately -> compileTopicWikiPass should be idempotent (0 extra wiki LLM calls)
  const wikiCallsBefore = llmWikiCalls
  const dreamRes2 = await chiefArchMod.runManagedDreamRoam(dreamDeps, { sessionId: sidDream, wikiMinCluster: 4, enableAudit: false })
  assert.equal(dreamRes2.ok, true)
  assert.equal(llmWikiCalls, wikiCallsBefore, 'T5: wiki synthesis must be idempotent when sources unchanged')
  console.log('[T5 PASS] Dream Roam 2.0 transcript audit, Wiki synthesis, and idempotency verified')

  // =========================================================================
  // T6: Offline heuristic bloat pruning (`pruneBloatedCabinetPass`)
  // =========================================================================
  const sidBloat = 'sess-v210-bloat'
  const optBloat = { customSharedBoardFile: sharedBoardFile, cwd: workDir, rootSessionId: sidBloat, vaultScope: 'session' }
  const b1 = archMod.mutateArchive({
    op: 'save',
    folder: 'ops',
    paperclip: 'gold',
    title: 'Nginx Reverse Proxy Cache Rule',
    summary: 'Configure nginx proxy cache timeout and headers',
    body: 'Set proxy_cache_valid 200 10m in nginx.conf.',
    tags: ['nginx', 'proxy', 'cache'],
    points: [{ title: 'P1', cue: 'C1', detail: 'D1' }, { title: 'P2', cue: 'C2', detail: 'D2' }],
    hasHook: true,
    organizedBy: 'chief',
  }, optBloat)
  const b2 = archMod.mutateArchive({
    op: 'save',
    folder: 'ops',
    paperclip: 'silver',
    title: 'Nginx Reverse Proxy Cache Headers Config',
    summary: 'Configure nginx proxy cache timeout headers',
    body: 'Additional header rules for nginx proxy cache.',
    tags: ['nginx', 'proxy', 'cache'],
    points: [{ title: 'P3', cue: 'C3', detail: 'D3' }, { title: 'P4', cue: 'C4', detail: 'D4' }],
    hasHook: true,
    organizedBy: 'chief',
  }, optBloat)
  for (let i = 1; i <= 5; i += 1) {
    archMod.mutateArchive({
      op: 'save',
      folder: 'coords',
      paperclip: 'silver',
      title: `Unique Coordinate Anchor #${i} Alpha${i}`,
      summary: `Distinct module location anchor ${i}`,
      body: `Anchor path /src/mod-${i}/index.js`,
      points: [{ title: `A${i}`, cue: `C${i}`, detail: `D${i}` }, { title: `B${i}`, cue: `E${i}`, detail: `F${i}` }],
      hasHook: true,
      organizedBy: 'chief',
    }, optBloat)
  }

  const pruneRes = await chiefArchMod.runManagedDreamRoam({
    sharedBoardFile,
    resolveRootSessionId: s => s,
    getSessionCwd: () => workDir,
    offlineHeuristicOnly: true,
  }, {
    sessionId: sidBloat,
    activeSoftLimit: 4,
    enableWiki: false,
    enableAudit: false,
    enablePrune: true,
  })
  assert.equal(pruneRes.ok, true)
  assert.ok(pruneRes.prunedCount >= 1, 'T6: offline bloat pruning must soft-merge similar dossiers above soft limit')
  const b2After = archMod.getArchiveDetail(b2.item.id, sidBloat, optBloat).item
  assert.equal(b2After.supersededBy, b1.item.id, 'T6: lower-priority duplicate must be soft-superseded rather than deleted')
  console.log('[T6 PASS] Offline heuristic bloat pruning (soft merge) verified')

  // =========================================================================
  // T7: External MEMORY.md sup=*, 200-line ceiling, & Purpose-driven prompts
  // =========================================================================
  const memDir = path.join(tmpRoot, 'ext-mem-t7')
  fs.mkdirSync(memDir, { recursive: true })
  const oldMem = extConnMod.addBuiltinMemoryItem('Old API endpoint uses port 3000', memDir, { category: 'decision' })
  const newMem = extConnMod.addBuiltinMemoryItem('New API endpoint uses port 4000', memDir, { category: 'decision' })
  assert.equal(oldMem.ok && newMem.ok, true)

  const updSup = extConnMod.updateBuiltinMemoryItem(oldMem.item.id, { supersededBy: newMem.item.id }, memDir)
  assert.equal(updSup.ok, true)
  assert.equal(updSup.item.supersededBy, newMem.item.id)
  const memDisk = fs.readFileSync(path.join(memDir, 'MEMORY.md'), 'utf8')
  assert.ok(memDisk.includes(`sup=${newMem.item.id}`), 'T7: MEMORY.md must persist sup=<id> token')

  const pfExclude = extConnMod.builtinMarkdownPrefetch({ vaultPath: memDir }, { query: 'API endpoint port', topK: 5 })
  assert.equal(pfExclude.items.some(it => it.id === oldMem.item.id), false, 'T7: superseded MEMORY.md item excluded by default')
  assert.equal(pfExclude.items.some(it => it.id === newMem.item.id), true, 'T7: active MEMORY.md item retrieved')

  const pfInclude = extConnMod.builtinMarkdownPrefetch({ vaultPath: memDir }, { query: 'API endpoint port', topK: 5, includeSuperseded: true })
  const oldHit = pfInclude.items.find(it => it.id === oldMem.item.id)
  assert.ok(oldHit && oldHit.preview.startsWith('[已过时 ->'), 'T7: includeSuperseded marks preview with warning')

  // Verify 200-line index ceiling
  assert.equal(extConnMod.MAX_MEMORY_INDEX_LINES, 200)
  const lines220 = ['# MEMORY.md', '']
  for (let i = 1; i <= 220; i += 1) {
    lines220.push(`- [2026-11-01 | id=bulk-${i} | cat=lesson | pin=${i <= 5 ? 1 : 0} | hits=0 | last=2026-11-01] Bulk memory entry number ${i} about module-${i}`)
  }
  const bulkDir = path.join(tmpRoot, 'ext-mem-bulk')
  fs.mkdirSync(bulkDir, { recursive: true })
  fs.writeFileSync(path.join(bulkDir, 'MEMORY.md'), lines220.join('\n') + '\n', 'utf8')
  const bulkRes = extConnMod.builtinMarkdownPrefetch({ vaultPath: bulkDir }, { query: 'Bulk memory entry', topK: 250, includeAllOnMiss: true })
  assert.ok(bulkRes.items.length <= 200, `T7: builtinMarkdownPrefetch must enforce <=200 index ceiling (got ${bulkRes.items.length})`)

  // Verify custom PROMPTS.json is preserved while default is purpose-driven
  const promptDir = path.join(tmpRoot, 'ext-prompts-t7')
  fs.mkdirSync(promptDir, { recursive: true })
  extStudioMod.saveMemoryPrompt('memory_extract', 'CUSTOM_KEEP_USER_PROMPT_999', promptDir)
  const loadedPrompts = extStudioMod.getMemoryPrompts(promptDir).prompts
  const customExtract = loadedPrompts.find(p => p.key === 'memory_extract')
  assert.equal(customExtract.customized, true)
  assert.equal(customExtract.content, 'CUSTOM_KEEP_USER_PROMPT_999', 'T7: user-customized PROMPTS.json must never be overwritten')
  assert.ok(extStudioMod.DEFAULT_MEMORY_PROMPTS.memory_extract.defaultContent.includes('未来'), 'T7: default prompt is purpose-driven')

  // Verify external-memory formatBoundedSlotLines via prefetchForChief
  const pfChief = await extMemMod.prefetchForChief({
    enabled: true,
    memorySlot: { kind: 'builtin-md', vaultPath: memDir, topK: 5, charBudget: 600 },
  }, { query: 'API endpoint port', sessionId: 'sess-ext-t7' })
  assert.ok(pfChief.memorySectionLines.some(l => l.includes('4000')))
  console.log('[T7 PASS] MEMORY.md sup=<id>, 200-line ceiling, and purpose-driven prompt preservation verified')

  // =========================================================================
  // T8: Voice Wake Word 3-tier matching matrix & false-positive guards
  // =========================================================================
  const vrMod = await import(modUrl('src/client/voice-recorder.js'))
  for (const hom of ['鲸宝', '金宝', '京宝', '晶宝', '精宝', '惊爆']) {
    const res = vrMod.matchChiefWakeCall(hom, ['鲸宝'], { allowAnywhere: true })
    assert.equal(res.matched, true, `T8 homophone "${hom}" must match 鲸宝`)
    assert.equal(res.isGreetingOnly, true)
  }
  const dirCmd1 = vrMod.matchChiefWakeCall('鲸宝帮我看看任务', ['鲸宝'], { allowAnywhere: true })
  assert.equal(dirCmd1.matched, true)
  assert.equal(dirCmd1.isGreetingOnly, false)
  assert.equal(dirCmd1.remainder, '帮我看看任务')

  const dirCmd2 = vrMod.matchChiefWakeCall('参谋长现在进度怎么样', ['鲸宝'], { allowAnywhere: true })
  assert.equal(dirCmd2.matched, true)
  assert.equal(dirCmd2.isGreetingOnly, false)
  assert.equal(dirCmd2.remainder, '现在进度怎么样')

  const dirCmd3 = vrMod.matchChiefWakeCall('助手现在进度怎么样', ['鲸宝'], { allowAnywhere: true })
  assert.equal(dirCmd3.matched, true)
  assert.equal(dirCmd3.isGreetingOnly, false)
  assert.equal(dirCmd3.remainder, '现在进度怎么样')

  const dirCmd4 = vrMod.matchChiefWakeCall('小助手现在进度怎么样', ['鲸宝'], { allowAnywhere: true })
  assert.equal(dirCmd4.matched, true)
  assert.equal(dirCmd4.isGreetingOnly, false)
  assert.equal(dirCmd4.remainder, '现在进度怎么样')

  for (const greet of ['鲸宝啊', '鲸宝呢', '鲸，宝，在吗', '哈基，米']) {
    const res = vrMod.matchChiefWakeCall(greet, ['鲸宝', '哈基米'], { allowAnywhere: true })
    assert.equal(res.matched, true, `T8 particle/punct "${greet}" must match`)
    assert.equal(res.isGreetingOnly, true, `T8 "${greet}" must be greeting-only`)
  }
  const clusterHit = vrMod.matchChiefWakeCall('新保，帮我看一下日志', ['星宝'], { allowAnywhere: true })
  assert.equal(clusterHit.matched, true, 'T8 custom CJK name homophone cluster fallback must match')
  assert.equal(clusterHit.remainder, '帮我看一下日志')

  const bpe1 = vrMod.matchChiefWakeCall('京ing宝。', ['鲸宝'], { allowAnywhere: true })
  assert.equal(bpe1.matched, true, 'T8 SenseVoice BPE pinyin leak "京ing宝。" must match 鲸宝')
  assert.equal(bpe1.isGreetingOnly, true)
  const bpe2 = vrMod.matchChiefWakeCall('鲸ing宝帮我看看任务', ['鲸宝'], { allowAnywhere: true })
  assert.equal(bpe2.matched, true)
  assert.equal(bpe2.remainder, '帮我看看任务')
  const bpe3 = vrMod.matchChiefWakeCall('参an谋长，帮我push一下主对话', ['鲸宝'], { allowAnywhere: true })
  assert.equal(bpe3.matched, true)
  assert.equal(bpe3.remainder, '帮我push一下主对话', 'T8 BPE strip must preserve normal English command words like push')

  const py1 = vrMod.matchChiefWakeCall('j宝。', ['鲸宝'], { allowAnywhere: true })
  assert.equal(py1.matched, true, 'T8 SenseVoice pinyin initial "j宝。" must match 鲸宝')
  assert.equal(py1.isGreetingOnly, true)
  const py2 = vrMod.matchChiefWakeCall('jing宝帮我看看进展', ['鲸宝'], { allowAnywhere: true })
  assert.equal(py2.matched, true, 'T8 SenseVoice full pinyin "jing宝..." must match 鲸宝')
  assert.equal(py2.isGreetingOnly, false)
  assert.equal(py2.remainder, '帮我看看进展')
  const py3 = vrMod.matchChiefWakeCall('c谋长现在怎么样', ['鲸宝'], { allowAnywhere: true })
  assert.equal(py3.matched, true, 'T8 SenseVoice pinyin initial "c谋长..." must match 参谋长')
  assert.equal(py3.remainder, '现在怎么样')

  for (const neg of ['帮我改一下参谋长的样式', '我要用支付宝付款', '看看淘宝订单', '今天天气不错', 'json格式化工具', 'jQuery插件', '修改j宝配置', 'aj宝']) {
    assert.equal(vrMod.matchChiefWakeCall(neg, ['鲸宝', '参谋长']).matched, false, `T8 false-positive guard (start) for "${neg}"`)
    assert.equal(vrMod.matchChiefWakeCall(neg, ['鲸宝', '参谋长'], { allowAnywhere: true }).matched, false, `T8 false-positive guard (anywhere) for "${neg}"`)
  }

  // User exact failure case: 极其猫 ↔ 即其猫。/ 机器猫 / 急起毛 / 极奇帽 / 机械猫 + trailing command
  for (const hom of ['即其猫。', '即其猫', '机器猫', '急起毛', '极奇帽', '机械猫']) {
    const r = vrMod.matchChiefWakeCall(hom, ['极其猫'], { allowAnywhere: true })
    assert.equal(r.matched, true, `T8 fuzzy homophone "${hom}" must match 极其猫`)
    assert.equal(r.isGreetingOnly, true, `T8 "${hom}" must be greeting-only`)
  }
  const catCmd = vrMod.matchChiefWakeCall('即其猫，帮我看看任务', ['极其猫'], { allowAnywhere: true })
  assert.equal(catCmd.matched, true)
  assert.equal(catCmd.remainder, '帮我看看任务')

  // Universal Mandarin 模糊音 across arbitrary custom names (平翘舌 / 前后鼻音 / 鼻边音 / f↔h / L2 chars / BPE lead / English)
  const fuzzyPairs = [
    ['租手，查一下日志', ['助手'], '查一下日志'],
    ['森度君', ['深度君'], ''],
    ['身度军', ['深度君'], ''],
    ['生度均', ['深度君'], ''],
    ['山谋张', ['参谋长'], ''],
    ['餐谋掌', ['参谋长'], ''],
    ['新宝', ['星宝'], ''],
    ['心宝', ['星宝'], ''],
    ['兴保', ['星宝'], ''],
    ['敏月', ['明月'], ''],
    ['小兰', ['小南'], ''],
    ['灰灰', ['飞飞'], ''],
    ['阿花', ['阿发'], ''],
    ['菊毛', ['橘猫'], ''],
    ['居帽', ['橘猫'], ''],
    ['晓妙', ['小喵'], ''],
    ['j其猫。', ['极其猫'], ''],
    ['ji奇毛帮我看下状态', ['极其猫'], '帮我看下状态'],
    ['Chiff, check status', ['Chief'], 'check status'],
    ['Jervis', ['Jarvis'], ''],
  ]
  for (const [heard, names, expRem] of fuzzyPairs) {
    const r = vrMod.matchChiefWakeCall(heard, names, { allowAnywhere: true })
    assert.equal(r.matched, true, `T8 universal fuzzy "${heard}" must match ${JSON.stringify(names)}`)
    if (expRem) assert.equal(r.remainder, expRem, `T8 universal fuzzy remainder for "${heard}"`)
  }

  for (const neg of ['今天极其热闹', '机器运行正常', '帮我改一下极其猫的头像', '修改j其猫配置', '买一只橘子', '小老鼠']) {
    assert.equal(vrMod.matchChiefWakeCall(neg, ['极其猫', '橘猫', '小南']).matched, false, `T8 fuzzy neg guard (start) "${neg}"`)
    assert.equal(vrMod.matchChiefWakeCall(neg, ['极其猫', '橘猫', '小南'], { allowAnywhere: true }).matched, false, `T8 fuzzy neg guard (anywhere) "${neg}"`)
  }
  console.log('[T8 PASS] Voice wake-call 3-tier homophone, direct command & false-positive guards verified')

  // =========================================================================
  // T9: DC removal / gain normalization & Adaptive Wake Segmenter waveform test
  // =========================================================================
  const lenNorm = 3200
  const dcSineQuiet = new Float32Array(lenNorm)
  const dcSineMed = new Float32Array(lenNorm)
  for (let i = 0; i < lenNorm; i += 1) {
    const wave = Math.sin((2 * Math.PI * 440 * i) / 16000)
    dcSineQuiet[i] = 0.25 + 0.04 * wave
    dcSineMed[i] = 0.25 + 0.15 * wave
  }
  const cleanedQuiet = vrMod.voiceRecRemoveDcAndNormalize(dcSineQuiet)
  let sumAfter = 0
  for (let i = 0; i < cleanedQuiet.length; i += 1) sumAfter += cleanedQuiet[i]
  assert.ok(Math.abs(sumAfter / cleanedQuiet.length) < 0.005, 'T9 DC offset must be removed')
  const quietPeak = vrMod.voiceRecPeakOf(cleanedQuiet)
  assert.ok(quietPeak >= 0.22 && quietPeak <= 0.26, `T9 very quiet speech must respect 6x maxGain cap (~0.24, got ${quietPeak.toFixed(3)})`)
  const medPeak = vrMod.voiceRecPeakOf(vrMod.voiceRecRemoveDcAndNormalize(dcSineMed))
  assert.ok(medPeak >= 0.68 && medPeak <= 0.76, `T9 medium speech must normalize near 0.72 (got ${medPeak.toFixed(3)})`)

  const seg = vrMod.createAdaptiveWakeSegmenter({
    sampleRate: 16000,
    preRollMs: 600,
    minRmsThreshold: 0.008,
    silenceMs: 550,
    minSpeechMs: 180,
    maxSpeechMs: 6500,
  })
  const frameLen = 2048
  const makeToneFrame = (amp, dc = 0) => {
    const arr = new Float32Array(frameLen)
    for (let i = 0; i < frameLen; i += 1) {
      arr[i] = dc + amp * Math.sin((2 * Math.PI * 300 * i) / 16000)
    }
    return arr
  }
  let clock = 1000
  const quietFrame = makeToneFrame(0.0015, 0.05)
  const spikeFrame = makeToneFrame(0.22, 0.05)
  const speechFrame = makeToneFrame(0.06, 0.1)

  // Single-frame spike must NOT trigger speech_start
  assert.equal(seg.feed(spikeFrame, (clock += 128)).event, 'none')
  assert.equal(seg.feed(quietFrame, (clock += 128)).event, 'none')
  assert.equal(seg.speaking, false, 'T9 single-frame click spike must not trigger speech_start')

  // 10 seconds of silence (78 frames * 128ms)
  for (let i = 0; i < 78; i += 1) {
    const r = seg.feed(quietFrame, (clock += 128))
    assert.equal(r.event, 'none')
  }
  // 0.8s speech (~7 frames)
  let sawStart = false
  for (let i = 0; i < 7; i += 1) {
    const r = seg.feed(speechFrame, (clock += 128))
    if (r.event === 'speech_start') sawStart = true
  }
  assert.equal(sawStart, true, 'T9 multi-frame speech must trigger speech_start')

  // 0.65s trailing silence (~5 frames)
  let capturedSeg = null
  for (let i = 0; i < 6; i += 1) {
    const r = seg.feed(quietFrame, (clock += 128))
    if (r.event === 'segment') {
      capturedSeg = r
      break
    }
  }
  assert.ok(capturedSeg && capturedSeg.samples instanceof Float32Array, 'T9 trailing silence must emit segment')
  const segSec = capturedSeg.samples.length / 16000
  assert.ok(segSec >= 0.7 && segSec < 2.2, `T9 segment must keep 600ms pre-roll and drop 9s+ earlier silence (got ${segSec.toFixed(2)}s)`)
  console.log('[T9 PASS] DC removal, gain normalization & adaptive pre-roll segmenter verified')

  // =========================================================================
  // T10: api-routes.js tts.transcribe mode='wake' EMPTY_TRANSCRIPT -> HTTP 200
  // =========================================================================
  const storeMod = await import(modUrl('src/server/board/board-store.js'))
  const subMod = await import(modUrl('src/server/board/subagent-runtime.js'))
  const actMod = await import(modUrl('src/server/board/board-actions.js'))
  const toolsMod = await import(modUrl('src/server/core/model-tools.js'))
  const routesMod = await import(modUrl('src/server/core/api-routes.js'))
  const hooksMod = await import(modUrl('src/server/core/runtime-hooks.js'))
  const ttsMod = await import(modUrl('src/server/extensions/chief-tts.js'))

  const bus = {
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
  Object.assign(bus, storeMod.createBoardStore(bus))
  Object.assign(bus, subMod.createSubagentRuntime(bus))
  Object.assign(bus, actMod.createBoardActions(bus))
  Object.assign(bus, toolsMod.createModelTools(bus))
  Object.assign(bus, routesMod.createApiRoutes(bus))
  Object.assign(bus, hooksMod.createRuntimeHooks(bus))

  const silentRuntime = {
    get(n) {
      if (n === 'connection') return { requestRejection: () => 0 }
      if (n === 'speechToText') {
        return {
          resolve: spec => spec,
          transcribe: async () => ({ text: '' }),
        }
      }
      if (n === 'agents') return { get: () => null, list: () => [] }
      if (n === 'sessions') return { get: () => null }
      if (n === 'settings') return { get: async () => ({}) }
      if (n === 'credentials') return { describe: async () => ({ configured: false }), readRecord: async () => null }
      return null
    },
  }
  const directStt = await ttsMod.transcribeChiefAudio(silentRuntime, {}, {
    buffer: Buffer.from(vrMod.voiceRecEncodeWave(new Int16Array(800))),
    prefer: 'local',
  })
  assert.equal(directStt.code, 'EMPTY_TRANSCRIPT', 'T10 native transcribeChiefAudio still returns EMPTY_TRANSCRIPT')

  const factRoute = bus.routeTable(silentRuntime).find(r => r.path === '/api/dsh-chief/chief/fact')
  assert.ok(factRoute, 'T10 chief/fact route must exist')
  const wavB64 = vrMod.voiceRecUint8ToBase64(vrMod.voiceRecEncodeWave(new Int16Array(800)))
  const fakeReq = Readable.from([
    Buffer.from(JSON.stringify({
      session: 'sess-v210-wake-http',
      op: 'tts.transcribe',
      mode: 'wake',
      audioBase64: wavB64,
      saveToInbox: true,
    })),
  ])
  fakeReq.method = 'POST'
  fakeReq.url = '/api/dsh-chief/chief/fact'
  fakeReq.headers = { host: '127.0.0.1' }
  let respBody = ''
  const fakeRes = {
    statusCode: 0,
    headers: {},
    setHeader(k, v) { this.headers[String(k).toLowerCase()] = v },
    end(chunk) { respBody = String(chunk || '') },
  }
  await factRoute.handler(fakeReq, fakeRes)
  assert.equal(fakeRes.statusCode, 200, 'T10 wake mode EMPTY_TRANSCRIPT must return HTTP 200 instead of 502')
  const parsedWakeHttp = JSON.parse(respBody)
  assert.equal(parsedWakeHttp.ok, true)
  assert.equal(parsedWakeHttp.empty, true)
  assert.equal(parsedWakeHttp.code, 'EMPTY_TRANSCRIPT')
  const capturedSpecs = []
  const langRuntime = {
    get(n) {
      if (n === 'connection') return { requestRejection: () => 0 }
      if (n === 'speechToText') {
        return {
          snapshot: () => ({ providers: [{ id: 'sensevoice-local', languages: ['auto', 'zh', 'en'], preparation: { phase: 'ready' } }] }),
          resolve: spec => {
            if (spec.language === 'fr') throw new Error('Unsupported language: fr')
            capturedSpecs.push(spec)
            return spec
          },
          transcribe: async () => ({ text: '鲸宝' }),
        }
      }
      if (n === 'agents') return { get: () => null, list: () => [] }
      if (n === 'sessions') return { get: () => null }
      if (n === 'settings') return { get: async () => ({}) }
      if (n === 'credentials') return { describe: async () => ({ configured: false }), readRecord: async () => null }
      return null
    },
  }
  const langDirect = await ttsMod.transcribeChiefAudio(langRuntime, {}, {
    buffer: Buffer.from(vrMod.voiceRecEncodeWave(new Int16Array(800))),
    prefer: 'local',
    language: 'zh',
  })
  assert.equal(langDirect.ok, true)
  assert.equal(capturedSpecs[0]?.language, 'zh', 'T10 explicit zh language hint must pass to speech.resolve')

  const langFallback = await ttsMod.transcribeChiefAudio(langRuntime, {}, {
    buffer: Buffer.from(vrMod.voiceRecEncodeWave(new Int16Array(800))),
    prefer: 'local',
    language: 'fr',
  })
  assert.equal(langFallback.ok, true, 'T10 unsupported language must gracefully fall back to resolve({ audio })')
  assert.equal(capturedSpecs[1]?.language, undefined)

  const wakeRoute = bus.routeTable(langRuntime).find(r => r.path === '/api/dsh-chief/chief/fact')
  const wakeLangReq = Readable.from([
    Buffer.from(JSON.stringify({
      session: 'sess-v210-wake-http',
      op: 'tts.transcribe',
      mode: 'wake',
      audioBase64: wavB64,
      saveToInbox: false,
    })),
  ])
  wakeLangReq.method = 'POST'
  wakeLangReq.url = '/api/dsh-chief/chief/fact'
  wakeLangReq.headers = { host: '127.0.0.1' }
  const wakeLangRes = { statusCode: 0, headers: {}, setHeader() {}, end() {} }
  await wakeRoute.handler(wakeLangReq, wakeLangRes)
  assert.equal(wakeLangRes.statusCode, 200)
  assert.equal(capturedSpecs[2]?.language, 'zh', 'T10 api-routes wake mode must default local STT language hint to zh for CJK chief names')
  console.log('[T10 PASS] api-routes.js tts.transcribe mode=wake EMPTY_TRANSCRIPT -> HTTP 200 & zh hint verified')

  console.log('ALL v2.1.0 DREAM-WIKI & VOICE WAKE GATES PASSED (T1-T10)')
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true })
}
