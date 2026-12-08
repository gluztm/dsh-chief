/**
 * src/client/v3/markdown.js — 零依赖纯 React 原生 Markdown 渲染器
 *
 * 职责：
 *   1. 为「资料 / Wiki 手册 / 冷库 / 记忆 / 日记」正文提供高可读 Markdown 排版；
 *   2. 严格纯 React `h()` 节点构建（禁止原始 innerHTML 注入，外链仅放行 http/https/mailto）；
 *   3. 自动去重与卡片标题一致的首行 `# H1`，支持围栏代码块一键复制、表格与排版/原文切换。
 */

import { React, h } from '../react-runtime.js'
import { bi } from '../i18n.js'

const CUI_MD_SAFE_PROTO_RE = /^(?:https?:\/\/|mailto:)/i
const CUI_MD_FENCE_OPEN_RE = /^ {0,3}(`{3,}|~{3,})(.*)$/
const CUI_MD_HEADING_RE = /^ {0,3}(#{1,6})[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*$/
const CUI_MD_HR_RE = /^ {0,3}(?:-[ \t]*-[ \t]*-[- \t]*|_[ \t]*_[ \t]*_[_ \t]*|\*[ \t]*\*[ \t]*\*[* \t]*)$/
const CUI_MD_QUOTE_RE = /^ {0,3}> ?(.*)$/
const CUI_MD_UL_RE = /^( *)([-*+•])[ \t]+(.*)$/
const CUI_MD_OL_RE = /^( *)(\d{1,3})[.)][ \t]+(.*)$/
const CUI_MD_TASK_PREFIX_RE = /^\[([ xX✓✔√])\]\s+(.*)$/
const CUI_MD_TABLE_SEP_RE = /^ {0,3}\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?\s*$|^ {0,3}\|\s*:?-{2,}:?\s*\|\s*$/
const CUI_MD_MARKUP_DETECT_RE = /(?:^|\n) {0,3}(?:#{1,6}[ \t]+\S|```|~~~|[-*+•][ \t]+\S|\d{1,3}[.)][ \t]+\S|>[ \t]+\S|\|.+\|)|`[^`\n]+`|\*\*[^*\n]+\*\*/

function cuiMdNormalizeHeadingKey(raw) {
  return String(raw || '')
    .replace(/`+/g, '')
    .replace(/\*\*|~~/g, '')
    .replace(/[\s]+/g, ' ')
    .trim()
    .toLowerCase()
}

export function cuiMdSanitizeUrl(rawUrl) {
  const cleaned = String(rawUrl || '').trim().replace(/[\u0000-\u001f\u007f]/g, '')
  if (!cleaned) return ''
  if (!CUI_MD_SAFE_PROTO_RE.test(cleaned)) return ''
  return cleaned
}

export function cuiMdHasMarkup(rawText) {
  const src = String(rawText || '').replace(/\r\n?/g, '\n')
  if (!src.trim()) return false
  return CUI_MD_MARKUP_DETECT_RE.test(src)
}

export function cuiStripMarkdownPreview(raw) {
  const lines = String(raw || '').replace(/\r\n?/g, '\n').split('\n')
  const cleaned = []
  let inFence = false
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue
    if (/^(?:```|~~~)/.test(trimmed)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    if (CUI_MD_HR_RE.test(trimmed)) continue
    let s = trimmed
      .replace(/^#{1,6}[ \t]+/, '')
      .replace(/^>[ \t]?/, '')
      .replace(/^(?:[-*+•]|\d{1,3}[.)])[ \t]+(?:\[[ xX✓✔√]\]\s+)?/, '')
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
      .replace(/``([^`\n]+?)`/g, '$1')
      .replace(/`([^`\n]+?)`/g, '$1')
      .replace(/\*\*([^*\n]+?)\*\*/g, '$1')
      .replace(/~~([^~\n]+?)~~/g, '$1')
      .trim()
    if (!s || /^\|(?:\s*:?-{2,}:?\s*\|)+\s*$/.test(s)) continue
    if (s.startsWith('|') && s.endsWith('|')) {
      s = s.slice(1, -1).split('|').map(c => c.trim()).filter(Boolean).join(' · ')
    }
    if (s) cleaned.push(s)
    if (cleaned.join(' ').length > 220) break
  }
  return cleaned.join(' ').replace(/\s+/g, ' ').trim()
}

