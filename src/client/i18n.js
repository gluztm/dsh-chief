/**
 * src/client/i18n.js
 *
 * Bilingual (`zh` / `en`) runtime helpers for DSH Chief UI.
 * Keeps zero local module dependencies so every client layer can import safely without cycles.
 */

const UI_LANG_STORAGE_KEY = 'dsh-chief:ui-lang'

const i18nState = {
  pref: 'auto',
}

/** Normalize any language preference string to `'auto' | 'zh' | 'en'`. */
export function normalizeClientUiLang(raw) {
  const s = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  if (s === 'zh' || s === 'zh-cn' || s === 'zh-hans') return 'zh'
  if (s === 'en' || s === 'en-us' || s === 'en-gb') return 'en'
  return 'auto'
}

/** Detect host UI language from document/navigator, safely defaulting to `'zh'` in headless Node tests. */
export function detectHostLang() {
  try {
    if (typeof document !== 'undefined' && document.documentElement) {
      const root = document.documentElement
      const docLang = (
        (typeof root.lang === 'string' && root.lang)
        || (typeof root.getAttribute === 'function' && (root.getAttribute('data-locale') || root.getAttribute('data-lang')))
        || ''
      ).trim().toLowerCase()
      if (docLang.startsWith('en')) return 'en'
      if (docLang.startsWith('zh')) return 'zh'
    }
  } catch {}
  try {
    if (typeof navigator !== 'undefined') {
      const navLang = (
        (Array.isArray(navigator.languages) && navigator.languages[0])
        || navigator.language
        || ''
      )
      const clean = String(navLang || '').trim().toLowerCase()
      if (clean.startsWith('en')) return 'en'
      if (clean.startsWith('zh')) return 'zh'
    }
  } catch {}
  return 'zh'
}

/** Read persisted UI language preference from localStorage and sync module runtime state. */
export function readSavedUiLang() {
  let saved = 'auto'
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function') {
      saved = normalizeClientUiLang(localStorage.getItem(UI_LANG_STORAGE_KEY))
    }
  } catch {}
  i18nState.pref = saved
  return saved
}

readSavedUiLang()

/** Set active runtime language preference (`'auto' | 'zh' | 'en'`) and persist to localStorage. */
export function setRuntimeUiLang(pref) {
  const norm = normalizeClientUiLang(pref)
  i18nState.pref = norm
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
      localStorage.setItem(UI_LANG_STORAGE_KEY, norm)
    }
  } catch {}
  return norm
}

export function getUiLangPref() {
  return i18nState.pref || 'auto'
}

export function getUiLang() {
  const pref = getUiLangPref()
  if (pref === 'zh' || pref === 'en') return pref
  return detectHostLang()
}

export function isEn() {
  return getUiLang() === 'en'
}

/** Inline bilingual selector preserving exact Chinese strings in the bundle while supporting instant English switch. */
export function bi(zhText, enText) {
  return isEn() ? enText : zhText
}

/** Simple `{var}` placeholder formatter over bilingual templates. */
export function formatBi(zhTpl, enTpl, vars = {}) {
  let out = String(isEn() ? enTpl : zhTpl)
  for (const [k, v] of Object.entries(vars || {})) {
    out = out.replaceAll('{' + k + '}', String(v === undefined || v === null ? '' : v))
  }
  return out
}

export function tabLabel(key) {
  switch (key) {
    case 'chief': return bi('主页', 'Home')
    case 'tasks': return bi('任务', 'Tasks')
    case 'missions': return bi('任务线', 'Task Lines')
    case 'peers': return bi('协同', 'Peers')
    case 'archive': return bi('资料', 'Docs')
    case 'extmem': return bi('记忆', 'Memory')
    case 'boundaries': return bi('边界', 'Guards')
    case 'extensions': return bi('DIY 工坊', 'DIY Hub')
    case 'portability': return bi('迁移', 'Transfer')
    default: return String(key || '')
  }
}

