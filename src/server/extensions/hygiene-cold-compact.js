/**
 * hygiene-cold-compact.js
 *
 * Cold-Resume Compact (DSH Chief v2.6.0):
 *   - Strictly protects warm prefix cache (refuses auto/unforced compaction while warm);
 *   - Once idle >= coldCacheTtlMin AND tokens >= coldResumeMinTokens, runs:
 *       Stage 1: Host `ctx.toolResultPruner.pruneSession(ag.session)` (zero-cost middle pruning);
 *       Stage 2: `harvestTurnDetailsToArchive` into Session Cabinet + disk verify;
 *       Stage 3: Host compliant `/compact` (`compactSessionNow`, preserving tool_call/tool_result pairing).
 *   - Maintains 0-byte isolation on sessions where Chief is not enabled.
 */

import {
  CHAT_CAP,
  clamp,
  nextId,
  formatCompactTokenShort,
  resolveWorkspaceConfig,
  normalizeTacticalModes,
  isChiefSessionEnabled,
  loadChiefState,
  mutateChiefState,
  ensureWorkspace,
  formatCompactionReceiptText,
} from '../core/chief-state.js'

const COLD_COMPACT_COOLDOWN_MS = 10 * 60_000

function fallbackMeasureTokensFromAgent(agent) {
  if (!agent || !agent.session) return null
  try {
    let totalTokens = 0
    let seq = 0
    let contextWindow = 128_000
    if (typeof agent.session.ownEvents === 'function') {
      const events = agent.session.ownEvents() || []
      seq = events.length
      for (let i = events.length - 1; i >= 0; i -= 1) {
        const ev = events[i]
        if (!ev) continue
        if (ev.type === 'compaction/summary' || ev.type === 'compaction/applied') break
        const usage = ev.usage || (ev.message && ev.message.usage) || (ev.data && ev.data.usage)
        if (usage && typeof usage === 'object') {
          const calc = (Number(usage.inputTokens) || 0)
            + (Number(usage.cacheReadTokens) || 0)
            + (Number(usage.outputTokens) || 0)
          totalTokens = Number(usage.totalTokens) || calc
          if (Number(usage.contextWindow) > 0) contextWindow = Number(usage.contextWindow)
          if (totalTokens > 0) break
        }
      }
    }
    return totalTokens > 0 ? { totalTokens, contextWindow, seq } : null
  } catch {
    return null
  }
}

export function inspectPostCompactionState(agent) {
  const empty = {
    inspected: false,
    hasCompaction: false,
    lastCompactIdx: -1,
    postUserCount: 0,
    postAssistantCount: 0,
    postTurnCount: 0,
    alreadyCompacted: false,
  }
  if (!agent || !agent.session || typeof agent.session.ownEvents !== 'function') return empty
  try {
    const events = agent.session.ownEvents()
    if (!Array.isArray(events)) return empty
    let lastCompactIdx = -1
    for (let i = events.length - 1; i >= 0; i -= 1) {
      const ev = events[i]
      if (!ev || !ev.type) continue
      if (
        ev.type === 'compaction/summary'
        || ev.type === 'compaction/applied'
        || (ev.type === 'compaction/end' && !(ev.data && ev.data.error))
      ) {
        lastCompactIdx = i
        break
      }
    }
    if (lastCompactIdx < 0) return { ...empty, inspected: true }

    let postUserCount = 0
    let postAssistantCount = 0
    let postTurnCount = 0
    for (let i = lastCompactIdx + 1; i < events.length; i += 1) {
      const ev = events[i]
      if (!ev || !ev.type) continue
      const t = String(ev.type)
      if (t === 'system/message' || t.startsWith('command/') || t.startsWith('compaction/')) continue
      if (t === 'user/message' || t === 'message/user') {
        const evData = ev.data && typeof ev.data === 'object' ? ev.data : {}
        const msgObj = evData.message && typeof evData.message === 'object' ? evData.message : evData
        const srcKind = String((evData.source && evData.source.kind) || (msgObj.source && msgObj.source.kind) || '').trim()
        if (srcKind === 'dsh-chief-digest' || srcKind === 'dsh-chief-ext-context' || srcKind === 'dsh-chief-system') {
          continue
        }
        postUserCount += 1
      } else if (t === 'assistant/message' || t === 'message/assistant') {
        postAssistantCount += 1
      } else if (t === 'turn/end' || t === 'tool/result') {
        postTurnCount += 1
      }
    }
    const hasNewConversation = (postUserCount > 0 && (postAssistantCount > 0 || postTurnCount > 0))
      || postAssistantCount > 0
      || postTurnCount > 0
    return {
      inspected: true,
      hasCompaction: true,
      lastCompactIdx,
      postUserCount,
      postAssistantCount,
      postTurnCount,
      alreadyCompacted: !hasNewConversation,
    }
  } catch {
    return empty
  }
}