function cuiMdFindCodeClose(src, startIdx, tickLen) {
  const n = src.length
  let j = startIdx + tickLen
  if (tickLen === 1) {
    while (j < n) {
      if (src[j] === '\n') return null
      if (src[j] === '`') {
        return { contentEnd: j, nextIdx: j + 1 }
      }
      j += 1
    }
    return null
  }
  const hasOpeningSpace = startIdx + tickLen < n && /[ \t]/.test(src[startIdx + tickLen])
  let firstSingleFallback = -1
  while (j < n) {
    if (src[j] === '\n') break
    if (src[j] === '`') {
      let runLen = 1
      while (j + runLen < n && src[j + runLen] === '`') runLen += 1
      if (runLen === tickLen) {
        return { contentEnd: j, nextIdx: j + runLen }
      }
      if (
        tickLen === 2
        && runLen === 1
        && !hasOpeningSpace
        && firstSingleFallback < 0
        && j > startIdx + tickLen
      ) {
        const tokenSlice = src.slice(startIdx + tickLen, j)
        if (!/\s/.test(tokenSlice)) {
          firstSingleFallback = j
        }
      }
      j += runLen
      continue
    }
    j += 1
  }
  if (firstSingleFallback > startIdx + tickLen) {
    return { contentEnd: firstSingleFallback, nextIdx: firstSingleFallback + 1 }
  }
  return null
}

function cuiMdFindLinkEnd(src, bracketIdx) {
  const n = src.length
  let i = bracketIdx + 1
  let depth = 1
  while (i < n && depth > 0) {
    const ch = src[i]
    if (ch === '\n') return null
    if (ch === '`') {
      const nextTick = src.indexOf('`', i + 1)
      if (nextTick > i && nextTick < src.indexOf('\n', i + 1)) {
        i = nextTick + 1
        continue
      }
    }
    if (ch === '[') depth += 1
    else if (ch === ']') depth -= 1
    i += 1
  }
  if (depth !== 0 || src[i] !== '(') return null
  const labelEnd = i - 1
  let pIdx = i + 1
  let pDepth = 1
  while (pIdx < n && pDepth > 0) {
    const ch = src[pIdx]
    if (ch === '\n') return null
    if (ch === '(') pDepth += 1
    else if (ch === ')') pDepth -= 1
    pIdx += 1
  }
  if (pDepth !== 0) return null
  return {
    label: src.slice(bracketIdx + 1, labelEnd),
    url: src.slice(i + 1, pIdx - 1),
    nextIdx: pIdx,
  }
}

