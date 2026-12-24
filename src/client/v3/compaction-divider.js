/**
 * src/client/v3/compaction-divider.js — 主对话流极简压缩分割线 (`conversation.chat.node`)
 *
 * 职责：
 *   1. 为开启参谋长的主对话将 `compaction` 与 `manual-compaction` 节点渲染为居中极简分割线；
 *   2. 默认折叠为居中单行：左侧横线 + 归档盒图标 +「以上内容已压缩为摘要」+ 省略统计 + 折叠箭头 + 右侧横线；
 *   3. 点击展开极简圆角摘要卡：诚实说明「分隔线以上的消息不再发送给模型，由这份摘要代替；你仍可向上翻看完整历史。」
 *      + 轻量复制按钮 + 原生 Markdown 摘要正文（无分叉/恢复按钮）；
 *   4. 未开启参谋长或子代理会话走原生等价极简兜底样式，零侵入、不吞节点。
 */

import { React, h } from '../react-runtime.js'
import { API } from '../constants.js'
import { bi } from '../i18n.js'
import { useStoreSelector, isSubagentSessionId } from '../store.js'
import { expandLightThemeSelectors, ensureHeadStyleTag } from '../styles/theme.js'
import { CuiMarkdownBody } from './markdown.js'

const CUI_CMP_STYLE_ID = 'dsh-chief-compaction-divider-style'
const CUI_CMP_CACHE_TTL_MS = 15000
const _cuiCmpSessionCache = new Map()

