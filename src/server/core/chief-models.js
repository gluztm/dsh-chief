/**
 * chief-models.js
 *
 * Model catalog discovery, route cooldown tracking, and ctx.llm invocation for DSH Chief.
 */

import {
  MODEL_TIMEOUT_MS,
  CATALOG_TTL_MS,
  SUMMARY_MAX_TOKENS,
  SUMMARY_RETRY_MAX_TOKENS,
  clamp,
  normalizeThinkingEffort,
  resolveAlignedModelEffort,
  resolveWorkspaceConfig,
  loadChiefState,
  mutateChiefState,
  checkManagedBudgetBeforeCall,
  authorizeManagedProviderAttempt,
  renewManagedReservationLease,
  recordChiefLlmUsage,
} from './chief-state.js'
import {
  resolveModelTierRole,
  resolveEffectiveTierModel,
  claimAdvisorEscalation,
} from './model-tier-router.js'

let dshLlmModulePromise = null

export async function loadDshLlm() {
  if (!dshLlmModulePromise) {
    dshLlmModulePromise = import('@deepseek-ai/dsh-llm').catch(() => null)
  }
  return dshLlmModulePromise
}

let modelCatalogCache = { at: 0, items: [] }

export function invalidateChiefModelCatalog() {
  modelCatalogCache = { at: 0, items: [] }
  unusableRouteUntil.clear()
}

function splitModelRef(ref) {
  const clean = String(ref || '').trim()
  const idx = clean.indexOf('/')
  if (idx <= 0 || idx >= clean.length - 1) return null
  return { provider: clean.slice(0, idx), model: clean.slice(idx + 1), ref: clean }
}

function stripVendorPrefixFromModelId(modelId) {
  const raw = String(modelId || '').trim()
  if (!raw.includes('/')) return raw
  const parts = raw.split('/').filter(Boolean)
  return parts.length > 1 ? parts.slice(1).join('/') : raw
}

function shortProviderTag(providerId, providerName) {
  const pid = String(providerId || '').toLowerCase()
  const pname = String(providerName || '').trim()
  if (pid === 'commandcode' || /command\s*code/i.test(pname)) return 'Command Code'
  if (pid.includes('account') || /account/i.test(pname)) return pname || 'DeepSeek Account'
  if (pid === 'our-free-model') return 'Free Model'
  return pname || providerId || ''
}

export function formatChiefModelLabel(ref, items = [], providers = [], compact = false) {
  const parsed = splitModelRef(ref)
  if (!parsed) return compact ? '自动跟随' : ''
  const hit = Array.isArray(items) ? items.find(it => it && it.ref === parsed.ref) : null
  const provObj = Array.isArray(providers) ? providers.find(p => p && p.id === parsed.provider) : null
  const provLabel = shortProviderTag(parsed.provider, (hit && hit.providerName) || (provObj && (provObj.name || provObj.label)) || parsed.provider)
  const rawModelName = (hit && hit.name) ? String(hit.name).trim() : stripVendorPrefixFromModelId(parsed.model)

  if (compact) {
    // Keep channel crystal-clear so Command Code DS is never confused with official DeepSeek API
    const shortProv = parsed.provider === 'commandcode' ? 'CC' : provLabel
    const alreadyTagged = /\(CC\)/i.test(rawModelName) && shortProv === 'CC'
    const base = alreadyTagged ? rawModelName : (shortProv ? `${shortProv} · ${rawModelName}` : rawModelName)
    return clamp(base, 24)
  }
  const alreadyHasProv = provLabel && rawModelName.toLowerCase().includes(provLabel.toLowerCase())
  return alreadyHasProv || !provLabel ? rawModelName : `${provLabel} · ${rawModelName}`
}

function detectUnkeyedProviders(runtime, llm) {
  const missing = new Set()
  if (!runtime || !llm || typeof llm.listConfigurableProviders !== 'function') return missing
  try {
    const settings = runtime.get('settings')
    const credentials = runtime.get('credentials')
    if (!settings || !credentials || typeof settings.describe !== 'function') return missing
    const sections = new Map((settings.describe({ redactSecrets: true }) || []).map(s => [s.ns, s]))
    for (const entry of (llm.listConfigurableProviders() || [])) {
      if (!entry || !entry.provider || !Array.isArray(entry.settingsPath)) continue
      const sec = sections.get(entry.settingsNs)
      const profile = entry.settingsPath.reduce((v, k) => v?.[k], sec?.value)
      const keyEnv = typeof profile?.apiKeyEnv === 'string' && profile.apiKeyEnv ? profile.apiKeyEnv : ''
      if (keyEnv && process.env[keyEnv] === '') {
        // Explicit empty env hint; async describe handled below when needed
      }
    }
  } catch {}
  return missing
}

async function detectMissingProviderKeysAsync(runtime, llm, providerIds) {
  const missing = detectUnkeyedProviders(runtime, llm)
  if (!runtime || !llm || typeof llm.listConfigurableProviders !== 'function') return missing
  try {
    const settings = runtime.get('settings')
    const credentials = runtime.get('credentials')
    if (!settings || !credentials || typeof settings.describe !== 'function' || typeof credentials.describe !== 'function') {
      return missing
    }
    const sections = new Map((settings.describe({ redactSecrets: true }) || []).map(s => [s.ns, s]))
    const keyRefs = new Map()
    for (const entry of (llm.listConfigurableProviders() || [])) {
      if (!entry || !entry.provider || !Array.isArray(entry.settingsPath)) continue
      const sec = sections.get(entry.settingsNs)
      const profile = entry.settingsPath.reduce((v, k) => v?.[k], sec?.value)
      if (typeof profile?.apiKeyEnv === 'string' && profile.apiKeyEnv) {
        keyRefs.set(entry.provider, profile.apiKeyEnv)
      }
    }
    await Promise.all(
      providerIds
        .filter(id => keyRefs.has(id))
        .map(async (id) => {
          const info = await Promise.resolve(credentials.describe(keyRefs.get(id))).catch(() => undefined)
          if (info && info.configured === false) missing.add(id)
        }),
    )
  } catch {}
  return missing
}

export function extractAgentModelRef(agent) {
  if (!agent) return ''
  try {
    const sess = agent.session
    let latestEventModel = null
    let latestEventHeader = null
    if (sess && typeof sess.snapshotEvents === 'function') {
      const snap = sess.snapshotEvents()
      if (Array.isArray(snap) && snap.length > 0) {
        for (let i = snap.length - 1; i >= 0; i -= 1) {
          const ev = snap[i]
          if (!ev || typeof ev !== 'object') continue
          const d = ev.data && typeof ev.data === 'object' ? ev.data : null
          if (!latestEventModel && ev.type === 'model/selection' && d && typeof d.provider === 'string' && d.provider && typeof d.model === 'string' && d.model) {
            if (!d.provider.startsWith('local-agent')) {
              latestEventModel = { ref: `${d.provider}/${d.model}`, idx: i }
            }
          } else if (!latestEventHeader && ev.type === 'request/header' && d) {
            const hc = (d.header && d.header.config) || d.config || d.header
            if (hc && typeof hc.provider === 'string' && hc.provider && typeof hc.model === 'string' && hc.model && !hc.provider.startsWith('local-agent')) {
              latestEventHeader = { ref: `${hc.provider}/${hc.model}`, idx: i }
            }
          }
          if (latestEventModel && latestEventHeader) break
        }
      }
    }
    if (latestEventModel && (!latestEventHeader || latestEventModel.idx >= latestEventHeader.idx)) {
      return latestEventModel.ref
    }
    const header = sess && typeof sess.requestHeader === 'function'
      ? sess.requestHeader()
      : (sess && sess.header ? sess.header : null)
    const candidates = [
      agent.modelSelection,
      sess && sess.modelSelection,
      sess && sess.config,
      agent.config,
      latestEventHeader
        ? {
            provider: latestEventHeader.ref.split('/')[0],
            model: latestEventHeader.ref.slice(latestEventHeader.ref.indexOf('/') + 1),
          }
        : null,
      header && header.config,
      header,
    ]
    for (const cfg of candidates) {
      if (cfg && typeof cfg.provider === 'string' && cfg.provider && typeof cfg.model === 'string' && cfg.model) {
        if (!cfg.provider.startsWith('local-agent')) {
          return `${cfg.provider}/${cfg.model}`
        }
      }
    }
  } catch {}
  return ''
}

