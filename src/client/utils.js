/**
 * utils.js
 *
 * Formatting, session/owner labeling, model name shortening, and hierarchy builder utilities.
 */

import { h } from './react-runtime.js'
import { GENERIC_OWNERS, SESSION_PALETTE, CHIEF_BRAND_EASTER_EGGS } from './constants.js'
import { store } from './store.js'

export function normalizeMaxTurnsVal(raw) {
  if (raw === 0 || raw === '0') return 0
  const n = Math.round(Number(raw))
  return Number.isFinite(n) && n >= 1 ? Math.min(30, n) : 10
}

const CURSOR_BLOCKED_REAL_CONTRAST_RE = /(?:但|但是|不过|然而|仍|依然|还是).{0,12}(?:卡在|卡住|阻塞|受阻|无法|失败|报错|错误|缺少|缺失|无权限|权限拒绝|拒绝|冲突|超限|超时|未通过)|\b(?:but|however|still)\b.{0,24}\b(?:blocked|stalled|fail(?:ed|ing)?|error|missing|denied|cannot|can't|unable|timeout)\b/i

/**
 * Normalize `board.cursor.blocked` so non-blocking / cleared / user-approved remarks
 * (e.g. "无", "无（已获用户批准执行）", "用户已接受当前配置…", "None (approved)")
 * collapse to `""` instead of lighting up a false-positive red alarm pill, while
 * preserving genuine blockers (e.g. "无法连接", "无权限", "没有找到", "等待用户批准",
 * "None of the tests passed", or contrast clauses like "用户已确认，但仍缺少…").
 */
export function normalizeCursorBlocked(raw) {
  const s = String(raw === null || raw === undefined ? '' : raw).replace(/\s+/g, ' ').trim()
  if (!s) return ''
  const unwrapped = s.replace(/^[\s\-—–_\/.,;:!?~`'"“”‘’（）()【】\[\]{}]+|[\s\-—–_\/.,;:!?~`'"“”‘’（）()【】\[\]{}]+$/g, '').trim()
  if (!unwrapped) return ''
  if (/^(?:无|暂无|没有|木有|空|正常|无阻塞|无卡点|无阻碍|无受阻|无障碍|未受阻|未阻塞|不阻塞|不受阻|非阻塞|目前无阻塞|当前无阻塞|暂无阻塞|暂无卡点|没有阻塞|没有卡点|无异常|无报错|已解除|已解决|已清空|已清零|已放行|已通过|已恢复|已批准|已获批|已获批准|已获用户批准|已获用户批准执行|已确认|已同意|none|no|n\/?a|nil|null|empty|nothing|false|ok|clear|cleared|resolved|unblocked|not\s+blocked|no\s+blockers?|no\s+issues?|approved|user\s+approved)$/i.test(unwrapped)) {
    return ''
  }
  if (CURSOR_BLOCKED_REAL_CONTRAST_RE.test(s)) {
    return s.slice(0, 400)
  }
  if (
    /^(?:(?:目前|当前)?(?:无|暂无)(?=$|[\s（(【\[，,；;：:。.\-—/、])|(?:目前|当前)?(?:无|暂无|没有|未|不|非)(?:明显|任何)?(?:阻塞|卡点|阻碍|受阻|障碍|卡住|异常|报错|问题)(?=$|[\s（(【\[，,；;：:。.\-—/、])|(?:已解除|已解决|已放行|已清空|已清零|已恢复|已获(?:用户)?批(?:准)?(?:执行)?|已由用户(?:批准|确认|同意|接受)|用户已(?:接受|批准|确认|同意|拍板|放行|认可)))/.test(s)
  ) {
    return ''
  }
  if (
    /^(?:(?:none|n\/?a|nil|null|nothing)(?=$|\s*[(\[.,;:\-\/])|(?:not\s+blocked|no\s+blockers?(?:\s+found|\s+now|\s+remaining)?|unblocked|resolved|cleared|approved(?:\s+by\s+user)?|user\s+(?:approved|accepted|confirmed))(?=$|[\s(\[.,;:\-\/]))/i.test(s)
  ) {
    return ''
  }
  return s.slice(0, 400)
}

/** Width-aware truncation so CJK and ASCII labels fit cleanly inside pills & SVG nodes. */
export function clampTitle(text, maxUnits = 14) {
  const raw = String(text === null || text === undefined ? '' : text).replace(/\s+/g, ' ').trim()
  if (!raw) return ''
  let units = 0
  let out = ''
  for (const ch of raw) {
    const w = ch.charCodeAt(0) > 255 ? 1 : 0.58
    if (units + w > maxUnits) return out + '…'
    out += ch
    units += w
  }
  return out
}

export function shortSession(id) {
  if (!id) return ''
  return String(id).replace(/^session-/, '').slice(0, 6)
}

export function ownerLabel(id) {
  if (!id) return ''
  const text = String(id)
  return text.indexOf('session-') === 0 ? shortSession(text) : text
}

export function timeLabel(at) {
  if (!at) return ''
  const date = new Date(at)
  if (Number.isNaN(date.getTime())) return ''
  const pad = v => String(v).padStart(2, '0')
  const sameDay = date.toDateString() === new Date().toDateString()
  return (sameDay ? '' : (date.getMonth() + 1) + '/' + date.getDate() + ' ') + pad(date.getHours()) + ':' + pad(date.getMinutes())
}

export function relativeTimeLabel(at) {
  if (!at) return ''
  const diffMs = Math.max(0, Date.now() - Number(at))
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return '刚刚'
  if (mins < 60) return mins + '分钟前'
  const hours = Math.floor(mins / 60)
  if (hours < 24) return hours + '小时前'
  return timeLabel(at)
}

export function shortModelName(ref, catalog = null, includeChannel = true) {
  const s = String(ref || '').trim()
  if (!s) return '自动跟随'
  const slashIdx = s.indexOf('/')
  const provId = slashIdx > 0 ? s.slice(0, slashIdx) : ''
  const rawModelId = slashIdx > 0 ? s.slice(slashIdx + 1) : s
  // Strip redundant inner vendor prefix like `deepseek/deepseek-v4.1-flash` -> `deepseek-v4.1-flash`
  const leafModel = rawModelId.includes('/') ? rawModelId.split('/').slice(1).join('/') : rawModelId

  const modelsList = (catalog && Array.isArray(catalog.models))
    ? catalog.models
    : (store.secModelsCatalog && Array.isArray(store.secModelsCatalog.models) ? store.secModelsCatalog.models : [])
  const hit = modelsList.find(m => m && m.ref === s)
  const modelLabel = hit && hit.name ? String(hit.name).trim() : leafModel
  const provName = hit && hit.providerName ? String(hit.providerName).trim() : provId

  if (!includeChannel) return clampTitle(modelLabel, 24)

  let chanShort = provName
  if (provId === 'commandcode' || /command\s*code/i.test(provName)) chanShort = 'CC'
  else if (/account/i.test(provId) || /account/i.test(provName)) chanShort = 'Account'
  else if (provId === 'our-free-model') chanShort = 'Free'

  const alreadyHasTag = (chanShort === 'CC' && /\(CC\)/i.test(modelLabel))
    || (chanShort && modelLabel.toLowerCase().includes(chanShort.toLowerCase()))
  const full = alreadyHasTag || !chanShort ? modelLabel : `${chanShort} · ${modelLabel}`
  return clampTitle(full, 20)
}

export function fullModelWithChannel(ref, catalog = null) {
  const s = String(ref || '').trim()
  if (!s) return ''
  if (catalog && catalog.followRef === s && catalog.followLabel) return catalog.followLabel
  const slashIdx = s.indexOf('/')
  const provId = slashIdx > 0 ? s.slice(0, slashIdx) : ''
  const rawModelId = slashIdx > 0 ? s.slice(slashIdx + 1) : s
  const leafModel = rawModelId.includes('/') ? rawModelId.split('/').slice(1).join('/') : rawModelId
  const modelsList = (catalog && Array.isArray(catalog.models)) ? catalog.models : []
  const hit = modelsList.find(m => m && m.ref === s)
  const provLabel = (hit && hit.providerName)
    || (provId === 'commandcode' ? 'Command Code' : provId)
  const modelLabel = (hit && hit.name) ? String(hit.name).trim() : leafModel
  if (!provLabel || modelLabel.toLowerCase().includes(provLabel.toLowerCase())) return modelLabel
  return `${provLabel} · ${modelLabel}`
}

/** Compact model display preserving version/tier suffix (e.g. `-1214`, `-eco`) via middle ellipsis. */
export function compactModelDisplay(ref, catalog = null, maxLen = 22) {
  const s = String(ref || '').trim()
  if (!s) return { label: '跟随主对话', channel: '', full: '' }
  const slashIdx = s.indexOf('/')
  const provId = slashIdx > 0 ? s.slice(0, slashIdx) : ''
  const rawModelId = slashIdx > 0 ? s.slice(slashIdx + 1) : s
  const leafModel = rawModelId.includes('/') ? rawModelId.split('/').slice(1).join('/') : rawModelId
  const modelsList = (catalog && Array.isArray(catalog.models))
    ? catalog.models
    : (store.secModelsCatalog && Array.isArray(store.secModelsCatalog.models) ? store.secModelsCatalog.models : [])
  const hit = modelsList.find(m => m && m.ref === s)
  const modelLabel = hit && hit.name ? String(hit.name).trim() : leafModel
  const provName = hit && hit.providerName ? String(hit.providerName).trim() : provId

  let chanShort = provName
  if (provId === 'commandcode' || /command\s*code/i.test(provName)) chanShort = 'CC'
  else if (/account/i.test(provId) || /account/i.test(provName)) chanShort = 'Account'
  else if (provId === 'our-free-model') chanShort = 'Free'
  if (chanShort && modelLabel.toLowerCase().includes(chanShort.toLowerCase())) chanShort = ''

  const limit = Math.max(12, Number(maxLen) || 22)
  let label = modelLabel
  if (modelLabel.length > limit) {
    const tailLen = 10
    const headLen = Math.max(4, limit - tailLen - 1)
    label = `${modelLabel.slice(0, headLen)}…${modelLabel.slice(-tailLen)}`
  }
  return {
    label,
    channel: chanShort,
    full: fullModelWithChannel(ref, catalog) || s,
  }
}

/** Shorten verbose auto-generated subagent IDs like `mnemon-review-072e7e671b4b4078` -> `mnemon-review·072e`. */
export function shortAgentName(name, leafOnly = false) {
  const raw = String(name || '').trim().replace(/^@/, '')
  if (!raw) return ''
  if (raw === 'lead' || raw === 'agent') return '主对话'
  const parts = raw.split('/').filter(Boolean)
  const fmtSeg = seg => seg.replace(/[-_]([0-9a-f]{8,40})$/i, (_, hex) => '·' + hex.slice(0, 4))
  if (leafOnly && parts.length > 1) {
    return fmtSeg(parts[parts.length - 1])
  }
  return parts.map(fmtSeg).join('/')
}

/** Identify internal background checkpoint probes (`@mnemon-review-*` / `@mnemon-run-*`) so they don't clutter task topology. */
export function isInternalProbeName(name) {
  const raw = String(name || '').trim().replace(/^@/, '')
  if (!raw) return false
  const leaf = raw.split('/').pop() || raw
  return /^mnemon-(?:review|run)(?:[-_]|$)/i.test(leaf)
}

/** Reconstruct multi-tier parent -> child subagent pyramid from `store.subagents` (by `parentId` and/or slash path). */
export function buildAgentHierarchy(subagentsRaw, identity, opts = {}) {
  const list = Array.isArray(subagentsRaw) ? subagentsRaw.filter(a => a && a.name) : []
  const rootId = (identity && identity.rootId) || store.sessionId || ''
  const leadEntry = list.find(a => a.name === 'lead' || (rootId && a.id === rootId)) || null
  const allChildren = list.filter(a => a !== leadEntry && a.name !== 'lead')
  const includeProbes = Boolean(opts.includeProbes || store.showInternalProbes)
  const hiddenProbes = includeProbes
    ? []
    : allChildren.filter(a => isInternalProbeName(a.name) && a.status !== 'running' && store.filterAgent !== a.name)
  const hiddenSet = new Set(hiddenProbes)
  const children = allChildren.filter(a => !hiddenSet.has(a))

  const byId = new Map()
  const byName = new Map()
  const byLower = new Map()
  for (const a of children) {
    if (a.id) byId.set(a.id, a)
    byName.set(a.name, a)
    byLower.set(String(a.name).toLowerCase(), a)
  }

  const parentKeyOf = new Map()
  const kidsMap = new Map()
  kidsMap.set('lead', [])
  for (const a of children) kidsMap.set(a.name, [])

  for (const a of children) {
    let pKey = 'lead'
    if (a.parentId && a.parentId !== rootId && byId.has(a.parentId)) {
      const parentAgent = byId.get(a.parentId)
      if (parentAgent && parentAgent.name !== a.name) pKey = parentAgent.name
    } else if (String(a.name).includes('/')) {
      const segs = String(a.name).split('/').filter(Boolean)
      for (let i = segs.length - 1; i >= 1; i--) {
        const prefix = segs.slice(0, i).join('/')
        const found = byName.get(prefix) || byLower.get(prefix.toLowerCase())
        if (found && found.name !== a.name) {
          pKey = found.name
          break
        }
      }
    }
    parentKeyOf.set(a.name, pKey)
    if (!kidsMap.has(pKey)) kidsMap.set(pKey, [])
    kidsMap.get(pKey).push(a)
  }

  const descendantsOf = agentName => {
    const out = []
    const seen = new Set([agentName])
    const stack = [...(kidsMap.get(agentName) || [])]
    while (stack.length) {
      const cur = stack.shift()
      if (!cur || seen.has(cur.name)) continue
      seen.add(cur.name)
      out.push(cur)
      const sub = kidsMap.get(cur.name) || []
      for (const k of sub) stack.push(k)
    }
    return out
  }

  const matchAgentRef = ref => {
    const clean = String(ref || '').trim().replace(/^@/, '')
    if (!clean || GENERIC_OWNERS.has(clean.toLowerCase())) return null
    if (byName.has(clean)) return byName.get(clean)
    const low = clean.toLowerCase()
    if (byLower.has(low)) return byLower.get(low)
    if (byId.has(clean)) return byId.get(clean)
    for (const a of children) {
      const leaf = String(a.name).split('/').pop().toLowerCase()
      if (leaf === low || shortAgentName(a.name, true).toLowerCase() === low) return a
    }
    return null
  }

  return {
    leadEntry,
    children,
    allChildren,
    probeCount: hiddenProbes.length,
    byId,
    byName,
    parentKeyOf,
    kidsMap,
    descendantsOf,
    matchAgentRef,
  }
}

/** Resolve which subagents (and/or lead) are actively advancing or blocking a specific objective task. */
export function resolveTaskAgents(task, allTasks, subagentsRaw, identity) {
  const empty = { agentNames: [], includeLead: false, scopeTaskIds: [], inferredLive: false }
  if (!task) return empty
  const tasks = Array.isArray(allTasks) ? allTasks.filter(Boolean) : []
  const hier = buildAgentHierarchy(subagentsRaw, identity)

  // Collect task + all descendant sub-tasks
  const scopeTasks = [task]
  const scopeSeen = new Set([task.id])
  let idx = 0
  while (idx < scopeTasks.length) {
    const cur = scopeTasks[idx++]
    for (const t of tasks) {
      if (t.parentId === cur.id && !scopeSeen.has(t.id)) {
        scopeSeen.add(t.id)
        scopeTasks.push(t)
      }
    }
  }

  const matched = new Set()
  for (const t of scopeTasks) {
    const candidates = [t.subagent, t.owner, t.session].filter(Boolean)
    for (const ref of candidates) {
      const hit = hier.matchAgentRef(ref)
      if (hit) {
        matched.add(hit.name)
        for (const desc of hier.descendantsOf(hit.name)) matched.add(desc.name)
      }
    }
    for (const a of hier.children) {
      if (a.taskId && a.taskId === t.id) {
        matched.add(a.name)
        for (const desc of hier.descendantsOf(a.name)) matched.add(desc.name)
      } else if (Array.isArray(a.tasks) && a.tasks.some(at => at && at.id === t.id)) {
        matched.add(a.name)
        for (const desc of hier.descendantsOf(a.name)) matched.add(desc.name)
      }
    }
  }

  let inferredLive = false
  let includeLead = false

  if (matched.size === 0) {
    const hasActiveWork = scopeTasks.some(t => t.status === 'doing' || t.status === 'blocked')
    if (hasActiveWork) {
      const running = hier.children.filter(a => a.status === 'running')
      if (running.length > 0) {
        inferredLive = true
        for (const r of running) {
          matched.add(r.name)
          for (const desc of hier.descendantsOf(r.name)) matched.add(desc.name)
        }
      } else {
        includeLead = true
      }
    } else {
      includeLead = true
    }
  }

  // Also include parent Tier-1 agent on the chain if a Tier-2 agent is matched
  for (const name of [...matched]) {
    let p = hier.parentKeyOf.get(name)
    let guard = 0
    while (p && p !== 'lead' && guard++ < 8) {
      matched.add(p)
      p = hier.parentKeyOf.get(p)
    }
  }

  return {
    agentNames: [...matched],
    includeLead,
    scopeTaskIds: [...scopeSeen],
    inferredLive,
  }
}

export function snippetOf(text, needle, radius) {
  const source = String(text || '')
  const lower = String(needle || '').toLowerCase()
  const at = lower ? source.toLowerCase().indexOf(lower) : -1
  if (at < 0) return source.slice(0, radius * 2)
  const from = Math.max(0, at - radius)
  const to = Math.min(source.length, at + lower.length + radius)
  return (from > 0 ? '…' : '') + source.slice(from, to).replace(/\s+/g, ' ') + (to < source.length ? '…' : '')
}

export function sessionIdFromUrl() {
  try {
    const match = (location.pathname + location.search + location.hash).match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/)
    return match ? 'session-' + match[1] : ''
  } catch {
    return ''
  }
}

/* ---------------------------------------------------------- host services */

function readBlobAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(reader.error || new Error('读取图片失败'))
    reader.readAsDataURL(blob)
  })
}

export function encodeImageForChief(file) {
  return readBlobAsDataUrl(file).then(rawUrl => new Promise((resolve, reject) => {
    const matchedMime = rawUrl.match(/^data:([^;]+);base64,/i)?.[1]
    const rawType = (String(file.type || '').toLowerCase() === 'image/jpg' ? 'image/jpeg' : String(file.type || '').toLowerCase())
      || (matchedMime || 'image/png').toLowerCase()
    const normType = rawType === 'image/jpg' ? 'image/jpeg' : rawType
    const extractB64 = url => {
      const m = String(url || '').match(/^data:([^;]+);base64,(.+)$/is)
      return m ? { mediaType: m[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : m[1].toLowerCase(), data: m[2] } : null
    }
    const makeItem = (parsed, previewUrl, fallbackName) => ({
      id: 'img-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      name: fallbackName || file.name || 'image.png',
      mediaType: parsed.mediaType,
      data: parsed.data,
      previewUrl,
    })
    if (normType === 'image/gif' || typeof Image === 'undefined') {
      const parsed = extractB64(rawUrl)
      if (!parsed) return reject(new Error('解析图片失败'))
      return resolve(makeItem(parsed, rawUrl, file.name || 'image.gif'))
    }
    const img = new Image()
    img.onload = () => {
      const w = img.naturalWidth || img.width || 0
      const h = img.naturalHeight || img.height || 0
      const maxSide = 2048
      const tooBigDim = w > maxSide || h > maxSide
      const tooHeavy = (file.size || 0) > 3.5 * 1024 * 1024
      if (!tooBigDim && !tooHeavy) {
        const parsed = extractB64(rawUrl)
        if (parsed) return resolve(makeItem(parsed, rawUrl))
      }
      try {
        const scale = tooBigDim ? Math.min(1, maxSide / Math.max(w, h)) : 1
        const tw = Math.max(1, Math.round(w * scale))
        const th = Math.max(1, Math.round(h * scale))
        const canvas = document.createElement('canvas')
        canvas.width = tw
        canvas.height = th
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('no 2d ctx')
        ctx.drawImage(img, 0, 0, tw, th)
        const outUrl = canvas.toDataURL('image/jpeg', 0.88)
        const parsed = extractB64(outUrl)
        if (!parsed) throw new Error('canvas encode empty')
        resolve(makeItem(parsed, outUrl, (file.name || 'image').replace(/\.[^.]+$/, '') + '.jpg'))
      } catch {
        const parsed = extractB64(rawUrl)
        if (!parsed) return reject(new Error('图片压缩失败'))
        resolve(makeItem(parsed, rawUrl))
      }
    }
    img.onerror = () => {
      const parsed = extractB64(rawUrl)
      if (parsed) resolve(makeItem(parsed, rawUrl))
      else reject(new Error('加载图片失败'))
    }
    img.src = rawUrl
  }))
}

export function truncationNotice(result) {
  const list = result && Array.isArray(result.truncated) ? result.truncated : []
  if (!list.length) return ''
  return '内容太长，以下部分已省略：' + list.map(i => i.field).join(', ')
}

export function colorForRootSession(rootId, selfRootId = '') {
  const id = String(rootId || '').trim()
  if (!id || id === 'lead' || id === 'self' || (selfRootId && id === selfRootId)) {
    return SESSION_PALETTE[0]
  }
  let hash = 0
  for (let i = 0; i < id.length; i += 1) {
    hash = ((hash * 31) + id.charCodeAt(i)) >>> 0
  }
  return SESSION_PALETTE[1 + (hash % (SESSION_PALETTE.length - 1))]
}

function fmtCompactTokens(num) {
  const n = Math.max(0, Math.round(Number(num) || 0))
  if (n >= 1000000) {
    const m = n / 1000000
    return (Math.abs(m - Math.round(m)) < 0.05 ? String(Math.round(m)) : m.toFixed(1).replace(/\.0$/, '')) + 'M'
  }
  if (n >= 100000) return Math.round(n / 1000) + 'K'
  if (n >= 1000) {
    const k = n / 1000
    return (Math.abs(k - Math.round(k)) < 0.05 ? String(Math.round(k)) : k.toFixed(1).replace(/\.0$/, '')) + 'K'
  }
  return String(n)
}

/* ---------------------------------------------- Brand Easter Egg Matching */

const CHIEF_BRAND_NAME_RULES = [
  {
    key: 'claude',
    asciiRe: /(?:^|[^a-z])(?:claude|clawd|anthropic|opus|sonnet|haiku)(?:$|[^a-z])/i,
    zhRe: /(?:小克|大克|克劳德|克老师|克总|克爹|牢克|橘猫克|克宝|克妹|克酱|阿克|安思罗|小螃蟹|大小姐)/,
  },
  {
    key: 'gpt',
    asciiRe: /(?:^|[^a-z])(?:gpt(?:-?[0-9a-z.]+)?|chatgpt|openai|codex|4o|o1|o3|o4)(?:$|[^a-z])/i,
    zhRe: /(?:白龙娘|小[gG](?![a-zA-Z])|[gG]宝(?![a-zA-Z])|牢[gG](?![a-zA-Z])|阿[gG](?![a-zA-Z])|绿茶[gG](?![a-zA-Z])|GPT老师|GPT酱|恰特|查特|小茶|茶茶|小欧|欧派|鸡屁踢|小皮|小[pP](?![a-zA-Z]))/i,
  },
  {
    key: 'gemini',
    asciiRe: /(?:^|[^a-z])(?:gemini|gem|google|deepmind|antigravity)(?:$|[^a-z])/i,
    zhRe: /(?:哈基米|故障极其猫|极其猫|小笨猫|小基米|基米|芥末泥|小Gem(?![a-zA-Z])|杰米尼|双子星|双子座|双子|谷歌娘|鸡米尼|米宝|阿米|星米|哈气猫|北美大豆包)/i,
  },
  {
    key: 'deepseek',
    asciiRe: /(?:^|[^a-z])(?:deepseek|deep\s+seek|deepsleep|ds|r1|v3|v4)(?:$|[^a-z])/i,
    zhRe: /(?:鲸鱼娘|小鲸鱼|鲸鱼|蓝色大肥鱼|大肥鱼|哦鲸鲸|鲸鲸|小蓝鲸|蓝鲸|小肥鲸|小鲸|鲸宝|鲸酱|D老师(?![a-zA-Z])|DeepSeek娘|深度求索|深度君|迪普|梁文锋|梁武锋|梁文谷|梁武谷|梁总|小ds(?![a-zA-Z])|ds酱)/i,
  },
]

export function detectChiefBrandFromName(rawName) {
  const clean = String(rawName || '').trim()
  if (!clean) return null
  for (const rule of CHIEF_BRAND_NAME_RULES) {
    if (rule.asciiRe.test(clean) || rule.zhRe.test(clean)) {
      return CHIEF_BRAND_EASTER_EGGS[rule.key] || null
    }
  }
  return null
}

export function detectChiefBrandFromModelRef(rawRef, catalog = null) {
  const ref = String(rawRef || '').trim()
  if (!ref) return null
  let hay = ref
  if (catalog && Array.isArray(catalog.models)) {
    const matched = catalog.models.find(m => m && (m.ref === ref || m.id === ref))
    if (matched) {
      hay += ' ' + [matched.provider, matched.providerName, matched.name, matched.label, matched.id].filter(Boolean).join(' ')
    }
  }
  const lower = hay.toLowerCase()
  if (/(?:claude|anthropic|opus|sonnet|haiku)/.test(lower)) return CHIEF_BRAND_EASTER_EGGS.claude
  if (/(?:deepseek|deep-seek|\bds-?(?:r1|v3|v4)\b|\br1\b)/.test(lower)) return CHIEF_BRAND_EASTER_EGGS.deepseek
  if (/(?:gemini|google|deepmind|antigravity)/.test(lower)) return CHIEF_BRAND_EASTER_EGGS.gemini
  if (/(?:openai|chatgpt|\bgpt\b|gpt-|\bcodex\b|\bo1\b|\bo3\b|\bo4\b|4o)/.test(lower)) return CHIEF_BRAND_EASTER_EGGS.gpt
  return null
}

export function rollChiefBrandNickname(brandKey, excludeName = '') {
  const exclude = String(excludeName || '').trim()
  const egg = brandKey && CHIEF_BRAND_EASTER_EGGS[brandKey] ? CHIEF_BRAND_EASTER_EGGS[brandKey] : null
  if (egg) {
    const candidates = egg.nicknames.filter(name => name !== exclude)
    const pickFrom = candidates.length > 0 ? candidates : egg.nicknames
    return pickFrom[Math.floor(Math.random() * pickFrom.length)] || '小鲸鱼'
  }
  const brands = Object.values(CHIEF_BRAND_EASTER_EGGS).filter(b => Array.isArray(b.nicknames) && b.nicknames.length > 0)
  const pickedBrand = brands[Math.floor(Math.random() * brands.length)]
  const brandCandidates = pickedBrand ? pickedBrand.nicknames.filter(name => name !== exclude) : []
  if (brandCandidates.length > 0) {
    return brandCandidates[Math.floor(Math.random() * brandCandidates.length)]
  }
  const allPool = brands.flatMap(item => item.nicknames).filter(name => name !== exclude)
  return allPool[Math.floor(Math.random() * allPool.length)] || '小鲸鱼'
}

/* ---------------------------------------------------- Spotlight Search */
