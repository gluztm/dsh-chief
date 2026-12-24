/**
 * extmem-mcp-connector.js — MCP Streamable HTTP (JSON-RPC 2.0 + SSE) connector.
 * Extracted from external-memory-connectors.js; zero child_process imports.
 */
import { clamp, scrubExternalMemoryText, isAllowedCredentialEnvName, isUnsafeLocalVaultPath } from '../core/state-schema.js'

export const MCP_PROTOCOL_VERSION = '2024-11-05'
const MCP_CACHE_TTL_MS = 60_000
export const MCP_CLIENT_INFO = { name: 'dsh-chief', version: '2.6.0' }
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

export function normalizeExternalItems(rawItems, fallbackSource = '') {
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
