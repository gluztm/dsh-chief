/**
 * extmem-markdown-vault.js — Read-only local Markdown vault scanner & bilingual scorer.
 * Extracted from external-memory-connectors.js; zero child_process imports.
 */
import fs from 'node:fs'
import path from 'node:path'
import { clamp, isUnsafeLocalVaultPath } from '../core/state-schema.js'

export const DOC_FILE_SKIP_RE = /^(?:readme|changelog|history|contributing|license|code_of_conduct|security|package(?:-lock)?|tsconfig|pnpm-lock|yarn\.lock)(?:\.[^/\\]+)?$/i

/* -------------------------------------------------------------- markdown-vault */

const MD_SKIP_DIRS = new Set(['node_modules', '.git', '.obsidian', 'private', '.trash', 'dist', 'build'])
const MD_ALLOW_DOT_DIRS = new Set(['.memory', '.openclaw'])
export const PLUGIN_SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build'])
const MD_MAX_FILES = 120
export const MD_MAX_FILE_BYTES = 64 * 1024
const MD_MAX_DEPTH = 3

export const CREDENTIAL_BASENAME_SKIP_RE = /^(?:\.env(?:\..+)?|credentials\.json|secrets?\.(?:json|yaml|yml)|id_(?:rsa|ed25519|ecdsa)(?:\.pub)?)$/i

export function pathVisitKey(p) {
  return process.platform === 'win32' ? p.toLowerCase() : p
}

export function resolveSafeTraversalEntry(fullPath, ent, { skipDirs = MD_SKIP_DIRS, skipDocFiles = false, allowDotDirs = null } = {}) {
  let isSymlink = Boolean(ent && typeof ent.isSymbolicLink === 'function' && ent.isSymbolicLink())
  let realPath = ''
  try {
    realPath = path.resolve(fs.realpathSync(fullPath))
  } catch {
    return null
  }
  const normFull = path.resolve(fullPath)
  if (pathVisitKey(normFull) !== pathVisitKey(realPath)) isSymlink = true
  if (isUnsafeLocalVaultPath(realPath)) return null

  const realBase = path.basename(realPath)
  if (!realBase || CREDENTIAL_BASENAME_SKIP_RE.test(realBase)) return null
  if (isSymlink) {
    if (realBase.startsWith('.') && !(allowDotDirs && allowDotDirs.has(realBase))) return null
    if (skipDirs && skipDirs.has(realBase)) return null
  }

  let st = null
  try {
    st = fs.statSync(realPath)
  } catch {
    return null
  }
  if (st.isDirectory()) {
    if (skipDirs && skipDirs.has(realBase)) return null
    if (realBase === 'node_modules' || /[/\\]node_modules(?:[/\\]|$)/i.test(realPath)) return null
    return { kind: 'dir', path: fullPath, realPath }
  }
  if (st.isFile()) {
    if (skipDocFiles && DOC_FILE_SKIP_RE.test(realBase)) return null
    return { kind: 'file', path: fullPath, realPath }
  }
  return null
}

export function collectMarkdownFiles(rootDir, depth = 0, out = [], state = null) {
  if (depth > MD_MAX_DEPTH || out.length >= MD_MAX_FILES) return out
  if (isUnsafeLocalVaultPath(rootDir)) return out
  let realRoot = ''
  try {
    realRoot = path.resolve(fs.realpathSync(rootDir))
  } catch {
    return out
  }
  if (isUnsafeLocalVaultPath(realRoot)) return out
  const tracker = state || { visitedDirs: new Set(), seenFiles: new Set() }
  const dirKey = pathVisitKey(realRoot)
  if (tracker.visitedDirs.has(dirKey)) return out
  tracker.visitedDirs.add(dirKey)

  let entries = []
  try {
    entries = fs.readdirSync(realRoot, { withFileTypes: true })
  } catch {
    return out
  }
  for (const ent of entries) {
    if (out.length >= MD_MAX_FILES) break
    const name = ent.name
    if (!name || CREDENTIAL_BASENAME_SKIP_RE.test(name)) continue
    if (name.startsWith('.') && !MD_ALLOW_DOT_DIRS.has(name)) continue
    if (MD_SKIP_DIRS.has(name)) continue
    const full = path.join(rootDir, name)
    const resolved = resolveSafeTraversalEntry(full, ent, {
      skipDirs: MD_SKIP_DIRS,
      allowDotDirs: MD_ALLOW_DOT_DIRS,
    })
    if (!resolved) continue
    if (resolved.kind === 'dir') {
      collectMarkdownFiles(resolved.path, depth + 1, out, tracker)
    } else if (
      resolved.kind === 'file'
      && /\.(?:md|markdown|txt)$/i.test(name)
      && /\.(?:md|markdown|txt)$/i.test(path.basename(resolved.realPath))
    ) {
      const fileKey = pathVisitKey(resolved.realPath)
      if (!tracker.seenFiles.has(fileKey)) {
        tracker.seenFiles.add(fileKey)
        out.push(full)
      }
    }
  }
  return out
}