export function sessionModelRef(deps, sessionId) {
  if (!deps || !deps.runtime) return ''
  try {
    const agents = deps.runtime.get('agents')
    if (!agents || typeof agents.get !== 'function') return ''
    if (sessionId) {
      const direct = extractAgentModelRef(agents.get(sessionId))
      if (direct) return direct
      const rootId = deps.resolveRootSessionId ? deps.resolveRootSessionId(sessionId) : ''
      if (rootId && rootId !== sessionId) {
        const rootRef = extractAgentModelRef(agents.get(rootId))
        if (rootRef) return rootRef
      }
    }
  } catch {}
  return ''
}

function profileDefaultModelRef(runtime) {
  if (!runtime) return ''
  try {
    const sel = runtime.get('agentDefaultModel')?.currentSelection?.()
    if (sel && sel.provider && sel.model && !String(sel.provider).startsWith('local-agent')) {
      return `${sel.provider}/${sel.model}`
    }
  } catch {}
  return ''
}

const modelEffortCache = new Map()

export function decideAdaptiveChiefEffort({
  reasonKind = '',
  userText = '',
  isBlankContext = false,
  tactical = {},
} = {}) {
  const rk = String(reasonKind || '').trim().toLowerCase()
  const txt = String(userText || '').trim()

  if (rk === 'chat_summary' || rk === 'dream_roam' || rk === 'quick_status' || rk === 'auto_summary' || rk === 'voice_chat') {
    return 'off'
  }
  if (rk === 'hazard_diagnosis' || rk === 'multi_wall_collision') {
    return 'xhigh'
  }
  if (
    rk === 'blank_explore'
    || rk === 'wall_blocked'
    || rk === 'strong_intervention'
    || rk === 'precipitate'
    || rk === 'distill'
    || rk === 'craft_wall'
    || rk === 'advisor_consult'
    || isBlankContext === true
  ) {
    if (tactical && tactical.intervention && /(?:架构|根因|死锁|并发|重构|安全审计)/.test(txt)) {
      return 'xhigh'
    }
    return 'high'
  }
  if (txt && /(?:深度|全面|彻底|根因|重构|架构|死锁|并发|安全审计|复盘|仔细想|好好想|正则墙|物理墙|拦截规则)/.test(txt)) {
    return 'high'
  }
  if (rk === 'ask_chat' && txt && txt.length <= 28 && /^(?:在吗|进度|到哪一步|怎么样|状态|你好|看看)/.test(txt)) {
    return 'low'
  }
  return 'medium'
}

export async function resolveRouteCapabilities(llm, provider, model) {
  const ref = provider && model ? `${provider}/${model}` : ''
  if (ref && modelEffortCache.has(ref)) {
    const cached = modelEffortCache.get(ref)
    if (Date.now() - cached.at < CATALOG_TTL_MS * 6) return cached.data
  }
  const data = { defaultMaxTokens: 0, efforts: [], defaultEffort: '', supportsVision: null }
  try {
    if (llm && typeof llm.resolveModelInfo === 'function' && provider && model) {
      const info = await llm.resolveModelInfo(provider, model)
      if (typeof info?.defaultMaxTokens === 'number' && info.defaultMaxTokens > 0) {
        data.defaultMaxTokens = info.defaultMaxTokens
      }
      if (Array.isArray(info?.inputModalities)) {
        data.supportsVision = info.inputModalities.includes('image')
      }
      if (Array.isArray(info?.reasoning?.efforts)) {
        data.efforts = info.reasoning.efforts.map(e => (
          typeof e === 'string'
            ? { id: e, name: e }
            : { id: String(e?.id || ''), name: String(e?.name || e?.id || ''), description: String(e?.description || '') }
        )).filter(e => e.id)
      }
      if (typeof info?.reasoning?.defaultEffort === 'string') {
        data.defaultEffort = info.reasoning.defaultEffort
      }
    }
  } catch {}
  if (ref) modelEffortCache.set(ref, { at: Date.now(), data })
  return data
}

