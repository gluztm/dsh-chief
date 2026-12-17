/**
 * chief-archives.js
 *
 * Archive organization, turn evidence harvesting, experience precipitation, and archive relay for DSH Chief.
 */

import path from 'node:path'
import { emitChiefLifecycleEvent } from './state-schema.js'
import {
  resolveProjectKey,
  loadArchiveStore,
  listArchiveHeaders,
  getArchiveDetail,
  smartParseNoteToDossier,
  mutateArchive,
  applyChiefArchiveCurations,
  getPrecipitatedDetail,
  savePrecipitatedEntry,
} from '../memory/archives.js'
import {
  ACTIVE_DOSSIER_SOFT_LIMIT,
  WIKI_PER_CABINET_CAP,
  tokenizeArchiveBilingual,
  normalizeArchiveTitleKey,
} from '../memory/archive-core.js'
import {
  CHAT_CAP,
  SUMMARY_MAX_TOKENS,
  archiveTargetForRoot,
  nextId,
  clamp,
  cleanMultiline,
  secretLike,
  loadChiefState,
  resolveWorkspaceConfig,
  mutateChiefState,
  ensureWorkspace,
  ensureMissionWorkspace,
  getMissionWorkspace,
  resolveMissionKey,
  stripCheckpointNoise,
  isInternalCheckpointNoise,
  extractJsonObject,
  beginChiefActiveWork,
  endChiefActiveWork,
  getChiefActiveWork,
} from './chief-state.js'
import { callChiefLlm } from './chief-models.js'
import { notifyDreamOrIdleAsync } from '../memory/external-memory.js'
import { defaultChiefMemoryDir, listBuiltinMemoryItems } from '../memory/external-memory-connectors.js'
import { canOriginOverwrite } from '../memory/memory-lifecycle.js'
import {
  CONSOLIDATION_MAX_GROUP_SIZE,
  CONSOLIDATION_MIN_GROUP_SIZE,
  auditBuiltinMemoriesAgainstTranscript,
  consolidateBuiltinMemoriesPass,
  consolidateCabinetDossiersPass,
  findConsolidatableDossierGroups,
  findConsolidatableMemoryGroups,
} from '../memory/dream-consolidation.js'
import { listVoiceTranscripts, digestVoiceInboxForDreamRoam } from '../extensions/voice-inbox.js'
import { deliverCrossMessage } from './chief-network.js'
import { getChiefView } from './chief-view.js'

const ORGANIZE_ARCHIVES_SYSTEM = [
  '你是「DSH 助手」的工程档案馆馆长。你整理档案的根本目的，是让未来接手本项目的协作者（以及下一轮会话里的自己）能在最短时间内看清架构坐标、绕开历史踩坑、避免重复排查。',
  '请把零散笔记按「档案柜文件夹抽屉 → 曲别针卷宗 → 分条记忆点 → 小点记忆」沉淀为高信噪比的持久工程知识，宁缺毋滥，严禁编造原文没有的路径、命令或结论。',
  '',
  '【核心结构约定】',
  '1. 默认标准抽屉 ID（优先归入这 5 个抽屉；仅当用户指令明确要求新建分类时才在 newFolders 中定义新抽屉）：',
  '   - "coords"    : 工程坐标与部署锚点（源码路径、端口、热更口令、验证脚本命令）',
  '   - "incidents" : 排障实录与硬事实（症状→根因→修复、踩坑实录、线上/本地故障）',
  '   - "contracts" : 架构契约与方法论（写入/截断/类型宽容契约、自检断言、设计规范）',
  '   - "ops"       : 运维链路与机器环境（本机环境硬事实、服务器/代理/容器链路、运维手册）',
  '   - "plans"     : 阶段蓝图与归档计划（能力对照表、历史阶段计划存档、交接里程碑）',
  '2. 曲别针等级 (`paperclip`)：',
  '   - "gold"   : 跨会话最核心必查锚点（如工程坐标、核心红线实录）',
  '   - "silver" : 标准已验证工程经验/契约/排障记录',
  '   - "copper" : 阶段性历史存档/旧计划备查',
  '3. 分条分块记忆点 (`points`) 与轻量钩子 (`hookKeywords` / `hookCue`)：',
  '   - 每份卷宗提炼 2～6 个结构清晰的「记忆点」，禁止把整篇堆成 1 大坨！',
  '   - 每个记忆点必须包含：',
  '     * `title` : 记忆点短标题（≤24字，点明这一条讲什么，如「症状表现」「根因与服务注入契约」「部署态验证命令」）',
  '     * `cue`   : 一句话速览钩子（≤48字，未展开时就能扫一眼看懂结论）',
  '     * `detail`: 点击展开的「小点记忆」（**必须无损保留**原文中的具体命令、文件路径、行号、参数名、错误码与核心判据，严禁编造原文没有的事实！）',
  '   - 同时为卷宗外表面提取轻量线索钩子：',
  '     * `hookKeywords`: 2～4 个精准短词/技术关键词（每个≤10字，如 `["热更端口", "MCP配置", "sqlite路径"]`）',
  '     * `hookCue`     : 一句话线索提示（≤32字，供折叠状态下扫一眼判断是否需要拉阅全文）',
  '4. **只输出一个合法 JSON 对象**，格式如下：',
  '{',
  '  "newFolders": [',
  '    { "id": "custom-key", "label": "新抽屉名称", "hint": "简短说明" }',
  '  ],',
  '  "items": [',
  '    {',
  '      "id": "原样回填输入的档案 id",',
  '      "folder": "coords|incidents|contracts|ops|plans 或自定义 id",',
  '      "paperclip": "gold|silver|copper",',
  '      "summary": "一句话卷宗总提要（≤52字）",',
  '      "hookKeywords": ["关键词1", "关键词2", "关键词3"],',
  '      "hookCue": "一句话线索钩子（≤32字）",',
  '      "tags": ["精炼标签1", "精炼标签2"],',
  '      "points": [',
  '        { "title": "记忆点标题", "cue": "速览钩子", "detail": "展开后的详细小点记忆（保留命令与路径）" }',
  '      ]',
  '    }',
  '  ]',
  '}',
].join('\n')

/**
 * Organize & structure engineering archives via DSH Chief LLM (`请助手整理收纳`).
 * Classifies dossiers into filing-cabinet folders, assigns gold/silver/copper paperclips,
 * extracts lightweight hooks (`hookKeywords`/`hookCue`), and breaks walls of text into crisp `points`.
 */
