/**
 * api-handlers-v260.js — v2.6.0 hygiene & Phase 2 extension bus HTTP handlers.
 */
import { clamp, normalizeExtensionsConfig } from './state-schema.js'
import { loadChiefState, resolveWorkspaceConfig, updateChiefConfig } from './chief.js'
import { evaluateColdResumeState, executeColdResumeCompact } from '../extensions/hygiene-cold-compact.js'
import { computeSubagentRetirementStatus, retireCompletedSubagents, restoreArchivedSubagent } from '../extensions/hygiene-subagent-retire.js'

function pickSid(resolveRoot, body = {}) {
  const raw = String(typeof body.session === 'string' ? body.session : (typeof body.sessionId === 'string' ? body.sessionId : '')).trim()
  if (!raw || raw === 'global') return raw || 'global'
  try { return (typeof resolveRoot === 'function' && String(resolveRoot(raw) || raw).trim()) || raw } catch { return raw }
}

function extSummary(deps, sid) {
  const bus = deps?.hostState?.extensionBus
  if (bus && typeof bus.getStatusSummary === 'function') return bus.getStatusSummary(sid)
  const extCfg = normalizeExtensionsConfig(resolveWorkspaceConfig(loadChiefState(), sid).extensions)
  return { apiVersion: 'dsh-chief.extension/v1', satellitesCount: 0, activeSatellitesCount: 0, contextProvidersCount: 0, satellites: [], ...extCfg, presenceMode: extCfg.presenceDnd ? 'dnd' : 'casual', lastExtContextReport: deps?.hostState?.lastExtContextReport || null }
}

export async function handleHygieneColdCompact(ctx, req, res) {
  const { runtime, makeChiefDeps, resolveRootSessionId, sendJson, readBody, requirePost } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req)
    const sid = pickSid(resolveRootSessionId, body), deps = makeChiefDeps(runtime)
    if (body?.inspectOnly === true) return sendJson(res, 200, { ok: true, state: await evaluateColdResumeState(deps, { sessionId: sid }) })
    const out = await executeColdResumeCompact(deps, { sessionId: sid, force: body?.force === true, trigger: clamp(String(body?.trigger || 'manual'), 40) || 'manual', by: 'operator' })
    sendJson(res, out && (out.ok || out.skipped) ? 200 : 400, out || { ok: false, error: '冷缓存瘦身失败' })
  } catch (err) { sendJson(res, 500, { ok: false, error: err?.message || String(err) }) }
}

export async function handleHygieneRetireSubagents(ctx, req, res) {
  const { runtime, makeChiefDeps, resolveRootSessionId, sendJson, readBody, requirePost } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req)
    const sid = pickSid(resolveRootSessionId, body), action = String(body?.op || body?.action || 'retire').trim().toLowerCase(), deps = makeChiefDeps(runtime)
    const target = String(body?.target || body?.id || body?.name || '').trim()
    if (action === 'status') return sendJson(res, 200, { ok: true, ...computeSubagentRetirementStatus(deps, { sessionId: sid }) })
    if (action === 'restore') {
      const out = restoreArchivedSubagent(deps, { sessionId: sid, target })
      return sendJson(res, out?.ok ? 200 : 400, out || { ok: false, error: '还原失败' })
    }
    if (action !== 'retire') return sendJson(res, 400, { ok: false, error: `未知 action: ${action}` })
    const out = retireCompletedSubagents(deps, { sessionId: sid, target, forceAllCompleted: body?.autoOnly !== true })
    sendJson(res, out?.ok ? 200 : 400, out || { ok: false, error: '子代理沉淀收纳失败' })
  } catch (err) { sendJson(res, 500, { ok: false, error: err?.message || String(err) }) }
}

export async function handleExtensionsStatus(ctx, req, res) {
  const { deps, resolveRootSessionId, sendJson, readBody, requirePost } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req), sid = pickSid(resolveRootSessionId, body), bus = deps?.hostState?.extensionBus
    const threeDomain = body?.includeSummary === true && bus?.getThreeDomainSummary ? bus.getThreeDomainSummary(sid) : undefined
    sendJson(res, 200, { ok: true, ...extSummary(deps, sid), ...(threeDomain ? { threeDomain } : {}) })
  } catch (err) { sendJson(res, 500, { ok: false, error: err?.message || String(err) }) }
}

export async function handleExtensionsControl(ctx, req, res) {
  const { deps, resolveRootSessionId, sendJson, readBody, requirePost } = ctx
  if (!requirePost(req, res)) return
  try {
    const body = await readBody(req), sid = pickSid(resolveRootSessionId, body), action = String(body?.action || '').trim().toLowerCase(), bus = deps?.hostState?.extensionBus
    if (!action) return sendJson(res, 400, { ok: false, error: '缺少 extensions/control 的 action 参数' })
    if (action === 'disconnect_all' || action === 'reconnect_all') {
      const disc = action === 'disconnect_all'
      bus?.setAllDisconnected ? bus.setAllDisconnected(disc) : updateChiefConfig({ extensions: { allDisconnected: disc } })
    } else if (action === 'toggle_satellite') {
      const satId = String(body?.id || body?.satelliteId || '').trim()
      if (!satId) return sendJson(res, 400, { ok: false, error: '缺少伴侣 id' })
      if (bus?.setSatelliteEnabled) bus.setSatelliteEnabled(satId, Boolean(body.enabled))
      else {
        const cur = normalizeExtensionsConfig(loadChiefState()?.config?.extensions), set = new Set(cur.disabledSatellites || [])
        Boolean(body.enabled) ? set.delete(satId) : set.add(satId)
        updateChiefConfig({ extensions: { ...cur, disabledSatellites: Array.from(set) } })
      }
    } else if (action === 'set_dnd') {
      updateChiefConfig({ session: sid, extensions: { presenceDnd: Boolean(body.enabled ?? body.presenceDnd) } })
    } else if (action === 'set_max_tokens') {
      const n = Number(body.extContextMaxTokens ?? body.maxTokens)
      if (!Number.isFinite(n)) return sendJson(res, 400, { ok: false, error: '无效的 extContextMaxTokens 值' })
      updateChiefConfig({ session: sid, extensions: { extContextMaxTokens: n } })
    } else return sendJson(res, 400, { ok: false, error: `未知扩展控制动作: ${action}` })
    sendJson(res, 200, { ok: true, action, ...extSummary(deps, sid) })
  } catch (err) { sendJson(res, 500, { ok: false, error: err?.message || String(err) }) }
}
