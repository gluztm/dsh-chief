/**
 * turn-telemetry.js — Pure in-memory ring-buffered telemetry collector for TTFT, TPS & KV cache hit rate.
 *
 * Design invariants:
 *   - Strictly zero filesystem I/O and zero persistence into chief-state.json.
 *   - Per-session ring buffer strictly capped at `maxTurns` (default 20), max sessions capped at `maxSessions` (default 64).
 *   - Zero external runtime dependencies; zero mutable exports (`export let/var`).
 *   - Graceful degradation when older hosts emit `assistant/message` without streaming `assistant/chunk` events.
 */

const DEFAULT_MAX_TURNS = 20
const DEFAULT_MAX_SESSIONS = 64
const NON_APPEND_OPS = new Set(['replace', 'delete', 'remove', 'truncate', 'drop', 'clear'])

function isNonAppendOp(op) {
  if (!op) return false
  return NON_APPEND_OPS.has(String(op).trim().toLowerCase())
}

function posNum(v) {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? n : 0
}

function nonNegNum(v) {
  if (typeof v !== 'number' && !(typeof v === 'string' && v.trim())) return null
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? n : null
}

function formatTokShort(n) {
  const v = Math.max(0, Math.round(Number(n) || 0))
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(v % 1_000_000 === 0 ? 0 : 1)}M`
  if (v >= 1_000) return `${Math.round(v / 1_000)}K`
  return String(v)
}

/**
 * Extract normalized usage numbers across OpenAI / Anthropic / DSH field spellings.
 * @param {any} raw
 */
export function extractTelemetryUsage(raw) {
  const u = raw && typeof raw === 'object' ? raw : null
  if (!u) return null
  const inRaw = u.inputTokens ?? u.promptTokens ?? u.prompt_tokens ?? u.input_tokens
  const outRaw = u.outputTokens ?? u.completionTokens ?? u.completion_tokens ?? u.output_tokens
  const cacheReadRaw = u.cacheReadTokens ?? u.prompt_cache_hit_tokens ?? u.cachedTokens ?? u.cache_read_input_tokens ?? u.cached_tokens ?? u.prompt_tokens_details?.cached_tokens
  const cacheWriteRaw = u.cacheWriteTokens ?? u.cacheCreationTokens ?? u.cache_creation_input_tokens ?? u.cache_write_tokens
  const totalRaw = u.totalTokens ?? u.total_tokens
  const costRaw = u.costCny ?? (/^(CNY|RMB)$/i.test(u.currency) ? u.cost : undefined)
  const planCostRaw = u.planCostCny ?? u.planEquivalentCostCny ?? u.equivalentCostCny

  const prompt = nonNegNum(inRaw)
  const inclusive = u.inputTokens == null && u.input_tokens == null && (u.prompt_tokens != null || u.promptTokens != null)
  const inputTokens = nonNegNum(u.prompt_cache_miss_tokens) ?? (inclusive && prompt !== null
    ? Math.max(0, prompt - (nonNegNum(cacheReadRaw) || 0)) : prompt)
  const outputTokens = nonNegNum(outRaw)
  const cacheReadTokens = nonNegNum(cacheReadRaw)
  const cacheWriteTokens = nonNegNum(cacheWriteRaw)
  const totalTokens = nonNegNum(totalRaw)
  const costCny = nonNegNum(costRaw)
  const planCostCny = nonNegNum(planCostRaw)

  if (
    inputTokens === null
    && outputTokens === null
    && cacheReadTokens === null
    && cacheWriteTokens === null
    && totalTokens === null
    && costCny === null
    && planCostCny === null
  ) {
    return null
  }
  return {
    inputTokens: inputTokens !== null ? Math.round(inputTokens) : 0,
    outputTokens: outputTokens !== null ? Math.round(outputTokens) : 0,
    cacheReadTokens: cacheReadTokens !== null ? Math.round(cacheReadTokens) : 0,
    cacheWriteTokens: cacheWriteTokens !== null ? Math.round(cacheWriteTokens) : 0,
    totalTokens: totalTokens !== null ? Math.round(totalTokens) : 0,
    costCny: costCny !== null ? Number(costCny) : 0,
    planCostCny: planCostCny !== null ? Number(planCostCny) : 0,
    reportedPrice: [u.costCny, u.cost, planCostRaw].some(v => v != null),
    hasInput: inputTokens !== null,
    hasOutput: outputTokens !== null,
    hasCacheRead: cacheReadTokens !== null,
    hasCacheWrite: cacheWriteTokens !== null,
  }
}

/**
 * Compute the active auto-compaction watermark aligned with `chief-compaction.js` v4.0.4 rules.
 * @param {any} contextUsage
 * @param {any} tacticalModes
 */
export function computeContextWatermark(contextUsage = null, tacticalModes = null) {
  const ctx = contextUsage && typeof contextUsage === 'object' ? contextUsage : {}
  const tm = tacticalModes && typeof tacticalModes === 'object' ? tacticalModes : {}
  const contextWindow = Math.max(0, Math.round(Number(ctx.contextWindow) || 0))
  const usedTokens = Math.max(0, Math.round(Number(ctx.usedTokens ?? ctx.totalTokens) || 0))

  const autoCompact = tm.autoCompact !== false
  const smartCompact = tm.smartCompact !== false && autoCompact
  if (!autoCompact) {
    return {
      policy: 'off',
      mode: 'off',
      label: '',
      thresholdTokens: 0,
      thresholdPct: 0,
      remainingTokens: null,
      exceeded: false,
    }
  }

  if (smartCompact) {
    const isLargeWindow = contextWindow >= 500_000
    const thresholdTokens = isLargeWindow
      ? 260_000
      : (contextWindow > 0 ? Math.round(contextWindow * 0.4) : 51_200)
    const thresholdPct = contextWindow > 0
      ? Number(((thresholdTokens / contextWindow) * 100).toFixed(1))
      : 40
    return {
      policy: 'smart',
      mode: isLargeWindow ? 'tokens' : 'pct',
      label: isLargeWindow ? `260K` : `${Math.round(thresholdPct)}%`,
      thresholdTokens,
      thresholdPct,
      remainingTokens: contextWindow > 0 ? Math.max(0, thresholdTokens - usedTokens) : null,
      exceeded: usedTokens > 0 && thresholdTokens > 0 && usedTokens >= thresholdTokens,
    }
  }

  const mode = tm.compactThresholdMode === 'tokens' ? 'tokens' : 'pct'
  if (mode === 'tokens') {
    const rawTok = Math.round(Number(tm.compactThresholdTokens) || 64_000)
    const thresholdTokens = Math.max(16_000, rawTok)
    const thresholdPct = contextWindow > 0
      ? Math.min(100, Number(((thresholdTokens / contextWindow) * 100).toFixed(1)))
      : 0
    return {
      policy: 'threshold',
      mode: 'tokens',
      label: formatTokShort(thresholdTokens),
      thresholdTokens,
      thresholdPct,
      remainingTokens: contextWindow > 0 ? Math.max(0, thresholdTokens - usedTokens) : null,
      exceeded: usedTokens > 0 && usedTokens >= thresholdTokens,
    }
  }

  const pct = Math.min(95, Math.max(10, Math.round(Number(tm.compactThresholdPct) || 80)))
  const thresholdTokens = contextWindow > 0 ? Math.round((contextWindow * pct) / 100) : 0
  return {
    policy: 'threshold',
    mode: 'pct',
    label: `${pct}%`,
    thresholdTokens,
    thresholdPct: pct,
    remainingTokens: contextWindow > 0 ? Math.max(0, thresholdTokens - usedTokens) : null,
    exceeded: usedTokens > 0 && thresholdTokens > 0 && usedTokens >= thresholdTokens,
  }
}

function emptyUsageBucket() {
  return {
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    totalTokens: 0,
    cumInputTokens: 0,
    cumCacheReadTokens: 0,
    cumCacheWriteTokens: 0,
    costCny: 0,
    planCostCny: 0,
    hasAny: false,
  }
}

function mergeStepUsage(step, incoming) {
  if (!incoming) return step
  const next = step || emptyUsageBucket()
  next.inputTokens = Math.max(next.inputTokens, incoming.inputTokens || 0)
  next.outputTokens = Math.max(next.outputTokens, incoming.outputTokens || 0)
  next.cacheReadTokens = Math.max(next.cacheReadTokens, incoming.cacheReadTokens || 0)
  next.cacheWriteTokens = Math.max(next.cacheWriteTokens, incoming.cacheWriteTokens || 0)
  next.totalTokens = Math.max(next.totalTokens, incoming.totalTokens || 0)
  next.costCny = Math.max(next.costCny, incoming.costCny || 0)
  next.planCostCny = Math.max(next.planCostCny, incoming.planCostCny || 0)
  for (const key of ['reportedPrice', 'hasInput', 'hasOutput', 'hasCacheRead']) next[key] ||= incoming[key]
  next.hasAny = true
  return next
}

function flushStepUsage(turn) {
  if (!turn || !turn.stepUsage || !turn.stepUsage.hasAny) return
  const s = turn.stepUsage
  const a = turn.accumUsage
  if (s.inputTokens > 0 || s.cacheReadTokens > 0) {
    a.inputTokens = s.inputTokens
    a.cacheReadTokens = s.cacheReadTokens
    a.cacheWriteTokens = Math.max(a.cacheWriteTokens, s.cacheWriteTokens)
  }
  a.cumInputTokens += s.inputTokens
  a.cumCacheReadTokens += s.cacheReadTokens
  a.cumCacheWriteTokens += s.cacheWriteTokens
  a.outputTokens += s.outputTokens
  a.totalTokens += s.totalTokens || (s.inputTokens + s.cacheReadTokens + s.outputTokens)
  a.costCny += s.costCny
  a.planCostCny += s.planCostCny
  for (const key of ['reportedPrice', 'hasInput', 'hasOutput', 'hasCacheRead']) a[key] ||= s[key]
  if (turn.parts.length < 100) turn.parts.push({ ref: turn.modelRef, at: turn.requestAt, usage: s })
  else turn.overflow = true
  a.hasAny = true
  turn.stepUsage = null
}

function extractModelRefFromEvent(event) {
  const data = event && event.data && typeof event.data === 'object' ? event.data : {}
  const cfg = data.header?.config || data.config || data.selection || data.message || event.message || data
  if (cfg && typeof cfg === 'object' && cfg.provider && cfg.model) {
    return `${String(cfg.provider).trim()}/${String(cfg.model).trim()}`
  }
  const ref = data.modelRef || event.modelRef || cfg.modelRef
  if (typeof ref === 'string' && ref.includes('/')) return ref.trim()
  return ''
}

function inspectChunkForOutput(data) {
  const chunk = data && data.chunk && typeof data.chunk === 'object' ? data.chunk : null
  if (chunk) {
    const t = String(chunk.type || '')
    if (t === 'usage' || t === 'finish') return { hit: false, kind: '', chars: 0 }
    if (t === 'text-delta' && typeof chunk.text === 'string' && chunk.text.length > 0) {
      return { hit: true, kind: 'text', chars: chunk.text.length }
    }
    if (t === 'reasoning-delta' && typeof chunk.text === 'string' && chunk.text.length > 0) {
      return { hit: true, kind: 'reasoning', chars: chunk.text.length }
    }
    if (t === 'tool-call-delta') {
      const argLen = typeof chunk.arguments === 'string' ? chunk.arguments.length
        : (typeof chunk.delta === 'string' ? chunk.delta.length : 1)
      return { hit: true, kind: 'tool', chars: Math.max(1, argLen) }
    }
    if (t === 'block-start' && chunk.blockType) {
      if (chunk.blockType === 'reasoning' || chunk.blockType === 'thinking') {
        return { hit: true, kind: 'reasoning', chars: 0 }
      }
      if (chunk.blockType === 'text') {
        return { hit: false, kind: '', chars: 0 }
      }
      return { hit: true, kind: 'tool', chars: 0 }
    }
    if (t === 'block-end' && chunk.block && typeof chunk.block === 'object') {
      if (chunk.block.type === 'reasoning' || chunk.block.type === 'thinking') {
        const txt = typeof chunk.block.text === 'string' ? chunk.block.text : ''
        return { hit: txt.length > 0, kind: 'reasoning', chars: txt.length }
      }
      if (chunk.block.type === 'text') {
        const txt = typeof chunk.block.text === 'string' ? chunk.block.text : ''
        return { hit: txt.length > 0, kind: 'text', chars: txt.length }
      }
      return { hit: true, kind: 'tool', chars: 0 }
    }
    return { hit: false, kind: '', chars: 0 }
  }
  if (typeof data?.text === 'string' && data.text.length > 0) {
    return { hit: true, kind: 'text', chars: data.text.length }
  }
  return { hit: false, kind: '', chars: 0 }
}

function estimateCharsFromAssistantMessage(data) {
  if (!data || typeof data !== 'object') return 0
  if (typeof data.text === 'string' && data.text.length > 0) return data.text.length
  const content = data.message && Array.isArray(data.message.content)
    ? data.message.content
    : (Array.isArray(data.content) ? data.content : null)
  if (!Array.isArray(content)) return 0
  let total = 0
  for (const part of content) {
    if (!part || typeof part !== 'object') continue
    if (typeof part.text === 'string') total += part.text.length
    else if (typeof part.thinking === 'string') total += part.thinking.length
    else if (part.type === 'tool_use' || part.type === 'tool-call' || part.type === 'toolCall') {
      total += 24
    }
  }
  return total
}

function roundAvg(values, digits = 1) {
  const valid = values.filter(v => typeof v === 'number' && Number.isFinite(v) && v >= 0)
  if (!valid.length) return null
  const sum = valid.reduce((a, b) => a + b, 0)
  return Number((sum / valid.length).toFixed(digits))
}

function normalizeReasonKind(raw) {
  if (!raw) return ''
  if (typeof raw === 'string') return raw.toLowerCase()
  if (typeof raw === 'object' && raw.kind) return String(raw.kind).toLowerCase()
  return ''
}

/**
 * Create a pure in-memory telemetry collector for active DSH sessions.
 * @param {{ maxTurns?: number, maxSessions?: number, priceBook?: any }} [opts]
 */
export function createTurnTelemetry({ maxTurns = DEFAULT_MAX_TURNS, maxSessions = DEFAULT_MAX_SESSIONS, priceBook = null } = {}) {
  const capTurns = Math.max(1, Math.min(100, Math.round(Number(maxTurns) || DEFAULT_MAX_TURNS)))
  const capSessions = Math.max(4, Math.min(256, Math.round(Number(maxSessions) || DEFAULT_MAX_SESSIONS)))
  const sessions = new Map()

  function account(bucket, parts, reported, entry) {
    if (!priceBook || reported) return
    let priced = false
    let missed = false
    for (const { ref, at, usage: u } of parts) {
      if (!u || !(u.totalTokens || u.inputTokens || u.outputTokens || u.cacheReadTokens)) continue
      if (u.reportedPrice) { priced = true; continue }
      const price = ref && at && priceBook.quote(ref, at)
      if (!price || !u.hasInput || !u.hasOutput || u.cacheWriteTokens ||
          (!u.hasCacheRead && price.rates[0] !== price.rates[1]) ||
          (u.totalTokens && u.totalTokens !== u.inputTokens + u.cacheReadTokens + u.outputTokens)) {
        missed = true
        continue
      }
      const counts = [u.inputTokens, u.cacheReadTokens, u.outputTokens]
      const costs = counts.map((n, i) => n * price.rates[i] / 1000000)
      const amount = costs.reduce((sum, x) => sum + x, 0)
      if (!Number.isFinite(amount)) { missed = true; continue }
      const ledger = bucket.estimates
      const key = JSON.stringify([ref, price.source, price.at, price.band])
      let row = ledger.get(key)
      if (!row) {
        if (ledger.size >= 64) { missed = true; continue }
        row = { ref, ...price, tokens: [0,0,0], costs: [0,0,0] }
        ledger.set(key, row)
      }
      counts.forEach((n, i) => { row.tokens[i] += n; row.costs[i] += costs[i] })
      entry.estimatedCny = (entry.estimatedCny || 0) + amount
      bucket.totals.estimatedCny = (bucket.totals.estimatedCny || 0) + amount
      priced = true
    }
    if (missed || (!priced && entry.totalTokens)) bucket.totals.unpricedTurns = (bucket.totals.unpricedTurns || 0) + 1
  }

  function getOrCreateBucket(rootId) {
    const key = String(rootId || '').trim()
    if (!key) return null
    let bucket = sessions.get(key)
    if (!bucket) {
      if (sessions.size >= capSessions) {
        const oldestKey = sessions.keys().next().value
        if (oldestKey) sessions.delete(oldestKey)
      }
      bucket = {
        activeTurn: null,
        estimates: new Map(),
        turns: [],
        totals: {
          turnsCount: 0,
          inputTokens: 0,
          outputTokens: 0,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          totalTokens: 0,
          costCny: 0,
          planCostCny: 0,
        },
        hydratedCount: -1,
        lastModelRef: '',
        updatedAt: 0,
      }
      sessions.set(key, bucket)
    }
    return bucket
  }

  function observeSessionEvent(rootId, agentId, event, nowOverride, historical = false) {
    try {
      if (!rootId || !event || typeof event !== 'object') return null
      if (event.replay === true) return null
      const rid = String(rootId).trim()
      const aid = String(agentId || rid).trim()
      if (!rid || aid !== rid) return null

      const type = String(event.type || '')
      if (!type) return null
      const eventTs = posNum(nowOverride ?? event.at ?? event.time ?? event.timestamp)
      const now = eventTs > 0 ? Math.round(eventTs) : Date.now()
      const data = event.data && typeof event.data === 'object' ? event.data : {}

      const priceTime = historical && !posNum(event.at ?? event.time ?? event.timestamp) ? 0 : now
      if (type === 'request/header' || type === 'model/selection') {
        const modelRef = extractModelRefFromEvent(event)
        if (modelRef) {
          const bucket = getOrCreateBucket(rid)
          if (bucket) {
            bucket.lastModelRef = modelRef
            if (bucket.activeTurn && (type === 'request/header' || !bucket.activeTurn.modelRef)) {
              const active = bucket.activeTurn
              if (modelRef !== active.modelRef) flushStepUsage(active)
              active.modelRef = modelRef
              active.requestAt = priceTime
            }
            bucket.updatedAt = now
          }
        }
        return null
      }

      if (type === 'turn/start') {
        const bucket = getOrCreateBucket(rid)
        if (!bucket) return null
        const turnNum = posNum(data.turn) > 0 ? Math.round(posNum(data.turn)) : (bucket.totals.turnsCount + 1)
        const modelRef = extractModelRefFromEvent(event) || bucket.lastModelRef || ''
        if (modelRef) bucket.lastModelRef = modelRef
        bucket.activeTurn = {
          turn: turnNum,
          startedAt: now,
          firstChunkAt: 0,
          firstChunkKind: '',
          sawStreamChunks: false,
          streamChars: 0,
          fallbackChars: 0,
          modelRef,
          parts: [], requestAt: priceTime,
          stepUsage: null,
          accumUsage: emptyUsageBucket(),
        }
        bucket.updatedAt = now
        return null
      }

      if (type === 'assistant/chunk') {
        if (isNonAppendOp(event.surfaceOp)) return null
        const bucket = getOrCreateBucket(rid)
        if (!bucket || !bucket.activeTurn) return null
        const t = bucket.activeTurn
        const rawUsage = (data.chunk && data.chunk.type === 'usage' ? (data.chunk.usage || data.chunk) : null) || data.usage || event.usage
        if (rawUsage) {
          t.stepUsage = mergeStepUsage(t.stepUsage, extractTelemetryUsage(rawUsage))
        }
        const hit = inspectChunkForOutput(data)
        if (hit.hit) {
          if (!t.sawStreamChunks) {
            t.sawStreamChunks = true
            t.firstChunkAt = Math.max(t.startedAt, now)
            t.firstChunkKind = hit.kind
          }
          t.streamChars += hit.chars
        }
        bucket.updatedAt = now
        return null
      }

      if (type === 'assistant/message') {
        if (isNonAppendOp(event.surfaceOp)) return null
        const bucket = getOrCreateBucket(rid)
        if (!bucket || !bucket.activeTurn) return null
        const t = bucket.activeTurn
        const model = extractModelRefFromEvent(event)
        if (model) t.modelRef = bucket.lastModelRef = model
        const rawUsage = event.usage || data.usage || (event.message && event.message.usage) || (data.message && data.message.usage)
        if (rawUsage) {
          t.stepUsage = mergeStepUsage(t.stepUsage, extractTelemetryUsage(rawUsage))
        }
        if (!t.sawStreamChunks) {
          t.fallbackChars += estimateCharsFromAssistantMessage(data)
        }
        bucket.updatedAt = now
        return null
      }

      if (type === 'step/start' || type === 'tool/result') {
        const bucket = sessions.get(rid)
        if (!bucket || !bucket.activeTurn) return null
        flushStepUsage(bucket.activeTurn)
        bucket.activeTurn.requestAt = priceTime
        bucket.updatedAt = now
        return null
      }

      if (type === 'turn/end') {
        const bucket = sessions.get(rid)
        if (!bucket || !bucket.activeTurn) return null
        const t = bucket.activeTurn
        flushStepUsage(t)
        // The final event can repeat cumulative usage already observed across steps.
        const finalUsage = extractTelemetryUsage(data.usage || event.usage)
        if (finalUsage) {
          const a = t.accumUsage
          a.cumInputTokens = Math.max(a.cumInputTokens, finalUsage.inputTokens)
          a.cumCacheReadTokens = Math.max(a.cumCacheReadTokens, finalUsage.cacheReadTokens)
          a.cumCacheWriteTokens = Math.max(a.cumCacheWriteTokens, finalUsage.cacheWriteTokens)
          a.outputTokens = Math.max(a.outputTokens, finalUsage.outputTokens)
          a.costCny = Math.max(a.costCny, finalUsage.costCny)
          a.planCostCny = Math.max(a.planCostCny, finalUsage.planCostCny)
          a.totalTokens = Math.max(a.totalTokens, finalUsage.totalTokens,
            a.cumInputTokens + a.cumCacheReadTokens + a.outputTokens)
          if (!a.inputTokens && !a.cacheReadTokens) {
            a.inputTokens = finalUsage.inputTokens
            a.cacheReadTokens = finalUsage.cacheReadTokens
            a.cacheWriteTokens = finalUsage.cacheWriteTokens
          }
        }

        const endedAt = Math.max(t.startedAt, now)
        const durationMs = Math.max(1, endedAt - t.startedAt)
        const hasStream = Boolean(t.sawStreamChunks && t.firstChunkAt >= t.startedAt)
        const ttftMs = hasStream ? Math.max(0, t.firstChunkAt - t.startedAt) : null
        const genMs = hasStream ? Math.max(50, endedAt - t.firstChunkAt) : Math.max(50, durationMs)

        let estimatedTps = !hasStream
        let outTokens = t.accumUsage.outputTokens
        if (outTokens <= 0) {
          const chars = t.streamChars || t.fallbackChars
          if (chars > 0) {
            outTokens = Math.max(1, Math.round(chars / 3))
            estimatedTps = true
          }
        }
        const tps = outTokens > 0 ? Number((outTokens / (genMs / 1000)).toFixed(1)) : null
        const inTokens = t.accumUsage.inputTokens
        const cacheReadTokens = t.accumUsage.cacheReadTokens
        const cacheWriteTokens = t.accumUsage.cacheWriteTokens
        const cacheDenom = inTokens + cacheReadTokens
        const cacheHitRate = cacheDenom > 0 ? Number(((cacheReadTokens / cacheDenom) * 100).toFixed(1)) : null
        const recordTotal = inTokens + cacheReadTokens + outTokens

        const entry = {
          turn: t.turn,
          at: endedAt,
          startedAt: t.startedAt,
          durationMs,
          genMs,
          ttftMs,
          tps,
          estimatedTps,
          hasStreamChunks: hasStream,
          firstChunkKind: t.firstChunkKind || '',
          inputTokens: inTokens,
          outputTokens: outTokens,
          outputTokensEstimated: t.accumUsage.outputTokens <= 0 && outTokens > 0,
          cacheReadTokens,
          cacheWriteTokens,
          cacheHitRate,
          totalTokens: recordTotal,
          costCny: t.accumUsage.costCny > 0 ? t.accumUsage.costCny : 0,
          modelRef: t.modelRef || bucket.lastModelRef || '',
          reason: normalizeReasonKind(data.reason),
        }

        bucket.turns.push(entry)
        if (bucket.turns.length > capTurns) {
          bucket.turns.splice(0, bucket.turns.length - capTurns)
        }
        const totIn = t.accumUsage.cumInputTokens || inTokens
        const totCacheRead = t.accumUsage.cumCacheReadTokens || cacheReadTokens
        const totCacheWrite = t.accumUsage.cumCacheWriteTokens || cacheWriteTokens
        const entryPlanCost = t.accumUsage.planCostCny > 0 ? t.accumUsage.planCostCny : 0
        bucket.totals.turnsCount += 1
        bucket.totals.inputTokens += totIn
        bucket.totals.outputTokens += t.accumUsage.outputTokens
        bucket.totals.cacheReadTokens += totCacheRead
        bucket.totals.cacheWriteTokens += totCacheWrite
        bucket.totals.totalTokens += t.accumUsage.totalTokens
        bucket.totals.costCny += entry.costCny
        bucket.totals.planCostCny += entryPlanCost
        const usage = t.accumUsage
        const parts = t.parts
        const complete = !t.overflow && parts.length && [
          ['inputTokens', totIn], ['cacheReadTokens', totCacheRead], ['outputTokens', usage.outputTokens],
        ].every(([key, n]) => parts.reduce((total, p) => total + p.usage[key], 0) === n)
        const billable = complete ? parts : (!parts.length && finalUsage
          ? [{ ref: entry.modelRef, at: t.requestAt, usage: finalUsage }] : [])
        account(bucket, billable, finalUsage?.reportedPrice || (!complete && usage.reportedPrice), entry)
        bucket.activeTurn = null
        bucket.updatedAt = endedAt
        return entry
      }

      return null
    } catch {
      return null
    }
  }

  function getSnapshot(rootId, { now = Date.now(), priceRef = '', contextUsage = null, tacticalModes = null, coldResume = null, llmLedger = null } = {}) {
    const rid = String(rootId || '').trim()
    const bucket = rid ? sessions.get(rid) : null
    const ctxRaw = contextUsage && typeof contextUsage === 'object' ? contextUsage : null
    const contextWindow = Math.max(0, Math.round(Number(ctxRaw?.contextWindow) || 0))
    const systemTokens = Math.max(0, Math.round(Number(ctxRaw?.systemTokens) || 0))
    const toolsTokens = Math.max(0, Math.round(Number(ctxRaw?.toolsTokens) || 0))
    const messageTokens = Math.max(0, Math.round(Number(ctxRaw?.messageTokens) || 0))
    const usedTokens = Math.max(0, Math.round(Number(ctxRaw?.usedTokens ?? ctxRaw?.totalTokens) || (systemTokens + toolsTokens + messageTokens)))
    const pct = contextWindow > 0 ? Math.min(100, Number(((usedTokens / contextWindow) * 100).toFixed(1))) : 0
    const watermark = computeContextWatermark(
      { contextWindow, usedTokens },
      tacticalModes,
    )

    const history = bucket ? bucket.turns.slice(-capTurns) : []
    const latest = history.length ? history[history.length - 1] : null
    const tail5 = history.slice(-5)
    const avg5 = {
      count: tail5.length,
      ttftMs: roundAvg(tail5.map(r => r.ttftMs), 0),
      tps: roundAvg(tail5.map(r => r.tps), 1),
      cacheHitRate: roundAvg(tail5.map(r => r.cacheHitRate), 1),
    }

    let live = null
    if (bucket && bucket.activeTurn) {
      const a = bucket.activeTurn
      const curNow = Math.max(a.startedAt, Math.round(Number(now) || Date.now()))
      const elapsedMs = Math.max(0, curNow - a.startedAt)
      const hasStream = Boolean(a.sawStreamChunks && a.firstChunkAt >= a.startedAt)
      const ttftMs = hasStream ? Math.max(0, a.firstChunkAt - a.startedAt) : null
      const liveOut = (a.accumUsage.outputTokens + (a.stepUsage ? a.stepUsage.outputTokens : 0))
      const estOut = liveOut > 0 ? liveOut : (a.streamChars > 0 ? Math.max(1, Math.round(a.streamChars / 3)) : 0)
      const genMs = hasStream ? Math.max(200, curNow - a.firstChunkAt) : 0
      const liveTps = (hasStream && estOut > 0 && genMs > 0) ? Number((estOut / (genMs / 1000)).toFixed(1)) : null
      live = {
        active: true,
        turn: a.turn,
        startedAt: a.startedAt,
        elapsedMs,
        ttftMs,
        liveTps,
        estimatedTps: hasStream && liveOut <= 0 && estOut > 0,
        waitingFirstToken: !hasStream,
        modelRef: a.modelRef || bucket.lastModelRef || '',
      }
    }

    const tot = bucket ? bucket.totals : {
      turnsCount: 0,
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      totalTokens: 0,
      costCny: 0,
      planCostCny: 0,
    }
    const totCacheDenom = tot.inputTokens + tot.cacheReadTokens
    const cumulativeCacheHitRate = totCacheDenom > 0
      ? Number(((tot.cacheReadTokens / totCacheDenom) * 100).toFixed(1))
      : null

    const cache = {
      hitRate: latest ? latest.cacheHitRate : null,
      cumulativeHitRate: cumulativeCacheHitRate,
      cacheReadTokens: latest ? latest.cacheReadTokens : 0,
      inputTokens: latest ? latest.inputTokens : 0,
      totalCacheReadTokens: tot.cacheReadTokens,
      state: String((coldResume && coldResume.cacheState) || 'unknown'),
      idleMin: coldResume && Number.isFinite(Number(coldResume.idleMin)) ? Number(coldResume.idleMin) : null,
      ttlMin: coldResume && Number.isFinite(Number(coldResume.ttlMin)) ? Number(coldResume.ttlMin) : null,
      remainingWarmMin: (coldResume && Number.isFinite(Number(coldResume.idleMin)) && Number.isFinite(Number(coldResume.ttlMin)))
        ? Math.max(0, Math.round(Number(coldResume.ttlMin) - Number(coldResume.idleMin)))
        : null,
    }

    const degradedNoStreamChunks = history.length > 0 && history.every(r => !r.hasStreamChunks)
    const chiefUsage = llmLedger && typeof llmLedger === 'object'
      ? {
          totalCalls: Math.max(0, Number(llmLedger.totalCalls) || 0),
          totalTokens: Math.max(0, Number(llmLedger.totalTokens) || 0),
        }
      : null

    const ref = String(priceRef || ctxRaw?.modelRef || bucket?.lastModelRef || '')
    const pricing = priceBook && ref ? priceBook.describe(ref) : null
    return {
      pricing,
      estimates: bucket ? [...bucket.estimates.values()].map(row => ({ ...row, costs: [...row.costs], tokens: [...row.tokens] })) : [],
      maxHistory: capTurns,
      context: {
        afterCompaction: Boolean(ctxRaw?.afterCompaction),
        usedTokens,
        contextWindow,
        pct,
        systemTokens,
        toolsTokens,
        messageTokens,
        otherTokens: Math.max(0, usedTokens - systemTokens - toolsTokens - messageTokens),
        source: String(ctxRaw?.source || 'estimate'),
        modelRef: String(ctxRaw?.modelRef || (bucket && bucket.lastModelRef) || ''),
        reasoningEffort: String(ctxRaw?.reasoningEffort || ''),
        watermark,
      },
      live,
      latest,
      avg5,
      cache,
      totals: { ...tot },
      chiefUsage,
      history,
      degradedNoStreamChunks,
      updatedAt: bucket ? bucket.updatedAt : 0,
    }
  }

  function hydrateFromSessionEvents(rootId, rawEvents) {
    try {
      const rid = String(rootId || '').trim()
      if (!rid || !Array.isArray(rawEvents) || rawEvents.length === 0) return false
      const existing = sessions.get(rid)
      if (existing && (existing.turns.length > 0 || existing.hydratedCount === rawEvents.length)) return false
      const bucket = getOrCreateBucket(rid)
      if (!bucket) return false
      bucket.hydratedCount = rawEvents.length

      const liveTurn = bucket.activeTurn
      const liveModel = bucket.lastModelRef
      bucket.activeTurn = null
      try {
        let fallbackTurn = 0
        let prevTs = 0
        for (const raw of rawEvents) {
          if (!raw || typeof raw !== 'object') continue
          const type = String(raw.type || '')
          if (!type) continue
          const evTs = posNum(raw.at ?? raw.time ?? raw.timestamp)
          const now = evTs > 0 ? Math.round(evTs) : (prevTs > 0 ? prevTs + 1000 : Date.now())
          if (liveTurn && evTs >= liveTurn.startedAt) break
          if (type === 'request/header' || type === 'model/selection' || type === 'turn/start' || type === 'assistant/chunk' || type === 'step/start' || type === 'tool/result' || type === 'turn/end') {
            const cleanEv = raw.replay === true ? { ...raw, replay: false } : raw
            observeSessionEvent(rid, rid, cleanEv, now, true)
            prevTs = now
            continue
          }
          if (type === 'assistant/message') {
            if (isNonAppendOp(raw.surfaceOp)) continue
            if (bucket.activeTurn) {
              const cleanEv = raw.replay === true ? { ...raw, replay: false } : raw
              observeSessionEvent(rid, rid, cleanEv, now, true)
            } else {
              const data = raw.data && typeof raw.data === 'object' ? raw.data : {}
              const rawUsage = raw.usage || data.usage || (raw.message && raw.message.usage) || (data.message && data.message.usage)
              const u = extractTelemetryUsage(rawUsage)
              const chars = estimateCharsFromAssistantMessage(data)
              const startTs = prevTs > 0 && now >= prevTs && (now - prevTs) <= 600_000 ? prevTs : Math.max(0, now - 2000)
              const durationMs = Math.max(100, now - startTs)
              let estimatedTps = true
              let outTokens = u ? u.outputTokens : 0
              if (outTokens <= 0 && chars > 0) outTokens = Math.max(1, Math.round(chars / 3))
              const tps = outTokens > 0 ? Number((outTokens / (Math.max(50, durationMs) / 1000)).toFixed(1)) : null
              const inTokens = u ? u.inputTokens : 0
              const cacheReadTokens = u ? u.cacheReadTokens : 0
              const cacheWriteTokens = u ? u.cacheWriteTokens : 0
              const cacheDenom = inTokens + cacheReadTokens
              const cacheHitRate = cacheDenom > 0 ? Number(((cacheReadTokens / cacheDenom) * 100).toFixed(1)) : null
              const costCny = u && u.costCny > 0 ? u.costCny : 0
              const planCostCny = u && u.planCostCny > 0 ? u.planCostCny : 0
              fallbackTurn += 1
              const entry = {
                turn: fallbackTurn,
                at: now,
                startedAt: startTs,
                durationMs,
                genMs: durationMs,
                ttftMs: null,
                tps,
                estimatedTps,
                hasStreamChunks: false,
                firstChunkKind: '',
                inputTokens: inTokens,
                outputTokens: outTokens,
                outputTokensEstimated: !(u && u.outputTokens > 0) && outTokens > 0,
                cacheReadTokens,
                cacheWriteTokens,
                cacheHitRate,
                totalTokens: inTokens + cacheReadTokens + outTokens,
                costCny,
                modelRef: extractModelRefFromEvent(raw) || bucket.lastModelRef || '',
                reason: 'hydrated',
              }
              bucket.turns.push(entry)
              if (bucket.turns.length > capTurns) bucket.turns.splice(0, bucket.turns.length - capTurns)
              bucket.totals.turnsCount += 1
              bucket.totals.inputTokens += inTokens
              bucket.totals.outputTokens += u ? u.outputTokens : 0
              bucket.totals.cacheReadTokens += cacheReadTokens
              bucket.totals.cacheWriteTokens += cacheWriteTokens
              bucket.totals.totalTokens += u?.totalTokens || (inTokens + cacheReadTokens + (u ? u.outputTokens : 0))
              bucket.totals.costCny += costCny
              bucket.totals.planCostCny += planCostCny
              if (entry.modelRef) bucket.lastModelRef = entry.modelRef
              account(bucket, [{ ref: entry.modelRef, at: evTs, usage: u }], u?.reportedPrice, entry)
              bucket.updatedAt = now
            }
            prevTs = now
          } else if (evTs > 0) {
            prevTs = now
          }
        }
        return bucket.turns.length > 0
      } finally {
        bucket.activeTurn = liveTurn
        if (liveTurn) bucket.lastModelRef = liveModel
      }
    } catch {
      return false
    }
  }

  function hydrateSession(rootId, runtime) {
    if (!rootId || rootId === 'global' || sessions.get(rootId)?.turns.length) return false
    try {
      const session = runtime?.get?.('agents')?.get?.(rootId)?.session
      return hydrateFromSessionEvents(rootId, session?.ownEvents?.() || session?.snapshotEvents?.())
    } catch {
      return false
    }
  }

  function clearSession(rootId) {
    const rid = String(rootId || '').trim()
    if (!rid) return false
    return sessions.delete(rid)
  }

  return {
    observeSessionEvent,
    hydrateFromSessionEvents,
    hydrateSession,
    getSnapshot,
    clearSession,
  }
}