export function cuiMdRenderInline(text, keyPrefix = 'inl', depth = 0) {
  const src = String(text || '')
  if (!src) return null
  if (depth > 4) return src

  const out = []
  let buf = ''
  let i = 0
  let tokenSeq = 0
  const flushBuf = () => {
    if (buf) {
      out.push(buf)
      buf = ''
    }
  }

  while (i < src.length) {
    const ch = src[i]

    if (ch === '\\' && i + 1 < src.length && /[\\`*_{}[\]()#+\-.!~|>]/.test(src[i + 1])) {
      buf += src[i + 1]
      i += 2
      continue
    }

    if (ch === '`') {
      let tickLen = 1
      while (i + tickLen < src.length && src[i + tickLen] === '`') tickLen += 1
      const match = cuiMdFindCodeClose(src, i, tickLen)
      if (match) {
        flushBuf()
        const rawCode = src.slice(i + tickLen, match.contentEnd)
        const trimmedCode = (tickLen >= 2 && rawCode.length >= 2 && rawCode.startsWith(' ') && rawCode.endsWith(' ') && rawCode.trim())
          ? rawCode.slice(1, -1)
          : rawCode
        out.push(h('code', { key: `${keyPrefix}-c-${tokenSeq += 1}`, className: 'cui-md-code' }, trimmedCode))
        i = match.nextIdx
        continue
      }
      buf += src.slice(i, i + tickLen)
      i += tickLen
      continue
    }

    if (ch === '[' && src[i - 1] !== '!') {
      const linkMatch = cuiMdFindLinkEnd(src, i)
      if (linkMatch && linkMatch.label.trim()) {
        const safeUrl = cuiMdSanitizeUrl(linkMatch.url)
        flushBuf()
        const linkKids = cuiMdRenderInline(linkMatch.label, `${keyPrefix}-a-${tokenSeq += 1}`, depth + 1)
        if (safeUrl) {
          out.push(
            h('a', {
              key: `${keyPrefix}-l-${tokenSeq}`,
              className: 'cui-md-link',
              href: safeUrl,
              target: '_blank',
              rel: 'noopener noreferrer',
              onClick: e => e.stopPropagation(),
            }, linkKids),
          )
        } else {
          out.push(linkKids)
        }
        i = linkMatch.nextIdx
        continue
      }
    }

    if (ch === '*' && src[i + 1] === '*') {
      const closeIdx = src.indexOf('**', i + 2)
      const lineBreakIdx = src.indexOf('\n', i + 2)
      if (closeIdx > i + 2 && (lineBreakIdx < 0 || closeIdx < lineBreakIdx)) {
        const inner = src.slice(i + 2, closeIdx)
        if (inner.trim()) {
          flushBuf()
          out.push(
            h('strong', { key: `${keyPrefix}-b-${tokenSeq += 1}`, className: 'cui-md-strong' },
              cuiMdRenderInline(inner, `${keyPrefix}-bi-${tokenSeq}`, depth + 1)),
          )
          i = closeIdx + 2
          continue
        }
      }
    }

    if (ch === '~' && src[i + 1] === '~') {
      const closeIdx = src.indexOf('~~', i + 2)
      const lineBreakIdx = src.indexOf('\n', i + 2)
      if (closeIdx > i + 2 && (lineBreakIdx < 0 || closeIdx < lineBreakIdx)) {
        const inner = src.slice(i + 2, closeIdx)
        if (inner.trim()) {
          flushBuf()
          out.push(
            h('del', { key: `${keyPrefix}-s-${tokenSeq += 1}`, className: 'cui-md-del' },
              cuiMdRenderInline(inner, `${keyPrefix}-si-${tokenSeq}`, depth + 1)),
          )
          i = closeIdx + 2
          continue
        }
      }
    }

    if (ch === '*' && src[i + 1] !== '*' && src[i - 1] !== '*' && src[i + 1] && !/\s/.test(src[i + 1])) {
      let closeIdx = i + 1
      let foundClose = -1
      while (closeIdx < src.length) {
        if (src[closeIdx] === '\n') break
        if (src[closeIdx] === '`') {
          const nextTick = src.indexOf('`', closeIdx + 1)
          const nlIdx = src.indexOf('\n', closeIdx + 1)
          if (nextTick > closeIdx && (nlIdx < 0 || nextTick < nlIdx)) {
            closeIdx = nextTick + 1
            continue
          }
        }
        if (src[closeIdx] === '*' && src[closeIdx + 1] !== '*' && !/\s/.test(src[closeIdx - 1])) {
          foundClose = closeIdx
          break
        }
        closeIdx += 1
      }
      if (foundClose > i + 1) {
        flushBuf()
        out.push(
          h('em', { key: `${keyPrefix}-em-${tokenSeq += 1}`, className: 'cui-md-em' },
            cuiMdRenderInline(src.slice(i + 1, foundClose), `${keyPrefix}-emi-${tokenSeq}`, depth + 1)),
        )
        i = foundClose + 1
        continue
      }
    }

    buf += ch
    i += 1
  }
  flushBuf()
  return out.length === 1 ? out[0] : out
}

function cuiMdSplitTableRow(line) {
  let raw = String(line || '').trim()
  if (raw.startsWith('|')) raw = raw.slice(1)
  if (raw.endsWith('|')) raw = raw.slice(0, -1)
  const cells = []
  let cur = ''
  let inTick = false
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i]
    if (ch === '\\' && i + 1 < raw.length && raw[i + 1] === '|') {
      cur += '|'
      i += 1
      continue
    }
    if (ch === '`') inTick = !inTick
    if (ch === '|' && !inTick) {
      cells.push(cur.trim())
      cur = ''
      continue
    }
    cur += ch
  }
  cells.push(cur.trim())
  return cells
}

function cuiMdParseAligns(sepLine, colCount) {
  const rawCells = cuiMdSplitTableRow(sepLine)
  const aligns = []
  for (let idx = 0; idx < colCount; idx += 1) {
    const cell = String(rawCells[idx] || '').trim()
    const left = cell.startsWith(':')
    const right = cell.endsWith(':')
    aligns.push(left && right ? 'center' : (right ? 'right' : 'left'))
  }
  return aligns
}