export function tokenizeBilingualQuery(text) {
  const s = String(text || '').toLowerCase()
  const tokens = new Set()
  const enMatches = s.match(/[a-z0-9_.-]{2,}/g) || []
  for (const w of enMatches) tokens.add(w)
  const zhRuns = s.match(/[\u4e00-\u9fff]{2,}/g) || []
  for (const run of zhRuns) {
    if (run.length <= 4) tokens.add(run)
    for (let i = 0; i < run.length - 1; i += 1) {
      tokens.add(run.slice(i, i + 2))
    }
  }
  return [...tokens].slice(0, 48)
}

function splitMarkdownSections(rawText, relPath) {
  const sections = []
  const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n')
  let curTitle = path.basename(relPath)
  let buf = []
  const flush = () => {
    const body = buf.join('\n').trim()
    if (body.length >= 8) {
      sections.push({ title: curTitle, body })
    }
    buf = []
  }
  for (const line of lines) {
    const heading = line.match(/^#{1,4}\s+(.+)/)
    if (heading) {
      flush()
      curTitle = clamp(heading[1], 60)
    } else if (line.trim() === '' && buf.join('\n').length > 320) {
      flush()
    } else {
      buf.push(line)
    }
  }
  flush()
  return sections
}

export function markdownVaultPrefetch(slotCfg, { query, topK = 5 }) {
  const vaultPath = typeof slotCfg.vaultPath === 'string' ? slotCfg.vaultPath.trim() : ''
  if (!vaultPath || !fs.existsSync(vaultPath)) {
    throw new Error('Markdown vault directory does not exist')
  }
  const stat = fs.statSync(vaultPath)
  if (!stat.isDirectory()) {
    throw new Error('Markdown vault path is not a directory')
  }
  const files = collectMarkdownFiles(vaultPath)
  const tokens = tokenizeBilingualQuery(query)
  const candidates = []

  for (const file of files) {
    const relPath = path.relative(vaultPath, file).replace(/\\/g, '/')
    const baseLower = path.basename(file).toLowerCase()
    const isAnchorFile = /^(?:memory|user|soul|identity|preferences)\.md$/i.test(baseLower)
    let raw = ''
    try {
      const fd = fs.openSync(file, 'r')
      try {
        const buf = Buffer.allocUnsafe(MD_MAX_FILE_BYTES)
        const bytesRead = fs.readSync(fd, buf, 0, MD_MAX_FILE_BYTES, 0)
        raw = buf.toString('utf8', 0, bytesRead)
      } finally {
        fs.closeSync(fd)
      }
    } catch {
      continue
    }
    const sections = splitMarkdownSections(raw, relPath)
    for (const sec of sections) {
      const hay = `${relPath} ${sec.title} ${sec.body}`.toLowerCase()
      let score = isAnchorFile ? 1.2 : 0
      let matched = 0
      for (const tok of tokens) {
        if (hay.includes(tok)) {
          matched += 1
          score += tok.length >= 4 ? 2.2 : 1.3
          if (sec.title.toLowerCase().includes(tok)) score += 1.5
        }
      }
      if (tokens.length > 0 && matched === 0 && !isAnchorFile) continue
      if (tokens.length === 0 && !isAnchorFile) continue
      candidates.push({
        id: '',
        title: `${relPath} · ${sec.title}`,
        preview: clamp(sec.body, 260),
        evidence: 'recorded',
        source: relPath,
        score: Number(score.toFixed(2)),
      })
    }
  }

  candidates.sort((a, b) => (b.score || 0) - (a.score || 0))
  const picked = candidates.slice(0, Math.max(1, Math.min(10, topK)))
  return {
    items: picked,
    promptText: '',
    fileCount: files.length,
    providerLabel: slotCfg.label || 'Markdown 目录',
  }
}
