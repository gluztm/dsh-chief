/**
 * extmem-discovery.js — Local Ollama embedding probe, source discovery & safe memory import.
 * Extracted from external-memory-connectors.js; zero child_process imports.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { clamp, scrubExternalMemoryText, isUnsafeLocalVaultPath } from '../core/state-schema.js'
import { MCP_PROTOCOL_VERSION, MCP_CLIENT_INFO, mcpPrefetch } from './extmem-mcp-connector.js'
import {
  DOC_FILE_SKIP_RE,
  PLUGIN_SKIP_DIRS,
  MD_MAX_FILE_BYTES,
  CREDENTIAL_BASENAME_SKIP_RE,
  pathVisitKey,
  resolveSafeTraversalEntry,
  collectMarkdownFiles,
} from './extmem-markdown-vault.js'
import { inferMemoryCategory, defaultChiefMemoryDir, defaultChiefMemoryFile } from './extmem-builtin-format.js'
import { listBuiltinMemoryItems, addBuiltinMemoryItem } from './extmem-builtin-crud.js'

const PLUGIN_DATA_EXT_RE = /\.(?:md|markdown|txt|json)$/i
const PLUGIN_IMPORT_NOISE_RE = /(?:例行压缩维护|静默压缩|压缩流程|细节抢救归档|无实质新内容|context\s*compact|auto[- ]compact|routine maintenance)/i

function collectPluginReadableFiles(rootDirs = [], maxFiles = 36) {
  const files = []
  const seen = new Set()
  const visitedDirs = new Set()
  const walk = (dir, depth) => {
    if (depth > 2 || files.length >= maxFiles) return
    if (!dir || isUnsafeLocalVaultPath(dir)) return
    let realDir = ''
    let ents = []
    try {
      realDir = path.resolve(fs.realpathSync(dir))
      if (isUnsafeLocalVaultPath(realDir)) return
      if (!fs.statSync(realDir).isDirectory()) return
      if (/[/\\]node_modules(?:[/\\]|$)/i.test(realDir)) return
      const dirKey = pathVisitKey(realDir)
      if (visitedDirs.has(dirKey)) return
      visitedDirs.add(dirKey)
      ents = fs.readdirSync(realDir, { withFileTypes: true })
    } catch {
      return
    }
    for (const ent of ents) {
      if (files.length >= maxFiles) break
      const name = ent.name
      if (!name || PLUGIN_SKIP_DIRS.has(name)) continue
      if (DOC_FILE_SKIP_RE.test(name) || CREDENTIAL_BASENAME_SKIP_RE.test(name)) continue
      const full = path.join(dir, name)
      const resolved = resolveSafeTraversalEntry(full, ent, {
        skipDirs: PLUGIN_SKIP_DIRS,
        skipDocFiles: true,
      })
      if (!resolved) continue
      if (resolved.kind === 'dir') {
        walk(resolved.path, depth + 1)
      } else if (
        resolved.kind === 'file'
        && PLUGIN_DATA_EXT_RE.test(name)
        && PLUGIN_DATA_EXT_RE.test(path.basename(resolved.realPath))
      ) {
        const fileKey = pathVisitKey(resolved.realPath)
        if (!seen.has(fileKey)) {
          seen.add(fileKey)
          files.push(resolved.realPath)
        }
      }
    }
  }
  for (const r of rootDirs) walk(r, 0)
  return files
}

export async function probeLocalOllamaEmbedding({
  endpoint = '',
  timeoutMs = 350,
  fetchImpl = fetch,
} = {}) {
  const rawBase = String(
    endpoint
    || (process.env && process.env.DSH_CHIEF_OLLAMA_URL)
    || 'http://127.0.0.1:11434',
  ).trim().replace(/\/+$/, '')
  if (!rawBase || typeof fetchImpl !== 'function') {
    return { online: false, endpoint: rawBase, models: [], recommendedModel: '' }
  }
  const ac = new AbortController()
  const timer = setTimeout(() => { try { ac.abort() } catch {} }, Math.max(120, Math.min(3000, Number(timeoutMs) || 350)))
  timer.unref?.()
  try {
    const res = await fetchImpl(`${rawBase}/api/tags`, {
      method: 'GET',
      headers: { accept: 'application/json' },
      signal: ac.signal,
    })
    if (!res || !res.ok) return { online: false, endpoint: rawBase, models: [], recommendedModel: '' }
    const data = await res.json().catch(() => null)
    const rows = data && Array.isArray(data.models) ? data.models : []
    const allNames = rows.map(m => String((m && (m.name || m.model)) || '').trim()).filter(Boolean)
    const embedModels = allNames.filter(n => /embed|bge|minilm|nomic|mxbai|gte|e5/i.test(n))
    return {
      online: true,
      endpoint: rawBase,
      models: embedModels,
      recommendedModel: embedModels[0] || '',
    }
  } catch {
    return { online: false, endpoint: rawBase, models: [], recommendedModel: '' }
  } finally {
    clearTimeout(timer)
  }
}

function cosineSimilarityUnit(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || !vecA.length || vecA.length !== vecB.length) return 0
  let dot = 0
  let normA = 0
  let normB = 0
  for (let i = 0; i < vecA.length; i += 1) {
    const a = Number(vecA[i]) || 0
    const b = Number(vecB[i]) || 0
    dot += a * b
    normA += a * a
    normB += b * b
  }
  if (normA <= 0 || normB <= 0) return 0
  const cos = dot / (Math.sqrt(normA) * Math.sqrt(normB))
  return Math.max(0, Math.min(1, cos))
}

export async function computeLocalEmbeddingScores({
  endpoint = '',
  model = '',
  query = '',
  texts = [],
  timeoutMs = 1800,
  fetchImpl = fetch,
} = {}) {
  const cleanQ = String(query || '').trim()
  const docs = (Array.isArray(texts) ? texts : []).map(t => String(t || '').trim().slice(0, 800)).filter(Boolean).slice(0, 48)
  const base = String(
    endpoint
    || (process.env && process.env.DSH_CHIEF_OLLAMA_URL)
    || 'http://127.0.0.1:11434',
  ).trim().replace(/\/+$/, '')
  const effModel = String(model || 'nomic-embed-text').trim()
  if (!cleanQ || !docs.length || !base || !effModel || typeof fetchImpl !== 'function') {
    return { ok: false, error: 'invalid_local_embedding_input', scores: [] }
  }
  const ac = new AbortController()
  const timer = setTimeout(() => { try { ac.abort() } catch {} }, Math.max(300, Math.min(8000, Number(timeoutMs) || 1800)))
  timer.unref?.()
  try {
    const res = await fetchImpl(`${base}/api/embed`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ model: effModel, input: [cleanQ, ...docs] }),
      signal: ac.signal,
    })
    if (!res || !res.ok) {
      return { ok: false, error: `ollama_http_${res ? res.status : 'error'}`, scores: [] }
    }
    const data = await res.json().catch(() => null)
    const embs = data && Array.isArray(data.embeddings) ? data.embeddings : []
    if (embs.length < docs.length + 1) {
      return { ok: false, error: 'incomplete_embeddings', scores: [] }
    }
    const qVec = embs[0]
    const scores = docs.map((_, idx) => Number(cosineSimilarityUnit(qVec, embs[idx + 1]).toFixed(4)))
    return { ok: true, model: effModel, scores }
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err || 'ollama_unreachable'), scores: [] }
  } finally {
    clearTimeout(timer)
  }
}

export async function discoverLocalMemorySources({ cordisProviders = [], probeLocalVector = true } = {}) {
  const sources = []
  const builtinDir = defaultChiefMemoryDir()
  const builtinItems = listBuiltinMemoryItems(builtinDir)
  sources.push({
    id: 'builtin-md',
    kind: 'builtin-md',
    slot: 'memory',
    pluginSlot: 'memory',
    importable: false,
    title: '自带记事本',
    badge: '开箱即用',
    subtitle: builtinItems.length > 0 ? `已记住 ${builtinItems.length} 条 · 纯文本随时改` : '零配置秒用 · 存为透明 MEMORY.md',
    available: true,
    count: builtinItems.length,
    memoryPath: defaultChiefMemoryFile(builtinDir),
    applyPatch: {
      enabled: true,
      memorySlot: { enabled: true, kind: 'builtin-md', label: '自带记事本', vaultPath: '' },
    },
  })

  // Probe generic local/configured MCP memory server; ONLY show card when actually reachable (never show stale host-specific offline card on fresh machines)
  const probeEndpoint = (process.env && typeof process.env.DSH_CHIEF_MCP_MEMORY_URL === 'string' && process.env.DSH_CHIEF_MCP_MEMORY_URL.trim())
    ? process.env.DSH_CHIEF_MCP_MEMORY_URL.trim()
    : 'http://127.0.0.1:8765/mcp'
  let mcpOnline = false
  if (probeEndpoint) {
    try {
      const ac = new AbortController()
      const timer = setTimeout(() => { try { ac.abort() } catch {} }, 400)
      timer.unref?.()
      try {
        const r = await fetch(probeEndpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 99999,
            method: 'initialize',
            params: { protocolVersion: MCP_PROTOCOL_VERSION, capabilities: {}, clientInfo: MCP_CLIENT_INFO },
          }),
          signal: ac.signal,
        })
        mcpOnline = r.ok || r.status === 200 || r.status === 202
      } finally {
        clearTimeout(timer)
      }
    } catch {}
  }
  if (mcpOnline) {
    sources.push({
      id: 'mcp-memory-local',
      kind: 'mcp-http',
      slot: 'memory',
      pluginSlot: 'memory',
      importable: false,
      title: 'MCP 记忆服务',
      badge: '在线',
      subtitle: '已检测到兼容 MCP 记忆服务，点击即可共享记忆',
      available: true,
      endpoint: probeEndpoint,
      applyPatch: {
        enabled: true,
        memorySlot: { enabled: true, kind: 'mcp-http', label: 'MCP 记忆服务', endpoint: probeEndpoint },
      },
    })
  }

  if (probeLocalVector !== false) {
    const ollama = await probeLocalOllamaEmbedding({ timeoutMs: 350 })
    if (ollama.online && ollama.recommendedModel) {
      sources.push({
        id: 'local-ollama-embed',
        kind: 'local-vector',
        slot: 'memory',
        pluginSlot: 'memory',
        importable: false,
        title: '本地 Ollama 零 Key 向量',
        badge: '免 Key 在线',
        subtitle: `已检测到 ${ollama.recommendedModel}，可作为检索语义加权辅助`,
        available: true,
        endpoint: ollama.endpoint,
        model: ollama.recommendedModel,
      })
    }
  }

  // Scan personal open Markdown memory directories only (never scrape node_modules or plugin docs)
  const home = os.homedir()
  const dirCandidates = [
    { id: 'local-mnemon-runtime', title: 'Mnemon 个人记忆文件', rel: path.join(home, '.mnemon', 'runtime') },
    { id: 'local-openclaw-ws', title: 'OpenClaw 本地记忆', rel: path.join(home, '.openclaw', 'workspace') },
    { id: 'local-openclaw-mem', title: 'OpenClaw 记忆目录', rel: path.join(home, '.openclaw', 'memory') },
  ]
  for (const cand of dirCandidates) {
    try {
      if (!fs.existsSync(cand.rel) || !fs.statSync(cand.rel).isDirectory()) continue
      const mdFiles = collectMarkdownFiles(cand.rel)
      if (!mdFiles.length) continue
      sources.push({
        id: cand.id,
        kind: 'markdown-vault',
        slot: 'memory',
        pluginSlot: 'memory',
        importable: true,
        title: cand.title,
        badge: `发现 ${mdFiles.length} 份笔记`,
        subtitle: '只读共享给助手，绝不改动原文件',
        available: true,
        fileCount: mdFiles.length,
        vaultPath: cand.rel,
        applyPatch: {
          enabled: true,
          memorySlot: { enabled: true, kind: 'markdown-vault', label: cand.title, vaultPath: cand.rel },
        },
      })
    } catch {}
  }

  for (const cp of (Array.isArray(cordisProviders) ? cordisProviders : [])) {
    if (!cp || !cp.id) continue
    sources.push({
      id: `cordis:${cp.id}`,
      kind: 'cordis',
      slot: cp.slot || 'memory',
      pluginSlot: cp.slot || 'memory',
      importable: false,
      title: cp.label || cp.id,
      badge: cp.slot === 'mood' ? '情感/心境插件' : 'DSH 记忆插件',
      subtitle: '已注册的 DSH 扩展接口，点一下即可直连',
      available: true,
      cordisProviderId: cp.id,
      applyPatch: cp.slot === 'mood'
        ? { enabled: true, moodSlot: { enabled: true, kind: 'cordis', label: cp.label || cp.id, cordisProviderId: cp.id } }
        : { enabled: true, memorySlot: { enabled: true, kind: 'cordis', label: cp.label || cp.id, cordisProviderId: cp.id } },
    })
  }

  return sources
}

function extractImportCandidatesFromJson(rawObj, out = [], depth = 0) {
  if (depth > 4 || out.length >= 120 || rawObj == null) return out
  if (typeof rawObj === 'string') {
    const clean = rawObj.replace(/[\r\n]+/g, ' ').trim()
    if (clean.length >= 8 && clean.length <= 360) out.push(clean)
    return out
  }
  if (Array.isArray(rawObj)) {
    for (const item of rawObj.slice(0, 80)) extractImportCandidatesFromJson(item, out, depth + 1)
    return out
  }
  if (typeof rawObj === 'object') {
    const preferredKeys = ['text', 'content', 'memory', 'summary', 'fact', 'note', 'preference', 'rule', 'description', 'title']
    let matchedKey = false
    for (const k of preferredKeys) {
      if (typeof rawObj[k] === 'string' && rawObj[k].trim().length >= 8) {
        out.push(rawObj[k].replace(/[\r\n]+/g, ' ').trim())
        matchedKey = true
        break
      }
    }
    if (!matchedKey) {
      for (const v of Object.values(rawObj)) {
        if (v && (typeof v === 'object' || Array.isArray(v))) {
          extractImportCandidatesFromJson(v, out, depth + 1)
        }
      }
    }
  }
  return out
}

function extractImportCandidatesFromText(rawText) {
  const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n')
  const out = []
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('>') || trimmed.startsWith('```')) continue
    const bullet = trimmed.match(/^[-*]\s+(?:\[[^\]]+\]\s*)?(.+)$/)
    const cand = bullet ? bullet[1].trim() : (trimmed.length >= 12 && !/^[\[{]/.test(trimmed) ? trimmed : '')
    if (cand && cand.length >= 6 && !PLUGIN_IMPORT_NOISE_RE.test(cand)) {
      out.push(cand)
    }
  }
  return out
}

export async function importMemoriesFromSource(sourceSpec = {}, targetDir = '', {
  maxItems = 60,
  halfLifeDays = 21,
  cordisProviders = [],
} = {}) {
  const src = sourceSpec && typeof sourceSpec === 'object' ? sourceSpec : {}
  const dir = (typeof targetDir === 'string' && targetDir.trim()) ? targetDir.trim() : defaultChiefMemoryDir()
  const cap = Math.max(1, Math.min(120, Number(maxItems) || 60))
  const sourceLabel = clamp(src.title || src.pluginName || src.kind || '外部记忆插件', 60)
  const rawCandidates = []
  let scannedFiles = 0

  if (src.kind === 'mcp-http' && src.endpoint) {
    try {
      const ac = new AbortController()
      const timer = setTimeout(() => { try { ac.abort() } catch {} }, 4000)
      timer.unref?.()
      try {
        const res = await mcpPrefetch({ endpoint: src.endpoint, label: sourceLabel }, { query: '偏好 规矩 决策 习惯 记忆', topK: 20, signal: ac.signal })
        for (const it of (res.items || [])) {
          if (it && (it.preview || it.title)) rawCandidates.push(String(it.preview || it.title))
        }
      } finally {
        clearTimeout(timer)
      }
    } catch {}
  } else if (src.kind === 'cordis' && src.cordisProviderId) {
    const prov = (Array.isArray(cordisProviders) ? cordisProviders : []).find(p => p && p.id === src.cordisProviderId)
    if (prov && typeof prov.prefetch === 'function') {
      try {
        const res = await prov.prefetch({ query: '偏好 规矩 决策 习惯 情感', topK: 20 }, new AbortController().signal)
        for (const it of (res?.items || [])) {
          if (it && (it.preview || it.title)) rawCandidates.push(String(it.preview || it.title))
        }
      } catch {}
    }
  }

  const dirsToScan = []
  const candPaths = []
  if (typeof src.vaultPath === 'string' && src.vaultPath.trim()) candPaths.push(src.vaultPath.trim())
  if (Array.isArray(src.dataPaths)) {
    for (const dp of src.dataPaths) {
      if (typeof dp === 'string' && dp.trim()) candPaths.push(dp.trim())
    }
  }
  for (const cp of candPaths) {
    if (isUnsafeLocalVaultPath(cp)) {
      return { ok: false, error: '导入目录命中系统/凭据受限路径，已安全拒绝读取' }
    }
    dirsToScan.push(cp)
  }
  const files = collectPluginReadableFiles(dirsToScan, 36)
  scannedFiles = files.length
  for (const file of files) {
    if (rawCandidates.length >= cap * 2) break
    let raw = ''
    try {
      const fd = fs.openSync(file, 'r')
      try {
        const buf = Buffer.allocUnsafe(MD_MAX_FILE_BYTES)
        const n = fs.readSync(fd, buf, 0, MD_MAX_FILE_BYTES, 0)
        raw = buf.toString('utf8', 0, n)
      } finally {
        fs.closeSync(fd)
      }
    } catch {
      continue
    }
    if (/\.json$/i.test(file)) {
      try {
        extractImportCandidatesFromJson(JSON.parse(raw), rawCandidates)
      } catch {}
    } else {
      rawCandidates.push(...extractImportCandidatesFromText(raw))
    }
  }

  let importedCount = 0
  let skippedDuplicates = 0
  const seenLocal = new Set()
  const defaultCat = (src.pluginSlot === 'mood' || src.slot === 'mood') ? 'bond' : ''

  for (const cand of rawCandidates) {
    if (importedCount >= cap) break
    const scrubbed = clamp(scrubExternalMemoryText(String(cand || '').replace(/[\r\n]+/g, ' ')), 340)
    if (!scrubbed || scrubbed.length < 6 || PLUGIN_IMPORT_NOISE_RE.test(scrubbed)) continue
    const norm = scrubbed.toLowerCase()
    if (seenLocal.has(norm)) continue
    seenLocal.add(norm)
    const inferredCat = inferMemoryCategory(scrubbed)
    const cat = defaultCat && inferredCat === 'preference' ? 'bond' : inferredCat
    const addRes = addBuiltinMemoryItem(scrubbed, dir, { category: cat, halfLifeDays })
    if (addRes && addRes.ok) {
      if (addRes.deduplicated) skippedDuplicates += 1
      else importedCount += 1
    }
  }

  return {
    ok: true,
    sourceLabel,
    scannedFiles,
    importedCount,
    skippedDuplicates,
    items: listBuiltinMemoryItems(dir, { halfLifeDays }),
    memoryPath: defaultChiefMemoryFile(dir),
  }
}