const CUI_CMP_RAW_CSS = `
.cui-cmp-wrap {
  width: 100%;
  margin: 14px 0 12px;
  box-sizing: border-box;
}
.cui-cmp-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
}
.cui-cmp-line {
  flex: 1;
  min-width: 24px;
  height: 1px;
  background: var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.14));
}
.cui-cmp-trigger {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 11px;
  border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.14));
  background: var(--dsw-alias-bg-l2, rgba(20, 24, 34, 0.58));
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  color: var(--dsw-alias-text-l2, rgba(226, 232, 240, 0.88));
  font-size: 13px;
  font-weight: 500;
  line-height: 1.4;
  letter-spacing: 0.01em;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: color 0.16s ease, background 0.16s ease, border-color 0.16s ease;
}
.cui-cmp-trigger:hover {
  color: var(--dsw-alias-text-l1, #f8fafc);
  background: var(--dsw-alias-bg-l2, rgba(255, 255, 255, 0.06));
  border-color: var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.14));
}
.cui-cmp-trigger:focus-visible {
  outline: 2px solid var(--dsw-alias-accent-l1, #60a5fa);
  outline-offset: 2px;
}
.cui-cmp-icon {
  width: 15px;
  height: 15px;
  flex-shrink: 0;
  opacity: 0.9;
}
.cui-cmp-meta {
  font-size: 11.5px;
  font-weight: 400;
  color: var(--dsw-alias-text-l3, rgba(148, 163, 184, 0.88));
}
.cui-cmp-chevron {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
  opacity: 0.82;
  transition: transform 0.18s ease;
}
.cui-cmp-chevron[data-open="1"] {
  transform: rotate(180deg);
}
.cui-cmp-running-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 12px;
  border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.14));
  background: var(--dsw-alias-bg-l2, rgba(20, 24, 34, 0.58));
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  font-size: 12.5px;
  font-weight: 500;
  color: var(--dsw-alias-text-l2, rgba(226, 232, 240, 0.88));
  white-space: nowrap;
  flex-shrink: 0;
}
.cui-cmp-pulse {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--dsw-alias-accent-l1, #60a5fa);
  box-shadow: 0 0 0 3px rgba(96, 165, 250, 0.22);
}
.cui-cmp-card {
  margin-top: 10px;
  padding: 13px 16px;
  border-radius: 14px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.10));
  background: var(--dsw-alias-bg-l2, rgba(30, 33, 40, 0.86));
  color: var(--dsw-alias-text-l1, #e5e7eb);
  box-sizing: border-box;
}
.cui-cmp-notice-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.cui-cmp-notice {
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--dsw-alias-text-l3, #9ca3af);
  flex: 1;
  min-width: 0;
}
.cui-cmp-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.cui-cmp-status {
  font-size: 12.5px;
  color: var(--dsw-alias-text-l3, #9ca3af);
}
.cui-cmp-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 10px;
  margin-bottom: 8px;
  border-radius: 8px;
  border: 1px solid rgba(248, 113, 113, 0.32);
  background: rgba(248, 113, 113, 0.10);
  color: #fca5a5;
  font-size: 12px;
}
.cui-cmp-copy {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 9px;
  border-radius: 7px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.14));
  background: transparent;
  color: var(--dsw-alias-text-l3, #cbd5e1);
  font-size: 11.5px;
  line-height: 1.5;
  cursor: pointer;
  flex-shrink: 0;
  transition: color 0.15s ease, border-color 0.15s ease, background 0.15s ease;
}
.cui-cmp-copy:hover {
  color: var(--dsw-alias-text-l1, #f8fafc);
  border-color: var(--dsw-alias-border-l3, rgba(255, 255, 255, 0.28));
  background: rgba(255, 255, 255, 0.05);
}
.cui-cmp-copy[data-copied="1"] {
  color: #34d399;
  border-color: rgba(52, 211, 153, 0.42);
}
.cui-cmp-body {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--dsw-alias-border-l1, rgba(255, 255, 255, 0.08));
  font-size: 13px;
  line-height: 1.65;
  color: var(--dsw-alias-text-l1, #e5e7eb);
  word-break: break-word;
}
.cui-cmp-body .cui-md {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.cui-cmp-body .cui-md-p {
  margin: 0;
  line-height: 1.65;
}
.cui-cmp-body .cui-md-h {
  margin: 4px 0 1px;
  font-weight: 600;
  color: var(--dsw-alias-text-l1, #f1f5f9);
}
.cui-cmp-body .cui-md-h1 {
  font-size: 14.5px;
}
.cui-cmp-body .cui-md-h2 {
  font-size: 13.8px;
}
.cui-cmp-body .cui-md-h3 {
  font-size: 13.2px;
}
.cui-cmp-body .cui-md-ul {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.cui-cmp-body .cui-md-ol {
  margin: 0;
  padding-left: 20px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.cui-cmp-body .cui-md-li {
  line-height: 1.6;
}
.cui-cmp-body .cui-md-code {
  padding: 1px 5px;
  border-radius: 5px;
  font-size: 12px;
  background: rgba(148, 163, 184, 0.16);
  border: 1px solid rgba(148, 163, 184, 0.20);
}
.cui-cmp-body .cui-md-codeblock {
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.20);
  background: rgba(15, 23, 42, 0.42);
  overflow: hidden;
}
.cui-cmp-body .cui-md-codehead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 10px;
  font-size: 11px;
  color: var(--dsw-alias-text-l3, #94a3b8);
  border-bottom: 1px solid rgba(148, 163, 184, 0.14);
}
.cui-cmp-body .cui-md-codecopy {
  border: none;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font-size: 11px;
}
.cui-cmp-body .cui-md-pre {
  margin: 0;
  padding: 9px 10px;
  overflow-x: auto;
  font-size: 12px;
  line-height: 1.5;
}
.cui-cmp-body .cui-hl-kw,
.cui-cmp-body .cui-hl-tag { color: #c084fc; }
.cui-cmp-body .cui-hl-str { color: #6ee7b7; }
.cui-cmp-body .cui-hl-num { color: #fbbf24; }
.cui-cmp-body .cui-hl-com { color: #94a3b8; font-style: italic; }
.cui-cmp-body .cui-hl-fn { color: #38bdf8; }
.cui-cmp-body .cui-hl-type { color: #2dd4bf; }
.cui-cmp-body .cui-hl-prop,
.cui-cmp-body .cui-hl-attr { color: #7dd3fc; }
.cui-cmp-body .cui-hl-var { color: #f472b6; }
.cui-cmp-body .cui-hl-meta { color: #fdba74; }
.cui-cmp-body .cui-hl-add { color: #6ee7b7; background: rgba(16, 185, 129, 0.12); }
.cui-cmp-body .cui-hl-del { color: #fca5a5; background: rgba(239, 68, 68, 0.12); }
.cui-cmp-body .cui-md-math-block {
  position: relative;
  padding: 10px 12px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.20);
  background: rgba(15, 23, 42, 0.34);
  overflow: hidden;
}
.cui-cmp-body .cui-md-math-scroll {
  overflow-x: auto;
  text-align: center;
}
.cui-cmp-body .cui-md-mathml {
  font-family: "Cambria Math", "STIX Two Math", "Latin Modern Math", serif;
}
.cui-cmp-body .cui-md-math-inline {
  display: inline-block;
  padding: 0 2px;
  vertical-align: middle;
}
.cui-cmp-body .cui-md-math-copy {
  position: absolute;
  top: 5px;
  right: 8px;
  border: none;
  background: transparent;
  color: var(--dsw-alias-text-l3, #94a3b8);
  cursor: pointer;
  font-size: 10.5px;
  opacity: 0;
}
.cui-cmp-body .cui-md-math-block:hover .cui-md-math-copy {
  opacity: 1;
}
.cui-cmp-body .cui-md-quote {
  margin: 0;
  padding: 4px 10px;
  border-left: 2.5px solid var(--dsw-alias-border-l3, rgba(148, 163, 184, 0.4));
  color: var(--dsw-alias-text-l3, #9ca3af);
}
.cui-cmp-body .cui-md-hr {
  border: none;
  border-top: 1px solid rgba(148, 163, 184, 0.18);
  margin: 4px 0;
}
.cui-cmp-body .cui-md-table-wrap {
  overflow-x: auto;
}
.cui-cmp-body .cui-md-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.cui-cmp-body .cui-md-table th {
  text-align: left;
  padding: 5px 8px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.24);
  font-weight: 600;
}
.cui-cmp-body .cui-md-table td {
  padding: 5px 8px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.14);
}
.cui-cmp-empty {
  font-size: 12.5px;
  color: var(--dsw-alias-text-l3, #9ca3af);
  font-style: italic;
}
.cui-cmp-native {
  width: 100%;
  margin: 8px 0;
  padding: 6px 10px;
  border-radius: 10px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(148, 163, 184, 0.20));
  background: var(--dsw-alias-bg-l2, rgba(148, 163, 184, 0.08));
  color: var(--dsw-alias-text-l2, #cbd5e1);
  font-size: 12px;
  line-height: 1.5;
  box-sizing: border-box;
}
.cui-cmp-native-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: pointer;
  background: transparent;
  border: none;
  padding: 0;
  width: 100%;
  color: inherit;
  font: inherit;
  text-align: left;
}
.cui-cmp-native-body {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--dsw-alias-border-l1, rgba(148, 163, 184, 0.16));
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 12px;
}
html[data-ds-theme-source="light"] .cui-cmp-line {
  background: var(--dsw-alias-border-l2, rgba(15, 23, 42, 0.13));
}
html[data-ds-theme-source="light"] .cui-cmp-trigger {
  color: var(--dsw-alias-text-l2, #334155);
  background: var(--dsw-alias-bg-l2, rgba(248, 250, 252, 0.82));
  border-color: rgba(15, 23, 42, 0.12);
}
html[data-ds-theme-source="light"] .cui-cmp-trigger:hover {
  color: var(--dsw-alias-text-l1, #0f172a);
  background: rgba(15, 23, 42, 0.08);
  border-color: rgba(15, 23, 42, 0.18);
}
html[data-ds-theme-source="light"] .cui-cmp-meta {
  color: var(--dsw-alias-text-l3, #64748b);
}
html[data-ds-theme-source="light"] .cui-cmp-running-pill {
  color: var(--dsw-alias-text-l2, #334155);
  background: var(--dsw-alias-bg-l2, rgba(248, 250, 252, 0.82));
  border-color: rgba(15, 23, 42, 0.12);
}
html[data-ds-theme-source="light"] .cui-cmp-card {
  border-color: var(--dsw-alias-border-l2, rgba(15, 23, 42, 0.12));
  background: var(--dsw-alias-bg-l2, #f4f6f9);
  color: var(--dsw-alias-text-l1, #1e293b);
}
html[data-ds-theme-source="light"] .cui-cmp-notice {
  color: var(--dsw-alias-text-l3, #64748b);
}
html[data-ds-theme-source="light"] .cui-cmp-copy {
  border-color: rgba(15, 23, 42, 0.16);
  color: #475569;
}
html[data-ds-theme-source="light"] .cui-cmp-copy:hover {
  color: #0f172a;
  background: rgba(15, 23, 42, 0.06);
  border-color: rgba(15, 23, 42, 0.28);
}
html[data-ds-theme-source="light"] .cui-cmp-body {
  border-top-color: rgba(15, 23, 42, 0.09);
  color: var(--dsw-alias-text-l1, #1e293b);
}
html[data-ds-theme-source="light"] .cui-cmp-body .cui-md-h {
  color: #0f172a;
}
html[data-ds-theme-source="light"] .cui-cmp-body .cui-md-code {
  background: rgba(15, 23, 42, 0.06);
  border-color: rgba(15, 23, 42, 0.12);
}
html[data-ds-theme-source="light"] .cui-cmp-body .cui-md-codeblock {
  border-color: rgba(15, 23, 42, 0.12);
  background: #ffffff;
}
html[data-ds-theme-source="light"] .cui-cmp-body .cui-hl-kw { color: #9333ea; }
html[data-ds-theme-source="light"] .cui-cmp-body .cui-hl-tag { color: #9333ea; }
html[data-ds-theme-source="light"] .cui-cmp-body .cui-hl-str { color: #047857; }
html[data-ds-theme-source="light"] .cui-cmp-body .cui-hl-num { color: #b45309; }
html[data-ds-theme-source="light"] .cui-cmp-body .cui-hl-com { color: #64748b; }
html[data-ds-theme-source="light"] .cui-cmp-body .cui-hl-fn { color: #0369a1; }
html[data-ds-theme-source="light"] .cui-cmp-body .cui-hl-type { color: #0f766e; }
html[data-ds-theme-source="light"] .cui-cmp-body .cui-hl-prop { color: #0284c7; }
html[data-ds-theme-source="light"] .cui-cmp-body .cui-hl-attr { color: #0284c7; }
html[data-ds-theme-source="light"] .cui-cmp-body .cui-hl-var { color: #be185d; }
html[data-ds-theme-source="light"] .cui-cmp-body .cui-hl-meta { color: #c2410c; }
html[data-ds-theme-source="light"] .cui-cmp-body .cui-hl-add { color: #047857; }
html[data-ds-theme-source="light"] .cui-cmp-body .cui-hl-del { color: #b91c1c; }
html[data-ds-theme-source="light"] .cui-cmp-body .cui-md-math-block {
  border-color: rgba(15, 23, 42, 0.12);
  background: rgba(15, 23, 42, 0.03);
}
html[data-ds-theme-source="light"] .cui-cmp-native {
  border-color: rgba(15, 23, 42, 0.14);
  background: rgba(15, 23, 42, 0.03);
  color: #334155;
}
html[data-ds-theme-source="light"] .cui-cmp-status {
  color: #64748b;
}
html[data-ds-theme-source="light"] .cui-cmp-error {
  border-color: rgba(220, 38, 38, 0.28);
  background: rgba(220, 38, 38, 0.06);
  color: #b91c1c;
}
`