async function resolveAgentHandleAsync(rt, sid) {
  if (!rt || !sid) return null
  try {
    const agents = typeof rt.get === 'function' ? rt.get('agents') : null
    const live = agents && typeof agents.get === 'function' ? agents.get(sid) : null
    if (live) return live
    const ctrl = typeof rt.get === 'function' ? rt.get('sessionController') : null
    if (ctrl && typeof ctrl.resolveAgent === 'function') {
      const resolved = await ctrl.resolveAgent(sid)
      if (resolved && resolved.agent) return resolved.agent
    }
  } catch {}
  return null
}

function resolveAgentHandleSync(rt, sid) {
  if (!rt || !sid) return null
  try {
    const agents = typeof rt.get === 'function' ? rt.get('agents') : null
    return agents && typeof agents.get === 'function' ? (agents.get(sid) || null) : null
  } catch {
    return null
  }
}

export function hasOpenTurnInSession(agent) {
  if (!agent || !agent.session || typeof agent.session.ownEvents !== 'function') return false
  try {
    const events = agent.session.ownEvents()
    if (!Array.isArray(events) || !events.length) return false
    for (let i = events.length - 1; i >= 0; i -= 1) {
      const ev = events[i]
      if (!ev || !ev.type) continue
      if (ev.type === 'turn/end') return false
      if (ev.type === 'turn/start') return true
    }
    return false
  } catch {
    return false
  }
}

export function resolveToolResultPrunerService(rt, agent = null) {
  if (!rt || typeof rt.get !== 'function') return null
  try {
    const presetSvc = rt.get('agentPresets')
    if (agent && presetSvc && typeof presetSvc.serviceFor === 'function') {
      try {
        const scoped = presetSvc.serviceFor(agent, 'toolResultPruner')
        if (scoped && typeof scoped.pruneSession === 'function') return scoped
      } catch {}
    }
    const direct = rt.get('toolResultPruner')
    if (direct && typeof direct.pruneSession === 'function') return direct
  } catch {}
  return null
}

export function resolveSessionIdleSnapshot(deps, rootId, { now = Date.now(), state = null, board = null } = {}) {
  const rid = String(rootId || '').trim()
  if (!rid || rid === 'global') {
    return { lastActivityAt: 0, idleMs: 0, idleMin: 0, sources: {} }
  }
  const st = state || loadChiefState()
  const ws = st && st.workspaces && st.workspaces[rid] ? st.workspaces[rid] : null
  const turnMapAt = deps && deps.hostState && deps.hostState.lastModelTurnAt instanceof Map
    ? (Number(deps.hostState.lastModelTurnAt.get(rid)) || 0)
    : 0
  const wsGuardAt = Number(ws && ws.runtimeGuard && ws.runtimeGuard.lastActivityAt) || 0

  let b = board
  if (!b && deps && typeof deps.boardForSession === 'function' && typeof deps.boardFileFor === 'function') {
    try { b = deps.boardForSession(deps.boardFileFor(rid)) } catch {}
  }
  const boardSessAt = Number(b && b.sessions && b.sessions[rid] && b.sessions[rid].lastSeen) || 0

  let transcriptAt = 0
  try {
    if (deps && typeof deps.transcriptTimes === 'function') {
      const tMap = deps.transcriptTimes()
      if (tMap instanceof Map) {
        transcriptAt = Number(tMap.get(rid)) || 0
      }
    }
  } catch {}

  const lastActivityAt = Math.max(turnMapAt, wsGuardAt, boardSessAt, transcriptAt)
  const idleMs = lastActivityAt > 0 ? Math.max(0, now - lastActivityAt) : 0
  const idleMin = lastActivityAt > 0 ? Math.floor(idleMs / 60_000) : 0
  return {
    lastActivityAt,
    idleMs,
    idleMin,
    sources: { turnMapAt, wsGuardAt, boardSessAt, transcriptAt },
  }
}

