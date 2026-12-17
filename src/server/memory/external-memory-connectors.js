/**
 * external-memory-connectors.js — 助手专属三大零依赖通用连接器
 *
 * 【核心职责】
 *   1. `mcp-http`：纯原生 fetch 实现 MCP Streamable HTTP (JSON-RPC 2.0 + SSE)，自动发现并匹配读写/撤回工具。
 *   2. `chief-http`：极简 2+3 接口开放 HTTP 协议（/prefetch, /sync, /health, /pre-compress, /dream, /retract），通吃自建记忆与情感状态机。
 *   3. `markdown-vault`：纯 node:fs 本地目录只读扫描 + 中英双语 2-gram/词元相关性打分，零写入、零外部依赖。
 *
 * 【边界约定】
 *   - 仅单向依赖 `node:fs`、`node:path` 与 `./state-schema.js`；
 *   - 严禁导入 `node:child_process`、严禁反向导入 `chief-state.js` / `index.js`；
 *   - 所有外发文本强制经过 `scrubExternalMemoryText` 脱敏。
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { clamp, scrubExternalMemoryText, isAllowedCredentialEnvName, isUnsafeLocalVaultPath } from '../core/state-schema.js'
import {
  normalizeProjectKeyInput,
  computeLegacyProjectKeyAliases,
  normalizeMemoryOrigin,
  normalizeEvidenceLevel,
  canOriginOverwrite,
  sanitizeOriginPin,
  isTrustedForReuse,
  normalizeMemoryStatus,
  normalizeMemorySlot,
  normalizeConsolidatedFrom,
  inferTtlCategory,
  normalizeImportance,
  computeTypedMemoryLifecycle,
  computeDecayedHitCount,
} from './memory-lifecycle.js'
import {
  writeSourceEvidence,
  readSourceEvidence,
  loadOrRebuildDerivedIndex,
  markDerivedIndexDirty,
  fuseAndRerankCandidates,
} from './memory-retrieval.js'

const MCP_PROTOCOL_VERSION = '2024-11-05'
const MCP_CACHE_TTL_MS = 60_000
const MCP_CLIENT_INFO = { name: 'dsh-chief', version: '2.6.0' }
export const MAX_MEMORY_INDEX_LINES = 200
const mcpSessionCache = new Map()
let rpcSeq = 1

export function buildAuthHeaders(slotCfg = {}) {
  const headers = {}
  let token = ''
  const envName = typeof slotCfg.authEnvVar === 'string' ? slotCfg.authEnvVar.trim() : ''
  if (envName && isAllowedCredentialEnvName(envName) && process.env && typeof process.env[envName] === 'string' && process.env[envName].trim()) {
    token = process.env[envName].trim()
  } else if (typeof slotCfg.authToken === 'string' && slotCfg.authToken.trim()) {
    token = slotCfg.authToken.trim()
  }
  if (token) {
    headers.authorization = /^(?:Bearer|Token)\s+/i.test(token) ? token : `Bearer ${token}`
  }
  return headers
}

function mcpCacheKey(endpoint, headers = {}) {
  const auth = headers.authorization || ''
  return `${endpoint}::${auth.slice(0, 24)}`
}

export function clearMcpSessionCache(endpoint = '') {
  if (!endpoint) {
    mcpSessionCache.clear()
    return
  }
  for (const k of mcpSessionCache.keys()) {
    if (k.startsWith(endpoint + '::')) mcpSessionCache.delete(k)
  }
}

function parseSseJsonRpcResponse(rawText, expectedId) {
  const lines = String(rawText || '').split(/\r?\n/)
  let lastValid = null
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('data:')) continue
    const dataPart = trimmed.slice(5).trim()
    if (!dataPart || dataPart === '[DONE]') continue
    try {
      const obj = JSON.parse(dataPart)
      if (obj && typeof obj === 'object') {
        lastValid = obj
        if (expectedId !== undefined && obj.id === expectedId) return obj
      }
    } catch {}
  }
  return lastValid
}

async function mcpJsonRpc(endpoint, method, params = {}, { headers = {}, mcpSessionId = '', signal, isNotification = false } = {}) {
  const id = isNotification ? undefined : (rpcSeq += 1)
  const payload = isNotification
    ? { jsonrpc: '2.0', method, params }
    : { jsonrpc: '2.0', id, method, params }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      ...headers,
      ...(mcpSessionId ? { 'mcp-session-id': mcpSessionId } : {}),
    },
    body: JSON.stringify(payload),
    signal,
  })

  const respSessionId = res.headers.get('mcp-session-id') || mcpSessionId || ''
  if (!res.ok) {
    const errTxt = await res.text().catch(() => '')
    const err = new Error(`MCP HTTP ${res.status}: ${clamp(errTxt || res.statusText || 'request failed', 160)}`)
    err.httpStatus = res.status
    err.mcpSessionId = respSessionId
    throw err
  }

  if (isNotification || res.status === 202 || res.status === 204) {
    return { ok: true, mcpSessionId: respSessionId, result: null }
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase()
  const rawText = await res.text()
  if (!rawText.trim()) {
    return { ok: true, mcpSessionId: respSessionId, result: null }
  }

  let msg = null
  if (contentType.includes('text/event-stream') || /^\s*(?:event:|data:)/m.test(rawText)) {
    msg = parseSseJsonRpcResponse(rawText, id)
  } else {
    try {
      msg = JSON.parse(rawText)
    } catch {
      msg = parseSseJsonRpcResponse(rawText, id)
    }
  }
  if (!msg || typeof msg !== 'object') {
    throw new Error('MCP returned invalid JSON-RPC payload')
  }
  if (msg.error) {
    const errMsg = typeof msg.error === 'string' ? msg.error : (msg.error.message || JSON.stringify(msg.error))
    const err = new Error(`MCP RPC error: ${clamp(errMsg, 180)}`)
    err.rpcCode = msg.error.code
    err.mcpSessionId = respSessionId
    throw err
  }
  return { ok: true, mcpSessionId: respSessionId, result: msg.result }
}

async function ensureMcpSessionAndTools(slotCfg, signal, { forceRefresh = false } = {}) {
  const endpoint = typeof slotCfg.endpoint === 'string' ? slotCfg.endpoint.trim() : ''
  if (!endpoint) throw new Error('MCP endpoint is empty')
  const headers = buildAuthHeaders(slotCfg)
  const key = mcpCacheKey(endpoint, headers)
  const cached = mcpSessionCache.get(key)
  if (!forceRefresh && cached && cached.tools && (Date.now() - cached.at < MCP_CACHE_TTL_MS)) {
    return { endpoint, headers, key, ...cached }
  }

  const initRes = await mcpJsonRpc(endpoint, 'initialize', {
    protocolVersion: MCP_PROTOCOL_VERSION,
    capabilities: {},
    clientInfo: MCP_CLIENT_INFO,
  }, { headers, signal })

  const mcpSessionId = initRes.mcpSessionId || ''
  try {
    await mcpJsonRpc(endpoint, 'notifications/initialized', {}, {
      headers,
      mcpSessionId,
      signal,
      isNotification: true,
    })
  } catch {}

  const listRes = await mcpJsonRpc(endpoint, 'tools/list', {}, {
    headers,
    mcpSessionId,
    signal,
  })
  const tools = Array.isArray(listRes.result && listRes.result.tools) ? listRes.result.tools : []
  const entry = {
    mcpSessionId: listRes.mcpSessionId || mcpSessionId,
    tools,
    at: Date.now(),
  }
  mcpSessionCache.set(key, entry)
  return { endpoint, headers, key, ...entry }
}

async function callMcpToolWithAutoReconnect(slotCfg, toolName, args, signal) {
  let sess = await ensureMcpSessionAndTools(slotCfg, signal)
  try {
    return await mcpJsonRpc(sess.endpoint, 'tools/call', {
      name: toolName,
      arguments: args,
    }, {
      headers: sess.headers,
      mcpSessionId: sess.mcpSessionId,
      signal,
    })
  } catch (err) {
    if (err && (err.httpStatus === 404 || err.httpStatus === 400 || /session/i.test(String(err.message || '')))) {
      clearMcpSessionCache(sess.endpoint)
      sess = await ensureMcpSessionAndTools(slotCfg, signal, { forceRefresh: true })
      return await mcpJsonRpc(sess.endpoint, 'tools/call', {
        name: toolName,
        arguments: args,
      }, {
        headers: sess.headers,
        mcpSessionId: sess.mcpSessionId,
        signal,
      })
    }
    throw err
  }
}

export function resolveMcpTools(tools = [], slotCfg = {}) {
  const list = Array.isArray(tools) ? tools.filter(t => t && typeof t.name === 'string') : []
  const byName = new Map(list.map(t => [t.name, t]))

  const pickByPriority = (explicitName, exactList, fallbackRe) => {
    const clean = typeof explicitName === 'string' ? explicitName.trim() : ''
    if (clean && byName.has(clean)) return byName.get(clean)
    if (clean) return { name: clean, inputSchema: null }
    for (const candidate of exactList) {
      if (byName.has(candidate)) return byName.get(candidate)
    }
    return list.find(t => fallbackRe.test(t.name)) || null
  }

  return {
    searchTool: pickByPriority(
      slotCfg.searchTool,
      ['memory_search', 'search_memories', 'memory_recall', 'recall', 'memory_context', 'query_memories'],
      /(?:memory|mem).*(?:search|recall|query|context)|^(?:search|recall)/i,
    ),
    writeTool: pickByPriority(
      slotCfg.writeTool,
      ['memory_propose', 'memory_save', 'add_memory', 'remember', 'store_memory', 'save_memory'],
      /(?:memory|mem).*(?:propose|save|add|write|store)|^(?:remember|add_memory)/i,
    ),
    retractTool: pickByPriority(
      slotCfg.retractTool,
      ['memory_forget', 'delete_memory', 'forget', 'remove_memory'],
      /(?:memory|mem).*(?:forget|delete|remove)|^(?:forget)/i,
    ),
  }
}

function buildSearchToolArgs(toolDef, { query, topK, projectKey, sessionId }) {
  const props = (toolDef && toolDef.inputSchema && toolDef.inputSchema.properties) || null
  if (!props || typeof props !== 'object' || Object.keys(props).length === 0) {
    return {
      query,
      limit: topK,
      ...(projectKey ? { project: projectKey } : {}),
    }
  }
  const args = {}
  if ('query' in props) args.query = query
  else if ('q' in props) args.q = query
  else if ('text' in props) args.text = query
  else if ('input' in props) args.input = query
  else args.query = query

  if ('limit' in props) args.limit = topK
  else if ('top_k' in props) args.top_k = topK
  else if ('topK' in props) args.topK = topK
  else if ('k' in props) args.k = topK

  if ('project' in props && projectKey) args.project = projectKey
  if ('session_id' in props && sessionId) args.session_id = sessionId
  if ('sessionId' in props && sessionId) args.sessionId = sessionId
  return args
}

function buildWriteToolArgs(toolDef, { content, projectKey, sessionId, turnKind }) {
  const props = (toolDef && toolDef.inputSchema && toolDef.inputSchema.properties) || null
  const isPropose = toolDef && /propose/i.test(toolDef.name || '')
  if (!props || typeof props !== 'object' || Object.keys(props).length === 0) {
    return {
      content,
      kind: 'fact',
      scope: projectKey ? 'project' : 'global',
      ...(projectKey ? { project: projectKey } : {}),
      source: 'dsh-chief',
    }
  }
  const args = {}
  if ('content' in props) args.content = content
  else if ('text' in props) args.text = content
  else if ('memory' in props) args.memory = content
  else if ('fact' in props) args.fact = content
  else args.content = content

  if ('kind' in props) {
    const allowed = Array.isArray(props.kind.enum) ? props.kind.enum : []
    args.kind = allowed.includes('fact') ? 'fact' : (allowed[0] || 'fact')
  }
  if ('scope' in props) {
    const allowed = Array.isArray(props.scope.enum) ? props.scope.enum : []
    const preferred = projectKey ? 'project' : 'global'
    args.scope = allowed.length ? (allowed.includes(preferred) ? preferred : allowed[0]) : preferred
  }
  if ('project' in props && projectKey) args.project = projectKey
  if ('source' in props) args.source = 'dsh-chief'
  if ('source_id' in props && sessionId) args.source_id = String(sessionId).slice(0, 120)
  if ('approved' in props && !isPropose) args.approved = true
  if ('confidence' in props) args.confidence = turnKind === 'lead_summary' ? 0.75 : 0.9
  return args
}

function buildRetractToolArgs(toolDef, { id, sessionId }) {
  const props = (toolDef && toolDef.inputSchema && toolDef.inputSchema.properties) || null
  if (!props || typeof props !== 'object') return { id }
  const args = {}
  if ('id' in props) args.id = id
  else if ('memory_id' in props) args.memory_id = id
  else if ('memoryId' in props) args.memoryId = id
  else args.id = id
  if ('reason' in props) args.reason = 'retracted by chief operator'
  if ('session_id' in props && sessionId) args.session_id = sessionId
  return args
}

function normalizeEvidenceTag(raw) {
  const s = String(raw || '').trim().toLowerCase()
  if (s === 'observed' || s === 'direct' || s === 'verified' || s === 'fact') return 'observed'
  if (s === 'inferred' || s === 'candidate' || s === 'guess' || s === 'hypothesis') return 'inferred'
  return 'recorded'
}

function normalizeExternalItems(rawItems, fallbackSource = '') {
  if (!Array.isArray(rawItems)) return []
  const out = []
  for (const row of rawItems) {
    if (!row) continue
    if (typeof row === 'string') {
      const text = row.trim()
      if (!text) continue
      out.push({
        id: '',
        title: clamp(text, 48),
        preview: clamp(text, 240),
        evidence: 'recorded',
        source: fallbackSource,
        score: undefined,
      })
      continue
    }
    if (typeof row !== 'object') continue
    const preview = clamp(row.preview || row.content || row.text || row.summary || row.memory || '', 260)
    if (!preview) continue
    const evidence = normalizeEvidenceTag(row.evidence || row.status || row.kind)
    out.push({
      id: typeof row.id === 'string' ? row.id.slice(0, 80) : (typeof row.memory_id === 'string' ? row.memory_id.slice(0, 80) : ''),
      title: clamp(row.title || row.slot || row.kind || preview, 56),
      preview,
      evidence,
      source: clamp(row.source || row.project || fallbackSource || '', 60),
      score: Number.isFinite(Number(row.score)) ? Number(row.score) : undefined,
    })
  }
  return out
}

function parseMcpToolCallResult(result, sourceLabel = 'mcp') {
  if (!result || typeof result !== 'object') return { promptText: '', items: [] }
  if (result.isError) {
    const errTxt = Array.isArray(result.content)
      ? result.content.map(c => (c && c.text) || '').join(' ').trim()
      : ''
    throw new Error(errTxt || 'MCP tool returned isError=true')
  }
  const chunks = []
  if (Array.isArray(result.content)) {
    for (const part of result.content) {
      if (part && part.type === 'text' && typeof part.text === 'string' && part.text.trim()) {
        chunks.push(part.text.trim())
      }
    }
  }
  const combinedText = chunks.join('\n').trim()
  if (!combinedText) return { promptText: '', items: [] }

  try {
    const parsed = JSON.parse(combinedText)
    if (Array.isArray(parsed)) {
      const items = normalizeExternalItems(parsed, sourceLabel)
      return { promptText: '', items }
    }
    if (parsed && typeof parsed === 'object') {
      const list = parsed.items || parsed.memories || parsed.results || parsed.hits || parsed.data || null
      if (Array.isArray(list)) {
        const items = normalizeExternalItems(list, sourceLabel)
        return {
          promptText: typeof parsed.promptText === 'string' ? parsed.promptText.trim() : '',
          items,
        }
      }
      if (typeof parsed.content === 'string' || typeof parsed.text === 'string' || typeof parsed.summary === 'string') {
        const items = normalizeExternalItems([parsed], sourceLabel)
        return { promptText: '', items }
      }
    }
  } catch {}

  const items = [{
    id: '',
    title: sourceLabel,
    preview: clamp(combinedText, 280),
    evidence: 'recorded',
    source: sourceLabel,
  }]
  return { promptText: combinedText, items }
}

export async function mcpPrefetch(slotCfg, { query, sessionId, projectKey, topK, signal }) {
  const sess = await ensureMcpSessionAndTools(slotCfg, signal)
  const resolved = resolveMcpTools(sess.tools, slotCfg)
  if (!resolved.searchTool) {
    throw new Error('MCP server exposes no memory search/recall tool')
  }
  const args = buildSearchToolArgs(resolved.searchTool, { query, topK, projectKey, sessionId })
  const callRes = await callMcpToolWithAutoReconnect(slotCfg, resolved.searchTool.name, args, signal)
  const parsed = parseMcpToolCallResult(callRes.result, slotCfg.label || resolved.searchTool.name)
  return {
    ...parsed,
    providerLabel: slotCfg.label || 'MCP Memory',
    toolUsed: resolved.searchTool.name,
  }
}

export async function mcpSyncTurn(slotCfg, { userText, chiefReply, sessionId, projectKey, turnKind, signal }) {
  const sess = await ensureMcpSessionAndTools(slotCfg, signal)
  const resolved = resolveMcpTools(sess.tools, slotCfg)
  if (!resolved.writeTool) {
    return { skipped: 'no-write-tool' }
  }
  const cleanUser = clamp(scrubExternalMemoryText(userText), 420)
  const cleanReply = clamp(scrubExternalMemoryText(chiefReply), 700)
  if (!cleanUser && !cleanReply) return { skipped: 'empty' }
  const content = turnKind === 'lead_summary'
    ? `[主对话摘要] ${cleanUser} → ${cleanReply}`
    : `[助手对话] 问：${cleanUser}\n答：${cleanReply}`
  const args = buildWriteToolArgs(resolved.writeTool, { content, projectKey, sessionId, turnKind })
  const callRes = await callMcpToolWithAutoReconnect(slotCfg, resolved.writeTool.name, args, signal)
  let writtenIds = []
  try {
    const parsed = JSON.parse((callRes.result?.content?.[0]?.text) || '{}')
    if (parsed && typeof parsed.id === 'string' && parsed.id) writtenIds = [parsed.id]
  } catch {}
  return { ok: true, toolUsed: resolved.writeTool.name, writtenIds }
}

export async function mcpRetract(slotCfg, { ids = [], sessionId, signal }) {
  const sess = await ensureMcpSessionAndTools(slotCfg, signal)
  const resolved = resolveMcpTools(sess.tools, slotCfg)
  if (!resolved.retractTool) return { ok: false, error: '当前 MCP 未提供记忆撤回/遗忘工具' }
  const deleted = []
  for (const rawId of ids.slice(0, 10)) {
    const id = String(rawId || '').trim()
    if (!id) continue
    const args = buildRetractToolArgs(resolved.retractTool, { id, sessionId })
    await callMcpToolWithAutoReconnect(slotCfg, resolved.retractTool.name, args, signal)
    deleted.push(id)
  }
  return { ok: true, deleted }
}

export async function mcpProbe(slotCfg, { testQuery = '当前项目记忆', projectKey = '', sessionId = '', signal }) {
  const t0 = Date.now()
  const sess = await ensureMcpSessionAndTools(slotCfg, signal, { forceRefresh: true })
  const resolved = resolveMcpTools(sess.tools, slotCfg)
  let recallRes = { items: [], promptText: '' }
  if (resolved.searchTool && testQuery) {
    const args = buildSearchToolArgs(resolved.searchTool, { query: testQuery, topK: 4, projectKey, sessionId })
    const callRes = await callMcpToolWithAutoReconnect(slotCfg, resolved.searchTool.name, args, signal)
    recallRes = parseMcpToolCallResult(callRes.result, slotCfg.label || resolved.searchTool.name)
  }
  return {
    ok: true,
    kind: 'mcp-http',
    latencyMs: Date.now() - t0,
    tools: sess.tools.map(t => t.name),
    selectedTools: {
      search: resolved.searchTool ? resolved.searchTool.name : '',
      write: resolved.writeTool ? resolved.writeTool.name : '',
      retract: resolved.retractTool ? resolved.retractTool.name : '',
    },
    items: recallRes.items || [],
    promptText: recallRes.promptText || '',
  }
}

/* ------------------------------------------------------------------ chief-http */