export function statusLabel(key) {
  switch (key) {
    case 'todo': return bi('待推进', 'To Do')
    case 'doing': return bi('推进中', 'Doing')
    case 'blocked': return bi('受阻', 'Blocked')
    case 'done': return bi('已完成', 'Done')
    default: return String(key || '')
  }
}

export function statusBadge(key) {
  switch (key) {
    case 'todo': return bi('○ 待推进', '○ To Do')
    case 'doing': return bi('推进中', 'Doing')
    case 'blocked': return bi('⚠ 受阻', '⚠ Blocked')
    case 'done': return bi('✓ 已完成', '✓ Done')
    default: return String(key || '')
  }
}

export function permLabel(key) {
  switch (key) {
    case 'advisor': return bi('L0 · 只读模式', 'L0 · Read-Only')
    case 'assistant': return bi('L1 · 记事模式', 'L1 · Board & Notes')
    case 'strategist': return bi('L2 · 确认模式', 'L2 · Ask First')
    case 'chief': return bi('L3 · 自主模式', 'L3 · Autonomous')
    default: return String(key || '')
  }
}

export function permDesc(key) {
  switch (key) {
    case 'advisor':
      return bi(
        'L0 只读：仅分析与提供建议，不修改项目文件、看板或档案。',
        'L0 Read-Only: reads only and gives advice. Never edits files or interrupts chats.',
      )
    case 'assistant':
      return bi(
        'L1 记事：包含 L0 能力，可整理记忆、档案与看板，不修改代码也不打断主对话。',
        'L1 Board & Notes: organizes memory, archives, and tasks. Never edits files or interrupts the main chat.',
      )
    case 'strategist':
      return bi(
        'L2 确认：包含 L1 能力，修改文件、发送消息和压缩前均先弹窗确认。',
        'L2 Ask First: drafts edits, relays, and compaction, asking you before executing.',
      )
    case 'chief':
      return bi(
        'L3 自主：包含 L2 能力，可自主推进任务、修改文件、压缩与断线恢复（受安全规则与防死循环约束）。',
        'L3 Autonomous: guides chats, fixes course, compacts, and resumes, with loop protection.',
      )
    default:
      return ''
  }
}

export function runModeMeta(key) {
  switch (key) {
    case 'off':
      return {
        key: 'off',
        label: bi('手动响应', 'Off'),
        shortLabel: bi('手动响应', 'Off'),
        hint: bi(
          '平时静默待命，仅在你主动提问或操作时响应。',
          'Quiet while idle; responds only when asked.',
        ),
      }
    case 'patrol':
      return {
        key: 'patrol',
        label: bi('自动巡检', 'Patrol'),
        shortLabel: bi('自动巡检', 'Patrol'),
        hint: bi(
          '平时静默不耗额度，仅在报错、断线或触发拦截规则时介入。',
          'Zero idle calls; wakes only on errors, drops, or blocks.',
        ),
      }
    case 'managed':
      return {
        key: 'managed',
        label: bi('自动托管', 'Managed'),
        shortLabel: bi('自动托管', 'Managed'),
        hint: bi(
          '持续跟进进度与空闲整理，空闲超时或达到用量上限时自动停止。',
          'Watches progress & tidies archives cleanly; stops on idle timeout or budget cap.',
        ),
      }
    default:
      return { key: String(key || 'off'), label: String(key || ''), shortLabel: String(key || ''), hint: '' }
  }
}