export function evaluateColdResumeStateSync(deps, { sessionId = '', now = Date.now(), usage = null, state = null, board = null, agent = null } = {}) {
  const rawSid = String(sessionId || (agent && agent.id) || '').trim()
  const rootId = rawSid && deps && typeof deps.resolveRootSessionId === 'function'
    ? (deps.resolveRootSessionId(rawSid, agent) || rawSid)
    : rawSid
  if (!rootId || rootId === 'global') {
    return {
      enabled: false,
      eligible: false,
      cacheState: 'unknown',
      idleMs: 0,
      idleMin: 0,
      ttlMin: 60,
      totalTokens: 0,
      contextWindow: 128_000,
      minTokens: 60_000,
      ratioPct: 0,
      seq: 0,
      busyRunning: false,
      cooldownActive: false,
      prunerAvailable: false,
      autoSilent: false,
      autoSilentBlockedByTier: false,
      autoSilentEnabled: false,
      alreadyCompacted: false,
      lowMessageTokens: false,
      messageTokens: 0,
      overheadTokens: 0,
      permissionMode: 'advisor',
      reason: 'no-session',
    }
  }

  const st = state || loadChiefState()
  if (!isChiefSessionEnabled(st, rootId)) {
    return {
      enabled: false,
      eligible: false,
      cacheState: 'unknown',
      idleMs: 0,
      idleMin: 0,
      ttlMin: 60,
      totalTokens: 0,
      contextWindow: 128_000,
      minTokens: 60_000,
      ratioPct: 0,
      seq: 0,
      busyRunning: false,
      cooldownActive: false,
      prunerAvailable: false,
      autoSilent: false,
      autoSilentBlockedByTier: false,
      autoSilentEnabled: false,
      alreadyCompacted: false,
      lowMessageTokens: false,
      messageTokens: 0,
      overheadTokens: 0,
      permissionMode: 'advisor',
      reason: 'session-disabled',
    }
  }

  const effCfg = resolveWorkspaceConfig(st, rootId)
  const tactical = normalizeTacticalModes(effCfg.tacticalModes)
  const ws = st.workspaces && st.workspaces[rootId] ? st.workspaces[rootId] : null
  const rg = (ws && ws.runtimeGuard) || {}

  const rt = deps && deps.runtime
  const liveAgent = agent || resolveAgentHandleSync(rt, rootId)
  const agStatus = (liveAgent && liveAgent.status)
    || (deps && typeof deps.getAgentStatus === 'function' ? deps.getAgentStatus(rootId) : 'idle')
  const busyRunning = agStatus === 'running'
  const prunerAvailable = Boolean(resolveToolResultPrunerService(rt, liveAgent))

  let resolvedUsage = usage
  if (!resolvedUsage && deps && typeof deps.getSessionContextBreakdownSync === 'function') {
    try { resolvedUsage = deps.getSessionContextBreakdownSync(rootId, liveAgent) } catch {}
  }
  if (!resolvedUsage && liveAgent) {
    resolvedUsage = fallbackMeasureTokensFromAgent(liveAgent)
  }

  const contextWindow = Math.max(1000, Number(resolvedUsage && resolvedUsage.contextWindow) || 128_000)
  const totalTokens = Math.max(0, Number(resolvedUsage && (resolvedUsage.totalTokens ?? resolvedUsage.usedTokens)) || 0)
  const seq = Math.max(0, Math.round(Number(resolvedUsage && resolvedUsage.seq) || 0))
  const ratioPct = contextWindow > 0 ? Math.round((totalTokens / contextWindow) * 100) : 0

  const ttlMin = tactical.coldCacheTtlMin
  const minTokens = tactical.coldResumeMinTokens
  const idle = resolveSessionIdleSnapshot(deps, rootId, { now, state: st, board })

  let cacheState = 'unknown'
  if (idle.lastActivityAt > 0) {
    cacheState = idle.idleMs >= (ttlMin * 60_000) ? 'cold' : 'warm'
  }

  const lastCompactRef = Math.max(Number(rg.lastColdCompactAt) || 0, Number(rg.lastCompactedAt) || 0)
  const cooldownActive = lastCompactRef > 0 && (now - lastCompactRef) < COLD_COMPACT_COOLDOWN_MS

  const postCompact = inspectPostCompactionState(liveAgent)
  const alreadyCompacted = Boolean(
    postCompact.alreadyCompacted
    || (!postCompact.hasCompaction && lastCompactRef > 0 && idle.lastActivityAt > 0 && idle.lastActivityAt <= lastCompactRef + 10_000),
  )

  const overheadTokens = Math.max(
    0,
    Number(resolvedUsage && resolvedUsage.overheadTokens)
      || ((Number(resolvedUsage && resolvedUsage.systemTokens) || 0) + (Number(resolvedUsage && resolvedUsage.toolsTokens) || 0)),
  )
  const hasExplicitMsgTok = Boolean(
    resolvedUsage
    && typeof resolvedUsage.messageTokens === 'number'
    && (resolvedUsage.source === 'projection' || overheadTokens > 0),
  )
  const messageTokens = hasExplicitMsgTok ? Math.max(0, Math.round(resolvedUsage.messageTokens)) : null
  const minCompactableMsgTokens = Math.min(minTokens, 12_000)
  const lowMessageTokens = Boolean(hasExplicitMsgTok && messageTokens < minCompactableMsgTokens)

  const enabled = Boolean(tactical.coldResumeEnabled && !effCfg.stopped)
  const perm = effCfg.permissionMode || 'advisor'
  const autoSilentEnabled = Boolean(tactical.coldResumeAutoSilent)
  const autoSilentAllowed = Boolean(enabled && autoSilentEnabled && perm === 'chief')
  const autoSilentBlockedByTier = Boolean(enabled && autoSilentEnabled && perm !== 'chief')

  let reason = 'ready'
  if (!tactical.coldResumeEnabled) reason = 'feature-disabled'
  else if (effCfg.stopped) reason = 'chief-stopped'
  else if (busyRunning) reason = 'agent-running'
  else if (alreadyCompacted) reason = 'already-compacted'
  else if (cacheState === 'warm') reason = 'cache-warm'
  else if (cacheState === 'unknown') reason = 'idle-unknown'
  else if (totalTokens < minTokens) reason = 'below-min-tokens'
  else if (lowMessageTokens) reason = 'low-message-tokens'
  else if (cooldownActive) reason = 'cooldown-active'

  const eligible = Boolean(
    enabled
    && cacheState === 'cold'
    && totalTokens >= minTokens
    && !alreadyCompacted
    && !lowMessageTokens
    && !busyRunning
    && !cooldownActive,
  )

  return {
    enabled,
    eligible,
    autoSilent: autoSilentAllowed,
    autoSilentBlockedByTier,
    autoSilentEnabled,
    alreadyCompacted,
    lowMessageTokens,
    messageTokens: messageTokens ?? 0,
    overheadTokens,
    cacheState,
    lastActivityAt: idle.lastActivityAt,
    idleMs: idle.idleMs,
    idleMin: idle.idleMin,
    ttlMin,
    totalTokens,
    contextWindow,
    minTokens,
    ratioPct,
    seq,
    busyRunning,
    cooldownActive,
    prunerAvailable,
    permissionMode: perm,
    lastColdCompactAt: Number(rg.lastColdCompactAt) || 0,
    reason,
  }
}