export async function httpPostJson(url, payload, { headers = {}, signal } = {}) {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      ...headers,
    },
    body: JSON.stringify(payload),
    signal,
  })
  if (!res.ok) {
    const errTxt = await res.text().catch(() => '')
    const err = new Error(`HTTP ${res.status}: ${clamp(errTxt || res.statusText || 'failed', 160)}`)
    err.httpStatus = res.status
    throw err
  }
  const raw = await res.text()
  if (!raw.trim()) return {}
  return JSON.parse(raw)
}

export async function chiefHttpPrefetch(slotCfg, slotName, { query, sessionId, workspaceCwd, projectKey, reasonKind, isWorkMode, charBudget, topK, signal }) {
  const base = typeof slotCfg.endpoint === 'string' ? slotCfg.endpoint.replace(/\/+$/, '') : ''
  if (!base) throw new Error('HTTP endpoint is empty')
  const headers = buildAuthHeaders(slotCfg)
  const data = await httpPostJson(`${base}/prefetch`, {
    apiVersion: 'dsh-chief.provider/v1',
    slot: slotName,
    query: scrubExternalMemoryText(query),
    sessionId,
    workspaceCwd,
    projectKey,
    reasonKind,
    mode: isWorkMode ? 'work' : 'chat',
    charBudget,
    topK,
  }, { headers, signal })

  const promptText = typeof data.promptText === 'string'
    ? data.promptText.trim()
    : (typeof data.text === 'string' ? data.text.trim() : (typeof data.content === 'string' ? data.content.trim() : ''))
  const items = normalizeExternalItems(data.items || data.memories || data.results || [], slotCfg.label || slotName)
  const uiBadge = data.uiBadge && typeof data.uiBadge === 'object' && typeof data.uiBadge.text === 'string' && data.uiBadge.text.trim()
    ? {
        glyph: typeof data.uiBadge.glyph === 'string' ? data.uiBadge.glyph.slice(0, 6) : '',
        text: clamp(data.uiBadge.text, 48),
        detail: clamp(data.uiBadge.detail || '', 180),
      }
    : null
  return {
    promptText,
    items,
    uiBadge,
    providerLabel: slotCfg.label || (slotName === 'mood' ? 'HTTP 心境槽' : 'HTTP 记忆槽'),
  }
}