export async function listChiefModels(deps, fresh = false, sessionId = '') {
  const llm = deps.getLlm ? deps.getLlm() : null
  const runtime = deps.runtime
  const state = loadChiefState()
  const rootSid = (deps && deps.resolveRootSessionId ? deps.resolveRootSessionId(sessionId) : '') || String(sessionId || '').trim()
  const effCfg = resolveWorkspaceConfig(state, rootSid)
  let selectedRef = effCfg.modelRef || ''
  const advisorSelectedRef = effCfg.advisorModelRef || ''

  const leadRef = sessionModelRef(deps, sessionId)
  const profileDefaultRef = profileDefaultModelRef(runtime)
  const followRef = leadRef || profileDefaultRef || ''

  if (!llm || typeof llm.listProviders !== 'function' || typeof llm.listModels !== 'function') {
    const resolvedRef = selectedRef || followRef || ''
    const advisorResolvedRef = advisorSelectedRef || resolvedRef
    return {
      available: false,
      selectedRef,
      advisorSelectedRef,
      followRef,
      followLabel: formatChiefModelLabel(followRef, [], [], false),
      defaultRef: followRef,
      resolvedRef,
      resolvedLabel: formatChiefModelLabel(resolvedRef, [], [], true),
      advisorResolvedRef,
      advisorResolvedLabel: formatChiefModelLabel(advisorResolvedRef, [], [], true),
      models: [],
    }
  }

  const rawProviders = (llm.listProviders() || []).filter(p => p && p.id && !String(p.id).startsWith('local-agent'))
  const registeredProviderIds = new Set(rawProviders.map(p => String(p.id)))

  // Auto-heal stale selectedRef if its provider was uninstalled/removed (e.g. legacy `opendesign/...`)
  if (selectedRef) {
    const parsedSel = splitModelRef(selectedRef)
    if (!parsedSel || (registeredProviderIds.size > 0 && !registeredProviderIds.has(parsedSel.provider))) {
      const badRef = selectedRef
      selectedRef = ''
      mutateChiefState((s) => {
        if (rootSid && rootSid !== 'global' && s.workspaces && s.workspaces[rootSid] && s.workspaces[rootSid].config) {
          if (s.workspaces[rootSid].config.modelRef === badRef) {
            s.workspaces[rootSid].config.modelRef = ''
          }
        }
        if (s.config && (!rootSid || rootSid === 'global' || s.config.modelRef === badRef)) {
          s.config.modelRef = ''
        }
      })
    }
  }

  let items = []
  if (!fresh && modelCatalogCache.items.length > 0 && Date.now() - modelCatalogCache.at < CATALOG_TTL_MS) {
    items = modelCatalogCache.items.slice()
  } else {
    try {
      const missingKeys = await detectMissingProviderKeysAsync(runtime, llm, [...registeredProviderIds])
      for (const provider of rawProviders) {
        const pid = String(provider.id)
        const pname = String(provider.name || provider.label || pid)
        const needsKey = missingKeys.has(pid)
        let models = []
        try {
          models = (await llm.listModels(pid)) || []
        } catch {
          continue
        }
        for (const m of models) {
          if (!m || !m.id) continue
          items.push({
            ref: `${pid}/${m.id}`,
            provider: pid,
            providerName: pname,
            id: String(m.id),
            name: String(m.name || m.label || m.id),
            ...(Array.isArray(m.inputModalities) ? { supportsVision: m.inputModalities.includes('image') } : {}),
            ...(needsKey ? { needsKey: true } : {}),
          })
        }
      }
    } catch {}
    modelCatalogCache = { at: Date.now(), items: items.slice() }
  }

  // Ensure the active main-conversation model (`followRef`) & `profileDefaultRef` appear in the catalog
  // even when a dynamic provider (e.g. Command Code) only returned a subset in `listModels()`!
  const ensureListed = async (refToEnsure, markCurrent = false) => {
    const parsed = splitModelRef(refToEnsure)
    if (!parsed || !registeredProviderIds.has(parsed.provider)) return
    const existing = items.find(it => it.ref === parsed.ref)
    if (existing) {
      if (markCurrent) existing.isCurrentLead = true
      return
    }
    const provObj = rawProviders.find(p => String(p.id) === parsed.provider)
    const pname = String((provObj && (provObj.name || provObj.label)) || parsed.provider)
    let displayName = stripVendorPrefixFromModelId(parsed.model)
    try {
      if (typeof llm.resolveModelInfo === 'function') {
        const info = await llm.resolveModelInfo(parsed.provider, parsed.model)
        if (info && typeof info.name === 'string' && info.name.trim()) {
          displayName = info.name.trim()
        }
      }
    } catch {}
    const entry = {
      ref: parsed.ref,
      provider: parsed.provider,
      providerName: pname,
      id: parsed.model,
      name: displayName,
      ...(markCurrent ? { isCurrentLead: true } : {}),
    }
    // Insert at the top of its provider group so it is immediately visible without scrolling
    const firstProvIdx = items.findIndex(it => it.provider === parsed.provider)
    if (firstProvIdx >= 0) items.splice(firstProvIdx, 0, entry)
    else items.unshift(entry)
  }

  await ensureListed(followRef, true)
  if (profileDefaultRef && profileDefaultRef !== followRef) {
    await ensureListed(profileDefaultRef, false)
  }
  if (selectedRef && selectedRef !== followRef && selectedRef !== profileDefaultRef) {
    await ensureListed(selectedRef, false)
  }
  if (advisorSelectedRef && advisorSelectedRef !== followRef && advisorSelectedRef !== profileDefaultRef && advisorSelectedRef !== selectedRef) {
    await ensureListed(advisorSelectedRef, false)
  }

  const picked = pickRouteFromItems(items, selectedRef, followRef, deps, sessionId, registeredProviderIds)
  const resolvedRef = (picked && picked.ref) || selectedRef || followRef || ''
  const pickedAdvisor = advisorSelectedRef
    ? pickRouteFromItems(items, advisorSelectedRef, followRef, deps, sessionId, registeredProviderIds)
    : null
  const advisorResolvedRef = advisorSelectedRef
    ? ((pickedAdvisor && pickedAdvisor.ref) || advisorSelectedRef)
    : resolvedRef
  let supportedEfforts = []
  let defaultEffort = ''
  if (resolvedRef) {
    const parsedResolved = splitModelRef(resolvedRef)
    if (parsedResolved) {
      const caps = await resolveRouteCapabilities(llm, parsedResolved.provider, parsedResolved.model)
      supportedEfforts = caps.efforts || []
      defaultEffort = caps.defaultEffort || ''
    }
  }
  return {
    available: items.length > 0 || Boolean(resolvedRef),
    selectedRef,
    advisorSelectedRef,
    followRef,
    followLabel: formatChiefModelLabel(followRef, items, rawProviders, false),
    defaultRef: followRef,
    resolvedRef,
    resolvedLabel: formatChiefModelLabel(resolvedRef, items, rawProviders, true),
    advisorResolvedRef,
    advisorResolvedLabel: formatChiefModelLabel(advisorResolvedRef, items, rawProviders, true),
    supportedEfforts,
    defaultEffort,
    models: items,
  }
}

const unusableRouteUntil = new Map()

function isRouteCoolingDown(ref, provider) {
  const now = Date.now()
  if (ref && (unusableRouteUntil.get(ref) || 0) > now) return true
  if (provider && (unusableRouteUntil.get('prov:' + provider) || 0) > now) return true
  return false
}

function markRouteFailure(route, err) {
  if (!route) return
  const msg = String(err && err.message ? err.message : err || '')
  const code = String(err && (err.code || err.failure?.code) ? (err.code || err.failure?.code) : '')
  // Missing API key / auth error / hosted loop engine cannot serve auxiliary completions
  if (/api[_ -]?key|unauthorized|authentication|401|403|not configured|missing key|no key|credentials/i.test(msg) || /AUTH|KEY/i.test(code)) {
    unusableRouteUntil.set('prov:' + route.provider, Date.now() + 90_000)
  } else if (/HOSTED_ENGINE_ROUTE|not a model endpoint|no adapter/i.test(msg) || code === 'HOSTED_ENGINE_ROUTE') {
    unusableRouteUntil.set(route.ref, Date.now() + 300_000)
  } else {
    unusableRouteUntil.set(route.ref, Date.now() + 20_000)
  }
}

export function buildRouteQueue(items, selectedRef, followRef, deps, sessionId, registeredProviderIds = null, opts = {}) {
  const allowFollowFallback = !opts || opts.allowFollowFallback !== false
  const seen = new Set()
  const out = []
  const isProviderRegistered = (prov) => {
    if (!prov || String(prov).startsWith('local-agent')) return false
    if (registeredProviderIds && registeredProviderIds.size > 0) return registeredProviderIds.has(prov)
    return true
  }
  const pushCand = (cand, allowUnlisted = false) => {
    const parsed = splitModelRef(cand)
    if (!parsed || !isProviderRegistered(parsed.provider)) return
    if (seen.has(parsed.ref)) return
    if (!allowUnlisted && items.length > 0 && !items.some(it => it.ref === parsed.ref && !it.needsKey)) return
    seen.add(parsed.ref)
    out.push(parsed)
  }

  const liveLeadRef = sessionModelRef(deps, sessionId)
  const primaryFollow = liveLeadRef || followRef || profileDefaultModelRef(deps && deps.runtime)

  if (selectedRef) {
    // Explicit user-pinned Chief model: try it first, then same-provider models, then main session model
    pushCand(selectedRef, true)
    const selParsed = splitModelRef(selectedRef)
    if (selParsed) {
      for (const it of items) {
        if (it && it.provider === selParsed.provider && !it.needsKey) pushCand(it.ref, false)
        if (out.length >= 3) break
      }
    }
    if (allowFollowFallback && primaryFollow) pushCand(primaryFollow, true)
  } else if (primaryFollow) {
    // Auto-follow main conversation mode:
    // MUST use the exact provider/model of the main conversation (e.g. `commandcode/deepseek/deepseek-v4.1-flash`)
    // and NEVER silently jump across to a paid official API provider (like `deepseek/...`)!
    pushCand(primaryFollow, true)
    if (followRef && followRef !== primaryFollow) pushCand(followRef, true)
    const followParsed = splitModelRef(primaryFollow)
    if (followParsed) {
      for (const it of items) {
        if (it && it.provider === followParsed.provider && !it.needsKey) pushCand(it.ref, false)
        if (out.length >= 4) break
      }
    }
  } else {
    // Only when neither a pinned model nor any main/default model exists at all: pick keyed catalog models
    const seenProviders = new Set()
    for (const it of items) {
      if (!it || !it.ref || it.needsKey || seenProviders.has(it.provider)) continue
      seenProviders.add(it.provider)
      pushCand(it.ref, false)
    }
  }

  // Prefer routes not currently cooling down, keeping cooled ones only as last-resort tail
  const healthy = out.filter(r => !isRouteCoolingDown(r.ref, r.provider))
  const cooled = out.filter(r => isRouteCoolingDown(r.ref, r.provider))
  return [...healthy, ...cooled]
}