function cuiMdIsBlockStart(lines, idx) {
  const line = lines[idx]
  if (!line || !line.trim()) return true
  if (CUI_MD_FENCE_OPEN_RE.test(line)) return true
  if (CUI_MD_HEADING_RE.test(line)) return true
  if (CUI_MD_HR_RE.test(line)) return true
  if (CUI_MD_QUOTE_RE.test(line)) return true
  if (CUI_MD_UL_RE.test(line) || CUI_MD_OL_RE.test(line)) return true
  if (idx + 1 < lines.length && line.includes('|') && CUI_MD_TABLE_SEP_RE.test(lines[idx + 1])) return true
  return false
}

function cuiMdParseListItem(line) {
  let m = line.match(CUI_MD_UL_RE)
  if (m) {
    const body = m[3]
    const taskMatch = body.match(CUI_MD_TASK_PREFIX_RE)
    return {
      ordered: false,
      indent: m[1].length,
      checked: taskMatch ? taskMatch[1] !== ' ' : null,
      text: taskMatch ? taskMatch[2] : body,
      extraLines: [],
    }
  }
  m = line.match(CUI_MD_OL_RE)
  if (m) {
    const body = m[3]
    const taskMatch = body.match(CUI_MD_TASK_PREFIX_RE)
    return {
      ordered: true,
      indent: m[1].length,
      checked: taskMatch ? taskMatch[1] !== ' ' : null,
      text: taskMatch ? taskMatch[2] : body,
      extraLines: [],
    }
  }
  return null
}

export function cuiMdParseBlocks(rawText, { dedupeTitle = '' } = {}) {
  const normalized = String(rawText || '').replace(/\r\n?/g, '\n')
  if (!normalized.trim()) return []
  const lines = normalized.split('\n')
  const blocks = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    if (!line || !line.trim()) {
      i += 1
      continue
    }

    const fenceMatch = line.match(CUI_MD_FENCE_OPEN_RE)
    if (fenceMatch) {
      const fenceChar = fenceMatch[1][0]
      const fenceLen = fenceMatch[1].length
      const lang = String(fenceMatch[2] || '').trim().split(/\s+/)[0] || ''
      const closeRe = new RegExp(`^ {0,3}${fenceChar}{${fenceLen},}\\s*$`)
      const codeLines = []
      i += 1
      while (i < lines.length && !closeRe.test(lines[i])) {
        codeLines.push(lines[i])
        i += 1
      }
      if (i < lines.length && closeRe.test(lines[i])) i += 1
      blocks.push({ kind: 'code', lang, code: codeLines.join('\n') })
      continue
    }

    const headingMatch = line.match(CUI_MD_HEADING_RE)
    if (headingMatch) {
      const level = Math.min(4, headingMatch[1].length)
      const hText = headingMatch[2].trim()
      i += 1
      if (
        blocks.length === 0
        && level === 1
        && dedupeTitle
        && cuiMdNormalizeHeadingKey(hText) === cuiMdNormalizeHeadingKey(dedupeTitle)
      ) {
        continue
      }
      blocks.push({ kind: 'heading', level, text: hText })
      continue
    }

    if (CUI_MD_HR_RE.test(line)) {
      blocks.push({ kind: 'hr' })
      i += 1
      continue
    }

    if (CUI_MD_QUOTE_RE.test(line)) {
      const qLines = []
      while (i < lines.length) {
        const qm = lines[i].match(CUI_MD_QUOTE_RE)
        if (!qm) break
        qLines.push(qm[1])
        i += 1
      }
      blocks.push({ kind: 'quote', lines: qLines })
      continue
    }

    if (i + 1 < lines.length && line.includes('|') && CUI_MD_TABLE_SEP_RE.test(lines[i + 1])) {
      const headers = cuiMdSplitTableRow(line)
      const aligns = cuiMdParseAligns(lines[i + 1], headers.length)
      const rows = []
      i += 2
      while (i < lines.length && lines[i].trim() && lines[i].includes('|') && !CUI_MD_FENCE_OPEN_RE.test(lines[i])) {
        const cells = cuiMdSplitTableRow(lines[i])
        while (cells.length < headers.length) cells.push('')
        rows.push(cells.slice(0, headers.length))
        i += 1
      }
      blocks.push({ kind: 'table', headers, aligns, rows })
      continue
    }

    const firstItem = cuiMdParseListItem(line)
    if (firstItem) {
      const ordered = firstItem.ordered
      const baseIndent = firstItem.indent
      const items = [firstItem]
      i += 1
      while (i < lines.length) {
        const cur = lines[i]
        if (!cur || !cur.trim()) {
          const nextNonEmpty = lines[i + 1]
          const nextParsed = nextNonEmpty ? cuiMdParseListItem(nextNonEmpty) : null
          if (nextParsed && nextParsed.ordered === ordered && nextParsed.indent <= baseIndent + 1) {
            i += 1
            continue
          }
          break
        }
        const parsedItem = cuiMdParseListItem(cur)
        if (parsedItem) {
          if (parsedItem.indent >= baseIndent + 2) {
            items[items.length - 1].extraLines.push({
              sub: true,
              checked: parsedItem.checked,
              text: parsedItem.text,
            })
            i += 1
            continue
          }
          if (parsedItem.ordered === ordered) {
            items.push(parsedItem)
            i += 1
            continue
          }
          break
        }
        if (/^ {2,}\S/.test(cur) && !CUI_MD_FENCE_OPEN_RE.test(cur)) {
          items[items.length - 1].extraLines.push({ sub: false, text: cur.trim() })
          i += 1
          continue
        }
        break
      }
      blocks.push({ kind: 'list', ordered, items })
      continue
    }

    const paraLines = [line]
    i += 1
    while (i < lines.length && lines[i] && lines[i].trim() && !cuiMdIsBlockStart(lines, i)) {
      paraLines.push(lines[i])
      i += 1
    }
    blocks.push({ kind: 'para', text: paraLines.join('\n') })
  }

  return blocks
}

