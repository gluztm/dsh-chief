// @ts-check
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn, execFileSync } from 'node:child_process'

const DELIVER_MAX_BYTES = 2 * 1024 * 1024
const DELIVER_MAX_ITEMS = 12
const BLOCKED_DIR_SEGMENTS = new Set([
  '.git', '.hg', '.svn', 'node_modules', '.dsh', '.ssh', '.gnupg', '.aws', '.azure', '.kube',
  'dist', '.cache', '.next', '.nuxt', '__pycache__', '.venv', 'venv',
])
const SENSITIVE_NAME_RE = /^(?:\.env(?:\..+)?|id_(?:rsa|dsa|ecdsa|ed25519)(?:\.pub)?|credentials(?:\..+)?|secrets?(?:\..+)?|auth\.json|\.npmrc|\.pypirc|\.netrc)$/i
const SENSITIVE_EXT_RE = /\.(?:pem|key|p12|pfx|keystore|jks|kdbx|sqlite|db)$/i
const SENSITIVE_TOKEN_RE = /(?:^|[-_.])(?:secret|credential|apikey|api_key|private[_-]?key|token)(?:$|[-_.])/i

const MIME_BY_EXT = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.markdown': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.tsv': 'text/tab-separated-values; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.yaml': 'application/yaml; charset=utf-8',
  '.yml': 'application/yaml; charset=utf-8',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.zip': 'application/zip',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
})