export async function chiefHttpPostEvent(slotCfg, subPath, bodyPayload, signal) {
  const base = typeof slotCfg.endpoint === 'string' ? slotCfg.endpoint.replace(/\/+$/, '') : ''
  if (!base) return { skipped: 'no-endpoint' }
  const headers = buildAuthHeaders(slotCfg)
  try {
    return await httpPostJson(`${base}${subPath}`, {
      apiVersion: 'dsh-chief.provider/v1',
      ...bodyPayload,
    }, { headers, signal })
  } catch (err) {
    if (subPath !== '/sync' && err && (err.httpStatus === 404 || err.httpStatus === 405)) {
      return { skipped: 'unsupported' }
    }
    throw err
  }
}

export async function chiefHttpProbe(slotCfg, slotName, { testQuery = '当前项目记忆', projectKey = '', sessionId = '', signal }) {
  const base = typeof slotCfg.endpoint === 'string' ? slotCfg.endpoint.replace(/\/+$/, '') : ''
  if (!base) throw new Error('HTTP endpoint is empty')
  const headers = buildAuthHeaders(slotCfg)
  const t0 = Date.now()
  let healthOk = false
  let healthDetail = ''
  try {
    const hRes = await fetch(`${base}/health`, { method: 'GET', headers, signal })
    if (hRes.ok) {
      healthOk = true
      const txt = await hRes.text().catch(() => '')
      healthDetail = clamp(txt, 120)
    }
  } catch {}
  const pre = await chiefHttpPrefetch(slotCfg, slotName, {
    query: testQuery,
    sessionId,
    workspaceCwd: '',
    projectKey,
    reasonKind: 'ask_chat',
    isWorkMode: false,
    charBudget: slotName === 'mood' ? 400 : 1200,
    topK: 4,
    signal,
  })
  return {
    ok: true,
    kind: 'chief-http',
    latencyMs: Date.now() - t0,
    healthOk,
    healthDetail,
    items: pre.items || [],
    promptText: pre.promptText || '',
    uiBadge: pre.uiBadge || null,
  }
}

/* -------------------------------------------------------------- markdown-vault */

const MD_SKIP_DIRS = new Set(['node_modules', '.git', '.obsidian', 'private', '.trash', 'dist', 'build'])
const MD_ALLOW_DOT_DIRS = new Set(['.memory', '.openclaw'])
const PLUGIN_SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build'])
const MD_MAX_FILES = 120
const MD_MAX_FILE_BYTES = 64 * 1024
const MD_MAX_DEPTH = 3

const CREDENTIAL_BASENAME_SKIP_RE = /^(?:\.env(?:\..+)?|credentials\.json|secrets?\.(?:json|yaml|yml)|id_(?:rsa|ed25519|ecdsa)(?:\.pub)?)$/i

function pathVisitKey(p) {
  return process.platform === 'win32' ? p.toLowerCase() : p
}

function resolveSafeTraversalEntry(fullPath, ent, { skipDirs = MD_SKIP_DIRS, skipDocFiles = false, allowDotDirs = null } = {}) {
  let isSymlink = Boolean(ent && typeof ent.isSymbolicLink === 'function' && ent.isSymbolicLink())
  let realPath = ''
  try {
    realPath = path.resolve(fs.realpathSync(fullPath))
  } catch {
    return null
  }
  const normFull = path.resolve(fullPath)
  if (pathVisitKey(normFull) !== pathVisitKey(realPath)) isSymlink = true
  if (isUnsafeLocalVaultPath(realPath)) return null

  const realBase = path.basename(realPath)
  if (!realBase || CREDENTIAL_BASENAME_SKIP_RE.test(realBase)) return null
  if (isSymlink) {
    if (realBase.startsWith('.') && !(allowDotDirs && allowDotDirs.has(realBase))) return null
    if (skipDirs && skipDirs.has(realBase)) return null
  }

  let st = null
  try {
    st = fs.statSync(realPath)
  } catch {
    return null
  }
  if (st.isDirectory()) {
    if (skipDirs && skipDirs.has(realBase)) return null
    if (realBase === 'node_modules' || /[/\\]node_modules(?:[/\\]|$)/i.test(realPath)) return null
    return { kind: 'dir', path: fullPath, realPath }
  }
  if (st.isFile()) {
    if (skipDocFiles && DOC_FILE_SKIP_RE.test(realBase)) return null
    return { kind: 'file', path: fullPath, realPath }
  }
  return null
}

function collectMarkdownFiles(rootDir, depth = 0, out = [], state = null) {
  if (depth > MD_MAX_DEPTH || out.length >= MD_MAX_FILES) return out
  if (isUnsafeLocalVaultPath(rootDir)) return out
  let realRoot = ''
  try {
    realRoot = path.resolve(fs.realpathSync(rootDir))
  } catch {
    return out
  }
  if (isUnsafeLocalVaultPath(realRoot)) return out
  const tracker = state || { visitedDirs: new Set(), seenFiles: new Set() }
  const dirKey = pathVisitKey(realRoot)
  if (tracker.visitedDirs.has(dirKey)) return out
  tracker.visitedDirs.add(dirKey)

  let entries = []
  try {
    entries = fs.readdirSync(realRoot, { withFileTypes: true })
  } catch {
    return out
  }
  for (const ent of entries) {
    if (out.length >= MD_MAX_FILES) break
    const name = ent.name
    if (!name || CREDENTIAL_BASENAME_SKIP_RE.test(name)) continue
    if (name.startsWith('.') && !MD_ALLOW_DOT_DIRS.has(name)) continue
    if (MD_SKIP_DIRS.has(name)) continue
    const full = path.join(rootDir, name)
    const resolved = resolveSafeTraversalEntry(full, ent, {
      skipDirs: MD_SKIP_DIRS,
      allowDotDirs: MD_ALLOW_DOT_DIRS,
    })
    if (!resolved) continue
    if (resolved.kind === 'dir') {
      collectMarkdownFiles(resolved.path, depth + 1, out, tracker)
    } else if (
      resolved.kind === 'file'
      && /\.(?:md|markdown|txt)$/i.test(name)
      && /\.(?:md|markdown|txt)$/i.test(path.basename(resolved.realPath))
    ) {
      const fileKey = pathVisitKey(resolved.realPath)
      if (!tracker.seenFiles.has(fileKey)) {
        tracker.seenFiles.add(fileKey)
        out.push(full)
      }
    }
  }
  return out
}

function tokenizeBilingualQuery(text) {
  const s = String(text || '').toLowerCase()
  const tokens = new Set()
  const enMatches = s.match(/[a-z0-9_.-]{2,}/g) || []
  for (const w of enMatches) tokens.add(w)
  const zhRuns = s.match(/[\u4e00-\u9fff]{2,}/g) || []
  for (const run of zhRuns) {
    if (run.length <= 4) tokens.add(run)
    for (let i = 0; i < run.length - 1; i += 1) {
      tokens.add(run.slice(i, i + 2))
    }
  }
  return [...tokens].slice(0, 48)
}

function splitMarkdownSections(rawText, relPath) {
  const sections = []
  const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n')
  let curTitle = path.basename(relPath)
  let buf = []
  const flush = () => {
    const body = buf.join('\n').trim()
    if (body.length >= 8) {
      sections.push({ title: curTitle, body })
    }
    buf = []
  }
  for (const line of lines) {
    const heading = line.match(/^#{1,4}\s+(.+)/)
    if (heading) {
      flush()
      curTitle = clamp(heading[1], 60)
    } else if (line.trim() === '' && buf.join('\n').length > 320) {
      flush()
    } else {
      buf.push(line)
    }
  }
  flush()
  return sections
}

export function markdownVaultPrefetch(slotCfg, { query, topK = 5 }) {
  const vaultPath = typeof slotCfg.vaultPath === 'string' ? slotCfg.vaultPath.trim() : ''
  if (!vaultPath || !fs.existsSync(vaultPath)) {
    throw new Error('Markdown vault directory does not exist')
  }
  const stat = fs.statSync(vaultPath)
  if (!stat.isDirectory()) {
    throw new Error('Markdown vault path is not a directory')
  }
  const files = collectMarkdownFiles(vaultPath)
  const tokens = tokenizeBilingualQuery(query)
  const candidates = []

  for (const file of files) {
    const relPath = path.relative(vaultPath, file).replace(/\\/g, '/')
    const baseLower = path.basename(file).toLowerCase()
    const isAnchorFile = /^(?:memory|user|soul|identity|preferences)\.md$/i.test(baseLower)
    let raw = ''
    try {
      const fd = fs.openSync(file, 'r')
      try {
        const buf = Buffer.allocUnsafe(MD_MAX_FILE_BYTES)
        const bytesRead = fs.readSync(fd, buf, 0, MD_MAX_FILE_BYTES, 0)
        raw = buf.toString('utf8', 0, bytesRead)
      } finally {
        fs.closeSync(fd)
      }
    } catch {
      continue
    }
    const sections = splitMarkdownSections(raw, relPath)
    for (const sec of sections) {
      const hay = `${relPath} ${sec.title} ${sec.body}`.toLowerCase()
      let score = isAnchorFile ? 1.2 : 0
      let matched = 0
      for (const tok of tokens) {
        if (hay.includes(tok)) {
          matched += 1
          score += tok.length >= 4 ? 2.2 : 1.3
          if (sec.title.toLowerCase().includes(tok)) score += 1.5
        }
      }
      if (tokens.length > 0 && matched === 0 && !isAnchorFile) continue
      if (tokens.length === 0 && !isAnchorFile) continue
      candidates.push({
        id: '',
        title: `${relPath} · ${sec.title}`,
        preview: clamp(sec.body, 260),
        evidence: 'recorded',
        source: relPath,
        score: Number(score.toFixed(2)),
      })
    }
  }

  candidates.sort((a, b) => (b.score || 0) - (a.score || 0))
  const picked = candidates.slice(0, Math.max(1, Math.min(10, topK)))
  return {
    items: picked,
    promptText: '',
    fileCount: files.length,
    providerLabel: slotCfg.label || 'Markdown 目录',
  }
}

/* ----------------------------------------------------- builtin-md & discovery */

export const EXT_MEM_CATEGORIES = ['preference', 'rule', 'decision', 'lesson', 'bond']
const BUILTIN_ACCEPTED_CATEGORIES = [...EXT_MEM_CATEGORIES, 'vibe']

const KEYWORD_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'have', 'will', 'your', 'about', 'just',
  '我们', '你们', '他们', '这个', '那个', '一些', '已经', '需要', '进行', '通过', '如果', '但是', '因为', '所以',
  '可以', '没有', '不是', '时候', '什么', '怎么', '如何', '当前', '现在', '以后', '之前', '不要', '记住', '助手',
])

export function inferMemoryCategory(text) {
  const s = String(text || '')
  if (/(?:绝不|禁止|严禁|底线|红线|千万别|不要再|规矩|必须|约定好|先商量|先确认|never|forbid|must not|\brule\b)/i.test(s)) {
    return 'rule'
  }
  if (/(?:踩坑|教训|报错|崩溃|\bbug\b|修复|根因|故障|排查|注意避免|pitfall|\bfix\b|\berror\b)/i.test(s)) {
    return 'lesson'
  }
  if (/(?:决定|架构|方案|采用|技术栈|端口|路径|仓库|版本|接口|protocol|schema|design|deploy)/i.test(s)) {
    return 'decision'
  }
  if (/(?:叫我|称呼|昵称|人设|纪念|心情|陪伴|朋友|喜欢聊|\btone\b|\bpersona\b|\bname\b)/i.test(s)) {
    return 'bond'
  }
  return 'preference'
}