export async function organizeArchivesWithChief(deps, {
  sessionId = '',
  vaultScope = 'session',
  cabinetId = '',
  ids = [],
  folder = '',
  scope = 'unorganized',
  filterScope = '',
  instruction = '',
  reasonKind = 'archive_organize',
  quiet = false,
} = {}) {
  const effectiveFilterScope = filterScope || ((scope === 'all' || scope === 'unorganized') ? scope : 'unorganized')
  const rootId = (deps.resolveRootSessionId && deps.resolveRootSessionId(sessionId)) || String(sessionId || 'global')
  let effScope = vaultScope === 'global' ? 'global' : 'session'
  if (effScope === 'session' && (!rootId || rootId === 'global')) {
    return {
      ok: false,
      error: '当前为空白新对话，尚未建立本会话档案柜；如需整理全局知识请切至「🌐 全局档案柜」',
    }
  }
  const sessionTargetOpt = (rootId && rootId !== 'global')
    ? archiveTargetForRoot(deps, rootId, { cabinetId, vaultScope: 'session' })
    : null
  let targetOpt = archiveTargetForRoot(deps, rootId, { cabinetId, vaultScope: effScope })
  let store = loadArchiveStore(targetOpt)

  const explicitIds = Array.isArray(ids) ? ids.map(x => String(x || '').trim()).filter(Boolean) : []
  let otherHitIds = []
  let otherScope = effScope === 'global' ? 'session' : 'global'
  let candidates = []

  if (explicitIds.length > 0) {
    const idSet = new Set(explicitIds)
    const primaryHits = store.items.filter(it => idSet.has(it.id))
    const primaryHitSet = new Set(primaryHits.map(it => it.id))
    const missingIds = explicitIds.filter(id => !primaryHitSet.has(id))

    if (missingIds.length > 0 && (otherScope === 'global' || (rootId && rootId !== 'global'))) {
      const otherOpt = archiveTargetForRoot(deps, rootId, {
        cabinetId: otherScope === 'global' ? '' : cabinetId,
        vaultScope: otherScope,
      })
      const otherStore = loadArchiveStore(otherOpt)
      const missingSet = new Set(missingIds)
      otherHitIds = otherStore.items.filter(it => missingSet.has(it.id)).map(it => it.id)

      if (primaryHits.length === 0 && otherHitIds.length > 0) {
        effScope = otherScope
        targetOpt = otherOpt
        store = otherStore
        const otherSet = new Set(otherHitIds)
        candidates = store.items.filter(it => otherSet.has(it.id))
        otherHitIds = []
      } else {
        candidates = primaryHits
      }
    } else {
      candidates = primaryHits
    }

    // Stale/deleted watch ids during dream_roam: clean up watch queue gracefully instead of failing
    if (!candidates.length && reasonKind === 'dream_roam') {
      if (sessionTargetOpt) {
        try {
          mutateArchive({ op: 'clearUnpinnedWatch', ids: explicitIds, vaultScope: 'session' }, sessionTargetOpt)
        } catch {}
      }
      const refreshed = listArchiveHeaders(resolveMissionKey(rootId), { includePrecipitated: false }, sessionTargetOpt || targetOpt)
      return {
        ok: true,
        updatedCount: 0,
        remainingCount: 0,
        cleanedStaleWatch: explicitIds.length,
        usedLlm: false,
        reply: '✦ 撤下的档案已完成归位或清理，桌面提醒已重置。',
        archives: refreshed,
        view: quiet ? null : await getChiefView(deps, rootId, { autoSummarize: false }),
      }
    }
  } else {
    if (!store.items.length) {
      return {
        ok: false,
        error: '当前「档案」柜中暂无可整理的工程卷宗，可先新建卷宗或将便签沉淀入柜。',
      }
    }
    if (folder) {
      candidates = store.items.filter(it => it.folder === folder)
    } else if (effectiveFilterScope === 'all') {
      candidates = store.items.slice()
    } else {
      // Prefer unhooked / unorganized / inbox / single-point items first; if all were already organized, take newest batch
      const unorg = store.items.filter(it => !it.hasHook || it.folder === 'inbox' || it.organizedBy !== 'chief' || (it.points || []).length <= 1)
      candidates = unorg.length > 0 ? unorg : store.items.slice(0, 8)
    }
  }

  if (!candidates.length) {
    return { ok: false, error: store.items.length ? '未找到符合筛选范围的工程档案。' : '当前「档案」柜中暂无可整理的工程卷宗，可先新建卷宗或将便签沉淀入柜。' }
  }

  const BATCH_SIZE = 5
  const MAX_ITEMS_PER_RUN = explicitIds.length > 0 ? Math.min(explicitIds.length, 15) : 10
  const selected = candidates.slice(0, MAX_ITEMS_PER_RUN)
  const remainingCount = Math.max(0, candidates.length - selected.length)

  const isDream = reasonKind === 'dream_roam' || Boolean(quiet)
  const orgWorkId = getChiefActiveWork(rootId)
    ? ''
    : beginChiefActiveWork(
      rootId,
      isDream
        ? { tone: 'dream', tab: 'archive', label: '🌙 助手正在梦境漫游 · 轻拢卷宗与织就钩子中...' }
        : { tone: 'archive', tab: 'archive', label: '助手正在整理档案中...' },
    )
  try {
  const folderLines = store.folders.map(f => `- "${f.id}": ${f.label}（${f.hint || ''}）`)
  const allCurations = []
  const allNewFolders = []
  let usedLlm = false

  for (let offset = 0; offset < selected.length; offset += BATCH_SIZE) {
    const batch = selected.slice(offset, offset + BATCH_SIZE)
    const promptParts = [
      '现有档案柜文件夹抽屉：',
      ...folderLines,
      instruction ? `\n用户收纳叮嘱：${clamp(instruction, 240)}` : '',
      `\n待整理收纳的 ${batch.length} 份工程卷宗：`,
    ]
    batch.forEach((item, idx) => {
      promptParts.push(
        `\n--- 卷宗 #${idx + 1} ---`,
        `id: ${item.id}`,
        `标题: ${item.title}`,
        `当前抽屉: ${item.folder} | 当前曲别针: ${item.paperclip} | 原标签: ${(item.tags || []).join(', ') || '无'}`,
        `原始正文:\n${cleanMultiline(item.body || item.summary || item.title, 2600)}`,
      )
    })

    const llmRes = await callChiefLlm(deps, {
      sessionId: rootId,
      reasonKind,
      system: ORGANIZE_ARCHIVES_SYSTEM,
      prompt: promptParts.filter(Boolean).join('\n'),
      maxTokens: SUMMARY_MAX_TOKENS,
    })

    const parsed = llmRes.ok ? extractJsonObject(llmRes.text) : null
    if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
      usedLlm = true
      if (Array.isArray(parsed.newFolders)) {
        for (const nf of parsed.newFolders) allNewFolders.push(nf)
      }
      const byId = new Map(parsed.items.filter(x => x && x.id).map(x => [String(x.id).trim(), x]))
      for (const orig of batch) {
        const cur = byId.get(orig.id)
        if (cur) {
          allCurations.push(cur)
        } else {
          const fb = smartParseNoteToDossier(orig)
          allCurations.push({
            id: orig.id,
            folder: fb.folder,
            paperclip: fb.paperclip,
            summary: fb.summary,
            tags: orig.tags,
            points: fb.points,
            hookKeywords: Array.isArray(orig.tags) && orig.tags.length ? orig.tags.slice(0, 4) : [fb.folder],
            hookCue: clamp(fb.summary || orig.title, 48),
          })
        }
      }
    } else {
      // Deterministic high-precision fallback when LLM is offline or returned non-JSON
      for (const orig of batch) {
        const fb = smartParseNoteToDossier(orig)
        allCurations.push({
          id: orig.id,
          folder: orig.folder === 'inbox' ? fb.folder : (orig.folder || fb.folder),
          paperclip: fb.paperclip,
          summary: fb.summary,
          tags: orig.tags,
          points: fb.points,
          hookKeywords: Array.isArray(orig.tags) && orig.tags.length ? orig.tags.slice(0, 4) : [fb.folder],
          hookCue: clamp(fb.summary || orig.title, 48),
        })
      }
    }
  }

  const applied = applyChiefArchiveCurations(allCurations, allNewFolders, targetOpt)
  let extraUpdatedCount = 0
  if (otherHitIds.length > 0) {
    try {
      const siblingRes = await organizeArchivesWithChief(deps, {
        sessionId,
        vaultScope: otherScope,
        cabinetId: otherScope === 'global' ? '' : cabinetId,
        ids: otherHitIds,
        instruction,
        reasonKind,
        quiet: true,
      })
      if (siblingRes && siblingRes.ok) {
        extraUpdatedCount = Number(siblingRes.updatedCount || 0)
      }
    } catch {}
  }
  const totalUpdatedCount = (applied.updatedCount || 0) + extraUpdatedCount
  if (sessionTargetOpt && (selected.length > 0 || explicitIds.length > 0)) {
    const watchClearIds = Array.from(new Set([...selected.map(x => x.id), ...explicitIds]))
    try {
      mutateArchive({ op: 'clearUnpinnedWatch', ids: watchClearIds, vaultScope: 'session' }, sessionTargetOpt)
    } catch {}
  }
  const refreshedList = listArchiveHeaders(resolveMissionKey(rootId), { includePrecipitated: false }, targetOpt)
  const folderNameMap = new Map(refreshedList.folders.map(f => [f.id, f.label]))

  const folderStats = new Map()
  for (const c of allCurations) {
    const fName = folderNameMap.get(c.folder) || c.folder
    folderStats.set(fName, (folderStats.get(fName) || 0) + 1)
  }
  const statSummary = [...folderStats.entries()].map(([k, n]) => `「${k}」${n} 卷`).join('、')
  const reply = isDream
    ? `- 【🌙 梦境漫游归整完成】已轻拢 **${totalUpdatedCount} 份**零散卷宗入抽屉（${statSummary}）并织就线索钩子。`
    : (`- 【档案收纳完成】已${usedLlm ? '由助手模型深度提炼' : '按结构规则分拣'} **${totalUpdatedCount} 份**工程卷宗（归入 ${statSummary}），每份均已拆解「记忆点 → 小点记忆」并织就线索钩子，原文 100% 无损封存。`
      + (remainingCount > 0 ? `\n- 【分批提示】柜内另有 ${remainingCount} 份卷宗待精修，可再点一次「请助手整理收纳」继续完成剩余部分。` : ''))

  if (!quiet) {
    mutateChiefState((s) => {
      const ws = ensureMissionWorkspace(s, rootId)
      ws.chat.push(
        {
          id: nextId('chat'),
          role: 'user',
          text: instruction ? `整理工程档案：${instruction}` : `请助手整理收纳工程档案（${totalUpdatedCount} 卷）`,
          actions: [],
          at: Date.now(),
        },
        {
          id: nextId('chat'),
          role: 'chief',
          text: reply,
          actions: [`已收纳 ${totalUpdatedCount} 卷档案`],
          at: Date.now(),
        },
      )
      if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
    })
  }

  if (typeof deps.appendBoardLog === 'function' && rootId !== 'global') {
    deps.appendBoardLog(
      rootId,
      isDream
        ? `🌙 助手梦境漫游已梳理 ${totalUpdatedCount} 卷档案（${statSummary}）并织就线索钩子`
        : `🗄️ 助手完成工程档案收纳：共精修 ${totalUpdatedCount} 卷（${statSummary}）`,
      'chief',
    )
  }

  return {
    ok: true,
    updatedCount: totalUpdatedCount,
    remainingCount,
    usedLlm,
    reply,
    archives: refreshedList,
    view: quiet ? null : await getChiefView(deps, rootId, { autoSummarize: false }),
  }
  } finally {
    if (orgWorkId) endChiefActiveWork(rootId, orgWorkId)
  }
}

const HARVEST_ARCHIVE_SYSTEM = [
  '你是「DSH 助手」的高精度上下文抢救员。当前即将执行上下文压缩或用户主动抢救本轮现场细节，请从原始对话与看板轨迹中无损抢救工程硬细节并归档！',
  '要求：',
  '1. 重点抓取：**具体文件路径、行号、真实命令/脚本参数、刚确认的报错根因与结论、尚未完成的断点、未解决的阻塞细节**，严禁泛泛而谈或丢弃关键参数。',
  '2. 绝对不要编造原文未出现的文件名或命令。',
  '3. 只输出一个合法 JSON 对象：',
  '{',
  '  "folder": "coords|incidents|contracts|ops|plans",',
  '  "paperclip": "gold|silver|copper",',
  '  "title": "精炼明确归档标题（≤38字）",',
  '  "summary": "一句话总结核心工程事实（≤56字）",',
  '  "tags": ["标签1", "标签2"],',
  '  "points": [',
  '    { "title": "记忆点短标题", "cue": "速览钩子", "detail": "含原文件路径/命令/结论的高保真明细" }',
  '  ]',
  '}',
].join('\n')