export function effortMeta(key) {
  switch (key) {
    case 'auto':
      return {
        key: 'auto',
        label: bi('自适应', 'Auto'),
        shortLabel: bi('自动', 'Auto'),
        badge: bi('自动换挡', 'Auto Effort'),
        hint: bi(
          '按任务难度自动调节思考深度。',
          'Auto-scales thinking depth by task complexity.',
        ),
      }
    case 'off':
      return {
        key: 'off',
        label: bi('关闭思考', 'Off'),
        shortLabel: bi('关', 'Off'),
        badge: bi('关闭思考', 'No Thinking'),
        hint: bi('不做深度思考，直出结果最快。', 'Skips deep thinking for fastest output.'),
      }
    case 'low':
      return {
        key: 'low',
        label: bi('低强度', 'Low'),
        shortLabel: bi('低', 'Low'),
        badge: bi('低思考', 'Low'),
        hint: bi('常规检查与简单问答。', 'Quick checks and everyday Q&A.'),
      }
    case 'medium':
      return {
        key: 'medium',
        label: bi('中强度', 'Medium'),
        shortLabel: bi('中', 'Med'),
        badge: bi('中思考', 'Medium'),
        hint: bi('日常编码、推理与复盘。', 'Balanced thinking for coding and reviews.'),
      }
    case 'high':
      return {
        key: 'high',
        label: bi('高强度', 'High'),
        shortLabel: bi('高', 'High'),
        badge: bi('高思考', 'High'),
        hint: bi('复杂排障、设拦截规则与强介入。', 'Complex debugging, guard rules, and intervention.'),
      }
    case 'xhigh':
      return {
        key: 'xhigh',
        label: bi('极高强度', 'XHigh'),
        shortLabel: bi('极高', 'XHigh'),
        badge: bi('极高思考', 'XHigh'),
        hint: bi('多规则冲突、重大故障与深度分析。', 'Rule conflicts, critical issues, and deep analysis.'),
      }
    default:
      return { key: String(key || 'auto'), label: String(key || ''), shortLabel: String(key || ''), badge: String(key || ''), hint: '' }
  }
}

export function boundListLabel(field) {
  switch (field) {
    case 'allowed': return bi('必须做', 'Must Do')
    case 'forbidden': return bi('不要做', 'Don\'t Do')
    case 'notes': return bi('注意', 'Watchouts')
    default: return String(field || '')
  }
}

export function presetList() {
  return [
    {
      id: 'observer',
      icon: '',
      title: bi('只读旁观', 'Observer'),
      tag: bi('L0 只读 · 手动响应 · 低思考', 'L0 · Off · Low'),
      desc: bi('仅查看分析：不自动执行操作，按需提供进度摘要与建议。', 'Read-only: no automatic actions or edits; gives summaries and advice when asked.'),
    },
    {
      id: 'collab',
      icon: '',
      title: bi('日常协作', 'Co-Pilot'),
      tag: bi('L2 确认 · 自动巡检 · 执行前确认', 'L2 · Patrol · Ask First'),
      desc: bi('平时静默不耗额度，遇报错或拦截时介入，修改文件前先弹窗确认。', 'Silent until errors or blocks; confirms before edits.'),
    },
    {
      id: 'away',
      icon: '',
      title: bi('离桌托管', 'Away Mode'),
      tag: bi('L3 自主 · 自动托管 · 默认不限额度', 'L3 · Managed · Unlimited'),
      desc: bi('离桌期间持续跟进，80% 自动压缩，默认不限次数与额度；遇硬阻塞或空闲超时时暂停提醒。', 'Monitors continuously, compacts at 80%, unlimited by default; pauses on blockers or idle timeout.'),
    },
  ]
}

/** Resolve user-defined Chief name with graceful default fallback (`DSH 参谋长` / `DSH Chief`). */
export function chiefDisplayName(viewOrMeta) {
  const v = viewOrMeta && typeof viewOrMeta === 'object' ? viewOrMeta : {}
  const meta = (v.chiefMeta && typeof v.chiefMeta === 'object') ? v.chiefMeta : v
  const custom = meta && typeof meta.chiefName === 'string' ? meta.chiefName.trim() : ''
  return custom || bi('DSH 参谋长', 'DSH Chief')
}

/** Resolve concise inline Chief label (`<customName>` or `参谋长` / `Chief`). */
export function chiefShortName(viewOrMeta) {
  const v = viewOrMeta && typeof viewOrMeta === 'object' ? viewOrMeta : {}
  const meta = (v.chiefMeta && typeof v.chiefMeta === 'object') ? v.chiefMeta : v
  const custom = meta && typeof meta.chiefName === 'string' ? meta.chiefName.trim() : ''
  return custom || bi('参谋长', 'Chief')
}