export function extractMemoryKeywords(text) {
  const tokens = tokenizeBilingualQuery(text)
  const out = []
  for (const tok of tokens) {
    if (!tok || tok.length < 2 || KEYWORD_STOPWORDS.has(tok)) continue
    if (/^\d+$/.test(tok)) continue
    out.push(tok)
    if (out.length >= 5) break
  }
  return out
}

export function computeMemoryVitality(item, halfLifeDays = 21, nowMs = Date.now()) {
  const it = item && typeof item === 'object' ? item : {}
  if (it.ttlCategory || it.status === 'archived' || Number.isFinite(Number(it.importance))) {
    return computeTypedMemoryLifecycle(it, { halfLifeDays, nowMs })
  }
  const hl = Math.max(3, Math.min(365, Math.round(Number(halfLifeDays) || 21)))
  const rawDate = String((it && (it.lastActive || it.date)) || '').trim()
  let ts = 0
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
    const [y, m, d] = rawDate.split('-').map(Number)
    ts = Date.UTC(y, m - 1, d)
  } else {
    ts = nowMs - 3 * 86400000
  }
  const daysSince = Math.max(0, Number(((nowMs - ts) / 86400000).toFixed(1)))
  if (it && it.pinned) {
    return { vitality: 100, daysSince, stage: 'pinned', halfLifeDays: hl, expired: false, protected: true }
  }
  const hits = Math.max(0, Number((it && it.hits) || 0))
  const effectiveHalfLife = hl * (1 + Math.min(8, hits) * 0.45)
  const retention = Math.exp((-daysSince * Math.LN2) / effectiveHalfLife)
  const vitality = Math.round(Math.max(0.12, Math.min(1, retention)) * 100)
  const stage = vitality >= 72 ? 'fresh' : (vitality >= 40 ? 'warm' : 'fading')
  return { vitality, daysSince, stage, halfLifeDays: hl, expired: false, protected: false }
}

export function defaultChiefMemoryDir() {
  const dshHome = (process.env && process.env.DSH_HOME && process.env.DSH_HOME.trim())
    ? process.env.DSH_HOME.trim()
    : path.join(os.homedir(), '.dsh')
  return path.join(dshHome, 'chief', 'memory')
}

export function defaultChiefMemoryFile(customDir = '') {
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  return path.join(dir, 'MEMORY.md')
}

export function sanitizeMemoryProjectKey(projectKey = '') {
  const raw = String(projectKey == null ? '' : projectKey).trim()
  if (!raw) return ''
  const cleaned = raw
    .replace(/\.\.+/g, '-')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 80)
    .replace(/^[.-]+|[.-]+$/g, '')
  if (!cleaned || cleaned === '.' || cleaned === '..' || cleaned.includes('..') || /[/\\]/.test(cleaned)) {
    return ''
  }
  return cleaned
}

export function workspaceChiefMemoryFile(customDir = '', projectKey = '') {
  const safeKey = resolveSafeProjectKey(projectKey)
  if (!safeKey) return ''
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  return path.join(dir, 'projects', safeKey, 'MEMORY.md')
}

export function resolveSafeProjectKey(rawKey = '') {
  const s = String(rawKey == null ? '' : rawKey).trim()
  if (!s) return ''
  if ((/[\\/:]/.test(s) || path.isAbsolute(s)) && !s.includes('..')) {
    return sanitizeMemoryProjectKey(normalizeProjectKeyInput(s))
  }
  return sanitizeMemoryProjectKey(s)
}

function resolveExistingWorkspaceMemoryFile(customDir = '', projectKey = '') {
  const safeKey = resolveSafeProjectKey(projectKey)
  if (!safeKey) return ''
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  const primary = workspaceChiefMemoryFile(dir, safeKey)
  if (primary && fs.existsSync(primary)) return primary
  const aliases = computeLegacyProjectKeyAliases(projectKey)
  for (const alias of aliases) {
    const cleanAlias = sanitizeMemoryProjectKey(alias)
    if (!cleanAlias) continue
    const cand = path.join(dir, 'projects', cleanAlias, 'MEMORY.md')
    if (fs.existsSync(cand)) return cand
  }
  return primary
}

function builtinScopeDir(customDir = '', scope = 'global', safeKey = '') {
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  if (scope === 'workspace' && safeKey) {
    return path.join(dir, 'projects', safeKey)
  }
  return dir
}

function builtinHistoryFile(customDir = '', scope = 'global', safeKey = '') {
  return path.join(builtinScopeDir(customDir, scope, safeKey), 'MEMORY_HISTORY.json')
}

function builtinIndexFile(customDir = '', scope = 'global', safeKey = '') {
  return path.join(builtinScopeDir(customDir, scope, safeKey), 'MEMORY_INDEX.json')
}

function readBuiltinHistoryMap(customDir = '', scope = 'global', safeKey = '') {
  const file = builtinHistoryFile(customDir, scope, safeKey)
  if (!file || !fs.existsSync(file)) return {}
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
    return raw && typeof raw === 'object' && raw.byId && typeof raw.byId === 'object' ? raw.byId : {}
  } catch {
    return {}
  }
}

function writeBuiltinHistoryMap(byId, customDir = '', scope = 'global', safeKey = '') {
  const file = builtinHistoryFile(customDir, scope, safeKey)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.${Date.now().toString(36)}.tmp`
  fs.writeFileSync(tmp, JSON.stringify({ version: 1, byId }, null, 2), 'utf8')
  fs.renameSync(tmp, file)
}

function pushBuiltinHistorySnapshot(item, { customDir = '', scope = 'global', safeKey = '', reason = '' } = {}) {
  if (!item || !item.id) return
  const byId = readBuiltinHistoryMap(customDir, scope, safeKey)
  const prev = Array.isArray(byId[item.id]) ? byId[item.id] : []
  const snap = {
    text: item.text || '',
    category: item.category || 'preference',
    pinned: Boolean(item.pinned),
    origin: normalizeMemoryOrigin(item.origin, 'shared'),
    status: normalizeMemoryStatus(item.status),
    slot: item.slot || '',
    importance: Number.isFinite(Number(item.importance)) ? Number(item.importance) : 0.5,
    ttlCategory: item.ttlCategory || 'factual',
    supersededBy: item.supersededBy || '',
    reason: clamp(reason || '', 120),
    savedAt: Date.now(),
  }
  byId[item.id] = [snap, ...prev].slice(0, 10)
  try {
    writeBuiltinHistoryMap(byId, customDir, scope, safeKey)
  } catch {}
}

function markBuiltinIndexesDirty(customDir = '', safeKey = '') {
  markDerivedIndexDirty(builtinIndexFile(customDir, 'global', ''))
  if (safeKey) markDerivedIndexDirty(builtinIndexFile(customDir, 'workspace', safeKey))
}

const GLOBAL_MEMORY_HEADER = '# DSH 助手记忆本 (MEMORY.md)\n\n> 本文件为纯文本 Markdown，你可以随时用记事本或 Obsidian 打开修改；仅对助手生效，对主对话 @lead 保持 0 字节隔离。\n\n'

function workspaceMemoryHeader(safeKey) {
  return `# DSH 项目工作区记忆本 (MEMORY.md · ${safeKey})\n\n> 本文件仅对当前项目工作区生效，切换项目自动隔离，对主对话 @lead 保持 0 字节隔离。\n\n`
}

const BUILTIN_LINE_META_RE = /^-\s+\[([^\]]+)\]\s*(.+)$/
const BUILTIN_PLAIN_BULLET_RE = /^[-*]\s+(.+)$/

function parseBuiltinLine(trimmed, lineIndex, halfLifeDays = 21) {
  const mm = trimmed.match(BUILTIN_LINE_META_RE)
  if (mm) {
    const metaStr = mm[1]
    const text = mm[2].trim()
    if (!text) return null
    const parts = metaStr.split('|').map(s => s.trim()).filter(Boolean)
    let date = ''
    let id = ''
    let category = ''
    let pinned = false
    let hits = 0
    let lastActive = ''
    let supersededBy = ''
    let customSource = ''
    let customWeight = ''
    let origin = ''
    let status = 'active'
    let archivedAt = 0
    let archivedReason = ''
    let slot = ''
    let importance
    let ttlCategory = ''
    let evidence = ''
    let consolidatedFrom = []
    let sourceRef = ''
    for (const part of parts) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(part)) {
        if (!date) date = part
      } else if (part.startsWith('id=')) {
        id = part.slice(3).trim()
      } else if (part.startsWith('cat=')) {
        const c = part.slice(4).trim()
        if (BUILTIN_ACCEPTED_CATEGORIES.includes(c)) category = c
      } else if (part.startsWith('pin=')) {
        const p = part.slice(4).trim()
        pinned = p === '1' || p === 'true'
      } else if (part.startsWith('hits=')) {
        hits = Math.max(0, Math.round(Number(part.slice(5).trim()) || 0))
      } else if (part.startsWith('last=')) {
        const l = part.slice(5).trim()
        if (/^\d{4}-\d{2}-\d{2}$/.test(l)) lastActive = l
      } else if (part.startsWith('sup=') || part.startsWith('superseded=')) {
        supersededBy = part.slice(part.indexOf('=') + 1).trim().slice(0, 80)
      } else if (part.startsWith('src=')) {
        customSource = part.slice(4).trim().slice(0, 80)
      } else if (part.startsWith('w=')) {
        customWeight = part.slice(2).trim().slice(0, 16)
      } else if (part.startsWith('origin=')) {
        origin = normalizeMemoryOrigin(part.slice(7).trim(), 'shared')
      } else if (part.startsWith('status=')) {
        status = normalizeMemoryStatus(part.slice(7).trim())
      } else if (part.startsWith('archAt=')) {
        archivedAt = Math.max(0, Number(part.slice(7).trim()) || 0)
      } else if (part.startsWith('archReason=')) {
        archivedReason = part.slice(11).trim().slice(0, 140)
      } else if (part.startsWith('slot=')) {
        slot = normalizeMemorySlot(part.slice(5).trim())
      } else if (part.startsWith('imp=')) {
        const val = Number(part.slice(4).trim())
        if (Number.isFinite(val)) importance = val
      } else if (part.startsWith('ttl=')) {
        ttlCategory = inferTtlCategory(part.slice(4).trim())
      } else if (part.startsWith('ev=')) {
        evidence = normalizeEvidenceLevel(part.slice(3).trim())
      } else if (part.startsWith('cons=')) {
        consolidatedFrom = normalizeConsolidatedFrom(part.slice(5).trim().split(','))
      } else if (part.startsWith('srcRef=')) {
        sourceRef = part.slice(7).trim().slice(0, 80)
      }
    }
    if (!id) id = `line-${lineIndex}`
    const resolvedCat = category || inferMemoryCategory(text)
    const resolvedOrigin = origin || 'shared'
    const resolvedEvidence = evidence || normalizeEvidenceLevel('', resolvedOrigin)
    const resolvedTtl = ttlCategory || inferTtlCategory('', resolvedCat, text)
    const resolvedImp = normalizeImportance(importance, { pinned, category: resolvedCat })
    const resolvedLast = lastActive || date
    const vit = computeTypedMemoryLifecycle({
      date,
      lastActive: resolvedLast,
      pinned,
      hits,
      status,
      importance: resolvedImp,
      ttlCategory: resolvedTtl,
      category: resolvedCat,
      text,
    }, { halfLifeDays })
    return {
      id,
      date,
      lastActive: resolvedLast,
      text,
      title: clamp(text, 48),
      preview: clamp(text, 280),
      category: resolvedCat,
      pinned,
      hits,
      supersededBy,
      origin: resolvedOrigin,
      status,
      archivedAt,
      archivedReason,
      slot,
      importance: resolvedImp,
      ttlCategory: resolvedTtl,
      ttlDays: vit.ttlDays,
      effectiveTtlDays: vit.effectiveTtlDays,
      expired: Boolean(vit.expired),
      protected: Boolean(vit.protected),
      consolidatedFrom,
      sourceRef,
      vitality: vit.vitality,
      daysSince: vit.daysSince,
      stage: vit.stage,
      keywords: extractMemoryKeywords(text),
      source: customSource || 'MEMORY.md',
      ...(customWeight ? { weight: customWeight } : {}),
      evidence: resolvedEvidence,
      lineIndex,
    }
  }
  const pm = trimmed.match(BUILTIN_PLAIN_BULLET_RE)
  if (pm && pm[1].trim()) {
    const text = pm[1].trim()
    const resolvedCat = inferMemoryCategory(text)
    const resolvedTtl = inferTtlCategory('', resolvedCat, text)
    const resolvedImp = normalizeImportance(undefined, { pinned: false, category: resolvedCat })
    const vit = computeTypedMemoryLifecycle({
      date: '',
      lastActive: '',
      pinned: false,
      hits: 0,
      status: 'active',
      importance: resolvedImp,
      ttlCategory: resolvedTtl,
      category: resolvedCat,
      text,
    }, { halfLifeDays })
    return {
      id: `line-${lineIndex}`,
      date: '',
      lastActive: '',
      text,
      title: clamp(text, 48),
      preview: clamp(text, 280),
      category: resolvedCat,
      pinned: false,
      hits: 0,
      supersededBy: '',
      origin: 'shared',
      status: 'active',
      archivedAt: 0,
      archivedReason: '',
      slot: '',
      importance: resolvedImp,
      ttlCategory: resolvedTtl,
      ttlDays: vit.ttlDays,
      effectiveTtlDays: vit.effectiveTtlDays,
      expired: Boolean(vit.expired),
      protected: Boolean(vit.protected),
      consolidatedFrom: [],
      sourceRef: '',
      vitality: vit.vitality,
      daysSince: vit.daysSince,
      stage: vit.stage,
      keywords: extractMemoryKeywords(text),
      source: 'MEMORY.md',
      evidence: 'recorded',
      lineIndex,
    }
  }
  return null
}