export function ensureCuiCompactionDividerStyle() {
  ensureHeadStyleTag(
    CUI_CMP_STYLE_ID,
    'data-cui-cmp',
    '1',
    expandLightThemeSelectors(CUI_CMP_RAW_CSS),
  )
}

export function cuiCmpResolveEffectiveSessionId(props, storeView) {
  const s = props && props.session && typeof props.session === 'object' ? props.session : null
  return String(
    (s && (s.sessionId || s.id))
    || (props && props.cuiSessionId)
    || (props && props.sessionId)
    || (storeView && storeView.sessionId)
    || '',
  ).trim()
}

export function cuiCmpFormatStats(compaction) {
  if (!compaction || typeof compaction !== 'object') return ''
  const parts = []
  const items = Number(compaction.shadowedItemCount)
  if (Number.isFinite(items) && items > 0) {
    parts.push(bi(`已省略 ${Math.round(items)} 条`, `${Math.round(items)} msgs`))
  }
  const tok = Number(compaction.shadowedTokenCount)
  if (Number.isFinite(tok) && tok > 0) {
    const tokStr = tok >= 1000
      ? `${(tok / 1000).toFixed(tok >= 10000 ? 0 : 1).replace(/\.0$/, '')}K`
      : `${Math.round(tok)}`
    parts.push(bi(`约 ${tokStr}`, `~${tokStr} tok`))
  }
  return parts.join(' · ')
}

function cuiCmpFetchSessionEnabled(sid) {
  const cached = _cuiCmpSessionCache.get(sid)
  const now = Date.now()
  if (cached && cached.promise) return cached.promise
  if (cached && typeof cached.enabled === 'boolean' && (now - cached.at) < CUI_CMP_CACHE_TTL_MS) {
    return Promise.resolve(cached.enabled)
  }
  if (typeof fetch !== 'function') return Promise.resolve(false)
  const entry = { enabled: cached ? cached.enabled : null, at: cached ? cached.at : 0, promise: null }
  entry.promise = (async () => {
    try {
      const resp = await fetch(`${API}/chief/view?advisorOnly=1&session=${encodeURIComponent(sid)}`, {
        cache: 'no-store',
        credentials: 'same-origin',
        headers: { accept: 'application/json' },
      })
      if (!resp || !resp.ok) return false
      const res = await resp.json()
      const on = Boolean(res && res.ok && res.enabled === true)
      entry.enabled = on
      entry.at = Date.now()
      return on
    } catch {
      return false
    } finally {
      entry.promise = null
    }
  })()
  _cuiCmpSessionCache.set(sid, entry)
  return entry.promise
}