function cuiMdCopyToClipboard(text) {
  const val = String(text || '')
  if (!val) return false
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      void navigator.clipboard.writeText(val).catch(() => {})
      return true
    }
  } catch {}
  try {
    if (typeof document !== 'undefined' && document.body) {
      const ta = document.createElement('textarea')
      ta.value = val
      ta.setAttribute('readonly', '')
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand && document.execCommand('copy')
      document.body.removeChild(ta)
      return Boolean(ok)
    }
  } catch {}
  return false
}

function CuiMdCodeBlock({ lang, code }) {
  const [copied, setCopied] = React.useState(false)
  const timerRef = React.useRef(null)

  React.useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current)
  }, [])

  const onCopy = e => {
    e.stopPropagation()
    cuiMdCopyToClipboard(code)
    setCopied(true)
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setCopied(false), 1500)
  }

  return h(
    'div',
    { className: 'cui-md-codeblock' },
    h(
      'div',
      { className: 'cui-md-codehead' },
      h('span', { className: 'cui-md-codelang' }, lang ? lang.toUpperCase() : 'CODE'),
      h('button', {
        type: 'button',
        className: 'cui-md-codecopy',
        'data-copied': copied ? '1' : '0',
        onClick: onCopy,
      }, copied ? bi('已复制', 'Copied') : bi('复制', 'Copy')),
    ),
    h('pre', { className: 'cui-md-pre' }, h('code', null, code)),
  )
}

function cuiMdRenderParagraphLines(rawText, keyPrefix) {
  const parts = String(rawText || '').split('\n')
  if (parts.length === 1) return cuiMdRenderInline(parts[0], keyPrefix)
  const out = []
  parts.forEach((ln, idx) => {
    if (idx > 0) out.push(h('br', { key: `${keyPrefix}-br-${idx}` }))
    out.push(cuiMdRenderInline(ln, `${keyPrefix}-l-${idx}`))
  })
  return out
}