function cleanMetaVal(val, max = 80) {
  return String(val || '').replace(/[\]|\r\n]/g, ' ').trim().slice(0, max)
}

function formatBuiltinLine(item) {
  const dateStr = item.date && /^\d{4}-\d{2}-\d{2}$/.test(item.date)
    ? item.date
    : new Date().toISOString().slice(0, 10)
  const id = item.id && !String(item.id).startsWith('line-')
    ? item.id
    : `cm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
  const cat = BUILTIN_ACCEPTED_CATEGORIES.includes(item.category) ? item.category : inferMemoryCategory(item.text)
  const origin = normalizeMemoryOrigin(item.origin, 'shared')
  const pin = sanitizeOriginPin(origin, item.pinned) ? 1 : 0
  const hits = Math.max(0, Math.round(Number(item.hits) || 0))
  const last = item.lastActive && /^\d{4}-\d{2}-\d{2}$/.test(item.lastActive) ? item.lastActive : dateStr
  const sup = item.supersededBy ? ` | sup=${cleanMetaVal(item.supersededBy, 80)}` : ''
  const rawSrc = item.source && item.source !== 'MEMORY.md' && item.source !== 'workspace/MEMORY.md'
    ? cleanMetaVal(item.source, 80)
    : ''
  const srcMeta = rawSrc ? ` | src=${rawSrc}` : ''
  const wMeta = item.weight && item.weight !== 'normal'
    ? ` | w=${cleanMetaVal(item.weight, 16)}`
    : ''
  const originMeta = item.origin ? ` | origin=${origin}` : ''
  const status = normalizeMemoryStatus(item.status)
  const statusMeta = status === 'archived' ? ' | status=archived' : ''
  const archAtMeta = status === 'archived' && Number(item.archivedAt) > 0 ? ` | archAt=${Math.round(Number(item.archivedAt))}` : ''
  const archReasonMeta = status === 'archived' && item.archivedReason ? ` | archReason=${cleanMetaVal(item.archivedReason, 120)}` : ''
  const slotMeta = item.slot ? ` | slot=${cleanMetaVal(item.slot, 64)}` : ''
  const impMeta = Number.isFinite(Number(item.importance)) && Number(item.importance) !== 0.5 ? ` | imp=${Number(item.importance).toFixed(2)}` : ''
  const ttlMeta = item.ttlCategory ? ` | ttl=${cleanMetaVal(item.ttlCategory, 24)}` : ''
  const evMeta = item.evidence ? ` | ev=${cleanMetaVal(item.evidence, 24)}` : ''
  const consList = normalizeConsolidatedFrom(item.consolidatedFrom)
  const consMeta = consList.length ? ` | cons=${consList.map(x => cleanMetaVal(x, 36)).join(',')}` : ''
  const srcRefMeta = item.sourceRef ? ` | srcRef=${cleanMetaVal(item.sourceRef, 80)}` : ''
  return `- [${dateStr} | id=${id} | cat=${cat} | pin=${pin} | hits=${hits} | last=${last}${sup}${srcMeta}${wMeta}${originMeta}${statusMeta}${archAtMeta}${archReasonMeta}${slotMeta}${impMeta}${ttlMeta}${evMeta}${consMeta}${srcRefMeta}] ${item.text}`
}

function writeBuiltinLinesAtomic(file, lines) {
  const dir = path.dirname(file)
  fs.mkdirSync(dir, { recursive: true })
  const content = lines.join('\n')
  const finalContent = content.endsWith('\n') || !content ? content : `${content}\n`
  const tmp = `${file}.${process.pid}.${Date.now().toString(36)}.tmp`
  fs.writeFileSync(tmp, finalContent, 'utf8')
  fs.renameSync(tmp, file)
}

function readBuiltinMemoryFile(file, { halfLifeDays = 21, scope = 'global', projectKey = '' } = {}) {
  if (!file || !fs.existsSync(file)) return []
  let raw = ''
  try {
    raw = fs.readFileSync(file, 'utf8')
  } catch {
    return []
  }
  const safeKey = scope === 'workspace' ? sanitizeMemoryProjectKey(projectKey) : ''
  const lines = raw.replace(/\r\n/g, '\n').split('\n')
  const items = []
  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim()
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('>')) continue
    const parsed = parseBuiltinLine(trimmed, i, halfLifeDays)
    if (parsed) {
      items.push({
        ...parsed,
        scope,
        projectKey: safeKey,
        source: scope === 'workspace' && parsed.source === 'MEMORY.md' ? 'workspace/MEMORY.md' : parsed.source,
      })
    }
  }
  return items.reverse()
}

export function listBuiltinMemoryItems(customDir = '', { halfLifeDays = 21, projectKey = '', scope = 'all' } = {}) {
  const safeKey = resolveSafeProjectKey(projectKey)
  const normScope = scope === 'global' || scope === 'workspace' ? scope : 'all'
  const globalItems = normScope === 'workspace'
    ? []
    : readBuiltinMemoryFile(defaultChiefMemoryFile(customDir), { halfLifeDays, scope: 'global', projectKey: '' })
  const wsFile = safeKey && normScope !== 'global' ? resolveExistingWorkspaceMemoryFile(customDir, projectKey) : ''
  const wsItems = wsFile
    ? readBuiltinMemoryFile(wsFile, { halfLifeDays, scope: 'workspace', projectKey: safeKey })
    : []
  const historyMapGlobal = normScope === 'workspace' ? {} : readBuiltinHistoryMap(customDir, 'global', '')
  const historyMapWs = (safeKey && normScope !== 'global') ? readBuiltinHistoryMap(customDir, 'workspace', safeKey) : {}
  const attachHistory = (it) => {
    const hist = it.scope === 'workspace' ? historyMapWs[it.id] : historyMapGlobal[it.id]
    return Array.isArray(hist) && hist.length ? { ...it, historyCount: hist.length } : it
  }
  return [...wsItems, ...globalItems].map(attachHistory)
}

function buildBuiltinEntryFromOpts(cleaned, opts = {}, scope = 'global', safeKey = '') {
  const halfLifeDays = opts && opts.halfLifeDays ? opts.halfLifeDays : 21
  const dateStr = (opts && typeof opts.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(opts.date))
    ? opts.date
    : new Date().toISOString().slice(0, 10)
  const lastActive = (opts && typeof opts.lastActive === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(opts.lastActive))
    ? opts.lastActive
    : dateStr
  const id = `cm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
  const category = (opts && typeof opts.category === 'string' && BUILTIN_ACCEPTED_CATEGORIES.includes(opts.category))
    ? opts.category
    : inferMemoryCategory(cleaned)
  const origin = normalizeMemoryOrigin(opts && opts.origin, 'user')
  const pinned = sanitizeOriginPin(origin, Boolean(opts && opts.pinned))
  const customSource = opts && typeof opts.source === 'string' ? opts.source.trim().slice(0, 80) : ''
  const customWeight = opts && typeof opts.weight === 'string' ? opts.weight.trim().slice(0, 16) : ''
  const slot = normalizeMemorySlot(opts && opts.slot)
  const ttlCategory = inferTtlCategory(opts && opts.ttlCategory, category, cleaned)
  const importance = normalizeImportance(opts && opts.importance, { pinned, category })
  const evidence = normalizeEvidenceLevel(opts && opts.evidence, origin)
  const status = normalizeMemoryStatus(opts && opts.status)
  const archivedAt = status === 'archived' ? (Number(opts && opts.archivedAt) || Date.now()) : 0
  const archivedReason = status === 'archived' ? clamp((opts && opts.archivedReason) || '', 120) : ''
  const consolidatedFrom = normalizeConsolidatedFrom(opts && opts.consolidatedFrom)
  const sourceRef = opts && typeof opts.sourceRef === 'string' ? opts.sourceRef.trim().slice(0, 80) : ''
  return {
    id,
    date: dateStr,
    lastActive,
    category,
    pinned,
    hits: Math.max(0, Math.round(Number(opts && opts.hits) || 0)),
    source: customSource,
    weight: customWeight,
    origin,
    status,
    archivedAt,
    archivedReason,
    slot,
    importance,
    ttlCategory,
    evidence,
    consolidatedFrom,
    sourceRef,
    text: cleaned,
    halfLifeDays,
    scope,
    projectKey: scope === 'workspace' ? safeKey : '',
  }
}