function useCuiCmpChiefActive(props, storeView) {
  const sid = cuiCmpResolveEffectiveSessionId(props, storeView)
  const isSub = Boolean((props && props.session && props.session.subagent) || (sid && isSubagentSessionId(sid)))
  const storeExactMatch = Boolean(
    !isSub
    && sid
    && storeView
    && storeView.sessionId === sid
    && storeView.chiefMeta
    && typeof storeView.chiefMeta.sessionEnabled === 'boolean',
  )
  const storeEnabled = storeExactMatch ? Boolean(storeView.chiefMeta.sessionEnabled) : null

  const [fetchedEnabled, setFetchedEnabled] = React.useState(() => {
    if (isSub || !sid) return false
    if (storeEnabled !== null) return storeEnabled
    const cached = _cuiCmpSessionCache.get(sid)
    return cached && typeof cached.enabled === 'boolean' ? cached.enabled : false
  })

  React.useEffect(() => {
    if (isSub || !sid) {
      setFetchedEnabled(false)
      return undefined
    }
    if (storeEnabled !== null) {
      setFetchedEnabled(storeEnabled)
      return undefined
    }
    let alive = true
    void cuiCmpFetchSessionEnabled(sid).then((on) => {
      if (alive) setFetchedEnabled(Boolean(on))
    })
    return () => { alive = false }
  }, [sid, isSub, storeEnabled])

  if (isSub || !sid) return false
  if (storeEnabled !== null) return storeEnabled
  return Boolean(fetchedEnabled)
}

function cuiCmpCopySummaryText(text) {
  const val = String(text || '')
  if (!val) return false
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      void navigator.clipboard.writeText(val)
      return true
    }
  } catch {}
  try {
    if (typeof document !== 'undefined' && document.body && typeof document.createElement === 'function') {
      const ta = document.createElement('textarea')
      ta.value = val
      ta.style.position = 'fixed'
      ta.style.left = '-9999px'
      document.body.appendChild(ta)
      ta.select()
      const ok = typeof document.execCommand === 'function' ? document.execCommand('copy') : false
      document.body.removeChild(ta)
      return Boolean(ok)
    }
  } catch {}
  return false
}

function CuiCmpBoxIcon() {
  return h(
    'svg',
    {
      className: 'cui-cmp-icon',
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: '1.8',
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': 'true',
    },
    h('path', { d: 'M3 7.5A1.5 1.5 0 0 1 4.5 6h15A1.5 1.5 0 0 1 21 7.5V9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7.5Z' }),
    h('path', { d: 'M5 10v8.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V10' }),
    h('path', { d: 'M10 14h4' }),
  )
}

function CuiCmpChevronIcon({ open }) {
  return h(
    'svg',
    {
      className: 'cui-cmp-chevron',
      'data-open': open ? '1' : '0',
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: '1.9',
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': 'true',
    },
    h('path', { d: 'm6 9 6 6 6-6' }),
  )
}

const CUI_CMP_SUMMARY_CACHE_MAX = 64
const CUI_CMP_REMOTE_TIMEOUT_MS = 12_000
const _cuiCmpSummaryCache = new Map()
const _cuiCmpLoaderIds = new WeakMap()
let _cuiCmpNextLoaderId = 1

function cuiCmpLoaderIdentity(fn) {
  if (typeof fn !== 'function') return 'none'
  let id = _cuiCmpLoaderIds.get(fn)
  if (!id) {
    id = _cuiCmpNextLoaderId++
    _cuiCmpLoaderIds.set(fn, id)
  }
  return `loader#${id}`
}

function cuiCmpExtractBlocksText(raw) {
  if (typeof raw === 'string') return raw.trim()
  if (!Array.isArray(raw)) return ''
  return raw
    .map(b => (
      b && typeof b === 'object'
        ? (b.type === 'text' ? String(b.text || '') : (typeof b.text === 'string' ? b.text : ''))
        : (typeof b === 'string' ? b : '')
    ))
    .join('')
    .trim()
}

export function cuiCmpResolveSummaryEventSeq(compaction) {
  if (!compaction || typeof compaction !== 'object') return null
  const seq = compaction.summaryEventSeq
  return Number.isSafeInteger(seq) && seq >= 0 ? seq : null
}

export function cuiCmpExtractInlineSummary(compaction) {
  const raw = compaction && typeof compaction === 'object' ? compaction.summary : compaction
  return cuiCmpExtractBlocksText(raw)
}

export function cuiCmpExtractSummaryFromEvent(event) {
  if (!event || typeof event !== 'object' || event.type !== 'compaction/summary') return ''
  const data = event.data && typeof event.data === 'object' ? event.data : null
  if (!data) return ''
  return cuiCmpExtractBlocksText(data.summary)
}

export function cuiCmpExtractSummaryText(compaction, command = null) {
  const text = cuiCmpExtractInlineSummary(compaction)
  if (text) return text
  const outcome = command && typeof command === 'object' && command.outcome && typeof command.outcome === 'object'
    ? command.outcome
    : null
  if (!outcome) return ''
  return String(outcome.text || outcome.message || '').trim()
}

function cuiCmpGetService(ctx, name) {
  if (!ctx || typeof ctx !== 'object') return null
  if (typeof ctx.get === 'function') {
    try {
      return ctx.get(name) || null
    } catch {
      return null
    }
  }
  try {
    return ctx[name] || null
  } catch {
    return null
  }
}

function cuiCmpResolveSessionAddress(ctx, sessionId) {
  const sid = String(sessionId || '').trim()
  const sessions = cuiCmpGetService(ctx, 'sessions')
  const subResolver = sessions && typeof sessions.subagentAddress === 'function'
    ? sessions.subagentAddress
    : null
  const child = sid && subResolver ? subResolver.call(sessions, sid) : undefined
  if (child && typeof child === 'object') {
    return { kind: 'subagent', ...child }
  }
  return { kind: 'session', sessionId: sid }
}