export function CuiMarkdownBody({
  text = '',
  className = '',
  style = null,
  dedupeTitle = '',
  allowRawToggle = false,
}) {
  const [rawMode, setRawMode] = React.useState(false)
  const rawText = String(text || '')
  const showToggle = Boolean(allowRawToggle && cuiMdHasMarkup(rawText))
  const blocks = React.useMemo(
    () => (rawMode ? [] : cuiMdParseBlocks(rawText, { dedupeTitle })),
    [rawMode, rawText, dedupeTitle],
  )
  const rootCls = className ? `${className} cui-md` : 'cui-md'

  return h(
    'div',
    {
      className: rootCls,
      style: style || undefined,
      'data-cui-md': rawMode ? 'raw' : '1',
    },
    showToggle
      ? h(
          'div',
          { className: 'cui-md-toolbar' },
          h('button', {
            type: 'button',
            className: 'cui-md-raw-btn',
            'data-cui-md-raw-toggle': '1',
            'data-active': rawMode ? '1' : '0',
            onClick: e => {
              e.stopPropagation()
              setRawMode(v => !v)
            },
          }, rawMode ? bi('排版视图', 'Formatted') : bi('源码', 'Raw')),
        )
      : null,
    rawMode
      ? h('div', { className: 'cui-md-raw' }, rawText)
      : blocks.map((blk, bIdx) => {
          const bKey = `blk-${bIdx}`
          if (blk.kind === 'heading') {
            return h('div', {
              key: bKey,
              role: 'heading',
              'aria-level': blk.level,
              className: `cui-md-h cui-md-h${blk.level}`,
            }, cuiMdRenderInline(blk.text, bKey))
          }
          if (blk.kind === 'hr') {
            return h('hr', { key: bKey, className: 'cui-md-hr' })
          }
          if (blk.kind === 'code') {
            return h(CuiMdCodeBlock, { key: bKey, lang: blk.lang, code: blk.code })
          }
          if (blk.kind === 'quote') {
            const qParas = blk.lines.join('\n').split(/\n{2,}/)
            return h(
              'blockquote',
              { key: bKey, className: 'cui-md-quote' },
              qParas.map((qp, qi) => h('p', { key: `${bKey}-q-${qi}`, className: 'cui-md-p' }, cuiMdRenderParagraphLines(qp, `${bKey}-q-${qi}`))),
            )
          }
          if (blk.kind === 'table') {
            return h(
              'div',
              { key: bKey, className: 'cui-md-table-wrap' },
              h(
                'table',
                { className: 'cui-md-table' },
                h(
                  'thead',
                  null,
                  h(
                    'tr',
                    null,
                    blk.headers.map((hd, hi) =>
                      h('th', {
                        key: `${bKey}-th-${hi}`,
                        style: blk.aligns[hi] !== 'left' ? { textAlign: blk.aligns[hi] } : undefined,
                      }, cuiMdRenderInline(hd, `${bKey}-th-${hi}`)),
                    ),
                  ),
                ),
                blk.rows.length > 0
                  ? h(
                      'tbody',
                      null,
                      blk.rows.map((row, ri) =>
                        h(
                          'tr',
                          { key: `${bKey}-tr-${ri}` },
                          row.map((cell, ci) =>
                            h('td', {
                              key: `${bKey}-td-${ri}-${ci}`,
                              style: blk.aligns[ci] !== 'left' ? { textAlign: blk.aligns[ci] } : undefined,
                            }, cuiMdRenderInline(cell, `${bKey}-td-${ri}-${ci}`)),
                          ),
                        ),
                      ),
                    )
                  : null,
              ),
            )
          }
          if (blk.kind === 'list') {
            const listTag = blk.ordered ? 'ol' : 'ul'
            return h(
              listTag,
              { key: bKey, className: blk.ordered ? 'cui-md-ol' : 'cui-md-ul' },
              blk.items.map((it, li) =>
                h(
                  'li',
                  {
                    key: `${bKey}-li-${li}`,
                    className: it.checked !== null ? 'cui-md-li cui-md-li-task' : 'cui-md-li',
                  },
                  it.checked !== null
                    ? h('span', {
                        className: 'cui-md-task-box',
                        'data-checked': it.checked ? '1' : '0',
                        'aria-hidden': 'true',
                      }, it.checked ? '✓' : '')
                    : null,
                  h('span', { className: 'cui-md-li-text' }, cuiMdRenderInline(it.text, `${bKey}-li-${li}`)),
                  it.extraLines.length > 0
                    ? h(
                        'div',
                        { className: 'cui-md-li-sub' },
                        it.extraLines.map((ex, ei) =>
                          ex.sub
                            ? h(
                                'div',
                                { key: `${bKey}-sub-${li}-${ei}`, className: 'cui-md-subitem' },
                                ex.checked !== null
                                  ? h('span', { className: 'cui-md-task-box', 'data-checked': ex.checked ? '1' : '0' }, ex.checked ? '✓' : '')
                                  : h('span', { className: 'cui-md-subdot', 'aria-hidden': 'true' }, '◦'),
                                h('span', null, cuiMdRenderInline(ex.text, `${bKey}-sub-${li}-${ei}`)),
                              )
                            : h('div', { key: `${bKey}-ex-${li}-${ei}` }, cuiMdRenderInline(ex.text, `${bKey}-ex-${li}-${ei}`)),
                        ),
                      )
                    : null,
                ),
              ),
            )
          }
          return h('p', { key: bKey, className: 'cui-md-p' }, cuiMdRenderParagraphLines(blk.text, bKey))
        }),
  )
}