export function addBuiltinMemoryItem(rawText, customDir = '', opts = {}) {
  const cleaned = clamp(scrubExternalMemoryText(String(rawText || '').replace(/[\r\n]+/g, ' ')), 360)
  if (!cleaned) return { ok: false, error: '记忆内容不能为空' }
  const halfLifeDays = opts && opts.halfLifeDays ? opts.halfLifeDays : 21
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  const safeKey = resolveSafeProjectKey(opts && opts.projectKey)
  const targetScope = (opts && opts.scope === 'workspace' && safeKey) ? 'workspace' : 'global'
  const file = targetScope === 'workspace' ? workspaceChiefMemoryFile(dir, safeKey) : defaultChiefMemoryFile(dir)
  const incomingOrigin = normalizeMemoryOrigin(opts && opts.origin, 'user')
  const incomingSlot = normalizeMemorySlot(opts && opts.slot)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const existingInTarget = readBuiltinMemoryFile(file, { halfLifeDays, scope: targetScope, projectKey: safeKey })

  // Pre-validate replaces authority before writing anything (two-phase commit safety)
  const replaceIds = Array.isArray(opts && opts.replaces)
    ? opts.replaces.map(x => String(x || '').trim()).filter(Boolean)
    : (opts && typeof opts.replaces === 'string' && opts.replaces.trim() ? [opts.replaces.trim()] : [])
  const replaceMatches = []
  for (const rid of replaceIds) {
    const loc = locateBuiltinEntryInFile(file, rid, halfLifeDays, targetScope, safeKey)
    if (loc) {
      const auth = canOriginOverwrite(loc.parsed.origin, incomingOrigin)
      if (!auth.allowed) {
        return { ok: false, blocked: true, code: auth.code, error: auth.reason }
      }
      replaceMatches.push(loc)
    }
  }

  // Slot overwrite guard (anti-hallucination self-reinforcement)
  if (incomingSlot) {
    const slotMatch = existingInTarget.find(it => it.slot === incomingSlot && it.status !== 'archived' && !it.supersededBy)
    if (slotMatch) {
      const auth = canOriginOverwrite(slotMatch.origin, incomingOrigin)
      if (!auth.allowed) {
        return { ok: false, blocked: true, code: auth.code, error: auth.reason }
      }
      if (slotMatch.text === cleaned && opts.forceUpdate !== true) {
        return {
          ok: true,
          deduplicated: true,
          item: slotMatch,
          items: listBuiltinMemoryItems(dir, { halfLifeDays, projectKey: safeKey, scope: 'all' }),
          memoryPath: file,
          scope: targetScope,
          projectKey: targetScope === 'workspace' ? safeKey : '',
        }
      }
      return updateBuiltinMemoryItem(slotMatch.id, {
        text: cleaned,
        ...(opts.category ? { category: opts.category } : {}),
        ...(typeof opts.pinned === 'boolean' ? { pinned: sanitizeOriginPin(incomingOrigin, opts.pinned) } : {}),
        origin: incomingOrigin,
        slot: incomingSlot,
        ...(opts.importance !== undefined ? { importance: opts.importance } : {}),
        ...(opts.ttlCategory ? { ttlCategory: opts.ttlCategory } : {}),
        ...(opts.evidence ? { evidence: opts.evidence } : {}),
        ...(opts.sourceEvidence ? { sourceEvidence: opts.sourceEvidence } : {}),
      }, dir, { halfLifeDays, projectKey: safeKey, currentScope: targetScope, callerOrigin: incomingOrigin })
    }
  }

  const dup = existingInTarget.find(it => it.text === cleaned && it.status !== 'archived' && !it.supersededBy)
  if (dup) {
    return {
      ok: true,
      deduplicated: true,
      item: dup,
      items: listBuiltinMemoryItems(dir, { halfLifeDays, projectKey: safeKey, scope: 'all' }),
      memoryPath: file,
      scope: targetScope,
      projectKey: targetScope === 'workspace' ? safeKey : '',
    }
  }

  let sourceRef = opts && typeof opts.sourceRef === 'string' ? opts.sourceRef.trim().slice(0, 80) : ''
  if (opts && typeof opts.sourceEvidence === 'string' && opts.sourceEvidence.trim()) {
    const ev = writeSourceEvidence(builtinScopeDir(dir, targetScope, safeKey), opts.sourceEvidence, {
      label: clamp(cleaned, 60),
      scrubFn: scrubExternalMemoryText,
    })
    if (ev.ok) sourceRef = ev.sourceRef
  }

  const entry = buildBuiltinEntryFromOpts(cleaned, { ...opts, origin: incomingOrigin, sourceRef }, targetScope, safeKey)
  const line = `${formatBuiltinLine(entry)}\n`
  const header = targetScope === 'workspace' ? workspaceMemoryHeader(safeKey) : GLOBAL_MEMORY_HEADER
  const prev = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : header
  const nextContent = prev.endsWith('\n') || !prev ? (prev + line) : (prev + '\n' + line)
  const tmp = `${file}.${process.pid}.${Date.now().toString(36)}.tmp`
  fs.writeFileSync(tmp, nextContent, 'utf8')
  fs.renameSync(tmp, file)

  // Phase 2: after new item is committed, mark superseded entries with history snapshot
  if (replaceMatches.length > 0) {
    try {
      const lines = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').split('\n')
      let changed = false
      for (const loc of replaceMatches) {
        const freshLoc = locateBuiltinEntryInFile(file, loc.parsed.id, halfLifeDays, targetScope, safeKey)
        if (!freshLoc) continue
        pushBuiltinHistorySnapshot(freshLoc.parsed, {
          customDir: dir,
          scope: targetScope,
          safeKey,
          reason: opts.supersededReason || `replaced_by:${entry.id}`,
        })
        const rawSource = freshLoc.parsed.source === 'workspace/MEMORY.md' || freshLoc.parsed.source === 'MEMORY.md' ? '' : (freshLoc.parsed.source || '')
        lines[freshLoc.idx] = formatBuiltinLine({
          ...freshLoc.parsed,
          source: rawSource,
          supersededBy: entry.id,
        })
        changed = true
      }
      if (changed) writeBuiltinLinesAtomic(file, lines)
    } catch {}
  }

  markBuiltinIndexesDirty(dir, safeKey)
  const itemsAfter = listBuiltinMemoryItems(dir, { halfLifeDays, projectKey: safeKey, scope: 'all' })
  const createdItem = itemsAfter.find(it => it.id === entry.id && it.scope === targetScope) || {
    id: entry.id,
    date: entry.date,
    lastActive: entry.lastActive,
    text: cleaned,
    title: clamp(cleaned, 48),
    preview: cleaned,
    category: entry.category,
    pinned: entry.pinned,
    hits: entry.hits,
    origin: entry.origin,
    status: entry.status,
    slot: entry.slot,
    importance: entry.importance,
    ttlCategory: entry.ttlCategory,
    sourceRef: entry.sourceRef,
    consolidatedFrom: entry.consolidatedFrom,
    ...computeTypedMemoryLifecycle(entry, { halfLifeDays }),
    keywords: extractMemoryKeywords(cleaned),
    source: entry.source || (targetScope === 'workspace' ? 'workspace/MEMORY.md' : 'MEMORY.md'),
    ...(entry.weight ? { weight: entry.weight } : {}),
    evidence: entry.evidence,
    scope: targetScope,
    projectKey: targetScope === 'workspace' ? safeKey : '',
  }
  return {
    ok: true,
    item: createdItem,
    items: itemsAfter,
    memoryPath: file,
    scope: targetScope,
    projectKey: targetScope === 'workspace' ? safeKey : '',
  }
}

function locateBuiltinEntryInFile(file, target, halfLifeDays, scope, safeKey) {
  if (!file || !fs.existsSync(file)) return null
  const raw = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
  const lines = raw.split('\n')
  for (let idx = 0; idx < lines.length; idx += 1) {
    const trimmed = lines[idx].trim()
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('>')) continue
    const parsed = parseBuiltinLine(trimmed, idx, halfLifeDays)
    if (!parsed) continue
    if (parsed.id === target || `line-${idx}` === target || parsed.text === target) {
      return { file, lines, idx, parsed, scope, projectKey: scope === 'workspace' ? safeKey : '' }
    }
  }
  return null
}

function resolveBuiltinCandidateLocations(dir, safeKey, preferredScope = '') {
  const globalFile = defaultChiefMemoryFile(dir)
  const wsFile = safeKey ? resolveExistingWorkspaceMemoryFile(dir, safeKey) : ''
  if (preferredScope === 'workspace') {
    return wsFile ? [{ file: wsFile, scope: 'workspace' }] : []
  }
  if (preferredScope === 'global') {
    return [{ file: globalFile, scope: 'global' }]
  }
  const cands = []
  if (wsFile) cands.push({ file: wsFile, scope: 'workspace' })
  cands.push({ file: globalFile, scope: 'global' })
  return cands
}