function cuiCmpAddressIdentity(address) {
  if (address && address.kind === 'subagent') {
    return [address.parentSessionId, address.childSessionId, address.mode]
  }
  return [address ? address.sessionId : '']
}

export async function cuiCmpLoadRemoteSummary(ctx, sessionId, summarySeq, signal, opts = {}) {
  const sid = String(sessionId || '').trim()
  if (!sid || !Number.isSafeInteger(summarySeq) || summarySeq < 0) {
    return { ok: false, error: bi('未找到该压缩节点的摘要正文', 'Summary content not found for this compaction node') }
  }
  const address = cuiCmpResolveSessionAddress(ctx, sid)
  const cacheKey = `${JSON.stringify(cuiCmpAddressIdentity(address))}:${summarySeq}`
  if (_cuiCmpSummaryCache.has(cacheKey)) {
    const cached = _cuiCmpSummaryCache.get(cacheKey)
    if (cached) return { ok: true, text: cached }
  }
  const remoteSvc = cuiCmpGetService(ctx, 'remote')
  const remoteSession = cuiCmpGetService(ctx, 'remote.session') || (remoteSvc && remoteSvc.session) || null
  const fetchEvents = remoteSession && typeof remoteSession.events === 'function'
    ? remoteSession.events
    : null
  if (!fetchEvents) {
    return { ok: false, error: bi('当前宿主未暴露历史摘要读取接口', 'Host session event reader unavailable') }
  }
  const effectiveTimeoutMs = Number(opts && opts.timeoutMs) > 0
    ? Math.max(10, Math.round(Number(opts.timeoutMs)))
    : CUI_CMP_REMOTE_TIMEOUT_MS
  const timeoutController = new AbortController()
  let timedOut = false
  let result
  try {
    const fetchPromise = Promise.resolve().then(() =>
      fetchEvents.call(
        remoteSession,
        { address, throughSeq: summarySeq, maxMessages: 1 },
        timeoutController.signal,
      ),
    )
    fetchPromise.catch(() => {})
    const raced = await new Promise((resolve, reject) => {
      let settled = false
      let timeoutTimer = null
      const cleanup = () => {
        if (timeoutTimer !== null) {
          clearTimeout(timeoutTimer)
          timeoutTimer = null
        }
        if (signal && typeof signal.removeEventListener === 'function') {
          signal.removeEventListener('abort', onExternalAbort)
        }
      }
      const finish = (fn, val) => {
        if (settled) return
        settled = true
        cleanup()
        fn(val)
      }
      const onExternalAbort = () => {
        timeoutController.abort()
        finish(resolve, { __race: 'aborted' })
      }
      timeoutTimer = setTimeout(() => {
        timedOut = true
        timeoutController.abort()
        finish(resolve, { __race: 'timeout' })
      }, effectiveTimeoutMs)
      if (signal) {
        if (signal.aborted) {
          onExternalAbort()
          return
        }
        if (typeof signal.addEventListener === 'function') {
          signal.addEventListener('abort', onExternalAbort, { once: true })
        }
      }
      fetchPromise.then(
        value => finish(resolve, { __race: 'ok', value }),
        err => finish(reject, err),
      )
    })
    if (raced.__race === 'aborted' || (signal && signal.aborted)) {
      return { ok: false, aborted: true, error: '' }
    }
    if (raced.__race === 'timeout' || timedOut) {
      return { ok: false, timedOut: true, error: bi('读取压缩摘要超时，请重试', 'Timed out loading compaction summary; please retry') }
    }
    result = raced.value
  } catch (err) {
    if (signal && signal.aborted) return { ok: false, aborted: true, error: '' }
    if (timedOut) {
      return { ok: false, timedOut: true, error: bi('读取压缩摘要超时，请重试', 'Timed out loading compaction summary; please retry') }
    }
    return {
      ok: false,
      error: (err && err.message) ? String(err.message) : bi('读取压缩摘要失败', 'Failed to load compaction summary'),
    }
  }
  if (signal && signal.aborted) return { ok: false, aborted: true, error: '' }
  if (timedOut) {
    return { ok: false, timedOut: true, error: bi('读取压缩摘要超时，请重试', 'Timed out loading compaction summary; please retry') }
  }
  if (!result || !result.ok || !result.value || !Array.isArray(result.value.records)) {
    return { ok: false, error: bi('读取压缩摘要失败', 'Failed to load compaction summary') }
  }
  const records = result.value.records
  // 严格匹配事件 seq 与类型，绝不接受错序号事件或污染缓存
  const exact = records.find(
    entry => entry && entry.event && entry.event.seq === summarySeq && entry.event.type === 'compaction/summary',
  )
  const targetEvent = exact ? exact.event : null
  const text = cuiCmpExtractSummaryFromEvent(targetEvent)
  if (!text) {
    return { ok: false, error: bi('未找到匹配该序号的压缩摘要正文', 'Summary content not found for this compaction sequence') }
  }
  if (_cuiCmpSummaryCache.size >= CUI_CMP_SUMMARY_CACHE_MAX) {
    const oldestKey = _cuiCmpSummaryCache.keys().next().value
    if (oldestKey !== undefined) _cuiCmpSummaryCache.delete(oldestKey)
  }
  _cuiCmpSummaryCache.set(cacheKey, text)
  return { ok: true, text }
}

function cuiCmpOpenSummarySidebar(ctx, sessionId, summarySeq, markdown) {
  const sidebarRight = cuiCmpGetService(ctx, 'sidebarRight')
  const opener = sidebarRight && typeof sidebarRight.openContent === 'function'
    ? sidebarRight.openContent
    : null
  const text = String(markdown || '').trim()
  if (!opener || !text) return false
  const address = cuiCmpResolveSessionAddress(ctx, sessionId)
  const identity = cuiCmpAddressIdentity(address)
  const keyTag = Number.isSafeInteger(summarySeq) ? summarySeq : 'inline'
  opener.call(
    sidebarRight,
    'compaction-summary',
    { summaryMarkdown: text },
    { key: JSON.stringify([...identity, keyTag]) },
  )
  return true
}