function pickRouteFromItems(items, selectedRef, followRef, deps, sessionId, registeredProviderIds = null) {
  const queue = buildRouteQueue(items, selectedRef, followRef, deps, sessionId, registeredProviderIds)
  return queue[0] || null
}

export function estimateTokensRough(text = '') {
  const s = String(text || '')
  if (!s) return 0
  let cjk = 0
  for (let i = 0; i < s.length; i += 1) {
    const code = s.charCodeAt(i)
    if (code >= 0x4E00 && code <= 0x9FFF) cjk += 1
  }
  const rest = s.length - cjk
  return Math.max(1, Math.round(cjk * 0.72 + rest * 0.28))
}

function readExplicitUsageNumbers(rawUsage) {
  const u = rawUsage && typeof rawUsage === 'object' ? rawUsage : null
  if (!u) return null
  const inRaw = u.inputTokens ?? u.promptTokens ?? u.prompt_tokens ?? u.input_tokens
  const outRaw = u.outputTokens ?? u.completionTokens ?? u.completion_tokens ?? u.output_tokens
  const inNum = Number(inRaw)
  const outNum = Number(outRaw)
  const hasInputField = inRaw !== undefined && inRaw !== null && Number.isFinite(inNum) && inNum >= 0
  const hasOutputField = outRaw !== undefined && outRaw !== null && Number.isFinite(outNum) && outNum >= 0
  if (!hasInputField && !hasOutputField) return null
  const inputTokens = hasInputField ? Math.round(inNum) : 0
  const outputTokens = hasOutputField ? Math.round(outNum) : 0
  if (inputTokens === 0 && outputTokens === 0 && !u.estimated) return null
  return {
    hasInputField,
    hasOutputField,
    hasInput: hasInputField && inputTokens > 0,
    hasOutput: hasOutputField && outputTokens > 0,
    inputTokens,
    outputTokens,
    estimated: Boolean(u.estimated),
  }
}

function mergeStreamUsage(acc, incoming) {
  const next = readExplicitUsageNumbers(incoming)
  if (!next) return acc
  if (!acc) return { ...next }
  return {
    hasInputField: Boolean(acc.hasInputField || next.hasInputField),
    hasOutputField: Boolean(acc.hasOutputField || next.hasOutputField),
    hasInput: Boolean(acc.hasInput || next.hasInput),
    hasOutput: Boolean(acc.hasOutput || next.hasOutput),
    inputTokens: Math.max(acc.inputTokens || 0, next.inputTokens || 0),
    outputTokens: Math.max(acc.outputTokens || 0, next.outputTokens || 0),
    estimated: Boolean(acc.estimated || next.estimated),
  }
}

function extractUsageMetrics(rawUsage, promptText = '', outputText = '') {
  const explicit = readExplicitUsageNumbers(rawUsage)
  if (explicit) {
    const hasPrompt = String(promptText || '').length > 0
    const hasOut = String(outputText || '').length > 0
    const needEstIn = !explicit.hasInputField || (explicit.inputTokens === 0 && hasPrompt)
    const needEstOut = !explicit.hasOutputField || (explicit.outputTokens === 0 && hasOut)
    return {
      inputTokens: needEstIn ? estimateTokensRough(promptText) : explicit.inputTokens,
      outputTokens: needEstOut ? estimateTokensRough(outputText) : explicit.outputTokens,
      estimated: Boolean(explicit.estimated || needEstIn || needEstOut),
    }
  }
  return {
    inputTokens: estimateTokensRough(promptText),
    outputTokens: estimateTokensRough(outputText),
    estimated: true,
  }
}

function makeAbortError(reason = 'advisor_aborted') {
  const err = new Error(String(reason || 'advisor_aborted'))
  err.aborted = true
  err.abortReason = String(reason || 'advisor_aborted')
  return err
}