export function updateBuiltinMemoryItem(idOrText, patchFields = {}, customDir = '', opts = {}) {
  const target = String(idOrText || '').trim()
  if (!target) return { ok: false, error: '缺少待更新的记忆 ID' }
  const halfLifeDays = opts && opts.halfLifeDays ? opts.halfLifeDays : 21
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  const safeKey = resolveSafeProjectKey((opts && opts.projectKey) || (patchFields && patchFields.projectKey) || '')
  const preferredScope = (opts && (opts.currentScope || opts.scope)) || ''
  const cands = resolveBuiltinCandidateLocations(dir, safeKey, preferredScope)
  let found = null
  for (const c of cands) {
    found = locateBuiltinEntryInFile(c.file, target, halfLifeDays, c.scope, safeKey)
    if (found) break
  }
  if (!found && preferredScope) {
    for (const c of resolveBuiltinCandidateLocations(dir, safeKey, '')) {
      found = locateBuiltinEntryInFile(c.file, target, halfLifeDays, c.scope, safeKey)
      if (found) break
    }
  }
  if (!found) {
    const anyExists = cands.some(c => fs.existsSync(c.file))
    return { ok: false, error: anyExists ? '未找到对应记忆条目' : '记忆本尚无内容' }
  }

  const parsed = found.parsed
  const hasExplicitOrigin = (opts && opts.callerOrigin !== undefined && opts.callerOrigin !== '')
    || (patchFields && patchFields.origin !== undefined && patchFields.origin !== '')
  const incomingOrigin = hasExplicitOrigin
    ? normalizeMemoryOrigin((opts && opts.callerOrigin) || patchFields.origin, parsed.origin || 'shared')
    : (parsed.origin || 'shared')
  if (hasExplicitOrigin) {
    const auth = canOriginOverwrite(parsed.origin, incomingOrigin)
    if (!auth.allowed) {
      return { ok: false, blocked: true, code: auth.code, error: auth.reason }
    }
  }

  const cleanText = typeof patchFields.text === 'string' && patchFields.text.trim()
    ? clamp(scrubExternalMemoryText(patchFields.text.replace(/[\r\n]+/g, ' ')), 360)
    : parsed.text
  if (!cleanText) return { ok: false, error: '记忆内容不能为空' }
  const nextCat = (typeof patchFields.category === 'string' && BUILTIN_ACCEPTED_CATEGORIES.includes(patchFields.category))
    ? patchFields.category
    : parsed.category
  const nextPin = typeof patchFields.pinned === 'boolean'
    ? (incomingOrigin === 'ai' ? parsed.pinned : patchFields.pinned)
    : parsed.pinned
  const nextSup = patchFields.supersededBy !== undefined
    ? String(patchFields.supersededBy || '').trim().slice(0, 80)
    : (parsed.supersededBy || '')
  const nextStatus = patchFields.status !== undefined
    ? normalizeMemoryStatus(patchFields.status)
    : (parsed.status || 'active')
  const nextArchivedAt = nextStatus === 'archived'
    ? (Number(patchFields.archivedAt) || parsed.archivedAt || Date.now())
    : 0
  const nextArchivedReason = nextStatus === 'archived'
    ? clamp(patchFields.archivedReason !== undefined ? patchFields.archivedReason : (parsed.archivedReason || ''), 120)
    : ''
  const nextSlot = patchFields.slot !== undefined ? normalizeMemorySlot(patchFields.slot) : (parsed.slot || '')
  const nextImp = patchFields.importance !== undefined
    ? normalizeImportance(patchFields.importance, { pinned: nextPin, category: nextCat })
    : normalizeImportance(parsed.importance, { pinned: nextPin, category: nextCat })
  const nextTtl = patchFields.ttlCategory !== undefined
    ? inferTtlCategory(patchFields.ttlCategory, nextCat, cleanText)
    : (parsed.ttlCategory || inferTtlCategory('', nextCat, cleanText))
  const nextOrigin = (patchFields.origin !== undefined && patchFields.origin !== '')
    ? incomingOrigin
    : (parsed.origin || 'shared')
  const nextEvidence = patchFields.evidence !== undefined
    ? normalizeEvidenceLevel(patchFields.evidence, nextOrigin)
    : (parsed.evidence || 'recorded')
  const nextCons = Array.isArray(patchFields.consolidatedFrom)
    ? normalizeConsolidatedFrom(patchFields.consolidatedFrom)
    : (Array.isArray(parsed.consolidatedFrom) ? parsed.consolidatedFrom : [])
  let nextSrcRef = parsed.sourceRef || ''
  if (typeof patchFields.sourceEvidence === 'string' && patchFields.sourceEvidence.trim()) {
    const ev = writeSourceEvidence(builtinScopeDir(dir, found.scope, safeKey), patchFields.sourceEvidence, {
      label: clamp(cleanText, 60),
      scrubFn: scrubExternalMemoryText,
    })
    if (ev.ok) nextSrcRef = ev.sourceRef
  }

  const reinforce = Boolean(patchFields.reinforce)
  const isContentOrMetaMutation = cleanText !== parsed.text
    || nextCat !== parsed.category
    || nextPin !== parsed.pinned
    || nextStatus !== (parsed.status || 'active')
    || nextSup !== (parsed.supersededBy || '')
    || nextSlot !== (parsed.slot || '')
  if (isContentOrMetaMutation && !parsed.id.startsWith('line-')) {
    pushBuiltinHistorySnapshot(parsed, {
      customDir: dir,
      scope: found.scope,
      safeKey,
      reason: patchFields.historyReason || (nextStatus === 'archived' ? 'archived' : 'updated'),
    })
  }

  const nextHits = reinforce ? (parsed.hits + 1) : parsed.hits
  const todayStr = new Date().toISOString().slice(0, 10)
  const nextLast = reinforce ? todayStr : (parsed.lastActive || parsed.date || todayStr)
  const resolvedId = parsed.id.startsWith('line-')
    ? `cm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    : parsed.id
  const rawSource = parsed.source === 'workspace/MEMORY.md' || parsed.source === 'MEMORY.md' ? '' : (parsed.source || '')
  const updatedLine = formatBuiltinLine({
    id: resolvedId,
    date: parsed.date || todayStr,
    lastActive: nextLast,
    category: nextCat,
    pinned: nextPin,
    hits: nextHits,
    supersededBy: nextSup,
    source: rawSource,
    weight: parsed.weight || '',
    origin: nextOrigin,
    status: nextStatus,
    archivedAt: nextArchivedAt,
    archivedReason: nextArchivedReason,
    slot: nextSlot,
    importance: nextImp,
    ttlCategory: nextTtl,
    evidence: nextEvidence,
    consolidatedFrom: nextCons,
    sourceRef: nextSrcRef,
    text: cleanText,
  })

  const requestedScope = (patchFields.scope === 'global' || patchFields.scope === 'workspace')
    ? patchFields.scope
    : found.scope
  if (requestedScope !== found.scope) {
    if (requestedScope === 'workspace' && !safeKey) {
      return { ok: false, error: '当前对话未绑定项目工作区，无法移入项目记忆' }
    }
    const dstFile = requestedScope === 'workspace' ? workspaceChiefMemoryFile(dir, safeKey) : defaultChiefMemoryFile(dir)
    const dstHeader = requestedScope === 'workspace' ? workspaceMemoryHeader(safeKey) : GLOBAL_MEMORY_HEADER
    const dstPrevRaw = fs.existsSync(dstFile) ? fs.readFileSync(dstFile, 'utf8').replace(/\r\n/g, '\n') : dstHeader
    const dstLines = dstPrevRaw.split('\n')
    let replacedInDst = false
    const nextDstLines = dstLines.map((line, idx) => {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('>')) return line
      const p = parseBuiltinLine(trimmed, idx, halfLifeDays)
      if (p && p.id === resolvedId) {
        replacedInDst = true
        return updatedLine
      }
      return line
    })
    if (!replacedInDst) {
      while (nextDstLines.length > 0 && nextDstLines[nextDstLines.length - 1] === '') nextDstLines.pop()
      nextDstLines.push(updatedLine)
    }
    writeBuiltinLinesAtomic(dstFile, nextDstLines)
    const remainingSrcLines = found.lines.filter((_, idx) => idx !== found.idx)
    writeBuiltinLinesAtomic(found.file, remainingSrcLines)
    markBuiltinIndexesDirty(dir, safeKey)
    const itemsAfter = listBuiltinMemoryItems(dir, { halfLifeDays, projectKey: safeKey, scope: 'all' })
    return {
      ok: true,
      item: itemsAfter.find(it => it.id === resolvedId && it.scope === requestedScope) || null,
      items: itemsAfter,
      memoryPath: dstFile,
      scope: requestedScope,
      projectKey: requestedScope === 'workspace' ? safeKey : '',
    }
  }

  const nextLines = found.lines.slice()
  nextLines[found.idx] = updatedLine
  writeBuiltinLinesAtomic(found.file, nextLines)
  markBuiltinIndexesDirty(dir, safeKey)
  const itemsAfter = listBuiltinMemoryItems(dir, { halfLifeDays, projectKey: safeKey, scope: 'all' })
  return {
    ok: true,
    item: itemsAfter.find(it => it.id === resolvedId && it.scope === found.scope) || null,
    items: itemsAfter,
    memoryPath: found.file,
    scope: found.scope,
    projectKey: found.projectKey,
  }
}

export function archiveBuiltinMemoryItem(idOrText, { reason = '退索引软归档', callerOrigin = '' } = {}, customDir = '', opts = {}) {
  return updateBuiltinMemoryItem(idOrText, {
    status: 'archived',
    archivedAt: Date.now(),
    archivedReason: reason || '退索引软归档',
    historyReason: 'soft_archive',
  }, customDir, { ...opts, ...(callerOrigin ? { callerOrigin } : {}) })
}

export function restoreBuiltinMemoryItem(idOrText, customDir = '', opts = {}) {
  return updateBuiltinMemoryItem(idOrText, {
    status: 'active',
    archivedAt: 0,
    archivedReason: '',
    supersededBy: '',
    historyReason: 'restore_active',
  }, customDir, opts)
}

export function rollbackBuiltinMemoryItem(idOrText, versionIndex = 0, customDir = '', opts = {}) {
  const target = String(idOrText || '').trim()
  if (!target) return { ok: false, error: '缺少待回滚的记忆 ID' }
  const halfLifeDays = opts && opts.halfLifeDays ? opts.halfLifeDays : 21
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  const safeKey = resolveSafeProjectKey(opts && opts.projectKey)
  const preferredScope = (opts && (opts.currentScope || opts.scope)) || ''
  const cands = resolveBuiltinCandidateLocations(dir, safeKey, preferredScope)
  let found = null
  for (const c of cands) {
    found = locateBuiltinEntryInFile(c.file, target, halfLifeDays, c.scope, safeKey)
    if (found) break
  }
  if (!found) return { ok: false, error: '未找到待回滚的记忆条目' }
  const histMap = readBuiltinHistoryMap(dir, found.scope, safeKey)
  const historyList = Array.isArray(histMap[found.parsed.id]) ? histMap[found.parsed.id] : []
  const vIdx = Math.max(0, Math.floor(Number(versionIndex) || 0))
  const snap = historyList[vIdx]
  if (!snap) return { ok: false, error: `历史快照版本 [${vIdx}] 不存在` }
  return updateBuiltinMemoryItem(found.parsed.id, {
    text: snap.text || found.parsed.text,
    category: snap.category || found.parsed.category,
    pinned: Boolean(snap.pinned),
    status: snap.status || 'active',
    supersededBy: snap.supersededBy || '',
    slot: snap.slot || '',
    importance: snap.importance,
    ttlCategory: snap.ttlCategory,
    historyReason: `rollback:${vIdx}`,
  }, dir, { halfLifeDays, projectKey: safeKey, currentScope: found.scope })
}

export function reinforceBuiltinMemoryItems(itemsOrIds = [], customDir = '', { projectKey = '' } = {}) {
  const list = Array.isArray(itemsOrIds) ? itemsOrIds : [itemsOrIds]
  if (!list.length) return { ok: true, reinforcedCount: 0 }
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  const safeKey = sanitizeMemoryProjectKey(projectKey)
  const seen = new Set()
  const deduped = []
  for (const entry of list) {
    const id = entry && typeof entry === 'object' ? String(entry.id || '').trim() : String(entry || '').trim()
    if (!id || id.startsWith('line-') || seen.has(id)) continue
    seen.add(id)
    deduped.push(entry)
  }
  if (!deduped.length) return { ok: true, reinforcedCount: 0 }
  touchBuiltinMemoryHits(deduped, dir, safeKey)
  return { ok: true, reinforcedCount: deduped.length, reinforcedIds: [...seen] }
}

export function applyBuiltinMemoryDecay(customDir = '', { projectKey = '', decayFactor = 0.5, halfLifeDays = 21 } = {}) {
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  const safeKey = sanitizeMemoryProjectKey(projectKey)
  const files = [
    { file: defaultChiefMemoryFile(dir), scope: 'global' },
    ...(safeKey ? [{ file: resolveExistingWorkspaceMemoryFile(dir, safeKey), scope: 'workspace' }] : []),
  ]
  let decayedCount = 0
  let protectedCount = 0
  for (const entry of files) {
    if (!entry.file || !fs.existsSync(entry.file)) continue
    const lines = fs.readFileSync(entry.file, 'utf8').replace(/\r\n/g, '\n').split('\n')
    let changed = false
    const nextLines = lines.map((line, idx) => {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('>')) return line
      const parsed = parseBuiltinLine(trimmed, idx, halfLifeDays)
      if (!parsed || parsed.status === 'archived') return line
      if (parsed.protected) {
        protectedCount += 1
        return line
      }
      const nextHits = computeDecayedHitCount(parsed, { decayFactor })
      if (nextHits === parsed.hits) return line
      changed = true
      decayedCount += 1
      const rawSrc = parsed.source === 'workspace/MEMORY.md' || parsed.source === 'MEMORY.md' ? '' : (parsed.source || '')
      return formatBuiltinLine({ ...parsed, source: rawSrc, hits: nextHits })
    })
    if (changed) writeBuiltinLinesAtomic(entry.file, nextLines)
  }
  if (decayedCount > 0) markBuiltinIndexesDirty(dir, safeKey)
  return { ok: true, decayedCount, protectedCount }
}

export function readBuiltinMemorySourceEvidence(idOrRef, customDir = '', { projectKey = '', reinforce = true } = {}) {
  const key = String(idOrRef || '').trim()
  if (!key) return { ok: false, error: '缺少记忆 ID 或证据切片引用' }
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  const safeKey = sanitizeMemoryProjectKey(projectKey)
  const items = listBuiltinMemoryItems(dir, { projectKey: safeKey, scope: 'all' })
  const matchedItem = items.find(it => it.id === key || it.sourceRef === key)
  const sourceRef = matchedItem ? matchedItem.sourceRef : key
  const targetScope = matchedItem && matchedItem.scope === 'workspace' ? 'workspace' : 'global'
  if (!sourceRef) return { ok: false, error: '该记忆条目未关联独立原文证据切片' }
  let ev = readSourceEvidence(builtinScopeDir(dir, targetScope, safeKey), sourceRef)
  if (!ev.ok && targetScope === 'workspace') {
    ev = readSourceEvidence(builtinScopeDir(dir, 'global', ''), sourceRef)
  }
  if (!ev.ok) return ev
  if (reinforce && matchedItem && matchedItem.status !== 'archived') {
    touchBuiltinMemoryHits([matchedItem], dir, safeKey)
  }
  return {
    ok: true,
    itemId: matchedItem ? matchedItem.id : '',
    sourceRef,
    evidence: ev,
  }
}

export function rebuildBuiltinMemoryIndex(customDir = '', { projectKey = '', halfLifeDays = 21 } = {}) {
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  const safeKey = sanitizeMemoryProjectKey(projectKey)
  const all = listBuiltinMemoryItems(dir, { halfLifeDays, projectKey: safeKey, scope: 'all' })
  const indexPath = builtinIndexFile(dir, safeKey ? 'workspace' : 'global', safeKey)
  markDerivedIndexDirty(indexPath)
  const res = loadOrRebuildDerivedIndex(indexPath, all)
  return { ok: true, rebuilt: res.rebuilt, docCount: res.index.docCount, indexPath }
}

export function removeBuiltinMemoryItem(idOrText, customDir = '', opts = {}) {
  const target = String(idOrText || '').trim()
  if (!target) return { ok: false, error: '缺少待删除的记忆 ID' }
  const halfLifeDays = opts && opts.halfLifeDays ? opts.halfLifeDays : 21
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  const safeKey = resolveSafeProjectKey(opts && opts.projectKey)
  const preferredScope = (opts && (opts.scope || opts.currentScope)) || ''
  const cands = resolveBuiltinCandidateLocations(dir, safeKey, preferredScope)
  let found = null
  for (const c of cands) {
    found = locateBuiltinEntryInFile(c.file, target, halfLifeDays, c.scope, safeKey)
    if (found) break
  }
  if (!found && preferredScope) {
    for (const c of resolveBuiltinCandidateLocations(dir, safeKey, '')) {
      found = locateBuiltinEntryInFile(c.file, target, halfLifeDays, c.scope, safeKey)
      if (found) break
    }
  }
  if (!found) {
    const anyExists = cands.some(c => fs.existsSync(c.file))
    return { ok: false, error: anyExists ? '未找到对应记忆条目' : '记忆本尚无内容' }
  }
  const kept = found.lines.filter((_, idx) => idx !== found.idx)
  writeBuiltinLinesAtomic(found.file, kept)
  markBuiltinIndexesDirty(dir, safeKey)
  return {
    ok: true,
    removed: target,
    items: listBuiltinMemoryItems(dir, { halfLifeDays, projectKey: safeKey, scope: 'all' }),
    memoryPath: found.file,
    scope: found.scope,
    projectKey: found.projectKey,
  }
}

function touchFileMemoryHits(file, idSet) {
  if (!file || !idSet.size || !fs.existsSync(file)) return
  try {
    const lines = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').split('\n')
    const todayStr = new Date().toISOString().slice(0, 10)
    let changed = false
    const nextLines = lines.map((line, idx) => {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('>')) return line
      const parsed = parseBuiltinLine(trimmed, idx)
      if (!parsed || !idSet.has(parsed.id)) return line
      changed = true
      const rawSrc = parsed.source === 'workspace/MEMORY.md' || parsed.source === 'MEMORY.md' ? '' : (parsed.source || '')
      return formatBuiltinLine({
        ...parsed,
        source: rawSrc,
        hits: parsed.hits + 1,
        lastActive: todayStr,
      })
    })
    if (changed) writeBuiltinLinesAtomic(file, nextLines)
  } catch {}
}

function touchBuiltinMemoryHits(itemsOrIds = [], customDir = '', projectKey = '') {
  const list = Array.isArray(itemsOrIds) ? itemsOrIds : []
  const globalIds = new Set()
  const wsIds = new Set()
  for (const entry of list) {
    if (entry && typeof entry === 'object') {
      const id = String(entry.id || '').trim()
      if (!id || id.startsWith('line-')) continue
      if (entry.scope === 'workspace') wsIds.add(id)
      else globalIds.add(id)
    } else {
      const id = String(entry || '').trim()
      if (id && !id.startsWith('line-')) globalIds.add(id)
    }
  }
  const dir = customDir && String(customDir).trim() ? String(customDir).trim() : defaultChiefMemoryDir()
  touchFileMemoryHits(defaultChiefMemoryFile(dir), globalIds)
  const wsFile = resolveExistingWorkspaceMemoryFile(dir, projectKey)
  if (wsFile && wsIds.size > 0) touchFileMemoryHits(wsFile, wsIds)
}

export function builtinMarkdownPrefetch(slotCfg, {
  query,
  topK,
  recordHit = false,
  explicitReinforce = false,
  invocationMode = '',
  includeAllOnMiss = false,
  includeSuperseded = false,
  includeArchived = false,
  includeExpired = false,
  trustedOnly = false,
  minScore,
  enableMmr = true,
  projectKey = '',
} = {}) {
  const effectiveTopK = Math.max(1, Number(topK !== undefined ? topK : (slotCfg && slotCfg.topK)) || 5)
  const dir = (slotCfg && slotCfg.vaultPath && slotCfg.vaultPath.trim()) || defaultChiefMemoryDir()
  const halfLifeDays = (slotCfg && slotCfg.decayHalfLifeDays) || 21
  const safeKey = sanitizeMemoryProjectKey(projectKey)
  const rawAll = listBuiltinMemoryItems(dir, { halfLifeDays, projectKey: safeKey, scope: 'all' })
  if (!rawAll.length) {
    return { items: [], promptText: '', providerLabel: '自带记事本' }
  }
  const pool = rawAll.filter((it) => {
    if (!it) return false
    if (!includeArchived && it.status === 'archived') return false
    if (!includeSuperseded && it.supersededBy) return false
    if (!includeExpired && it.expired) return false
    if (trustedOnly && !isTrustedForReuse(it)) return false
    return true
  })
  if (!pool.length) {
    return { items: [], promptText: '', providerLabel: '自带记事本' }
  }
  // Enforce Index-first 200-line ceiling on active retrieval index without truncating truth MEMORY.md
  const all = pool.length > MAX_MEMORY_INDEX_LINES
    ? pool.slice().sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || (b.vitality || 0) - (a.vitality || 0)).slice(0, MAX_MEMORY_INDEX_LINES)
    : pool

  const indexPath = builtinIndexFile(dir, safeKey ? 'workspace' : 'global', safeKey)
  const { index: derivedIndex } = loadOrRebuildDerivedIndex(indexPath, all)

  const qStr = String(query || '').trim()
  let picked = []
  if (qStr) {
    const fused = fuseAndRerankCandidates(all, qStr, {
      topK: effectiveTopK,
      minScore: Number.isFinite(Number(minScore)) ? Number(minScore) : (includeAllOnMiss ? 0 : 0.2),
      enableMmr,
      derivedIndex,
      includeAllOnMiss,
    })
    picked = fused.map(({ item: it, score, lexScore, graphScore, agreementHit, mmrApplied }) => {
      let preview = it.preview
      if (it.supersededBy) {
        preview = `[已过时 -> 见 ${it.supersededBy}] ${it.preview}`
      }
      return {
        ...it,
        preview,
        lexScore,
        graphScore,
        agreementHit,
        mmrApplied,
        score: Number(score.toFixed(3)),
      }
    })
  }

  if (picked.length < effectiveTopK && (!qStr || includeAllOnMiss)) {
    const pickedIds = new Set(picked.map(p => `${p.scope || 'global'}:${p.id}`))
    const pinnedExtras = all.filter(x => x.pinned && !pickedIds.has(`${x.scope || 'global'}:${x.id}`))
    for (const pe of pinnedExtras) {
      if (picked.length >= effectiveTopK) break
      picked.push({ ...pe, score: Number(pe.score) || 1 })
      pickedIds.add(`${pe.scope || 'global'}:${pe.id}`)
    }
    if (includeAllOnMiss) {
      for (const cand of all) {
        if (picked.length >= effectiveTopK) break
        const key = `${cand.scope || 'global'}:${cand.id}`
        if (!pickedIds.has(key)) {
          picked.push({ ...cand, score: Number(cand.score) || 0.1 })
          pickedIds.add(key)
        }
      }
    }
  } else if (!qStr && !picked.length && all.length <= 8) {
    picked = all.slice(0, Math.min(4, effectiveTopK)).map(it => ({ ...it, score: 0.5 }))
  }

  // Zero passive self-reinforcement: ONLY explicit tool invocation or explicitReinforce flag increments hits
  const allowReinforce = explicitReinforce === true || (invocationMode === 'explicit_tool' && recordHit === true)
  if (allowReinforce && picked.length > 0) {
    touchBuiltinMemoryHits(picked, dir, safeKey)
  }
  return {
    items: picked,
    promptText: '',
    providerLabel: '自带记事本',
  }
}

const PREFERENCE_SIGNAL_RE = /(?:记住|帮我记|别忘了|以后都|我习惯|我喜欢|我偏好|千万别|不要再|请总是|叫我|称呼|约定好)/
const WORKSPACE_SCOPE_SIGNAL_RE = /(?:本项目|这个项目|本仓库|这个仓库|当前项目|当前仓库|此项目|此仓库|this\s+repo|this\s+project|this\s+workspace)/i

export function builtinMarkdownSyncTurn(slotCfg, { userText, turnKind = 'chief_chat', projectKey = '' } = {}) {
  if (turnKind !== 'chief_chat') return { skipped: 'not-chief-chat' }
  const clean = scrubExternalMemoryText(userText).replace(/[\r\n]+/g, ' ').trim()
  if (!clean || clean.length < 4 || !PREFERENCE_SIGNAL_RE.test(clean)) {
    return { skipped: 'no-explicit-preference-signal' }
  }
  const dir = (slotCfg && slotCfg.vaultPath && slotCfg.vaultPath.trim()) || defaultChiefMemoryDir()
  const safeKey = sanitizeMemoryProjectKey(projectKey)
  const scope = safeKey && WORKSPACE_SCOPE_SIGNAL_RE.test(clean) ? 'workspace' : 'global'
  return addBuiltinMemoryItem(clean, dir, { scope, projectKey: safeKey })
}

const PLUGIN_DATA_EXT_RE = /\.(?:md|markdown|txt|json)$/i
const PLUGIN_IMPORT_NOISE_RE = /(?:例行压缩维护|静默压缩|压缩流程|细节抢救归档|无实质新内容|context\s*compact|auto[- ]compact|routine maintenance)/i
const DOC_FILE_SKIP_RE = /^(?:readme|changelog|history|contributing|license|code_of_conduct|security|package(?:-lock)?|tsconfig|pnpm-lock|yarn\.lock)(?:\.[^/\\]+)?$/i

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