export async function evaluateColdResumeState(deps, opts = {}) {
  const rawSid = String(opts.sessionId || (opts.agent && opts.agent.id) || '').trim()
  const rootId = rawSid && deps && typeof deps.resolveRootSessionId === 'function'
    ? (deps.resolveRootSessionId(rawSid, opts.agent) || rawSid)
    : rawSid
  let usage = opts.usage || null
  if (!usage && rootId && rootId !== 'global' && deps && typeof deps.measureSessionTokens === 'function') {
    try { usage = await deps.measureSessionTokens(rootId, opts.agent || null) } catch {}
  }
  return evaluateColdResumeStateSync(deps, { ...opts, usage })
}

export async function executeColdResumeCompact(deps, {
  sessionId = '',
  force = false,
  trigger = 'manual',
  by = 'operator',
} = {}) {
  const rawSid = String(sessionId || '').trim()
  if (!rawSid || rawSid === 'global') {
    return { ok: false, skipped: 'no-session', error: '当前为空白新对话，暂无可压缩的会话历史' }
  }
  const rootId = deps && typeof deps.resolveRootSessionId === 'function'
    ? (deps.resolveRootSessionId(rawSid) || rawSid)
    : rawSid

  const st = loadChiefState({ forceDisk: true })
  if (!isChiefSessionEnabled(st, rootId)) {
    return { ok: false, skipped: 'session-disabled', error: '当前会话未启用参谋助手（0 字节隔离中）' }
  }

  const inFlight = deps && deps.hostState && deps.hostState.coldCompactInFlight instanceof Set
    ? deps.hostState.coldCompactInFlight
    : null
  if (inFlight && inFlight.has(rootId)) {
    return { ok: false, skipped: 'in-flight', error: '隔夜冷压正在执行中，请稍候' }
  }
  if (inFlight) inFlight.add(rootId)

  try {
    const rt = deps && deps.runtime
    const ag = await resolveAgentHandleAsync(rt, rootId)
    const evalState = await evaluateColdResumeState(deps, { sessionId: rootId, state: st, agent: ag })

    // Strict KV prefix-cache safeguard: never silently evict a warm or unmeasured cache unless explicitly forced
    if (!force && evalState.cacheState === 'warm') {
      return {
        ok: false,
        skipped: 'cache-still-warm',
        state: evalState,
        error: `前缀缓存仍在热窗口内（已闲置 ${evalState.idleMin}m < ${evalState.ttlMin}m），已自动跳过以免破坏 KV 缓存命中`,
      }
    }
    if (!force && evalState.cacheState === 'unknown') {
      return {
        ok: false,
        skipped: 'idle-unknown',
        state: evalState,
        error: '尚未记录有效闲置时长，已跳过以免误切热缓存',
      }
    }
    if (evalState.busyRunning || (ag && ag.status === 'running')) {
      return {
        ok: false,
        skipped: 'busy-running',
        state: evalState,
        error: '主对话代理正在运行中，请待本轮收口空闲后再执行压缩',
      }
    }
    if (!force && evalState.alreadyCompacted) {
      return {
        ok: false,
        skipped: 'already-compacted',
        state: evalState,
        error: '该对话上次压缩后尚无新的实质对话内容，无需重复压缩',
      }
    }
    if (!force && evalState.lowMessageTokens) {
      return {
        ok: false,
        skipped: 'low-message-tokens',
        state: evalState,
        error: '当前对话消息区内容较少（其余为系统/工具固定开销），暂无需压缩',
      }
    }
    const isAutoSilentTrigger = trigger === 'auto-silent' || trigger === 'watchdog_auto_silent'
    if (!force && isAutoSilentTrigger) {
      if (!evalState.autoSilent) {
        return { ok: false, skipped: 'auto-silent-not-allowed', state: evalState }
      }
      if (!evalState.eligible) {
        return { ok: false, skipped: evalState.reason || 'not-eligible', state: evalState }
      }
    }
    if (!deps || typeof deps.compactSessionNow !== 'function') {
      return { ok: false, skipped: 'no-compaction-service', state: evalState, error: '宿主压缩服务未挂载' }
    }

    // Stage 1: Zero-cost host toolResultPruner pass ONLY when a turn is still open.
    // DSH V4 persistence rejects surfaceOp!='append' tool/result events written outside an open turn
    // ("tool/result requires an open turn") upon session reload.
    let prunedCount = 0
    let charsRemoved = 0
    let prunerSkippedReason = ''
    const pruner = resolveToolResultPrunerService(rt, ag)
    const prunerAvailable = Boolean(pruner)
    if (pruner && ag && ag.session) {
      if (hasOpenTurnInSession(ag)) {
        try {
          const pruneRes = pruner.pruneSession(ag.session)
          if (pruneRes && typeof pruneRes === 'object') {
            prunedCount = Array.isArray(pruneRes.pruned) ? pruneRes.pruned.length : 0
            charsRemoved = Math.max(0, Math.round(Number(pruneRes.charsRemoved) || 0))
          }
        } catch {}
      } else {
        prunerSkippedReason = 'no-open-turn-v4-safety'
      }
    }

    // Stage 2 + Stage 3: Harvest into Session Cabinet + disk verify -> compliant host compaction
    const reasonText = evalState.cacheState === 'cold'
      ? `隔夜冷对话压缩（闲置 ${evalState.idleMin}m ≥ ${evalState.ttlMin}m · 占用 ${formatCompactTokenShort(evalState.totalTokens)}）`
      : `手动冷对话压缩（占用 ${formatCompactTokenShort(evalState.totalTokens)}）`

    let runHarvestAndCompact = deps && typeof deps.executeHarvestAndCompact === 'function' ? deps.executeHarvestAndCompact : null
    if (!runHarvestAndCompact) {
      const compMod = await import('../core/chief-compaction.js')
      runHarvestAndCompact = compMod && compMod.executeHarvestAndCompact
    }
    const compactRes = await runHarvestAndCompact(deps, {
      sid: rootId,
      rootId,
      agent: ag,
      reason: reasonText,
      seq: evalState.seq,
      ratioPct: evalState.ratioPct,
      totalTokens: evalState.totalTokens,
      contextWindow: evalState.contextWindow,
      logLabel: '隔夜冷压',
    })

    if (!compactRes || !compactRes.ok) {
      return {
        ok: false,
        prunedCount,
        charsRemoved,
        prunerAvailable,
        stateBefore: evalState,
        error: (compactRes && compactRes.error) || '冷对话压缩未能完成',
        detail: compactRes,
      }
    }

    const retiredSubagentCount = Math.max(0, Number(compactRes.retiredSubagentCount) || 0)
    const retiredSubagentNames = Array.isArray(compactRes.retiredSubagentNames) ? compactRes.retiredSubagentNames : []
    const nowTs = Date.now()
    const pruneNote = prunedCount > 0
      ? `先剪枝 ${prunedCount} 条超长旧工具输出（释放 ${charsRemoved} 字符），再`
      : ''
    const subNote = retiredSubagentCount > 0
      ? `；同时归档 ${retiredSubagentCount} 个冷掉的子代理`
      : ''
    const tokNote = evalState.totalTokens > 0
      ? `（压前 ${formatCompactTokenShort(evalState.totalTokens)}/${formatCompactTokenShort(evalState.contextWindow)}，闲置 ${evalState.idleMin}m）`
      : ''
    const receiptLine = compactRes.noop
      ? `- 【🧊 隔夜冷压】${pruneNote}抢救关键细节入本会话档案柜（#${compactRes.harvestId}）；宿主历史暂无需压缩${subNote}${tokNote}。`
      : formatCompactionReceiptText(
          `- 【🧊 隔夜冷压】已${pruneNote}抢救关键细节入本会话档案柜（#${compactRes.harvestId}），并完成宿主合规压缩${subNote}${tokNote}。`,
          {
            compactionSummary: compactRes.compactionSummary || (compactRes.compactRes && compactRes.compactRes.summaryText) || '',
            harvestSummary: compactRes.harvestSummary || '',
            harvestId: compactRes.harvestId || '',
            shadowedItemCount: compactRes.shadowedItemCount || (compactRes.compactRes && compactRes.compactRes.shadowedItemCount) || 0,
            shadowedTokenCount: compactRes.shadowedTokenCount || (compactRes.compactRes && compactRes.compactRes.shadowedTokenCount) || 0,
          },
        )

    mutateChiefState((s) => {
      const ws = ensureWorkspace(s, rootId)
      ws.runtimeGuard.lastColdCompactAt = nowTs
      ws.chat.push({
        id: nextId('chat'),
        role: 'chief',
        kind: 'receipt',
        text: clamp(receiptLine, 1980),
        actions: ['🧊 隔夜冷压'],
        at: nowTs,
      })
      if (ws.chat.length > CHAT_CAP) ws.chat = ws.chat.slice(-CHAT_CAP)
    })

    if (typeof deps.invalidateDigestCacheForSession === 'function') {
      try { deps.invalidateDigestCacheForSession(rootId) } catch {}
    }

    try {
      const bus = deps && deps.hostState && deps.hostState.extensionBus
      if (bus && typeof bus.emit === 'function') {
        bus.emit('chief:session-compact', {
          sessionId: rootId,
          via: 'cold-resume',
          trigger,
          by,
          prunedCount,
          charsRemoved,
          retiredSubagentCount,
          retiredSubagentNames,
          harvestId: compactRes.harvestId,
          noop: Boolean(compactRes.noop),
          totalTokensBefore: evalState.totalTokens,
        })
      }
    } catch {}

    return {
      ok: true,
      noop: Boolean(compactRes.noop),
      prunedCount,
      charsRemoved,
      prunerAvailable,
      prunerSkippedReason,
      retiredSubagentCount,
      retiredSubagentNames,
      harvestId: compactRes.harvestId,
      harvestSummary: String(compactRes.harvestSummary || ''),
      compactionSummary: String(compactRes.compactionSummary || ''),
      shadowedItemCount: Math.max(0, Number(compactRes.shadowedItemCount) || 0),
      shadowedTokenCount: Math.max(0, Number(compactRes.shadowedTokenCount) || 0),
      compactRes,
      stateBefore: evalState,
    }
  } finally {
    if (inFlight) inFlight.delete(rootId)
  }
}