async function callOneRoute(llm, route, system, userText, maxTokens = SUMMARY_MAX_TOKENS, sessionId = '', imageBlocks = [], desiredEffort = 'medium', timeoutMs = 0, signal = null, hardCapMaxTokens = 0, attemptHooks = null) {
  if (signal && signal.aborted) {
    throw makeAbortError(signal.reason || 'advisor_aborted')
  }
  const caps = await resolveRouteCapabilities(llm, route.provider, route.model)
  const modelDefaultMaxTokens = caps.defaultMaxTokens || 0
  const efforts = Array.isArray(caps.efforts) ? caps.efforts : []
  const effort = resolveAlignedModelEffort(desiredEffort, efforts)

  const rawTargetBudget = Math.max(Number(maxTokens) || 0, SUMMARY_MAX_TOKENS)
  const targetBudget = hardCapMaxTokens > 0 ? Math.min(rawTargetBudget, hardCapMaxTokens) : rawTargetBudget
  const firstBudget = modelDefaultMaxTokens ? Math.min(modelDefaultMaxTokens, targetBudget) : targetBudget
  const rawRetryBudget = firstBudget < targetBudget ? targetBudget : SUMMARY_RETRY_MAX_TOKENS
  const retryBudget = hardCapMaxTokens > 0 ? Math.min(rawRetryBudget, hardCapMaxTokens) : rawRetryBudget
  const budgets = retryBudget > firstBudget ? [firstBudget, retryBudget] : [firstBudget]
  const safeImages = Array.isArray(imageBlocks) ? imageBlocks : []
  const promptBasis = `${system || ''}\n${userText || ''}`
  const effectiveTimeoutMs = Number(timeoutMs) > 0 ? Math.max(1000, Math.round(Number(timeoutMs))) : MODEL_TIMEOUT_MS

  const runOnce = async (budget) => {
    if (signal && signal.aborted) {
      throw makeAbortError(signal.reason || 'advisor_aborted')
    }
    const controller = new AbortController()
    const timer = setTimeout(() => {
      try { controller.abort(new Error(`LLM timeout after ${effectiveTimeoutMs}ms`)) } catch {}
    }, effectiveTimeoutMs)
    timer.unref?.()
    const onExternalAbort = () => {
      try { controller.abort((signal && signal.reason) || 'advisor_aborted') } catch {}
    }
    if (signal && typeof signal.addEventListener === 'function') {
      signal.addEventListener('abort', onExternalAbort, { once: true })
    }
    const cleanupSignal = () => {
      clearTimeout(timer)
      if (signal && typeof signal.removeEventListener === 'function') {
        signal.removeEventListener('abort', onExternalAbort)
      }
    }

    const userContent = [...safeImages, { type: 'text', text: userText || '请查看附图并回答。' }]
    const request = {
      provider: route.provider,
      model: route.model,
      ...(sessionId ? { sessionId } : {}),
      ...(effort !== undefined ? { reasoningEffort: effort } : {}),
      system,
      messages: [{ role: 'user', content: userContent }],
      maxTokens: budget,
      signal: controller.signal,
    }

    let lastStreamUsage = null
    let lastPartialText = ''
    try {
      const dshLlm = await loadDshLlm()
      if (dshLlm && typeof dshLlm.BlockAssembler === 'function') {
        const assembler = new dshLlm.BlockAssembler()
        let streamUsage = null
        try {
          for await (const chunk of llm.stream(request)) {
            // 先合并当前块已返回的用量（兼容分块 input/output 分开上报），再检查取消信号
            assembler.push(chunk)
            if (chunk && typeof chunk === 'object') {
              if (chunk.usage || chunk.type === 'usage') {
                streamUsage = mergeStreamUsage(streamUsage, chunk.usage || chunk)
                lastStreamUsage = streamUsage
              } else if (chunk.type === 'finish' && chunk.reason?.usage) {
                streamUsage = mergeStreamUsage(streamUsage, chunk.reason.usage)
                lastStreamUsage = streamUsage
              }
            }
            const asmUsageNow = assembler.usage || assembler.finish?.usage || assembler.finish?.reason?.usage
            if (asmUsageNow) {
              streamUsage = mergeStreamUsage(streamUsage, asmUsageNow)
              lastStreamUsage = streamUsage
            }
            if (signal && signal.aborted) {
              lastPartialText = assembler
                .blocks()
                .filter(b => b && b.type === 'text' && typeof b.text === 'string')
                .map(b => b.text)
                .join('\n')
                .trim()
              throw makeAbortError(signal.reason || 'advisor_aborted')
            }
          }
        } catch (asmErr) {
          if (!lastPartialText) {
            try {
              lastPartialText = assembler
                .blocks()
                .filter(b => b && b.type === 'text' && typeof b.text === 'string')
                .map(b => b.text)
                .join('\n')
                .trim()
            } catch {}
          }
          throw asmErr
        }
        const finish = assembler.finish
        const resolvedUsageRaw = assembler.usage || finish?.usage || finish?.reason?.usage
        if (resolvedUsageRaw) {
          streamUsage = mergeStreamUsage(streamUsage, resolvedUsageRaw)
        }
        if (streamUsage) lastStreamUsage = streamUsage
        const text = assembler
          .blocks()
          .filter(b => b && b.type === 'text' && typeof b.text === 'string')
          .map(b => b.text)
          .join('\n')
          .trim()
        lastPartialText = text
        if (signal && signal.aborted) throw makeAbortError(signal.reason || 'advisor_aborted')
        if (finish && (finish.kind === 'error' || finish.kind === 'aborted')) {
          const err = new Error(finish.failure?.message || finish.failure?.code || finish.kind || 'LLM request error')
          err.failure = finish.failure
          if (streamUsage) err.partialUsage = extractUsageMetrics(streamUsage, promptBasis, text)
          else if (text) err.partialUsage = extractUsageMetrics(null, promptBasis, text)
          if (finish.kind === 'aborted' && signal && signal.aborted) {
            err.aborted = true
            err.abortReason = String(signal.reason || 'advisor_aborted')
          }
          throw err
        }
        const usage = extractUsageMetrics(streamUsage, promptBasis, text)
        return { text, finishKind: finish?.kind || '', modelRef: route.ref, thinkingEffort: effort || 'none', usage }
      }

      // Pure standalone fallback stream reader (for unit tests / lightweight hosts)
      const parts = []
      let finishKind = ''
      let streamUsage = null
      for await (const chunk of llm.stream(request)) {
        // 先合并当前块已返回的用量与文本增量，再检查取消信号
        if (chunk && typeof chunk === 'object') {
          if (chunk.usage || chunk.type === 'usage') {
            streamUsage = mergeStreamUsage(streamUsage, chunk.usage || chunk)
            lastStreamUsage = streamUsage
          }
          if (chunk.type === 'text-delta' || chunk.type === 'text_delta') {
            if (typeof chunk.text === 'string') parts.push(chunk.text)
            else if (typeof chunk.delta === 'string') parts.push(chunk.delta)
          } else if (chunk.type === 'text' && typeof chunk.text === 'string') parts.push(chunk.text)
          else if (typeof chunk.content === 'string') parts.push(chunk.content)
          else if (chunk.type === 'finish') {
            finishKind = chunk.reason?.kind || chunk.finishReason || ''
            if (chunk.reason?.usage) {
              streamUsage = mergeStreamUsage(streamUsage, chunk.reason.usage)
              lastStreamUsage = streamUsage
            }
          }
        }
        lastPartialText = parts.join('').trim()
        if (signal && signal.aborted) throw makeAbortError(signal.reason || 'advisor_aborted')
        if (chunk && typeof chunk === 'object' && chunk.type === 'finish' && finishKind === 'error') {
          const err = new Error(chunk.reason?.failure?.message || 'LLM stream error')
          err.failure = chunk.reason?.failure
          if (streamUsage) err.partialUsage = extractUsageMetrics(streamUsage, promptBasis, lastPartialText)
          else if (lastPartialText) err.partialUsage = extractUsageMetrics(null, promptBasis, lastPartialText)
          throw err
        }
      }
      const text = parts.join('').trim()
      lastPartialText = text
      if (signal && signal.aborted) throw makeAbortError(signal.reason || 'advisor_aborted')
      const usage = extractUsageMetrics(streamUsage, promptBasis, text)
      return { text, finishKind, modelRef: route.ref, thinkingEffort: effort || 'none', usage }
    } catch (err) {
      if (err && !err.partialUsage) {
        if (lastStreamUsage) {
          err.partialUsage = extractUsageMetrics(lastStreamUsage, promptBasis, lastPartialText)
        } else if (lastPartialText && lastPartialText.length > 0) {
          // 断流前已产生实质文本输出但无 usage 块，保守估算计入当轮成本
          err.partialUsage = extractUsageMetrics(null, promptBasis, lastPartialText)
        }
      }
      if (signal && signal.aborted && err && !err.aborted) {
        err.aborted = true
        err.abortReason = String(signal.reason || 'advisor_aborted')
      }
      throw err
    } finally {
      cleanupSignal()
    }
  }

  let lastRes = {
    text: '',
    finishKind: '',
    modelRef: route.ref,
    thinkingEffort: effort || 'none',
    usage: extractUsageMetrics(null, promptBasis, ''),
  }
  const hasBeforeAttempt = attemptHooks && typeof attemptHooks.beforeAttempt === 'function'
  const reportUsage = attemptHooks && typeof attemptHooks.onAttemptUsage === 'function'
    ? attemptHooks.onAttemptUsage
    : null
  for (let i = 0; i < budgets.length; i += 1) {
    let attemptBudget = budgets[i]
    if (hasBeforeAttempt) {
      const auth = attemptHooks.beforeAttempt(attemptBudget, i > 0)
      if (auth && !auth.allowed) {
        if (auth.stopped) {
          return {
            text: lastRes.text || '',
            finishKind: lastRes.finishKind || '',
            truncated: Boolean(lastRes.finishKind === 'max-tokens' || lastRes.finishKind === 'length'),
            abortedByStop: true,
            abortReason: auth.reason || '当前已触发急停开关，已中止后续模型调用',
            modelRef: lastRes.modelRef,
            thinkingEffort: lastRes.thinkingEffort,
            usage: lastRes.usage,
          }
        }
        return {
          text: i > 0 && lastRes.text ? lastRes.text : '',
          finishKind: lastRes.finishKind || '',
          truncated: Boolean(i > 0 && lastRes.text && (lastRes.finishKind === 'max-tokens' || lastRes.finishKind === 'length')),
          budgetBlocked: !(i > 0 && lastRes.text),
          retryStoppedByBudget: Boolean(i > 0 && lastRes.text),
          budgetReason: auth.reason || '剩余硬预算不足，已停止重试',
          modelRef: i > 0 && lastRes.text ? lastRes.modelRef : route.ref,
          thinkingEffort: i > 0 && lastRes.text ? lastRes.thinkingEffort : (effort || 'none'),
          usage: lastRes.usage,
        }
      }
      if (auth && Number(auth.hardMaxOutputTokens) > 0) {
        attemptBudget = Math.min(attemptBudget, Number(auth.hardMaxOutputTokens))
      }
    }
    let res
    try {
      res = await runOnce(attemptBudget)
      if (reportUsage) reportUsage(res.usage)
    } catch (err) {
      if (reportUsage && err && err.partialUsage) {
        reportUsage(err.partialUsage)
      }
      throw err
    }
    lastRes = res
    if (res.text && res.finishKind !== 'max-tokens' && res.finishKind !== 'length') {
      return { text: res.text, finishKind: res.finishKind || '', truncated: false, modelRef: res.modelRef, thinkingEffort: res.thinkingEffort, usage: res.usage }
    }
  }
  const truncated = Boolean(lastRes.finishKind === 'max-tokens' || lastRes.finishKind === 'length')
  return { text: lastRes.text, finishKind: lastRes.finishKind || '', truncated, modelRef: lastRes.modelRef, thinkingEffort: lastRes.thinkingEffort, usage: lastRes.usage }
}