export function kindForExt(ext) {
  if (['.html', '.htm'].includes(ext)) return 'web'
  if (['.svg', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico'].includes(ext)) return 'image'
  if (['.md', '.markdown', '.txt', '.pdf', '.docx', '.pptx'].includes(ext)) return 'doc'
  if (['.csv', '.tsv', '.json', '.xlsx', '.yaml', '.yml', '.xml'].includes(ext)) return 'data'
  if (['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.css', '.py', '.go', '.rs', '.java', '.sh', '.ps1'].includes(ext)) return 'code'
  return 'file'
}

export function isSensitiveRelativePath(relPath) {
  const norm = String(relPath || '').replace(/\\/g, '/').replace(/^\.\//, '')
  if (!norm || norm.includes('\0')) return true
  const parts = norm.split('/').filter(Boolean)
  if (!parts.length) return true
  for (let i = 0; i < parts.length; i++) {
    const seg = parts[i]
    if (seg === '.' || seg === '..') return true
    if (i < parts.length - 1 && (BLOCKED_DIR_SEGMENTS.has(seg.toLowerCase()) || seg.startsWith('.'))) {
      return true
    }
  }
  const base = parts[parts.length - 1]
  if (SENSITIVE_NAME_RE.test(base)) return true
  if (SENSITIVE_EXT_RE.test(base)) return true
  if (SENSITIVE_TOKEN_RE.test(base)) return true
  if (/\.lock$/i.test(base) || /\.tmp$/i.test(base) || base.startsWith('.')) return true
  return false
}

function normalizeCandidateToRel(raw, wsReal) {
  const rawStr = String(raw || '').trim().replace(/^["'`]+|["'`]+$/g, '')
  const s = path.sep === '/' ? rawStr.replace(/\\/g, '/') : rawStr
  if (!s || s.includes('\0') || /^https?:\/\//i.test(s) || /^file:\/\//i.test(s)) return ''
  let candidate = s
  if (path.isAbsolute(candidate)) {
    const resolved = path.resolve(candidate)
    const rel = path.relative(wsReal, resolved)
    if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return ''
    candidate = rel
  }
  const norm = candidate.replace(/\\/g, '/').replace(/^\.\//, '')
  if (!norm || norm.startsWith('/') || /^[a-zA-Z]:/.test(norm)) return ''
  if (isSensitiveRelativePath(norm)) return ''
  return norm
}

export function resolveSafeWorkspaceFile(wsCwd, rawRelPath) {
  if (!wsCwd) return { ok: false, status: 400, error: '当前会话尚未绑定有效工作区' }
  let wsReal = ''
  try {
    wsReal = fs.realpathSync(wsCwd)
  } catch {
    return { ok: false, status: 400, error: '工作区目录不可访问' }
  }
  const norm = String(rawRelPath || '').trim().replace(/\\/g, '/').replace(/^\.\//, '')
  if (!norm || norm.includes('\0') || norm.startsWith('/') || /^[a-zA-Z]:/.test(norm)) {
    return { ok: false, status: 400, error: '文件路径无效' }
  }
  if (norm.split('/').some(seg => seg === '..')) {
    return { ok: false, status: 403, error: '不允许访问工作区外的文件' }
  }
  if (isSensitiveRelativePath(norm)) {
    return { ok: false, status: 403, error: '出于安全考虑，不允许直接下载敏感或系统文件' }
  }
  const abs = path.resolve(wsReal, norm)
  const relCheck = path.relative(wsReal, abs)
  if (!relCheck || relCheck.startsWith('..') || path.isAbsolute(relCheck)) {
    return { ok: false, status: 403, error: '不允许访问工作区外的文件' }
  }
  let stat = null
  try {
    stat = fs.lstatSync(abs)
  } catch {
    return { ok: false, status: 404, error: '未找到该成品文件，可能已被移动或删除' }
  }
  if (!stat.isFile() && !stat.isSymbolicLink()) {
    return { ok: false, status: 400, error: '目标不是可下载的文件' }
  }
  let targetReal = ''
  let realStat = null
  try {
    targetReal = fs.realpathSync(abs)
    realStat = fs.statSync(targetReal)
  } catch {
    return { ok: false, status: 404, error: '无法解析目标文件路径' }
  }
  const realRel = path.relative(wsReal, targetReal)
  if (!realRel || realRel.startsWith('..') || path.isAbsolute(realRel)) {
    return { ok: false, status: 403, error: '不允许访问指向工作区外的链接文件' }
  }
  const safeRel = realRel.replace(/\\/g, '/')
  if (isSensitiveRelativePath(safeRel)) {
    return { ok: false, status: 403, error: '出于安全考虑，不允许直接下载敏感或系统文件' }
  }
  if (!realStat.isFile()) {
    return { ok: false, status: 400, error: '目标不是常规文件' }
  }
  return { ok: true, wsReal, targetReal, relPath: safeRel, stat: realStat }
}

const FILE_EXT_MATCH_RE = /(?:^|[\s"'`<(\[（【：:,;])((?:\.{1,2}\/)?[\w.\-\u4e00-\u9fff/\\]+\.(?:html|htm|svg|md|markdown|txt|csv|tsv|json|pdf|png|jpg|jpeg|webp|gif|zip|docx|xlsx|pptx|css|js|mjs|py|go|rs))(?=$|[\s"'`>)\]）】。，,;；:：])/gi
const WIN_ABS_FILE_RE = /([A-Za-z]:[/\\][^\r\n"'`<>()\[\]（）【】，,。;；！？|]+?\.(?:html|htm|svg|md|markdown|txt|csv|tsv|json|pdf|png|jpg|jpeg|webp|gif|zip|docx|xlsx|pptx|css|js|mjs|py|go|rs))(?=$|[\s"'`>)\]）】。，,;；:：])/gi
const REL_DIR_CANDIDATE_RE = /(?:^|[\s"'`<(\[（【：:,;])([\w.\-\u4e00-\u9fff]+(?:[/\\][\w.\-\u4e00-\u9fff]+)+[/\\]?)(?=$|[\s"'`>)\]）】。，,;；:：])/g
const DELIVER_KNOWN_EXT_RE = /\.(?:html|htm|svg|md|markdown|txt|csv|tsv|json|pdf|png|jpg|jpeg|webp|gif|zip|docx|xlsx|pptx|css|js|mjs|cjs|ts|tsx|jsx|py|go|rs)$/i
const FIRST_DELIVER_EXT_RE = /\.(?:html|htm|svg|md|markdown|txt|csv|tsv|json|pdf|png|jpg|jpeg|webp|gif|zip|docx|xlsx|pptx|css|js|mjs|cjs|ts|tsx|jsx|py|go|rs)(?=$|[\s"'`>)\]）】。，,;；:：])/i
const PRIMARY_DELIVER_KINDS = new Set(['web', 'doc', 'data'])
const DIR_SCAN_MAX_ITEMS = 8

/**
 * Normalize a relative directory candidate and check it stays strictly inside `wsReal`.
 * @param {string} wsReal
 * @param {string} rawDir
 */
function expandSafeWorkspaceDir(wsReal, rawDir) {
  const s = String(rawDir || '').trim().replace(/^["'`<]+|["'`>]+$/g, '')
  if (!s || s.includes('\0') || /^https?:\/\//i.test(s) || /^file:\/\//i.test(s)) return []
  let candidate = path.sep === '/' ? s.replace(/\\/g, '/') : s
  if (path.isAbsolute(candidate)) {
    const resolved = path.resolve(candidate)
    const rel = path.relative(wsReal, resolved)
    if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return []
    candidate = rel
  }
  const norm = candidate.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '')
  if (!norm || norm.startsWith('/') || /^[a-zA-Z]:/.test(norm)) return []
  const parts = norm.split('/').filter(Boolean)
  if (!parts.length) return []
  for (const seg of parts) {
    if (seg === '.' || seg === '..') return []
    if (BLOCKED_DIR_SEGMENTS.has(seg.toLowerCase()) || seg.startsWith('.')) return []
  }
  const abs = path.resolve(wsReal, norm)
  const relCheck = path.relative(wsReal, abs)
  if (!relCheck || relCheck.startsWith('..') || path.isAbsolute(relCheck)) return []
  let realDir = ''
  let dirStat = null
  try {
    realDir = fs.realpathSync(abs)
    dirStat = fs.statSync(realDir)
  } catch {
    return []
  }
  if (!dirStat.isDirectory()) return []
  const realRel = path.relative(wsReal, realDir)
  if (!realRel || realRel.startsWith('..') || path.isAbsolute(realRel)) return []
  const safeParts = realRel.replace(/\\/g, '/').split('/').filter(Boolean)
  if (!safeParts.length || safeParts.some(seg => BLOCKED_DIR_SEGMENTS.has(seg.toLowerCase()) || seg.startsWith('.'))) {
    return []
  }
  try {
    const entries = fs.readdirSync(realDir, { withFileTypes: true })
    /** @type {Array<{ relPath: string, mtimeMs: number }>} */
    const found = []
    for (const ent of entries) {
      if (!ent || !ent.isFile()) continue
      const name = ent.name
      if (!name || name.startsWith('.')) continue
      if (!DELIVER_KNOWN_EXT_RE.test(name)) continue
      const relFile = (realRel.replace(/\\/g, '/') + '/' + name)
      if (isSensitiveRelativePath(relFile)) continue
      let st = null
      try { st = fs.statSync(path.join(realDir, name)) } catch { continue }
      if (!st || !st.isFile()) continue
      found.push({ relPath: relFile, mtimeMs: Math.round(st.mtimeMs || 0) })
    }
    found.sort((a, b) => b.mtimeMs - a.mtimeMs)
    return found.slice(0, DIR_SCAN_MAX_ITEMS).map(x => x.relPath)
  } catch {
    return []
  }
}

/**
 * Extract both file paths and safe workspace-relative directory paths from freeform text.
 * Supports Windows absolute paths containing spaces and `<...>` Markdown link wrappers.
 * @param {string} rawText
 * @param {string} wsReal
 * @param {string[]} outFiles
 * @param {string[]} outDirs
 */
function extractPathCandidatesFromText(rawText, wsReal, outFiles, outDirs) {
  const txt = String(rawText || '')
  if (!txt) return

  // 1) Anchored workspace-root scan (preserves spaces inside Windows paths like `Agents WorkSpace`)
  if (wsReal) {
    const wsSlash = wsReal.replace(/\\/g, '/').replace(/\/+$/, '')
    const wsBack = wsReal.replace(/\//g, '\\').replace(/\\+$/, '')
    const prefixes = wsSlash === wsBack ? [wsSlash] : [wsSlash, wsBack]
    const lowTxt = txt.toLowerCase()
    for (const pfx of prefixes) {
      const lowPfx = pfx.toLowerCase()
      let from = 0
      while (from < lowTxt.length) {
        const idx = lowTxt.indexOf(lowPfx, from)
        if (idx === -1) break
        const afterChar = txt[idx + pfx.length]
        if (afterChar !== '/' && afterChar !== '\\') {
          from = idx + pfx.length
          continue
        }
        let end = idx + pfx.length
        while (end < txt.length && !/[\r\n"'`<>()\[\]（）【】，,。;；！？|]/.test(txt[end])) {
          end++
        }
        const tail = txt.slice(idx, end)
        const extMatch = FIRST_DELIVER_EXT_RE.exec(tail)
        if (extMatch) {
          const hitEnd = extMatch.index + extMatch[0].length
          const hitFile = tail.slice(0, hitEnd).trim()
          if (hitFile.length > pfx.length + 1) {
            outFiles.push(hitFile)
            from = idx + Math.max(hitEnd, pfx.length + 1)
            continue
          }
        }
        let seg = tail.trim()
        seg = seg.replace(/[\s.·—\-:：]+$/, '')
        if (seg.length > pfx.length + 1) {
          if (DELIVER_KNOWN_EXT_RE.test(seg)) {
            outFiles.push(seg)
          } else {
            // Trim trailing natural-language notes after a space if any
            const cleanDir = seg.replace(/\s+(?:仅此|目录|共|里|中|下|和|与|及|保留|无|已|等|有|内|含|只|均|全).*$/, '').replace(/[\\/]+$/, '')
            if (cleanDir.length > pfx.length + 1) {
              if (DELIVER_KNOWN_EXT_RE.test(cleanDir)) outFiles.push(cleanDir)
              else outDirs.push(cleanDir)
            }
          }
        }
        from = Math.max(end, idx + pfx.length)
      }
    }
  }

  // 2) Generic Windows drive-letter file paths (including spaces)
  WIN_ABS_FILE_RE.lastIndex = 0
  let m
  while ((m = WIN_ABS_FILE_RE.exec(txt)) !== null) {
    if (m[1]) outFiles.push(m[1])
  }

  // 3) Relative file paths (now also tolerating `<...>` Markdown links)
  FILE_EXT_MATCH_RE.lastIndex = 0
  while ((m = FILE_EXT_MATCH_RE.exec(txt)) !== null) {
    if (m[1]) outFiles.push(m[1])
  }

  // 4) Relative directory paths inside workspace (e.g. `01-Projects/GildedPelican`, `02-Artifacts/Foo/`)
  if (wsReal) {
    REL_DIR_CANDIDATE_RE.lastIndex = 0
    while ((m = REL_DIR_CANDIDATE_RE.exec(txt)) !== null) {
      const cand = String(m[1] || '').trim()
      if (!cand || /^https?:\/\//i.test(cand) || /^file:\/\//i.test(cand)) continue
      if (DELIVER_KNOWN_EXT_RE.test(cand)) continue
      if (cand.includes('/') || cand.includes('\\')) outDirs.push(cand)
    }
  }
}

function collectCandidatesFromReceipts(deps, rootId) {
  const out = []
  if (!deps || !deps.receipts || !rootId) return out
  try {
    const summary = typeof deps.receipts.summary === 'function' ? deps.receipts.summary(rootId) : null
    const latest = summary?.latest || (typeof deps.receipts.latestTurn === 'function' ? deps.receipts.latestTurn(rootId) : null)
    if (latest) {
      for (const f of Array.isArray(latest.written) ? latest.written : []) out.push(f)
      for (const f of Array.isArray(latest.touched) ? latest.touched : []) out.push(f)
    }
    const recent = Array.isArray(summary?.recent) ? summary.recent : []
    for (const r of recent.slice(0, 8)) {
      for (const f of Array.isArray(r?.written) ? r.written : []) out.push(f)
    }
  } catch {}
  return out
}

function collectCandidatesFromBoard(board, wsReal, outFiles, outDirs) {
  if (!board || typeof board !== 'object') return
  const texts = []
  for (const t of Array.isArray(board.tasks) ? board.tasks.slice(-24) : []) {
    if (t?.evidence) texts.push(String(t.evidence))
    if (t?.note) texts.push(String(t.note))
  }
  for (const m of Array.isArray(board.memory) ? board.memory.slice(-8) : []) {
    if (m?.title) texts.push(String(m.title))
    if (m?.text) texts.push(String(m.text))
  }
  for (const n of Array.isArray(board.notes) ? board.notes.filter(x => x && !x.shared).slice(-8) : []) {
    if (n?.title) texts.push(String(n.title))
    if (n?.body) texts.push(String(n.body))
  }
  for (const txt of texts) {
    extractPathCandidatesFromText(txt, wsReal, outFiles, outDirs)
  }
}

function collectCandidatesFromChat(chat, wsReal, outFiles, outDirs) {
  if (!Array.isArray(chat) || !chat.length) return
  for (const msg of chat.slice(-24)) {
    if (!msg || typeof msg.text !== 'string') continue
    extractPathCandidatesFromText(msg.text, wsReal, outFiles, outDirs)
  }
}

function collectCandidatesFromConversations(liveConversations, wsReal, outFiles, outDirs) {
  if (!Array.isArray(liveConversations) || !liveConversations.length) return
  for (const conv of liveConversations.slice(0, 6)) {
    if (!conv || typeof conv !== 'object') continue
    if (typeof conv.lastAssistant === 'string' && conv.lastAssistant) {
      extractPathCandidatesFromText(conv.lastAssistant, wsReal, outFiles, outDirs)
    }
    if (Array.isArray(conv.recentAssistants)) {
      for (const rep of conv.recentAssistants.slice(-2)) {
        if (typeof rep === 'string' && rep) extractPathCandidatesFromText(rep, wsReal, outFiles, outDirs)
      }
    }
  }
}

function computeSessionFloorMs(board, chat) {
  let minTs = Infinity
  const pushTs = raw => {
    const n = Number(raw)
    if (Number.isFinite(n) && n > 946684800000 && n < 4102444800000 && n < minTs) {
      minTs = n
    }
  }
  if (Array.isArray(chat)) {
    for (const msg of chat) {
      pushTs(msg?.at)
      pushTs(msg?.ts)
    }
  }
  if (board && typeof board === 'object') {
    for (const t of Array.isArray(board.tasks) ? board.tasks : []) {
      pushTs(t?.at)
      pushTs(t?.createdAt)
    }
    for (const n of Array.isArray(board.notes) ? board.notes : []) {
      if (n && !n.shared) {
        pushTs(n?.at)
        pushTs(n?.createdAt)
      }
    }
  }
  return Number.isFinite(minTs) ? Math.max(0, minTs - 5 * 60_000) : 0
}

export function collectDeliveredWorkspaceFiles(deps, rootId, wsCwd, board, chat = [], liveConversations = []) {
  if (!wsCwd || !rootId || rootId === 'global') return []
  let wsReal = ''
  try {
    wsReal = fs.realpathSync(wsCwd)
  } catch {
    return []
  }
  /** @type {string[]} */
  const directRawFiles = [...collectCandidatesFromReceipts(deps, rootId)]
  /** @type {string[]} */
  const rawDirs = []
  collectCandidatesFromBoard(board, wsReal, directRawFiles, rawDirs)
  collectCandidatesFromChat(chat, wsReal, directRawFiles, rawDirs)
  collectCandidatesFromConversations(liveConversations, wsReal, directRawFiles, rawDirs)

  /** @type {string[]} */
  const dirExpandedFiles = []
  const seenDirs = new Set()
  for (const d of rawDirs) {
    const key = String(d || '').toLowerCase().replace(/\\/g, '/').replace(/\/+$/, '')
    if (!key || seenDirs.has(key)) continue
    seenDirs.add(key)
    for (const expanded of expandSafeWorkspaceDir(wsReal, d)) {
      dirExpandedFiles.push(expanded)
    }
  }

  const sessionFloorMs = computeSessionFloorMs(board, chat)
  const seen = new Set()
  const items = []
  const ingest = (raw, fromDirScan) => {
    const rel = normalizeCandidateToRel(raw, wsReal)
    if (!rel || seen.has(rel)) return
    seen.add(rel)
    const checked = resolveSafeWorkspaceFile(wsReal, rel)
    if (!checked.ok) return
    if (checked.stat.size > DELIVER_MAX_BYTES * 25) return
    const mtimeMs = Math.round(checked.stat.mtimeMs || 0)
    if (fromDirScan && sessionFloorMs > 0 && mtimeMs < sessionFloorMs) return
    const name = path.basename(checked.targetReal)
    const ext = path.extname(name).toLowerCase()
    items.push({
      relPath: checked.relPath,
      name,
      ext,
      kind: kindForExt(ext),
      size: checked.stat.size,
      mtimeMs,
    })
  }
  for (const raw of directRawFiles) ingest(raw, false)
  for (const raw of dirExpandedFiles) ingest(raw, true)
  items.sort((a, b) => {
    const rank = k => PRIMARY_DELIVER_KINDS.has(k) ? 0 : (k === 'image' ? 1 : 2)
    const pa = rank(a.kind)
    const pb = rank(b.kind)
    if (pa !== pb) return pa - pb
    return (b.mtimeMs - a.mtimeMs) || a.name.localeCompare(b.name)
  })
  return items.slice(0, DELIVER_MAX_ITEMS)
}

export function readDeliverableFile(wsCwd, rawRelPath, { saveToDownloads = false } = {}) {
  const checked = resolveSafeWorkspaceFile(wsCwd, rawRelPath)
  if (!checked.ok) return checked
  if (checked.stat.size > DELIVER_MAX_BYTES) {
    return { ok: false, status: 413, error: '文件超过 2MB，请在本地文件夹中直接打开' }
  }
  try {
    const buf = fs.readFileSync(checked.targetReal)
    const name = path.basename(checked.targetReal)
    const ext = path.extname(name).toLowerCase()
    const mime = MIME_BY_EXT[ext] || 'application/octet-stream'
    let savedPath = ''
    let savedName = name
    if (saveToDownloads) {
      const dlDir = path.join(os.homedir(), 'Downloads')
      fs.mkdirSync(dlDir, { recursive: true })
      const baseNoExt = ext ? name.slice(0, -ext.length) : name
      let candidate = path.join(dlDir, name)
      let seq = 1
      while (fs.existsSync(candidate) && seq <= 99) {
        savedName = `${baseNoExt} (${seq})${ext}`
        candidate = path.join(dlDir, savedName)
        seq++
      }
      fs.writeFileSync(candidate, buf)
      savedPath = candidate
    }
    return {
      ok: true,
      ...(savedPath ? { savedPath, savedName } : {}),
      file: {
        name: savedName,
        relPath: checked.relPath,
        mime,
        ext,
        kind: kindForExt(ext),
        size: buf.length,
        mtimeMs: Math.round(checked.stat.mtimeMs || 0),
        contentBase64: buf.toString('base64'),
      },
    }
  } catch {
    return { ok: false, status: 500, error: '读取成品文件失败，请稍后重试' }
  }
}

const EXPORT_ALLOWED_EXTS = new Set(['.html', '.csv', '.md'])

export function saveExportedDocumentToDownloads(rawFilename, rawContent, { downloadsDir = '' } = {}) {
  if (typeof rawContent !== 'string') {
    return { ok: false, status: 400, error: '导出内容格式无效' }
  }
  const buf = Buffer.from(rawContent, 'utf8')
  if (buf.length > DELIVER_MAX_BYTES) {
    return { ok: false, status: 413, error: '导出内容超过 2MB 上限' }
  }
  const baseInput = path.basename(String(rawFilename || '').trim())
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
    .replace(/^[.\s]+/, '')
  const ext = path.extname(baseInput).toLowerCase()
  if (!EXPORT_ALLOWED_EXTS.has(ext)) {
    return { ok: false, status: 400, error: '不支持的导出格式' }
  }
  const rawStem = baseInput.slice(0, -ext.length).trim().slice(0, 48)
  const stem = rawStem || 'chief-result'
  const fileName = `${stem}${ext}`
  try {
    const dlDir = downloadsDir || path.join(os.homedir(), 'Downloads')
    fs.mkdirSync(dlDir, { recursive: true })
    let savedName = fileName
    let candidate = path.join(dlDir, savedName)
    let seq = 1
    while (fs.existsSync(candidate) && seq <= 99) {
      savedName = `${stem} (${seq})${ext}`
      candidate = path.join(dlDir, savedName)
      seq++
    }
    fs.writeFileSync(candidate, buf)
    return { ok: true, savedPath: candidate, savedName, size: buf.length }
  } catch {
    return { ok: false, status: 500, error: '保存到下载文件夹失败，请稍后重试' }
  }
}

const BROWSER_EXTS = new Set(['.html', '.htm', '.svg', '.pdf', '.png', '.jpg', '.jpeg', '.webp', '.gif'])
const EDITOR_EXTS = new Set(['.html', '.htm', '.svg', '.md', '.markdown', '.txt', '.csv', '.tsv', '.json', '.yaml', '.yml', '.xml', '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.css', '.py', '.go', '.rs', '.java', '.sh', '.ps1'])
const DOC_EXTS = new Set(['.html', '.htm', '.md', '.markdown', '.txt', '.doc', '.docx', '.xls', '.xlsx', '.csv', '.tsv', '.pdf', '.ppt', '.pptx'])

let _cachedWinApps = null

function expandWinEnvVars(raw) {
  return String(raw || '').replace(/%([^%]+)%/g, (_, name) => process.env[name] || `%${name}%`)
}

export function parseWinAppPathsRegistryOutput(text) {
  const map = new Map()
  const lines = String(text || '').split(/\r?\n/)
  let curExe = ''
  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) {
      curExe = ''
      continue
    }
    if (/^HKEY_/i.test(line)) {
      const m = line.match(/\\App Paths\\([^\\]+)$/i)
      curExe = m ? m[1].trim().toLowerCase() : ''
      continue
    }
    if (curExe) {
      const m = line.match(/^\((?:Default|默认)\)\s+REG_(?:EXPAND_)?SZ\s+(.+)$/i)
      if (m) {
        const cleaned = expandWinEnvVars(m[1].trim().replace(/^"+|"+$/g, ''))
        if (cleaned && !map.has(curExe)) map.set(curExe, cleaned)
        curExe = ''
      }
    }
  }
  return map
}

function readWinAppPathsRegistry() {
  const merged = new Map()
  const roots = [
    'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths',
    'HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths',
  ]
  for (const root of roots) {
    try {
      const out = execFileSync('reg.exe', ['query', root, '/s', '/ve'], {
        encoding: 'utf8',
        timeout: 2500,
        windowsHide: true,
      })
      for (const [k, v] of parseWinAppPathsRegistryOutput(out)) {
        if (!merged.has(k)) merged.set(k, v)
      }
    } catch {}
  }
  return merged
}

function probePathCmdExe(cmdNames, exeName) {
  const pathEnv = String(process.env.PATH || '')
  if (!pathEnv) return ''
  const dirs = pathEnv.split(path.delimiter).filter(Boolean)
  for (const dir of dirs) {
    for (const cmd of cmdNames) {
      const candidateCmd = path.join(dir, cmd)
      try {
        if (fs.existsSync(candidateCmd)) {
          const sibling = path.join(dir, exeName)
          if (fs.existsSync(sibling)) return sibling
          const parentExe = path.resolve(dir, '..', exeName)
          if (fs.existsSync(parentExe)) return parentExe
        }
      } catch {}
    }
  }
  return ''
}

function safeFileExists(p) {
  if (!p) return false
  try { return fs.existsSync(p) } catch { return false }
}

function discoverWinApps() {
  if (_cachedWinApps) return _cachedWinApps
  const pf = process.env.ProgramFiles || 'C:\\Program Files'
  const pfx86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)'
  const local = process.env.LOCALAPPDATA || ''
  const sysRoot = process.env.SystemRoot || 'C:\\Windows'
  const regMap = readWinAppPathsRegistry()
  const sysNotepad = path.join(sysRoot, 'System32', 'notepad.exe')
  const appRoots = [pf, pfx86, local, 'D:\\Applications', 'D:\\Program Files', 'D:\\Program Files (x86)'].filter(Boolean)

  const specs = [
    {
      id: 'edge',
      label: 'Microsoft Edge',
      group: 'browser',
      exes: ['msedge.exe'],
      paths: [
        path.join(pfx86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
        path.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      ],
    },
    {
      id: 'chrome',
      label: 'Google Chrome',
      group: 'browser',
      exes: ['chrome.exe'],
      paths: [
        path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        path.join(pfx86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        local ? path.join(local, 'Google', 'Chrome', 'Application', 'chrome.exe') : '',
      ],
    },
    {
      id: 'firefox',
      label: 'Firefox',
      group: 'browser',
      exes: ['firefox.exe'],
      paths: appRoots.map(r => path.join(r, 'Mozilla Firefox', 'firefox.exe')),
    },
    {
      id: 'quark',
      label: '夸克',
      group: 'browser',
      exes: ['quark.exe'],
      paths: appRoots.map(r => path.join(r, 'Quark', 'quark.exe')),
    },
    {
      id: 'doubao',
      label: '豆包浏览器',
      group: 'browser',
      exes: ['doubao.exe'],
      paths: [],
    },
    {
      id: 'vscode',
      label: 'Visual Studio Code',
      group: 'editor',
      exes: ['code.exe'],
      cmds: ['code.cmd', 'code'],
      paths: [
        ...appRoots.map(r => path.join(r, 'Microsoft VS Code', 'Code.exe')),
        local ? path.join(local, 'Programs', 'Microsoft VS Code', 'Code.exe') : '',
      ],
    },
    {
      id: 'cursor',
      label: 'Cursor',
      group: 'editor',
      exes: ['cursor.exe'],
      cmds: ['cursor.cmd'],
      paths: [
        local ? path.join(local, 'Programs', 'cursor', 'Cursor.exe') : '',
        ...appRoots.map(r => path.join(r, 'Cursor', 'Cursor.exe')),
      ],
    },
    {
      id: 'antigravity',
      label: 'Antigravity',
      group: 'editor',
      exes: ['antigravity.exe'],
      paths: [
        local ? path.join(local, 'Programs', 'Antigravity', 'Antigravity.exe') : '',
        ...appRoots.map(r => path.join(r, 'Antigravity', 'Antigravity.exe')),
      ],
    },
    {
      id: 'workbuddy',
      label: 'WorkBuddy AI',
      group: 'editor',
      exes: ['workbuddyai.exe', 'workbuddy.exe'],
      paths: appRoots.flatMap(r => [
        path.join(r, 'WorkBuddyAI', 'WorkBuddyAI.exe'),
        path.join(r, 'WorkBuddyAI', 'WorkBuddy.exe'),
      ]),
    },
    {
      id: 'zcode',
      label: 'ZCode',
      group: 'editor',
      exes: ['zcode.exe'],
      paths: appRoots.map(r => path.join(r, 'ZCode', 'ZCode.exe')),
    },
    {
      id: 'qoder',
      label: 'Qoder',
      group: 'editor',
      exes: ['qoder.exe'],
      paths: appRoots.map(r => path.join(r, 'Qoder', 'Qoder.exe')),
    },
    {
      id: 'notepadpp',
      label: 'Notepad++',
      group: 'editor',
      exes: ['notepad++.exe'],
      paths: appRoots.map(r => path.join(r, 'Notepad++', 'notepad++.exe')),
    },
    {
      id: 'sublime',
      label: 'Sublime Text',
      group: 'editor',
      exes: ['sublime_text.exe'],
      paths: appRoots.map(r => path.join(r, 'Sublime Text', 'sublime_text.exe')),
    },
    {
      id: 'typora',
      label: 'Typora',
      group: 'editor',
      exes: ['typora.exe'],
      paths: appRoots.map(r => path.join(r, 'Typora', 'Typora.exe')),
    },
    {
      id: 'notepad',
      label: '记事本',
      group: 'editor',
      exes: ['notepad.exe'],
      preferSystemPath: true,
      paths: [sysNotepad],
    },
    {
      id: 'wps',
      label: 'WPS Office',
      group: 'doc',
      exes: ['wps.exe'],
      paths: [],
    },
  ]

  const found = []
  for (const spec of specs) {
    let execPath = ''
    if (spec.preferSystemPath) {
      execPath = spec.paths.find(safeFileExists) || ''
    }
    if (!execPath && Array.isArray(spec.exes)) {
      for (const exe of spec.exes) {
        const regPath = regMap.get(exe.toLowerCase()) || ''
        if (regPath && !/\\WindowsApps\\/i.test(regPath) && safeFileExists(regPath)) {
          execPath = regPath
          break
        }
      }
    }
    if (!execPath && Array.isArray(spec.paths)) {
      execPath = spec.paths.find(safeFileExists) || ''
    }
    if (!execPath && Array.isArray(spec.cmds) && Array.isArray(spec.exes) && spec.exes[0]) {
      execPath = probePathCmdExe(spec.cmds, spec.exes[0])
    }
    if (execPath) found.push({ id: spec.id, label: spec.label, group: spec.group, execPath })
  }
  _cachedWinApps = found
  return found
}

export function listAvailableOpenWithApps(rawExt = '', { platform = process.platform, discoveredApps = null } = {}) {
  const ext = String(rawExt || '').trim().toLowerCase()
  const apps = [{ id: 'default', label: '用默认应用打开', icon: 'open', isDefault: true }]
  if (platform !== 'win32' && !Array.isArray(discoveredApps)) return apps
  const pool = Array.isArray(discoveredApps) ? discoveredApps : discoverWinApps()
  const wantBrowser = !ext || BROWSER_EXTS.has(ext)
  const wantEditor = !ext || EDITOR_EXTS.has(ext)
  const wantDoc = !ext || DOC_EXTS.has(ext)
  for (const item of pool) {
    if (!item || !item.id || !item.label) continue
    if (item.group === 'browser' && !wantBrowser) continue
    if (item.group === 'doc' && !wantDoc) continue
    if (item.group === 'editor' && !wantEditor && wantBrowser) {
      if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.pdf'].includes(ext)) continue
    }
    apps.push({
      id: String(item.id),
      label: String(item.label),
      icon: item.group === 'browser' ? 'globe' : 'fileText',
      isDefault: false,
    })
  }
  return apps
}

const BLOCKED_LAUNCH_ENV_KEYS = new Set([
  'ELECTRON_RUN_AS_NODE',
  'ELECTRON_NO_ASAR',
  'ELECTRON_NO_ATTACH_CONSOLE',
  'ELECTRON_ENABLE_LOGGING',
  'ELECTRON_ENABLE_STACK_DUMPING',
  'ELECTRON_FORCE_WINDOW_MENU_BAR',
  'ELECTRON_IPC_CHANNEL',
  'NODE_OPTIONS',
  'NODE_CHANNEL_FD',
  'NODE_CHANNEL_SERIALIZATION_MODE',
  'NODE_INSPECT_RESUME_ON_START',
])

export function buildCleanDesktopLaunchEnv(baseEnv = process.env) {
  /** @type {Record<string, string | undefined>} */
  const env = {}
  for (const [k, v] of Object.entries(baseEnv || {})) {
    const upper = k.toUpperCase()
    if (BLOCKED_LAUNCH_ENV_KEYS.has(upper) || upper.startsWith('VSCODE_')) continue
    env[k] = v
  }
  return env
}

export function openDeliverableFile(wsCwd, rawRelPath, { action = 'open', appId = 'default', spawnFn = spawn, platform = process.platform, discoveredApps = null } = {}) {
  const checked = resolveSafeWorkspaceFile(wsCwd, rawRelPath)
  if (!checked.ok) return checked
  const cleanAction = action === 'reveal' ? 'reveal' : 'open'
  const cleanAppId = String(appId || 'default').trim() || 'default'
  const name = path.basename(checked.targetReal)
  try {
    let cmd = ''
    let args = []
    if (cleanAction === 'reveal') {
      if (platform === 'win32') {
        cmd = 'explorer.exe'
        const cleanTarget = path.win32.normalize(String(checked.targetReal || '').replace(/"/g, ''))
        args = cleanTarget.includes(' ') ? ['/select,"' + cleanTarget + '"'] : ['/select,' + cleanTarget]
      } else if (platform === 'darwin') {
        cmd = 'open'
        args = ['-R', checked.targetReal]
      } else {
        cmd = 'xdg-open'
        args = [path.dirname(checked.targetReal)]
      }
    } else if (cleanAppId === 'default') {
      if (platform === 'win32') {
        cmd = 'explorer.exe'
        args = [checked.targetReal]
      } else if (platform === 'darwin') {
        cmd = 'open'
        args = [checked.targetReal]
      } else {
        cmd = 'xdg-open'
        args = [checked.targetReal]
      }
    } else {
      const pool = Array.isArray(discoveredApps)
        ? discoveredApps
        : (platform === 'win32' ? discoverWinApps() : [])
      const targetApp = pool.find(item => item && item.id === cleanAppId && item.execPath)
      if (!targetApp) {
        return { ok: false, status: 400, error: '不支持的打开方式' }
      }
      cmd = targetApp.execPath
      args = [checked.targetReal]
    }
    const child = spawnFn(cmd, args, {
      detached: true,
      stdio: 'ignore',
      windowsHide: false,
      ...(platform === 'win32' && cleanAction === 'reveal' ? { windowsVerbatimArguments: true } : {}),
      env: buildCleanDesktopLaunchEnv(process.env),
    })
    if (child && typeof child.on === 'function') child.on('error', () => {})
    if (child && typeof child.unref === 'function') child.unref()
    return {
      ok: true,
      action: cleanAction,
      appId: cleanAppId,
      relPath: checked.relPath,
      name,
    }
  } catch {
    return { ok: false, status: 500, error: '无法打开该文件，请重试' }
  }
}