function collectRawSessionEvidence(deps, { sessionId = '', rootId = '', agent = null }) {
  const board = deps && deps.boardForSession && deps.boardFileFor
    ? deps.boardForSession(deps.boardFileFor(rootId))
    : null
  const lines = []
  if (board && board.objective) lines.push(`【当前总目标】${board.objective}`)
  if (board && board.cursor && (board.cursor.step || board.cursor.next || board.cursor.blocked)) {
    lines.push(`【断点游标】当前=${board.cursor.step || '无'} | 下一步=${board.cursor.next || '无'} | 阻塞=${board.cursor.blocked || '无'}`)
  }
  const tasks = Array.isArray(board && board.tasks) ? board.tasks : []
  const openTasks = tasks.filter(t => t.status !== 'done').slice(0, 6)
  if (openTasks.length > 0) {
    lines.push('【进行中/未完任务】')
    for (const t of openTasks) {
      lines.push(`- [${t.status}] #${t.id} ${t.title}${t.note ? `（${clamp(t.note, 100)}）` : ''}`)
    }
  }

  let targetAgent = agent
  if (!targetAgent && deps && deps.runtime) {
    try {
      const agentsSvc = deps.runtime.get('agents')
      if (agentsSvc && typeof agentsSvc.get === 'function') {
        targetAgent = agentsSvc.get(sessionId) || agentsSvc.get(rootId)
      }
    } catch {}
  }

  const pathsFound = new Set()
  const cmdsFound = new Set()
  const rawTurns = []
  try {
    if (targetAgent && targetAgent.session && typeof targetAgent.session.deriveMessages === 'function') {
      const msgs = targetAgent.session.deriveMessages() || []
      for (const m of msgs.slice(-14)) {
        if (!m || !m.role) continue
        if (m.source && m.source.kind && m.source.kind !== 'user' && m.role === 'user') continue
        const blocks = Array.isArray(m.content)
          ? m.content
          : (typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : [])
        for (const b of blocks) {
          if (!b || typeof b !== 'object') continue
          if (b.type === 'text' && typeof b.text === 'string') {
            const clean = stripCheckpointNoise(b.text)
            if (!clean || isInternalCheckpointNoise(clean) || secretLike(clean)) continue
            rawTurns.push(`${m.role === 'user' ? 'User' : 'Assistant'}: ${clamp(clean, 500)}`)
            const pathMatches = clean.match(/(?:[A-Za-z]:)?(?:[\\/][^\s'"`<>|]{2,70})+/g) || []
            for (const p of pathMatches.slice(0, 8)) pathsFound.add(p)
          } else if ((b.type === 'tool_use' || b.type === 'tool-call' || b.type === 'toolCall') && (b.name || b.toolName)) {
            const name = String(b.name || b.toolName)
            const rawArgs = b.input || b.arguments || b.args
            let obj = null
            try { obj = typeof rawArgs === 'string' ? JSON.parse(rawArgs) : rawArgs } catch {}
            const cmd = obj && (obj.command || obj.cmd || obj.CommandLine)
            const fpath = obj && (obj.path || obj.file_path || obj.Path)
            if (fpath && !secretLike(String(fpath))) pathsFound.add(String(fpath))
            if (cmd && !secretLike(String(cmd))) cmdsFound.add(clamp(String(cmd), 140))
            rawTurns.push(`Tool[${name}]: ${clamp(JSON.stringify(obj || {}), 220)}`)
          }
        }
      }
    }
  } catch {}

  if (pathsFound.size > 0) lines.push('', '【涉及路径与符号】\n' + [...pathsFound].slice(0, 12).map(p => `- ${p}`).join('\n'))
  if (cmdsFound.size > 0) lines.push('', '【近期执行命令】\n' + [...cmdsFound].slice(0, 8).map(c => `- \`${c}\``).join('\n'))
  if (rawTurns.length > 0) lines.push('', '【近期对话与工具流水】\n' + rawTurns.slice(-10).join('\n'))
  return {
    board,
    text: lines.join('\n').trim(),
    hasTranscript: rawTurns.length > 0,
    pathCount: pathsFound.size,
    cmdCount: cmdsFound.size,
  }
}

/** High-precision harvest of recent session details into active working archive cabinet (`pre-compaction` or `manual`). */
export async function harvestTurnDetailsToArchive(deps, {
  sessionId = '',
  agent = null,
  trigger = 'manual',
  focusHint = '',
  cabinetId = '',
  vaultScope = 'session',
} = {}) {
  const rootId = (deps && deps.resolveRootSessionId && deps.resolveRootSessionId(sessionId, agent)) || String(sessionId || 'global')
  const effScope = vaultScope === 'global' ? 'global' : 'session'
  if (effScope === 'session' && (!rootId || rootId === 'global')) {
    return { ok: false, error: '当前为空白新对话（未绑定会话 ID），请先发送一条消息或切至「🌐 全局档案柜」再抢救归档' }
  }
  const targetOpt = archiveTargetForRoot(deps, rootId, { cabinetId, vaultScope: effScope })
  const harvWorkId = getChiefActiveWork(rootId)
    ? ''
    : beginChiefActiveWork(rootId, {
        tone: 'archive',
        tab: 'archive',
        label: trigger === 'pre-compaction' ? '助手正在压缩前抢救归档中...' : '助手正在抢救归档中...',
      })
  try {
  const evidence = collectRawSessionEvidence(deps, { sessionId: sessionId || rootId, rootId, agent })
  const bodySource = [
    focusHint ? `【抢救焦点提示】${cleanMultiline(focusHint, 240)}` : '',
    evidence.text || `【抢救快照】时间 ${new Date().toLocaleString('zh-CN')} | 触发原因：${trigger}`,
  ].filter(Boolean).join('\n\n')

  let parsed = null
  let usedLlm = false
  try {
    const isPreCompact = trigger === 'pre-compaction'
    const llmRes = await callChiefLlm(deps, {
      sessionId: rootId,
      reasonKind: 'archive_harvest',
      system: HARVEST_ARCHIVE_SYSTEM,
      prompt: `触发模式：${isPreCompact ? '上下文压缩前自动高保真抢救' : '用户手动抢救当前工作细节入柜'}\n\n${cleanMultiline(bodySource, 5200)}`,
      maxTokens: SUMMARY_MAX_TOKENS,
      ...(isPreCompact ? { effortOverride: 'low', timeoutMs: 25_000 } : {}),
    })
    if (llmRes && llmRes.ok && llmRes.text) {
      parsed = extractJsonObject(llmRes.text)
      if (parsed && (parsed.title || (Array.isArray(parsed.points) && parsed.points.length > 0))) {
        usedLlm = true
      }
    }
  } catch {}

  const fallback = smartParseNoteToDossier({
    title: `${trigger === 'pre-compaction' ? '【压缩前抢救】' : '【细节抢救】'}${clamp(focusHint || (evidence.board && evidence.board.objective) || '本轮工作现场细节', 28)}`,
    body: bodySource,
  })
  const d = new Date()
  const timeStamp = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  const title = clamp((parsed && parsed.title) || `${fallback.title || '工作细节抢救'} (${timeStamp})`, 70)
  const folder = String((parsed && parsed.folder) || fallback.folder || 'incidents').trim()
  const paperclip = ['gold', 'silver', 'copper'].includes(parsed && parsed.paperclip)
    ? parsed.paperclip
    : (trigger === 'pre-compaction' ? 'gold' : fallback.paperclip)
  const summary = clamp((parsed && parsed.summary) || fallback.summary || clamp(bodySource, 110), 180)
  const tags = Array.isArray(parsed && parsed.tags) && parsed.tags.length > 0
    ? parsed.tags.slice(0, 6)
    : [trigger === 'pre-compaction' ? '压缩抢救' : '细节抢救', ...(evidence.cmdCount > 0 ? ['命令流水'] : [])]
  const points = Array.isArray(parsed && parsed.points) && parsed.points.length > 0
    ? parsed.points
    : fallback.points

  const saveRes = mutateArchive({
    op: 'save',
    session: rootId,
    folder,
    paperclip,
    title,
    summary,
    tags,
    points,
    body: bodySource,
    organizedBy: 'chief',
  }, targetOpt)

  if (!saveRes || !saveRes.ok || !saveRes.item || !saveRes.item.id) {
    return { ok: false, error: (saveRes && saveRes.error) || '工作档案写入失败，未执行后续操作' }
  }

  // Strictly verify persistence on disk before returning ok!
  const logicalSid = resolveMissionKey(rootId)
  const verify = getArchiveDetail(saveRes.item.id, logicalSid, targetOpt)
  if (!verify || !verify.ok || !verify.item || verify.item.id !== saveRes.item.id) {
    return { ok: false, error: '档案硬盘落盘复核失败' }
  }

  if (deps && typeof deps.appendBoardLog === 'function' && rootId !== 'global') {
    deps.appendBoardLog(rootId, `📥 已将本轮工程细节抢救入柜：《${title}》（trigger=${trigger}）`, 'chief')
  }

  return {
    ok: true,
    trigger,
    usedLlm,
    savedId: saveRes.item.id,
    item: verify.item,
    cabinetId: targetOpt.cabinetId || verify.cabinetId || '',
    archives: listArchiveHeaders(logicalSid, { includePrecipitated: trigger === 'manual' }, targetOpt),
  }
  } finally {
    if (harvWorkId) endChiefActiveWork(rootId, harvWorkId)
  }
}

const PRECIPITATE_EXPERIENCE_SYSTEM = [
  '你是「DSH 助手」的知识沉淀总编。请把当前工作档案柜（或指定抽屉）的多份工作卷宗脱水提炼为 1~3 条**跨会话长期可复用**的高密度经验胶囊，准备封存入 0-Token 冷库！',
  '原则：',
  '1. **去水保干**：彻底剔除单轮聊天客套话、过时中间试错步骤与一次性状态；只保留长期有价值的【工程架构契约 / 踩坑根因与解法 / 核心文件路径与校验命令】。',
  '2. 保留真实文件名、函数名、配置键、关键命令，绝不编造不存在的细节。',
  '3. 只输出一个合法 JSON 对象：',
  '{',
  '  "entries": [',
  '    {',
  '      "title": "沉淀经验短标题（≤36字）",',
  '      "category": "coords|incidents|contracts|ops",',
  '      "summary": "一句话价值摘要（≤60字）",',
  '      "tags": ["标签1", "标签2"],',
  '      "points": [',
  '        { "title": "要点标题", "cue": "一句话钩子", "detail": "完整可复用步骤/路径/契约" }',
  '      ],',
  '      "body": "完整精炼正文"',
  '    }',
  '  ]',
  '}',
].join('\n')

/** Purify working archive items into reusable long-term entries saved to `precipitated/vault-global.json`. */
export async function precipitateExperienceWithChief(deps, {
  sessionId = '',
  vaultScope = 'global',
  op = 'cabinet',
  cabinetId = '',
  folder = '',
  ids = [],
  clearSource = false,
} = {}) {
  if (vaultScope !== 'global') {
    return {
      ok: false,
      error: '实行三层档案梯度制度：本会话档案不可直接沉淀入冷库！请先点击「🌐 升级入全局」进入全局档案柜，再从全局档案柜沉淀可复用冷经验。',
    }
  }
  const rootId = (deps && deps.resolveRootSessionId && deps.resolveRootSessionId(sessionId)) || String(sessionId || 'global')
  const effScope = 'global'
  const targetOpt = archiveTargetForRoot(deps, rootId, { cabinetId, vaultScope: effScope })
  const store = loadArchiveStore(targetOpt)
  const projectKey = resolveProjectKey(targetOpt.cwd)

  const idSet = Array.isArray(ids) && ids.length > 0
    ? new Set(ids.map(x => String(x || '').trim()).filter(Boolean))
    : null
  const selectedItems = idSet
    ? store.items.filter(it => idSet.has(String(it.id)))
    : ((op === 'drawer' && folder) ? store.items.filter(it => it.folder === folder) : store.items.slice())

  if (!selectedItems.length) {
    return { ok: false, error: '当前选定范围暂无工作档案可沉淀' }
  }

  const precWorkId = getChiefActiveWork(rootId)
    ? ''
    : beginChiefActiveWork(rootId, { tone: 'archive', tab: 'archive', label: '助手正在沉淀经验入库中...' })
  try {
  const promptBody = selectedItems.slice(0, 12).map((it, idx) => [
    `--- 工作档案 #${idx + 1}: 《${it.title}》 (drawer=${it.folder}, clip=${it.paperclip}) ---`,
    `提要: ${it.summary || '无'}`,
    Array.isArray(it.points) && it.points.length > 0
      ? '记忆点:\n' + it.points.map(p => `- ${p.title}: ${p.detail || p.cue}`).join('\n')
      : `正文:\n${cleanMultiline(it.body, 1500)}`,
  ].join('\n')).join('\n\n')

  let entriesRaw = null
  let usedLlm = false
  try {
    const llmRes = await callChiefLlm(deps, {
      sessionId: rootId,
      reasonKind: 'precipitate',
      system: PRECIPITATE_EXPERIENCE_SYSTEM,
      prompt: `待沉淀工程档案范围：${op === 'drawer' && folder ? `抽屉 ${folder}` : '整柜'}（共 ${selectedItems.length} 卷）\n\n${cleanMultiline(promptBody, 6400)}`,
      maxTokens: SUMMARY_MAX_TOKENS,
    })
    if (llmRes && llmRes.ok && llmRes.text) {
      const parsed = extractJsonObject(llmRes.text)
      if (parsed && Array.isArray(parsed.entries) && parsed.entries.length > 0) {
        entriesRaw = parsed.entries.slice(0, 4)
        usedLlm = true
      }
    }
  } catch {}

  if (!entriesRaw) {
    // Deterministic distillation fallback preserving high-signal points & paths
    const leadTitle = op === 'drawer' && folder
      ? `【${folder} 沉淀】${selectedItems[0].title}`
      : `【工程沉淀】${selectedItems[0].title}${selectedItems.length > 1 ? ` 等 ${selectedItems.length} 卷精华` : ''}`
    const mergedPoints = []
    const mergedTags = new Set(['已沉淀'])
    const bodyBlocks = []
    for (const it of selectedItems.slice(0, 8)) {
      for (const tg of (it.tags || [])) mergedTags.add(tg)
      bodyBlocks.push(`### ${it.title}\n${cleanMultiline(it.summary || it.body, 500)}`)
      if (Array.isArray(it.points) && it.points.length > 0) {
        for (const pt of it.points.slice(0, 3)) {
          mergedPoints.push(pt)
        }
      } else {
        mergedPoints.push({
          title: clamp(it.title, 32),
          cue: clamp(it.summary || it.body, 56),
          detail: cleanMultiline(it.body || it.summary, 420),
        })
      }
    }
    entriesRaw = [{
      title: clamp(leadTitle, 64),
      category: folder || selectedItems[0].folder || 'contracts',
      summary: clamp(selectedItems.map(x => x.summary || x.title).filter(Boolean).slice(0, 2).join('；'), 140),
      tags: [...mergedTags].slice(0, 6),
      points: mergedPoints.slice(0, 10),
      body: bodyBlocks.join('\n\n'),
    }]
  }

  const savedEntries = []
  for (const raw of entriesRaw) {
    const res = savePrecipitatedEntry(projectKey, {
      ...raw,
      sourceCabinet: store.cabinetName || store.cabinetId,
      sourceCount: selectedItems.length,
    }, targetOpt)
    if (res && res.ok && res.entry) savedEntries.push(res.entry)
  }

  if (!savedEntries.length) {
    return { ok: false, error: '沉淀写入冷库失败，已保留原有工作档案' }
  }

  let clearedSource = false
  if (clearSource) {
    if (!idSet && op === 'drawer' && folder) {
      mutateArchive({ op: 'clearFolder', folder }, targetOpt)
      clearedSource = true
    } else {
      mutateArchive({ op: 'clearByIds', ids: selectedItems.map(x => x.id) }, targetOpt)
      clearedSource = true
    }
  }

  if (deps && typeof deps.appendBoardLog === 'function' && rootId !== 'global') {
    deps.appendBoardLog(rootId, `⏬ 已从${selectedItems.length} 卷工作档案提炼 ${savedEntries.length} 条可复用经验封存入 0-Token 冷库`, 'chief')
  }

  return {
    ok: true,
    projectKey,
    usedLlm,
    createdCount: savedEntries.length,
    entries: savedEntries,
    clearedSource,
    archives: listArchiveHeaders(resolveMissionKey(rootId), { includePrecipitated: true }, targetOpt),
  }
  } finally {
    if (precWorkId) endChiefActiveWork(rootId, precWorkId)
  }
}

const DISTILL_TO_GLOBAL_SYSTEM = [
  '你是「DSH 助手」的知识萃取总编。请审查当前「本会话工作档案柜」中的临时工作卷宗：',
  '1. **摘除一次性噪音**：剔除只属于本次调试流水账、临时状态快照或纯闲聊过渡的信息；',
  '2. **萃取可复用精华**：只摘出并总结未来跨会话仍长期有用的【工程坐标、入口路径、架构契约、核心命令、接口定义、通用踩坑与红线经验】；',
  '3. **浓缩成全局卷宗**：同类主题合并为 1~4 卷高信息密度、结构清晰的全局档案，保留真实文件名/函数名/命令参数，严禁编造；',
  '4. **只输出一个合法 JSON 对象**：',
  '{',
  '  "entries": [',
  '    {',
  '      "title": "全局档案短标题（≤36字）",',
  '      "folder": "coords|incidents|contracts|ops",',
  '      "paperclip": "gold|silver",',
  '      "summary": "一句话可复用价值摘要（≤60字）",',
  '      "tags": ["标签1", "标签2"],',
  '      "points": [',
  '        { "title": "要点标题", "cue": "一句话钩子", "detail": "完整可复用步骤/路径/契约" }',
  '      ],',
  '      "body": "完整精炼正文"',
  '    }',
  '  ]',
  '}',
].join('\n')

/** Extract, summarize, and distill reusable items from the current Session Cabinet into the Global Vault (`vaultScope: 'global'`). */
export async function distillSessionArchivesToGlobal(deps, {
  sessionId = '',
  cabinetId = '',
  ids = null,
  folder = '',
  clearSource = false,
  instruction = '',
} = {}) {
  const rootId = (deps && deps.resolveRootSessionId && deps.resolveRootSessionId(sessionId)) || String(sessionId || '').trim()
  if (!rootId || rootId === 'global') {
    return { ok: false, error: '当前未绑定具体对话会话，无法从本局档案柜提炼入全局库' }
  }

  const sessionOpt = archiveTargetForRoot(deps, rootId, { cabinetId, vaultScope: 'session' })
  const globalOpt = archiveTargetForRoot(deps, rootId, { vaultScope: 'global' })
  const store = loadArchiveStore(sessionOpt)

  const idSet = Array.isArray(ids) && ids.length > 0
    ? new Set(ids.map(x => String(x || '').trim()).filter(Boolean))
    : null
  const folderClean = typeof folder === 'string' ? folder.trim() : ''
  let selected = idSet
    ? store.items.filter(it => idSet.has(String(it.id)))
    : (folderClean ? store.items.filter(it => it.folder === folderClean) : store.items.slice())

  if (!selected.length) {
    return { ok: false, error: '当前本会话档案柜暂无可供提炼的档案条目' }
  }

  const distWorkId = getChiefActiveWork(rootId)
    ? ''
    : beginChiefActiveWork(rootId, { tone: 'archive', tab: 'archive', label: '助手正在提炼全局档案中...' })
  try {
  // Prioritize reusable engineering anchors/clips first
  const clipRank = { gold: 0, silver: 1, copper: 2 }
  selected = [...selected].sort((a, b) => (clipRank[a.paperclip] ?? 1) - (clipRank[b.paperclip] ?? 1))

  const promptBody = selected.slice(0, 14).map((it, idx) => [
    `--- 本局档案 #${idx + 1}: 《${it.title}》 (folder=${it.folder}, clip=${it.paperclip}) ---`,
    `提要: ${it.summary || '无'}`,
    Array.isArray(it.points) && it.points.length > 0
      ? '记忆点:\n' + it.points.map(p => `- ${p.title}: ${p.detail || p.cue}`).join('\n')
      : `正文:\n${cleanMultiline(it.body, 1400)}`,
  ].join('\n')).join('\n\n')

  let entriesRaw = null
  let usedLlm = false
  try {
    const llmRes = await callChiefLlm(deps, {
      sessionId: rootId,
      reasonKind: 'distill',
      system: DISTILL_TO_GLOBAL_SYSTEM,
      prompt: [
        instruction ? `用户指定提炼侧重：${clamp(instruction, 240)}\n` : '',
        `待萃取本局工作档案（共 ${selected.length} 卷）：`,
        cleanMultiline(promptBody, 6800),
      ].filter(Boolean).join('\n'),
      maxTokens: SUMMARY_MAX_TOKENS,
    })
    if (llmRes && llmRes.ok && llmRes.text) {
      const parsed = extractJsonObject(llmRes.text)
      if (parsed && Array.isArray(parsed.entries) && parsed.entries.length > 0) {
        entriesRaw = parsed.entries.slice(0, 4)
        usedLlm = true
      }
    }
  } catch {}

  if (!entriesRaw) {
    // Deterministic fallback: distill gold/silver/reusable items grouped cleanly into global vault entries
    const reusable = selected.filter(it => it.paperclip !== 'copper')
    const pool = reusable.length ? reusable : selected
    const lead = pool[0]
    const mergedPoints = []
    const bodyBlocks = []
    const mergedTags = new Set(['全局萃取', ...(instruction ? ['专项提炼'] : [])])
    for (const it of pool.slice(0, 8)) {
      for (const tg of (it.tags || [])) mergedTags.add(tg)
      bodyBlocks.push(`### 《${it.title}》\n${cleanMultiline(it.summary || it.body, 480)}`)
      if (Array.isArray(it.points) && it.points.length > 0) {
        for (const pt of it.points.slice(0, 3)) mergedPoints.push(pt)
      } else {
        mergedPoints.push({
          title: clamp(it.title, 32),
          cue: clamp(it.summary || it.body, 56),
          detail: cleanMultiline(it.body || it.summary, 420),
        })
      }
    }
    const validFolders = new Set(['coords', 'incidents', 'contracts', 'ops', 'inbox'])
    entriesRaw = [{
      title: clamp(`【全局萃取】${lead.title}${pool.length > 1 ? ` 等 ${pool.length} 卷精选` : ''}`, 56),
      folder: validFolders.has(lead.folder) ? lead.folder : 'contracts',
      paperclip: lead.paperclip === 'gold' ? 'gold' : 'silver',
      summary: clamp(pool.map(x => x.summary || x.title).filter(Boolean).slice(0, 2).join('；'), 140),
      tags: [...mergedTags].slice(0, 6),
      points: mergedPoints.slice(0, 10),
      body: bodyBlocks.join('\n\n'),
    }]
  }

  const savedEntries = []
  const validFolders = new Set(['coords', 'incidents', 'contracts', 'ops', 'inbox'])
  for (const raw of entriesRaw) {
    if (!raw || typeof raw !== 'object') continue
    const title = clamp(raw.title || '全局萃取卷宗', 64)
    const f = validFolders.has(raw.folder) ? raw.folder : 'contracts'
    const clip = raw.paperclip === 'gold' ? 'gold' : 'silver'
    const res = mutateArchive({
      op: 'save',
      vaultScope: 'global',
      folder: f,
      paperclip: clip,
      title,
      summary: clamp(raw.summary || '', 160),
      tags: Array.isArray(raw.tags) ? raw.tags.slice(0, 8) : ['全局萃取'],
      points: Array.isArray(raw.points) ? raw.points : [],
      body: cleanMultiline(raw.body || raw.summary || title, 4000),
      by: 'DSH 助手萃取',
      organizedBy: 'chief',
      rootSessionId: resolveMissionKey(rootId),
    }, globalOpt)
    if (res && res.ok && res.item) savedEntries.push(res.item)
  }

  if (!savedEntries.length) {
    return { ok: false, error: '全局档案柜写入失败，已保留原有本局工作档案' }
  }

  let clearedSource = false
  if (clearSource) {
    if (!idSet && folderClean) {
      mutateArchive({ op: 'clearFolder', folder: folderClean, vaultScope: 'session' }, sessionOpt)
      clearedSource = true
    } else {
      mutateArchive({ op: 'clearByIds', ids: selected.map(x => x.id), vaultScope: 'session' }, sessionOpt)
      clearedSource = true
    }
  }

  const summaryReply = `- 【✦ 本局萃取入全局】已从本会话 ${selected.length} 卷工作档案中摘除临时噪音并提炼 **${savedEntries.length} 卷**可复用精华存入「🌐 全局档案柜」${clearedSource ? '（已按勾选清理本局原卷宗）' : '（本局原卷宗无损保留）'}：${savedEntries.map(e => `《${e.title}》`).join('、')}。`
  mutateChiefState((s) => {
    const ws = ensureMissionWorkspace(s, rootId)
    ws.chat.push({
      id: nextId('chat'),
      role: 'chief',
      text: summaryReply,
      actions: [`萃取入全局 ×${savedEntries.length}`],
      at: Date.now(),
    })
    if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
  })
  if (deps && typeof deps.appendBoardLog === 'function') {
    deps.appendBoardLog(rootId, `✦ 助手已从本局 ${selected.length} 卷档案摘出可复用精华，保存 ${savedEntries.length} 卷入全局档案柜`, 'chief')
  }

  const stNow = loadChiefState()
  const logicalSid = resolveMissionKey(rootId)
  const wsNow = getMissionWorkspace(stNow, rootId)
  const flippedIds = wsNow && Array.isArray(wsNow.flippedPrecipitatedIds) ? wsNow.flippedPrecipitatedIds : []
  return {
    ok: true,
    usedLlm,
    createdCount: savedEntries.length,
    entries: savedEntries,
    clearedSource,
    reply: summaryReply,
    archives: listArchiveHeaders(logicalSid, { vaultScope: 'session', includePrecipitated: true, flippedIds }, sessionOpt),
    globalArchives: listArchiveHeaders(logicalSid, { vaultScope: 'global', includePrecipitated: true, flippedIds }, globalOpt),
    view: await getChiefView(deps, rootId, { autoSummarize: false }),
  }
  } finally {
    if (distWorkId) endChiefActiveWork(rootId, distWorkId)
  }
}

export function buildChiefArchiveUpsertFn(deps, rootId) {
  return async (arc) => {
    const sc = arc && arc.vaultScope === 'global' ? 'global' : 'session'
    const opt = archiveTargetForRoot(deps, rootId, { vaultScope: sc })
    return mutateArchive({
      op: 'save',
      session: rootId,
      folder: (arc && arc.folder) || 'inbox',
      paperclip: 'silver',
      title: (arc && arc.title) || '助手工作归档',
      summary: (arc && arc.summary) || '',
      body: (arc && arc.body) || '',
      tags: Array.isArray(arc && arc.tags) ? arc.tags : [],
      by: 'chief',
      organizedBy: 'chief',
    }, opt)
  }
}

/**
 * Multi-Archive Combinatorial Relay (`递话`):
 * Bundles 1+ archives across Session / Global / Precipitated vaults together with the user's explicit instruction
 * and delivers them cleanly to `@lead` or the specified target agent.
 */
export async function relayArchivesWithChief(deps, { sessionId, items = [], instruction = '', target = 'lead', mode = 'steer', cabinetId = '' } = {}) {
  const rawSid = String(sessionId || '').trim()
  const rootId = (deps.resolveRootSessionId && deps.resolveRootSessionId(rawSid)) || rawSid || 'global'
  const selected = Array.isArray(items) ? items.slice(0, 8) : []
  const reqText = cleanMultiline(instruction, 800)
  if (!selected.length && !reqText) {
    return { ok: false, error: '请先勾选至少 1 份档案或输入带话要求' }
  }

  const baseOpt = archiveTargetForRoot(deps, rootId, { cabinetId, vaultScope: 'session' })
  const projectKey = resolveProjectKey(baseOpt.cwd)
  const loaded = []
  const scopeLabelMap = { session: '本局档案', global: '全局档案', precipitated: '沉淀冷库' }

  for (const ref of selected) {
    if (!ref || !ref.id) continue
    const rawSc = ref.scope || ref.vaultScope
    const sc = ['session', 'global', 'precipitated'].includes(rawSc) ? rawSc : 'session'
    let entry = null
    if (sc === 'precipitated') {
      const pRes = getPrecipitatedDetail(projectKey, ref.id, resolveMissionKey(rootId), baseOpt)
      if (pRes && pRes.ok && pRes.item) entry = pRes.item
    } else {
      const opt = archiveTargetForRoot(deps, rootId, { cabinetId: sc === 'session' ? cabinetId : '', vaultScope: sc })
      const aRes = getArchiveDetail(ref.id, resolveMissionKey(rootId), opt)
      if (aRes && aRes.ok && aRes.item) entry = aRes.item
    }
    if (entry) {
      loaded.push({ scope: sc, scopeLabel: scopeLabelMap[sc], item: entry })
    } else if (ref.title) {
      loaded.push({ scope: sc, scopeLabel: scopeLabelMap[sc], item: { id: ref.id, title: ref.title, summary: ref.summary || '', body: '', points: [] } })
    }
  }

  if (!loaded.length && selected.length) {
    return { ok: false, error: '未能读取所选档案内容，请刷新档案列表后重试' }
  }

  const header = `📎 【助手代用户带要求递交工程档案（共 ${loaded.length} 份）】`
  const reqBlock = reqText
    ? `📝 【用户本次明确要求】：\n${reqText}`
    : '📝 【用户要求】：请重点结合以下档案内容对照推进当前任务。'
  const docBlocks = loaded.map((d, idx) => {
    const it = d.item
    const pts = Array.isArray(it.points) && it.points.length
      ? it.points.slice(0, 5).map(p => `  - ${p.title}：${clamp(p.detail || p.cue, 160)}`).join('\n')
      : ''
    const rawSnippet = cleanMultiline(it.rawBody || it.body || it.summary || '', 360)
    return [
      `### ${idx + 1}. [${d.scopeLabel}] 《${clamp(it.title || '未命名档案', 56)}》`,
      it.summary ? `> 摘要：${clamp(it.summary, 140)}` : '',
      pts || '',
      rawSnippet && !pts ? rawSnippet : '',
    ].filter(Boolean).join('\n')
  })

  const fullText = [header, reqBlock, '', ...docBlocks].join('\n\n')
  const safeMode = ['steer', 'followup', 'silent'].includes(mode) ? mode : 'steer'
  const delivery = await deliverCrossMessage(deps, {
    fromSession: rootId,
    fromLabel: '用户（经 DSH 助手递送档案）',
    target: target || 'lead',
    subject: loaded.length === 1 ? `递交档案《${clamp(loaded[0].item.title, 28)}》` : `合并递交 ${loaded.length} 份档案`,
    text: fullText,
    mode: safeMode,
  })

  const titlesStr = loaded.map(d => `《${clamp(d.item.title, 24)}》`).join('、')
  mutateChiefState((s) => {
    const ws = ensureMissionWorkspace(s, rootId)
    ws.chat.push(
      {
        id: nextId('chat'),
        role: 'user',
        text: `📎 递送档案 ${titlesStr || '（无）'}${reqText ? `\n要求：${reqText}` : ''}`,
        actions: [],
        at: Date.now(),
      },
      {
        id: nextId('chat'),
        role: 'chief',
        text: delivery.ok
          ? `- 【已按要求合并递话】已将 ${titlesStr} 连同你的要求（${safeMode === 'steer' ? '立即插话' : safeMode === 'silent' ? '静默纸条' : '排入续行'}）传达给 ${delivery.target || target || '@lead'}。`
          : `- 【递话失败】${delivery.error || '目标不可达'}`,
        actions: delivery.ok ? [`→ ${delivery.target || target || 'lead'} (${loaded.length}卷)`] : ['递话失败'],
        at: Date.now(),
      },
    )
    if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
  })

  return {
    ok: Boolean(delivery && delivery.ok),
    error: delivery && !delivery.ok ? delivery.error : '',
    delivery,
    count: loaded.length,
    view: await getChiefView(deps, rootId, { autoSummarize: false }),
  }
}

const DREAM_AUDIT_SYSTEM = [
  '你正在后台执行离线记忆审阅（Dream Audit）。你的目标是保护未来接手本项目的自己，不被已经被后续开发推翻或过时的旧档案误导。',
  '请将近期真实对话与工具流水（Transcript 证据）与现有活跃工程卷宗交叉核验：',
  '- 只有在近期原始证据明确推翻、替代或修正了某份旧卷宗的结论时，才输出 "supersede" 或 "correct"。',
  '- 若卷宗标记 origin=user（用户亲手定论），严禁擅自覆盖或替代，必须输出 "keep"。',
  '- 证据不足或无法确认时，一律输出 "keep" 或略过，绝不凭空臆测或篡改未受影响的内容。',
  '仅输出合法 JSON：{ "audits": [{ "id": "卷宗id", "action": "keep|supersede|correct", "supersededBy": "新结论/新卷宗标题或id", "replacementTitle": "仅当supersede且需新建替代卷宗时填写", "replacementSummary": "可选新摘要", "replacementBody": "可选新正文", "reason": "简短实证依据(<=60字)", "correctedSummary": "仅当correct时填写修正后一句话摘要(<=80字)", "correctedBody": "仅当correct且正文需同步修正时填写完整Markdown正文", "correctedPoints": [{ "title": "要点标题", "cue": "速览", "detail": "细节" }] }] }',
].join('\n')

const DREAM_WIKI_SYSTEM = [
  '你正在后台执行离线知识综合（Dream Wiki Synthesis）。你的目标是把同一抽屉下多份零散的工程卷宗，编织成一份高信噪比的「专题总览 Wiki」，让未来协作者一眼掌握全局脉络、跨模块边界与核心踩坑。',
  '原则：只综合输入卷宗中真实存在的路径、命令、契约与结论，用简洁结构讲清整体图景；严禁编造外部事实。',
  '仅输出合法 JSON：{ "title": "专题Wiki标题(<=36字)", "summary": "一句话总览(<=80字)", "tags": ["标签1", "标签2"], "hookKeywords": ["关键词1", "关键词2", "关键词3"], "hookCue": "一句话线索钩子(<=32字)", "points": [{ "title": "专题小节", "cue": "速览要点", "detail": "跨卷宗综合结论(保留关键路径与命令)" }], "body": "完整Markdown专题总览正文" }',
].join('\n')

function resolveDreamLlmFn(deps, rootId) {
  if (deps && typeof deps.callLlmOverride === 'function') {
    return (opts => deps.callLlmOverride({ sessionId: rootId, reasonKind: 'dream_roam', ...opts }))
  }
  if (deps && deps.offlineHeuristicOnly) return null
  return (opts => callChiefLlm(deps, { sessionId: rootId, reasonKind: 'dream_roam', effortOverride: 'off', ...opts }))
}

function tokenJaccardSim(aTokens = [], bTokens = []) {
  const sa = new Set(aTokens)
  const sb = new Set(bTokens)
  if (!sa.size || !sb.size) return 0
  let inter = 0
  for (const t of sa) {
    if (sb.has(t)) inter += 1
  }
  const union = sa.size + sb.size - inter
  return union > 0 ? inter / union : 0
}

function findPendingWikiClusterInfo(store, minClusterSize = 4) {
  const items = Array.isArray(store && store.items) ? store.items : []
  const active = items.filter(it => it && !it.supersededBy)
  const activeWikis = active.filter(it => it.dossierKind === 'wiki')
  const byFolder = new Map()
  for (const it of active) {
    if (it.dossierKind === 'wiki') continue
    const f = String(it.folder || 'inbox').trim()
    if (!f || f === 'inbox') continue
    if (!byFolder.has(f)) byFolder.set(f, [])
    byFolder.get(f).push(it)
  }
  const clusters = []
  for (const [folder, notes] of byFolder.entries()) {
    if (notes.length < minClusterSize) continue
    const clipRank = { gold: 0, silver: 1, copper: 2 }
    const sortedNotes = notes.slice().sort((a, b) =>
      (clipRank[a.paperclip] ?? 1) - (clipRank[b.paperclip] ?? 1) || (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0),
    )
    const clusterNotes = sortedNotes.slice(0, 8)
    const sourceIds = clusterNotes.map(n => n.id)
    const existingWiki = activeWikis.find(w =>
      w.folder === folder || (Array.isArray(w.compiledFrom) && sourceIds.some(id => w.compiledFrom.includes(id))),
    )
    if (existingWiki) {
      const covered = new Set(existingWiki.compiledFrom || [])
      const allCovered = sourceIds.every(id => covered.has(id))
      const latestNoteAt = Math.max(...clusterNotes.map(n => Number(n.updatedAt) || 0))
      if (allCovered && latestNoteAt <= (Number(existingWiki.updatedAt) || 0)) continue
    } else if (activeWikis.length >= WIKI_PER_CABINET_CAP) {
      continue
    }
    clusters.push({ folder, notes: clusterNotes, sourceIds, existingWiki: existingWiki || null })
  }
  clusters.sort((a, b) => b.notes.length - a.notes.length)
  return { clusters, activeWikiCount: activeWikis.length }
}

async function auditDossiersAgainstTranscript(deps, { rootId, vaultScope = 'session', targetOpt, evidence = null, maxAudit = 8 }) {
  let store
  try {
    store = loadArchiveStore(targetOpt)
  } catch {
    return { auditedCount: 0, supersededCount: 0, correctedCount: 0, protectedSkippedCount: 0 }
  }
  const activeNotes = (store.items || []).filter(
    it => it && it.status !== 'archived' && !it.supersededBy && it.dossierKind !== 'wiki',
  )
  if (!activeNotes.length) {
    return { auditedCount: 0, supersededCount: 0, correctedCount: 0, protectedSkippedCount: 0 }
  }

  let auditedCount = 0
  let supersededCount = 0
  let correctedCount = 0
  let protectedSkippedCount = 0
  const now = Date.now()

  // 1. Transcript-backed LLM audit (covers both Session & Global vaults when transcript exists)
  const candidates = activeNotes.filter(it => !it.lastAuditedAt || (Number(it.updatedAt) || 0) > Number(it.lastAuditedAt)).slice(0, maxAudit)
  const callLlm = resolveDreamLlmFn(deps, rootId)
  if (rootId && rootId !== 'global' && callLlm && candidates.length > 0) {
    const resolvedEvidence = evidence || collectRawSessionEvidence(deps, { sessionId: rootId, rootId })
    if (resolvedEvidence && resolvedEvidence.hasTranscript && resolvedEvidence.text) {
      const candLines = candidates.map((it, idx) =>
        `[${idx + 1}] id=${it.id} | scope=${vaultScope} | origin=${it.origin || 'shared'} | 抽屉=${it.folder} | 标题=${it.title}\n摘要=${it.summary || ''}\n关键点=${(it.points || []).slice(0, 3).map(p => `${p.title}:${p.cue || ''}:${clamp(p.detail || '', 120)}`).join('; ')}\n正文片段=${clamp(it.body || '', 320)}`,
      ).join('\n\n')
      const prompt = [
        '【近期真实对话与工具流水】',
        cleanMultiline(resolvedEvidence.text, 3500),
        '',
        `【待核验活跃工程卷宗（${vaultScope === 'global' ? '全局柜' : '本局柜'}）】`,
        candLines,
      ].join('\n')
      try {
        const llmRes = await callLlm({ system: DREAM_AUDIT_SYSTEM, prompt, maxTokens: SUMMARY_MAX_TOKENS })
        const parsed = llmRes && llmRes.ok ? extractJsonObject(llmRes.text) : null
        if (parsed && Array.isArray(parsed.audits)) {
          auditedCount += candidates.length
          const candById = new Map(candidates.map(c => [c.id, c]))
          const curations = []
          for (const a of parsed.audits) {
            if (!a || !a.id || !candById.has(String(a.id).trim())) continue
            const cid = String(a.id).trim()
            const cand = candById.get(cid)
            const act = String(a.action || 'keep').trim().toLowerCase()
            if (act === 'keep') continue
            const auth = canOriginOverwrite(cand.origin || 'shared', 'shared')
            if (!auth.allowed) {
              protectedSkippedCount += 1
              continue
            }
            if (act === 'supersede') {
              let supBy = clamp(a.supersededBy || '近期会话新结论', 80)
              const reason = clamp(a.reason || '梦境漫游对照原始会话日志核验为已过时', 160)
              // Two-phase replacement when structured replacement dossier content is provided
              if (typeof a.replacementTitle === 'string' && a.replacementTitle.trim() && typeof a.replacementBody === 'string' && a.replacementBody.trim()) {
                const saveNew = mutateArchive({
                  op: 'save',
                  vaultScope,
                  rootSessionId: rootId,
                  folder: cand.folder || 'incidents',
                  paperclip: 'silver',
                  origin: cand.origin === 'shared' ? 'shared' : 'ai',
                  title: clamp(a.replacementTitle, 160),
                  summary: clamp(a.replacementSummary || reason, 140),
                  body: cleanMultiline(a.replacementBody, 30000),
                  by: 'chief',
                  takeOutNow: false,
                  mountChief: false,
                }, targetOpt)
                if (saveNew && saveNew.ok && saveNew.item && saveNew.item.id) {
                  supBy = saveNew.item.id
                }
              }
              curations.push({
                id: cid,
                supersededBy: supBy,
                supersededReason: reason,
                paperclip: 'copper',
                lastAuditedAt: now,
                callerOrigin: 'shared',
                respectUserOrigin: true,
              })
              supersededCount += 1
            } else if (act === 'correct') {
              const hasSummary = typeof a.correctedSummary === 'string' && a.correctedSummary.trim()
              const hasBody = typeof a.correctedBody === 'string' && a.correctedBody.trim()
              const hasPoints = Array.isArray(a.correctedPoints) && a.correctedPoints.length > 0
              if (hasSummary || hasBody || hasPoints) {
                curations.push({
                  id: cid,
                  ...(hasSummary ? { summary: clamp(a.correctedSummary, 140) } : {}),
                  ...(hasBody ? { body: cleanMultiline(a.correctedBody, 30000) } : {}),
                  ...(hasPoints ? { points: a.correctedPoints } : {}),
                  lastAuditedAt: now,
                  callerOrigin: 'shared',
                  respectUserOrigin: true,
                })
                correctedCount += 1
              }
            }
          }
          if (curations.length > 0) {
            const curRes = applyChiefArchiveCurations(curations, [], targetOpt)
            if (curRes && Array.isArray(curRes.skippedProtectedIds) && curRes.skippedProtectedIds.length > 0) {
              protectedSkippedCount += curRes.skippedProtectedIds.length
            }
          }
        }
      } catch {}
    }
  }

  // 2. Deterministic duplicate-title supersession check (safe both online & offline)
  try {
    const refreshed = loadArchiveStore(targetOpt)
    const stillActive = (refreshed.items || []).filter(
      it => it && it.status !== 'archived' && !it.supersededBy && it.dossierKind !== 'wiki',
    )
    const byTitleKey = new Map()
    for (const it of stillActive) {
      const tk = normalizeArchiveTitleKey(it.title)
      if (!tk) continue
      if (!byTitleKey.has(tk)) byTitleKey.set(tk, [])
      byTitleKey.get(tk).push(it)
    }
    for (const group of byTitleKey.values()) {
      if (group.length < 2) continue
      group.sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0))
      const newest = group[0]
      for (let i = 1; i < group.length; i += 1) {
        const older = group[i]
        const auth = canOriginOverwrite(older.origin || 'shared', newest.origin || 'shared')
        if (!auth.allowed) {
          protectedSkippedCount += 1
          continue
        }
        const sRes = mutateArchive({
          op: 'supersede',
          archiveId: older.id,
          supersededBy: newest.id,
          supersededReason: `已有更新同名卷宗《${clamp(newest.title, 40)}》`,
          by: 'chief',
          vaultScope,
          rootSessionId: rootId,
        }, targetOpt)
        if (sRes && sRes.ok) supersededCount += 1
      }
    }
  } catch {}

  return { auditedCount, supersededCount, correctedCount, protectedSkippedCount }
}

async function compileTopicWikiPass(deps, { rootId, vaultScope = 'session', targetOpt, minClusterSize = 4 }) {
  let store
  try {
    store = loadArchiveStore(targetOpt)
  } catch {
    return { wikiCompiledCount: 0 }
  }
  const { clusters, activeWikiCount } = findPendingWikiClusterInfo(store, minClusterSize)
  if (!clusters.length) return { wikiCompiledCount: 0 }

  const folderLabelMap = new Map((store.folders || []).map(f => [f.id, f.label]))
  const callLlm = resolveDreamLlmFn(deps, rootId)
  let wikiCompiledCount = 0
  let currentWikiCount = activeWikiCount

  for (const cluster of clusters) {
    if (!cluster.existingWiki && currentWikiCount >= WIKI_PER_CABINET_CAP) break
    const folderLabel = folderLabelMap.get(cluster.folder) || cluster.folder
    let draft = null
    if (callLlm) {
      const noteText = cluster.notes.map((n, idx) => [
        `--- 卷宗 #${idx + 1} (${n.id}) ---`,
        `标题: ${n.title}`,
        `摘要: ${n.summary || ''}`,
        `标签: ${(n.tags || []).join(', ') || '无'}`,
        `记忆点:\n${(n.points || []).slice(0, 4).map(p => `- ${p.title}: ${p.cue || ''} (${clamp(p.detail || '', 260)})`).join('\n') || n.body.slice(0, 320)}`,
      ].join('\n')).join('\n\n')
      try {
        const llmRes = await callLlm({
          system: DREAM_WIKI_SYSTEM,
          prompt: `抽屉分类：${folderLabel} (${cluster.folder})\n待综合卷宗数：${cluster.notes.length}\n\n${noteText}`,
          maxTokens: SUMMARY_MAX_TOKENS,
        })
        const parsed = llmRes && llmRes.ok ? extractJsonObject(llmRes.text) : null
        if (parsed && typeof parsed.title === 'string' && parsed.title.trim()) {
          draft = parsed
        }
      } catch {}
    }

    const defaultTitle = `${folderLabel} · 专题总览 Wiki`
    const title = clamp((draft && draft.title) || (cluster.existingWiki && cluster.existingWiki.title) || defaultTitle, 180)
    const summary = clamp((draft && draft.summary) || `综合 ${cluster.notes.length} 份「${folderLabel}」工程卷宗的关键结论与脉络索引。`, 140)
    const points = (draft && Array.isArray(draft.points) && draft.points.length)
      ? draft.points.slice(0, 8)
      : cluster.notes.slice(0, 6).map(n => ({
          title: clamp(n.title, 48),
          cue: clamp(n.summary || n.title, 80),
          detail: cleanMultiline((n.points && n.points[0] && n.points[0].detail) || n.summary || n.body || n.title, 400),
        }))
    const sourceLinkLines = cluster.notes.map(n => `- [[${n.title}]]：${clamp(n.summary || '', 80)}`)
    const rawBody = (draft && typeof draft.body === 'string' && draft.body.trim())
      ? draft.body.trim()
      : `# ${title}\n\n> 专题综合页：由梦境漫游从 ${cluster.notes.length} 份卷宗自动提炼。\n\n${sourceLinkLines.join('\n')}`
    const missingLinks = cluster.notes
      .filter(n => !rawBody.includes(`[[${n.title}]]`))
      .map(n => `- [[${n.title}]]`)
    const body = missingLinks.length
      ? `${rawBody}\n\n### 来源卷宗索引\n${missingLinks.join('\n')}`
      : rawBody

    const tags = Array.isArray(draft && draft.tags) && draft.tags.length
      ? ['专题Wiki', ...draft.tags]
      : ['专题Wiki', folderLabel]
    const hookKeywords = Array.isArray(draft && draft.hookKeywords) && draft.hookKeywords.length
      ? draft.hookKeywords.slice(0, 4)
      : [folderLabel, '专题Wiki']
    const hookCue = clamp((draft && draft.hookCue) || summary, 36)

    const saveRes = mutateArchive({
      op: 'save',
      archiveId: cluster.existingWiki ? cluster.existingWiki.id : '',
      upsertByTitle: true,
      vaultScope,
      rootSessionId: rootId,
      folder: cluster.folder,
      paperclip: 'gold',
      dossierKind: 'wiki',
      compiledFrom: cluster.sourceIds,
      title,
      summary,
      tags,
      points,
      body,
      hasHook: true,
      hookKeywords,
      hookCue,
      organizedBy: 'chief',
      by: 'chief',
      takeOutNow: false,
      mountChief: false,
    }, targetOpt)
    if (saveRes && saveRes.ok) {
      wikiCompiledCount += 1
      if (!cluster.existingWiki) currentWikiCount += 1
    }
  }
  return { wikiCompiledCount }
}

function pruneBloatedCabinetPass({ rootId, vaultScope = 'session', targetOpt, softLimit = ACTIVE_DOSSIER_SOFT_LIMIT, maxMerges = 3 }) {
  let store
  try {
    store = loadArchiveStore(targetOpt)
  } catch {
    return { prunedCount: 0 }
  }
  const activeNotes = (store.items || []).filter(it => it && !it.supersededBy && it.dossierKind !== 'wiki')
  if (activeNotes.length <= softLimit) return { prunedCount: 0 }

  const tokMap = new Map()
  for (const it of activeNotes) {
    tokMap.set(it.id, tokenizeArchiveBilingual(`${it.title || ''} ${it.summary || ''} ${(it.tags || []).join(' ')}`))
  }
  const clipRank = { gold: 0, silver: 1, copper: 2 }
  const pairs = []
  for (let i = 0; i < activeNotes.length; i += 1) {
    for (let j = i + 1; j < activeNotes.length; j += 1) {
      const a = activeNotes[i]
      const b = activeNotes[j]
      if (a.folder !== b.folder) continue
      const sim = tokenJaccardSim(tokMap.get(a.id), tokMap.get(b.id))
      if (sim >= 0.52) {
        const aRank = clipRank[a.paperclip] ?? 1
        const bRank = clipRank[b.paperclip] ?? 1
        const keepA = aRank !== bRank
          ? aRank < bRank
          : ((Number(a.updatedAt) || 0) !== (Number(b.updatedAt) || 0)
              ? (Number(a.updatedAt) || 0) > (Number(b.updatedAt) || 0)
              : (a.body || '').length >= (b.body || '').length)
        pairs.push({
          sim,
          keepId: keepA ? a.id : b.id,
          mergeId: keepA ? b.id : a.id,
        })
      }
    }
  }
  pairs.sort((x, y) => y.sim - x.sim)
  const touched = new Set()
  let prunedCount = 0
  for (const p of pairs) {
    if (prunedCount >= maxMerges) break
    if (touched.has(p.keepId) || touched.has(p.mergeId)) continue
    const res = mutateArchive({
      op: 'mergeDossiers',
      keepId: p.keepId,
      mergeId: p.mergeId,
      reason: '梦境漫游防胀死自动合并高度相似卷宗',
      by: 'chief',
      removeMerged: false,
      vaultScope,
      rootSessionId: rootId,
    }, targetOpt)
    if (res && res.ok) {
      touched.add(p.keepId)
      touched.add(p.mergeId)
      prunedCount += 1
    }
  }
  return { prunedCount }
}

/**
 * Managed-mode background「🌙 梦境漫游」3.0:
 * 1) Sweeps unhooked drafts, watch queue, and voice inbox;
 * 2) Audits session + global dossiers and builtin MEMORY.md entries against transcript evidence;
 * 3) Compiles topic Wiki overviews when drawers accumulate >=4 notes;
 * 4) Prunes bloated cabinets above `activeSoftLimit` via snapshot-preserving soft merge;
 * 5) Consolidates bounded domain/type clusters (`整合 N`) with atomic rollback on partial failure.
 * Strictly forbidden from writing workspace code, pinning items back to Desktop, or pushing to Lead.
 */
export async function runManagedDreamRoam(
  deps,
  {
    sessionId = '',
    maxPerVault = 6,
    voiceInboxCustomDir = '',
    memoryCustomDir = '',
    activeSoftLimit = ACTIVE_DOSSIER_SOFT_LIMIT,
    wikiMinCluster = 4,
    enableAudit = true,
    enableMemoryAudit = true,
    enableWiki = true,
    enablePrune = true,
    enableConsolidate = true,
    consolidationMinGroup = CONSOLIDATION_MIN_GROUP_SIZE,
    consolidationMaxGroup = CONSOLIDATION_MAX_GROUP_SIZE,
  } = {},
) {
  const rootId = (deps && deps.resolveRootSessionId && deps.resolveRootSessionId(sessionId)) || String(sessionId || 'global')
  let sessionProcessed = 0
  let globalProcessed = 0
  let voiceProcessed = 0
  let auditedCount = 0
  let supersededCount = 0
  let correctedCount = 0
  let globalAuditedCount = 0
  let memoryAuditedCount = 0
  let memoryCorrectedCount = 0
  let memorySupersededCount = 0
  let wikiCompiledCount = 0
  let prunedCount = 0
  let consolidatedGroups = 0
  let consolidatedSourceCount = 0
  let memoryConsolidatedGroups = 0
  let voiceDigest = null
  const cap = Math.max(1, Math.min(12, Number(maxPerVault) || 6))

  const hasOwnSession = Boolean(rootId && rootId !== 'global')
  const sessOpt = hasOwnSession ? archiveTargetForRoot(deps, rootId, { vaultScope: 'session' }) : null
  const globOpt = archiveTargetForRoot(deps, rootId, { vaultScope: 'global' })
  const extCfgDream = resolveWorkspaceConfig(loadChiefState(), rootId).externalMemory
  const projectKey = resolveProjectKey((globOpt && globOpt.cwd) || '')
  const resolvedMemDir = (memoryCustomDir && String(memoryCustomDir).trim())
    || (extCfgDream && extCfgDream.memorySlot && extCfgDream.memorySlot.vaultPath ? String(extCfgDream.memorySlot.vaultPath).trim() : '')
    || (deps && deps.sharedBoardFile && !deps.allowDefaultMemoryDir
      ? path.join(path.dirname(String(deps.sharedBoardFile)), 'dream-memory')
      : defaultChiefMemoryDir())

  const todoSessIds = []
  const alreadyHookedWatchIds = []
  let sStore = null
  if (sessOpt) {
    try {
      sStore = loadArchiveStore(sessOpt)
      const watchSet = new Set((sStore.recentlyUnpinnedWatch || []).map(w => w.id))
      for (const it of (sStore.items || [])) {
        const needsWork = !it.hasHook || it.folder === 'inbox' || it.organizedBy !== 'chief' || (it.points || []).length <= 1
        if (needsWork || watchSet.has(it.id)) {
          if (needsWork) todoSessIds.push(it.id)
          else if (watchSet.has(it.id)) alreadyHookedWatchIds.push(it.id)
        }
      }
    } catch {}
  }

  const todoGlobIds = []
  let gStore = null
  try {
    gStore = loadArchiveStore(globOpt)
    for (const it of (gStore.items || [])) {
      if (!it.hasHook || it.folder === 'inbox' || it.organizedBy !== 'chief' || (it.points || []).length <= 1) {
        todoGlobIds.push(it.id)
      }
    }
  } catch {}

  let pendingVoiceCount = 0
  try {
    const vList = listVoiceTranscripts({ customDir: voiceInboxCustomDir, limit: 20, sessionId: rootId })
    pendingVoiceCount = Number(vList && vList.pendingCount) || 0
  } catch {}

  let memItems = []
  try {
    memItems = listBuiltinMemoryItems(resolvedMemDir, { projectKey, scope: 'all' })
  } catch {}

  const hasSessWiki = Boolean(enableWiki && sStore && findPendingWikiClusterInfo(sStore, wikiMinCluster).clusters.length > 0)
  const hasGlobWiki = Boolean(enableWiki && gStore && findPendingWikiClusterInfo(gStore, wikiMinCluster).clusters.length > 0)
  const sessActiveCount = sStore ? (sStore.items || []).filter(it => it && it.status !== 'archived' && !it.supersededBy && it.dossierKind !== 'wiki').length : 0
  const globActiveCount = gStore ? (gStore.items || []).filter(it => it && it.status !== 'archived' && !it.supersededBy && it.dossierKind !== 'wiki').length : 0
  const hasPruneWork = Boolean(enablePrune && (sessActiveCount > activeSoftLimit || globActiveCount > activeSoftLimit))
  const hasConsolidateWork = Boolean(
    enableConsolidate && (
      (sStore && findConsolidatableDossierGroups(sStore, { vaultScope: 'session', cabinetId: sessOpt && sessOpt.cabinetId, minGroupSize: consolidationMinGroup, maxGroupSize: consolidationMaxGroup }).length > 0)
      || (gStore && findConsolidatableDossierGroups(gStore, { vaultScope: 'global', cabinetId: 'global', minGroupSize: consolidationMinGroup, maxGroupSize: consolidationMaxGroup }).length > 0)
      || findConsolidatableMemoryGroups(memItems, { projectKey, minGroupSize: consolidationMinGroup, maxGroupSize: consolidationMaxGroup }).length > 0
    ),
  )

  let cachedEvidence = null
  const getEvidenceOnce = () => {
    if (!cachedEvidence && hasOwnSession) {
      cachedEvidence = collectRawSessionEvidence(deps, { sessionId: rootId, rootId })
    }
    return cachedEvidence
  }

  let hasAuditWork = false
  const hasDupTitleIn = (items = []) => {
    const counts = new Map()
    for (const it of items) {
      if (!it || it.status === 'archived' || it.supersededBy || it.dossierKind === 'wiki') continue
      const tk = normalizeArchiveTitleKey(it.title)
      if (tk) counts.set(tk, (counts.get(tk) || 0) + 1)
    }
    return [...counts.values()].some(c => c >= 2)
  }
  const hasEditableMem = memItems.some(it => it && it.status !== 'archived' && !it.supersededBy && canOriginOverwrite(it.origin || 'user', 'shared').allowed)
  if ((enableAudit || enableMemoryAudit) && hasOwnSession) {
    const sessNotes = sStore ? (sStore.items || []).filter(it => it && it.status !== 'archived' && !it.supersededBy && it.dossierKind !== 'wiki') : []
    const globNotes = gStore ? (gStore.items || []).filter(it => it && it.status !== 'archived' && !it.supersededBy && it.dossierKind !== 'wiki') : []
    const hasDup = enableAudit && (hasDupTitleIn(sessNotes) || hasDupTitleIn(globNotes))
    const hasUnaudited = (enableAudit && (
      sessNotes.some(it => !it.lastAuditedAt || (Number(it.updatedAt) || 0) > Number(it.lastAuditedAt))
      || globNotes.some(it => !it.lastAuditedAt || (Number(it.updatedAt) || 0) > Number(it.lastAuditedAt))
    )) || (enableMemoryAudit && hasEditableMem)
    const ev = hasUnaudited ? getEvidenceOnce() : null
    hasAuditWork = hasDup || Boolean(ev && ev.hasTranscript)
  }

  if (
    !todoSessIds.length &&
    !todoGlobIds.length &&
    !alreadyHookedWatchIds.length &&
    !pendingVoiceCount &&
    !hasSessWiki &&
    !hasGlobWiki &&
    !hasPruneWork &&
    !hasAuditWork &&
    !hasConsolidateWork
  ) {
    return {
      ok: true,
      roamed: 0,
      sessionProcessed: 0,
      globalProcessed: 0,
      voiceProcessed: 0,
      auditedCount: 0,
      supersededCount: 0,
      correctedCount: 0,
      globalAuditedCount: 0,
      memoryAuditedCount: 0,
      memoryCorrectedCount: 0,
      memorySupersededCount: 0,
      wikiCompiledCount: 0,
      prunedCount: 0,
      consolidatedGroups: 0,
      consolidatedSourceCount: 0,
      memoryConsolidatedGroups: 0,
    }
  }

  const dreamWorkId = getChiefActiveWork(rootId)
    ? ''
    : beginChiefActiveWork(rootId, { tone: 'dream', tab: 'archive', label: '🌙 助手正在梦境漫游 3.0 · 全域纠错、聚类整合与归整卷宗中...' })

  emitChiefLifecycleEvent('chief:dream-state', {
    sessionId: rootId,
    state: 'running',
  })

  try {
    if (alreadyHookedWatchIds.length && sessOpt) {
      try {
        mutateArchive({ op: 'clearUnpinnedWatch', ids: alreadyHookedWatchIds, vaultScope: 'session' }, sessOpt)
      } catch {}
    }
    if (pendingVoiceCount > 0) {
      const voiceCallLlm = resolveDreamLlmFn(deps, rootId)
      voiceDigest = await digestVoiceInboxForDreamRoam({
        rawCfg: extCfgDream,
        sessionId: rootId,
        customDir: voiceInboxCustomDir,
        memoryDir: resolvedMemDir,
        callLlm: voiceCallLlm,
        upsertArchiveFn: buildChiefArchiveUpsertFn(deps, rootId),
        maxItems: Math.max(6, cap),
      }).catch(() => null)
      if (voiceDigest && voiceDigest.ok) {
        voiceProcessed = Number(voiceDigest.processedCount) || 0
      }
    }
    if (todoSessIds.length && hasOwnSession) {
      const res = await organizeArchivesWithChief(deps, {
        sessionId: rootId,
        vaultScope: 'session',
        ids: todoSessIds.slice(0, cap),
        reasonKind: 'dream_roam',
        quiet: true,
        instruction: '🌙 梦境漫游归整：请仅对尚未分类/未织钩子或刚撤下桌面的本局卷宗进行分拣入屉并提炼 hookKeywords/hookCue，严禁擅自改代码或回推桌面。',
      }).catch(() => null)
      if (res && res.ok) sessionProcessed = Number(res.updatedCount) || 0
    }
    if (todoGlobIds.length) {
      const res = await organizeArchivesWithChief(deps, {
        sessionId: rootId,
        vaultScope: 'global',
        ids: todoGlobIds.slice(0, cap),
        reasonKind: 'dream_roam',
        quiet: true,
        instruction: '🌙 梦境漫游归整：请为新入全局柜的零散草稿轻拢分类并织就轻量钩子，供后续全局索引备查。',
      }).catch(() => null)
      if (res && res.ok) globalProcessed = Number(res.updatedCount) || 0
    }

    const dreamEvidence = (enableAudit || enableMemoryAudit) && hasOwnSession ? getEvidenceOnce() : null
    if (enableAudit && hasOwnSession && sessOpt) {
      const aSess = await auditDossiersAgainstTranscript(deps, { rootId, vaultScope: 'session', targetOpt: sessOpt, evidence: dreamEvidence }).catch(() => null)
      if (aSess) {
        auditedCount += aSess.auditedCount || 0
        supersededCount += aSess.supersededCount || 0
        correctedCount += aSess.correctedCount || 0
      }
      const aGlob = await auditDossiersAgainstTranscript(deps, { rootId, vaultScope: 'global', targetOpt: globOpt, evidence: dreamEvidence }).catch(() => null)
      if (aGlob) {
        globalAuditedCount += aGlob.auditedCount || 0
        auditedCount += aGlob.auditedCount || 0
        supersededCount += aGlob.supersededCount || 0
        correctedCount += aGlob.correctedCount || 0
      }
    }

    if (enableMemoryAudit && hasOwnSession && dreamEvidence && dreamEvidence.hasTranscript) {
      const callLlm = resolveDreamLlmFn(deps, rootId)
      const memAuditRes = await auditBuiltinMemoriesAgainstTranscript({
        evidence: dreamEvidence,
        customDir: resolvedMemDir,
        projectKey,
        callLlm,
      }).catch(() => null)
      if (memAuditRes) {
        memoryAuditedCount += memAuditRes.auditedCount || 0
        memoryCorrectedCount += memAuditRes.correctedCount || 0
        memorySupersededCount += memAuditRes.supersededCount || 0
      }
    }

    if (enableWiki) {
      if (hasOwnSession && sessOpt) {
        const wSess = await compileTopicWikiPass(deps, { rootId, vaultScope: 'session', targetOpt: sessOpt, minClusterSize: wikiMinCluster }).catch(() => null)
        if (wSess) wikiCompiledCount += wSess.wikiCompiledCount || 0
      }
      const wGlob = await compileTopicWikiPass(deps, { rootId, vaultScope: 'global', targetOpt: globOpt, minClusterSize: wikiMinCluster }).catch(() => null)
      if (wGlob) wikiCompiledCount += wGlob.wikiCompiledCount || 0
    }
    if (enablePrune) {
      if (hasOwnSession && sessOpt) {
        const pSess = pruneBloatedCabinetPass({ rootId, vaultScope: 'session', targetOpt: sessOpt, softLimit: activeSoftLimit })
        prunedCount += pSess.prunedCount || 0
      }
      const pGlob = pruneBloatedCabinetPass({ rootId, vaultScope: 'global', targetOpt: globOpt, softLimit: activeSoftLimit })
      prunedCount += pGlob.prunedCount || 0
    }
    if (enableConsolidate) {
      if (hasOwnSession && sessOpt) {
        const cSess = await consolidateCabinetDossiersPass(deps, {
          rootId,
          vaultScope: 'session',
          targetOpt: sessOpt,
          minGroupSize: consolidationMinGroup,
          maxGroupSize: consolidationMaxGroup,
        }).catch(() => null)
        if (cSess) {
          consolidatedGroups += cSess.consolidatedGroups || 0
          consolidatedSourceCount += cSess.consolidatedSourceCount || 0
        }
      }
      const cGlob = await consolidateCabinetDossiersPass(deps, {
        rootId,
        vaultScope: 'global',
        targetOpt: globOpt,
        minGroupSize: consolidationMinGroup,
        maxGroupSize: consolidationMaxGroup,
      }).catch(() => null)
      if (cGlob) {
        consolidatedGroups += cGlob.consolidatedGroups || 0
        consolidatedSourceCount += cGlob.consolidatedSourceCount || 0
      }
      const cMem = await consolidateBuiltinMemoriesPass({
        customDir: resolvedMemDir,
        projectKey,
        minGroupSize: consolidationMinGroup,
        maxGroupSize: consolidationMaxGroup,
      }).catch(() => null)
      if (cMem) {
        memoryConsolidatedGroups += cMem.consolidatedGroups || 0
      }
    }

    try {
      void notifyDreamOrIdleAsync(extCfgDream, {
        sessionId: rootId,
        workspaceCwd: (globOpt && globOpt.cwd) || '',
        projectKey,
        reason: 'dream_roam',
      })
    } catch {}
    const totalAuditMutated = supersededCount + correctedCount + memoryCorrectedCount + memorySupersededCount
    return {
      ok: true,
      roamed: sessionProcessed + globalProcessed + voiceProcessed + totalAuditMutated + wikiCompiledCount + prunedCount + consolidatedGroups + memoryConsolidatedGroups,
      sessionProcessed,
      globalProcessed,
      voiceProcessed,
      auditedCount,
      supersededCount: supersededCount + correctedCount,
      correctedCount,
      globalAuditedCount,
      memoryAuditedCount,
      memoryCorrectedCount,
      memorySupersededCount,
      wikiCompiledCount,
      prunedCount,
      consolidatedGroups,
      consolidatedSourceCount,
      memoryConsolidatedGroups,
      ...(voiceDigest ? { voiceDigest } : {}),
    }
  } finally {
    if (dreamWorkId) endChiefActiveWork(rootId, dreamWorkId)
    emitChiefLifecycleEvent('chief:dream-state', {
      sessionId: rootId,
      state: 'idle',
    })
  }
}