async function filterVisionRoutes(llm, queue) {
  const visionRoutes = []
  const unknownRoutes = []
  for (const route of queue) {
    let info = null
    try {
      if (typeof llm.resolveModelInfo === 'function') {
        info = await Promise.resolve(llm.resolveModelInfo(route.provider, route.model))
      }
    } catch {}
    const mods = Array.isArray(info?.inputModalities)
      ? info.inputModalities
      : (Array.isArray(route.inputModalities) ? route.inputModalities : null)
    if (mods) {
      if (mods.includes('image')) visionRoutes.push(route)
    } else {
      unknownRoutes.push(route)
    }
  }
  return [...visionRoutes, ...unknownRoutes]
}

export async function callChiefLlm(deps, callOpts) {
  const safeCallOpts = callOpts && typeof callOpts === 'object' ? callOpts : {}
  const {
    sessionId = '',
    system,
    prompt,
    maxTokens = SUMMARY_MAX_TOKENS,
    imageBlocks = [],
    allowTextFallbackOnVisionMiss = false,
    reasonKind = '',
    userText = '',
    isBlankContext = false,
    tactical = null,
    effortOverride = '',
    tierRole = '',
    callerRole = '',
    stage = '',
    forceAdvisor = false,
    routerEscalation = false,
    escalationEventKey = '',
    stuckCount = 0,
    hasRedCard = false,
    allowFollowFallback = true,
    timeoutMs = 0,
    signal = null,
  } = safeCallOpts
  if (routerEscalation || escalationEventKey) {
    const escGuard = claimAdvisorEscalation(escalationEventKey, {
      fromRole: callerRole || (tierRole === 'advisor' && !routerEscalation ? 'advisor' : 'chief'),
      requireEventKey: Boolean(routerEscalation),
    })
    if (!escGuard.allowed) {
      return {
        ok: false,
        blocked: true,
        code: escGuard.code,
        error: escGuard.reason || '单次事件禁止重复或递归升级至考官顾问',
      }
    }
  }
  const tierDecision = tierRole === 'advisor' || tierRole === 'chief'
    ? { role: tierRole, hardRule: '', escalated: Boolean(routerEscalation) }
    : resolveModelTierRole({ reasonKind, stage, forceAdvisor, routerEscalation, stuckCount, hasRedCard })
  const maxTokensExplicit = Boolean(
    Object.prototype.hasOwnProperty.call(safeCallOpts, 'maxTokens') && safeCallOpts.maxTokens !== undefined && Number(safeCallOpts.maxTokens) > 0,
  )
  const safeImages = Array.isArray(imageBlocks) ? imageBlocks : []
  const rootSid = (deps && deps.resolveRootSessionId ? deps.resolveRootSessionId(sessionId) : '') || String(sessionId || '').trim()
  const st = loadChiefState()
  const effCfg = resolveWorkspaceConfig(st, rootSid)
  const tierTarget = resolveEffectiveTierModel(effCfg, tierDecision.role)
  const cfgEffort = normalizeThinkingEffort(effortOverride || tierTarget.thinkingEffort || effCfg.thinkingEffort || 'auto')
  const thinkingEffortMode = cfgEffort === 'auto' ? 'auto' : 'manual'
  const desiredEffort = cfgEffort === 'auto'
    ? decideAdaptiveChiefEffort({
        reasonKind,
        userText: userText || prompt,
        isBlankContext,
        tactical: tactical || effCfg.tacticalModes || {},
      })
    : cfgEffort

  const estInTokens = Math.max(0, Math.ceil((String(system || '').length + String(prompt || '').length) / 3))
  const budgetCheck = checkManagedBudgetBeforeCall(rootSid, reasonKind, {
    estimatedInputTokens: estInTokens,
    maxTokens,
    maxTokensExplicit,
  })
  if (budgetCheck && !budgetCheck.allowed) {
    return {
      ok: false,
      budgetExceeded: true,
      budgetTripped: Boolean(budgetCheck.tripped),
      ...(budgetCheck.stopped ? { emergencyStopped: true } : {}),
      ...(budgetCheck.capacityFull ? { budgetCapacityFull: true } : {}),
      ...(budgetCheck.tokenCapacityFull ? { tokenCapacityFull: true } : {}),
      ...(budgetCheck.tokenInsufficient ? { tokenInsufficient: true } : {}),
      ...(budgetCheck.dreamCapped ? { dreamCapped: true } : {}),
      ...(budgetCheck.finalGateExhausted ? { finalGateExhausted: true } : {}),
      ...(budgetCheck.runModeOff ? { runModeOff: true } : {}),
      error: budgetCheck.reason || '已触发托管硬预算熔断',
      thinkingEffort: desiredEffort,
      thinkingEffortMode,
    }
  }

  const hardCapMaxTokens = budgetCheck && Number(budgetCheck.hardMaxOutputTokens) > 0
    ? Number(budgetCheck.hardMaxOutputTokens)
    : 0
  const effectiveMaxTokens = hardCapMaxTokens > 0 ? Math.min(maxTokens, hardCapMaxTokens) : maxTokens
  const reservationId = (budgetCheck && budgetCheck.reservationId) || ''
  const reservationGeneration = (budgetCheck && Number(budgetCheck.reservationGeneration)) || 0
  const leaseTimer = reservationId
    ? setInterval(() => {
        try { renewManagedReservationLease(rootSid, reservationId) } catch {}
      }, 60_000)
    : null
  leaseTimer?.unref?.()
  let settledReservation = false
  const settleUsage = (payload) => {
    settledReservation = true
    return recordChiefLlmUsage(rootSid, {
      tierRole: tierDecision.role,
      ...payload,
      reservationId,
      reservationGeneration,
    })
  }

  try {
    if (signal && signal.aborted) {
      return {
        ok: false,
        aborted: true,
        abortReason: String(signal.reason || 'advisor_aborted'),
        error: 'advisor_aborted',
        thinkingEffort: desiredEffort,
        thinkingEffortMode,
      }
    }

    const promptBasis = `${system || ''}\n${prompt || ''}`

    if (deps && typeof deps.callLlmOverride === 'function') {
      const overrideRes = await deps.callLlmOverride({
        sessionId,
        system,
        prompt,
        maxTokens: effectiveMaxTokens,
        imageBlocks: safeImages,
        allowTextFallbackOnVisionMiss,
        reasonKind,
        tierRole: tierDecision.role,
        targetModelRef: tierTarget.modelRef,
        desiredEffort,
        thinkingEffortMode,
        allowFollowFallback,
        timeoutMs,
        signal,
      })
      if (overrideRes && typeof overrideRes === 'object') {
        if (overrideRes.aborted || (signal && signal.aborted)) {
          const parsedOvUsage = readExplicitUsageNumbers(overrideRes.usage)
          const partialOvText = String(overrideRes.text || '').trim()
          const ovUsage = (parsedOvUsage || partialOvText.length > 0)
            ? extractUsageMetrics(overrideRes.usage, promptBasis, partialOvText)
            : null
          const hasOvSpend = Boolean(ovUsage && (ovUsage.inputTokens + ovUsage.outputTokens) > 0)
          settleUsage({
            reasonKind,
            modelRef: overrideRes.modelRef || 'override',
            inputTokens: hasOvSpend ? ovUsage.inputTokens : 0,
            outputTokens: hasOvSpend ? ovUsage.outputTokens : 0,
            estimated: Boolean(ovUsage && ovUsage.estimated),
            ok: false,
            status: 'aborted',
            providerAttempts: hasOvSpend ? 1 : 0,
          })
          return {
            tierRole: tierDecision.role,
            thinkingEffort: overrideRes.thinkingEffort || desiredEffort,
            thinkingEffortMode: overrideRes.thinkingEffortMode || thinkingEffortMode,
            ...overrideRes,
            ...(ovUsage ? { usage: { ...overrideRes.usage, ...ovUsage } } : {}),
          }
        }
        const usage = extractUsageMetrics(overrideRes.usage, promptBasis, overrideRes.text || '')
        const ledgerRec = settleUsage({
          reasonKind,
          modelRef: overrideRes.modelRef || tierTarget.modelRef || 'override',
          inputTokens: usage.inputTokens,
          outputTokens: usage.outputTokens,
          estimated: usage.estimated,
          ok: overrideRes.ok !== false,
          status: overrideRes.ok === false ? 'failed' : 'completed',
        })
        return {
          tierRole: tierDecision.role,
          thinkingEffort: overrideRes.thinkingEffort || desiredEffort,
          thinkingEffortMode: overrideRes.thinkingEffortMode || thinkingEffortMode,
          ...overrideRes,
          usage: { ...overrideRes.usage, ...usage },
          ...(ledgerRec && ledgerRec.tripped ? { budgetTripped: true } : {}),
        }
      }
      settleUsage({ reasonKind, modelRef: 'override', status: 'aborted', ok: false, providerAttempts: 0 })
      return overrideRes
    }
    const llm = deps.getLlm ? deps.getLlm() : null
    if (!llm || typeof llm.stream !== 'function') {
      return { ok: false, error: '当前环境未挂载 LLM 服务', thinkingEffort: desiredEffort, thinkingEffortMode }
    }
    const catalog = await listChiefModels(deps, false, sessionId)
    const regSet = typeof llm.listProviders === 'function'
      ? new Set((llm.listProviders() || []).filter(p => p && p.id && !String(p.id).startsWith('local-agent')).map(p => String(p.id)))
      : null
    const selectedForCall = (tierDecision.role === 'advisor' && tierTarget.modelRef)
      ? tierTarget.modelRef
      : catalog.selectedRef
    const baseQueue = buildRouteQueue(catalog.models, selectedForCall, catalog.followRef || catalog.defaultRef, deps, sessionId, regSet, { allowFollowFallback })
    if (!baseQueue.length) {
      return { ok: false, error: '未找到可用的助手模型，请在 DSH 设置中配置模型供应商', thinkingEffort: desiredEffort, thinkingEffortMode }
    }

    let queue = baseQueue
    let sendImages = safeImages
    let degradedToTextOnly = false
    if (safeImages.length > 0) {
      const visionQueue = await filterVisionRoutes(llm, baseQueue)
      if (visionQueue.length > 0) {
        queue = visionQueue
      } else if (allowTextFallbackOnVisionMiss) {
        queue = baseQueue
        sendImages = []
        degradedToTextOnly = true
      } else {
        return {
          ok: false,
          error: '当前助手及备选模型均不支持图片输入（仅纯文本），请在右上角切换支持视觉的多模态模型（如 Gemini / Claude / GPT-4o / Qwen-VL 等）后再试。',
          thinkingEffort: desiredEffort,
          thinkingEffortMode,
        }
      }
    }

    const attemptLedger = { inputTokens: 0, outputTokens: 0, attempts: 0, estimated: false, lastInputTokens: 0, lastModelRef: '' }
    const recordAttemptUsage = (u, refFallback = '') => {
      if (!u || typeof u !== 'object') return
      const inT = Math.max(0, Math.round(Number(u.inputTokens) || 0))
      const outT = Math.max(0, Math.round(Number(u.outputTokens) || 0))
      attemptLedger.attempts += 1
      attemptLedger.inputTokens += inT
      attemptLedger.outputTokens += outT
      attemptLedger.lastInputTokens = Math.max(attemptLedger.lastInputTokens, inT)
      if (u.estimated) attemptLedger.estimated = true
      if (refFallback) attemptLedger.lastModelRef = refFallback
    }
    const buildAccumulatedUsage = () => ({
      inputTokens: attemptLedger.inputTokens,
      outputTokens: attemptLedger.outputTokens,
      estimated: attemptLedger.estimated,
    })
    const authorizeNextAttempt = (requestedMaxTokens, forceRetry = false) => {
      return authorizeManagedProviderAttempt(rootSid, {
        reservationId,
        reservationGeneration,
        reasonKind,
        estimatedInputTokens: Math.max(estInTokens, attemptLedger.lastInputTokens),
        requestedMaxTokens,
        maxTokensExplicit,
        consumedTokensSoFar: attemptLedger.inputTokens + attemptLedger.outputTokens,
        isRetry: Boolean(forceRetry || attemptLedger.attempts > 0),
      })
    }

    let lastError = '模型返回内容为空'
    let stopAbortedReason = ''
    let budgetBlockedReason = ''
    for (const route of queue.slice(0, 4)) {
      if (signal && signal.aborted) {
        if (attemptLedger.attempts > 0) {
          settleUsage({
            reasonKind,
            modelRef: attemptLedger.lastModelRef || route.ref,
            ...buildAccumulatedUsage(),
            ok: false,
            status: 'aborted',
            providerAttempts: attemptLedger.attempts,
          })
        }
        return {
          ok: false,
          aborted: true,
          abortReason: String(signal.reason || 'advisor_aborted'),
          error: 'advisor_aborted',
          degradedToTextOnly,
          thinkingEffort: desiredEffort,
          thinkingEffortMode,
          ...(attemptLedger.attempts > 0 ? { usage: buildAccumulatedUsage(), providerAttempts: attemptLedger.attempts } : {}),
        }
      }
      const routeHooks = {
        beforeAttempt: (reqMax, isRetryAttempt) => authorizeNextAttempt(reqMax, isRetryAttempt || attemptLedger.attempts > 0),
        onAttemptUsage: (u) => recordAttemptUsage(u, route.ref),
      }
      try {
        const res = await callOneRoute(llm, route, system, prompt, effectiveMaxTokens, sessionId, sendImages, desiredEffort, timeoutMs, signal, hardCapMaxTokens, routeHooks)
        if (res.abortedByStop) {
          stopAbortedReason = res.abortReason || '当前已触发急停开关，已中止后续模型调用'
          break
        }
        if (res.text) {
          const usage = attemptLedger.attempts > 0
            ? buildAccumulatedUsage()
            : (res.usage || extractUsageMetrics(null, promptBasis, res.text))
          const ledgerRec = settleUsage({
            reasonKind,
            modelRef: res.modelRef,
            inputTokens: usage.inputTokens,
            outputTokens: usage.outputTokens,
            estimated: usage.estimated,
            ok: true,
            status: 'completed',
            providerAttempts: Math.max(1, attemptLedger.attempts),
          })
          return {
            ok: true,
            text: res.text,
            finishKind: res.finishKind || '',
            truncated: Boolean(res.truncated),
            modelRef: res.modelRef,
            tierRole: tierDecision.role,
            degradedToTextOnly,
            thinkingEffort: res.thinkingEffort || desiredEffort,
            thinkingEffortMode,
            usage,
            providerAttempts: Math.max(1, attemptLedger.attempts),
            ...(ledgerRec && ledgerRec.tripped ? { budgetTripped: true } : {}),
          }
        }
        if (res.budgetBlocked) {
          budgetBlockedReason = res.budgetReason || lastError
          lastError = budgetBlockedReason
          break
        }
        lastError = `${route.ref} 返回内容为空`
        markRouteFailure(route, new Error(lastError))
      } catch (err) {
        if ((err && err.aborted) || (signal && signal.aborted)) {
          if (attemptLedger.attempts > 0) {
            settleUsage({
              reasonKind,
              modelRef: attemptLedger.lastModelRef || route.ref,
              ...buildAccumulatedUsage(),
              ok: false,
              status: 'aborted',
              providerAttempts: attemptLedger.attempts,
            })
          }
          return {
            ok: false,
            aborted: true,
            abortReason: String((err && err.abortReason) || (signal && signal.reason) || 'advisor_aborted'),
            error: 'advisor_aborted',
            degradedToTextOnly,
            thinkingEffort: desiredEffort,
            thinkingEffortMode,
            ...(attemptLedger.attempts > 0 ? { usage: buildAccumulatedUsage(), providerAttempts: attemptLedger.attempts } : {}),
          }
        }
        lastError = String(err && err.message ? err.message : err)
        if (sendImages.length > 0 && allowTextFallbackOnVisionMiss) {
          const visionFallbackHooks = {
            beforeAttempt: (reqMax) => authorizeNextAttempt(reqMax, true),
            onAttemptUsage: (u) => recordAttemptUsage(u, route.ref),
          }
          try {
            const textRes = await callOneRoute(llm, route, system, prompt, effectiveMaxTokens, sessionId, [], desiredEffort, timeoutMs, signal, hardCapMaxTokens, visionFallbackHooks)
            if (textRes.abortedByStop) {
              stopAbortedReason = textRes.abortReason || '当前已触发急停开关，已中止后续模型调用'
              break
            }
            if (textRes.text) {
              const usage = attemptLedger.attempts > 0
                ? buildAccumulatedUsage()
                : (textRes.usage || extractUsageMetrics(null, promptBasis, textRes.text))
              const ledgerRec = settleUsage({
                reasonKind,
                modelRef: textRes.modelRef,
                inputTokens: usage.inputTokens,
                outputTokens: usage.outputTokens,
                estimated: usage.estimated,
                ok: true,
                status: 'completed',
                providerAttempts: Math.max(1, attemptLedger.attempts),
              })
              return {
                ok: true,
                text: textRes.text,
                finishKind: textRes.finishKind || '',
                truncated: Boolean(textRes.truncated),
                modelRef: textRes.modelRef,
                tierRole: tierDecision.role,
                degradedToTextOnly: true,
                thinkingEffort: textRes.thinkingEffort || desiredEffort,
                thinkingEffortMode,
                usage,
                providerAttempts: Math.max(1, attemptLedger.attempts),
                ...(ledgerRec && ledgerRec.tripped ? { budgetTripped: true } : {}),
              }
            }
            if (textRes.budgetBlocked) {
              budgetBlockedReason = textRes.budgetReason || lastError
              lastError = budgetBlockedReason
              markRouteFailure(route, err)
              break
            }
          } catch (fallbackErr) {
            if ((fallbackErr && fallbackErr.aborted) || (signal && signal.aborted)) {
              if (attemptLedger.attempts > 0) {
                settleUsage({
                  reasonKind,
                  modelRef: attemptLedger.lastModelRef || route.ref,
                  ...buildAccumulatedUsage(),
                  ok: false,
                  status: 'aborted',
                  providerAttempts: attemptLedger.attempts,
                })
              }
              return {
                ok: false,
                aborted: true,
                abortReason: String((fallbackErr && fallbackErr.abortReason) || (signal && signal.reason) || 'advisor_aborted'),
                error: 'advisor_aborted',
                degradedToTextOnly,
                thinkingEffort: desiredEffort,
                thinkingEffortMode,
                ...(attemptLedger.attempts > 0 ? { usage: buildAccumulatedUsage(), providerAttempts: attemptLedger.attempts } : {}),
              }
            }
          }
        }
        markRouteFailure(route, err)
      }
    }
    if (stopAbortedReason) {
      const stopUsage = attemptLedger.attempts > 0 ? buildAccumulatedUsage() : { inputTokens: 0, outputTokens: 0, estimated: false }
      const ledgerRec = settleUsage({
        reasonKind,
        modelRef: attemptLedger.lastModelRef || (queue[0] ? queue[0].ref : ''),
        inputTokens: stopUsage.inputTokens,
        outputTokens: stopUsage.outputTokens,
        estimated: stopUsage.estimated,
        ok: false,
        status: 'aborted',
        providerAttempts: attemptLedger.attempts,
      })
      return {
        ok: false,
        aborted: true,
        emergencyStopped: true,
        error: stopAbortedReason,
        degradedToTextOnly,
        thinkingEffort: desiredEffort,
        thinkingEffortMode,
        ...(attemptLedger.attempts > 0 ? { usage: stopUsage, providerAttempts: attemptLedger.attempts } : {}),
        ...(ledgerRec && ledgerRec.tripped ? { budgetTripped: true } : {}),
      }
    }
    if (budgetBlockedReason && attemptLedger.attempts === 0) {
      settleUsage({
        reasonKind,
        modelRef: queue[0] ? queue[0].ref : '',
        inputTokens: 0,
        outputTokens: 0,
        estimated: false,
        ok: false,
        status: 'aborted',
        providerAttempts: 0,
      })
      return {
        ok: false,
        budgetExceeded: true,
        tokenInsufficient: true,
        error: budgetBlockedReason,
        degradedToTextOnly,
        thinkingEffort: desiredEffort,
        thinkingEffortMode,
      }
    }
    const failUsage = attemptLedger.attempts > 0
      ? buildAccumulatedUsage()
      : { inputTokens: 0, outputTokens: 0, estimated: false }
    settleUsage({
      reasonKind,
      modelRef: attemptLedger.lastModelRef || (queue[0] ? queue[0].ref : ''),
      inputTokens: failUsage.inputTokens,
      outputTokens: failUsage.outputTokens,
      estimated: failUsage.estimated,
      ok: false,
      status: 'failed',
      providerAttempts: attemptLedger.attempts,
    })
    return {
      ok: false,
      error: lastError,
      degradedToTextOnly,
      thinkingEffort: desiredEffort,
      thinkingEffortMode,
      ...(attemptLedger.attempts > 0 ? { usage: failUsage, providerAttempts: attemptLedger.attempts } : {}),
    }
  } finally {
    if (leaseTimer) {
      try { clearInterval(leaseTimer) } catch {}
    }
    if (reservationId && !settledReservation) {
      try {
        recordChiefLlmUsage(rootSid, {
          reasonKind,
          tierRole: tierDecision.role,
          ok: false,
          status: 'aborted',
          reservationId,
          reservationGeneration,
          providerAttempts: 0,
        })
      } catch {}
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Peer Discovery & Cross-Conversation Delivery ("递话 / 插话")               */
/* -------------------------------------------------------------------------- */