function useCuiCmpResolvedSummary({ expanded, compaction, command = null, sessionKey = '', loadSummary = null }) {
  const inlineSummary = cuiCmpExtractInlineSummary(compaction)
  const summarySeq = cuiCmpResolveSummaryEventSeq(compaction)
  const fallbackOutcome = cuiCmpExtractSummaryText(null, command)
  const scopeKey = String(sessionKey || '').trim() || cuiCmpLoaderIdentity(loadSummary)
  const requestKey = summarySeq !== null ? `${scopeKey}::${summarySeq}` : ''
  const [state, setState] = React.useState(() => ({
    key: '',
    text: '',
    loading: false,
    error: '',
    tick: 0,
  }))
  const abortRef = React.useRef(null)

  React.useEffect(() => {
    if (!expanded || inlineSummary || !requestKey || typeof loadSummary !== 'function') {
      if (abortRef.current) {
        abortRef.current.abort()
        abortRef.current = null
      }
      return undefined
    }
    if (state.key === requestKey && state.text) {
      return undefined
    }
    const controller = new AbortController()
    abortRef.current = controller
    setState(prev => ({
      key: requestKey,
      text: prev.key === requestKey ? prev.text : '',
      loading: true,
      error: '',
      tick: prev.tick,
    }))
    Promise.resolve(loadSummary(summarySeq, controller.signal))
      .then((res) => {
        if (controller.signal.aborted) return
        if (res && res.ok && res.text) {
          setState(prev => ({ key: requestKey, text: res.text, loading: false, error: '', tick: prev.tick }))
        } else if (!res || !res.aborted) {
          setState(prev => ({
            key: requestKey,
            text: '',
            loading: false,
            error: (res && res.error) ? res.error : bi('未找到匹配该序号的压缩摘要正文', 'Summary content not found for this compaction sequence'),
            tick: prev.tick,
          }))
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        setState(prev => ({
          key: requestKey,
          text: '',
          loading: false,
          error: (err && err.message) ? String(err.message) : bi('读取压缩摘要失败', 'Failed to load compaction summary'),
          tick: prev.tick,
        }))
      })
    return () => {
      controller.abort()
      if (abortRef.current === controller) abortRef.current = null
    }
  }, [expanded, inlineSummary, requestKey, summarySeq, loadSummary, state.tick])

  if (inlineSummary) {
    return { text: inlineSummary, loading: false, error: '', hasSummaryBody: true, retry: null }
  }
  if (requestKey && typeof loadSummary === 'function') {
    const matched = state.key === requestKey
    const loadedText = matched ? state.text : ''
    const isLoading = matched ? state.loading : Boolean(expanded)
    const errText = matched ? state.error : ''
    const retry = () => setState(prev => ({ key: requestKey, text: '', error: '', loading: Boolean(expanded), tick: prev.tick + 1 }))
    if (loadedText) {
      return { text: loadedText, loading: false, error: '', hasSummaryBody: true, retry }
    }
    if (isLoading) {
      return { text: '', loading: true, error: '', hasSummaryBody: false, retry }
    }
    return { text: fallbackOutcome, loading: false, error: errText, hasSummaryBody: false, retry }
  }
  return {
    text: fallbackOutcome,
    loading: false,
    error: '',
    hasSummaryBody: Boolean(fallbackOutcome),
    retry: null,
  }
}

function CuiCmpNativeCompactionFallback({ compaction, command = null, sessionKey = '', loadSummary = null }) {
  const [expanded, setExpanded] = React.useState(false)
  const resolved = useCuiCmpResolvedSummary({ expanded, compaction, command, sessionKey, loadSummary })
  const stats = cuiCmpFormatStats(compaction)
  let bodyContent = null
  if (resolved.loading) {
    bodyContent = bi('正在读取压缩摘要…', 'Loading compaction summary…')
  } else if (resolved.error) {
    bodyContent = resolved.text ? `${resolved.error}\n\n${resolved.text}` : resolved.error
  } else {
    bodyContent = resolved.text || bi('（暂无摘要正文）', '(No summary body available)')
  }
  return h(
    'div',
    {
      className: 'cui-cmp-native',
      'data-cui-compaction-native': '1',
      'data-expanded': expanded ? '1' : '0',
    },
    h(
      'button',
      {
        type: 'button',
        className: 'cui-cmp-native-head',
        'aria-expanded': expanded ? 'true' : 'false',
        onClick: () => setExpanded(v => !v),
      },
      h('span', null, bi('上下文已压缩', 'Context compacted') + (stats ? ` · ${stats}` : '')),
      h('span', { style: { opacity: 0.72, fontSize: 11 } }, expanded ? bi('收起', 'Hide') : bi('查看摘要', 'View summary')),
    ),
    expanded
      ? h('div', { className: 'cui-cmp-native-body' }, bodyContent)
      : null,
  )
}

export function CuiCmpExpandedSummaryCard({
  summaryText = '',
  copied = false,
  onCopy = null,
  loading = false,
  error = '',
  onRetry = null,
  onOpenSidebar = null,
}) {
  const cleanSummary = String(summaryText || '').trim()
  const showActions = !loading && Boolean(cleanSummary) && (typeof onCopy === 'function' || typeof onOpenSidebar === 'function')
  return h(
    'div',
    { className: 'cui-cmp-card', 'data-cui-compaction-card': '1' },
    h(
      'div',
      { className: 'cui-cmp-notice-row' },
      h(
        'div',
        { className: 'cui-cmp-notice' },
        bi(
          '分隔线以上的消息不再发送给模型，由这份摘要代替；你仍可向上翻看完整历史。',
          'Messages above this divider are no longer sent to the model and are replaced by this summary. You can still scroll up to read full history.',
        ),
      ),
      showActions
        ? h(
            'div',
            { className: 'cui-cmp-actions' },
            typeof onOpenSidebar === 'function'
              ? h('button', {
                  type: 'button',
                  className: 'cui-cmp-copy',
                  'data-cui-compaction-sidebar': '1',
                  onClick: onOpenSidebar,
                }, bi('侧栏查看', 'Open sidebar'))
              : null,
            typeof onCopy === 'function'
              ? h('button', {
                  type: 'button',
                  className: 'cui-cmp-copy',
                  'data-cui-compaction-copy': '1',
                  'data-copied': copied ? '1' : '0',
                  onClick: onCopy,
                }, copied ? bi('已复制', 'Copied') : bi('复制', 'Copy'))
              : null,
          )
        : null,
    ),
    h(
      'div',
      { className: 'cui-cmp-body' },
      loading
        ? h('div', { className: 'cui-cmp-status', 'data-cui-compaction-loading': '1' }, bi('正在读取压缩摘要…', 'Loading compaction summary…'))
        : h(
            React.Fragment,
            null,
            error
              ? h(
                  'div',
                  { className: 'cui-cmp-error', 'data-cui-compaction-error': '1' },
                  h('span', null, error),
                  typeof onRetry === 'function'
                    ? h('button', { type: 'button', className: 'cui-cmp-copy', onClick: onRetry }, bi('重试', 'Retry'))
                    : null,
                )
              : null,
            cleanSummary
              ? h(CuiMarkdownBody, { text: cleanSummary, allowRawToggle: false })
              : (!error
                  ? h('div', { className: 'cui-cmp-empty' }, bi('已生成压缩截断标记（当前节点未附带摘要文本）', 'Compaction checkpoint active (no summary body on this node)'))
                  : null),
          ),
    ),
  )
}

function ChiefActiveCompactionDivider({ compaction, command = null, sessionKey = '', loadSummary = null, openSidebar = null }) {
  const [expanded, setExpanded] = React.useState(false)
  const [copied, setCopied] = React.useState(false)
  const timerRef = React.useRef(null)
  const resolved = useCuiCmpResolvedSummary({ expanded, compaction, command, sessionKey, loadSummary })
  const summarySeq = cuiCmpResolveSummaryEventSeq(compaction)

  React.useEffect(() => {
    ensureCuiCompactionDividerStyle()
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  React.useEffect(() => {
    setCopied(false)
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [sessionKey, summarySeq])

  const summaryText = resolved.text
  const stats = cuiCmpFormatStats(compaction)

  const onCopy = e => {
    if (e && e.stopPropagation) e.stopPropagation()
    if (!summaryText) return
    cuiCmpCopySummaryText(summaryText)
    setCopied(true)
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setCopied(false), 1500)
  }

  const handleOpenSidebar = typeof openSidebar === 'function' && resolved.hasSummaryBody && summaryText
    ? (e) => {
        if (e && e.stopPropagation) e.stopPropagation()
        openSidebar(summarySeq, summaryText)
      }
    : null

  return h(
    'div',
    {
      className: 'cui-cmp-wrap',
      'data-cui-compaction-divider': '1',
      'data-expanded': expanded ? '1' : '0',
    },
    h(
      'div',
      { className: 'cui-cmp-bar' },
      h('span', { className: 'cui-cmp-line', 'aria-hidden': 'true' }),
      h(
        'button',
        {
          type: 'button',
          className: 'cui-cmp-trigger',
          'data-cui-compaction-toggle': '1',
          'aria-expanded': expanded ? 'true' : 'false',
          title: expanded
            ? bi('点击收起压缩摘要', 'Collapse compaction summary')
            : bi('点击展开查看压缩摘要（上方历史不会再发给模型）', 'Expand compaction summary (history above stays visible to you but is not sent to the model)'),
          onClick: () => setExpanded(v => !v),
        },
        h(CuiCmpBoxIcon, null),
        h('span', null, bi('以上内容已压缩为摘要', 'Above compacted into summary')),
        stats ? h('span', { className: 'cui-cmp-meta' }, `· ${stats}`) : null,
        h(CuiCmpChevronIcon, { open: expanded }),
      ),
      h('span', { className: 'cui-cmp-line', 'aria-hidden': 'true' }),
    ),
    expanded
      ? h(CuiCmpExpandedSummaryCard, {
          summaryText,
          copied,
          onCopy,
          loading: resolved.loading,
          error: resolved.error,
          onRetry: resolved.retry,
          onOpenSidebar: handleOpenSidebar,
        })
      : null,
  )
}

export function ChiefCompactionDividerBody({ compaction, chiefActive, command = null, sessionKey = '', loadSummary = null, openSidebar = null }) {
  if (!chiefActive) {
    return h(CuiCmpNativeCompactionFallback, { compaction, command, sessionKey, loadSummary })
  }
  return h(ChiefActiveCompactionDivider, { compaction, command, sessionKey, loadSummary, openSidebar })
}

function renderCompactionProgressDivider({ status, error, chiefActive }) {
  const isRunning = status === 'running'
  if (isRunning) {
    if (!chiefActive) {
      return h(
        'div',
        { className: 'cui-cmp-native', 'data-cui-compaction-native': '1' },
        bi('正在压缩上下文…', 'Compacting context…'),
      )
    }
    return h(
      'div',
      { className: 'cui-cmp-wrap', 'data-cui-compaction-running': '1' },
      h(
        'div',
        { className: 'cui-cmp-bar' },
        h('span', { className: 'cui-cmp-line', 'aria-hidden': 'true' }),
        h(
          'span',
          { className: 'cui-cmp-running-pill' },
          h('span', { className: 'cui-cmp-pulse', 'aria-hidden': 'true' }),
          bi('正在压缩以上内容为摘要…', 'Compacting conversation above into summary…'),
        ),
        h('span', { className: 'cui-cmp-line', 'aria-hidden': 'true' }),
      ),
    )
  }
  const errMsg = String(error || '').trim() || (
    status === 'interrupted'
      ? bi('压缩已中断', 'Compaction interrupted')
      : bi('压缩未完成', 'Compaction did not complete')
  )
  if (!chiefActive) {
    return h(
      'div',
      { className: 'cui-cmp-native', 'data-cui-compaction-native': '1' },
      errMsg,
    )
  }
  return h(
    'div',
    { className: 'cui-cmp-wrap', 'data-cui-compaction-outcome': 'error' },
    h(
      'div',
      { className: 'cui-cmp-bar' },
      h('span', { className: 'cui-cmp-line', 'aria-hidden': 'true' }),
      h(
        'span',
        { className: 'cui-cmp-running-pill' },
        h(CuiCmpBoxIcon, null),
        errMsg,
      ),
      h('span', { className: 'cui-cmp-line', 'aria-hidden': 'true' }),
    ),
  )
}

export function ChiefCompactionNodeView(props = {}) {
  const storeView = useStoreSelector(s => ({
    sessionId: s.sessionId,
    chiefMeta: s.chiefMeta,
  }))
  const sessionKey = cuiCmpResolveEffectiveSessionId(props, storeView)
  const chiefActive = useCuiCmpChiefActive(props, storeView)
  const compaction = (props && props.node && props.node.data && typeof props.node.data === 'object')
    ? props.node.data
    : null
  const loadSummary = typeof props.cuiLoadSummary === 'function' ? props.cuiLoadSummary : null
  const openSidebar = typeof props.cuiOpenSidebar === 'function' ? props.cuiOpenSidebar : null

  React.useEffect(() => {
    ensureCuiCompactionDividerStyle()
  }, [])

  if (compaction && compaction.kind === 'compaction-progress') {
    return renderCompactionProgressDivider({
      status: compaction.status,
      error: compaction.error,
      chiefActive,
    })
  }

  return h(ChiefCompactionDividerBody, { compaction, chiefActive, sessionKey, loadSummary, openSidebar })
}

export function ChiefManualCompactionNodeView(props = {}) {
  const storeView = useStoreSelector(s => ({
    sessionId: s.sessionId,
    chiefMeta: s.chiefMeta,
  }))
  const sessionKey = cuiCmpResolveEffectiveSessionId(props, storeView)
  const chiefActive = useCuiCmpChiefActive(props, storeView)
  const data = (props && props.node && props.node.data && typeof props.node.data === 'object')
    ? props.node.data
    : null
  const compaction = data && data.compaction && typeof data.compaction === 'object' ? data.compaction : null
  const command = data && data.command && typeof data.command === 'object' ? data.command : null
  const loadSummary = typeof props.cuiLoadSummary === 'function' ? props.cuiLoadSummary : null
  const openSidebar = typeof props.cuiOpenSidebar === 'function' ? props.cuiOpenSidebar : null

  React.useEffect(() => {
    ensureCuiCompactionDividerStyle()
  }, [])

  if (compaction) {
    return h(ChiefCompactionDividerBody, { compaction, chiefActive, command, sessionKey, loadSummary, openSidebar })
  }

  const outcome = command && command.outcome && typeof command.outcome === 'object' ? command.outcome : null
  if (!outcome) {
    if (!chiefActive) {
      return h(
        'div',
        { className: 'cui-cmp-native', 'data-cui-compaction-native': '1' },
        bi('正在压缩上下文…', 'Compacting context…'),
      )
    }
    return h(
      'div',
      { className: 'cui-cmp-wrap', 'data-cui-compaction-running': '1' },
      h(
        'div',
        { className: 'cui-cmp-bar' },
        h('span', { className: 'cui-cmp-line', 'aria-hidden': 'true' }),
        h(
          'span',
          { className: 'cui-cmp-running-pill' },
          h('span', { className: 'cui-cmp-pulse', 'aria-hidden': 'true' }),
          bi('正在压缩以上内容为摘要…', 'Compacting conversation above into summary…'),
        ),
        h('span', { className: 'cui-cmp-line', 'aria-hidden': 'true' }),
      ),
    )
  }

  const isOutcomeError = outcome.kind === 'error' || outcome.ok === false
  const outcomeMsg = String(outcome.text || outcome.message || '').trim() || (
    isOutcomeError ? bi('压缩未完成', 'Compaction did not complete') : bi('已完成 /compact', 'Completed /compact')
  )
  if (!chiefActive) {
    return h(
      'div',
      { className: 'cui-cmp-native', 'data-cui-compaction-native': '1' },
      outcomeMsg,
    )
  }
  return h(
    'div',
    { className: 'cui-cmp-wrap', 'data-cui-compaction-outcome': isOutcomeError ? 'error' : 'ok' },
    h(
      'div',
      { className: 'cui-cmp-bar' },
      h('span', { className: 'cui-cmp-line', 'aria-hidden': 'true' }),
      h(
        'span',
        { className: 'cui-cmp-running-pill' },
        h(CuiCmpBoxIcon, null),
        outcomeMsg,
      ),
      h('span', { className: 'cui-cmp-line', 'aria-hidden': 'true' }),
    ),
  )
}

function createCompactionSlotInjector(ctx) {
  return sessionId => {
    const sidebarRight = cuiCmpGetService(ctx, 'sidebarRight')
    return {
      cuiSessionId: sessionId,
      cuiLoadSummary: (summarySeq, signal) => cuiCmpLoadRemoteSummary(ctx, sessionId, summarySeq, signal),
      cuiOpenSidebar: sidebarRight && typeof sidebarRight.openContent === 'function'
        ? (summarySeq, markdown) => cuiCmpOpenSummarySidebar(ctx, sessionId, summarySeq, markdown)
        : null,
    }
  }
}

export function registerChiefCompactionDividers(ctx) {
  if (!ctx || !ctx.effect || !ctx.slots) return
  const inject = createCompactionSlotInjector(ctx)
  ctx.effect(
    () =>
      ctx.slots.inject('conversation.chat.node', () =>
        ctx.slots.register(
          { name: 'conversation.chat.node', key: 'compaction', priority: -10, inject },
          ChiefCompactionNodeView,
        ),
      ),
    'dsh-chief: compaction divider node',
  )
  ctx.effect(
    () =>
      ctx.slots.inject('conversation.chat.node', () =>
        ctx.slots.register(
          { name: 'conversation.chat.node', key: 'manual-compaction', priority: -10, inject },
          ChiefManualCompactionNodeView,
        ),
      ),
    'dsh-chief: manual compaction divider node',
  )
}
